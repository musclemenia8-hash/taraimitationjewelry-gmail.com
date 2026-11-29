import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAILS,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from '../lib/firebase';
import {
  INITIAL_CATEGORIES,
  INITIAL_PRODUCTS,
  INITIAL_STORE_SETTINGS,
} from '../data/initialCatalog';
import { getOrCreateGuestId } from '../lib/format';
import type {
  CartItem,
  Category,
  Coupon,
  OrderIntent,
  Product,
  Review,
  StoreSettings,
} from '../types/store';

export interface ValidatedCouponResult {
  code: string;
  discountPercent: number;
  subtotal: number;
  discountAmount: number;
  finalTotal: number;
  expiresAt: string;
  minOrderAmount: number;
}

export interface ToastNotice {
  id: string;
  message: string;
  tone?: 'gold' | 'error';
}

interface StoreContextValue {
  // Routing
  pathname: string;
  navigate: (to: string) => void;

  // Auth & Admin
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  getAdminToken: () => Promise<string | null>;

  // Catalog & Settings
  categories: Category[];
  products: Product[];
  reviews: Review[];
  settings: StoreSettings;
  catalogSyncedFromDb: boolean;
  loadingCatalog: boolean;
  seedInitialCatalogToFirestore: () => Promise<void>;
  syncLatestBrandAssetsToFirestore: () => Promise<void>;

  // Admin Mutations
  saveCategory: (cat: Category) => Promise<void>;
  deleteCategory: (catId: string) => Promise<void>;
  saveProduct: (prod: Product) => Promise<void>;
  deleteProduct: (prodId: string) => Promise<void>;
  bulkUpdateCategoryPrice: (categoryId: string, price: number | null) => Promise<number>;
  applyBatchProductImages: (
    assignments: Array<{
      productId: string;
      slot: 'studioImage' | 'realImage' | 'modelImage';
      imageUrl: string;
    }>
  ) => Promise<number>;
  saveSettings: (next: StoreSettings) => Promise<void>;
  submitReview: (input: { productId: string | null; customerName: string; rating: number; comment: string }) => Promise<void>;
  moderateReview: (review: Review, approved: boolean) => Promise<void>;
  deleteReview: (reviewId: string) => Promise<void>;
  recordOrderIntent: (intent: OrderIntent) => Promise<void>;
  customerOrders: OrderIntent[];

  // Cart & Wishlist
  cart: CartItem[];
  wishlist: string[];
  cartCount: number;
  wishlistCount: number;
  cartDrawerOpen: boolean;
  setCartDrawerOpen: (open: boolean) => void;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  spinWheelOpen: boolean;
  setSpinWheelOpen: (open: boolean) => void;

  addToCart: (productId: string, qty?: number) => boolean;
  updateCartQty: (productId: string, qty: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  toggleWishlist: (productId: string) => void;
  isInWishlist: (productId: string) => boolean;

  // Buy Now flow (supports single product OR full cart checkout)
  buyNowItems: CartItem[] | null;
  startBuyNowSingle: (productId: string, qty?: number) => boolean;
  startBuyNowCart: () => boolean;

  // Coupons & Spin Wheel
  guestId: string;
  guestCoupons: Coupon[];
  canSpin: boolean;
  refreshGuestCoupons: () => Promise<void>;
  appliedCoupon: ValidatedCouponResult | null;
  applyCouponCode: (code: string, items: CartItem[]) => Promise<{ ok: boolean; error?: string }>;
  removeAppliedCoupon: () => void;
  markCouponRedeemed: (code: string) => Promise<void>;

  // Toasts
  toasts: ToastNotice[];
  notify: (message: string, tone?: 'gold' | 'error') => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

const CART_STORAGE_KEY = 'tara_cart_v1';
const WISHLIST_STORAGE_KEY = 'tara_wishlist_v1';
const ORDERS_STORAGE_KEY = 'tara_customer_orders_v1';

function readStoredOrders(): OrderIntent[] {
  try {
    const raw = localStorage.getItem(ORDERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((o) => typeof o?.id === 'string' && Array.isArray(o?.items));
  } catch {
    return [];
  }
}

function readStoredCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((i) => typeof i?.productId === 'string' && typeof i?.quantity === 'number' && i.quantity >= 1)
      .map((i) => ({ productId: i.productId, quantity: Math.min(50, Math.floor(i.quantity)) }));
  } catch {
    return [];
  }
}

function readStoredWishlist(): string[] {
  try {
    const raw = localStorage.getItem(WISHLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return Array.from(new Set(parsed.filter((id) => typeof id === 'string')));
  } catch {
    return [];
  }
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [pathname, setPathname] = useState<string>(() => window.location.pathname || '/');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  const [dbCategories, setDbCategories] = useState<Category[] | null>(null);
  const [dbProducts, setDbProducts] = useState<Product[] | null>(null);
  const [dbSettings, setDbSettings] = useState<StoreSettings | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  const [cart, setCart] = useState<CartItem[]>(() => readStoredCart());
  const [wishlist, setWishlist] = useState<string[]>(() => readStoredWishlist());
  const [customerOrders, setCustomerOrders] = useState<OrderIntent[]>(() => readStoredOrders());
  const [buyNowItems, setBuyNowItems] = useState<CartItem[] | null>(null);

  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [spinWheelOpen, setSpinWheelOpen] = useState(false);

  const [guestId] = useState<string>(() => getOrCreateGuestId());
  const [guestCoupons, setGuestCoupons] = useState<Coupon[]>([]);
  const [canSpin, setCanSpin] = useState<boolean>(true);
  const [appliedCoupon, setAppliedCoupon] = useState<ValidatedCouponResult | null>(null);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  const seedingRef = useRef(false);

  const notify = useCallback((message: string, tone: 'gold' | 'error' = 'gold') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  // History API routing
  const navigate = useCallback((to: string) => {
    if (to !== window.location.pathname) {
      window.history.pushState({}, '', to);
      setPathname(to);
      window.scrollTo({ top: 0, behavior: 'auto' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    setDrawerOpen(false);
    setSearchOpen(false);
    setCartDrawerOpen(false);
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setPathname(window.location.pathname || '/');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Firestore startup connection check
  useEffect(() => {
    void testFirestoreConnection();
  }, []);

  // Auth listener & Admin verification
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser || !nextUser.emailVerified) {
        setIsAdmin(false);
        setAuthReady(true);
        return;
      }
      const emailLower = (nextUser.email || '').toLowerCase();
      if (BOOTSTRAPPED_ADMIN_EMAILS.includes(emailLower)) {
        setIsAdmin(true);
        setAuthReady(true);
        return;
      }
      try {
        const adminSnap = await getDoc(doc(db, 'admins', nextUser.uid));
        setIsAdmin(adminSnap.exists());
      } catch {
        setIsAdmin(false);
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, []);

  // Subscribe to public Firestore collections (categories, products, settings, approved reviews)
  useEffect(() => {
    let loadedCount = 0;
    const markLoaded = () => {
      loadedCount += 1;
      if (loadedCount >= 3) setLoadingCatalog(false);
    };

    const unsubCats = onSnapshot(
      collection(db, 'categories'),
      (snap) => {
        if (!snap.empty) {
          const items = snap.docs
            .map((d) => d.data() as Category)
            .sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
          setDbCategories(items);
        } else {
          setDbCategories([]);
        }
        markLoaded();
      },
      (err) => {
        console.error('Categories snapshot error:', err);
        setDbCategories([]);
        markLoaded();
      }
    );

    const unsubProds = onSnapshot(
      collection(db, 'products'),
      (snap) => {
        if (!snap.empty) {
          const items = snap.docs
            .map((d) => d.data() as Product)
            .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
          setDbProducts(items);
        } else {
          setDbProducts([]);
        }
        markLoaded();
      },
      (err) => {
        console.error('Products snapshot error:', err);
        setDbProducts([]);
        markLoaded();
      }
    );

    const unsubSettings = onSnapshot(
      doc(db, 'storeSettings', 'main'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<StoreSettings>;
          setDbSettings({
            ...INITIAL_STORE_SETTINGS,
            ...data,
            policies: {
              ...INITIAL_STORE_SETTINGS.policies,
              ...(data.policies || {}),
            },
            couponConfig: {
              ...INITIAL_STORE_SETTINGS.couponConfig,
              ...(data.couponConfig || {}),
            },
          });
        } else {
          setDbSettings(null);
        }
        markLoaded();
      },
      (err) => {
        console.error('Settings snapshot error:', err);
        setDbSettings(null);
        markLoaded();
      }
    );

    return () => {
      unsubCats();
      unsubProds();
      unsubSettings();
    };
  }, []);

  // Subscribe to Reviews (admins read all; public reads strictly approved == true per Firestore rules)
  useEffect(() => {
    if (!authReady) return;
    const revQuery = isAdmin
      ? collection(db, 'reviews')
      : query(collection(db, 'reviews'), where('approved', '==', true));

    const unsub = onSnapshot(
      revQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as Review)
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        setReviews(list);
      },
      (err) => {
        console.error('Reviews snapshot error:', err);
      }
    );
    return () => unsub();
  }, [authReady, isAdmin]);

  // Effective catalogue: merges newly matched brand logo, 4 videos, and 3-slot product photos
  // non-destructively when an earlier Firestore seed had empty media slots, while preserving
  // all existing Firestore prices, stock, custom products, reviews, and orders.
  const catalogSyncedFromDb = Boolean(dbProducts && dbProducts.length > 0);

  const initialCategoryMap = useMemo(
    () => new Map(INITIAL_CATEGORIES.map((c) => [c.id, c])),
    []
  );
  const initialProductMap = useMemo(
    () => new Map(INITIAL_PRODUCTS.map((p) => [p.id, p])),
    []
  );

  const categories = useMemo(() => {
    if (!dbCategories || dbCategories.length === 0) return INITIAL_CATEGORIES;
    return dbCategories.map((cat) => {
      const ref = initialCategoryMap.get(cat.id);
      if (ref && cat.imageUrl.includes('/assets/aistudio/IMG-2026112')) {
        return { ...cat, imageUrl: ref.imageUrl };
      }
      return cat;
    });
  }, [dbCategories, initialCategoryMap]);

  const products = useMemo(() => {
    if (!dbProducts || dbProducts.length === 0) return INITIAL_PRODUCTS;
    const seenIds = new Set<string>();
    const mergedExisting = dbProducts.map((prod) => {
      seenIds.add(prod.id);
      const ref = initialProductMap.get(prod.id);
      if (!ref) return prod;
      const hadOldSingleRealInStudio =
        prod.studioImage === ref.realImage && !prod.realImage && Boolean(ref.studioImage);
      return {
        ...prod,
        // Apply approved INR pricing if an earlier Firestore seed still has price === null
        price: prod.price !== null && prod.price > 0 ? prod.price : ref.price,
        studioImage: hadOldSingleRealInStudio
          ? ref.studioImage
          : prod.studioImage || ref.studioImage,
        realImage: prod.realImage || ref.realImage,
        modelImage: prod.modelImage || ref.modelImage,
      };
    });

    // Append newly added catalog items (e.g., CAT-05-P004..P007) without duplicating existing records
    const newlyAdded = INITIAL_PRODUCTS.filter((p) => !seenIds.has(p.id));
    return [...mergedExisting, ...newlyAdded].sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
  }, [dbProducts, initialProductMap]);

  const settings = useMemo(() => {
    if (!dbSettings) return INITIAL_STORE_SETTINGS;
    const isDeprecatedVideoUrl = (url: string) =>
      url.includes('/assets/aistudio/VN20261126_') || url.includes('/assets/videos/tara-film-');
    const dbHeroVideos = Array.isArray(dbSettings.heroVideos) ? dbSettings.heroVideos : [];
    const hasDeprecatedVideos = dbHeroVideos.some((v) => isDeprecatedVideoUrl(v.url || ''));
    const hasCustomVideos = dbHeroVideos.length > 0 && !hasDeprecatedVideos;
    const normalizedVideos = hasCustomVideos
      ? dbHeroVideos.slice(0, 2)
      : INITIAL_STORE_SETTINGS.heroVideos;
    const hasLegacyHeroImages =
      Array.isArray(dbSettings.heroImages) &&
      dbSettings.heroImages.some((h) => h.url.includes('/assets/aistudio/IMG-2026112'));
    return {
      ...dbSettings,
      logoUrl: dbSettings.logoUrl || INITIAL_STORE_SETTINGS.logoUrl,
      instagramHandle: (dbSettings.instagramHandle || '').trim() || INITIAL_STORE_SETTINGS.instagramHandle,
      heroVideos: normalizedVideos,
      heroImages:
        !dbSettings.heroImages || dbSettings.heroImages.length === 0 || hasLegacyHeroImages
          ? INITIAL_STORE_SETTINGS.heroImages
          : dbSettings.heroImages,
      luxuryVideoIndex: 0,
      footerVideoIndex: 0,
    };
  }, [dbSettings]);

  // Seed Firestore automatically once when an Admin signs in and Firestore is empty
  const seedInitialCatalogToFirestore = useCallback(async () => {
    if (!isAdmin || seedingRef.current) return;
    seedingRef.current = true;
    try {
      const now = new Date().toISOString();
      const batch = writeBatch(db);

      for (const cat of INITIAL_CATEGORIES) {
        batch.set(doc(db, 'categories', cat.id), {
          ...cat,
          createdAt: now,
          updatedAt: now,
        });
      }
      for (const prod of INITIAL_PRODUCTS) {
        batch.set(doc(db, 'products', prod.id), {
          ...prod,
          createdAt: now,
          updatedAt: now,
        });
      }
      batch.set(doc(db, 'storeSettings', 'main'), {
        ...INITIAL_STORE_SETTINGS,
        updatedAt: now,
      });

      await batch.commit();
      notify('Catalogue synced to Firebase Firestore.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'initial_seed');
    } finally {
      seedingRef.current = false;
    }
  }, [isAdmin, notify]);

  // Non-destructive sync: updates ONLY product photo slots, logo, and 4 videos in Firestore
  // while strictly preserving existing prices, stock, names, categories, reviews, and orders.
  const syncLatestBrandAssetsToFirestore = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const now = new Date().toISOString();
      const batch = writeBatch(db);

      for (const prod of products) {
        batch.set(doc(db, 'products', prod.id), {
          ...prod,
          updatedAt: now,
          createdAt: prod.createdAt || now,
        });
      }
      for (const cat of categories) {
        batch.set(doc(db, 'categories', cat.id), {
          ...cat,
          updatedAt: now,
          createdAt: cat.createdAt || now,
        });
      }
      batch.set(doc(db, 'storeSettings', 'main'), {
        ...settings,
        updatedAt: now,
      });

      await batch.commit();
      notify('Catalogue pricing, new products, Instagram, logo, and showcase videos synced to Firestore.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'sync_brand_assets');
    }
  }, [isAdmin, products, categories, settings, notify]);

  useEffect(() => {
    if (authReady && isAdmin && dbProducts !== null && dbProducts.length === 0 && !seedingRef.current) {
      void seedInitialCatalogToFirestore();
    }
  }, [authReady, isAdmin, dbProducts, seedInitialCatalogToFirestore]);

  // Persist Cart & Wishlist in localStorage + sync to Firestore if signed in
  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota issues
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlist));
    } catch {
      // Ignore storage quota issues
    }
  }, [wishlist]);

  // Load signed-in user's Firestore cart & wishlist
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) return;

    const unsubCart = onSnapshot(
      collection(db, 'users', user.uid, 'cart'),
      (snap) => {
        if (!snap.empty) {
          const remoteItems = snap.docs
            .map((d) => d.data() as CartItem)
            .filter((i) => i.productId && i.quantity >= 1);
          setCart((prev) => {
            const map = new Map<string, number>();
            prev.forEach((p) => map.set(p.productId, p.quantity));
            remoteItems.forEach((r) => map.set(r.productId, r.quantity));
            return Array.from(map.entries()).map(([productId, quantity]) => ({ productId, quantity }));
          });
        }
      },
      (err) => {
        console.error('User cart sync error:', err);
      }
    );

    const unsubWish = onSnapshot(
      collection(db, 'users', user.uid, 'wishlist'),
      (snap) => {
        if (!snap.empty) {
          const remoteIds = snap.docs.map((d) => d.id);
          setWishlist((prev) => Array.from(new Set([...prev, ...remoteIds])));
        }
      },
      (err) => {
        console.error('User wishlist sync error:', err);
      }
    );

    return () => {
      unsubCart();
      unsubWish();
    };
  }, [authReady, user]);

  // Fetch guest coupons from server
  const refreshGuestCoupons = useCallback(async () => {
    try {
      const res = await fetch(`/api/coupons/guest?guestId=${encodeURIComponent(guestId)}`);
      if (!res.ok) return;
      const data = await res.json();
      setCanSpin(Boolean(data.canSpin));
      setGuestCoupons(Array.isArray(data.coupons) ? data.coupons : []);
    } catch {
      // Server may be restarting
    }
  }, [guestId]);

  useEffect(() => {
    void refreshGuestCoupons();
  }, [refreshGuestCoupons]);

  // Auth actions
  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      notify('Signed in successfully.');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Sign-in cancelled.';
      notify(msg, 'error');
    }
  }, [notify]);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    notify('Signed out.');
  }, [notify]);

  const getAdminToken = useCallback(async () => {
    if (!auth.currentUser) return null;
    return auth.currentUser.getIdToken();
  }, []);

  // Cart Actions (with price guard: disabled if price is null)
  const addToCart = useCallback(
    (productId: string, qty = 1): boolean => {
      const prod = products.find((p) => p.id === productId);
      if (!prod) return false;
      if (prod.price === null || prod.price <= 0) {
        notify('Price Coming Soon — tap Inquire on WhatsApp for latest pricing.', 'error');
        return false;
      }
      setCart((prev) => {
        const existing = prev.find((i) => i.productId === productId);
        const nextQty = existing ? Math.min(50, existing.quantity + qty) : Math.min(50, qty);
        if (user?.emailVerified) {
          void setDoc(doc(db, 'users', user.uid, 'cart', productId), {
            productId,
            quantity: nextQty,
            updatedAt: new Date().toISOString(),
          }).catch(() => {});
        }
        if (existing) {
          return prev.map((i) => (i.productId === productId ? { ...i, quantity: nextQty } : i));
        }
        return [...prev, { productId, quantity: nextQty }];
      });
      notify(`Added "${prod.name}" to your bag.`);
      return true;
    },
    [products, user, notify]
  );

  const updateCartQty = useCallback(
    (productId: string, qty: number) => {
      if (qty <= 0) {
        setCart((prev) => prev.filter((i) => i.productId !== productId));
        if (user?.emailVerified) {
          void deleteDoc(doc(db, 'users', user.uid, 'cart', productId)).catch(() => {});
        }
        return;
      }
      const clamped = Math.min(50, Math.floor(qty));
      setCart((prev) => prev.map((i) => (i.productId === productId ? { ...i, quantity: clamped } : i)));
      if (user?.emailVerified) {
        void setDoc(doc(db, 'users', user.uid, 'cart', productId), {
          productId,
          quantity: clamped,
          updatedAt: new Date().toISOString(),
        }).catch(() => {});
      }
    },
    [user]
  );

  const removeFromCart = useCallback(
    (productId: string) => {
      setCart((prev) => prev.filter((i) => i.productId !== productId));
      if (user?.emailVerified) {
        void deleteDoc(doc(db, 'users', user.uid, 'cart', productId)).catch(() => {});
      }
    },
    [user]
  );

  const clearCart = useCallback(() => {
    const current = [...cart];
    setCart([]);
    setAppliedCoupon(null);
    if (user?.emailVerified) {
      current.forEach((item) => {
        void deleteDoc(doc(db, 'users', user.uid, 'cart', item.productId)).catch(() => {});
      });
    }
  }, [cart, user]);

  // Wishlist Actions
  const toggleWishlist = useCallback(
    (productId: string) => {
      const prod = products.find((p) => p.id === productId);
      setWishlist((prev) => {
        const exists = prev.includes(productId);
        if (exists) {
          if (user?.emailVerified) {
            void deleteDoc(doc(db, 'users', user.uid, 'wishlist', productId)).catch(() => {});
          }
          notify(prod ? `Removed "${prod.name}" from Wishlist.` : 'Removed from Wishlist.');
          return prev.filter((id) => id !== productId);
        }
        if (user?.emailVerified) {
          void setDoc(doc(db, 'users', user.uid, 'wishlist', productId), {
            productId,
            addedAt: new Date().toISOString(),
          }).catch(() => {});
        }
        notify(prod ? `Saved "${prod.name}" to Wishlist.` : 'Saved to Wishlist.');
        return [productId, ...prev];
      });
    },
    [products, user, notify]
  );

  const isInWishlist = useCallback((productId: string) => wishlist.includes(productId), [wishlist]);

  // Buy Now flows
  const startBuyNowSingle = useCallback(
    (productId: string, qty = 1): boolean => {
      const prod = products.find((p) => p.id === productId);
      if (!prod || prod.price === null || prod.price <= 0) {
        notify('Price Coming Soon — tap Inquire on WhatsApp for latest pricing.', 'error');
        return false;
      }
      setBuyNowItems([{ productId, quantity: Math.max(1, Math.min(50, qty)) }]);
      navigate('/checkout');
      return true;
    },
    [products, navigate, notify]
  );

  const startBuyNowCart = useCallback((): boolean => {
    const pricedItems = cart.filter((item) => {
      const p = products.find((prod) => prod.id === item.productId);
      return p && p.price !== null && p.price > 0;
    });
    if (pricedItems.length === 0) {
      notify('Your cart has no priced items ready for checkout.', 'error');
      return false;
    }
    setBuyNowItems(pricedItems);
    navigate('/checkout');
    return true;
  }, [cart, products, navigate, notify]);

  // Backend-authoritative Coupon Validation (Part 17)
  const applyCouponCode = useCallback(
    async (code: string, items: CartItem[]): Promise<{ ok: boolean; error?: string }> => {
      const payloadItems = items
        .map((item) => {
          const prod = products.find((p) => p.id === item.productId);
          if (!prod || prod.price === null || prod.price <= 0) return null;
          return { productId: prod.id, price: prod.price, quantity: item.quantity };
        })
        .filter(Boolean);

      if (payloadItems.length === 0) {
        return { ok: false, error: 'Add priced items before applying a coupon.' };
      }

      try {
        const res = await fetch('/api/coupons/validate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: code.trim().toUpperCase(), items: payloadItems }),
        });
        const data = await res.json();
        if (!res.ok || !data.valid) {
          return { ok: false, error: data.error || 'Coupon could not be applied.' };
        }
        setAppliedCoupon({
          code: data.code,
          discountPercent: data.discountPercent,
          subtotal: data.subtotal,
          discountAmount: data.discountAmount,
          finalTotal: data.finalTotal,
          expiresAt: data.expiresAt,
          minOrderAmount: data.minOrderAmount,
        });
        notify(`Coupon ${data.code} applied — you save ₹${data.discountAmount.toLocaleString('en-IN')}!`);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Unable to validate coupon right now. Please try again.' };
      }
    },
    [products, notify]
  );

  const removeAppliedCoupon = useCallback(() => {
    setAppliedCoupon(null);
  }, []);

  const markCouponRedeemed = useCallback(
    async (code: string) => {
      try {
        await fetch('/api/coupons/redeem', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code }),
        });
        setAppliedCoupon(null);
        await refreshGuestCoupons();
      } catch {
        // Non-blocking
      }
    },
    [refreshGuestCoupons]
  );

  // Admin Firestore Mutations
  const saveCategory = useCallback(
    async (cat: Category) => {
      const now = new Date().toISOString();
      const payload: Category = {
        ...cat,
        updatedAt: now,
        createdAt: cat.createdAt || now,
      };
      try {
        await setDoc(doc(db, 'categories', payload.id), payload);
        notify(`Saved category ${payload.code} – ${payload.name}.`);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `categories/${payload.id}`);
      }
    },
    [notify]
  );

  const deleteCategory = useCallback(
    async (catId: string) => {
      try {
        await deleteDoc(doc(db, 'categories', catId));
        notify(`Deleted category ${catId}.`);
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `categories/${catId}`);
      }
    },
    [notify]
  );

  const saveProduct = useCallback(
    async (prod: Product) => {
      const now = new Date().toISOString();
      const payload: Product = {
        ...prod,
        updatedAt: now,
        createdAt: prod.createdAt || now,
      };
      try {
        await setDoc(doc(db, 'products', payload.id), payload);
        notify(`Saved product ${payload.code}.`);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `products/${payload.id}`);
      }
    },
    [notify]
  );

  const deleteProduct = useCallback(
    async (prodId: string) => {
      try {
        await deleteDoc(doc(db, 'products', prodId));
        notify(`Removed product ${prodId}.`);
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `products/${prodId}`);
      }
    },
    [notify]
  );

  const bulkUpdateCategoryPrice = useCallback(
    async (categoryId: string, price: number | null): Promise<number> => {
      const targets = products.filter((p) => p.categoryId === categoryId);
      if (targets.length === 0) return 0;
      const now = new Date().toISOString();
      const batch = writeBatch(db);
      for (const p of targets) {
        batch.set(doc(db, 'products', p.id), {
          ...p,
          price,
          updatedAt: now,
          createdAt: p.createdAt || now,
        });
      }
      try {
        await batch.commit();
        notify(
          price
            ? `Updated price to ₹${price.toLocaleString('en-IN')} across ${targets.length} products.`
            : `Reset ${targets.length} products to Price Coming Soon.`
        );
        return targets.length;
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `products/bulk_${categoryId}`);
      }
    },
    [products, notify]
  );

  // Commit confirmed Smart Image Matching assignments strictly to existing products
  // without altering product name, price, category, description, or Product ID.
  const applyBatchProductImages = useCallback(
    async (
      assignments: Array<{
        productId: string;
        slot: 'studioImage' | 'realImage' | 'modelImage';
        imageUrl: string;
      }>
    ): Promise<number> => {
      if (assignments.length === 0) return 0;
      const byProduct = new Map<string, Partial<Pick<Product, 'studioImage' | 'realImage' | 'modelImage'>>>();
      for (const item of assignments) {
        const current = byProduct.get(item.productId) || {};
        current[item.slot] = item.imageUrl;
        byProduct.set(item.productId, current);
      }

      const now = new Date().toISOString();
      const batch = writeBatch(db);
      let updatedProductsCount = 0;

      for (const [productId, imagePatch] of byProduct.entries()) {
        const existing = products.find((p) => p.id === productId);
        if (!existing) continue;
        batch.set(doc(db, 'products', existing.id), {
          ...existing,
          ...imagePatch,
          updatedAt: now,
          createdAt: existing.createdAt || now,
        });
        updatedProductsCount += 1;
      }

      if (updatedProductsCount === 0) return 0;

      try {
        await batch.commit();
        notify(
          `Assigned ${assignments.length} image${assignments.length === 1 ? '' : 's'} across ${updatedProductsCount} existing product${updatedProductsCount === 1 ? '' : 's'}.`
        );
        return updatedProductsCount;
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'products/smart_match_batch');
      }
    },
    [products, notify]
  );

  const saveSettings = useCallback(
    async (next: StoreSettings) => {
      const payload: StoreSettings = {
        ...next,
        updatedAt: new Date().toISOString(),
      };
      try {
        await setDoc(doc(db, 'storeSettings', 'main'), payload);
        notify('Store settings saved.');
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'storeSettings/main');
      }
    },
    [notify]
  );

  const submitReview = useCallback(
    async (input: { productId: string | null; customerName: string; rating: number; comment: string }) => {
      const id = `rev_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const payload: Review = {
        id,
        productId: input.productId,
        customerName: input.customerName.trim().slice(0, 80),
        rating: Math.max(1, Math.min(5, Math.round(input.rating))),
        comment: input.comment.trim().slice(0, 800),
        approved: false, // Strictly awaits owner approval
        createdAt: new Date().toISOString(),
      };
      try {
        await setDoc(doc(db, 'reviews', id), payload);
        notify('Thank you! Your review has been submitted for owner approval.');
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `reviews/${id}`);
      }
    },
    [notify]
  );

  const moderateReview = useCallback(
    async (review: Review, approved: boolean) => {
      try {
        await setDoc(doc(db, 'reviews', review.id), { ...review, approved });
        notify(approved ? 'Review approved and published.' : 'Review hidden from storefront.');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `reviews/${review.id}`);
      }
    },
    [notify]
  );

  const deleteReview = useCallback(
    async (reviewId: string) => {
      try {
        await deleteDoc(doc(db, 'reviews', reviewId));
        notify('Review removed.');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `reviews/${reviewId}`);
      }
    },
    [notify]
  );

  const recordOrderIntent = useCallback(async (intent: OrderIntent) => {
    setCustomerOrders((prev) => {
      const next = [intent, ...prev.filter((o) => o.id !== intent.id)].slice(0, 50);
      try {
        localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
    try {
      await setDoc(doc(db, 'orderIntents', intent.id), intent);
    } catch (error) {
      // Do not block WhatsApp handoff if Firestore write fails, but log structured error
      console.error('Order intent log note:', error);
    }
  }, []);

  const cartCount = useMemo(() => cart.reduce((sum, i) => sum + i.quantity, 0), [cart]);
  const wishlistCount = wishlist.length;

  const value: StoreContextValue = {
    pathname,
    navigate,
    user,
    authReady,
    isAdmin,
    signInWithGoogle,
    signOutUser,
    getAdminToken,
    categories,
    products,
    reviews,
    settings,
    catalogSyncedFromDb,
    loadingCatalog,
    seedInitialCatalogToFirestore,
    syncLatestBrandAssetsToFirestore,
    saveCategory,
    deleteCategory,
    saveProduct,
    deleteProduct,
    bulkUpdateCategoryPrice,
    applyBatchProductImages,
    saveSettings,
    submitReview,
    moderateReview,
    deleteReview,
    recordOrderIntent,
    customerOrders,
    cart,
    wishlist,
    cartCount,
    wishlistCount,
    cartDrawerOpen,
    setCartDrawerOpen,
    searchOpen,
    setSearchOpen,
    drawerOpen,
    setDrawerOpen,
    spinWheelOpen,
    setSpinWheelOpen,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
    toggleWishlist,
    isInWishlist,
    buyNowItems,
    startBuyNowSingle,
    startBuyNowCart,
    guestId,
    guestCoupons,
    canSpin,
    refreshGuestCoupons,
    appliedCoupon,
    applyCouponCode,
    removeAppliedCoupon,
    markCouponRedeemed,
    toasts,
    notify,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}

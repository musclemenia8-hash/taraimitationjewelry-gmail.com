import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Database,
  Film,
  FolderKanban,
  LogOut,
  Package,
  Plus,
  ShieldCheck,
  Sparkles,
  Star,
  Tag,
  Trash2,
  Upload,
} from 'lucide-react';
import { collection, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useStore } from '../context/StoreContext';
import { SmartImageMatchingPanel } from '../components/SmartImageMatchingPanel';
import { formatINR, updateDocumentMeta } from '../lib/format';
import type {
  Category,
  CategoryIconKey,
  Coupon,
  CouponConfig,
  OrderIntent,
  Product,
  StoreSettings,
} from '../types/store';

type AdminTab = 'products' | 'smart-match' | 'categories' | 'media' | 'coupons' | 'reviews' | 'orders';

export const AdminDashboardPage: React.FC = () => {
  const {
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
    seedInitialCatalogToFirestore,
    syncLatestBrandAssetsToFirestore,
    saveCategory,
    deleteCategory,
    saveProduct,
    deleteProduct,
    bulkUpdateCategoryPrice,
    saveSettings,
    moderateReview,
    deleteReview,
    notify,
  } = useStore();

  const [tab, setTab] = useState<AdminTab>('products');
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);

  // Product editor state
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [bulkCatId, setBulkCatId] = useState<string>(categories[0]?.id || 'CAT-01');
  const [bulkPriceInput, setBulkPriceInput] = useState<string>('');
  const [productFilterCat, setProductFilterCat] = useState<string>('ALL');

  // Category editor state
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);

  // Settings / Media draft
  const [draftSettings, setDraftSettings] = useState<StoreSettings>(settings);
  useEffect(() => {
    setDraftSettings(settings);
  }, [settings]);

  // Admin Coupons state (fetched from Express backend with Firebase ID Token)
  const [adminCoupons, setAdminCoupons] = useState<Coupon[]>([]);
  const [couponConfig, setCouponConfig] = useState<CouponConfig>(settings.couponConfig);
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponPercent, setNewCouponPercent] = useState('5');
  const [newCouponMinOrder, setNewCouponMinOrder] = useState('0');
  const [newCouponExpiryDays, setNewCouponExpiryDays] = useState('14');

  // Admin Orders from Firestore
  const [orderIntents, setOrderIntents] = useState<OrderIntent[]>([]);

  // Owner Manual Genuine Review entry
  const [manualRevName, setManualRevName] = useState('');
  const [manualRevRating, setManualRevRating] = useState(5);
  const [manualRevComment, setManualRevComment] = useState('');

  useEffect(() => {
    updateDocumentMeta('Owner Admin Dashboard – Tara Imitation Jewelry');
  }, []);

  // Load admin orders when signed in as admin
  useEffect(() => {
    if (!isAdmin) return;
    const unsub = onSnapshot(
      collection(db, 'orderIntents'),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as OrderIntent)
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        setOrderIntents(list);
      },
      (err) => console.error('Order intents snapshot error:', err)
    );
    return () => unsub();
  }, [isAdmin]);

  const fetchAdminCoupons = useCallback(async () => {
    if (!isAdmin) return;
    const token = await getAdminToken();
    if (!token) return;
    try {
      const res = await fetch('/api/admin/coupons', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      setAdminCoupons(Array.isArray(data.coupons) ? data.coupons : []);
      if (data.config) setCouponConfig(data.config);
    } catch {
      // Ignore transient error
    }
  }, [isAdmin, getAdminToken]);

  useEffect(() => {
    if (isAdmin && tab === 'coupons') {
      void fetchAdminCoupons();
    }
  }, [isAdmin, tab, fetchAdminCoupons]);

  // Secure Media Upload Helper
  const uploadMediaFile = async (file: File, key: string): Promise<string | null> => {
    const token = await getAdminToken();
    if (!token) {
      notify('Please sign in again as owner.', 'error');
      return null;
    }
    setUploadingKey(key);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      });
      const data = await res.json();
      if (!res.ok || !data.url) {
        notify(data.error || 'Upload failed.', 'error');
        return null;
      }
      notify('Media uploaded successfully.');
      return data.url as string;
    } catch {
      notify('Upload failed. Please check file format & size.', 'error');
      return null;
    } finally {
      setUploadingKey(null);
    }
  };

  // --- Auth Gate ---
  if (!authReady) {
    return (
      <main className="max-w-xl mx-auto px-4 py-20 text-center text-sm text-[#3B2923] font-medium">
        Verifying owner session...
      </main>
    );
  }

  if (!user || !isAdmin) {
    return (
      <main className="max-w-lg mx-auto px-4 py-16">
        <div className="rounded-2xl bg-[#F8F0E7] border border-[#C98791]/55 p-7 sm:p-9 text-center space-y-5 shadow-[0_14px_34px_rgba(73,57,44,0.12)]">
          <div className="w-14 h-14 mx-auto rounded-full bg-[#F3DADD] border border-[#C98791] flex items-center justify-center text-[#AD707B]">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <div>
            <p className="text-xs tracking-[0.2em] text-[#AD707B] font-semibold uppercase">Owner Access Only</p>
            <h1 className="mt-1 font-serif text-3xl font-semibold text-[#3B2923]">
              Admin Dashboard
            </h1>
            <p className="mt-2 text-sm text-[#59443D] leading-relaxed">
              Sign in with your authorized Google owner account to manage Tara Imitation Jewelry products, pricing, categories, media uploads, coupons, and reviews.
            </p>
          </div>

          {user && !isAdmin && (
            <div className="p-3.5 rounded-xl bg-[#F3DADD] border border-[#AD707B]/45 text-xs text-[#AD707B]">
              Signed in as <strong>{user.email}</strong>, which does not have owner admin privileges. Please sign in with the authorized owner Google account.
            </div>
          )}

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="w-full py-3 rounded-xl bg-[#C98791] text-[#FFF8F0] text-sm font-bold hover:bg-[#AD707B] transition-colors"
            >
              Sign in with Google
            </button>
            {user && (
              <button
                type="button"
                onClick={() => void signOutUser()}
                className="w-full py-2.5 rounded-xl bg-[#FFF8F0] border border-[#C98791] text-xs font-semibold text-[#AD707B] hover:bg-[#F3DADD]"
              >
                Sign Out
              </button>
            )}
          </div>
        </div>
      </main>
    );
  }

  // --- Admin Helpers ---
  const filteredProducts = useMemo(() => {
    if (productFilterCat === 'ALL') return products;
    return products.filter((p) => p.categoryId === productFilterCat);
  }, [products, productFilterCat]);

  const startNewProduct = () => {
    const defaultCat = categories[0];
    const catCode = defaultCat?.code || 'CAT-01';
    const nextNum = products.filter((p) => p.categoryCode === catCode).length + 1;
    const code = `${catCode}-P${String(nextNum).padStart(3, '0')}`;
    setEditingProduct({
      id: code,
      code,
      name: '',
      categoryId: defaultCat?.id || 'CAT-01',
      categoryCode: catCode,
      categoryName: defaultCat?.name || 'Temple Jewellery',
      price: null,
      description: '',
      studioImage: null,
      modelImage: null,
      realImage: null,
      specifications: { jewelleryType: '', finish: '', stones: '', pearls: '', occasion: '', contents: '' },
      stock: null,
      isBestSeller: false,
      isNewArrival: true,
      active: true,
      sortOrder: products.length + 1,
    });
  };

  const handleSaveProductForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    const cat = categories.find((c) => c.id === editingProduct.categoryId);
    const cleanedCode = editingProduct.code.trim().toUpperCase();
    await saveProduct({
      ...editingProduct,
      id: editingProduct.id || cleanedCode,
      code: cleanedCode,
      categoryCode: cat?.code || editingProduct.categoryCode,
      categoryName: cat?.name || editingProduct.categoryName,
    });
    setEditingProduct(null);
  };

  const startNewCategory = () => {
    const nextIdx = categories.length + 1;
    const code = `CAT-${String(nextIdx).padStart(2, '0')}`;
    setEditingCategory({
      id: code,
      code,
      name: '',
      slug: '',
      description: '',
      imageUrl: '',
      iconKey: 'necklace',
      sortOrder: nextIdx,
      active: true,
    });
  };

  const handleSaveCategoryForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCategory) return;
    const slug =
      editingCategory.slug.trim() ||
      editingCategory.name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
    await saveCategory({
      ...editingCategory,
      id: editingCategory.id || editingCategory.code,
      slug,
    });
    setEditingCategory(null);
  };

  const handleSaveCouponConfig = async () => {
    const token = await getAdminToken();
    if (!token) return;
    const res = await fetch('/api/admin/coupon-config', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(couponConfig),
    });
    if (res.ok) {
      await saveSettings({ ...draftSettings, couponConfig });
      notify('Coupon rules updated.');
    } else {
      notify('Could not update coupon rules.', 'error');
    }
  };

  const handleCreateAdminCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = await getAdminToken();
    if (!token) return;
    const res = await fetch('/api/admin/coupons', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        code: newCouponCode.trim().toUpperCase(),
        discountPercent: Number(newCouponPercent),
        minOrderAmount: Number(newCouponMinOrder) || 0,
        expiryDays: Number(newCouponExpiryDays) || 14,
        singleUse: true,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      notify(`Created coupon ${data.coupon.code}.`);
      setNewCouponCode('');
      await fetchAdminCoupons();
    } else {
      notify(data.error || 'Could not create coupon.', 'error');
    }
  };

  const handleToggleCoupon = async (coupon: Coupon, patch: { active?: boolean; used?: boolean }) => {
    const token = await getAdminToken();
    if (!token) return;
    const res = await fetch(`/api/admin/coupons/${encodeURIComponent(coupon.code)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(patch),
    });
    if (res.ok) await fetchAdminCoupons();
  };

  const handleUpdateOrderStatus = async (order: OrderIntent, status: OrderIntent['status']) => {
    try {
      await setDoc(doc(db, 'orderIntents', order.id), { ...order, status });
      notify(`Order ${order.id} marked as ${status}.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orderIntents/${order.id}`);
    }
  };

  const handleAddApprovedReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (manualRevName.trim().length < 2 || manualRevComment.trim().length < 5) return;
    const id = `rev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    try {
      await setDoc(doc(db, 'reviews', id), {
        id,
        productId: null,
        customerName: manualRevName.trim(),
        rating: manualRevRating,
        comment: manualRevComment.trim(),
        approved: true,
        createdAt: new Date().toISOString(),
      });
      setManualRevName('');
      setManualRevComment('');
      setManualRevRating(5);
      notify('Genuine customer review added and published.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `reviews/${id}`);
    }
  };

  return (
    <main className="max-w-7xl mx-auto px-3 sm:px-6 py-7 sm:py-10 space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#C98791]/40">
        <div>
          <p className="text-xs tracking-[0.2em] text-[#AD707B] font-semibold uppercase">Owner Console · {user.email}</p>
          <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-[#3B2923]">
            Tara Imitation Jewelry Admin
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!catalogSyncedFromDb ? (
            <button
              type="button"
              onClick={() => void seedInitialCatalogToFirestore()}
              className="px-4 py-2 rounded-lg bg-[#D8B66A] text-[#3B2923] text-xs font-bold hover:bg-[#B99146] hover:text-[#FFF8F0] inline-flex items-center gap-1.5 transition-colors"
            >
              <Database className="w-3.5 h-3.5" />
              <span>Sync 25 Products to Firestore</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void syncLatestBrandAssetsToFirestore()}
              className="px-4 py-2 rounded-lg bg-[#D8B66A] text-[#3B2923] text-xs font-bold hover:bg-[#B99146] hover:text-[#FFF8F0] inline-flex items-center gap-1.5 transition-colors"
            >
              <Database className="w-3.5 h-3.5" />
              <span>Sync Prices, New Products &amp; Media</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void signOutUser()}
            className="px-4 py-2 rounded-lg border border-[#C98791] bg-[#AD707B] text-xs font-semibold text-[#FFF8F0] hover:bg-[#C98791] inline-flex items-center gap-1.5 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5 text-[#F3DADD]" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Champagne Ivory Workspace Container for High-Contrast Admin Editing */}
      <div className="rounded-2xl bg-[#F8F0E7] text-[#3B2923] border border-[#C98791]/45 p-4 sm:p-6 shadow-[0_12px_32px_rgba(73,57,44,0.1)] space-y-6">
      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {(
          [
            { id: 'products', label: `Products & Pricing (${products.length})`, icon: Package },
            { id: 'smart-match', label: 'Smart Product Image Matching', icon: Sparkles },
            { id: 'categories', label: `Categories (${categories.length})`, icon: FolderKanban },
            { id: 'media', label: 'Logo, Videos & Banners', icon: Film },
            { id: 'coupons', label: 'Spin & Win Coupons', icon: Tag },
            { id: 'reviews', label: `Reviews (${reviews.length})`, icon: Star },
            { id: 'orders', label: `Orders & Policies (${orderIntents.length})`, icon: ShieldCheck },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-2 transition-colors ${
                active
                  ? 'bg-[#695441] text-[#F6EFE3]'
                  : 'bg-[#F6EFE3] text-[#796750] border border-[#DCCBB1] hover:border-[#C3A477]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* SMART PRODUCT IMAGE MATCHING TAB */}
      {tab === 'smart-match' && <SmartImageMatchingPanel />}

      {/* TAB 1: PRODUCTS & BULK PRICING */}
      {tab === 'products' && (
        <div className="space-y-6">
          {/* Category-Wise Bulk Pricing Card (Part 19) */}
          <section className="rounded-2xl bg-[#F6EFE3] border border-[#C3A477]/60 p-5 space-y-3">
            <h2 className="font-serif text-xl font-semibold text-[#49392C]">
              Category-Wise Pricing Manager
            </h2>
            <p className="text-xs text-[#796750]">
              Set a price across an entire numbered category in one step, or edit individual Product IDs below. Changes immediately reflect on all cards, product pages, cart, and WhatsApp checkout.
            </p>
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="block text-[11px] font-medium text-[#49392C] mb-1">Category</label>
                <select
                  value={bulkCatId}
                  onChange={(e) => setBulkCatId(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-[#EDE2CF] border border-[#D4BFA2] text-sm"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} – {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#49392C] mb-1">Price (INR ₹)</label>
                <input
                  type="number"
                  min={1}
                  max={1000000}
                  value={bulkPriceInput}
                  onChange={(e) => setBulkPriceInput(e.target.value)}
                  placeholder="e.g. 1450"
                  className="w-36 px-3 py-2 rounded-lg bg-[#EDE2CF] border border-[#D4BFA2] text-sm tabular-nums"
                />
              </div>
              <button
                type="button"
                disabled={!bulkPriceInput || Number(bulkPriceInput) <= 0}
                onClick={() => void bulkUpdateCategoryPrice(bulkCatId, Number(bulkPriceInput))}
                className="px-4 py-2 rounded-lg bg-[#695441] text-[#F6EFE3] text-xs font-semibold hover:bg-[#554233] disabled:opacity-45"
              >
                Apply Price to Category
              </button>
              <button
                type="button"
                onClick={() => void bulkUpdateCategoryPrice(bulkCatId, null)}
                className="px-3.5 py-2 rounded-lg border border-[#DCCBB1] text-xs text-[#796750] hover:bg-[#E4D4BC]"
              >
                Reset to Coming Soon
              </button>
            </div>
          </section>

          {/* Product List Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <select
              value={productFilterCat}
              onChange={(e) => setProductFilterCat(e.target.value)}
              className="px-3.5 py-2 rounded-lg bg-[#F6EFE3] border border-[#DCCBB1] text-sm"
            >
              <option value="ALL">All Categories ({products.length})</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} – {c.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={startNewProduct}
              className="px-4 py-2 rounded-lg bg-[#695441] text-[#F6EFE3] text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Product</span>
            </button>
          </div>

          {/* Product Editor Form */}
          {editingProduct && (
            <form
              onSubmit={handleSaveProductForm}
              className="rounded-2xl bg-[#F6EFE3] border border-[#C3A477] p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-2xl font-semibold text-[#49392C]">
                  {products.some((p) => p.id === editingProduct.id)
                    ? `Edit ${editingProduct.code}`
                    : 'Create New Product'}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="text-xs text-[#796750] underline"
                >
                  Close Editor
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Product ID (CAT-XX-PXXX)</label>
                  <input
                    type="text"
                    required
                    pattern="^CAT-[0-9]{2,4}-P[0-9]{3,5}$"
                    value={editingProduct.code}
                    disabled={products.some((p) => p.id === editingProduct.id)}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        code: e.target.value.toUpperCase(),
                        id: e.target.value.toUpperCase(),
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#EDE2CF] border border-[#D4BFA2] text-sm disabled:opacity-60 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Category</label>
                  <select
                    value={editingProduct.categoryId}
                    onChange={(e) => {
                      const cat = categories.find((c) => c.id === e.target.value);
                      setEditingProduct({
                        ...editingProduct,
                        categoryId: e.target.value,
                        categoryCode: cat?.code || editingProduct.categoryCode,
                        categoryName: cat?.name || editingProduct.categoryName,
                      });
                    }}
                    className="w-full px-3 py-2 rounded-lg bg-[#EDE2CF] border border-[#D4BFA2] text-sm"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code} – {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Price (INR ₹ — blank = Coming Soon)</label>
                  <input
                    type="number"
                    min={1}
                    max={1000000}
                    value={editingProduct.price ?? ''}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        price: e.target.value === '' ? null : Number(e.target.value),
                      })
                    }
                    placeholder="Price Coming Soon"
                    className="w-full px-3 py-2 rounded-lg bg-[#EDE2CF] border border-[#D4BFA2] text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium mb-1">Product Name</label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={160}
                    value={editingProduct.name}
                    onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#EDE2CF] border border-[#D4BFA2] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Stock Count (Optional)</label>
                  <input
                    type="number"
                    min={0}
                    max={100000}
                    value={editingProduct.stock ?? ''}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        stock: e.target.value === '' ? null : Number(e.target.value),
                      })
                    }
                    placeholder="Optional"
                    className="w-full px-3 py-2 rounded-lg bg-[#EDE2CF] border border-[#D4BFA2] text-sm tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Description</label>
                <textarea
                  rows={3}
                  maxLength={1500}
                  value={editingProduct.description}
                  onChange={(e) => setEditingProduct({ ...editingProduct, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#EDE2CF] border border-[#D4BFA2] text-sm"
                />
              </div>

              {/* Mandatory 3 Ordered Product Photo Slots: 1. AI Generated -> 2. Real Product -> 3. Model Wearing */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[#E4D4BC]">
                {(
                  [
                    { field: 'studioImage', label: 'Image 1 – AI Generated Product Image' },
                    { field: 'realImage', label: 'Image 2 – Real Product Image' },
                    { field: 'modelImage', label: 'Image 3 – Model Wearing Image' },
                  ] as const
                ).map(({ field, label }) => (
                  <div key={field} className="p-3 rounded-xl bg-[#EDE2CF] border border-[#DCCBB1] space-y-2">
                    <p className="text-xs font-semibold text-[#49392C]">{label}</p>
                    {editingProduct[field] ? (
                      <div className="relative aspect-[4/3] rounded-lg overflow-hidden bg-[#E4D4BC]">
                        <img
                          src={editingProduct[field]!}
                          alt={label}
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => setEditingProduct({ ...editingProduct, [field]: null })}
                          className="absolute top-1.5 right-1.5 px-2 py-0.5 rounded bg-[#49392C]/80 text-[#F6EFE3] text-[10px]"
                        >
                          Remove
                        </button>
                      </div>
                    ) : (
                      <div className="aspect-[4/3] rounded-lg bg-[#E4D4BC]/60 flex items-center justify-center text-xs text-[#796750]">
                        Not uploaded
                      </div>
                    )}
                    <label className="w-full py-1.5 px-3 rounded-lg bg-[#F6EFE3] border border-[#C3A477] text-xs font-medium text-[#49392C] flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[#E4D4BC]">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingKey === field ? 'Uploading...' : 'Upload Photo'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const url = await uploadMediaFile(file, field);
                          if (url) setEditingProduct((prev) => (prev ? { ...prev, [field]: url } : prev));
                        }}
                      />
                    </label>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-2">
                <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingProduct.isBestSeller}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, isBestSeller: e.target.checked })
                    }
                  />
                  <span>Feature in Best Sellers</span>
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingProduct.isNewArrival}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, isNewArrival: e.target.checked })
                    }
                  />
                  <span>Mark as New Arrival</span>
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingProduct.active}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, active: e.target.checked })
                    }
                  />
                  <span>Visible on Storefront</span>
                </label>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-lg bg-[#695441] text-[#F6EFE3] text-sm font-semibold hover:bg-[#554233]"
                >
                  Save Product
                </button>
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="px-4 py-2.5 text-sm text-[#796750]"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {/* Product Table */}
          <div className="rounded-2xl bg-[#F6EFE3] border border-[#DCCBB1] overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-[#F1E8D9] border-b border-[#DCCBB1] text-[#796750]">
                <tr>
                  <th className="py-3 px-4 font-semibold">Product</th>
                  <th className="py-3 px-4 font-semibold">ID</th>
                  <th className="py-3 px-4 font-semibold">Category</th>
                  <th className="py-3 px-4 font-semibold">Price (₹)</th>
                  <th className="py-3 px-4 font-semibold">Flags</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4D4BC]">
                {filteredProducts.map((p) => {
                  const thumb = p.studioImage || p.realImage || p.modelImage;
                  return (
                    <tr key={p.id} className="hover:bg-[#EDE2CF]/60">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-12 rounded bg-[#E4D4BC] overflow-hidden shrink-0">
                            {thumb && <img src={thumb} alt={p.name} className="w-full h-full object-cover" />}
                          </div>
                          <span className="font-medium text-[#49392C] line-clamp-1 max-w-[240px]">
                            {p.name}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 tabular-nums font-mono text-xs text-[#796750]">{p.code}</td>
                      <td className="py-3 px-4 text-xs text-[#796750]">{p.categoryName}</td>
                      <td className="py-3 px-4 tabular-nums font-semibold">
                        {p.price !== null ? formatINR(p.price) : <span className="text-[#8C6A34]">Coming Soon</span>}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#796750]">
                        {[p.isBestSeller && 'Best Seller', p.isNewArrival && 'New', !p.active && 'Hidden']
                          .filter(Boolean)
                          .join(' · ') || 'Standard'}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => setEditingProduct(p)}
                          className="px-3 py-1.5 rounded-lg border border-[#695441] text-[#695441] text-xs font-medium hover:bg-[#E4D4BC]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteProduct(p.id)}
                          aria-label={`Delete ${p.name}`}
                          className="p-1.5 text-[#7D3B2E] hover:bg-[#E4D4BC] rounded-lg align-middle"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: CATEGORIES */}
      {tab === 'categories' && (
        <div className="space-y-5">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={startNewCategory}
              className="px-4 py-2 rounded-lg bg-[#695441] text-[#F6EFE3] text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Add Category</span>
            </button>
          </div>

          {editingCategory && (
            <form
              onSubmit={handleSaveCategoryForm}
              className="rounded-2xl bg-[#F6EFE3] border border-[#C3A477] p-5 space-y-4"
            >
              <h3 className="font-serif text-xl font-semibold text-[#49392C]">
                Category Editor ({editingCategory.code})
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Code (CAT-XX)</label>
                  <input
                    type="text"
                    required
                    pattern="^CAT-[0-9]{2,4}$"
                    value={editingCategory.code}
                    onChange={(e) =>
                      setEditingCategory({
                        ...editingCategory,
                        code: e.target.value.toUpperCase(),
                        id: e.target.value.toUpperCase(),
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#EDE2CF] border border-[#D4BFA2] text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium mb-1">Category Name</label>
                  <input
                    type="text"
                    required
                    value={editingCategory.name}
                    onChange={(e) => setEditingCategory({ ...editingCategory, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#EDE2CF] border border-[#D4BFA2] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Sort Order</label>
                  <input
                    type="number"
                    min={1}
                    max={999}
                    value={editingCategory.sortOrder}
                    onChange={(e) =>
                      setEditingCategory({ ...editingCategory, sortOrder: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#EDE2CF] border border-[#D4BFA2] text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Icon Style</label>
                  <select
                    value={editingCategory.iconKey}
                    onChange={(e) =>
                      setEditingCategory({
                        ...editingCategory,
                        iconKey: e.target.value as CategoryIconKey,
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#EDE2CF] border border-[#D4BFA2] text-sm"
                  >
                    {['temple', 'kundan', 'ranihaar', 'choker', 'bangles', 'ad', 'necklace', 'earrings', 'rings', 'mangalsutra', 'pendants'].map(
                      (k) => (
                        <option key={k} value={k}>
                          {k}
                        </option>
                      )
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Category Cover Image</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={editingCategory.imageUrl}
                      onChange={(e) =>
                        setEditingCategory({ ...editingCategory, imageUrl: e.target.value })
                      }
                      placeholder="/uploads/... or /assets/..."
                      className="flex-1 px-3 py-2 rounded-lg bg-[#EDE2CF] border border-[#D4BFA2] text-xs"
                    />
                    <label className="px-3 py-2 rounded-lg bg-[#F1E8D9] border border-[#C3A477] text-xs font-medium cursor-pointer shrink-0">
                      Upload
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const url = await uploadMediaFile(file, 'cat-cover');
                          if (url) setEditingCategory((c) => (c ? { ...c, imageUrl: url } : c));
                        }}
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <label className="inline-flex items-center gap-2 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={editingCategory.active}
                    onChange={(e) => setEditingCategory({ ...editingCategory, active: e.target.checked })}
                  />
                  <span>Active on Storefront</span>
                </label>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-[#695441] text-[#F6EFE3] text-xs font-semibold"
                >
                  Save Category
                </button>
                <button
                  type="button"
                  onClick={() => setEditingCategory(null)}
                  className="text-xs text-[#796750]"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="p-4 rounded-xl bg-[#F6EFE3] border border-[#DCCBB1] flex items-center gap-3.5"
              >
                <img
                  src={cat.imageUrl}
                  alt={cat.name}
                  className="w-16 h-16 rounded-lg object-cover bg-[#E4D4BC] shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] text-[#8C6A34] tabular-nums">
                    {cat.code} · Order {cat.sortOrder} · {cat.active ? 'Active' : 'Hidden'}
                  </p>
                  <p className="font-serif text-lg font-semibold text-[#49392C] truncate">{cat.name}</p>
                  <div className="flex items-center gap-3 mt-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setEditingCategory(cat)}
                      className="underline text-[#695441]"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteCategory(cat.id)}
                      className="underline text-[#7D3B2E]"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: LOGO, HERO VIDEOS, MODEL IMAGES, BANNERS & SOCIAL */}
      {tab === 'media' && (
        <div className="space-y-6">
          {/* Logo & Social Identity */}
          <section className="rounded-2xl bg-[#F6EFE3] border border-[#DCCBB1] p-5 sm:p-6 space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-[#49392C]">
              Brand Logo, Instagram &amp; Announcements
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="block text-xs font-medium">Original Circular Brand Logo</label>
                <div className="flex items-center gap-3">
                  {draftSettings.logoUrl ? (
                    <img
                      src={draftSettings.logoUrl}
                      alt="Uploaded Original Circular Logo"
                      className="w-16 h-16 rounded-full object-contain bg-[#F6EFE3] border border-[#C3A477]"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-full border border-dashed border-[#B89A69] flex items-center justify-center text-[10px] text-[#796750]">
                      No Logo
                    </div>
                  )}
                  <label className="px-4 py-2 rounded-lg bg-[#695441] text-[#F6EFE3] text-xs font-medium cursor-pointer">
                    {uploadingKey === 'logo' ? 'Uploading...' : 'Upload Original Logo'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const url = await uploadMediaFile(file, 'logo');
                        if (url) setDraftSettings((s) => ({ ...s, logoUrl: url }));
                      }}
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">
                  Exact Instagram Username (Leave blank if none yet)
                </label>
                <input
                  type="text"
                  value={draftSettings.instagramHandle || ''}
                  onChange={(e) =>
                    setDraftSettings({ ...draftSettings, instagramHandle: e.target.value })
                  }
                  placeholder="Enter exact owner Instagram handle"
                  className="w-full px-3.5 py-2 rounded-lg bg-[#EDE2CF] border border-[#D4BFA2] text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">
                Top Announcement Strip Messages (one per line)
              </label>
              <textarea
                rows={4}
                value={(draftSettings.announcements || []).join('\n')}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    announcements: e.target.value
                      .split('\n')
                      .map((l) => l.trim())
                      .filter(Boolean)
                      .slice(0, 8),
                  })
                }
                className="w-full px-3.5 py-2 rounded-lg bg-[#EDE2CF] border border-[#D4BFA2] text-sm"
              />
            </div>
          </section>

          {/* 2 Hero Videos & 3 Hero Model Images */}
          <section className="rounded-2xl bg-[#F6EFE3] border border-[#DCCBB1] p-5 sm:p-6 space-y-5">
            <h2 className="font-serif text-2xl font-semibold text-[#49392C]">
              Hero Videos (Up to 2) &amp; Hero Model Images (Up to 3)
            </h2>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-[#695441]">
                  Hero Showcase Videos ({draftSettings.heroVideos.length}/2)
                </p>
                {draftSettings.heroVideos.length < 2 && (
                  <label className="px-3.5 py-1.5 rounded-lg bg-[#695441] text-[#F6EFE3] text-xs font-medium cursor-pointer">
                    {uploadingKey === 'hero-video' ? 'Uploading...' : '+ Upload Video (MP4/WebM)'}
                    <input
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const url = await uploadMediaFile(file, 'hero-video');
                        if (url) {
                          setDraftSettings((s) => ({
                            ...s,
                            heroVideos: [
                              ...s.heroVideos,
                              {
                                id: `vid_${Date.now()}`,
                                type: 'video' as const,
                                url,
                                title: `Campaign Film ${s.heroVideos.length + 1}`,
                                sortOrder: s.heroVideos.length + 1,
                              },
                            ].slice(0, 2),
                          }));
                        }
                      }}
                    />
                  </label>
                )}
              </div>

              {draftSettings.heroVideos.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {draftSettings.heroVideos.slice(0, 2).map((vid, idx) => (
                    <div key={vid.id} className="p-3 rounded-xl bg-[#EDE2CF] border border-[#DCCBB1] space-y-2">
                      <video src={vid.url} muted controls className="w-full aspect-video rounded-lg bg-black" />
                      <div className="flex items-center justify-between text-xs">
                        <span>Hero Video #{idx + 1}</span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setDraftSettings({
                                ...draftSettings,
                                heroVideos: draftSettings.heroVideos.filter((v) => v.id !== vid.id),
                              })
                            }
                            className="text-[#7D3B2E] underline"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 3 Hero Model Images */}
            <div className="space-y-3 pt-4 border-t border-[#E4D4BC]">
              <p className="text-xs font-semibold text-[#695441]">Hero Product / Model Photographs (3 Slots)</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[0, 1, 2].map((idx) => {
                  const item = draftSettings.heroImages[idx];
                  return (
                    <div key={idx} className="p-3 rounded-xl bg-[#EDE2CF] border border-[#DCCBB1] space-y-2">
                      <p className="text-xs font-medium">Hero Image #{idx + 1}</p>
                      {item?.url && (
                        <img
                          src={item.url}
                          alt={`Hero ${idx + 1}`}
                          className="w-full aspect-[4/3] object-cover rounded-lg"
                        />
                      )}
                      <label className="w-full py-1.5 rounded-lg bg-[#F6EFE3] border border-[#C3A477] text-xs font-medium flex items-center justify-center cursor-pointer">
                        {uploadingKey === `hero-img-${idx}` ? 'Uploading...' : 'Replace Image'}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            const url = await uploadMediaFile(file, `hero-img-${idx}`);
                            if (url) {
                              setDraftSettings((s) => {
                                const next = [...s.heroImages];
                                next[idx] = {
                                  id: `hero-img-${idx + 1}`,
                                  type: 'image',
                                  url,
                                  title: next[idx]?.title || `Campaign Feature ${idx + 1}`,
                                  sortOrder: idx + 1,
                                };
                                return { ...s, heroImages: next };
                              });
                            }
                          }}
                        />
                      </label>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 3 Promotional / Discount Banners */}
            <div className="space-y-3 pt-4 border-t border-[#E4D4BC]">
              <p className="text-xs font-semibold text-[#695441]">
                Three Homepage Promotional / Discount Banners
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {([1, 2, 3] as const).map((slotNum) => {
                  const b = draftSettings.banners.find((x) => x.slotIndex === slotNum);
                  return (
                    <div key={slotNum} className="p-3 rounded-xl bg-[#EDE2CF] border border-[#DCCBB1] space-y-2">
                      <p className="text-xs font-medium">Banner Slot #{slotNum}</p>
                      {b?.imageUrl ? (
                        <img
                          src={b.imageUrl}
                          alt={`Banner ${slotNum}`}
                          className="w-full aspect-[16/9] object-cover rounded-lg"
                        />
                      ) : (
                        <div className="w-full aspect-[16/9] rounded-lg bg-[#E4D4BC]/70 flex items-center justify-center text-[11px] text-[#796750]">
                          Using brand editorial frame
                        </div>
                      )}
                      <label className="w-full py-1.5 rounded-lg bg-[#F6EFE3] border border-[#C3A477] text-xs font-medium flex items-center justify-center cursor-pointer">
                        {uploadingKey === `banner-${slotNum}` ? 'Uploading...' : 'Upload Banner Artwork'}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            const url = await uploadMediaFile(file, `banner-${slotNum}`);
                            if (url) {
                              setDraftSettings((s) => ({
                                ...s,
                                banners: s.banners.map((x) =>
                                  x.slotIndex === slotNum ? { ...x, imageUrl: url } : x
                                ),
                              }));
                            }
                          }}
                        />
                      </label>
                    </div>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => void saveSettings(draftSettings)}
              className="px-6 py-2.5 rounded-xl bg-[#695441] text-[#F6EFE3] text-sm font-semibold hover:bg-[#554233]"
            >
              Save Media &amp; Brand Settings
            </button>
          </section>
        </div>
      )}

      {/* TAB 4: COUPON MANAGEMENT */}
      {tab === 'coupons' && (
        <div className="space-y-6">
          <section className="rounded-2xl bg-[#F6EFE3] border border-[#DCCBB1] p-5 sm:p-6 space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-[#49392C]">
              Spin &amp; Win Coupon Rules
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">Default Expiry (Days)</label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={couponConfig.defaultExpiryDays}
                  onChange={(e) =>
                    setCouponConfig({ ...couponConfig, defaultExpiryDays: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#EDE2CF] border border-[#D4BFA2] text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Minimum Order (₹)</label>
                <input
                  type="number"
                  min={0}
                  max={500000}
                  value={couponConfig.minOrderAmount}
                  onChange={(e) =>
                    setCouponConfig({ ...couponConfig, minOrderAmount: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#EDE2CF] border border-[#D4BFA2] text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Max Spins Per Guest</label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={couponConfig.maxSpinsPerGuest}
                  onChange={(e) =>
                    setCouponConfig({ ...couponConfig, maxSpinsPerGuest: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#EDE2CF] border border-[#D4BFA2] text-sm tabular-nums"
                />
              </div>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() => void handleSaveCouponConfig()}
                  className="w-full py-2 rounded-lg bg-[#695441] text-[#F6EFE3] text-xs font-semibold"
                >
                  Save Rules
                </button>
              </div>
            </div>
          </section>

          <form
            onSubmit={handleCreateAdminCoupon}
            className="rounded-2xl bg-[#F6EFE3] border border-[#DCCBB1] p-5 flex flex-wrap items-end gap-3"
          >
            <div>
              <label className="block text-xs font-medium mb-1">New Coupon Code</label>
              <input
                type="text"
                required
                value={newCouponCode}
                onChange={(e) => setNewCouponCode(e.target.value.toUpperCase())}
                placeholder="TARA10-VIP"
                className="px-3 py-2 rounded-lg bg-[#EDE2CF] border border-[#D4BFA2] text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Discount % (1–15)</label>
              <input
                type="number"
                min={1}
                max={15}
                value={newCouponPercent}
                onChange={(e) => setNewCouponPercent(e.target.value)}
                className="w-28 px-3 py-2 rounded-lg bg-[#EDE2CF] border border-[#D4BFA2] text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Min Order ₹</label>
              <input
                type="number"
                min={0}
                value={newCouponMinOrder}
                onChange={(e) => setNewCouponMinOrder(e.target.value)}
                className="w-28 px-3 py-2 rounded-lg bg-[#EDE2CF] border border-[#D4BFA2] text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Valid Days</label>
              <input
                type="number"
                min={1}
                max={365}
                value={newCouponExpiryDays}
                onChange={(e) => setNewCouponExpiryDays(e.target.value)}
                className="w-24 px-3 py-2 rounded-lg bg-[#EDE2CF] border border-[#D4BFA2] text-sm tabular-nums"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#695441] text-[#F6EFE3] text-xs font-semibold"
            >
              Issue Coupon
            </button>
          </form>

          <div className="rounded-2xl bg-[#F6EFE3] border border-[#DCCBB1] overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-[#F1E8D9] border-b border-[#DCCBB1] text-[#796750]">
                <tr>
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Discount</th>
                  <th className="py-3 px-4">Min Order</th>
                  <th className="py-3 px-4">Expires</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4D4BC]">
                {adminCoupons.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-[#796750]">
                      No Spin &amp; Win or manual coupons issued yet.
                    </td>
                  </tr>
                ) : (
                  adminCoupons.map((c) => (
                    <tr key={c.code}>
                      <td className="py-3 px-4 font-mono font-semibold">{c.code}</td>
                      <td className="py-3 px-4 tabular-nums">{c.discountPercent}% OFF</td>
                      <td className="py-3 px-4 tabular-nums">{formatINR(c.minOrderAmount)}</td>
                      <td className="py-3 px-4 text-xs">
                        {new Date(c.expiresAt).toLocaleDateString('en-IN')}
                      </td>
                      <td className="py-3 px-4 text-xs">
                        {c.used ? 'Used' : c.active ? 'Active' : 'Disabled'}
                      </td>
                      <td className="py-3 px-4 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => void handleToggleCoupon(c, { active: !c.active })}
                          className="underline text-xs text-[#695441]"
                        >
                          {c.active ? 'Disable' : 'Enable'}
                        </button>
                        {c.used && (
                          <button
                            type="button"
                            onClick={() => void handleToggleCoupon(c, { used: false })}
                            className="underline text-xs text-[#796750]"
                          >
                            Reset Used
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: REVIEWS MODERATION */}
      {tab === 'reviews' && (
        <div className="space-y-6">
          <form
            onSubmit={handleAddApprovedReview}
            className="rounded-2xl bg-[#F6EFE3] border border-[#DCCBB1] p-5 space-y-3"
          >
            <h2 className="font-serif text-xl font-semibold text-[#49392C]">
              Add Owner-Supplied Genuine Review
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={manualRevName}
                onChange={(e) => setManualRevName(e.target.value)}
                placeholder="Customer Name"
                className="px-3 py-2 rounded-lg bg-[#EDE2CF] border border-[#D4BFA2] text-sm"
              />
              <select
                value={manualRevRating}
                onChange={(e) => setManualRevRating(Number(e.target.value))}
                className="px-3 py-2 rounded-lg bg-[#EDE2CF] border border-[#D4BFA2] text-sm"
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n} Stars
                  </option>
                ))}
              </select>
            </div>
            <textarea
              required
              rows={2}
              value={manualRevComment}
              onChange={(e) => setManualRevComment(e.target.value)}
              placeholder="Genuine customer review text..."
              className="w-full px-3 py-2 rounded-lg bg-[#EDE2CF] border border-[#D4BFA2] text-sm"
            />
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-[#695441] text-[#F6EFE3] text-xs font-semibold"
            >
              Publish Review
            </button>
          </form>

          <div className="space-y-3">
            {reviews.length === 0 ? (
              <p className="text-sm text-[#796750] p-6 rounded-xl bg-[#F6EFE3] border border-[#DCCBB1] text-center">
                No customer reviews submitted yet.
              </p>
            ) : (
              reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="p-4 rounded-xl bg-[#F6EFE3] border border-[#DCCBB1] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <p className="text-xs text-[#796750]">
                      <strong>{rev.customerName}</strong> · {rev.rating}★ ·{' '}
                      {rev.approved ? 'Published' : 'Pending Approval'}
                      {rev.productId ? ` · Product ${rev.productId}` : ''}
                    </p>
                    <p className="text-sm text-[#49392C] mt-1">{rev.comment}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void moderateReview(rev, !rev.approved)}
                      className="px-3 py-1.5 rounded-lg bg-[#695441] text-[#F6EFE3] text-xs font-medium inline-flex items-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{rev.approved ? 'Hide' : 'Approve'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteReview(rev.id)}
                      className="px-3 py-1.5 rounded-lg border border-[#DCCBB1] text-xs text-[#7D3B2E]"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 6: WHATSAPP ORDERS & EDITABLE POLICIES */}
      {tab === 'orders' && (
        <div className="space-y-8">
          <section className="space-y-3">
            <h2 className="font-serif text-2xl font-semibold text-[#49392C]">
              WhatsApp Order Intents ({orderIntents.length})
            </h2>
            {orderIntents.length === 0 ? (
              <p className="text-sm text-[#796750] p-6 rounded-xl bg-[#F6EFE3] border border-[#DCCBB1]">
                No WhatsApp checkout orders initiated yet.
              </p>
            ) : (
              <div className="space-y-3">
                {orderIntents.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-4 rounded-xl bg-[#F6EFE3] border border-[#DCCBB1] space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-[#49392C]">
                        {ord.customerName} · <span className="tabular-nums">{ord.mobileNumber}</span>
                      </p>
                      <select
                        value={ord.status}
                        onChange={(e) =>
                          void handleUpdateOrderStatus(ord, e.target.value as OrderIntent['status'])
                        }
                        className="px-2.5 py-1 rounded-lg bg-[#EDE2CF] border border-[#D4BFA2] text-xs font-medium"
                      >
                        <option value="whatsapp_initiated">WhatsApp Initiated</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="dispatched">Dispatched</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </div>
                    <p className="text-xs text-[#796750]">
                      {ord.address}, {ord.city}, {ord.state} - {ord.pinCode}
                    </p>
                    <p className="text-xs text-[#49392C] tabular-nums">
                      Items: {ord.items.map((i) => `${i.code} ×${i.quantity}`).join(', ')} · Final:{' '}
                      <strong>{formatINR(ord.finalAmount)}</strong>
                      {ord.couponCode ? ` (Coupon ${ord.couponCode})` : ''}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Editable Store Policies */}
          <section className="rounded-2xl bg-[#F6EFE3] border border-[#DCCBB1] p-5 sm:p-6 space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-[#49392C]">
              Editable Store Policies
            </h2>
            {(
              [
                { key: 'shippingPolicy', label: 'Shipping Policy' },
                { key: 'privacyPolicy', label: 'Privacy Policy' },
                { key: 'termsAndConditions', label: 'Terms and Conditions' },
                { key: 'returnPolicy', label: 'Return Policy' },
                { key: 'exchangePolicy', label: 'Exchange Policy' },
              ] as const
            ).map(({ key, label }) => (
              <div key={key}>
                <label className="block text-xs font-medium text-[#49392C] mb-1">{label}</label>
                <textarea
                  rows={3}
                  value={draftSettings.policies[key]}
                  onChange={(e) =>
                    setDraftSettings({
                      ...draftSettings,
                      policies: { ...draftSettings.policies, [key]: e.target.value },
                    })
                  }
                  className="w-full px-3.5 py-2 rounded-lg bg-[#EDE2CF] border border-[#D4BFA2] text-sm"
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() => void saveSettings(draftSettings)}
              className="px-6 py-2.5 rounded-xl bg-[#695441] text-[#F6EFE3] text-sm font-semibold"
            >
              Save Policies
            </button>
          </section>
        </div>
      )}
      </div>
    </main>
  );
};

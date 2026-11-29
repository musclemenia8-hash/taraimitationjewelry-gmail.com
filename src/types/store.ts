export type CategoryIconKey =
  | 'temple'
  | 'kundan'
  | 'ranihaar'
  | 'choker'
  | 'bangles'
  | 'ad'
  | 'necklace'
  | 'earrings'
  | 'rings'
  | 'mangalsutra'
  | 'pendants';

export interface Category {
  id: string; // e.g., CAT-01
  code: string; // e.g., CAT-01
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  iconKey: CategoryIconKey;
  sortOrder: number;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ProductSpecifications {
  jewelleryType?: string;
  finish?: string;
  stones?: string;
  pearls?: string;
  occasion?: string;
  contents?: string;
}

export interface Product {
  id: string; // Permanent unique ID e.g., CAT-01-P001
  code: string; // Same as ID e.g., CAT-01-P001
  name: string;
  categoryId: string;
  categoryCode: string;
  categoryName: string;
  price: number | null; // Strictly null when owner has not supplied price yet
  description: string;
  studioImage: string | null; // IMAGE 1 – AI Generated Product Image
  realImage: string | null;   // IMAGE 2 – Real Product Image
  modelImage: string | null;  // IMAGE 3 – Model Wearing Image
  specifications?: ProductSpecifications;
  stock: number | null;
  isBestSeller: boolean;
  isNewArrival: boolean;
  active: boolean;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface Review {
  id: string;
  productId: string | null;
  customerName: string;
  rating: number;
  comment: string;
  approved: boolean;
  createdAt: string;
}

export interface HeroMediaItem {
  id: string;
  type: 'video' | 'image';
  url: string;
  posterUrl?: string;
  productId?: string;
  title?: string;
  sortOrder: number;
}

export interface BannerSlot {
  id: string;
  slotIndex: 1 | 2 | 3;
  imageUrl: string | null;
  title: string;
  subtitle: string;
  linkCategoryId?: string | null;
}

export interface StorePolicies {
  faqs: Array<{ question: string; answer: string }>;
  shippingPolicy: string;
  privacyPolicy: string;
  termsAndConditions: string;
  returnPolicy: string;
  exchangePolicy: string;
}

export interface CouponConfig {
  defaultExpiryDays: number;
  minOrderAmount: number;
  allowStacking: boolean;
  maxSpinsPerGuest: number;
}

export interface StoreSettings {
  brandName: string;
  logoUrl: string | null;
  instagramHandle: string;
  facebookHandle: string;
  whatsappNumber: string;
  email: string;
  announcements: string[];
  heroVideos: HeroMediaItem[];
  heroImages: HeroMediaItem[];
  banners: BannerSlot[];
  luxuryVideoIndex: number;
  footerVideoIndex: number;
  policies: StorePolicies;
  couponConfig: CouponConfig;
  updatedAt?: string;
}

export interface Coupon {
  code: string;
  discountPercent: number;
  guestId: string;
  issuedAt: string;
  expiresAt: string;
  minOrderAmount: number;
  used: boolean;
  usedAt?: string | null;
  active: boolean;
  singleUse: boolean;
}

export interface CartItem {
  productId: string;
  quantity: number;
}

export interface OrderIntentItem {
  productId: string;
  code: string;
  name: string;
  price: number;
  quantity: number;
  imageUrl: string;
}

export interface OrderIntent {
  id: string;
  customerName: string;
  mobileNumber: string;
  address: string;
  city: string;
  state: string;
  pinCode: string;
  items: OrderIntentItem[];
  subtotal: number;
  couponCode?: string | null;
  discountAmount: number;
  finalAmount: number;
  status: 'whatsapp_initiated' | 'confirmed' | 'dispatched' | 'cancelled';
  createdAt: string;
}

export type SmartMatchImageType = 'ai_generated' | 'real_product' | 'model_wearing';
export type SmartMatchConfidence = 'high' | 'medium' | 'low';
export type SmartMatchStatus =
  | 'matched'
  | 'pending_confirmation'
  | 'unmatched'
  | 'duplicate'
  | 'assigned';

export interface SmartMatchUploadedItem {
  uploadId: string;
  url: string;
  originalName: string;
  mimeType: string;
  size: number;
  sha256: string;
  isDuplicate: boolean;
  duplicateOfProductId?: string | null;
  duplicateReason?: string | null;
}

export interface SmartMatchResultItem extends SmartMatchUploadedItem {
  detectedType: SmartMatchImageType;
  matchedProductId: string | null;
  matchedProductName?: string | null;
  confidence: SmartMatchConfidence;
  confidenceScore: number;
  status: SmartMatchStatus;
  reasoning: string;
  extractedTraits?: {
    jewelleryType?: string;
    stonesAndPearls?: string;
    metalFinish?: string;
    silhouette?: string;
  };
  confirmed: boolean;
}


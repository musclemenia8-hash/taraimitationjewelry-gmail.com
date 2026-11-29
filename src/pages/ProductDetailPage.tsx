import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Expand,
  Film,
  Heart,
  Image as ImageIcon,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Star,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import { LuxuryVideoPlayer } from '../components/LuxuryVideoPlayer';
import { PRODUCT_VIDEO_MAP } from '../data/initialCatalog';
import { buildWhatsAppInquiryUrl, formatINR, updateDocumentMeta } from '../lib/format';

interface GallerySlot {
  slot: 1 | 2 | 3 | 4;
  kind: 'image' | 'video';
  label: string;
  shortLabel: string;
  url: string | null;
  posterUrl?: string;
}

export const ProductDetailPage: React.FC<{ productId: string }> = ({ productId }) => {
  const {
    products,
    reviews,
    settings,
    navigate,
    addToCart,
    toggleWishlist,
    isInWishlist,
    startBuyNowSingle,
    submitReview,
  } = useStore();

  const product = useMemo(
    () => products.find((p) => p.id === productId || p.code === productId) || null,
    [products, productId]
  );

  // Dynamically include ONLY photographs and videos that actually exist for this product,
  // preserving mandatory order: AI Generated -> Real Photo -> On Model -> Connected Video.
  const gallerySlots: GallerySlot[] = useMemo(() => {
    if (!product) return [];
    const available: GallerySlot[] = [];

    if (product.studioImage && product.studioImage.trim()) {
      available.push({
        slot: (available.length + 1) as 1 | 2 | 3 | 4,
        kind: 'image',
        label: 'AI Generated Product Image',
        shortLabel: 'AI Product',
        url: product.studioImage,
      });
    }
    if (product.realImage && product.realImage.trim()) {
      available.push({
        slot: (available.length + 1) as 1 | 2 | 3 | 4,
        kind: 'image',
        label: 'Real Product Image',
        shortLabel: 'Real Photo',
        url: product.realImage,
      });
    }
    if (product.modelImage && product.modelImage.trim()) {
      available.push({
        slot: (available.length + 1) as 1 | 2 | 3 | 4,
        kind: 'image',
        label: 'Model Wearing Image',
        shortLabel: 'On Model',
        url: product.modelImage,
      });
    }

    const matchedVideo =
      PRODUCT_VIDEO_MAP[product.code] ||
      settings.heroVideos?.find((v) => v.productId === product.code || v.productId === product.id);
    if (matchedVideo?.url && matchedVideo.url.trim()) {
      available.push({
        slot: (available.length + 1) as 1 | 2 | 3 | 4,
        kind: 'video',
        label: matchedVideo.title || 'Product Showcase Video',
        shortLabel: 'Video',
        url: matchedVideo.url,
        posterUrl: matchedVideo.posterUrl,
      });
    }

    return available;
  }, [product, settings.heroVideos]);

  const [activeSlotIdx, setActiveSlotIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [zoomScale, setZoomScale] = useState(1);
  const touchStartX = useRef<number | null>(null);

  // Product review submission state
  const [reviewName, setReviewName] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [showReviewBox, setShowReviewBox] = useState(false);

  useEffect(() => {
    setActiveSlotIdx(0);
    setQuantity(1);
    setZoomScale(1);
  }, [productId]);

  useEffect(() => {
    if (activeSlotIdx >= gallerySlots.length && gallerySlots.length > 0) {
      setActiveSlotIdx(0);
    }
  }, [activeSlotIdx, gallerySlots.length]);

  // SEO Meta & Product JSON-LD
  useEffect(() => {
    if (!product) {
      updateDocumentMeta('Product Not Found – Tara Imitation Jewelry');
      return;
    }
    updateDocumentMeta(
      `${product.name} (${product.code}) – Tara Imitation Jewelry`,
      product.description.slice(0, 155)
    );

    const scriptId = 'tara-product-jsonld';
    document.getElementById(scriptId)?.remove();
    const primaryUrl = product.studioImage || product.realImage || product.modelImage || '';
    const jsonLd: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      sku: product.code,
      category: product.categoryName,
      description: product.description,
      image: primaryUrl ? [window.location.origin + primaryUrl] : [],
      brand: { '@type': 'Brand', name: 'Tara Imitation Jewelry' },
    };
    if (product.price !== null && product.price > 0) {
      jsonLd.offers = {
        '@type': 'Offer',
        priceCurrency: 'INR',
        price: product.price,
        availability: 'https://schema.org/InStock',
      };
    }
    const script = document.createElement('script');
    script.id = scriptId;
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(jsonLd);
    document.head.appendChild(script);

    return () => {
      document.getElementById(scriptId)?.remove();
    };
  }, [product]);

  if (!product) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="font-serif text-3xl text-[#3B2923] mb-2">Design Not Found</h1>
        <p className="text-sm text-[#59443D] mb-6">
          This jewellery design may have been moved or updated.
        </p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="px-6 py-2.5 rounded-lg bg-[#C98791] text-[#FFF8F0] text-sm font-semibold hover:bg-[#AD707B] transition-colors"
        >
          Return to Homepage
        </button>
      </main>
    );
  }

  const activeSlot = gallerySlots[activeSlotIdx] || gallerySlots[0];
  const hasPrice = product.price !== null && product.price > 0;
  const saved = isInWishlist(product.id);

  // Genuine owner-approved reviews for this product
  const productReviews = reviews.filter((r) => r.approved && r.productId === product.id).slice(0, 2);

  // Related products: same category first, then adjacent collections, zero duplicates
  const relatedProducts = useMemo(() => {
    const sameCat = products.filter(
      (p) => p.active && p.id !== product.id && p.categoryId === product.categoryId
    );
    const others = products.filter(
      (p) => p.active && p.id !== product.id && p.categoryId !== product.categoryId
    );
    return [...sameCat, ...others].slice(0, 4);
  }, [products, product]);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reviewName.trim().length < 2 || reviewText.trim().length < 5) return;
    await submitReview({
      productId: product.id,
      customerName: reviewName.trim(),
      rating: reviewRating,
      comment: reviewText.trim(),
    });
    setReviewName('');
    setReviewText('');
    setReviewRating(5);
    setShowReviewBox(false);
  };

  return (
    <main className="max-w-7xl mx-auto px-3 sm:px-6 py-6 sm:py-10">
      {/* Breadcrumb on Warm Champagne Cream */}
      <nav aria-label="Breadcrumb" className="text-xs text-[#59443D] mb-5 flex items-center gap-2 flex-wrap">
        <button type="button" onClick={() => navigate('/')} className="hover:text-[#AD707B] transition-colors">
          Home
        </button>
        <span aria-hidden="true">/</span>
        <button
          type="button"
          onClick={() => navigate(`/category/${product.categoryId}`)}
          className="hover:text-[#AD707B] transition-colors"
        >
          {product.categoryName}
        </button>
        <span aria-hidden="true">/</span>
        <span className="text-[#3B2923] font-semibold tabular-nums">{product.code}</span>
      </nav>

      {/* Main Split: Sticky Gallery Left + Champagne Ivory Purchase Module Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-start">
        {/* Image & Connected Video Gallery */}
        <div className="lg:col-span-6 lg:sticky lg:top-24 space-y-3">
          <div
            className={`relative rounded-2xl overflow-hidden border border-[#C98791]/45 shadow-[0_12px_32px_rgba(73,57,44,0.12)] ${
              activeSlot?.kind === 'video' ? 'bg-[#1E1816]' : 'aspect-[4/5] bg-[#FFF8F0]'
            }`}
            onTouchStart={(e) => {
              touchStartX.current = e.touches[0]?.clientX ?? null;
            }}
            onTouchEnd={(e) => {
              if (touchStartX.current === null || activeSlot?.kind === 'video') return;
              const delta = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
              touchStartX.current = null;
              if (Math.abs(delta) > 40) {
                setActiveSlotIdx((prev) =>
                  delta > 0
                    ? (prev - 1 + gallerySlots.length) % gallerySlots.length
                    : (prev + 1) % gallerySlots.length
                );
              }
            }}
          >
            {activeSlot?.kind === 'video' && activeSlot.url ? (
              <div className="w-full flex items-center justify-center bg-[#1E1816]">
                <LuxuryVideoPlayer
                  src={activeSlot.url}
                  poster={activeSlot.posterUrl}
                  title={`${product.name} – Showcase Film`}
                  autoPlay
                  muted={false}
                  loop
                  showNativeControls
                  preload="auto"
                  className="w-full"
                />
              </div>
            ) : activeSlot?.url ? (
              <>
                <img
                  src={activeSlot.url}
                  alt={`${product.name} – ${activeSlot.shortLabel}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-center transition-transform duration-300 cursor-zoom-in"
                  onClick={() => setLightboxOpen(true)}
                />
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  aria-label="Open full screen zoom"
                  className="absolute bottom-3.5 right-3.5 px-3 py-1.5 rounded-lg bg-[#AD707B]/90 border border-[#F3DADD]/65 text-[#FFF8F0] text-xs font-medium flex items-center gap-1.5 hover:bg-[#C98791] transition-colors shadow-sm"
                >
                  <Expand className="w-3.5 h-3.5 text-[#F3DADD]" />
                  <span>Full View</span>
                </button>
              </>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-[#F8F0E7]">
                <ImageIcon className="w-8 h-8 text-[#B99146] mb-3" strokeWidth={1.5} />
                <p className="font-serif text-xl text-[#3B2923]">{activeSlot?.label}</p>
                <p className="text-xs text-[#59443D] mt-1.5 max-w-xs">
                  This photo slot has not been uploaded by the owner yet.
                </p>
              </div>
            )}

            {/* Gallery Prev / Next */}
            {activeSlot?.kind !== 'video' && gallerySlots.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setActiveSlotIdx((prev) => (prev - 1 + gallerySlots.length) % gallerySlots.length)
                  }
                  aria-label="Previous media"
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-[#AD707B]/85 border border-[#F3DADD]/55 text-[#FFF8F0] flex items-center justify-center hover:bg-[#C98791] transition-colors shadow-sm"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSlotIdx((prev) => (prev + 1) % gallerySlots.length)}
                  aria-label="Next media"
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-[#AD707B]/85 border border-[#F3DADD]/55 text-[#FFF8F0] flex items-center justify-center hover:bg-[#C98791] transition-colors shadow-sm"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}
          </div>

          {/* Dynamic Thumbnail Strip: renders ONLY actual available photographs/videos */}
          {gallerySlots.length > 1 && (
            <div
              className={`grid gap-2.5 ${
                gallerySlots.length === 2
                  ? 'grid-cols-2'
                  : gallerySlots.length === 4
                    ? 'grid-cols-4'
                    : 'grid-cols-3'
              }`}
            >
              {gallerySlots.map((slot, idx) => {
                const isSelected = idx === activeSlotIdx;
                return (
                  <button
                    key={`${slot.kind}-${slot.slot}`}
                    type="button"
                    onClick={() => setActiveSlotIdx(idx)}
                    className={`rounded-xl overflow-hidden border text-left transition-all ${
                      isSelected
                        ? 'border-[#C98791] ring-2 ring-[#C98791]/55 bg-[#FFF8F0]'
                        : 'border-[#D8B66A]/40 bg-[#F8F0E7] hover:border-[#C98791]'
                    }`}
                  >
                    <div className="aspect-[4/3] bg-[#FFF8F0] overflow-hidden flex items-center justify-center relative">
                      {slot.kind === 'video' ? (
                        <>
                          {slot.posterUrl ? (
                            <img
                              src={slot.posterUrl}
                              alt={`${product.name} video preview`}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full bg-[#1E1816]" />
                          )}
                          <span className="absolute inset-0 bg-[#3B2923]/40 flex items-center justify-center text-[#F3DADD]">
                            <Film className="w-5 h-5" />
                          </span>
                        </>
                      ) : (
                        <img
                          src={slot.url!}
                          alt={`${product.name} ${slot.shortLabel}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                    <p className="px-2 py-1.5 text-[11px] font-semibold text-[#3B2923] truncate text-center">
                      {slot.slot}. {slot.shortLabel}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Product Info & Contiguous Purchase Module — Champagne Ivory Surface */}
        <div className="lg:col-span-6 space-y-6">
          <div className="bg-[#F8F0E7] border border-[#C98791]/45 rounded-2xl p-5 sm:p-7 space-y-5 shadow-[0_12px_32px_rgba(73,57,44,0.1)]">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#59443D] tabular-nums">
                <span className="font-semibold text-[#AD707B]">{product.categoryName}</span>
                <span aria-hidden="true">·</span>
                <span>ID: {product.code}</span>
                {product.stock !== null && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{product.stock > 0 ? `${product.stock} Available` : 'Out of Stock'}</span>
                  </>
                )}
              </div>

              <h1 className="mt-2 font-serif text-2xl sm:text-4xl font-semibold text-[#3B2923] leading-tight">
                {product.name}
              </h1>

              {/* Price Display */}
              <div className="mt-4 pt-4 border-t border-[#D8B66A]/35">
                {hasPrice ? (
                  <div>
                    <p className="text-2xl sm:text-3xl font-bold text-[#AD707B] tabular-nums">
                      {formatINR(product.price!)}
                    </p>
                    <p className="text-xs text-[#59443D] mt-1">
                      Direct WhatsApp confirmation · Apply Spin &amp; Win coupon at checkout
                    </p>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-xl bg-[#FFF8F0] border border-[#D8B66A]/65">
                    <p className="text-base font-semibold text-[#8A611C]">Price Coming Soon</p>
                    <p className="text-xs text-[#59443D] mt-1">
                      Purchasing is enabled as soon as Tara Imitation Jewelry updates the price for {product.code}. Tap below to ask directly on WhatsApp.
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Quantity & Primary Actions */}
            <div className="space-y-3">
              {hasPrice && (
                <div className="flex items-center gap-3">
                  <span className="text-xs font-semibold text-[#59443D]">Quantity</span>
                  <div className="inline-flex items-center border border-[#C98791]/60 rounded-lg bg-[#FFF8F0]">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="w-9 h-9 flex items-center justify-center text-[#3B2923] hover:bg-[#F3DADD] rounded-l-lg transition-colors"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-10 text-center text-sm font-bold text-[#3B2923] tabular-nums">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(50, q + 1))}
                      aria-label="Increase quantity"
                      className="w-9 h-9 flex items-center justify-center text-[#3B2923] hover:bg-[#F3DADD] rounded-r-lg transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* Primary CTA Row: Outline Dusty Rose Add to Cart + Primary Dusty Rose Buy Now */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={!hasPrice}
                  onClick={() => addToCart(product.id, quantity)}
                  className="py-3 px-4 rounded-xl bg-[#FFF8F0] border border-[#C98791] text-[#AD707B] text-sm font-semibold hover:bg-[#F3DADD] hover:border-[#AD707B] disabled:opacity-45 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>Add to Cart</span>
                </button>

                <button
                  type="button"
                  disabled={!hasPrice}
                  onClick={() => startBuyNowSingle(product.id, quantity)}
                  className="py-3 px-4 rounded-xl bg-[#C98791] text-[#FFF8F0] text-sm font-bold hover:bg-[#AD707B] disabled:opacity-45 disabled:cursor-not-allowed transition-colors shadow-sm"
                >
                  Buy Now
                </button>
              </div>

              {/* Secondary Utility Row: Deep Dusty Rose Wishlist + Soft Rose WhatsApp */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => toggleWishlist(product.id)}
                  className="py-2.5 px-4 rounded-xl bg-[#AD707B] border border-[#D8B66A]/65 text-[#FFF8F0] text-sm font-medium hover:bg-[#C98791] transition-colors flex items-center justify-center gap-2"
                >
                  <Heart
                    className="w-4 h-4"
                    fill={saved ? '#F3DADD' : 'none'}
                    color="#F3DADD"
                  />
                  <span>{saved ? 'Saved in Wishlist' : 'Add to Wishlist'}</span>
                </button>

                <a
                  href={buildWhatsAppInquiryUrl(product.name, product.code, settings.whatsappNumber)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2.5 px-4 rounded-xl bg-[#F3DADD] border border-[#C98791]/45 text-[#3B2923] text-sm font-semibold hover:bg-[#E8C1C2] transition-colors flex items-center justify-center gap-2"
                >
                  <MessageCircle className="w-4 h-4 text-[#AD707B]" />
                  <span>Inquire on WhatsApp</span>
                </a>
              </div>
            </div>

            {/* Description */}
            <div className="pt-4 border-t border-[#D8B66A]/35">
              <h2 className="font-serif text-xl font-semibold text-[#3B2923] mb-2">
                Design &amp; Craftsmanship
              </h2>
              <p className="text-sm text-[#59443D] leading-relaxed">{product.description}</p>
            </div>

            {/* Specifications */}
            {product.specifications && Object.keys(product.specifications).length > 0 && (
              <div className="pt-4 border-t border-[#D8B66A]/35">
                <h2 className="font-serif text-xl font-semibold text-[#3B2923] mb-3">
                  Specifications
                </h2>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 text-sm">
                  {product.specifications.jewelleryType && (
                    <div>
                      <dt className="text-xs text-[#59443D]">Jewellery Type</dt>
                      <dd className="text-[#3B2923] font-semibold">{product.specifications.jewelleryType}</dd>
                    </div>
                  )}
                  {product.specifications.finish && (
                    <div>
                      <dt className="text-xs text-[#59443D]">Finish &amp; Tone</dt>
                      <dd className="text-[#3B2923] font-semibold">{product.specifications.finish}</dd>
                    </div>
                  )}
                  {product.specifications.stones && (
                    <div>
                      <dt className="text-xs text-[#59443D]">Stone Detailing</dt>
                      <dd className="text-[#3B2923] font-semibold">{product.specifications.stones}</dd>
                    </div>
                  )}
                  {product.specifications.pearls && (
                    <div>
                      <dt className="text-xs text-[#59443D]">Pearl / Drop Work</dt>
                      <dd className="text-[#3B2923] font-semibold">{product.specifications.pearls}</dd>
                    </div>
                  )}
                  {product.specifications.occasion && (
                    <div>
                      <dt className="text-xs text-[#59443D]">Recommended Occasion</dt>
                      <dd className="text-[#3B2923] font-semibold">{product.specifications.occasion}</dd>
                    </div>
                  )}
                  {product.specifications.contents && (
                    <div>
                      <dt className="text-xs text-[#59443D]">Set Includes</dt>
                      <dd className="text-[#3B2923] font-semibold">{product.specifications.contents}</dd>
                    </div>
                  )}
                </dl>
              </div>
            )}
          </div>

          {/* Genuine Product Reviews — Champagne Ivory Panel */}
          <div className="bg-[#F8F0E7] border border-[#C98791]/45 rounded-2xl p-5 sm:p-6 shadow-[0_10px_28px_rgba(73,57,44,0.08)]">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="font-serif text-xl font-semibold text-[#3B2923]">Customer Reviews</h2>
              <button
                type="button"
                onClick={() => setShowReviewBox((v) => !v)}
                className="text-xs font-semibold text-[#AD707B] underline hover:text-[#3B2923]"
              >
                Write a Review
              </button>
            </div>

            {showReviewBox && (
              <form onSubmit={handleReviewSubmit} className="mb-5 p-4 rounded-xl bg-[#FFF8F0] border border-[#C98791]/50 space-y-3">
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={reviewName}
                  onChange={(e) => setReviewName(e.target.value)}
                  placeholder="Your Name"
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F0E7] border border-[#C98791]/50 text-sm text-[#3B2923] focus:outline-none focus:border-[#AD707B]"
                />
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} type="button" onClick={() => setReviewRating(n)} aria-label={`${n} stars`}>
                      <Star className="w-4 h-4" fill={n <= reviewRating ? '#D8B66A' : 'none'} color="#B99146" />
                    </button>
                  ))}
                </div>
                <textarea
                  required
                  minLength={5}
                  maxLength={800}
                  rows={2}
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  placeholder="Share your thoughts on this piece..."
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F0E7] border border-[#C98791]/50 text-sm text-[#3B2923] focus:outline-none focus:border-[#AD707B]"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#C98791] text-[#FFF8F0] text-xs font-semibold hover:bg-[#AD707B] transition-colors"
                >
                  Submit for Approval
                </button>
              </form>
            )}

            {productReviews.length === 0 ? (
              <p className="text-sm text-[#59443D]">
                No verified reviews for this piece yet. Genuine reviews approved by Tara Imitation Jewelry will appear here.
              </p>
            ) : (
              <div className="space-y-3">
                {productReviews.map((rev) => (
                  <div key={rev.id} className="p-3.5 rounded-xl bg-[#FFF8F0] border border-[#D8B66A]/35">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-semibold text-[#AD707B]">{rev.customerName}</span>
                      <div className="flex items-center gap-0.5">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star key={i} className="w-3.5 h-3.5" fill={i < rev.rating ? '#D8B66A' : 'none'} color="#B99146" />
                        ))}
                      </div>
                    </div>
                    <p className="text-sm text-[#3B2923]">{rev.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Related Products on Warm Champagne Cream */}
      {relatedProducts.length > 0 && (
        <section className="mt-14 pt-10 border-t border-[#C98791]/35">
          <div className="mb-7">
            <p className="text-xs tracking-[0.22em] text-[#AD707B] font-semibold uppercase">
              You May Also Admire
            </p>
            <h2 className="mt-1.5 font-serif text-2xl sm:text-3xl font-semibold text-[#3B2923]">
              Related Designs
            </h2>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-6">
            {relatedProducts.map((rel) => (
              <ProductCard key={rel.id} product={rel} />
            ))}
          </div>
        </section>
      )}

      {/* Full-Screen Zoom Lightbox */}
      {lightboxOpen && activeSlot?.kind === 'image' && activeSlot?.url && (
        <div
          className="fixed inset-0 z-50 bg-[#1E1816]/95 flex flex-col items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Full Image Preview"
        >
          <div className="w-full max-w-4xl flex items-center justify-between text-[#FFF8F0] mb-3">
            <span className="text-xs sm:text-sm font-medium text-[#F3DADD]">{activeSlot.label}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setZoomScale((z) => (z === 1 ? 1.85 : 1))}
                className="px-3.5 py-1.5 rounded-lg bg-[#D8B66A] text-[#3B2923] text-xs font-semibold hover:bg-[#B99146] hover:text-[#FFF8F0] transition-colors"
              >
                {zoomScale === 1 ? 'Zoom In' : 'Reset Zoom'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setLightboxOpen(false);
                  setZoomScale(1);
                }}
                aria-label="Close full screen preview"
                className="w-9 h-9 rounded-full bg-[#AD707B] border border-[#F3DADD]/65 text-[#FFF8F0] hover:bg-[#C98791] flex items-center justify-center transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="max-w-4xl max-h-[82vh] overflow-auto rounded-xl border border-[#C98791]/45 bg-[#2A201D]">
            <img
              src={activeSlot.url}
              alt={product.name}
              referrerPolicy="no-referrer"
              style={{ transform: `scale(${zoomScale})`, transformOrigin: 'center center' }}
              className="max-h-[80vh] w-auto object-contain transition-transform duration-300 cursor-zoom-in"
              onClick={() => setZoomScale((z) => (z === 1 ? 1.85 : 1))}
            />
          </div>
        </div>
      )}
    </main>
  );
};

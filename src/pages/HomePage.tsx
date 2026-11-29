import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { MessageSquarePlus, Star } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { HeroCarousel } from '../components/HeroCarousel';
import { PromoBanner } from '../components/PromoBanner';
import { ProductCard } from '../components/ProductCard';
import { LuxuryVideoPlayer } from '../components/LuxuryVideoPlayer';
import { isSafeMediaUrl, updateDocumentMeta } from '../lib/format';

export const HomePage: React.FC = () => {
  const { categories, products, reviews, settings, navigate, submitReview } = useStore();

  // Initially 6 categories
  const [visibleCategoryCount, setVisibleCategoryCount] = useState(6);
  // Initially 6 Best Sellers
  const [visibleBestCount, setVisibleBestCount] = useState(6);
  // Explore All Products filter + initially 6 products
  const [selectedFilterCatId, setSelectedFilterCatId] = useState<string>('ALL');
  const [visibleAllCount, setVisibleAllCount] = useState(6);

  // Customer Review submission modal
  const [reviewFormOpen, setReviewFormOpen] = useState(false);
  const [reviewerName, setReviewerName] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    updateDocumentMeta(
      'Tara Imitation Jewelry – Premium Indian Artificial Jewellery',
      'Explore handcrafted Temple, Kundan, Polki, Rani Haar, Choker, Bangles, and American Diamond imitation jewellery by Tara Imitation Jewelry.'
    );
  }, []);

  const activeCategories = useMemo(
    () => categories.filter((c) => c.active).sort((a, b) => a.sortOrder - b.sortOrder),
    [categories]
  );

  const activeProducts = useMemo(
    () => products.filter((p) => p.active).sort((a, b) => a.sortOrder - b.sortOrder),
    [products]
  );

  const bestSellers = useMemo(
    () => activeProducts.filter((p) => p.isBestSeller),
    [activeProducts]
  );

  const filteredAllProducts = useMemo(() => {
    if (selectedFilterCatId === 'ALL') return activeProducts;
    return activeProducts.filter((p) => p.categoryId === selectedFilterCatId);
  }, [activeProducts, selectedFilterCatId]);

  const approvedReviews = useMemo(() => reviews.filter((r) => r.approved), [reviews]);

  // Video Placement A (Above Reviews): strictly uses the first Hero video (different from Footer video)
  const showcaseVideo = useMemo(() => {
    const validVideos = (settings.heroVideos || [])
      .filter((v) => isSafeMediaUrl(v.url))
      .sort((a, b) => a.sortOrder - b.sortOrder);
    return validVideos[0] || null;
  }, [settings.heroVideos]);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reviewerName.trim().length < 2 || reviewComment.trim().length < 5) return;
    setSubmittingReview(true);
    try {
      await submitReview({
        productId: null,
        customerName: reviewerName.trim(),
        rating: reviewRating,
        comment: reviewComment.trim(),
      });
      setReviewerName('');
      setReviewRating(5);
      setReviewComment('');
      setReviewFormOpen(false);
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <main>
      {/* Hero Section: Video Slider + Model/Editorial Images */}
      <HeroCarousel />

      {/* First Promotional Banner — Dusty Rose & Primary Gold */}
      <PromoBanner slotIndex={1} />

      {/* SHOP BY CATEGORIES — Warm Champagne Cream Canvas with Soft Peach Beige Info Areas */}
      <section id="shop-by-categories" className="scroll-mt-20 max-w-7xl mx-auto px-3 sm:px-6 py-8 sm:py-12">
        <div className="text-center max-w-xl mx-auto mb-8 sm:mb-10">
          <p className="text-xs tracking-[0.22em] text-[#AD707B] font-semibold uppercase">
            Curated Collections
          </p>
          <h2 className="mt-2 font-serif text-3xl sm:text-4xl font-semibold text-[#3B2923]">
            Shop by Categories
          </h2>
          <div className="mt-3 mx-auto w-20 h-[1.5px] bg-gradient-to-r from-transparent via-[#C98791] to-transparent" aria-hidden="true" />
        </div>

        {/* 2 cards per row on mobile, 3 per row on desktop */}
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-6">
          {activeCategories.slice(0, visibleCategoryCount).map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => navigate(`/category/${cat.id}`)}
              className="group relative rounded-xl overflow-hidden bg-[#F0E2D1] border border-[#C98791]/35 text-left shadow-[0_4px_18px_rgba(73,57,44,0.07)] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#C98791]/75 hover:shadow-[0_12px_28px_rgba(173,112,123,0.16)] focus-visible:outline-2 focus-visible:outline-[#C98791]"
            >
              <div className="aspect-[4/4] sm:aspect-[4/3] bg-[#FFF8F0] overflow-hidden border-b border-[#D8B66A]/25">
                <img
                  src={cat.imageUrl}
                  alt={cat.name}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                />
              </div>
              <div className="p-3 sm:p-4 bg-[#F0E2D1]">
                <p className="text-[11px] font-semibold text-[#AD707B] tracking-[0.06em] tabular-nums">
                  {cat.code}
                </p>
                <h3 className="mt-0.5 font-serif text-base sm:text-xl font-semibold text-[#3B2923] group-hover:text-[#AD707B] leading-snug transition-colors">
                  {cat.name}
                </h3>
              </div>
            </button>
          ))}
        </div>

        {activeCategories.length > visibleCategoryCount && (
          <div className="mt-8 text-center">
            <button
              type="button"
              onClick={() => setVisibleCategoryCount((prev) => prev + 6)}
              className="px-7 py-3 rounded-lg bg-[#C98791] text-[#FFF8F0] text-sm font-semibold hover:bg-[#AD707B] transition-colors shadow-xs"
            >
              Load More Categories
            </button>
          </div>
        )}
      </section>

      {/* Second Promotional Banner — Soft Dusty Rose Blush Contrast */}
      <PromoBanner slotIndex={2} />

      {/* BEST SELLERS — Warm Champagne Beige Band */}
      <section
        id="best-sellers"
        className="scroll-mt-20 bg-[#F1DFC9]/45 border-y border-[#C98791]/30 py-10 sm:py-14 my-4"
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-6">
          <div className="text-center max-w-xl mx-auto mb-8 sm:mb-10">
            <p className="text-xs tracking-[0.22em] text-[#AD707B] font-semibold uppercase">
              Signature Pieces
            </p>
            <h2 className="mt-2 font-editorial text-3xl sm:text-4xl font-semibold text-[#3B2923]">
              Best Sellers
            </h2>
            <div className="mt-3 mx-auto w-20 h-[1.5px] bg-gradient-to-r from-transparent via-[#C98791] to-transparent" aria-hidden="true" />
          </div>

          {bestSellers.length === 0 ? (
            <div className="rounded-xl bg-[#F0E2D1] border border-[#C98791]/40 p-10 text-center">
              <p className="font-serif text-xl text-[#3B2923]">Owner-Curated Best Sellers Coming Soon</p>
              <p className="text-sm text-[#59443D] mt-1">
                Mark your favourite designs as Best Sellers in the Admin Dashboard to feature them here.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-6">
                {bestSellers.slice(0, visibleBestCount).map((prod) => (
                  <ProductCard key={prod.id} product={prod} />
                ))}
              </div>

              {bestSellers.length > visibleBestCount && (
                <div className="mt-8 text-center">
                  <button
                    type="button"
                    onClick={() => setVisibleBestCount((prev) => prev + 6)}
                    className="px-7 py-3 rounded-lg bg-[#C98791] text-[#FFF8F0] text-sm font-semibold hover:bg-[#AD707B] transition-colors shadow-xs"
                  >
                    Load More Best Sellers
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* Third Promotional Banner */}
      <PromoBanner slotIndex={3} />

      {/* EXPLORE ALL PRODUCTS — Warm Champagne Cream Canvas */}
      <section id="explore-all-products" className="scroll-mt-20 max-w-7xl mx-auto px-3 sm:px-6 py-8 sm:py-12">
        <div className="text-center max-w-xl mx-auto mb-6 sm:mb-8">
          <p className="text-xs tracking-[0.22em] text-[#AD707B] font-semibold uppercase">
            Complete Catalogue
          </p>
          <h2 className="mt-2 font-serif text-3xl sm:text-4xl font-semibold text-[#3B2923]">
            Explore All Products
          </h2>
          <div className="mt-3 mx-auto w-20 h-[1.5px] bg-gradient-to-r from-transparent via-[#C98791] to-transparent" aria-hidden="true" />
        </div>

        {/* Horizontal Scrollable Category Filter Strip */}
        <div className="mb-7 sm:mb-9">
          <div className="flex items-center md:justify-center gap-2 overflow-x-auto no-scrollbar pb-1">
            <button
              type="button"
              onClick={() => {
                setSelectedFilterCatId('ALL');
                setVisibleAllCount(6);
              }}
              className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                selectedFilterCatId === 'ALL'
                  ? 'bg-[#C98791] text-[#FFF8F0] shadow-xs'
                  : 'bg-[#F0E2D1] text-[#3B2923] border border-[#C98791]/45 hover:border-[#AD707B] hover:bg-[#F3DADD]'
              }`}
            >
              All ({activeProducts.length})
            </button>

            {activeCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSelectedFilterCatId(cat.id);
                  setVisibleAllCount(6);
                }}
                className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  selectedFilterCatId === cat.id
                    ? 'bg-[#C98791] text-[#FFF8F0] shadow-xs'
                    : 'bg-[#F0E2D1] text-[#3B2923] border border-[#C98791]/45 hover:border-[#AD707B] hover:bg-[#F3DADD]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        {/* Product Grid */}
        {filteredAllProducts.length === 0 ? (
          <div className="rounded-xl bg-[#F0E2D1] border border-[#C98791]/40 p-10 text-center">
            <p className="font-serif text-xl text-[#3B2923]">No pieces in this collection yet</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-6">
              {filteredAllProducts.slice(0, visibleAllCount).map((prod) => (
                <ProductCard key={prod.id} product={prod} />
              ))}
            </div>

            {filteredAllProducts.length > visibleAllCount && (
              <div className="mt-9 text-center">
                <button
                  type="button"
                  onClick={() => setVisibleAllCount((prev) => prev + 6)}
                  className="px-7 py-3 rounded-lg bg-[#C98791] text-[#FFF8F0] text-sm font-semibold hover:bg-[#AD707B] transition-colors shadow-xs"
                >
                  Load More Designs ({filteredAllProducts.length - visibleAllCount} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* Video Placement A – Featured Craftsmanship Film Above Customer Reviews */}
      {showcaseVideo && (
        <motion.section
          id="craftsmanship-film"
          aria-label="Featured Craftsmanship Film"
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
          className="scroll-mt-20 max-w-7xl mx-auto px-3 sm:px-6 py-5 sm:py-8"
        >
          <div className="rounded-2xl overflow-hidden border border-[#C98791]/50 bg-[#AD707B] text-[#FFF8F0] shadow-[0_16px_40px_rgba(173,112,123,0.22)]">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
              <div className="lg:col-span-7 bg-[#1E1816] flex items-center justify-center">
                <LuxuryVideoPlayer
                  src={showcaseVideo.url}
                  poster={showcaseVideo.posterUrl}
                  title={showcaseVideo.title || 'Tara Imitation Jewelry Showcase Film'}
                  autoPlay
                  muted
                  loop
                  lazyLoad
                  showNativeControls
                  preload="metadata"
                  fitMode="cover-upper"
                  className="w-full !aspect-[2/1] sm:!aspect-[20/9] lg:!aspect-auto lg:min-h-[275px]"
                />
              </div>
              <div className="lg:col-span-5 px-5 py-5 sm:px-7 sm:py-6 lg:px-8 lg:py-8 flex flex-col justify-center bg-gradient-to-br from-[#AD707B] via-[#C98791] to-[#AD707B] border-t lg:border-t-0 lg:border-l border-[#D8B66A]/35">
                <h2 className="font-editorial text-2xl sm:text-3xl lg:text-[32px] font-semibold text-[#FFF8F0] leading-[1.18]">
                  Jewellery Designed to Glow Under Every Light
                </h2>
              </div>
            </div>
          </div>
        </motion.section>
      )}

      {/* WHAT OUR CUSTOMERS SAY — Dark Brown & Dusty Rose on Warm Champagne Cream */}
      <section aria-label="Customer Reviews" className="max-w-7xl mx-auto px-3 sm:px-6 py-8 sm:py-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs tracking-[0.22em] text-[#AD707B] font-semibold uppercase">
              Genuine Voices
            </p>
            <h2 className="mt-1.5 font-serif text-3xl sm:text-4xl font-semibold text-[#3B2923]">
              What Our Customers Say
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setReviewFormOpen((prev) => !prev)}
            className="self-start sm:self-auto px-4 py-2.5 rounded-lg bg-[#F3DADD] border border-[#C98791] text-[#AD707B] text-xs sm:text-sm font-semibold hover:bg-[#E8C1C2] transition-colors inline-flex items-center gap-2"
          >
            <MessageSquarePlus className="w-4 h-4 text-[#AD707B]" />
            <span>Share Your Experience</span>
          </button>
        </div>

        {/* Review Submission Form (Pending Owner Approval) */}
        {reviewFormOpen && (
          <form
            onSubmit={handleSubmitReview}
            className="mb-8 p-5 sm:p-6 rounded-2xl bg-[#F0E2D1] border border-[#C98791]/45 max-w-2xl space-y-4 shadow-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-serif text-xl font-semibold text-[#3B2923]">Write a Customer Review</h3>
              <span className="text-xs text-[#59443D]">Published after owner verification</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#3B2923] mb-1">Your Name</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={reviewerName}
                  onChange={(e) => setReviewerName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#FFF8F0] border border-[#C98791]/50 text-sm text-[#3B2923] placeholder:text-[#59443D]/60 focus:outline-none focus:border-[#AD707B]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3B2923] mb-1">Rating</label>
                <div className="flex items-center gap-1.5 py-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setReviewRating(n)}
                      aria-label={`Rate ${n} stars`}
                      className="p-1"
                    >
                      <Star
                        className="w-5 h-5"
                        fill={n <= reviewRating ? '#B69A50' : 'none'}
                        color="#B69A50"
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3B2923] mb-1">Your Review</label>
              <textarea
                required
                minLength={5}
                maxLength={800}
                rows={3}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Share your honest experience with Tara Imitation Jewelry..."
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#FFF8F0] border border-[#C98791]/50 text-sm text-[#3B2923] placeholder:text-[#59443D]/60 focus:outline-none focus:border-[#AD707B]"
              />
            </div>

            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={submittingReview}
                className="px-5 py-2.5 rounded-lg bg-[#C98791] text-[#FFF8F0] text-sm font-semibold hover:bg-[#AD707B] disabled:opacity-50 transition-colors"
              >
                {submittingReview ? 'Submitting...' : 'Submit Review'}
              </button>
              <button
                type="button"
                onClick={() => setReviewFormOpen(false)}
                className="px-4 py-2 text-sm text-[#59443D] hover:text-[#AD707B] font-medium"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {approvedReviews.length === 0 ? (
          <div className="rounded-2xl bg-[#F0E2D1] border border-[#C98791]/40 px-6 py-11 text-center">
            <div className="flex items-center justify-center gap-1 mb-3 text-[#B69A50]">
              {[1, 2, 3, 4, 5].map((i) => (
                <Star key={i} className="w-4 h-4" fill="#B69A50" color="#B69A50" />
              ))}
            </div>
            <p className="font-serif text-2xl sm:text-[26px] font-semibold text-[#3B2923]">
              Verified Customer Reviews Will Appear Here
            </p>
            <p className="mt-2.5 text-sm text-[#59443D] max-w-lg mx-auto leading-relaxed">
              At Tara Imitation Jewelry, we publish only genuine customer feedback supplied or approved by our store. Have you shopped with us? We would love to hear your thoughts.
            </p>
          </div>
        ) : (
          <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2 snap-x">
            {approvedReviews.map((rev) => (
              <article
                key={rev.id}
                className="min-w-[280px] sm:min-w-[340px] max-w-[360px] snap-start p-5 sm:p-6 rounded-2xl bg-[#F0E2D1] border border-[#C98791]/40 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-1 mb-3">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className="w-4 h-4"
                        fill={i < rev.rating ? '#B69A50' : 'none'}
                        color="#B69A50"
                      />
                    ))}
                  </div>
                  <p className="text-sm text-[#3B2923] leading-relaxed">“{rev.comment}”</p>
                </div>
                <p className="text-xs font-semibold text-[#AD707B] pt-3 border-t border-[#C98791]/30">
                  {rev.customerName}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
};

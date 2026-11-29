import React, { useEffect, useMemo } from 'react';
import { Heart, MessageCircle, ShoppingBag, Trash2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getPrimaryProductImage } from '../data/initialCatalog';
import { buildWhatsAppInquiryUrl, formatINR, updateDocumentMeta } from '../lib/format';

export const WishlistPage: React.FC = () => {
  const {
    wishlist,
    products,
    settings,
    toggleWishlist,
    addToCart,
    startBuyNowSingle,
    navigate,
  } = useStore();

  useEffect(() => {
    updateDocumentMeta('My Wishlist – Tara Imitation Jewelry');
  }, []);

  const savedProducts = useMemo(
    () =>
      wishlist
        .map((id) => products.find((p) => p.id === id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p)),
    [wishlist, products]
  );

  return (
    <main className="max-w-7xl mx-auto px-3 sm:px-6 py-7 sm:py-11">
      <div className="mb-8 pb-5 border-b border-[#C98791]/40 flex items-end justify-between">
        <div>
          <p className="text-xs tracking-[0.22em] text-[#AD707B] font-semibold uppercase">Saved Designs</p>
          <h1 className="mt-1.5 font-serif text-3xl sm:text-4xl font-semibold text-[#3B2923]">
            My Wishlist
          </h1>
        </div>
        <span className="text-xs font-semibold text-[#59443D] tabular-nums">
          {savedProducts.length} item{savedProducts.length === 1 ? '' : 's'}
        </span>
      </div>

      {savedProducts.length === 0 ? (
        <div className="rounded-2xl bg-[#F0E2D1] border border-[#C98791]/40 p-12 text-center">
          <div className="w-14 h-14 mx-auto rounded-full bg-[#F3DADD] border border-[#C98791] flex items-center justify-center text-[#AD707B] mb-4">
            <Heart className="w-6 h-6" />
          </div>
          <h2 className="font-serif text-2xl font-semibold text-[#3B2923]">Your Wishlist is Empty</h2>
          <p className="text-sm text-[#59443D] mt-2 mb-6 max-w-md mx-auto">
            Tap the heart icon on any necklace, Rani Haar, Polki set, or Kada to save your favourite pieces for later.
          </p>
          <button
            type="button"
            onClick={() => navigate('/products')}
            className="px-6 py-2.5 rounded-lg bg-[#C98791] text-[#FFF8F0] text-sm font-semibold hover:bg-[#AD707B] transition-colors"
          >
            Explore Jewellery
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {savedProducts.map((prod) => {
            const img = getPrimaryProductImage(prod);
            const hasPrice = prod.price !== null && prod.price > 0;
            return (
              <article
                key={prod.id}
                className="rounded-xl bg-[#F0E2D1] border border-[#C98791]/35 overflow-hidden flex flex-col shadow-[0_4px_18px_rgba(73,57,44,0.07)]"
              >
                <div className="relative aspect-[4/5] bg-[#FFF8F0] border-b border-[#D8B66A]/25">
                  <button
                    type="button"
                    onClick={() => navigate(`/product/${prod.id}`)}
                    className="w-full h-full block"
                  >
                    {img && (
                      <img
                        src={img}
                        alt={prod.name}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleWishlist(prod.id)}
                    aria-label={`Remove ${prod.name} from wishlist`}
                    className="absolute top-3 right-3 px-2.5 py-1.5 rounded-lg bg-[#F3DADD]/95 border border-[#C98791] text-xs font-medium text-[#AD707B] hover:bg-[#E8C1C2] flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-[#AD707B]" />
                    <span>Remove</span>
                  </button>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3 bg-[#F0E2D1]">
                  <div>
                    <p className="text-[11px] text-[#59443D] tabular-nums">
                      {prod.code} · {prod.categoryName}
                    </p>
                    <button
                      type="button"
                      onClick={() => navigate(`/product/${prod.id}`)}
                      className="mt-1 text-left font-serif text-lg font-semibold text-[#3B2923] hover:text-[#AD707B] line-clamp-2"
                    >
                      {prod.name}
                    </button>
                    <p className="mt-1.5 text-base font-bold text-[#AD707B] tabular-nums">
                      {hasPrice ? formatINR(prod.price!) : <span className="text-[#8A6F30] text-xs">Price Coming Soon</span>}
                    </p>
                  </div>

                  {hasPrice ? (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => addToCart(prod.id, 1)}
                        className="py-2 px-3 rounded-lg bg-[#FFF8F0] border border-[#C98791] text-[#AD707B] text-xs font-semibold hover:bg-[#F3DADD] flex items-center justify-center gap-1 transition-colors"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>Add to Cart</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => startBuyNowSingle(prod.id, 1)}
                        className="py-2 px-3 rounded-lg bg-[#C98791] text-[#FFF8F0] text-xs font-semibold hover:bg-[#AD707B] transition-colors"
                      >
                        Buy Now
                      </button>
                    </div>
                  ) : (
                    <a
                      href={buildWhatsAppInquiryUrl(prod.name, prod.code, settings.whatsappNumber)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="py-2.5 px-3 rounded-lg bg-[#C98791] text-[#FFF8F0] text-xs font-semibold hover:bg-[#AD707B] flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Ask Price on WhatsApp</span>
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
};

import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { isSafeMediaUrl } from '../lib/format';
import type { BannerSlot } from '../types/store';

export const PromoBanner: React.FC<{ slotIndex: 1 | 2 | 3 }> = ({ slotIndex }) => {
  const { settings, navigate } = useStore();
  const banner: BannerSlot | undefined = settings.banners?.find((b) => b.slotIndex === slotIndex);

  const handleClick = () => {
    if (banner?.linkCategoryId) {
      navigate(`/category/${banner.linkCategoryId}`);
    } else {
      const el = document.getElementById('explore-all-products');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // When the owner has uploaded exact banner artwork, display it cleanly with ~20% more compact height
  if (banner?.imageUrl && isSafeMediaUrl(banner.imageUrl)) {
    return (
      <section className="max-w-7xl mx-auto px-3 sm:px-6 my-5 sm:my-7">
        <button
          type="button"
          onClick={handleClick}
          className="w-full block rounded-2xl overflow-hidden border border-[#C98791]/55 bg-[#E8C1C2] hover:border-[#AD707B] transition-colors shadow-[0_12px_30px_rgba(173,112,123,0.2)] focus-visible:outline-2 focus-visible:outline-[#C98791]"
          aria-label={banner.title || `Promotional Banner ${slotIndex}`}
        >
          <img
            src={banner.imageUrl}
            alt={banner.title || `Tara Imitation Jewelry Banner ${slotIndex}`}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="w-full h-auto max-h-[268px] object-cover object-[50%_25%] block"
          />
        </button>
      </section>
    );
  }

  // Three harmonious Dusty Rose / Peach Rose + Beige + Gold editorial banners
  const isBlushSurface = slotIndex === 2;
  const isDeepSurface = slotIndex === 3;

  const containerStyle = isBlushSurface
    ? 'from-[#F3DADD] via-[#F8F0E7] to-[#E8C1C2] border-[#C98791]/55 text-[#3B2923]'
    : isDeepSurface
      ? 'from-[#AD707B] via-[#C98791] to-[#AD707B] border-[#D8B66A]/55 text-[#FFF8F0]'
      : 'from-[#C98791] via-[#D9A0A3] to-[#AD707B] border-[#D8B66A]/55 text-[#FFF8F0]';

  const buttonClass = isBlushSurface
    ? 'bg-[#AD707B] text-[#FFF8F0] border border-[#D8B66A]/65 hover:bg-[#C98791]'
    : isDeepSurface
      ? 'bg-[#FFF8F0] text-[#AD707B] hover:bg-[#F3DADD]'
      : 'bg-[#D8B66A] text-[#3B2923] hover:bg-[#B99146] hover:text-[#FFF8F0]';

  return (
    <section className="max-w-7xl mx-auto px-3 sm:px-6 my-5 sm:my-7">
      <div
        className={`relative overflow-hidden rounded-2xl border shadow-[0_12px_32px_rgba(173,112,123,0.18)] bg-gradient-to-r ${containerStyle} px-5 py-4 sm:px-9 sm:py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-6`}
      >
        <h2 className="relative z-10 max-w-2xl font-editorial text-xl sm:text-[28px] font-semibold leading-tight">
          {banner?.title || 'Handcrafted Heritage Collections'}
        </h2>

        <button
          type="button"
          onClick={handleClick}
          className={`relative z-10 px-5 py-2.5 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors shrink-0 shadow-sm ${buttonClass}`}
        >
          <span>Discover Now</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </section>
  );
};

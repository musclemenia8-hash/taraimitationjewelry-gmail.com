import React from 'react';
import type { CategoryIconKey } from '../types/store';

export const BrandLogoMark: React.FC<{
  logoUrl: string | null | undefined;
  size?: 'sm' | 'md' | 'lg';
}> = ({ logoUrl, size = 'md' }) => {
  const dim =
    size === 'sm'
      ? 'w-10 h-10'
      : size === 'lg'
        ? 'w-16 h-16'
        : 'w-11 h-11 sm:w-12 sm:h-12';

  if (logoUrl) {
    return (
      <div
        className={`${dim} rounded-full overflow-hidden shrink-0 bg-[#FFF8F0] ring-1 ring-[#D8B66A]/85 shadow-sm flex items-center justify-center`}
      >
        <img
          src={logoUrl}
          alt="Tara Imitation Jewelry Original Logo"
          className="w-full h-full object-contain"
          referrerPolicy="no-referrer"
        />
      </div>
    );
  }

  // Fallback circular monogram only if no logoUrl is configured
  return (
    <div
      className={`${dim} rounded-full shrink-0 border border-[#D8B66A] bg-gradient-to-br from-[#FFF8F0] to-[#F8F0E7] flex items-center justify-center shadow-[inset_0_0_0_2px_rgba(216,182,106,0.3)]`}
      aria-label="Tara Imitation Jewelry Monogram"
    >
      <span className="font-serif text-base sm:text-lg font-semibold tracking-wider text-[#AD707B] leading-none">
        T
      </span>
    </div>
  );
};

export const CategoryJewelryIcon: React.FC<{ iconKey: CategoryIconKey; className?: string }> = ({
  iconKey,
  className = 'w-5 h-5',
}) => {
  switch (iconKey) {
    case 'temple':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className={className} aria-hidden="true">
          <path d="M4 5c1.5 6.5 4.2 10 8 10s6.5-3.5 8-10" strokeLinecap="round" />
          <circle cx="12" cy="17.5" r="2.75" />
          <path d="M9.5 19.5l-1 1.8M12 20.25V22M14.5 19.5l1 1.8" strokeLinecap="round" />
          <circle cx="7.5" cy="12" r="0.9" fill="currentColor" stroke="none" />
          <circle cx="16.5" cy="12" r="0.9" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'kundan':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className={className} aria-hidden="true">
          <path d="M5 6c1.5 5 4 7.5 7 7.5S17.5 11 19 6" strokeLinecap="round" />
          <path d="M12 13.5l3.2 4-3.2 4-3.2-4 3.2-4z" strokeLinejoin="round" />
          <circle cx="7.5" cy="11.5" r="1.4" />
          <circle cx="16.5" cy="11.5" r="1.4" />
        </svg>
      );
    case 'ranihaar':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className={className} aria-hidden="true">
          <path d="M6.5 3.5c0 7 2 11.5 5.5 13 3.5-1.5 5.5-6 5.5-13" strokeLinecap="round" />
          <path d="M8.5 3.5c0 5.5 1.3 9 3.5 10.5 2.2-1.5 3.5-5 3.5-10.5" strokeLinecap="round" opacity="0.7" />
          <circle cx="12" cy="18.2" r="2.4" />
          <path d="M12 20.6v1.4" strokeLinecap="round" />
        </svg>
      );
    case 'choker':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className={className} aria-hidden="true">
          <path d="M4 9c2.5 3.5 5.2 4.8 8 4.8s5.5-1.3 8-4.8" strokeLinecap="round" />
          <path d="M5.5 11.5c2 2.5 4.2 3.6 6.5 3.6s4.5-1.1 6.5-3.6" strokeLinecap="round" />
          <circle cx="8" cy="16" r="1" />
          <circle cx="12" cy="17" r="1.3" />
          <circle cx="16" cy="16" r="1" />
        </svg>
      );
    case 'bangles':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className={className} aria-hidden="true">
          <circle cx="10.5" cy="13" r="6.5" />
          <circle cx="14.5" cy="10.5" r="6" />
          <circle cx="10.5" cy="19.5" r="0.8" fill="currentColor" stroke="none" />
          <circle cx="14.5" cy="4.5" r="0.8" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'ad':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className={className} aria-hidden="true">
          <path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2L12 3z" strokeLinejoin="round" />
          <circle cx="12" cy="12" r="2" />
        </svg>
      );
    case 'earrings':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className={className} aria-hidden="true">
          <circle cx="8" cy="6" r="2" />
          <path d="M5 13c0-2 1.3-3.5 3-3.5s3 1.5 3 3.5H5z" />
          <circle cx="16" cy="6" r="2" />
          <path d="M13 13c0-2 1.3-3.5 3-3.5s3 1.5 3 3.5h-6z" />
          <path d="M6.5 15.5h3M14.5 15.5h3" strokeLinecap="round" />
        </svg>
      );
    case 'rings':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className={className} aria-hidden="true">
          <circle cx="12" cy="14" r="6" />
          <path d="M9.5 6.5L12 4l2.5 2.5L12 8.5 9.5 6.5z" strokeLinejoin="round" />
        </svg>
      );
    case 'mangalsutra':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className={className} aria-hidden="true">
          <path d="M5 5c1.5 7 4 10.5 7 10.5S17.5 12 19 5" strokeLinecap="round" strokeDasharray="2 2" />
          <circle cx="10.2" cy="17.5" r="2" />
          <circle cx="13.8" cy="17.5" r="2" />
        </svg>
      );
    case 'pendants':
    case 'necklace':
    default:
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className={className} aria-hidden="true">
          <path d="M5 5c2 6 4.5 9 7 9s5-3 7-9" strokeLinecap="round" />
          <path d="M12 14l2.5 3.5L12 21l-2.5-3.5L12 14z" strokeLinejoin="round" />
        </svg>
      );
  }
};

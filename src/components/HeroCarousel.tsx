import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { isSafeMediaUrl } from '../lib/format';
import { LuxuryVideoPlayer } from './LuxuryVideoPlayer';
import type { HeroMediaItem } from '../types/store';

export const HeroCarousel: React.FC = () => {
  const { settings } = useStore();

  const slides: HeroMediaItem[] = useMemo(() => {
    const videos = (settings.heroVideos || [])
      .filter((v) => isSafeMediaUrl(v.url))
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .slice(0, 2);
    const images = (settings.heroImages || [])
      .filter((img) => isSafeMediaUrl(img.url))
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .slice(0, 3);
    return [...videos, ...images];
  }, [settings.heroVideos, settings.heroImages]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [autoAdvancePaused, setAutoAdvancePaused] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const switchTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (activeIndex >= slides.length && slides.length > 0) {
      setActiveIndex(0);
    }
  }, [slides.length, activeIndex]);

  // Single managed auto-switch timer: ~2.8s per hero video (2–3s interval), ~4.5s per editorial image
  useEffect(() => {
    if (switchTimerRef.current !== null) {
      window.clearTimeout(switchTimerRef.current);
      switchTimerRef.current = null;
    }
    if (slides.length <= 1 || autoAdvancePaused) return;
    const current = slides[activeIndex];
    const duration = current?.type === 'video' ? 2800 : 4500;
    switchTimerRef.current = window.setTimeout(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, duration);
    return () => {
      if (switchTimerRef.current !== null) {
        window.clearTimeout(switchTimerRef.current);
        switchTimerRef.current = null;
      }
    };
  }, [activeIndex, slides, autoAdvancePaused]);

  if (slides.length === 0) return null;

  const nextIndex = slides.length > 1 ? (activeIndex + 1) % slides.length : -1;
  const goPrev = () => setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  const goNext = () => setActiveIndex((prev) => (prev + 1) % slides.length);

  return (
    <section aria-label="Featured Jewellery Campaign" className="max-w-7xl mx-auto px-3 sm:px-6 pt-4 sm:pt-7">
      <div
        className="relative rounded-2xl overflow-hidden border border-[#C98791]/45 bg-[#1E1816] shadow-[0_18px_46px_rgba(173,112,123,0.22)]"
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          if (touchStartX.current === null) return;
          const delta = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
          touchStartX.current = null;
          if (Math.abs(delta) > 40) {
            if (delta > 0) goPrev();
            else goNext();
          }
        }}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* Editorial Media Stage: Compact 20%-reduced vertical height with intelligent upper-center framing */}
          <div className="lg:col-span-7 relative aspect-[2/1] sm:aspect-[20/9] lg:aspect-auto lg:min-h-[275px] overflow-hidden bg-[#1E1816] flex items-center justify-center">
            {slides.map((slide, idx) => {
              const isActive = idx === activeIndex;
              const isNext = idx === nextIndex;
              return (
                <div
                  key={slide.id}
                  aria-hidden={!isActive}
                  className={`absolute inset-0 flex items-center justify-center transition-opacity duration-500 ease-out ${
                    isActive ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
                  }`}
                >
                  {slide.type === 'video' ? (
                    <LuxuryVideoPlayer
                      src={slide.url}
                      poster={slide.posterUrl}
                      title={slide.title || 'Tara Imitation Jewelry Campaign Film'}
                      autoPlay={isActive}
                      muted
                      loop
                      showNativeControls
                      isActive={isActive}
                      resetOnActivate
                      preload={isActive || isNext || idx === 0 ? 'auto' : 'metadata'}
                      fitMode="cover-upper"
                      onUserInteract={() => setAutoAdvancePaused(true)}
                      className="w-full h-full !aspect-auto"
                    />
                  ) : (
                    <img
                      src={slide.url}
                      alt={slide.title || 'Tara Imitation Jewelry Collection'}
                      loading={idx === 0 ? 'eager' : 'lazy'}
                      className="w-full h-full object-cover object-[50%_22%]"
                      referrerPolicy="no-referrer"
                    />
                  )}
                </div>
              );
            })}

            {/* Refined Navigation Arrows */}
            {slides.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Previous campaign slide"
                  className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-[#AD707B]/85 text-[#FFF8F0] border border-[#F3DADD]/55 hover:bg-[#C98791] flex items-center justify-center transition-colors shadow-md"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Next campaign slide"
                  className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-[#AD707B]/85 text-[#FFF8F0] border border-[#F3DADD]/55 hover:bg-[#C98791] flex items-center justify-center transition-colors shadow-md"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}

            {/* Carousel Indicators (Top-left to stay clear of native bottom player controls) */}
            {slides.length > 1 && (
              <div className="absolute top-3 left-3 z-20 flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-[#3B2923]/75 backdrop-blur-xs border border-[#D8B66A]/45">
                {slides.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    aria-label={`Go to slide ${idx + 1}`}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      idx === activeIndex ? 'w-5 bg-[#E8C1C2]' : 'w-1.5 bg-[#FFF8F0]/55 hover:bg-[#FFF8F0]'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Editorial Headline Panel — Dusty Rose / Peach Rose, Minimal Luxury Headline Only */}
          <div className="lg:col-span-5 relative overflow-hidden bg-gradient-to-br from-[#AD707B] via-[#C98791] to-[#AD707B] px-5 py-5 sm:px-8 sm:py-6 lg:px-9 lg:py-8 flex flex-col justify-center border-t lg:border-t-0 lg:border-l border-[#D8B66A]/35">
            <h1 className="font-serif text-[26px] sm:text-3xl lg:text-[36px] font-semibold text-[#FFF8F0] leading-[1.18]">
              Timeless Indian Elegance, Crafted for Every Celebration
            </h1>
          </div>
        </div>
      </div>
    </section>
  );
};

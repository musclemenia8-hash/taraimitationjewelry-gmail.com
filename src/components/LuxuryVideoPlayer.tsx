import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';

interface LuxuryVideoPlayerProps {
  src: string;
  poster?: string;
  title?: string;
  autoPlay?: boolean;
  muted?: boolean;
  loop?: boolean;
  showNativeControls?: boolean;
  compact?: boolean;
  isActive?: boolean;
  resetOnActivate?: boolean;
  lazyLoad?: boolean;
  preload?: 'none' | 'metadata' | 'auto';
  fitMode?: 'contain' | 'cover-upper';
  className?: string;
  onPlayStateChange?: (playing: boolean) => void;
  onUserInteract?: () => void;
}

/**
 * Cross-browser luxury jewellery video player:
 * - Preserves exact aspect ratio (never stretches, distorts, or awkwardly crops)
 * - Uses playsInline + webkit-playsinline for iOS Safari & Android Chrome
 * - Shows poster frame, smooth loading spinner, Play/Pause, Mute/Unmute, and native controls
 * - Graceful autoplay fallback and explicit retry on network error
 */
export const LuxuryVideoPlayer: React.FC<LuxuryVideoPlayerProps> = ({
  src,
  poster,
  title,
  autoPlay = false,
  muted: initialMuted = true,
  loop = true,
  showNativeControls = true,
  compact = false,
  isActive = true,
  resetOnActivate = false,
  lazyLoad = false,
  preload = 'metadata',
  fitMode = 'contain',
  className = '',
  onPlayStateChange,
  onUserInteract,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [shouldLoad, setShouldLoad] = useState(!lazyLoad);
  const [isInView, setIsInView] = useState(!lazyLoad);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(initialMuted);
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [retrySeed, setRetrySeed] = useState(0);

  // Lazy-load video stream near viewport and pause automatically when scrolled out of view
  useEffect(() => {
    if (!lazyLoad) {
      setShouldLoad(true);
      setIsInView(true);
      return;
    }
    const container = containerRef.current;
    if (!container || typeof IntersectionObserver === 'undefined') {
      setShouldLoad(true);
      setIsInView(true);
      return;
    }

    const loadObserver = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShouldLoad(true);
          loadObserver.disconnect();
        }
      },
      { rootMargin: '240px 0px' }
    );

    const playObserver = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((e) => e.isIntersecting);
        setIsInView(visible);
      },
      { threshold: 0.2 }
    );

    loadObserver.observe(container);
    playObserver.observe(container);
    return () => {
      loadObserver.disconnect();
      playObserver.disconnect();
    };
  }, [lazyLoad]);

  const effectivelyActive = isActive && (!lazyLoad || isInView);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.setAttribute('playsinline', '');
    el.setAttribute('webkit-playsinline', 'true');
  }, [src, retrySeed, shouldLoad]);

  useEffect(() => {
    setHasError(false);
    setIsLoading(false);
  }, [src]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.muted = isMuted;
  }, [isMuted, shouldLoad]);

  // Synchronize playback with active/in-view state & autoplay preference without causing flicker
  useEffect(() => {
    const el = videoRef.current;
    if (!el || !shouldLoad) return;

    if (!effectivelyActive) {
      el.pause();
      return;
    }

    if (autoPlay && !hasError) {
      if (resetOnActivate && el.readyState >= 2) {
        try {
          el.currentTime = 0;
        } catch {
          // Ignore seek errors on unbuffered streams
        }
      }
      const playPromise = el.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          setIsPlaying(false);
        });
      }
    }
  }, [effectivelyActive, autoPlay, hasError, resetOnActivate, src, retrySeed, shouldLoad]);

  const togglePlay = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    const el = videoRef.current;
    if (!el) return;
    onUserInteract?.();
    if (el.paused || el.ended) {
      setHasError(false);
      const p = el.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          setIsPlaying(false);
        });
      }
    } else {
      el.pause();
    }
  };

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    const el = videoRef.current;
    if (!el) return;
    onUserInteract?.();
    const nextMuted = !isMuted;
    el.muted = nextMuted;
    setIsMuted(nextMuted);
  };

  const handleRetry = (e: React.MouseEvent) => {
    e.stopPropagation();
    setHasError(false);
    setIsLoading(true);
    setRetrySeed((n) => n + 1);
    const el = videoRef.current;
    if (el) {
      el.load();
      void el.play().catch(() => {
        setIsLoading(false);
      });
    }
  };

  return (
    <div
      ref={containerRef}
      className={`relative w-full aspect-video bg-[#1E1816] overflow-hidden select-none ${className}`}
    >
      {shouldLoad ? (
        <video
          key={`${src}_${retrySeed}`}
          ref={videoRef}
          poster={poster}
          muted={isMuted}
          loop={loop}
          playsInline
          controls={showNativeControls && !hasError}
          controlsList="nodownload"
          preload={preload}
          aria-label={title || 'Tara Imitation Jewelry product film'}
          onLoadStart={() => setIsLoading(true)}
          onWaiting={() => setIsLoading(true)}
          onLoadedData={() => setIsLoading(false)}
          onCanPlay={() => setIsLoading(false)}
          onPlaying={() => {
            setIsLoading(false);
            setHasError(false);
            setIsPlaying(true);
            onPlayStateChange?.(true);
          }}
          onPause={() => {
            setIsPlaying(false);
            onPlayStateChange?.(false);
          }}
          onEnded={() => {
            if (!loop) {
              setIsPlaying(false);
              onPlayStateChange?.(false);
            }
          }}
          onError={() => {
            setIsLoading(false);
            setIsPlaying(false);
            setHasError(true);
          }}
          className={`w-full h-full bg-[#1E1816] ${
            fitMode === 'cover-upper' ? 'object-cover object-[50%_25%]' : 'object-contain'
          }`}
        >
          <source src={src} type="video/mp4" />
          Your browser does not support HTML5 MP4 video playback.
        </video>
      ) : poster ? (
        <img
          src={poster}
          alt={title || 'Tara Imitation Jewelry film preview'}
          loading="lazy"
          decoding="async"
          className={`w-full h-full bg-[#1E1816] ${
            fitMode === 'cover-upper' ? 'object-cover object-[50%_25%]' : 'object-contain'
          }`}
        />
      ) : (
        <div className="w-full h-full bg-[#1E1816]" />
      )}

      {/* Buffering Indicator */}
      {isLoading && !hasError && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#3B2923]/30">
          <span className="w-10 h-10 rounded-full bg-[#AD707B]/90 text-[#FFF8F0] flex items-center justify-center shadow-md border border-[#F3DADD]/45">
            <Loader2 className="w-5 h-5 animate-spin" />
          </span>
        </div>
      )}

      {/* Center Play Overlay when Paused (only when native controls aren't obstructing or in custom/compact mode) */}
      {!isPlaying && !isLoading && !hasError && !showNativeControls && (
        <button
          type="button"
          onClick={togglePlay}
          aria-label={`Play ${title || 'video'}`}
          className="absolute inset-0 flex items-center justify-center bg-[#3B2923]/25 hover:bg-[#3B2923]/15 transition-colors"
        >
          <span
            className={`${
              compact ? 'w-11 h-11' : 'w-14 h-14'
            } rounded-full bg-[#AD707B]/90 border border-[#F3DADD] text-[#FFF8F0] flex items-center justify-center shadow-lg hover:scale-105 transition-transform`}
          >
            <Play className={`${compact ? 'w-4 h-4' : 'w-6 h-6'} fill-current ml-0.5`} />
          </span>
        </button>
      )}

      {/* Quick Top-Right Play/Pause & Mute Controls (clear of native bottom scrubber) */}
      {shouldLoad && !hasError && (
        <div
          className={`absolute ${
            compact ? 'top-2 right-2 gap-1.5' : 'top-3 right-3 gap-2'
          } z-20 flex items-center`}
        >
          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? 'Pause video' : 'Play video'}
            className={`${
              compact ? 'px-2 py-1 text-[10px]' : 'px-2.5 py-1.5 text-[11px]'
            } rounded-full bg-[#AD707B]/90 text-[#FFF8F0] hover:bg-[#C98791] font-medium inline-flex items-center gap-1 backdrop-blur-xs border border-[#F3DADD]/45 transition-colors`}
          >
            {isPlaying ? (
              <>
                <Pause className="w-3 h-3 text-[#F3DADD]" />
                {!compact && <span>Pause</span>}
              </>
            ) : (
              <>
                <Play className="w-3 h-3 fill-current text-[#F3DADD]" />
                {!compact && <span>Play</span>}
              </>
            )}
          </button>

          <button
            type="button"
            onClick={toggleMute}
            aria-label={isMuted ? 'Unmute video' : 'Mute video'}
            className={`${
              compact ? 'w-6 h-6' : 'w-7 h-7'
            } rounded-full bg-[#AD707B]/90 text-[#F3DADD] hover:bg-[#C98791] hover:text-[#FFF8F0] flex items-center justify-center backdrop-blur-xs border border-[#F3DADD]/45 transition-colors`}
          >
            {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      )}

      {/* Explicit Error Recovery State */}
      {hasError && (
        <div className="absolute inset-0 z-20 bg-[#3B2923]/92 flex flex-col items-center justify-center p-4 text-center text-[#FFF8F0]">
          <p className="font-serif text-base sm:text-lg text-[#FFF8F0]">
            Unable to load video stream
          </p>
          <p className="text-xs text-[#F3DADD]/85 mt-1 max-w-xs">
            Please check your connection and tap retry to play this jewellery film.
          </p>
          <button
            type="button"
            onClick={handleRetry}
            className="mt-3 px-4 py-1.5 rounded-lg bg-[#D8B66A] text-[#3B2923] text-xs font-semibold hover:bg-[#B99146] hover:text-[#FFF8F0] inline-flex items-center gap-1.5 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Retry Video</span>
          </button>
        </div>
      )}
    </div>
  );
};

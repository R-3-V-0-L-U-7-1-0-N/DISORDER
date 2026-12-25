import React, { useState } from 'react';
import { BANNER_MAP } from '../data/profileCatalog';

export interface BannerBackdropProps {
  bannerId: string;
  variant?: 'hero' | 'card' | 'bar' | 'compact';
  className?: string;
}

/**
 * 32 Cinematic Faded & Softly-Blurred Luxury Noir Backdrops (WebP).
 * Every banner renders its bespoke blurred atmospheric artwork with directional
 * dark obsidian fade & eye-comfort scrim so foreground text and avatars remain
 * effortlessly legible with zero glare or visual fatigue.
 */
export const BannerBackdrop: React.FC<BannerBackdropProps> = ({
  bannerId,
  variant = 'hero',
  className = '',
}) => {
  const banner = BANNER_MAP[bannerId] || BANNER_MAP.velvet_obsidian;
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = Boolean(banner.imageSrc) && failedSrc !== banner.imageSrc;

  const imgOpacityClass =
    variant === 'card'
      ? 'opacity-[0.82]'
      : variant === 'compact'
      ? 'opacity-[0.74]'
      : variant === 'bar'
      ? 'opacity-[0.68]'
      : 'opacity-[0.74]';

  const scrimClass =
    variant === 'card'
      ? 'bg-gradient-to-t from-zinc-950/88 via-zinc-950/32 to-zinc-950/15'
      : variant === 'compact'
      ? 'bg-gradient-to-t from-zinc-950/78 via-zinc-950/24 to-zinc-950/15'
      : variant === 'bar'
      ? 'bg-gradient-to-r from-zinc-950/84 via-zinc-950/46 to-zinc-950/22'
      : 'bg-gradient-to-r from-zinc-950/82 via-zinc-950/40 to-zinc-950/55';

  return (
    <div
      data-banner-backdrop={banner.id}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden z-0 select-none ${className}`}
    >
      {showImage ? (
        <img
          src={banner.imageSrc}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          draggable={false}
          data-banner-art={banner.id}
          onError={() => setFailedSrc(banner.imageSrc)}
          className={`w-full h-full object-cover object-center blur-[1px] scale-[1.05] saturate-[0.92] ${imgOpacityClass}`}
        />
      ) : (
        <div
          data-banner-art={banner.id}
          className="w-full h-full bg-gradient-to-br from-zinc-950/80 via-transparent to-zinc-950/80"
        />
      )}
      <div className={`absolute inset-0 ${scrimClass}`} />
      <div className="absolute inset-0 ring-1 ring-inset ring-white/[0.06] rounded-[inherit]" />
    </div>
  );
};

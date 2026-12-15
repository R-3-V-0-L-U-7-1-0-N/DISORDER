import React, { useState } from 'react';
import { AVATAR_MAP, FRAME_MAP, getFrameClipPath } from '../data/profileCatalog';
import { PrestigeFrameOverlay } from './PrestigeFrameOverlay';

interface ProfileAvatarProps {
  avatarId: string;
  frameId: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  xs: 'w-8 h-8',
  sm: 'w-11 h-11',
  md: 'w-16 h-16',
  lg: 'w-24 h-24',
};

const COMPACT_RADIUS_MAP = {
  xs: 'rounded-lg',
  sm: 'rounded-lg',
  md: 'rounded-xl',
  lg: 'rounded-2xl',
};

export const ProfileAvatar: React.FC<ProfileAvatarProps> = ({
  avatarId,
  frameId,
  size = 'md',
  className = '',
}) => {
  const avatar = AVATAR_MAP[avatarId] || AVATAR_MAP.noir_fedora;
  const frame = FRAME_MAP[frameId] || FRAME_MAP.obsidian_matte;
  const c1 = avatar.accentHex;
  const c2 = avatar.secondaryHex;

  const [failedAvatarSrc, setFailedAvatarSrc] = useState<string | null>(null);
  const [failedFrameSrc, setFailedFrameSrc] = useState<string | null>(null);

  const showAvatarImg = Boolean(avatar.imageSrc) && failedAvatarSrc !== avatar.imageSrc;
  const use3DFrame = size !== 'xs' && Boolean(frame.imageSrc) && failedFrameSrc !== frame.imageSrc;
  const clipPath = getFrameClipPath(frame.shape);
  const insetPct = use3DFrame ? frame.portraitInsetPct : 0;

  const animClass =
    frame.animation === 'shimmer'
      ? 'bl-frame-shimmer'
      : frame.animation === 'ember'
      ? 'bl-frame-ember'
      : frame.animation === 'prism'
      ? 'bl-frame-prism'
      : frame.animation === 'pulse'
      ? 'bl-frame-pulse'
      : '';

  const hasOuterNeon = Boolean(frame.glowHex || animClass);
  const resolvedGlow = frame.glowHex || frame.primaryHex;

  return (
    <div
      data-profile-frame={frame.id}
      data-profile-frame-shape={frame.shape}
      data-profile-frame-mode={use3DFrame ? '3d' : 'compact'}
      data-profile-avatar={avatar.id}
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${SIZE_MAP[size]} ${className}`}
    >
      {/* Layer 0 (z-0): True Outer-Only LED Neon Silhouette BEHIND the opaque portrait.
          Because Layer 1 (z-10) is solid opaque, 100% of inward glow is occluded—only the
          crisp outer LED neon halo following the exact 3D frame perimeter shines outward! */}
      {use3DFrame && hasOuterNeon && (
        <img
          src={frame.imageSrc}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          draggable={false}
          data-frame-outer-neon={frame.id}
          className={`pointer-events-none absolute inset-0 w-full h-full object-contain z-0 select-none ${animClass}`}
          style={
            {
              '--bl-frame-glow': resolvedGlow,
              ...(animClass
                ? {}
                : {
                    filter: `drop-shadow(0 0 3px ${resolvedGlow}) drop-shadow(0 0 7px ${resolvedGlow})`,
                  }),
            } as React.CSSProperties
          }
        />
      )}

      {/* Layer 1 (z-10): Solid opaque portrait interior — completely blocks any inward LED bleed */}
      <div
        className={`absolute z-10 overflow-hidden bg-zinc-950 ${
          clipPath ? '' : use3DFrame ? 'rounded-md' : COMPACT_RADIUS_MAP[size]
        }`}
        style={{
          inset: `${insetPct}%`,
          clipPath,
          backgroundImage: `radial-gradient(circle at 30% 20%, ${c1}22 0%, ${c2}44 58%, #09090f 100%)`,
        }}
      >
        {showAvatarImg ? (
          <img
            src={avatar.imageSrc}
            alt={avatar.nameEn}
            loading="lazy"
            decoding="async"
            draggable={false}
            onError={() => setFailedAvatarSrc(avatar.imageSrc)}
            className="w-full h-full object-cover select-none"
          />
        ) : (
          <svg viewBox="0 0 64 64" className="w-full h-full p-1.5" fill="none" aria-hidden="true">
            <circle cx="32" cy="32" r="22" stroke={c1} strokeWidth="2.2" />
            <path
              d="M32 15C26 24 19 29 19 36C19 41 23 44 27 44C29.5 44 31 42.5 32 41C33 42.5 34.5 44 37 44C41 44 45 41 45 36C45 29 38 24 32 15Z"
              fill={`${c1}35`}
              stroke={c1}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path d="M26 50H38L32 41L26 50Z" fill={c1} />
          </svg>
        )}
      </div>

      {/* Layer 2 (z-20): Crisp 3D sculpted RGBA WebP bezel on top with ZERO inward neon spill */}
      {use3DFrame ? (
        <img
          src={frame.imageSrc}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          draggable={false}
          data-frame-art-3d={frame.id}
          onError={() => setFailedFrameSrc(frame.imageSrc)}
          className="pointer-events-none absolute inset-0 w-full h-full object-contain z-20 select-none"
        />
      ) : (
        <div className="pointer-events-none absolute inset-0 z-20">
          <PrestigeFrameOverlay frame={frame} compact={size === 'xs'} />
        </div>
      )}
    </div>
  );
};

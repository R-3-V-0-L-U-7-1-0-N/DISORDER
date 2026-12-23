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


function renderVectorAvatarCrest(avatarId: string, c1: string, c2: string) {
  switch (avatarId) {
    case 'crest_gold_compass':
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full p-1.5" fill="none" aria-hidden="true" data-avatar-crest={avatarId}>
          <circle cx="32" cy="32" r="23" stroke={c1} strokeWidth="2" strokeDasharray="3 3" />
          <circle cx="32" cy="32" r="16" fill={`${c2}cc`} stroke={c1} strokeWidth="1.5" />
          <polygon points="32,8 37,28 56,32 37,36 32,56 27,36 8,32 27,28" fill={c1} stroke="#09090b" strokeWidth="1.2" />
          <circle cx="32" cy="32" r="4" fill="#09090b" stroke="#fffbeb" strokeWidth="1.2" />
        </svg>
      );
    case 'crest_crimson_scales':
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full p-1.5" fill="none" aria-hidden="true" data-avatar-crest={avatarId}>
          <circle cx="32" cy="32" r="24" fill={`${c2}aa`} stroke={c1} strokeWidth="2" />
          <path d="M32 14V48M20 48H44M16 23H48" stroke={c1} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M16 23L11 35H21L16 23ZM48 23L43 35H53L48 23Z" fill={`${c1}44`} stroke={c1} strokeWidth="1.6" strokeLinejoin="round" />
          <circle cx="32" cy="14" r="3" fill="#ffe4e6" />
        </svg>
      );
    case 'crest_iron_shield':
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full p-1.5" fill="none" aria-hidden="true" data-avatar-crest={avatarId}>
          <path d="M32 8L52 16V33C52 45 43 52 32 57C21 52 12 45 12 33V16L32 8Z" fill={`${c2}dd`} stroke={c1} strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M32 15L45 20V32C45 40 39 46 32 49C25 46 19 40 19 32V20L32 15Z" fill={`${c1}28`} stroke="#f59e0b" strokeWidth="1.4" />
          <path d="M26 32L30 36L39 26" stroke="#f8fafc" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'crest_emerald_flask':
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full p-1.5" fill="none" aria-hidden="true" data-avatar-crest={avatarId}>
          <circle cx="32" cy="32" r="24" fill={`${c2}aa`} stroke={c1} strokeWidth="2" />
          <path d="M26 14H38M29 14V25L18 45C17 47 18.5 50 21 50H43C45.5 50 47 47 46 45L35 25V14" stroke={c1} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M22 40H42L45 46C45.5 47.5 44.5 49 43 49H21C19.5 49 18.5 47.5 19 46L22 40Z" fill={`${c1}66`} />
          <circle cx="30" cy="34" r="2" fill="#ecfdf5" />
          <circle cx="35" cy="37" r="1.5" fill="#ecfdf5" />
        </svg>
      );
    case 'crest_lombard_key':
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full p-1.5" fill="none" aria-hidden="true" data-avatar-crest={avatarId}>
          <circle cx="32" cy="32" r="24" fill={`${c2}bb`} stroke={c1} strokeWidth="2.2" />
          <circle cx="24" cy="32" r="9" fill={`${c1}28`} stroke={c1} strokeWidth="2.5" />
          <path d="M33 32H50M44 32V39M49 32V37" stroke={c1} strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="24" cy="32" r="3" fill="#ffffff" />
        </svg>
      );
    case 'crest_red_wedding_dagger':
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full p-1.5" fill="none" aria-hidden="true" data-avatar-crest={avatarId}>
          <circle cx="32" cy="32" r="24" fill={`${c2}cc`} stroke={c1} strokeWidth="2.2" />
          <path d="M16 48L46 14L49 17L22 50L16 48Z" fill={c1} stroke="#fde68a" strokeWidth="1.2" />
          <path d="M17 34L30 47" stroke="#fbbf24" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="15" cy="49" r="3" fill="#fde047" />
        </svg>
      );
    case 'crest_lab_99_diamond':
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full p-1.5" fill="none" aria-hidden="true" data-avatar-crest={avatarId}>
          <polygon points="32,8 54,26 32,56 10,26" fill={`${c1}33`} stroke={c1} strokeWidth="2.4" strokeLinejoin="round" />
          <polygon points="32,8 42,26 32,56 22,26" fill={`${c1}55`} stroke="#ecfeff" strokeWidth="1.2" />
          <line x1="10" y1="26" x2="54" y2="26" stroke="#ecfeff" strokeWidth="1.6" />
        </svg>
      );
    case 'crest_symmetry_crown':
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full p-1.5" fill="none" aria-hidden="true" data-avatar-crest={avatarId}>
          <circle cx="32" cy="32" r="24" fill={`${c2}bb`} stroke={c1} strokeWidth="2.2" />
          <path d="M14 42L18 22L27 31L32 17L37 31L46 22L50 42H14Z" fill={`${c1}55`} stroke={c1} strokeWidth="2.2" strokeLinejoin="round" />
          <rect x="15" y="44" width="34" height="4" rx="2" fill={c1} />
          <circle cx="32" cy="17" r="2.5" fill="#ffffff" />
        </svg>
      );
    case 'crest_velvet_eclipse':
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full p-1.5" fill="none" aria-hidden="true" data-avatar-crest={avatarId}>
          <circle cx="32" cy="32" r="23" fill={`${c2}cc`} stroke={c1} strokeWidth="2.2" />
          <circle cx="32" cy="32" r="14" fill="#09090b" stroke="#f43f5e" strokeWidth="2.2" />
          <path d="M22 22C29 18 41 21 44 32C41 42 30 46 22 42C29 41 34 37 34 32C34 27 29 23 22 22Z" fill={c1} />
          <polygon points="32,7 35,12 32,16 29,12" fill="#fde047" />
        </svg>
      );
    case 'crest_neon_phoenix':
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full p-1.5" fill="none" aria-hidden="true" data-avatar-crest={avatarId}>
          <polygon points="32,7 54,19 54,45 32,57 10,45 10,19" fill={`${c2}bb`} stroke={c1} strokeWidth="2.2" />
          <path d="M16 25L32 34L48 25L40 42L32 50L24 42L16 25Z" fill={`${c1}44`} stroke={c1} strokeWidth="2" strokeLinejoin="round" />
          <path d="M32 14L38 28L32 34L26 28L32 14Z" fill="#f43f5e" stroke="#e0f2fe" strokeWidth="1.2" />
        </svg>
      );
    case 'crest_obsidian_cobra':
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full p-1.5" fill="none" aria-hidden="true" data-avatar-crest={avatarId}>
          <circle cx="32" cy="32" r="24" fill="#09090b" stroke={c1} strokeWidth="2.4" />
          <path d="M20 44C18 32 22 18 32 14C42 18 46 32 44 44L32 52L20 44Z" fill={`${c1}30`} stroke={c1} strokeWidth="2" strokeLinejoin="round" />
          <polygon points="27,28 31,32 27,34" fill="#ef4444" />
          <polygon points="37,28 33,32 37,34" fill="#ef4444" />
          <path d="M32 36V44M29 44L32 47L35 44" stroke="#fde047" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'crest_disorder_apex':
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full p-1.5" fill="none" aria-hidden="true" data-avatar-crest={avatarId}>
          <circle cx="32" cy="32" r="24" fill={`${c2}cc`} stroke={c1} strokeWidth="2.4" />
          <path d="M32 12C25 22 17 28 17 36C17 41 21 45 26 45C29 45 31 43 32 41C33 43 35 45 38 45C43 45 47 41 47 36C47 28 39 22 32 12Z" fill={`${c1}50`} stroke="#fde047" strokeWidth="2" strokeLinejoin="round" />
          <path d="M25 51H39L32 41L25 51Z" fill="#fde047" />
          <circle cx="32" cy="28" r="3.2" fill="#ffffff" />
        </svg>
      );
    default:
      return (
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
      );
  }
}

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
          renderVectorAvatarCrest(avatar.id, c1, c2)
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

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
  const gid = `crest-g-${avatarId}`;
  const bgId = `crest-bg-${avatarId}`;
  const glossId = `crest-gl-${avatarId}`;
  const rimId = `crest-rm-${avatarId}`;
  const wrap = (inner: React.ReactNode) => (
    <svg viewBox="0 0 64 64" className="w-full h-full p-0.5" fill="none" aria-hidden="true" data-avatar-crest={avatarId}>
      <defs>
        <linearGradient id={gid} x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fffdf7" stopOpacity="0.96" />
          <stop offset="28%" stopColor={c1} />
          <stop offset="68%" stopColor={c2} />
          <stop offset="100%" stopColor="#18181b" />
        </linearGradient>
        <linearGradient id={rimId} x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.85" />
          <stop offset="38%" stopColor={c1} stopOpacity="0.9" />
          <stop offset="75%" stopColor={c2} stopOpacity="0.9" />
          <stop offset="100%" stopColor="#09090b" />
        </linearGradient>
        <radialGradient id={bgId} cx="32" cy="22" r="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={c1} stopOpacity="0.22" />
          <stop offset="48%" stopColor={c2} stopOpacity="0.62" />
          <stop offset="100%" stopColor="#06060a" />
        </radialGradient>
        <linearGradient id={glossId} x1="32" y1="4" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* Recessed obsidian enamel coin base + brushed double-bevel metallic rim */}
      <circle cx="32" cy="32" r="28.5" fill="#06060a" stroke={`url(#${rimId})`} strokeWidth="2.4" />
      <circle cx="32" cy="32" r="26" fill={`url(#${bgId})`} stroke="#000000" strokeOpacity="0.65" strokeWidth="1.2" />
      <circle cx="32" cy="32" r="24" stroke={c1} strokeOpacity="0.28" strokeWidth="0.8" strokeDasharray="2 2.5" />
      <circle cx="32" cy="32" r="21.5" stroke="#ffffff" strokeOpacity="0.08" strokeWidth="0.6" />
      {/* Central heraldic relief artwork */}
      <g style={{ filter: 'drop-shadow(0 1.5px 2.5px rgba(0,0,0,0.85))' }}>
        {inner}
      </g>
      {/* Subtle luxury enamel dome glass highlight */}
      <path d="M11 26 A22 22 0 0 1 53 26 Q32 33 11 26 Z" fill={`url(#${glossId})`} />
    </svg>
  );

  switch (avatarId) {
    case 'crest_gold_compass':
      return wrap(
        <>
          <circle cx="32" cy="32" r="15" fill="#09090b" fillOpacity="0.72" stroke={c1} strokeWidth="1.2" />
          <polygon points="32,8 36.5,27.5 56,32 36.5,36.5 32,56 27.5,36.5 8,32 27.5,27.5" fill={`url(#${gid})`} stroke="#09090b" strokeWidth="1.2" />
          <polygon points="32,16 34.5,29.5 48,32 34.5,34.5 32,48 29.5,34.5 16,32 29.5,29.5" fill="#fffbeb" fillOpacity="0.35" />
          <circle cx="32" cy="32" r="4.2" fill="#09090b" stroke="#fef3c7" strokeWidth="1.5" />
        </>
      );
    case 'crest_crimson_scales':
      return wrap(
        <>
          <path d="M32 13V49M19 49H45M15 22H49" stroke={`url(#${gid})`} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M15 22L10 36H20L15 22ZM49 22L44 36H54L49 22Z" fill={c1} fillOpacity="0.35" stroke="#fecdd3" strokeWidth="1.5" strokeLinejoin="round" />
          <circle cx="32" cy="13" r="3.4" fill="#ffe4e6" stroke={c1} strokeWidth="1.3" />
          <rect x="27" y="45" width="10" height="4" rx="1.5" fill={c1} />
        </>
      );
    case 'crest_iron_shield':
      return wrap(
        <>
          <path d="M32 10L50 17V33C50 43.5 42 50 32 54.5C22 50 14 43.5 14 33V17L32 10Z" fill="#09090b" fillOpacity="0.78" stroke={`url(#${gid})`} strokeWidth="2.3" strokeLinejoin="round" />
          <path d="M32 15.5L44.5 20.5V32C44.5 39.5 39 44.8 32 48C25 44.8 19.5 39.5 19.5 32V20.5L32 15.5Z" fill={c1} fillOpacity="0.22" stroke="#fbbf24" strokeWidth="1.3" />
          <path d="M25.5 32.5L30 37L40 25.5" stroke="#f8fafc" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
    case 'crest_emerald_flask':
      return wrap(
        <>
          <path d="M25 13H39M28.5 13V24.5L17.5 45.5C16.5 47.5 18 50 20.5 50H43.5C46 50 47.5 47.5 46.5 45.5L35.5 24.5V13" stroke={`url(#${gid})`} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M21.5 39.5H42.5L45.5 46C46 47.5 45 49 43.5 49H20.5C19 49 18 47.5 18.5 46L21.5 39.5Z" fill={c1} fillOpacity="0.65" />
          <circle cx="29" cy="33.5" r="2.2" fill="#ecfdf5" />
          <circle cx="35.5" cy="36.5" r="1.6" fill="#a7f3d0" />
          <circle cx="32" cy="44" r="1.5" fill="#ffffff" />
        </>
      );
    case 'crest_lombard_key':
      return wrap(
        <>
          <circle cx="23.5" cy="32" r="9.5" fill={c1} fillOpacity="0.24" stroke={`url(#${gid})`} strokeWidth="2.6" />
          <circle cx="23.5" cy="32" r="4" fill="#09090b" stroke="#fef3c7" strokeWidth="1.5" />
          <path d="M33 32H51M43 32V40M48.5 32V38" stroke={`url(#${gid})`} strokeWidth="3" strokeLinecap="round" />
          <circle cx="51" cy="32" r="1.8" fill="#ffffff" />
        </>
      );
    case 'crest_red_wedding_dagger':
      return wrap(
        <>
          <path d="M16 48L46 13L50 17L22 50L16 48Z" fill={`url(#${gid})`} stroke="#fde68a" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M17 34L30 47" stroke="#fbbf24" strokeWidth="3.4" strokeLinecap="round" />
          <circle cx="15" cy="49" r="3.2" fill="#fde047" stroke="#7f1d1d" strokeWidth="1.2" />
          <path d="M41 25C43 29 45 31 45 34A3 3 0 0 1 39 34C39 31 40 29 41 25Z" fill="#f43f5e" />
        </>
      );
    case 'crest_lab_99_diamond':
      return wrap(
        <>
          <polygon points="32,9 53,26 32,55 11,26" fill={c1} fillOpacity="0.28" stroke={`url(#${gid})`} strokeWidth="2.4" strokeLinejoin="round" />
          <polygon points="32,9 42,26 32,55 22,26" fill={c1} fillOpacity="0.45" stroke="#ecfeff" strokeWidth="1.3" />
          <line x1="11" y1="26" x2="53" y2="26" stroke="#ffffff" strokeWidth="1.6" />
          <circle cx="32" cy="26" r="2.5" fill="#ffffff" />
        </>
      );
    case 'crest_symmetry_crown':
      return wrap(
        <>
          <path d="M14 42L18 20L27 30L32 15L37 30L46 20L50 42H14Z" fill={`url(#${gid})`} fillOpacity="0.72" stroke="#fef9c3" strokeWidth="1.8" strokeLinejoin="round" />
          <rect x="15" y="44" width="34" height="4.5" rx="2" fill={`url(#${gid})`} />
          <circle cx="32" cy="15" r="2.8" fill="#ffffff" />
          <circle cx="18" cy="20" r="2" fill="#fde047" />
          <circle cx="46" cy="20" r="2" fill="#fde047" />
        </>
      );
    case 'crest_velvet_eclipse':
      return wrap(
        <>
          <circle cx="32" cy="32" r="14.5" fill="#09090b" stroke="#f43f5e" strokeWidth="2.2" />
          <path d="M21 21C29 17 41 21 44.5 32C41 43 30 47 21 43C29 42 34.5 37.5 34.5 32C34.5 26.5 29 22 21 21Z" fill={`url(#${gid})`} />
          <polygon points="32,7 35,12.5 32,17 29,12.5" fill="#fde047" />
        </>
      );
    case 'crest_neon_phoenix':
      return wrap(
        <>
          <polygon points="32,9 51,20 51,44 32,55 13,44 13,20" fill="#09090b" fillOpacity="0.65" stroke={c1} strokeWidth="1.6" />
          <path d="M15 24L32 34L49 24L40.5 42L32 51L23.5 42L15 24Z" fill={`url(#${gid})`} fillOpacity="0.58" stroke="#e0f2fe" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M32 13L38 28L32 34L26 28L32 13Z" fill="#f43f5e" stroke="#ffffff" strokeWidth="1.2" />
        </>
      );
    case 'crest_obsidian_cobra':
      return wrap(
        <>
          <path d="M19 44C17 31 22 17 32 13C42 17 47 31 45 44L32 53L19 44Z" fill={`url(#${gid})`} fillOpacity="0.35" stroke={`url(#${gid})`} strokeWidth="2.2" strokeLinejoin="round" />
          <polygon points="26,27.5 31,31.5 26,34" fill="#ef4444" stroke="#fecaca" strokeWidth="0.6" />
          <polygon points="38,27.5 33,31.5 38,34" fill="#ef4444" stroke="#fecaca" strokeWidth="0.6" />
          <path d="M32 35.5V44.5M28.5 44.5L32 48L35.5 44.5" stroke="#fde047" strokeWidth="2" strokeLinecap="round" />
        </>
      );
    case 'crest_disorder_apex':
      return wrap(
        <>
          <path d="M32 11C24.5 21.5 16.5 28 16.5 36.5C16.5 41.5 20.5 45.5 25.5 45.5C28.8 45.5 31 43.5 32 41.5C33 43.5 35.2 45.5 38.5 45.5C43.5 45.5 47.5 41.5 47.5 36.5C47.5 28 39.5 21.5 32 11Z" fill={`url(#${gid})`} fillOpacity="0.72" stroke="#fde047" strokeWidth="2" strokeLinejoin="round" />
          <path d="M24.5 52H39.5L32 41.5L24.5 52Z" fill="#fde047" />
          <circle cx="32" cy="28" r="3.4" fill="#ffffff" />
        </>
      );
    case 'crest_narco_submarine':
      return wrap(
        <>
          <path d="M12 37C12 31 20 28 32 28C44 28 52 31 52 37C52 41 44 43 32 43C20 43 12 41 12 37Z" fill={`url(#${gid})`} fillOpacity="0.6" stroke="#e0f2fe" strokeWidth="1.6" />
          <path d="M27 28V20H37V28" fill={c2} stroke={c1} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M32 20V14H37" stroke="#fde047" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="24" cy="36" r="2.2" fill="#e0f2fe" />
          <circle cx="32" cy="36" r="2.2" fill="#e0f2fe" />
          <circle cx="40" cy="36" r="2.2" fill="#e0f2fe" />
          <path d="M16 48Q24 45 32 48T48 48" stroke={c1} strokeWidth="1.5" strokeLinecap="round" />
        </>
      );
    case 'crest_cartel_armorer':
      return wrap(
        <>
          <path d="M16 25H48L44 35H20L16 25Z" fill={`url(#${gid})`} stroke="#fde68a" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M24 35L20 47H44L40 35" fill={c2} stroke={c1} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M21 15L43 22M43 15L21 22" stroke="#fef08a" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="32" cy="30" r="2.2" fill="#09090b" />
        </>
      );
    case 'crest_trauma_surgeon':
      return wrap(
        <>
          <rect x="27.5" y="14" width="9" height="36" rx="2.5" fill={`url(#${gid})`} stroke="#fecdd3" strokeWidth="1.4" />
          <rect x="14" y="27.5" width="36" height="9" rx="2.5" fill={`url(#${gid})`} stroke="#fecdd3" strokeWidth="1.4" />
          <circle cx="32" cy="32" r="5" fill="#09090b" stroke="#ffffff" strokeWidth="1.6" />
          <path d="M29.5 32H34.5M32 29.5V34.5" stroke="#f43f5e" strokeWidth="1.8" strokeLinecap="round" />
        </>
      );
    case 'crest_cigar_mahogany':
      return wrap(
        <>
          <path d="M15 44L41 18L47 24L21 50L15 44Z" fill={`url(#${gid})`} stroke="#fef3c7" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M37 22L43 28" stroke="#ef4444" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M44 15C46 12 49 13 48 16C51 15 52 18 49 20" stroke="#fb923c" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="45" cy="21" r="2" fill="#fde047" />
        </>
      );
    case 'crest_swiss_vault_door':
      return wrap(
        <>
          <circle cx="32" cy="32" r="18" fill="#09090b" fillOpacity="0.82" stroke={`url(#${gid})`} strokeWidth="2.6" />
          <circle cx="32" cy="32" r="6" fill={c1} fillOpacity="0.35" stroke="#fef3c7" strokeWidth="2" />
          <path d="M32 14V26M32 38V50M14 32H26M38 32H50M19.5 19.5L27.5 27.5M36.5 36.5L44.5 44.5M44.5 19.5L36.5 27.5M27.5 36.5L19.5 44.5" stroke={`url(#${gid})`} strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="32" cy="32" r="2.2" fill="#ffffff" />
        </>
      );
    case 'crest_fbi_wiretap_owl':
      return wrap(
        <>
          <path d="M18 46C18 30 22 17 32 15C42 17 46 30 46 46L32 52L18 46Z" fill={`url(#${gid})`} fillOpacity="0.35" stroke={`url(#${gid})`} strokeWidth="2" strokeLinejoin="round" />
          <circle cx="25.5" cy="28" r="5" fill="#09090b" stroke="#34d399" strokeWidth="1.8" />
          <circle cx="38.5" cy="28" r="5" fill="#09090b" stroke="#34d399" strokeWidth="1.8" />
          <circle cx="25.5" cy="28" r="2" fill="#a7f3d0" />
          <circle cx="38.5" cy="28" r="2" fill="#a7f3d0" />
          <polygon points="32,31 35,36 32,39 29,36" fill="#fde047" />
        </>
      );
    case 'crest_biometric_ghost':
      return wrap(
        <>
          <path d="M22 45C20 34 22 18 32 14C42 18 44 34 42 45" stroke={`url(#${gid})`} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M26 47C24.5 36 26 22 32 19C38 22 39.5 36 38 47" stroke={c1} strokeWidth="1.8" strokeLinecap="round" />
          <path d="M30 48C29 38 30 27 32 25C34 27 35 38 34 48" stroke="#fecdd3" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="12" y1="32" x2="52" y2="32" stroke="#f43f5e" strokeWidth="2" strokeDasharray="4 2" />
        </>
      );
    case 'crest_chemical_benzene':
      return wrap(
        <>
          <polygon points="32,12 49,22 49,42 32,52 15,42 15,22" fill={c1} fillOpacity="0.22" stroke={`url(#${gid})`} strokeWidth="2.6" strokeLinejoin="round" />
          <polygon points="32,19 43,25.5 43,38.5 32,45 21,38.5 21,25.5" stroke="#ecfeff" strokeWidth="1.6" strokeDasharray="7 4" />
          <circle cx="32" cy="32" r="5" fill={c1} stroke="#ffffff" strokeWidth="1.6" />
        </>
      );
    case 'crest_blood_pact_chalice':
      return wrap(
        <>
          <path d="M18 16H46L41 33C39 38 36 40 32 40C28 40 25 38 23 33L18 16Z" fill={`url(#${gid})`} fillOpacity="0.68" stroke="#fde68a" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M32 40V49M22 49H42" stroke="#fde047" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M22 22H42" stroke="#fecdd3" strokeWidth="1.6" />
          <circle cx="32" cy="29" r="3" fill="#ffffff" />
        </>
      );
    case 'crest_interpol_phoenix':
      return wrap(
        <>
          <path d="M12 22L28 31L32 12L36 31L52 22L44 40L32 52L20 40L12 22Z" fill={`url(#${gid})`} fillOpacity="0.65" stroke="#e0f2fe" strokeWidth="1.7" strokeLinejoin="round" />
          <polygon points="32,20 37,32 32,43 27,32" fill="#09090b" stroke="#fde047" strokeWidth="1.4" />
          <circle cx="32" cy="31" r="2.5" fill="#fde047" />
        </>
      );
    case 'crest_sovereign_obsidian_lion':
      return wrap(
        <>
          <polygon points="32,10 49,19 46,43 32,54 18,43 15,19" fill={`url(#${gid})`} fillOpacity="0.45" stroke="#fde68a" strokeWidth="2" strokeLinejoin="round" />
          <path d="M23 27L28 29L24 32Z" fill="#fde047" />
          <path d="M41 27L36 29L40 32Z" fill="#fde047" />
          <path d="M28 38L32 42L36 38M32 33V42" stroke="#ffffff" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M22 18L32 13L42 18" stroke="#fde047" strokeWidth="2" strokeLinecap="round" />
        </>
      );
    case 'crest_godfather_ring_mythic':
      return wrap(
        <>
          <circle cx="32" cy="36" r="15" stroke={`url(#${gid})`} strokeWidth="4.2" fill="#09090b" fillOpacity="0.55" />
          <polygon points="32,10 43,21 32,32 21,21" fill={`url(#${gid})`} stroke="#ffffff" strokeWidth="1.6" strokeLinejoin="round" />
          <polygon points="32,15 37.5,21 32,27 26.5,21" fill="#ffffff" fillOpacity="0.65" />
          <circle cx="32" cy="38" r="2.2" fill="#fde047" />
        </>
      );
    default:
      return wrap(
        <>
          <path
            d="M32 15C26 24 19 29 19 36C19 41 23 44 27 44C29.5 44 31 42.5 32 41C33 42.5 34.5 44 37 44C41 44 45 41 45 36C45 29 38 24 32 15Z"
            fill={`${c1}40`}
            stroke={`url(#${gid})`}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M26 50H38L32 41L26 50Z" fill={c1} />
        </>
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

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
  sm: 'w-9 h-9',
  md: 'w-14 h-14',
  lg: 'w-20 h-20',
};

const RADIUS_MAP = {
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
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = Boolean(avatar.imageSrc) && failedSrc !== avatar.imageSrc;
  const clipPath = getFrameClipPath(frame.shape);

  return (
    <div
      data-profile-frame={frame.id}
      data-profile-frame-shape={frame.shape}
      data-profile-avatar={avatar.id}
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${SIZE_MAP[size]} ${className}`}
    >
      {/* Portrait interior masked to match the sculpted frame geometry */}
      <div
        className={`relative w-full h-full overflow-hidden bg-zinc-950 ${clipPath ? '' : RADIUS_MAP[size]}`}
        style={{
          clipPath,
          backgroundImage: `radial-gradient(circle at 30% 20%, ${c1}26 0%, ${c2}55 58%, #09090f 100%)`,
        }}
      >
        {showImage ? (
          <img
            src={avatar.imageSrc}
            alt={avatar.nameEn}
            loading="lazy"
            decoding="async"
            draggable={false}
            onError={() => setFailedSrc(avatar.imageSrc)}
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

      {/* Sculpted multi-layer vector Prestige Frame */}
      <PrestigeFrameOverlay frame={frame} compact={size === 'xs'} />
    </div>
  );
};

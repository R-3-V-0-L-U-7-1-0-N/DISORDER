import React from 'react';
import { ProfileTitleItem, TitleEmblemId } from '../data/profileCatalog';
import { Lang } from '../engine/types';

interface BossTitleBadgeProps {
  title: ProfileTitleItem;
  lang: Lang;
  size?: 'sm' | 'md';
  className?: string;
}

const TitleFlankOrnament: React.FC<{
  emblem: TitleEmblemId;
  color: string;
  mirror?: boolean;
  sizePx: number;
}> = ({ emblem, color, mirror = false, sizePx }) => {
  const renderPath = () => {
    switch (emblem) {
      case 'laurel':
        return (
          <>
            <path d="M13 14C7.5 12 4.5 7.5 5 2.5" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
            <path d="M5.5 5.5L9.5 4M5 9L9.5 8M7.5 12L11.5 11.5" stroke={color} strokeWidth="1.4" strokeLinecap="round" />
            <path d="M5 4.5L2 6M4.8 8.5L2 10" stroke={color} strokeWidth="1.2" strokeLinecap="round" />
          </>
        );
      case 'shield':
        return (
          <>
            <path d="M8 1.5L13.5 4V8.5C13.5 11.5 11 13.8 8 15C5 13.8 2.5 11.5 2.5 8.5V4L8 1.5Z" fill={`${color}28`} stroke={color} strokeWidth="1.4" strokeLinejoin="round" />
            <path d="M5.8 8.2L7.3 9.7L10.4 6.5" stroke={color} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          </>
        );
      case 'dagger':
        return (
          <>
            <path d="M2.5 13.5L13 3" stroke={color} strokeWidth="1.7" strokeLinecap="round" />
            <path d="M9.5 2.5L13.5 2.5L13.5 6.5" stroke={color} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M4.5 8.5L7.5 11.5" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
          </>
        );
      case 'spade':
        return (
          <>
            <path d="M8 1.8C5.2 5.4 2.5 7.5 2.5 9.8A3 3 0 0 0 8 11.2A3 3 0 0 0 13.5 9.8C13.5 7.5 10.8 5.4 8 1.8Z" fill={`${color}35`} stroke={color} strokeWidth="1.3" strokeLinejoin="round" />
            <path d="M6 14.2H10L8 11.2L6 14.2Z" fill={color} />
          </>
        );
      case 'crown':
        return (
          <>
            <path d="M2 12L3.5 4.5L6.5 8L8 3.5L9.5 8L12.5 4.5L14 12H2Z" fill={`${color}30`} stroke={color} strokeWidth="1.3" strokeLinejoin="round" />
            <line x1="2.5" y1="14" x2="13.5" y2="14" stroke={color} strokeWidth="1.4" strokeLinecap="round" />
          </>
        );
      case 'diamond':
        return (
          <>
            <polygon points="8,1.5 14.5,8 8,14.5 1.5,8" fill={`${color}28`} stroke={color} strokeWidth="1.4" strokeLinejoin="round" />
            <polygon points="8,4.8 11.2,8 8,11.2 4.8,8" fill={color} />
          </>
        );
      case 'prism':
        return (
          <>
            <polygon points="8,1.2 14.5,6 12,14.2 4,14.2 1.5,6" fill={`${color}22`} stroke={color} strokeWidth="1.3" strokeLinejoin="round" />
            <path d="M8 1.2V14.2M1.5 6H14.5" stroke={color} strokeWidth="1" opacity="0.8" />
          </>
        );
      case 'skull':
        return (
          <>
            <path d="M3.5 8C3.5 4.5 5.4 2.2 8 2.2C10.6 2.2 12.5 4.5 12.5 8C12.5 9.8 11.5 11 10.5 11.6V13.8H5.5V11.6C4.5 11 3.5 9.8 3.5 8Z" fill={`${color}22`} stroke={color} strokeWidth="1.3" />
            <circle cx="6.3" cy="7.6" r="1" fill={color} />
            <circle cx="9.7" cy="7.6" r="1" fill={color} />
          </>
        );
      case 'scales':
        return (
          <>
            <line x1="8" y1="2" x2="8" y2="14" stroke={color} strokeWidth="1.3" strokeLinecap="round" />
            <line x1="2.5" y1="5" x2="13.5" y2="5" stroke={color} strokeWidth="1.3" strokeLinecap="round" />
            <path d="M2.5 5L1.2 9.5H4.8L3.5 5M12.5 5L11.2 9.5H14.8L13.5 5" stroke={color} strokeWidth="1.1" strokeLinejoin="round" />
            <line x1="5.5" y1="14" x2="10.5" y2="14" stroke={color} strokeWidth="1.4" strokeLinecap="round" />
          </>
        );
      case 'key':
        return (
          <>
            <circle cx="5.2" cy="8" r="2.8" fill={`${color}22`} stroke={color} strokeWidth="1.4" />
            <path d="M8 8H14.2M11.8 8V10.5M14 8V10" stroke={color} strokeWidth="1.4" strokeLinecap="round" />
          </>
        );
      case 'flame':
        return (
          <path
            d="M8.5 1.5C11.5 4.5 13 7 13 9.8A5 5 0 0 1 3 9.8C3 7.6 4.4 5.5 6 4.2C5.8 6 6.8 7.2 7.8 7.2C7.4 5 7.7 3.2 8.5 1.5Z"
            fill={`${color}35`}
            stroke={color}
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
        );
      case 'anchor':
        return (
          <>
            <circle cx="8" cy="3.5" r="1.5" stroke={color} strokeWidth="1.3" />
            <line x1="8" y1="5" x2="8" y2="14" stroke={color} strokeWidth="1.4" strokeLinecap="round" />
            <line x1="4.5" y1="7.2" x2="11.5" y2="7.2" stroke={color} strokeWidth="1.3" strokeLinecap="round" />
            <path d="M3 10.5C3.5 13 5.5 14.2 8 14.2C10.5 14.2 12.5 13 13 10.5" stroke={color} strokeWidth="1.4" strokeLinecap="round" />
          </>
        );
      case 'vault':
        return (
          <>
            <circle cx="8" cy="8" r="5.5" fill={`${color}20`} stroke={color} strokeWidth="1.4" />
            <circle cx="8" cy="8" r="1.8" fill={color} />
            <path d="M8 2.5V5.5M8 10.5V13.5M2.5 8H5.5M10.5 8H13.5" stroke={color} strokeWidth="1.3" strokeLinecap="round" />
          </>
        );
      case 'crosshair':
        return (
          <>
            <circle cx="8" cy="8" r="4.8" stroke={color} strokeWidth="1.3" />
            <path d="M8 1.5V4M8 12V14.5M1.5 8H4M12 8H14.5" stroke={color} strokeWidth="1.4" strokeLinecap="round" />
            <circle cx="8" cy="8" r="1.2" fill={color} />
          </>
        );
      case 'chevron':
        return (
          <>
            <path d="M5 3.5L9.5 8L5 12.5" stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M9 3.5L13.5 8L9 12.5" stroke={color} strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" opacity="0.65" />
          </>
        );
      case 'trident':
        return (
          <>
            <path d="M8 14.5V2.2M3.5 3.5V7.5C3.5 9.2 5.4 10 8 10C10.6 10 12.5 9.2 12.5 7.5V3.5" stroke={color} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M6.2 4L8 1.8L9.8 4" stroke={color} strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
          </>
        );
      case 'hourglass':
        return (
          <>
            <path d="M3.5 2H12.5M3.5 14H12.5" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
            <path d="M4.5 2L8 8L11.5 2M4.5 14L8 8L11.5 14" fill={`${color}28`} stroke={color} strokeWidth="1.3" strokeLinejoin="round" />
          </>
        );
      case 'serpent':
        return (
          <>
            <path d="M4 13.5C4 10.5 11.5 10.5 11.5 7.5C11.5 4.8 6 4.8 6 2.5" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="6.5" cy="2.5" r="1.4" fill={color} />
            <path d="M3.5 13.5L5.5 14.5" stroke={color} strokeWidth="1.2" strokeLinecap="round" />
          </>
        );
      case 'wing':
        return (
          <>
            <path d="M13.5 13C8 12.5 3.5 9 2 3C5.8 4.2 9.2 4.5 13 3.5C11.5 6.8 11.8 10 13.5 13Z" fill={`${color}30`} stroke={color} strokeWidth="1.3" strokeLinejoin="round" />
            <path d="M4.5 6.5L11.5 6.8M6.5 9.5L12 9.8" stroke={color} strokeWidth="1.1" strokeLinecap="round" />
          </>
        );
      case 'deco_dash':
      default:
        return (
          <>
            <line x1="2" y1="8" x2="10" y2="8" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
            <polygon points="12.5,5.5 15,8 12.5,10.5 10,8" fill={color} />
          </>
        );
    }
  };

  return (
    <svg
      width={sizePx}
      height={sizePx}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${mirror ? '-scale-x-100' : ''}`}
      style={{ filter: `drop-shadow(0 1px 2px rgba(0,0,0,0.75)) drop-shadow(0 0 3px ${color}66)` }}
    >
      {renderPath()}
    </svg>
  );
};

export const BossTitleBadge: React.FC<BossTitleBadgeProps> = ({
  title,
  lang,
  size = 'sm',
  className = '',
}) => {
  const isAr = lang === 'ar';
  const isMd = size === 'md';
  const iconPx = isMd ? 16 : 13;
  const isLuminous = title.plateStyle === 'mythic' || title.plateStyle === 'ornate';
  const isBeveled = title.plateStyle !== 'standard';

  const plateDecoration =
    title.plateStyle === 'mythic'
      ? 'bl-title-sheen bl-title-glow'
      : title.plateStyle === 'ornate'
      ? 'bl-title-sheen'
      : '';

  return (
    <span
      data-boss-title={title.id}
      data-title-emblem={title.emblem}
      data-title-plate={title.plateStyle}
      className={`relative overflow-hidden inline-flex items-center gap-2 border font-bold ${
        isAr ? 'tracking-normal' : 'tracking-wider'
      } select-none ${
        isMd ? 'px-3.5 py-1.5 text-[11px]' : 'px-2.5 py-1 text-[10px]'
      } ${isBeveled ? 'bl-chamfer-plate' : 'rounded-md'} ${title.colorClass} ${plateDecoration} ${className}`}
      style={{
        boxShadow: isLuminous
          ? `0 2px 10px rgba(0,0,0,0.5), 0 0 10px ${title.emblemHex}2a, inset 0 1px 0 ${title.emblemHex}55, inset 0 -1px 0 rgba(0,0,0,0.45)`
          : `inset 0 1px 0 ${title.emblemHex}30`,
      }}
    >
      {/* Top & bottom luminous rim-light hairline */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-3 top-0 h-[1.5px]"
        style={{
          background: `linear-gradient(90deg, transparent, ${title.emblemHex}${isLuminous ? 'e6' : '70'}, transparent)`,
        }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-4 bottom-0 h-[1px]"
        style={{
          background: `linear-gradient(90deg, transparent, ${title.emblemHex}${isLuminous ? '99' : '40'}, transparent)`,
        }}
      />

      {isLuminous && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute start-1.5 top-1/2 -translate-y-1/2 w-1 h-1 rounded-full opacity-75"
            style={{ backgroundColor: title.emblemHex }}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute end-1.5 top-1/2 -translate-y-1/2 w-1 h-1 rounded-full opacity-75"
            style={{ backgroundColor: title.emblemHex }}
          />
        </>
      )}
      <TitleFlankOrnament emblem={title.emblem} color={title.emblemHex} sizePx={iconPx} />
      <span
        className="leading-none truncate font-display"
        style={
          isLuminous
            ? { textShadow: `0 1px 2px rgba(0,0,0,0.85), 0 0 8px ${title.emblemHex}44` }
            : undefined
        }
      >
        {isAr ? title.labelAr : title.labelEn}
      </span>
      <TitleFlankOrnament emblem={title.emblem} color={title.emblemHex} mirror sizePx={iconPx} />
    </span>
  );
};

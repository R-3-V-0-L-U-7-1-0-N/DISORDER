import React from 'react';
import {
  Anchor,
  Banknote,
  Briefcase,
  Coins,
  Compass,
  Crown,
  Diamond,
  EyeOff,
  Factory,
  Flame,
  FlaskConical,
  Gem,
  Globe,
  GraduationCap,
  Landmark,
  Lock,
  Radio,
  Scale,
  Shield,
  ShieldCheck,
  Skull,
  Spade,
  Sparkles,
  Star,
  Swords,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  BADGE_MAP,
  BadgeIconId,
  MAX_EQUIPPED_BADGES_PREMIUM,
  ProfileBadgeItem,
} from '../data/profileCatalog';
import { Lang } from '../engine/types';

interface ProfileBadgesRowProps {
  badgeIds?: readonly string[];
  lang: Lang;
  size?: 'xs' | 'sm' | 'md';
  maxVisible?: number;
  showOverflowCount?: boolean;
  className?: string;
}

function renderBadgeIcon(icon: BadgeIconId, sizeCls: string, colorCls: string) {
  const cls = `${sizeCls} ${colorCls} shrink-0`;
  switch (icon) {
    case 'shield_check':
      return <ShieldCheck className={cls} />;
    case 'crown':
      return <Crown className={cls} />;
    case 'banknote':
      return <Banknote className={cls} />;
    case 'landmark':
      return <Landmark className={cls} />;
    case 'flame':
      return <Flame className={cls} />;
    case 'shield':
      return <Shield className={cls} />;
    case 'gem':
      return <Gem className={cls} />;
    case 'swords':
      return <Swords className={cls} />;
    case 'graduation_cap':
      return <GraduationCap className={cls} />;
    case 'sparkles':
      return <Sparkles className={cls} />;
    case 'spade':
      return <Spade className={cls} />;
    case 'star':
      return <Star className={cls} />;
    case 'factory':
      return <Factory className={cls} />;
    case 'flask':
      return <FlaskConical className={cls} />;
    case 'eye_off':
      return <EyeOff className={cls} />;
    case 'scale':
      return <Scale className={cls} />;
    case 'globe':
      return <Globe className={cls} />;
    case 'trophy':
      return <Trophy className={cls} />;
    case 'skull':
      return <Skull className={cls} />;
    case 'target':
      return <Target className={cls} />;
    case 'briefcase':
      return <Briefcase className={cls} />;
    case 'diamond':
      return <Diamond className={cls} />;
    case 'anchor':
      return <Anchor className={cls} />;
    case 'radio':
      return <Radio className={cls} />;
    case 'lock':
      return <Lock className={cls} />;
    case 'coins':
      return <Coins className={cls} />;
    case 'compass':
      return <Compass className={cls} />;
    case 'zap':
      return <Zap className={cls} />;
  }
}

export const ProfileBadgesRow: React.FC<ProfileBadgesRowProps> = ({
  badgeIds,
  lang,
  size = 'sm',
  maxVisible = MAX_EQUIPPED_BADGES_PREMIUM,
  showOverflowCount = false,
  className = '',
}) => {
  const isAr = lang === 'ar';
  const allItems: ProfileBadgeItem[] = (badgeIds || [])
    .map((id) => BADGE_MAP[id])
    .filter((b): b is ProfileBadgeItem => Boolean(b));
  const items = allItems.slice(0, maxVisible);
  const hiddenCount = Math.max(0, allItems.length - items.length);

  if (items.length === 0) return null;

  const sizeStyles =
    size === 'xs'
      ? { pill: 'text-[9px] px-1.5 py-0.5 gap-1 rounded-md', icon: 'w-2.5 h-2.5' }
      : size === 'md'
      ? { pill: 'text-[10.5px] px-2 py-0.5 gap-1.5 rounded-lg', icon: 'w-3.5 h-3.5' }
      : { pill: 'text-[9.5px] px-1.5 py-0.5 gap-1 rounded-md', icon: 'w-3 h-3' };

  return (
    <div
      data-profile-badges="true"
      className={`inline-flex flex-wrap items-center gap-1 ${className}`.trim()}
    >
      {items.map((badge) => {
        const isMetallicPin = badge.tier === 'official' || badge.tier === 'premium';
        return (
          <span
            key={badge.id}
            data-profile-badge={badge.id}
            title={isAr ? badge.descAr : badge.descEn}
            className={`relative overflow-hidden inline-flex items-center font-mono font-black ${
              isAr ? 'tracking-normal' : 'tracking-wider'
            } uppercase leading-none border whitespace-nowrap bl-enamel-pin ${
              isMetallicPin ? 'bl-enamel-pin-luxe' : ''
            } ${sizeStyles.pill} ${badge.pillClass}`}
          >
            {renderBadgeIcon(badge.icon, sizeStyles.icon, badge.iconClass)}
            <span>{isAr ? badge.labelAr : badge.labelEn}</span>
          </span>
        );
      })}
      {showOverflowCount && hiddenCount > 0 && (
        <span className="inline-flex items-center font-mono font-bold text-[9px] px-1.5 py-0.5 rounded-md bg-zinc-900 border border-zinc-700 text-zinc-300 leading-none">
          +{hiddenCount}
        </span>
      )}
    </div>
  );
};

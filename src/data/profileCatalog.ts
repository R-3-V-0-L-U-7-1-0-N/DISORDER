import {
  ACHIEVEMENT_CATEGORIES,
  ACHIEVEMENT_MAP,
  ACHIEVEMENT_RARITY_META,
  PROFILE_ACHIEVEMENTS,
  type AchievementCategory,
  type AchievementRarity,
  type ProfileAchievementDef,
} from './achievementsCatalog';

export {
  ACHIEVEMENT_CATEGORIES,
  ACHIEVEMENT_MAP,
  ACHIEVEMENT_RARITY_META,
  PROFILE_ACHIEVEMENTS,
  type AchievementCategory,
  type AchievementRarity,
  type ProfileAchievementDef,
};

export type CosmeticTier = 'free' | 'earned' | 'premium';
export type BadgeTier = 'official' | 'earned' | 'premium';
export type BadgeIconId =
  | 'shield_check'
  | 'crown'
  | 'banknote'
  | 'landmark'
  | 'flame'
  | 'shield'
  | 'gem'
  | 'swords'
  | 'graduation_cap'
  | 'sparkles'
  | 'spade'
  | 'star'
  | 'factory'
  | 'flask'
  | 'eye_off'
  | 'scale'
  | 'globe'
  | 'trophy'
  | 'skull'
  | 'target'
  | 'briefcase'
  | 'diamond';

export type NameOrnamentKind =
  | 'none'
  | 'gothic'
  | 'imperial_rules'
  | 'signature_swoosh'
  | 'deco_brackets'
  | 'stencil_reticle'
  | 'cyber_slash'
  | 'editorial_dashes'
  | 'brutalist_diamonds'
  | 'hud_chevrons';

export interface ProfileNameStyleItem {
  id: string;
  tier: 'free' | 'premium';
  nameAr: string;
  nameEn: string;
  fontTagAr: string;
  fontTagEn: string;
  descAr: string;
  descEn: string;
  /** Distinct paired Display/Calligraphy font stack (English + Arabic). */
  fontFamily: string;
  fontWeight?: number;
  fontStyle?: 'normal' | 'italic';
  letterSpacing?: string;
  textTransform?: 'none' | 'uppercase';
  /** Optical size multiplier so calligraphic & gothic fonts read at balanced weight. */
  scaleEm?: number;
  /** Relative horizontal advance width factor (1.0 = normal, >1.0 = wide display font) for auto-fit scaling. */
  widthFactor?: number;
  /** Real multi-layer CSS text-shadow (3D extrusion, chiseled relief, chromatic split). */
  textShadow?: string;
  /** Optional structural CSS classes (stroke, slant, subtle metallic sheen). */
  textClass: string;
  ornament?: NameOrnamentKind;
  ornamentColorClass?: string;
  skuId?: string;
  priceLabel?: string;
}
export type AvatarCategory = 'noir' | 'predators' | 'wealth' | 'personas' | 'relics' | 'vault';

/** Server-authoritative entitlement SKU granting full Admin status & unlocking all cosmetics/badges. */
export const ADMIN_PASS_SKU = 'bl_admin_pass' as const;
export const BADGE_SLOTS_UPGRADE_SKU = 'bl_badge_slots_6' as const;
export const BADGE_SLOTS_UPGRADE_PRICE = '$1.99' as const;
export const MAX_EQUIPPED_BADGES = 3 as const;
export const MAX_EQUIPPED_BADGES_PREMIUM = 6 as const;

export interface ProfileBadgeItem {
  id: string;
  tier: BadgeTier;
  icon: BadgeIconId;
  labelAr: string;
  labelEn: string;
  descAr: string;
  descEn: string;
  pillClass: string;
  iconClass: string;
  requiredAchievementId?: string;
  skuId?: string;
  priceLabel?: string;
}

export interface ProfileAvatarItem {
  id: string;
  tier: CosmeticTier;
  category: AvatarCategory;
  imageSrc: string;
  nameAr: string;
  nameEn: string;
  subtitleAr: string;
  subtitleEn: string;
  accentHex: string;
  secondaryHex: string;
  requiredAchievementId?: string;
  skuId?: string;
  priceLabel?: string;
}

export type TitleEmblemId =
  | 'deco_dash'
  | 'diamond'
  | 'chevron'
  | 'spade'
  | 'dagger'
  | 'shield'
  | 'laurel'
  | 'crown'
  | 'crosshair'
  | 'scales'
  | 'skull'
  | 'key'
  | 'flame'
  | 'prism'
  | 'anchor'
  | 'vault';

export type TitlePlateStyle = 'standard' | 'beveled' | 'ornate' | 'mythic';

export interface ProfileTitleItem {
  id: string;
  tier: CosmeticTier;
  labelAr: string;
  labelEn: string;
  colorClass: string;
  emblem: TitleEmblemId;
  emblemHex: string;
  plateStyle: TitlePlateStyle;
  requiredAchievementId?: string;
  skuId?: string;
  priceLabel?: string;
}

export type FrameShape = 'square' | 'chamfer' | 'hex' | 'shield' | 'circle';
export type FrameAnimation = 'none' | 'shimmer' | 'ember' | 'prism' | 'pulse';

export interface ProfileFrameItem {
  id: string;
  tier: CosmeticTier;
  imageSrc: string;
  portraitInsetPct: number;
  nameAr: string;
  nameEn: string;
  shape: FrameShape;
  primaryHex: string;
  secondaryHex: string;
  glowHex?: string;
  animation?: FrameAnimation;
  ringClass: string;
  requiredAchievementId?: string;
  skuId?: string;
  priceLabel?: string;
}

export const COSMETIC_TIER_FILTERS: readonly { id: 'all' | CosmeticTier; ar: string; en: string }[] = [
  { id: 'all', ar: 'الكل', en: 'All' },
  { id: 'free', ar: 'مجاني', en: 'Free' },
  { id: 'earned', ar: 'بالإنجازات', en: 'Earned' },
  { id: 'premium', ar: 'Premium', en: 'Premium' },
];

export const BADGE_TIER_FILTERS: readonly { id: 'all' | BadgeTier; ar: string; en: string }[] = [
  { id: 'all', ar: 'الكل', en: 'All' },
  { id: 'official', ar: 'رسمي', en: 'Official' },
  { id: 'earned', ar: 'بالإنجازات', en: 'Earned' },
  { id: 'premium', ar: 'Premium', en: 'Premium' },
];

export function getFrameClipPath(shape: FrameShape): string | undefined {
  switch (shape) {
    case 'chamfer':
      return 'polygon(14% 0%, 86% 0%, 100% 14%, 100% 86%, 86% 100%, 14% 100%, 0% 86%, 0% 14%)';
    case 'hex':
      return 'polygon(50% 2%, 95% 26%, 95% 74%, 50% 98%, 5% 74%, 5% 26%)';
    case 'shield':
      return 'polygon(12% 4%, 88% 4%, 92% 20%, 88% 60%, 50% 96%, 12% 60%, 8% 20%)';
    case 'circle':
      return 'circle(47% at 50% 50%)';
    default:
      return undefined;
  }
}

export const AVATAR_CATEGORIES: readonly { id: 'all' | AvatarCategory; ar: string; en: string }[] = [
  { id: 'all', ar: 'الكل', en: 'All' },
  { id: 'noir', ar: 'أيقونات السجل', en: 'Noir Icons' },
  { id: 'predators', ar: 'مفترسات الظل', en: 'Predators' },
  { id: 'wealth', ar: 'الثروة والاستراتيجية', en: 'Wealth' },
  { id: 'personas', ar: 'وجوه النوير', en: 'Personas' },
  { id: 'relics', ar: 'آثار ورهانات', en: 'Relics' },
  { id: 'vault', ar: 'إنجازات و Premium', en: 'Earned & Premium' },
];

export const PROFILE_AVATARS: readonly ProfileAvatarItem[] = [
  // ================= BOARD 1: NOIR ICONS (6 Free) =================
  {
    id: 'noir_fedora',
    tier: 'free',
    category: 'noir',
    imageSrc: '/avatars/noir_fedora.webp',
    nameAr: 'وسيط النوير',
    nameEn: 'Noir Broker',
    subtitleAr: 'مبتدئ كلاسيكي',
    subtitleEn: 'Classic Starter',
    accentHex: '#f5b942',
    secondaryHex: '#3f3f46',
  },
  {
    id: 'shadow_syndicate',
    tier: 'free',
    category: 'noir',
    imageSrc: '/avatars/shadow_syndicate.webp',
    nameAr: 'شبح الشارع',
    nameEn: 'Street Ghost',
    subtitleAr: 'مبتدئ كلاسيكي',
    subtitleEn: 'Classic Starter',
    accentHex: '#38bdf8',
    secondaryHex: '#1e293b',
  },
  {
    id: 'crimson_ledger',
    tier: 'free',
    category: 'noir',
    imageSrc: '/avatars/crimson_ledger.webp',
    nameAr: 'السجل القرمزي',
    nameEn: 'Crimson Ledger',
    subtitleAr: 'مبتدئ كلاسيكي',
    subtitleEn: 'Classic Starter',
    accentHex: '#e63946',
    secondaryHex: '#3b1118',
  },
  {
    id: 'cyber_skull',
    tier: 'free',
    category: 'noir',
    imageSrc: '/avatars/cyber_skull.webp',
    nameAr: 'عميل النيون',
    nameEn: 'Neon Operator',
    subtitleAr: 'مبتدئ نيون',
    subtitleEn: 'Neon Starter',
    accentHex: '#2dd4bf',
    secondaryHex: '#0f2d2e',
  },
  {
    id: 'crimson_rose',
    tier: 'free',
    category: 'noir',
    imageSrc: '/avatars/crimson_rose.webp',
    nameAr: 'الوردة القرمزية',
    nameEn: 'Velvet Rose',
    subtitleAr: 'رمز عائلات النوير',
    subtitleEn: 'Noir Family Emblem',
    accentHex: '#e11d48',
    secondaryHex: '#4c0519',
  },
  {
    id: 'golden_spade',
    tier: 'free',
    category: 'noir',
    imageSrc: '/avatars/golden_spade.webp',
    nameAr: 'آس البستوني الذهبي',
    nameEn: 'Gilded Spade',
    subtitleAr: 'شعار السجل الأسود',
    subtitleEn: 'Black Ledger Crest',
    accentHex: '#f5b942',
    secondaryHex: '#27272a',
  },

  // ================= BOARD 2: PREDATORS (6 Free) =================
  {
    id: 'syndicate_raven',
    tier: 'free',
    category: 'predators',
    imageSrc: '/avatars/syndicate_raven.webp',
    nameAr: 'غراب النقابة',
    nameEn: 'Syndicate Raven',
    subtitleAr: 'حارس المفاتيح والأسرار',
    subtitleEn: 'Keeper of Keys & Secrets',
    accentHex: '#f59e0b',
    secondaryHex: '#1e293b',
  },
  {
    id: 'silver_wolf',
    tier: 'free',
    category: 'predators',
    imageSrc: '/avatars/silver_wolf.webp',
    nameAr: 'ذئب الظل',
    nameEn: 'Shadow Wolf',
    subtitleAr: 'صياد الليل المنفرد',
    subtitleEn: 'Lone Night Hunter',
    accentHex: '#fbbf24',
    secondaryHex: '#334155',
  },
  {
    id: 'gilded_cobra',
    tier: 'free',
    category: 'predators',
    imageSrc: '/avatars/gilded_cobra.webp',
    nameAr: 'الكوبرا الذهبية',
    nameEn: 'Gilded Cobra',
    subtitleAr: 'دهاء وسم قاتل',
    subtitleEn: 'Silent Lethal Strike',
    accentHex: '#eab308',
    secondaryHex: '#450a0a',
  },
  {
    id: 'commission_lion',
    tier: 'free',
    category: 'predators',
    imageSrc: '/avatars/commission_lion.webp',
    nameAr: 'أسد المجلس',
    nameEn: 'Syndicate Lion',
    subtitleAr: 'هيبة وقيادة مطلقة',
    subtitleEn: 'Sovereign Authority',
    accentHex: '#d97706',
    secondaryHex: '#451a03',
  },
  {
    id: 'nocturnal_owl',
    tier: 'free',
    category: 'predators',
    imageSrc: '/avatars/nocturnal_owl.webp',
    nameAr: 'بومة الليل',
    nameEn: 'Night Owl',
    subtitleAr: 'عين لا تنام على السوق',
    subtitleEn: 'All-Seeing Night Watcher',
    accentHex: '#f59e0b',
    secondaryHex: '#1f2937',
  },
  {
    id: 'ruby_scorpion',
    tier: 'free',
    category: 'predators',
    imageSrc: '/avatars/ruby_scorpion.webp',
    nameAr: 'العقرب الياقوتي',
    nameEn: 'Ruby Scorpion',
    subtitleAr: 'انتقام محسوب بدقة',
    subtitleEn: 'Calculated Vengeance',
    accentHex: '#e63946',
    secondaryHex: '#3f1219',
  },

  // ================= BOARD 3: WEALTH & STRATEGY (6 Free) =================
  {
    id: 'sovereign_king',
    tier: 'free',
    category: 'wealth',
    imageSrc: '/avatars/sovereign_king.webp',
    nameAr: 'الملك الأسود',
    nameEn: 'Sovereign King',
    subtitleAr: 'سيّد رقعة الشطرنج',
    subtitleEn: 'Master of the Board',
    accentHex: '#f5b942',
    secondaryHex: '#18181b',
  },
  {
    id: 'ivory_queen',
    tier: 'free',
    category: 'wealth',
    imageSrc: '/avatars/ivory_queen.webp',
    nameAr: 'الملكة العاجية',
    nameEn: 'Ivory Queen',
    subtitleAr: 'قوة التخطيط البارد',
    subtitleEn: 'Cold Strategic Power',
    accentHex: '#d6a46c',
    secondaryHex: '#3b1118',
  },
  {
    id: 'spade_flush',
    tier: 'free',
    category: 'wealth',
    imageSrc: '/avatars/spade_flush.webp',
    nameAr: 'أوراق البستوني',
    nameEn: 'Noir Deck',
    subtitleAr: 'طاولة الرهانات الكبرى',
    subtitleEn: 'High-Stakes Table',
    accentHex: '#f43f5e',
    secondaryHex: '#27272a',
  },
  {
    id: 'zurich_vault',
    tier: 'free',
    category: 'wealth',
    imageSrc: '/avatars/zurich_vault.webp',
    nameAr: 'خزنة زيورخ',
    nameEn: 'Zurich Vault',
    subtitleAr: 'أوفشور محصّن ضد الـ FBI',
    subtitleEn: 'FBI-Proof Offshore Steel',
    accentHex: '#eab308',
    secondaryHex: '#27272a',
  },
  {
    id: 'gold_bullion',
    tier: 'free',
    category: 'wealth',
    imageSrc: '/avatars/gold_bullion.webp',
    nameAr: 'سبائك الذهب',
    nameEn: 'Gold Bullion',
    subtitleAr: 'ثروة صافية لا تصدأ',
    subtitleEn: 'Pure 24K Empire Reserve',
    accentHex: '#fbbf24',
    secondaryHex: '#422006',
  },
  {
    id: 'brass_hourglass',
    tier: 'free',
    category: 'wealth',
    imageSrc: '/avatars/brass_hourglass.webp',
    nameAr: 'الساعة الرملية',
    nameEn: 'Golden Hourglass',
    subtitleAr: 'الصبر يصنع الإمبراطورية',
    subtitleEn: 'Patience Builds Empires',
    accentHex: '#d97706',
    secondaryHex: '#292524',
  },

  // ================= BOARD 4: UNDERWORLD PERSONAS (6 Free) =================
  {
    id: 'venetian_mask',
    tier: 'free',
    category: 'personas',
    imageSrc: '/avatars/venetian_mask.webp',
    nameAr: 'قناع البندقية',
    nameEn: 'Venetian Mask',
    subtitleAr: 'هوية مخفية في الظل',
    subtitleEn: 'Masquerade of Power',
    accentHex: '#e63946',
    secondaryHex: '#422006',
  },
  {
    id: 'cartel_empress',
    tier: 'free',
    category: 'personas',
    imageSrc: '/avatars/cartel_empress.webp',
    nameAr: 'إمبراطورة الكارتيل',
    nameEn: 'Cartel Empress',
    subtitleAr: 'محتكرة الأسواق الهادئة',
    subtitleEn: 'Sovereign of the Market',
    accentHex: '#f5b942',
    secondaryHex: '#4c0519',
  },
  {
    id: 'rain_fixer',
    tier: 'free',
    category: 'personas',
    imageSrc: '/avatars/rain_fixer.webp',
    nameAr: 'مُصلّح المطر',
    nameEn: 'Rain Fixer',
    subtitleAr: 'يحل الأزمات بلا أثر',
    subtitleEn: 'Leaves Zero Traces',
    accentHex: '#f59e0b',
    secondaryHex: '#1f2937',
  },
  {
    id: 'silver_consigliere',
    tier: 'free',
    category: 'personas',
    imageSrc: '/avatars/silver_consigliere.webp',
    nameAr: 'الكونسيليري الفضي',
    nameEn: 'Consigliere',
    subtitleAr: 'العقل القانوني للعائلة',
    subtitleEn: 'Master Strategist & Counsel',
    accentHex: '#d4d4d8',
    secondaryHex: '#27272a',
  },
  {
    id: 'harbor_captain',
    tier: 'free',
    category: 'personas',
    imageSrc: '/avatars/harbor_captain.webp',
    nameAr: 'قبطان التهريب',
    nameEn: 'Harbor Captain',
    subtitleAr: 'سيد الموانئ والحاويات',
    subtitleEn: 'Master of Sea Routes',
    accentHex: '#38bdf8',
    secondaryHex: '#1e293b',
  },
  {
    id: 'crimson_enforcer',
    tier: 'free',
    category: 'personas',
    imageSrc: '/avatars/crimson_enforcer.webp',
    nameAr: 'منفّذ النقابة',
    nameEn: 'Shadow Enforcer',
    subtitleAr: 'قبضة حديدية في الظلام',
    subtitleEn: 'Iron Fist in the Dark',
    accentHex: '#e63946',
    secondaryHex: '#2e0b12',
  },

  // ================= BOARD 5: RELICS & STAKES (6 Free) =================
  {
    id: 'damascus_stiletto',
    tier: 'free',
    category: 'relics',
    imageSrc: '/avatars/damascus_stiletto.webp',
    nameAr: 'الخنجر الدمشقي',
    nameEn: 'Damascus Stiletto',
    subtitleAr: 'حسم سريع وصامت',
    subtitleEn: 'Razor-Sharp Precision',
    accentHex: '#d4d4d8',
    secondaryHex: '#450a0a',
  },
  {
    id: 'spade_signet',
    tier: 'free',
    category: 'relics',
    imageSrc: '/avatars/spade_signet.webp',
    nameAr: 'خاتم السيادة',
    nameEn: 'Signet Ring',
    subtitleAr: 'توقيع زعماء العالم السفلي',
    subtitleEn: 'Seal of Underworld Bosses',
    accentHex: '#f5b942',
    secondaryHex: '#18181b',
  },
  {
    id: 'neon_lotus',
    tier: 'free',
    category: 'relics',
    imageSrc: '/avatars/neon_lotus.webp',
    nameAr: 'لوتس النيون',
    nameEn: 'Neon Lotus',
    subtitleAr: 'توهّج سايبر أوبسيديان',
    subtitleEn: 'Obsidian Neon Bloom',
    accentHex: '#38bdf8',
    secondaryHex: '#581c87',
  },
  {
    id: 'serpent_vial',
    tier: 'free',
    category: 'relics',
    imageSrc: '/avatars/serpent_vial.webp',
    nameAr: 'قارورة الزمرد',
    nameEn: 'Serpent Elixir',
    subtitleAr: 'إمبراطورية الكيمياء والنقاء',
    subtitleEn: 'Alchemical Purity Empire',
    accentHex: '#10b981',
    secondaryHex: '#064e3b',
  },
  {
    id: 'obsidian_dice',
    tier: 'free',
    category: 'relics',
    imageSrc: '/avatars/obsidian_dice.webp',
    nameAr: 'نرد الأوبسيديان',
    nameEn: 'High-Roller Dice',
    subtitleAr: 'مخاطرة محسوبة بالذهب',
    subtitleEn: 'Gilded Calculated Risk',
    accentHex: '#f59e0b',
    secondaryHex: '#18181b',
  },
  {
    id: 'blood_moon_city',
    tier: 'free',
    category: 'relics',
    imageSrc: '/avatars/blood_moon_city.webp',
    nameAr: 'قمر الدم',
    nameEn: 'Blood Moon Skyline',
    subtitleAr: 'حكم المدينة بعد منتصف الليل',
    subtitleEn: 'Ruler of the Midnight City',
    accentHex: '#dc2626',
    secondaryHex: '#271216',
  },

  // ================= BOARD 6: EARNED & PREMIUM VAULT (2 Earned + 4 Premium) =================
  {
    id: 'ironman_crest',
    tier: 'earned',
    category: 'vault',
    imageSrc: '/avatars/ironman_crest.webp',
    nameAr: 'درع الأيرون مان',
    nameEn: 'Ironman Shield',
    subtitleAr: 'يُفتح بإنجاز أيرون مان صافي',
    subtitleEn: 'Unlock via Pure Ironman Seal',
    accentHex: '#10b981',
    secondaryHex: '#064e3b',
    requiredAchievementId: 'pure_ironman_seal',
  },
  {
    id: 'godfather_crown',
    tier: 'earned',
    category: 'vault',
    imageSrc: '/avatars/godfather_crown.webp',
    nameAr: 'تاج العرّاب',
    nameEn: 'Commission Crown',
    subtitleAr: 'يُفتح بالفوز بانتخابات العرّاب',
    subtitleEn: 'Unlock by Winning Godfather Election',
    accentHex: '#fbbf24',
    secondaryHex: '#78350f',
    requiredAchievementId: 'godfather_chair',
  },
  {
    id: 'obsidian_kingpin',
    tier: 'premium',
    category: 'vault',
    imageSrc: '/avatars/obsidian_kingpin.webp',
    nameAr: 'زعيم الأوبسيديان',
    nameEn: 'Obsidian Kingpin',
    subtitleAr: 'بورتريه فاخر — حزمة المتجر',
    subtitleEn: 'Premium Portrait — Store Pack',
    accentHex: '#e63946',
    secondaryHex: '#29b6f6',
    skuId: 'bl_avatar_obsidian_kingpin',
    priceLabel: '$1.99',
  },
  {
    id: 'velvet_don',
    tier: 'premium',
    category: 'vault',
    imageSrc: '/avatars/velvet_don.webp',
    nameAr: 'العرّاب المخملي',
    nameEn: 'Velvet Don',
    subtitleAr: 'بورتريه فاخر — حزمة المتجر',
    subtitleEn: 'Premium Portrait — Store Pack',
    accentHex: '#f59e0b',
    secondaryHex: '#991b1b',
    skuId: 'bl_avatar_velvet_don',
    priceLabel: '$1.99',
  },
  {
    id: 'hologram_architect',
    tier: 'premium',
    category: 'vault',
    imageSrc: '/avatars/hologram_architect.webp',
    nameAr: 'مهندس الهولوجرام',
    nameEn: 'Hologram Architect',
    subtitleAr: 'بورتريه نيون فاخر — حزمة المتجر',
    subtitleEn: 'Premium Neon Portrait — Store Pack',
    accentHex: '#29b6f6',
    secondaryHex: '#a855f7',
    skuId: 'bl_avatar_hologram_architect',
    priceLabel: '$2.49',
  },
  {
    id: 'blood_emperor',
    tier: 'premium',
    category: 'vault',
    imageSrc: '/avatars/blood_emperor.webp',
    nameAr: 'الإمبراطور القرمزي',
    nameEn: 'Crimson Emperor',
    subtitleAr: 'إصدار أسطوري — حزمة المتجر',
    subtitleEn: 'Mythic Edition — Store Pack',
    accentHex: '#d9432b',
    secondaryHex: '#f5b942',
    skuId: 'bl_avatar_blood_emperor',
    priceLabel: '$2.99',
  },
];

export const PROFILE_TITLES: readonly ProfileTitleItem[] = [
  // ================= 10 FREE BOSS TITLES =================
  {
    id: 'street_dealer',
    tier: 'free',
    labelAr: 'تاجر الشارع',
    labelEn: 'Street Dealer',
    colorClass: 'text-zinc-200 border-zinc-600/80 bg-zinc-900/95',
    emblem: 'deco_dash',
    emblemHex: '#a1a1aa',
    plateStyle: 'standard',
  },
  {
    id: 'shadow_broker',
    tier: 'free',
    labelAr: 'سمسار الظل',
    labelEn: 'Shadow Broker',
    colorClass: 'text-sky-200 border-sky-500/45 bg-sky-950/60',
    emblem: 'diamond',
    emblemHex: '#38bdf8',
    plateStyle: 'beveled',
  },
  {
    id: 'night_runner',
    tier: 'free',
    labelAr: 'عدّاء الليل',
    labelEn: 'Night Runner',
    colorClass: 'text-emerald-200 border-emerald-500/45 bg-emerald-950/55',
    emblem: 'chevron',
    emblemHex: '#34d399',
    plateStyle: 'beveled',
  },
  {
    id: 'midnight_fixer',
    tier: 'free',
    labelAr: 'مُصلّح منتصف الليل',
    labelEn: 'Midnight Fixer',
    colorClass: 'text-amber-200 border-amber-500/45 bg-zinc-900/95',
    emblem: 'key',
    emblemHex: '#f5b942',
    plateStyle: 'beveled',
  },
  {
    id: 'harbor_smuggler',
    tier: 'free',
    labelAr: 'مهرّب الميناء',
    labelEn: 'Harbor Smuggler',
    colorClass: 'text-cyan-200 border-cyan-500/45 bg-slate-950/85',
    emblem: 'anchor',
    emblemHex: '#22d3ee',
    plateStyle: 'standard',
  },
  {
    id: 'velvet_accountant',
    tier: 'free',
    labelAr: 'محاسب السجل',
    labelEn: 'Night Accountant',
    colorClass: 'text-stone-200 border-amber-500/40 bg-stone-950/90',
    emblem: 'scales',
    emblemHex: '#d6a46c',
    plateStyle: 'beveled',
  },
  {
    id: 'high_roller',
    tier: 'free',
    labelAr: 'لاعب الرهانات الكبرى',
    labelEn: 'High Roller',
    colorClass: 'text-rose-200 border-rose-500/45 bg-rose-950/45',
    emblem: 'spade',
    emblemHex: '#fb7185',
    plateStyle: 'beveled',
  },
  {
    id: 'iron_enforcer',
    tier: 'free',
    labelAr: 'منفّذ النقابة',
    labelEn: 'Syndicate Enforcer',
    colorClass: 'text-red-200 border-red-500/45 bg-zinc-950/90',
    emblem: 'crosshair',
    emblemHex: '#ef4444',
    plateStyle: 'standard',
  },
  {
    id: 'neon_operator',
    tier: 'free',
    labelAr: 'عميل النيون',
    labelEn: 'Neon Operator',
    colorClass: 'text-teal-200 border-teal-400/50 bg-teal-950/50',
    emblem: 'prism',
    emblemHex: '#2dd4bf',
    plateStyle: 'beveled',
  },
  {
    id: 'made_man',
    tier: 'free',
    labelAr: 'عضو العائلة',
    labelEn: 'Made Man',
    colorClass: 'text-amber-100 border-amber-400/45 bg-zinc-900/95',
    emblem: 'laurel',
    emblemHex: '#eab308',
    plateStyle: 'beveled',
  },

  // ================= 8 EARNED PRESTIGE TITLES =================
  {
    id: 'the_ghost',
    tier: 'earned',
    labelAr: 'الشبح غير المرئي',
    labelEn: 'The Ghost',
    colorClass: 'text-teal-100 border-teal-400/60 bg-gradient-to-r from-slate-950 via-teal-950/80 to-slate-950',
    emblem: 'dagger',
    emblemHex: '#5eead4',
    plateStyle: 'ornate',
    requiredAchievementId: 'ghost_operator',
  },
  {
    id: 'cartel_kingpin',
    tier: 'earned',
    labelAr: 'زعيم الكارتيل',
    labelEn: 'Cartel Boss',
    colorClass: 'text-amber-100 border-amber-400/65 bg-gradient-to-r from-zinc-950 via-amber-950/70 to-zinc-950',
    emblem: 'crown',
    emblemHex: '#fbbf24',
    plateStyle: 'ornate',
    requiredAchievementId: 'cartel_boss_rank',
  },
  {
    id: 'godfather_elect',
    tier: 'earned',
    labelAr: 'عرّاب المجلس',
    labelEn: 'Commission Godfather',
    colorClass: 'text-amber-200 border-amber-300/80 bg-gradient-to-r from-amber-950/90 via-zinc-950 to-amber-950/90',
    emblem: 'laurel',
    emblemHex: '#fcd34d',
    plateStyle: 'mythic',
    requiredAchievementId: 'godfather_chair',
  },
  {
    id: 'pure_ironman',
    tier: 'earned',
    labelAr: 'أيرون مان صافي',
    labelEn: 'Pure Ironman',
    colorClass: 'text-emerald-100 border-emerald-400/75 bg-gradient-to-r from-emerald-950/90 via-zinc-950 to-emerald-950/90',
    emblem: 'shield',
    emblemHex: '#34d399',
    plateStyle: 'ornate',
    requiredAchievementId: 'pure_ironman_seal',
  },
  {
    id: 'last_don_standing',
    tier: 'earned',
    labelAr: 'سيد حرب الكارتيلات',
    labelEn: 'Last Don Standing',
    colorClass: 'text-rose-100 border-rose-500/70 bg-gradient-to-r from-rose-950/90 via-zinc-950 to-rose-950/90',
    emblem: 'skull',
    emblemHex: '#fb7185',
    plateStyle: 'ornate',
    requiredAchievementId: 'cartel_war_victor',
  },
  {
    id: 'market_monopolist',
    tier: 'earned',
    labelAr: 'محتكر الأسواق',
    labelEn: 'Market Monopolist',
    colorClass: 'text-yellow-100 border-yellow-400/65 bg-gradient-to-r from-zinc-950 via-yellow-950/65 to-zinc-950',
    emblem: 'scales',
    emblemHex: '#facc15',
    plateStyle: 'ornate',
    requiredAchievementId: 'city_monopolist',
  },
  {
    id: 'shadow_mole',
    tier: 'earned',
    labelAr: 'شبح الفيدرالي',
    labelEn: 'Bureau Phantom',
    colorClass: 'text-indigo-100 border-indigo-400/65 bg-gradient-to-r from-slate-950 via-indigo-950/80 to-slate-950',
    emblem: 'key',
    emblemHex: '#818cf8',
    plateStyle: 'ornate',
    requiredAchievementId: 'fbi_mole_master',
  },
  {
    id: 'shadow_sovereign',
    tier: 'earned',
    labelAr: 'سيّد الظل (R10)',
    labelEn: 'Shadow Sovereign',
    colorClass: 'text-amber-200 border-amber-300/85 bg-gradient-to-r from-zinc-950 via-amber-950/80 to-zinc-950',
    emblem: 'crown',
    emblemHex: '#f5b942',
    plateStyle: 'mythic',
    requiredAchievementId: 'shadow_sovereign_r10',
  },

  // ================= 6 PREMIUM LUXURY NAMEPLATES =================
  {
    id: 'untouchable_don',
    tier: 'premium',
    labelAr: 'العرّاب الذي لا يُمس',
    labelEn: 'Untouchable Don',
    colorClass: 'text-amber-100 border-amber-300/85 bg-gradient-to-r from-amber-950/90 via-stone-950 to-rose-950/80',
    emblem: 'spade',
    emblemHex: '#fcd34d',
    plateStyle: 'mythic',
    skuId: 'bl_title_untouchable_don',
    priceLabel: '$0.99',
  },
  {
    id: 'architect_of_chaos',
    tier: 'premium',
    labelAr: 'مهندس السجل الأسود',
    labelEn: 'The Architect',
    colorClass: 'text-sky-100 border-sky-400/80 bg-gradient-to-r from-sky-950/90 via-slate-950 to-indigo-950/85',
    emblem: 'prism',
    emblemHex: '#38bdf8',
    plateStyle: 'mythic',
    skuId: 'bl_title_architect',
    priceLabel: '$0.99',
  },
  {
    id: 'crimson_sovereign',
    tier: 'premium',
    labelAr: 'السيّد القرمزي',
    labelEn: 'Crimson Sovereign',
    colorClass: 'text-rose-100 border-rose-400/85 bg-gradient-to-r from-rose-950/95 via-zinc-950 to-amber-950/75',
    emblem: 'dagger',
    emblemHex: '#f43f5e',
    plateStyle: 'mythic',
    skuId: 'bl_title_crimson_sovereign',
    priceLabel: '$1.49',
  },
  {
    id: 'zurich_magnate',
    tier: 'premium',
    labelAr: 'إمبراطور زيورخ',
    labelEn: 'Zurich Magnate',
    colorClass: 'text-emerald-100 border-amber-400/75 bg-gradient-to-r from-emerald-950/90 via-zinc-950 to-amber-950/80',
    emblem: 'vault',
    emblemHex: '#fbbf24',
    plateStyle: 'mythic',
    skuId: 'bl_title_zurich_magnate',
    priceLabel: '$1.29',
  },
  {
    id: 'ember_overlord',
    tier: 'premium',
    labelAr: 'حاكم الجمر',
    labelEn: 'Ember Overlord',
    colorClass: 'text-orange-100 border-orange-400/85 bg-gradient-to-r from-red-950/95 via-zinc-950 to-orange-950/85',
    emblem: 'flame',
    emblemHex: '#fb923c',
    plateStyle: 'mythic',
    skuId: 'bl_title_ember_overlord',
    priceLabel: '$1.49',
  },
  {
    id: 'black_diamond_king',
    tier: 'premium',
    labelAr: 'الألماس الأسود',
    labelEn: 'Black Diamond',
    colorClass: 'text-fuchsia-100 border-fuchsia-300/80 bg-gradient-to-r from-zinc-950 via-purple-950/85 to-zinc-950',
    emblem: 'diamond',
    emblemHex: '#e879f9',
    plateStyle: 'mythic',
    skuId: 'bl_title_black_diamond',
    priceLabel: '$1.99',
  },
];

export const PROFILE_FRAMES: readonly ProfileFrameItem[] = [
  // ================= 10 FREE SCULPTED FRAMES =================
  {
    id: 'obsidian_matte',
    imageSrc: '/frames/obsidian_matte.webp',
    portraitInsetPct: 13,
    tier: 'free',
    nameAr: 'أوبسيديان آرت ديكو',
    nameEn: 'Matte Obsidian',
    shape: 'chamfer',
    primaryHex: '#71717a',
    secondaryHex: '#27272a',
    ringClass: 'border-zinc-600/80',
  },
  {
    id: 'noir_brass',
    imageSrc: '/frames/noir_brass.webp',
    portraitInsetPct: 14,
    tier: 'free',
    nameAr: 'نحاس التروس والبستوني',
    nameEn: 'Noir Brass',
    shape: 'square',
    primaryHex: '#d4a24c',
    secondaryHex: '#6b4c1e',
    ringClass: 'border-amber-500/70',
  },
  {
    id: 'velvet_ledger',
    imageSrc: '/frames/velvet_ledger.webp',
    portraitInsetPct: 14,
    tier: 'free',
    nameAr: 'السجل المخملي',
    nameEn: 'Velvet Ledger',
    shape: 'square',
    primaryHex: '#be123c',
    secondaryHex: '#d4a24c',
    ringClass: 'border-rose-700/70',
  },
  {
    id: 'steel_vault',
    imageSrc: '/frames/steel_vault.webp',
    portraitInsetPct: 14,
    tier: 'free',
    nameAr: 'فولاذ خزنة زيورخ',
    nameEn: 'Zurich Vault Steel',
    shape: 'chamfer',
    primaryHex: '#94a3b8',
    secondaryHex: '#f5b942',
    ringClass: 'border-slate-500/80',
  },
  {
    id: 'art_deco_gilt',
    imageSrc: '/frames/art_deco_gilt.webp',
    portraitInsetPct: 15,
    tier: 'free',
    nameAr: 'آرت ديكو ذهبي',
    nameEn: 'Art Deco Gilt',
    shape: 'square',
    primaryHex: '#f5b942',
    secondaryHex: '#92400e',
    ringClass: 'border-amber-400/70',
  },
  {
    id: 'smuggler_compass',
    imageSrc: '/frames/smuggler_compass.webp',
    portraitInsetPct: 17,
    tier: 'free',
    nameAr: 'بوصلة الميناء',
    nameEn: 'Harbor Compass',
    shape: 'circle',
    primaryHex: '#38bdf8',
    secondaryHex: '#d4a24c',
    ringClass: 'border-sky-500/70',
  },
  {
    id: 'casino_spade',
    imageSrc: '/frames/casino_spade.webp',
    portraitInsetPct: 16,
    tier: 'free',
    nameAr: 'طاولة الرهانات',
    nameEn: 'High-Roller Spade',
    shape: 'square',
    primaryHex: '#e11d48',
    secondaryHex: '#f5b942',
    ringClass: 'border-rose-600/70',
  },
  {
    id: 'midnight_neon',
    imageSrc: '/frames/midnight_neon.webp',
    portraitInsetPct: 15,
    tier: 'free',
    nameAr: 'نيون منتصف الليل',
    nameEn: 'Midnight Neon',
    shape: 'chamfer',
    primaryHex: '#2dd4bf',
    secondaryHex: '#0284c7',
    ringClass: 'border-teal-400/75',
  },
  {
    id: 'silver_pinstripe',
    imageSrc: '/frames/silver_pinstripe.webp',
    portraitInsetPct: 14,
    tier: 'free',
    nameAr: 'فضة الكونسيليري',
    nameEn: 'Silver Pinstripe',
    shape: 'square',
    primaryHex: '#e4e4e7',
    secondaryHex: '#52525b',
    ringClass: 'border-zinc-400/75',
  },
  {
    id: 'mahogany_club',
    imageSrc: '/frames/mahogany_club.webp',
    portraitInsetPct: 14,
    tier: 'free',
    nameAr: 'نادي الماهوجني',
    nameEn: 'Mahogany Club',
    shape: 'square',
    primaryHex: '#b45309',
    secondaryHex: '#451a03',
    ringClass: 'border-amber-700/80',
  },

  // ================= 6 EARNED PRESTIGE FRAMES =================
  {
    id: 'ironman_emerald',
    imageSrc: '/frames/ironman_emerald.webp',
    portraitInsetPct: 14,
    tier: 'earned',
    nameAr: 'درع الأيرون مان السداسي',
    nameEn: 'Ironman Emerald',
    shape: 'hex',
    primaryHex: '#10b981',
    secondaryHex: '#6ee7b7',
    glowHex: 'rgba(16,185,129,0.45)',
    animation: 'pulse',
    ringClass: 'border-emerald-400/80',
    requiredAchievementId: 'pure_ironman_seal',
  },
  {
    id: 'godfather_gold',
    imageSrc: '/frames/godfather_gold.webp',
    portraitInsetPct: 18,
    tier: 'earned',
    nameAr: 'تاج وذهب المجلس',
    nameEn: 'Commission Gold',
    shape: 'square',
    primaryHex: '#fcd34d',
    secondaryHex: '#b45309',
    glowHex: 'rgba(245,185,66,0.45)',
    animation: 'shimmer',
    ringClass: 'border-amber-300/85',
    requiredAchievementId: 'godfather_chair',
  },
  {
    id: 'ghost_silver',
    imageSrc: '/frames/ghost_silver.webp',
    portraitInsetPct: 17,
    tier: 'earned',
    nameAr: 'نصل الشبح الفضي',
    nameEn: 'Ghost Blade',
    shape: 'chamfer',
    primaryHex: '#99f6e4',
    secondaryHex: '#475569',
    glowHex: 'rgba(45,212,191,0.38)',
    ringClass: 'border-teal-300/80',
    requiredAchievementId: 'ghost_operator',
  },
  {
    id: 'cartel_chains',
    imageSrc: '/frames/cartel_chains.webp',
    portraitInsetPct: 15,
    tier: 'earned',
    nameAr: 'سلاسل حرب الكارتيلات',
    nameEn: 'Cartel Warlord',
    shape: 'chamfer',
    primaryHex: '#f43f5e',
    secondaryHex: '#52525b',
    glowHex: 'rgba(244,63,94,0.42)',
    ringClass: 'border-rose-500/80',
    requiredAchievementId: 'cartel_war_victor',
  },
  {
    id: 'monopoly_crest',
    imageSrc: '/frames/monopoly_crest.webp',
    portraitInsetPct: 14,
    tier: 'earned',
    nameAr: 'ختم الاحتكار الذهبي',
    nameEn: 'Monopoly Medallion',
    shape: 'circle',
    primaryHex: '#facc15',
    secondaryHex: '#713f12',
    glowHex: 'rgba(250,204,21,0.4)',
    ringClass: 'border-yellow-400/80',
    requiredAchievementId: 'city_monopolist',
  },
  {
    id: 'sovereign_obsidian',
    imageSrc: '/frames/sovereign_obsidian.webp',
    portraitInsetPct: 15,
    tier: 'earned',
    nameAr: 'عرش سيّد الظل (R10)',
    nameEn: 'Shadow Sovereign',
    shape: 'hex',
    primaryHex: '#f5b942',
    secondaryHex: '#18181b',
    glowHex: 'rgba(245,185,66,0.5)',
    animation: 'shimmer',
    ringClass: 'border-amber-400/90',
    requiredAchievementId: 'shadow_sovereign_r10',
  },

  // ================= 8 PREMIUM ANIMATED LUXURY FRAMES =================
  {
    id: 'crimson_ember',
    imageSrc: '/frames/crimson_ember.webp',
    portraitInsetPct: 19,
    tier: 'premium',
    nameAr: 'هالة الجمر القرمزي',
    nameEn: 'Crimson Ember',
    shape: 'square',
    primaryHex: '#f43f5e',
    secondaryHex: '#fb923c',
    glowHex: 'rgba(239,68,68,0.55)',
    animation: 'ember',
    ringClass: 'border-rose-500/90',
    skuId: 'bl_frame_crimson_ember',
    priceLabel: '$1.49',
  },
  {
    id: 'holo_prism',
    imageSrc: '/frames/holo_prism.webp',
    portraitInsetPct: 14,
    tier: 'premium',
    nameAr: 'منشور الهولوجرام',
    nameEn: 'Holographic Prism',
    shape: 'chamfer',
    primaryHex: '#38bdf8',
    secondaryHex: '#c084fc',
    glowHex: 'rgba(56,189,248,0.52)',
    animation: 'prism',
    ringClass: 'border-sky-400/90',
    skuId: 'bl_frame_holo_prism',
    priceLabel: '$1.49',
  },
  {
    id: 'liquid_gold_24k',
    imageSrc: '/frames/liquid_gold_24k.webp',
    portraitInsetPct: 16,
    tier: 'premium',
    nameAr: 'ذهب سائل 24K',
    nameEn: 'Liquid 24K Gold',
    shape: 'square',
    primaryHex: '#fde047',
    secondaryHex: '#b45309',
    glowHex: 'rgba(250,204,21,0.55)',
    animation: 'shimmer',
    ringClass: 'border-yellow-300/90',
    skuId: 'bl_frame_liquid_gold_24k',
    priceLabel: '$1.99',
  },
  {
    id: 'blood_ruby_crown',
    imageSrc: '/frames/blood_ruby_crown.webp',
    portraitInsetPct: 19,
    tier: 'premium',
    nameAr: 'درع وتاج الياقوت',
    nameEn: 'Crimson Emperor Shield',
    shape: 'shield',
    primaryHex: '#e11d48',
    secondaryHex: '#fbbf24',
    glowHex: 'rgba(225,29,72,0.55)',
    animation: 'ember',
    ringClass: 'border-rose-500/90',
    skuId: 'bl_frame_blood_ruby_crown',
    priceLabel: '$2.49',
  },
  {
    id: 'emerald_viper',
    imageSrc: '/frames/emerald_viper.webp',
    portraitInsetPct: 14,
    tier: 'premium',
    nameAr: 'أفعى الزمرد الملكية',
    nameEn: 'Emerald Viper',
    shape: 'circle',
    primaryHex: '#34d399',
    secondaryHex: '#f5b942',
    glowHex: 'rgba(16,185,129,0.5)',
    animation: 'pulse',
    ringClass: 'border-emerald-400/90',
    skuId: 'bl_frame_emerald_viper',
    priceLabel: '$1.99',
  },
  {
    id: 'cyber_circuit',
    imageSrc: '/frames/cyber_circuit.webp',
    portraitInsetPct: 11,
    tier: 'premium',
    nameAr: 'الدائرة العصبية',
    nameEn: 'Neural Overdrive',
    shape: 'hex',
    primaryHex: '#22d3ee',
    secondaryHex: '#818cf8',
    glowHex: 'rgba(34,211,238,0.52)',
    animation: 'prism',
    ringClass: 'border-cyan-400/90',
    skuId: 'bl_frame_cyber_circuit',
    priceLabel: '$1.99',
  },
  {
    id: 'venetian_baroque',
    imageSrc: '/frames/venetian_baroque.webp',
    portraitInsetPct: 17,
    tier: 'premium',
    nameAr: 'باروك البندقية',
    nameEn: 'Venetian Baroque',
    shape: 'square',
    primaryHex: '#f5b942',
    secondaryHex: '#9f1239',
    glowHex: 'rgba(245,185,66,0.48)',
    animation: 'shimmer',
    ringClass: 'border-amber-400/90',
    skuId: 'bl_frame_venetian_baroque',
    priceLabel: '$1.99',
  },
  {
    id: 'eclipse_diamond',
    imageSrc: '/frames/eclipse_diamond.webp',
    portraitInsetPct: 17,
    tier: 'premium',
    nameAr: 'كسوف الألماس الأسود',
    nameEn: 'Black Diamond Eclipse',
    shape: 'circle',
    primaryHex: '#e879f9',
    secondaryHex: '#fde047',
    glowHex: 'rgba(232,121,249,0.55)',
    animation: 'prism',
    ringClass: 'border-fuchsia-400/90',
    skuId: 'bl_frame_eclipse_diamond',
    priceLabel: '$2.99',
  },
];

export const AVATAR_MAP: Record<string, ProfileAvatarItem> = Object.fromEntries(
  PROFILE_AVATARS.map((a) => [a.id, a])
);

export const TITLE_MAP: Record<string, ProfileTitleItem> = Object.fromEntries(
  PROFILE_TITLES.map((t) => [t.id, t])
);

export const PROFILE_BADGES: readonly ProfileBadgeItem[] = [
  // ---- Official Administration Badge (1) ----
  {
    id: 'admin',
    tier: 'official',
    icon: 'shield_check',
    labelAr: 'إدارة',
    labelEn: 'ADMIN',
    descAr: 'شارة الإدارة الرسمية لـ Black Ledger — موثّقة من السيرفر وتفتح كافة العناصر.',
    descEn: 'Official Black Ledger Administration crest — server-verified with full access.',
    pillClass:
      'bg-gradient-to-r from-rose-950/95 via-red-950/90 to-amber-950/90 border-rose-400/75 text-rose-100 shadow-[0_0_8px_rgba(244,63,94,0.22)]',
    iconClass: 'text-amber-300',
    skuId: 'bl_badge_admin',
  },

  // ---- Earned: Economy & Shadow Banking (4) ----
  {
    id: 'debt_breaker',
    tier: 'earned',
    icon: 'banknote',
    labelAr: 'بلا ديون',
    labelEn: 'DEBT-FREE',
    descAr: 'تُفتح بسداد كامل دين البداية ($0 دين) في حملة حية.',
    descEn: 'Unlocked by clearing your starting debt completely ($0) in a live run.',
    pillClass: 'bg-emerald-950/85 border-emerald-500/60 text-emerald-100',
    iconClass: 'text-emerald-300',
    requiredAchievementId: 'debt_free',
  },
  {
    id: 'first_million',
    tier: 'earned',
    icon: 'briefcase',
    labelAr: 'مليونير',
    labelEn: 'MILLIONAIRE',
    descAr: 'تُفتح ببلوغ صافي ثروة $1,000,000 في حملة نظيفة.',
    descEn: 'Unlocked by reaching $1,000,000 Net Worth in a clean campaign.',
    pillClass: 'bg-amber-950/80 border-amber-500/60 text-amber-100',
    iconClass: 'text-amber-300',
    requiredAchievementId: 'first_million',
  },
  {
    id: 'billionaire_club',
    tier: 'earned',
    icon: 'gem',
    labelAr: 'نادي المليار',
    labelEn: '$1B CLUB',
    descAr: 'تُفتح بالوصول إلى ثروة صافية $1,000,000,000 في حملة حية.',
    descEn: 'Unlocked by reaching $1,000,000,000 Net Worth in a live campaign.',
    pillClass: 'bg-cyan-950/85 border-cyan-400/65 text-cyan-100',
    iconClass: 'text-cyan-300',
    requiredAchievementId: 'billionaire_don',
  },
  {
    id: 'shadow_banker',
    tier: 'earned',
    icon: 'landmark',
    labelAr: 'مصرفي الظل',
    labelEn: 'SHADOW BANKER',
    descAr: 'تُفتح بترقية الواجهة القانونية للمستوى 5 وفتح خزنة زيورخ.',
    descEn: 'Unlocked by maxing your Legal Front to Lv.5 and unlocking Zurich Offshore.',
    pillClass: 'bg-indigo-950/85 border-indigo-400/60 text-indigo-100',
    iconClass: 'text-indigo-300',
    requiredAchievementId: 'shadow_banker',
  },

  // ---- Earned: Market, Cartel & Industry (4) ----
  {
    id: 'city_monopolist',
    tier: 'earned',
    icon: 'globe',
    labelAr: 'المحتكر',
    labelEn: 'MONOPOLIST',
    descAr: 'تُفتح بالسيطرة على احتكار محلي (75%+) في أي سوق مدينة.',
    descEn: 'Unlocked by capturing a Local Monopoly (75%+ share) in any city market.',
    pillClass: 'bg-amber-950/85 border-yellow-400/65 text-yellow-100',
    iconClass: 'text-yellow-300',
    requiredAchievementId: 'city_monopolist',
  },
  {
    id: 'cartel_magnate',
    tier: 'earned',
    icon: 'flame',
    labelAr: 'قطب الكارتيل',
    labelEn: 'BULK MAGNATE',
    descAr: 'تُفتح بإتمام صفقات كبرى في بورصة Cartel Bulk.',
    descEn: 'Unlocked by completing major wholesale contracts on Cartel Bulk.',
    pillClass: 'bg-orange-950/85 border-orange-400/65 text-orange-100',
    iconClass: 'text-orange-300',
    requiredAchievementId: 'bulk_magnate',
  },
  {
    id: 'industrial_baron',
    tier: 'earned',
    icon: 'factory',
    labelAr: 'بارون الصناعة',
    labelEn: 'BARON',
    descAr: 'تُفتح ببناء وتشغيل شبكة منشآت إنتاجية مربحة.',
    descEn: 'Unlocked by establishing a thriving underground production empire.',
    pillClass: 'bg-zinc-900/95 border-amber-500/55 text-amber-100',
    iconClass: 'text-amber-400',
    requiredAchievementId: 'industrial_baron',
  },
  {
    id: 'pure_chemist',
    tier: 'earned',
    icon: 'flask',
    labelAr: 'كيميائي نقي',
    labelEn: 'APEX CHEMIST',
    descAr: 'تُفتح بإنتاج دفعة بنقاء فائق من مختبر متطور.',
    descEn: 'Unlocked by producing ultra-pure batches from an upgraded lab.',
    pillClass: 'bg-teal-950/85 border-cyan-400/60 text-cyan-100',
    iconClass: 'text-cyan-300',
    requiredAchievementId: 'pure_chemist',
  },

  // ---- Earned: Gang, Mafia & Cartel Warfare (4) ----
  {
    id: 'flawless_commander',
    tier: 'earned',
    icon: 'target',
    labelAr: 'قائد لا يُهزم',
    labelEn: 'WAR GENERAL',
    descAr: 'تُفتح بالانتصار المتتالي في الاشتباكات دون هزيمة.',
    descEn: 'Unlocked by winning consecutive syndicate firefights without a single loss.',
    pillClass: 'bg-red-950/85 border-red-400/60 text-red-100',
    iconClass: 'text-red-300',
    requiredAchievementId: 'flawless_commander',
  },
  {
    id: 'godfather_seal',
    tier: 'earned',
    icon: 'crown',
    labelAr: 'العرّاب',
    labelEn: 'GODFATHER',
    descAr: 'تُفتح بالفوز بمقعد العرّاب في انتخابات مجلس العائلات.',
    descEn: 'Unlocked by winning the Godfather seat in Commission Council elections.',
    pillClass: 'bg-amber-950/85 border-amber-400/65 text-amber-100',
    iconClass: 'text-amber-300',
    requiredAchievementId: 'godfather_chair',
  },
  {
    id: 'cartel_warlord',
    tier: 'earned',
    icon: 'swords',
    labelAr: 'سيد الحرب',
    labelEn: 'WARLORD',
    descAr: 'تُفتح بتحقيق النصر الكامل في نمط حروب الكارتيلات (Last Don Standing).',
    descEn: 'Unlocked by winning Cartel War — Last Don Standing.',
    pillClass: 'bg-rose-950/85 border-rose-400/65 text-rose-100',
    iconClass: 'text-rose-300',
    requiredAchievementId: 'cartel_war_victor',
  },
  {
    id: 'apex_alignment',
    tier: 'earned',
    icon: 'scale',
    labelAr: 'قمة السمعة',
    labelEn: 'APEX LEGEND',
    descAr: 'تُفتح ببلوغ ذروة الشرف (The Untouchable) أو ذروة الرعب (The Infamous).',
    descEn: 'Unlocked by reaching maximum Honor (+1,500 UP) or Infamy (-1,500 UP).',
    pillClass: 'bg-purple-950/85 border-purple-400/60 text-purple-100',
    iconClass: 'text-purple-300',
    requiredAchievementId: 'apex_alignment',
  },

  // ---- Earned: Law, Stealth & Intelligence (4) ----
  {
    id: 'zurich_shield',
    tier: 'earned',
    icon: 'shield',
    labelAr: 'درع زيورخ',
    labelEn: 'OFFSHORE',
    descAr: 'تُفتح بتأمين ثروة ضخمة داخل حساب الأوفشور المحصّن ضد الـ FBI.',
    descEn: 'Unlocked by securing major reserves inside your FBI-proof Zurich Vault.',
    pillClass: 'bg-sky-950/85 border-sky-400/65 text-sky-100',
    iconClass: 'text-sky-300',
    requiredAchievementId: 'offshore_shield',
  },
  {
    id: 'unidentified_ghost',
    tier: 'earned',
    icon: 'eye_off',
    labelAr: 'الشبح',
    labelEn: 'GHOST',
    descAr: 'تُفتح ببلوغ رتبة متقدمة دون أي سجل اعتقال.',
    descEn: 'Unlocked by reaching high Syndicate Rank with zero arrests on record.',
    pillClass: 'bg-slate-900/95 border-slate-400/60 text-slate-100',
    iconClass: 'text-slate-300',
    requiredAchievementId: 'ghost_operator',
  },
  {
    id: 'inside_bureau',
    tier: 'earned',
    icon: 'skull',
    labelAr: 'عميل الفيدرالي',
    labelEn: 'BUREAU MOLE',
    descAr: 'تُفتح بزرع عميل مزدوج داخل الـ FBI أو الإنتربول.',
    descEn: 'Unlocked by recruiting an active Compromised Mole inside the FBI or Interpol.',
    pillClass: 'bg-fuchsia-950/85 border-fuchsia-400/60 text-fuchsia-100',
    iconClass: 'text-fuchsia-300',
    requiredAchievementId: 'fbi_mole_master',
  },
  {
    id: 'intel_trinity',
    tier: 'earned',
    icon: 'star',
    labelAr: 'سيّد الاستخبارات',
    labelEn: 'INTEL MASTER',
    descAr: 'تُفتح بامتلاك منظومة الاستخبارات الثلاثية (التنصت + الإعلام + الأعصاب الفولاذية).',
    descEn: 'Unlocked by activating all three Law Perks simultaneously.',
    pillClass: 'bg-blue-950/85 border-blue-400/65 text-blue-100',
    iconClass: 'text-blue-300',
    requiredAchievementId: 'intel_trinity',
  },

  // ---- Earned: Mastery & Legends (4) ----
  {
    id: 'academy_grad',
    tier: 'earned',
    icon: 'graduation_cap',
    labelAr: 'خريج الأكاديمية',
    labelEn: 'GRADUATE',
    descAr: 'تُفتح بإتمام جميع الفصول الخمسة في أكاديمية القيادة التفاعلية.',
    descEn: 'Unlocked by completing all 5 chapters of the Command Academy.',
    pillClass: 'bg-teal-950/85 border-teal-400/65 text-teal-100',
    iconClass: 'text-teal-300',
    requiredAchievementId: 'academy_graduate',
  },
  {
    id: 'pure_ironman',
    tier: 'earned',
    icon: 'shield',
    labelAr: 'أيرون مان',
    labelEn: 'IRONMAN',
    descAr: 'تُفتح بإكمال جولة نظيفة بختم Pure Ironman بدون Sandbox أو Rewind.',
    descEn: 'Unlocked by earning Pure Ironman Certification (zero Sandbox & zero Rewind).',
    pillClass: 'bg-emerald-950/85 border-emerald-400/65 text-emerald-100',
    iconClass: 'text-emerald-300',
    requiredAchievementId: 'pure_ironman_seal',
  },
  {
    id: 'legendary_don',
    tier: 'earned',
    icon: 'trophy',
    labelAr: 'الأسطوري',
    labelEn: 'LEGENDARY',
    descAr: 'تُفتح بالانتصار في حملة كاملة على أصعب مستوى (Legendary).',
    descEn: 'Unlocked by conquering a full campaign on Legendary difficulty.',
    pillClass: 'bg-gradient-to-r from-rose-950/90 to-amber-950/90 border-amber-400/70 text-amber-100',
    iconClass: 'text-amber-300',
    requiredAchievementId: 'legendary_victor',
  },
  {
    id: 'shadow_sovereign',
    tier: 'earned',
    icon: 'crown',
    labelAr: 'سيّد الظل R10',
    labelEn: 'R10 SOVEREIGN',
    descAr: 'تُفتح ببلوغ الرتبة القصوى (R10) كأعلى زعيم في السجل الأسود.',
    descEn: 'Unlocked by ascending to the apex Syndicate Rank R10.',
    pillClass: 'bg-gradient-to-r from-zinc-900 to-amber-950/90 border-amber-300/75 text-amber-100',
    iconClass: 'text-amber-300',
    requiredAchievementId: 'shadow_sovereign_r10',
  },

  // ---- Premium Store Badges (3) ----
  {
    id: 'vip_patron',
    tier: 'premium',
    icon: 'sparkles',
    labelAr: 'VIP',
    labelEn: 'VIP',
    descAr: 'شارة الداعمين المميزين في متجر Black Ledger.',
    descEn: 'Flagship supporter emblem from the Black Ledger Premium Vault.',
    pillClass:
      'bg-gradient-to-r from-purple-950/90 to-fuchsia-950/85 border-purple-400/70 text-purple-100',
    iconClass: 'text-amber-300',
    skuId: 'bl_badge_vip',
    priceLabel: '$1.99',
  },
  {
    id: 'high_roller',
    tier: 'premium',
    icon: 'spade',
    labelAr: 'نخبة السجل',
    labelEn: 'HIGH ROLLER',
    descAr: 'شارة بستوني سوداء مذهّبة لكبار الشخصيات في السجل الأسود.',
    descEn: 'Obsidian-and-gold spade insignia for Black Ledger High Rollers.',
    pillClass: 'bg-zinc-900/95 border-amber-400/65 text-amber-100',
    iconClass: 'text-amber-400',
    skuId: 'bl_badge_high_roller',
    priceLabel: '$1.99',
  },
  {
    id: 'black_diamond',
    tier: 'premium',
    icon: 'diamond',
    labelAr: 'الألماس الأسود',
    labelEn: 'BLACK DIAMOND',
    descAr: 'أندر شارة فاخرة مخصصة لأصحاب النفوذ المطلق في السجل الأسود.',
    descEn: 'Ultra-rare obsidian diamond crest reserved for the Syndicate elite.',
    pillClass:
      'bg-gradient-to-r from-zinc-950 via-slate-900 to-cyan-950/85 border-cyan-300/70 text-cyan-100',
    iconClass: 'text-cyan-300',
    skuId: 'bl_badge_black_diamond',
    priceLabel: '$2.99',
  },
];

export const PROFILE_NAME_STYLES: readonly ProfileNameStyleItem[] = [
  {
    id: 'classic_noir',
    widthFactor: 1.0,
    tier: 'free',
    nameAr: 'نوير كلاسيكي',
    nameEn: 'Classic Noir',
    fontTagAr: 'الخط الافتراضي',
    fontTagEn: 'Default Serif',
    descAr: 'خط العناوين الكلاسيكي الافتراضي في السجل الأسود.',
    descEn: 'Standard crisp Mafia Noir serif typography.',
    fontFamily: "'Cinzel', 'IBM Plex Sans Arabic', Georgia, serif",
    fontWeight: 800,
    textClass: 'text-zinc-50',
    ornament: 'none',
  },
  {
    id: 'godfather_gothic',
    widthFactor: 1.05,
    tier: 'premium',
    nameAr: 'قوطي العرّاب',
    nameEn: 'Godfather Gothic',
    fontTagAr: 'خط قوطي / زغرفي',
    fontTagEn: 'Blackletter Gothic',
    descAr: 'حروف قوطية قديمة (Old English) مع ظل منحوت وزخرفة ماسية سوداء.',
    descEn: 'Old-English Blackletter Gothic calligraphy with carved shadow & diamond crests.',
    fontFamily: "'UnifrakturMaguntia', 'Gulzar', Georgia, serif",
    fontWeight: 700,
    letterSpacing: '0.03em',
    scaleEm: 1.14,
    textShadow: '0 2px 0 #1c1409, 0 4px 8px rgba(0,0,0,0.92), 0 0 10px rgba(245,185,66,0.22)',
    textClass: 'text-amber-100',
    ornament: 'gothic',
    ornamentColorClass: 'text-amber-400/85',
    skuId: 'bl_name_godfather_gothic',
    priceLabel: '$2.99',
  },
  {
    id: 'imperial_roman',
    widthFactor: 1.28,
    tier: 'premium',
    nameAr: 'نقش إمبراطوري',
    nameEn: 'Imperial Crest',
    fontTagAr: 'روماني مزخرف / أميري',
    fontTagEn: 'Ornate Roman Serif',
    descAr: 'خط روماني مزخرف بانحناءات ملكية وخطين معماريين علوي وسفلي.',
    descEn: 'Ornate Cinzel Decorative Roman engravings framed by top & bottom gold hairlines.',
    fontFamily: "'Cinzel Decorative', 'Amiri', Georgia, serif",
    fontWeight: 900,
    letterSpacing: '0.09em',
    textTransform: 'uppercase',
    textShadow: '0 1px 0 #78350f, 0 2px 0 #451a03, 0 4px 10px rgba(0,0,0,0.9)',
    textClass: 'text-amber-200',
    ornament: 'imperial_rules',
    ornamentColorClass: 'from-transparent via-amber-400/80 to-transparent',
    skuId: 'bl_name_imperial_roman',
    priceLabel: '$2.99',
  },
  {
    id: 'velvet_signature',
    widthFactor: 0.92,
    tier: 'premium',
    nameAr: 'توقيع الدون',
    nameEn: "Don's Signature",
    fontTagAr: 'توقيع حبر / رقعة',
    fontTagEn: 'Fountain Calligraphy',
    descAr: 'توقيع يدوي انسيابي بقلم الحبر (Calligraphy / رقعة) مع خط توقيع سفلي أنيق.',
    descEn: 'Handwritten luxury fountain-pen script paired with a tapered calligraphic flourish.',
    fontFamily: "'Great Vibes', 'Aref Ruqaa', cursive",
    fontWeight: 700,
    letterSpacing: '0.02em',
    scaleEm: 1.24,
    textShadow: '0 2px 6px rgba(0,0,0,0.88), 0 0 8px rgba(251,191,36,0.22)',
    textClass: 'text-amber-50',
    ornament: 'signature_swoosh',
    ornamentColorClass: 'from-amber-400/80 via-amber-200/70 to-transparent',
    skuId: 'bl_name_velvet_signature',
    priceLabel: '$2.99',
  },
  {
    id: 'art_deco_marquee',
    widthFactor: 1.32,
    tier: 'premium',
    nameAr: 'آرت ديكو 1920',
    nameEn: 'Art Deco 1920',
    fontTagAr: 'آرت ديكو متعدد الخطوط',
    fontTagEn: 'Multi-Stripe Deco',
    descAr: 'حروف آرت ديكو مخططة بطراز نوادي العشرينات مع أقواس هندسية نحاسية.',
    descEn: '1920s multi-line Art Deco theater lettering framed by brass corner brackets.',
    fontFamily: "'Monoton', 'Rakkas', sans-serif",
    fontWeight: 400,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    scaleEm: 1.04,
    textShadow: '0 2px 0 #271b08, 0 0 9px rgba(245,158,11,0.34)',
    textClass: 'text-amber-300',
    ornament: 'deco_brackets',
    ornamentColorClass: 'text-amber-400/80',
    skuId: 'bl_name_art_deco_marquee',
    priceLabel: '$2.49',
  },
  {
    id: 'cartel_stencil',
    widthFactor: 1.18,
    tier: 'premium',
    nameAr: 'ستنسل الكارتيل',
    nameEn: 'Cartel Stencil',
    fontTagAr: 'ستنسل عسكري مقطوع',
    fontTagEn: 'Military Split Stencil',
    descAr: 'حروف صناديق الأسلحة العسكرية المقطوعة بظل فولاذي وأقواس تكتيكية.',
    descEn: 'Heavy split-cut ordnance crate stencil lettering with forged steel extrusion.',
    fontFamily: "'Black Ops One', 'Lalezar', sans-serif",
    fontWeight: 400,
    letterSpacing: '0.07em',
    textTransform: 'uppercase',
    textShadow: '1px 1px 0 #18181b, 2px 2px 0 #09090b, 0 0 6px rgba(161,161,170,0.28)',
    textClass: 'text-zinc-100',
    ornament: 'stencil_reticle',
    ornamentColorClass: 'text-amber-500/80',
    skuId: 'bl_name_cartel_stencil',
    priceLabel: '$2.49',
  },
  {
    id: 'bullion_3d',
    widthFactor: 1.24,
    tier: 'premium',
    nameAr: 'مجسّم 3D ذهبي',
    nameEn: '3D Bullion Block',
    fontTagAr: 'خط ثلاثي الأبعاد / كوفي',
    fontTagEn: '3D Block Extrusion',
    descAr: 'حروف مجسمة ثلاثية الأبعاد بظل هندسي عميق كسبائك الذهب المصبوبة.',
    descEn: 'True geometric 3D shadow lettering cast with stacked bullion depth.',
    fontFamily: "'Bungee Shade', 'Reem Kufi', sans-serif",
    fontWeight: 700,
    letterSpacing: '0.04em',
    textTransform: 'uppercase',
    textShadow: '1px 1px 0 #92400e, 2px 2px 0 #78350f, 3px 3px 0 #451a03, 0 5px 10px rgba(0,0,0,0.85)',
    textClass: 'text-amber-300',
    ornament: 'none',
    skuId: 'bl_name_bullion_3d',
    priceLabel: '$2.99',
  },
  {
    id: 'cyber_chrome',
    widthFactor: 1.26,
    tier: 'premium',
    nameAr: 'كروم سايبر',
    nameEn: 'Cyber Chrome',
    fontTagAr: 'مستقبلي عريض + انزياح لوني',
    fontTagEn: 'Wide Sci-Fi Chromatic',
    descAr: 'خط مستقبلي عريض بإطار رقمي وانزياح لوني سيان/قرمزي (Chromatic Split).',
    descEn: 'Wide angular futuristic lettering with cyan/crimson chromatic aberration & // tag.',
    fontFamily: "'Audiowide', 'Changa', sans-serif",
    fontWeight: 700,
    letterSpacing: '0.07em',
    textTransform: 'uppercase',
    textShadow: '-1.5px 0 rgba(34,211,238,0.68), 1.5px 0 rgba(244,63,94,0.68), 0 2px 8px rgba(0,0,0,0.9)',
    textClass: 'text-zinc-50 bl-name-stroke-cyber',
    ornament: 'cyber_slash',
    ornamentColorClass: 'text-cyan-400/85',
    skuId: 'bl_name_cyber_chrome',
    priceLabel: '$2.49',
  },
  {
    id: 'crimson_drip',
    widthFactor: 1.38,
    tier: 'premium',
    nameAr: 'حبر الدم',
    nameEn: 'Crimson Infamy',
    fontTagAr: 'حروف متقطرة / رعب قرمزي',
    fontTagEn: 'Dripping Underworld Ink',
    descAr: 'تصميم حروف دموية متقطرة لزعماء طريق الرعب والسطوة (Path of Infamy).',
    descEn: 'Menacing dripping underworld lettering crafted for Path of Infamy bosses.',
    fontFamily: "'Nosifer', 'Gulzar', cursive",
    fontWeight: 700,
    letterSpacing: '0.04em',
    scaleEm: 0.92,
    textShadow: '0 2px 0 #4c0519, 0 4px 10px rgba(159,18,57,0.65)',
    textClass: 'text-rose-500 bl-name-stroke-crimson',
    ornament: 'none',
    skuId: 'bl_name_crimson_drip',
    priceLabel: '$2.99',
  },
  {
    id: 'street_tag',
    widthFactor: 1.08,
    tier: 'premium',
    nameAr: 'توقيع الشارع',
    nameEn: 'Street Kingpin Tag',
    fontTagAr: 'ماركر حر مائل',
    fontTagEn: 'Hand-Brushed Marker',
    descAr: 'خط ماركر شوارع جريء بميلان حركي حاد وهالة جرافيتي داكنة.',
    descEn: 'Aggressive hand-brushed street tag marker with dynamic forward slant.',
    fontFamily: "'Permanent Marker', 'Marhey', cursive",
    fontWeight: 700,
    letterSpacing: '0.03em',
    textShadow: '2px 2px 0 #09090b, 0 0 8px rgba(250,204,21,0.28)',
    textClass: 'text-amber-300 -skew-x-6',
    ornament: 'none',
    skuId: 'bl_name_street_tag',
    priceLabel: '$1.99',
  },
  {
    id: 'zurich_editorial',
    widthFactor: 1.02,
    tier: 'premium',
    nameAr: 'نخبة زيورخ',
    nameEn: 'Zurich Editorial',
    fontTagAr: 'سيريف مائل فاخر',
    fontTagEn: 'Luxury Italic Serif',
    descAr: 'خط تحريري مائل فائق التباين بأسلوب المصارف السويسرية الخاصة مع شرطات فضية.',
    descEn: 'High-contrast luxury italic editorial serif flanked by platinum hairline dashes.',
    fontFamily: "'Playfair Display', 'Amiri', Georgia, serif",
    fontWeight: 900,
    fontStyle: 'italic',
    letterSpacing: '0.04em',
    scaleEm: 1.08,
    textShadow: '0 2px 6px rgba(0,0,0,0.85), 0 0 8px rgba(226,232,240,0.2)',
    textClass: 'text-slate-100',
    ornament: 'editorial_dashes',
    ornamentColorClass: 'text-slate-400/80',
    skuId: 'bl_name_zurich_editorial',
    priceLabel: '$2.49',
  },
  {
    id: 'syndicate_wide',
    widthFactor: 1.34,
    tier: 'premium',
    nameAr: 'هندسة النقابة',
    nameEn: 'Syndicate Hollow',
    fontTagAr: 'عريض مفرّغ بإطار ذهبي',
    fontTagEn: 'Architectural Outline',
    descAr: 'حروف معمارية فائقة العرض مفرّغة القلب بإطار ذهبي مصقول ورموز هندسية.',
    descEn: 'Ultra-wide brutalist display letters with gilded hollow outline & diamond markers.',
    fontFamily: "'Syne', 'Reem Kufi', sans-serif",
    fontWeight: 800,
    letterSpacing: '0.1em',
    textTransform: 'uppercase',
    textShadow: '0 2px 8px rgba(245,158,11,0.25)',
    textClass: 'bl-name-stroke-brutalist',
    ornament: 'brutalist_diamonds',
    ornamentColorClass: 'text-amber-400/85',
    skuId: 'bl_name_syndicate_wide',
    priceLabel: '$2.99',
  },
  {
    id: 'tactical_hud',
    widthFactor: 1.14,
    tier: 'premium',
    nameAr: 'شفرة القيادة',
    nameEn: 'Command Cipher',
    fontTagAr: 'حروف مشطوفة / تكتيكي',
    fontTagEn: 'Chamfered Tactical HUD',
    descAr: 'خط رقمي مشطوف الزوايا بأقواس توجيه عسكرية خضراء حادة.',
    descEn: 'Precision chamfered sci-fi command font framed by emerald tactical chevrons.',
    fontFamily: "'Chakra Petch', 'Changa', sans-serif",
    fontWeight: 700,
    letterSpacing: '0.11em',
    textTransform: 'uppercase',
    textShadow: '0 0 7px rgba(16,185,129,0.45), 0 2px 4px rgba(0,0,0,0.9)',
    textClass: 'text-emerald-200',
    ornament: 'hud_chevrons',
    ornamentColorClass: 'text-emerald-400/85',
    skuId: 'bl_name_tactical_hud',
    priceLabel: '$1.99',
  },
];

export const LEGACY_NAME_STYLE_ALIASES: Record<string, string> = {
  liquid_gold: 'imperial_roman',
  crimson_bloodline: 'crimson_drip',
  synthwave_neon: 'cyber_chrome',
  hologram_prism: 'art_deco_marquee',
  emerald_cartel: 'tactical_hud',
  molten_ember: 'bullion_3d',
  diamond_ice: 'zurich_editorial',
  royal_velvet: 'velvet_signature',
  obsidian_chrome: 'cartel_stencil',
  godfather_engraving: 'godfather_gothic',
  venom_viper: 'street_tag',
  midnight_eclipse: 'syndicate_wide',
};

export const NAME_STYLE_MAP: Record<string, ProfileNameStyleItem> = Object.fromEntries(
  PROFILE_NAME_STYLES.map((n) => [n.id, n])
);

export function isNameStyleUnlocked(
  style: ProfileNameStyleItem,
  entitlements: readonly string[]
): boolean {
  if (style.tier === 'free') return true;
  if (hasAdminAccess(entitlements)) return true;
  return Boolean(style.skuId && entitlements.includes(style.skuId));
}

export function computeAutoFitFontPx(
  name: string,
  style: ProfileNameStyleItem,
  maxFontPx: number,
  minFontPx: number,
  boxWidthPx: number,
  compact: boolean = false
): number {
  const clean = (name || '').trim();
  if (!clean) return maxFontPx;
  const charCount = Array.from(clean).length;
  const isArabic = /[\u0600-\u06FF]/.test(clean);
  const uppercaseBoost = !isArabic && style.textTransform === 'uppercase' ? 1.12 : 1.0;
  const trackingBoost = !compact && style.letterSpacing ? 1.08 : 1.0;
  const fontFactor = style.widthFactor ?? 1.0;
  const baseCharRatio = isArabic ? 0.56 : 0.62;
  const effectiveChars = Math.max(
    1,
    charCount * baseCharRatio * fontFactor * uppercaseBoost * trackingBoost
  );
  const ornamentReserve = !compact && style.ornament && style.ornament !== 'none' ? 22 : 2;
  const usableWidth = Math.max(24, boxWidthPx - ornamentReserve);
  const idealPx = usableWidth / effectiveChars;
  const clamped = Math.max(minFontPx, Math.min(maxFontPx, idealPx));
  return Math.round(clamped * 10) / 10;
}

export const FRAME_MAP: Record<string, ProfileFrameItem> = Object.fromEntries(
  PROFILE_FRAMES.map((f) => [f.id, f])
);

export const BADGE_MAP: Record<string, ProfileBadgeItem> = Object.fromEntries(
  PROFILE_BADGES.map((b) => [b.id, b])
);

export function hasAdminAccess(entitlements: readonly string[] | undefined): boolean {
  return Boolean(Array.isArray(entitlements) && entitlements.includes(ADMIN_PASS_SKU));
}

export function hasExpandedBadgeSlots(entitlements: readonly string[] | undefined): boolean {
  if (!Array.isArray(entitlements)) return false;
  return (
    hasAdminAccess(entitlements) ||
    entitlements.includes(BADGE_SLOTS_UPGRADE_SKU) ||
    entitlements.includes('bl_premium_pass')
  );
}

export function getMaxEquippedBadges(entitlements: readonly string[] | undefined): number {
  return hasExpandedBadgeSlots(entitlements) ? MAX_EQUIPPED_BADGES_PREMIUM : MAX_EQUIPPED_BADGES;
}

export function getAchievementCosmeticRewards(
  achId: string
): Array<{ kind: 'avatar' | 'title' | 'frame' | 'badge'; labelAr: string; labelEn: string }> {
  const rewards: Array<{ kind: 'avatar' | 'title' | 'frame' | 'badge'; labelAr: string; labelEn: string }> = [];
  for (const av of PROFILE_AVATARS) {
    if (av.requiredAchievementId === achId) {
      rewards.push({ kind: 'avatar', labelAr: `صورة: ${av.nameAr}`, labelEn: `Portrait: ${av.nameEn}` });
    }
  }
  for (const ti of PROFILE_TITLES) {
    if (ti.requiredAchievementId === achId) {
      rewards.push({ kind: 'title', labelAr: `لقب: ${ti.labelAr}`, labelEn: `Title: ${ti.labelEn}` });
    }
  }
  for (const fr of PROFILE_FRAMES) {
    if (fr.requiredAchievementId === achId) {
      rewards.push({ kind: 'frame', labelAr: `إطار: ${fr.nameAr}`, labelEn: `Frame: ${fr.nameEn}` });
    }
  }
  for (const bd of PROFILE_BADGES) {
    if (bd.requiredAchievementId === achId) {
      rewards.push({ kind: 'badge', labelAr: `شارة: ${bd.labelAr}`, labelEn: `Badge: ${bd.labelEn}` });
    }
  }
  return rewards;
}

export function isBadgeUnlocked(
  badge: ProfileBadgeItem,
  unlockedAchievementIds: Record<string, unknown>,
  entitlements: readonly string[]
): boolean {
  if (hasAdminAccess(entitlements)) return true;
  if (badge.tier === 'earned') {
    return Boolean(badge.requiredAchievementId && unlockedAchievementIds[badge.requiredAchievementId]);
  }
  return Boolean(badge.skuId && entitlements.includes(badge.skuId));
}

export function isCosmeticUnlocked(
  item: { tier: CosmeticTier; requiredAchievementId?: string; skuId?: string },
  unlockedAchievementIds: Record<string, unknown>,
  entitlements: readonly string[]
): boolean {
  if (item.tier === 'free') return true;
  if (hasAdminAccess(entitlements)) return true;
  if (item.tier === 'earned') {
    return Boolean(item.requiredAchievementId && unlockedAchievementIds[item.requiredAchievementId]);
  }
  return Boolean(item.skuId && entitlements.includes(item.skuId));
}

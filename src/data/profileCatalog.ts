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
  tier: CosmeticTier;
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
  /** Multi-layer 3D extrusion / neon bloom / carved shadow rendered strictly on the rear glyph layer. */
  textShadow?: string;
  /** Optional outer contour stroke rendered on the rear glyph layer (e.g. '0.7px rgba(...)'). */
  textStroke?: string;
  /** In-glyph CSS material texture class (clipped strictly to the letters via background-clip: text). */
  textureClass: string;
  /** Optional structural CSS classes (slant, etc.). */
  textClass: string;
  ornament?: NameOrnamentKind;
  ornamentColorClass?: string;
  requiredAchievementId?: string;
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
    subtitleAr: 'شعار DISORDER الرسمي',
    subtitleEn: 'Official DISORDER Crest',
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
    labelAr: 'مهندس الفوضى (DISORDER)',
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
    descAr: 'شارة الإدارة الرسمية لـ DISORDER — موثّقة من السيرفر وتفتح كافة العناصر.',
    descEn: 'Official DISORDER Administration crest — server-verified with full access.',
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
    descAr: 'تُفتح ببلوغ الرتبة القصوى (R10) كأعلى زعيم في DISORDER.',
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
    descAr: 'شارة الداعمين المميزين في متجر DISORDER.',
    descEn: 'Flagship supporter emblem from the DISORDER Premium Vault.',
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
    descAr: 'شارة بستوني سوداء مذهّبة لكبار الشخصيات في DISORDER.',
    descEn: 'Obsidian-and-gold spade insignia for DISORDER High Rollers.',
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
    descAr: 'أندر شارة فاخرة مخصصة لأصحاب النفوذ المطلق في DISORDER.',
    descEn: 'Ultra-rare obsidian diamond crest reserved for the Syndicate elite.',
    pillClass:
      'bg-gradient-to-r from-zinc-950 via-slate-900 to-cyan-950/85 border-cyan-300/70 text-cyan-100',
    iconClass: 'text-cyan-300',
    skuId: 'bl_badge_black_diamond',
    priceLabel: '$2.99',
  },
];

export const PROFILE_NAME_STYLES: readonly ProfileNameStyleItem[] = [
  // ======================== FREE TEXTURED TYPOGRAPHY (4) ========================
  {
    id: 'classic_noir',
    widthFactor: 1.0,
    tier: 'free',
    nameAr: 'نوير كلاسيكي',
    nameEn: 'Classic Noir Ivory',
    fontTagAr: 'حبر عاجي • سيريف كلاسيكي',
    fontTagEn: 'Matte Ivory • Classic Serif',
    descAr: 'خط العناوين الكلاسيكي بحبر عاجي متدرج وظل عميق ناعم.',
    descEn: 'Crisp signature Mafia Noir ivory serif with clean obsidian relief.',
    fontFamily: "'Cinzel', 'IBM Plex Sans Arabic', Georgia, serif",
    fontWeight: 800,
    letterSpacing: '0.04em',
    scaleEm: 0.99,
    textShadow: '0 2px 6px rgba(0,0,0,0.9)',
    textureClass: 'bl-tx-classic-noir',
    textClass: '',
    ornament: 'none',
  },
  {
    id: 'urban_stencil',
    widthFactor: 1.18,
    tier: 'free',
    nameAr: 'ستنسل الأسفلت',
    nameEn: 'Urban Stencil Tag',
    fontTagAr: 'خامة أسفلت مرشوش • ستنسل',
    fontTagEn: 'Spray-Chalk Texture • Stencil',
    descAr: 'حروف ستنسل مشقوقة محشوّة بخامة الطباشير والأسفلت الخشن.',
    descEn: 'Gritty spray-chalk concrete texture clipped inside split street stencil letters.',
    fontFamily: "'Black Ops One', 'Lalezar', sans-serif",
    fontWeight: 400,
    letterSpacing: '0.05em',
    scaleEm: 0.91,
    textTransform: 'uppercase',
    textShadow: '1.5px 2px 0 #09090b, 0 0 8px rgba(255,255,255,0.16)',
    textureClass: 'bl-tx-urban-stencil',
    textClass: '-skew-x-3',
    ornament: 'stencil_reticle',
    ornamentColorClass: 'text-zinc-400/80',
  },
  {
    id: 'velvet_signature',
    widthFactor: 0.84,
    tier: 'free',
    nameAr: 'توقيع الدون المذهّب',
    nameEn: 'Scorched Signature',
    fontTagAr: 'حبر ورق ذهب • خط رقعة/توقيع',
    fontTagEn: 'Gold-Leaf Ink • Calligraphy',
    descAr: 'توقيع يدوي انسيابي بحبر الذهب المحترق اللامع وخط توقيع سفلي.',
    descEn: 'Handwritten calligraphic signature inked in shimmering scorched gold leaf.',
    fontFamily: "'Great Vibes', 'Aref Ruqaa', cursive",
    fontWeight: 700,
    letterSpacing: '0.02em',
    scaleEm: 1.0,
    textShadow: '0 2px 6px rgba(0,0,0,0.92), 0 0 10px rgba(245,158,11,0.3)',
    textureClass: 'bl-tx-velvet-signature',
    textClass: '',
    ornament: 'signature_swoosh',
    ornamentColorClass: 'from-amber-400/85 via-amber-200/70 to-transparent',
  },
  {
    id: 'smuggler_brass',
    widthFactor: 1.08,
    tier: 'free',
    nameAr: 'نحاس التهريب البحري',
    nameEn: 'Smuggler Maritime Brass',
    fontTagAr: 'خامة نحاس مصقول عتيق',
    fontTagEn: 'Brushed Bronze • Maritime',
    descAr: 'حروف بخامة النحاس البحري المصقول والمخدوش لروّاد خطوط التهريب.',
    descEn: 'Weathered vertical-brushed nautical brass texture inside bold serif letters.',
    fontFamily: "'Cinzel', 'Amiri', Georgia, serif",
    fontWeight: 800,
    letterSpacing: '0.05em',
    scaleEm: 0.99,
    textTransform: 'uppercase',
    textShadow: '0 1.5px 0 #3f1d06, 0 3px 8px rgba(0,0,0,0.92)',
    textStroke: '0.35px rgba(253,230,138,0.35)',
    textureClass: 'bl-tx-smuggler-brass',
    textClass: '',
    ornament: 'none',
  },

  // ======================== EARNED TEXTURED TYPOGRAPHY (10 — ACHIEVEMENT LINKED) ========================
  {
    id: 'ballistic_titanium',
    widthFactor: 1.12,
    tier: 'earned',
    nameAr: 'تيتانيوم باليستي',
    nameEn: 'Ballistic Titanium',
    fontTagAr: 'فولاذ مصفّح مخدوش • أيرون مان',
    fontTagEn: 'Brushed Armor Steel • Ironman',
    descAr: 'خامة تيتانيوم باليستي مخدوش بلمسة زمردية سفلية تُفتح بختم Pure Ironman.',
    descEn: 'Diagonal-brushed ballistic titanium metal texture earned via Pure Ironman.',
    fontFamily: "'Chakra Petch', 'Changa', sans-serif",
    fontWeight: 700,
    letterSpacing: '0.06em',
    scaleEm: 0.96,
    textTransform: 'uppercase',
    textShadow: '0 1.5px 0 #09090b, 0 3px 8px rgba(0,0,0,0.95), 0 0 8px rgba(52,211,153,0.32)',
    textStroke: '0.4px rgba(203,213,225,0.45)',
    textureClass: 'bl-tx-ballistic-titanium',
    textClass: '',
    ornament: 'none',
    requiredAchievementId: 'pure_ironman_seal',
  },
  {
    id: 'zurich_banknote',
    widthFactor: 0.98,
    tier: 'earned',
    nameAr: 'نقش بنك زيورخ',
    nameEn: 'Zurich Banknote',
    fontTagAr: 'تخريم أوراق نقدية سويسرية',
    fontTagEn: 'Guilloche Crosshatch • Serif',
    descAr: 'نقش أمان متقاطع بأسلوب الأوراق النقدية السويسرية داخل حروف مائلة فاخرة.',
    descEn: 'Fine diagonal Swiss banknote guilloche crosshatch texture inside italic serif letters.',
    fontFamily: "'Playfair Display', 'Amiri', Georgia, serif",
    fontWeight: 900,
    fontStyle: 'italic',
    letterSpacing: '0.04em',
    scaleEm: 0.97,
    textShadow: '0 2px 5px rgba(0,0,0,0.92), 0 0 8px rgba(212,198,152,0.22)',
    textStroke: '0.35px rgba(245,245,220,0.35)',
    textureClass: 'bl-tx-zurich-banknote',
    textClass: '',
    ornament: 'editorial_dashes',
    ornamentColorClass: 'text-amber-200/75',
    requiredAchievementId: 'zurich_fortress',
  },
  {
    id: 'fbi_wiretap',
    widthFactor: 1.24,
    tier: 'earned',
    nameAr: 'تنصّت الفيدرالي المشفّر',
    nameEn: 'Encrypted FBI Wiretap',
    fontTagAr: 'خطوط مسح استخباراتية متوهجة',
    fontTagEn: 'CRT Scanline Wave • Sci-Fi',
    descAr: 'خامة شاشة تنصّت صوتي مشفّرة بخطوط مسح CRT متوهّجة لعملاء الفيدرالي.',
    descEn: 'Glowing emerald-cyan oscilloscope CRT scanline texture earned via FBI Mole.',
    fontFamily: "'Audiowide', 'Changa', sans-serif",
    fontWeight: 700,
    letterSpacing: '0.05em',
    scaleEm: 0.93,
    textTransform: 'uppercase',
    textShadow: '0 0 9px rgba(45,212,191,0.7), 0 2px 5px rgba(0,0,0,0.95)',
    textureClass: 'bl-tx-fbi-wiretap',
    textClass: '',
    ornament: 'hud_chevrons',
    ornamentColorClass: 'text-teal-400/90',
    requiredAchievementId: 'fbi_mole_master',
  },
  {
    id: 'sniper_thermal',
    widthFactor: 0.96,
    tier: 'earned',
    nameAr: 'بصمة القنّاص الحرارية',
    nameEn: 'Sniper Thermal Scope',
    fontTagAr: 'طيف حراري ليلي + مسح ليزري',
    fontTagEn: 'Infrared Thermal Scan • Ops',
    descAr: 'خامة طيف رؤية ليلية حراري متدرج من الأخضر إلى القرمزي الساخن.',
    descEn: 'Night-vision infrared heat-signature scanline texture for Sniper Overwatch bosses.',
    fontFamily: "'Rajdhani', 'Changa', sans-serif",
    fontWeight: 700,
    letterSpacing: '0.06em',
    scaleEm: 0.96,
    textTransform: 'uppercase',
    textShadow: '0 0 8px rgba(52,211,153,0.45), 0 2px 5px rgba(0,0,0,0.95)',
    textureClass: 'bl-tx-sniper-thermal',
    textClass: '',
    ornament: 'none',
    requiredAchievementId: 'sniper_overwatch',
  },
  {
    id: 'godfather_commission',
    widthFactor: 1.28,
    tier: 'earned',
    nameAr: 'عرش العرّاب الملكي',
    nameEn: 'Godfather Commission',
    fontTagAr: 'مخمل قرمزي + حواف ذهب 24K',
    fontTagEn: 'Crimson Velvet & Gold Relief',
    descAr: 'حروف رومانية مزخرفة تمزج المخمل القرمزي بحواف الذهب الملكي للعرّاب المنتخب.',
    descEn: 'Ornate Roman letters fusing royal crimson velvet with hammered 24K gold bevels.',
    fontFamily: "'Cinzel Decorative', 'Amiri', Georgia, serif",
    fontWeight: 900,
    letterSpacing: '0.05em',
    scaleEm: 0.93,
    textTransform: 'uppercase',
    textShadow: '0 1.5px 0 #5c1018, 0 3px 0 #260508, 0 5px 10px rgba(0,0,0,0.95)',
    textStroke: '0.45px rgba(251,191,36,0.55)',
    textureClass: 'bl-tx-godfather-commission',
    textClass: '',
    ornament: 'imperial_rules',
    ornamentColorClass: 'from-transparent via-amber-400/90 to-transparent',
    requiredAchievementId: 'godfather_chair',
  },
  {
    id: 'blood_moon_eclipse',
    widthFactor: 1.08,
    tier: 'earned',
    nameAr: 'كسوف القمر الدموي',
    nameEn: 'Blood Moon Eclipse',
    fontTagAr: 'قلب أسود محاط بلهب قرمزي',
    fontTagEn: 'Eclipsed Core • Solar Corona',
    descAr: 'حروف بقلب أسود قاتم تحيطه هالة كسوف قرمزي مشتعلة لأصحاب قمة السمعة.',
    descEn: 'Dark eclipsed obsidian letters rimmed with blazing crimson solar-corona fire.',
    fontFamily: "'Cinzel', 'Gulzar', Georgia, serif",
    fontWeight: 800,
    letterSpacing: '0.05em',
    scaleEm: 0.99,
    textTransform: 'uppercase',
    textShadow: '0 0 10px rgba(239,68,68,0.85), 0 0 18px rgba(185,28,28,0.45), 0 2px 4px rgba(0,0,0,0.98)',
    textStroke: '0.7px rgba(248,113,113,0.85)',
    textureClass: 'bl-tx-blood-moon',
    textClass: '',
    ornament: 'none',
    requiredAchievementId: 'apex_alignment',
  },
  {
    id: 'monte_carlo_casino',
    widthFactor: 1.1,
    tier: 'earned',
    nameAr: 'كازينو مونت كارلو',
    nameEn: 'Monte Carlo Casino',
    fontTagAr: 'جوخ زمردي معرّق بالذهب',
    fontTagEn: 'Emerald Baize • Gold Veins',
    descAr: 'خامة جوخ كازينو زمردي معرّقة بخيوط الذهب الخالص لأباطرة المليار.',
    descEn: 'Luxury emerald velvet texture inlaid with diagonal 24K casino gold veins.',
    fontFamily: "'Playfair Display', 'Amiri', Georgia, serif",
    fontWeight: 900,
    letterSpacing: '0.05em',
    scaleEm: 0.97,
    textTransform: 'uppercase',
    textShadow: '0 2px 0 #052e16, 0 4px 10px rgba(0,0,0,0.92), 0 0 8px rgba(245,185,66,0.28)',
    textStroke: '0.35px rgba(251,191,36,0.5)',
    textureClass: 'bl-tx-monte-carlo',
    textClass: '',
    ornament: 'none',
    requiredAchievementId: 'billionaire_don',
  },
  {
    id: 'midnight_gatsby',
    widthFactor: 1.42,
    tier: 'earned',
    nameAr: 'آرت ديكو غاتسبي 1925',
    nameEn: 'Midnight Gatsby Deco',
    fontTagAr: 'خطوط ذهبية وأونيكس 1920',
    fontTagEn: '1920s Gold & Onyx Stripes',
    descAr: 'حروف آرت ديكو مخطّطة بشرائط الذهب الشمبانيا والأونيكس الأسود لملوك الاحتكار.',
    descEn: 'Roaring-20s multi-stripe Art Deco lettering filled with diagonal gold & onyx bands.',
    fontFamily: "'Monoton', 'Rakkas', sans-serif",
    fontWeight: 400,
    letterSpacing: '0.04em',
    textTransform: 'uppercase',
    scaleEm: 0.86,
    textShadow: '0 2px 0 #1c1406, 0 0 10px rgba(245,185,66,0.4)',
    textureClass: 'bl-tx-midnight-gatsby',
    textClass: '',
    ornament: 'deco_brackets',
    ornamentColorClass: 'text-amber-400/90',
    requiredAchievementId: 'city_monopolist',
  },
  {
    id: 'emerald_viper',
    widthFactor: 1.26,
    tier: 'earned',
    nameAr: 'حراشف أفعى الزمرد',
    nameEn: 'Emerald Viper Scale',
    fontTagAr: 'خامة حراشف أفعى سامّة',
    fontTagEn: 'Serpent Scales • Venom Ink',
    descAr: 'خامة حراشف أفعى متشابكة تتوهّج بسم الزمرد الليموني لكيميائي النقاء الفائق.',
    descEn: 'Interlocking dark carbon & venomous neon-lime serpent scales inside the letters.',
    fontFamily: "'Orbitron', 'Changa', sans-serif",
    fontWeight: 800,
    letterSpacing: '0.05em',
    scaleEm: 0.92,
    textTransform: 'uppercase',
    textShadow: '0 0 9px rgba(74,222,128,0.6), 0 2px 5px rgba(0,0,0,0.95)',
    textStroke: '0.4px rgba(134,239,172,0.45)',
    textureClass: 'bl-tx-emerald-viper',
    textClass: '',
    ornament: 'brutalist_diamonds',
    ornamentColorClass: 'text-emerald-400/90',
    requiredAchievementId: 'pure_chemist',
  },
  {
    id: 'solid_gold_bullion',
    widthFactor: 1.36,
    tier: 'earned',
    nameAr: 'سبائك الذهب 999.9',
    nameEn: 'Solid Gold Bullion',
    fontTagAr: 'ذهب مصبوب 3D بلمعة متحركة',
    fontTagEn: '3D Cast Gold • Mirror Gleam',
    descAr: 'حروف مجسّمة 3D مصبوبة بلمعة سبائك الذهب 999.9 المتحركة لأسياد رتبة R10.',
    descEn: 'Cast 3D extruded 999.9 mirror-polished gold bullion letters for R10 Sovereigns.',
    fontFamily: "'Bungee Shade', 'Reem Kufi', sans-serif",
    fontWeight: 700,
    letterSpacing: '0.03em',
    scaleEm: 0.81,
    textTransform: 'uppercase',
    textShadow: '1px 1px 0 #92400e, 2px 2px 0 #78350f, 3px 3px 0 #451a03, 0 5px 12px rgba(0,0,0,0.95)',
    textureClass: 'bl-tx-gold-bullion',
    textClass: '',
    ornament: 'none',
    requiredAchievementId: 'shadow_sovereign_r10',
  },

  // ======================== PREMIUM TEXTURED TYPOGRAPHY (10 — AAA STORE & ADMIN) ========================
  {
    id: 'antique_gold_wax',
    widthFactor: 1.28,
    tier: 'premium',
    nameAr: 'ذهب عتيق ولمسة شمع قرمزي',
    nameEn: 'Antique Gold & Crimson Wax',
    fontTagAr: 'ذهب 24K مطروق + انعكاس قرمزي',
    fontTagEn: 'Hammered 24K • Wax Glint',
    descAr: 'حروف ذهب 24 قيراط مطروق بلمعة متحركة وانعكاس شمع مافيا قرمزي عميق.',
    descEn: 'Hammered 24K antique gold bullion texture with crimson wax reflection & 3D chisel.',
    fontFamily: "'Cinzel Decorative', 'Amiri', Georgia, serif",
    fontWeight: 900,
    letterSpacing: '0.05em',
    scaleEm: 0.93,
    textTransform: 'uppercase',
    textShadow: '0 1.5px 0 #78350f, 0 3px 0 #2b1404, 0 5px 12px rgba(0,0,0,0.96)',
    textStroke: '0.4px rgba(254,243,199,0.45)',
    textureClass: 'bl-tx-antique-gold',
    textClass: '',
    ornament: 'gothic',
    ornamentColorClass: 'text-amber-400/90',
    skuId: 'bl_name_antique_gold_wax',
    priceLabel: '$2.99',
  },
  {
    id: 'shattered_glass_chrome',
    widthFactor: 1.3,
    tier: 'premium',
    nameAr: 'زجاج الرصاص وشعاع الليزر',
    nameEn: 'Shattered Glass Laser',
    fontTagAr: 'كروم زجاج متشظّي + قطع ليزر أحمر',
    fontTagEn: 'Fractured Chrome • Red Laser',
    descAr: 'خامة زجاج مصفّح متشظّي يقطع حروف الاسم عبرها شعاع تصويب ليزر أحمر حاد.',
    descEn: 'Fractured bulletproof chrome glass texture sliced diagonally by a red laser beam.',
    fontFamily: "'Syne', 'Changa', sans-serif",
    fontWeight: 800,
    letterSpacing: '0.05em',
    scaleEm: 0.93,
    textTransform: 'uppercase',
    textShadow: '0 2px 0 #1e293b, 0 4px 10px rgba(0,0,0,0.96), 0 0 10px rgba(244,63,94,0.45)',
    textStroke: '0.45px rgba(226,232,240,0.55)',
    textureClass: 'bl-tx-shattered-glass',
    textClass: '',
    ornament: 'none',
    skuId: 'bl_name_shattered_glass_chrome',
    priceLabel: '$2.99',
  },
  {
    id: 'volcanic_obsidian',
    widthFactor: 1.65,
    tier: 'premium',
    nameAr: 'جمر الأوبسيديان البركاني',
    nameEn: 'Volcanic Obsidian Ember',
    fontTagAr: 'صخر متشقق + حمم منصهرة نابضة',
    fontTagEn: 'Charred Rock • Molten Magma',
    descAr: 'حروف صخر بركاني داكن تتشقّق من داخلها بحمم وجمر متوهّج نابض بالحياة.',
    descEn: 'Charred volcanic obsidian texture cracked open with animated molten embers.',
    fontFamily: "'Nosifer', 'Gulzar', cursive",
    fontWeight: 700,
    letterSpacing: '0.02em',
    scaleEm: 0.78,
    textShadow: '0 0 10px rgba(249,115,22,0.8), 0 2px 0 #431407, 0 4px 12px rgba(220,38,38,0.65)',
    textStroke: '0.4px rgba(251,146,60,0.55)',
    textureClass: 'bl-tx-volcanic',
    textClass: '',
    ornament: 'none',
    skuId: 'bl_name_volcanic_obsidian',
    priceLabel: '$2.99',
  },
  {
    id: 'wet_alley_neon',
    widthFactor: 1.24,
    tier: 'premium',
    nameAr: 'نيون الزقاق المبتل',
    nameEn: 'Wet Alley Neon',
    fontTagAr: 'أنابيب نيون قرمزي وسيان نابض',
    fontTagEn: 'Dual Neon Glass • Flicker',
    descAr: 'حروف نيون زجاجية مزدوجة القرمزي والسيان بوميض أزقّة الجريمة الليلية.',
    descEn: 'Electric dual crimson-to-cyan neon tube letters with authentic night-alley flicker.',
    fontFamily: "'Audiowide', 'Changa', sans-serif",
    fontWeight: 700,
    letterSpacing: '0.05em',
    scaleEm: 0.93,
    textTransform: 'uppercase',
    textShadow: '-1.5px 0 9px rgba(244,63,94,0.9), 1.5px 0 9px rgba(34,211,238,0.88), 0 0 14px rgba(244,63,94,0.45)',
    textStroke: '0.45px rgba(255,255,255,0.45)',
    textureClass: 'bl-tx-wet-neon',
    textClass: '',
    ornament: 'cyber_slash',
    ornamentColorClass: 'text-rose-400',
    skuId: 'bl_name_wet_alley_neon',
    priceLabel: '$2.99',
  },
  {
    id: 'classified_dossier',
    widthFactor: 1.18,
    tier: 'premium',
    nameAr: 'ختم الملف السري (FBI)',
    nameEn: 'Classified Dossier Ink',
    fontTagAr: 'ورق قضية + خطوط حبر سري أحمر',
    fontTagEn: 'Stamped Dossier • Red Ink',
    descAr: 'حروف أرشيف جنائي متآكلة تقطعها خطوط ختم الحبر الأحمر السري.',
    descEn: 'Weathered federal case-file stencil letters streaked with crimson classified ink.',
    fontFamily: "'Black Ops One', 'Lalezar', sans-serif",
    fontWeight: 400,
    letterSpacing: '0.05em',
    scaleEm: 0.91,
    textTransform: 'uppercase',
    textShadow: '1.5px 1.5px 0 #1c1917, 0 3px 8px rgba(0,0,0,0.95)',
    textureClass: 'bl-tx-dossier',
    textClass: '',
    ornament: 'stencil_reticle',
    ornamentColorClass: 'text-rose-500/90',
    skuId: 'bl_name_classified_dossier',
    priceLabel: '$2.49',
  },
  {
    id: 'venetian_baroque_gothic',
    widthFactor: 0.96,
    tier: 'premium',
    nameAr: 'باروك البندقية القوطي',
    nameEn: 'Venetian Baroque Gothic',
    fontTagAr: 'فضة معرّقة بياقوت دموي • قوطي',
    fontTagEn: 'Silver & Ruby Marbled Gothic',
    descAr: 'خط قوطي عريق بخامة الفضة السائلة المعرّقة بالياقوت الدموي الفينيسي.',
    descEn: 'Ornate Old-English blackletter script marbled in liquid silver & Venetian ruby.',
    fontFamily: "'UnifrakturMaguntia', 'Gulzar', Georgia, serif",
    fontWeight: 700,
    letterSpacing: '0.02em',
    scaleEm: 1.0,
    textShadow: '0 2px 0 #4c0519, 0 4px 10px rgba(0,0,0,0.95), 0 0 10px rgba(244,63,94,0.45)',
    textStroke: '0.4px rgba(254,205,211,0.45)',
    textureClass: 'bl-tx-baroque',
    textClass: '',
    ornament: 'gothic',
    ornamentColorClass: 'text-rose-400/90',
    skuId: 'bl_name_venetian_baroque_gothic',
    priceLabel: '$2.99',
  },
  {
    id: 'liquid_chrome_siren',
    widthFactor: 1.26,
    tier: 'premium',
    nameAr: 'كروم سائل وسارينة مطاردة',
    nameEn: 'Liquid Chrome Siren',
    fontTagAr: 'فولاذ مرآة + وميض شرطة متحرك',
    fontTagEn: 'Mirror Chrome • Siren Sweep',
    descAr: 'حروف فولاذ كروم شديد اللمعان تنساب عبرها انعكاسات سارينة المطاردة الحمراء والزرقاء.',
    descEn: 'Hyper-reflective liquid chrome letters swept by animated red & blue police sirens.',
    fontFamily: "'Orbitron', 'Changa', sans-serif",
    fontWeight: 800,
    letterSpacing: '0.05em',
    scaleEm: 0.92,
    textTransform: 'uppercase',
    textShadow: '-1.5px 0 8px rgba(239,68,68,0.65), 1.5px 0 8px rgba(56,189,248,0.7), 0 2px 6px rgba(0,0,0,0.96)',
    textStroke: '0.4px rgba(255,255,255,0.4)',
    textureClass: 'bl-tx-liquid-chrome',
    textClass: '',
    ornament: 'none',
    skuId: 'bl_name_liquid_chrome_siren',
    priceLabel: '$2.99',
  },
  {
    id: 'film_noir_blinds',
    widthFactor: 1.1,
    tier: 'premium',
    nameAr: 'ظلال سينما النوار',
    nameEn: 'Film Noir Blinds',
    fontTagAr: 'أشعة وظلال ستائر الأربعينات',
    fontTagEn: 'Venetian Blind Shadow Cuts',
    descAr: 'حروف سينما نوار عاجية مقطّعة قطريًا بأشعة وظلال ستائر مكاتب التحقيق.',
    descEn: '1940s cinema ivory serif letters sliced diagonally by Venetian blind shadows.',
    fontFamily: "'Cinzel', 'Amiri', Georgia, serif",
    fontWeight: 800,
    letterSpacing: '0.06em',
    scaleEm: 0.99,
    textTransform: 'uppercase',
    textShadow: '0 3px 10px rgba(0,0,0,0.98), 0 0 6px rgba(255,255,255,0.18)',
    textStroke: '0.35px rgba(244,244,245,0.35)',
    textureClass: 'bl-tx-noir-blinds',
    textClass: '',
    ornament: 'editorial_dashes',
    ornamentColorClass: 'text-zinc-300/75',
    skuId: 'bl_name_film_noir_blinds',
    priceLabel: '$2.49',
  },
  {
    id: 'faceted_black_diamond',
    widthFactor: 1.3,
    tier: 'premium',
    nameAr: 'الألماس الأسود المصقول',
    nameEn: 'Faceted Black Diamond',
    fontTagAr: 'كريستال أوبسيديان وبريق بلاتيني',
    fontTagEn: 'Obsidian Crystal • Platinum',
    descAr: 'حروف بأوجه الألماس الأسود المصقول تلمع ببريق بلاتيني وثلجي متحرك.',
    descEn: 'Faceted obsidian black-diamond crystal reflections gliding through bold wide letters.',
    fontFamily: "'Syne', 'Reem Kufi', sans-serif",
    fontWeight: 800,
    letterSpacing: '0.05em',
    scaleEm: 0.93,
    textTransform: 'uppercase',
    textShadow: '0 0 10px rgba(186,230,253,0.52), 0 2px 6px rgba(0,0,0,0.98)',
    textStroke: '0.55px rgba(224,242,254,0.68)',
    textureClass: 'bl-tx-black-diamond',
    textClass: '',
    ornament: 'brutalist_diamonds',
    ornamentColorClass: 'text-sky-200/90',
    skuId: 'bl_name_faceted_black_diamond',
    priceLabel: '$2.99',
  },
  {
    id: 'cyber_noir_circuits',
    widthFactor: 1.12,
    tier: 'premium',
    nameAr: 'دوائر السايبر نوار',
    nameEn: 'Cyber-Noir Micro-Circuits',
    fontTagAr: 'شبكة دوائر ذهبية وسيان داخل الحروف',
    fontTagEn: 'Gold & Cyan Circuit Matrix',
    descAr: 'شبكة دوائر إلكترونية دقيقة بالذهب والسيان مدمجة مباشرة داخل حروف الاسم.',
    descEn: 'Fine glowing gold-and-cyan micro-circuit matrix texture etched inside every letter.',
    fontFamily: "'Chakra Petch', 'Changa', sans-serif",
    fontWeight: 700,
    letterSpacing: '0.06em',
    scaleEm: 0.96,
    textTransform: 'uppercase',
    textShadow: '0 0 8px rgba(34,211,238,0.6), 0 2px 5px rgba(0,0,0,0.96)',
    textStroke: '0.4px rgba(103,232,249,0.5)',
    textureClass: 'bl-tx-cyber-circuit',
    textClass: '',
    ornament: 'hud_chevrons',
    ornamentColorClass: 'text-amber-400/90',
    skuId: 'bl_name_cyber_noir_circuits',
    priceLabel: '$2.99',
  },
];

export const LEGACY_NAME_STYLE_ALIASES: Record<string, string> = {
  // v3.8.1 aliases
  liquid_gold: 'antique_gold_wax',
  crimson_bloodline: 'volcanic_obsidian',
  synthwave_neon: 'wet_alley_neon',
  hologram_prism: 'faceted_black_diamond',
  emerald_cartel: 'emerald_viper',
  molten_ember: 'volcanic_obsidian',
  diamond_ice: 'faceted_black_diamond',
  royal_velvet: 'godfather_commission',
  obsidian_chrome: 'liquid_chrome_siren',
  godfather_engraving: 'antique_gold_wax',
  venom_viper: 'emerald_viper',
  midnight_eclipse: 'blood_moon_eclipse',
  // v3.8.2 / v3.8.3 aliases
  godfather_gothic: 'venetian_baroque_gothic',
  imperial_roman: 'antique_gold_wax',
  art_deco_marquee: 'midnight_gatsby',
  cartel_stencil: 'classified_dossier',
  bullion_3d: 'solid_gold_bullion',
  cyber_chrome: 'cyber_noir_circuits',
  crimson_drip: 'volcanic_obsidian',
  street_tag: 'urban_stencil',
  zurich_editorial: 'zurich_banknote',
  syndicate_wide: 'faceted_black_diamond',
  tactical_hud: 'sniper_thermal',
};

export const NAME_STYLE_MAP: Record<string, ProfileNameStyleItem> = Object.fromEntries(
  PROFILE_NAME_STYLES.map((n) => [n.id, n])
);

export function isNameStyleUnlocked(
  style: ProfileNameStyleItem,
  unlockedAchievementIds: Record<string, unknown>,
  entitlements: readonly string[]
): boolean {
  if (style.tier === 'free') return true;
  if (hasAdminAccess(entitlements)) return true;
  if (style.tier === 'earned') {
    return Boolean(style.requiredAchievementId && unlockedAchievementIds[style.requiredAchievementId]);
  }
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

/**
 * Computes a single unified base font size (in px) across all provided Character Name Styles
 * by picking the SMALLEST required size so every design renders at an identical visual scale.
 */
export function computeUnifiedNameFontPx(
  name: string,
  styles: readonly ProfileNameStyleItem[],
  maxFontPx: number,
  minFontPx: number,
  boxWidthPx: number,
  compact: boolean = false
): number {
  if (!styles.length) return maxFontPx;
  let smallest = maxFontPx;
  for (const st of styles) {
    const opticalScale = st.scaleEm ?? 1;
    const styleFitted = computeAutoFitFontPx(
      name,
      st,
      maxFontPx * opticalScale,
      minFontPx * opticalScale,
      boxWidthPx,
      compact
    );
    const normalizedBase =
      opticalScale > 0 ? Math.round((styleFitted / opticalScale) * 10) / 10 : styleFitted;
    const clampedBase = Math.max(minFontPx, Math.min(maxFontPx, normalizedBase));
    if (clampedBase < smallest) smallest = clampedBase;
  }
  return Math.round(smallest * 10) / 10;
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
): Array<{ kind: 'avatar' | 'title' | 'frame' | 'badge' | 'nameplate'; labelAr: string; labelEn: string }> {
  const rewards: Array<{ kind: 'avatar' | 'title' | 'frame' | 'badge' | 'nameplate'; labelAr: string; labelEn: string }> = [];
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
  for (const np of PROFILE_NAME_STYLES) {
    if (np.requiredAchievementId === achId) {
      rewards.push({
        kind: 'nameplate',
        labelAr: `تصميم اسم: ${np.nameAr}`,
        labelEn: `Name Style: ${np.nameEn}`,
      });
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

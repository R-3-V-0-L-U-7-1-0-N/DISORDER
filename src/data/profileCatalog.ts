export type CosmeticTier = 'free' | 'earned' | 'premium';
export type AvatarCategory = 'noir' | 'predators' | 'wealth' | 'personas' | 'relics' | 'vault';
export type AchievementCategory = 'economy' | 'law' | 'mafia' | 'ironman';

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

export interface ProfileAchievementDef {
  id: string;
  category: AchievementCategory;
  xpReward: number;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  platformKey: string;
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

export const PROFILE_ACHIEVEMENTS: readonly ProfileAchievementDef[] = [
  {
    id: 'debt_free',
    category: 'economy',
    xpReward: 150,
    titleAr: 'حرّ بلا ديون',
    titleEn: 'Debt-Free Operator',
    descAr: 'سدّد دين البداية بالكامل ($0 دين) في جولة حقيقية.',
    descEn: 'Clear your starting debt completely ($0 debt) in a live run.',
    platformKey: 'ACH_DEBT_FREE',
  },
  {
    id: 'first_million',
    category: 'economy',
    xpReward: 300,
    titleAr: 'المليون الأول',
    titleEn: 'First Millionaire',
    descAr: 'بلوغ صافي ثروة $1,000,000 أو أكثر في جولة نظيفة.',
    descEn: 'Reach $1,000,000+ Net Worth in a non-sandbox campaign.',
    platformKey: 'ACH_FIRST_MILLION',
  },
  {
    id: 'billionaire_don',
    category: 'economy',
    xpReward: 750,
    titleAr: 'إمبراطورية المائة مليون',
    titleEn: 'Centimillion Empire',
    descAr: 'بلوغ صافي ثروة $100,000,000 في جولة واحدة.',
    descEn: 'Reach $100,000,000+ Net Worth in a single campaign.',
    platformKey: 'ACH_HUNDRED_MILLION',
  },
  {
    id: 'industrial_baron',
    category: 'economy',
    xpReward: 250,
    titleAr: 'بارون الصناعة',
    titleEn: 'Industrial Baron',
    descAr: 'امتلاك وتشغيل منشأتين إنتاجيتين أو أكثر معًا.',
    descEn: 'Own and operate 2 or more production facilities simultaneously.',
    platformKey: 'ACH_INDUSTRIAL_BARON',
  },
  {
    id: 'clean_launderer',
    category: 'economy',
    xpReward: 300,
    titleAr: 'ملك الواجهات النظيفة',
    titleEn: 'Laundromat King',
    descAr: 'جمع $500,000+ بين الكاش النظيف والبنك والأوفشور.',
    descEn: 'Hold $500,000+ combined across Clean Cash, Checking & Offshore.',
    platformKey: 'ACH_CLEAN_LAUNDERER',
  },
  {
    id: 'ghost_operator',
    category: 'law',
    xpReward: 350,
    titleAr: 'الشبح غير المرئي',
    titleEn: 'The Unidentified Ghost',
    descAr: 'الوصول لرتبة R4 (مهرب) فأعلى بدون أي سجل اعتقال.',
    descEn: 'Reach Syndicate Rank 4+ with zero arrests on record.',
    platformKey: 'ACH_GHOST_OPERATOR',
  },
  {
    id: 'offshore_shield',
    category: 'law',
    xpReward: 250,
    titleAr: 'درع زيورخ المحصّن',
    titleEn: 'Zurich Vault Shield',
    descAr: 'تأمين $50,000+ داخل خزنة الأوفشور المحمية 100% من الـ FBI.',
    descEn: 'Secure $50,000+ inside your FBI-proof Zurich Offshore Vault.',
    platformKey: 'ACH_OFFSHORE_SHIELD',
  },
  {
    id: 'godfather_chair',
    category: 'mafia',
    xpReward: 500,
    titleAr: 'عرّاب المجلس',
    titleEn: 'Elected Godfather',
    descAr: 'الفوز بانتخابات مجلس العرّاب وتولّي رئاسة المفوضية.',
    descEn: 'Win a Godfather Council Election and take the Commission chair.',
    platformKey: 'ACH_GODFATHER_CHAIR',
  },
  {
    id: 'cartel_boss_rank',
    category: 'mafia',
    xpReward: 550,
    titleAr: 'زعيم الكارتيل (R7)',
    titleEn: 'Cartel Boss (Rank 7)',
    descAr: 'بلوغ رتبة R7 Cartel Boss في جولة نظيفة.',
    descEn: 'Achieve Syndicate Rank 7: Cartel Boss in a clean run.',
    platformKey: 'ACH_CARTEL_BOSS',
  },
  {
    id: 'academy_graduate',
    category: 'mafia',
    xpReward: 200,
    titleAr: 'خريج الأكاديمية (5/5)',
    titleEn: 'Command Academy Graduate',
    descAr: 'إتمام جميع الفصول الخمسة في أكاديمية التدريب التفاعلي.',
    descEn: 'Complete all 5 chapters of the Interactive Command Academy.',
    platformKey: 'ACH_ACADEMY_GRADUATE',
  },
  {
    id: 'campaign_victor',
    category: 'ironman',
    xpReward: 450,
    titleAr: 'إمبراطورية مكتملة',
    titleEn: 'Campaign Victor',
    descAr: 'إنهاء جولة كاملة بنجاح (Victory) دون الإفلاس أو السجن.',
    descEn: 'Complete a full campaign victory without bankruptcy or conviction.',
    platformKey: 'ACH_CAMPAIGN_VICTOR',
  },
  {
    id: 'pure_ironman_seal',
    category: 'ironman',
    xpReward: 800,
    titleAr: 'ختم الأيرون مان الصافي',
    titleEn: 'Pure Ironman Certified',
    descAr: 'تحقيق النصر أو تجاوز 90 يومًا بدون Sandbox وبدون أي Rewind.',
    descEn: 'Achieve Victory or surpass Day 90 with zero Sandbox and zero Rewind.',
    platformKey: 'ACH_PURE_IRONMAN',
  },
  {
    id: 'cartel_war_victor',
    category: 'mafia',
    xpReward: 600,
    titleAr: 'سيد حرب الكارتيلات',
    titleEn: 'Last Don Standing',
    descAr: 'الفوز بجولة في نمط حرب الكارتيلات (Cartel War) وإسقاط جميع الدونات.',
    descEn: 'Win a Cartel War campaign and eliminate every rival Don.',
    platformKey: 'ACH_CARTEL_WAR_VICTOR',
  },
  {
    id: 'city_monopolist',
    category: 'economy',
    xpReward: 400,
    titleAr: 'محتكر المدينة',
    titleEn: 'City Monopolist',
    descAr: 'تحقيق احتكار سوقي (75%+ حصة) لسلعة في أي مدينة عالمية.',
    descEn: 'Establish a 75%+ market monopoly on any commodity in a city.',
    platformKey: 'ACH_CITY_MONOPOLIST',
  },
  {
    id: 'bulk_magnate',
    category: 'economy',
    xpReward: 350,
    titleAr: 'قطب حاويات الكارتيل',
    titleEn: 'Cartel Bulk Magnate',
    descAr: 'إتمام 5 عقود شحن حاويات أو أكثر في بورصة Cartel Bulk خلال جولة واحدة.',
    descEn: 'Complete 5 or more Cartel Bulk container contracts in a single run.',
    platformKey: 'ACH_BULK_MAGNATE',
  },
  {
    id: 'fbi_mole_master',
    category: 'law',
    xpReward: 450,
    titleAr: 'زرع العميل الفيدرالي',
    titleEn: 'Inside the Bureau',
    descAr: 'تجنيد عميل مخترَق (Compromised Mole) داخل الـ FBI أو الإنتربول.',
    descEn: 'Plant a Compromised Mole inside the FBI or Interpol.',
    platformKey: 'ACH_FBI_MOLE_MASTER',
  },
  {
    id: 'apex_alignment',
    category: 'mafia',
    xpReward: 450,
    titleAr: 'أسطورة العالم السفلي',
    titleEn: 'Underworld Apex',
    descAr: 'بلوغ قمة أحد مساري السمعة: «المُرعِب (The Infamous)» أو «الذي لا يُمس (The Untouchable)».',
    descEn: 'Reach the apex of either standing path: The Infamous or The Untouchable.',
    platformKey: 'ACH_APEX_ALIGNMENT',
  },
  {
    id: 'shadow_sovereign_r10',
    category: 'ironman',
    xpReward: 900,
    titleAr: 'سيّد الظل (R10)',
    titleEn: 'Shadow Sovereign (R10)',
    descAr: 'بلوغ أعلى رتبة في النقابة (R10 Shadow Sovereign) أو الفوز على صعوبة Legendary.',
    descEn: 'Reach max Syndicate Rank 10 (Shadow Sovereign) or win a Legendary campaign.',
    platformKey: 'ACH_SHADOW_SOVEREIGN',
  },
];

export const AVATAR_MAP: Record<string, ProfileAvatarItem> = Object.fromEntries(
  PROFILE_AVATARS.map((a) => [a.id, a])
);

export const TITLE_MAP: Record<string, ProfileTitleItem> = Object.fromEntries(
  PROFILE_TITLES.map((t) => [t.id, t])
);

export const FRAME_MAP: Record<string, ProfileFrameItem> = Object.fromEntries(
  PROFILE_FRAMES.map((f) => [f.id, f])
);

export const ACHIEVEMENT_MAP: Record<string, ProfileAchievementDef> = Object.fromEntries(
  PROFILE_ACHIEVEMENTS.map((a) => [a.id, a])
);

export function getAchievementCosmeticRewards(
  achId: string
): Array<{ kind: 'avatar' | 'title' | 'frame'; labelAr: string; labelEn: string }> {
  const rewards: Array<{ kind: 'avatar' | 'title' | 'frame'; labelAr: string; labelEn: string }> = [];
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
  return rewards;
}

export function isCosmeticUnlocked(
  item: { tier: CosmeticTier; requiredAchievementId?: string; skuId?: string },
  unlockedAchievementIds: Record<string, unknown>,
  entitlements: readonly string[]
): boolean {
  if (item.tier === 'free') return true;
  if (item.tier === 'earned') {
    return Boolean(item.requiredAchievementId && unlockedAchievementIds[item.requiredAchievementId]);
  }
  return Boolean(item.skuId && entitlements.includes(item.skuId));
}

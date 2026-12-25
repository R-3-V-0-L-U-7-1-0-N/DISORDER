export type StoreTabId = 'daily' | 'vip' | 'consumables' | 'cosmetics';
export type StoreCurrency = 'coins' | 'diamonds';

export const STORE_SKUS = {
  removeAds: 'disorder_remove_ads',
  sandboxPro: 'disorder_sandbox_pro',
  founderPack: 'disorder_founder_pack',
  diamonds50: 'disorder_diamonds_50',
  diamonds160: 'disorder_diamonds_160',
  diamonds280: 'disorder_diamonds_280',
  diamonds600: 'disorder_diamonds_600',
  diamonds1250: 'disorder_diamonds_1250',
  diamonds3300: 'disorder_diamonds_3300',
} as const;

export type PlayStoreSkuId = (typeof STORE_SKUS)[keyof typeof STORE_SKUS];

export interface PermanentIapOffer {
  skuId: PlayStoreSkuId;
  priceUsd: string;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  bulletsAr: string[];
  bulletsEn: string[];
  bonusDiamonds?: number;
  featured?: boolean;
  badgeAr?: string;
  badgeEn?: string;
}

export interface DiamondPackOffer {
  skuId: PlayStoreSkuId;
  diamonds: number;
  priceUsd: string;
  bonusLabel?: string;
  popular?: boolean;
  whale?: boolean;
}

export interface DiamondToCoinExchangeOffer {
  id: 'ex_25' | 'ex_100' | 'ex_300';
  diamondsCost: number;
  coinsGrant: number;
  bonusTag?: string;
}

export type ConsumableOfferId =
  | 'rewind_1'
  | 'rewind_5'
  | 'rewind_15'
  | 'ad_skip_5'
  | 'ad_skip_15'
  | 'auto_logistics_run'
  | 'second_chance_1'
  | 'double_run_1'
  | 'username_rename_1'
  | 'extra_save_slot';

export interface ConsumableOffer {
  id: ConsumableOfferId;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  coinsCost?: number;
  diamondsCost?: number;
  allowRewardedAd?: boolean;
  adNoteAr?: string;
  adNoteEn?: string;
  quantity: number;
  badgeAr?: string;
  badgeEn?: string;
}

export interface CosmeticPriceSpec {
  tierNameAr: string;
  tierNameEn: string;
  diamondsCost: number;
  coinsCost?: number;
  allowAdTrial24h: boolean;
}

export const DAILY_REWARD_CONFIG = {
  /** Strict free Diamond ceiling: max 5 (ad) + 5 (contract) = 10 Diamonds/day */
  dailyDiamondAdReward: 5,
  dailyDiamondAdMaxPerDay: 1,
  dailyDiamondContractReward: 5,
  dailyDiamondContractMaxPerDay: 1,
  /** Daily free Coins via Rewarded Ads */
  dailyCoinsAdReward: 120,
  dailyCoinsAdMaxPerDay: 5,
  /** 7-Day Login Streak: Days 1-6 Coins only, Day 7 = +15 Diamonds */
  streakRewards: [
    { day: 1, currency: 'coins' as const, amount: 60 },
    { day: 2, currency: 'coins' as const, amount: 80 },
    { day: 3, currency: 'coins' as const, amount: 100 },
    { day: 4, currency: 'coins' as const, amount: 125 },
    { day: 5, currency: 'coins' as const, amount: 150 },
    { day: 6, currency: 'coins' as const, amount: 200 },
    { day: 7, currency: 'diamonds' as const, amount: 15 },
  ],
  maxExtraSaveSlots: 5,
  baseFreeSaveSlots: 5,
  trialDurationMs: 24 * 60 * 60 * 1000,
  autoLogisticsAdDays: 10,
} as const;

export const PERMANENT_IAP_OFFERS: readonly PermanentIapOffer[] = [
  {
    skuId: STORE_SKUS.removeAds,
    priceUsd: '$4.99',
    titleAr: 'إزالة الإعلانات الإجبارية للأبد',
    titleEn: 'Remove Forced Ads Forever',
    subtitleAr: 'لعب نظيف بدون بانر أو إعلانات بينية — الإعلانات الاختيارية بمكافآت تبقى باختيارك',
    subtitleEn: 'Zero forced banners or interstitials forever — optional rewarded ads stay available',
    bulletsAr: [
      'إزالة فورية لجميع الإعلانات الإجبارية في كل الشاشات',
      'تبقى إعلانات المكافآت الاختيارية متاحة وقتما تريد',
      'مربوط بحسابك عبر Google Play وقابل للاستعادة دائمًا',
    ],
    bulletsEn: [
      'Permanently removes all forced banners & interstitials',
      'Optional rewarded ad offers remain available whenever you choose',
      'Tied to Google Play & restorable anytime',
    ],
  },
  {
    skuId: STORE_SKUS.sandboxPro,
    priceUsd: '$9.99',
    titleAr: 'مختبر Sandbox Lab الكامل',
    titleEn: 'Sandbox Lab Pro (Full Unlock)',
    subtitleAr: 'تحكم كامل في المحاكاة: كاش، سلع، جيوش، مداهمات، محاكمات، حروب، وMath X-Ray',
    subtitleEn: 'Full simulation lab: spawn cash, cargo, armies, raids, trials, cartel wars & Math X-Ray',
    bulletsAr: [
      'شراء مباشر بأموال حقيقية فقط (غير قابل للفتح بعملات اللعب)',
      'تجارب معزولة 100% لا تفسد إنجازاتك أو ختم Pure Ironman',
      'مفتوح للأبد على كل جولاتك الفردية',
    ],
    bulletsEn: [
      'Real-money exclusive unlock (not unlockable via free currency)',
      '100% isolated testing without touching Achievements or Pure Ironman',
      'Permanent access across all Solo campaigns',
    ],
    badgeAr: 'حصري',
    badgeEn: 'EXCLUSIVE',
  },
  {
    skuId: STORE_SKUS.founderPack,
    priceUsd: '$14.99',
    titleAr: 'باقة المؤسّس (Founder VIP Pack)',
    titleEn: 'Founder VIP Pack (Best Value)',
    subtitleAr: 'تجمع إزالة الإعلانات ($4.99) + مختبر Sandbox ($9.99) + 150 💎 هدية + 6 خانات شارات',
    subtitleEn: 'Bundles Remove Ads ($4.99) + Sandbox Lab ($9.99) + 150 💎 Bonus + 6 Badge Slots',
    bulletsAr: [
      'إزالة الإعلانات الإجبارية للأبد + فتح Sandbox Lab بالكامل',
      '+150 ألماسة فورية (بقيمة ~$3.00)',
      'توسعة خانات الشارات من 3 إلى 6 شارات في بطاقة الزعيم',
    ],
    bulletsEn: [
      'Includes Remove Forced Ads Forever + Full Sandbox Lab Pro',
      '+150 Bonus Diamonds (~$3.00 value)',
      'Expands equipped Boss Profile badge slots from 3 to 6',
    ],
    bonusDiamonds: 150,
    featured: true,
    badgeAr: 'أفضل قيمة',
    badgeEn: 'BEST VALUE',
  },
];

export const DIAMOND_PACK_OFFERS: readonly DiamondPackOffer[] = [
  { skuId: STORE_SKUS.diamonds50, diamonds: 50, priceUsd: '$0.99' },
  { skuId: STORE_SKUS.diamonds160, diamonds: 160, priceUsd: '$2.99', bonusLabel: '+7%' },
  { skuId: STORE_SKUS.diamonds280, diamonds: 280, priceUsd: '$4.99', bonusLabel: '+12%', popular: true },
  { skuId: STORE_SKUS.diamonds600, diamonds: 600, priceUsd: '$9.99', bonusLabel: '+20%' },
  { skuId: STORE_SKUS.diamonds1250, diamonds: 1250, priceUsd: '$19.99', bonusLabel: '+25%' },
  { skuId: STORE_SKUS.diamonds3300, diamonds: 3300, priceUsd: '$49.99', bonusLabel: '+32%', whale: true },
];

export const DIAMOND_TO_COIN_EXCHANGES: readonly DiamondToCoinExchangeOffer[] = [
  { id: 'ex_25', diamondsCost: 25, coinsGrant: 600 },
  { id: 'ex_100', diamondsCost: 100, coinsGrant: 2600, bonusTag: '+8%' },
  { id: 'ex_300', diamondsCost: 300, coinsGrant: 8200, bonusTag: '+14%' },
];

export const CONSUMABLE_OFFERS: readonly ConsumableOffer[] = [
  {
    id: 'rewind_1',
    titleAr: 'تذكرة تراجع يوم (Rewind -1d ×1)',
    titleEn: 'Rewind -1d Ticket (×1)',
    descAr: 'تراجع يومًا واحدًا للخلف لتصحيح قرار حرج (يلغي Pure Ironman للجولة).',
    descEn: 'Rewind 1 day to undo a critical misstep (voids Pure Ironman for that run).',
    coinsCost: 250,
    diamondsCost: 10,
    allowRewardedAd: true,
    adNoteAr: 'إعلان = تذكرة مجانية',
    adNoteEn: 'Watch Ad = 1 Free Ticket',
    quantity: 1,
  },
  {
    id: 'rewind_5',
    titleAr: 'حزمة تذاكر تراجع (Rewind ×5)',
    titleEn: 'Rewind Ticket Pack (×5)',
    descAr: '5 تذاكر تراجع بسعر مخفّض للأزمات المفاجئة.',
    descEn: '5 discounted Rewind tickets for emergency rollbacks.',
    diamondsCost: 45,
    quantity: 5,
    badgeAr: 'وفّر 10%',
    badgeEn: 'SAVE 10%',
  },
  {
    id: 'rewind_15',
    titleAr: 'خزنة تذاكر تراجع (Rewind ×15)',
    titleEn: 'Rewind Vault Bundle (×15)',
    descAr: '15 تذكرة تراجع للاعبين المحترفين على المدى الطويل.',
    descEn: '15 Rewind tickets for marathon campaigns.',
    diamondsCost: 120,
    quantity: 15,
    badgeAr: 'وفّر 20%',
    badgeEn: 'SAVE 20%',
  },
  {
    id: 'auto_logistics_run',
    titleAr: 'تصريح أتمتة المصانع للجولة الحالية',
    titleEn: 'Auto-Logistics Run Pass',
    descAr: 'يفعّل النقل التلقائي (Auto-Stash وAuto-Cargo) لمصانعك طوال الجولة الحالية فقط.',
    descEn: 'Unlocks Auto-Stash & Auto-Collect to Cargo for your active campaign only.',
    coinsCost: 400,
    diamondsCost: 20,
    allowRewardedAd: true,
    adNoteAr: 'إعلان = أتمتة لـ 10 أيام لعب',
    adNoteEn: 'Watch Ad = 10 Game Days',
    quantity: 1,
  },
  {
    id: 'ad_skip_5',
    titleAr: 'تذاكر تخطي الإعلانات (Ad-Skip ×5)',
    titleEn: 'Ad-Skip Tickets (×5)',
    descAr: 'احصل على مكافآت الإعلانات الاختيارية فورًا بدون مشاهدة الفيديو (بالألماس فقط).',
    descEn: 'Claim optional Rewarded Ad perks instantly without watching video (Diamonds only).',
    diamondsCost: 45,
    quantity: 5,
    badgeAr: 'ألماس فقط',
    badgeEn: 'DIAMONDS ONLY',
  },
  {
    id: 'ad_skip_15',
    titleAr: 'حزمة تخطي الإعلانات (Ad-Skip ×15)',
    titleEn: 'Ad-Skip VIP Bundle (×15)',
    descAr: '15 تذكرة تخطي فوري لمكافآت الإعلانات بخصم 20%.',
    descEn: '15 instant Rewarded Ad skips at 20% off.',
    diamondsCost: 120,
    quantity: 15,
    badgeAr: 'وفّر 20%',
    badgeEn: 'SAVE 20%',
  },
  {
    id: 'second_chance_1',
    titleAr: 'تذكرة «فرصة ثانية» (Second Chance)',
    titleEn: 'Second Chance Rescue Token',
    descAr: 'تنقذك من الخسارة مرة واحدة في الجولة الفردية (إفلاس أو هزيمة مفاجئة).',
    descEn: 'Emergency rescue from defeat once per Solo run.',
    diamondsCost: 35,
    allowRewardedAd: true,
    adNoteAr: 'إعلان = تذكرة واحدة',
    adNoteEn: 'Watch Ad = 1 Token',
    quantity: 1,
  },
  {
    id: 'double_run_1',
    titleAr: 'مضاعِف مكافآت الجولة (2× Coins & XP)',
    titleEn: '2× End-of-Run Multiplier Token',
    descAr: 'يضاعف مكافآت Coins وCareer XP عند إنهاء جولتك القادمة.',
    descEn: 'Doubles Coins & Career XP earned when finishing your next run.',
    diamondsCost: 15,
    allowRewardedAd: true,
    adNoteAr: 'إعلان = 1 مضاعِف',
    adNoteEn: 'Watch Ad = 1 Token',
    quantity: 1,
  },
  {
    id: 'username_rename_1',
    titleAr: 'تذكرة تغيير المعرّف (@Username)',
    titleEn: '@Username Rename Token',
    descAr: 'تُستهلك لتغيير معرّفك السحابي الفريد فورًا بدون انتظار (بالألماس فقط).',
    descEn: 'Consumed to change your unique @Username immediately (Diamonds only).',
    diamondsCost: 100,
    quantity: 1,
  },
  {
    id: 'extra_save_slot',
    titleAr: 'فتح خانة حفظ إضافية (+1 Save Slot)',
    titleEn: 'Unlock +1 Extra Save Slot',
    descAr: 'يضيف خانة حفظ دائمة إضافية (حتى 10 خانات إجمالًا).',
    descEn: 'Permanently adds +1 manual campaign save slot (up to 10 total).',
    coinsCost: 1500,
    diamondsCost: 80,
    quantity: 1,
  },
];

export const CONSUMABLE_OFFER_MAP: Record<ConsumableOfferId, ConsumableOffer> = Object.fromEntries(
  CONSUMABLE_OFFERS.map((o) => [o.id, o])
) as Record<ConsumableOfferId, ConsumableOffer>;

/**
 * Single Source of Truth for pricing all 69 Premium cosmetics in Coins / Diamonds:
 * - $0.99..$1.99 -> Mid Tier: 150 Diamonds OR 2,800 Coins
 * - $2.49        -> Elite Tier: 250 Diamonds (Diamonds only)
 * - $2.99 / PRO  -> Mythic Tier: 400 Diamonds (Diamonds only)
 */
export function getCosmeticStorePrice(item: {
  tier: string;
  priceLabel?: string;
}): CosmeticPriceSpec | null {
  if (item.tier !== 'premium') return null;
  const raw = (item.priceLabel || '').trim();
  // Bundle-exclusive items (e.g. priceLabel: 'PREMIUM') are NOT purchasable standalone or via ad trials
  if (raw.toUpperCase() === 'PREMIUM') return null;
  const numMatch = raw.match(/(\d+(?:\.\d+)?)/);
  const usd = numMatch ? Number(numMatch[1]) : 2.99;
  if (usd <= 1.99) {
    return {
      tierNameAr: 'فئة متوسطة',
      tierNameEn: 'Select',
      diamondsCost: 150,
      coinsCost: 2800,
      allowAdTrial24h: true,
    };
  }
  if (usd <= 2.49) {
    return {
      tierNameAr: 'نخبة',
      tierNameEn: 'Elite',
      diamondsCost: 250,
      allowAdTrial24h: true,
    };
  }
  return {
    tierNameAr: 'أسطوري Mythic',
    tierNameEn: 'Mythic',
    diamondsCost: 400,
    allowAdTrial24h: true,
  };
}

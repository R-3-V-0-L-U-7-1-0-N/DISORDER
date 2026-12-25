import {
  CONSUMABLE_OFFER_MAP,
  ConsumableOfferId,
  CosmeticPriceSpec,
  DAILY_REWARD_CONFIG,
  DIAMOND_PACK_OFFERS,
  DIAMOND_TO_COIN_EXCHANGES,
  DiamondToCoinExchangeOffer,
  PlayStoreSkuId,
  STORE_SKUS,
  StoreCurrency,
} from '../data/storeCatalog';
import { ADMIN_PASS_SKU, BADGE_SLOTS_UPGRADE_SKU, hasAdminAccess } from '../data/profileCatalog';

export interface WalletDailyCounters {
  /** UTC YYYY-MM-DD key */
  dateKey: string;
  freeCoinsAdsWatched: number;
  diamondAdsWatched: number;
  diamondContractClaimed: boolean;
  consumableAdsWatched?: number;
}

export interface WalletTransaction {
  id: string;
  at: number;
  currency: 'coins' | 'diamonds' | 'iap' | 'ad';
  delta: number;
  reasonAr: string;
  reasonEn: string;
}

export interface ProfileWalletState {
  coins: number;
  diamonds: number;
  rewindTickets: number;
  adSkipTickets: number;
  secondChanceTokens: number;
  doubleRunTokens: number;
  usernameRenameTokens: number;
  extraSaveSlots: number;
  /** Cosmetics unlocked via Coins or Diamonds (persisted cleanly in profile preferences JSONB). */
  purchasedCosmeticSkus: string[];
  /** Temporary 24h cosmetic trials unlocked via Rewarded Ads: skuId -> expiresAtMs */
  activeTrials: Record<string, number>;
  /** Active single-run Auto-Logistics pass (expires when run seed changes or day passes limit). */
  autoLogisticsRunSeed: number | null;
  autoLogisticsUntilDay: number | null;
  /** 7-Day Login Streak state */
  streakDay: number;
  lastStreakDate: string | null;
  daily: WalletDailyCounters;
  transactions: WalletTransaction[];
}

export interface WalletActionResult {
  ok: boolean;
  wallet: ProfileWalletState;
  messageAr: string;
  messageEn: string;
}

export function getUtcDateKey(nowMs: number = Date.now()): string {
  const d = new Date(nowMs);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getPreviousUtcDateKey(nowMs: number): string {
  return getUtcDateKey(nowMs - 24 * 60 * 60 * 1000);
}

export function createDefaultWallet(nowMs: number = Date.now()): ProfileWalletState {
  return {
    coins: 150,
    diamonds: 0,
    rewindTickets: 2,
    adSkipTickets: 0,
    secondChanceTokens: 0,
    doubleRunTokens: 0,
    usernameRenameTokens: 0,
    extraSaveSlots: 0,
    purchasedCosmeticSkus: [],
    activeTrials: {},
    autoLogisticsRunSeed: null,
    autoLogisticsUntilDay: null,
    streakDay: 0,
    lastStreakDate: null,
    daily: {
      dateKey: getUtcDateKey(nowMs),
      freeCoinsAdsWatched: 0,
      diamondAdsWatched: 0,
      diamondContractClaimed: false,
      consumableAdsWatched: 0,
    },
    transactions: [],
  };
}

export function normalizeWalletState(
  raw: unknown,
  nowMs: number = Date.now()
): ProfileWalletState {
  const base = createDefaultWallet(nowMs);
  if (!raw || typeof raw !== 'object') return base;
  const src = raw as Partial<ProfileWalletState>;
  const safeInt = (v: unknown, fb: number, max = 999_999_999) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : fb;

  const today = getUtcDateKey(nowMs);
  const rawDaily = (src.daily && typeof src.daily === 'object' ? src.daily : null) as
    | Partial<WalletDailyCounters>
    | null;
  const isSameDay = rawDaily?.dateKey === today;

  const activeTrials: Record<string, number> = {};
  if (src.activeTrials && typeof src.activeTrials === 'object') {
    for (const [k, exp] of Object.entries(src.activeTrials)) {
      if (typeof k === 'string' && k.trim() && typeof exp === 'number' && Number.isFinite(exp) && exp > nowMs) {
        activeTrials[k.slice(0, 64)] = Math.floor(exp);
      }
    }
  }

  const purchasedCosmeticSkus = Array.isArray(src.purchasedCosmeticSkus)
    ? Array.from(
        new Set(
          src.purchasedCosmeticSkus.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        )
      ).slice(0, 200)
    : [];

  const transactions: WalletTransaction[] = Array.isArray(src.transactions)
    ? src.transactions
        .filter(
          (t): t is WalletTransaction =>
            Boolean(t && typeof t === 'object' && typeof t.id === 'string' && typeof t.delta === 'number')
        )
        .slice(0, 30)
    : [];

  return {
    coins: safeInt(src.coins, base.coins),
    diamonds: safeInt(src.diamonds, base.diamonds),
    rewindTickets: safeInt(src.rewindTickets, base.rewindTickets, 9999),
    adSkipTickets: safeInt(src.adSkipTickets, base.adSkipTickets, 9999),
    secondChanceTokens: safeInt(src.secondChanceTokens, base.secondChanceTokens, 999),
    doubleRunTokens: safeInt(src.doubleRunTokens, base.doubleRunTokens, 999),
    usernameRenameTokens: safeInt(src.usernameRenameTokens, base.usernameRenameTokens, 999),
    extraSaveSlots: safeInt(src.extraSaveSlots, base.extraSaveSlots, DAILY_REWARD_CONFIG.maxExtraSaveSlots),
    purchasedCosmeticSkus,
    activeTrials,
    autoLogisticsRunSeed:
      typeof src.autoLogisticsRunSeed === 'number' && Number.isFinite(src.autoLogisticsRunSeed)
        ? Math.floor(src.autoLogisticsRunSeed)
        : null,
    autoLogisticsUntilDay:
      typeof src.autoLogisticsUntilDay === 'number' && Number.isFinite(src.autoLogisticsUntilDay)
        ? Math.max(1, Math.floor(src.autoLogisticsUntilDay))
        : null,
    streakDay: safeInt(src.streakDay, 0, 7),
    lastStreakDate: typeof src.lastStreakDate === 'string' ? src.lastStreakDate.slice(0, 16) : null,
    daily: isSameDay
      ? {
          dateKey: today,
          freeCoinsAdsWatched: safeInt(rawDaily?.freeCoinsAdsWatched, 0, 20),
          diamondAdsWatched: safeInt(rawDaily?.diamondAdsWatched, 0, 5),
          diamondContractClaimed: Boolean(rawDaily?.diamondContractClaimed),
          consumableAdsWatched: safeInt(rawDaily?.consumableAdsWatched, 0, 20),
        }
      : base.daily,
    transactions,
  };
}

export function mergeWalletStates(
  localIn: ProfileWalletState | undefined,
  cloudIn: ProfileWalletState | undefined,
  preferCloudBalances: boolean,
  nowMs: number = Date.now(),
  opts?: { cloudAuthoritative?: boolean }
): ProfileWalletState {
  const local = normalizeWalletState(localIn, nowMs);
  if (!cloudIn) return local;
  const cloud = normalizeWalletState(cloudIn, nowMs);
  const today = getUtcDateKey(nowMs);

  const useCloudAsTruth = Boolean(preferCloudBalances || opts?.cloudAuthoritative);

  const mergedSkus = useCloudAsTruth
    ? [...cloud.purchasedCosmeticSkus].slice(0, 200)
    : Array.from(new Set([...local.purchasedCosmeticSkus, ...cloud.purchasedCosmeticSkus])).slice(0, 200);

  const mergedTrials: Record<string, number> = useCloudAsTruth ? { ...cloud.activeTrials } : { ...local.activeTrials };
  if (!useCloudAsTruth) {
    for (const [k, exp] of Object.entries(cloud.activeTrials)) {
      if (exp > (mergedTrials[k] ?? 0)) mergedTrials[k] = exp;
    }
  }

  const pick = useCloudAsTruth ? cloud : local;
  return normalizeWalletState(
    {
      ...pick,
      extraSaveSlots: useCloudAsTruth ? cloud.extraSaveSlots : Math.max(local.extraSaveSlots, cloud.extraSaveSlots),
      purchasedCosmeticSkus: mergedSkus,
      activeTrials: mergedTrials,
      daily: {
        dateKey: today,
        freeCoinsAdsWatched: Math.max(
          local.daily.dateKey === today ? local.daily.freeCoinsAdsWatched : 0,
          cloud.daily.dateKey === today ? cloud.daily.freeCoinsAdsWatched : 0
        ),
        diamondAdsWatched: Math.max(
          local.daily.dateKey === today ? local.daily.diamondAdsWatched : 0,
          cloud.daily.dateKey === today ? cloud.daily.diamondAdsWatched : 0
        ),
        diamondContractClaimed:
          (local.daily.dateKey === today && local.daily.diamondContractClaimed) ||
          (cloud.daily.dateKey === today && cloud.daily.diamondContractClaimed),
      },
    },
    nowMs
  );
}

function appendTx(
  wallet: ProfileWalletState,
  currency: WalletTransaction['currency'],
  delta: number,
  reasonAr: string,
  reasonEn: string,
  nowMs: number
): WalletTransaction[] {
  const entry: WalletTransaction = {
    id: `wtx_${nowMs}_${wallet.transactions.length}`,
    at: nowMs,
    currency,
    delta,
    reasonAr,
    reasonEn,
  };
  return [entry, ...wallet.transactions].slice(0, 30);
}

/** Real-money entitlement checks (Admin pass always unlocks everything for developer testing). */
export function hasRemoveAdsAccess(entitlements: readonly string[] | undefined): boolean {
  if (!Array.isArray(entitlements)) return false;
  return (
    hasAdminAccess(entitlements) ||
    entitlements.includes(STORE_SKUS.removeAds) ||
    entitlements.includes(STORE_SKUS.founderPack)
  );
}

export function hasSandboxLabAccess(entitlements: readonly string[] | undefined): boolean {
  if (!Array.isArray(entitlements)) return false;
  return (
    hasAdminAccess(entitlements) ||
    entitlements.includes(STORE_SKUS.sandboxPro) ||
    entitlements.includes(STORE_SKUS.founderPack)
  );
}

export function hasActiveRunAutoLogistics(
  entitlements: readonly string[] | undefined,
  wallet: ProfileWalletState | undefined,
  runSeed: number,
  currentDay: number
): boolean {
  if (hasAdminAccess(entitlements)) return true;
  if (Array.isArray(entitlements) && entitlements.includes('bl_premium_pass')) return true;
  if (!wallet || wallet.autoLogisticsRunSeed !== runSeed) return false;
  if (wallet.autoLogisticsUntilDay === null) return true;
  return currentDay <= wallet.autoLogisticsUntilDay;
}

export function isCosmeticTrialActive(
  wallet: ProfileWalletState | undefined,
  skuId: string | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!wallet || !skuId) return false;
  return (wallet.activeTrials[skuId] ?? 0) > nowMs;
}

/** Combines server entitlements + wallet-purchased cosmetic SKUs + active 24h trials. */
export function getEffectiveCosmeticSkus(
  entitlements: readonly string[] | undefined,
  wallet: ProfileWalletState | undefined,
  nowMs: number = Date.now()
): string[] {
  const out = new Set<string>(Array.isArray(entitlements) ? entitlements : []);
  if (wallet) {
    for (const s of wallet.purchasedCosmeticSkus) out.add(s);
    for (const [sku, exp] of Object.entries(wallet.activeTrials)) {
      if (exp > nowMs) out.add(sku);
    }
  }
  return Array.from(out);
}

export function canClaimDailyStreak(wallet: ProfileWalletState, nowMs: number = Date.now()): boolean {
  return wallet.lastStreakDate !== getUtcDateKey(nowMs);
}

export function claimDailyLoginStreak(
  walletIn: ProfileWalletState,
  nowMs: number = Date.now()
): WalletActionResult {
  const wallet = normalizeWalletState(walletIn, nowMs);
  const today = getUtcDateKey(nowMs);
  if (wallet.lastStreakDate === today) {
    return {
      ok: false,
      wallet,
      messageAr: 'تم استلام مكافأة الدخول اليومي لهذا اليوم بالفعل.',
      messageEn: 'Today’s daily login reward has already been claimed.',
    };
  }
  const yesterday = getPreviousUtcDateKey(nowMs);
  const nextDay = wallet.lastStreakDate === yesterday ? (wallet.streakDay % 7) + 1 : 1;
  const spec = DAILY_REWARD_CONFIG.streakRewards[nextDay - 1] || DAILY_REWARD_CONFIG.streakRewards[0];

  const next: ProfileWalletState = {
    ...wallet,
    coins: spec.currency === 'coins' ? wallet.coins + spec.amount : wallet.coins,
    diamonds: spec.currency === 'diamonds' ? wallet.diamonds + spec.amount : wallet.diamonds,
    streakDay: nextDay,
    lastStreakDate: today,
    transactions: appendTx(
      wallet,
      spec.currency,
      spec.amount,
      `مكافأة الدخول اليومي (اليوم ${nextDay})`,
      `Daily Login Streak (Day ${nextDay})`,
      nowMs
    ),
  };
  return {
    ok: true,
    wallet: next,
    messageAr:
      spec.currency === 'diamonds'
        ? `مكافأة اليوم ${nextDay}: +${spec.amount} 💎 ألماس!`
        : `مكافأة اليوم ${nextDay}: +${spec.amount} 🪙 عملة ذهبية!`,
    messageEn:
      spec.currency === 'diamonds'
        ? `Day ${nextDay} Streak: +${spec.amount} 💎 Diamonds!`
        : `Day ${nextDay} Streak: +${spec.amount} 🪙 Coins!`,
  };
}

export function claimDailyFreeCoinsAd(
  walletIn: ProfileWalletState,
  nowMs: number = Date.now()
): WalletActionResult {
  const wallet = normalizeWalletState(walletIn, nowMs);
  if (wallet.daily.freeCoinsAdsWatched >= DAILY_REWARD_CONFIG.dailyCoinsAdMaxPerDay) {
    return {
      ok: false,
      wallet,
      messageAr: `وصلت للحد اليومي لإعلانات العملات (${DAILY_REWARD_CONFIG.dailyCoinsAdMaxPerDay}/يوم).`,
      messageEn: `Daily Free Coins ad cap reached (${DAILY_REWARD_CONFIG.dailyCoinsAdMaxPerDay}/day).`,
    };
  }
  const reward = DAILY_REWARD_CONFIG.dailyCoinsAdReward;
  const next: ProfileWalletState = {
    ...wallet,
    coins: wallet.coins + reward,
    daily: {
      ...wallet.daily,
      freeCoinsAdsWatched: wallet.daily.freeCoinsAdsWatched + 1,
    },
    transactions: appendTx(wallet, 'coins', reward, 'مكافأة إعلان عملات مجانية', 'Rewarded Free Coins Ad', nowMs),
  };
  return {
    ok: true,
    wallet: next,
    messageAr: `حصلت على +${reward} 🪙 عملة ذهبية!`,
    messageEn: `Claimed +${reward} 🪙 Coins!`,
  };
}

export function claimDailyDiamondAd(
  walletIn: ProfileWalletState,
  nowMs: number = Date.now()
): WalletActionResult {
  const wallet = normalizeWalletState(walletIn, nowMs);
  if (wallet.daily.diamondAdsWatched >= DAILY_REWARD_CONFIG.dailyDiamondAdMaxPerDay) {
    return {
      ok: false,
      wallet,
      messageAr: 'إعلان خزنة الألماس اليومي متاح مرة واحدة فقط كل يوم (+5 💎).',
      messageEn: 'Daily Diamond Vault ad is limited to once per day (+5 💎).',
    };
  }
  const reward = DAILY_REWARD_CONFIG.dailyDiamondAdReward;
  const next: ProfileWalletState = {
    ...wallet,
    diamonds: wallet.diamonds + reward,
    daily: {
      ...wallet.daily,
      diamondAdsWatched: wallet.daily.diamondAdsWatched + 1,
    },
    transactions: appendTx(wallet, 'diamonds', reward, 'إعلان خزنة الألماس اليومي', 'Daily Diamond Vault Ad', nowMs),
  };
  return {
    ok: true,
    wallet: next,
    messageAr: `حصلت على +${reward} 💎 ألماس!`,
    messageEn: `Claimed +${reward} 💎 Diamonds!`,
  };
}

export function claimDailyDiamondContract(
  walletIn: ProfileWalletState,
  contractCompleted: boolean,
  nowMs: number = Date.now()
): WalletActionResult {
  const wallet = normalizeWalletState(walletIn, nowMs);
  if (wallet.daily.diamondContractClaimed) {
    return {
      ok: false,
      wallet,
      messageAr: 'تم استلام مكافأة المهمة اليومية للألماس اليوم بالفعل.',
      messageEn: 'Daily Diamond Contract already claimed today.',
    };
  }
  if (!contractCompleted) {
    return {
      ok: false,
      wallet,
      messageAr: 'أكمل 3 أيام لعب على الأقل في جولة حقيقية لاستلام المهمة اليومية (+5 💎).',
      messageEn: 'Reach Day 3+ in a real campaign to unlock today’s Diamond Contract (+5 💎).',
    };
  }
  const reward = DAILY_REWARD_CONFIG.dailyDiamondContractReward;
  const next: ProfileWalletState = {
    ...wallet,
    diamonds: wallet.diamonds + reward,
    daily: {
      ...wallet.daily,
      diamondContractClaimed: true,
    },
    transactions: appendTx(wallet, 'diamonds', reward, 'مهمة الألماس اليومية', 'Daily Diamond Contract', nowMs),
  };
  return {
    ok: true,
    wallet: next,
    messageAr: `اكتملت المهمة اليومية: +${reward} 💎 ألماس!`,
    messageEn: `Daily Contract Complete: +${reward} 💎 Diamonds!`,
  };
}

/** Strictly ONE-WAY conversion: Diamonds -> Coins. Coins -> Diamonds is permanently prohibited. */
export function exchangeDiamondsToCoins(
  walletIn: ProfileWalletState,
  offerId: DiamondToCoinExchangeOffer['id'],
  nowMs: number = Date.now()
): WalletActionResult {
  const wallet = normalizeWalletState(walletIn, nowMs);
  const offer = DIAMOND_TO_COIN_EXCHANGES.find((o) => o.id === offerId);
  if (!offer) {
    return { ok: false, wallet, messageAr: 'عرض غير صالح.', messageEn: 'Invalid exchange bundle.' };
  }
  if (wallet.diamonds < offer.diamondsCost) {
    return {
      ok: false,
      wallet,
      messageAr: `رصيد الألماس غير كافٍ (تحتاج ${offer.diamondsCost} 💎).`,
      messageEn: `Not enough Diamonds (need ${offer.diamondsCost} 💎).`,
    };
  }
  const next: ProfileWalletState = {
    ...wallet,
    diamonds: wallet.diamonds - offer.diamondsCost,
    coins: wallet.coins + offer.coinsGrant,
    transactions: appendTx(
      wallet,
      'coins',
      offer.coinsGrant,
      `تحويل ${offer.diamondsCost} 💎 ← +${offer.coinsGrant} 🪙`,
      `Exchanged ${offer.diamondsCost} 💎 → +${offer.coinsGrant} 🪙`,
      nowMs
    ),
  };
  return {
    ok: true,
    wallet: next,
    messageAr: `تم التحويل: -${offer.diamondsCost} 💎 و +${offer.coinsGrant.toLocaleString('en-US')} 🪙`,
    messageEn: `Converted -${offer.diamondsCost} 💎 into +${offer.coinsGrant.toLocaleString('en-US')} 🪙`,
  };
}

export function buyConsumableWithCurrency(
  walletIn: ProfileWalletState,
  offerId: ConsumableOfferId,
  currency: StoreCurrency,
  opts?: { runSeed?: number; nowMs?: number }
): WalletActionResult {
  const nowMs = opts?.nowMs ?? Date.now();
  const wallet = normalizeWalletState(walletIn, nowMs);
  const offer = CONSUMABLE_OFFER_MAP[offerId];
  if (!offer) {
    return { ok: false, wallet, messageAr: 'عنصر غير موجود.', messageEn: 'Offer not found.' };
  }
  const cost = currency === 'coins' ? offer.coinsCost : offer.diamondsCost;
  if (!cost || cost <= 0) {
    return {
      ok: false,
      wallet,
      messageAr: 'هذا العنصر متاح بالألماس فقط.',
      messageEn: 'This item is available for Diamonds only.',
    };
  }
  if (offerId === 'extra_save_slot' && wallet.extraSaveSlots >= DAILY_REWARD_CONFIG.maxExtraSaveSlots) {
    return {
      ok: false,
      wallet,
      messageAr: 'وصلت للحد الأقصى لخانات الحفظ (10 خانات).',
      messageEn: 'Maximum Save Slots (10) already unlocked.',
    };
  }
  if (currency === 'coins' && wallet.coins < cost) {
    return {
      ok: false,
      wallet,
      messageAr: `تحتاج ${cost.toLocaleString('en-US')} 🪙 لإتمام الشراء.`,
      messageEn: `You need ${cost.toLocaleString('en-US')} 🪙 for this item.`,
    };
  }
  if (currency === 'diamonds' && wallet.diamonds < cost) {
    return {
      ok: false,
      wallet,
      messageAr: `تحتاج ${cost} 💎 لإتمام الشراء.`,
      messageEn: `You need ${cost} 💎 for this item.`,
    };
  }

  let next: ProfileWalletState = {
    ...wallet,
    coins: currency === 'coins' ? wallet.coins - cost : wallet.coins,
    diamonds: currency === 'diamonds' ? wallet.diamonds - cost : wallet.diamonds,
  };

  if (offerId === 'rewind_1' || offerId === 'rewind_5' || offerId === 'rewind_15') {
    next = { ...next, rewindTickets: next.rewindTickets + offer.quantity };
  } else if (offerId === 'ad_skip_5' || offerId === 'ad_skip_15') {
    next = { ...next, adSkipTickets: next.adSkipTickets + offer.quantity };
  } else if (offerId === 'second_chance_1') {
    next = { ...next, secondChanceTokens: next.secondChanceTokens + offer.quantity };
  } else if (offerId === 'double_run_1') {
    next = { ...next, doubleRunTokens: next.doubleRunTokens + offer.quantity };
  } else if (offerId === 'username_rename_1') {
    next = { ...next, usernameRenameTokens: next.usernameRenameTokens + offer.quantity };
  } else if (offerId === 'extra_save_slot') {
    next = { ...next, extraSaveSlots: Math.min(DAILY_REWARD_CONFIG.maxExtraSaveSlots, next.extraSaveSlots + 1) };
  } else if (offerId === 'auto_logistics_run') {
    next = {
      ...next,
      autoLogisticsRunSeed: opts?.runSeed ?? wallet.autoLogisticsRunSeed ?? 1,
      autoLogisticsUntilDay: null,
    };
  }

  next = {
    ...next,
    transactions: appendTx(next, currency, -cost, `شراء: ${offer.titleAr}`, `Bought: ${offer.titleEn}`, nowMs),
  };
  return {
    ok: true,
    wallet: next,
    messageAr: `تم الشراء بنجاح: ${offer.titleAr}`,
    messageEn: `Purchased: ${offer.titleEn}`,
  };
}

export function grantConsumableFromAd(
  walletIn: ProfileWalletState,
  offerId: ConsumableOfferId,
  opts?: { runSeed?: number; currentDay?: number; nowMs?: number }
): WalletActionResult {
  const nowMs = opts?.nowMs ?? Date.now();
  const wallet = normalizeWalletState(walletIn, nowMs);
  const offer = CONSUMABLE_OFFER_MAP[offerId];
  if (!offer || !offer.allowRewardedAd) {
    return {
      ok: false,
      wallet,
      messageAr: 'هذا العنصر غير متاح عبر الإعلانات.',
      messageEn: 'This item cannot be claimed via ads.',
    };
  }

  const MAX_CONSUMABLE_ADS_PER_DAY = 4;
  const usedConsumableAds = wallet.daily.consumableAdsWatched ?? 0;
  if (usedConsumableAds >= MAX_CONSUMABLE_ADS_PER_DAY) {
    return {
      ok: false,
      wallet,
      messageAr: `وصلت للحد اليومي لإعلانات المستهلكات (${MAX_CONSUMABLE_ADS_PER_DAY} يوميًا).`,
      messageEn: `Daily limit reached for consumable ad rewards (${MAX_CONSUMABLE_ADS_PER_DAY}/day).`,
    };
  }

  let next: ProfileWalletState = {
    ...wallet,
    daily: {
      ...wallet.daily,
      consumableAdsWatched: usedConsumableAds + 1,
    },
  };
  if (offerId === 'rewind_1') {
    next.rewindTickets += 1;
  } else if (offerId === 'second_chance_1') {
    next.secondChanceTokens += 1;
  } else if (offerId === 'double_run_1') {
    next.doubleRunTokens += 1;
  } else if (offerId === 'auto_logistics_run') {
    const curDay = Math.max(1, opts?.currentDay ?? 1);
    const prevUntil =
      wallet.autoLogisticsRunSeed === (opts?.runSeed ?? 1) && wallet.autoLogisticsUntilDay !== null
        ? Math.max(curDay, wallet.autoLogisticsUntilDay)
        : curDay;
    next.autoLogisticsRunSeed = opts?.runSeed ?? 1;
    next.autoLogisticsUntilDay = prevUntil + DAILY_REWARD_CONFIG.autoLogisticsAdDays;
  }
  next.transactions = appendTx(next, 'ad', 1, `مكافأة إعلان: ${offer.titleAr}`, `Ad Reward: ${offer.titleEn}`, nowMs);
  return {
    ok: true,
    wallet: next,
    messageAr: `تم تفعيل المكافأة: ${offer.titleAr}`,
    messageEn: `Reward granted: ${offer.titleEn}`,
  };
}

export function consumeRewindTicket(
  walletIn: ProfileWalletState,
  isAdmin: boolean,
  nowMs: number = Date.now()
): WalletActionResult {
  const wallet = normalizeWalletState(walletIn, nowMs);
  if (isAdmin) {
    return { ok: true, wallet, messageAr: 'تراجع غير محدود (ADMIN).', messageEn: 'Unlimited Rewind (ADMIN).' };
  }
  if (wallet.rewindTickets <= 0) {
    return {
      ok: false,
      wallet,
      messageAr: 'لا تملك تذاكر Rewind — احصل على تذكرة من المتجر بإعلان أو عملات أو ألماس.',
      messageEn: 'No Rewind Tickets left — grab one in the Store via Ad, Coins, or Diamonds.',
    };
  }
  const next: ProfileWalletState = {
    ...wallet,
    rewindTickets: wallet.rewindTickets - 1,
    transactions: appendTx(wallet, 'ad', -1, 'استخدام تذكرة تراجع Rewind -1d', 'Used Rewind -1d Ticket', nowMs),
  };
  return { ok: true, wallet: next, messageAr: 'تم استخدام تذكرة Rewind.', messageEn: 'Used 1 Rewind Ticket.' };
}

export function consumeAdSkipTicket(
  walletIn: ProfileWalletState,
  nowMs: number = Date.now()
): WalletActionResult {
  const wallet = normalizeWalletState(walletIn, nowMs);
  if (wallet.adSkipTickets <= 0) {
    return {
      ok: false,
      wallet,
      messageAr: 'لا تملك تذاكر تخطي الإعلان (Ad-Skip).',
      messageEn: 'No Ad-Skip Tickets available.',
    };
  }
  const next: ProfileWalletState = {
    ...wallet,
    adSkipTickets: wallet.adSkipTickets - 1,
    transactions: appendTx(wallet, 'ad', -1, 'استخدام تذكرة تخطي إعلان', 'Used Ad-Skip Ticket', nowMs),
  };
  return { ok: true, wallet: next, messageAr: 'تم تخطي الإعلان فورًا!', messageEn: 'Ad skipped instantly!' };
}

export function consumeSecondChanceToken(
  walletIn: ProfileWalletState,
  nowMs: number = Date.now()
): WalletActionResult {
  const wallet = normalizeWalletState(walletIn, nowMs);
  if (wallet.secondChanceTokens <= 0) {
    return {
      ok: false,
      wallet,
      messageAr: 'لا تملك تذاكر «فرصة ثانية» (Second Chance).',
      messageEn: 'No Second Chance Rescue Tokens available.',
    };
  }
  const next: ProfileWalletState = {
    ...wallet,
    secondChanceTokens: wallet.secondChanceTokens - 1,
    transactions: appendTx(wallet, 'diamonds', -1, 'استخدام تذكرة فرصة ثانية للإنقاذ', 'Used Second Chance Rescue Token', nowMs),
  };
  return {
    ok: true,
    wallet: next,
    messageAr: 'تم تفعيل «الفرصة الثانية» — نجوت من الخسارة!',
    messageEn: 'Second Chance activated — rescued from defeat!',
  };
}

export function consumeDoubleRunToken(
  walletIn: ProfileWalletState,
  nowMs: number = Date.now()
): WalletActionResult {
  const wallet = normalizeWalletState(walletIn, nowMs);
  if (wallet.doubleRunTokens <= 0) {
    return {
      ok: false,
      wallet,
      messageAr: 'لا تملك مضاعِف مكافآت الجولة (2×).',
      messageEn: 'No 2× Run Multiplier Tokens available.',
    };
  }
  const next: ProfileWalletState = {
    ...wallet,
    doubleRunTokens: wallet.doubleRunTokens - 1,
    transactions: appendTx(wallet, 'diamonds', -1, 'تفعيل مضاعِف مكافآت الجولة 2×', 'Applied 2× End-of-Run Multiplier', nowMs),
  };
  return {
    ok: true,
    wallet: next,
    messageAr: 'تم مضاعفة مكافآت نهاية الجولة (2× Coins & XP)!',
    messageEn: 'End-of-run rewards doubled (2× Coins & XP)!',
  };
}

export function consumeUsernameRenameToken(
  walletIn: ProfileWalletState,
  nowMs: number = Date.now()
): WalletActionResult {
  const wallet = normalizeWalletState(walletIn, nowMs);
  if (wallet.usernameRenameTokens <= 0) {
    return {
      ok: false,
      wallet,
      messageAr: 'لا تملك تذكرة تغيير المعرّف (@Username).',
      messageEn: 'No @Username Rename Token available.',
    };
  }
  const next: ProfileWalletState = {
    ...wallet,
    usernameRenameTokens: wallet.usernameRenameTokens - 1,
    transactions: appendTx(wallet, 'diamonds', -1, 'استخدام تذكرة تغيير المعرّف (@Username)', 'Used @Username Rename Token', nowMs),
  };
  return {
    ok: true,
    wallet: next,
    messageAr: 'تم استهلاك تذكرة تغيير المعرّف بنجاح.',
    messageEn: '@Username Rename Token consumed.',
  };
}

export function getMaxManualSaveSlots(wallet: ProfileWalletState | undefined): number {
  const extra = Math.max(0, Math.min(DAILY_REWARD_CONFIG.maxExtraSaveSlots, wallet?.extraSaveSlots ?? 0));
  return DAILY_REWARD_CONFIG.baseFreeSaveSlots + extra;
}

export function buyCosmeticWithWallet(
  walletIn: ProfileWalletState,
  skuId: string,
  price: CosmeticPriceSpec,
  currency: StoreCurrency,
  nowMs: number = Date.now()
): WalletActionResult {
  const wallet = normalizeWalletState(walletIn, nowMs);
  if (wallet.purchasedCosmeticSkus.includes(skuId)) {
    return { ok: true, wallet, messageAr: 'المظهر مملوك بالفعل.', messageEn: 'Cosmetic already owned.' };
  }
  const cost = currency === 'coins' ? price.coinsCost : price.diamondsCost;
  if (!cost || cost <= 0) {
    return {
      ok: false,
      wallet,
      messageAr: 'هذا المظهر الأسطوري متاح بالألماس فقط.',
      messageEn: 'This elite cosmetic is available for Diamonds only.',
    };
  }
  if (currency === 'coins' && wallet.coins < cost) {
    return {
      ok: false,
      wallet,
      messageAr: `تحتاج ${cost.toLocaleString('en-US')} 🪙 لشراء هذا المظهر.`,
      messageEn: `Need ${cost.toLocaleString('en-US')} 🪙 to unlock this cosmetic.`,
    };
  }
  if (currency === 'diamonds' && wallet.diamonds < cost) {
    return {
      ok: false,
      wallet,
      messageAr: `تحتاج ${cost} 💎 لشراء هذا المظهر.`,
      messageEn: `Need ${cost} 💎 to unlock this cosmetic.`,
    };
  }
  const nextTrials = { ...wallet.activeTrials };
  delete nextTrials[skuId];
  const next: ProfileWalletState = {
    ...wallet,
    coins: currency === 'coins' ? wallet.coins - cost : wallet.coins,
    diamonds: currency === 'diamonds' ? wallet.diamonds - cost : wallet.diamonds,
    purchasedCosmeticSkus: [...wallet.purchasedCosmeticSkus, skuId],
    activeTrials: nextTrials,
    transactions: appendTx(wallet, currency, -cost, `فتح مظهر دائم (${skuId})`, `Unlocked cosmetic (${skuId})`, nowMs),
  };
  return {
    ok: true,
    wallet: next,
    messageAr: 'تم فتح المظهر بنجاح للأبد!',
    messageEn: 'Cosmetic permanently unlocked!',
  };
}

export function activateCosmeticTrial24h(
  walletIn: ProfileWalletState,
  skuId: string,
  nowMs: number = Date.now()
): WalletActionResult {
  const wallet = normalizeWalletState(walletIn, nowMs);
  const next: ProfileWalletState = {
    ...wallet,
    activeTrials: {
      ...wallet.activeTrials,
      [skuId]: nowMs + DAILY_REWARD_CONFIG.trialDurationMs,
    },
    transactions: appendTx(wallet, 'ad', 1, 'تجربة مظهر 24 ساعة', '24h Cosmetic Trial Activated', nowMs),
  };
  return {
    ok: true,
    wallet: next,
    messageAr: 'تم تفعيل تجربة المظهر لمدة 24 ساعة!',
    messageEn: '24-hour cosmetic trial activated!',
  };
}

/** Applies a verified Google Play real-money SKU purchase to entitlements & wallet cleanly. */
export function applyVerifiedPlayPurchase(
  entitlementsIn: readonly string[],
  walletIn: ProfileWalletState,
  skuId: PlayStoreSkuId,
  nowMs: number = Date.now()
): { entitlements: string[]; wallet: ProfileWalletState; messageAr: string; messageEn: string } {
  const wallet = normalizeWalletState(walletIn, nowMs);
  const ents = new Set<string>(entitlementsIn);

  if (skuId === STORE_SKUS.removeAds) {
    ents.add(STORE_SKUS.removeAds);
    return {
      entitlements: Array.from(ents),
      wallet: {
        ...wallet,
        transactions: appendTx(wallet, 'iap', 1, 'إزالة الإعلانات الإجبارية للأبد', 'Remove Forced Ads Forever', nowMs),
      },
      messageAr: 'تمت إزالة الإعلانات الإجبارية للأبد!',
      messageEn: 'Forced ads permanently removed!',
    };
  }

  if (skuId === STORE_SKUS.sandboxPro) {
    ents.add(STORE_SKUS.sandboxPro);
    return {
      entitlements: Array.from(ents),
      wallet: {
        ...wallet,
        transactions: appendTx(wallet, 'iap', 1, 'فتح مختبر Sandbox Lab Pro', 'Unlocked Sandbox Lab Pro', nowMs),
      },
      messageAr: 'تم فتح مختبر Sandbox Lab Pro للأبد!',
      messageEn: 'Sandbox Lab Pro permanently unlocked!',
    };
  }

  if (skuId === STORE_SKUS.founderPack) {
    const alreadyOwned = ents.has(STORE_SKUS.founderPack);
    ents.add(STORE_SKUS.founderPack);
    ents.add(STORE_SKUS.removeAds);
    ents.add(STORE_SKUS.sandboxPro);
    ents.add(BADGE_SLOTS_UPGRADE_SKU);
    const bonus = alreadyOwned ? 0 : 150;
    return {
      entitlements: Array.from(ents),
      wallet: {
        ...wallet,
        diamonds: wallet.diamonds + bonus,
        transactions: appendTx(
          wallet,
          'diamonds',
          bonus,
          'تفعيل باقة المؤسّس Founder VIP',
          'Activated Founder VIP Pack',
          nowMs
        ),
      },
      messageAr: alreadyOwned
        ? 'تمت استعادة باقة المؤسّس Founder VIP!'
        : 'تم تفعيل باقة المؤسّس Founder VIP (+150 💎)!',
      messageEn: alreadyOwned
        ? 'Founder VIP Pack restored!'
        : 'Founder VIP Pack activated (+150 💎)!',
    };
  }

  const pack = DIAMOND_PACK_OFFERS.find((p) => p.skuId === skuId);
  if (pack) {
    return {
      entitlements: Array.from(ents),
      wallet: {
        ...wallet,
        diamonds: wallet.diamonds + pack.diamonds,
        transactions: appendTx(
          wallet,
          'diamonds',
          pack.diamonds,
          `شحن ${pack.diamonds} 💎 (${pack.priceUsd})`,
          `Purchased ${pack.diamonds} 💎 (${pack.priceUsd})`,
          nowMs
        ),
      },
      messageAr: `تمت إضافة +${pack.diamonds.toLocaleString('en-US')} 💎 إلى خزنتك!`,
      messageEn: `Added +${pack.diamonds.toLocaleString('en-US')} 💎 to your vault!`,
    };
  }

  return {
    entitlements: Array.from(ents),
    wallet,
    messageAr: 'تمت معالجة العملية.',
    messageEn: 'Transaction processed.',
  };
}

export function computeEndOfRunCoins(opts: {
  day: number;
  victory: boolean;
  difficulty: string;
  pureIronman: boolean;
}): number {
  const diffMult =
    opts.difficulty === 'legendary'
      ? 1.5
      : opts.difficulty === 'hard'
      ? 1.25
      : opts.difficulty === 'easy'
      ? 0.8
      : 1.0;
  const base = Math.min(140, Math.max(15, opts.day * 2)) + (opts.victory ? 120 : 20) + (opts.pureIronman && opts.victory ? 60 : 0);
  return Math.round(base * diffMult);
}

export const PERMANENT_PLAY_SKUS: readonly PlayStoreSkuId[] = [
  STORE_SKUS.removeAds,
  STORE_SKUS.sandboxPro,
  STORE_SKUS.founderPack,
];

export function isAdminEntitlement(entitlements: readonly string[] | undefined): boolean {
  return Boolean(Array.isArray(entitlements) && entitlements.includes(ADMIN_PASS_SKU));
}

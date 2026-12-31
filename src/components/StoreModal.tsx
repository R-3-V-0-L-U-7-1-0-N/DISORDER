import React, { useEffect, useState } from 'react';
import {
  Check,
  Coins,
  Crown,
  FlaskConical,
  Gem,
  Gift,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Ticket,
  X,
} from 'lucide-react';
import {
  CONSUMABLE_OFFERS,
  ConsumableOfferId,
  DAILY_REWARD_CONFIG,
  DIAMOND_PACK_OFFERS,
  DIAMOND_TO_COIN_EXCHANGES,
  PERMANENT_IAP_OFFERS,
  PlayStoreSkuId,
  STORE_SKUS,
  StoreCurrency,
  StoreTabId,
  getCosmeticStorePrice,
} from '../data/storeCatalog';
import {
  PROFILE_AVATARS,
  PROFILE_BADGES,
  PROFILE_BANNERS,
  PROFILE_FRAMES,
  PROFILE_NAME_STYLES,
  PROFILE_TITLES,
  isBadgeUnlocked,
  isCosmeticUnlocked,
  isNameStyleUnlocked,
} from '../data/profileCatalog';
import { Lang } from '../engine/types';
import type { CloudProfileController } from '../hooks/useCloudProfile';
import {
  LocalizedPlayProduct,
  PlayPurchaseReceipt,
  consumePlayPurchase,
  isNativeAndroidRuntime,
  purchasePlaySku,
  queryPlayProducts,
  restorePlayPurchases,
  showRewardedAdPlacement,
} from '../utils/monetizationBridge';
import { PlayerProfileState } from '../utils/profileManager';
import {
  activateCosmeticTrial24h,
  applyVerifiedPlayPurchase,
  buyConsumableWithCurrency,
  buyCosmeticWithWallet,
  canClaimDailyStreak,
  claimDailyDiamondAd,
  claimDailyDiamondContract,
  claimDailyFreeCoinsAd,
  claimDailyLoginStreak,
  consumeAdSkipTicket,
  exchangeDiamondsToCoins,
  getEffectiveCosmeticSkus,
  grantConsumableFromAd,
  hasRemoveAdsAccess,
  hasSandboxLabAccess,
  isCosmeticTrialActive,
  normalizeWalletState,
} from '../utils/walletManager';
import { BannerBackdrop } from './BannerBackdrop';
import { OverlayPortal } from './ui/OverlayPortal';

export interface StoreModalProps {
  open: boolean;
  lang: Lang;
  profile: PlayerProfileState;
  cloudAuth?: CloudProfileController;
  initialTab?: StoreTabId;
  activeRunSeed?: number;
  activeRunDay?: number;
  /** True only for real non-sandbox, non-spectator, non-tutorial campaigns. */
  isRealCampaign?: boolean;
  onClose: () => void;
  onUpdateProfile: (updater: (prev: PlayerProfileState) => PlayerProfileState) => void;
}

export const StoreModal: React.FC<StoreModalProps> = ({
  open,
  lang,
  profile,
  cloudAuth,
  initialTab = 'daily',
  activeRunSeed = 1,
  activeRunDay = 1,
  isRealCampaign = true,
  onClose,
  onUpdateProfile,
}) => {
  const isAr = lang === 'ar';
  const [activeTab, setActiveTab] = useState<StoreTabId>(initialTab);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'warn' | 'error'; text: string } | null>(null);
  const [localizedPrices, setLocalizedPrices] = useState<Record<string, LocalizedPlayProduct>>({});

  useEffect(() => {
    if (!open || !isNativeAndroidRuntime()) return;
    let active = true;
    const allSkus = Object.values(STORE_SKUS) as PlayStoreSkuId[];
    void queryPlayProducts(allSkus).then((products) => {
      if (active && Object.keys(products).length > 0) {
        setLocalizedPrices(products);
      }
    });
    return () => {
      active = false;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const wallet = normalizeWalletState(profile.wallet ?? profile.preferences?.wallet);
  const effectiveSkus = getEffectiveCosmeticSkus(profile.entitlements, wallet);
  const removeAdsOwned = hasRemoveAdsAccess(profile.entitlements);
  const sandboxOwned = hasSandboxLabAccess(profile.entitlements);
  const founderOwned = profile.entitlements.includes(STORE_SKUS.founderPack);
  const streakReady = canClaimDailyStreak(wallet);
  const contractEligible = isRealCampaign && activeRunDay >= 3;
  const contractReady = !wallet.daily.diamondContractClaimed && contractEligible;

  const commitWallet = (nextWallet: typeof wallet, msg: string, tone: 'success' | 'warn' | 'error' = 'success') => {
    onUpdateProfile((prev) => ({
      ...prev,
      wallet: nextWallet,
      preferences: { ...prev.preferences, wallet: nextWallet },
      updatedAt: Date.now(),
      syncVersion: prev.syncVersion + 1,
    }));
    setNotice({ tone, text: msg });
  };

  const useCloudWallet = Boolean(cloudAuth?.configured && cloudAuth.isLinked);

  const handleClaimStreak = async () => {
    if (busyKey) return;
    if (useCloudWallet && cloudAuth) {
      setBusyKey('streak');
      try {
        const res = await cloudAuth.walletClaimStreak();
        setNotice({ tone: res.ok ? 'success' : 'warn', text: isAr ? res.messageAr : res.messageEn });
      } finally {
        setBusyKey(null);
      }
      return;
    }
    const res = claimDailyLoginStreak(wallet);
    if (!res.ok) {
      setNotice({ tone: 'warn', text: isAr ? res.messageAr : res.messageEn });
      return;
    }
    commitWallet(res.wallet, isAr ? res.messageAr : res.messageEn, 'success');
  };

  const handleClaimContract = async () => {
    if (busyKey) return;
    if (!contractEligible) {
      setNotice({
        tone: 'warn',
        text: isAr
          ? 'أكمل 3 أيام لعب على الأقل في جولة حقيقية لاستلام المهمة اليومية (+5 💎).'
          : 'Reach Day 3+ in a real campaign to unlock today’s Diamond Contract (+5 💎).',
      });
      return;
    }
    if (useCloudWallet && cloudAuth) {
      setBusyKey('contract');
      try {
        const res = await cloudAuth.walletClaimContract();
        setNotice({ tone: res.ok ? 'success' : 'warn', text: isAr ? res.messageAr : res.messageEn });
      } finally {
        setBusyKey(null);
      }
      return;
    }
    const res = claimDailyDiamondContract(wallet, contractEligible);
    if (!res.ok) {
      setNotice({ tone: 'warn', text: isAr ? res.messageAr : res.messageEn });
      return;
    }
    commitWallet(res.wallet, isAr ? res.messageAr : res.messageEn, 'success');
  };

  const handleWatchDailyCoinsAd = async (useSkip: boolean = false) => {
    if (busyKey) return;
    setBusyKey('daily_coins');
    try {
      let curWallet = wallet;
      if (useSkip) {
        const sk = consumeAdSkipTicket(curWallet);
        if (!sk.ok) {
          setNotice({ tone: 'warn', text: isAr ? sk.messageAr : sk.messageEn });
          return;
        }
        curWallet = sk.wallet;
      } else {
        const ad = await showRewardedAdPlacement('daily_coins');
        if (!ad.ok || !ad.rewarded) {
          setNotice({ tone: 'warn', text: isAr ? ad.messageAr : ad.messageEn });
          return;
        }
      }
      if (useCloudWallet && cloudAuth?.walletCreditAdReward) {
        const cloudRes = await cloudAuth.walletCreditAdReward({
          rewardType: 'daily_coins',
          useSkip,
        });
        setNotice({
          tone: cloudRes.ok ? 'success' : 'warn',
          text: isAr ? cloudRes.messageAr : cloudRes.messageEn,
        });
        return;
      }
      const res = claimDailyFreeCoinsAd(curWallet);
      if (!res.ok) {
        setNotice({ tone: 'warn', text: isAr ? res.messageAr : res.messageEn });
        return;
      }
      commitWallet(res.wallet, isAr ? res.messageAr : res.messageEn, 'success');
    } finally {
      setBusyKey(null);
    }
  };

  const handleWatchDailyDiamondAd = async (useSkip: boolean = false) => {
    if (busyKey) return;
    setBusyKey('daily_diamond');
    try {
      let curWallet = wallet;
      if (useSkip) {
        const sk = consumeAdSkipTicket(curWallet);
        if (!sk.ok) {
          setNotice({ tone: 'warn', text: isAr ? sk.messageAr : sk.messageEn });
          return;
        }
        curWallet = sk.wallet;
      } else {
        const ad = await showRewardedAdPlacement('daily_diamond_vault');
        if (!ad.ok || !ad.rewarded) {
          setNotice({ tone: 'warn', text: isAr ? ad.messageAr : ad.messageEn });
          return;
        }
      }
      if (useCloudWallet && cloudAuth?.walletCreditAdReward) {
        const cloudRes = await cloudAuth.walletCreditAdReward({
          rewardType: 'daily_diamond',
          useSkip,
        });
        setNotice({
          tone: cloudRes.ok ? 'success' : 'warn',
          text: isAr ? cloudRes.messageAr : cloudRes.messageEn,
        });
        return;
      }
      const res = claimDailyDiamondAd(curWallet);
      if (!res.ok) {
        setNotice({ tone: 'warn', text: isAr ? res.messageAr : res.messageEn });
        return;
      }
      commitWallet(res.wallet, isAr ? res.messageAr : res.messageEn, 'success');
    } finally {
      setBusyKey(null);
    }
  };

  const handlePlayPurchase = async (skuId: PlayStoreSkuId) => {
    if (busyKey) return;
    setBusyKey(skuId);
    try {
      // Verify-Before-Consume (P0-2): defer Google Play consumption until Supabase verifies & credits
      const res = await purchasePlaySku(skuId, {
        allowDevSimulation: false,
        deferConsume: useCloudWallet,
      });
      if (!res.ok) {
        setNotice({ tone: 'warn', text: isAr ? res.messageAr : res.messageEn });
        return;
      }
      if (useCloudWallet && cloudAuth?.walletRecordPlayPurchase) {
        const cloudRes = await cloudAuth.walletRecordPlayPurchase({
          skuId,
          purchaseToken: res.purchaseToken,
          orderId: res.orderId,
        });
        if (cloudRes.ok) {
          if (res.needsConsume && res.purchaseToken) {
            await consumePlayPurchase(res.purchaseToken);
          }
          setNotice({ tone: 'success', text: isAr ? cloudRes.messageAr : cloudRes.messageEn });
          return;
        }
        // Fail closed for cloud accounts & keep Play purchase unconsumed so Restore Purchases recovers it safely
        setNotice({ tone: 'error', text: isAr ? cloudRes.messageAr : cloudRes.messageEn });
        return;
      }
      const applied = applyVerifiedPlayPurchase(profile.entitlements, wallet, skuId);
      onUpdateProfile((prev) => ({
        ...prev,
        entitlements: applied.entitlements,
        wallet: applied.wallet,
        preferences: { ...prev.preferences, wallet: applied.wallet },
        updatedAt: Date.now(),
        syncVersion: prev.syncVersion + 1,
      }));
      setNotice({ tone: 'success', text: isAr ? applied.messageAr : applied.messageEn });
    } finally {
      setBusyKey(null);
    }
  };

  const handleRestorePurchases = async () => {
    if (busyKey) return;
    setBusyKey('restore');
    try {
      const res = await restorePlayPurchases({ deferConsume: useCloudWallet });
      if (!res.ok) {
        setNotice({ tone: 'warn', text: isAr ? res.messageAr : res.messageEn });
        return;
      }
      if (useCloudWallet && cloudAuth?.walletRecordPlayPurchase) {
        const receiptsToVerify: PlayPurchaseReceipt[] =
          res.receipts && res.receipts.length > 0
            ? res.receipts
            : res.ownedSkus.map((skuId): PlayPurchaseReceipt => ({ skuId, needsConsume: false }));

        if (receiptsToVerify.length === 0) {
          setNotice({ tone: 'warn', text: isAr ? res.messageAr : res.messageEn });
          return;
        }

        let verifiedCount = 0;
        let lastErrorMsg = '';
        for (const rec of receiptsToVerify) {
          const cloudRes = await cloudAuth.walletRecordPlayPurchase({
            skuId: rec.skuId,
            purchaseToken: rec.purchaseToken,
            orderId: rec.orderId,
          });
          if (cloudRes.ok) {
            verifiedCount += 1;
            if (rec.needsConsume && rec.purchaseToken) {
              await consumePlayPurchase(rec.purchaseToken);
            }
          } else {
            lastErrorMsg = isAr ? cloudRes.messageAr : cloudRes.messageEn;
          }
        }

        if (verifiedCount > 0 && !lastErrorMsg) {
          setNotice({ tone: 'success', text: isAr ? res.messageAr : res.messageEn });
        } else if (verifiedCount > 0) {
          setNotice({
            tone: 'warn',
            text: isAr
              ? `تمت استعادة ${verifiedCount} عنصرًا، لكن تعذّر التحقق من عنصر آخر: ${lastErrorMsg}`
              : `Restored ${verifiedCount} item(s), while another failed verification: ${lastErrorMsg}`,
          });
        } else {
          setNotice({
            tone: 'error',
            text:
              lastErrorMsg ||
              (isAr ? 'تعذّر التحقق من المشتريات على الخادم.' : 'Could not verify restored purchases on server.'),
          });
        }
        return;
      }
      let nextEnts = [...profile.entitlements];
      let nextWallet = wallet;
      for (const sku of res.ownedSkus) {
        const applied = applyVerifiedPlayPurchase(nextEnts, nextWallet, sku);
        nextEnts = applied.entitlements;
        nextWallet = applied.wallet;
      }
      onUpdateProfile((prev) => ({
        ...prev,
        entitlements: nextEnts,
        wallet: nextWallet,
        preferences: { ...prev.preferences, wallet: nextWallet },
        updatedAt: Date.now(),
        syncVersion: prev.syncVersion + 1,
      }));
      setNotice({ tone: 'success', text: isAr ? res.messageAr : res.messageEn });
    } finally {
      setBusyKey(null);
    }
  };

  const handleBuyConsumable = async (offerId: ConsumableOfferId, currency: StoreCurrency) => {
    if (busyKey) return;
    if (useCloudWallet && cloudAuth) {
      setBusyKey(`cons_${offerId}`);
      try {
        const res = await cloudAuth.walletBuyConsumable(offerId, currency, activeRunSeed);
        setNotice({ tone: res.ok ? 'success' : 'warn', text: isAr ? res.messageAr : res.messageEn });
      } finally {
        setBusyKey(null);
      }
      return;
    }
    const res = buyConsumableWithCurrency(wallet, offerId, currency, { runSeed: activeRunSeed });
    if (!res.ok) {
      setNotice({ tone: 'warn', text: isAr ? res.messageAr : res.messageEn });
      return;
    }
    commitWallet(res.wallet, isAr ? res.messageAr : res.messageEn, 'success');
  };

  const MAX_CONSUMABLE_ADS_PER_DAY = 4;
  const consumableAdsUsed = wallet.daily.consumableAdsWatched ?? 0;
  const consumableAdCapReached = consumableAdsUsed >= MAX_CONSUMABLE_ADS_PER_DAY;

  const handleConsumableAd = async (offerId: ConsumableOfferId, useSkip: boolean = false) => {
    if (busyKey) return;
    if (consumableAdCapReached) {
      setNotice({
        tone: 'warn',
        text: isAr
          ? `وصلت للحد اليومي لإعلانات المستهلكات (${MAX_CONSUMABLE_ADS_PER_DAY}/${MAX_CONSUMABLE_ADS_PER_DAY}) — يتجدد عند منتصف الليل UTC.`
          : `Daily limit reached for consumable ad rewards (${MAX_CONSUMABLE_ADS_PER_DAY}/${MAX_CONSUMABLE_ADS_PER_DAY}) — resets at midnight UTC.`,
      });
      return;
    }
    setBusyKey(`ad_${offerId}`);
    try {
      let curWallet = wallet;
      if (useSkip) {
        const sk = consumeAdSkipTicket(curWallet);
        if (!sk.ok) {
          setNotice({ tone: 'warn', text: isAr ? sk.messageAr : sk.messageEn });
          return;
        }
        curWallet = sk.wallet;
      } else {
        const placement =
          offerId === 'rewind_1'
            ? 'rewind_ticket'
            : offerId === 'auto_logistics_run'
            ? 'auto_logistics_10d'
            : offerId === 'second_chance_1'
            ? 'second_chance'
            : 'double_run_rewards';
        const ad = await showRewardedAdPlacement(placement);
        if (!ad.ok || !ad.rewarded) {
          setNotice({ tone: 'warn', text: isAr ? ad.messageAr : ad.messageEn });
          return;
        }
      }
      if (useCloudWallet && cloudAuth?.walletCreditAdReward) {
        const cloudRes = await cloudAuth.walletCreditAdReward({
          rewardType: 'consumable_ad',
          useSkip,
          offerId,
          runSeed: activeRunSeed,
          currentDay: activeRunDay,
        });
        setNotice({
          tone: cloudRes.ok ? 'success' : 'warn',
          text: isAr ? cloudRes.messageAr : cloudRes.messageEn,
        });
        return;
      }
      const res = grantConsumableFromAd(curWallet, offerId, {
        runSeed: activeRunSeed,
        currentDay: activeRunDay,
      });
      if (!res.ok) {
        setNotice({ tone: 'warn', text: isAr ? res.messageAr : res.messageEn });
        return;
      }
      commitWallet(res.wallet, isAr ? res.messageAr : res.messageEn, 'success');
    } finally {
      setBusyKey(null);
    }
  };

  const handleExchange = async (offerId: 'ex_25' | 'ex_100' | 'ex_300') => {
    if (busyKey) return;
    if (useCloudWallet && cloudAuth) {
      setBusyKey(`ex_${offerId}`);
      try {
        const res = await cloudAuth.walletExchange(offerId);
        setNotice({ tone: res.ok ? 'success' : 'warn', text: isAr ? res.messageAr : res.messageEn });
      } finally {
        setBusyKey(null);
      }
      return;
    }
    const res = exchangeDiamondsToCoins(wallet, offerId);
    if (!res.ok) {
      setNotice({ tone: 'warn', text: isAr ? res.messageAr : res.messageEn });
      return;
    }
    commitWallet(res.wallet, isAr ? res.messageAr : res.messageEn, 'success');
  };

  const premiumCosmetics: Array<{
    skuId: string;
    kindAr: string;
    kindEn: string;
    nameAr: string;
    nameEn: string;
    price: NonNullable<ReturnType<typeof getCosmeticStorePrice>>;
    owned: boolean;
    trialActive: boolean;
    bannerId?: string;
    bannerBgClass?: string;
    bannerBorderClass?: string;
  }> = [
    ...PROFILE_BANNERS.filter((x) => x.tier === 'premium' && x.skuId).map((x) => ({
      skuId: x.skuId!,
      kindAr: 'خلفية',
      kindEn: 'Banner',
      nameAr: x.nameAr,
      nameEn: x.nameEn,
      bannerId: x.id,
      bannerBgClass: x.bgClass,
      bannerBorderClass: x.borderClass,
      price: getCosmeticStorePrice(x)!,
      owned: isCosmeticUnlocked(x, profile.unlockedAchievements, profile.entitlements, effectiveSkus),
      trialActive: isCosmeticTrialActive(wallet, x.skuId),
    })),
    ...PROFILE_AVATARS.filter((x) => x.tier === 'premium' && x.skuId).map((x) => ({
      skuId: x.skuId!,
      kindAr: 'صورة/شعار',
      kindEn: 'Portrait',
      nameAr: x.nameAr,
      nameEn: x.nameEn,
      price: getCosmeticStorePrice(x)!,
      owned: isCosmeticUnlocked(x, profile.unlockedAchievements, profile.entitlements, effectiveSkus),
      trialActive: isCosmeticTrialActive(wallet, x.skuId),
    })),
    ...PROFILE_FRAMES.filter((x) => x.tier === 'premium' && x.skuId).map((x) => ({
      skuId: x.skuId!,
      kindAr: 'إطار',
      kindEn: 'Frame',
      nameAr: x.nameAr,
      nameEn: x.nameEn,
      price: getCosmeticStorePrice(x)!,
      owned: isCosmeticUnlocked(x, profile.unlockedAchievements, profile.entitlements, effectiveSkus),
      trialActive: isCosmeticTrialActive(wallet, x.skuId),
    })),
    ...PROFILE_TITLES.filter((x) => x.tier === 'premium' && x.skuId).map((x) => ({
      skuId: x.skuId!,
      kindAr: 'لقب',
      kindEn: 'Title',
      nameAr: x.labelAr,
      nameEn: x.labelEn,
      price: getCosmeticStorePrice(x)!,
      owned: isCosmeticUnlocked(x, profile.unlockedAchievements, profile.entitlements, effectiveSkus),
      trialActive: isCosmeticTrialActive(wallet, x.skuId),
    })),
    ...PROFILE_NAME_STYLES.filter((x) => x.tier === 'premium' && x.skuId).map((x) => ({
      skuId: x.skuId!,
      kindAr: 'خط اسم',
      kindEn: 'Name Style',
      nameAr: x.nameAr,
      nameEn: x.nameEn,
      price: getCosmeticStorePrice(x)!,
      owned: isNameStyleUnlocked(x, profile.unlockedAchievements, profile.entitlements, effectiveSkus),
      trialActive: isCosmeticTrialActive(wallet, x.skuId),
    })),
    ...PROFILE_BADGES.filter((x) => x.tier === 'premium' && x.skuId && getCosmeticStorePrice(x) !== null).map((x) => ({
      skuId: x.skuId!,
      kindAr: 'شارة',
      kindEn: 'Badge',
      nameAr: x.labelAr,
      nameEn: x.labelEn,
      price: getCosmeticStorePrice(x)!,
      owned: isBadgeUnlocked(x, profile.unlockedAchievements, profile.entitlements, effectiveSkus),
      trialActive: isCosmeticTrialActive(wallet, x.skuId),
    })),
  ];

  const handleBuyCosmetic = async (skuId: string, price: ReturnType<typeof getCosmeticStorePrice>, currency: StoreCurrency) => {
    if (!price || busyKey) return;
    if (useCloudWallet && cloudAuth) {
      setBusyKey(`cos_${skuId}`);
      try {
        const res = await cloudAuth.walletBuyCosmetic(skuId, currency);
        setNotice({ tone: res.ok ? 'success' : 'warn', text: isAr ? res.messageAr : res.messageEn });
      } finally {
        setBusyKey(null);
      }
      return;
    }
    const res = buyCosmeticWithWallet(wallet, skuId, price, currency);
    if (!res.ok) {
      setNotice({ tone: 'warn', text: isAr ? res.messageAr : res.messageEn });
      return;
    }
    commitWallet(res.wallet, isAr ? res.messageAr : res.messageEn, 'success');
  };

  const handleTrialCosmetic = async (skuId: string) => {
    if (busyKey) return;
    setBusyKey(`trial_${skuId}`);
    try {
      const ad = await showRewardedAdPlacement('cosmetic_trial_24h');
      if (!ad.ok || !ad.rewarded) {
        setNotice({ tone: 'warn', text: isAr ? ad.messageAr : ad.messageEn });
        return;
      }
      if (useCloudWallet && cloudAuth?.walletCreditAdReward) {
        const cloudRes = await cloudAuth.walletCreditAdReward({
          rewardType: 'trial_cosmetic',
          trialSku: skuId,
        });
        setNotice({
          tone: cloudRes.ok ? 'success' : 'warn',
          text: isAr ? cloudRes.messageAr : cloudRes.messageEn,
        });
        return;
      }
      const res = activateCosmeticTrial24h(wallet, skuId);
      commitWallet(res.wallet, isAr ? res.messageAr : res.messageEn, 'success');
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <OverlayPortal>
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        data-store-modal="true"
        role="dialog"
        aria-modal="true"
        aria-label={isAr ? 'خزنة ومتجر DISORDER' : 'DISORDER Syndicate Vault & Store'}
        onClick={onClose}
        className="fixed inset-0 z-[106] bg-black/82 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-4xl max-h-[90dvh] flex flex-col rounded-2xl border border-amber-500/40 bg-zinc-950/98 shadow-[0_24px_80px_rgba(0,0,0,0.9)] overflow-hidden"
        >
          {/* Header + Live Balances */}
          <div className="relative px-4 py-3.5 pe-14 border-b border-zinc-800/90 bg-gradient-to-r from-zinc-950 via-amber-950/25 to-cyan-950/20 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 shrink-0">
            <div className="min-w-0">
              <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-amber-400 font-bold">
                {isAr ? 'خزنة النقابة والمتجر الرسمي' : 'SYNDICATE VAULT & STORE'}
              </div>
              <h2 className="font-black text-base sm:text-lg text-zinc-100 mt-0.5 leading-snug">
                {isAr ? 'العملات، الألماس، والتسهيلات' : 'Coins, Diamonds & Repeatable Passes'}
              </h2>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div
                data-store-coins-balance="true"
                className="px-2.5 py-1.5 rounded-xl bg-amber-950/50 border border-amber-400/45 font-mono text-xs font-black text-amber-200 inline-flex items-center gap-1.5"
              >
                <Coins className="w-3.5 h-3.5 text-amber-400" />
                <span>{wallet.coins.toLocaleString('en-US')}</span>
              </div>
              <div
                data-store-diamonds-balance="true"
                className="px-2.5 py-1.5 rounded-xl bg-cyan-950/50 border border-cyan-400/45 font-mono text-xs font-black text-cyan-200 inline-flex items-center gap-1.5"
              >
                <Gem className="w-3.5 h-3.5 text-cyan-300" />
                <span>{wallet.diamonds.toLocaleString('en-US')}</span>
              </div>
            </div>

            <button
              type="button"
              data-store-close="true"
              onClick={onClose}
              aria-label={isAr ? 'إغلاق' : 'Close'}
              className="absolute top-3 end-3 min-w-[36px] min-h-[36px] rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700/80 text-zinc-300 hover:text-white flex items-center justify-center cursor-pointer transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Navigation Tabs */}
          <div className="px-3 py-2 border-b border-zinc-800/80 bg-zinc-950/90 flex items-center gap-1.5 overflow-x-auto shrink-0">
            {(
              [
                { id: 'daily', icon: Gift, ar: 'مكافآت يومية', en: 'Daily & Free', dot: streakReady || contractReady },
                { id: 'vip', icon: Crown, ar: 'الألماس وVIP', en: 'Diamonds & VIP', dot: false },
                { id: 'consumables', icon: Ticket, ar: 'تسهيلات وتذاكر', en: 'Passes & Tickets', dot: false },
                { id: 'cosmetics', icon: Sparkles, ar: `المظاهر (${premiumCosmetics.length})`, en: `Cosmetics (${premiumCosmetics.length})`, dot: false },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  data-store-tab={t.id}
                  onClick={() => setActiveTab(t.id)}
                  className={`relative min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition ${
                    active
                      ? 'bg-amber-500/20 border-amber-400/65 text-amber-200'
                      : 'bg-zinc-900/80 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{isAr ? t.ar : t.en}</span>
                  {t.dot && <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />}
                </button>
              );
            })}
          </div>

          {notice && (
            <div
              data-store-notice="true"
              className={`mx-4 mt-3 px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 shrink-0 ${
                notice.tone === 'success'
                  ? 'bg-emerald-950/50 border-emerald-500/45 text-emerald-200'
                  : notice.tone === 'error'
                  ? 'bg-rose-950/50 border-rose-500/45 text-rose-200'
                  : 'bg-amber-950/45 border-amber-500/45 text-amber-200'
              }`}
            >
              <span className="min-w-0 break-words">{notice.text}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Content Panel */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* TAB 1: DAILY & FREE */}
            {activeTab === 'daily' && (
              <div data-store-panel="daily" className="space-y-4">
                <div className="rounded-2xl border border-amber-500/35 bg-gradient-to-br from-amber-950/30 via-zinc-900/70 to-zinc-950 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-black text-sm text-amber-200">
                        {isAr ? 'سلسلة الدخول اليومي (7 أيام)' : '7-Day Login Streak'}
                      </div>
                      <div className="text-[11px] text-zinc-400">
                        {isAr
                          ? 'الأيام 1–6 تمنح عملات ذهبية، واليوم السابع يمنح +15 💎 ألماس!'
                          : 'Days 1–6 award Coins; Day 7 awards +15 💎 Diamonds!'}
                      </div>
                    </div>
                    <button
                      type="button"
                      data-store-claim-streak="true"
                      disabled={!streakReady}
                      onClick={() => void handleClaimStreak()}
                      className="min-h-[38px] px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-zinc-950 font-black text-xs cursor-pointer transition"
                    >
                      {streakReady
                        ? isAr ? 'استلام مكافأة اليوم' : 'Claim Today'
                        : isAr ? 'تم الاستلام ✓' : 'Claimed ✓'}
                    </button>
                  </div>
                  <div className="grid grid-cols-7 gap-1.5">
                    {DAILY_REWARD_CONFIG.streakRewards.map((sr) => {
                      const claimed = sr.day <= wallet.streakDay;
                      const isNext = streakReady && sr.day === (wallet.streakDay % 7) + 1;
                      return (
                        <div
                          key={sr.day}
                          className={`rounded-xl border p-2 text-center font-mono ${
                            claimed
                              ? 'bg-emerald-950/45 border-emerald-500/45 text-emerald-200'
                              : isNext
                              ? 'bg-amber-500/20 border-amber-400 text-amber-100 ring-1 ring-amber-400/50'
                              : 'bg-zinc-950/70 border-zinc-800 text-zinc-400'
                          }`}
                        >
                          <div className="text-[9px] opacity-75">D{sr.day}</div>
                          <div className="text-[11px] font-black mt-0.5">
                            +{sr.amount} {sr.currency === 'diamonds' ? '💎' : '🪙'}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="rounded-2xl border border-cyan-500/35 bg-cyan-950/20 p-4 flex flex-col justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs font-black text-cyan-200">
                        <span>{isAr ? 'خزنة الألماس اليومية' : 'Daily Diamond Vault'}</span>
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/35">
                          {wallet.daily.diamondAdsWatched}/{DAILY_REWARD_CONFIG.dailyDiamondAdMaxPerDay}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400">
                        {isAr
                          ? 'إعلان واحد فقط يوميًا يمنح +5 💎 ألماس.'
                          : 'Limited to 1 ad per day for +5 💎 Diamonds.'}
                      </p>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        data-store-diamond-ad="true"
                        disabled={
                          busyKey !== null ||
                          wallet.daily.diamondAdsWatched >= DAILY_REWARD_CONFIG.dailyDiamondAdMaxPerDay
                        }
                        onClick={() => void handleWatchDailyDiamondAd(false)}
                        className="flex-1 min-h-[36px] rounded-xl bg-cyan-500/20 hover:bg-cyan-500/35 disabled:opacity-40 border border-cyan-400/50 text-cyan-100 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>{isAr ? 'إعلان ← +5 💎' : 'Watch Ad → +5 💎'}</span>
                      </button>
                      {wallet.adSkipTickets > 0 && wallet.daily.diamondAdsWatched < DAILY_REWARD_CONFIG.dailyDiamondAdMaxPerDay && (
                        <button
                          type="button"
                          onClick={() => void handleWatchDailyDiamondAd(true)}
                          className="px-2.5 min-h-[36px] rounded-xl bg-fuchsia-500/20 hover:bg-fuchsia-500/35 border border-fuchsia-400/45 text-fuchsia-200 font-bold text-[10px] cursor-pointer"
                        >
                          {isAr ? 'تخطي' : 'Skip'}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-emerald-500/35 bg-emerald-950/20 p-4 flex flex-col justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs font-black text-emerald-200">
                        <span>{isAr ? 'مهمة الألماس اليومية' : 'Daily Diamond Contract'}</span>
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/35">
                          {wallet.daily.diamondContractClaimed ? '1/1' : '0/1'}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400">
                        {isAr
                          ? 'العب حتى اليوم 3+ في جولة حقيقية لتحصل على +5 💎 (الحد اليومي المجاني: 10 💎).'
                          : 'Reach Day 3+ in a real campaign for +5 💎 (Daily free cap: 10 💎).'}
                      </p>
                    </div>
                    <button
                      type="button"
                      data-store-diamond-contract="true"
                      disabled={wallet.daily.diamondContractClaimed}
                      onClick={() => void handleClaimContract()}
                      className="w-full min-h-[36px] rounded-xl bg-emerald-500/20 hover:bg-emerald-500/35 disabled:opacity-40 border border-emerald-400/50 text-emerald-100 font-bold text-xs cursor-pointer transition"
                    >
                      {wallet.daily.diamondContractClaimed
                        ? isAr ? 'تم الاستلام ✓' : 'Claimed ✓'
                        : isAr ? 'استلام +5 💎' : 'Claim +5 💎'}
                    </button>
                  </div>

                  <div className="rounded-2xl border border-amber-500/35 bg-amber-950/20 p-4 flex flex-col justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs font-black text-amber-200">
                        <span>{isAr ? 'عملات مجانية بالإعلانات' : 'Free Coins via Ads'}</span>
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/35">
                          {wallet.daily.freeCoinsAdsWatched}/{DAILY_REWARD_CONFIG.dailyCoinsAdMaxPerDay}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400">
                        {isAr
                          ? 'شاهد إعلانًا واحصل على +120 🪙 (حتى 5 إعلانات يوميًا).'
                          : 'Watch an ad for +120 🪙 Coins (up to 5 times daily).'}
                      </p>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        data-store-coins-ad="true"
                        disabled={
                          busyKey !== null ||
                          wallet.daily.freeCoinsAdsWatched >= DAILY_REWARD_CONFIG.dailyCoinsAdMaxPerDay
                        }
                        onClick={() => void handleWatchDailyCoinsAd(false)}
                        className="flex-1 min-h-[36px] rounded-xl bg-amber-500/20 hover:bg-amber-500/35 disabled:opacity-40 border border-amber-400/50 text-amber-100 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>{isAr ? 'إعلان ← +120 🪙' : 'Watch Ad → +120 🪙'}</span>
                      </button>
                      {wallet.adSkipTickets > 0 && wallet.daily.freeCoinsAdsWatched < DAILY_REWARD_CONFIG.dailyCoinsAdMaxPerDay && (
                        <button
                          type="button"
                          onClick={() => void handleWatchDailyCoinsAd(true)}
                          className="px-2.5 min-h-[36px] rounded-xl bg-fuchsia-500/20 hover:bg-fuchsia-500/35 border border-fuchsia-400/45 text-fuchsia-200 font-bold text-[10px] cursor-pointer"
                        >
                          {isAr ? 'تخطي' : 'Skip'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: DIAMONDS & VIP (GOOGLE PLAY BILLING) */}
            {activeTab === 'vip' && (
              <div data-store-panel="vip" className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {PERMANENT_IAP_OFFERS.map((offer) => {
                    const isOwned =
                      (offer.skuId === STORE_SKUS.removeAds && removeAdsOwned) ||
                      (offer.skuId === STORE_SKUS.sandboxPro && sandboxOwned) ||
                      (offer.skuId === STORE_SKUS.founderPack && founderOwned);
                    return (
                      <div
                        key={offer.skuId}
                        data-store-iap-card={offer.skuId}
                        className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 ${
                          offer.featured
                            ? 'bg-gradient-to-br from-amber-950/55 via-zinc-900/90 to-fuchsia-950/35 border-amber-400/70 shadow-[0_0_24px_rgba(251,191,36,0.15)]'
                            : offer.skuId === STORE_SKUS.sandboxPro
                            ? 'bg-gradient-to-br from-fuchsia-950/35 via-zinc-900/85 to-zinc-950 border-fuchsia-500/45'
                            : 'bg-zinc-900/80 border-zinc-700/80'
                        }`}
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-black text-sm text-zinc-100 inline-flex items-center gap-1.5">
                              {offer.skuId === STORE_SKUS.sandboxPro ? (
                                <FlaskConical className="w-4 h-4 text-fuchsia-400 shrink-0" />
                              ) : (
                                <Crown className="w-4 h-4 text-amber-400 shrink-0" />
                              )}
                              <span>{isAr ? offer.titleAr : offer.titleEn}</span>
                            </span>
                            {offer.badgeEn && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-200 font-mono text-[9px] font-black shrink-0">
                                {isAr ? offer.badgeAr : offer.badgeEn}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-zinc-400 leading-relaxed">
                            {isAr ? offer.subtitleAr : offer.subtitleEn}
                          </p>
                          <ul className="space-y-1 text-[11px] text-zinc-300 list-disc ps-4">
                            {(isAr ? offer.bulletsAr : offer.bulletsEn).map((b, idx) => (
                              <li key={idx}>{b}</li>
                            ))}
                          </ul>
                        </div>
                        <button
                          type="button"
                          data-store-buy-sku={offer.skuId}
                          disabled={isOwned || busyKey !== null}
                          onClick={() => void handlePlayPurchase(offer.skuId)}
                          className={`w-full min-h-[38px] rounded-xl font-black text-xs cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed transition ${
                            isOwned
                              ? 'bg-emerald-950/50 border border-emerald-500/45 text-emerald-300'
                              : offer.featured
                              ? 'bg-amber-400 hover:bg-amber-300 text-zinc-950'
                              : 'bg-zinc-100 hover:bg-white text-zinc-950'
                          }`}
                        >
                          {isOwned
                            ? isAr ? 'مملوك ومفعّل ✓' : 'OWNED ✓'
                            : busyKey === offer.skuId
                            ? isAr ? 'جاري الاتصال بـ Google Play...' : 'Connecting to Google Play...'
                            : `${isAr ? 'شراء' : 'Buy'} • ${localizedPrices[offer.skuId]?.formattedPrice || offer.priceUsd}`}
                        </button>
                      </div>
                    );
                  })}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-extrabold text-xs uppercase tracking-wider text-cyan-300">
                      {isAr ? 'باقات شحن الألماس (Google Play)' : 'Diamond Vault Packs (Google Play)'}
                    </h3>
                    <button
                      type="button"
                      data-store-restore-btn="true"
                      disabled={busyKey !== null}
                      onClick={() => void handleRestorePurchases()}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[11px] font-bold text-zinc-300 cursor-pointer transition"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>{isAr ? 'استعادة المشتريات' : 'Restore Purchases'}</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {DIAMOND_PACK_OFFERS.map((pack) => (
                      <button
                        key={pack.skuId}
                        type="button"
                        data-store-buy-sku={pack.skuId}
                        disabled={busyKey !== null}
                        onClick={() => void handlePlayPurchase(pack.skuId)}
                        className={`rounded-2xl border p-3.5 text-center space-y-2 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed transition ${
                          pack.popular
                            ? 'bg-cyan-950/40 border-cyan-400/70 hover:bg-cyan-900/45'
                            : pack.whale
                            ? 'bg-gradient-to-br from-amber-950/40 to-cyan-950/40 border-amber-400/65 hover:border-amber-300'
                            : 'bg-zinc-900/80 border-zinc-800 hover:border-cyan-500/45'
                        }`}
                      >
                        <div className="flex items-center justify-center gap-1.5">
                          <Gem className="w-4 h-4 text-cyan-300" />
                          <span className="font-mono font-black text-lg text-zinc-100">
                            {pack.diamonds.toLocaleString('en-US')}
                          </span>
                          {pack.bonusLabel && (
                            <span className="text-[9.5px] font-mono font-black px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-300">
                              {pack.bonusLabel}
                            </span>
                          )}
                        </div>
                        <div className="py-1 rounded-lg bg-cyan-500/20 border border-cyan-400/40 font-mono font-black text-xs text-cyan-100">
                          {busyKey === pack.skuId ? (isAr ? 'جاري الاتصال...' : 'Loading...') : (localizedPrices[pack.skuId]?.formattedPrice || pack.priceUsd)}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-xs text-amber-300">
                      {isAr ? 'تحويل الألماس ← عملات ذهبية (اتجاه واحد فقط)' : 'Exchange Diamonds → Coins (One-Way Only)'}
                    </span>
                    <span className="text-[10px] font-mono text-zinc-500">
                      {isAr ? 'لا يمكن تحويل العملات إلى ألماس' : 'Coins cannot convert to Diamonds'}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {DIAMOND_TO_COIN_EXCHANGES.map((ex) => (
                      <button
                        key={ex.id}
                        type="button"
                        data-store-exchange={ex.id}
                        onClick={() => void handleExchange(ex.id)}
                        className="rounded-xl border border-amber-500/30 bg-zinc-950/80 hover:bg-amber-950/35 p-2.5 text-center space-y-1 cursor-pointer transition"
                      >
                        <div className="font-mono font-black text-xs text-amber-200">
                          +{ex.coinsGrant.toLocaleString('en-US')} 🪙
                        </div>
                        <div className="font-mono text-[11px] font-bold text-cyan-300">
                          {ex.diamondsCost} 💎 {ex.bonusTag ? `(${ex.bonusTag})` : ''}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: REPEATABLE PASSES & CONSUMABLE TICKETS */}
            {activeTab === 'consumables' && (
              <div data-store-panel="consumables" className="space-y-3">
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 px-3 py-2 flex flex-wrap items-center gap-3 text-[11px] font-mono text-zinc-300">
                  <span>{isAr ? `تذاكر Rewind: ${wallet.rewindTickets}` : `Rewind: ${wallet.rewindTickets}`}</span>
                  <span>•</span>
                  <span>{isAr ? `تخطي إعلان: ${wallet.adSkipTickets}` : `Ad-Skip: ${wallet.adSkipTickets}`}</span>
                  <span>•</span>
                  <span>{isAr ? `فرصة ثانية: ${wallet.secondChanceTokens}` : `2nd Chance: ${wallet.secondChanceTokens}`}</span>
                  <span>•</span>
                  <span>{isAr ? `مضاعِف 2×: ${wallet.doubleRunTokens}` : `2× Run: ${wallet.doubleRunTokens}`}</span>
                  <span>•</span>
                  <span>
                    {isAr
                      ? `خانات الحفظ: ${DAILY_REWARD_CONFIG.baseFreeSaveSlots + wallet.extraSaveSlots}/10`
                      : `Save Slots: ${DAILY_REWARD_CONFIG.baseFreeSaveSlots + wallet.extraSaveSlots}/10`}
                  </span>
                  <span>•</span>
                  <span className={consumableAdCapReached ? 'text-amber-300 font-bold' : 'text-emerald-300'}>
                    {isAr
                      ? `إعلانات اليوم: ${consumableAdsUsed}/${MAX_CONSUMABLE_ADS_PER_DAY}`
                      : `Daily Ads: ${consumableAdsUsed}/${MAX_CONSUMABLE_ADS_PER_DAY}`}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {CONSUMABLE_OFFERS.map((item) => (
                    <div
                      key={item.id}
                      data-store-consumable={item.id}
                      className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-3.5 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-extrabold text-xs text-zinc-100">
                            {isAr ? item.titleAr : item.titleEn}
                          </span>
                          {item.badgeEn && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 text-amber-200 font-mono text-[9px] font-bold shrink-0">
                              {isAr ? item.badgeAr : item.badgeEn}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-zinc-400 leading-relaxed">
                          {isAr ? item.descAr : item.descEn}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {item.coinsCost && (
                          <button
                            type="button"
                            onClick={() => void handleBuyConsumable(item.id, 'coins')}
                            className="flex-1 min-h-[34px] px-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/30 border border-amber-400/45 text-amber-200 font-mono font-bold text-[11px] cursor-pointer transition"
                          >
                            {item.coinsCost.toLocaleString('en-US')} 🪙
                          </button>
                        )}
                        {item.diamondsCost && (
                          <button
                            type="button"
                            onClick={() => void handleBuyConsumable(item.id, 'diamonds')}
                            className="flex-1 min-h-[34px] px-2.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/30 border border-cyan-400/45 text-cyan-200 font-mono font-bold text-[11px] cursor-pointer transition"
                          >
                            {item.diamondsCost} 💎
                          </button>
                        )}
                        {item.allowRewardedAd && (
                          <>
                            <button
                              type="button"
                              disabled={busyKey !== null || consumableAdCapReached}
                              onClick={() => void handleConsumableAd(item.id, false)}
                              className="flex-1 min-h-[34px] px-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/30 disabled:opacity-45 disabled:cursor-not-allowed border border-emerald-400/45 text-emerald-200 font-bold text-[10.5px] inline-flex items-center justify-center gap-1 cursor-pointer transition"
                            >
                              <Play className="w-3 h-3 shrink-0" />
                              <span>
                                {consumableAdCapReached
                                  ? isAr
                                    ? `الحد اليومي (${MAX_CONSUMABLE_ADS_PER_DAY}/${MAX_CONSUMABLE_ADS_PER_DAY})`
                                    : `Daily Cap (${MAX_CONSUMABLE_ADS_PER_DAY}/${MAX_CONSUMABLE_ADS_PER_DAY})`
                                  : isAr
                                  ? item.adNoteAr || 'إعلان'
                                  : item.adNoteEn || 'Watch Ad'}
                              </span>
                            </button>
                            {wallet.adSkipTickets > 0 && !consumableAdCapReached && (
                              <button
                                type="button"
                                disabled={busyKey !== null}
                                onClick={() => void handleConsumableAd(item.id, true)}
                                className="px-2 min-h-[34px] rounded-xl bg-fuchsia-500/20 hover:bg-fuchsia-500/35 border border-fuchsia-400/45 text-fuchsia-200 font-bold text-[10px] cursor-pointer"
                              >
                                {isAr ? 'تخطي' : 'Skip'}
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 4: PREMIUM COSMETICS SHOWCASE */}
            {activeTab === 'cosmetics' && (
              <div data-store-panel="cosmetics" className="space-y-3">
                <div className="text-[11px] text-zinc-400">
                  {isAr
                    ? 'افتح الإكسسوارات الفاخرة للأبد بالعملات أو الألماس، أو جرّب أي مظهر لمدة 24 ساعة مقابل إعلان مكافأة.'
                    : 'Unlock prestige cosmetics forever with Coins or Diamonds, or test any style for 24h via a Rewarded Ad.'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {premiumCosmetics.map((c) => (
                    <div
                      key={c.skuId}
                      data-store-cosmetic={c.skuId}
                      className="rounded-2xl border border-zinc-800 bg-zinc-900/65 p-3 flex flex-col justify-between gap-2.5"
                    >
                      <div className="space-y-1.5">
                        {c.bannerId && c.bannerBgClass && c.bannerBorderClass && (
                          <div
                            className={`relative overflow-hidden h-12 rounded-xl border ${c.bannerBgClass} ${c.bannerBorderClass}`}
                          >
                            <BannerBackdrop bannerId={c.bannerId} variant="card" />
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-1 text-[9.5px] font-mono">
                          <span className="text-zinc-400">{isAr ? c.kindAr : c.kindEn}</span>
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 text-amber-200 font-bold">
                            {isAr ? c.price.tierNameAr : c.price.tierNameEn}
                          </span>
                        </div>
                        <div className="font-bold text-xs text-zinc-100 truncate">
                          {isAr ? c.nameAr : c.nameEn}
                        </div>
                      </div>

                      {c.owned && !c.trialActive ? (
                        <div className="min-h-[32px] rounded-xl bg-emerald-950/45 border border-emerald-500/40 text-emerald-300 font-mono font-bold text-[11px] flex items-center justify-center gap-1">
                          <Check className="w-3.5 h-3.5" />
                          <span>{isAr ? 'مملوك للأبد' : 'OWNED'}</span>
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {c.price.coinsCost && (
                            <button
                              type="button"
                              onClick={() => void handleBuyCosmetic(c.skuId, c.price, 'coins')}
                              className="flex-1 min-h-[32px] px-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/30 border border-amber-400/45 text-amber-200 font-mono font-bold text-[10.5px] cursor-pointer transition"
                            >
                              {c.price.coinsCost.toLocaleString('en-US')} 🪙
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleBuyCosmetic(c.skuId, c.price, 'diamonds')}
                            className="flex-1 min-h-[32px] px-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/30 border border-cyan-400/45 text-cyan-200 font-mono font-bold text-[10.5px] cursor-pointer transition"
                          >
                            {c.price.diamondsCost} 💎
                          </button>
                          <button
                            type="button"
                            disabled={busyKey !== null || c.trialActive}
                            onClick={() => void handleTrialCosmetic(c.skuId)}
                            className="px-2 min-h-[32px] rounded-xl bg-zinc-950 hover:bg-zinc-800 disabled:opacity-45 border border-zinc-700 text-zinc-200 font-bold text-[10px] cursor-pointer transition"
                          >
                            {c.trialActive
                              ? isAr ? '24س ✓' : '24h ✓'
                              : isAr ? 'تجربة 24س' : '24h Ad'}
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-4 py-2.5 border-t border-zinc-800/90 bg-zinc-950 flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-zinc-500 shrink-0">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>
                {isAr
                  ? 'صفر Pay-to-Win • جميع المشتريات عبر Google Play Billing'
                  : 'Strictly Zero Pay-to-Win • Secured via Google Play Billing'}
              </span>
            </span>
            <span className="font-mono">
              {isAr ? 'الحد المجاني اليومي للألماس: 10 💎' : 'Daily Free Diamond Cap: 10 💎'}
            </span>
          </div>
        </div>
      </div>
    </OverlayPortal>
  );
};

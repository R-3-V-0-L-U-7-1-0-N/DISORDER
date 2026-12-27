import { PlayStoreSkuId } from '../data/storeCatalog';
import { hasRemoveAdsAccess } from './walletManager';

export const ADMOB_ANDROID_APP_ID = 'ca-app-pub-2999158336847159~7969093429';
export const ADMOB_ANDROID_REWARDED_UNIT_ID = 'ca-app-pub-2999158336847159/2704800638';
export const ADMOB_ANDROID_INTERSTITIAL_UNIT_ID = 'ca-app-pub-2999158336847159/8297918992';

export type RewardedAdPlacement =
  | 'daily_coins'
  | 'daily_diamond_vault'
  | 'rewind_ticket'
  | 'auto_logistics_10d'
  | 'second_chance'
  | 'double_run_rewards'
  | 'cosmetic_trial_24h';

export type InterstitialAdPlacement =
  | 'game_over_restart'
  | 'game_over_menu';

export interface NativeBillingPlugin {
  purchase: (skuId: string) => Promise<{ ok: boolean; skuId?: string; cancelled?: boolean; error?: string }>;
  restore: () => Promise<{ ok: boolean; ownedSkus?: string[]; error?: string }>;
}

export interface NativeAdsPlugin {
  showRewarded: (placement: string) => Promise<{ ok: boolean; rewarded?: boolean; error?: string }>;
  showInterstitial?: (placement: string) => Promise<{ ok: boolean }>;
}

declare global {
  interface Window {
    Capacitor?: { isNativePlatform?: () => boolean };
    DisorderNativeBilling?: NativeBillingPlugin;
    DisorderNativeAds?: NativeAdsPlugin;
  }
}

export interface BillingCallResult {
  ok: boolean;
  skuId?: PlayStoreSkuId;
  code: 'purchased' | 'dev_simulated' | 'cancelled' | 'android_play_required' | 'error';
  messageAr: string;
  messageEn: string;
}

export interface RestoreCallResult {
  ok: boolean;
  ownedSkus: PlayStoreSkuId[];
  messageAr: string;
  messageEn: string;
}

export interface RewardedAdCallResult {
  ok: boolean;
  rewarded: boolean;
  usedSkipTicket?: boolean;
  messageAr: string;
  messageEn: string;
}

export interface InterstitialAdCallResult {
  ok: boolean;
  shown: boolean;
}

const INTERSTITIAL_COOLDOWN_MS = 180_000; // 3-minute minimum gap between forced interstitials

let admobInitPromise: Promise<boolean> | null = null;
let rewardedAdInFlight = false;
let interstitialAdInFlight = false;
let lastInterstitialShownAt = 0;

export function isNativeAndroidRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return Boolean(window.Capacitor?.isNativePlatform?.());
  } catch {
    return false;
  }
}

export function canShowForcedAds(entitlements: readonly string[] | undefined): boolean {
  return !hasRemoveAdsAccess(entitlements);
}

/**
 * Lazily initializes Google Mobile Ads SDK via @capacitor-community/admob on native Android.
 * Safe to call repeatedly — deduplicated to a single initialization attempt.
 */
export async function initNativeAdMob(): Promise<boolean> {
  if (!isNativeAndroidRuntime()) return false;
  if (admobInitPromise) return admobInitPromise;

  admobInitPromise = (async () => {
    try {
      const { AdMob } = await import('@capacitor-community/admob');
      await AdMob.initialize({
        initializeForTesting: false,
      });
      return true;
    } catch {
      admobInitPromise = null;
      return false;
    }
  })();

  return admobInitPromise;
}

async function showCapacitorRewardedAd(): Promise<RewardedAdCallResult> {
  if (rewardedAdInFlight) {
    return {
      ok: false,
      rewarded: false,
      messageAr: 'جاري تحميل إعلان بالفعل — انتظر لحظة.',
      messageEn: 'An ad is already loading — please wait a moment.',
    };
  }

  rewardedAdInFlight = true;
  const listenerHandles: Array<{ remove: () => Promise<void> }> = [];
  let dismissGraceTimer: number | null = null;

  try {
    const initialized = await initNativeAdMob();
    if (!initialized) {
      return {
        ok: false,
        rewarded: false,
        messageAr: 'تعذّر تهيئة خدمة الإعلانات حاليًا — تأكد من الاتصال بالإنترنت.',
        messageEn: 'Could not initialize ad service right now — check your internet connection.',
      };
    }

    const { AdMob, RewardAdPluginEvents } = await import('@capacitor-community/admob');

    await AdMob.prepareRewardVideoAd({
      adId: ADMOB_ANDROID_REWARDED_UNIT_ID,
      isTesting: false,
    });

    const earned = await new Promise<boolean>((resolve) => {
      let settled = false;
      let rewardGranted = false;

      const finish = (granted: boolean) => {
        if (settled) return;
        settled = true;
        if (dismissGraceTimer !== null) {
          window.clearTimeout(dismissGraceTimer);
          dismissGraceTimer = null;
        }
        resolve(granted);
      };

      const setupAndShow = async () => {
        try {
          listenerHandles.push(
            await AdMob.addListener(RewardAdPluginEvents.Rewarded, () => {
              rewardGranted = true;
              finish(true);
            })
          );
          listenerHandles.push(
            await AdMob.addListener(RewardAdPluginEvents.Dismissed, () => {
              if (rewardGranted) {
                finish(true);
                return;
              }
              dismissGraceTimer = window.setTimeout(() => {
                finish(rewardGranted);
              }, 300);
            })
          );
          listenerHandles.push(
            await AdMob.addListener(RewardAdPluginEvents.FailedToShow, () => {
              finish(false);
            })
          );

          const rewardItem = await AdMob.showRewardVideoAd();
          if (rewardItem && (typeof rewardItem.amount !== 'number' || rewardItem.amount > 0)) {
            rewardGranted = true;
            finish(true);
          }
        } catch {
          finish(rewardGranted);
        }
      };

      void setupAndShow();
    });

    if (earned) {
      return {
        ok: true,
        rewarded: true,
        messageAr: 'تم إكمال الإعلان واحتساب المكافأة!',
        messageEn: 'Ad completed — reward credited!',
      };
    }

    return {
      ok: false,
      rewarded: false,
      messageAr: 'لم يكتمل الإعلان — شاهد الإعلان بالكامل للحصول على المكافأة.',
      messageEn: 'Ad was closed early — watch the full ad to claim your reward.',
    };
  } catch {
    return {
      ok: false,
      rewarded: false,
      messageAr: 'لا يتوفر إعلان حاليًا — حاول مرة أخرى بعد لحظات.',
      messageEn: 'No ad available right now — please try again in a moment.',
    };
  } finally {
    rewardedAdInFlight = false;
    if (dismissGraceTimer !== null) {
      window.clearTimeout(dismissGraceTimer);
    }
    await Promise.allSettled(listenerHandles.map((h) => h.remove()));
  }
}

async function showCapacitorInterstitialAd(): Promise<InterstitialAdCallResult> {
  if (interstitialAdInFlight || rewardedAdInFlight) {
    return { ok: false, shown: false };
  }

  const now = Date.now();
  if (now - lastInterstitialShownAt < INTERSTITIAL_COOLDOWN_MS) {
    return { ok: false, shown: false };
  }

  interstitialAdInFlight = true;
  try {
    const initialized = await initNativeAdMob();
    if (!initialized) {
      return { ok: false, shown: false };
    }

    const { AdMob } = await import('@capacitor-community/admob');
    await AdMob.prepareInterstitial({
      adId: ADMOB_ANDROID_INTERSTITIAL_UNIT_ID,
      isTesting: false,
    });
    await AdMob.showInterstitial();
    lastInterstitialShownAt = Date.now();
    return { ok: true, shown: true };
  } catch {
    return { ok: false, shown: false };
  } finally {
    interstitialAdInFlight = false;
  }
}

/**
 * Unified Google Play Billing bridge:
 * - On Android (Capacitor): calls real native Google Play Billing plugin.
 * - Outside Android in Production: fails closed (zero free unlock exploit).
 * - In local DEV mode only (when allowDevSimulation = true): simulates purchase for QA.
 */
export async function purchasePlaySku(
  skuId: PlayStoreSkuId,
  opts?: { allowDevSimulation?: boolean }
): Promise<BillingCallResult> {
  if (typeof window !== 'undefined' && window.DisorderNativeBilling) {
    try {
      const res = await window.DisorderNativeBilling.purchase(skuId);
      if (res.ok) {
        return {
          ok: true,
          skuId,
          code: 'purchased',
          messageAr: 'تمت عملية الشراء عبر Google Play بنجاح!',
          messageEn: 'Google Play purchase completed successfully!',
        };
      }
      if (res.cancelled) {
        return {
          ok: false,
          code: 'cancelled',
          messageAr: 'تم إلغاء عملية الشراء.',
          messageEn: 'Purchase was cancelled.',
        };
      }
      return {
        ok: false,
        code: 'error',
        messageAr: res.error || 'تعذّر إتمام الشراء عبر Google Play.',
        messageEn: res.error || 'Could not complete Google Play purchase.',
      };
    } catch {
      return {
        ok: false,
        code: 'error',
        messageAr: 'حدث خطأ أثناء الاتصال بخدمة فوترة Google Play.',
        messageEn: 'Error communicating with Google Play Billing.',
      };
    }
  }

  if (opts?.allowDevSimulation && import.meta.env.DEV) {
    return {
      ok: true,
      skuId,
      code: 'dev_simulated',
      messageAr: 'محاكاة شراء التطوير (DEV) نجحت.',
      messageEn: 'DEV purchase simulation succeeded.',
    };
  }

  return {
    ok: false,
    code: 'android_play_required',
    messageAr: 'المشتريات بالمال الحقيقي متاحة حصريًا عبر تطبيق Android الرسمي على Google Play.',
    messageEn: 'Real-money purchases are processed exclusively via the official Android app on Google Play.',
  };
}

export async function restorePlayPurchases(): Promise<RestoreCallResult> {
  if (typeof window !== 'undefined' && window.DisorderNativeBilling) {
    try {
      const res = await window.DisorderNativeBilling.restore();
      if (res.ok) {
        return {
          ok: true,
          ownedSkus: (res.ownedSkus || []) as PlayStoreSkuId[],
          messageAr: 'تمت مزامنة واستعادة مشترياتك من Google Play بنجاح.',
          messageEn: 'Google Play purchases restored successfully.',
        };
      }
    } catch {
      return {
        ok: false,
        ownedSkus: [],
        messageAr: 'تعذّرت استعادة المشتريات حاليًا.',
        messageEn: 'Could not restore purchases right now.',
      };
    }
  }
  return {
    ok: false,
    ownedSkus: [],
    messageAr: 'استعادة المشتريات متاحة داخل تطبيق Android المربوط بحساب Google Play.',
    messageEn: 'Restore Purchases is available inside the Android app signed into Google Play.',
  };
}

/**
 * Unified AdMob Rewarded Ad bridge:
 * - On Android (Capacitor): invokes real AdMob rewarded ad SDK (@capacitor-community/admob).
 * - Outside Android in Production: fails closed (prevents free infinite Diamonds/Coins/Tickets on Web).
 * - In local DEV mode only (when allowDevSimulation !== false): resolves cleanly for QA.
 */
export async function showRewardedAdPlacement(
  placement: RewardedAdPlacement,
  opts?: { allowDevSimulation?: boolean }
): Promise<RewardedAdCallResult> {
  if (typeof window !== 'undefined' && window.DisorderNativeAds) {
    try {
      const res = await window.DisorderNativeAds.showRewarded(placement);
      if (res.ok && res.rewarded) {
        return {
          ok: true,
          rewarded: true,
          messageAr: 'تم إكمال الإعلان واحتساب المكافأة!',
          messageEn: 'Ad completed — reward credited!',
        };
      }
      return {
        ok: false,
        rewarded: false,
        messageAr: res.error || 'لم يكتمل الإعلان أو لا يتوفر إعلان حاليًا.',
        messageEn: res.error || 'Ad was not completed or no ad is currently available.',
      };
    } catch {
      return {
        ok: false,
        rewarded: false,
        messageAr: 'تعذّر تحميل الإعلان الآن — حاول مرة أخرى لاحقًا.',
        messageEn: 'Failed to load ad — please try again shortly.',
      };
    }
  }

  if (isNativeAndroidRuntime()) {
    return showCapacitorRewardedAd();
  }

  if (opts?.allowDevSimulation !== false && import.meta.env.DEV) {
    return {
      ok: true,
      rewarded: true,
      messageAr: 'محاكاة إعلان المكافأة (DEV) نجحت.',
      messageEn: 'DEV rewarded ad simulation credited.',
    };
  }

  return {
    ok: false,
    rewarded: false,
    messageAr: 'إعلانات المكافآت متاحة حصريًا داخل تطبيق Android الرسمي عبر Google Play.',
    messageEn: 'Rewarded ads are available exclusively inside the official Android app on Google Play.',
  };
}

/**
 * Unified AdMob Interstitial Ad bridge:
 * - Automatically skipped for players with Remove Ads / Founder / Admin entitlements.
 * - Enforces a 3-minute cooldown and fails silently if offline or no fill.
 */
export async function showInterstitialAdPlacement(
  placement: InterstitialAdPlacement,
  entitlements?: readonly string[]
): Promise<InterstitialAdCallResult> {
  if (!canShowForcedAds(entitlements)) {
    return { ok: false, shown: false };
  }

  if (typeof window !== 'undefined' && window.DisorderNativeAds?.showInterstitial) {
    try {
      const res = await window.DisorderNativeAds.showInterstitial(placement);
      return { ok: Boolean(res.ok), shown: Boolean(res.ok) };
    } catch {
      return { ok: false, shown: false };
    }
  }

  if (isNativeAndroidRuntime()) {
    return showCapacitorInterstitialAd();
  }

  return { ok: false, shown: false };
}

import { PlayStoreSkuId } from '../data/storeCatalog';
import { hasRemoveAdsAccess } from './walletManager';

export type RewardedAdPlacement =
  | 'daily_coins'
  | 'daily_diamond_vault'
  | 'rewind_ticket'
  | 'auto_logistics_10d'
  | 'second_chance'
  | 'double_run_rewards'
  | 'cosmetic_trial_24h';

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
 * - On Android (Capacitor): invokes real AdMob rewarded ad SDK.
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

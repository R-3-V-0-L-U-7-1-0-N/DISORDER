import { PlayStoreSkuId } from '../data/storeCatalog';
import { hasRemoveAdsAccess } from './walletManager';

export const ADMOB_ANDROID_APP_ID = 'ca-app-pub-1445370558517411~2803863822';
export const ADMOB_ANDROID_REWARDED_UNIT_ID = 'ca-app-pub-1445370558517411/8507258824';
export const ADMOB_ANDROID_INTERSTITIAL_UNIT_ID = 'ca-app-pub-1445370558517411/5238455470';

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

export interface PlayPurchaseReceipt {
  skuId: PlayStoreSkuId;
  purchaseToken?: string;
  orderId?: string;
  needsConsume?: boolean;
}

export interface LocalizedPlayProduct {
  skuId: string;
  title?: string;
  formattedPrice?: string;
  currencyCode?: string;
}

export interface NativeBillingPlugin {
  purchase: (
    skuId: string
  ) => Promise<{
    ok: boolean;
    skuId?: string;
    cancelled?: boolean;
    pending?: boolean;
    alreadyOwned?: boolean;
    purchaseToken?: string;
    orderId?: string;
    error?: string;
  }>;
  restore: () => Promise<{
    ok: boolean;
    ownedSkus?: string[];
    receipts?: PlayPurchaseReceipt[];
    error?: string;
  }>;
}

interface CapacitorPlayBillingPlugin {
  purchase: (options: {
    skuId: string;
    consumable?: boolean;
    deferConsume?: boolean;
  }) => Promise<{
    ok: boolean;
    skuId?: string;
    cancelled?: boolean;
    pending?: boolean;
    alreadyOwned?: boolean;
    needsConsume?: boolean;
    purchaseToken?: string;
    orderId?: string;
    error?: string;
  }>;
  consumePurchase: (options: {
    purchaseToken: string;
  }) => Promise<{
    ok: boolean;
    purchaseToken?: string;
    error?: string;
  }>;
  restore: (options?: {
    deferConsume?: boolean;
  }) => Promise<{
    ok: boolean;
    ownedSkus?: string[];
    receipts?: PlayPurchaseReceipt[];
    error?: string;
  }>;
  queryProducts: (options: {
    skuIds: string[];
  }) => Promise<{
    ok: boolean;
    products?: Record<string, LocalizedPlayProduct>;
    error?: string;
  }>;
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
  purchaseToken?: string;
  orderId?: string;
  needsConsume?: boolean;
  code: 'purchased' | 'dev_simulated' | 'cancelled' | 'pending' | 'android_play_required' | 'error';
  messageAr: string;
  messageEn: string;
}

export interface RestoreCallResult {
  ok: boolean;
  ownedSkus: PlayStoreSkuId[];
  receipts?: PlayPurchaseReceipt[];
  messageAr: string;
  messageEn: string;
}

export interface RewardedAdCallResult {
  ok: boolean;
  rewarded: boolean;
  usedSkipTicket?: boolean;
  errorDetail?: string;
  messageAr: string;
  messageEn: string;
}

export interface InterstitialAdCallResult {
  ok: boolean;
  shown: boolean;
  errorDetail?: string;
}

const INTERSTITIAL_COOLDOWN_MS = 180_000; // 3-minute minimum gap between forced interstitials

let admobInitPromise: Promise<boolean> | null = null;
let rewardedAdInFlight = false;
let interstitialAdInFlight = false;
let lastInterstitialShownAt = 0;
let cachedPlayBillingPlugin: CapacitorPlayBillingPlugin | null = null;

function cleanAdErrorMessage(raw: string): string {
  let s = raw.replace(/<https?:\/\/[^>]*>?/gi, '').replace(/https?:\/\/\S+/gi, '').trim();
  const descMatch = s.match(/description\s*=\s*([^)]+)/i);
  if (descMatch && descMatch[1]) {
    s = descMatch[1].trim();
  }
  s = s.replace(/[.,;:\s]+$/g, '').trim();
  return s.slice(0, 100);
}

function formatAdErrorDetail(err: unknown): string {
  if (!err) return '';
  if (typeof err === 'string') return cleanAdErrorMessage(err);
  if (typeof err === 'object') {
    const obj = err as { code?: unknown; message?: unknown; errorMessage?: unknown };
    const parts: string[] = [];
    if (obj.code !== undefined && obj.code !== null && String(obj.code).length > 0) {
      parts.push(`code ${String(obj.code)}`);
    }
    const rawMsg =
      typeof obj.message === 'string' && obj.message.trim().length > 0
        ? obj.message.trim()
        : typeof obj.errorMessage === 'string' && obj.errorMessage.trim().length > 0
        ? obj.errorMessage.trim()
        : '';
    const msg = rawMsg ? cleanAdErrorMessage(rawMsg) : '';
    if (msg) parts.push(msg);
    if (parts.length > 0) return parts.join(': ');
  }
  return '';
}

function isConsumablePlaySku(skuId: PlayStoreSkuId): boolean {
  return skuId.startsWith('disorder_diamonds_');
}

/**
 * IMPORTANT: Never return a Capacitor registerPlugin() Proxy directly from an async function!
 * JS Promise assimilation reads `proxy.then`, which Capacitor's Proxy treats as a native method call
 * `PlayBilling.then()` and hangs forever. Always return it wrapped in `{ plugin }`.
 */
async function getNativePlayBillingHandle(): Promise<{ plugin: CapacitorPlayBillingPlugin } | null> {
  if (!isNativeAndroidRuntime()) return null;
  if (cachedPlayBillingPlugin) return { plugin: cachedPlayBillingPlugin };
  try {
    const capPlugins = (
      window as unknown as {
        Capacitor?: { Plugins?: { PlayBilling?: CapacitorPlayBillingPlugin } };
      }
    ).Capacitor?.Plugins;
    if (capPlugins?.PlayBilling && typeof capPlugins.PlayBilling.purchase === 'function') {
      cachedPlayBillingPlugin = capPlugins.PlayBilling;
      return { plugin: cachedPlayBillingPlugin };
    }
    const { registerPlugin } = await import('@capacitor/core');
    cachedPlayBillingPlugin = registerPlugin<CapacitorPlayBillingPlugin>('PlayBilling');
    return { plugin: cachedPlayBillingPlugin };
  } catch {
    return null;
  }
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
 * Lazily initializes Google Mobile Ads SDK via @capacitor-community/admob on native Android.
 * Safe to call repeatedly — deduplicated to a single initialization attempt.
 */
let localizedProductsCache: Record<string, LocalizedPlayProduct> | null = null;

async function ensureAdMobUmpConsent(adMobModule: Record<string, unknown>): Promise<void> {
  const admob = adMobModule.AdMob as
    | {
        requestConsentInfo?: (opts?: Record<string, unknown>) => Promise<{
          status?: string;
          isConsentFormAvailable?: boolean;
        }>;
        showConsentForm?: () => Promise<unknown>;
      }
    | undefined;
  if (!admob?.requestConsentInfo) return;
  try {
    const consentInfo = await admob.requestConsentInfo();
    if (
      consentInfo?.isConsentFormAvailable &&
      consentInfo?.status === 'REQUIRED' &&
      admob.showConsentForm
    ) {
      await admob.showConsentForm();
    }
  } catch (err) {
    // Non-blocking: UMP form only triggers in EEA/UK when configured in AdMob Privacy & messaging
    console.warn('[DISORDER AdMob] UMP consent check skipped:', formatAdErrorDetail(err));
  }
}

export async function initNativeAdMob(): Promise<boolean> {
  if (!isNativeAndroidRuntime()) return false;
  if (admobInitPromise) return admobInitPromise;

  admobInitPromise = (async () => {
    try {
      const adMobModule = await import('@capacitor-community/admob');
      await ensureAdMobUmpConsent(adMobModule as unknown as Record<string, unknown>);
      await adMobModule.AdMob.initialize({
        initializeForTesting: false,
      });
      return true;
    } catch (err) {
      console.warn('[DISORDER AdMob] initialize failed:', formatAdErrorDetail(err));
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
  let failedToShowDetail = '';

  try {
    const initialized = await initNativeAdMob();
    if (!initialized) {
      return {
        ok: false,
        rewarded: false,
        errorDetail: 'admob_init_failed',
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
            await AdMob.addListener(RewardAdPluginEvents.FailedToShow, (info: unknown) => {
              failedToShowDetail = formatAdErrorDetail(info);
              console.warn('[DISORDER AdMob] Rewarded FailedToShow:', failedToShowDetail);
              finish(false);
            })
          );

          const rewardItem = await AdMob.showRewardVideoAd();
          if (rewardItem && (typeof rewardItem.amount !== 'number' || rewardItem.amount > 0)) {
            rewardGranted = true;
            finish(true);
          }
        } catch (err) {
          failedToShowDetail = formatAdErrorDetail(err);
          console.warn('[DISORDER AdMob] showRewardVideoAd error:', failedToShowDetail);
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

    if (failedToShowDetail) {
      return {
        ok: false,
        rewarded: false,
        errorDetail: failedToShowDetail,
        messageAr: `تعذّر عرض الإعلان حاليًا (${failedToShowDetail}).`,
        messageEn: `Ad could not be displayed right now (${failedToShowDetail}).`,
      };
    }

    return {
      ok: false,
      rewarded: false,
      messageAr: 'لم يكتمل الإعلان — شاهد الإعلان بالكامل للحصول على المكافأة.',
      messageEn: 'Ad was closed early — watch the full ad to claim your reward.',
    };
  } catch (err) {
    const detail = formatAdErrorDetail(err);
    console.warn('[DISORDER AdMob] prepareRewardVideoAd failed:', detail);
    const pendingApproval = /account not approved/i.test(detail);
    return {
      ok: false,
      rewarded: false,
      errorDetail: detail || undefined,
      messageAr: pendingApproval
        ? 'حساب AdMob ما زال قيد المراجعة والاعتماد من Google (code 3).'
        : detail
        ? `لا يتوفر إعلان حاليًا (${detail}).`
        : 'لا يتوفر إعلان حاليًا — حاول مرة أخرى بعد لحظات.',
      messageEn: pendingApproval
        ? 'AdMob account is still pending Google approval (code 3).'
        : detail
        ? `No ad available right now (${detail}).`
        : 'No ad available right now — please try again in a moment.',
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
      return { ok: false, shown: false, errorDetail: 'admob_init_failed' };
    }

    const { AdMob } = await import('@capacitor-community/admob');
    await AdMob.prepareInterstitial({
      adId: ADMOB_ANDROID_INTERSTITIAL_UNIT_ID,
      isTesting: false,
    });
    await AdMob.showInterstitial();
    lastInterstitialShownAt = Date.now();
    return { ok: true, shown: true };
  } catch (err) {
    const detail = formatAdErrorDetail(err);
    console.warn('[DISORDER AdMob] Interstitial failed:', detail);
    return { ok: false, shown: false, errorDetail: detail || undefined };
  } finally {
    interstitialAdInFlight = false;
  }
}

function mapNativePurchaseResult(
  skuId: PlayStoreSkuId,
  res: {
    ok: boolean;
    cancelled?: boolean;
    pending?: boolean;
    needsConsume?: boolean;
    purchaseToken?: string;
    orderId?: string;
    error?: string;
  }
): BillingCallResult {
  if (res.ok) {
    return {
      ok: true,
      skuId,
      purchaseToken: res.purchaseToken,
      orderId: res.orderId,
      needsConsume: Boolean(res.needsConsume),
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
  if (res.pending) {
    return {
      ok: false,
      code: 'pending',
      messageAr: 'عملية الدفع قيد التأكيد لدى Google Play — ستُضاف تلقائيًا فور اكتمالها.',
      messageEn: 'Payment is pending confirmation on Google Play — it will apply once confirmed.',
    };
  }
  return {
    ok: false,
    code: 'error',
    messageAr: res.error || 'تعذّر إتمام الشراء عبر Google Play.',
    messageEn: res.error || 'Could not complete Google Play purchase.',
  };
}

/**
 * Unified Google Play Billing bridge:
 * - On Android (Capacitor): calls real native Google Play Billing Library 7 plugin (`PlayBilling`).
 * - Outside Android in Production: fails closed (zero free unlock exploit).
 * - In local DEV mode only (when allowDevSimulation = true): simulates purchase for QA.
 */
export async function purchasePlaySku(
  skuId: PlayStoreSkuId,
  opts?: { allowDevSimulation?: boolean; deferConsume?: boolean }
): Promise<BillingCallResult> {
  if (typeof window !== 'undefined' && window.DisorderNativeBilling) {
    try {
      const res = await window.DisorderNativeBilling.purchase(skuId);
      return mapNativePurchaseResult(skuId, res);
    } catch {
      return {
        ok: false,
        code: 'error',
        messageAr: 'حدث خطأ أثناء الاتصال بخدمة فوترة Google Play.',
        messageEn: 'Error communicating with Google Play Billing.',
      };
    }
  }

  const nativeHandle = await getNativePlayBillingHandle();
  if (nativeHandle) {
    try {
      const res = await nativeHandle.plugin.purchase({
        skuId,
        consumable: isConsumablePlaySku(skuId),
        deferConsume: Boolean(opts?.deferConsume),
      });
      return mapNativePurchaseResult(skuId, res);
    } catch (err) {
      const detail = formatAdErrorDetail(err);
      return {
        ok: false,
        code: 'error',
        messageAr: detail
          ? `تعذّر إتمام الشراء عبر Google Play (${detail}).`
          : 'حدث خطأ أثناء الاتصال بخدمة فوترة Google Play.',
        messageEn: detail
          ? `Google Play Billing error (${detail}).`
          : 'Error communicating with Google Play Billing.',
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

export async function consumePlayPurchase(
  purchaseToken: string
): Promise<{ ok: boolean; error?: string }> {
  const cleanToken = purchaseToken.trim();
  if (!cleanToken) return { ok: false, error: 'Missing purchaseToken' };
  const nativeHandle = await getNativePlayBillingHandle();
  if (!nativeHandle) return { ok: false, error: 'Native Play Billing unavailable' };
  try {
    const res = await nativeHandle.plugin.consumePurchase({ purchaseToken: cleanToken });
    return { ok: Boolean(res?.ok), error: res?.error };
  } catch (err) {
    return { ok: false, error: formatAdErrorDetail(err) || 'Consume purchase error' };
  }
}

export async function queryPlayProducts(
  skuIds: readonly PlayStoreSkuId[]
): Promise<Record<string, LocalizedPlayProduct>> {
  if (!isNativeAndroidRuntime() || skuIds.length === 0) return {};
  if (localizedProductsCache && Object.keys(localizedProductsCache).length > 0) {
    return localizedProductsCache;
  }
  const nativeHandle = await getNativePlayBillingHandle();
  if (!nativeHandle) return {};
  try {
    const res = await nativeHandle.plugin.queryProducts({ skuIds: [...skuIds] });
    if (res?.ok && res.products && typeof res.products === 'object') {
      if (Object.keys(res.products).length > 0) {
        localizedProductsCache = res.products;
      }
      return res.products;
    }
  } catch {
    // Fallback cleanly to catalog USD prices
  }
  return {};
}

export async function restorePlayPurchases(
  opts?: { deferConsume?: boolean }
): Promise<RestoreCallResult> {
  if (typeof window !== 'undefined' && window.DisorderNativeBilling) {
    try {
      const res = await window.DisorderNativeBilling.restore();
      if (res.ok) {
        return {
          ok: true,
          ownedSkus: (res.ownedSkus || []) as PlayStoreSkuId[],
          receipts: res.receipts,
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

  const nativeHandle = await getNativePlayBillingHandle();
  if (nativeHandle) {
    try {
      const res = await nativeHandle.plugin.restore({ deferConsume: Boolean(opts?.deferConsume) });
      if (res.ok) {
        const ownedSkus = (res.ownedSkus || []) as PlayStoreSkuId[];
        return {
          ok: true,
          ownedSkus,
          receipts: res.receipts,
          messageAr:
            ownedSkus.length > 0
              ? 'تمت مزامنة واستعادة مشترياتك من Google Play بنجاح.'
              : 'لا توجد مشتريات سابقة مرتبطة بحساب Google Play الحالي.',
          messageEn:
            ownedSkus.length > 0
              ? 'Google Play purchases restored successfully.'
              : 'No previous purchases found on this Google Play account.',
        };
      }
      return {
        ok: false,
        ownedSkus: [],
        messageAr: res.error || 'تعذّرت استعادة المشتريات حاليًا.',
        messageEn: res.error || 'Could not restore purchases right now.',
      };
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

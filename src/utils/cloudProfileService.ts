import type { User } from '@supabase/supabase-js';
import { ADMIN_PASS_SKU, hasAdminAccess } from '../data/profileCatalog';
import {
  ProfileWalletState,
  mergeWalletStates,
  normalizeWalletState,
} from './walletManager';
import {
  AchievementUnlockRecord,
  HallOfFameEntry,
  LifetimeCareerStats,
  PlayerProfileState,
  hydrateProfile,
  validateUsername,
} from './profileManager';
import { isNativeAndroid, openNativeAuthBrowser } from './nativeBridge';
import { getSupabaseClient } from './supabaseClient';

export const SHADOW_EMAIL_DOMAIN = 'users.disorder.app';
export const NATIVE_OAUTH_REDIRECT_URL = 'com.revolutiongames.disorder://auth-callback';

export type CloudAuthProvider = 'none' | 'guest' | 'google' | 'discord' | 'username';
export type PremiumVaultTier = 'system' | 'mythic' | 'legendary' | 'rare';

export interface CloudUsernameCheckResult {
  available: boolean;
  normalized: string;
  code:
    | 'ok'
    | 'taken'
    | 'reserved'
    | 'premium_vault'
    | 'invalid_length'
    | 'invalid_format'
    | 'offline'
    | 'error';
  tier?: PremiumVaultTier | null;
  errorDetail?: string;
}

export interface CloudUsernameClaimResult {
  ok: boolean;
  username?: string;
  code:
    | 'claimed'
    | 'unchanged'
    | 'taken'
    | 'reserved'
    | 'premium_vault'
    | 'premium_required'
    | 'cooldown_active'
    | 'guest_not_allowed'
    | 'unauthenticated'
    | 'invalid_length'
    | 'invalid_format'
    | 'offline'
    | 'error';
  tier?: PremiumVaultTier | null;
  nextAllowedAt?: string | null;
}

export interface CloudAuthActionResult {
  ok: boolean;
  code?: string;
  messageAr: string;
  messageEn: string;
  username?: string;
}

export interface CloudWalletRow {
  user_id?: string;
  coins?: number;
  diamonds?: number;
  rewind_tickets?: number;
  ad_skip_tickets?: number;
  second_chance_tokens?: number;
  double_run_tokens?: number;
  username_rename_tokens?: number;
  extra_save_slots?: number;
  purchased_cosmetic_skus?: string[];
  active_trials?: Record<string, number>;
  auto_logistics_run_seed?: number | null;
  auto_logistics_until_day?: number | null;
  streak_day?: number;
  last_streak_date?: string | null;
  daily_date_key?: string;
  free_coins_ads_watched?: number;
  diamond_ads_watched?: number;
  consumable_ads_watched?: number;
  diamond_contract_claimed?: boolean;
  transactions?: ProfileWalletState['transactions'];
}

export interface CloudWalletActionResult {
  ok: boolean;
  code: string;
  wallet?: ProfileWalletState;
  entitlements?: string[];
  messageAr: string;
  messageEn: string;
}

export function cloudWalletRowToState(row: CloudWalletRow | null | undefined): ProfileWalletState | null {
  if (!row || typeof row !== 'object') return null;
  return normalizeWalletState({
    coins: typeof row.coins === 'number' ? row.coins : 150,
    diamonds: typeof row.diamonds === 'number' ? row.diamonds : 0,
    rewindTickets: typeof row.rewind_tickets === 'number' ? row.rewind_tickets : 2,
    adSkipTickets: typeof row.ad_skip_tickets === 'number' ? row.ad_skip_tickets : 0,
    secondChanceTokens: typeof row.second_chance_tokens === 'number' ? row.second_chance_tokens : 0,
    doubleRunTokens: typeof row.double_run_tokens === 'number' ? row.double_run_tokens : 0,
    usernameRenameTokens: typeof row.username_rename_tokens === 'number' ? row.username_rename_tokens : 0,
    extraSaveSlots: typeof row.extra_save_slots === 'number' ? row.extra_save_slots : 0,
    purchasedCosmeticSkus: Array.isArray(row.purchased_cosmetic_skus) ? row.purchased_cosmetic_skus : [],
    activeTrials: row.active_trials && typeof row.active_trials === 'object' ? row.active_trials : {},
    autoLogisticsRunSeed:
      typeof row.auto_logistics_run_seed === 'number' ? row.auto_logistics_run_seed : null,
    autoLogisticsUntilDay:
      typeof row.auto_logistics_until_day === 'number' ? row.auto_logistics_until_day : null,
    streakDay: typeof row.streak_day === 'number' ? row.streak_day : 0,
    lastStreakDate: typeof row.last_streak_date === 'string' ? row.last_streak_date : null,
    daily: {
      dateKey: typeof row.daily_date_key === 'string' ? row.daily_date_key : '',
      freeCoinsAdsWatched: typeof row.free_coins_ads_watched === 'number' ? row.free_coins_ads_watched : 0,
      diamondAdsWatched: typeof row.diamond_ads_watched === 'number' ? row.diamond_ads_watched : 0,
      consumableAdsWatched: typeof row.consumable_ads_watched === 'number' ? row.consumable_ads_watched : 0,
      diamondContractClaimed: Boolean(row.diamond_contract_claimed),
    },
    transactions: Array.isArray(row.transactions) ? row.transactions : [],
  });
}

export interface CloudProfileRow {
  id: string;
  profile_code?: string | null;
  guest_tag?: string | null;
  username?: string | null;
  username_changed_at?: string | null;
  character_name?: string | null;
  avatar_id?: string | null;
  title_id?: string | null;
  frame_id?: string | null;
  career?: Partial<LifetimeCareerStats> | null;
  unlocked_achievements?: Record<string, AchievementUnlockRecord> | null;
  hall_of_fame?: HallOfFameEntry[] | null;
  recorded_run_signatures?: string[] | null;
  preferences?: {
    autoResumeLastRun?: boolean;
    equippedBadges?: string[];
    nameStyleId?: string;
    bannerId?: string;
    wallet?: ProfileWalletState;
  } | null;
  sync_version?: number | null;
  updated_at?: string | null;
}

export const PREMIUM_RENAME_SKUS = [
  ADMIN_PASS_SKU,
  'bl_premium_pass',
  'bl_username_change',
  'bl_rename_token',
] as const;

export function hasPremiumUsernameChange(entitlements: readonly string[] | undefined): boolean {
  if (!Array.isArray(entitlements)) return false;
  return entitlements.some((sku) => (PREMIUM_RENAME_SKUS as readonly string[]).includes(sku));
}

export const PREMIUM_AUTOMATION_SKUS = [
  ADMIN_PASS_SKU,
  'bl_premium_pass',
  'disorder_premium_pass',
  'bl_auto_logistics',
] as const;

/** Cloud-verified Premium Automation check (unlocks Auto-Stash & Auto-Collect to Cargo QoL). */
export function hasPremiumAutomation(entitlements: readonly string[] | undefined): boolean {
  if (!Array.isArray(entitlements)) return false;
  return entitlements.some((sku) => (PREMIUM_AUTOMATION_SKUS as readonly string[]).includes(sku));
}

export function getRealAccountEmail(user: User | null): string | null {
  const email = typeof user?.email === 'string' ? user.email.trim() : '';
  if (!email) return null;
  const lower = email.toLowerCase();
  if (lower.endsWith(`@${SHADOW_EMAIL_DOMAIN}`)) {
    return null;
  }
  return email;
}

export function isDeleteConfirmationValid(input: string): boolean {
  return input.trim().toLowerCase() === 'delete';
}

export function detectCloudProvider(user: User | null): CloudAuthProvider {
  if (!user) return 'none';
  if (user.is_anonymous && !user.email) return 'guest';

  const identities = Array.isArray(user.identities) ? user.identities : [];
  if (identities.some((id) => id.provider === 'google')) return 'google';
  if (identities.some((id) => id.provider === 'discord')) return 'discord';

  const appProvider = typeof user.app_metadata?.provider === 'string' ? user.app_metadata.provider : '';
  if (appProvider === 'google') return 'google';
  if (appProvider === 'discord') return 'discord';

  if (
    typeof user.email === 'string' &&
    (user.email.endsWith(`@${SHADOW_EMAIL_DOMAIN}`))
  ) {
    return 'username';
  }
  return user.email ? 'username' : 'guest';
}

function generateShadowEmail(): string {
  const bytes = new Uint8Array(12);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `bl_${hex}@${SHADOW_EMAIL_DOMAIN}`;
}

function getOAuthRedirectUrl(): string | undefined {
  if (typeof window === 'undefined' || !window.location?.origin) return undefined;
  return `${window.location.origin}${window.location.pathname}`;
}

export function mergeCloudWithLocalProfile(
  local: PlayerProfileState,
  cloudRow: CloudProfileRow | null,
  cloudEntitlements: string[],
  provider: CloudAuthProvider,
  cloudWalletRow?: CloudWalletRow | null
): PlayerProfileState {
  const isLinked = provider === 'google' || provider === 'discord' || provider === 'username';
  // Security Seal (v3.3.0): Paid entitlements are strictly server-authoritative when signed into Cloud.
  const mergedEntitlements = isLinked
    ? Array.from(new Set(cloudEntitlements))
    : Array.from(new Set([...local.entitlements, ...cloudEntitlements]));

  const serverWallet = cloudWalletRowToState(cloudWalletRow);

  if (!cloudRow) {
    const autoAdminBadges =
      hasAdminAccess(mergedEntitlements) && local.badgeIds.length === 0 ? ['admin'] : local.badgeIds;
    return hydrateProfile({
      ...local,
      badgeIds: autoAdminBadges,
      entitlements: mergedEntitlements,
      ...(serverWallet
        ? {
            wallet: serverWallet,
            preferences: { ...local.preferences, wallet: serverWallet },
          }
        : {}),
    });
  }

  const cloudAchievements =
    cloudRow.unlocked_achievements && typeof cloudRow.unlocked_achievements === 'object'
      ? cloudRow.unlocked_achievements
      : {};
  const mergedAchievements: Record<string, AchievementUnlockRecord> = {
    ...cloudAchievements,
    ...local.unlockedAchievements,
  };

  const cloudCareer = cloudRow.career || {};
  const localCareer = local.career;
  const peakFromCloud =
    typeof cloudCareer.peakNetWorth === 'number' && cloudCareer.peakNetWorth > localCareer.peakNetWorth;

  const mergedCareer: LifetimeCareerStats = {
    runsPlayed: Math.max(localCareer.runsPlayed, Number(cloudCareer.runsPlayed || 0)),
    runsWon: Math.max(localCareer.runsWon, Number(cloudCareer.runsWon || 0)),
    pureIronmanRuns: Math.max(localCareer.pureIronmanRuns, Number(cloudCareer.pureIronmanRuns || 0)),
    peakNetWorth: Math.max(localCareer.peakNetWorth, Number(cloudCareer.peakNetWorth || 0)),
    peakNetWorthCityId: peakFromCloud
      ? String(cloudCareer.peakNetWorthCityId || localCareer.peakNetWorthCityId)
      : localCareer.peakNetWorthCityId,
    longestDaysSurvived: Math.max(
      localCareer.longestDaysSurvived,
      Number(cloudCareer.longestDaysSurvived || 1)
    ),
    highestRank: Math.max(localCareer.highestRank, Number(cloudCareer.highestRank || 1)),
    godfatherWins: Math.max(localCareer.godfatherWins, Number(cloudCareer.godfatherWins || 0)),
    careerXp: Math.max(localCareer.careerXp, Number(cloudCareer.careerXp || 0)),
    totalDaysPlayed: Math.max(localCareer.totalDaysPlayed ?? 0, Number(cloudCareer.totalDaysPlayed || 0)),
  };

  const hofMap = new Map<string, HallOfFameEntry>();
  for (const entry of Array.isArray(cloudRow.hall_of_fame) ? cloudRow.hall_of_fame : []) {
    if (entry && typeof entry.id === 'string') hofMap.set(entry.id, entry);
  }
  for (const entry of local.hallOfFame) {
    if (entry && typeof entry.id === 'string') hofMap.set(entry.id, entry);
  }
  const mergedHof = Array.from(hofMap.values())
    .sort((a, b) => Number(b.victory) - Number(a.victory) || b.netWorth - a.netWorth || b.day - a.day)
    .slice(0, 10);

  const mergedSignatures = Array.from(
    new Set([
      ...(Array.isArray(cloudRow.recorded_run_signatures) ? cloudRow.recorded_run_signatures : []),
      ...local.recordedRunSignatures,
    ])
  ).slice(-40);

  const cloudSyncVer = typeof cloudRow.sync_version === 'number' ? cloudRow.sync_version : 1;
  const preferCloudCosmetics = cloudSyncVer > local.syncVersion;
  const cloudUsername = typeof cloudRow.username === 'string' ? cloudRow.username : null;

  return hydrateProfile({
    ...local,
    profileId:
      typeof cloudRow.profile_code === 'string' && cloudRow.profile_code.trim()
        ? cloudRow.profile_code
        : local.profileId,
    guestTag:
      typeof cloudRow.guest_tag === 'string' && cloudRow.guest_tag.trim()
        ? cloudRow.guest_tag
        : local.guestTag,
    accountMode: isLinked && cloudUsername ? 'linked' : local.accountMode,
    authProvider:
      provider === 'google'
        ? 'google'
        : provider === 'discord'
        ? 'discord'
        : provider === 'username'
        ? 'email'
        : local.authProvider,
    username: cloudUsername ?? local.username,
    usernameChangedAt: cloudRow.username_changed_at
      ? Date.parse(cloudRow.username_changed_at) || local.usernameChangedAt
      : local.usernameChangedAt,
    characterName: preferCloudCosmetics && cloudRow.character_name ? cloudRow.character_name : local.characterName,
    avatarId: preferCloudCosmetics && cloudRow.avatar_id ? cloudRow.avatar_id : local.avatarId,
    titleId: preferCloudCosmetics && cloudRow.title_id ? cloudRow.title_id : local.titleId,
    frameId: preferCloudCosmetics && cloudRow.frame_id ? cloudRow.frame_id : local.frameId,
    nameStyleId:
      preferCloudCosmetics && typeof cloudRow.preferences?.nameStyleId === 'string'
        ? cloudRow.preferences.nameStyleId
        : local.nameStyleId,
    bannerId:
      preferCloudCosmetics && typeof cloudRow.preferences?.bannerId === 'string'
        ? cloudRow.preferences.bannerId
        : local.bannerId || 'velvet_obsidian',
    badgeIds: (() => {
      const cloudBadges = Array.isArray(cloudRow.preferences?.equippedBadges)
        ? cloudRow.preferences.equippedBadges
        : null;
      const chosen =
        preferCloudCosmetics && cloudBadges
          ? cloudBadges
          : local.badgeIds.length > 0
          ? local.badgeIds
          : cloudBadges ?? [];
      if (chosen.length === 0 && hasAdminAccess(mergedEntitlements) && cloudBadges === null) {
        return ['admin'];
      }
      return chosen;
    })(),
    entitlements: mergedEntitlements,
    unlockedAchievements: mergedAchievements,
    career: mergedCareer,
    hallOfFame: mergedHof,
    recordedRunSignatures: mergedSignatures,
    wallet: serverWallet
      ? serverWallet
      : isLinked
      ? normalizeWalletState(local.wallet ?? local.preferences?.wallet)
      : mergeWalletStates(
          local.wallet ?? local.preferences?.wallet,
          undefined,
          preferCloudCosmetics,
          Date.now(),
          { cloudAuthoritative: false }
        ),
    preferences: {
      autoResumeLastRun:
        preferCloudCosmetics && typeof cloudRow.preferences?.autoResumeLastRun === 'boolean'
          ? cloudRow.preferences.autoResumeLastRun
          : local.preferences.autoResumeLastRun,
      equippedBadges: Array.isArray(cloudRow.preferences?.equippedBadges) && preferCloudCosmetics
        ? cloudRow.preferences.equippedBadges
        : local.badgeIds,
      nameStyleId:
        preferCloudCosmetics && typeof cloudRow.preferences?.nameStyleId === 'string'
          ? cloudRow.preferences.nameStyleId
          : local.nameStyleId,
      bannerId:
        preferCloudCosmetics && typeof cloudRow.preferences?.bannerId === 'string'
          ? cloudRow.preferences.bannerId
          : local.bannerId || 'velvet_obsidian',
      wallet: serverWallet
        ? serverWallet
        : isLinked
        ? normalizeWalletState(local.wallet ?? local.preferences?.wallet)
        : mergeWalletStates(
            local.wallet ?? local.preferences?.wallet,
            undefined,
            preferCloudCosmetics,
            Date.now(),
            { cloudAuthoritative: false }
          ),
    },
    syncVersion: Math.max(local.syncVersion, cloudSyncVer),
    updatedAt: Date.now(),
  });
}

export async function checkUsernameAvailabilityCloud(
  candidate: string
): Promise<CloudUsernameCheckResult> {
  const localCheck = validateUsername(candidate);
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      available: false,
      normalized: localCheck.normalized,
      code: 'offline',
    };
  }

  try {
    const { data, error } = await supabase.rpc('check_username_available', { candidate });
    if (error || !data || typeof data !== 'object') {
      return {
        available: false,
        normalized: localCheck.normalized,
        code: 'error',
        errorDetail: error?.message || 'RPC check_username_available failed',
      };
    }
    const payload = data as {
      available?: boolean;
      normalized?: string;
      code?: CloudUsernameCheckResult['code'];
      tier?: PremiumVaultTier | null;
    };
    return {
      available: Boolean(payload.available),
      normalized: payload.normalized || localCheck.normalized,
      code: payload.code || 'error',
      tier: payload.tier ?? null,
    };
  } catch {
    return { available: false, normalized: localCheck.normalized, code: 'error' };
  }
}

export async function claimUsernameCloud(newUsername: string): Promise<CloudUsernameClaimResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { ok: false, code: 'offline' };
  }
  try {
    const { data, error } = await supabase.rpc('claim_username', { new_username: newUsername });
    if (error || !data || typeof data !== 'object') {
      return { ok: false, code: 'error' };
    }
    const payload = data as {
      ok?: boolean;
      username?: string;
      code?: CloudUsernameClaimResult['code'];
      tier?: PremiumVaultTier | null;
      next_allowed_at?: string | null;
    };
    return {
      ok: Boolean(payload.ok),
      username: payload.username,
      code: payload.code || 'error',
      tier: payload.tier ?? null,
      nextAllowedAt: payload.next_allowed_at ?? null,
    };
  } catch {
    return { ok: false, code: 'error' };
  }
}

const processedNativeAuthCallbacks = new Set<string>();

export async function handleNativeOAuthCallbackUrl(
  rawUrl: string
): Promise<{ ok: boolean; handled: boolean; error?: string }> {
  const cleanUrl = rawUrl.trim();
  if (!cleanUrl.toLowerCase().startsWith(NATIVE_OAUTH_REDIRECT_URL.toLowerCase())) {
    return { ok: false, handled: false };
  }
  if (processedNativeAuthCallbacks.has(cleanUrl)) {
    return { ok: true, handled: true };
  }
  processedNativeAuthCallbacks.add(cleanUrl);
  if (processedNativeAuthCallbacks.size > 20) {
    const first = processedNativeAuthCallbacks.values().next().value;
    if (first) processedNativeAuthCallbacks.delete(first);
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    return { ok: false, handled: true, error: 'Cloud auth offline.' };
  }

  try {
    const parsed = new URL(cleanUrl);
    const hashParams = new URLSearchParams(parsed.hash.replace(/^#/, ''));
    const errorDesc =
      parsed.searchParams.get('error_description') ||
      hashParams.get('error_description') ||
      parsed.searchParams.get('error') ||
      hashParams.get('error');
    if (errorDesc) {
      return { ok: false, handled: true, error: errorDesc };
    }

    const code = parsed.searchParams.get('code');
    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) {
        return { ok: false, handled: true, error: error.message };
      }
      return { ok: true, handled: true };
    }

    const accessToken = hashParams.get('access_token');
    const refreshToken = hashParams.get('refresh_token');
    if (accessToken && refreshToken) {
      const { error } = await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });
      if (error) {
        return { ok: false, handled: true, error: error.message };
      }
      return { ok: true, handled: true };
    }

    return { ok: false, handled: true, error: 'No auth code or session tokens found in callback.' };
  } catch (err) {
    return {
      ok: false,
      handled: true,
      error: err instanceof Error ? err.message : 'Invalid OAuth callback URL.',
    };
  }
}

export async function signInWithOAuthProvider(
  provider: 'google' | 'discord'
): Promise<CloudAuthActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      code: 'offline',
      messageAr: 'الربط السحابي غير مفعّل في هذه البيئة حاليًا.',
      messageEn: 'Cloud authentication is not configured in this environment.',
    };
  }

  const providerLabel = provider === 'google' ? 'Google' : 'Discord';
  const nativeAndroid = isNativeAndroid();
  const redirectTo = nativeAndroid ? NATIVE_OAUTH_REDIRECT_URL : getOAuthRedirectUrl();

  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const currentUser = sessionData.session?.user ?? null;

    // Upgrade anonymous Guest in-place when possible
    if (currentUser?.is_anonymous) {
      const { data: linkData, error: linkErr } = await supabase.auth.linkIdentity({
        provider,
        options: nativeAndroid
          ? { redirectTo, skipBrowserRedirect: true }
          : redirectTo
          ? { redirectTo }
          : undefined,
      });
      if (!linkErr) {
        if (nativeAndroid) {
          if (linkData?.url) {
            const opened = await openNativeAuthBrowser(linkData.url);
            if (!opened.ok) {
              return {
                ok: false,
                code: 'oauth_error',
                messageAr: `تعذر فتح المتصفح الآمن لربط ${providerLabel}: ${opened.error || ''}`,
                messageEn: `Failed to open secure browser for ${providerLabel}: ${opened.error || ''}`,
              };
            }
            return {
              ok: true,
              messageAr: `أكمل ربط حساب ${providerLabel} في المتصفح الآمن وستعود تلقائيًا إلى DISORDER.`,
              messageEn: `Complete ${providerLabel} linking in the secure browser to return automatically to DISORDER.`,
            };
          }
        } else {
          return {
            ok: true,
            messageAr: `جارٍ تحويلك لربط حساب ${providerLabel}...`,
            messageEn: `Redirecting to link your ${providerLabel} account...`,
          };
        }
      }
    }

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider,
      options: nativeAndroid
        ? { redirectTo, skipBrowserRedirect: true }
        : redirectTo
        ? { redirectTo }
        : undefined,
    });
    if (error) {
      return {
        ok: false,
        code: 'oauth_error',
        messageAr: `تعذر فتح تسجيل الدخول عبر ${providerLabel}: ${error.message}`,
        messageEn: `Failed to start ${providerLabel} sign-in: ${error.message}`,
      };
    }

    if (nativeAndroid) {
      if (!data?.url) {
        return {
          ok: false,
          code: 'oauth_error',
          messageAr: `لم يتم استلام رابط تسجيل الدخول من ${providerLabel}.`,
          messageEn: `Did not receive sign-in URL from ${providerLabel}.`,
        };
      }
      const opened = await openNativeAuthBrowser(data.url);
      if (!opened.ok) {
        return {
          ok: false,
          code: 'oauth_error',
          messageAr: `تعذر فتح المتصفح الآمن لـ ${providerLabel}: ${opened.error || ''}`,
          messageEn: `Failed to open secure browser for ${providerLabel}: ${opened.error || ''}`,
        };
      }
      return {
        ok: true,
        messageAr: `أكمل تسجيل الدخول عبر ${providerLabel} في المتصفح الآمن وستعود تلقائيًا إلى DISORDER.`,
        messageEn: `Complete ${providerLabel} sign-in in the secure browser to return automatically to DISORDER.`,
      };
    }

    return {
      ok: true,
      messageAr: `جارٍ تحويلك لتسجيل الدخول عبر ${providerLabel}...`,
      messageEn: `Redirecting to ${providerLabel} sign-in...`,
    };
  } catch {
    return {
      ok: false,
      code: 'oauth_error',
      messageAr: 'حدث خطأ غير متوقع أثناء الاتصال بمزوّد الدخول.',
      messageEn: 'Unexpected error while contacting authentication provider.',
    };
  }
}

export async function signUpWithUsernamePassword(
  rawUsername: string,
  password: string
): Promise<CloudAuthActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      code: 'offline',
      messageAr: 'الربط السحابي غير مفعّل حاليًا.',
      messageEn: 'Cloud authentication is not configured.',
    };
  }

  if (password.length < 8) {
    return {
      ok: false,
      code: 'weak_password',
      messageAr: 'يجب أن تكون كلمة المرور 8 أحرف على الأقل.',
      messageEn: 'Password must be at least 8 characters long.',
    };
  }

  const availability = await checkUsernameAvailabilityCloud(rawUsername);
  if (!availability.available) {
    if (availability.code === 'premium_vault') {
      const tierLabel = (availability.tier || 'rare').toUpperCase();
      return {
        ok: false,
        code: 'premium_vault',
        messageAr: `المعرّف @${availability.normalized} ضمن خزنة المعرّفات النادرة (${tierLabel} Vault) — غير متاح للتسجيل المجاني.`,
        messageEn: `@${availability.normalized} is in the ${tierLabel} Premium Vault — unavailable for free signup.`,
      };
    }
    if (availability.code === 'taken') {
      return {
        ok: false,
        code: 'taken',
        messageAr: `المعرّف @${availability.normalized} محجوز بالفعل للاعب آخر.`,
        messageEn: `@${availability.normalized} is already taken by another boss.`,
      };
    }
    if (availability.code === 'reserved') {
      return {
        ok: false,
        code: 'reserved',
        messageAr: 'هذا المعرّف محجوز للنظام — اختر اسمًا آخر.',
        messageEn: 'This handle is reserved by the system — choose another.',
      };
    }
    return {
      ok: false,
      code: availability.code,
      messageAr: 'صيغة المعرّف غير صالحة (3-20 حرفًا إنجليزيًا صغيرًا أو أرقام أو _).',
      messageEn: 'Invalid handle format (3-20 lowercase letters, numbers, or _).',
    };
  }

  const shadowEmail = generateShadowEmail();
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const currentUser = sessionData.session?.user ?? null;

    if (currentUser?.is_anonymous) {
      const { error: upgradeErr } = await supabase.auth.updateUser({
        email: shadowEmail,
        password,
      });
      if (upgradeErr) {
        return {
          ok: false,
          code: 'upgrade_error',
          messageAr: `تعذر ترقية حساب الضيف: ${upgradeErr.message}`,
          messageEn: `Failed to upgrade Guest account: ${upgradeErr.message}`,
        };
      }
    } else {
      const { error: signUpErr } = await supabase.auth.signUp({
        email: shadowEmail,
        password,
      });
      if (signUpErr) {
        return {
          ok: false,
          code: 'signup_error',
          messageAr: `تعذر إنشاء الحساب: ${signUpErr.message}`,
          messageEn: `Account creation failed: ${signUpErr.message}`,
        };
      }
    }

    const claim = await claimUsernameCloud(availability.normalized);
    if (!claim.ok) {
      return {
        ok: false,
        code: claim.code,
        messageAr: 'تم إنشاء الحساب، لكن تعذر حجز المعرّف المطلوب — جرّب حجزه من خانة @Username.',
        messageEn: 'Account created, but claiming the handle failed — try claiming it below.',
      };
    }

    return {
      ok: true,
      username: claim.username || availability.normalized,
      messageAr: `تم إنشاء حسابك وحجز @${claim.username || availability.normalized} بنجاح!`,
      messageEn: `Account created and @${claim.username || availability.normalized} claimed!`,
    };
  } catch {
    return {
      ok: false,
      code: 'error',
      messageAr: 'حدث خطأ أثناء الاتصال بالسحابة. حاول مجددًا.',
      messageEn: 'Cloud connection error. Please try again.',
    };
  }
}

export async function signInWithUsernamePassword(
  rawUsername: string,
  password: string
): Promise<CloudAuthActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      code: 'offline',
      messageAr: 'الربط السحابي غير مفعّل حاليًا.',
      messageEn: 'Cloud authentication is not configured.',
    };
  }

  const rawTrimmed = rawUsername.trim();
  const isDirectEmail = rawTrimmed.includes('@') && !rawTrimmed.startsWith('@');
  const normalized = isDirectEmail
    ? rawTrimmed.toLowerCase()
    : rawTrimmed.replace(/^@+/, '').toLowerCase();
  if (!normalized || !password) {
    return {
      ok: false,
      code: 'missing_credentials',
      messageAr: 'أدخل @Username أو البريد الإلكتروني وكلمة المرور.',
      messageEn: 'Enter your @Username or email and password.',
    };
  }

  // Allow direct email + password sign-in so accounts with a linked recovery email are NEVER locked out!
  if (isDirectEmail) {
    if (normalized.endsWith(`@${SHADOW_EMAIL_DOMAIN}`)) {
      return {
        ok: false,
        code: 'invalid_email',
        messageAr: 'استخدم @Username الخاص بك لتسجيل الدخول.',
        messageEn: 'Please sign in using your @Username.',
      };
    }
    try {
      const { error: emailSignInErr } = await supabase.auth.signInWithPassword({
        email: normalized,
        password,
      });
      if (emailSignInErr) {
        return {
          ok: false,
          code: 'invalid_password',
          messageAr: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.',
          messageEn: 'Invalid email or password.',
        };
      }
      return {
        ok: true,
        messageAr: 'مرحبًا بعودتك! جارٍ مزامنة ملفك السحابي...',
        messageEn: 'Welcome back! Syncing your cloud profile...',
      };
    } catch {
      return {
        ok: false,
        code: 'error',
        messageAr: 'حدث خطأ أثناء تسجيل الدخول. حاول مجددًا.',
        messageEn: 'Sign-in error. Please try again.',
      };
    }
  }

  try {
    const { data, error } = await supabase.rpc('resolve_username_login', {
      p_username: normalized,
    });

    if (error || !data || typeof data !== 'object') {
      return {
        ok: false,
        code: 'resolve_error',
        messageAr: `تعذر التحقق من المعرّف: ${error?.message || 'تحقق من إعدادات Supabase أو الاتصال'}`,
        messageEn: `Could not verify username: ${error?.message || 'check Supabase config or network'}`,
      };
    }

    const resolved = data as { ok?: boolean; login_email?: string; code?: string };
    if (!resolved.ok || !resolved.login_email) {
      if (resolved.code === 'oauth_only') {
        return {
          ok: false,
          code: 'oauth_only',
          messageAr: 'هذا المعرّف مربوط بحساب Google أو Discord — استخدم زر الدخول الخاص بهما.',
          messageEn: 'This handle is linked to Google or Discord — sign in using that provider.',
        };
      }
      if (resolved.code === 'use_email_login') {
        return {
          ok: false,
          code: 'use_email_login',
          messageAr: 'هذا الحساب مرتبط ببريد إلكتروني للاسترداد — اكتب بريدك الإلكتروني بدلًا من @Username في نفس الخانة أعلاه لتسجيل الدخول.',
          messageEn: 'This account has a recovery email linked — enter your email address in the same box above to sign in.',
        };
      }
      return {
        ok: false,
        code: 'not_found',
        messageAr: 'المعرّف أو كلمة المرور غير صحيحة.',
        messageEn: 'Invalid @Username or password.',
      };
    }

    const { error: signInErr } = await supabase.auth.signInWithPassword({
      email: resolved.login_email,
      password,
    });
    if (signInErr) {
      return {
        ok: false,
        code: 'invalid_password',
        messageAr: 'المعرّف أو كلمة المرور غير صحيحة.',
        messageEn: 'Invalid @Username or password.',
      };
    }

    return {
      ok: true,
      username: normalized,
      messageAr: `مرحبًا بعودتك يا @${normalized}! جارٍ مزامنة ملفك السحابي...`,
      messageEn: `Welcome back, @${normalized}! Syncing your cloud profile...`,
    };
  } catch {
    return {
      ok: false,
      code: 'error',
      messageAr: 'حدث خطأ أثناء تسجيل الدخول. حاول مجددًا.',
      messageEn: 'Sign-in error. Please try again.',
    };
  }
}

export async function updateCloudPassword(
  currentPassword: string,
  newPassword: string,
  opts?: { isOAuthFirstPassword?: boolean }
): Promise<CloudAuthActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      code: 'offline',
      messageAr: 'الربط السحابي غير مفعّل حاليًا.',
      messageEn: 'Cloud authentication is not configured.',
    };
  }
  if (newPassword.length < 8) {
    return {
      ok: false,
      code: 'weak_password',
      messageAr: 'كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل.',
      messageEn: 'New password must be at least 8 characters long.',
    };
  }

  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const user = sessionData.session?.user ?? null;
    if (!user || !user.email) {
      return {
        ok: false,
        code: 'unauthenticated',
        messageAr: 'سجّل دخولك أولاً لتغيير كلمة المرور.',
        messageEn: 'Sign in first to change your password.',
      };
    }

    const detected = detectCloudProvider(user);
    const mustVerifyCurrent = !(
      opts?.isOAuthFirstPassword &&
      (detected === 'google' || detected === 'discord')
    );

    if (mustVerifyCurrent) {
      if (!currentPassword.trim()) {
        return {
          ok: false,
          code: 'missing_current_password',
          messageAr: 'أدخل كلمة المرور الحالية أولاً للتحقق من هويتك.',
          messageEn: 'Enter your current password first to verify your identity.',
        };
      }
      const { error: verifyErr } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: currentPassword,
      });
      if (verifyErr) {
        return {
          ok: false,
          code: 'invalid_current_password',
          messageAr: 'كلمة المرور الحالية غير صحيحة.',
          messageEn: 'Current password is incorrect.',
        };
      }
    }

    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      return {
        ok: false,
        code: 'update_error',
        messageAr: `تعذر تحديث كلمة المرور: ${error.message}`,
        messageEn: `Failed to update password: ${error.message}`,
      };
    }

    return {
      ok: true,
      code: 'password_updated',
      messageAr: 'تم تحديث كلمة المرور بنجاح.',
      messageEn: 'Password updated successfully.',
    };
  } catch {
    return {
      ok: false,
      code: 'error',
      messageAr: 'حدث خطأ أثناء تحديث كلمة المرور.',
      messageEn: 'Unexpected error while updating password.',
    };
  }
}

export async function updateCloudRecoveryEmail(
  rawEmail: string
): Promise<CloudAuthActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      code: 'offline',
      messageAr: 'الربط السحابي غير مفعّل حاليًا.',
      messageEn: 'Cloud authentication is not configured.',
    };
  }
  const email = rawEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return {
      ok: false,
      code: 'invalid_email',
      messageAr: 'أدخل بريدًا إلكترونيًا صالحًا.',
      messageEn: 'Enter a valid email address.',
    };
  }
  if (email.endsWith(`@${SHADOW_EMAIL_DOMAIN}`)) {
    return {
      ok: false,
      code: 'invalid_email',
      messageAr: 'لا يمكن استخدام نطاق داخلي كبريد استرداد.',
      messageEn: 'Cannot use an internal domain as a recovery email.',
    };
  }

  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const user = sessionData.session?.user ?? null;
    if (!user) {
      return {
        ok: false,
        code: 'unauthenticated',
        messageAr: 'سجّل دخولك أولاً لربط البريد الإلكتروني.',
        messageEn: 'Sign in first to link a recovery email.',
      };
    }

    const { error } = await supabase.auth.updateUser({ email });
    if (error) {
      return {
        ok: false,
        code: 'update_error',
        messageAr: `تعذر تحديث البريد الإلكتروني: ${error.message}`,
        messageEn: `Failed to update email: ${error.message}`,
      };
    }

    return {
      ok: true,
      code: 'email_updated',
      messageAr: `تم ربط/تحديث بريد الاسترداد إلى ${email} بنجاح (يمكنك تسجيل الدخول بالبريد الإلكتروني وكلمة المرور في أي وقت).`,
      messageEn: `Recovery email updated to ${email} (you can sign in with this email & password anytime).`,
    };
  } catch {
    return {
      ok: false,
      code: 'error',
      messageAr: 'حدث خطأ أثناء تحديث البريد الإلكتروني.',
      messageEn: 'Unexpected error while updating email.',
    };
  }
}

export async function sendCloudPasswordResetEmail(
  rawIdentifier: string
): Promise<CloudAuthActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      code: 'offline',
      messageAr: 'الربط السحابي غير مفعّل حاليًا.',
      messageEn: 'Cloud authentication is not configured.',
    };
  }
  const trimmed = rawIdentifier.trim();
  if (!trimmed) {
    return {
      ok: false,
      code: 'missing_identifier',
      messageAr: 'أدخل @Username أو البريد الإلكتروني المرتبط بالحساب.',
      messageEn: 'Enter your @Username or linked recovery email.',
    };
  }

  try {
    let targetEmail = '';
    if (trimmed.includes('@') && !trimmed.startsWith('@')) {
      targetEmail = trimmed.toLowerCase();
    } else {
      const normalized = trimmed.replace(/^@+/, '').toLowerCase();
      const { data, error } = await supabase.rpc('resolve_username_login', {
        p_username: normalized,
      });
      if (error || !data || typeof data !== 'object') {
        return {
          ok: false,
          code: 'resolve_error',
          messageAr: 'تعذر التحقق من المعرّف — حاول لاحقًا.',
          messageEn: 'Could not look up that handle — please retry.',
        };
      }
      const resolved = data as { ok?: boolean; login_email?: string; code?: string };
      if (!resolved.ok || !resolved.login_email) {
        if (resolved.code === 'use_email_login') {
          return {
            ok: false,
            code: 'use_email_login',
            messageAr:
              'حماية الخصوصية: هذا الحساب مرتبط ببريد استرداد شخصي — أدخل بريدك الإلكتروني مباشرةً في الخانة أعلاه لإرسال رابط الاستعادة.',
            messageEn:
              'Privacy protection: this account has a personal recovery email linked — enter your email address directly above to send the reset link.',
          };
        }
        if (resolved.code === 'oauth_only') {
          return {
            ok: false,
            code: 'oauth_only',
            messageAr:
              'هذا الحساب مربوط بـ Google أو Discord ولا يستخدم كلمة مرور محلية — سجّل الدخول مباشرةً عبر مزوّد OAuth.',
            messageEn:
              'This account is linked via Google or Discord — sign in directly using that OAuth provider.',
          };
        }
        return {
          ok: false,
          code: 'not_found',
          messageAr: 'لم يتم العثور على حساب بهذا المعرّف.',
          messageEn: 'No account found with that @Username.',
        };
      }
      targetEmail = resolved.login_email.toLowerCase();
    }

    if (
      targetEmail.endsWith(`@${SHADOW_EMAIL_DOMAIN}`)
    ) {
      return {
        ok: false,
        code: 'no_recovery_email',
        messageAr:
          'هذا الحساب لا يملك بريد استرداد حقيقي مربوط بعد — لا يمكن إرسال رابط استعادة كلمة المرور.',
        messageEn:
          'This account has no linked recovery email yet — password reset email cannot be sent.',
      };
    }

    const redirectTo = getOAuthRedirectUrl();
    const { error: resetErr } = await supabase.auth.resetPasswordForEmail(targetEmail, {
      redirectTo,
    });
    if (resetErr) {
      return {
        ok: false,
        code: 'reset_error',
        messageAr: `تعذر إرسال رابط الاسترداد: ${resetErr.message}`,
        messageEn: `Failed to send reset link: ${resetErr.message}`,
      };
    }

    return {
      ok: true,
      code: 'reset_sent',
      messageAr: 'تم إرسال رابط إعادة تعيين كلمة المرور إلى بريد الاسترداد المرتبط بالحساب.',
      messageEn: 'Password reset link sent to your linked recovery email.',
    };
  } catch {
    return {
      ok: false,
      code: 'error',
      messageAr: 'حدث خطأ أثناء إرسال طلب استعادة كلمة المرور.',
      messageEn: 'Unexpected error while requesting password reset.',
    };
  }
}

export async function fetchCloudProfileBundle(userId: string): Promise<{
  row: CloudProfileRow | null;
  entitlements: string[];
  walletRow: CloudWalletRow | null;
}> {
  const supabase = getSupabaseClient();
  if (!supabase) return { row: null, entitlements: [], walletRow: null };

  const [profileRes, entRes, walletRpcRes] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
    supabase.from('user_entitlements').select('sku_id').eq('user_id', userId),
    supabase.rpc('wallet_get_or_init'),
  ]);

  const row = (profileRes.data as CloudProfileRow | null) ?? null;
  const entitlements = Array.isArray(entRes.data)
    ? entRes.data
        .map((r) => (r && typeof r.sku_id === 'string' ? r.sku_id : ''))
        .filter(Boolean)
    : [];

  let walletRow: CloudWalletRow | null = null;
  if (!walletRpcRes.error && walletRpcRes.data && typeof walletRpcRes.data === 'object') {
    const payload = walletRpcRes.data as { ok?: boolean; wallet?: CloudWalletRow };
    if (payload.ok && payload.wallet) {
      walletRow = payload.wallet;
    }
  }

  return { row, entitlements, walletRow };
}

export async function pushCloudProfile(
  userId: string,
  profile: PlayerProfileState
): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (!supabase) return false;

  try {
    // Strip wallet from preferences on cloud push: public.user_wallets is server-authoritative
    const { wallet: _strippedWallet, ...safePreferences } = profile.preferences;
    // Note: username & username_changed_at are intentionally omitted (guarded by claim_username RPC trigger)
    const { error } = await supabase.from('profiles').upsert(
      {
        id: userId,
        profile_code: profile.profileId,
        guest_tag: profile.guestTag,
        character_name: profile.characterName,
        avatar_id: profile.avatarId,
        title_id: profile.titleId,
        frame_id: profile.frameId,
        career: profile.career,
        unlocked_achievements: profile.unlockedAchievements,
        hall_of_fame: profile.hallOfFame,
        recorded_run_signatures: profile.recordedRunSignatures,
        preferences: safePreferences,
        sync_version: profile.syncVersion,
      },
      { onConflict: 'id' }
    );
    return !error;
  } catch {
    return false;
  }
}

function mapWalletRpcError(code: string): { ar: string; en: string } {
  switch (code) {
    case 'already_claimed':
      return {
        ar: 'تم استلام هذه المكافأة اليوم بالفعل.',
        en: 'This daily reward has already been claimed today.',
      };
    case 'insufficient_coins':
      return {
        ar: 'رصيد العملات الذهبية غير كافٍ.',
        en: 'Insufficient Coins balance.',
      };
    case 'insufficient_diamonds':
      return {
        ar: 'رصيد الألماس غير كافٍ.',
        en: 'Insufficient Diamonds balance.',
      };
    case 'diamonds_only':
      return {
        ar: 'هذا العنصر متاح بالألماس فقط.',
        en: 'This item is available for Diamonds only.',
      };
    case 'max_slots_reached':
      return {
        ar: 'وصلت للحد الأقصى لخانات الحفظ (10 خانات).',
        en: 'Maximum Save Slots (10) already unlocked.',
      };
    case 'insufficient_tokens':
      return {
        ar: 'لا تملك تذاكر كافية لهذا الإجراء.',
        en: 'Not enough tokens available for this action.',
      };
    case 'daily_cap_reached':
      return {
        ar: 'وصلت للحد اليومي لهذه المكافأة — تتجدد عند منتصف الليل UTC.',
        en: 'Daily limit reached for this reward — resets at midnight UTC.',
      };
    case 'insufficient_ad_skip_tickets':
      return {
        ar: 'لا تملك تذاكر تخطي إعلان كافية.',
        en: 'Not enough Ad-Skip tickets available.',
      };
    case 'already_credited':
      return {
        ar: 'تم احتساب هذه العملية في خزنتك مسبقًا.',
        en: 'This reward or receipt was already credited.',
      };
    case 'cooldown_active':
      return {
        ar: 'انتظر 3 دقائق بين كل مكافأة نهاية جولة وأخرى.',
        en: 'Please wait 3 minutes between end-of-run coin claims.',
      };
    case 'invalid_receipt':
      return {
        ar: 'تعذّر التحقق من إيصال Google Play — تأكد من إتمام عملية الدفع ثم استخدم استعادة المشتريات.',
        en: 'Could not verify Google Play receipt — ensure payment completed, then tap Restore Purchases.',
      };
    case 'purchase_pending':
      return {
        ar: 'عملية الدفع ما زالت قيد التأكيد لدى Google Play — سيتم تفعيلها فور اكتمالها عبر استعادة المشتريات.',
        en: 'Payment is still pending on Google Play — tap Restore Purchases once confirmed.',
      };
    case 'purchase_cancelled':
      return {
        ar: 'تم إلغاء عملية الشراء لدى Google Play.',
        en: 'This purchase was cancelled on Google Play.',
      };
    case 'receipt_already_claimed_by_other_account':
      return {
        ar: 'هذا الإيصال مسجّل بالفعل على حساب DISORDER آخر.',
        en: 'This Google Play receipt is already linked to another DISORDER account.',
      };
    case 'verification_unavailable':
    case 'verification_failed':
      return {
        ar: 'خادم التحقق من المشتريات غير متاح مؤقتًا — عملية الشراء محفوظة بأمان لدى Google Play، اضغط «استعادة المشتريات» بعد لحظات.',
        en: 'Purchase verification server is temporarily unreachable — your purchase is safe on Google Play; tap Restore Purchases shortly.',
      };
    case 'unauthenticated':
      return {
        ar: 'انتهت الجلسة — سجّل دخولك مجددًا.',
        en: 'Session expired — please sign in again.',
      };
    default:
      return {
        ar: 'تعذّر تنفيذ العملية على الخادم — حاول مجددًا.',
        en: 'Could not complete server wallet action — please retry.',
      };
  }
}

async function callWalletRpc(
  rpcName: string,
  params?: Record<string, unknown>,
  successMsg?: { ar: string; en: string }
): Promise<CloudWalletActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      code: 'offline',
      messageAr: 'الربط السحابي غير مفعّل حاليًا.',
      messageEn: 'Cloud service is offline.',
    };
  }
  try {
    const { data, error } = params
      ? await supabase.rpc(rpcName, params)
      : await supabase.rpc(rpcName);
    if (error || !data || typeof data !== 'object') {
      return {
        ok: false,
        code: 'rpc_error',
        messageAr: 'تعذّر الاتصال بخزنة السيرفر — حاول لاحقًا.',
        messageEn: 'Failed to reach server wallet vault — please retry.',
      };
    }
    const payload = data as {
      ok?: boolean;
      code?: string;
      wallet?: CloudWalletRow;
      entitlements?: unknown;
    };
    const wallet = cloudWalletRowToState(payload.wallet) ?? undefined;
    const entitlements = Array.isArray(payload.entitlements)
      ? payload.entitlements.filter((x): x is string => typeof x === 'string')
      : undefined;
    if (!payload.ok) {
      const code = payload.code || 'error';
      const msg = mapWalletRpcError(code);
      return { ok: false, code, wallet, entitlements, messageAr: msg.ar, messageEn: msg.en };
    }
    return {
      ok: true,
      code: payload.code || 'ok',
      wallet,
      entitlements,
      messageAr: successMsg?.ar || 'تم تحديث خزنتك السحابية بنجاح!',
      messageEn: successMsg?.en || 'Cloud vault updated cleanly!',
    };
  } catch {
    return {
      ok: false,
      code: 'error',
      messageAr: 'حدث خطأ غير متوقع في خزنة السيرفر.',
      messageEn: 'Unexpected server wallet error.',
    };
  }
}

export async function claimDailyStreakCloud(): Promise<CloudWalletActionResult> {
  return callWalletRpc('wallet_claim_daily_streak', undefined, {
    ar: 'تم استلام مكافأة الدخول اليومي في خزنتك السحابية!',
    en: 'Daily login streak reward credited to your cloud vault!',
  });
}

export async function claimDailyContractCloud(): Promise<CloudWalletActionResult> {
  return callWalletRpc('wallet_claim_daily_contract', undefined, {
    ar: 'اكتملت المهمة اليومية: +5 💎 ألماس في خزنتك السحابية!',
    en: 'Daily Contract complete: +5 💎 Diamonds credited to your cloud vault!',
  });
}

export async function exchangeDiamondsToCoinsCloud(
  offerId: 'ex_25' | 'ex_100' | 'ex_300'
): Promise<CloudWalletActionResult> {
  return callWalletRpc(
    'wallet_exchange_diamonds_to_coins',
    { p_offer_id: offerId },
    {
      ar: 'تم تحويل الألماس إلى عملات ذهبية بنجاح!',
      en: 'Exchanged Diamonds into Coins successfully!',
    }
  );
}

export async function buyConsumableCloud(
  offerId: string,
  currency: 'coins' | 'diamonds',
  runSeed?: number
): Promise<CloudWalletActionResult> {
  return callWalletRpc(
    'wallet_buy_consumable',
    {
      p_offer_id: offerId,
      p_currency: currency,
      p_run_seed: typeof runSeed === 'number' ? runSeed : null,
    },
    {
      ar: 'تم الشراء وتحديث رصيدك السحابي بنجاح!',
      en: 'Purchase completed in your cloud vault!',
    }
  );
}

export async function buyCosmeticCloud(
  skuId: string,
  currency: 'coins' | 'diamonds'
): Promise<CloudWalletActionResult> {
  return callWalletRpc(
    'wallet_buy_cosmetic',
    { p_sku_id: skuId, p_currency: currency },
    {
      ar: 'تم فتح المظهر للأبد في خزنتك السحابية!',
      en: 'Cosmetic permanently unlocked in your cloud vault!',
    }
  );
}

export async function consumeWalletTokenCloud(
  tokenKind: 'rewind' | 'ad_skip' | 'second_chance' | 'double_run'
): Promise<CloudWalletActionResult> {
  return callWalletRpc(
    'wallet_consume_token',
    { p_token_kind: tokenKind },
    {
      ar: 'تم استخدام التذكرة بنجاح.',
      en: 'Token consumed successfully.',
    }
  );
}

export async function creditAdRewardCloud(params: {
  rewardType: 'daily_coins' | 'daily_diamond' | 'consumable_ad' | 'trial_cosmetic';
  useSkip?: boolean;
  offerId?: string;
  trialSku?: string;
  runSeed?: number;
  currentDay?: number;
}): Promise<CloudWalletActionResult> {
  return callWalletRpc(
    'wallet_credit_ad_reward',
    {
      p_reward_type: params.rewardType,
      p_use_skip: Boolean(params.useSkip),
      p_offer_id: params.offerId ?? null,
      p_trial_sku: params.trialSku ?? null,
      p_run_seed: typeof params.runSeed === 'number' ? params.runSeed : null,
      p_current_day: typeof params.currentDay === 'number' ? params.currentDay : null,
    },
    {
      ar: 'تم حفظ المكافأة في خزنتك السحابية بنجاح!',
      en: 'Reward credited to your cloud vault!',
    }
  );
}

export async function creditRunRewardCloud(params: {
  runSig: string;
  day: number;
  victory: boolean;
  difficulty: string;
  pureIronman: boolean;
  useDoubleRun?: boolean;
}): Promise<CloudWalletActionResult> {
  return callWalletRpc(
    'wallet_credit_run_reward',
    {
      p_run_sig: params.runSig,
      p_day: Math.max(1, Math.round(params.day)),
      p_victory: Boolean(params.victory),
      p_difficulty: params.difficulty || 'medium',
      p_pure_ironman: Boolean(params.pureIronman),
      p_use_double_run: Boolean(params.useDoubleRun),
    },
    {
      ar: 'تم حفظ عملات نهاية الجولة في خزنتك السحابية!',
      en: 'End-of-run Coins credited to your cloud vault!',
    }
  );
}

export async function recordPlayPurchaseCloud(params: {
  skuId: string;
  purchaseToken?: string;
  orderId?: string;
}): Promise<CloudWalletActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      code: 'offline',
      messageAr: 'الربط السحابي غير مفعّل حاليًا.',
      messageEn: 'Cloud service is offline.',
    };
  }

  if (!params.purchaseToken || params.purchaseToken.trim().length < 12) {
    const msg = mapWalletRpcError('invalid_receipt');
    return { ok: false, code: 'invalid_receipt', messageAr: msg.ar, messageEn: msg.en };
  }

  try {
    const { data, error } = await supabase.functions.invoke('verify-play-purchase', {
      body: {
        skuId: params.skuId,
        purchaseToken: params.purchaseToken.trim(),
        orderId: params.orderId ?? null,
      },
    });

    if (error) {
      let errCode = 'verification_failed';
      try {
        const ctx = (error as { context?: { json?: () => Promise<unknown> } }).context;
        if (ctx && typeof ctx.json === 'function') {
          const parsed = (await ctx.json()) as { code?: string } | null;
          if (parsed?.code && typeof parsed.code === 'string') {
            errCode = parsed.code;
          }
        }
      } catch {
        // Ignore error body parse failures
      }
      const msg = mapWalletRpcError(errCode);
      return { ok: false, code: errCode, messageAr: msg.ar, messageEn: msg.en };
    }

    const payload = (data && typeof data === 'object' ? data : null) as {
      ok?: boolean;
      code?: string;
      wallet?: CloudWalletRow;
      entitlements?: unknown;
    } | null;

    if (!payload) {
      const msg = mapWalletRpcError('verification_failed');
      return { ok: false, code: 'verification_failed', messageAr: msg.ar, messageEn: msg.en };
    }

    const wallet = cloudWalletRowToState(payload.wallet) ?? undefined;
    const entitlements = Array.isArray(payload.entitlements)
      ? payload.entitlements.filter((x): x is string => typeof x === 'string')
      : undefined;

    if (!payload.ok) {
      const code = payload.code || 'verification_failed';
      const msg = mapWalletRpcError(code);
      return { ok: false, code, wallet, entitlements, messageAr: msg.ar, messageEn: msg.en };
    }

    return {
      ok: true,
      code: payload.code || 'ok',
      wallet,
      entitlements,
      messageAr: 'تم التحقق من إيصال Google Play ومزامنة مشترياتك في خزنتك السحابية بنجاح!',
      messageEn: 'Google Play receipt verified and synced to your cloud vault!',
    };
  } catch {
    const msg = mapWalletRpcError('verification_failed');
    return {
      ok: false,
      code: 'verification_failed',
      messageAr: msg.ar,
      messageEn: msg.en,
    };
  }
}

export async function signOutCloud(): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;
  try {
    await supabase.auth.signOut();
  } catch {
    // ignore signout error
  }
}

export async function deleteCloudAccount(): Promise<{ ok: boolean; error?: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) return { ok: true };
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) return { ok: true };

    const { data, error } = await supabase.rpc('delete_my_account');
    if (error) {
      return { ok: false, error: error.message };
    }
    const rpcRes = data as { ok?: boolean; code?: string } | null;
    if (rpcRes && rpcRes.ok === false) {
      return { ok: false, error: rpcRes.code || 'delete_rejected' };
    }
    await supabase.auth.signOut();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'delete_failed' };
  }
}

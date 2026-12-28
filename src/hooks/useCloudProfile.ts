import { useCallback, useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  CloudAuthActionResult,
  CloudAuthProvider,
  CloudUsernameCheckResult,
  CloudUsernameClaimResult,
  CloudWalletActionResult,
  buyConsumableCloud,
  buyCosmeticCloud,
  checkUsernameAvailabilityCloud,
  claimDailyContractCloud,
  claimDailyStreakCloud,
  claimUsernameCloud,
  consumeWalletTokenCloud,
  creditAdRewardCloud,
  creditRunRewardCloud,
  recordPlayPurchaseCloud,
  deleteCloudAccount,
  detectCloudProvider,
  exchangeDiamondsToCoinsCloud,
  fetchCloudProfileBundle,
  handleNativeOAuthCallbackUrl,
  getRealAccountEmail,
  hasPremiumUsernameChange,
  mergeCloudWithLocalProfile,
  pushCloudProfile,
  signInWithOAuthProvider,
  sendCloudPasswordResetEmail,
  signInWithUsernamePassword,
  signOutCloud,
  signUpWithUsernamePassword,
  updateCloudPassword,
  updateCloudRecoveryEmail,
} from '../utils/cloudProfileService';
import { PlayerProfileState } from '../utils/profileManager';
import { isNativeAndroid, registerNativeUrlOpenHandler } from '../utils/nativeBridge';
import { getSupabaseClient, isSupabaseConfigured } from '../utils/supabaseClient';
import { consumeUsernameRenameToken, normalizeWalletState } from '../utils/walletManager';

export type CloudSyncStatus = 'offline' | 'idle' | 'syncing' | 'synced' | 'error';

export interface CloudProfileController {
  configured: boolean;
  userId: string | null;
  provider: CloudAuthProvider;
  isLinked: boolean;
  cloudUsername: string | null;
  accountEmail: string | null;
  hasPremiumRename: boolean;
  syncStatus: CloudSyncStatus;
  lastSyncedAt: number | null;
  oauthCallbackError?: string | null;
  clearOAuthCallbackError?: () => void;
  checkUsername: (candidate: string) => Promise<CloudUsernameCheckResult>;
  claimUsername: (newUsername: string) => Promise<CloudUsernameClaimResult>;
  signInWithGoogle: () => Promise<CloudAuthActionResult>;
  signInWithDiscord: () => Promise<CloudAuthActionResult>;
  signUpWithUsername: (username: string, password: string) => Promise<CloudAuthActionResult>;
  signInWithUsername: (username: string, password: string) => Promise<CloudAuthActionResult>;
  changePassword: (
    currentPassword: string,
    newPassword: string,
    opts?: { isOAuthFirstPassword?: boolean }
  ) => Promise<CloudAuthActionResult>;
  updateEmail: (newEmail: string) => Promise<CloudAuthActionResult>;
  sendPasswordReset: (identifier: string) => Promise<CloudAuthActionResult>;
  signOut: () => Promise<void>;
  syncNow: () => Promise<boolean>;
  deleteAccount: () => Promise<{ ok: boolean; error?: string }>;
  walletClaimStreak: () => Promise<CloudWalletActionResult>;
  walletClaimContract: () => Promise<CloudWalletActionResult>;
  walletExchange: (offerId: 'ex_25' | 'ex_100' | 'ex_300') => Promise<CloudWalletActionResult>;
  walletBuyConsumable: (
    offerId: string,
    currency: 'coins' | 'diamonds',
    runSeed?: number
  ) => Promise<CloudWalletActionResult>;
  walletBuyCosmetic: (skuId: string, currency: 'coins' | 'diamonds') => Promise<CloudWalletActionResult>;
  walletConsumeToken: (
    tokenKind: 'rewind' | 'ad_skip' | 'second_chance' | 'double_run'
  ) => Promise<CloudWalletActionResult>;
  walletCreditAdReward?: (params: {
    rewardType: 'daily_coins' | 'daily_diamond' | 'consumable_ad' | 'trial_cosmetic';
    useSkip?: boolean;
    offerId?: string;
    trialSku?: string;
    runSeed?: number;
    currentDay?: number;
  }) => Promise<CloudWalletActionResult>;
  walletCreditRunReward?: (params: {
    runSig: string;
    day: number;
    victory: boolean;
    difficulty: string;
    pureIronman: boolean;
    useDoubleRun?: boolean;
  }) => Promise<CloudWalletActionResult>;
  walletRecordPlayPurchase?: (params: {
    skuId: string;
    purchaseToken?: string;
    orderId?: string;
  }) => Promise<CloudWalletActionResult>;
}

interface UseCloudProfileOptions {
  profile: PlayerProfileState;
  onUpdateProfile: (updater: (prev: PlayerProfileState) => PlayerProfileState) => void;
  onDeleteLocalProfile: () => void;
}

export function useCloudProfile({
  profile,
  onUpdateProfile,
  onDeleteLocalProfile,
}: UseCloudProfileOptions): CloudProfileController {
  const configured = isSupabaseConfigured();
  const [userId, setUserId] = useState<string | null>(null);
  const [provider, setProvider] = useState<CloudAuthProvider>('none');
  const [cloudUsername, setCloudUsername] = useState<string | null>(profile.username);
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>(configured ? 'idle' : 'offline');
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [oauthCallbackError, setOAuthCallbackError] = useState<string | null>(null);
  const clearOAuthCallbackError = useCallback(() => setOAuthCallbackError(null), []);

  const profileRef = useRef<PlayerProfileState>(profile);
  const onUpdateProfileRef = useRef(onUpdateProfile);
  const lastPushedSigRef = useRef<string>('');
  const lastHydratedKeyRef = useRef<string>('');
  const hydratingKeyRef = useRef<string | null>(null);

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  useEffect(() => {
    onUpdateProfileRef.current = onUpdateProfile;
  }, [onUpdateProfile]);

  const hydrateFromSession = useCallback(
    async (session: Session | null, force: boolean = false) => {
      const user = session?.user ?? null;
      if (!user) {
        lastHydratedKeyRef.current = '';
        hydratingKeyRef.current = null;
        setUserId(null);
        setProvider('none');
        setCloudUsername(null);
        setAccountEmail(null);
        setSyncStatus(configured ? 'idle' : 'offline');
        return;
      }

      const sessionKey = `${user.id}:${session?.access_token ?? ''}`;
      if (!force && (hydratingKeyRef.current === sessionKey || lastHydratedKeyRef.current === sessionKey)) {
        return;
      }
      hydratingKeyRef.current = sessionKey;

      const detected = detectCloudProvider(user);
      setUserId(user.id);
      setProvider(detected);
      setAccountEmail(getRealAccountEmail(user));
      setSyncStatus('syncing');

      try {
        const { row, entitlements, walletRow } = await fetchCloudProfileBundle(user.id);
        setCloudUsername(typeof row?.username === 'string' ? row.username : null);

        // Compute merged profile synchronously BEFORE queueing React 19 state update so
        // pushCloudProfile NEVER overwrites the cloud row with an unmerged local Guest profile.
        const merged = mergeCloudWithLocalProfile(profileRef.current, row, entitlements, detected, walletRow);
        profileRef.current = merged;
        onUpdateProfileRef.current((prev) =>
          mergeCloudWithLocalProfile(prev, row, entitlements, detected, walletRow)
        );

        const ok = await pushCloudProfile(user.id, merged);
        if (ok) {
          lastPushedSigRef.current = `${user.id}:${merged.syncVersion}:${merged.updatedAt}`;
          lastHydratedKeyRef.current = sessionKey;
          setSyncStatus('synced');
          setLastSyncedAt(Date.now());
        } else {
          setSyncStatus('error');
        }
      } catch {
        setSyncStatus('error');
      } finally {
        if (hydratingKeyRef.current === sessionKey) {
          hydratingKeyRef.current = null;
        }
      }
    },
    [configured]
  );

  // Initialize Supabase session listener ONCE per auth client lifecycle (never torn down on gameplay clicks)
  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return;

    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      void hydrateFromSession(data.session ?? null);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'SIGNED_IN') {
        setOAuthCallbackError(null);
      }
      const force = event === 'SIGNED_IN' || event === 'USER_UPDATED';
      void hydrateFromSession(session ?? null, force);
    });

    const unsubDeepLink = isNativeAndroid()
      ? registerNativeUrlOpenHandler((url) => {
          void handleNativeOAuthCallbackUrl(url).then((res) => {
            if (!active || !res.handled) return;
            if (!res.ok) {
              setOAuthCallbackError(res.error || 'OAuth sign-in did not complete.');
            } else {
              setOAuthCallbackError(null);
            }
          });
        })
      : () => {};

    return () => {
      active = false;
      unsubDeepLink();
      listener.subscription.unsubscribe();
    };
  }, [hydrateFromSession]);

  // Debounced auto-sync when profile changes while authenticated
  useEffect(() => {
    if (!configured || !userId) return;
    const sig = `${userId}:${profile.syncVersion}:${profile.updatedAt}`;
    if (sig === lastPushedSigRef.current) return;

    const timer = window.setTimeout(() => {
      setSyncStatus('syncing');
      void pushCloudProfile(userId, profileRef.current).then((ok) => {
        if (ok) {
          lastPushedSigRef.current = sig;
          setSyncStatus('synced');
          setLastSyncedAt(Date.now());
        } else {
          setSyncStatus('error');
        }
      });
    }, 1400);

    return () => window.clearTimeout(timer);
  }, [configured, profile.syncVersion, profile.updatedAt, userId]);

  const checkUsername = useCallback(
    (candidate: string) => checkUsernameAvailabilityCloud(candidate),
    []
  );

  const claimUsername = useCallback(
    async (newUsername: string): Promise<CloudUsernameClaimResult> => {
      const hadExisting = Boolean(cloudUsername || profileRef.current.username);
      const hasPassRename = hasPremiumUsernameChange(profileRef.current.entitlements);
      const curWallet = normalizeWalletState(
        profileRef.current.wallet ?? profileRef.current.preferences?.wallet
      );
      const res = await claimUsernameCloud(newUsername);
      if (res.ok && res.username && res.code !== 'unchanged') {
        const claimed = res.username;
        setCloudUsername(claimed);
        const shouldSpendToken = hadExisting && !hasPassRename && curWallet.usernameRenameTokens > 0;
        onUpdateProfile((prev) => {
          let nextWallet = normalizeWalletState(prev.wallet ?? prev.preferences?.wallet);
          if (shouldSpendToken) {
            const spent = consumeUsernameRenameToken(nextWallet);
            if (spent.ok) nextWallet = spent.wallet;
          }
          return {
            ...prev,
            accountMode: 'linked',
            username: claimed,
            usernameChangedAt: Date.now(),
            wallet: nextWallet,
            preferences: { ...prev.preferences, wallet: nextWallet },
            updatedAt: Date.now(),
            syncVersion: prev.syncVersion + 1,
          };
        });
      }
      return res;
    },
    [cloudUsername, onUpdateProfile]
  );

  const signInWithGoogle = useCallback(() => signInWithOAuthProvider('google'), []);
  const signInWithDiscord = useCallback(() => signInWithOAuthProvider('discord'), []);

  const signUpWithUsername = useCallback(
    async (username: string, password: string): Promise<CloudAuthActionResult> => {
      const res = await signUpWithUsernamePassword(username, password);
      if (res.ok && res.username) {
        setCloudUsername(res.username);
        onUpdateProfile((prev) => ({
          ...prev,
          accountMode: 'linked',
          authProvider: 'email',
          username: res.username || prev.username,
          usernameChangedAt: Date.now(),
          updatedAt: Date.now(),
          syncVersion: prev.syncVersion + 1,
        }));
      }
      return res;
    },
    [onUpdateProfile]
  );

  const signInWithUsername = useCallback(
    (username: string, password: string) => signInWithUsernamePassword(username, password),
    []
  );

  const changePassword = useCallback(
    (
      currentPassword: string,
      newPassword: string,
      opts?: { isOAuthFirstPassword?: boolean }
    ) => updateCloudPassword(currentPassword, newPassword, opts),
    []
  );

  const sendPasswordReset = useCallback(
    (identifier: string) => sendCloudPasswordResetEmail(identifier),
    []
  );

  const updateEmail = useCallback(async (newEmail: string): Promise<CloudAuthActionResult> => {
    const res = await updateCloudRecoveryEmail(newEmail);
    if (res.ok) {
      setAccountEmail(newEmail.trim().toLowerCase());
    }
    return res;
  }, []);

  const signOut = useCallback(async () => {
    await signOutCloud();
    lastPushedSigRef.current = '';
    lastHydratedKeyRef.current = '';
    hydratingKeyRef.current = null;
    setUserId(null);
    setProvider('none');
    setCloudUsername(null);
    setAccountEmail(null);
    setLastSyncedAt(null);
    setSyncStatus(configured ? 'idle' : 'offline');
    // Security Seal (v3.3.0): Reset local profile to a clean Guest state on sign-out
    // so achievements, career stats & paid entitlements never leak into another account on the same device.
    onDeleteLocalProfile();
  }, [configured, onDeleteLocalProfile]);

  const syncNow = useCallback(async (): Promise<boolean> => {
    if (!userId) return false;
    setSyncStatus('syncing');
    const ok = await pushCloudProfile(userId, profileRef.current);
    setSyncStatus(ok ? 'synced' : 'error');
    if (ok) setLastSyncedAt(Date.now());
    return ok;
  }, [userId]);

  const deleteAccount = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    const res = await deleteCloudAccount();
    if (!res.ok) return res;
    lastPushedSigRef.current = '';
    lastHydratedKeyRef.current = '';
    hydratingKeyRef.current = null;
    setUserId(null);
    setProvider('none');
    setCloudUsername(null);
    setAccountEmail(null);
    setLastSyncedAt(null);
    setSyncStatus(configured ? 'idle' : 'offline');
    onDeleteLocalProfile();
    return { ok: true };
  }, [configured, onDeleteLocalProfile]);

  const applyServerWalletResult = useCallback(
    (res: CloudWalletActionResult): CloudWalletActionResult => {
      if (res.wallet || (res.entitlements && res.entitlements.length > 0)) {
        const nextWallet = res.wallet;
        const serverEnts = res.entitlements;
        onUpdateProfile((prev) => ({
          ...prev,
          entitlements:
            serverEnts && serverEnts.length > 0
              ? Array.from(new Set([...prev.entitlements, ...serverEnts]))
              : prev.entitlements,
          wallet: nextWallet ?? prev.wallet,
          preferences: nextWallet
            ? { ...prev.preferences, wallet: nextWallet }
            : prev.preferences,
          updatedAt: Date.now(),
        }));
      }
      return res;
    },
    [onUpdateProfile]
  );

  const walletClaimStreak = useCallback(
    async () => applyServerWalletResult(await claimDailyStreakCloud()),
    [applyServerWalletResult]
  );

  const walletClaimContract = useCallback(
    async () => applyServerWalletResult(await claimDailyContractCloud()),
    [applyServerWalletResult]
  );

  const walletExchange = useCallback(
    async (offerId: 'ex_25' | 'ex_100' | 'ex_300') =>
      applyServerWalletResult(await exchangeDiamondsToCoinsCloud(offerId)),
    [applyServerWalletResult]
  );

  const walletBuyConsumable = useCallback(
    async (offerId: string, currency: 'coins' | 'diamonds', runSeed?: number) =>
      applyServerWalletResult(await buyConsumableCloud(offerId, currency, runSeed)),
    [applyServerWalletResult]
  );

  const walletBuyCosmetic = useCallback(
    async (skuId: string, currency: 'coins' | 'diamonds') =>
      applyServerWalletResult(await buyCosmeticCloud(skuId, currency)),
    [applyServerWalletResult]
  );

  const walletConsumeToken = useCallback(
    async (tokenKind: 'rewind' | 'ad_skip' | 'second_chance' | 'double_run') =>
      applyServerWalletResult(await consumeWalletTokenCloud(tokenKind)),
    [applyServerWalletResult]
  );

  const walletCreditAdReward = useCallback(
    async (params: {
      rewardType: 'daily_coins' | 'daily_diamond' | 'consumable_ad' | 'trial_cosmetic';
      useSkip?: boolean;
      offerId?: string;
      trialSku?: string;
      runSeed?: number;
      currentDay?: number;
    }) => applyServerWalletResult(await creditAdRewardCloud(params)),
    [applyServerWalletResult]
  );

  const walletCreditRunReward = useCallback(
    async (params: {
      runSig: string;
      day: number;
      victory: boolean;
      difficulty: string;
      pureIronman: boolean;
      useDoubleRun?: boolean;
    }) => applyServerWalletResult(await creditRunRewardCloud(params)),
    [applyServerWalletResult]
  );

  const walletRecordPlayPurchase = useCallback(
    async (params: { skuId: string; purchaseToken?: string; orderId?: string }) =>
      applyServerWalletResult(await recordPlayPurchaseCloud(params)),
    [applyServerWalletResult]
  );

  const isLinked = provider === 'google' || provider === 'discord' || provider === 'username';
  const renameTokens = normalizeWalletState(profile.wallet ?? profile.preferences?.wallet).usernameRenameTokens;

  return {
    configured,
    userId,
    provider,
    isLinked,
    cloudUsername,
    accountEmail,
    hasPremiumRename: hasPremiumUsernameChange(profile.entitlements) || renameTokens > 0,
    syncStatus,
    lastSyncedAt,
    oauthCallbackError,
    clearOAuthCallbackError,
    checkUsername,
    claimUsername,
    signInWithGoogle,
    signInWithDiscord,
    signUpWithUsername,
    signInWithUsername,
    changePassword,
    updateEmail,
    sendPasswordReset,
    signOut,
    syncNow,
    deleteAccount,
    walletClaimStreak,
    walletClaimContract,
    walletExchange,
    walletBuyConsumable,
    walletBuyCosmetic,
    walletConsumeToken,
    walletCreditAdReward,
    walletCreditRunReward,
    walletRecordPlayPurchase,
  };
}

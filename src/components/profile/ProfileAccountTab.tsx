import React, { useEffect, useRef, useState } from 'react';
import {
  Clock,
  Crown,
  Download,
  Eye,
  EyeOff,
  Globe,
  Loader2,
  Lock,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Gamepad2,
  Trash2,
  Trophy,
  Upload,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { LEGAL_META } from '../../data/legal';
import { Lang } from '../../engine/types';
import type { CloudProfileController } from '../../hooks/useCloudProfile';
import {
  BANNER_MAP,
  PROFILE_ACHIEVEMENTS,
  PROFILE_AVATARS,
  PROFILE_BADGES,
  PROFILE_BANNERS,
  PROFILE_FRAMES,
  PROFILE_NAME_STYLES,
  PROFILE_TITLES,
  hasAdminAccess,
  isBadgeUnlocked,
  isCosmeticUnlocked,
  isNameStyleUnlocked,
} from '../../data/profileCatalog';
import { BannerBackdrop } from '../BannerBackdrop';
import { CloudUsernameCheckResult, hasPremiumAutomation } from '../../utils/cloudProfileService';
import { exportSaveFileSmart } from '../../utils/nativeBridge';
import {
  PlayGamesStatus,
  connectPlayGames,
  getPlayGamesStatus,
  isPlayGamesAvailable,
  openPlayGamesAchievements,
  openPlayGamesLeaderboards,
  syncPlayGamesProgress,
} from '../../utils/playGamesBridge';
import { getEffectiveCosmeticSkus, normalizeWalletState } from '../../utils/walletManager';
import {
  PlayerProfileState,
  USERNAME_CHANGE_COOLDOWN_MS,
  exportProfileJson,
  getDisplayHandle,
  importProfileJson,
  validateUsername,
} from '../../utils/profileManager';

interface ProfileAccountTabProps {
  lang: Lang;
  profile: PlayerProfileState;
  cloudAuth?: CloudProfileController;
  onUpdateProfile: (updater: (prev: PlayerProfileState) => PlayerProfileState) => void;
  onSyncCharNameAfterImport: (name: string) => void;
  onOpenDeleteModal: () => void;
  accountNotice: string;
  accountNoticeTone: 'info' | 'success' | 'error';
  onSetAccountNotice: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

export const ProfileAccountTab: React.FC<ProfileAccountTabProps> = ({
  lang,
  profile,
  cloudAuth,
  onUpdateProfile,
  onSyncCharNameAfterImport,
  onOpenDeleteModal,
  accountNotice,
  accountNoticeTone,
  onSetAccountNotice,
}) => {
  const isAr = lang === 'ar';
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const playGamesSupported = isPlayGamesAvailable();
  const [playGamesStatus, setPlayGamesStatus] = useState<PlayGamesStatus>({ authenticated: false });
  const [playGamesBusy, setPlayGamesBusy] = useState(false);

  useEffect(() => {
    if (!playGamesSupported) return;
    let active = true;
    void getPlayGamesStatus().then((status) => {
      if (active) setPlayGamesStatus(status);
    });
    return () => {
      active = false;
    };
  }, [playGamesSupported]);

  const oauthCallbackError = cloudAuth?.oauthCallbackError;
  const clearOAuthCallbackError = cloudAuth?.clearOAuthCallbackError;

  useEffect(() => {
    if (!oauthCallbackError) return;
    onSetAccountNotice(
      isAr
        ? `تعذّر إكمال تسجيل الدخول الخارجي: ${oauthCallbackError}`
        : `Could not complete external sign-in: ${oauthCallbackError}`,
      'error'
    );
    clearOAuthCallbackError?.();
  }, [oauthCallbackError, clearOAuthCallbackError, isAr, onSetAccountNotice]);

  const handleConnectPlayGames = async () => {
    if (!playGamesSupported || playGamesBusy) return;
    setPlayGamesBusy(true);
    try {
      const status = await connectPlayGames();
      setPlayGamesStatus(status);
      if (status.authenticated) {
        await syncPlayGamesProgress(profile);
        onSetAccountNotice(
          isAr
            ? `تم ربط Google Play Games${status.displayName ? ` (${status.displayName})` : ''} ومزامنة الإنجازات والمتصدرين بنجاح.`
            : `Connected to Google Play Games${status.displayName ? ` (${status.displayName})` : ''} and synced progress.`,
          'success'
        );
      } else {
        onSetAccountNotice(
          isAr
            ? `تعذر الربط بـ Google Play Games${status.error ? `: ${status.error}` : '.'}`
            : `Could not connect to Google Play Games${status.error ? `: ${status.error}` : '.'}`,
          'error'
        );
      }
    } finally {
      setPlayGamesBusy(false);
    }
  };

  const [authMode, setAuthMode] = useState<'signup' | 'signin'>('signup');
  const [authUsername, setAuthUsername] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authNotice, setAuthNotice] = useState('');
  const [authNoticeTone, setAuthNoticeTone] = useState<'info' | 'success' | 'error'>('info');

  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [forgotBusy, setForgotBusy] = useState(false);

  const [curPasswordInput, setCurPasswordInput] = useState('');
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [showSecPasswords, setShowSecPasswords] = useState(false);
  const [emailDraft, setEmailDraft] = useState<string | null>(null);
  const [securityBusy, setSecurityBusy] = useState(false);
  const [securityNotice, setSecurityNotice] = useState('');
  const [securityNoticeTone, setSecurityNoticeTone] = useState<'info' | 'success' | 'error'>('info');

  const [usernameInput, setUsernameInput] = useState('');
  const [cloudCheckBusy, setCloudCheckBusy] = useState(false);
  const [cloudCheckResult, setCloudCheckResult] = useState<CloudUsernameCheckResult | null>(null);
  const [claimBusy, setClaimBusy] = useState(false);
  const [renameNotice, setRenameNotice] = useState('');
  const [renameNoticeTone, setRenameNoticeTone] = useState<'info' | 'success' | 'error'>('info');

  const isCloudConfigured = Boolean(cloudAuth?.configured);
  const isLinkedAccount = Boolean(cloudAuth?.isLinked || profile.accountMode === 'linked');
  const isOAuthAccount = cloudAuth?.provider === 'google' || cloudAuth?.provider === 'discord';
  const currentHandle = cloudAuth?.cloudUsername || profile.username || null;
  const hasExistingUsername = Boolean(currentHandle);
  const isAdmin = hasAdminAccess(profile.entitlements);
  const wallet = normalizeWalletState(profile.wallet ?? profile.preferences?.wallet);
  const effectiveSkus = getEffectiveCosmeticSkus(profile.entitlements, wallet);
  const hasAutoLogistics = hasPremiumAutomation(profile.entitlements);
  const hasRenameToken = wallet.usernameRenameTokens > 0;
  const hasPremiumRename = Boolean(cloudAuth?.hasPremiumRename || isAdmin || hasRenameToken);
  const emailInput = emailDraft ?? cloudAuth?.accountEmail ?? '';

  const usernameCheck = validateUsername(usernameInput, { allowReserved: isAdmin });
  const authUsernameCheck = validateUsername(authUsername);
  const isSameAsCurrentHandle = Boolean(
    currentHandle &&
      usernameCheck.normalized &&
      usernameCheck.normalized === currentHandle.toLowerCase()
  );

  const [nowMs] = useState<number>(() => Date.now());
  const cooldownDaysLeft = (() => {
    if (isAdmin || hasRenameToken || !hasExistingUsername || !profile.usernameChangedAt) return 0;
    const nextAllowed = profile.usernameChangedAt + USERNAME_CHANGE_COOLDOWN_MS;
    const remMs = nextAllowed - nowMs;
    if (remMs <= 0) return 0;
    return Math.ceil(remMs / (24 * 60 * 60 * 1000));
  })();

  const activeProviderLabel =
    cloudAuth?.provider === 'google'
      ? 'Google'
      : cloudAuth?.provider === 'discord'
      ? 'Discord'
      : cloudAuth?.provider === 'username'
      ? '@Username'
      : isAr
      ? 'ضيف (Guest)'
      : 'Guest';

  const syncStatusLabel = (() => {
    const st = cloudAuth?.syncStatus || (isCloudConfigured ? 'idle' : 'offline');
    if (st === 'synced') return isAr ? 'متزامن' : 'Synced';
    if (st === 'syncing') return isAr ? 'جارٍ المزامنة...' : 'Syncing...';
    if (st === 'error') return isAr ? 'خطأ مزامنة' : 'Sync Error';
    if (st === 'offline') return isAr ? 'أوفلاين' : 'Offline';
    return isAr ? 'جاهز' : 'Ready';
  })();

  const lastSyncedTimeStr = (() => {
    if (!cloudAuth?.lastSyncedAt) return null;
    try {
      return new Date(cloudAuth.lastSyncedAt).toLocaleTimeString(isAr ? 'ar-EG' : 'en-US', {
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return null;
    }
  })();

  const handleExportProfile = async () => {
    const content = exportProfileJson(profile);
    const filename = `DISORDER_Profile_${profile.profileId}.dprofile.json`;
    const res = await exportSaveFileSmart(
      filename,
      content,
      isAr ? 'نسخة احتياطية لملف الزعيم DISORDER' : 'DISORDER Boss Profile Backup',
      { lang: isAr ? 'ar' : 'en' }
    );
    if (res.method === 'cancelled') return;
    if (res.ok) {
      onSetAccountNotice(
        res.method === 'clipboard'
          ? isAr
            ? 'تم نسخ بيانات البروفايل إلى الحافظة (Clipboard).'
            : 'Copied portable profile JSON to clipboard.'
          : res.method === 'native_file' && res.savedPath
          ? isAr
            ? `تم حفظ نسخة البروفايل على الجهاز: ${res.savedPath}`
            : `Saved profile backup to device: ${res.savedPath}`
          : isAr
          ? 'تم تصدير ملف البروفايل (.dprofile.json) بنجاح.'
          : 'Exported portable profile (.dprofile.json) cleanly.',
        'success'
      );
    } else {
      onSetAccountNotice(
        isAr ? 'تعذر التصدير في هذا المتصفح.' : 'Export unavailable in this context.',
        'error'
      );
    }
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const imported = importProfileJson(String(reader.result || ''));
      if (!imported) {
        onSetAccountNotice(
          isAr ? 'ملف البروفايل غير صالح أو تالف.' : 'Invalid or corrupted .dprofile file.',
          'error'
        );
        return;
      }
      onUpdateProfile((prev) => {
        const preservedWallet = normalizeWalletState(prev.wallet ?? prev.preferences?.wallet);
        const preservedBadges =
          isLinkedAccount && prev.badgeIds.length > 0 && imported.badgeIds.length === 0
            ? prev.badgeIds
            : imported.badgeIds;
        return {
          ...imported,
          badgeIds: preservedBadges,
          wallet: preservedWallet,
          preferences: {
            ...imported.preferences,
            equippedBadges: preservedBadges,
            wallet: preservedWallet,
          },
          entitlements: isLinkedAccount ? prev.entitlements : [],
          accountMode: isLinkedAccount ? prev.accountMode : 'guest',
          authProvider: isLinkedAccount ? prev.authProvider : 'none',
          username: isLinkedAccount ? prev.username : null,
          updatedAt: Date.now(),
          syncVersion: prev.syncVersion + 1,
        };
      });
      onSyncCharNameAfterImport(imported.characterName);
      onSetAccountNotice(
        isAr
          ? 'تم استيراد البروفايل بنجاح (مشتريات Premium تُتحقق من الحساب السحابي فقط).'
          : 'Profile imported cleanly (Premium entitlements are verified via Cloud Account only).',
        'success'
      );
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleCheckCloudUsername = async (candidate: string) => {
    const trimmed = candidate.trim();
    if (!trimmed) return;
    if (!cloudAuth || !isCloudConfigured) {
      setCloudCheckResult({
        available: false,
        normalized: validateUsername(trimmed).normalized,
        code: 'offline',
      });
      return;
    }
    setCloudCheckBusy(true);
    const res = await cloudAuth.checkUsername(trimmed);
    setCloudCheckResult(res);
    setCloudCheckBusy(false);
  };

  const handleClaimCloudUsername = async () => {
    if (!cloudAuth || !isCloudConfigured) return;
    if (isSameAsCurrentHandle && currentHandle) {
      setRenameNotice(
        isAr
          ? `هذا هو معرّفك الحالي بالفعل (@${currentHandle}) — أدخل معرّفًا جديدًا مختلفًا.`
          : `That is already your current handle (@${currentHandle}) — enter a different @Username.`
      );
      setRenameNoticeTone('info');
      return;
    }
    setRenameNotice('');
    setClaimBusy(true);
    const res = await cloudAuth.claimUsername(usernameInput);
    setClaimBusy(false);
    if (res.code === 'unchanged') {
      setRenameNotice(
        isAr
          ? `هذا هو معرّفك الحالي بالفعل (@${res.username || currentHandle}) — لم يتم إجراء أي تغيير.`
          : `That is already your current handle (@${res.username || currentHandle}) — no change was made.`
      );
      setRenameNoticeTone('info');
      return;
    }
    if (res.ok && res.username) {
      setUsernameInput('');
      setCloudCheckResult(null);
      setRenameNotice(
        isAr
          ? hasExistingUsername
            ? `تم تغيير المعرّف الفريد إلى @${res.username} بنجاح!`
            : `تم حجز المعرّف الفريد @${res.username} لحسابك بنجاح!`
          : hasExistingUsername
          ? `Successfully changed your @Username to @${res.username}!`
          : `Successfully claimed unique handle @${res.username}!`
      );
      setRenameNoticeTone('success');
      return;
    }
    if (res.code === 'premium_required') {
      setRenameNotice(
        isAr
          ? 'تغيير @Username بعد الحجز الأول ميزة Premium — أول اختيار مجاني عند التسجيل، والتغيير اللاحق يتطلب تفعيل باقة Premium.'
          : 'Changing an existing @Username is a Premium feature — your first handle is free at signup; later renames require Premium.'
      );
      setRenameNoticeTone('error');
      return;
    }
    if (res.code === 'premium_vault') {
      const tier = (res.tier || 'rare').toUpperCase();
      setRenameNotice(
        isAr
          ? `هذا المعرّف ضمن خزنة المعرّفات النادرة (${tier} Premium Vault) — سيتاح في المتجر لاحقًا.`
          : `This handle is locked in the ${tier} Premium Vault — coming to the Store later.`
      );
      setRenameNoticeTone('info');
    } else if (res.code === 'cooldown_active') {
      setRenameNotice(
        isAr
          ? 'يمكن تغيير @Username مرة واحدة فقط كل 30 يومًا.'
          : 'You can change your @Username once every 30 days.'
      );
      setRenameNoticeTone('error');
    } else if (res.code === 'guest_not_allowed' || res.code === 'unauthenticated') {
      setRenameNotice(
        isAr ? 'سجّل دخولك أولاً لتغيير المعرّف الفريد.' : 'Sign in first to manage your unique @Username.'
      );
      setRenameNoticeTone('info');
    } else if (res.code === 'taken') {
      setRenameNotice(
        isAr ? 'هذا المعرّف محجوز بالفعل للاعب آخر.' : 'This @Username is already taken by another boss.'
      );
      setRenameNoticeTone('error');
    } else {
      setRenameNotice(
        isAr ? 'تعذر تحديث المعرّف — تأكد من الصيغة وحاول مجددًا.' : 'Could not update handle — check format and retry.'
      );
      setRenameNoticeTone('error');
    }
  };

  const handleOAuth = async (provider: 'google' | 'discord') => {
    if (!cloudAuth || !isCloudConfigured) return;
    setAuthNotice('');
    setAuthBusy(true);
    const res =
      provider === 'google'
        ? await cloudAuth.signInWithGoogle()
        : await cloudAuth.signInWithDiscord();
    setAuthBusy(false);
    setAuthNotice(isAr ? res.messageAr : res.messageEn);
    setAuthNoticeTone(res.ok ? 'success' : 'error');
  };

  const handleUsernameAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cloudAuth || !isCloudConfigured) {
      setAuthNotice(
        isAr
          ? 'الربط السحابي غير مفعّل حاليًا — تأكد من إعدادات Supabase.'
          : 'Cloud authentication is not configured right now.'
      );
      setAuthNoticeTone('error');
      return;
    }
    if (!authUsername.trim() || !authPassword) {
      setAuthNotice(
        isAr ? 'أدخل @Username وكلمة المرور أولاً.' : 'Enter both @Username and password first.'
      );
      setAuthNoticeTone('error');
      return;
    }
    if (authMode === 'signup' && authPassword.length < 8) {
      setAuthNotice(
        isAr ? 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.' : 'Password must be at least 8 characters.'
      );
      setAuthNoticeTone('error');
      return;
    }
    setAuthNotice('');
    setAuthBusy(true);
    const res =
      authMode === 'signup'
        ? await cloudAuth.signUpWithUsername(authUsername, authPassword)
        : await cloudAuth.signInWithUsername(authUsername, authPassword);
    setAuthBusy(false);
    setAuthNotice(isAr ? res.messageAr : res.messageEn);
    setAuthNoticeTone(res.ok ? 'success' : 'error');
    if (res.ok) {
      setAuthPassword('');
      setAuthUsername('');
      setCloudCheckResult(null);
    }
  };

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cloudAuth || !isCloudConfigured) return;
    setForgotBusy(true);
    const res = await cloudAuth.sendPasswordReset(forgotIdentifier);
    setForgotBusy(false);
    setAuthNotice(isAr ? res.messageAr : res.messageEn);
    setAuthNoticeTone(res.ok ? 'success' : 'error');
    if (res.ok) {
      setForgotOpen(false);
      setForgotIdentifier('');
    }
  };

  const handleChangePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cloudAuth || !isCloudConfigured) return;
    if (!isOAuthAccount && !curPasswordInput.trim()) {
      setSecurityNotice(
        isAr ? 'أدخل كلمة المرور الحالية أولاً للتحقق.' : 'Enter your current password first.'
      );
      setSecurityNoticeTone('error');
      return;
    }
    if (newPasswordInput.length < 8) {
      setSecurityNotice(
        isAr ? 'كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل.' : 'New password must be at least 8 characters.'
      );
      setSecurityNoticeTone('error');
      return;
    }
    if (newPasswordInput !== confirmPasswordInput) {
      setSecurityNotice(
        isAr ? 'تأكيد كلمة المرور الجديدة غير متطابق.' : 'New password confirmation does not match.'
      );
      setSecurityNoticeTone('error');
      return;
    }
    setSecurityNotice('');
    setSecurityBusy(true);
    const res = await cloudAuth.changePassword(curPasswordInput, newPasswordInput, {
      isOAuthFirstPassword: isOAuthAccount,
    });
    setSecurityBusy(false);
    setSecurityNotice(isAr ? res.messageAr : res.messageEn);
    setSecurityNoticeTone(res.ok ? 'success' : 'error');
    if (res.ok) {
      setCurPasswordInput('');
      setNewPasswordInput('');
      setConfirmPasswordInput('');
    }
  };

  const handleUpdateEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cloudAuth || !isCloudConfigured) return;
    if (!emailInput.trim()) {
      setSecurityNotice(isAr ? 'أدخل البريد الإلكتروني أولاً.' : 'Enter an email address first.');
      setSecurityNoticeTone('error');
      return;
    }
    setSecurityNotice('');
    setSecurityBusy(true);
    const res = await cloudAuth.updateEmail(emailInput);
    setSecurityBusy(false);
    setSecurityNotice(isAr ? res.messageAr : res.messageEn);
    setSecurityNoticeTone(res.ok ? 'success' : 'error');
    if (res.ok) setEmailDraft(null);
  };

  const renderCloudCheckStatus = (
    res: CloudUsernameCheckResult,
    fallbackReasonAr: string,
    fallbackReasonEn: string
  ) => (
    <div
      data-cloud-username-status={res.code}
      className={`rounded-xl border px-3 py-2 text-[11px] font-semibold ${
        res.code === 'ok'
          ? 'bg-emerald-950/40 border-emerald-500/45 text-emerald-300'
          : res.code === 'premium_vault'
          ? 'bg-amber-950/40 border-amber-400/55 text-amber-200'
          : 'bg-rose-950/40 border-rose-500/45 text-rose-300'
      }`}
    >
      {res.code === 'ok'
        ? isAr
          ? `متاح الآن! (@${res.normalized})`
          : `Available now! (@${res.normalized})`
        : res.code === 'premium_vault'
        ? isAr
          ? `خزنة المعرّفات النادرة (${(res.tier || 'rare').toUpperCase()} VAULT): @${res.normalized} محجوز للمتجر المميز!`
          : `PREMIUM VAULT (${(res.tier || 'rare').toUpperCase()}): @${res.normalized} is reserved for the Rare Handles Store!`
        : res.code === 'taken'
        ? isAr
          ? `المعرّف @${res.normalized} محجوز بالفعل للاعب آخر.`
          : `@${res.normalized} is already taken by another player.`
        : res.code === 'reserved'
        ? isAr
          ? `المعرّف @${res.normalized} محجوز للنظام.`
          : `@${res.normalized} is reserved by the system.`
        : res.code === 'offline'
        ? isAr
          ? 'وضع الأوفلاين نشط: تعذر الوصول لـ Supabase.'
          : 'Offline mode: cannot reach Supabase.'
        : res.code === 'error'
        ? isAr
          ? `خطأ في فحص المعرّف: ${res.errorDetail || 'تحقق من الاتصال'}`
          : `Handle check error: ${res.errorDetail || 'check connection'}`
        : isAr
        ? fallbackReasonAr || 'صيغة المعرّف غير صالحة.'
        : fallbackReasonEn || 'Invalid handle format.'}
    </div>
  );

  return (
    <div data-profile-panel="account" className="space-y-4">
      {/* v6.6.0 Refined Account Identity & Prestige Overview Banner */}
      {(() => {
        const accBanner = BANNER_MAP[profile.bannerId || 'velvet_obsidian'] || BANNER_MAP.velvet_obsidian;
        const ownedTotal =
          PROFILE_BANNERS.filter((x) => isCosmeticUnlocked(x, profile.unlockedAchievements, profile.entitlements, effectiveSkus)).length +
          PROFILE_AVATARS.filter((x) => isCosmeticUnlocked(x, profile.unlockedAchievements, profile.entitlements, effectiveSkus)).length +
          PROFILE_FRAMES.filter((x) => isCosmeticUnlocked(x, profile.unlockedAchievements, profile.entitlements, effectiveSkus)).length +
          PROFILE_TITLES.filter((x) => isCosmeticUnlocked(x, profile.unlockedAchievements, profile.entitlements, effectiveSkus)).length +
          PROFILE_NAME_STYLES.filter((x) => isNameStyleUnlocked(x, profile.unlockedAchievements, profile.entitlements, effectiveSkus)).length +
          PROFILE_BADGES.filter((x) => isBadgeUnlocked(x, profile.unlockedAchievements, profile.entitlements, effectiveSkus)).length;
        const totalAccessories =
          PROFILE_BANNERS.length +
          PROFILE_AVATARS.length +
          PROFILE_FRAMES.length +
          PROFILE_TITLES.length +
          PROFILE_NAME_STYLES.length +
          PROFILE_BADGES.length;
        const achCount = Object.keys(profile.unlockedAchievements).length;
        return (
          <div
            data-account-overview-card="true"
            className={`relative overflow-hidden rounded-2xl border p-4 space-y-2.5 shadow-[0_10px_28px_rgba(0,0,0,0.45)] ${accBanner.bgClass} ${accBanner.borderClass}`}
          >
            <BannerBackdrop bannerId={accBanner.id} variant="hero" />
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-zinc-400">
                  {isAr ? 'بطاقة الحساب والهوية السحابية' : 'ACCOUNT & PRESTIGE OVERVIEW'}
                </div>
                <div className="font-black text-sm text-zinc-100 truncate mt-0.5">
                  {profile.characterName}{' '}
                  <span className="font-mono text-xs text-amber-300 font-bold">
                    ({getDisplayHandle(profile)})
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                <span className="px-2 py-0.5 rounded-md bg-zinc-950/80 border border-white/[0.1] text-zinc-200 font-bold">
                  {isAr ? `الإنجازات: ${achCount}/${PROFILE_ACHIEVEMENTS.length}` : `Achievements: ${achCount}/${PROFILE_ACHIEVEMENTS.length}`}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/40 text-amber-200 font-bold">
                  {isAr ? `الإكسسوارات: ${ownedTotal}/${totalAccessories}` : `Accessories: ${ownedTotal}/${totalAccessories}`}
                </span>
              </div>
            </div>
          </div>
        );
      })()}
      {/* v6.4.0 Cloud Premium Perks Status Card */}
      <div
        data-account-premium-perks="true"
        className="rounded-2xl border border-amber-500/25 bg-zinc-900/70 p-3.5 space-y-2"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold text-xs text-amber-200">
            {isAr ? 'مزايا باقة Cloud Premium السحابية' : 'Cloud Premium Entitlements'}
          </span>
          <span className="font-mono text-[10px] px-2 py-0.5 rounded-full border border-amber-400/40 bg-amber-500/15 text-amber-200 font-bold">
            {isAdmin ? 'ADMIN FULL' : hasAutoLogistics ? 'ACTIVE ✓' : isAr ? 'حساب مجاني' : 'FREE TIER'}
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 text-[10.5px] font-mono">
          <div className={`rounded-lg border px-2.5 py-1.5 ${hasAutoLogistics ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-200' : 'bg-zinc-950/80 border-zinc-800 text-zinc-400'}`}>
            {hasAutoLogistics ? '✓ ' : '🔒 '}
            {isAr ? 'Auto-Stash & Auto-Cargo' : 'Auto-Stash & Auto-Cargo'}
          </div>
          <div className={`rounded-lg border px-2.5 py-1.5 ${hasPremiumRename ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-200' : 'bg-zinc-950/80 border-zinc-800 text-zinc-400'}`}>
            {hasPremiumRename ? '✓ ' : '🔒 '}
            {isAr ? 'تغيير @Username' : '@Username Rename'}
          </div>
          <div className={`rounded-lg border px-2.5 py-1.5 ${isAdmin || profile.entitlements.includes('bl_premium_pass') || profile.entitlements.includes('bl_badge_slots_6') ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-200' : 'bg-zinc-950/80 border-zinc-800 text-zinc-400'}`}>
            {isAdmin || profile.entitlements.includes('bl_premium_pass') || profile.entitlements.includes('bl_badge_slots_6') ? '✓ ' : '🔒 '}
            {isAr ? '6 خانات شارات' : '6 Equipped Badge Slots'}
          </div>
        </div>
      </div>
      {/* Cloud Status Header */}
      <div className="rounded-2xl border border-sky-500/35 bg-sky-950/20 p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-bold text-sm text-zinc-100 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-sky-400" />
            <span>
              {isLinkedAccount
                ? isAr
                  ? `حساب سحابي مربوط (${getDisplayHandle(profile)})`
                  : `Linked Cloud Account (${getDisplayHandle(profile)})`
                : isAr
                ? `وضع الضيف النشط (${getDisplayHandle(profile)})`
                : `Active Guest Mode (${getDisplayHandle(profile)})`}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded bg-black/40 border border-sky-500/35 text-sky-200">
              {isCloudConfigured ? (
                <Wifi className="w-3 h-3 text-emerald-400" />
              ) : (
                <WifiOff className="w-3 h-3 text-zinc-500" />
              )}
              <span>{activeProviderLabel}</span>
            </span>
            {isLinkedAccount && (
              <span
                data-cloud-sync-pill="true"
                className={`inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded bg-black/40 border ${
                  cloudAuth?.syncStatus === 'error'
                    ? 'border-rose-500/45 text-rose-300'
                    : cloudAuth?.syncStatus === 'synced'
                    ? 'border-emerald-500/40 text-emerald-300'
                    : 'border-white/10 text-zinc-300'
                }`}
              >
                <Clock className="w-2.5 h-2.5" />
                <span>
                  {syncStatusLabel}
                  {lastSyncedTimeStr ? ` • ${lastSyncedTimeStr}` : ''}
                </span>
              </span>
            )}
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-black/40 border border-white/10 text-zinc-300">
              {profile.profileId}
            </span>
          </div>
        </div>
        <p className="text-[11px] text-zinc-300 leading-relaxed">
          {isLinkedAccount
            ? isAr
              ? 'ملفك وإنجازاتك وقاعة المشاهير متزامنة سحابيًا عبر Supabase. عند تسجيل الخروج يُعاد الجهاز إلى وضع ضيف نظيف لحماية بياناتك.'
              : 'Your Boss profile, achievements & Hall of Fame are cloud-synced via Supabase. Signing out resets local profile data cleanly to prevent cross-account leakage.'
            : isAr
            ? 'يمكنك اللعب فورًا كضيف (Guest). عند ربط حسابك بـ Google أو Discord أو @Username & Password (بدون بريد إلكتروني)، يُرقّى نفس ملفك ويُحفظ سحابيًا عبر PC وAndroid.'
            : 'Play immediately as a Guest. Link via Google, Discord, or @Username & Password (no email needed) to upgrade this exact profile and sync across PC & Android.'}
        </p>
        {isLinkedAccount && cloudAuth && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={async () => {
                const ok = await cloudAuth.syncNow();
                onSetAccountNotice(
                  ok
                    ? isAr
                      ? 'تمت المزامنة السحابية بنجاح.'
                      : 'Cloud profile synced cleanly.'
                    : isAr
                    ? 'تعذرت المزامنة حاليًا — حاول لاحقًا.'
                    : 'Cloud sync failed — please retry.',
                  ok ? 'success' : 'error'
                );
              }}
              className="min-h-[34px] px-3 rounded-xl bg-sky-600/25 hover:bg-sky-600/40 border border-sky-500/45 text-sky-200 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${cloudAuth.syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
              <span>{isAr ? 'مزامنة الآن' : 'Sync Now'}</span>
            </button>
            <button
              type="button"
              data-cloud-signout-btn="true"
              onClick={async () => {
                await cloudAuth.signOut();
                onSyncCharNameAfterImport('The Boss');
                onSetAccountNotice(
                  isAr
                    ? 'تم تسجيل الخروج وتصفير الجلسة المحلية للعودة لوضع الضيف.'
                    : 'Signed out and reset local profile cleanly to Guest mode.',
                  'info'
                );
              }}
              className="min-h-[34px] px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 font-bold text-xs cursor-pointer transition"
            >
              {isAr ? 'تسجيل الخروج' : 'Sign Out'}
            </button>
          </div>
        )}
      </div>

      {/* Hybrid Cloud Sign-In / Upgrade (Guests) */}
      {!isLinkedAccount && (
        <div
          data-cloud-auth-box="true"
          className="rounded-2xl border border-white/[0.08] bg-zinc-900/65 p-4 space-y-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="font-bold text-xs text-zinc-100 flex items-center gap-1.5">
              <Globe className="w-4 h-4 text-amber-400" />
              <span>
                {isAr
                  ? 'ربط أو تسجيل الدخول السحابي (حفظ بين الأجهزة)'
                  : 'Cloud Sign-In & Guest Upgrade (Cross-Device Sync)'}
              </span>
            </div>
            {!isCloudConfigured && (
              <span className="text-[10px] font-mono text-zinc-400">
                {isAr ? 'وضع أوفلاين' : 'Offline Mode'}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              data-oauth-google-btn="true"
              disabled={!isCloudConfigured || authBusy}
              onClick={() => void handleOAuth('google')}
              className={`min-h-[42px] flex items-center justify-center gap-2 rounded-xl border font-bold text-xs transition ${
                isCloudConfigured && !authBusy
                  ? 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-400/55 text-amber-100 cursor-pointer'
                  : 'bg-zinc-950 border-zinc-800 text-zinc-500 cursor-not-allowed'
              }`}
            >
              <Crown className="w-4 h-4 text-amber-400" />
              <span>{isAr ? 'المتابعة بحساب Google' : 'Continue with Google'}</span>
            </button>
            <button
              type="button"
              data-oauth-discord-btn="true"
              disabled={!isCloudConfigured || authBusy}
              onClick={() => void handleOAuth('discord')}
              className={`min-h-[42px] flex items-center justify-center gap-2 rounded-xl border font-bold text-xs transition ${
                isCloudConfigured && !authBusy
                  ? 'bg-indigo-500/20 hover:bg-indigo-500/30 border-indigo-400/55 text-indigo-100 cursor-pointer'
                  : 'bg-zinc-950 border-zinc-800 text-zinc-500 cursor-not-allowed'
              }`}
            >
              <Sparkles className="w-4 h-4 text-indigo-300" />
              <span>{isAr ? 'المتابعة بحساب Discord' : 'Continue with Discord'}</span>
            </button>
          </div>

          {/* @Username + Password (No Email / No SMTP) */}
          <div className="border-t border-white/[0.07] pt-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-zinc-300">
                {isAr
                  ? 'أو الدخول بـ @Username وكلمة مرور (بدون بريد إلكتروني)'
                  : 'Or use @Username & Password (No Email Needed)'}
              </span>
              <div className="inline-flex rounded-lg bg-zinc-950 border border-zinc-800 p-0.5 text-[10px] font-bold">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('signup');
                    setForgotOpen(false);
                    setAuthNotice('');
                    setCloudCheckResult(null);
                  }}
                  className={`px-2 py-1 rounded-md cursor-pointer transition ${
                    authMode === 'signup' ? 'bg-amber-500/25 text-amber-200' : 'text-zinc-400'
                  }`}
                >
                  {isAr ? 'حساب جديد' : 'Create'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('signin');
                    setAuthNotice('');
                    setCloudCheckResult(null);
                  }}
                  className={`px-2 py-1 rounded-md cursor-pointer transition ${
                    authMode === 'signin' ? 'bg-sky-500/25 text-sky-200' : 'text-zinc-400'
                  }`}
                >
                  {isAr ? 'تسجيل دخول' : 'Sign In'}
                </button>
              </div>
            </div>

            <form
              noValidate
              onSubmit={(e) => void handleUsernameAuthSubmit(e)}
              className="grid grid-cols-1 sm:grid-cols-3 gap-2"
            >
              <div className="flex items-center rounded-xl bg-zinc-950 border border-zinc-700 ps-2.5 pe-1 gap-1">
                {authMode === 'signup' && (
                  <span className="font-mono font-bold text-amber-300 text-xs">@</span>
                )}
                <input
                  data-auth-username-input="true"
                  data-profile-username-input="true"
                  type="text"
                  maxLength={authMode === 'signin' ? 120 : 20}
                  value={authUsername}
                  onChange={(e) => {
                    setAuthUsername(e.target.value);
                    setCloudCheckResult(null);
                    if (authNotice) setAuthNotice('');
                  }}
                  placeholder={
                    authMode === 'signin'
                      ? isAr
                        ? '@Username أو بريد الاسترداد'
                        : '@Username or recovery email'
                      : 'el_patron_99'
                  }
                  className="w-full min-w-0 min-h-[38px] bg-transparent px-1 text-xs font-mono text-zinc-100 outline-none"
                />
                {authMode === 'signup' && (
                  <button
                    type="button"
                    data-signup-check-btn="true"
                    disabled={!isCloudConfigured || cloudCheckBusy || !authUsername.trim()}
                    onClick={() => void handleCheckCloudUsername(authUsername)}
                    className="shrink-0 min-h-[28px] px-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 border border-zinc-600 text-zinc-200 font-bold text-[10px] cursor-pointer transition"
                  >
                    {cloudCheckBusy ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : isAr ? (
                      'فحص'
                    ) : (
                      'Check'
                    )}
                  </button>
                )}
              </div>
              <div className="flex items-center rounded-xl bg-zinc-950 border border-zinc-700 px-2.5">
                <input
                  data-auth-password-input="true"
                  type={showPassword ? 'text' : 'password'}
                  value={authPassword}
                  onChange={(e) => {
                    setAuthPassword(e.target.value);
                    if (authNotice) setAuthNotice('');
                  }}
                  placeholder={isAr ? 'كلمة المرور (8+ أحرف)' : 'Password (8+ chars)'}
                  className="w-full min-h-[38px] bg-transparent text-xs text-zinc-100 outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="text-zinc-400 hover:text-zinc-200 cursor-pointer p-1"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
              <button
                type="submit"
                data-auth-username-submit="true"
                disabled={!isCloudConfigured || authBusy}
                className={`min-h-[38px] rounded-xl font-bold text-xs inline-flex items-center justify-center gap-1.5 transition ${
                  isCloudConfigured && !authBusy
                    ? 'bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/55 text-emerald-100 cursor-pointer'
                    : 'bg-zinc-950 border border-zinc-800 text-zinc-500 cursor-not-allowed'
                }`}
              >
                {authBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>
                  {authMode === 'signup'
                    ? isAr
                      ? 'إنشاء وحفظ الحساب'
                      : 'Create & Sync'
                    : isAr
                    ? 'دخول بالحساب'
                    : 'Sign In'}
                </span>
              </button>
            </form>

            {authMode === 'signin' && (
              <div className="space-y-2">
                <button
                  type="button"
                  data-forgot-password-toggle="true"
                  onClick={() => {
                    setForgotOpen((v) => !v);
                    setForgotIdentifier(authUsername);
                  }}
                  className="text-[11px] font-semibold text-sky-300 hover:text-sky-200 underline underline-offset-2 cursor-pointer"
                >
                  {isAr ? 'نسيت كلمة المرور؟ (يتطلب بريد استرداد مربوط)' : 'Forgot password? (Requires linked recovery email)'}
                </button>
                {forgotOpen && (
                  <form
                    noValidate
                    data-forgot-password-form="true"
                    onSubmit={(e) => void handleForgotPasswordSubmit(e)}
                    className="flex flex-wrap items-center gap-2 rounded-xl bg-zinc-950/80 border border-sky-500/35 p-2.5"
                  >
                    <input
                      type="text"
                      value={forgotIdentifier}
                      onChange={(e) => setForgotIdentifier(e.target.value)}
                      placeholder={isAr ? '@Username أو بريد الاسترداد' : '@Username or recovery email'}
                      className="flex-1 min-w-[160px] min-h-[34px] rounded-lg bg-zinc-900 border border-zinc-700 px-2.5 text-xs text-zinc-100 outline-none focus:border-sky-500"
                    />
                    <button
                      type="submit"
                      disabled={!isCloudConfigured || forgotBusy || !forgotIdentifier.trim()}
                      className="min-h-[34px] px-3 rounded-lg bg-sky-600/25 hover:bg-sky-600/40 disabled:opacity-40 border border-sky-500/45 text-sky-200 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {forgotBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                      <span>{isAr ? 'إرسال رابط الاستعادة' : 'Send Reset Link'}</span>
                    </button>
                  </form>
                )}
              </div>
            )}

            {authMode === 'signup' && authUsername.trim().length > 0 && !cloudCheckResult && (
              <div
                data-username-validation={authUsernameCheck.valid ? 'valid' : 'invalid'}
                className={`text-[11px] font-mono ${
                  authUsernameCheck.valid ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {isAr ? authUsernameCheck.reasonAr : authUsernameCheck.reasonEn}
                {authUsernameCheck.valid ? ` (@${authUsernameCheck.normalized})` : ''}
              </div>
            )}

            {authMode === 'signup' &&
              cloudCheckResult &&
              renderCloudCheckStatus(
                cloudCheckResult,
                authUsernameCheck.reasonAr,
                authUsernameCheck.reasonEn
              )}

            {authNotice && (
              <div
                role="alert"
                data-auth-feedback="true"
                className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                  authNoticeTone === 'success'
                    ? 'bg-emerald-950/40 border-emerald-500/45 text-emerald-200'
                    : authNoticeTone === 'error'
                    ? 'bg-rose-950/40 border-rose-500/45 text-rose-200'
                    : 'bg-zinc-900 border-zinc-700 text-amber-200'
                }`}
              >
                {authNotice}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Account Security: Change/Set Password & Link/Change Recovery Email (Linked Accounts) */}
      {isLinkedAccount && (
        <div
          data-account-security-box="true"
          className="rounded-2xl border border-white/[0.08] bg-zinc-900/65 p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-amber-400" />
              <span>
                {isAr
                  ? 'أمان الحساب (كلمة المرور والبريد الإلكتروني)'
                  : 'Account Security (Password & Recovery Email)'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {cloudAuth?.accountEmail && (
                <span className="text-[10px] font-mono text-emerald-300 truncate max-w-[200px]">
                  {cloudAuth.accountEmail}
                </span>
              )}
              <button
                type="button"
                onClick={() => setShowSecPasswords((v) => !v)}
                className="text-[10px] font-mono text-zinc-400 hover:text-zinc-200 inline-flex items-center gap-1 cursor-pointer"
              >
                {showSecPasswords ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                <span>{showSecPasswords ? (isAr ? 'إخفاء' : 'Hide') : isAr ? 'إظهار' : 'Show'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <form
              noValidate
              data-change-password-form="true"
              onSubmit={(e) => void handleChangePasswordSubmit(e)}
              className="space-y-2 rounded-xl bg-zinc-950/70 border border-zinc-800 p-3"
            >
              <div className="text-[11px] font-bold text-zinc-300">
                {isOAuthAccount
                  ? isAr
                    ? 'تعيين كلمة مرور لحسابك'
                    : 'Set Account Password'
                  : isAr
                  ? 'تغيير كلمة المرور'
                  : 'Change Password'}
              </div>
              {!isOAuthAccount && (
                <input
                  type={showSecPasswords ? 'text' : 'password'}
                  value={curPasswordInput}
                  onChange={(e) => setCurPasswordInput(e.target.value)}
                  placeholder={isAr ? 'كلمة المرور الحالية (مطلوبة)' : 'Current password (required)'}
                  className="w-full min-h-[36px] rounded-lg bg-zinc-900 border border-zinc-700 px-2.5 text-xs text-zinc-100 outline-none focus:border-amber-500"
                />
              )}
              <input
                type={showSecPasswords ? 'text' : 'password'}
                value={newPasswordInput}
                onChange={(e) => setNewPasswordInput(e.target.value)}
                placeholder={isAr ? 'كلمة المرور الجديدة (8+ أحرف)' : 'New password (8+ chars)'}
                className="w-full min-h-[36px] rounded-lg bg-zinc-900 border border-zinc-700 px-2.5 text-xs text-zinc-100 outline-none focus:border-amber-500"
              />
              <input
                type={showSecPasswords ? 'text' : 'password'}
                value={confirmPasswordInput}
                onChange={(e) => setConfirmPasswordInput(e.target.value)}
                placeholder={isAr ? 'تأكيد كلمة المرور الجديدة' : 'Confirm new password'}
                className="w-full min-h-[36px] rounded-lg bg-zinc-900 border border-zinc-700 px-2.5 text-xs text-zinc-100 outline-none focus:border-amber-500"
              />
              <button
                type="submit"
                disabled={!isCloudConfigured || securityBusy}
                className="w-full min-h-[34px] rounded-lg bg-amber-500/20 hover:bg-amber-500/35 disabled:opacity-40 border border-amber-500/45 text-amber-200 font-bold text-xs cursor-pointer transition"
              >
                {isOAuthAccount
                  ? isAr
                    ? 'حفظ كلمة المرور'
                    : 'Save Password'
                  : isAr
                  ? 'تحديث كلمة المرور'
                  : 'Update Password'}
              </button>
            </form>

            <form
              noValidate
              data-update-email-form="true"
              onSubmit={(e) => void handleUpdateEmailSubmit(e)}
              className="space-y-2 rounded-xl bg-zinc-950/70 border border-zinc-800 p-3 flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="text-[11px] font-bold text-zinc-300">
                  {isAr ? 'ربط أو تغيير بريد الاسترداد' : 'Link / Change Recovery Email'}
                </div>
                <p className="text-[10px] text-zinc-400 leading-snug">
                  {isAr
                    ? 'اختياري لاستعادة كلمة المرور لاحقًا — يظل الدخول بـ @Username يعمل كالمعتاد.'
                    : 'Optional for password recovery — @Username sign-in stays active.'}
                </p>
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailDraft(e.target.value)}
                  placeholder="boss@example.com"
                  className="w-full min-h-[36px] rounded-lg bg-zinc-900 border border-zinc-700 px-2.5 text-xs text-zinc-100 outline-none focus:border-sky-500"
                />
              </div>
              <button
                type="submit"
                disabled={!isCloudConfigured || securityBusy}
                className="w-full min-h-[34px] rounded-lg bg-sky-500/20 hover:bg-sky-500/35 disabled:opacity-40 border border-sky-500/45 text-sky-200 font-bold text-xs cursor-pointer transition"
              >
                {isAr ? 'حفظ البريد الإلكتروني' : 'Save Email'}
              </button>
            </form>
          </div>

          {securityNotice && (
            <div
              role="alert"
              className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                securityNoticeTone === 'success'
                  ? 'bg-emerald-950/40 border-emerald-500/45 text-emerald-200'
                  : 'bg-rose-950/40 border-rose-500/45 text-rose-200'
              }`}
            >
              {securityNotice}
            </div>
          )}
        </div>
      )}

      {/* Dedicated Change @Username Card */}
      {isLinkedAccount && (
        <div
          data-change-username-card="true"
          className={`rounded-2xl border p-4 space-y-3 ${
            hasExistingUsername
              ? 'border-amber-500/35 bg-amber-950/15'
              : 'border-emerald-500/35 bg-emerald-950/15'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-100">
              {hasExistingUsername ? (
                <Crown className="w-4 h-4 text-amber-400 shrink-0" />
              ) : (
                <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
              <label htmlFor="bl-unique-username-input">
                {hasExistingUsername
                  ? isAr
                    ? 'تغيير المعرّف الفريد (@Username)'
                    : 'Change @Username'
                  : isAr
                  ? 'اختر معرّفك الفريد الأول (@Username)'
                  : 'Claim Your First @Username'}
              </label>
            </div>
            <div className="flex items-center gap-1.5">
              {cooldownDaysLeft > 0 && hasPremiumRename && (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-700 text-zinc-300">
                  {isAr ? `متبقي ${cooldownDaysLeft}ي للتهدئة` : `${cooldownDaysLeft}d cooldown left`}
                </span>
              )}
              <span
                className={`inline-flex items-center gap-1 text-[10px] font-mono font-black px-2 py-0.5 rounded-full border ${
                  isAdmin
                    ? 'bg-rose-500/20 border-rose-400/65 text-rose-100'
                    : hasExistingUsername
                    ? hasPremiumRename
                      ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                      : 'bg-amber-500/20 border-amber-400/55 text-amber-200'
                    : 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                }`}
              >
                {hasExistingUsername && !hasPremiumRename && <Lock className="w-2.5 h-2.5" />}
                {isAdmin
                  ? isAr
                    ? 'ADMIN • بلا قيود'
                    : 'ADMIN • UNLIMITED'
                  : hasExistingUsername
                  ? hasRenameToken
                    ? isAr
                      ? `تذكرة تغيير (×${wallet.usernameRenameTokens})`
                      : `RENAME TOKEN (×${wallet.usernameRenameTokens})`
                    : hasPremiumRename
                    ? isAr
                      ? 'PREMIUM مفعّل'
                      : 'PREMIUM UNLOCKED'
                    : 'PREMIUM'
                  : isAr
                  ? 'مجاني للمرة الأولى'
                  : 'FREE FIRST CLAIM'}
              </span>
            </div>
          </div>

          <p className="text-[11px] text-zinc-400 leading-snug">
            {hasExistingUsername
              ? isAr
                ? `معرّفك الحالي: @${currentHandle} — تغيير المعرّف بعد الحجز الأول ميزة Premium (تهدئة 30 يومًا).`
                : `Current handle: @${currentHandle} — changing an existing @Username is a Premium feature (30-day cooldown).`
              : isAr
              ? 'اختيارك الأول للمعرّف الفريد مجاني بالكامل (3-20 حرفًا إنجليزيًا صغيرًا أو أرقام أو _).'
              : 'Your first unique @Username claim is completely free (3-20 lowercase letters, numbers, or _).'}
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex-1 min-w-[180px] flex items-center rounded-xl bg-zinc-950 border border-zinc-700 ps-3 pe-1.5 gap-1">
              <span className="font-mono font-bold text-amber-300">@</span>
              <input
                id="bl-unique-username-input"
                data-profile-username-input="true"
                type="text"
                maxLength={20}
                value={usernameInput}
                onChange={(e) => {
                  setUsernameInput(e.target.value);
                  setCloudCheckResult(null);
                  if (renameNotice) setRenameNotice('');
                }}
                placeholder="new_boss_handle"
                className="flex-1 min-w-0 min-h-[38px] bg-transparent px-1.5 py-1.5 text-xs font-mono text-zinc-100 outline-none"
              />
              <button
                type="button"
                disabled={!isCloudConfigured || cloudCheckBusy || !usernameInput.trim()}
                onClick={() => void handleCheckCloudUsername(usernameInput)}
                className="shrink-0 min-h-[28px] px-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 border border-zinc-600 text-zinc-200 font-bold text-[10px] cursor-pointer transition"
              >
                {cloudCheckBusy ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : isAr ? (
                  'فحص'
                ) : (
                  'Check'
                )}
              </button>
            </div>

            <button
              type="button"
              data-claim-username-btn="true"
              disabled={!isCloudConfigured || claimBusy || !usernameCheck.valid || isSameAsCurrentHandle}
              onClick={() => void handleClaimCloudUsername()}
              className={`min-h-[38px] px-3.5 rounded-xl font-bold text-xs inline-flex items-center justify-center gap-1.5 border transition disabled:opacity-50 cursor-pointer ${
                hasExistingUsername
                  ? 'bg-amber-500/20 hover:bg-amber-500/35 border-amber-400/55 text-amber-200'
                  : 'bg-emerald-500/20 hover:bg-emerald-500/35 border-emerald-400/55 text-emerald-200'
              }`}
            >
              {claimBusy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : hasExistingUsername && !hasPremiumRename ? (
                <Lock className="w-3.5 h-3.5 shrink-0" />
              ) : null}
              <span>
                {hasExistingUsername
                  ? isAr
                    ? 'تغيير المعرّف'
                    : 'Change @Username'
                  : isAr
                  ? 'حجز المعرّف'
                  : 'Claim Handle'}
              </span>
            </button>
          </div>

          {usernameInput.trim().length > 0 && !cloudCheckResult && (
            <div
              data-username-validation={
                isSameAsCurrentHandle ? 'unchanged' : usernameCheck.valid ? 'valid' : 'invalid'
              }
              className={`text-[11px] font-mono ${
                isSameAsCurrentHandle
                  ? 'text-amber-300'
                  : usernameCheck.valid
                  ? 'text-emerald-400'
                  : 'text-rose-400'
              }`}
            >
              {isSameAsCurrentHandle
                ? isAr
                  ? `هذا هو معرّفك الحالي بالفعل (@${currentHandle}) — اكتب معرّفًا جديدًا.`
                  : `Already your current handle (@${currentHandle}) — enter a different @Username.`
                : (
                  <>
                    {isAr ? usernameCheck.reasonAr : usernameCheck.reasonEn}
                    {usernameCheck.valid ? ` (@${usernameCheck.normalized})` : ''}
                  </>
                )}
            </div>
          )}

          {cloudCheckResult &&
            renderCloudCheckStatus(
              cloudCheckResult,
              usernameCheck.reasonAr,
              usernameCheck.reasonEn
            )}

          {renameNotice && (
            <div
              role="alert"
              data-rename-feedback="true"
              className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                renameNoticeTone === 'success'
                  ? 'bg-emerald-950/40 border-emerald-500/45 text-emerald-200'
                  : renameNoticeTone === 'error'
                  ? 'bg-rose-950/40 border-rose-500/45 text-rose-200'
                  : 'bg-zinc-900 border-zinc-700 text-amber-200'
              }`}
            >
              {renameNotice}
            </div>
          )}
        </div>
      )}

      {/* Android-only Google Play Games Services Connect Card (Achievements & Leaderboards) */}
      {playGamesSupported && (
        <div
          data-play-games-account-card="true"
          className="rounded-2xl border border-emerald-500/35 bg-emerald-950/20 p-4 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-bold text-sm text-emerald-100 flex items-center gap-2">
              <Gamepad2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{isAr ? 'خدمات Google Play Games' : 'Google Play Games Services'}</span>
            </div>
            <span
              className={`inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded border ${
                playGamesStatus.authenticated
                  ? 'bg-emerald-950/60 border-emerald-400/50 text-emerald-200'
                  : 'bg-black/40 border-zinc-700 text-zinc-400'
              }`}
            >
              {playGamesStatus.authenticated
                ? isAr
                  ? `متصل ✓${playGamesStatus.displayName ? ` • ${playGamesStatus.displayName}` : ''}`
                  : `Connected ✓${playGamesStatus.displayName ? ` • ${playGamesStatus.displayName}` : ''}`
                : isAr
                ? 'غير متصل'
                : 'Not Connected'}
            </span>
          </div>
          <p className="text-[11px] text-zinc-300 leading-relaxed">
            {isAr
              ? 'اربط Google Play Games لمزامنة 25 إنجازًا رسميًا و5 لوحات متصدرين عالمية على أندرويد (بينما يظل حساب Supabase مسؤولًا عن محفظتك وسحابتك عبر كل الأجهزة).'
              : 'Connect Google Play Games to sync 25 official Achievements and 5 global Leaderboards on Android (your Supabase account remains your cross-platform cloud save & vault).'}
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <button
              type="button"
              data-play-games-connect-btn="true"
              disabled={playGamesBusy}
              onClick={() => void handleConnectPlayGames()}
              className="min-h-[36px] px-3.5 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/40 disabled:opacity-50 border border-emerald-400/55 text-emerald-100 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer transition"
            >
              {playGamesBusy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Gamepad2 className="w-3.5 h-3.5" />
              )}
              <span>
                {playGamesStatus.authenticated
                  ? isAr
                    ? 'مزامنة Play Games الآن'
                    : 'Sync Play Games Now'
                  : isAr
                  ? 'ربط Google Play Games'
                  : 'Connect Google Play Games'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => void openPlayGamesAchievements()}
              className="min-h-[36px] px-3 rounded-xl bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer transition"
            >
              <Trophy className="w-3.5 h-3.5 text-amber-400" />
              <span>{isAr ? 'الإنجازات' : 'Achievements'}</span>
            </button>
            <button
              type="button"
              onClick={() => void openPlayGamesLeaderboards()}
              className="min-h-[36px] px-3 rounded-xl bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer transition"
            >
              <Crown className="w-3.5 h-3.5 text-emerald-300" />
              <span>{isAr ? 'المتصدرون' : 'Leaderboards'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Portable Backup + Google Play Compliant Delete Account */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-2xl border border-white/[0.08] bg-zinc-900/65 p-3.5 space-y-2">
          <div className="font-bold text-xs text-zinc-200">
            {isAr ? 'نسخ احتياطي محمول (.dprofile)' : 'Portable Profile Backup (.dprofile)'}
          </div>
          <p className="text-[11px] text-zinc-400">
            {isAr
              ? 'انقل هويتك وإنجازاتك وقاعة المشاهير يدويًا بين الأجهزة (مشتريات Premium مرتبطة بحسابك السحابي).'
              : 'Transfer identity, Achievements & Hall of Fame manually (Premium entitlements are verified via Cloud Account).'}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleExportProfile}
              className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-600/20 hover:bg-sky-600/35 border border-sky-500/45 text-sky-200 font-bold text-xs cursor-pointer transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isAr ? 'تصدير' : 'Export'}</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/45 text-emerald-200 font-bold text-xs cursor-pointer transition"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{isAr ? 'استيراد' : 'Import'}</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".dprofile,.blprofile,.json"
              onChange={handleImportFile}
              className="hidden"
            />
          </div>
        </div>

        <div className="rounded-2xl border border-rose-500/35 bg-rose-950/20 p-3.5 space-y-2">
          <div className="font-bold text-xs text-rose-200 flex items-center gap-1.5">
            <Trash2 className="w-3.5 h-3.5 text-rose-400" />
            <span>{isAr ? 'حذف الحساب والبيانات نهائيًا' : 'Permanently Delete Account'}</span>
          </div>
          <p className="text-[11px] text-zinc-400">
            {isAr
              ? 'يمسح حسابك السحابي والمحلي ويحرر @Username نهائيًا (متوافق مع سياسة Google Play).'
              : 'Permanently erases your cloud & local profile and releases your @Username (Google Play compliant).'}
          </p>
          <button
            type="button"
            data-delete-profile-btn="true"
            onClick={onOpenDeleteModal}
            className="w-full min-h-[38px] rounded-xl bg-rose-950/70 hover:bg-rose-900/70 border border-rose-500/50 text-rose-200 font-bold text-xs cursor-pointer transition"
          >
            {isAr ? 'حذف الحساب والبيانات' : 'Delete Account & Data'}
          </button>
        </div>
      </div>

      {/* Legal, Privacy, Terms & Support Strip (Google Play & OAuth Compliant) */}
      <div
        data-account-legal-strip="true"
        className="rounded-2xl border border-zinc-800/90 bg-zinc-950/75 p-3.5 flex flex-wrap items-center justify-between gap-2 text-[11px]"
      >
        <div className="flex flex-wrap items-center gap-2 font-semibold">
          <a
            href="/privacy.html"
            target="_blank"
            rel="noopener noreferrer"
            className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-amber-300 transition"
          >
            {isAr ? 'سياسة الخصوصية' : 'Privacy Policy'}
          </a>
          <a
            href="/terms.html"
            target="_blank"
            rel="noopener noreferrer"
            className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-amber-300 transition"
          >
            {isAr ? 'الشروط والأحكام' : 'Terms & Conditions'}
          </a>
          <a
            href="/about.html"
            target="_blank"
            rel="noopener noreferrer"
            className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-amber-300 transition"
          >
            {isAr ? 'عن اللعبة' : 'About'}
          </a>
          <a
            href="/delete-account.html"
            target="_blank"
            rel="noopener noreferrer"
            className="px-2.5 py-1 rounded-lg bg-rose-950/35 hover:bg-rose-900/45 border border-rose-500/30 text-rose-200 transition"
          >
            {isAr ? 'دليل حذف الحساب' : 'Account Deletion'}
          </a>
        </div>
        <a
          href={`mailto:${LEGAL_META.contactEmail}`}
          className="font-mono text-[10.5px] text-amber-300/90 hover:text-amber-200 transition"
        >
          {LEGAL_META.contactEmail}
        </a>
      </div>

      {accountNotice && (
        <div
          className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
            accountNoticeTone === 'success'
              ? 'bg-emerald-950/40 border-emerald-500/45 text-emerald-200'
              : accountNoticeTone === 'error'
              ? 'bg-rose-950/40 border-rose-500/45 text-rose-200'
              : 'bg-zinc-900 border-zinc-700 text-amber-200'
          }`}
        >
          {accountNotice}
        </div>
      )}
    </div>
  );
};

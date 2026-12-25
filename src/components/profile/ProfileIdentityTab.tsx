import React, { useState } from 'react';
import { Check, Coins, Copy, Crown, Gem, Lock, Play, Search, ShieldCheck, Shuffle, Sparkles, X } from 'lucide-react';
import {
  ACHIEVEMENT_MAP,
  AVATAR_CATEGORIES,
  AvatarCategory,
  BADGE_SLOTS_UPGRADE_PRICE,
  BADGE_TIER_FILTERS,
  BANNER_MAP,
  BadgeTier,
  COSMETIC_TIER_FILTERS,
  CosmeticTier,
  MAX_EQUIPPED_BADGES_PREMIUM,
  PROFILE_AVATARS,
  PROFILE_BADGES,
  PROFILE_BANNERS,
  PROFILE_FRAMES,
  PROFILE_NAME_STYLES,
  PROFILE_TITLES,
  TITLE_MAP,
  computeUnifiedNameFontPx,
  getMaxEquippedBadges,
  hasAdminAccess,
  hasExpandedBadgeSlots,
  isBadgeUnlocked,
  isCosmeticUnlocked,
  isNameStyleUnlocked,
} from '../../data/profileCatalog';
import { getCosmeticStorePrice } from '../../data/storeCatalog';
import { Lang } from '../../engine/types';
import type { CloudProfileController } from '../../hooks/useCloudProfile';
import { showRewardedAdPlacement } from '../../utils/monetizationBridge';
import {
  activateCosmeticTrial24h,
  buyCosmeticWithWallet,
  getEffectiveCosmeticSkus,
  normalizeWalletState,
} from '../../utils/walletManager';
import {
  PlayerProfileState,
  computeCareerLevel,
  formatBossCardText,
  getDisplayHandle,
  sanitizeCharacterName,
} from '../../utils/profileManager';
import { BannerBackdrop } from '../BannerBackdrop';
import { BossTitleBadge } from '../BossTitleBadge';
import { ProfileAvatar } from '../ProfileAvatar';
import { ProfileBadgesRow } from '../ProfileBadgesRow';
import { StyledCharacterName } from '../StyledCharacterName';

interface ProfileIdentityTabProps {
  lang: Lang;
  profile: PlayerProfileState;
  cloudAuth?: CloudProfileController;
  charNameInput: string;
  onCharNameInputChange: (val: string) => void;
  onUpdateProfile: (updater: (prev: PlayerProfileState) => PlayerProfileState) => void;
}

export const ProfileIdentityTab: React.FC<ProfileIdentityTabProps> = ({
  lang,
  profile,
  cloudAuth,
  charNameInput,
  onCharNameInputChange,
  onUpdateProfile,
}) => {
  const isAr = lang === 'ar';
  const [nameSavedBanner, setNameSavedBanner] = useState(false);
  const [cardCopiedBanner, setCardCopiedBanner] = useState(false);
  const [previewAvatarId, setPreviewAvatarId] = useState<string | null>(null);
  const [previewFrameId, setPreviewFrameId] = useState<string | null>(null);
  const [previewTitleId, setPreviewTitleId] = useState<string | null>(null);
  const [previewBadgeId, setPreviewBadgeId] = useState<string | null>(null);
  const [previewNameStyleId, setPreviewNameStyleId] = useState<string | null>(null);
  const [previewBannerId, setPreviewBannerId] = useState<string | null>(null);
  const [lastPreviewKind, setLastPreviewKind] = useState<
    'banner' | 'avatar' | 'frame' | 'title' | 'nameStyle' | 'badge' | null
  >(null);
  const [wardrobeTab, setWardrobeTab] = useState<
    'all' | 'banners' | 'avatars' | 'frames' | 'titles' | 'names' | 'badges'
  >('all');
  const [wardrobeSearch, setWardrobeSearch] = useState('');
  const [ownedOnly, setOwnedOnly] = useState(false);
  const [bannerFilter, setBannerFilter] = useState<'all' | CosmeticTier>('all');
  const [avatarCategory, setAvatarCategory] = useState<'all' | AvatarCategory>('all');
  const [titleFilter, setTitleFilter] = useState<'all' | CosmeticTier>('all');
  const [frameFilter, setFrameFilter] = useState<'all' | CosmeticTier>('all');
  const [nameStyleFilter, setNameStyleFilter] = useState<'all' | CosmeticTier>('all');
  const [badgeFilter, setBadgeFilter] = useState<'all' | BadgeTier>('all');

  const isAdmin = hasAdminAccess(profile.entitlements);
  const wallet = normalizeWalletState(profile.wallet ?? profile.preferences?.wallet);
  const effectiveSkus = getEffectiveCosmeticSkus(profile.entitlements, wallet);
  const [wardrobeBuyMsg, setWardrobeBuyMsg] = useState<string | null>(null);
  const has6BadgeSlots = hasExpandedBadgeSlots(profile.entitlements);
  const maxBadgeSlots = getMaxEquippedBadges(profile.entitlements);
  const careerLvl = computeCareerLevel(profile.career.careerXp);
  const displayedAvatarId = previewAvatarId || profile.avatarId;
  const displayedFrameId = previewFrameId || profile.frameId;
  const displayedNameStyleId = previewNameStyleId || profile.nameStyleId || 'classic_noir';
  const displayedTitle =
    TITLE_MAP[previewTitleId || profile.titleId] || TITLE_MAP.street_dealer;
  const displayedBanner =
    BANNER_MAP[previewBannerId || profile.bannerId || 'velvet_obsidian'] || BANNER_MAP.velvet_obsidian;
  const equippedBadgeIds = profile.badgeIds || [];
  const displayedBadgeIds = previewBadgeId
    ? Array.from(new Set([previewBadgeId, ...equippedBadgeIds])).slice(0, maxBadgeSlots)
    : equippedBadgeIds;

  const isPreviewingAny = Boolean(
    previewAvatarId ||
      previewFrameId ||
      previewTitleId ||
      previewBadgeId ||
      previewNameStyleId ||
      previewBannerId
  );
  const clearAllPreviews = () => {
    setPreviewAvatarId(null);
    setPreviewFrameId(null);
    setPreviewTitleId(null);
    setPreviewBadgeId(null);
    setPreviewNameStyleId(null);
    setPreviewBannerId(null);
    setLastPreviewKind(null);
  };

  const wq = wardrobeSearch.trim().toLowerCase();
  const matchQ = (ar: string, en: string) =>
    !wq || ar.toLowerCase().includes(wq) || en.toLowerCase().includes(wq);

  const filteredBanners = PROFILE_BANNERS.filter((b) => {
    if (bannerFilter !== 'all' && b.tier !== bannerFilter) return false;
    if (ownedOnly && !isCosmeticUnlocked(b, profile.unlockedAchievements, profile.entitlements, effectiveSkus)) return false;
    return matchQ(b.nameAr, b.nameEn);
  });
  const filteredAvatars = PROFILE_AVATARS.filter((av) => {
    if (avatarCategory !== 'all' && av.category !== avatarCategory) return false;
    if (ownedOnly && !isCosmeticUnlocked(av, profile.unlockedAchievements, profile.entitlements, effectiveSkus)) return false;
    return matchQ(av.nameAr, av.nameEn);
  });
  const filteredTitles = PROFILE_TITLES.filter((t) => {
    if (titleFilter !== 'all' && t.tier !== titleFilter) return false;
    if (ownedOnly && !isCosmeticUnlocked(t, profile.unlockedAchievements, profile.entitlements, effectiveSkus)) return false;
    return matchQ(t.labelAr, t.labelEn);
  });
  const filteredFrames = PROFILE_FRAMES.filter((f) => {
    if (frameFilter !== 'all' && f.tier !== frameFilter) return false;
    if (ownedOnly && !isCosmeticUnlocked(f, profile.unlockedAchievements, profile.entitlements, effectiveSkus)) return false;
    return matchQ(f.nameAr, f.nameEn);
  });
  const filteredNameStyles = PROFILE_NAME_STYLES.filter((s) => {
    if (nameStyleFilter !== 'all' && s.tier !== nameStyleFilter) return false;
    if (ownedOnly && !isNameStyleUnlocked(s, profile.unlockedAchievements, profile.entitlements, effectiveSkus)) return false;
    return matchQ(s.nameAr, s.nameEn);
  });
  const filteredBadges = PROFILE_BADGES.filter((b) => {
    if (badgeFilter !== 'all' && b.tier !== badgeFilter) return false;
    if (ownedOnly && !isBadgeUnlocked(b, profile.unlockedAchievements, profile.entitlements, effectiveSkus)) return false;
    return matchQ(b.labelAr, b.labelEn);
  });

  const cleanPreviewName = sanitizeCharacterName(charNameInput);
  // v6.4.0 Strict Uniform Size across ALL 48 character name styles!
  const unifiedBossCardMaxPx = computeUnifiedNameFontPx(
    cleanPreviewName,
    PROFILE_NAME_STYLES,
    14.5,
    10,
    220
  );
  const unifiedGalleryMaxPx = computeUnifiedNameFontPx(
    cleanPreviewName,
    PROFILE_NAME_STYLES,
    13.5,
    10,
    190
  );

  const handleShuffleOwnedLook = () => {
    clearAllPreviews();
    const pick = <T,>(arr: readonly T[], fb: T): T =>
      arr.length > 0 ? arr[Math.floor(Math.random() * arr.length)] : fb;
    const ownedAvatars = PROFILE_AVATARS.filter((x) => isCosmeticUnlocked(x, profile.unlockedAchievements, profile.entitlements, effectiveSkus));
    const ownedFrames = PROFILE_FRAMES.filter((x) => isCosmeticUnlocked(x, profile.unlockedAchievements, profile.entitlements, effectiveSkus));
    const ownedTitles = PROFILE_TITLES.filter((x) => isCosmeticUnlocked(x, profile.unlockedAchievements, profile.entitlements, effectiveSkus));
    const ownedStyles = PROFILE_NAME_STYLES.filter((x) => isNameStyleUnlocked(x, profile.unlockedAchievements, profile.entitlements, effectiveSkus));
    const ownedBanners = PROFILE_BANNERS.filter((x) => isCosmeticUnlocked(x, profile.unlockedAchievements, profile.entitlements, effectiveSkus));
    const nextAvatar = pick(ownedAvatars, PROFILE_AVATARS[0]).id;
    const nextFrame = pick(ownedFrames, PROFILE_FRAMES[0]).id;
    const nextTitle = pick(ownedTitles, PROFILE_TITLES[0]).id;
    const nextStyle = pick(ownedStyles, PROFILE_NAME_STYLES[0]).id;
    const nextBanner = pick(ownedBanners, PROFILE_BANNERS[0]).id;
    onUpdateProfile((prev) => ({
      ...prev,
      avatarId: nextAvatar,
      frameId: nextFrame,
      titleId: nextTitle,
      nameStyleId: nextStyle,
      bannerId: nextBanner,
      preferences: { ...prev.preferences, nameStyleId: nextStyle, bannerId: nextBanner },
      updatedAt: Date.now(),
      syncVersion: prev.syncVersion + 1,
    }));
  };

  const handleToggleBadge = (badgeId: string) => {
    setPreviewBadgeId(null);
    onUpdateProfile((prev) => {
      const cur = prev.badgeIds || [];
      const nextBadges = cur.includes(badgeId)
        ? cur.filter((id) => id !== badgeId)
        : cur.length >= maxBadgeSlots
        ? [...cur.slice(cur.length - maxBadgeSlots + 1), badgeId]
        : [...cur, badgeId];
      return {
        ...prev,
        badgeIds: nextBadges,
        preferences: {
          ...prev.preferences,
          equippedBadges: nextBadges,
        },
        updatedAt: Date.now(),
        syncVersion: prev.syncVersion + 1,
      };
    });
  };

  const handleSaveCharacterName = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const clean = sanitizeCharacterName(charNameInput);
    onCharNameInputChange(clean);
    onUpdateProfile((prev) => ({
      ...prev,
      characterName: clean,
      updatedAt: Date.now(),
      syncVersion: prev.syncVersion + 1,
    }));
    setNameSavedBanner(true);
    window.setTimeout(() => setNameSavedBanner(false), 2000);
  };

  const handleCopyBossCard = async () => {
    const text = formatBossCardText(profile, lang);
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setCardCopiedBanner(true);
        window.setTimeout(() => setCardCopiedBanner(false), 2200);
      }
    } catch {
      // ignore clipboard permission denial
    }
  };

  return (
    <div data-profile-panel="identity" className="space-y-5">
      {/* Live Boss Card Preview + Active Banner + Career XP Bar */}
      <div
        data-boss-card-banner={displayedBanner.id}
        className={`relative overflow-hidden rounded-2xl border p-4 space-y-3.5 shadow-[0_12px_36px_rgba(0,0,0,0.45)] transition-all ${displayedBanner.bgClass} ${displayedBanner.borderClass}`}
      >
        <BannerBackdrop bannerId={displayedBanner.id} variant="hero" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <ProfileAvatar avatarId={displayedAvatarId} frameId={displayedFrameId} size="lg" />
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <div className="font-display font-black min-w-0 max-w-full overflow-visible py-0.5">
                  <StyledCharacterName
                    name={cleanPreviewName}
                    styleId={displayedNameStyleId}
                    autoFit={true}
                    maxFontPx={unifiedBossCardMaxPx}
                    minFontPx={9}
                    autoFitWidthPx={210}
                  />
                </div>
                {isAdmin && (
                  <span
                    data-admin-access-pill="true"
                    className="inline-flex items-center gap-1 text-[9.5px] font-mono font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-gradient-to-r from-rose-950 via-red-950 to-amber-950 border border-rose-400/75 text-rose-100 shadow-[0_0_12px_rgba(244,63,94,0.3)]"
                  >
                    <ShieldCheck className="w-3 h-3 text-amber-300 shrink-0" />
                    <span>{isAr ? 'ADMIN • صلاحية كاملة' : 'ADMIN • FULL ACCESS'}</span>
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <BossTitleBadge title={displayedTitle} lang={lang} size="md" />
                <span className="text-[11px] font-mono text-zinc-400">
                  {getDisplayHandle(profile)}
                </span>
              </div>

              {displayedBadgeIds.length > 0 && (
                <ProfileBadgesRow badgeIds={displayedBadgeIds} lang={lang} size="sm" className="pt-0.5" />
              )}
              {isPreviewingAny && (() => {
                const previewByKind = {
                  banner: previewBannerId ? BANNER_MAP[previewBannerId] : null,
                  avatar: previewAvatarId ? PROFILE_AVATARS.find((a) => a.id === previewAvatarId) ?? null : null,
                  frame: previewFrameId ? PROFILE_FRAMES.find((f) => f.id === previewFrameId) ?? null : null,
                  title: previewTitleId ? TITLE_MAP[previewTitleId] : null,
                  nameStyle: previewNameStyleId ? PROFILE_NAME_STYLES.find((s) => s.id === previewNameStyleId) ?? null : null,
                  badge: previewBadgeId ? PROFILE_BADGES.find((b) => b.id === previewBadgeId) ?? null : null,
                };
                const previewItem =
                  (lastPreviewKind && previewByKind[lastPreviewKind]) ||
                  previewByKind.banner ||
                  previewByKind.avatar ||
                  previewByKind.frame ||
                  previewByKind.title ||
                  previewByKind.nameStyle ||
                  previewByKind.badge ||
                  null;
                const priceSpec = previewItem ? getCosmeticStorePrice(previewItem) : null;
                const previewSku = previewItem && 'skuId' in previewItem ? previewItem.skuId : undefined;
                return (
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-amber-300 pt-1">
                    <span>
                      {isAr ? 'معاينة عنصر مقفل:' : 'Previewing Locked:'}
                    </span>
                    {priceSpec && previewSku && (
                      <>
                        {priceSpec.coinsCost && (
                          <button
                            type="button"
                            data-preview-buy-coins="true"
                            onClick={() => {
                              if (cloudAuth?.configured && cloudAuth.isLinked) {
                                void cloudAuth.walletBuyCosmetic(previewSku, 'coins').then((res) => {
                                  setWardrobeBuyMsg(isAr ? res.messageAr : res.messageEn);
                                  if (res.ok) clearAllPreviews();
                                });
                                return;
                              }
                              const res = buyCosmeticWithWallet(wallet, previewSku, priceSpec, 'coins');
                              setWardrobeBuyMsg(isAr ? res.messageAr : res.messageEn);
                              if (res.ok) {
                                onUpdateProfile((prev) => ({
                                  ...prev,
                                  wallet: res.wallet,
                                  preferences: { ...prev.preferences, wallet: res.wallet },
                                  updatedAt: Date.now(),
                                  syncVersion: prev.syncVersion + 1,
                                }));
                                clearAllPreviews();
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/60 text-amber-200 font-bold cursor-pointer"
                          >
                            <Coins className="w-2.5 h-2.5" />
                            <span>{priceSpec.coinsCost.toLocaleString('en-US')}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          data-preview-buy-diamonds="true"
                          onClick={() => {
                            if (cloudAuth?.configured && cloudAuth.isLinked) {
                              void cloudAuth.walletBuyCosmetic(previewSku, 'diamonds').then((res) => {
                                setWardrobeBuyMsg(isAr ? res.messageAr : res.messageEn);
                                if (res.ok) clearAllPreviews();
                              });
                              return;
                            }
                            const res = buyCosmeticWithWallet(wallet, previewSku, priceSpec, 'diamonds');
                            setWardrobeBuyMsg(isAr ? res.messageAr : res.messageEn);
                            if (res.ok) {
                              onUpdateProfile((prev) => ({
                                ...prev,
                                wallet: res.wallet,
                                preferences: { ...prev.preferences, wallet: res.wallet },
                                updatedAt: Date.now(),
                                syncVersion: prev.syncVersion + 1,
                              }));
                              clearAllPreviews();
                            }
                          }}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/60 text-cyan-200 font-bold cursor-pointer"
                        >
                          <Gem className="w-2.5 h-2.5" />
                          <span>{priceSpec.diamondsCost}</span>
                        </button>
                        <button
                          type="button"
                          data-preview-trial-ad="true"
                          onClick={() => {
                            void showRewardedAdPlacement('cosmetic_trial_24h').then(async (ad) => {
                              if (!ad.ok || !ad.rewarded) return;
                              if (cloudAuth?.configured && cloudAuth.isLinked && cloudAuth.walletCreditAdReward) {
                                const cloudRes = await cloudAuth.walletCreditAdReward({
                                  rewardType: 'trial_cosmetic',
                                  trialSku: previewSku,
                                });
                                setWardrobeBuyMsg(isAr ? cloudRes.messageAr : cloudRes.messageEn);
                                if (cloudRes.ok) clearAllPreviews();
                                return;
                              }
                              const res = activateCosmeticTrial24h(wallet, previewSku);
                              setWardrobeBuyMsg(isAr ? res.messageAr : res.messageEn);
                              onUpdateProfile((prev) => ({
                                ...prev,
                                wallet: res.wallet,
                                preferences: { ...prev.preferences, wallet: res.wallet },
                                updatedAt: Date.now(),
                                syncVersion: prev.syncVersion + 1,
                              }));
                              clearAllPreviews();
                            });
                          }}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/50 text-emerald-200 font-bold cursor-pointer"
                        >
                          <Play className="w-2.5 h-2.5" />
                          <span>{isAr ? 'تجربة 24س' : '24h Ad'}</span>
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={clearAllPreviews}
                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-zinc-950/80 border border-amber-400/50 text-amber-200 hover:bg-zinc-900 cursor-pointer"
                    >
                      <X className="w-2.5 h-2.5" />
                      {isAr ? 'مسح' : 'Clear'}
                    </button>
                  </div>
                );
              })()}
              {wardrobeBuyMsg && (
                <div className="text-[10.5px] font-bold text-emerald-300 pt-0.5">{wardrobeBuyMsg}</div>
              )}
            </div>
          </div>

          <form
            onSubmit={handleSaveCharacterName}
            className="w-full sm:w-72 space-y-1.5"
          >
            <label
              htmlFor="bl-character-name-input"
              className="block text-[11px] font-bold text-zinc-300"
            >
              {isAr ? 'اسم شخصيتك كـ Dealer / Drug Lord' : 'Character Name (Dealer / Drug Lord)'}
            </label>
            <div className="flex gap-1.5">
              <input
                id="bl-character-name-input"
                data-profile-character-input="true"
                type="text"
                maxLength={24}
                value={charNameInput}
                onChange={(e) => onCharNameInputChange(e.target.value)}
                className="flex-1 min-w-0 min-h-[38px] rounded-xl bg-zinc-950 border border-zinc-700 px-3 py-1.5 text-xs text-zinc-100 focus:border-amber-500 outline-none"
              />
              <button
                type="submit"
                data-profile-save-name="true"
                className="min-h-[38px] px-3 rounded-xl bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/50 text-emerald-200 font-bold text-xs cursor-pointer transition shrink-0"
              >
                {nameSavedBanner ? <Check className="w-4 h-4" /> : isAr ? 'حفظ' : 'Save'}
              </button>
            </div>
            <div className="text-[10px] text-zinc-400">
              {isAr
                ? 'اضغط Enter للحفظ — يظهر في القائمة، شريط اللعب، ونهاية الجولة.'
                : 'Press Enter to save — shown in Main Menu, HUD & Run Summary.'}
            </div>
          </form>
        </div>

        {/* Live Career Level XP Bar + Shareable Boss Card Copy */}
        <div className="relative z-10 pt-2.5 border-t border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex-1 min-w-0 space-y-1" data-career-xp-bar="true">
            <div className="flex items-center justify-between text-[10px] font-mono">
              <span className="text-amber-300 font-bold">
                {isAr ? `مستوى المسيرة Lv.${careerLvl.level}` : `Career Level Lv.${careerLvl.level}`}
              </span>
              <span className="text-zinc-400">
                {careerLvl.currentLevelXp} / {careerLvl.nextLevelXp} XP ({careerLvl.progressPct}%)
              </span>
            </div>
            <div className="h-2 rounded-full bg-zinc-950 border border-white/[0.08] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-500 via-amber-300 to-emerald-400 transition-all duration-300"
                style={{ width: `${careerLvl.progressPct}%` }}
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-shuffle-look-btn="true"
              onClick={handleShuffleOwnedLook}
              title={isAr ? 'تنسيق عشوائي من إكسسواراتك المملوكة' : 'Randomize from your owned accessories'}
              className="min-h-[34px] px-2.5 rounded-xl bg-zinc-950/90 hover:bg-zinc-800 border border-white/[0.12] text-amber-200 font-bold text-[11px] inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
            >
              <Shuffle className="w-3.5 h-3.5 text-amber-400" />
              <span>{isAr ? 'تنسيق عشوائي' : 'Shuffle'}</span>
            </button>
            <button
              type="button"
              data-copy-boss-card-btn="true"
              onClick={() => void handleCopyBossCard()}
              className="min-h-[34px] px-3 rounded-xl bg-zinc-950/90 hover:bg-zinc-800 border border-white/[0.12] text-zinc-200 font-bold text-[11px] inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition"
            >
            {cardCopiedBanner ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-300">{isAr ? 'تم نسخ البطاقة!' : 'Boss Card Copied!'}</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-amber-400" />
                <span>{isAr ? 'نسخ بطاقة الزعيم' : 'Copy Boss Card'}</span>
              </>
            )}
            </button>
          </div>
        </div>
      </div>

      {/* ================= WARDROBE STUDIO CONTROLS (v6.4.0 REMASTER) ================= */}
      <div
        data-wardrobe-studio-bar="true"
        className="rounded-2xl border border-white/[0.08] bg-zinc-950/85 p-3 space-y-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-white/[0.06] text-[11px] font-mono">
          <span className="text-zinc-400">
            {isAr ? 'رصيدك في استوديو المظهر:' : 'Wardrobe Balance:'}
          </span>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-950/50 border border-amber-400/40 text-amber-200 font-bold">
              <Coins className="w-3 h-3 text-amber-400" />
              {wallet.coins.toLocaleString('en-US')}
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-cyan-950/50 border border-cyan-400/40 text-cyan-200 font-bold">
              <Gem className="w-3 h-3 text-cyan-300" />
              {wallet.diamonds.toLocaleString('en-US')}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', ar: 'الكل', en: 'All' },
              { id: 'banners', ar: `الخلفيات (${PROFILE_BANNERS.length})`, en: `Banners (${PROFILE_BANNERS.length})` },
              { id: 'avatars', ar: `الصور (${PROFILE_AVATARS.length})`, en: `Portraits (${PROFILE_AVATARS.length})` },
              { id: 'frames', ar: `الإطارات (${PROFILE_FRAMES.length})`, en: `Frames (${PROFILE_FRAMES.length})` },
              { id: 'titles', ar: `الألقاب (${PROFILE_TITLES.length})`, en: `Titles (${PROFILE_TITLES.length})` },
              { id: 'names', ar: `خطوط الاسم (${PROFILE_NAME_STYLES.length})`, en: `Name Styles (${PROFILE_NAME_STYLES.length})` },
              { id: 'badges', ar: `الشارات (${PROFILE_BADGES.length})`, en: `Badges (${PROFILE_BADGES.length})` },
            ] as const
          ).map((wt) => (
            <button
              key={wt.id}
              type="button"
              data-wardrobe-tab={wt.id}
              onClick={() => setWardrobeTab(wt.id)}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition ${
                wardrobeTab === wt.id
                  ? 'bg-amber-500/20 border-amber-400/65 text-amber-200'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {isAr ? wt.ar : wt.en}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 rounded-xl bg-zinc-900/90 border border-zinc-800 px-2.5 flex-1">
            <Search className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
            <input
              type="text"
              data-wardrobe-search="true"
              value={wardrobeSearch}
              onChange={(e) => setWardrobeSearch(e.target.value)}
              placeholder={isAr ? 'ابحث في كل الإكسسوارات (الخلفيات، الخطوط، الألقاب، الشارات)...' : 'Search all accessories (banners, styles, titles, badges)...'}
              className="w-full min-h-[32px] bg-transparent text-xs text-zinc-100 outline-none placeholder:text-zinc-500"
            />
          </div>
          <button
            type="button"
            data-wardrobe-owned-toggle="true"
            onClick={() => setOwnedOnly((p) => !p)}
            className={`min-h-[32px] px-3 rounded-xl border text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition shrink-0 ${
              ownedOnly
                ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isAr ? 'المملوك فقط' : 'Owned Only'}</span>
          </button>
        </div>
      </div>

      {/* ================= BOSS BANNERS GALLERY (16 NEW BACKDROPS) ================= */}
      {(wardrobeTab === 'all' || wardrobeTab === 'banners') && (
        <div data-banners-gallery="true" className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-xs uppercase tracking-wider text-zinc-300">
              {isAr
                ? `خلفيات بطاقة الزعيم (${PROFILE_BANNERS.length} خلفية)`
                : `Boss Card Banners (${PROFILE_BANNERS.length})`}
            </h3>
            <div className="flex flex-wrap gap-1" data-banner-tier-filters="true">
              {COSMETIC_TIER_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setBannerFilter(f.id)}
                  className={`px-2 py-0.5 rounded-md border text-[10px] font-bold cursor-pointer transition ${
                    bannerFilter === f.id
                      ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {isAr ? f.ar : f.en}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
            {filteredBanners.map((bn) => {
              const unlocked = isCosmeticUnlocked(bn, profile.unlockedAchievements, profile.entitlements, effectiveSkus);
              const selected = (profile.bannerId || 'velvet_obsidian') === bn.id;
              const isPreviewing = previewBannerId === bn.id;
              const reqAch = bn.requiredAchievementId ? ACHIEVEMENT_MAP[bn.requiredAchievementId] : null;
              return (
                <button
                  key={bn.id}
                  type="button"
                  data-banner-option={bn.id}
                  onClick={() => {
                    if (unlocked) {
                      setPreviewBannerId(null);
                      onUpdateProfile((prev) => ({
                        ...prev,
                        bannerId: bn.id,
                        preferences: { ...prev.preferences, bannerId: bn.id },
                        updatedAt: Date.now(),
                        syncVersion: prev.syncVersion + 1,
                      }));
                    } else {
                      setPreviewBannerId((p) => (p === bn.id ? null : bn.id));
                      setLastPreviewKind('banner');
                    }
                  }}
                  className={`relative overflow-hidden min-h-[84px] rounded-xl border p-2.5 text-start flex flex-col justify-between gap-2 cursor-pointer transition ${
                    selected
                      ? 'ring-2 ring-amber-400/80 border-amber-400/85'
                      : isPreviewing
                      ? 'ring-2 ring-sky-400/75 border-sky-400/80'
                      : 'border-white/[0.1] hover:border-white/30'
                  } ${bn.bgClass}`}
                >
                  <BannerBackdrop bannerId={bn.id} variant="card" />
                  <div className="relative z-10 flex items-center justify-between gap-1">
                    <span className="font-bold text-[11px] text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] truncate">
                      {isAr ? bn.nameAr : bn.nameEn}
                    </span>
                    {!unlocked && <Lock className="w-3 h-3 text-amber-300 shrink-0 drop-shadow" />}
                  </div>
                  <div className="relative z-10 text-[9.5px] text-zinc-200/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] line-clamp-1">
                    {unlocked
                      ? isAr ? bn.descAr : bn.descEn
                      : bn.tier === 'premium'
                      ? `PREMIUM • ${bn.priceLabel}`
                      : reqAch
                      ? isAr ? `إنجاز: ${reqAch.titleAr}` : `Earn: ${reqAch.titleEn}`
                      : 'Locked'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Boss Portraits Gallery (36 Illustrated Portraits with Category Filters) */}
      {(wardrobeTab === 'all' || wardrobeTab === 'avatars') && (
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-xs uppercase tracking-wider text-zinc-300">
            {isAr
              ? `معرض صور وشعارات الزعيم (${PROFILE_AVATARS.length} تصميم)`
              : `Boss Portraits & Crests Gallery (${PROFILE_AVATARS.length})`}
          </h3>
          <span className="text-[10px] font-mono text-zinc-400">
            {filteredAvatars.length} / {PROFILE_AVATARS.length} {isAr ? 'صورة' : 'portraits'}
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5" data-avatar-category-filters="true">
          {AVATAR_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              data-avatar-cat={cat.id}
              onClick={() => setAvatarCategory(cat.id)}
              className={`px-2.5 py-1 rounded-lg border text-[10px] font-bold cursor-pointer transition ${
                avatarCategory === cat.id
                  ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {isAr ? cat.ar : cat.en}
            </button>
          ))}
        </div>

        <div className="max-h-[360px] sm:max-h-[420px] overflow-y-auto overscroll-contain pe-1 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
          {filteredAvatars.map((av) => {
            const unlocked = isCosmeticUnlocked(av, profile.unlockedAchievements, profile.entitlements, effectiveSkus);
            const selected = profile.avatarId === av.id;
            const isPreviewing = previewAvatarId === av.id;
            const reqAch = av.requiredAchievementId ? ACHIEVEMENT_MAP[av.requiredAchievementId] : null;
            return (
              <button
                key={av.id}
                type="button"
                data-avatar-option={av.id}
                onClick={() => {
                  if (unlocked) {
                    setPreviewAvatarId(null);
                    onUpdateProfile((prev) => ({
                      ...prev,
                      avatarId: av.id,
                      updatedAt: Date.now(),
                      syncVersion: prev.syncVersion + 1,
                    }));
                  } else {
                    setPreviewAvatarId((p) => (p === av.id ? null : av.id));
                      setLastPreviewKind('avatar');
                  }
                }}
                className={`group rounded-xl border p-2 flex flex-col items-center text-center gap-1.5 cursor-pointer transition ${
                  selected
                    ? 'bg-amber-500/15 border-amber-400/75'
                    : isPreviewing
                    ? 'bg-sky-500/15 border-sky-400/70'
                    : 'bg-zinc-900/70 border-white/[0.07] hover:border-white/25'
                }`}
              >
                <ProfileAvatar
                  avatarId={av.id}
                  frameId={displayedFrameId}
                  size="md"
                  className="transition-transform duration-300 group-hover:scale-105"
                />
                <div className="font-bold text-[11px] text-zinc-100 leading-tight">
                  {isAr ? av.nameAr : av.nameEn}
                </div>
                <span
                  className={`inline-flex items-center gap-1 text-[9px] font-mono font-bold px-1.5 py-0.5 rounded ${
                    av.tier === 'premium'
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-400/45'
                      : av.tier === 'earned' && !unlocked
                      ? 'bg-zinc-800 text-zinc-300'
                      : 'bg-emerald-500/15 text-emerald-300'
                  }`}
                >
                  {av.tier === 'premium' ? (
                    <>
                      <Crown className="w-2.5 h-2.5" />
                      {unlocked ? (isAr ? 'مملوك' : 'OWNED') : `PREMIUM • ${av.priceLabel}`}
                    </>
                  ) : av.tier === 'earned' && !unlocked ? (
                    <>
                      <Lock className="w-2.5 h-2.5 shrink-0" />
                      <span className="truncate max-w-[100px]">
                        {reqAch ? (isAr ? reqAch.titleAr : reqAch.titleEn) : isAr ? 'بالإنجاز' : 'EARNED'}
                      </span>
                    </>
                  ) : selected ? (
                    isAr ? 'مُفعّل' : 'ACTIVE'
                  ) : (
                    isAr ? 'مجاني' : 'FREE'
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      )}

      {/* Sculpted Prestige Frames (30) & Flanked Boss Title Nameplates (36) */}
      {(wardrobeTab === 'all' || wardrobeTab === 'titles' || wardrobeTab === 'frames') && (
      <div className={`grid grid-cols-1 ${wardrobeTab === 'all' ? 'lg:grid-cols-2' : ''} gap-4`}>
        {/* Titles Gallery (36 Flanked Nameplates) */}
        {(wardrobeTab === 'all' || wardrobeTab === 'titles') && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-xs uppercase tracking-wider text-zinc-300">
              {isAr ? `ألقاب الزعيم المزينة (${PROFILE_TITLES.length} لقبًا)` : `Flanked Boss Titles (${PROFILE_TITLES.length})`}
            </h3>
            <div className="flex flex-wrap gap-1" data-title-tier-filters="true">
              {COSMETIC_TIER_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setTitleFilter(f.id)}
                  className={`px-2 py-0.5 rounded-md border text-[10px] font-bold cursor-pointer transition ${
                    titleFilter === f.id
                      ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {isAr ? f.ar : f.en}
                </button>
              ))}
            </div>
          </div>

          <div className="max-h-[360px] overflow-y-auto overscroll-contain pe-1 space-y-1.5">
            {filteredTitles.map((t) => {
              const unlocked = isCosmeticUnlocked(t, profile.unlockedAchievements, profile.entitlements, effectiveSkus);
              const selected = profile.titleId === t.id;
              const isPreviewing = previewTitleId === t.id;
              const reqAch = t.requiredAchievementId ? ACHIEVEMENT_MAP[t.requiredAchievementId] : null;
              return (
                <button
                  key={t.id}
                  type="button"
                  data-title-option={t.id}
                  onClick={() => {
                    if (unlocked) {
                      setPreviewTitleId(null);
                      onUpdateProfile((prev) => ({
                        ...prev,
                        titleId: t.id,
                        updatedAt: Date.now(),
                        syncVersion: prev.syncVersion + 1,
                      }));
                    } else {
                      setPreviewTitleId((p) => (p === t.id ? null : t.id));
                      setLastPreviewKind('title');
                    }
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border text-start cursor-pointer transition ${
                    selected
                      ? 'bg-amber-500/15 border-amber-400/70'
                      : isPreviewing
                      ? 'bg-sky-500/15 border-sky-400/70'
                      : unlocked
                      ? 'bg-zinc-900/70 border-white/[0.07] hover:border-white/25'
                      : 'bg-zinc-950/60 border-white/[0.05] opacity-90 hover:border-white/20'
                  }`}
                >
                  <BossTitleBadge title={t} lang={lang} size="sm" className="max-w-[65%]" />
                  <span className="text-[10px] font-mono text-zinc-400 inline-flex items-center gap-1 min-w-0 shrink-0">
                    {t.tier === 'premium' ? (
                      <>
                        <Crown className="w-3 h-3 text-amber-400 shrink-0" />
                        <span>{unlocked ? (isAr ? 'مملوك' : 'Owned') : `IAP ${t.priceLabel}`}</span>
                      </>
                    ) : !unlocked ? (
                      <>
                        <Lock className="w-3 h-3 shrink-0" />
                        <span className="truncate max-w-[115px]">
                          {reqAch ? (isAr ? reqAch.titleAr : reqAch.titleEn) : isAr ? 'إنجاز' : 'Achievement'}
                        </span>
                      </>
                    ) : selected ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      isAr ? 'اختيار' : 'Equip'
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
        )}

        {/* Sculpted Frames Gallery (30 Bespoke 3D & Vector Frames) */}
        {(wardrobeTab === 'all' || wardrobeTab === 'frames') && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-xs uppercase tracking-wider text-zinc-300">
              {isAr ? `الإطارات المنحوتة (${PROFILE_FRAMES.length} إطارًا)` : `Sculpted Frames (${PROFILE_FRAMES.length})`}
            </h3>
            <div className="flex flex-wrap gap-1" data-frame-tier-filters="true">
              {COSMETIC_TIER_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFrameFilter(f.id)}
                  className={`px-2 py-0.5 rounded-md border text-[10px] font-bold cursor-pointer transition ${
                    frameFilter === f.id
                      ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {isAr ? f.ar : f.en}
                </button>
              ))}
            </div>
          </div>

          <div className="max-h-[360px] overflow-y-auto overscroll-contain pe-1 grid grid-cols-2 sm:grid-cols-3 gap-2">
            {filteredFrames.map((fr) => {
              const unlocked = isCosmeticUnlocked(fr, profile.unlockedAchievements, profile.entitlements, effectiveSkus);
              const selected = profile.frameId === fr.id;
              const isPreviewing = previewFrameId === fr.id;
              const reqAch = fr.requiredAchievementId ? ACHIEVEMENT_MAP[fr.requiredAchievementId] : null;
              return (
                <button
                  key={fr.id}
                  type="button"
                  data-frame-option={fr.id}
                  onClick={() => {
                    if (unlocked) {
                      setPreviewFrameId(null);
                      onUpdateProfile((prev) => ({
                        ...prev,
                        frameId: fr.id,
                        updatedAt: Date.now(),
                        syncVersion: prev.syncVersion + 1,
                      }));
                    } else {
                      setPreviewFrameId((p) => (p === fr.id ? null : fr.id));
                      setLastPreviewKind('frame');
                    }
                  }}
                  className={`rounded-xl border p-2.5 flex flex-col items-center text-center gap-2 cursor-pointer transition ${
                    selected
                      ? 'bg-amber-500/15 border-amber-400/70'
                      : isPreviewing
                      ? 'bg-sky-500/15 border-sky-400/70'
                      : 'bg-zinc-900/70 border-white/[0.07] hover:border-white/25'
                  }`}
                >
                  <ProfileAvatar avatarId={displayedAvatarId} frameId={fr.id} size="md" />
                  <div className="font-bold text-[10px] text-zinc-100 leading-tight line-clamp-1">
                    {isAr ? fr.nameAr : fr.nameEn}
                  </div>
                  <div className="text-[9px] font-mono text-zinc-400 truncate max-w-full">
                    {fr.tier === 'premium'
                      ? unlocked
                        ? isAr ? 'مملوك' : 'OWNED'
                        : `PREMIUM • ${fr.priceLabel}`
                      : !unlocked
                      ? reqAch
                        ? isAr ? reqAch.titleAr : reqAch.titleEn
                        : isAr ? 'مقفل بإنجاز' : 'EARNED'
                      : selected
                      ? isAr ? 'مُفعّل' : 'ACTIVE'
                      : isAr ? 'مجاني' : 'FREE'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
        )}
      </div>
      )}

      {/* Character Nameplates Showcase (48 Uniform AAA Designs — Free, Earned & Premium) */}
      {(wardrobeTab === 'all' || wardrobeTab === 'names') && (
      <div className="space-y-2.5 pt-2 border-t border-white/[0.06]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-bold text-xs uppercase tracking-wider text-zinc-300">
              {isAr
                ? `تصاميم وخامات اسم الزعيم (${PROFILE_NAME_STYLES.length} تصميم)`
                : `Character Name Styles (${PROFILE_NAME_STYLES.length})`}
            </h3>
            <span className="text-[10px] font-mono text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 rounded-full">
              {isAr ? 'مجاني • بالإنجازات • Premium' : 'FREE • EARNED • PREMIUM'}
            </span>
          </div>
          <div className="flex flex-wrap gap-1" data-name-style-tier-filters="true">
            {COSMETIC_TIER_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setNameStyleFilter(f.id)}
                className={`px-2 py-0.5 rounded-md border text-[10px] font-bold cursor-pointer transition ${
                  nameStyleFilter === f.id
                    ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {isAr ? f.ar : f.en}
              </button>
            ))}
          </div>
        </div>

        <div
          data-name-styles-gallery="true"
          className="max-h-[430px] overflow-y-auto overscroll-contain pe-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5"
        >
          {filteredNameStyles.map((st) => {
            const unlocked = isNameStyleUnlocked(
              st,
              profile.unlockedAchievements,
              profile.entitlements,
              effectiveSkus
            );
            const selected = (profile.nameStyleId || 'classic_noir') === st.id;
            const isPreviewing = previewNameStyleId === st.id;
            const reqAch = st.requiredAchievementId ? ACHIEVEMENT_MAP[st.requiredAchievementId] : null;
            return (
              <button
                key={st.id}
                type="button"
                data-name-style-option={st.id}
                data-name-style-tier={st.tier}
                title={isAr ? st.descAr : st.descEn}
                onClick={() => {
                  if (unlocked) {
                    setPreviewNameStyleId(null);
                    onUpdateProfile((prev) => ({
                      ...prev,
                      nameStyleId: st.id,
                      preferences: {
                        ...prev.preferences,
                        nameStyleId: st.id,
                      },
                      updatedAt: Date.now(),
                      syncVersion: prev.syncVersion + 1,
                    }));
                  } else {
                    setPreviewNameStyleId((p) => (p === st.id ? null : st.id));
                      setLastPreviewKind('nameStyle');
                  }
                }}
                className={`rounded-xl border p-2.5 text-start flex flex-col justify-between gap-2 cursor-pointer transition ${
                  selected
                    ? 'bg-amber-500/15 border-amber-400/75 ring-1 ring-amber-400/35'
                    : isPreviewing
                    ? 'bg-sky-500/15 border-sky-400/70'
                    : unlocked
                    ? 'bg-zinc-900/80 border-white/[0.08] hover:border-white/25'
                    : 'bg-zinc-950/80 border-white/[0.05] opacity-85 hover:opacity-100'
                }`}
              >
                <div data-uniform-name-stage="true" className="w-full h-[46px] flex items-center justify-center px-2 overflow-visible">
                  <StyledCharacterName
                    name={cleanPreviewName}
                    styleId={st.id}
                    autoFit={true}
                    maxFontPx={unifiedGalleryMaxPx}
                    minFontPx={8.5}
                    autoFitWidthPx={176}
                    className="w-full justify-center"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 pt-1 text-[10px]">
                  <div className="min-w-0">
                    <div className="font-bold text-zinc-100 truncate">
                      {isAr ? st.nameAr : st.nameEn}
                    </div>
                    <div className="text-[9px] font-mono text-zinc-400 truncate">
                      {isAr ? st.fontTagAr : st.fontTagEn}
                    </div>
                  </div>
                  <span className="shrink-0 font-mono flex items-center gap-0.5 max-w-[110px]">
                    {selected ? (
                      <span className="text-emerald-300 font-bold inline-flex items-center gap-0.5">
                        <Check className="w-3 h-3 shrink-0" />
                        {isAr ? 'مُفعّل' : 'ACTIVE'}
                      </span>
                    ) : st.tier === 'premium' ? (
                      unlocked ? (
                        <span className="text-zinc-300">{isAr ? 'مملوك' : 'OWNED'}</span>
                      ) : (
                        <span className="text-amber-300 inline-flex items-center gap-0.5">
                          <Crown className="w-2.5 h-2.5 shrink-0" />
                          {st.priceLabel || 'PRO'}
                        </span>
                      )
                    ) : !unlocked ? (
                      <span className="text-zinc-400 inline-flex items-center gap-0.5 truncate">
                        <Lock className="w-2.5 h-2.5 shrink-0" />
                        <span className="truncate">
                          {reqAch ? (isAr ? reqAch.titleAr : reqAch.titleEn) : isAr ? 'إنجاز' : 'EARNED'}
                        </span>
                      </span>
                    ) : (
                      <span className="text-zinc-300">{isAr ? 'اختيار' : 'Equip'}</span>
                    )}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
      )}

      {/* Profile Badges Gallery (36 Lore-Accurate Official, Earned & Premium Badges — 3 Free / 6 Premium) */}
      {(wardrobeTab === 'all' || wardrobeTab === 'badges') && (
      <div className="space-y-2.5 pt-2 border-t border-white/[0.06]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-bold text-xs uppercase tracking-wider text-zinc-300">
              {isAr
                ? `شارات البروفايل (${PROFILE_BADGES.length} شارة)`
                : `Profile Badges (${PROFILE_BADGES.length})`}
            </h3>
            <span
              data-badge-slot-counter="true"
              className="text-[10px] font-mono text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 rounded-full"
            >
              {isAr
                ? `مُفعّل ${equippedBadgeIds.length}/${maxBadgeSlots}`
                : `Equipped ${equippedBadgeIds.length}/${maxBadgeSlots}`}
            </span>
            <span
              data-badge-slots-upgrade={has6BadgeSlots ? 'unlocked' : 'locked'}
              title={
                has6BadgeSlots
                  ? isAr
                    ? `توسعة الشارات مفعّلة: يمكنك تثبيت حتى ${MAX_EQUIPPED_BADGES_PREMIUM} شارات في وقت واحد`
                    : `Badge Expansion active: equip up to ${MAX_EQUIPPED_BADGES_PREMIUM} badges simultaneously`
                  : isAr
                  ? `ترقية Premium تضاعف خانات الشارات من 3 إلى ${MAX_EQUIPPED_BADGES_PREMIUM} شارات في ملفك (${BADGE_SLOTS_UPGRADE_PRICE})`
                  : `Premium upgrade doubles your equipped badge slots from 3 to ${MAX_EQUIPPED_BADGES_PREMIUM} (${BADGE_SLOTS_UPGRADE_PRICE})`
              }
              className={`inline-flex items-center gap-1 text-[9.5px] font-mono font-bold px-2 py-0.5 rounded-full border ${
                has6BadgeSlots
                  ? isAdmin
                    ? 'bg-rose-950/70 border-rose-400/60 text-rose-200'
                    : 'bg-emerald-950/70 border-emerald-400/55 text-emerald-200'
                  : 'bg-amber-950/60 border-amber-400/50 text-amber-200'
              }`}
            >
              <Crown className="w-2.5 h-2.5 text-amber-300 shrink-0" />
              <span>
                {has6BadgeSlots
                  ? isAdmin
                    ? isAr
                      ? `ADMIN • ${MAX_EQUIPPED_BADGES_PREMIUM} خانات`
                      : `ADMIN • ${MAX_EQUIPPED_BADGES_PREMIUM} SLOTS`
                    : isAr
                    ? `PREMIUM • ${MAX_EQUIPPED_BADGES_PREMIUM} خانات مفعّلة`
                    : `PREMIUM • ${MAX_EQUIPPED_BADGES_PREMIUM} SLOTS`
                  : isAr
                  ? `ترقية +3 خانات (الحد ${MAX_EQUIPPED_BADGES_PREMIUM}) • ${BADGE_SLOTS_UPGRADE_PRICE}`
                  : `+3 Slots (Max ${MAX_EQUIPPED_BADGES_PREMIUM}) • ${BADGE_SLOTS_UPGRADE_PRICE}`}
              </span>
            </span>
          </div>
          <div className="flex flex-wrap gap-1" data-badge-tier-filters="true">
            {BADGE_TIER_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setBadgeFilter(f.id)}
                className={`px-2 py-0.5 rounded-md border text-[10px] font-bold cursor-pointer transition ${
                  badgeFilter === f.id
                    ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {isAr ? f.ar : f.en}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {filteredBadges.map((badge) => {
            const unlocked = isBadgeUnlocked(badge, profile.unlockedAchievements, profile.entitlements, effectiveSkus);
            const equipped = equippedBadgeIds.includes(badge.id);
            const isPreviewing = previewBadgeId === badge.id;
            const reqAch = badge.requiredAchievementId ? ACHIEVEMENT_MAP[badge.requiredAchievementId] : null;
            return (
              <button
                key={badge.id}
                type="button"
                data-badge-option={badge.id}
                onClick={() => {
                  if (unlocked) {
                    handleToggleBadge(badge.id);
                  } else {
                    setPreviewBadgeId((p) => (p === badge.id ? null : badge.id));
                      setLastPreviewKind('badge');
                  }
                }}
                className={`rounded-xl border p-2.5 text-start flex flex-col justify-between gap-2 cursor-pointer transition ${
                  equipped
                    ? 'bg-amber-500/15 border-amber-400/70'
                    : isPreviewing
                    ? 'bg-sky-500/15 border-sky-400/70'
                    : unlocked
                    ? 'bg-zinc-900/75 border-white/[0.08] hover:border-white/25'
                    : 'bg-zinc-950/75 border-white/[0.05] opacity-80 hover:opacity-100'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <ProfileBadgesRow badgeIds={[badge.id]} lang={lang} size="sm" maxVisible={1} />
                  <span className="text-[9.5px] font-mono shrink-0 flex items-center gap-1">
                    {equipped ? (
                      <span className="inline-flex items-center gap-0.5 text-emerald-300 font-bold">
                        <Check className="w-3 h-3" />
                        {isAr ? 'مُفعّل' : 'EQUIPPED'}
                      </span>
                    ) : unlocked ? (
                      <span className="text-zinc-300">{isAr ? 'تثبيت' : 'Equip'}</span>
                    ) : badge.tier === 'official' ? (
                      <span className="inline-flex items-center gap-0.5 text-rose-300">
                        <Lock className="w-2.5 h-2.5" />
                        {isAr ? 'رسمي' : 'STAFF'}
                      </span>
                    ) : badge.tier === 'premium' ? (
                      <span className="inline-flex items-center gap-0.5 text-amber-300">
                        <Crown className="w-2.5 h-2.5" />
                        {badge.priceLabel || 'PREMIUM'}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-0.5 text-zinc-400">
                        <Lock className="w-2.5 h-2.5" />
                        {reqAch ? (isAr ? reqAch.titleAr : reqAch.titleEn) : isAr ? 'إنجاز' : 'EARNED'}
                      </span>
                    )}
                  </span>
                </div>
                <p className="text-[10.5px] text-zinc-400 leading-snug line-clamp-2">
                  {isAr ? badge.descAr : badge.descEn}
                </p>
              </button>
            );
          })}
        </div>
      </div>
      )}
    </div>
  );
};

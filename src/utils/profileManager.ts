import { CITY_MAP } from '../data/cities';
import {
  AVATAR_MAP,
  BADGE_MAP,
  BANNER_MAP,
  FRAME_MAP,
  LEGACY_NAME_STYLE_ALIASES,
  NAME_STYLE_MAP,
  PROFILE_ACHIEVEMENTS,
  TITLE_MAP,
  getMaxEquippedBadges,
  hasAdminAccess,
  isBadgeUnlocked,
  isCosmeticUnlocked,
  isNameStyleUnlocked,
} from '../data/profileCatalog';
import { getNetWorth } from '../engine/market';
import { MAX_RANK } from '../data/reputation';
import { getReputationEffects } from '../engine/reputation';
import { DifficultyLevel, DurationMode, GameMode, GameState } from '../engine/types';
import {
  AchievementProgressInfo,
  CareerSnapshotForAchievements,
  computeAchievementProgress,
  evaluateAllAchievements,
} from './achievementEvaluator';
import { formatMoney } from './format';
import {
  ProfileWalletState,
  computeEndOfRunCoins,
  consumeDoubleRunToken,
  createDefaultWallet,
  getEffectiveCosmeticSkus,
  normalizeWalletState,
} from './walletManager';

export type { AchievementProgressInfo };

export const PROFILE_STORAGE_KEY = 'disorder_profile_v1';
export const PROFILE_SCHEMA_VERSION = 1;
export const USERNAME_CHANGE_COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;

export type AccountMode = 'guest' | 'linked';
export type AuthProvider = 'none' | 'google' | 'discord' | 'email';

export interface AchievementUnlockRecord {
  unlockedAt: number;
  runDay: number;
}

export interface LifetimeCareerStats {
  runsPlayed: number;
  runsWon: number;
  pureIronmanRuns: number;
  peakNetWorth: number;
  peakNetWorthCityId: string;
  longestDaysSurvived: number;
  highestRank: number;
  godfatherWins: number;
  careerXp: number;
  totalDaysPlayed?: number;
}

export interface HallOfFameEntry {
  id: string;
  characterName: string;
  day: number;
  netWorth: number;
  rank: number;
  difficulty: DifficultyLevel;
  durationMode: DurationMode;
  gameMode: GameMode;
  victory: boolean;
  pureIronman: boolean;
  cityId: string;
  recordedAt: number;
}

export interface ProfilePreferences {
  autoResumeLastRun: boolean;
  equippedBadges?: string[];
  nameStyleId?: string;
  bannerId?: string;
  wallet?: ProfileWalletState;
}

export interface PlayerProfileState {
  schemaVersion: number;
  profileId: string;
  guestTag: string;
  accountMode: AccountMode;
  authProvider: AuthProvider;
  /** Globally unique handle (@username), reserved exclusively for linked accounts. */
  username: string | null;
  usernameChangedAt: number | null;
  /** Free customizable Dealer / Drug Lord display name (AR or EN, 2-24 chars). */
  characterName: string;
  avatarId: string;
  titleId: string;
  frameId: string;
  /** Premium artistic typography style for the Boss Character Name. */
  nameStyleId: string;
  /** v6.4.0 Boss Card atmospheric backdrop banner. */
  bannerId?: string;
  /** Equipped profile badges (up to 3 Free, or up to 6 with Premium Badge Slots Upgrade / ADMIN). */
  badgeIds: string[];
  /** Server-authoritative IAP / Admin SKUs cached locally for offline play. */
  entitlements: string[];
  /** Coins, Diamonds, consumable tickets, 24h ad-trials & daily streaks (synced inside preferences JSONB). */
  wallet?: ProfileWalletState;
  unlockedAchievements: Record<string, AchievementUnlockRecord>;
  career: LifetimeCareerStats;
  hallOfFame: HallOfFameEntry[];
  recordedRunSignatures: string[];
  preferences: ProfilePreferences;
  createdAt: number;
  updatedAt: number;
  syncVersion: number;
}

export interface UsernameValidationResult {
  valid: boolean;
  normalized: string;
  reasonAr: string;
  reasonEn: string;
}

const RESERVED_USERNAMES = new Set([
  'admin',
  'administrator',
  'mod',
  'moderator',
  'support',
  'staff',
  'official',
  'revolution',
  'revolutiongames',
  'disorder',
  'disorder_official',
  'system',
  'guest',
  'root',
  'developer',
  'dev',
  'owner',
  'godfather_official',
  'help',
  'security',
]);

function generateRandomCode(len: number): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < len; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function createDefaultProfile(now: number = Date.now()): PlayerProfileState {
  const suffix = String(Math.floor(10000 + Math.random() * 89999));
  const initialWallet = createDefaultWallet(now);
  return {
    schemaVersion: PROFILE_SCHEMA_VERSION,
    profileId: `BL-${generateRandomCode(4)}-${generateRandomCode(1)}`,
    guestTag: `guest_${suffix}`,
    accountMode: 'guest',
    authProvider: 'none',
    username: null,
    usernameChangedAt: null,
    characterName: 'The Boss',
    avatarId: 'noir_fedora',
    titleId: 'street_dealer',
    frameId: 'obsidian_matte',
    nameStyleId: 'classic_noir',
    bannerId: 'velvet_obsidian',
    badgeIds: [],
    entitlements: [],
    wallet: initialWallet,
    unlockedAchievements: {},
    career: {
      runsPlayed: 0,
      runsWon: 0,
      pureIronmanRuns: 0,
      peakNetWorth: 0,
      peakNetWorthCityId: 'bronx',
      longestDaysSurvived: 1,
      highestRank: 1,
      godfatherWins: 0,
      careerXp: 0,
      totalDaysPlayed: 0,
    },
    hallOfFame: [],
    recordedRunSignatures: [],
    preferences: {
      autoResumeLastRun: false,
      wallet: initialWallet,
    },
    createdAt: now,
    updatedAt: now,
    syncVersion: 1,
  };
}

export function sanitizeCharacterName(raw: string): string {
  const printable = Array.from(raw)
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return code >= 32 && code !== 127;
    })
    .join('');
  const cleaned = printable
    .replace(/[<>"'`\\/]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 24);
  return cleaned.length >= 2 ? cleaned : 'The Boss';
}

export function validateUsername(raw: string, opts?: { allowReserved?: boolean }): UsernameValidationResult {
  const trimmed = raw.trim().replace(/^@+/, '');
  const normalized = trimmed.toLowerCase();

  if (normalized.length < 3) {
    return {
      valid: false,
      normalized,
      reasonAr: 'يجب أن يكون المعرّف 3 أحرف على الأقل.',
      reasonEn: 'Username must be at least 3 characters.',
    };
  }
  if (normalized.length > 20) {
    return {
      valid: false,
      normalized,
      reasonAr: 'الحد الأقصى للمعرّف 20 حرفًا.',
      reasonEn: 'Username cannot exceed 20 characters.',
    };
  }
  if (!/^[a-z0-9_]+$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      reasonAr: 'يُسمح فقط بالأحرف الإنجليزية (a-z) والأرقام (0-9) والشرطة السفلية (_).',
      reasonEn: 'Only lowercase English letters (a-z), numbers (0-9), and underscores (_) allowed.',
    };
  }
  if (normalized.startsWith('_') || normalized.endsWith('_') || normalized.includes('__')) {
    return {
      valid: false,
      normalized,
      reasonAr: 'لا يمكن أن يبدأ المعرّف أو ينتهي بشرطة سفلية أو يحتوي على __ متتالية.',
      reasonEn: 'Cannot start/end with underscore or contain consecutive underscores.',
    };
  }
  if (normalized.startsWith('guest_') || (!opts?.allowReserved && RESERVED_USERNAMES.has(normalized))) {
    return {
      valid: false,
      normalized,
      reasonAr: 'هذا المعرّف محجوز للنظام — اختر اسمًا آخر.',
      reasonEn: 'This username is reserved — please choose another handle.',
    };
  }
  return {
    valid: true,
    normalized,
    reasonAr: 'معرّف صالح وجاهز للحجز.',
    reasonEn: 'Valid unique handle format.',
  };
}

export function computeCareerLevel(xp: number): {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
} {
  const safeXp = Math.max(0, Math.floor(Number.isFinite(xp) ? xp : 0));
  const XP_PER_LEVEL = 500;
  const level = Math.floor(safeXp / XP_PER_LEVEL) + 1;
  const currentLevelXp = safeXp % XP_PER_LEVEL;
  return {
    level,
    currentLevelXp,
    nextLevelXp: XP_PER_LEVEL,
    progressPct: Math.min(100, Math.round((currentLevelXp / XP_PER_LEVEL) * 100)),
  };
}

export function getDisplayHandle(profile: PlayerProfileState): string {
  return profile.accountMode === 'linked' && profile.username
    ? `@${profile.username}`
    : `@${profile.guestTag}`;
}

export function getMultiplayerDefaultName(profile: PlayerProfileState): string {
  if (profile.characterName && profile.characterName !== 'The Boss') {
    return profile.characterName;
  }
  return profile.username || profile.characterName || 'The Boss';
}

export function hydrateProfile(raw: unknown): PlayerProfileState {
  const base = createDefaultProfile();
  if (!raw || typeof raw !== 'object') return base;
  const src = raw as Partial<PlayerProfileState>;

  const entitlements = Array.isArray(src.entitlements)
    ? Array.from(new Set(src.entitlements.filter((s): s is string => typeof s === 'string')))
    : [];

  const unlockedAchievements: Record<string, AchievementUnlockRecord> = {};
  if (src.unlockedAchievements && typeof src.unlockedAchievements === 'object') {
    for (const [k, v] of Object.entries(src.unlockedAchievements)) {
      if (v && typeof v === 'object') {
        const rec = v as Partial<AchievementUnlockRecord>;
        unlockedAchievements[k] = {
          unlockedAt: typeof rec.unlockedAt === 'number' && Number.isFinite(rec.unlockedAt) ? rec.unlockedAt : base.createdAt,
          runDay: typeof rec.runDay === 'number' && Number.isFinite(rec.runDay) ? Math.max(1, Math.floor(rec.runDay)) : 1,
        };
      }
    }
  }

  const wallet = normalizeWalletState(src.wallet ?? src.preferences?.wallet);
  const effectiveSkus = getEffectiveCosmeticSkus(entitlements, wallet);

  const avatarCand = typeof src.avatarId === 'string' && AVATAR_MAP[src.avatarId] ? AVATAR_MAP[src.avatarId] : AVATAR_MAP.noir_fedora;
  const titleCand = typeof src.titleId === 'string' && TITLE_MAP[src.titleId] ? TITLE_MAP[src.titleId] : TITLE_MAP.street_dealer;
  const frameCand = typeof src.frameId === 'string' && FRAME_MAP[src.frameId] ? FRAME_MAP[src.frameId] : FRAME_MAP.obsidian_matte;

  const avatarId = isCosmeticUnlocked(avatarCand, unlockedAchievements, entitlements, effectiveSkus) ? avatarCand.id : 'noir_fedora';
  const titleId = isCosmeticUnlocked(titleCand, unlockedAchievements, entitlements, effectiveSkus) ? titleCand.id : 'street_dealer';
  const frameId = isCosmeticUnlocked(frameCand, unlockedAchievements, entitlements, effectiveSkus) ? frameCand.id : 'obsidian_matte';
  const rawNameStyleId =
    typeof src.nameStyleId === 'string'
      ? src.nameStyleId
      : typeof src.preferences?.nameStyleId === 'string'
      ? src.preferences.nameStyleId
      : 'classic_noir';
  const normalizedStyleId = LEGACY_NAME_STYLE_ALIASES[rawNameStyleId] || rawNameStyleId;
  const nameStyleCand = NAME_STYLE_MAP[normalizedStyleId] || NAME_STYLE_MAP.classic_noir;
  const nameStyleId = isNameStyleUnlocked(nameStyleCand, unlockedAchievements, entitlements, effectiveSkus)
    ? nameStyleCand.id
    : 'classic_noir';

  const rawBannerId =
    typeof src.bannerId === 'string'
      ? src.bannerId
      : typeof src.preferences?.bannerId === 'string'
      ? src.preferences.bannerId
      : 'velvet_obsidian';
  const bannerCand = BANNER_MAP[rawBannerId] || BANNER_MAP.velvet_obsidian;
  const bannerId = isCosmeticUnlocked(bannerCand, unlockedAchievements, entitlements, effectiveSkus)
    ? bannerCand.id
    : 'velvet_obsidian';

  const hasExplicitBadges =
    Array.isArray(src.badgeIds) || Array.isArray(src.preferences?.equippedBadges);
  const rawBadgeCandidates = Array.isArray(src.badgeIds)
    ? src.badgeIds
    : Array.isArray(src.preferences?.equippedBadges)
    ? src.preferences.equippedBadges
    : [];
  const validBadges = Array.from(
    new Set(
      rawBadgeCandidates.filter((id): id is string => {
        if (typeof id !== 'string') return false;
        const def = BADGE_MAP[id];
        return Boolean(def && isBadgeUnlocked(def, unlockedAchievements, entitlements, effectiveSkus));
      })
    )
  ).slice(0, getMaxEquippedBadges(entitlements));
  const badgeIds =
    !hasExplicitBadges && validBadges.length === 0 && hasAdminAccess(entitlements)
      ? ['admin']
      : validBadges;

  const rawCareer = (src.career && typeof src.career === 'object' ? src.career : {}) as Partial<LifetimeCareerStats>;
  const safeNum = (n: unknown, fallback = 0) =>
    typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.round(n) : fallback;

  const hallOfFame: HallOfFameEntry[] = Array.isArray(src.hallOfFame)
    ? src.hallOfFame
        .filter((e): e is HallOfFameEntry => Boolean(e && typeof e === 'object' && typeof e.id === 'string'))
        .slice(0, 10)
    : [];

  // Server-assigned reserved/vault handles (e.g. @revolution, @admin) hydrate cleanly when already linked
  const rawUsername =
    typeof src.username === 'string' ? validateUsername(src.username, { allowReserved: true }) : null;
  const accountMode: AccountMode = src.accountMode === 'linked' && rawUsername?.valid ? 'linked' : 'guest';

  return {
    schemaVersion: PROFILE_SCHEMA_VERSION,
    profileId: typeof src.profileId === 'string' && src.profileId.trim() ? src.profileId.slice(0, 24) : base.profileId,
    guestTag: typeof src.guestTag === 'string' && src.guestTag.trim() ? src.guestTag.slice(0, 24) : base.guestTag,
    accountMode,
    authProvider:
      accountMode === 'linked' &&
      (src.authProvider === 'google' || src.authProvider === 'discord' || src.authProvider === 'email')
        ? src.authProvider
        : 'none',
    username: accountMode === 'linked' && rawUsername?.valid ? rawUsername.normalized : null,
    usernameChangedAt:
      typeof src.usernameChangedAt === 'number' && Number.isFinite(src.usernameChangedAt)
        ? src.usernameChangedAt
        : null,
    characterName: typeof src.characterName === 'string' ? sanitizeCharacterName(src.characterName) : base.characterName,
    avatarId,
    titleId,
    frameId,
    nameStyleId,
    bannerId,
    badgeIds,
    entitlements,
    wallet,
    unlockedAchievements,
    career: {
      runsPlayed: safeNum(rawCareer.runsPlayed),
      runsWon: safeNum(rawCareer.runsWon),
      pureIronmanRuns: safeNum(rawCareer.pureIronmanRuns),
      peakNetWorth: safeNum(rawCareer.peakNetWorth),
      peakNetWorthCityId:
        typeof rawCareer.peakNetWorthCityId === 'string' && CITY_MAP[rawCareer.peakNetWorthCityId]
          ? rawCareer.peakNetWorthCityId
          : 'bronx',
      longestDaysSurvived: Math.max(1, safeNum(rawCareer.longestDaysSurvived, 1)),
      highestRank: Math.max(1, Math.min(MAX_RANK, safeNum(rawCareer.highestRank, 1))),
      godfatherWins: safeNum(rawCareer.godfatherWins),
      careerXp: safeNum(rawCareer.careerXp),
      totalDaysPlayed: safeNum(rawCareer.totalDaysPlayed),
    },
    hallOfFame,
    recordedRunSignatures: Array.isArray(src.recordedRunSignatures)
      ? src.recordedRunSignatures.filter((s): s is string => typeof s === 'string').slice(-40)
      : [],
    preferences: {
      autoResumeLastRun: Boolean(src.preferences?.autoResumeLastRun),
      equippedBadges: badgeIds,
      nameStyleId,
      bannerId,
      wallet,
    },
    createdAt: typeof src.createdAt === 'number' && Number.isFinite(src.createdAt) ? src.createdAt : base.createdAt,
    updatedAt: typeof src.updatedAt === 'number' && Number.isFinite(src.updatedAt) ? src.updatedAt : base.updatedAt,
    syncVersion: Math.max(1, safeNum(src.syncVersion, 1)),
  };
}

export function readSavedProfile(): PlayerProfileState {
  if (typeof localStorage === 'undefined') return createDefaultProfile();
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return createDefaultProfile();
    return hydrateProfile(JSON.parse(raw));
  } catch {
    return createDefaultProfile();
  }
}

export function writeSavedProfile(profile: PlayerProfileState): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage quota
  }
}

export function deleteSavedProfile(): PlayerProfileState {
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.removeItem(PROFILE_STORAGE_KEY);
    } catch {
      // ignore storage restriction
    }
  }
  return createDefaultProfile();
}

export function exportProfileJson(profile: PlayerProfileState): string {
  return JSON.stringify(
    {
      format: 'disorder_profile',
      schemaVersion: PROFILE_SCHEMA_VERSION,
      exportedAt: Date.now(),
      profile,
    },
    null,
    2
  );
}

export function importProfileJson(rawText: string): PlayerProfileState | null {
  try {
    const parsed = JSON.parse(rawText) as { format?: string; profile?: unknown } | PlayerProfileState;
    let rawProfile: unknown = null;
    if (parsed && typeof parsed === 'object' && 'format' in parsed && parsed.format === 'disorder_profile') {
      rawProfile = parsed.profile;
    } else if (parsed && typeof parsed === 'object' && 'profileId' in parsed) {
      rawProfile = parsed;
    }
    if (!rawProfile || typeof rawProfile !== 'object') return null;
    // Security Seal: Paid IAP entitlements AND wallet balances/tickets/cosmetic purchases
    // are strictly protected and NEVER imported from unsigned local JSON files.
    const rawRec = rawProfile as Record<string, unknown>;
    const rawPrefs =
      rawRec.preferences && typeof rawRec.preferences === 'object' && !Array.isArray(rawRec.preferences)
        ? { ...(rawRec.preferences as Record<string, unknown>) }
        : {};
    delete rawPrefs.wallet;
    const sanitized = {
      ...rawRec,
      entitlements: [],
      wallet: undefined,
      preferences: rawPrefs,
    };
    return hydrateProfile(sanitized);
  } catch {
    return null;
  }
}

export function getAchievementProgress(
  achId: string,
  state?: GameState,
  academyCompletedCount: number = 0,
  actorId: string = 'player',
  career?: CareerSnapshotForAchievements
): AchievementProgressInfo | null {
  return computeAchievementProgress(achId, state, academyCompletedCount, actorId, career);
}

export function formatBossCardText(profile: PlayerProfileState, lang: 'ar' | 'en'): string {
  const title = TITLE_MAP[profile.titleId] || TITLE_MAP.street_dealer;
  const equippedBadges = (profile.badgeIds || [])
    .map((id) => BADGE_MAP[id])
    .filter((b): b is NonNullable<typeof b> => Boolean(b));
  const lvl = computeCareerLevel(profile.career.careerXp);
  const unlocked = Object.keys(profile.unlockedAchievements).length;
  const winRate =
    profile.career.runsPlayed > 0
      ? Math.round((profile.career.runsWon / profile.career.runsPlayed) * 100)
      : 0;
  if (lang === 'ar') {
    return [
      `♠️ DISORDER — بطاقة الزعيم`,
      `الاسم: ${profile.characterName} (${getDisplayHandle(profile)})`,
      `اللقب: ${title.labelAr} • مستوى المسيرة: Lv.${lvl.level}`,
      ...(equippedBadges.length > 0
        ? [`الشارات: ${equippedBadges.map((b) => b.labelAr).join(' • ')}`]
        : []),
      `أعلى ثروة: ${formatMoney(profile.career.peakNetWorth)} • أعلى رتبة: R${profile.career.highestRank}`,
      `الانتصارات: ${profile.career.runsWon}/${profile.career.runsPlayed} (${winRate}%) • Ironman: ${profile.career.pureIronmanRuns}`,
      `الإنجازات: ${unlocked}/${PROFILE_ACHIEVEMENTS.length}`,
    ].join('\n');
  }
  return [
    `♠️ DISORDER — BOSS CARD`,
    `Boss: ${profile.characterName} (${getDisplayHandle(profile)})`,
    `Title: ${title.labelEn} • Career Lv.${lvl.level}`,
    ...(equippedBadges.length > 0
      ? [`Badges: ${equippedBadges.map((b) => b.labelEn).join(' • ')}`]
      : []),
    `Peak NW: ${formatMoney(profile.career.peakNetWorth)} • Highest Rank: R${profile.career.highestRank}`,
    `Victories: ${profile.career.runsWon}/${profile.career.runsPlayed} (${winRate}%) • Pure Ironman: ${profile.career.pureIronmanRuns}`,
    `Achievements: ${unlocked}/${PROFILE_ACHIEVEMENTS.length}`,
  ].join('\n');
}

/**
 * Pure, idempotent live progress evaluator (safe for React useMemo).
 * - Strict Sandbox Isolation: if sandboxUsed === true, ZERO achievements, career stats, or Hall of Fame entries change.
 * - Pure Ironman Certification: awards `pure_ironman_seal` when winning or surpassing Day 90 with zero Sandbox & zero Rewind.
 */
export function evaluateLiveProfileProgress(
  base: PlayerProfileState,
  state: GameState,
  opts: {
    myActorId?: string;
    sandboxUsed: boolean;
    rewindUsed: boolean;
    academyCompletedCount: number;
    isOnline?: boolean;
    tutorialActive?: boolean;
  }
): PlayerProfileState {
  const actorId = opts.myActorId ?? 'player';
  let changed = false;
  const unlocked = { ...base.unlockedAchievements };
  let career = { ...base.career };
  let hallOfFame = base.hallOfFame;
  let recordedRunSignatures = base.recordedRunSignatures;
  let wallet = normalizeWalletState(base.wallet ?? base.preferences?.wallet);

  const grantAchievement = (achId: string, runDay: number) => {
    if (unlocked[achId]) return;
    const def = PROFILE_ACHIEVEMENTS.find((a) => a.id === achId);
    if (!def) return;
    unlocked[achId] = { unlockedAt: base.updatedAt, runDay };
    career = { ...career, careerXp: career.careerXp + def.xpReward };
    const achCoins =
      def.rarity === 'mythic' ? 80 : def.rarity === 'gold' ? 50 : def.rarity === 'silver' ? 30 : 15;
    wallet = { ...wallet, coins: wallet.coins + achCoins };
    changed = true;
  };

  if (opts.academyCompletedCount >= 5) {
    grantAchievement('academy_graduate', 1);
  }

  if (!opts.sandboxUsed && !opts.isOnline && !opts.tutorialActive && !state.spectatorMode) {
    const nw = Math.round(getNetWorth(state, actorId));
    const rep = getReputationEffects(state, actorId);
    const isGodfather = state.council?.godfatherId === actorId;
    const isPureIronman = !opts.sandboxUsed && !opts.rewindUsed;

    // BL-16 Fix: Evaluate monotonic peak across both live NW and all recorded run snapshots
    // so quiet-day upkeep never causes All-Time Peak NW to drop!
    let bestRunNw = nw;
    let bestRunCityId = state.cityId;
    for (const snap of state.ledger?.dailySnapshots || []) {
      const snapMax = Math.round(Math.max(snap.netWorthStart || 0, snap.netWorth || 0));
      if (snapMax > bestRunNw) {
        bestRunNw = snapMax;
        bestRunCityId = snap.cityId || bestRunCityId;
      }
    }
    if (bestRunNw > career.peakNetWorth) {
      career = { ...career, peakNetWorth: bestRunNw, peakNetWorthCityId: bestRunCityId };
      changed = true;
    }
    if (state.day > career.longestDaysSurvived) {
      career = { ...career, longestDaysSurvived: state.day };
      changed = true;
    }
    if (rep.rank > career.highestRank) {
      career = { ...career, highestRank: rep.rank };
      changed = true;
    }

    if (isGodfather) {
      // Track Godfather election wins even if the player loses the seat before gameOver
      const gfSig = `gf_${state.seed}`;
      if (!recordedRunSignatures.includes(gfSig)) {
        career = { ...career, godfatherWins: career.godfatherWins + 1 };
        recordedRunSignatures = [...recordedRunSignatures, gfSig].slice(-40);
        changed = true;
      }
    }

    if (state.gameOver) {
      const sig = `run_${state.seed}_${state.victory ? 'W' : 'L'}`;
      if (!recordedRunSignatures.includes(sig)) {
        const baseRunXp =
          Math.min(600, state.day * 2) +
          (state.victory ? 300 : 50) +
          (isPureIronman && state.victory ? 250 : 0);
        const baseRunCoins = computeEndOfRunCoins({
          day: state.day,
          victory: Boolean(state.victory),
          difficulty: state.difficulty || 'medium',
          pureIronman: isPureIronman,
        });
        let rewardMult = 1;
        if (wallet.doubleRunTokens > 0) {
          const doubled = consumeDoubleRunToken(wallet, base.updatedAt);
          if (doubled.ok) {
            wallet = doubled.wallet;
            rewardMult = 2;
          }
        }
        const runXp = baseRunXp * rewardMult;
        const runCoins = baseRunCoins * rewardMult;
        const alreadyCountedGf = recordedRunSignatures.includes(`gf_${state.seed}`);
        career = {
          ...career,
          runsPlayed: career.runsPlayed + 1,
          runsWon: career.runsWon + (state.victory ? 1 : 0),
          pureIronmanRuns: career.pureIronmanRuns + (isPureIronman && state.victory ? 1 : 0),
          godfatherWins: career.godfatherWins + (isGodfather && !alreadyCountedGf ? 1 : 0),
          totalDaysPlayed: (career.totalDaysPlayed ?? 0) + Math.max(1, state.day),
          careerXp: career.careerXp + runXp,
        };
        const entry: HallOfFameEntry = {
          id: `hof_${sig}`,
          characterName: base.characterName,
          day: state.day,
          netWorth: nw,
          rank: rep.rank,
          difficulty: state.difficulty || 'medium',
          durationMode: state.durationMode,
          gameMode: state.gameMode || 'tycoon',
          victory: Boolean(state.victory),
          pureIronman: isPureIronman,
          cityId: state.cityId,
          recordedAt: base.updatedAt,
        };
        hallOfFame = [...hallOfFame, entry]
          .sort((a, b) => Number(b.victory) - Number(a.victory) || b.netWorth - a.netWorth || b.day - a.day)
          .slice(0, 10);
        wallet = { ...wallet, coins: wallet.coins + runCoins };
        recordedRunSignatures = [...recordedRunSignatures, sig].slice(-40);
        changed = true;
      }
    }

    // v3.7.0 Single-Pass 100-Achievement Evaluator
    const careerLevel = computeCareerLevel(career.careerXp).level;
    evaluateAllAchievements(
      state,
      actorId,
      career,
      { isPureIronman, careerLevel },
      grantAchievement
    );
  }

  if (!opts.sandboxUsed && Object.keys(unlocked).length >= 75) {
    grantAchievement('sovereign_collector_75', state.day);
  }

  if (!changed) return base;
  return {
    ...base,
    wallet,
    unlockedAchievements: unlocked,
    career,
    hallOfFame,
    recordedRunSignatures,
    preferences: {
      ...base.preferences,
      wallet,
    },
    syncVersion: base.syncVersion + 1,
  };
}

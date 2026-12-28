import { PROFILE_ACHIEVEMENTS } from '../data/achievementsCatalog';
import { isNativeAndroid } from './nativeBridge';
import type { PlayerProfileState } from './profileManager';

export const PLAY_GAMES_PROJECT_ID = '725925902931';

/**
 * Curated 25 flagship DISORDER achievements mapped 1:1 to Google Play Games Services IDs (1,000 pts total).
 */
export const PLAY_GAMES_ACHIEVEMENT_IDS: Readonly<Record<string, string>> = {
  ACH_DEBT_FREE: 'CgkI0_S4pJAVEAIQAQ',
  ACH_FIRST_MILLION: 'CgkI0_S4pJAVEAIQAg',
  ACH_HUNDRED_MILLION: 'CgkI0_S4pJAVEAIQAw',
  ACH_BILLIONAIRE: 'CgkI0_S4pJAVEAIQBA',
  ACH_TRADE_SHARK: 'CgkI0_S4pJAVEAIQBQ',
  ACH_CITY_MONOPOLIST: 'CgkI0_S4pJAVEAIQBg',
  ACH_CONTINENTAL_CARTEL: 'CgkI0_S4pJAVEAIQBw',
  ACH_FIRST_FACILITY: 'CgkI0_S4pJAVEAIQCA',
  ACH_FACTORY_NETWORK: 'CgkI0_S4pJAVEAIQCQ',
  ACH_LAB_PURE_99: 'CgkI0_S4pJAVEAIQCg',
  ACH_FIRST_BLOOD: 'CgkI0_S4pJAVEAIQCw',
  ACH_WAR_MACHINE: 'CgkI0_S4pJAVEAIQDA',
  ACH_RANK_SMUGGLER: 'CgkI0_S4pJAVEAIQDQ',
  ACH_GODFATHER_CHAIR: 'CgkI0_S4pJAVEAIQDg',
  ACH_CARTEL_WAR_VICTOR: 'CgkI0_S4pJAVEAIQDw',
  ACH_GODFATHER_DYNASTY: 'CgkI0_S4pJAVEAIQEA',
  ACH_OFFSHORE_SHIELD: 'CgkI0_S4pJAVEAIQEQ',
  ACH_ABOVE_THE_LAW: 'CgkI0_S4pJAVEAIQEg',
  ACH_ACADEMY_GRADUATE: 'CgkI0_S4pJAVEAIQEw',
  ACH_CAMPAIGN_VICTOR: 'CgkI0_S4pJAVEAIQFA',
  ACH_SERIAL_KINGPIN: 'CgkI0_S4pJAVEAIQFQ',
  ACH_PURE_IRONMAN: 'CgkI0_S4pJAVEAIQFg',
  ACH_LEGENDARY_IRONMAN: 'CgkI0_S4pJAVEAIQFw',
  ACH_SECRET_COMEBACK: 'CgkI0_S4pJAVEAIQGA',
  ACH_SECRET_GHOST_VICTORY: 'CgkI0_S4pJAVEAIQGQ',
};

export const PLAY_GAMES_INCREMENTAL_MAX_STEPS: Readonly<Record<string, number>> = {
  ACH_GODFATHER_DYNASTY: 3,
  ACH_ACADEMY_GRADUATE: 5,
  ACH_SERIAL_KINGPIN: 5,
};

export const PLAY_GAMES_LEADERBOARD_IDS = {
  peakNetWorth: 'CgkI0_S4pJAVEAIQGg',
  careerXp: 'CgkI0_S4pJAVEAIQGw',
  longestSurvival: 'CgkI0_S4pJAVEAIQHA',
  pureIronmanWins: 'CgkI0_S4pJAVEAIQHQ',
  godfatherWins: 'CgkI0_S4pJAVEAIQHg',
} as const;

export type PlayGamesLeaderboardKey = keyof typeof PLAY_GAMES_LEADERBOARD_IDS;

export interface PlayGamesStatus {
  authenticated: boolean;
  displayName?: string;
  playerId?: string;
  error?: string;
}

interface CapacitorPlayGamesPlugin {
  isAuthenticated: () => Promise<{
    ok: boolean;
    authenticated?: boolean;
    displayName?: string;
    playerId?: string;
    error?: string;
  }>;
  signIn: () => Promise<{
    ok: boolean;
    authenticated?: boolean;
    displayName?: string;
    playerId?: string;
    error?: string;
  }>;
  unlockAchievement: (opts: { achievementId: string }) => Promise<{ ok: boolean }>;
  setAchievementSteps: (opts: { achievementId: string; steps: number }) => Promise<{ ok: boolean }>;
  submitScore: (opts: { leaderboardId: string; score: string }) => Promise<{ ok: boolean }>;
  showAchievements: () => Promise<{ ok: boolean; error?: string }>;
  showAllLeaderboards: () => Promise<{ ok: boolean; error?: string }>;
  showLeaderboard: (opts: { leaderboardId: string }) => Promise<{ ok: boolean; error?: string }>;
}

const ACH_ID_TO_PLATFORM_KEY: Readonly<Record<string, string>> = Object.fromEntries(
  PROFILE_ACHIEVEMENTS.map((a) => [a.id, a.platformKey])
);

let cachedPlayGamesPlugin: CapacitorPlayGamesPlugin | null = null;
const syncedUnlockedIds = new Set<string>();
const syncedStepCounts = new Map<string, number>();
const syncedLeaderboardScores = new Map<string, number>();

export function isPlayGamesAvailable(): boolean {
  return isNativeAndroid();
}

/**
 * Always wrap Capacitor's registerPlugin() Proxy inside `{ plugin }` so async Promise
 * assimilation never reads `proxy.then` as a native method call.
 */
async function getNativePlayGamesHandle(): Promise<{ plugin: CapacitorPlayGamesPlugin } | null> {
  if (!isPlayGamesAvailable()) return null;
  if (cachedPlayGamesPlugin) return { plugin: cachedPlayGamesPlugin };
  try {
    const capPlugins = (
      window as unknown as {
        Capacitor?: { Plugins?: { PlayGames?: CapacitorPlayGamesPlugin } };
      }
    ).Capacitor?.Plugins;
    if (capPlugins?.PlayGames && typeof capPlugins.PlayGames.isAuthenticated === 'function') {
      cachedPlayGamesPlugin = capPlugins.PlayGames;
      return { plugin: cachedPlayGamesPlugin };
    }
    const { registerPlugin } = await import('@capacitor/core');
    cachedPlayGamesPlugin = registerPlugin<CapacitorPlayGamesPlugin>('PlayGames');
    return { plugin: cachedPlayGamesPlugin };
  } catch {
    return null;
  }
}

export async function getPlayGamesStatus(): Promise<PlayGamesStatus> {
  const handle = await getNativePlayGamesHandle();
  if (!handle) return { authenticated: false };
  try {
    const res = await handle.plugin.isAuthenticated();
    return {
      authenticated: Boolean(res?.authenticated),
      displayName: typeof res?.displayName === 'string' ? res.displayName : undefined,
      playerId: typeof res?.playerId === 'string' ? res.playerId : undefined,
      error: res?.error,
    };
  } catch {
    return { authenticated: false };
  }
}

export async function connectPlayGames(): Promise<PlayGamesStatus> {
  const handle = await getNativePlayGamesHandle();
  if (!handle) {
    return { authenticated: false, error: 'Google Play Games is available on Android.' };
  }
  try {
    const res = await handle.plugin.signIn();
    return {
      authenticated: Boolean(res?.authenticated),
      displayName: typeof res?.displayName === 'string' ? res.displayName : undefined,
      playerId: typeof res?.playerId === 'string' ? res.playerId : undefined,
      error: res?.error,
    };
  } catch {
    return { authenticated: false, error: 'Could not connect to Google Play Games.' };
  }
}

export async function initPlayGamesSession(): Promise<boolean> {
  const status = await getPlayGamesStatus();
  return status.authenticated;
}

export async function signInPlayGames(): Promise<boolean> {
  const status = await connectPlayGames();
  return status.authenticated;
}

/**
 * Background one-way sync from DISORDER's persistent Boss Profile to Google Play Games Services v2.
 * - Strictly deduplicated in memory so repeated React effects never spam native calls.
 * - Never triggers interactive sign-in popups mid-gameplay (silent when unauthenticated).
 */
export async function syncPlayGamesProgress(
  profile: PlayerProfileState,
  academyCompletedCount: number = 0
): Promise<void> {
  const handle = await getNativePlayGamesHandle();
  if (!handle) return;

  try {
    const auth = await handle.plugin.isAuthenticated();
    if (!auth?.authenticated) return;

    // 1) Sync incremental achievements via idempotent setSteps()
    const incrementalProgress: Array<[string, number]> = [
      ['ACH_GODFATHER_DYNASTY', Math.max(0, Math.floor(profile.career.godfatherWins || 0))],
      ['ACH_ACADEMY_GRADUATE', Math.max(0, Math.floor(academyCompletedCount || 0))],
      ['ACH_SERIAL_KINGPIN', Math.max(0, Math.floor(profile.career.runsWon || 0))],
    ];
    for (const [platformKey, rawSteps] of incrementalProgress) {
      const gpgId = PLAY_GAMES_ACHIEVEMENT_IDS[platformKey];
      const maxSteps = PLAY_GAMES_INCREMENTAL_MAX_STEPS[platformKey] ?? 1;
      const clampedSteps = Math.min(maxSteps, rawSteps);
      if (!gpgId || clampedSteps <= 0) continue;
      const prevSteps = syncedStepCounts.get(gpgId) ?? 0;
      if (clampedSteps > prevSteps) {
        const res = await handle.plugin.setAchievementSteps({
          achievementId: gpgId,
          steps: clampedSteps,
        });
        if (res?.ok) {
          syncedStepCounts.set(gpgId, clampedSteps);
          if (clampedSteps >= maxSteps) {
            syncedUnlockedIds.add(gpgId);
          }
        }
      }
    }

    // 2) Sync unlocked standard & secret achievements (and ensure unlocked incrementals reach maxSteps)
    for (const achId of Object.keys(profile.unlockedAchievements || {})) {
      const platformKey = ACH_ID_TO_PLATFORM_KEY[achId];
      if (!platformKey) continue;
      const gpgId = PLAY_GAMES_ACHIEVEMENT_IDS[platformKey];
      if (!gpgId || syncedUnlockedIds.has(gpgId)) continue;

      const maxSteps = PLAY_GAMES_INCREMENTAL_MAX_STEPS[platformKey];
      if (typeof maxSteps === 'number') {
        const res = await handle.plugin.setAchievementSteps({
          achievementId: gpgId,
          steps: maxSteps,
        });
        if (res?.ok) {
          syncedStepCounts.set(gpgId, maxSteps);
          syncedUnlockedIds.add(gpgId);
        }
      } else {
        const res = await handle.plugin.unlockAchievement({ achievementId: gpgId });
        if (res?.ok) {
          syncedUnlockedIds.add(gpgId);
        }
      }
    }

    // 3) Sync the 5 Career Leaderboards (stringified integers prevent 32-bit truncation on $1B+ Net Worth)
    const leaderboardValues: Array<[string, number, number]> = [
      [PLAY_GAMES_LEADERBOARD_IDS.peakNetWorth, Math.floor(profile.career.peakNetWorth || 0), 1],
      [PLAY_GAMES_LEADERBOARD_IDS.careerXp, Math.floor(profile.career.careerXp || 0), 1],
      [PLAY_GAMES_LEADERBOARD_IDS.longestSurvival, Math.floor(profile.career.longestDaysSurvived || 0), 1],
      [PLAY_GAMES_LEADERBOARD_IDS.pureIronmanWins, Math.floor(profile.career.pureIronmanRuns || 0), 1],
      [PLAY_GAMES_LEADERBOARD_IDS.godfatherWins, Math.floor(profile.career.godfatherWins || 0), 1],
    ];
    for (const [lbId, rawScore, minThreshold] of leaderboardValues) {
      if (!Number.isFinite(rawScore) || rawScore < minThreshold) continue;
      const prev = syncedLeaderboardScores.get(lbId) ?? -1;
      if (rawScore > prev) {
        const res = await handle.plugin.submitScore({
          leaderboardId: lbId,
          score: String(rawScore),
        });
        if (res?.ok) {
          syncedLeaderboardScores.set(lbId, rawScore);
        }
      }
    }
  } catch {
    // Never interrupt gameplay on Play Games background sync errors
  }
}

export async function openPlayGamesAchievements(): Promise<{ ok: boolean; error?: string }> {
  const handle = await getNativePlayGamesHandle();
  if (!handle) {
    return { ok: false, error: 'Google Play Games is available on Android.' };
  }
  try {
    return await handle.plugin.showAchievements();
  } catch {
    return { ok: false, error: 'Could not open Google Play Achievements.' };
  }
}

export async function openPlayGamesLeaderboards(
  key?: PlayGamesLeaderboardKey
): Promise<{ ok: boolean; error?: string }> {
  const handle = await getNativePlayGamesHandle();
  if (!handle) {
    return { ok: false, error: 'Google Play Games is available on Android.' };
  }
  try {
    if (key) {
      return await handle.plugin.showLeaderboard({
        leaderboardId: PLAY_GAMES_LEADERBOARD_IDS[key],
      });
    }
    return await handle.plugin.showAllLeaderboards();
  } catch {
    return { ok: false, error: 'Could not open Google Play Leaderboards.' };
  }
}

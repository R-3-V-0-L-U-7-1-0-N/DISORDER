import { CITIES, CITY_MAP } from '../data/cities';
import { COMMODITIES, COMMODITY_MAP } from '../data/commodities';
import { clamp, safeFinite, safeNonNeg, safeNonNegInt } from './mathGuards';
import {
  CouncilRival,
  DifficultyLevel,
  GameState,
  RivalArchetype,
  SyndicateActor,
} from './types';

export type DonAiTier = 'reactive' | 'competitive' | 'tactical' | 'ruthless';

export interface DonAiDifficultyProfile {
  tier: DonAiTier;
  /** Multiplies active trade profits (Medium = 1.0x baseline, Hard = 1.32x, Legendary = 1.65x) */
  activeTradeGrowthMult: number;
  /** Upper clamp on passive market-maker growth multiplier (Legendary reaches full 2.0x) */
  passiveMultCap: number;
  /** Multiplier on sqrt(netWorth) firepower target */
  fpScaleMult: number;
  /** Maximum organic firepower ceiling for a Commission Don */
  fpCap: number;
  /** Base daily firepower training/recruitment speed */
  fpDailyGrowth: number;
  /** Elastic Catch-Up arms-race ratio vs player firepower (0 on Easy -> 0.62 on Legendary) */
  elasticCatchupRatio: number;
  /** Maximum active production facilities a Don can build organically */
  maxFacilities: number;
  /** Probability a hostile Don intentionally snipes the player's city/commodity */
  snipeChance: number;
  /** Daily probability an outgunned hostile Ghost/Snitch executes asymmetric dirty war */
  dirtyWarChance: number;
  /** Daily probability a hostile AI Godfather issues a strategic Council decree */
  aiDecreeChance: number;
  /** Election vote-concentration multiplier behind the single Coalition Champion */
  coalitionBoost: number;
  /** Extra retaliation/ultimatum aggression when player shows vulnerability */
  opportunisticBonus: number;
  /** Daily probability a wealthy free Don sponsors a Rising Crew (AI-vs-AI world) */
  sponsorRisingChance: number;
  /** Ratio of player firepower required before a hostile Don dares to issue an Ultimatum */
  ultimatumPlayerFpRatio: number;
}

export const DON_AI_CONFIG: Record<DifficultyLevel, DonAiDifficultyProfile> = {
  easy: {
    tier: 'reactive',
    activeTradeGrowthMult: 0.78,
    passiveMultCap: 1.0,
    fpScaleMult: 0.62,
    fpCap: 2_200,
    fpDailyGrowth: 5,
    elasticCatchupRatio: 0,
    maxFacilities: 2,
    snipeChance: 0.08,
    dirtyWarChance: 0.04,
    aiDecreeChance: 0.06,
    coalitionBoost: 1.0,
    opportunisticBonus: 0,
    sponsorRisingChance: 0,
    ultimatumPlayerFpRatio: 1.05,
  },
  medium: {
    tier: 'competitive',
    activeTradeGrowthMult: 1.0,
    passiveMultCap: 1.35,
    fpScaleMult: 0.78,
    fpCap: 4_500,
    fpDailyGrowth: 10,
    elasticCatchupRatio: 0.24,
    maxFacilities: 3,
    snipeChance: 0.24,
    dirtyWarChance: 0.08,
    aiDecreeChance: 0.1,
    coalitionBoost: 1.75,
    opportunisticBonus: 0.08,
    sponsorRisingChance: 0.04,
    ultimatumPlayerFpRatio: 0.95,
  },
  hard: {
    tier: 'tactical',
    activeTradeGrowthMult: 1.32,
    passiveMultCap: 1.65,
    fpScaleMult: 1.08,
    fpCap: 8_500,
    fpDailyGrowth: 20,
    elasticCatchupRatio: 0.44,
    maxFacilities: 4,
    snipeChance: 0.44,
    dirtyWarChance: 0.16,
    aiDecreeChance: 0.16,
    coalitionBoost: 3.2,
    opportunisticBonus: 0.18,
    sponsorRisingChance: 0.1,
    ultimatumPlayerFpRatio: 0.85,
  },
  legendary: {
    tier: 'ruthless',
    activeTradeGrowthMult: 1.65,
    passiveMultCap: 2.0,
    fpScaleMult: 1.38,
    fpCap: 14_000,
    fpDailyGrowth: 34,
    elasticCatchupRatio: 0.62,
    maxFacilities: 4,
    snipeChance: 0.62,
    dirtyWarChance: 0.24,
    aiDecreeChance: 0.24,
    coalitionBoost: 4.8,
    opportunisticBonus: 0.28,
    sponsorRisingChance: 0.18,
    ultimatumPlayerFpRatio: 0.78,
  },
};

export function getDonAiProfile(difficulty?: DifficultyLevel): DonAiDifficultyProfile {
  return DON_AI_CONFIG[difficulty || 'medium'] ?? DON_AI_CONFIG.medium;
}

/**
 * Computes a Commission Don's dynamic target firepower, blending wealth scaling with
 * difficulty-tiered Elastic Catch-Up arms racing so late-game Dons never freeze behind a heavily armed player.
 */
export function computeDonTargetFirepower(
  donNetWorth: number,
  playerTotalFp: number,
  day: number,
  difficulty?: DifficultyLevel,
  archetype?: RivalArchetype
): number {
  const prof = getDonAiProfile(difficulty);
  const archMult =
    archetype === 'enforcer'
      ? 1.18
      : archetype === 'whale' || archetype === 'shark'
      ? 1.06
      : archetype === 'ghost' || archetype === 'snitch'
      ? 0.9
      : 1.0;

  const wealthTarget = Math.round(Math.sqrt(safeNonNeg(donNetWorth)) * prof.fpScaleMult * archMult);

  let catchupTarget = 0;
  if (prof.elasticCatchupRatio > 0 && day >= 14 && playerTotalFp >= 450) {
    const dayRamp = clamp((day - 14) / 45, 0.25, 1.0);
    const wealthFundingCap = Math.max(250, Math.round(Math.sqrt(safeNonNeg(donNetWorth)) * 2.4));
    catchupTarget = Math.min(
      wealthFundingCap,
      Math.round(playerTotalFp * prof.elasticCatchupRatio * dayRamp * archMult)
    );
  }

  return clamp(Math.max(80, wealthTarget, catchupTarget), 80, prof.fpCap);
}

/**
 * Utility AI market move selector:
 * - Hostile Dons (especially Whales/Sharks) evaluate player cargo & city presence and intentionally
 *   counter-dump (snipe) to crush player margins.
 * - Otherwise, Dons evaluate thirst & saturation across unlocked cities rather than rolling blindly.
 */
export function pickStrategicMarketMove(params: {
  rival: CouncilRival;
  state: GameState;
  rivalNw: number;
  r1: number;
  r2: number;
  r3: number;
  saturation: GameState['saturation'];
  thirst: Record<string, Record<string, number>>;
}): {
  cityId: string;
  commodityId: string;
  isDumping: boolean;
  isTargetedSnipe: boolean;
} {
  const { rival, state, rivalNw, r1, r2, r3, saturation, thirst } = params;
  const prof = getDonAiProfile(state.difficulty);
  const unlocked = CITIES.filter((ct) => ct.unlockMinNetWorth <= Math.max(rivalNw, 30_000));
  const poolCities = unlocked.length > 0 ? unlocked : [CITIES[0]];
  const specs = rival.specialtyCommodities || [];

  const isHostile = safeFinite(rival.relation, 0) <= -20;
  const snipeArchMult =
    rival.archetype === 'whale' || rival.archetype === 'shark' ? 1.25 : 1.0;
  const effectiveSnipeProb = Math.min(0.8, prof.snipeChance * snipeArchMult);

  const NYC_LOCAL_CLUSTER = new Set(['bronx', 'manhattan', 'local_docks']);
  const sharesLocalIntel =
    rival.cityId === state.cityId ||
    rival.homeCityId === state.cityId ||
    (NYC_LOCAL_CLUSTER.has(rival.cityId) && NYC_LOCAL_CLUSTER.has(state.cityId)) ||
    (state.warfare?.activeWars || []).some(
      (w) =>
        w.expiresDay >= state.day &&
        ((w.actorA === rival.id && w.actorB === 'player') ||
          (w.actorB === rival.id && w.actorA === 'player'))
    );

  if (isHostile && sharesLocalIntel && r2 < effectiveSnipeProb) {
    const playerCityUnlocked = poolCities.find((ct) => ct.id === state.cityId);
    if (playerCityUnlocked) {
      let topPlayerComm: string | null = null;
      let topQty = 0;
      for (const [cid, inv] of Object.entries(state.inventory || {})) {
        const qty = safeNonNeg(inv?.qty);
        if (qty > topQty && COMMODITY_MAP[cid]) {
          topQty = qty;
          topPlayerComm = cid;
        }
      }
      if (topPlayerComm && topQty >= 5) {
        return {
          cityId: playerCityUnlocked.id,
          commodityId: topPlayerComm,
          isDumping: true,
          isTargetedSnipe: true,
        };
      }
    }
  }

  const sampleCount = prof.tier === 'reactive' ? 1 : prof.tier === 'competitive' ? 2 : 3;
  let bestCity = poolCities[Math.floor(r2 * poolCities.length)] || CITIES[0];
  let bestComm =
    specs.length > 0 && r1 < 0.35
      ? COMMODITIES.find((cm) => cm.id === specs[Math.floor(r3 * specs.length)]) ||
        COMMODITIES[Math.floor(r3 * COMMODITIES.length)]
      : COMMODITIES[Math.floor(r3 * COMMODITIES.length)];
  let bestDump = r3 > 0.48;
  let bestScore = -999;

  for (let i = 0; i < sampleCount; i++) {
    const cIdx = Math.floor(((r2 + i * 0.31) % 1) * poolCities.length);
    const candCity = poolCities[cIdx] || poolCities[0];
    const useSpec = specs.length > 0 && (i === 0 || r1 < 0.45);
    const candCommId = useSpec
      ? specs[Math.floor(((r3 + i * 0.37) % 1) * specs.length)]
      : COMMODITIES[Math.floor(((r3 + i * 0.29) % 1) * COMMODITIES.length)].id;
    const candComm = COMMODITY_MAP[candCommId] || COMMODITIES[0];

    const sat = safeFinite(saturation[candCity.id]?.[candComm.id], 0);
    const th = safeFinite(thirst[candCity.id]?.[candComm.id], 0);
    const activeCityEv = (state.mapEvents || []).find(
      (ev) => ev.cityId === candCity.id && ev.expiresDay > state.day
    );
    const hasCrackdown = activeCityEv?.kind === 'dea_crackdown';
    const isBoomTarget =
      activeCityEv?.kind === 'festival_boom' &&
      (!activeCityEv.commodities || activeCityEv.commodities.includes(candComm.id));
    const isSurplusOrigin =
      activeCityEv?.kind === 'port_surplus' &&
      (!activeCityEv.commodities || activeCityEv.commodities.includes(candComm.id));
    const smartDump = isBoomTarget
      ? true
      : isSurplusOrigin
      ? false
      : sat > 0.2
      ? false
      : th >= 10 || r3 > 0.48;
    let util = smartDump ? th * 1.4 - sat * 45 : -th * 0.8 + sat * 30 + 12;
    if (isBoomTarget) util += 28;
    if (isSurplusOrigin) util += 22;
    if (specs.includes(candComm.id)) util += 14;
    if (hasCrackdown && prof.tier !== 'reactive') util -= 40;

    if (util > bestScore) {
      bestScore = util;
      bestCity = candCity;
      bestComm = candComm;
      bestDump = smartDump;
    }
  }

  return {
    cityId: bestCity.id,
    commodityId: bestComm.id,
    isDumping: bestDump,
    isTargetedSnipe: false,
  };
}

/**
 * Selects the single strongest non-human Don candidate for hostile Dons to rally behind
 * during Godfather Elections (prevents vote-splitting on Hard/Legendary).
 */
export function selectCoalitionChampion(
  candidates: readonly { id: string; isHuman: boolean; score: number }[]
): string | null {
  let bestId: string | null = null;
  let bestScore = -1;
  for (const c of candidates) {
    if (c.isHuman) continue;
    if (c.score > bestScore) {
      bestScore = c.score;
      bestId = c.id;
    }
  }
  return bestId;
}

export type AiGodfatherStrategicDecree =
  | 'council_sanction'
  | 'fbi_tipoff_player'
  | 'pax_mafiosa'
  | 'market_embargo';

/**
 * Evaluates the highest-utility hostile decree for an AI Godfather against the player.
 */
export function evaluateAiGodfatherDecreeChoice(params: {
  state: GameState;
  gfRival: CouncilRival;
  gfActor?: SyndicateActor;
  playerFp: number;
  playerUnderworldScore: number;
  isDomination: boolean;
  isAtWarWithGf: boolean;
  playerAlreadySanctioned: boolean;
  paxAlreadyActive: boolean;
}): {
  kind: AiGodfatherStrategicDecree;
  cityId: string;
  commodityId: string;
} {
  const {
    state,
    gfRival,
    gfActor,
    playerFp,
    playerUnderworldScore,
    isDomination,
    isAtWarWithGf,
    playerAlreadySanctioned,
    paxAlreadyActive,
  } = params;
  const prof = getDonAiProfile(state.difficulty);
  const gfFp = safeNonNeg(gfActor?.firepower, 150);
  const playerHeat = safeNonNeg(state.heat);

  let targetCommId = gfRival.specialtyCommodities?.[0] || 'cocaine';
  let maxQty = 0;
  for (const [cid, inv] of Object.entries(state.inventory || {})) {
    const q = safeNonNeg(inv?.qty);
    if (q > maxQty && COMMODITY_MAP[cid]) {
      maxQty = q;
      targetCommId = cid;
    }
  }
  const targetCityId = CITY_MAP[state.cityId] ? state.cityId : 'bronx';

  if (
    isDomination &&
    !paxAlreadyActive &&
    isAtWarWithGf &&
    gfFp < playerFp * 0.78 &&
    prof.tier !== 'reactive'
  ) {
    return { kind: 'pax_mafiosa', cityId: targetCityId, commodityId: targetCommId };
  }

  if (
    (prof.tier === 'tactical' || prof.tier === 'ruthless') &&
    playerHeat >= 45 &&
    gfRival.relation <= -45 &&
    (gfRival.archetype === 'snitch' || gfRival.archetype === 'ghost' || gfRival.relation <= -65)
  ) {
    return { kind: 'fbi_tipoff_player', cityId: targetCityId, commodityId: targetCommId };
  }

  if (
    isDomination &&
    !playerAlreadySanctioned &&
    prof.tier !== 'reactive' &&
    (playerUnderworldScore <= -200 || gfRival.relation <= -60)
  ) {
    return { kind: 'council_sanction', cityId: targetCityId, commodityId: targetCommId };
  }

  return { kind: 'market_embargo', cityId: targetCityId, commodityId: targetCommId };
}

/**
 * Quantifies player vulnerability (0.0 -> 1.0) so tactical/ruthless Dons exploit
 * high Heat, aftermath weakness, or lightly guarded facilities.
 */
export function evaluateOpportunisticWeaknessScore(state: GameState): number {
  let score = 0;
  const heat = safeNonNeg(state.heat);
  if (heat >= 70) score += 0.45;
  else if (heat >= 50) score += 0.22;

  if (safeNonNegInt(state.wanted?.aftermathDaysLeft) > 0) {
    score += 0.3;
  }
  const activeAssets = (state.assets || []).filter((a) => !a.mothballed && a.sealedDaysLeft <= 0);
  if (activeAssets.some((a) => safeNonNegInt(a.garrison) <= 1)) {
    score += 0.25;
  }
  return clamp(score, 0, 1);
}

/**
 * Classifies each Don's live strategic posture for UI transparency & AI behavior.
 */
export function deriveDonStrategyTag(
  don: Pick<SyndicateActor, 'archetype' | 'relation' | 'firepower'>,
  playerFp: number,
  isAtWarWithPlayer: boolean
): 'economic' | 'militarist' | 'coalition' | 'shadow' {
  if (isAtWarWithPlayer || (don.archetype === 'enforcer' && don.relation <= -20)) {
    return 'militarist';
  }
  if (
    (don.archetype === 'snitch' || don.archetype === 'ghost') &&
    don.relation <= -20 &&
    don.firepower < playerFp * 0.9
  ) {
    return 'shadow';
  }
  if (don.relation <= -30) {
    return 'coalition';
  }
  return 'economic';
}

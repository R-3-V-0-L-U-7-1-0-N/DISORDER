import { ASSET_BLUEPRINT_MAP } from '../data/assets';
import { CITIES, CITY_MAP } from '../data/cities';
import { COMMODITY_MAP, getCommodityCityPriceMult } from '../data/commodities';
import {
  computeDonTargetFirepower,
  deriveDonStrategyTag,
  getDonAiProfile,
} from './donStrategyAI';
import { DIFFICULTY_MARKET_MAKER_MULT, getAssetPhysicsKind, getPrecursorsPerBatch } from './economy';
import { getModeConfig } from '../data/modes';
import {
  ARCHETYPE_DEFAULT_BLUEPRINT,
  DON_MEMBERSHIP_REQUIREMENTS,
  RESERVE_SYNDICATES,
  ReserveSyndicateSpec,
  SPONSORSHIP_CONFIG,
} from '../data/syndicates';
import {
  getParamilitaryCouncilInfluence,
  normalizeGangState,
} from '../data/upgrades';
import { getActiveFirepower } from './combat';
import { computeTotalSyndicateFirepower } from './localForce';
import { isLayingLow } from './heatOps';
import { recordLedger } from './ledger';
import { computeElasticProgressiveValue, computeElasticWealthCost } from './elasticEconomics';
import { applyTradeSaturation, getNetWorth } from './market';
import { safeNonNeg, withDonTitleAr, withDonTitleEn } from './mathGuards';
import { estimatePerceivedPlayerFirepower } from './treatyQueries';
import { nextRand } from './prng';
import { awardReputation, getReputationEffects } from './reputation';
import {
  AssetTypeId,
  CommissionPetition,
  CouncilRival,
  DifficultyLevel,
  FallenSyndicate,
  GameState,
  PagerMessage,
  ProductionAsset,
  PublicActorSummary,
  SyndicateActor,
  SyndicateWorldState,
} from './types';
import { normalizeUnderworldRepState, shiftUnderworldRep } from './underworld';

/** Strict majority formula: >50% required (e.g. 5->3, 6->4, 7->4, 8->5) */
export function getRequiredMajorityVotes(totalVoters: number): number {
  const safe = Math.max(1, Math.floor(totalVoters));
  return Math.floor(safe / 2) + 1;
}

export interface DonRequirementCheck {
  eligible: boolean;
  meetsNetWorth: boolean;
  meetsFirepower: boolean;
  meetsAssets: boolean;
  meetsDays: boolean;
  daysActive: number;
  activeAssetsCount: number;
}

export function checkDonRequirements(
  crew: SyndicateActor,
  currentDay: number
): DonRequirementCheck {
  const daysActive = Math.max(0, currentDay - (crew.foundedDay || 1));
  const activeAssetsCount = (crew.assets || []).filter((a) => a.sealedDaysLeft <= 0).length;
  const meetsNetWorth = crew.netWorth >= DON_MEMBERSHIP_REQUIREMENTS.minNetWorth;
  const meetsFirepower = crew.firepower >= DON_MEMBERSHIP_REQUIREMENTS.minFirepower;
  const meetsAssets = activeAssetsCount >= DON_MEMBERSHIP_REQUIREMENTS.minAssets;
  const meetsDays = daysActive >= DON_MEMBERSHIP_REQUIREMENTS.minSurvivalDays;
  return {
    eligible: meetsNetWorth && meetsFirepower && meetsAssets && meetsDays,
    meetsNetWorth,
    meetsFirepower,
    meetsAssets,
    meetsDays,
    daysActive,
    activeAssetsCount,
  };
}

export function isCommissionGraceActive(
  actor: Pick<SyndicateActor, 'commissionGraceUntilDay'> | undefined,
  currentDay: number
): boolean {
  if (!actor || !actor.commissionGraceUntilDay) return false;
  return currentDay < actor.commissionGraceUntilDay;
}

function makeStarterFacility(
  ownerId: string,
  typeId: AssetTypeId,
  preferredCityId: string,
  tier: number,
  day: number,
  seq: number
): ProductionAsset {
  const bp = ASSET_BLUEPRINT_MAP[typeId] || ASSET_BLUEPRINT_MAP.cannabis_estate;
  const cityId =
    bp.agricultural && !bp.idealCities.includes(preferredCityId)
      ? bp.idealCities[0]
      : CITY_MAP[preferredCityId]
      ? preferredCityId
      : bp.idealCities[0];
  return {
    id: `wasset-${ownerId}-${typeId}-${day}-${seq}`,
    typeId: bp.id,
    cityId,
    commodityId: bp.defaultCommodityId,
    tier: Math.max(1, Math.min(4, tier)),
    method: 'standard',
    methodCooldownUntil: day,
    inputContract: 'standard',
    cycleProgress: 0,
    retoolDaysLeft: 0,
    storedQty: Math.round(bp.baseBatchOutput * 0.4),
    storedAvgCost: Math.max(10, Math.round((COMMODITY_MAP[bp.defaultCommodityId]?.basePrice ?? 100) * 0.35)),
    storedPurity: tier >= 2 ? 1.12 : 1.0,
    assetHeat: 10,
    garrison: Math.max(1, tier),
    mothballed: false,
    sealedDaysLeft: 0,
    investedCapEx: bp.baseCapEx,
    ownerId,
  };
}

function buildDonActorFromRival(
  r: CouncilRival,
  difficulty: DifficultyLevel,
  idx: number
): SyndicateActor {
  const diffMult =
    difficulty === 'easy' ? 0.85 : difficulty === 'hard' ? 1.25 : difficulty === 'legendary' ? 1.45 : 1.0;
  const blueprint = ARCHETYPE_DEFAULT_BLUEPRINT[r.archetype] || 'cannabis_estate';
  const home = r.homeCityId && CITY_MAP[r.homeCityId] ? r.homeCityId : r.cityId;
  const starterAsset = makeStarterFacility(r.id, blueprint, home, 1, 1, idx + 1);
  const baseEnforcers =
    r.archetype === 'enforcer' ? 8 : r.archetype === 'whale' || r.archetype === 'shark' ? 6 : 4;
  const enforcers = Math.max(2, Math.round(baseEnforcers * diffMult));
  const firepower = Math.round(enforcers * 32 * diffMult);
  const uwScore =
    r.archetype === 'snitch' || r.archetype === 'enforcer'
      ? -180
      : r.archetype === 'ghost' || r.archetype === 'whale'
      ? 220
      : 60;

  return {
    id: r.id,
    nameAr: r.nameAr,
    nameEn: r.nameEn,
    roleAr: r.roleAr,
    roleEn: r.roleEn,
    archetype: r.archetype,
    tier: 'don',
    isHuman: false,
    cityId: r.cityId,
    homeCityId: home,
    specialtyCommodities: [...(r.specialtyCommodities || [])],
    cash: Math.max(5_000, Math.round(r.netWorth * 0.7)),
    netWorth: Math.max(1_000, Math.round(r.netWorth)),
    firepower,
    enforcers,
    loyalty: 78,
    underworldScore: uwScore,
    influence: r.influence,
    relation: r.relation,
    bribedForElection: r.bribedForElection,
    disruptedDaysLeft: r.disruptedDaysLeft ?? 0,
    assets: [starterAsset],
    bankruptDays: 0,
    foundedDay: 1,
    joinedCommissionDay: 1,
    sponsorId: null,
    lastActionAr: r.lastActionAr,
    lastActionEn: r.lastActionEn,
  };
}

function buildRisingCrewFromSpec(
  spec: ReserveSyndicateSpec,
  day: number,
  difficulty: DifficultyLevel
): SyndicateActor {
  const diffMult =
    difficulty === 'easy' ? 0.9 : difficulty === 'hard' ? 1.15 : difficulty === 'legendary' ? 1.25 : 1.0;
  // v4.1.0: Start Rising Crews below seated Commission Dons so street crews climb organically
  const cash = Math.round(spec.startCash * 0.55 * diffMult);
  return {
    id: spec.id,
    nameAr: spec.nameAr,
    nameEn: spec.nameEn,
    roleAr: spec.roleAr,
    roleEn: spec.roleEn,
    archetype: spec.archetype,
    tier: 'rising',
    isHuman: false,
    cityId: spec.homeCityId,
    homeCityId: spec.homeCityId,
    specialtyCommodities: [...spec.specialtyCommodities],
    cash,
    netWorth: cash,
    firepower: Math.round(spec.startFirepower * diffMult),
    enforcers: spec.startEnforcers,
    loyalty: 75,
    underworldScore: spec.startUnderworldScore,
    influence: 8,
    relation: 0,
    bribedForElection: false,
    disruptedDaysLeft: 0,
    assets: [],
    bankruptDays: 0,
    foundedDay: day,
    sponsorId: null,
    sponsorLoyalty: 0,
    ambition: 15,
    tributeRate: 0.12,
    nextPetitionDay: day + DON_MEMBERSHIP_REQUIREMENTS.minSurvivalDays,
    lastActionAr: spec.introAr,
    lastActionEn: spec.introEn,
  };
}

export function createInitialSyndicateWorld(
  rivals: CouncilRival[],
  difficulty: DifficultyLevel = 'medium',
  seed: number = 1337
): SyndicateWorldState {
  const dons: Record<string, SyndicateActor> = {};
  rivals.forEach((r, idx) => {
    dons[r.id] = buildDonActorFromRival(r, difficulty, idx);
  });

  // Deterministic Seeded Fisher-Yates Shuffle so every New Game draws a fresh trio from 14 Noir Rising Crews!
  const pool = [...RESERVE_SYNDICATES];
  let rng = ((Math.floor(seed) ^ 0x5bd1e995) >>> 0) || 1337;
  for (let i = pool.length - 1; i > 0; i--) {
    const step = nextRand(rng);
    rng = step.nextState;
    const j = Math.floor(step.value * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }

  const risingCrews: Record<string, SyndicateActor> = {};
  const usedReserveIds: string[] = [];
  for (const spec of pool.slice(0, 3)) {
    risingCrews[spec.id] = buildRisingCrewFromSpec(spec, 1, difficulty);
    usedReserveIds.push(spec.id);
  }

  return {
    dons,
    risingCrews,
    fallenSyndicates: [],
    pendingPetition: null,
    usedReserveIds,
  };
}

function sanitizeActor(raw: Partial<SyndicateActor>, fallbackTier: 'don' | 'rising'): SyndicateActor | null {
  if (!raw || typeof raw.id !== 'string' || !raw.id.trim()) return null;
  const num = (v: unknown, fb: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fb);
  const cityId = typeof raw.cityId === 'string' && CITY_MAP[raw.cityId] ? raw.cityId : 'bronx';
  const homeCityId =
    typeof raw.homeCityId === 'string' && CITY_MAP[raw.homeCityId] ? raw.homeCityId : cityId;
  const cleanAssets: ProductionAsset[] = Array.isArray(raw.assets)
    ? raw.assets
        .filter((a) => a && typeof a.id === 'string' && ASSET_BLUEPRINT_MAP[a.typeId] && CITY_MAP[a.cityId])
        .map((a) => ({
          ...a,
          storedQty: Math.max(0, Math.floor(num(a.storedQty, 0))),
          garrison: Math.max(0, Math.floor(num(a.garrison, 0))),
          assetHeat: Math.max(0, Math.min(100, num(a.assetHeat, 10))),
          ownerId: raw.id!.slice(0, 80),
        }))
    : [];

  return {
    id: raw.id.slice(0, 80),
    nameAr: typeof raw.nameAr === 'string' && raw.nameAr.trim() ? raw.nameAr : raw.id,
    nameEn: typeof raw.nameEn === 'string' && raw.nameEn.trim() ? raw.nameEn : raw.id,
    roleAr: typeof raw.roleAr === 'string' ? raw.roleAr : '',
    roleEn: typeof raw.roleEn === 'string' ? raw.roleEn : '',
    archetype: raw.archetype || 'smuggler',
    tier: raw.tier === 'don' || raw.tier === 'rising' ? raw.tier : fallbackTier,
    isHuman: Boolean(raw.isHuman),
    cityId,
    homeCityId,
    specialtyCommodities: Array.isArray(raw.specialtyCommodities)
      ? raw.specialtyCommodities.filter((c) => typeof c === 'string' && Boolean(COMMODITY_MAP[c]))
      : [],
    cash: Math.max(0, Math.round(num(raw.cash, 10_000))),
    netWorth: Math.max(0, Math.round(num(raw.netWorth, 15_000))),
    firepower: Math.max(0, Math.round(num(raw.firepower, 50))),
    enforcers: Math.max(0, Math.floor(num(raw.enforcers, 2))),
    loyalty: Math.max(0, Math.min(100, Math.round(num(raw.loyalty, 75)))),
    underworldScore: Math.max(-1500, Math.min(1500, Math.round(num(raw.underworldScore, 0)))),
    influence: Math.max(0, Math.round(num(raw.influence, 10))),
    relation: Math.max(-100, Math.min(100, Math.round(num(raw.relation, 0)))),
    bribedForElection: Boolean(raw.bribedForElection),
    disruptedDaysLeft: Math.max(0, Math.floor(num(raw.disruptedDaysLeft, 0))),
    assets: cleanAssets,
    bankruptDays: Math.max(0, Math.floor(num(raw.bankruptDays, 0))),
    foundedDay: Math.max(1, Math.floor(num(raw.foundedDay, 1))),
    joinedCommissionDay:
      raw.joinedCommissionDay !== undefined ? Math.max(1, Math.floor(num(raw.joinedCommissionDay, 1))) : undefined,
    commissionGraceUntilDay:
      raw.commissionGraceUntilDay !== undefined
        ? Math.max(1, Math.floor(num(raw.commissionGraceUntilDay, 1)))
        : undefined,
    sponsorId: typeof raw.sponsorId === 'string' && raw.sponsorId.trim() ? raw.sponsorId : null,
    sponsorLoyalty:
      raw.sponsorLoyalty !== undefined ? Math.max(0, Math.min(100, Math.round(num(raw.sponsorLoyalty, 70)))) : undefined,
    ambition:
      raw.ambition !== undefined ? Math.max(0, Math.min(100, Math.round(num(raw.ambition, 20)))) : undefined,
    tributeRate:
      raw.tributeRate !== undefined ? Math.max(0.05, Math.min(0.25, num(raw.tributeRate, 0.12))) : undefined,
    nextPetitionDay:
      raw.nextPetitionDay !== undefined ? Math.max(1, Math.floor(num(raw.nextPetitionDay, 1))) : undefined,
    betrayedByPlayer: Boolean(raw.betrayedByPlayer),
    heat: Math.max(0, Math.min(100, Math.round(num(raw.heat, 0)))),
    wantedPoints: Math.max(0, Math.min(2500, Math.round(num(raw.wantedPoints, 0)))),
    agencyCases:
      raw.agencyCases && typeof raw.agencyCases === 'object'
        ? {
            local_pd: Math.max(0, Math.min(100, Math.round(num(raw.agencyCases.local_pd, 0)))),
            fbi: Math.max(0, Math.min(100, Math.round(num(raw.agencyCases.fbi, 0)))),
            customs_dea: Math.max(0, Math.min(100, Math.round(num(raw.agencyCases.customs_dea, 0)))),
            interpol: Math.max(0, Math.min(100, Math.round(num(raw.agencyCases.interpol, 0)))),
          }
        : { local_pd: 0, fbi: 0, customs_dea: 0, interpol: 0 },
    ...(raw.precinctPayrollUntilDay !== undefined
      ? { precinctPayrollUntilDay: Math.max(0, Math.floor(num(raw.precinctPayrollUntilDay, 0))) }
      : {}),
    ...(raw.ricoCooldownUntil !== undefined
      ? { ricoCooldownUntil: Math.max(1, Math.floor(num(raw.ricoCooldownUntil, 1))) }
      : {}),
    lastExpandedDay:
      raw.lastExpandedDay !== undefined ? Math.max(1, Math.floor(num(raw.lastExpandedDay, 1))) : undefined,
    aiStrategyTag:
      raw.aiStrategyTag === 'economic' ||
      raw.aiStrategyTag === 'militarist' ||
      raw.aiStrategyTag === 'coalition' ||
      raw.aiStrategyTag === 'shadow'
        ? raw.aiStrategyTag
        : undefined,
    lastActionAr: typeof raw.lastActionAr === 'string' ? raw.lastActionAr : '',
    lastActionEn: typeof raw.lastActionEn === 'string' ? raw.lastActionEn : '',
  };
}

export function normalizeSyndicateWorldState(
  raw: Partial<SyndicateWorldState> | undefined | null,
  rivals: CouncilRival[],
  difficulty: DifficultyLevel = 'medium'
): SyndicateWorldState {
  if (!raw || typeof raw !== 'object') {
    return createInitialSyndicateWorld(rivals, difficulty);
  }

  const dons: Record<string, SyndicateActor> = {};
  if (raw.dons && typeof raw.dons === 'object') {
    for (const [id, entry] of Object.entries(raw.dons)) {
      const clean = sanitizeActor({ ...entry, id }, 'don');
      if (clean) dons[clean.id] = clean;
    }
  }
  rivals.forEach((r, idx) => {
    if (!dons[r.id]) {
      dons[r.id] = buildDonActorFromRival(r, difficulty, idx);
    } else {
      dons[r.id] = {
        ...dons[r.id],
        cityId: r.cityId,
        netWorth: r.netWorth,
        relation: r.relation,
        bribedForElection: r.bribedForElection,
        disruptedDaysLeft: r.disruptedDaysLeft ?? dons[r.id].disruptedDaysLeft,
        lastActionAr: r.lastActionAr,
        lastActionEn: r.lastActionEn,
      };
    }
  });

  const isHumanSponsorId = (sid: string | null | undefined): boolean =>
    Boolean(sid && (sid === 'player' || sid.startsWith('pl-')));

  const risingCrews: Record<string, SyndicateActor> = {};
  // Auto-heal orphaned sponsorId references pointing to eliminated AI Dons (preserve solo 'player' & MP 'pl-*' sponsors!)
  for (const d of Object.values(dons)) {
    if (d.sponsorId && !isHumanSponsorId(d.sponsorId) && !dons[d.sponsorId]) {
      d.sponsorId = null;
    }
  }

  if (raw.risingCrews && typeof raw.risingCrews === 'object') {
    for (const [id, entry] of Object.entries(raw.risingCrews)) {
      const clean = sanitizeActor({ ...entry, id }, 'rising');
      if (clean && !dons[clean.id]) {
        if (clean.sponsorId && !isHumanSponsorId(clean.sponsorId) && !dons[clean.sponsorId]) {
          clean.sponsorId = null;
        }
        risingCrews[clean.id] = clean;
      }
    }
  }

  const fallenSyndicates: FallenSyndicate[] = Array.isArray(raw.fallenSyndicates)
    ? raw.fallenSyndicates
        .filter((f) => f && typeof f.id === 'string' && typeof f.nameEn === 'string')
        .slice(0, 30)
    : [];

  const pendingPetition: CommissionPetition | null =
    raw.pendingPetition &&
    typeof raw.pendingPetition.crewId === 'string' &&
    risingCrews[raw.pendingPetition.crewId]
      ? {
          id: String(raw.pendingPetition.id || `pet-${raw.pendingPetition.crewId}`),
          crewId: raw.pendingPetition.crewId,
          crewNameAr: raw.pendingPetition.crewNameAr || risingCrews[raw.pendingPetition.crewId].nameAr,
          crewNameEn: raw.pendingPetition.crewNameEn || risingCrews[raw.pendingPetition.crewId].nameEn,
          proposedDay: Math.max(1, Math.floor(Number(raw.pendingPetition.proposedDay) || 1)),
          expiresDay: Math.max(1, Math.floor(Number(raw.pendingPetition.expiresDay) || 1)),
          requiredVotes: Math.max(1, Math.floor(Number(raw.pendingPetition.requiredVotes) || 1)),
          totalVoters: Math.max(1, Math.floor(Number(raw.pendingPetition.totalVoters) || 1)),
          playerVote:
            raw.pendingPetition.playerVote === 'approve' || raw.pendingPetition.playerVote === 'reject'
              ? raw.pendingPetition.playerVote
              : null,
        }
      : null;

  // Auto-heal stale "ballot active now" or contradictory "Independent" text on sponsored crews
  for (const rc of Object.values(risingCrews)) {
    const isStaleBallot =
      pendingPetition?.crewId !== rc.id &&
      (rc.lastActionEn.includes('ballot active now') || rc.lastActionAr.includes('قيد التصويت الآن'));
    const isWrongIndependent =
      Boolean(rc.sponsorId) &&
      (rc.lastActionEn.startsWith('Independent rising crew') || rc.lastActionAr.startsWith('عصابة صاعدة مستقلة'));

    if (isStaleBallot || isWrongIndependent) {
      if (rc.sponsorId === 'player') {
        rc.lastActionAr = 'تعمل تحت رعايتك وتبني نفوذها للجولة القادمة من تصويت المجلس.';
        rc.lastActionEn = 'Operating under your patronage while building leverage for the next Commission vote.';
      } else if (rc.sponsorId && dons[rc.sponsorId]) {
        const pat = dons[rc.sponsorId];
        rc.lastActionAr = `تعمل تحت رعاية ${pat.nameAr} وتبني نفوذها للجولة القادمة من تصويت المجلس.`;
        rc.lastActionEn = `Operating under ${pat.nameEn}'s patronage while building leverage for the next Commission vote.`;
      } else {
        rc.lastActionAr = 'عصابة صاعدة مستقلة تبني نفوذها للجولة القادمة من تصويت المجلس.';
        rc.lastActionEn = 'Independent rising crew building leverage for the next Commission vote.';
      }
    }
  }

  const usedReserveIds = Array.isArray(raw.usedReserveIds)
    ? raw.usedReserveIds.filter((s): s is string => typeof s === 'string')
    : Object.keys(risingCrews);

  return {
    dons,
    risingCrews,
    fallenSyndicates,
    pendingPetition,
    usedReserveIds,
  };
}

/**
 * Actor-Agnostic Public Summary Selector (MMO & Fog-of-War ready):
 * Reads 'player', any Commission Don, or any Rising Crew into one unified public shape.
 */
export function getPublicActorSummary(
  state: GameState,
  actorId: string
): PublicActorSummary | null {
  if (actorId === 'player') {
    const g = normalizeGangState(state.gang);
    const repFx = getReputationEffects(state, 'player');
    const influence =
      15 +
      state.frontLevel * 10 +
      repFx.councilInfluenceBonus +
      getParamilitaryCouncilInfluence(state.gang);
    return {
      id: 'player',
      nameAr: 'أنت (الزعيم)',
      nameEn: 'You (Boss)',
      isHuman: true,
      tier: 'don',
      cityId: state.cityId,
      netWorth: getNetWorth(state, 'player'),
      firepower: getActiveFirepower(state),
      enforcers: g.enforcers,
      assetCount: (state.assets || []).length,
      underworldScore: normalizeUnderworldRepState(state.underworldRep).score,
      influence,
      inCommissionGrace: false,
      sponsorId: null,
    };
  }

  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const actor = world.dons[actorId] || world.risingCrews[actorId];
  if (!actor) return null;
  return {
    id: actor.id,
    nameAr: actor.nameAr,
    nameEn: actor.nameEn,
    isHuman: actor.isHuman,
    tier: actor.tier,
    cityId: actor.cityId,
    netWorth: actor.netWorth,
    firepower: actor.firepower,
    enforcers: actor.enforcers,
    assetCount: actor.assets.length,
    underworldScore: actor.underworldScore,
    influence: actor.influence,
    inCommissionGrace: isCommissionGraceActive(actor, state.day),
    sponsorId: actor.sponsorId ?? null,
  };
}

function appendSyndicateLog(
  state: GameState,
  type: PagerMessage['type'],
  textAr: string,
  textEn: string
): GameState {
  const nextSeq = state.logSeq + 1;
  return {
    ...state,
    logSeq: nextSeq,
    pagerLog: [{ id: `log-${nextSeq}`, day: state.day, type, textAr, textEn }, ...state.pagerLog].slice(0, 80),
  };
}

function spendSponsorFunds(
  state: GameState,
  amount: number
): { dirtyCash: number; cleanCash: number; checking: number } | null {
  const total = state.dirtyCash + state.cleanCash + state.bank.checking;
  if (total < amount) return null;
  let rem = amount;
  let dirtyCash = state.dirtyCash;
  let cleanCash = state.cleanCash;
  let checking = state.bank.checking;
  const d = Math.min(dirtyCash, rem);
  dirtyCash -= d;
  rem -= d;
  const c = Math.min(cleanCash, rem);
  cleanCash -= c;
  rem -= c;
  if (rem > 0) checking = Math.max(0, checking - rem);
  return { dirtyCash, cleanCash, checking };
}

/**
 * Patronage Action: Sponsor a Rising Crew ($35,000) to accelerate its rise as a loyal Vassal.
 */
/**
 * v5.3.1 Balanced Elastic Crew Sponsorship Cost (symmetric for Player & AI Dons):
 * Base $35,000 floor + modest crew-size factor (2.5% above $250K, never 15%!) + patron wealth (1.5% above $500K).
 */
export function getSponsorCrewCost(
  state: GameState,
  crew: Pick<SyndicateActor, 'netWorth'> | undefined,
  patronNetWorth?: number
): number {
  const crewNw = safeNonNeg(crew?.netWorth, 0);
  const patronNw = patronNetWorth !== undefined ? safeNonNeg(patronNetWorth, 0) : getNetWorth(state, 'player');
  const crewSurcharge = crewNw > 250_000 ? Math.round((crewNw - 250_000) * 0.025) : 0;
  return computeElasticWealthCost(patronNw, {
    floor: SPONSORSHIP_CONFIG.sponsorCost + crewSurcharge,
    graceThreshold: 500_000,
    baseRate: 0.015,
    roundStep: 500,
  });
}

/**
 * v5.3.1 Balanced Elastic Vassal Poaching Cost:
 * Stays $20,000 for starter patrons/crews (<= $300K) and scales at 3.0% of max(patron NW, vassal NW) above $300K.
 */
export function getPoachVassalCost(
  state: GameState,
  vassal: (Pick<SyndicateActor, 'sponsorId'> & { netWorth?: number }) | undefined
): number {
  const patronId = vassal?.sponsorId;
  const patronNw = patronId
    ? safeNonNeg(
        state.syndicateWorld?.dons?.[patronId]?.netWorth ??
          state.rivals.find((r) => r.id === patronId)?.netWorth,
        0
      )
    : 0;
  const vassalNw = safeNonNeg(vassal?.netWorth, 0);
  const basisNw = Math.max(patronNw, vassalNw);
  return computeElasticWealthCost(basisNw, {
    floor: SPONSORSHIP_CONFIG.poachCost,
    graceThreshold: 300_000,
    baseRate: 0.03,
    roundStep: 500,
  });
}

export function sponsorRisingCrew(
  state: GameState,
  crewId: string,
  actorId: string = 'player'
): GameState {
  if (
    state.gameOver ||
    state.activeRaid ||
    state.activeTrial ||
    state.activeMafiaAmbush ||
    state.council?.electionPending ||
    isLayingLow(state)
  ) {
    return state;
  }

  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const crew = world.risingCrews[crewId];
  if (!crew || crew.sponsorId) return state;

  // Anti-Exploit (Round 1 P1 #6): Cap max concurrent sponsored Vassals (2)
  const currentVassals = [
    ...Object.values(world.dons),
    ...Object.values(world.risingCrews),
  ].filter((a) => a.sponsorId === actorId).length;
  if (currentVassals >= SPONSORSHIP_CONFIG.maxActiveVassals) return state;

  const patronNw = getNetWorth(state, actorId);
  if (patronNw < SPONSORSHIP_CONFIG.minPatronNetWorth) return state;

  const sponsorFee = getSponsorCrewCost(state, crew, patronNw);
  const paid = spendSponsorFunds(state, sponsorFee);
  if (!paid) return state;

  const updatedCrew: SyndicateActor = {
    ...crew,
    sponsorId: actorId,
    sponsorLoyalty: SPONSORSHIP_CONFIG.initialLoyalty,
    ambition: SPONSORSHIP_CONFIG.initialAmbition,
    tributeRate: 0.12,
    cash: crew.cash + SPONSORSHIP_CONFIG.crewCashGrant,
    netWorth: crew.netWorth + SPONSORSHIP_CONFIG.crewCashGrant,
    firepower: crew.firepower + SPONSORSHIP_CONFIG.crewFirepowerBoost,
    enforcers: crew.enforcers + SPONSORSHIP_CONFIG.crewEnforcersBoost,
    relation: Math.min(100, crew.relation + 30),
    lastActionAr: 'تعمل تحت رعايتك وتبني نفوذها للانضمام إلى المجلس.',
    lastActionEn: 'Operating under your patronage while building strength for a Commission seat.',
  };

  let next: GameState = {
    ...state,
    dirtyCash: paid.dirtyCash,
    cleanCash: paid.cleanCash,
    bank: { ...state.bank, checking: paid.checking },
    syndicateWorld: {
      ...world,
      risingCrews: {
        ...world.risingCrews,
        [crewId]: updatedCrew,
      },
    },
  };

  next = shiftUnderworldRep(
    next,
    25,
    `رعاية العصابة الصاعدة (${crew.nameAr})`,
    `Sponsored Rising Crew (${crew.nameEn})`
  );
  next = awardReputation(
    next,
    30,
    `رعاية عصابة صاعدة: ${crew.nameAr}`,
    `Patronage: Sponsored ${crew.nameEn}`,
    { milestoneKey: `sponsor_${crewId}`, actorId }
  );
  next = appendSyndicateLog(
    next,
    'success',
    `رعيت العصابة الصاعدة «${crew.nameAr}» مقابل $${sponsorFee.toLocaleString('en-US')}! ستدفع لك إتاوة يومية وتدعمك في المجلس ما دمت عادلًا وقويًا.`,
    `Sponsored Rising Crew "${crew.nameEn}" for $${sponsorFee.toLocaleString('en-US')}! They will pay daily tribute and back your Council agenda while loyal.`
  );
  return recordLedger(next, {
    category: 'empire',
    kind: 'syndicate_sponsor',
    cityId: crew.homeCityId,
    cashDelta: -sponsorFee,
    titleAr: `رعاية عصابة صاعدة: ${crew.nameAr}`,
    titleEn: `Sponsored Rising Crew: ${crew.nameEn}`,
    detailAr: `تمويل +$${SPONSORSHIP_CONFIG.crewCashGrant.toLocaleString('en-US')} و+${SPONSORSHIP_CONFIG.crewFirepowerBoost} FP • إتاوة 12%`,
    detailEn: `+$${SPONSORSHIP_CONFIG.crewCashGrant.toLocaleString('en-US')} funding & +${SPONSORSHIP_CONFIG.crewFirepowerBoost} FP • 12% tribute`,
    severity: 'positive',
  });
}

/**
 * v4.6.0 Symmetric Patronage: Poach / Incite Mutiny in an AI Don's sponsored Vassal ($20,000).
 * Drops vassal loyalty (-30) & spikes ambition (+25); if loyalty <= 35 or ambition >= 75,
 * the vassal immediately breaks free from its AI patron so you can sponsor them!
 */
export function poachRivalVassal(
  state: GameState,
  targetId: string,
  actorId: string = 'player'
): GameState {
  if (
    state.gameOver ||
    state.spectatorMode ||
    state.activeRaid ||
    state.activeTrial ||
    state.activeMafiaAmbush ||
    state.council?.electionPending ||
    isLayingLow(state)
  ) {
    return state;
  }

  const poachCd = state.warfare?.proxyStrikeCooldownUntil ?? 1;
  if (state.day < poachCd) return state;

  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const isRising = Boolean(world.risingCrews[targetId]);
  const vassal = isRising ? world.risingCrews[targetId] : world.dons[targetId];
  if (!vassal || !vassal.sponsorId || vassal.sponsorId === actorId) return state;

  const patronId = vassal.sponsorId;
  const patronDon = world.dons[patronId];
  const poachFee = getPoachVassalCost(state, vassal);
  const paid = spendSponsorFunds(state, poachFee);
  if (!paid) return state;

  const nextLoy = Math.max(0, (vassal.sponsorLoyalty ?? 75) - SPONSORSHIP_CONFIG.poachLoyaltyDrop);
  const nextAmb = Math.min(100, (vassal.ambition ?? 20) + SPONSORSHIP_CONFIG.poachAmbitionGain);
  const brokeFree = nextLoy <= 35 || nextAmb >= 75;

  const updatedVassal: SyndicateActor = {
    ...vassal,
    sponsorId: brokeFree ? null : patronId,
    sponsorLoyalty: brokeFree ? 0 : nextLoy,
    ambition: nextAmb,
    relation: Math.min(100, vassal.relation + (brokeFree ? 20 : 8)),
    lastActionAr: brokeFree
      ? `انشق عن رعاية ${patronDon?.nameAr || patronId} بعد تحريضك السري!`
      : `تراجع ولاؤه لـ ${patronDon?.nameAr || patronId} (${nextLoy}% ولاء • ${nextAmb}% طموح).`,
    lastActionEn: brokeFree
      ? `Broke away from ${patronDon?.nameEn || patronId}'s patronage after your covert poaching!`
      : `Loyalty to ${patronDon?.nameEn || patronId} shaken (${nextLoy}% Loy • ${nextAmb}% Amb).`,
  };

  const nextDons: Record<string, SyndicateActor> = {
    ...world.dons,
    ...(patronDon
      ? {
          [patronId]: {
            ...patronDon,
            relation: Math.max(-100, patronDon.relation - 25),
          },
        }
      : {}),
    ...(!isRising ? { [targetId]: updatedVassal } : {}),
  };
  const nextRising = isRising
    ? { ...world.risingCrews, [targetId]: updatedVassal }
    : world.risingCrews;

  let next: GameState = {
    ...state,
    dirtyCash: paid.dirtyCash,
    cleanCash: paid.cleanCash,
    bank: { ...state.bank, checking: paid.checking },
    rivals: state.rivals.map((rv) =>
      rv.id === patronId
        ? { ...rv, relation: Math.max(-100, rv.relation - 25) }
        : !isRising && rv.id === targetId
        ? {
            ...rv,
            relation: updatedVassal.relation,
            lastActionAr: updatedVassal.lastActionAr,
            lastActionEn: updatedVassal.lastActionEn,
          }
        : rv
    ),
    syndicateWorld: { ...world, dons: nextDons, risingCrews: nextRising },
    warfare: {
      ...(state.warfare || {
        activeWars: [],
        grievances: [],
        pendingUltimatum: null,
        raidCooldownUntil: 1,
        sanctionedUntilDay: 0,
        eliminatedCount: 0,
        playerEliminatedCount: 0,
        warHistory: [],
        cityWarzone: {},
        donIntel: {},
        indemnities: [],
        nonAggressionPacts: [],
      }),
      proxyStrikeCooldownUntil: state.day + SPONSORSHIP_CONFIG.poachCooldownDays,
    },
  };

  next = appendSyndicateLog(
    next,
    brokeFree ? 'success' : 'info',
    brokeFree
      ? `انشقاق ناجح! فكّت العصابة «${vassal.nameAr}» ارتباطها بـ ${patronDon?.nameAr || patronId} وأصبحت متاحة لرعايتك الآن!`
      : `تحريض ناجح على «${vassal.nameAr}»: انخفض ولاؤها لراعيها إلى ${nextLoy}% وارتفع طموحها إلى ${nextAmb}% (ضربة أخرى لفك الارتباط).`,
    brokeFree
      ? `VASSAL POACHED! "${vassal.nameEn}" broke free from ${patronDon?.nameEn || patronId} and is now open for your sponsorship!`
      : `Shook "${vassal.nameEn}"'s loyalty to ${patronDon?.nameEn || patronId} (${nextLoy}% Loy / ${nextAmb}% Amb — one more push to flip!).`
  );
  return recordLedger(next, {
    category: 'empire',
    kind: 'syndicate_poach_vassal',
    cityId: vassal.homeCityId,
    cashDelta: -poachFee,
    titleAr: brokeFree ? `فك رعاية تابع: ${vassal.nameAr}` : `تحريض تابع منافس: ${vassal.nameAr}`,
    titleEn: brokeFree ? `Poached Vassal Free: ${vassal.nameEn}` : `Poached Rival Vassal: ${vassal.nameEn}`,
    detailAr: brokeFree ? 'أصبح مستقلًا ومتاحًا للرعاية' : `الولاء ${nextLoy}% • الطموح ${nextAmb}%`,
    detailEn: brokeFree ? 'Now independent & sponsorable' : `Loyalty ${nextLoy}% • Ambition ${nextAmb}%`,
    severity: brokeFree ? 'positive' : 'neutral',
  });
}

/** Adjusts tribute cut (5% generous / 12% balanced / 22% greedy) on any sponsored Rising Crew or Vassal Don. */
export function setVassalTributeRate(
  state: GameState,
  targetId: string,
  rate: number,
  actorId: string = 'player'
): GameState {
  if (state.gameOver || state.activeRaid || state.activeTrial || state.activeMafiaAmbush) return state;
  if (!Number.isFinite(rate)) return state;
  // BUG-006/007 Fix: Strictly accept ONLY official tribute rates [0.05, 0.12, 0.22]
  const matched = SPONSORSHIP_CONFIG.tributeRates.find((r) => Math.abs(r - rate) < 1e-6);
  if (matched === undefined) return state;
  const clamped = matched;
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);

  if (world.risingCrews[targetId]?.sponsorId === actorId) {
    return {
      ...state,
      syndicateWorld: {
        ...world,
        risingCrews: {
          ...world.risingCrews,
          [targetId]: { ...world.risingCrews[targetId], tributeRate: clamped },
        },
      },
    };
  }
  if (world.dons[targetId]?.sponsorId === actorId) {
    return {
      ...state,
      syndicateWorld: {
        ...world,
        dons: {
          ...world.dons,
          [targetId]: { ...world.dons[targetId], tributeRate: clamped },
        },
      },
    };
  }
  return state;
}

/**
 * Resolves a pending Commission Membership Petition using STRICT MAJORITY (>50%) voting!
 */
export function voteOnMembershipPetition(
  state: GameState,
  vote: 'approve' | 'reject',
  actorId: string = 'player'
): GameState {
  if (state.gameOver || state.activeRaid || state.activeTrial || state.activeMafiaAmbush || state.council?.electionPending) {
    return state;
  }

  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const pet = world.pendingPetition;
  if (!pet) return state;
  const crew = world.risingCrews[pet.crewId];
  if (!crew) {
    return { ...state, syndicateWorld: { ...world, pendingPetition: null } };
  }

  const aliveDons = Object.values(world.dons);
  const totalVoters = 1 + aliveDons.length;
  const requiredVotes = getRequiredMajorityVotes(totalVoters);

  let yesVotes = vote === 'approve' ? 1 : 0;
  let noVotes = vote === 'reject' ? 1 : 0;
  let rng = (state.prngState ^ Math.imul(state.day + 17, 0x9e3779b9)) >>> 0;

  for (const don of aliveDons) {
    const r = nextRand(rng);
    rng = r.nextState;
    const sameHome = don.homeCityId === crew.homeCityId;
    const overlapsComm = don.specialtyCommodities.some((c) => crew.specialtyCommodities.includes(c));
    let approveProb = 0.52;
    if (sameHome) approveProb -= 0.35;
    if (overlapsComm) approveProb -= 0.14;
    if (crew.sponsorId === actorId && (don.bribedForElection || don.relation >= 40)) {
      approveProb += 0.35;
    } else if (don.archetype === 'smuggler' || don.archetype === 'shark') {
      approveProb += 0.1;
    } else if (don.archetype === 'enforcer' || don.archetype === 'snitch') {
      approveProb -= 0.1;
    }
    if (r.value < Math.max(0.08, Math.min(0.92, approveProb))) {
      yesVotes += 1;
    } else {
      noVotes += 1;
    }
  }

  const approved = yesVotes >= requiredVotes;

  if (approved) {
    const promotedDon: SyndicateActor = {
      ...crew,
      tier: 'don',
      influence: Math.max(16, crew.influence + 10),
      joinedCommissionDay: state.day,
      commissionGraceUntilDay: state.day + DON_MEMBERSHIP_REQUIREMENTS.gracePeriodDays,
      relation: Math.max(-100, Math.min(100, crew.relation + (vote === 'approve' ? 20 : -20))),
      lastActionAr: `انضم حديثًا لمجلس المافيا (${yesVotes}/${totalVoters}) بحصانة ${DON_MEMBERSHIP_REQUIREMENTS.gracePeriodDays} يومًا!`,
      lastActionEn: `Admitted to the Commission (${yesVotes}/${totalVoters}) with ${DON_MEMBERSHIP_REQUIREMENTS.gracePeriodDays}d Blood Law grace!`,
    };

    const nextRising = { ...world.risingCrews };
    delete nextRising[crew.id];

    const newRivalProjection: CouncilRival = {
      id: promotedDon.id,
      nameAr: promotedDon.nameAr,
      nameEn: promotedDon.nameEn,
      roleAr: promotedDon.roleAr,
      roleEn: promotedDon.roleEn,
      archetype: promotedDon.archetype,
      cityId: promotedDon.cityId,
      homeCityId: promotedDon.homeCityId,
      specialtyCommodities: promotedDon.specialtyCommodities,
      marketPower: DIFFICULTY_MARKET_MAKER_MULT[state.difficulty || 'medium'] ?? 1.0,
      disruptedDaysLeft: 0,
      netWorth: promotedDon.netWorth,
      influence: promotedDon.influence,
      relation: promotedDon.relation,
      bribedForElection: false,
      lastActionAr: promotedDon.lastActionAr,
      lastActionEn: promotedDon.lastActionEn,
    };

    let next: GameState = {
      ...state,
      rivals: [...state.rivals, newRivalProjection],
      syndicateWorld: {
        ...world,
        dons: { ...world.dons, [promotedDon.id]: promotedDon },
        risingCrews: nextRising,
        pendingPetition: null,
      },
    };

    next = appendSyndicateLog(
      next,
      'rival',
      `صوّت المجلس بقبول انضمام «${crew.nameAr}» كـ Don جديد (${yesVotes} موافق مقابل ${noVotes} رافض — المطلوب ${requiredVotes}) مع حصانة عُرفية ${DON_MEMBERSHIP_REQUIREMENTS.gracePeriodDays} يومًا!`,
      `The Commission voted to admit "${crew.nameEn}" as a new Don (${yesVotes}-${noVotes}, needed ${requiredVotes}) with a ${DON_MEMBERSHIP_REQUIREMENTS.gracePeriodDays}-day Blood Law grace period!`
    );
    return recordLedger(next, {
      category: 'empire',
      kind: 'commission_admit',
      cityId: crew.homeCityId,
      titleAr: `ترقية Don جديد: ${crew.nameAr}`,
      titleEn: `New Commission Don: ${crew.nameEn}`,
      detailAr: `تصويت الأغلبية: ${yesVotes}/${totalVoters} • حصانة ${DON_MEMBERSHIP_REQUIREMENTS.gracePeriodDays} يومًا`,
      detailEn: `Majority vote: ${yesVotes}/${totalVoters} • ${DON_MEMBERSHIP_REQUIREMENTS.gracePeriodDays}d Grace`,
      severity: 'positive',
    });
  }

  const rejectedCrew: SyndicateActor = {
    ...crew,
    nextPetitionDay: state.day + DON_MEMBERSHIP_REQUIREMENTS.rejectionCooldownDays,
    relation: Math.max(-100, crew.relation + (vote === 'reject' ? -25 : 10)),
    ambition: Math.min(100, (crew.ambition ?? 20) + (vote === 'reject' ? 15 : 5)),
    lastActionAr: `رُفض طلبه للمجلس (${yesVotes}/${totalVoters}) — يترقّب الجولة القادمة بعد ${DON_MEMBERSHIP_REQUIREMENTS.rejectionCooldownDays} يومًا.`,
    lastActionEn: `Commission bid rejected (${yesVotes}/${totalVoters}) — regrouping for ${DON_MEMBERSHIP_REQUIREMENTS.rejectionCooldownDays}d.`,
  };

  const next = appendSyndicateLog(
    {
      ...state,
      syndicateWorld: {
        ...world,
        risingCrews: { ...world.risingCrews, [crew.id]: rejectedCrew },
        pendingPetition: null,
      },
    },
    'info',
    `رفض المجلس انضمام «${crew.nameAr}» (${yesVotes} موافق مقابل ${noVotes} رافض — المطلوب ${requiredVotes}).`,
    `The Commission rejected "${crew.nameEn}"’s membership bid (${yesVotes}-${noVotes}, needed ${requiredVotes}).`
  );
  return recordLedger(next, {
    category: 'empire',
    kind: 'commission_reject',
    cityId: crew.homeCityId,
    titleAr: `رفض انضمام: ${crew.nameAr}`,
    titleEn: `Commission Bid Rejected: ${crew.nameEn}`,
    detailAr: `الأصوات: ${yesVotes}/${totalVoters} (المطلوب ${requiredVotes})`,
    detailEn: `Votes: ${yesVotes}/${totalVoters} (needed ${requiredVotes})`,
    severity: 'neutral',
  });
}

/**
 * Daily Actor-Agnostic World Tick (uses independent deterministic sub-seed
 * so existing council/market PRNG sequences remain 100% deterministic!).
 */
export function processDailySyndicateWorldTick(
  state: GameState,
  actorId: string = 'player'
): {
  nextWorld: SyndicateWorldState;
  nextRivals: CouncilRival[];
  tributeDirtyCashDelta: number;
  nextSaturation?: GameState['saturation'];
  incomingAiRico?: {
    fromDonId: string;
    fromNameAr: string;
    fromNameEn: string;
    fbiCaseAdd: number;
    wpAdd: number;
  } | null;
  logs: { type: PagerMessage['type']; ar: string; en: string }[];
} {
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const modeCfg = getModeConfig(state.gameMode);
  const rivalGrowthMult = DIFFICULTY_MARKET_MAKER_MULT[state.difficulty || 'medium'] ?? 1.0;
  let rng = ((state.prngState ^ Math.imul(state.day, 0x85ebca6b)) >>> 0) || 1337;

  const logs: { type: PagerMessage['type']; ar: string; en: string }[] = [];
  let tributeDirtyCashDelta = 0;
  let nextSaturation = state.saturation;
  let incomingAiRico: {
    fromDonId: string;
    fromNameAr: string;
    fromNameEn: string;
    fbiCaseAdd: number;
    wpAdd: number;
  } | null = null;

  const playerNw = getNetWorth(state, actorId);
  const playerFp = computeTotalSyndicateFirepower(state);
  const playerUwScore = normalizeUnderworldRepState(state.underworldRep).score;

  // 1. Update Commission Dons' real actors & sync from live rivals
  const nextDons: Record<string, SyndicateActor> = {};
  const nextRivals = state.rivals.map((r) => ({ ...r }));
  const rivalMap = new Map(nextRivals.map((r) => [r.id, r]));

  for (const [id, rawDon] of Object.entries(world.dons)) {
    const rSync = rivalMap.get(id);
    if (!rSync) continue;

    // v6.9.0 Grand Symmetry Accounting: Preserve Don's real liquid cash by applying only the live
    // net-worth delta from `councilRivals` instead of resetting cash to 65% of NW every morning!
    const nwDeltaFromRivalTick = Math.round(
      safeNonNeg(rSync.netWorth) - safeNonNeg(rawDon.netWorth)
    );
    const syncedCash =
      rawDon.assets.length === 0
        ? Math.max(0, Math.min(Math.round(safeNonNeg(rawDon.cash) + Math.min(0, nwDeltaFromRivalTick)), Math.round(safeNonNeg(rSync.netWorth))))
        : Math.max(0, Math.min(Math.round(safeNonNeg(rSync.netWorth)), Math.round(safeNonNeg(rawDon.cash) + nwDeltaFromRivalTick)));

    let aiPrecursorCostTotal = 0;
    const don: SyndicateActor = {
      ...rawDon,
      cityId: rSync.cityId,
      netWorth: rSync.netWorth,
      cash: syncedCash,
      relation: rSync.relation,
      bribedForElection: rSync.bribedForElection,
      disruptedDaysLeft: rSync.disruptedDaysLeft ?? 0,
      lastActionAr: rSync.lastActionAr,
      lastActionEn: rSync.lastActionEn,
      assets: rawDon.assets.map((a) => {
        const bp = ASSET_BLUEPRINT_MAP[a.typeId];
        if (!bp || a.mothballed) return a;
        // P2-03 Fix: Decrement sealedDaysLeft daily so burned AI facilities unseal after 12d instead of staying frozen forever!
        if (a.sealedDaysLeft > 0) {
          return { ...a, sealedDaysLeft: Math.max(0, a.sealedDaysLeft - 1) };
        }
        const nextProg = a.cycleProgress + 1;
        const nextSiteHeat = Math.min(100, Math.round(((a.assetHeat ?? 10) + 1.8) * 10) / 10);
        if (nextProg >= bp.cycleDays) {
          const batchUnits = Math.round(bp.baseBatchOutput * (0.45 + 0.1 * Math.max(1, a.tier)));
          let batchPurity = a.storedPurity || 1.0;
          // v6.9.0 Chemical Precursor Symmetry: AI chemical labs pay precursor drum costs or take -0.10x purity penalty
          const reqDrums =
            getAssetPhysicsKind(a.typeId) === 'chemical'
              ? getPrecursorsPerBatch(a.typeId, a.tier)
              : 0;
          if (reqDrums > 0) {
            const neededPrecCost = reqDrums * 380;
            if (syncedCash - aiPrecursorCostTotal >= neededPrecCost + 4_000) {
              aiPrecursorCostTotal += neededPrecCost;
            } else {
              batchPurity = Math.max(0.85, Number((batchPurity - 0.1).toFixed(2)));
            }
          }
          const produced = Math.min(bp.baseStorage, a.storedQty + batchUnits);
          return { ...a, cycleProgress: 0, storedQty: produced, storedPurity: batchPurity, assetHeat: nextSiteHeat };
        }
        return { ...a, cycleProgress: nextProg, assetHeat: nextSiteHeat };
      }),
    };
    if (aiPrecursorCostTotal > 0) {
      const paidPrec = Math.min(don.cash, aiPrecursorCostTotal);
      don.cash = Math.max(0, don.cash - paidPrec);
      don.netWorth = Math.max(0, don.netWorth - paidPrec);
      rSync.netWorth = don.netWorth;
    }

    const aiProf = getDonAiProfile(state.difficulty);
    const isAtWarWithAny = (state.warfare?.activeWars || []).some(
      (w) => w.expiresDay >= state.day && (w.actorA === id || w.actorB === id)
    );
    if (rSync.betrayedByPlayer) {
      don.betrayedByPlayer = true;
    }
    // v6.1.0 Grand Symmetry: AI Don perceives Player FP through Fog of War (zero omniscient peeking!)
    const perceivedPlayerFp = estimatePerceivedPlayerFirepower(state, id, playerFp);
    don.aiStrategyTag = deriveDonStrategyTag(don, perceivedPlayerFp, isAtWarWithAny);

    // v6.2.0 Assets 4.0 Grand Symmetry: AI Dons pay real facility OpEx & face real Site Raids (assetHeat >= 65) + Crew Mutiny!
    let aiFacilityOpEx = 0;
    const survivingAiSites: ProductionAsset[] = [];
    for (const site of don.assets) {
      const bpSite = ASSET_BLUEPRINT_MAP[site.typeId];
      if (!bpSite) continue;
      if (site.sealedDaysLeft > 0 || site.mothballed) {
        site.assetHeat = Math.max(0, Math.round((site.assetHeat ?? 0) - 3));
        survivingAiSites.push(site);
        continue;
      }
      aiFacilityOpEx += Math.round(bpSite.baseDailyOpEx * Math.max(1, site.tier) * 0.65);

      // AI Facility Crew Mutiny when Don loyalty < 35%
      if ((don.loyalty ?? 75) < 35 && site.storedQty > 0) {
        const rAiMut = nextRand(rng);
        rng = rAiMut.nextState;
        if (rAiMut.value < 0.12) {
          const stolen = Math.max(1, Math.round(site.storedQty * 0.3));
          site.storedQty = Math.max(0, site.storedQty - stolen);
          site.assetHeat = Math.min(100, (site.assetHeat ?? 10) + 18);
        }
      }

      // AI Facility Site Raid when assetHeat >= 65
      if ((site.assetHeat ?? 0) >= 65) {
        const rSiteRaid = nextRand(rng);
        rng = rSiteRaid.nextState;
        if (rSiteRaid.value < 0.14) {
          const defendOdds = Math.min(0.85, (site.garrison || 0) * 0.16);
          const rDef = nextRand(rng);
          rng = rDef.nextState;
          if (site.garrison > 0 && rDef.value < defendOdds) {
            site.assetHeat = 38;
            if (site.garrison > 1) site.garrison -= 1;
          } else {
            site.storedQty = 0;
            const rDism = nextRand(rng);
            rng = rDism.nextState;
            if (rDism.value < 0.35 && don.assets.length > 1) {
              logs.push({
                type: 'rival',
                ar: `تفكيك مصنع منافس! داهمت السلطات منشأة ${bpSite.nameAr} التابعة لـ ${don.nameAr} وفكّكتها نهائيًا!`,
                en: `RIVAL SITE DISMANTLED! Authorities raided & dismantled ${don.nameEn}'s ${bpSite.nameEn}!`,
              });
              continue; // Dismantled!
            } else {
              site.sealedDaysLeft = 7;
              site.assetHeat = 20;
            }
          }
        }
      }
      survivingAiSites.push(site);
    }
    // v6.9.0 Grand Symmetry Production Distribution: Active non-disrupted Dons liquidate real
    // facility `storedQty` into their site city's market (real cash revenue + real city saturation!).
    if (don.disruptedDaysLeft <= 0) {
      for (const site of survivingAiSites) {
        if (site.sealedDaysLeft > 0 || site.mothballed || site.storedQty <= 0) continue;
        const item = COMMODITY_MAP[site.commodityId];
        const siteCity = CITY_MAP[site.cityId];
        if (!item || !siteCity) continue;
        const sellQty = Math.min(site.storedQty, Math.max(4, Math.round(site.storedQty * 0.35)));
        if (sellQty <= 0) continue;
        const cityMult = getCommodityCityPriceMult(siteCity, site.commodityId);
        const purityMult = Math.max(0.85, Math.min(1.38, site.storedPurity || 1.0));
        const unitRealized = Math.max(5, Math.round(item.basePrice * cityMult * purityMult * 0.62));
        const saleRev = sellQty * unitRealized;
        site.storedQty = Math.max(0, site.storedQty - sellQty);
        don.cash += saleRev;
        don.netWorth = Math.min(250_000_000, don.netWorth + saleRev);
        rSync.netWorth = don.netWorth;
        nextSaturation = applyTradeSaturation(nextSaturation, site.cityId, site.commodityId, sellQty * 0.45);
      }
    }

    don.assets = survivingAiSites;
    if (aiFacilityOpEx > 0) {
      const paidOpEx = Math.min(don.cash, aiFacilityOpEx);
      don.cash = Math.max(0, don.cash - paidOpEx);
      don.netWorth = Math.max(0, don.netWorth - paidOpEx);
      rSync.netWorth = don.netWorth;
    }

    // v6.1.0 + v6.9.0 Grand Symmetry: AI Dons pay real daily gang wages from BOTH cash & NW (persists across turns!)
    const aiGangDailyWage = Math.max(0, Math.round(don.enforcers * 85));
    if (aiGangDailyWage > 0) {
      if (don.cash >= aiGangDailyWage) {
        don.cash = Math.max(0, don.cash - aiGangDailyWage);
        don.netWorth = Math.max(0, don.netWorth - aiGangDailyWage);
        rSync.netWorth = don.netWorth;
        don.loyalty = Math.min(90, Math.max(0, (don.loyalty ?? 75) + (don.disruptedDaysLeft > 0 ? -2 : 1)));
      } else {
        const partialWage = don.cash;
        don.cash = 0;
        don.netWorth = Math.max(0, don.netWorth - partialWage);
        rSync.netWorth = don.netWorth;
        don.loyalty = Math.max(5, (don.loyalty ?? 75) - 8);
      }
      if ((don.loyalty ?? 75) < 30 && don.enforcers > 1) {
        don.enforcers = Math.max(1, don.enforcers - 1);
        don.firepower = Math.max(25, don.firepower - 22);
        logs.push({
          type: 'rival',
          ar: `انشقاق داخل عائلة ${don.nameAr}! تراجع ولاء رجاله (${don.loyalty}%) فهرب أحد مقاتليه (-22 FP).`,
          en: `RIVAL DESERTION! Low loyalty (${don.loyalty}%) caused a fighter to abandon ${don.nameEn} (-22 FP).`,
        });
      }
    }

    // v4.8.0 Symmetric Arms Race: Dons must PAY real recruitment/arms cost from their treasury (no free FP when broke!)
    const targetFp = computeDonTargetFirepower(
      don.netWorth,
      perceivedPlayerFp,
      state.day,
      state.difficulty,
      don.archetype
    );
    if (don.firepower < targetFp && don.disruptedDaysLeft <= 0 && don.cash >= 15_000) {
      const warBoost = isAtWarWithAny || don.relation <= -35 ? 1.45 : 1.0;
      const stepFp = Math.max(4, Math.round(aiProf.fpDailyGrowth * warBoost));
      const actualGain = Math.min(stepFp, targetFp - don.firepower);
      const armsCost = Math.min(Math.round(don.cash * 0.15), actualGain * 65);
      don.cash = Math.max(5_000, don.cash - armsCost);
      don.netWorth = Math.max(5_000, don.netWorth - Math.round(armsCost * 0.45));
      rSync.netWorth = don.netWorth;
      don.firepower = Math.min(targetFp, don.firepower + actualGain);
      don.enforcers = Math.max(don.enforcers, Math.round(don.firepower / 32));
    }

    // v4.8.0 Symmetric Infrastructure: Dons pay REAL CapEx for new facilities, upgrades & garrison reinforcement!
    const activeDonAssets = don.assets.filter((a) => a.sealedDaysLeft <= 0 && !a.mothballed);

    // BUG-1 Fix: If a Don now has >=1 active facility (e.g. just unsealed today) and is not disrupted,
    // immediately replace any stale "Zero active facilities" warning on BOTH don and rSync!
    if (
      activeDonAssets.length > 0 &&
      don.disruptedDaysLeft <= 0 &&
      don.lastActionEn.startsWith('Zero active facilities')
    ) {
      don.lastActionAr = 'أعاد تشغيل منشآته الإنتاجية واستأنف التوريد.';
      don.lastActionEn = 'Facility restored — production & supply lines active again.';
      rSync.lastActionAr = don.lastActionAr;
      rSync.lastActionEn = don.lastActionEn;
    }
    const expandCooldownReady = state.day >= 14 && state.day >= (don.lastExpandedDay ?? 0) + 12;
    if (activeDonAssets.length > 0 && don.disruptedDaysLeft <= 0) {
      const desiredGarrisonBase =
        isAtWarWithAny || don.relation <= -30
          ? aiProf.tier === 'ruthless'
            ? 4
            : aiProf.tier === 'tactical'
            ? 3
            : 2
          : 1;
      for (const a of don.assets) {
        if (a.sealedDaysLeft > 0) continue;
        const maxSiteGarrison = Math.min(8, desiredGarrisonBase + a.tier);
        if (
          a.garrison < maxSiteGarrison &&
          don.enforcers >= a.garrison + 2 &&
          don.netWorth >= 80_000 * a.tier &&
          don.cash >= 10_000
        ) {
          a.garrison += 1;
          don.cash = Math.max(5_000, don.cash - 3_500);
          don.netWorth = Math.max(5_000, don.netWorth - 1_500);
          rSync.netWorth = don.netWorth;
        }
      }

      if (expandCooldownReady) {
        // Option A: Build a new facility (pays real duplicate-scaled CapEx from Don's cash!)
        const buildThreshold = 140_000 * Math.pow(2.4, Math.max(0, don.assets.length - 1));
        if (don.assets.length < aiProf.maxFacilities && don.netWorth >= buildThreshold) {
          const bpId = ARCHETYPE_DEFAULT_BLUEPRINT[don.archetype] || 'cannabis_estate';
          const bp = ASSET_BLUEPRINT_MAP[bpId];
          const sameCopies = don.assets.filter((a) => a.typeId === bpId).length;
          const realCapEx = Math.min(
            Math.round(don.cash * 0.45),
            Math.round((bp?.baseCapEx ?? 40_000) * Math.pow(1.45, sameCopies))
          );
          if (don.cash >= realCapEx + 25_000) {
            const usedCities = new Set(don.assets.map((a) => a.cityId));
            const candidateCity = bp?.agricultural
              ? bp.idealCities.find((cid) => !usedCities.has(cid)) || bp.idealCities[0] || don.homeCityId
              : CITIES.find(
                  (ct) => !usedCities.has(ct.id) && ct.unlockMinNetWorth <= don.netWorth
                )?.id || don.homeCityId;
            const nextSite = makeStarterFacility(
              don.id,
              bpId,
              candidateCity,
              1,
              state.day,
              don.assets.length + 1
            );
            nextSite.investedCapEx = realCapEx;
            nextSite.garrison = Math.max(2, desiredGarrisonBase);
            don.cash = Math.max(10_000, don.cash - realCapEx);
            // Same 55% asset equity accounting as player buyAsset (45% depreciation into equity)
            don.netWorth = Math.max(10_000, don.netWorth - Math.round(realCapEx * 0.45));
            rSync.netWorth = don.netWorth;
            don.assets.push(nextSite);
            don.lastExpandedDay = state.day;
            logs.push({
              type: 'rival',
              ar: `توسّع مافيا! استثمر ${withDonTitleAr(don.nameAr)} $${realCapEx.toLocaleString('en-US')} لافتتاح منشأة إنتاج جديدة (#${don.assets.length}) في ${CITY_MAP[nextSite.cityId]?.nameAr || nextSite.cityId}!`,
              en: `Cartel Expansion! ${withDonTitleEn(don.nameEn)} invested $${realCapEx.toLocaleString('en-US')} to open facility #${don.assets.length} in ${CITY_MAP[nextSite.cityId]?.nameEn || nextSite.cityId}!`,
            });
          }
        } else {
          // Option B: Upgrade an existing facility's Tier (1 -> 4) with REAL cash cost!
          const upgradable = don.assets.find((a) => a.sealedDaysLeft <= 0 && a.tier < 4);
          if (upgradable) {
            const upgradeThreshold = 120_000 * Math.pow(2.2, upgradable.tier);
            const bp = ASSET_BLUEPRINT_MAP[upgradable.typeId];
            const upgCost = Math.min(
              Math.round(don.cash * 0.4),
              Math.round((bp?.baseCapEx ?? 40_000) * 0.65 * upgradable.tier)
            );
            if (don.netWorth >= upgradeThreshold && don.cash >= upgCost + 20_000) {
              don.cash = Math.max(10_000, don.cash - upgCost);
              don.netWorth = Math.max(10_000, don.netWorth - Math.round(upgCost * 0.45));
              rSync.netWorth = don.netWorth;
              upgradable.investedCapEx += upgCost;
              upgradable.tier += 1;
              upgradable.garrison = Math.min(8, Math.max(upgradable.garrison + 1, upgradable.tier + 1));
              upgradable.storedPurity = upgradable.tier >= 2 ? 1.12 : 1.0;
              don.lastExpandedDay = state.day;
            }
          }
        }
      }
    }

    // v4.8.0 + v6.0.3 Law 4.0 Grand Symmetry: AI Dons build real Agency Case Files, bribe Local PD Payroll, suffer Federal RICO Indictments, & frame enemies!
    const rLaw = nextRand(rng);
    rng = rLaw.nextState;
    const prevDonHeat = Math.max(0, Math.min(100, don.heat ?? 0));
    const heatGen =
      activeDonAssets.length * 1.4 +
      (isAtWarWithAny ? 3.2 : 0) +
      (don.aiStrategyTag === 'militarist' ? 1.5 : 0);
    const heatCool = don.disruptedDaysLeft > 0 ? 4.5 : 2.6;
    let nextDonHeat = Math.max(0, Math.min(100, Math.round((prevDonHeat + heatGen - heatCool) * 10) / 10));
    let nextDonWp = Math.max(0, Math.min(2500, don.wantedPoints ?? 0));
    let pdCase = Math.max(0, Math.min(100, don.agencyCases?.local_pd ?? 0));
    let fbiCase = Math.max(0, Math.min(100, don.agencyCases?.fbi ?? 0));
    let deaCase = Math.max(0, Math.min(100, don.agencyCases?.customs_dea ?? 0));
    let interpolCase = Math.max(0, Math.min(100, don.agencyCases?.interpol ?? 0));
    let payrollUntil = don.precinctPayrollUntilDay ?? 0;
    const operatesIntl =
      Boolean(CITY_MAP[don.cityId]?.isInternational) ||
      activeDonAssets.some((a) => Boolean(CITY_MAP[a.cityId]?.isInternational));

    if (nextDonHeat >= 45 || isAtWarWithAny) {
      pdCase = Math.min(100, pdCase + (nextDonHeat >= 70 ? 4 : 2));
      if (operatesIntl) {
        deaCase = Math.min(100, deaCase + (nextDonHeat >= 70 ? 4 : 2));
      }
      if (nextDonWp >= 300 || activeDonAssets.length >= 2 || isAtWarWithAny) {
        fbiCase = Math.min(100, fbiCase + (isAtWarWithAny ? 4 : 2));
        if (operatesIntl && (nextDonWp >= 600 || nextDonHeat >= 75)) {
          interpolCase = Math.min(100, interpolCase + 3);
        }
      }
    } else if (nextDonHeat <= 22) {
      pdCase = Math.max(0, pdCase - 1);
      fbiCase = Math.max(0, fbiCase - 1);
      deaCase = Math.max(0, deaCase - 1);
      interpolCase = Math.max(0, interpolCase - 1);
    }

    if (pdCase >= 45 && payrollUntil <= state.day && don.cash >= 30_000) {
      don.cash = Math.max(2_000, don.cash - 14_000);
      don.netWorth = Math.max(2_000, don.netWorth - 14_000);
      rSync.netWorth = don.netWorth;
      payrollUntil = state.day + 5;
      pdCase = Math.max(0, pdCase - 14);
    }

    const aiPayrollActive = payrollUntil > state.day;
    const fbiIndicted = fbiCase >= 95 && don.disruptedDaysLeft <= 0;
    const deaIndicted = deaCase >= 90 && don.disruptedDaysLeft <= 0;
    const interpolIndicted = interpolCase >= 95 && don.disruptedDaysLeft <= 0;
    const agencyIndicted = fbiIndicted || deaIndicted || interpolIndicted;
    if (agencyIndicted || (nextDonHeat >= 62 && don.disruptedDaysLeft <= 0)) {
      const baseBust = agencyIndicted ? 1.0 : nextDonHeat >= 80 ? 0.3 : 0.16;
      const bustChance = agencyIndicted ? 1.0 : aiPayrollActive ? baseBust * 0.75 : baseBust;
      if (rLaw.value < bustChance) {
        const seizeRate = fbiIndicted ? 0.25 : 0.18;
        const seized = Math.min(don.cash, computeElasticProgressiveValue(don.cash, seizeRate, { floor: 0, roundStep: 100 }));
        don.cash = Math.max(2_000, don.cash - seized);
        don.netWorth = Math.max(2_000, don.netWorth - seized);
        rSync.netWorth = don.netWorth;
        nextDonHeat = Math.max(10, Math.round(nextDonHeat - 25));
        nextDonWp = Math.min(2500, nextDonWp + (fbiIndicted ? 150 : 120));
        don.disruptedDaysLeft = Math.max(don.disruptedDaysLeft, fbiIndicted ? 5 : 3);
        rSync.disruptedDaysLeft = don.disruptedDaysLeft;
        const sealsToApply = fbiIndicted ? 2 : 1;
        let sealedSites = 0;
        let bustCityId = don.cityId;
        for (const site of don.assets) {
          if (sealedSites >= sealsToApply) break;
          if (site.sealedDaysLeft <= 0) {
            site.sealedDaysLeft = fbiIndicted ? 6 : 4;
            site.storedQty = 0;
            bustCityId = site.cityId;
            sealedSites += 1;
          }
        }
        if (fbiIndicted) fbiCase = 25;
        if (deaIndicted) deaCase = 20;
        if (interpolIndicted) interpolCase = 25;
        if (!agencyIndicted) {
          pdCase = Math.max(0, pdCase - 35);
        }
        const bustCity = CITY_MAP[bustCityId];
        don.lastActionAr = fbiIndicted
          ? `لائحة اتهام RICO فيدرالية — تجميد أصول وتعطيل (${don.disruptedDaysLeft}ي)!`
          : `تعرّض لمداهمة فيدرالية — قوافله معطّلة (${don.disruptedDaysLeft}ي متبقية).`;
        don.lastActionEn = fbiIndicted
          ? `Federal RICO Indictment — assets frozen & disrupted (${don.disruptedDaysLeft}d)!`
          : `Hit by Federal Raid — supply convoys disrupted (${don.disruptedDaysLeft}d left).`;
        rSync.lastActionAr = don.lastActionAr;
        rSync.lastActionEn = don.lastActionEn;
        logs.push({
          type: 'rival',
          ar: fbiIndicted
            ? `لائحة اتهام RICO! أسقط الـ FBI شبكة ${don.nameAr} في ${bustCity?.nameAr || don.cityId} وصادر $${seized.toLocaleString('en-US')} وشمّع ${sealedSites} منشأة!`
            : `ضربة فيدرالية لدون منافس! داهمت السلطات شبكة ${don.nameAr} في ${bustCity?.nameAr || don.cityId} وصادرت $${seized.toLocaleString('en-US')}${sealedSites > 0 ? ' وشمّعت منشأته 4 أيام' : ''}!`,
          en: fbiIndicted
            ? `FEDERAL RICO INDICTMENT! FBI hit ${don.nameEn} in ${bustCity?.nameEn || don.cityId}, seizing $${seized.toLocaleString('en-US')} & sealing ${sealedSites} site(s)!`
            : `FEDERAL RAID ON RIVAL DON! Authorities busted ${don.nameEn} in ${bustCity?.nameEn || don.cityId}, seizing $${seized.toLocaleString('en-US')}${sealedSites > 0 ? ' & sealing a site for 4d' : ''}!`,
        });
      }
    } else if (nextDonHeat <= 20 && nextDonWp > 0) {
      nextDonWp = Math.max(0, nextDonWp - 4);
    }

    // Symmetric AI RICO Framing against Player (hostile cunning Don pays $28K to divert FBI onto Player!)
    if (
      !incomingAiRico &&
      !state.spectatorMode &&
      state.day >= 14 &&
      don.relation <= -30 &&
      (don.archetype === 'snitch' || don.archetype === 'ghost' || don.archetype === 'shark') &&
      fbiCase >= 35 &&
      don.cash >= 45_000 &&
      state.day >= (don.ricoCooldownUntil ?? 1)
    ) {
      const rFrame = nextRand(rng);
      rng = rFrame.nextState;
      if (rFrame.value < 0.14) {
        don.cash = Math.max(2_000, don.cash - 28_000);
        don.netWorth = Math.max(2_000, don.netWorth - 28_000);
        rSync.netWorth = don.netWorth;
        fbiCase = Math.max(0, fbiCase - 20);
        don.ricoCooldownUntil = state.day + 12;
        incomingAiRico = {
          fromDonId: don.id,
          fromNameAr: don.nameAr,
          fromNameEn: don.nameEn,
          fbiCaseAdd: 16,
          wpAdd: 95,
        };
      }
    }

    don.heat = nextDonHeat;
    don.wantedPoints = nextDonWp;
    don.agencyCases = { local_pd: pdCase, fbi: fbiCase, customs_dea: deaCase, interpol: interpolCase };
    don.precinctPayrollUntilDay = payrollUntil;

    if (don.sponsorId === actorId) {
      const rate = don.tributeRate ?? 0.12;
      const rawTribute = computeElasticProgressiveValue(don.netWorth, 0.008 * rate, { floor: 400, roundStep: 100 });
      // v6.9.0 Grand Symmetry: Vassal Don tribute MUST be deducted from the Don's real treasury (zero printed cash!)
      const paidTribute = Math.min(rawTribute, Math.max(0, don.cash));
      if (paidTribute > 0) {
        don.cash = Math.max(0, don.cash - paidTribute);
        don.netWorth = Math.max(0, don.netWorth - paidTribute);
        rSync.netWorth = don.netWorth;
        tributeDirtyCashDelta += paidTribute;
      }

      let loy = don.sponsorLoyalty ?? 70;
      let amb = don.ambition ?? 25;
      if (rate >= 0.2) {
        loy -= 3;
        amb += 4;
      } else if (rate <= 0.06) {
        loy += 3;
        amb -= 3;
      } else {
        loy += 1;
      }
      if (don.netWorth >= playerNw * 0.75 || (playerFp > 0 && don.firepower >= playerFp * 0.75)) {
        amb += 2;
        loy -= 1;
      }
      if (playerUwScore <= -875) {
        loy -= 1;
      }
      don.sponsorLoyalty = Math.max(0, Math.min(100, loy));
      don.ambition = Math.max(0, Math.min(100, amb));

      if (
        don.ambition >= SPONSORSHIP_CONFIG.betrayalTriggerAmbition &&
        don.sponsorLoyalty <= SPONSORSHIP_CONFIG.betrayalTriggerLoyalty
      ) {
        don.sponsorId = null;
        don.relation = Math.max(-100, don.relation - 55);
        rSync.relation = don.relation;
        rSync.bribedForElection = false;
        don.bribedForElection = false;
        don.lastActionAr = 'انقلب عليك وأعلن استقلاله التام عن رعايتك!';
        don.lastActionEn = 'Betrayed your patronage and declared full independence!';
        rSync.lastActionAr = don.lastActionAr;
        rSync.lastActionEn = don.lastActionEn;
        logs.push({
          type: 'danger',
          ar: `انقلاب في المافيا! الدون «${don.nameAr}» تمرّد على رعايتك وأوقف الإتاوة بعد تصاعد طموحه وتراجع ولائه!`,
          en: `SYNDICATE BETRAYAL! Don "${don.nameEn}" broke free from your patronage after ambition outgrew loyalty!`,
        });
      }
    }

    nextDons[id] = don;
  }

  // 2. Simulate Rising Crews organically
  const nextRising: Record<string, SyndicateActor> = {};
  let nextPetition: CommissionPetition | null = world.pendingPetition;
  let expiredPetitionCrewId: string | null = null;

  if (nextPetition && state.day > nextPetition.expiresDay) {
    const expCrew = world.risingCrews[nextPetition.crewId];
    expiredPetitionCrewId = nextPetition.crewId;
    if (expCrew) {
      logs.push({
        type: 'info',
        ar: `انتهت مهلة التصويت لطلب انضمام «${expCrew.nameAr}» وتأجّل طلبه 15 يومًا.`,
        en: `Membership vote for "${expCrew.nameEn}" expired without quorum; deferred 15 days.`,
      });
    }
    nextPetition = null;
  }

  for (const [id, rawCrew] of Object.entries(world.risingCrews)) {
    const rRoll = nextRand(rng);
    rng = rRoll.nextState;

    // BL-04 Fix: Apply the 15-day deferral cooldown to the expired petition's crew BEFORE re-evaluating petitions!
    const crew: SyndicateActor = {
      ...rawCrew,
      ...(id === expiredPetitionCrewId
        ? {
            nextPetitionDay: state.day + DON_MEMBERSHIP_REQUIREMENTS.rejectionCooldownDays,
            lastActionAr: `انتهت مهلة تصويت المجلس — تأجّل الترشح ${DON_MEMBERSHIP_REQUIREMENTS.rejectionCooldownDays} يومًا.`,
            lastActionEn: `Commission ballot expired — regrouping for ${DON_MEMBERSHIP_REQUIREMENTS.rejectionCooldownDays}d.`,
          }
        : {}),
      assets: rawCrew.assets.map((a) => ({ ...a })),
    };

    const aiProfCrew = getDonAiProfile(state.difficulty);
    // v4.6.0 Symmetric AI Patronage: AI Dons pay the EXACT same $35K cost, $80K NW gate, & maxActiveVassals (2) cap as the player!
    if (
      !crew.sponsorId &&
      state.day >= 12 &&
      aiProfCrew.sponsorRisingChance > 0 &&
      rRoll.value < aiProfCrew.sponsorRisingChance
    ) {
      const countVassalsFor = (pid: string): number =>
        Object.values(nextDons).filter((a) => a.sponsorId === pid).length +
        Object.values(nextRising).filter((a) => a.sponsorId === pid).length +
        Object.values(world.risingCrews).filter((a) => !nextRising[a.id] && a.id !== id && a.sponsorId === pid).length;

      const richPatron = Object.values(nextDons)
        .filter((d) => {
          const aiSpFee = getSponsorCrewCost(state, crew, d.netWorth);
          return (
            d.disruptedDaysLeft <= 0 &&
            d.netWorth >= Math.max(180_000, SPONSORSHIP_CONFIG.minPatronNetWorth) &&
            d.cash >= aiSpFee + 25_000 &&
            countVassalsFor(d.id) < SPONSORSHIP_CONFIG.maxActiveVassals
          );
        })
        .sort((a, b) => b.netWorth - a.netWorth)[0];
      if (richPatron) {
        const aiSponsorFee = getSponsorCrewCost(state, crew, richPatron.netWorth);
        richPatron.cash = Math.max(0, richPatron.cash - aiSponsorFee);
        richPatron.netWorth = Math.max(0, richPatron.netWorth - aiSponsorFee);
        const rPatronSync = rivalMap.get(richPatron.id);
        if (rPatronSync) rPatronSync.netWorth = richPatron.netWorth;

        crew.sponsorId = richPatron.id;
        crew.sponsorLoyalty = SPONSORSHIP_CONFIG.initialLoyalty;
        crew.ambition = SPONSORSHIP_CONFIG.initialAmbition;
        crew.tributeRate = 0.12;
        crew.cash += SPONSORSHIP_CONFIG.crewCashGrant;
        crew.firepower += SPONSORSHIP_CONFIG.crewFirepowerBoost;
        crew.enforcers += SPONSORSHIP_CONFIG.crewEnforcersBoost;
        logs.push({
          type: 'rival',
          ar: `تحالف سفلي! دفع ${withDonTitleAr(richPatron.nameAr)} $${aiSponsorFee.toLocaleString('en-US')} لتبنّي العصابة الصاعدة «${crew.nameAr}» كذراع تابعة له.`,
          en: `Underworld Alliance! ${withDonTitleEn(richPatron.nameEn)} paid $${aiSponsorFee.toLocaleString('en-US')} to sponsor Rising Crew "${crew.nameEn}".`,
        });
      }
    }

    const sponsoredBoost = crew.sponsorId ? 1.28 : 1.0;
    // v4.1.0: Balanced gradual Rising Crew income (never outpaces Commission Dons 10x early)
    const grossCrewProfit = Math.round(
      (2_400 + crew.assets.length * 3_600 + rRoll.value * 2_400) *
        Math.min(1.55, rivalGrowthMult) *
        sponsoredBoost
    );
    // v6.10.0 Grand Symmetry: Rising Crews pay real facility OpEx, gang wages & face real street Heat busts!
    const crewOpEx = crew.assets.reduce((sum, a) => {
      const bp = ASSET_BLUEPRINT_MAP[a.typeId];
      return sum + (bp && !a.mothballed && a.sealedDaysLeft <= 0 ? Math.round(bp.baseDailyOpEx * Math.max(1, a.tier) * 0.65) : 0);
    }, 0);
    const crewWages = Math.max(0, Math.round(crew.enforcers * 65));
    const dailyProfit = Math.max(0, grossCrewProfit - crewOpEx - crewWages);
    crew.cash = Math.max(0, crew.cash + grossCrewProfit - crewOpEx - crewWages);
    const nextCrewHeat = Math.max(
      0,
      Math.min(100, Math.round(((crew.heat ?? 8) + (crew.assets.length > 0 ? 2.2 : 1.1) - 1.8) * 10) / 10)
    );
    crew.heat = nextCrewHeat;
    if (nextCrewHeat >= 65 && rRoll.value < 0.14 && crew.cash >= 10_000) {
      const crewSeized = Math.round(crew.cash * 0.15);
      crew.cash = Math.max(2_000, crew.cash - crewSeized);
      crew.heat = Math.max(15, nextCrewHeat - 25);
    }

    if (crew.assets.length === 0 && crew.cash >= 90_000) {
      const bpId = ARCHETYPE_DEFAULT_BLUEPRINT[crew.archetype] || 'cannabis_estate';
      const bp = ASSET_BLUEPRINT_MAP[bpId];
      const cost = Math.min(crew.cash - 15_000, bp.baseCapEx);
      crew.cash = Math.max(15_000, crew.cash - Math.max(25_000, cost));
      crew.assets.push(makeStarterFacility(crew.id, bpId, crew.homeCityId, 1, state.day, 1));
      crew.lastActionAr = `أسّس أول منشأة (${bp.nameAr}) استعدادًا للترشح للمجلس.`;
      crew.lastActionEn = `Built their first ${bp.nameEn} on the road to a Commission seat.`;
    }

    if (crew.firepower < 220 && crew.cash >= 20_000 && rRoll.value > 0.35) {
      crew.firepower += Math.round(5 + rRoll.value * 6);
      crew.enforcers = Math.max(crew.enforcers, Math.round(crew.firepower / 22));
      crew.cash -= 2_500;
    }

    const assetEq = crew.assets.reduce((s, a) => s + Math.round(a.investedCapEx * 0.65), 0);
    const seatedDons = Object.values(nextDons);
    const minDonNw =
      seatedDons.length > 0
        ? Math.min(...seatedDons.map((d) => (Number.isFinite(d.netWorth) && d.netWorth > 0 ? d.netWorth : 1_500_000)))
        : 35_000_000;
    const risingCap = Math.max(1_200_000, Math.min(35_000_000, Math.round(minDonNw * 0.85)));
    const uncappedNw = Math.max(crew.cash, crew.cash + assetEq);
    if (uncappedNw > risingCap) {
      crew.cash = Math.max(50_000, risingCap - assetEq);
    }
    crew.netWorth = Math.min(risingCap, uncappedNw);

    if (crew.sponsorId === actorId) {
      const rate = crew.tributeRate ?? 0.12;
      const trib = Math.max(250, Math.round(dailyProfit * rate));
      tributeDirtyCashDelta += trib;
      crew.cash = Math.max(5_000, crew.cash - trib);

      let loy = crew.sponsorLoyalty ?? 75;
      let amb = crew.ambition ?? 20;
      if (rate >= 0.2) {
        loy -= 3;
        amb += 4;
      } else if (rate <= 0.06) {
        loy += 3;
        amb -= 3;
      } else {
        loy += 1;
      }
      if (crew.netWorth >= playerNw * 0.75) {
        amb += 2;
      }
      crew.sponsorLoyalty = Math.max(0, Math.min(100, loy));
      crew.ambition = Math.max(0, Math.min(100, amb));

      if (
        crew.ambition >= SPONSORSHIP_CONFIG.betrayalTriggerAmbition &&
        crew.sponsorLoyalty <= SPONSORSHIP_CONFIG.betrayalTriggerLoyalty
      ) {
        crew.sponsorId = null;
        crew.relation = Math.max(-100, crew.relation - 45);
        crew.lastActionAr = 'انشق عن رعايتك وقرر شق طريقه منفردًا!';
        crew.lastActionEn = 'Broke away from your patronage to carve their own path!';
        logs.push({
          type: 'danger',
          ar: `انشقاق عصابة صاعدة! «${crew.nameAr}» أنهت ولاءها لك بعد تصاعد الطموح والضغط!`,
          en: `VASSAL BREAKAWAY! Rising Crew "${crew.nameEn}" renounced your patronage!`,
        });
      }
    } else if (crew.sponsorId && nextDons[crew.sponsorId]) {
      // v4.6.0 Symmetric AI Vassal Economics & Breakaway Risk
      const aiPatron = nextDons[crew.sponsorId];
      const trib = Math.max(250, Math.round(dailyProfit * (crew.tributeRate ?? 0.12)));
      crew.cash = Math.max(5_000, crew.cash - trib);
      aiPatron.cash += trib;
      aiPatron.netWorth += trib;
      const rPat = rivalMap.get(aiPatron.id);
      if (rPat) rPat.netWorth = aiPatron.netWorth;

      let loy = crew.sponsorLoyalty ?? 75;
      let amb = crew.ambition ?? 20;
      if (aiPatron.disruptedDaysLeft > 0) {
        loy -= 3;
        amb += 3;
      }
      if (crew.netWorth >= aiPatron.netWorth * 0.75) {
        amb += 2;
        loy -= 1;
      }
      crew.sponsorLoyalty = Math.max(0, Math.min(100, loy));
      crew.ambition = Math.max(0, Math.min(100, amb));
      if (
        crew.ambition >= SPONSORSHIP_CONFIG.betrayalTriggerAmbition &&
        crew.sponsorLoyalty <= SPONSORSHIP_CONFIG.betrayalTriggerLoyalty
      ) {
        crew.sponsorId = null;
        crew.lastActionAr = `انشق عن رعاية ${aiPatron.nameAr} وأصبح مستقلًا!`;
        crew.lastActionEn = `Broke away from ${aiPatron.nameEn}'s patronage!`;
        logs.push({
          type: 'info',
          ar: `انشقاق داخل كارتيل منافس! العصابة الصاعدة «${crew.nameAr}» أنهت ولاءها لـ ${aiPatron.nameAr}!`,
          en: `RIVAL VASSAL BREAKAWAY! Rising Crew "${crew.nameEn}" renounced ${aiPatron.nameEn}'s patronage!`,
        });
      }
    } else if (crew.sponsorId && crew.sponsorId !== actorId && !nextDons[crew.sponsorId]) {
      // Patron Don was eliminated -> vassal automatically becomes free!
      crew.sponsorId = null;
    }

    const aliveDonCount = Object.keys(nextDons).length;
    const reqCheck = checkDonRequirements(crew, state.day);
    const canPetitionInMode =
      modeCfg.allowVacuumEmergence || aliveDonCount >= 3;
    if (
      !nextPetition &&
      canPetitionInMode &&
      aliveDonCount < DON_MEMBERSHIP_REQUIREMENTS.maxActiveDons &&
      reqCheck.eligible &&
      state.day >= (crew.nextPetitionDay ?? 1)
    ) {
      if (state.spectatorMode) {
        // v4.3.0 Spectator Mode: AI Commission Dons auto-vote on Rising Crew admission!
        const aliveList = Object.values(nextDons);
        const aiTotal = Math.max(1, aliveList.length);
        const aiReq = getRequiredMajorityVotes(aiTotal);
        let yesVotes = 0;
        for (const don of aliveList) {
          const rVote = nextRand(rng);
          rng = rVote.nextState;
          const sameHome = don.homeCityId === crew.homeCityId;
          const overlaps = don.specialtyCommodities.some((c) => crew.specialtyCommodities.includes(c));
          const yesProb = sameHome ? 0.35 : overlaps ? 0.5 : 0.72;
          if (rVote.value < yesProb) yesVotes += 1;
        }
        if (yesVotes >= aiReq || aliveList.length === 0) {
          const promotedDon: SyndicateActor = {
            ...crew,
            tier: 'don',
            joinedCommissionDay: state.day,
            commissionGraceUntilDay: state.day + DON_MEMBERSHIP_REQUIREMENTS.gracePeriodDays,
            influence: Math.max(16, crew.influence + 10),
            lastActionAr: 'انضم رسميًا لمجلس الدونات بتصويت العائلات!',
            lastActionEn: 'Admitted to the Commission as a full Don by AI vote!',
          };
          nextDons[crew.id] = promotedDon;
          nextRivals.push({
            id: promotedDon.id,
            nameAr: promotedDon.nameAr,
            nameEn: promotedDon.nameEn,
            roleAr: promotedDon.roleAr,
            roleEn: promotedDon.roleEn,
            archetype: promotedDon.archetype,
            cityId: promotedDon.cityId,
            homeCityId: promotedDon.homeCityId,
            specialtyCommodities: promotedDon.specialtyCommodities,
            netWorth: promotedDon.netWorth,
            influence: promotedDon.influence,
            relation: 0,
            bribedForElection: false,
            marketPower: rivalGrowthMult,
            disruptedDaysLeft: 0,
            lastActionAr: promotedDon.lastActionAr,
            lastActionEn: promotedDon.lastActionEn,
          });
          logs.push({
            type: 'rival',
            ar: `صعود دون جديد! وافق المجلس (${yesVotes}/${aiTotal}) على انضمام «${crew.nameAr}» كـ Don رسمي!`,
            en: `NEW DON CROWNED! The Commission voted (${yesVotes}/${aiTotal}) to admit "${crew.nameEn}" as a full Don!`,
          });
          continue;
        } else {
          crew.nextPetitionDay = state.day + DON_MEMBERSHIP_REQUIREMENTS.rejectionCooldownDays;
          logs.push({
            type: 'info',
            ar: `رفض المجلس (${yesVotes}/${aiTotal}) طلب انضمام «${crew.nameAr}» وأجّله 15 يومًا.`,
            en: `Commission rejected "${crew.nameEn}"'s petition (${yesVotes}/${aiTotal}); deferred 15 days.`,
          });
        }
      } else {
        const totalVoters = 1 + aliveDonCount;
        const requiredVotes = getRequiredMajorityVotes(totalVoters);
        nextPetition = {
          id: `pet-${crew.id}-${state.day}`,
          crewId: crew.id,
          crewNameAr: crew.nameAr,
          crewNameEn: crew.nameEn,
          proposedDay: state.day,
          expiresDay: state.day + DON_MEMBERSHIP_REQUIREMENTS.petitionLifetimeDays,
          requiredVotes,
          totalVoters,
          playerVote: null,
        };
        crew.lastActionAr = `طلب انضمام للمجلس قيد التصويت الآن (${requiredVotes}/${totalVoters} أصوات مطلوبة)!`;
        crew.lastActionEn = `Commission admission ballot active now (${requiredVotes}/${totalVoters} votes required)!`;
        logs.push({
          type: 'rival',
          ar: `طلب انضمام للمجلس! استوفت العصابة الصاعدة «${crew.nameAr}» كل شروط الـ Don وتطلب تصويت الأغلبية (${requiredVotes}/${totalVoters}) في قسم المافيا.`,
          en: `COMMISSION PETITION! Rising Crew "${crew.nameEn}" met all Don requirements and requests a strict majority vote (${requiredVotes}/${totalVoters}) in the Mafia Hub.`,
        });
      }
    }

    nextRising[id] = crew;
  }

  // 3. Replenish Rising Crews randomly (seeded) from remaining RESERVE_SYNDICATES
  const usedIds = new Set(world.usedReserveIds);
  if (Object.keys(nextRising).length < 3 && state.day % 12 === 0) {
    const candidates = RESERVE_SYNDICATES.filter(
      (s) => !usedIds.has(s.id) && !nextDons[s.id] && !nextRising[s.id]
    );
    const rPick = nextRand(rng);
    rng = rPick.nextState;
    const nextSpec =
      candidates.length > 0 ? candidates[Math.floor(rPick.value * candidates.length)] : undefined;
    if (nextSpec) {
      nextRising[nextSpec.id] = buildRisingCrewFromSpec(nextSpec, state.day, state.difficulty);
      usedIds.add(nextSpec.id);
      logs.push({
        type: 'info',
        ar: `ظهور عصابة صاعدة جديدة: «${nextSpec.nameAr}» في ${CITY_MAP[nextSpec.homeCityId]?.nameAr || nextSpec.homeCityId}.`,
        en: `New Rising Crew emerged: "${nextSpec.nameEn}" in ${CITY_MAP[nextSpec.homeCityId]?.nameEn || nextSpec.homeCityId}.`,
      });
    }
  }

  return {
    nextWorld: {
      dons: nextDons,
      risingCrews: nextRising,
      fallenSyndicates: world.fallenSyndicates,
      pendingPetition: nextPetition,
      usedReserveIds: Array.from(usedIds),
    },
    nextRivals,
    tributeDirtyCashDelta,
    nextSaturation,
    incomingAiRico,
    logs,
  };
}

import { getModeConfig } from '../data/modes';
import { isLayingLow } from './heatOps';
import { recordLedger } from './ledger';
import { getNetWorth } from './market';
import { getActorOathbreakerUntil, setActorOathbreakerUntil } from './treatyQueries';
import {
  clamp,
  formatUsd,
  isActionCrisisLocked,
  safeNonNeg,
  safeNonNegInt,
  withDonTitleAr,
  withDonTitleEn,
} from './mathGuards';
import { nextRand } from './prng';
import { isCommissionGraceActive, normalizeSyndicateWorldState } from './syndicates';
import {
  AssassinationMode,
  BloodAlliance,
  CallToArmsRequest,
  CartelWar,
  CasusBelliRecord,
  GameState,
  StrikeApproach,
  SyndicateActor,
} from './types';
import { shiftUnderworldRep } from './underworld';
import {
  WARFARE_CONFIG,
  WARFARE_CONSTANTS,
  appendWarLog,
  isAtWar,
  normalizeWarfareState,
  spendWarFunds,
} from './warfareCore';

export const DIPLOMACY_CONFIG = {
  maxAlliancesPerActor: 2,
  minRelationForAlliance: 45,
  commonEnemyMinRelationForAlliance: 25,
  commonEnemyAllianceDiscount: 0.5,
  commonEnemyThresholdRel: -25,
  enemyOfMyEnemyRelBoost: 15,
  enemyOfMyFriendRelPenalty: -45,
  oathbreakerDurationDays: 20,
  oathbreakerRelationPenalty: -50,
  oathbreakerStandingPenalty: -140,
  callToArmsHonorBonus: 65,
  callToArmsRelBonus: 20,
  callToArmsWindowDays: 3,
  remoteAssassinationCooldownDays: 5,
  counterHitWindowDays: 5,
  counterHitOddsBonusPct: 12,
  ratios: {
    reconRateOfDonNw: 0.02,
    reconFloor: 6_000,
    moleRateOfDonNw: 0.06,
    moleFloor: 18_000,
    policeLeakRateOfDonNw: 0.03,
    policeLeakFloor: 5_000,
    jointWarPactRateOfTargetNw: 0.06,
    jointWarPactFloor: 15_000,
    bloodAllianceRateOfCombinedNw: 0.025,
    bloodAllianceFloor: 6_000,
    directHitRateOfDonNw: 0.045,
    directHitRateOfPlayerNw: 0.01,
    directHitFloor: 6_000,
    remoteHitRateOfDonNw: 0.08,
    remoteHitRateOfPlayerNw: 0.02,
    remoteHitFloor: 14_000,
    aiHitRateOfPlayerNw: 0.04,
    aiHitRateOfDonNw: 0.015,
    aiHitFloor: 8_000,
    surgicalRateOfDonNw: 0.02,
    surgicalFloor: 5_000,
    insideJobRateOfDonNw: 0.05,
    insideJobFloor: 12_000,
    falseFlagRateOfDonNw: 0.05,
    falseFlagFloor: 15_000,
    ultimatumIndemnityDailyRate: 0.016,
    ultimatumIndemnityDailyFloor: 4_000,
    treatyIndemnityDailyRate: 0.02,
    treatyIndemnityDailyFloor: 5_000,
  },
} as const;

function round100(val: number): number {
  return Math.max(0, Math.round(val / 100) * 100);
}

export function getDonReconCost(don: Pick<SyndicateActor, 'netWorth'> | undefined): number {
  const nw = safeNonNeg(don?.netWorth);
  return Math.max(DIPLOMACY_CONFIG.ratios.reconFloor, round100(nw * DIPLOMACY_CONFIG.ratios.reconRateOfDonNw));
}

export function getCartelMoleCost(don: Pick<SyndicateActor, 'netWorth'> | undefined): number {
  const nw = safeNonNeg(don?.netWorth);
  return Math.max(DIPLOMACY_CONFIG.ratios.moleFloor, round100(nw * DIPLOMACY_CONFIG.ratios.moleRateOfDonNw));
}

export function getPoliceLeakCost(don: Pick<SyndicateActor, 'netWorth'> | undefined): number {
  const nw = safeNonNeg(don?.netWorth);
  return Math.max(DIPLOMACY_CONFIG.ratios.policeLeakFloor, round100(nw * DIPLOMACY_CONFIG.ratios.policeLeakRateOfDonNw));
}

export function getJointWarPactCost(targetDon: Pick<SyndicateActor, 'netWorth'> | undefined): number {
  const nw = safeNonNeg(targetDon?.netWorth);
  return Math.max(DIPLOMACY_CONFIG.ratios.jointWarPactFloor, round100(nw * DIPLOMACY_CONFIG.ratios.jointWarPactRateOfTargetNw));
}

export function getStrikeApproachPrepCost(
  don: Pick<SyndicateActor, 'netWorth'> | undefined,
  approach: StrikeApproach
): number {
  const nw = safeNonNeg(don?.netWorth);
  const r = DIPLOMACY_CONFIG.ratios;
  if (approach === 'shock_awe') return 0;
  if (approach === 'surgical') return Math.max(r.surgicalFloor, round100(nw * r.surgicalRateOfDonNw));
  if (approach === 'inside_job') return Math.max(r.insideJobFloor, round100(nw * r.insideJobRateOfDonNw));
  return Math.max(r.falseFlagFloor, round100(nw * r.falseFlagRateOfDonNw));
}

export function getAssassinationCost(
  state: GameState,
  targetDon: Pick<SyndicateActor, 'netWorth'> | undefined,
  mode: AssassinationMode,
  actorId: string = 'player'
): number {
  const donNw = safeNonNeg(targetDon?.netWorth);
  const playerNw = safeNonNeg(getNetWorth(state, actorId));
  const r = DIPLOMACY_CONFIG.ratios;
  if (mode === 'remote') {
    return Math.max(r.remoteHitFloor, round100(donNw * r.remoteHitRateOfDonNw + playerNw * r.remoteHitRateOfPlayerNw));
  }
  return Math.max(r.directHitFloor, round100(donNw * r.directHitRateOfDonNw + playerNw * r.directHitRateOfPlayerNw));
}

export function getAiAssassinationContractCost(
  state: GameState,
  aiDon: Pick<SyndicateActor, 'netWorth'>,
  actorId: string = 'player'
): number {
  const playerNw = safeNonNeg(getNetWorth(state, actorId));
  const donNw = safeNonNeg(aiDon.netWorth);
  const r = DIPLOMACY_CONFIG.ratios;
  return Math.max(r.aiHitFloor, round100(playerNw * r.aiHitRateOfPlayerNw + donNw * r.aiHitRateOfDonNw));
}

export function getUltimatumDailyIndemnity(don: Pick<SyndicateActor, 'netWorth'> | undefined): number {
  const nw = safeNonNeg(don?.netWorth);
  const r = DIPLOMACY_CONFIG.ratios;
  return Math.max(r.ultimatumIndemnityDailyFloor, Math.round((nw * r.ultimatumIndemnityDailyRate) / 500) * 500);
}

export function getTreatyDefaultDailyIndemnity(don: Pick<SyndicateActor, 'netWorth'> | undefined): number {
  const nw = safeNonNeg(don?.netWorth);
  const r = DIPLOMACY_CONFIG.ratios;
  return Math.max(r.treatyIndemnityDailyFloor, Math.round((nw * r.treatyIndemnityDailyRate) / 500) * 500);
}

function computeSeededPairRelation(a: SyndicateActor, b: SyndicateActor): number {
  let score = 0;
  if (a.homeCityId === b.homeCityId) score -= 28;
  const setA = new Set(a.specialtyCommodities || []);
  for (const c of b.specialtyCommodities || []) {
    if (setA.has(c)) score -= 12;
  }
  const pair = [a.archetype, b.archetype].sort().join(':');
  if (pair === 'enforcer:enforcer') score -= 22;
  else if (pair === 'enforcer:snitch') score -= 35;
  else if (pair === 'ghost:whale' || pair === 'shark:whale') score += 20;
  else if (pair === 'ghost:smuggler' || pair === 'smuggler:whale') score += 14;
  else if (pair === 'shark:snitch') score -= 18;
  return clamp(Math.round(score), -75, 45);
}

export function buildFullDonRelationsMatrix(
  state: GameState
): Record<string, Record<string, number>> {
  const wf = normalizeWarfareState(state.warfare);
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const dons = Object.values(world.dons);
  const existing = wf.donRelations || {};
  const matrix: Record<string, Record<string, number>> = {};

  for (const d of dons) {
    matrix[d.id] = { ...(existing[d.id] || {}) };
  }
  for (let i = 0; i < dons.length; i++) {
    for (let j = i + 1; j < dons.length; j++) {
      const a = dons[i];
      const b = dons[j];
      const curAB = matrix[a.id]?.[b.id];
      const curBA = matrix[b.id]?.[a.id];
      const baseVal =
        typeof curAB === 'number'
          ? curAB
          : typeof curBA === 'number'
          ? curBA
          : computeSeededPairRelation(a, b);
      matrix[a.id][b.id] = clamp(Math.round(baseVal), -100, 100);
      matrix[b.id][a.id] = clamp(Math.round(baseVal), -100, 100);
    }
  }
  return matrix;
}

export function getDonPairRelation(state: GameState, donA: string, donB: string): number {
  if (donA === donB) return 100;
  const wf = normalizeWarfareState(state.warfare);
  const direct = wf.donRelations?.[donA]?.[donB];
  if (typeof direct === 'number') return direct;
  const matrix = buildFullDonRelationsMatrix(state);
  return matrix[donA]?.[donB] ?? 0;
}

export function shiftDonPairRelation(
  matrix: Record<string, Record<string, number>>,
  donA: string,
  donB: string,
  delta: number
): Record<string, Record<string, number>> {
  if (donA === donB || !Number.isFinite(delta) || delta === 0) return matrix;
  const cur = matrix[donA]?.[donB] ?? 0;
  const nextVal = clamp(Math.round(cur + delta), -100, 100);
  return {
    ...matrix,
    [donA]: { ...(matrix[donA] || {}), [donB]: nextVal },
    [donB]: { ...(matrix[donB] || {}), [donA]: nextVal },
  };
}

export function getActorAllies(warfare: GameState['warfare'] | undefined, actorId: string): string[] {
  const wf = normalizeWarfareState(warfare);
  const out: string[] = [];
  for (const a of wf.bloodAlliances || []) {
    if (a.actorA === actorId && !out.includes(a.actorB)) out.push(a.actorB);
    else if (a.actorB === actorId && !out.includes(a.actorA)) out.push(a.actorA);
  }
  return out;
}

export function areBloodAllies(
  warfare: GameState['warfare'] | undefined,
  actorA: string,
  actorB: string
): boolean {
  const wf = normalizeWarfareState(warfare);
  return (wf.bloodAlliances || []).some(
    (a) =>
      (a.actorA === actorA && a.actorB === actorB) ||
      (a.actorA === actorB && a.actorB === actorA)
  );
}

export function getDonEnemies(state: GameState, donId: string): string[] {
  const wf = normalizeWarfareState(state.warfare);
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const matrix = buildFullDonRelationsMatrix(state);
  const out: string[] = [];
  for (const other of Object.values(world.dons)) {
    if (other.id === donId) continue;
    const rel = matrix[donId]?.[other.id] ?? 0;
    if (rel <= DIPLOMACY_CONFIG.commonEnemyThresholdRel || isAtWar(wf, donId, other.id, state.day)) {
      out.push(other.id);
    }
  }
  return out;
}

export function getCommonEnemies(
  state: GameState,
  donId: string,
  actorId: string = 'player'
): SyndicateActor[] {
  const wf = normalizeWarfareState(state.warfare);
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const matrix = buildFullDonRelationsMatrix(state);
  const common: SyndicateActor[] = [];

  for (const candidate of Object.values(world.dons)) {
    if (candidate.id === donId || candidate.id === actorId) continue;
    const isPlayerEnemy =
      candidate.relation <= DIPLOMACY_CONFIG.commonEnemyThresholdRel ||
      isAtWar(wf, actorId, candidate.id, state.day);
    if (!isPlayerEnemy) continue;
    const donRelToCandidate = matrix[donId]?.[candidate.id] ?? 0;
    const isDonEnemy =
      donRelToCandidate <= DIPLOMACY_CONFIG.commonEnemyThresholdRel ||
      isAtWar(wf, donId, candidate.id, state.day);
    if (isDonEnemy) {
      common.push(candidate);
    }
  }
  return common;
}

export function getBloodAllianceCost(
  state: GameState,
  targetDon: Pick<SyndicateActor, 'id' | 'netWorth'>,
  actorId: string = 'player'
): { cost: number; commonEnemyDiscount: boolean; commonEnemiesCount: number } {
  const playerNw = safeNonNeg(getNetWorth(state, actorId));
  const combined = safeNonNeg(targetDon.netWorth) + playerNw;
  const base = Math.max(
    DIPLOMACY_CONFIG.ratios.bloodAllianceFloor,
    round100(combined * DIPLOMACY_CONFIG.ratios.bloodAllianceRateOfCombinedNw)
  );
  const common = getCommonEnemies(state, targetDon.id, actorId);
  const discounted = common.length > 0;
  return {
    cost: discounted ? Math.max(3_000, round100(base * DIPLOMACY_CONFIG.commonEnemyAllianceDiscount)) : base,
    commonEnemyDiscount: discounted,
    commonEnemiesCount: common.length,
  };
}

export interface BloodAlliancePreview {
  eligible: boolean;
  cost: number;
  requiredRelation: number;
  currentRelation: number;
  commonEnemies: SyndicateActor[];
  commonEnemyDiscount: boolean;
  alreadyAllied: boolean;
  oathbreakerDaysLeft: number;
  lockReasonAr: string;
  lockReasonEn: string;
}

export function getBloodAlliancePreview(
  state: GameState,
  targetDonId: string,
  actorId: string = 'player'
): BloodAlliancePreview {
  const wf = normalizeWarfareState(state.warfare);
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const don = world.dons[targetDonId];
  const commonEnemies = don ? getCommonEnemies(state, targetDonId, actorId) : [];
  const price = don
    ? getBloodAllianceCost(state, don, actorId)
    : { cost: DIPLOMACY_CONFIG.ratios.bloodAllianceFloor, commonEnemyDiscount: false, commonEnemiesCount: 0 };
  const alreadyAllied = areBloodAllies(wf, actorId, targetDonId);
  const oathLeft = Math.max(0, getActorOathbreakerUntil(wf, actorId) - state.day);
  const requiredRelation =
    (commonEnemies.length > 0
      ? DIPLOMACY_CONFIG.commonEnemyMinRelationForAlliance
      : DIPLOMACY_CONFIG.minRelationForAlliance) + (oathLeft > 0 ? 25 : 0);
  const currentRelation = don?.relation ?? 0;
  const playerAllies = getActorAllies(wf, actorId);
  const donAllies = getActorAllies(wf, targetDonId);
  const totalFunds = safeNonNeg(state.dirtyCash) + safeNonNeg(state.cleanCash) + safeNonNeg(state.bank?.checking);

  let lockReasonAr = '';
  let lockReasonEn = '';
  if (isActionCrisisLocked(state) || isLayingLow(state)) {
    lockReasonAr = 'مقفل أثناء الأزمات أو الاختفاء.';
    lockReasonEn = 'Locked during crisis or Go Dark.';
  } else if (!don) {
    lockReasonAr = 'الدون غير موجود.';
    lockReasonEn = 'Target Don not found.';
  } else if (alreadyAllied) {
    lockReasonAr = 'أنت بالفعل في تحالف دم مع هذه العائلة.';
    lockReasonEn = 'Already in a Blood Alliance with this family.';
  } else if (isAtWar(wf, actorId, targetDonId, state.day)) {
    lockReasonAr = 'لا يمكن عقد تحالف أثناء حرب مفتوحة.';
    lockReasonEn = 'Cannot ally while at open war.';
  } else if (playerAllies.length >= DIPLOMACY_CONFIG.maxAlliancesPerActor) {
    lockReasonAr = `وصلت لسقف التحالفات (${DIPLOMACY_CONFIG.maxAlliancesPerActor} حلفاء كحد أقصى).`;
    lockReasonEn = `Max Blood Alliances reached (${DIPLOMACY_CONFIG.maxAlliancesPerActor} max).`;
  } else if (donAllies.length >= DIPLOMACY_CONFIG.maxAlliancesPerActor) {
    lockReasonAr = 'هذا الدون وصل بالفعل للحد الأقصى من الحلفاء (2).';
    lockReasonEn = 'This Don already has the maximum 2 Blood Allies.';
  } else if (currentRelation < requiredRelation) {
    lockReasonAr = `يتطلب علاقة ${requiredRelation}+ (علاقتك الحالية ${currentRelation})${oathLeft > 0 ? ' [عقوبة الغدر +25]' : ''}.`;
    lockReasonEn = `Requires ${requiredRelation}+ relation (currently ${currentRelation})${oathLeft > 0 ? ' [Oathbreaker +25]' : ''}.`;
  } else if (totalFunds < price.cost) {
    lockReasonAr = `تحتاج $${formatUsd(price.cost)} (نسبة من الثروة المشتركة) لعقد التحالف.`;
    lockReasonEn = `Need $${formatUsd(price.cost)} (ratio-scaled) to seal Blood Alliance.`;
  }

  return {
    eligible: lockReasonEn === '',
    cost: price.cost,
    requiredRelation,
    currentRelation,
    commonEnemies,
    commonEnemyDiscount: price.commonEnemyDiscount,
    alreadyAllied,
    oathbreakerDaysLeft: oathLeft,
    lockReasonAr,
    lockReasonEn,
  };
}

export function forgeBloodAlliance(
  state: GameState,
  targetDonId: string,
  actorId: string = 'player'
): GameState {
  const prev = getBloodAlliancePreview(state, targetDonId, actorId);
  if (!prev.eligible) return state;

  const paid = spendWarFunds(state, prev.cost);
  if (!paid) return state;

  const wf = normalizeWarfareState(state.warfare);
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const don = world.dons[targetDonId];
  if (!don) return state;

  const alliance: BloodAlliance = {
    id: `ally-${actorId}-${targetDonId}-${state.day}`,
    actorA: actorId,
    actorB: targetDonId,
    formedDay: state.day,
  };
  const nextRel = Math.min(100, don.relation + 15);
  const shareCash = Math.round(prev.cost * 0.5);

  let next: GameState = {
    ...state,
    dirtyCash: paid.dirtyCash,
    cleanCash: paid.cleanCash,
    bank: { ...state.bank, checking: paid.checking },
    rivals: state.rivals.map((rv) =>
      rv.id === targetDonId
        ? {
            ...rv,
            relation: nextRel,
            netWorth: safeNonNeg(rv.netWorth) + shareCash,
            lastActionAr: 'وقّع معك تحالف دم رسمي (دفاع مشترك واستخبارات كاملة).',
            lastActionEn: 'Sealed a formal Blood Alliance with you (Mutual Defense & Lv.3 Intel).',
          }
        : rv
    ),
    syndicateWorld: {
      ...world,
      dons: {
        ...world.dons,
        [targetDonId]: {
          ...don,
          relation: nextRel,
          cash: safeNonNeg(don.cash) + shareCash,
          netWorth: safeNonNeg(don.netWorth) + shareCash,
          lastActionAr: 'وقّع معك تحالف دم رسمي (دفاع مشترك واستخبارات كاملة).',
          lastActionEn: 'Sealed a formal Blood Alliance with you (Mutual Defense & Lv.3 Intel).',
        },
      },
    },
    warfare: {
      ...wf,
      donRelations: buildFullDonRelationsMatrix(state),
      bloodAlliances: [...(wf.bloodAlliances || []), alliance],
    },
  };

  next = shiftUnderworldRep(
    next,
    45,
    `توقيع تحالف دم مع ${withDonTitleAr(don.nameAr)}`,
    `Sealed Blood Alliance with ${withDonTitleEn(don.nameEn)}`
  );
  next = appendWarLog(
    next,
    'success',
    `تحالف دم رسمي! تحالفت مع ${withDonTitleAr(don.nameAr)} ($${formatUsd(prev.cost)}${prev.commonEnemyDiscount ? ' — خصم 50% عدو مشترك' : ''}) — استخبارات Lv.3 ودفاع مشترك (Call to Arms) مجاني!`,
    `BLOOD ALLIANCE SEALED! Allied with ${withDonTitleEn(don.nameEn)} ($${formatUsd(prev.cost)}${prev.commonEnemyDiscount ? ' — 50% Common Enemy discount' : ''}) — Lv.3 Intel & Free Call to Arms unlocked!`
  );
  return recordLedger(next, {
    category: 'empire',
    kind: 'war_blood_alliance',
    cityId: don.homeCityId,
    cashDelta: -prev.cost,
    titleAr: `تحالف دم مع ${don.nameAr}`,
    titleEn: `Blood Alliance with ${don.nameEn}`,
    detailAr: prev.commonEnemyDiscount ? 'خصم 50% (عدو عدوي صديقي)' : 'دفاع مشترك + استخبارات كاملة',
    detailEn: prev.commonEnemyDiscount ? '50% Common Enemy discount' : 'Mutual defense + full Lv.3 Intel',
    severity: 'positive',
  });
}

export function breakBloodAlliance(
  state: GameState,
  allyDonId: string,
  actorId: string = 'player'
): GameState {
  if (isActionCrisisLocked(state)) return state;
  const wf = normalizeWarfareState(state.warfare);
  if (!areBloodAllies(wf, actorId, allyDonId)) return state;

  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const don = world.dons[allyDonId];
  const nextAlliances = (wf.bloodAlliances || []).filter(
    (a) =>
      !(
        (a.actorA === actorId && a.actorB === allyDonId) ||
        (a.actorA === allyDonId && a.actorB === actorId)
      )
  );
  const nextRel = don ? Math.max(-100, don.relation - 45) : -45;
  const nextCta =
    wf.pendingCallToArms?.allyId === allyDonId ? null : wf.pendingCallToArms ?? null;

  let next: GameState = {
    ...state,
    rivals: state.rivals.map((rv) =>
      rv.id === allyDonId
        ? {
            ...rv,
            relation: nextRel,
            betrayedByPlayer: true,
            lastActionAr: 'فسختَ تحالف الدم معه ووسمك بالخيانة!',
            lastActionEn: 'You dissolved your Blood Alliance — marked as an Oathbreaker!',
          }
        : rv
    ),
    syndicateWorld: don
      ? {
          ...world,
          dons: {
            ...world.dons,
            [allyDonId]: {
              ...don,
              relation: nextRel,
              betrayedByPlayer: true,
              lastActionAr: 'فسختَ تحالف الدم معه ووسمك بالخيانة!',
              lastActionEn: 'You dissolved your Blood Alliance — marked as an Oathbreaker!',
            },
          },
        }
      : state.syndicateWorld,
    warfare: {
      ...wf,
      bloodAlliances: nextAlliances,
      pendingCallToArms: nextCta,
      ...setActorOathbreakerUntil(wf, actorId, state.day + 12),
    },
  };
  next = shiftUnderworldRep(
    next,
    -100,
    `فسخ تحالف الدم مع ${don?.nameAr || allyDonId}`,
    `Broke Blood Alliance with ${don?.nameEn || allyDonId}`
  );
  return appendWarLog(
    next,
    'warn',
    `فسخت تحالف الدم مع ${don?.nameAr || allyDonId} (-45 علاقة، -100 سمعة، ووصمة غادر 12 يومًا).`,
    `Dissolved Blood Alliance with ${don?.nameEn || allyDonId} (-45 relation, -100 Standing & 12d Oathbreaker).`
  );
}

export function applyDiplomaticRippleOnHostility(
  state: GameState,
  targetDonId: string,
  actorId: string = 'player',
  intensity: 'light' | 'heavy' = 'light'
): GameState {
  const wf = normalizeWarfareState(state.warfare);
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const targetDon = world.dons[targetDonId];
  if (!targetDon) return state;

  const matrix = buildFullDonRelationsMatrix(state);
  const nextDons = { ...world.dons };
  const nextGrievances = [...wf.grievances];
  let nextAlliances = [...(wf.bloodAlliances || [])];
  let oathbreakerUntil = safeNonNegInt(wf.oathbreakerUntilDay);

  const friendlyBoost =
    intensity === 'heavy'
      ? DIPLOMACY_CONFIG.enemyOfMyEnemyRelBoost + 5
      : DIPLOMACY_CONFIG.enemyOfMyEnemyRelBoost;
  const allyPenalty = DIPLOMACY_CONFIG.enemyOfMyFriendRelPenalty;
  const boostedNamesAr: string[] = [];
  const boostedNamesEn: string[] = [];
  const angeredAlliesAr: string[] = [];
  const angeredAlliesEn: string[] = [];

  if (areBloodAllies(wf, actorId, targetDonId)) {
    nextAlliances = nextAlliances.filter(
      (a) =>
        !(
          (a.actorA === actorId && a.actorB === targetDonId) ||
          (a.actorA === targetDonId && a.actorB === actorId)
        )
    );
    oathbreakerUntil = Math.max(oathbreakerUntil, state.day + DIPLOMACY_CONFIG.oathbreakerDurationDays);
  }

  const targetAllies = new Set(getActorAllies({ ...wf, bloodAlliances: nextAlliances }, targetDonId));

  for (const [id, d] of Object.entries(nextDons)) {
    if (id === targetDonId || id === actorId) continue;
    if (targetAllies.has(id)) {
      const nextRel = Math.max(-100, d.relation + allyPenalty);
      nextDons[id] = { ...d, relation: nextRel };
      angeredAlliesAr.push(d.nameAr);
      angeredAlliesEn.push(d.nameEn);
      nextGrievances.push({
        id: `cb-allydef-${id}-${actorId}-${state.day}`,
        victimId: id,
        againstId: actorId,
        reasonAr: `اعتديتَ على حليفه في الدم ${targetDon.nameAr}`,
        reasonEn: `You attacked their Blood Ally ${targetDon.nameEn}`,
        createdDay: state.day,
        expiresDay: state.day + WARFARE_CONFIG.casusBelliDays,
        consumed: false,
      });
      continue;
    }

    const pairRel = matrix[id]?.[targetDonId] ?? 0;
    const fightsTarget = isAtWar(wf, id, targetDonId, state.day);
    if (fightsTarget || pairRel <= DIPLOMACY_CONFIG.commonEnemyThresholdRel) {
      const nextRel = Math.min(100, d.relation + friendlyBoost);
      nextDons[id] = { ...d, relation: nextRel };
      boostedNamesAr.push(d.nameAr);
      boostedNamesEn.push(d.nameEn);
    }
  }

  let next: GameState = {
    ...state,
    rivals: state.rivals.map((rv) =>
      nextDons[rv.id] ? { ...rv, relation: nextDons[rv.id].relation } : rv
    ),
    syndicateWorld: { ...world, dons: nextDons },
    warfare: {
      ...wf,
      donRelations: matrix,
      bloodAlliances: nextAlliances,
      grievances: nextGrievances.slice(-WARFARE_CONSTANTS.grievancesCap),
      ...setActorOathbreakerUntil(wf, actorId, oathbreakerUntil),
    },
  };

  if (boostedNamesEn.length > 0) {
    next = appendWarLog(
      next,
      'info',
      `عدو عدوي صديقي! ارتفعت علاقتك (+${friendlyBoost}) مع خصوم ${targetDon.nameAr}: ${boostedNamesAr.slice(0, 2).join('، ')} (خصم 50% على التحالف).`,
      `ENEMY OF MY ENEMY! ${boostedNamesEn.slice(0, 2).join(', ')} applauded your strike on ${targetDon.nameEn} (+${friendlyBoost} relation & 50% alliance discount).`
    );
  }
  if (angeredAlliesEn.length > 0) {
    next = appendWarLog(
      next,
      'warn',
      `غضب حلفاء الدم! تدهورت علاقتك (${allyPenalty}) مع حليف ${targetDon.nameAr}: ${angeredAlliesAr.join('، ')} وحصل على حق ثأر (Casus Belli)!`,
      `ALLY BACKLASH! ${targetDon.nameEn}'s Blood Ally (${angeredAlliesEn.join(', ')}) turned hostile (${allyPenalty} rel) & gained Casus Belli!`
    );
  }
  return next;
}

export function callAllyToArms(
  state: GameState,
  allyDonId: string,
  targetEnemyId: string,
  actorId: string = 'player'
): GameState {
  if (isActionCrisisLocked(state) || isLayingLow(state)) return state;
  if (!getModeConfig(state.gameMode).allowKineticWarfare) return state;
  if (allyDonId === targetEnemyId) return state;

  const wf = normalizeWarfareState(state.warfare);
  if (!areBloodAllies(wf, actorId, allyDonId)) return state;
  if (!isAtWar(wf, actorId, targetEnemyId, state.day)) return state;
  if (isAtWar(wf, allyDonId, targetEnemyId, state.day)) return state;

  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const ally = world.dons[allyDonId];
  const enemy = world.dons[targetEnemyId];
  if (!ally || !enemy) return state;
  if (isCommissionGraceActive(enemy, state.day)) return state;
  if (areBloodAllies(wf, allyDonId, targetEnemyId)) return state;

  const allyWar: CartelWar = {
    id: `war-cta-${allyDonId}-${targetEnemyId}-${state.day}`,
    actorA: allyDonId,
    actorB: targetEnemyId,
    startedDay: state.day,
    expiresDay: state.day + WARFARE_CONFIG.warDurationDays,
    aggressorId: allyDonId,
    casualtiesA: 0,
    casualtiesB: 0,
    battlesWonA: 0,
    battlesWonB: 0,
    sitesBurnedA: 0,
    sitesBurnedB: 0,
    cashLootedA: 0,
    cashLootedB: 0,
    warScoreA: 0,
    stanceA: 'total_war',
    stanceB: 'guerrilla',
    exhaustionA: 0,
    exhaustionB: 0,
    recentEvents: [],
    lastStrikeDay: state.day,
  };

  const matrix = shiftDonPairRelation(buildFullDonRelationsMatrix(state), allyDonId, targetEnemyId, -50);

  return appendWarLog(
    {
      ...state,
      rivals: state.rivals.map((rv) =>
        rv.id === allyDonId
          ? {
              ...rv,
              lastActionAr: `لبّى نداء تحالف الدم ودخل الحرب ضد ${enemy.nameAr}!`,
              lastActionEn: `Honored your Call to Arms and entered war against ${enemy.nameEn}!`,
            }
          : rv
      ),
      syndicateWorld: {
        ...world,
        dons: {
          ...world.dons,
          [allyDonId]: {
            ...ally,
            lastActionAr: `لبّى نداء تحالف الدم ودخل الحرب ضد ${enemy.nameAr}!`,
            lastActionEn: `Honored your Call to Arms and entered war against ${enemy.nameEn}!`,
          },
        },
      },
      warfare: {
        ...wf,
        donRelations: matrix,
        activeWars: [...wf.activeWars, allyWar],
      },
    },
    'success',
    `نداء الدم! لبّى حليفك ${withDonTitleAr(ally.nameAr)} الدعوة مجانًا وأعلن الحرب المفتوحة ضد ${enemy.nameAr}!`,
    `CALL TO ARMS HONORED! Blood Ally ${withDonTitleEn(ally.nameEn)} joined your war against ${enemy.nameEn} for free!`
  );
}

export function respondToCallToArms(
  state: GameState,
  choice: 'accept' | 'decline',
  actorId: string = 'player',
  opts?: { isExpiry?: boolean }
): GameState {
  if (!opts?.isExpiry && isActionCrisisLocked(state)) return state;
  const wf = normalizeWarfareState(state.warfare);
  const req = wf.pendingCallToArms;
  if (!req) return state;

  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const ally = world.dons[req.allyId];
  const enemy = world.dons[req.targetEnemyId];

  if (choice === 'accept') {
    const nextWars = [...wf.activeWars];
    if (enemy && !isAtWar(wf, actorId, enemy.id, state.day)) {
      nextWars.push({
        id: `war-honor-${actorId}-${enemy.id}-${state.day}`,
        actorA: actorId,
        actorB: enemy.id,
        startedDay: state.day,
        expiresDay: state.day + WARFARE_CONFIG.warDurationDays,
        aggressorId: actorId,
        casualtiesA: 0,
        casualtiesB: 0,
        battlesWonA: 0,
        battlesWonB: 0,
        sitesBurnedA: 0,
        sitesBurnedB: 0,
        cashLootedA: 0,
        cashLootedB: 0,
        warScoreA: 0,
        stanceA: 'guerrilla',
        stanceB: 'total_war',
        exhaustionA: 0,
        exhaustionB: 0,
        recentEvents: [],
        lastStrikeDay: state.day,
      });
    }
    // Dissolve any pre-existing Blood Alliance between actorId and targetEnemyId (prevents simultaneous Ally + War!)
    const nextAlliances = (wf.bloodAlliances || []).filter(
      (a) =>
        !(
          (a.actorA === actorId && a.actorB === req.targetEnemyId) ||
          (a.actorB === actorId && a.actorA === req.targetEnemyId)
        )
    );
    const cb: CasusBelliRecord = {
      id: `cb-cta-${actorId}-${req.targetEnemyId}-${state.day}`,
      victimId: actorId,
      againstId: req.targetEnemyId,
      reasonAr: `دفاع عن حليف الدم ${req.allyNameAr}`,
      reasonEn: `Defending Blood Ally ${req.allyNameEn}`,
      createdDay: state.day,
      expiresDay: state.day + WARFARE_CONFIG.casusBelliDays,
      consumed: false,
    };
    const nextAllyRel = ally ? Math.min(100, ally.relation + DIPLOMACY_CONFIG.callToArmsRelBonus) : 100;
    const nextEnemyRel = enemy ? Math.max(-100, enemy.relation - 45) : -60;
    const nextDons = { ...world.dons };
    if (ally) nextDons[ally.id] = { ...ally, relation: nextAllyRel };
    if (enemy) nextDons[enemy.id] = { ...enemy, relation: nextEnemyRel };

    let next: GameState = {
      ...state,
      rivals: state.rivals.map((rv) =>
        rv.id === req.allyId
          ? { ...rv, relation: nextAllyRel }
          : rv.id === req.targetEnemyId
          ? { ...rv, relation: nextEnemyRel }
          : rv
      ),
      syndicateWorld: { ...world, dons: nextDons },
      warfare: {
        ...wf,
        activeWars: nextWars,
        bloodAlliances: nextAlliances,
        grievances: [...wf.grievances, cb].slice(-WARFARE_CONSTANTS.grievancesCap),
        pendingCallToArms: null,
      },
    };
    next = shiftUnderworldRep(
      next,
      DIPLOMACY_CONFIG.callToArmsHonorBonus,
      `الوفاء بنداء الدم والقتال بجانب ${req.allyNameAr}`,
      `Honored Blood Alliance Call to Arms for ${req.allyNameEn}`
    );
    return appendWarLog(
      next,
      'success',
      `شرف الدم! لبّيت نداء حليفك ${req.allyNameAr} ودخلت الحرب ضد ${req.targetNameAr} (+${DIPLOMACY_CONFIG.callToArmsRelBonus} علاقة، +${DIPLOMACY_CONFIG.callToArmsHonorBonus} شرف، ومبرر حرب مشروع)!`,
      `BLOOD OATH HONORED! You joined ${req.allyNameEn}'s war against ${req.targetNameEn} (+${DIPLOMACY_CONFIG.callToArmsRelBonus} relation, +${DIPLOMACY_CONFIG.callToArmsHonorBonus} Honor & valid Casus Belli)!`
    );
  }

  const nextAlliances = (wf.bloodAlliances || []).filter(
    (a) =>
      !(
        (a.actorA === actorId && a.actorB === req.allyId) ||
        (a.actorA === req.allyId && a.actorB === actorId)
      )
  );
  const nextAllyRel = ally ? Math.max(-100, ally.relation + DIPLOMACY_CONFIG.oathbreakerRelationPenalty) : -60;
  let next: GameState = {
    ...state,
    rivals: state.rivals.map((rv) =>
      rv.id === req.allyId
        ? {
            ...rv,
            relation: nextAllyRel,
            betrayedByPlayer: true,
            lastActionAr: 'تخلّيت عنه وقت الحرب ووسمك بالخيانة!',
            lastActionEn: 'Abandoned during wartime — marked you as an Oathbreaker!',
          }
        : rv
    ),
    syndicateWorld: ally
      ? {
          ...world,
          dons: {
            ...world.dons,
            [ally.id]: { ...ally, relation: nextAllyRel, betrayedByPlayer: true },
          },
        }
      : state.syndicateWorld,
    warfare: {
      ...wf,
      bloodAlliances: nextAlliances,
      pendingCallToArms: null,
      ...setActorOathbreakerUntil(wf, actorId, state.day + DIPLOMACY_CONFIG.oathbreakerDurationDays),
    },
  };
  next = shiftUnderworldRep(
    next,
    DIPLOMACY_CONFIG.oathbreakerStandingPenalty,
    `التخلّي عن حليف الدم ${req.allyNameAr} وقت الحرب`,
    `Abandoned Blood Ally ${req.allyNameEn} during war (Oathbreaker)`
  );
  return appendWarLog(
    next,
    'danger',
    `وصمة غادر (Oathbreaker)! تخلّيت عن حليفك ${req.allyNameAr} فانفسخ التحالف (-50 علاقة، -140 سمعة، ووصمة غادر ${DIPLOMACY_CONFIG.oathbreakerDurationDays} يومًا).`,
    `OATHBREAKER! You abandoned Blood Ally ${req.allyNameEn} — alliance dissolved (-50 rel, -140 Standing & ${DIPLOMACY_CONFIG.oathbreakerDurationDays}d Oathbreaker mark).`
  );
}

export function processDiplomacyDailyTick(
  state: GameState,
  actorId: string = 'player'
): GameState {
  const wf = normalizeWarfareState(state.warfare);
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const dons = Object.values(world.dons);
  let matrix = buildFullDonRelationsMatrix(state);
  const nextAlliances = [...(wf.bloodAlliances || [])];

  const nextCounterHit: Record<string, number> = {};
  for (const [k, exp] of Object.entries(wf.counterHitUntil || {})) {
    if (exp >= state.day && world.dons[k]) nextCounterHit[k] = exp;
  }

  let cur: GameState = {
    ...state,
    warfare: {
      ...wf,
      donRelations: matrix,
      bloodAlliances: nextAlliances,
      counterHitUntil: nextCounterHit,
    },
  };

  if (wf.pendingCallToArms && state.day > wf.pendingCallToArms.expiresDay) {
    cur = respondToCallToArms(cur, 'decline', actorId, { isExpiry: true });
  }

  if (dons.length >= 2 && state.day >= 6 && state.day % 4 === 0) {
    const r = nextRand(((cur.prngState ^ Math.imul(state.day + 31, 0x9e3779b9)) >>> 0) || 409);
    cur = { ...cur, prngState: r.nextState };
    const curWf = normalizeWarfareState(cur.warfare);
    if (r.value < 0.35) {
      let bestPair: [SyndicateActor, SyndicateActor, number] | null = null;
      for (let i = 0; i < dons.length; i++) {
        for (let j = i + 1; j < dons.length; j++) {
          const a = dons[i];
          const b = dons[j];
          if (areBloodAllies(curWf, a.id, b.id)) continue;
          if (isAtWar(curWf, a.id, b.id, state.day)) continue;
          if (getActorAllies(curWf, a.id).length >= DIPLOMACY_CONFIG.maxAlliancesPerActor) continue;
          if (getActorAllies(curWf, b.id).length >= DIPLOMACY_CONFIG.maxAlliancesPerActor) continue;
          const rel = matrix[a.id]?.[b.id] ?? 0;
          const sharedWarEnemy = curWf.activeWars.some(
            (w) =>
              w.expiresDay >= state.day &&
              ((w.actorA === a.id && isAtWar(curWf, b.id, w.actorB, state.day)) ||
                (w.actorB === a.id && isAtWar(curWf, b.id, w.actorA, state.day)))
          );
          const effectiveRel = rel + (sharedWarEnemy ? 30 : 0);
          if (effectiveRel >= 18 && (!bestPair || effectiveRel > bestPair[2])) {
            bestPair = [a, b, effectiveRel];
          }
        }
      }
      if (bestPair) {
        const [a, b] = bestPair;
        matrix = shiftDonPairRelation(matrix, a.id, b.id, 25);
        const aiAlliance: BloodAlliance = {
          id: `ally-ai-${a.id}-${b.id}-${state.day}`,
          actorA: a.id,
          actorB: b.id,
          formedDay: state.day,
        };
        cur = appendWarLog(
          {
            ...cur,
            warfare: {
              ...curWf,
              donRelations: matrix,
              bloodAlliances: [...(curWf.bloodAlliances || []), aiAlliance],
            },
          },
          'rival',
          `تحالف عائلات! وقّع ${withDonTitleAr(a.nameAr)} و${withDonTitleAr(b.nameAr)} تحالف دم مشترك — مهاجمة أحدهما ستستفز الآخر!`,
          `AI BLOOD ALLIANCE! ${withDonTitleEn(a.nameEn)} and ${withDonTitleEn(b.nameEn)} sealed a Blood Alliance — striking either risks ally retaliation!`
        );
      }
    }
  }

  const latestWf = normalizeWarfareState(cur.warfare);
  if (!cur.spectatorMode && !latestWf.pendingCallToArms) {
    const myAllies = getActorAllies(latestWf, actorId);
    for (const allyId of myAllies) {
      const allyWar = latestWf.activeWars.find(
        (w) =>
          w.expiresDay >= state.day &&
          (w.actorA === allyId || w.actorB === allyId) &&
          w.actorA !== actorId &&
          w.actorB !== actorId
      );
      if (!allyWar) continue;
      const enemyId = allyWar.actorA === allyId ? allyWar.actorB : allyWar.actorA;
      if (isAtWar(latestWf, actorId, enemyId, state.day)) continue;
      const allyDon = world.dons[allyId];
      const enemyDon = world.dons[enemyId];
      if (!allyDon || !enemyDon) continue;
      const req: CallToArmsRequest = {
        id: `cta-${allyId}-${enemyId}-${state.day}`,
        allyId,
        allyNameAr: allyDon.nameAr,
        allyNameEn: allyDon.nameEn,
        targetEnemyId: enemyId,
        targetNameAr: enemyDon.nameAr,
        targetNameEn: enemyDon.nameEn,
        issuedDay: state.day,
        expiresDay: state.day + DIPLOMACY_CONFIG.callToArmsWindowDays,
      };
      cur = appendWarLog(
        {
          ...cur,
          warfare: { ...latestWf, pendingCallToArms: req },
        },
        'warn',
        `نداء دم من حليفك ${allyDon.nameAr}! يطلب منك دخول الحرب ضد ${enemyDon.nameAr} قبل اليوم ${req.expiresDay} (افتح غرفة الحرب للرد).`,
        `CALL TO ARMS! Blood Ally ${allyDon.nameEn} asks you to join their war vs ${enemyDon.nameEn} by Day ${req.expiresDay} (respond in War Theater).`
      );
      break;
    }
  }

  return cur;
}

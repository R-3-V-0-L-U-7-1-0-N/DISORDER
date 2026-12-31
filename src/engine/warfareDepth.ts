import { CITY_MAP } from '../data/cities';
import { COMMODITY_MAP } from '../data/commodities';
import { getModeConfig } from '../data/modes';
import { deductCombatUnits, normalizeGangState } from '../data/upgrades';
import { clampAssetGarrisons, getAvailableEnforcers } from './assets';
import { computeCombatDeployment, getActiveFirepower } from './combat';
import { applyMedicCasualtyReduction } from './localForce';
import { isActorCouncilSanctioned, isPaxMafiosaActive } from './councilDecrees';
import { adjustCityThirst, getStashUsedWeight } from './economy';
import { getSafeItemWeight } from './economyCore';
import { computeElasticProgressiveValue } from './elasticEconomics';
import { isLayingLow } from './heatOps';
import { recordLedger } from './ledger';
import { getCargoCapacity, getCargoUsed } from './market';
import {
  clamp,
  formatUsd,
  getDifficultyConfig,
  isActionCrisisLocked,
  roundTo,
  safeNonNeg,
  safeNonNegInt,
  withDonTitleAr,
  withDonTitleEn,
} from './mathGuards';
import { applySabotageMarketShareHit } from './monopoly';
import { nextRand } from './prng';
import { awardReputation } from './reputation';
import { isCommissionGraceActive, normalizeSyndicateWorldState } from './syndicates';
import {
  ActiveWarIndemnity,
  CartelWar,
  CasusBelliRecord,
  CustomUltimatumPayload,
  GameState,
  NonAggressionPact,
  PeaceTreatyPayload,
  PlannedStrikePayload,
  RivalPeaceOffer,
  StrikeApproach,
  TaskForceScale,
  WarStance,
} from './types';
import { shiftUnderworldRep } from './underworld';
import {
  estimatePlayerSurfaceWealth,
  getDefensiveOverwatchBonus,
  hasActiveBloodVendetta,
  hasTreatyTierOrHigher,
} from './treatyQueries';
import { addWantedPoints } from './wanted';
import {
  DIPLOMACY_CONFIG,
  applyDiplomaticRippleOnHostility,
  areBloodAllies,
  getActorAllies,
  getAssassinationCost,
  getCartelMoleCost,
  getDonReconCost,
  getJointWarPactCost,
  getPoliceLeakCost,
  getStrikeApproachPrepCost,
  getUltimatumDailyIndemnity,
  processDiplomacyDailyTick,
} from './warfareDiplomacy';
import {
  WARFARE_CONFIG,
  WARFARE_CONSTANTS,
  addCityWarzoneHeat,
  appendWarLog,
  applyKineticAmmoWear,
  applyWarfareUnderworldStanding,
  archiveResolvedWar,
  canRaidFacilityLocally,
  eliminateSyndicateDon,
  getActiveWarBetween,
  getWarExhaustionCombatMult,
  getWarMomentumStatus,
  hasValidCasusBelli,
  isAtWar,
  normalizeWarfareState,
  recordWarClash,
  spendWarFunds,
} from './warfareCore';
import { getOathbreakerPenalties } from './warfareTreaties4';

export const WARFARE_DEPTH_CONFIG = {
  /** Relation threshold above which a Don's intel is naturally transparent (friendly/allied) */
  friendlyFullIntelRel: 15,
  /** Relation threshold at or below which Fog of War obscures exact stats unless Recon/Mole active */
  hostileFogRel: -20,
  reconCost: 6_000,
  reconDurationDays: 6,
  moleCost: 18_000,
  moleDurationDays: 12,
  moleDefenseReduction: 0.18,
  reconDefenseReduction: 0.08,
  stanceSwitchCooldownDays: 3,
  ultimatumCooldownDays: 10,
  indemnityDefaultDays: 10,
  ultimatumIndemnityDays: 5,
  ultimatumIndemnityDaily: 4_000,
  approachPrepCost: {
    surgical: 5_000,
    shock_awe: 0,
    inside_job: 14_000,
    false_flag: 15_000,
  } as Record<StrikeApproach, number>,
} as const;

const CARTEL_MOLE_CODENAMES: readonly { ar: string; en: string }[] = [
  { ar: 'العقرب الصامت', en: 'Silent Scorpion' },
  { ar: 'حساب الظل', en: 'Shadow Ledger' },
  { ar: 'ساعي الميناء', en: 'Harbor Courier' },
  { ar: 'المخبر الفضي', en: 'Silver Wire' },
  { ar: 'شبح الكازينو', en: 'Velvet Ghost' },
  { ar: 'نصف القمر', en: 'Crescent Ear' },
];

export type IntelVisibilityLevel = 0 | 1 | 2 | 3;

export interface DonIntelProfile {
  donId: string;
  level: IntelVisibilityLevel;
  source: 'alliance' | 'friendly' | 'vassal' | 'mole' | 'recon' | 'neutral' | 'fog';
  labelAr: string;
  labelEn: string;
  exactFpVisible: boolean;
  exactCashVisible: boolean;
  allSitesVisible: boolean;
  fpDisplay: string;
  cashDisplay: string;
  defenseDebuffPct: number;
  reconDaysLeft: number;
  moleDaysLeft: number;
  moleCodenameAr?: string;
  moleCodenameEn?: string;
  vulnerabilityAr: string | null;
  vulnerabilityEn: string | null;
}

/**
 * Relation-Driven Fog of War:
 * - Good relations (>= +15) or sponsored Vassal -> Full transparency (Lv.3) automatically!
 * - Neutral (-19..+14, not at war) -> Street Rumors (Lv.1, general stats visible).
 * - Deteriorated relations (<= -20) or At War -> Fog of War (Lv.0) unless Recon (Lv.2) or Cartel Mole (Lv.3) is active!
 */
export function getDonIntelProfile(
  state: GameState,
  donId: string,
  actorId: string = 'player'
): DonIntelProfile {
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const don = world.dons[donId];
  const wf = normalizeWarfareState(state.warfare);
  const rec = wf.intelMatrix?.[actorId]?.[donId] ?? (actorId === 'player' ? wf.donIntel?.[donId] : undefined);
  const reconDaysLeft = rec ? Math.max(0, rec.reconUntilDay - state.day) : 0;
  const moleDaysLeft = rec ? Math.max(0, rec.moleUntilDay - state.day) : 0;
  const atWar = isAtWar(wf, actorId, donId, state.day);

  const exactFp = safeNonNeg(don?.firepower, 0);
  const exactNw = safeNonNeg(don?.netWorth, 0);

  let level: IntelVisibilityLevel = 1;
  let source: DonIntelProfile['source'] = 'neutral';

  // v6.0.2 Grand Symmetry Fog of War: casual friendliness NEVER opens secret ledgers!
  // Only Blood Alliance, Vassalage, or an active planted Mole grants Level 3 exact wealth.
  if (don && areBloodAllies(wf, actorId, don.id)) {
    level = 3;
    source = 'alliance';
  } else if (don?.sponsorId === actorId) {
    level = 3;
    source = 'vassal';
  } else if (moleDaysLeft > 0) {
    level = 3;
    source = 'mole';
  } else if (reconDaysLeft > 0 || (don && hasTreatyTierOrHigher(wf, actorId, don.id, 'trade', state.day))) {
    level = 2;
    source = 'recon';
  } else if (atWar || (don && don.relation <= WARFARE_DEPTH_CONFIG.hostileFogRel)) {
    level = 0;
    source = 'fog';
  } else {
    level = 1;
    source = don && don.relation >= WARFARE_DEPTH_CONFIG.friendlyFullIntelRel ? 'friendly' : 'neutral';
  }

  // Deterministic masked ranges (never flicker randomly during same day)
  const dayHash = (((Math.imul(state.day + 17, 2654435761) ^ donId.length * 97) >>> 0) % 100) / 100;
  const nwSpread = level === 0 ? 0.45 : level === 1 ? 0.35 : 0.15;
  const fpSpread = level === 0 ? 0.42 : 0.25;
  const fpLo = Math.max(20, Math.round((exactFp * (1 - fpSpread)) / 10) * 10);
  const fpHi = Math.max(fpLo + 30, Math.round((exactFp * (1 + fpSpread)) / 10) * 10);
  const nwJitter = 1 + (dayHash - 0.5) * nwSpread * 0.4;
  const nwLo = Math.max(10_000, Math.round((exactNw * nwJitter * (1 - nwSpread)) / 5_000) * 5_000);
  const nwHi = Math.max(nwLo + 15_000, Math.round((exactNw * nwJitter * (1 + nwSpread)) / 5_000) * 5_000);

  const exactFpVisible = level >= 2;
  const exactCashVisible = level >= 3;
  const allSitesVisible = level >= 2;

  const wealthTierLabel =
    exactNw >= 1_500_000
      ? 'Empire ($1M+)'
      : exactNw >= 450_000
      ? 'Heavyweight'
      : exactNw >= 150_000
      ? 'Established'
      : 'Modest';

  const fpDisplay = exactFpVisible
    ? `${exactFp} FP`
    : level === 0
    ? '??? FP'
    : `~${fpLo}–${fpHi} FP?`;
  const cashDisplay = exactCashVisible
    ? `$${exactNw.toLocaleString('en-US')}`
    : level === 2
    ? `~$${Math.round(nwLo / 1000)}K–$${Math.round(nwHi / 1000)}K`
    : level === 1
    ? `~$${Math.round(nwLo / 1000)}K–$${Math.round(nwHi / 1000)}K?`
    : wealthTierLabel;

  // Live tactical vulnerability revealed at Intel Lv.2+ (Recon, Mole, Friendly, or Vassal)
  let vulnerabilityAr: string | null = null;
  let vulnerabilityEn: string | null = null;
  if (don && level >= 2) {
    const activeSites = don.assets.filter((a) => a.sealedDaysLeft <= 0);
    const lowGarrisonSite = activeSites.find((a) => safeNonNegInt(a.garrison) <= 1);
    if (safeNonNegInt(don.disruptedDaysLeft) > 0) {
      vulnerabilityAr = 'شبكته مضطربة حاليًا — فرصة مثالية لضربة جراحية أو كمين!';
      vulnerabilityEn = 'Network disrupted — prime window for Surgical Strike or Ambush!';
    } else if (lowGarrisonSite) {
      const cName = CITY_MAP[lowGarrisonSite.cityId];
      vulnerabilityAr = `حراسة ضعيفة في منشأة ${cName?.nameAr || lowGarrisonSite.cityId} (مثالية لـ Surgical).`;
      vulnerabilityEn = `Light garrison at ${cName?.nameEn || lowGarrisonSite.cityId} site (ideal for Surgical).`;
    } else if (activeSites.some((a) => a.garrison >= 3)) {
      vulnerabilityAr = 'حاميات ثقيلة — الاختراق بالرشوة (Inside Job) يقصّ دفاعه -35%!';
      vulnerabilityEn = 'Heavy garrisons — Inside Job bribe cuts defense -35%!';
    } else if (don.archetype === 'ghost' || don.archetype === 'whale') {
      vulnerabilityAr = 'يفضّل المال على الدم — الإنذار الحربي أو الحصار يضغطه بقوة.';
      vulnerabilityEn = 'Values cash over blood — Ultimatum or Blockade pressures him hard.';
    } else {
      vulnerabilityAr = 'قواته متحفّزة — استخدم الصدمة أو الكمين الإقليمي لكسر زخمه.';
      vulnerabilityEn = 'Crew on alert — use Shock & Awe or Turf Ambush to break momentum.';
    }
  }

  const labels: Record<DonIntelProfile['source'], { ar: string; en: string }> = {
    alliance: { ar: 'حليف دم (استخبارات كاملة)', en: 'Blood Ally (Full Intel)' },
    vassal: { ar: 'استخبارات كاملة (تابع)', en: 'Full Intel (Vassal)' },
    friendly: { ar: 'علاقة وثيقة (مكشوف)', en: 'Friendly Intel (Clear)' },
    mole: { ar: `مخبر مزروع (${moleDaysLeft}ي)`, en: `Cartel Mole (${moleDaysLeft}d)` },
    recon: { ar: `استطلاع نشط (${reconDaysLeft}ي)`, en: `Recon Active (${reconDaysLeft}d)` },
    neutral: { ar: 'معلومات شارع (متوسطة)', en: 'Street Intel (Partial)' },
    fog: { ar: 'ضباب حرب (معلومات محجوبة)', en: 'Fog of War (Obscured)' },
  };

  return {
    donId,
    level,
    source,
    labelAr: labels[source].ar,
    labelEn: labels[source].en,
    exactFpVisible,
    exactCashVisible,
    allSitesVisible,
    fpDisplay,
    cashDisplay,
    defenseDebuffPct:
      moleDaysLeft > 0
        ? Math.round(WARFARE_DEPTH_CONFIG.moleDefenseReduction * 100)
        : reconDaysLeft > 0
        ? Math.round(WARFARE_DEPTH_CONFIG.reconDefenseReduction * 100)
        : 0,
    reconDaysLeft,
    moleDaysLeft,
    moleCodenameAr: moleDaysLeft > 0 ? rec?.moleCodenameAr : undefined,
    moleCodenameEn: moleDaysLeft > 0 ? rec?.moleCodenameEn : undefined,
    vulnerabilityAr,
    vulnerabilityEn,
  };
}

export interface PerceivedActorProfile {
  observerId: string;
  targetId: string;
  level: IntelVisibilityLevel;
  perceivedNetWorth: number;
  perceivedFirepower: number;
  perceivedCash: number;
  hasMole: boolean;
  hasRecon: boolean;
}

/**
 * Symmetric Fog of War for AI Dons AND Players (zero omniscient peeking!).
 * At L0-L1 against the Player, Offshore Vault & hidden Dirty Cash are strictly invisible;
 * AI estimates strictly from visible surface footprint (Front, unhidden Assets, visible Gang) with deterministic noise.
 */
export function getPerceivedActorProfile(
  state: GameState,
  observerId: string,
  targetId: string
): PerceivedActorProfile {
  const wf = normalizeWarfareState(state.warfare);
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const rec =
    wf.intelMatrix?.[observerId]?.[targetId] ??
    (observerId === 'player' ? wf.donIntel?.[targetId] : undefined);
  const hasRecon = Boolean(rec && safeNonNegInt(rec.reconUntilDay) > state.day);
  const hasMole = Boolean(rec && safeNonNegInt(rec.moleUntilDay) > state.day);
  const targetDon = world.dons[targetId];
  const isBlood = areBloodAllies(wf, observerId, targetId);
  const isVassal = Boolean(targetDon?.sponsorId === observerId);
  const atWar = isAtWar(wf, observerId, targetId, state.day);
  const hasTrade = hasTreatyTierOrHigher(wf, observerId, targetId, 'trade', state.day);

  let level: IntelVisibilityLevel = 1;
  if (observerId === targetId || isBlood || isVassal || hasMole) level = 3;
  else if (hasRecon || hasTrade) level = 2;
  else if (atWar) level = 0;
  else level = 1;

  const isPlayerTarget = targetId === 'player' || (!targetDon && targetId !== observerId);
  const realNw = isPlayerTarget
    ? estimatePlayerSurfaceWealth(state)
    : safeNonNeg(targetDon?.netWorth, 50_000);
  const realCash = isPlayerTarget
    ? Math.max(0, safeNonNeg(state.bank?.checking) * 0.35 + safeNonNeg(state.cleanCash) * 0.25)
    : safeNonNeg(targetDon?.cash, 20_000);
  const realFp = isPlayerTarget ? getActiveFirepower(state) : safeNonNeg(targetDon?.firepower, 80);

  if (level >= 3) {
    return {
      observerId,
      targetId,
      level,
      perceivedNetWorth: isPlayerTarget
        ? Math.max(realNw, Math.round(safeNonNeg(state.dirtyCash) + safeNonNeg(state.cleanCash) + safeNonNeg(state.bank?.checking)))
        : safeNonNeg(targetDon?.netWorth, 50_000),
      perceivedFirepower: realFp,
      perceivedCash: isPlayerTarget
        ? Math.round(safeNonNeg(state.dirtyCash) + safeNonNeg(state.cleanCash) + safeNonNeg(state.bank?.checking))
        : safeNonNeg(targetDon?.cash, 20_000),
      hasMole,
      hasRecon,
    };
  }

  const hash =
    ((Math.imul(state.day + 31, 0x9e3779b9) ^
      Math.imul(observerId.length + 7, 1315423911) ^
      targetId.length * 257) >>>
      0) /
    0xffffffff;
  const spread = level === 0 ? 0.45 : level === 1 ? 0.32 : 0.14;
  const mult = clamp(1 + (hash - 0.5) * 2 * spread, 0.55, 1.45);
  const fpMult = level >= 2 ? 1.0 : clamp(1 + (hash - 0.5) * 1.4 * spread, 0.65, 1.35);

  return {
    observerId,
    targetId,
    level,
    perceivedNetWorth: Math.max(15_000, Math.round((realNw * mult) / 1_000) * 1_000),
    perceivedFirepower: Math.max(10, Math.round(realFp * fpMult)),
    perceivedCash: Math.max(5_000, Math.round((realCash * mult) / 1_000) * 1_000),
    hasMole,
    hasRecon,
  };
}

/** Check whether an active Non-Aggression Pact currently binds two actors. */
export function hasActiveNonAggressionPact(
  warfare: GameState['warfare'] | undefined,
  actorA: string,
  actorB: string,
  day: number
): boolean {
  const wf = normalizeWarfareState(warfare);
  return (wf.nonAggressionPacts || []).some(
    (p) =>
      p.expiresDay >= day &&
      ((p.actorA === actorA && p.actorB === actorB) ||
        (p.actorA === actorB && p.actorB === actorA))
  );
}

/** Run Instant Field Recon ($6,000) to lift Fog of War for 6 days (Intel Lv.2 + -8% enemy defense). */
export function runDonRecon(
  state: GameState,
  targetRivalId: string
): GameState {
  if (isActionCrisisLocked(state) || isLayingLow(state)) return state;
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const don = world.dons[targetRivalId];
  if (!don) return state;

  const cost = getDonReconCost(don);
  const paid = spendWarFunds(state, cost);
  if (!paid) return state;

  const wf = normalizeWarfareState(state.warfare);
  const prevRec = wf.donIntel?.[targetRivalId];
  const nextUntil = state.day + WARFARE_DEPTH_CONFIG.reconDurationDays;
  const reconEntry = {
    donId: targetRivalId,
    reconUntilDay: Math.max(prevRec?.reconUntilDay ?? 0, nextUntil),
    moleUntilDay: prevRec?.moleUntilDay ?? 0,
    ...(prevRec?.moleCodenameAr ? { moleCodenameAr: prevRec.moleCodenameAr } : {}),
    ...(prevRec?.moleCodenameEn ? { moleCodenameEn: prevRec.moleCodenameEn } : {}),
  };
  const nextIntel = { ...(wf.donIntel || {}), [targetRivalId]: reconEntry };
  const nextMatrix = {
    ...(wf.intelMatrix || {}),
    player: { ...(wf.intelMatrix?.player || {}), [targetRivalId]: reconEntry },
  };

  const next = appendWarLog(
    {
      ...state,
      dirtyCash: paid.dirtyCash,
      cleanCash: paid.cleanCash,
      bank: { ...state.bank, checking: paid.checking },
      warfare: { ...wf, donIntel: nextIntel, intelMatrix: nextMatrix },
    },
    'info',
    `استطلاع ميداني ناجح ضد ${don.nameAr}! تم كشف قوته الحقيقية (${don.firepower} FP) ومنشآته ونقاط ضعفه لمدة ${WARFARE_DEPTH_CONFIG.reconDurationDays} أيام (-8% دفاع للعدو).`,
    `FIELD RECON COMPLETE on ${don.nameEn}! Revealed exact strength (${don.firepower} FP), sites & vulnerabilities for ${WARFARE_DEPTH_CONFIG.reconDurationDays}d (-8% enemy defense).`
  );
  return recordLedger(next, {
    category: 'gang',
    kind: 'war_recon',
    cityId: don.cityId,
    cashDelta: -cost,
    titleAr: `استطلاع ميداني ضد ${don.nameAr}`,
    titleEn: `Field Recon on ${don.nameEn}`,
    detailAr: `كشف ضباب الحرب لمدة ${WARFARE_DEPTH_CONFIG.reconDurationDays} أيام (-$${formatUsd(cost)})`,
    detailEn: `Lifted Fog of War for ${WARFARE_DEPTH_CONFIG.reconDurationDays}d (-$${formatUsd(cost)})`,
    severity: 'neutral',
  });
}

/** Plant a Deep Cartel Mole ($18,000) inside a rival Don's syndicate for 12 days (Intel Lv.3 + -18% enemy defense). */
export function plantCartelMole(
  state: GameState,
  targetRivalId: string,
  actorId: string = 'player'
): GameState {
  if (isActionCrisisLocked(state) || isLayingLow(state)) return state;
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const don = world.dons[targetRivalId];
  if (!don) return state;

  const cost = getCartelMoleCost(don);
  const paid = spendWarFunds(state, cost);
  if (!paid) return state;

  const wf = normalizeWarfareState(state.warfare);
  const prevRec = wf.donIntel?.[targetRivalId];
  const code =
    CARTEL_MOLE_CODENAMES[
      Math.abs((state.seed + state.day + targetRivalId.length * 7) % CARTEL_MOLE_CODENAMES.length)
    ];
  const nextMoleUntil = state.day + WARFARE_DEPTH_CONFIG.moleDurationDays;
  const moleEntry = {
    donId: targetRivalId,
    reconUntilDay: Math.max(prevRec?.reconUntilDay ?? 0, nextMoleUntil),
    moleUntilDay: nextMoleUntil,
    moleCodenameAr: code.ar,
    moleCodenameEn: code.en,
    moleExposure: 10,
  };
  const nextIntel = { ...(wf.donIntel || {}), [targetRivalId]: moleEntry };
  const nextMatrix = {
    ...(wf.intelMatrix || {}),
    [actorId]: { ...(wf.intelMatrix?.[actorId] || {}), [targetRivalId]: moleEntry },
  };

  let next = appendWarLog(
    {
      ...state,
      dirtyCash: paid.dirtyCash,
      cleanCash: paid.cleanCash,
      bank: { ...state.bank, checking: paid.checking },
      warfare: { ...wf, donIntel: nextIntel, intelMatrix: nextMatrix },
    },
    'success',
    `اختراق استخباراتي! تم زرع المخبر «${code.ar}» داخل عائلة ${don.nameAr} لمدة ${WARFARE_DEPTH_CONFIG.moleDurationDays} يومًا — كشف كامل + ضعف دفاعات العدو -18%!`,
    `CARTEL MOLE PLANTED! Agent "${code.en}" infiltrated ${don.nameEn}'s family for ${WARFARE_DEPTH_CONFIG.moleDurationDays}d — Full Lv.3 Intel & -18% enemy defense!`
  );
  next = awardReputation(
    next,
    30,
    `زرع مخبر داخل عائلة ${don.nameAr}`,
    `Planted Cartel Mole in ${don.nameEn}'s syndicate`,
    { actorId, milestoneKey: `cartel_mole_${targetRivalId}` }
  );
  return recordLedger(next, {
    category: 'gang',
    kind: 'war_cartel_mole',
    cityId: don.homeCityId,
    cashDelta: -cost,
    titleAr: `زرع مخبر كارتيل (${code.ar}) ضد ${don.nameAr}`,
    titleEn: `Planted Cartel Mole (${code.en}) vs ${don.nameEn}`,
    detailAr: `اختراق ${WARFARE_DEPTH_CONFIG.moleDurationDays} يومًا • -18% دفاع العدو`,
    detailEn: `${WARFARE_DEPTH_CONFIG.moleDurationDays}d penetration • -18% enemy defense`,
    severity: 'positive',
  });
}

// ============================================================================
// 2. CUSTOM WAR ULTIMATUM BUILDER (Player chooses exact demands!)
// ============================================================================

export interface CustomUltimatumPreview {
  eligible: boolean;
  demandWeight: number;
  playerLeverage: number;
  acceptChancePct: number;
  predictedOutcome: 'fold' | 'defy';
  maxCashDemand: number;
  cooldownLeft: number;
  lockReasonAr: string;
  lockReasonEn: string;
}

export function getCustomUltimatumPreview(
  state: GameState,
  payload: CustomUltimatumPayload,
  actorId: string = 'player'
): CustomUltimatumPreview {
  const wf = normalizeWarfareState(state.warfare);
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const don = world.dons[payload.targetRivalId];
  const cdLeft = Math.max(0, safeNonNegInt(wf.ultimatumCooldownUntil, 1) - state.day);
  const playerFp = getActiveFirepower(state);
  const intelForCap = don ? getDonIntelProfile(state, don.id, actorId) : null;
  const maxCashDemand = don
    ? intelForCap && intelForCap.level >= 3
      ? Math.max(10_000, Math.round((safeNonNeg(don.netWorth) * 0.15) / 1_000) * 1_000)
      : 150_000
    : 10_000;
  const reqCash = clamp(Math.round(safeNonNeg(payload.demandCash)), 0, maxCashDemand);

  const hasAnyDemand =
    reqCash > 0 ||
    Boolean(payload.demandTurfShare) ||
    Boolean(payload.demandCouncilVote) ||
    Boolean(payload.demandIndemnity) ||
    Boolean(payload.demandReleaseVassalId);

  const cashWeight = don ? Math.round((reqCash / Math.max(25_000, safeNonNeg(don.netWorth))) * 320) : 0;
  const demandWeight =
    cashWeight +
    (payload.demandTurfShare ? 22 : 0) +
    (payload.demandCouncilVote ? 25 : 0) +
    (payload.demandIndemnity ? 20 : 0) +
    (payload.demandReleaseVassalId ? 30 : 0);

  const donFp = Math.max(50, safeNonNeg(don?.firepower, 80));
  const fpRatio = playerFp / donFp;
  const archBonus =
    don?.archetype === 'enforcer'
      ? -18
      : don?.archetype === 'ghost' || don?.archetype === 'snitch'
      ? 12
      : don?.archetype === 'whale'
      ? 6
      : 0;
  const disruptBonus = safeNonNegInt(don?.disruptedDaysLeft) > 0 ? 18 : 0;
  const intel = don ? getDonIntelProfile(state, don.id, actorId) : null;
  const intelBonus = intel && intel.level >= 2 ? 8 : 0;
  const playerLeverage = Math.round(clamp(fpRatio * 48 + archBonus + disruptBonus + intelBonus, 5, 160));
  const acceptChancePct = clamp(Math.round(50 + (playerLeverage - demandWeight) * 1.15), 5, 95);

  let lockReasonAr = '';
  let lockReasonEn = '';
  if (!getModeConfig(state.gameMode).allowKineticWarfare) {
    lockReasonAr = 'متاح في وضع حرب الكارتيلات فقط.';
    lockReasonEn = 'Available in Cartel War mode only.';
  } else if (isActionCrisisLocked(state) || isLayingLow(state)) {
    lockReasonAr = 'مقفل أثناء الأزمات أو الاختفاء.';
    lockReasonEn = 'Locked during crisis or Go Dark.';
  } else if (!don) {
    lockReasonAr = 'الهدف غير موجود.';
    lockReasonEn = 'Target Don not found.';
  } else if (areBloodAllies(wf, actorId, payload.targetRivalId)) {
    lockReasonAr = 'لا يمكنك توجيه إنذار حربي لحليف الدم — افسخ التحالف أولًا.';
    lockReasonEn = 'Cannot issue an ultimatum to your Blood Ally — break the alliance first.';
  } else if (isAtWar(wf, actorId, payload.targetRivalId, state.day)) {
    lockReasonAr = 'أنتم بالفعل في حرب مفتوحة — استخدم طاولة السلام للتفاوض.';
    lockReasonEn = 'Already at war — use Sit-Down Peace Treaty instead.';
  } else if (hasActiveNonAggressionPact(wf, actorId, payload.targetRivalId, state.day)) {
    lockReasonAr = 'توجد معاهدة عدم اعتداء نشطة مع هذا الدون.';
    lockReasonEn = 'Active Non-Aggression Pact with this Don.';
  } else if (isCommissionGraceActive(don, state.day)) {
    lockReasonAr = 'الدون تحت حصانة الوافد الجديد (Blood Law).';
    lockReasonEn = 'Don is protected by newcomer Blood Law Grace.';
  } else if (cdLeft > 0) {
    lockReasonAr = `انتظار الإنذارات: متبقٍ ${cdLeft} يوم.`;
    lockReasonEn = `Ultimatum cooldown: ${cdLeft}d remaining.`;
  } else if (playerFp < WARFARE_CONSTANTS.ultimatumMinDonFp) {
    lockReasonAr = `يتطلب قوة نارية ${WARFARE_CONSTANTS.ultimatumMinDonFp}+ FP (لديك ${playerFp}).`;
    lockReasonEn = `Requires ${WARFARE_CONSTANTS.ultimatumMinDonFp}+ FP (you have ${playerFp}).`;
  } else if (!hasAnyDemand) {
    lockReasonAr = 'اختر مطلبًا واحدًا على الأقل لإرسال الإنذار.';
    lockReasonEn = 'Select at least one demand to issue the ultimatum.';
  }

  return {
    eligible: lockReasonEn === '',
    demandWeight,
    playerLeverage,
    acceptChancePct,
    predictedOutcome: acceptChancePct >= 52 ? 'fold' : 'defy',
    maxCashDemand,
    cooldownLeft: cdLeft,
    lockReasonAr,
    lockReasonEn,
  };
}

/** Executes a fully customized player War Ultimatum with chosen clauses (cash, turf, vote, indemnity, vassal release). */
export function executeCustomUltimatum(
  state: GameState,
  payload: CustomUltimatumPayload,
  actorId: string = 'player'
): GameState {
  const prev = getCustomUltimatumPreview(state, payload, actorId);
  if (!prev.eligible) return state;

  const wf = normalizeWarfareState(state.warfare);
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const don = world.dons[payload.targetRivalId];
  if (!don) return state;

  const r = nextRand(((state.prngState ^ Math.imul(state.day + 67, 0x9e3779b9)) >>> 0) || 191);
  const folds = prev.acceptChancePct >= 75 ? true : prev.acceptChancePct <= 20 ? false : r.value < prev.acceptChancePct / 100;
  const nextUltCd = state.day + WARFARE_DEPTH_CONFIG.ultimatumCooldownDays;

  if (folds) {
    const reqCash = clamp(Math.round(safeNonNeg(payload.demandCash)), 0, prev.maxCashDemand);
    const paidCash = reqCash > 0 ? Math.min(reqCash, Math.max(0, safeNonNeg(don.cash) - 1_500)) : 0;
    const nextDonCash = Math.max(0, safeNonNeg(don.cash) - paidCash);
    const nextDonNw = Math.max(10_000, safeNonNeg(don.netWorth) - paidCash);
    const nextRel = Math.max(-100, don.relation - clamp(Math.round(prev.demandWeight * 0.45), 18, 55));

    let nextMarketControl = state.marketControl;
    if (payload.demandTurfShare) {
      nextMarketControl = applySabotageMarketShareHit(
        nextMarketControl,
        don.homeCityId,
        don.specialtyCommodities,
        don.id,
        actorId
      );
    }

    const nextRising = { ...world.risingCrews };
    const nextDonsAfterUlt = { ...world.dons };
    let releasedCrewNameAr = '';
    let releasedCrewNameEn = '';
    if (payload.demandReleaseVassalId && nextRising[payload.demandReleaseVassalId]?.sponsorId === don.id) {
      const vc = nextRising[payload.demandReleaseVassalId];
      releasedCrewNameAr = vc.nameAr;
      releasedCrewNameEn = vc.nameEn;
      nextRising[payload.demandReleaseVassalId] = {
        ...vc,
        sponsorId: null,
        sponsorLoyalty: 0,
        lastActionAr: `أُطلق سراحها من رعاية ${don.nameAr} بموجب إنذارك الحربي!`,
        lastActionEn: `Released from ${don.nameEn}'s patronage under your War Ultimatum!`,
      };
    } else if (payload.demandReleaseVassalId && nextDonsAfterUlt[payload.demandReleaseVassalId]?.sponsorId === don.id) {
      const vd = nextDonsAfterUlt[payload.demandReleaseVassalId];
      releasedCrewNameAr = vd.nameAr;
      releasedCrewNameEn = vd.nameEn;
      nextDonsAfterUlt[payload.demandReleaseVassalId] = {
        ...vd,
        sponsorId: null,
        sponsorLoyalty: 0,
        lastActionAr: `أُطلق سراحه من رعاية ${don.nameAr} بموجب إنذارك الحربي!`,
        lastActionEn: `Released from ${don.nameEn}'s patronage under your War Ultimatum!`,
      };
    }

    const nextIndemnities: ActiveWarIndemnity[] = [...(wf.indemnities || [])];
    const ultDailyAmt = getUltimatumDailyIndemnity(don);
    if (payload.demandIndemnity) {
      nextIndemnities.push({
        id: `ind-ult-${don.id}-${state.day}`,
        payerId: don.id,
        receiverId: actorId,
        dailyAmount: ultDailyAmt,
        expiresDay: state.day + WARFARE_DEPTH_CONFIG.ultimatumIndemnityDays,
      });
    }

    const clausesAr: string[] = [];
    const clausesEn: string[] = [];
    if (paidCash > 0) {
      clausesAr.push(`+$${formatUsd(paidCash)} كاش`);
      clausesEn.push(`+$${formatUsd(paidCash)} cash`);
    }
    if (payload.demandTurfShare) {
      clausesAr.push('حصة سوقية');
      clausesEn.push('turf share');
    }
    if (payload.demandCouncilVote) {
      clausesAr.push('صوت انتخابي مضمون');
      clausesEn.push('Council vote pledged');
    }
    if (payload.demandIndemnity) {
      clausesAr.push(`جزية $${formatUsd(ultDailyAmt)}/ي × ${WARFARE_DEPTH_CONFIG.ultimatumIndemnityDays}ي`);
      clausesEn.push(`$${formatUsd(ultDailyAmt)}/d × ${WARFARE_DEPTH_CONFIG.ultimatumIndemnityDays}d indemnity`);
    }
    if (releasedCrewNameEn) {
      clausesAr.push(`فك رعاية ${releasedCrewNameAr}`);
      clausesEn.push(`released ${releasedCrewNameEn}`);
    }

    let next: GameState = {
      ...state,
      prngState: r.nextState,
      dirtyCash: safeNonNeg(state.dirtyCash) + paidCash,
      marketControl: nextMarketControl,
      rivals: state.rivals.map((rv) =>
        rv.id === don.id
          ? {
              ...rv,
              netWorth: nextDonNw,
              relation: nextRel,
              bribedForElection: Boolean(rv.bribedForElection || payload.demandCouncilVote),
              lastActionAr: `رضخ لمطالب إنذارك (${clausesAr.join(' • ')}) لتفادي الحرب.`,
              lastActionEn: `Accepted your ultimatum terms (${clausesEn.join(' • ')}) to avoid war.`,
            }
          : rv
      ),
      syndicateWorld: {
        ...world,
        risingCrews: nextRising,
        dons: {
          ...nextDonsAfterUlt,
          [don.id]: {
            ...don,
            cash: nextDonCash,
            netWorth: nextDonNw,
            relation: nextRel,
            bribedForElection: Boolean(don.bribedForElection || payload.demandCouncilVote),
            lastActionAr: `رضخ لمطالب إنذارك (${clausesAr.join(' • ')}) لتفادي الحرب.`,
            lastActionEn: `Accepted your ultimatum terms (${clausesEn.join(' • ')}) to avoid war.`,
          },
        },
      },
      warfare: {
        ...wf,
        ultimatumCooldownUntil: nextUltCd,
        indemnities: nextIndemnities.slice(-12),
      },
    };
    next = shiftUnderworldRep(
      next,
      -40,
      `فرض مطالب إنذار حربي على ${don.nameAr}`,
      `Forced War Ultimatum terms on ${don.nameEn}`
    );
    next = appendWarLog(
      next,
      'success',
      `رضخ ${withDonTitleAr(don.nameAr)} لإنذارك الحربي ونفّذ مطالبك: ${clausesAr.join(' • ')}!`,
      `ULTIMATUM ACCEPTED! ${withDonTitleEn(don.nameEn)} folded and fulfilled your terms: ${clausesEn.join(' • ')}!`
    );
    return recordLedger(next, {
      category: 'empire',
      kind: 'war_custom_ultimatum_fold',
      cityId: state.cityId,
      ...(paidCash > 0 ? { cashDelta: paidCash } : {}),
      titleAr: `إنذار حربي ناجح ضد ${don.nameAr}`,
      titleEn: `Ultimatum Accepted by ${don.nameEn}`,
      detailAr: clausesAr.join(' • '),
      detailEn: clausesEn.join(' • '),
      severity: 'positive',
    });
  }

  // Defied -> Open Blood Feud + Don receives valid Casus Belli!
  const newWar: CartelWar = {
    id: `war-cult-${actorId}-${don.id}-${state.day}`,
    actorA: actorId,
    actorB: don.id,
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
    stanceB: don.archetype === 'enforcer' ? 'total_war' : don.archetype === 'whale' ? 'blockade' : 'guerrilla',
    exhaustionA: 0,
    exhaustionB: 0,
    recentEvents: [],
    lastStrikeDay: state.day,
  };
  const rivalCb: CasusBelliRecord = {
    id: `cb-cult-${don.id}-${actorId}-${state.day}`,
    victimId: don.id,
    againstId: actorId,
    reasonAr: 'رفض مطالب إنذار حربي قاسية منك',
    reasonEn: 'Defied your aggressive War Ultimatum demands',
    createdDay: state.day,
    expiresDay: state.day + WARFARE_CONFIG.casusBelliDays,
    consumed: false,
  };
  const nextRel = Math.max(-100, don.relation - 50);
  return appendWarLog(
    {
      ...state,
      prngState: r.nextState,
      rivals: state.rivals.map((rv) =>
        rv.id === don.id
          ? {
              ...rv,
              relation: nextRel,
              lastActionAr: 'رفض مطالبك وأعلن حربًا مفتوحة ضدك!',
              lastActionEn: 'Rejected your demands and declared open war!',
            }
          : rv
      ),
      syndicateWorld: {
        ...world,
        dons: {
          ...world.dons,
          [don.id]: {
            ...don,
            relation: nextRel,
            lastActionAr: 'رفض مطالبك وأعلن حربًا مفتوحة ضدك!',
            lastActionEn: 'Rejected your demands and declared open war!',
          },
        },
      },
      warfare: {
        ...wf,
        activeWars: [...wf.activeWars, newWar],
        grievances: [...wf.grievances, rivalCb].slice(-WARFARE_CONSTANTS.grievancesCap),
        ultimatumCooldownUntil: nextUltCd,
      },
    },
    'danger',
    `رفض ${withDonTitleAr(don.nameAr)} مطالبك وأشعل حربًا مفتوحة لمدة ${WARFARE_CONFIG.warDurationDays} يومًا مع مبرر ثأر (Casus Belli) ضدك!`,
    `ULTIMATUM DEFIED! ${withDonTitleEn(don.nameEn)} rejected your terms, igniting a ${WARFARE_CONFIG.warDurationDays}-day Blood Feud with Casus Belli!`
  );
}

// ============================================================================
// 3. CUSTOMIZABLE TACTICAL STRIKE PLANNER (Task Force + Approach + ROE + False Flag)
// ============================================================================

export interface PlannedStrikePreview {
  eligible: boolean;
  winOddsPct: number;
  effectiveAttackFp: number;
  effectiveEnemyFp: number;
  prepCost: number;
  estHeatGain: number;
  estWpGain: number;
  maxPlayerKia: number;
  falseFlagCoverPct: number;
  intelBonusPct: number;
  fogWarning: boolean;
  /** v5.3.0 War Engine 3.0 Tactical Modifiers Telemetry */
  assassinationMode?: 'direct' | 'remote';
  sniperBonusPct?: number;
  rpgBonusPct?: number;
  smashBonusPct?: number;
  homeTurfBonusPct?: number;
  isCounterHit?: boolean;
  myStance?: WarStance;
  myExhaustionPenaltyPct?: number;
  enemyExhaustionPenaltyPct?: number;
  warzonePct?: number;
  lockReasonAr: string;
  lockReasonEn: string;
}

export function getPlannedStrikePreview(
  state: GameState,
  payload: PlannedStrikePayload,
  actorId: string = 'player'
): PlannedStrikePreview {
  const wf = normalizeWarfareState(state.warfare);
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const don = world.dons[payload.targetRivalId];
  const diff = getDifficultyConfig(state.difficulty);
  const intel = don ? getDonIntelProfile(state, don.id, actorId) : null;

  const freeEnf = getAvailableEnforcers(state);
  const basePlayerFp = getActiveFirepower(state);
  const cdLeft = Math.max(0, wf.raidCooldownUntil - state.day);
  const totalFunds = safeNonNeg(state.dirtyCash) + safeNonNeg(state.cleanCash) + safeNonNeg(state.bank?.checking);

  const scaleMult: Record<TaskForceScale, number> = {
    light: 0.65,
    balanced: 0.9,
    all_in: 1.15,
  };
  const scaleKiaMult: Record<TaskForceScale, number> = {
    light: 0.55,
    balanced: 0.85,
    all_in: 1.25,
  };

  // Check active war stance & exhaustion combat modifiers
  const activeWar = getActiveWarBetween(wf, actorId, payload.targetRivalId, state.day);
  const isPlayerWarA = Boolean(activeWar && activeWar.actorA === actorId);
  const myStance: WarStance = activeWar
    ? isPlayerWarA
      ? activeWar.stanceA || 'guerrilla'
      : activeWar.stanceB || 'guerrilla'
    : 'guerrilla';
  const myWarExh = activeWar
    ? isPlayerWarA
      ? safeNonNegInt(activeWar.exhaustionA)
      : safeNonNegInt(activeWar.exhaustionB)
    : 0;
  const enemyWarExh = activeWar
    ? isPlayerWarA
      ? safeNonNegInt(activeWar.exhaustionB)
      : safeNonNegInt(activeWar.exhaustionA)
    : 0;
  const myExhMult = getWarExhaustionCombatMult(myWarExh);
  const enemyExhMult = getWarExhaustionCombatMult(enemyWarExh);

  const targetSite =
    payload.facilityId && don
      ? don.assets.find((a) => a.id === payload.facilityId && a.sealedDaysLeft <= 0)
      : don?.assets.find((a) => a.sealedDaysLeft <= 0);
  const targetCityId =
    payload.strikeType === 'smash_grab' || payload.strikeType === 'loot_burn'
      ? targetSite?.cityId || don?.homeCityId || state.cityId
      : don?.cityId || state.cityId;

  // Base enemy defense per strike type
  let baseEnemyFp = don ? safeNonNeg(don.firepower, 80) : 100;
  if (payload.strikeType === 'smash_grab' || payload.strikeType === 'loot_burn') {
    baseEnemyFp = targetSite
      ? Math.max(
          45,
          Math.round(
            targetSite.garrison * 42 + targetSite.tier * 35 + safeNonNeg(don?.firepower, 80) * 0.25
          )
        )
      : 80;
  } else if (payload.strikeType === 'convoy') {
    baseEnemyFp = Math.max(50, Math.round(baseEnemyFp * 0.55));
  } else if (payload.strikeType === 'turf_ambush') {
    baseEnemyFp = Math.max(45, Math.round(baseEnemyFp * 0.82));
  } else if (payload.strikeType === 'field_assassination') {
    const activeCnt = don ? don.assets.filter((a) => a.sealedDaysLeft <= 0).length : 0;
    const garrSum = don
      ? don.assets.filter((a) => a.sealedDaysLeft <= 0).reduce((s, a) => s + safeNonNegInt(a.garrison), 0)
      : 0;
    baseEnemyFp = Math.max(
      80,
      Math.round((baseEnemyFp * 0.95 + activeCnt * 95 + garrSum * 35) * diff.warAggressionMult)
    );
  }

  // Approach modifiers (genuine trade-offs + hard counters!)
  let attMult = scaleMult[payload.scale];
  const capoSabotageActive = Boolean(
    don && safeNonNegInt(wf.capoSabotageUntil?.[don.id]) >= state.day
  );
  const targetOverwatch = don ? getDefensiveOverwatchBonus(state, targetCityId, don.id) : 0;
  let defMult =
    (1 - (intel?.defenseDebuffPct ?? 0) / 100) *
    (1 + targetOverwatch) *
    (capoSabotageActive ? 0.6 : 1.0) *
    (payload.strikeType === 'capture_intact' ? 1.12 : 1.0);
  let heatMult = 1.0;
  let wpMult = 1.0;
  const isAssassLocal = Boolean(don && canRaidFacilityLocally(state, don.cityId));
  const assassMode: 'direct' | 'remote' = isAssassLocal ? 'direct' : 'remote';
  const isCounterHit = Boolean(
    payload.strikeType === 'field_assassination' &&
      don &&
      safeNonNegInt(wf.counterHitUntil?.[don.id]) >= state.day
  );
  const hasLoadedSniper = Boolean(
    state.gang?.arsenal?.sniper_50 &&
      state.gang.arsenal.sniper_50.qty > 0 &&
      state.gang.arsenal.sniper_50.ammo > 0 &&
      state.gang.arsenal.sniper_50.condition >= 20
  );
  const hasLoadedRpg = Boolean(
    state.gang?.arsenal?.rpg_7 &&
      state.gang.arsenal.rpg_7.qty > 0 &&
      state.gang.arsenal.rpg_7.ammo > 0 &&
      state.gang.arsenal.rpg_7.condition >= 20
  );
  const sniperBonusPct = payload.strikeType === 'field_assassination' && hasLoadedSniper ? 18 : 0;
  const rpgBonusPct = payload.strikeType === 'loot_burn' && hasLoadedRpg ? 35 : 0;
  const smashBonusPct = payload.strikeType === 'smash_grab' ? 10 : 0;
  const hasOwnedHomeTurf = Boolean(
    payload.strikeType === 'turf_ambush' &&
      ((state.assets || []).some((a) => a.cityId === targetCityId && a.sealedDaysLeft <= 0 && !a.mothballed) ||
        Boolean(state.stashHouses?.[targetCityId]))
  );
  const homeTurfBonusPct = hasOwnedHomeTurf ? 20 : 0;

  let prepCost = getStrikeApproachPrepCost(don, payload.approach);
  if (payload.strikeType === 'field_assassination' && don) {
    prepCost += getAssassinationCost(state, don, assassMode, actorId);
    if (assassMode === 'remote') attMult *= 0.9;
    if (sniperBonusPct > 0) attMult *= 1 + sniperBonusPct / 100;
  }
  if (rpgBonusPct > 0) {
    attMult *= 1 + rpgBonusPct / 100;
  }
  if (smashBonusPct > 0) {
    attMult *= 1 + smashBonusPct / 100;
  }
  if (homeTurfBonusPct > 0) {
    attMult *= 1 + homeTurfBonusPct / 100;
  }
  if (payload.approach === 'inside_job' && don) {
    defMult *= 0.65;
    heatMult *= 0.75;
  } else if (payload.approach === 'surgical') {
    heatMult *= 0.55;
    wpMult *= 0.6;
    if (intel && intel.level >= 2) attMult *= 1.1;
    // Hard counter: surgical struggles against heavily fortified T3+ sites
    if (targetSite && targetSite.tier >= 3 && targetSite.garrison >= 3) {
      attMult *= 0.88;
    }
  } else if (payload.approach === 'shock_awe') {
    attMult *= 1.22;
    heatMult *= 1.6;
    wpMult *= 1.55;
  } else if (payload.approach === 'false_flag') {
    heatMult *= 0.7;
    wpMult *= 0.65;
  }

  // Stance & War Exhaustion combat impact (Symmetric attrition!)
  if (myStance === 'total_war') attMult *= 1.16;
  if (myStance === 'blockade' && payload.strikeType === 'convoy') attMult *= 1.14;
  attMult *= myExhMult;
  defMult *= enemyExhMult;

  // ROE + Counter-Hit modifiers
  let roeOddsShift = isCounterHit ? DIPLOMACY_CONFIG.counterHitOddsBonusPct / 100 : 0;
  if (payload.roe === 'abort_first_kia') {
    roeOddsShift -= 0.07;
  } else if (payload.roe === 'no_witnesses') {
    roeOddsShift += 0.08;
    wpMult *= 0.7;
  }

  const effectiveAttackFp = Math.max(1, Math.round(basePlayerFp * attMult));
  const effectiveEnemyFp = Math.max(25, Math.round(baseEnemyFp * defMult));
  const rawOdds =
    (effectiveAttackFp / Math.max(1, effectiveAttackFp + effectiveEnemyFp * 0.92)) * 1.12 +
    roeOddsShift;
  const winOddsPct = Math.round(clamp(rawOdds, 0.12, 0.92) * 100);

  const baseHeat =
    payload.strikeType === 'field_assassination'
      ? 22
      : payload.strikeType === 'loot_burn'
      ? 16
      : 10;
  const baseWp =
    payload.strikeType === 'field_assassination'
      ? 120
      : payload.strikeType === 'loot_burn'
      ? 90
      : 45;
  const cityWz = safeNonNeg(wf.cityWarzone?.[targetCityId]);
  const warzoneHeatMult = cityWz >= 65 ? 1.2 : 1.0;
  const estHeatGain = Math.min(45, Math.round(baseHeat * heatMult * warzoneHeatMult * diff.heatGainMult));
  const estWpGain = Math.round(baseWp * wpMult * diff.wantedGainMult);

  let maxPlayerKia = Math.min(
    freeEnf,
    Math.max(
      1,
      Math.ceil(
        freeEnf *
          (payload.strikeType === 'field_assassination' ? 0.28 : 0.2) *
          scaleKiaMult[payload.scale] *
          (payload.approach === 'surgical' ? 0.7 : 1.0) *
          (myStance === 'guerrilla' ? 0.65 : 1.0)
      )
    )
  );
  if (payload.roe === 'abort_first_kia') {
    maxPlayerKia = Math.min(maxPlayerKia, 1);
  }

  const falseFlagCoverPct = intel && intel.level >= 2 ? 88 : 68;
  const minEnfReq = payload.strikeType === 'field_assassination' ? 3 : 2;
  const assassCdLeft =
    payload.strikeType === 'field_assassination'
      ? Math.max(0, safeNonNegInt(wf.assassinationCooldownUntil, 1) - state.day)
      : 0;
  const isTargetBloodAlly = Boolean(don && areBloodAllies(wf, actorId, don.id));

  let lockReasonAr = '';
  let lockReasonEn = '';
  if (!getModeConfig(state.gameMode).allowKineticWarfare) {
    lockReasonAr = 'متاح في وضع حرب الكارتيلات فقط.';
    lockReasonEn = 'Cartel War mode only.';
  } else if (isActionCrisisLocked(state) || isLayingLow(state)) {
    lockReasonAr = 'مقفل أثناء الأزمات أو الاختفاء.';
    lockReasonEn = 'Locked during crisis or Go Dark.';
  } else if (!don) {
    lockReasonAr = 'الهدف غير موجود.';
    lockReasonEn = 'Target Don not found.';
  } else if (isTargetBloodAlly) {
    lockReasonAr = 'لا يمكنك شن عملية ضد حليف الدم الخاص بك — افسخ التحالف أولًا.';
    lockReasonEn = 'Cannot launch operations against your Blood Ally — break the alliance first.';
  } else if (cdLeft > 0) {
    lockReasonAr = `تبريد العمليات: متبقٍ ${cdLeft} يوم.`;
    lockReasonEn = `Ops cooldown: ${cdLeft}d remaining.`;
  } else if (assassCdLeft > 0) {
    lockReasonAr = `تبريد عقود الاغتيال: متبقٍ ${assassCdLeft} يوم.`;
    lockReasonEn = `Assassination cooldown: ${assassCdLeft}d remaining.`;
  } else if (
    (payload.strikeType === 'smash_grab' ||
      payload.strikeType === 'loot_burn' ||
      payload.strikeType === 'capture_intact') &&
    !targetSite
  ) {
    lockReasonAr = 'لا توجد منشآت نشطة لهذا الدون.';
    lockReasonEn = 'No active facilities on this Don.';
  } else if (payload.strikeType === 'turf_ambush' && !activeWar) {
    lockReasonAr = 'الكمين الإقليمي يتطلب وجود حرب مفتوحة مع الدون.';
    lockReasonEn = 'Turf Ambush requires an active Blood Feud war.';
  } else if (
    payload.strikeType === 'field_assassination' &&
    !canRaidFacilityLocally(state, targetCityId) &&
    !isCounterHit &&
    !(intel && intel.level >= 2)
  ) {
    lockReasonAr = 'الاغتيال عن بُعد يتطلب كشف موقع الدون بالاستطلاع (Recon) أو مخبر كارتيل (Intel Lv.2+).';
    lockReasonEn = 'Remote Assassination requires Intel Lv.2+ (Field Recon or Cartel Mole) to lock location.';
  } else if (
    payload.strikeType !== 'field_assassination' &&
    !canRaidFacilityLocally(state, targetCityId)
  ) {
    const cityObj = CITY_MAP[targetCityId];
    lockReasonAr = `يتطلب التواجد أو فتح مخزن في ${cityObj?.nameAr || targetCityId}.`;
    lockReasonEn = `Requires presence or Stash House in ${cityObj?.nameEn || targetCityId}.`;
  } else if (freeEnf < minEnfReq) {
    lockReasonAr = `يتطلب ${minEnfReq}+ مقاتلين أحرار (المتاح ${freeEnf}).`;
    lockReasonEn = `Requires ${minEnfReq}+ free fighters (${freeEnf} free).`;
  } else if (totalFunds < prepCost) {
    lockReasonAr = `تحتاج $${formatUsd(prepCost)} لتمويل تجهيز العملية.`;
    lockReasonEn = `Need $${formatUsd(prepCost)} to fund operation prep.`;
  } else if (
    payload.approach === 'false_flag' &&
    (!payload.frameRivalId ||
      payload.frameRivalId === payload.targetRivalId ||
      !world.dons[payload.frameRivalId])
  ) {
    lockReasonAr = 'اختر دونًا ثالثًا حيًا لتلبيسه عملية العلم الزائف.';
    lockReasonEn = 'Select a valid 3rd living Don to frame for False Flag.';
  }

  return {
    eligible: lockReasonEn === '',
    winOddsPct,
    effectiveAttackFp,
    effectiveEnemyFp,
    prepCost,
    estHeatGain,
    estWpGain,
    maxPlayerKia,
    falseFlagCoverPct,
    intelBonusPct: intel?.defenseDebuffPct ?? 0,
    fogWarning: Boolean(intel && intel.level === 0),
    ...(payload.strikeType === 'field_assassination' ? { assassinationMode: assassMode } : {}),
    ...(sniperBonusPct > 0 ? { sniperBonusPct } : {}),
    ...(rpgBonusPct > 0 ? { rpgBonusPct } : {}),
    ...(smashBonusPct > 0 ? { smashBonusPct } : {}),
    ...(homeTurfBonusPct > 0 ? { homeTurfBonusPct } : {}),
    ...(isCounterHit ? { isCounterHit: true } : {}),
    ...(activeWar ? { myStance } : {}),
    ...(myExhMult < 1 ? { myExhaustionPenaltyPct: Math.round((1 - myExhMult) * 100) } : {}),
    ...(enemyExhMult < 1 ? { enemyExhaustionPenaltyPct: Math.round((1 - enemyExhMult) * 100) } : {}),
    ...(cityWz >= 40 ? { warzonePct: cityWz } : {}),
    lockReasonAr,
    lockReasonEn,
  };
}

/** Executes a customized Strike Plan with Task Force Scale, Operational Approach (incl. Inside Job & False Flag) & ROE! */
export function executePlannedStrike(
  state: GameState,
  payload: PlannedStrikePayload,
  actorId: string = 'player'
): GameState {
  const prev = getPlannedStrikePreview(state, payload, actorId);
  if (!prev.eligible) return state;

  const paid = prev.prepCost > 0 ? spendWarFunds(state, prev.prepCost) : {
    dirtyCash: safeNonNeg(state.dirtyCash),
    cleanCash: safeNonNeg(state.cleanCash),
    checking: safeNonNeg(state.bank?.checking),
  };
  if (!paid) return state;

  const wf = normalizeWarfareState(state.warfare);
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const don = world.dons[payload.targetRivalId];
  if (!don) return state;

  const targetSite =
    payload.facilityId
      ? don.assets.find((a) => a.id === payload.facilityId && a.sealedDaysLeft <= 0)
      : don.assets.find((a) => a.sealedDaysLeft <= 0);
  const targetCityId =
    payload.strikeType === 'smash_grab' ||
    payload.strikeType === 'loot_burn' ||
    payload.strikeType === 'capture_intact'
      ? targetSite?.cityId || don.homeCityId
      : don.cityId;
  const city = CITY_MAP[targetCityId];

  const deployment = computeCombatDeployment(state);
  const ammoFrac = payload.approach === 'shock_awe' ? 0.7 : payload.approach === 'surgical' ? 0.35 : 0.5;
  const usedRpgInBurn = payload.strikeType === 'loot_burn' && (prev.rpgBonusPct ?? 0) > 0;
  const gangAfterAmmo = applyKineticAmmoWear(state.gang, deployment, {
    ammoFraction: ammoFrac,
    conditionWear: payload.approach === 'shock_awe' ? 8 : 5,
    extraRpgShot: usedRpgInBurn,
    extraRpgWear: WARFARE_CONSTANTS.rpgExtraWear,
  });

  const r = nextRand(((state.prngState ^ Math.imul(state.day + 97, 0x85ebca6b)) >>> 0) || 223);
  const rFf = nextRand(r.nextState);
  const victory = r.value < prev.winOddsPct / 100;
  const nextCd = state.day + WARFARE_CONFIG.raidCooldownDays;
  const freeEnf = getAvailableEnforcers(state);
  const rawPlayerKia = victory
    ? payload.roe === 'abort_first_kia' || payload.approach === 'surgical'
      ? 0
      : r.value > (prev.winOddsPct / 100) * 0.65
      ? Math.min(prev.maxPlayerKia, 1)
      : 0
    : Math.min(freeEnf, prev.maxPlayerKia);
  const playerKia = applyMedicCasualtyReduction(rawPlayerKia, state.gang?.hasMedic);
  const nextGang = playerKia > 0 ? deductCombatUnits(normalizeGangState(gangAfterAmmo), playerKia) : gangAfterAmmo;

  // Handle False Flag resolution
  const isFalseFlag = payload.approach === 'false_flag' && Boolean(payload.frameRivalId);
  const framedDon = isFalseFlag && payload.frameRivalId ? world.dons[payload.frameRivalId] : undefined;
  const falseFlagHeld = isFalseFlag && Boolean(framedDon) && rFf.value < prev.falseFlagCoverPct / 100;

  let nextWars = [...wf.activeWars];
  const nextGrievances = [...wf.grievances];
  const nextDons = { ...world.dons };
  let nextRivals = [...state.rivals];
  let nextDirtyCash = paid.dirtyCash;
  const nextInventory = { ...state.inventory };
  const nextStashHouses = state.stashHouses ? { ...state.stashHouses } : {};
  let cargoLootedUnits = 0;
  let nextThirst = state.thirst || {};
  let nextMarketControl = state.marketControl;
  let spoilsCash = 0;
  let actualTreasuryDrain = 0;
  let burnedSite = false;

  const extraExhaustion = (payload.approach === 'shock_awe' ? 12 : 4) + (payload.strikeType === 'turf_ambush' ? 8 : 0);

  // Apply operation effects on victory
  if (victory) {
    if (payload.strikeType === 'field_assassination') {
      // v5.3.0 War Engine 3.0: Complete Assassination Resolution (Elastic Spoils, False Flag Framing,
      // Counter-Hit Honor, Diplomatic Ripple, Assassination Cooldown, Warzone Escalation & +140 RP!)
      spoilsCash = Math.min(
        safeNonNeg(don.cash),
        computeElasticProgressiveValue(safeNonNeg(don.cash), 0.45, { floor: 15_000, roundStep: 500 })
      );
      nextDirtyCash += spoilsCash;
      const nextCounterMap = { ...(wf.counterHitUntil || {}) };
      delete nextCounterMap[don.id];
      const nextAssassCd = state.day + DIPLOMACY_CONFIG.remoteAssassinationCooldownDays;
      const isCounter = Boolean(prev.isCounterHit);

      let assassWars = [...nextWars];
      let assassRivals = [...nextRivals];
      const assassDons = { ...nextDons };
      let ffLogAr = '';
      let ffLogEn = '';

      if (isFalseFlag && framedDon) {
        if (falseFlagHeld) {
          const victimAllies = getActorAllies(wf, don.id).filter(
            (id) => id !== actorId && id !== framedDon.id && Boolean(assassDons[id])
          );
          const avengerId =
            victimAllies[0] ||
            Object.values(assassDons)
              .filter((d) => d.id !== don.id && d.id !== framedDon.id)
              .sort((a, b) => b.relation - a.relation)[0]?.id;
          if (avengerId && assassDons[avengerId] && !isAtWar({ ...wf, activeWars: assassWars }, avengerId, framedDon.id, state.day)) {
            assassWars.push({
              id: `war-ffkill-${avengerId}-${framedDon.id}-${state.day}`,
              actorA: avengerId,
              actorB: framedDon.id,
              startedDay: state.day,
              expiresDay: state.day + WARFARE_CONFIG.warDurationDays,
              aggressorId: avengerId,
              casualtiesA: 0,
              casualtiesB: 0,
              warScoreA: 0,
              stanceA: 'total_war',
              stanceB: 'guerrilla',
              exhaustionA: 5,
              exhaustionB: 10,
              recentEvents: [
                {
                  day: state.day,
                  kind: 'false_flag',
                  attackerId: framedDon.id,
                  defenderId: don.id,
                  winnerId: framedDon.id,
                  cityId: targetCityId,
                  casualtiesAttacker: 0,
                  casualtiesDefender: 1,
                  cashLooted: spoilsCash,
                  summaryAr: `اغتيال علم زائف لـ ${don.nameAr} أُلصِق بـ ${framedDon.nameAr}!`,
                  summaryEn: `False Flag assassination of ${don.nameEn} pinned on ${framedDon.nameEn}!`,
                },
              ],
              lastStrikeDay: state.day,
            });
            ffLogAr = `اغتيال علم زائف أسطوري! سقط ${don.nameAr} وأُلصقت التهمة بـ ${framedDon.nameAr} فأعلن ${assassDons[avengerId].nameAr} الحرب عليه بدلًا منك!`;
            ffLogEn = `FALSE FLAG ASSASSINATION MASTERSTROKE! ${don.nameEn} eliminated and pinned on ${framedDon.nameEn} — ${assassDons[avengerId].nameEn} declared war on them instead of you!`;
          } else {
            ffLogAr = `اغتيال علم زائف ناجح! سقط ${don.nameAr} وأُلصقت التهمة بـ ${framedDon.nameAr} دون أي ارتداد دبلوماسي عليك!`;
            ffLogEn = `FALSE FLAG ASSASSINATION! ${don.nameEn} eliminated and pinned on ${framedDon.nameEn} with zero diplomatic backlash on you!`;
          }
        } else {
          if (!isAtWar({ ...wf, activeWars: assassWars }, actorId, framedDon.id, state.day)) {
            assassWars.push({
              id: `war-ffkill-blown-${framedDon.id}-${state.day}`,
              actorA: framedDon.id,
              actorB: actorId,
              startedDay: state.day,
              expiresDay: state.day + WARFARE_CONFIG.warDurationDays,
              aggressorId: actorId,
              casualtiesA: 0,
              casualtiesB: playerKia,
              warScoreA: 10,
              stanceA: 'total_war',
              stanceB: 'guerrilla',
              exhaustionA: 0,
              exhaustionB: 8,
              recentEvents: [],
              lastStrikeDay: state.day,
            });
          }
          assassDons[framedDon.id] = {
            ...assassDons[framedDon.id],
            relation: Math.max(-100, assassDons[framedDon.id].relation - 50),
          };
          assassRivals = assassRivals.map((rv) =>
            rv.id === framedDon.id ? { ...rv, relation: assassDons[framedDon.id].relation } : rv
          );
          ffLogAr = `نجح الاغتيال لكن انكشف العلم الزائف! علم ${framedDon.nameAr} بمؤامرة التلفيق وأعلن الحرب عليك!`;
          ffLogEn = `Target eliminated, but FALSE FLAG WAS BLOWN! ${framedDon.nameEn} discovered the framing plot and declared war on YOU!`;
        }
      }

      const brokePactKill = !falseFlagHeld && hasActiveNonAggressionPact(wf, actorId, don.id, state.day);
      const nextPactsKill = brokePactKill
        ? (wf.nonAggressionPacts || []).filter(
            (p) => !((p.actorA === actorId && p.actorB === don.id) || (p.actorA === don.id && p.actorB === actorId))
          )
        : wf.nonAggressionPacts || [];
      const sanctionedKill = isActorCouncilSanctioned(state.council, don.id, state.day);
      const justKill = isCounter || sanctionedKill || hasValidCasusBelli(wf, actorId, don.id, state.day);
      const brokePaxKill = !falseFlagHeld && !isCounter && isPaxMafiosaActive(state.council, state.day) && !sanctionedKill;
      const brokeGraceKill = !falseFlagHeld && !isCounter && isCommissionGraceActive(don, state.day) && !justKill;
      const nextSancKill = brokeGraceKill
        ? Math.max(wf.sanctionedUntilDay, state.day + WARFARE_CONFIG.graceBreakSanctionDays)
        : wf.sanctionedUntilDay;

      let killState: GameState = {
        ...state,
        prngState: rFf.nextState,
        dirtyCash: nextDirtyCash,
        cleanCash: paid.cleanCash,
        bank: { ...state.bank, checking: paid.checking },
        heat: clamp(roundTo(safeNonNeg(state.heat) + prev.estHeatGain, 1), 0, 100),
        suspicion: clamp(
          roundTo(safeNonNeg(state.suspicion) + (payload.approach === 'inside_job' ? 5 : 0), 1),
          0,
          100
        ),
        gang: nextGang,
        assets: playerKia > 0 ? clampAssetGarrisons(state.assets, nextGang.enforcers, nextGang.combatUnits) : state.assets,
        rivals: assassRivals,
        syndicateWorld: { ...world, dons: assassDons },
        warfare: {
          ...wf,
          activeWars: assassWars,
          nonAggressionPacts: nextPactsKill,
          raidCooldownUntil: nextCd,
          assassinationCooldownUntil: nextAssassCd,
          counterHitUntil: nextCounterMap,
          sanctionedUntilDay: nextSancKill,
          cityWarzone: addCityWarzoneHeat(wf.cityWarzone, targetCityId, 26),
        },
      };
      if (!falseFlagHeld) {
        if (isCounter) {
          killState = shiftUnderworldRep(
            killState,
            90,
            `رد اغتيال مشروع ضد ${don.nameAr}`,
            `Justified Counter-Hit elimination of ${don.nameEn}`
          );
        } else {
          killState = applyWarfareUnderworldStanding(killState, {
            brokePax: brokePaxKill,
            brokeGrace: brokeGraceKill,
            hasJustCause: justKill,
            unprovokedDelta: -180,
            paxAr: `خرق هدنة المجلس باغتيال ${don.nameAr}`,
            paxEn: `Broke Pax Mafiosa via assassination of ${don.nameEn}`,
            graceAr: `خرق حصانة الدم باغتيال ${don.nameAr}`,
            graceEn: `Violated Blood Law Grace by assassinating ${don.nameEn}`,
            honorAr: `اغتيال مشروع ضد ${don.nameAr}`,
            honorEn: `Justified elimination of ${don.nameEn}`,
            unprovokedAr: `اغتيال مخطّط ضد ${don.nameAr}`,
            unprovokedEn: `Planned assassination of ${don.nameEn}`,
          });
        }
        if (brokePactKill) {
          killState = shiftUnderworldRep(killState, -180, `خرق معاهدة عدم الاعتداء باغتيال ${don.nameAr}`, `Broke NAP by assassinating ${don.nameEn}`);
        }
        killState = applyDiplomaticRippleOnHostility(killState, don.id, actorId, 'heavy');
      }
      if (payload.roe === 'no_witnesses') {
        killState = shiftUnderworldRep(killState, -45, `اغتيال بلا شهود ضد ${don.nameAr}`, `No-Witnesses assassination of ${don.nameEn}`);
      }
      killState = awardReputation(
        killState,
        140,
        `تصفية مخطّطة لـ ${withDonTitleAr(don.nameAr)}`,
        `Planned assassination of ${withDonTitleEn(don.nameEn)}`,
        { actorId }
      );
      killState = addWantedPoints(killState, prev.estWpGain, {
        identifyOnAdd: !falseFlagHeld,
        frontCoverApplies: false,
        godfatherApplies: true,
        actorId,
        agency: 'fbi',
      });
      if (ffLogAr) {
        killState = appendWarLog(killState, falseFlagHeld ? 'success' : 'danger', ffLogAr, ffLogEn);
      }
      killState = recordLedger(killState, {
        category: 'gang',
        kind: 'war_planned_assassination_win',
        cityId: targetCityId,
        cashDelta: spoilsCash - prev.prepCost,
        titleAr: `عملية اغتيال مخطّطة (${payload.approach}): ${don.nameAr}`,
        titleEn: `Planned Assassination (${payload.approach}): ${don.nameEn}`,
        detailAr: `غنائم +$${formatUsd(spoilsCash)} • تكلفة -$${formatUsd(prev.prepCost)}${falseFlagHeld ? ' • علم زائف متقن' : ''}`,
        detailEn: `Spoils +$${formatUsd(spoilsCash)} • Prep -$${formatUsd(prev.prepCost)}${falseFlagHeld ? ' • False Flag Held' : ''}`,
        severity: 'positive',
      });
      return eliminateSyndicateDon(
        killState,
        don.id,
        `اغتيال مخطّط (${payload.approach}) في ${city?.nameAr || targetCityId}`,
        `Planned Assassination (${payload.approach}) in ${city?.nameEn || targetCityId}`,
        actorId
      );
    }

    const updatedAssets = don.assets.map((a) => ({ ...a }));
    let capturedSiteAsset: import('./types').ProductionAsset | null = null;
    if (
      (payload.strikeType === 'smash_grab' ||
        payload.strikeType === 'loot_burn' ||
        payload.strikeType === 'capture_intact') &&
      targetSite
    ) {
      const idx = updatedAssets.findIndex((a) => a.id === targetSite.id);
      const isBurnOp = payload.strikeType === 'loot_burn';
      const isCaptureOp = payload.strikeType === 'capture_intact';
      const storedQty = safeNonNegInt(targetSite.storedQty);
      const cargoFrac = isCaptureOp
        ? 0.5
        : isBurnOp
        ? WARFARE_CONSTANTS.lootFracBurn
        : WARFARE_CONSTANTS.lootFracSmash;
      const rawCargoLoot = Math.min(storedQty, Math.max(storedQty > 0 ? 1 : 0, Math.round(storedQty * cargoFrac)));
      const comm = COMMODITY_MAP[targetSite.commodityId];
      let fencedCargoCash = 0;
      if (rawCargoLoot > 0 && comm) {
        const uw = getSafeItemWeight(comm.weight);
        const purity = safeNonNeg(targetSite.storedPurity, 1) || 1;
        let rem = rawCargoLoot;
        if (state.cityId === targetSite.cityId) {
          const freeW = Math.max(0, getCargoCapacity(state) - getCargoUsed(nextInventory));
          const fit = Math.min(rem, Math.floor(freeW / Math.max(0.1, uw)));
          if (fit > 0) {
            const ex = nextInventory[comm.id];
            const pq = safeNonNegInt(ex?.qty);
            nextInventory[comm.id] = {
              qty: pq + fit,
              avgCost: pq > 0 ? Math.max(1, Math.round((safeNonNeg(ex?.avgCost) * pq) / (pq + fit))) : 1,
              purity: pq > 0 ? roundTo((pq * (ex?.purity ?? 1) + fit * purity) / (pq + fit), 2) : purity,
            };
            cargoLootedUnits += fit;
            rem -= fit;
          }
        }
        const localStash = nextStashHouses[targetSite.cityId];
        if (rem > 0 && localStash) {
          const stFreeW = Math.max(0, safeNonNeg(localStash.capacity) - getStashUsedWeight(localStash));
          const fitSt = Math.min(rem, Math.floor(stFreeW / Math.max(0.1, uw)));
          if (fitSt > 0) {
            const stItems = { ...localStash.items };
            const ex = stItems[comm.id];
            const pq = safeNonNegInt(ex?.qty);
            stItems[comm.id] = {
              ...(ex ?? { qty: 0, avgCost: 1, purity, dripEnabled: false }),
              qty: pq + fitSt,
              avgCost: pq > 0 ? Math.max(1, Math.round((safeNonNeg(ex?.avgCost) * pq) / (pq + fitSt))) : 1,
              purity: pq > 0 ? roundTo((pq * (ex?.purity ?? 1) + fitSt * purity) / (pq + fitSt), 2) : purity,
            };
            nextStashHouses[targetSite.cityId] = { ...localStash, items: stItems };
            cargoLootedUnits += fitSt;
            rem -= fitSt;
          }
        }
        if (rem > 0) {
          fencedCargoCash = Math.round(rem * comm.basePrice * 0.75);
        }
      }

      if (idx !== -1) {
        if (isCaptureOp) {
          burnedSite = true;
          const seized = updatedAssets.splice(idx, 1)[0];
          const capturedTier = Math.max(1, seized.tier - 1) as 1 | 2 | 3 | 4;
          capturedSiteAsset = {
            ...seized,
            id: `cap-${seized.typeId}-${seized.cityId}-${state.day}`,
            tier: capturedTier,
            garrison: 0,
            garrisonUnits: undefined,
            storedQty: 0,
            sealedDaysLeft: 4,
            assetHeat: 25,
            mothballed: false,
          };
          nextMarketControl = applySabotageMarketShareHit(
            nextMarketControl,
            targetSite.cityId,
            [targetSite.commodityId],
            don.id,
            actorId
          );
        } else if (isBurnOp) {
          burnedSite = true;
          if (targetSite.tier <= 1 || payload.approach === 'shock_awe' || usedRpgInBurn) {
            updatedAssets.splice(idx, 1);
          } else {
            updatedAssets[idx] = {
              ...updatedAssets[idx],
              storedQty: 0,
              sealedDaysLeft: WARFARE_CONFIG.burnSealDays,
              garrison: Math.max(0, updatedAssets[idx].garrison - 1),
            };
          }
          nextThirst = adjustCityThirst(nextThirst, targetSite.cityId, targetSite.commodityId, 28);
          nextMarketControl = applySabotageMarketShareHit(
            nextMarketControl,
            targetSite.cityId,
            [targetSite.commodityId],
            don.id,
            actorId
          );
        } else {
          updatedAssets[idx] = {
            ...updatedAssets[idx],
            storedQty: Math.max(0, storedQty - rawCargoLoot),
            garrison: safeNonNegInt(updatedAssets[idx].garrison) + 1,
          };
        }
      }
      const treasuryShare = isBurnOp ? 0.08 : 0.16;
      const treasuryLoot = Math.min(
        safeNonNeg(don.cash),
        computeElasticProgressiveValue(safeNonNeg(don.cash), treasuryShare, { floor: isBurnOp ? 3_000 : 6_000, roundStep: 100 })
      );
      spoilsCash = treasuryLoot + fencedCargoCash;
      // Track actual treasury drain separately from already-removed stored cargo so Don isn't double-drained
      actualTreasuryDrain = treasuryLoot;
    } else if (payload.strikeType === 'convoy') {
      const rawConvoySpoils = computeElasticProgressiveValue(safeNonNeg(don.cash), 0.1, { floor: 4_000, roundStep: 100 });
      spoilsCash = Math.min(rawConvoySpoils, safeNonNeg(don.cash));
      actualTreasuryDrain = spoilsCash;
      const specId = don.specialtyCommodities?.[0] || 'cocaine';
      const spec = COMMODITY_MAP[specId];
      if (spec) {
        const uw = getSafeItemWeight(spec.weight);
        if (state.cityId === targetCityId) {
          const freeW = Math.max(0, getCargoCapacity(state) - getCargoUsed(state.inventory));
          const units = Math.min(18, Math.floor((freeW + 1e-9) / Math.max(0.1, uw)));
          if (units > 0) {
            const ex = nextInventory[specId];
            const pq = safeNonNegInt(ex?.qty);
            nextInventory[specId] = {
              qty: pq + units,
              avgCost: pq > 0 ? Math.round((ex!.avgCost * pq) / (pq + units)) : 0,
              purity: ex?.purity ?? 1,
            };
            cargoLootedUnits += units;
          }
        } else if (nextStashHouses[targetCityId]) {
          const sh = nextStashHouses[targetCityId];
          const shFreeW = Math.max(0, safeNonNeg(sh.capacity) - getStashUsedWeight(sh));
          const units = Math.min(18, Math.floor((shFreeW + 1e-9) / Math.max(0.1, uw)));
          if (units > 0) {
            const ex = sh.items[specId];
            const pq = safeNonNegInt(ex?.qty);
            nextStashHouses[targetCityId] = {
              ...sh,
              items: {
                ...sh.items,
                [specId]: {
                  ...(ex || { dripEnabled: false }),
                  qty: pq + units,
                  avgCost: pq > 0 ? Math.round((ex!.avgCost * pq) / (pq + units)) : 0,
                  purity: ex?.purity ?? 1,
                  dripEnabled: ex?.dripEnabled ?? false,
                },
              },
            };
            cargoLootedUnits += units;
          }
        }
      }
    } else {
      const rawTurfSpoils = computeElasticProgressiveValue(safeNonNeg(don.cash), 0.12, { floor: 5_000, roundStep: 100 });
      spoilsCash = Math.min(rawTurfSpoils, safeNonNeg(don.cash));
      actualTreasuryDrain = spoilsCash;
    }

    const donTreasuryDrain = Math.min(actualTreasuryDrain, safeNonNeg(don.cash));
    nextDirtyCash += spoilsCash;
    const fpFactor =
      payload.strikeType === 'turf_ambush'
        ? 0.75
        : payload.approach === 'shock_awe'
        ? 0.74
        : burnedSite
        ? 0.78
        : 0.88;
    const nextDonFp = Math.max(25, Math.round(safeNonNeg(don.firepower) * fpFactor));
    const nextDonCash = Math.max(0, safeNonNeg(don.cash) - donTreasuryDrain);
    const nextDonNw = Math.max(0, safeNonNeg(don.netWorth) - donTreasuryDrain);
    const relDrop = falseFlagHeld ? 0 : burnedSite ? 45 : 30;
    const nextRel = Math.max(-100, don.relation - relDrop);
    const disruptDays = burnedSite ? 5 : 3;
    const nextPlanDisrupt = Math.max(safeNonNegInt(don.disruptedDaysLeft), disruptDays);
    const planActAr = `تعرّض لعملية تكتيكية — قوافله معطّلة (${nextPlanDisrupt}ي متبقية).`;
    const planActEn = `Hit by tactical strike — supply convoys disrupted (${nextPlanDisrupt}d left).`;

    const nextAssetsForPlayer = capturedSiteAsset
      ? [...state.assets, capturedSiteAsset]
      : state.assets;
    state = { ...state, assets: nextAssetsForPlayer };
    nextDons[don.id] = {
      ...don,
      assets: updatedAssets,
      firepower: nextDonFp,
      enforcers: Math.max(1, Math.round(nextDonFp / 32)),
      cash: nextDonCash,
      netWorth: nextDonNw,
      relation: nextRel,
      disruptedDaysLeft: nextPlanDisrupt,
      lastActionAr: planActAr,
      lastActionEn: planActEn,
    };
    nextRivals = nextRivals.map((rv) =>
      rv.id === don.id
        ? {
            ...rv,
            netWorth: nextDonNw,
            relation: nextRel,
            disruptedDaysLeft: nextPlanDisrupt,
            lastActionAr: planActAr,
            lastActionEn: planActEn,
          }
        : rv
    );
  }

  // Diplomatic & War Escalation Branching (False Flag vs Direct)
  let logAr = '';
  let logEn = '';
  if (isFalseFlag && framedDon) {
    if (falseFlagHeld) {
      // Ignite AI-vs-AI war between target Don and framed 3rd Don!
      if (!isAtWar({ ...wf, activeWars: nextWars }, don.id, framedDon.id, state.day)) {
        nextWars.push({
          id: `war-ff-${don.id}-${framedDon.id}-${state.day}`,
          actorA: don.id,
          actorB: framedDon.id,
          startedDay: state.day,
          expiresDay: state.day + WARFARE_CONFIG.warDurationDays,
          aggressorId: framedDon.id,
          casualtiesA: victory ? 2 : 1,
          casualtiesB: 0,
          battlesWonA: victory ? 0 : 1,
          battlesWonB: victory ? 1 : 0,
          sitesBurnedA: 0,
          sitesBurnedB: burnedSite ? 1 : 0,
          cashLootedA: 0,
          cashLootedB: spoilsCash,
          warScoreA: victory ? -25 : 15,
          stanceA: 'total_war',
          stanceB: 'guerrilla',
          exhaustionA: 10,
          exhaustionB: 5,
          recentEvents: [
            {
              day: state.day,
              kind: 'false_flag',
              attackerId: framedDon.id,
              defenderId: don.id,
              winnerId: victory ? framedDon.id : don.id,
              cityId: targetCityId,
              casualtiesAttacker: 0,
              casualtiesDefender: victory ? 2 : 1,
              cashLooted: spoilsCash,
              summaryAr: `عملية علم زائف نُسبت إلى ${framedDon.nameAr} ضد ${don.nameAr}!`,
              summaryEn: `False Flag strike framed on ${framedDon.nameEn} against ${don.nameEn}!`,
            },
          ],
          lastStrikeDay: state.day,
        });
      }
      logAr = `عملية علم زائف متقنة! ${victory ? `نجحت الضربة (+$${formatUsd(spoilsCash)})` : 'فشلت الضربة'} لكن ${withDonTitleAr(don.nameAr)} ابتلع الطُعم وأعلن الحرب على ${framedDon.nameAr} بدلًا منك!`;
      logEn = `FALSE FLAG MASTERSTROKE! ${victory ? `Strike succeeded (+$${formatUsd(spoilsCash)})` : 'Strike repelled'}, and ${withDonTitleEn(don.nameEn)} took the bait—declaring war on ${framedDon.nameEn} instead of you!`;
    } else {
      // Cover blown -> BOTH target Don and framed Don declare war on you!
      for (const foe of [don, framedDon]) {
        if (!isAtWar({ ...wf, activeWars: nextWars }, actorId, foe.id, state.day)) {
          nextWars.push({
            id: `war-ffblown-${foe.id}-${state.day}`,
            actorA: foe.id,
            actorB: actorId,
            startedDay: state.day,
            expiresDay: state.day + WARFARE_CONFIG.warDurationDays,
            aggressorId: actorId,
            casualtiesA: 0,
            casualtiesB: playerKia,
            warScoreA: 10,
            stanceA: 'total_war',
            stanceB: 'guerrilla',
            exhaustionA: 0,
            exhaustionB: 10,
            recentEvents: [],
            lastStrikeDay: state.day,
          });
        }
        nextDons[foe.id] = { ...nextDons[foe.id], relation: Math.max(-100, nextDons[foe.id].relation - 50) };
      }
      nextRivals = nextRivals.map((rv) =>
        rv.id === don.id || rv.id === framedDon.id
          ? { ...rv, relation: nextDons[rv.id].relation }
          : rv
      );
      logAr = `انكشفت عملية العلم الزائف! علم كل من ${don.nameAr} و${framedDon.nameAr} بالمؤامرة وأعلنا الحرب عليك معًا!`;
      logEn = `FALSE FLAG BLOWN! Both ${don.nameEn} and ${framedDon.nameEn} uncovered your plot and declared war on YOU!`;
    }
  } else {
    const alreadyWar = isAtWar({ ...wf, activeWars: nextWars }, actorId, don.id, state.day);
    if (!alreadyWar) {
      nextWars.push({
        id: `war-plan-${actorId}-${don.id}-${state.day}`,
        actorA: actorId,
        actorB: don.id,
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
        stanceB: don.archetype === 'enforcer' ? 'total_war' : 'guerrilla',
        exhaustionA: 0,
        exhaustionB: 0,
        recentEvents: [],
        lastStrikeDay: state.day,
      });
    }
    nextWars = recordWarClash(nextWars, {
      day: state.day,
      kind: burnedSite ? 'burn' : payload.strikeType === 'convoy' ? 'convoy' : payload.strikeType === 'turf_ambush' ? 'ambush' : 'raid',
      attackerId: actorId,
      defenderId: don.id,
      winnerId: victory ? actorId : don.id,
      cityId: targetCityId,
      casualtiesAttacker: playerKia,
      casualtiesDefender: victory ? (payload.approach === 'shock_awe' ? 3 : 2) : 1,
      cashLooted: spoilsCash,
      siteBurned: burnedSite,
      summaryAr: victory
        ? `عملية مخطّطة (${payload.approach}) نجحت ضد ${don.nameAr} (+$${formatUsd(spoilsCash)})`
        : `فشلت عملية مخطّطة (${payload.approach}) ضد ${don.nameAr} (-${playerKia} قتلى)`,
      summaryEn: victory
        ? `Planned ${payload.approach} op succeeded vs ${don.nameEn} (+$${formatUsd(spoilsCash)})`
        : `Planned ${payload.approach} op repelled by ${don.nameEn} (-${playerKia} KIA)`,
    }).map((w) => {
      if ((w.actorA === actorId && w.actorB === don.id) || (w.actorB === actorId && w.actorA === don.id)) {
        const enemyIsB = w.actorB === don.id;
        return enemyIsB
          ? { ...w, exhaustionB: clamp((w.exhaustionB ?? 0) + (victory ? extraExhaustion : 2), 0, 100) }
          : { ...w, exhaustionA: clamp((w.exhaustionA ?? 0) + (victory ? extraExhaustion : 2), 0, 100) };
      }
      return w;
    });
    logAr = victory
      ? `نجحت العملية المخطّطة (${payload.approach}) ضد ${don.nameAr} في ${city?.nameAr || targetCityId}! (+$${formatUsd(spoilsCash)} كاش${cargoLootedUnits > 0 ? ` + ${cargoLootedUnits}u بضاعة` : ''}${playerKia > 0 ? ` • -${playerKia} قتلى` : ' • 0 خسائر'}).`
      : `صدّ رجال ${don.nameAr} عمليتك المخطّطة (${payload.approach}) في ${city?.nameAr || targetCityId} (-${playerKia} مقاتلين).`;
    logEn = victory
      ? `PLANNED OP (${payload.approach}) SUCCEEDED vs ${don.nameEn} in ${city?.nameEn || targetCityId}! (+$${formatUsd(spoilsCash)} cash${cargoLootedUnits > 0 ? ` + ${cargoLootedUnits}u cargo` : ''}${playerKia > 0 ? ` • -${playerKia} KIA` : ' • 0 KIA'}).`
      : `PLANNED OP (${payload.approach}) REPELLED by ${don.nameEn} in ${city?.nameEn || targetCityId} (-${playerKia} KIA).`;
  }

  // Clean any broken non-aggression pact & dissolved Blood Alliances when war erupts
  const brokePact = !falseFlagHeld && hasActiveNonAggressionPact(wf, actorId, don.id, state.day);
  const nextPacts = brokePact
    ? (wf.nonAggressionPacts || []).filter(
        (p) => !((p.actorA === actorId && p.actorB === don.id) || (p.actorA === don.id && p.actorB === actorId))
      )
    : wf.nonAggressionPacts || [];

  // Dissolve any Blood Alliance with newly hostile actors (e.g., blown False Flag against a framed Blood Ally)
  let nextAlliances = wf.bloodAlliances || [];
  if (isFalseFlag && framedDon && !falseFlagHeld) {
    nextAlliances = nextAlliances.filter(
      (a) =>
        !(
          (a.actorA === actorId && (a.actorB === don.id || a.actorB === framedDon.id)) ||
          (a.actorB === actorId && (a.actorA === don.id || a.actorA === framedDon.id))
        )
    );
  }
  // Grant Casus Belli to victim Don on unmasked direct strike
  if (!falseFlagHeld) {
    nextGrievances.push({
      id: `cb-plan-${don.id}-${actorId}-${state.day}`,
      victimId: don.id,
      againstId: actorId,
      reasonAr: `عملية تكتيكية (${payload.strikeType}) استهدفت شبكته`,
      reasonEn: `Tactical strike (${payload.strikeType}) targeting their syndicate`,
      createdDay: state.day,
      expiresDay: state.day + WARFARE_CONFIG.casusBelliDays,
      consumed: false,
    });
  }
  // Consume Counter-Hit window on failed field_assassination too (so failed hit doesn't retain +12% forever)
  const nextCounterHitOnResolve =
    payload.strikeType === 'field_assassination'
      ? Object.fromEntries(Object.entries(wf.counterHitUntil || {}).filter(([k]) => k !== don.id))
      : wf.counterHitUntil;

  const sanctionedTarget = isActorCouncilSanctioned(state.council, don.id, state.day);
  const hasJustCause = sanctionedTarget || hasValidCasusBelli(wf, actorId, don.id, state.day);
  const brokePax = !falseFlagHeld && isPaxMafiosaActive(state.council, state.day) && !sanctionedTarget;
  const brokeGrace = !falseFlagHeld && isCommissionGraceActive(don, state.day) && !hasJustCause;
  const nextSanctionedUntil = brokeGrace
    ? Math.max(wf.sanctionedUntilDay, state.day + WARFARE_CONFIG.graceBreakSanctionDays)
    : wf.sanctionedUntilDay;

  let next: GameState = {
    ...state,
    prngState: rFf.nextState,
    dirtyCash: nextDirtyCash,
    cleanCash: paid.cleanCash,
    bank: { ...state.bank, checking: paid.checking },
    heat: clamp(roundTo(safeNonNeg(state.heat) + prev.estHeatGain, 1), 0, 100),
    suspicion: clamp(
      roundTo(safeNonNeg(state.suspicion) + (payload.approach === 'inside_job' ? 5 : 0), 1),
      0,
      100
    ),
    inventory: nextInventory,
    stashHouses: nextStashHouses,
    gang: nextGang,
    assets: playerKia > 0 ? clampAssetGarrisons(state.assets, nextGang.enforcers, nextGang.combatUnits) : state.assets,
    rivals: nextRivals,
    thirst: nextThirst,
    marketControl: nextMarketControl,
    syndicateWorld: { ...world, dons: nextDons },
    warfare: {
      ...wf,
      activeWars: nextWars,
      bloodAlliances: nextAlliances,
      grievances: nextGrievances.slice(-WARFARE_CONSTANTS.grievancesCap),
      nonAggressionPacts: nextPacts,
      counterHitUntil: nextCounterHitOnResolve,
      raidCooldownUntil: nextCd,
      ...(payload.strikeType === 'field_assassination' ? { assassinationCooldownUntil: state.day + DIPLOMACY_CONFIG.remoteAssassinationCooldownDays } : {}),
      sanctionedUntilDay: nextSanctionedUntil,
      cityWarzone: addCityWarzoneHeat(
        wf.cityWarzone,
        targetCityId,
        burnedSite || payload.approach === 'shock_awe' ? 28 : 18
      ),
    },
  };
  next = addWantedPoints(next, prev.estWpGain, {
    identifyOnAdd:
      payload.strikeType === 'field_assassination' ||
      payload.approach === 'shock_awe' ||
      burnedSite,
    frontCoverApplies: true,
    godfatherApplies: true,
    actorId,
    agency: payload.approach === 'shock_awe' ? 'fbi' : 'local_pd',
  });
  if (!falseFlagHeld) {
    next = applyWarfareUnderworldStanding(next, {
      brokePax,
      brokeGrace,
      hasJustCause,
      unprovokedDelta: burnedSite ? -160 : -95,
      paxAr: `خرق هدنة المجلس بعملية ضد ${don.nameAr}`,
      paxEn: `Broke Pax Mafiosa via strike on ${don.nameEn}`,
      graceAr: `خرق حصانة الدم ضد ${don.nameAr}`,
      graceEn: `Violated Blood Law Grace against ${don.nameEn}`,
      honorAr: `ضربة مشروعة ضد ${don.nameAr}`,
      honorEn: `Justified strike against ${don.nameEn}`,
      unprovokedAr: `هجوم مخطّط ضد ${don.nameAr}`,
      unprovokedEn: `Planned strike on ${don.nameEn}`,
    });
  }
  if (brokePact) {
    next = shiftUnderworldRep(next, -180, `خرق معاهدة عدم الاعتداء مع ${don.nameAr}`, `Broke Non-Aggression Pact with ${don.nameEn}`);
  }
  if (payload.roe === 'no_witnesses') {
    next = shiftUnderworldRep(next, -45, `قواعد اشتباك بلا شهود ضد ${don.nameAr}`, `No-Witnesses ROE against ${don.nameEn}`);
  }
  next = appendWarLog(next, victory || falseFlagHeld ? 'success' : 'danger', logAr, logEn);
  if (!falseFlagHeld) {
    next = applyDiplomaticRippleOnHostility(next, don.id, actorId, burnedSite ? 'heavy' : 'light');
  }
  return recordLedger(next, {
    category: 'gang',
    kind: `war_planned_${payload.approach}`,
    cityId: targetCityId,
    cashDelta: spoilsCash - prev.prepCost,
    titleAr: `عملية مخطّطة (${payload.approach}): ${don.nameAr}`,
    titleEn: `Planned Op (${payload.approach}): ${don.nameEn}`,
    detailAr: victory ? `غنائم +$${formatUsd(spoilsCash)} • تجهيز -$${formatUsd(prev.prepCost)}` : `فشل • تجهيز -$${formatUsd(prev.prepCost)} • -${playerKia} قتلى`,
    detailEn: victory ? `Spoils +$${formatUsd(spoilsCash)} • Prep -$${formatUsd(prev.prepCost)}` : `Repelled • Prep -$${formatUsd(prev.prepCost)} • -${playerKia} KIA`,
    severity: victory || falseFlagHeld ? 'positive' : 'danger',
  });
}

// ============================================================================
// 4. WAR STANCE & SIT-DOWN PEACE TREATY BUILDER
// ============================================================================

/** Switches the player's War Stance ('blockade' | 'guerrilla' | 'total_war') for an active war (3d cooldown). */
export function setWarStance(
  state: GameState,
  warId: string,
  stance: WarStance,
  actorId: string = 'player'
): GameState {
  if (isActionCrisisLocked(state)) return state;
  const wf = normalizeWarfareState(state.warfare);
  const war = wf.activeWars.find((w) => w.id === warId && w.expiresDay >= state.day);
  if (!war) return state;
  const isA = war.actorA === actorId;
  const isB = war.actorB === actorId;
  if (!isA && !isB) return state;

  const lastChanged = isA ? safeNonNegInt(war.stanceChangedDayA) : safeNonNegInt(war.stanceChangedDayB);
  const curStance = isA ? war.stanceA : war.stanceB;
  if (curStance === stance) return state;
  if (lastChanged > 0 && state.day < lastChanged + WARFARE_DEPTH_CONFIG.stanceSwitchCooldownDays) {
    return state;
  }

  const nextWars = wf.activeWars.map((w) =>
    w.id === warId
      ? isA
        ? { ...w, stanceA: stance, stanceChangedDayA: state.day }
        : { ...w, stanceB: stance, stanceChangedDayB: state.day }
      : w
  );
  const labels: Record<WarStance, { ar: string; en: string }> = {
    blockade: { ar: 'حصار اقتصادي (Blockade)', en: 'Economic Blockade' },
    guerrilla: { ar: 'حرب عصابات (Guerrilla)', en: 'Guerrilla Attrition' },
    total_war: { ar: 'حرب شاملة (Total War)', en: 'Total War' },
  };
  return appendWarLog(
    { ...state, warfare: { ...wf, activeWars: nextWars } },
    'info',
    `حوّلت عقيدة الحرب إلى: ${labels[stance].ar}.`,
    `Switched active War Stance to: ${labels[stance].en}.`
  );
}

export interface PeaceTreatyPreview {
  eligible: boolean;
  playerLeverage: number;
  treatyCostPoints: number;
  willAccept: boolean;
  maxDemandCash: number;
  maxOfferCash: number;
  lockReasonAr: string;
  lockReasonEn: string;
}

export function getPeaceTreatyPreview(
  state: GameState,
  payload: PeaceTreatyPayload,
  actorId: string = 'player'
): PeaceTreatyPreview {
  const wf = normalizeWarfareState(state.warfare);
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const don = world.dons[payload.targetRivalId];
  const activeWar = wf.activeWars.find(
    (w) =>
      w.expiresDay >= state.day &&
      ((w.actorA === actorId && w.actorB === payload.targetRivalId) ||
        (w.actorA === payload.targetRivalId && w.actorB === actorId))
  );

  const totalFunds = safeNonNeg(state.dirtyCash) + safeNonNeg(state.cleanCash) + safeNonNeg(state.bank?.checking);
  const maxDemandCash = don ? Math.max(10_000, Math.round((safeNonNeg(don.cash) * 0.35) / 1_000) * 1_000) : 0;
  const maxOfferCash = Math.max(0, Math.round((totalFunds * 0.4) / 1_000) * 1_000);

  let playerLeverage = 0;
  let playerWarScore = 0;
  const oathPen = getOathbreakerPenalties(wf, state.day, actorId);
  const vendettaActive = hasActiveBloodVendetta(wf, actorId, payload.targetRivalId, state.day);
  if (activeWar) {
    const mom = getWarMomentumStatus(activeWar, actorId);
    playerWarScore = mom.score;
    const isA = activeWar.actorA === actorId;
    const myExh = isA ? safeNonNegInt(activeWar.exhaustionA) : safeNonNegInt(activeWar.exhaustionB);
    const enemyExh = isA ? safeNonNegInt(activeWar.exhaustionB) : safeNonNegInt(activeWar.exhaustionA);
    playerLeverage = Math.round(
      mom.score + enemyExh * 0.55 - myExh * 0.35 + 10 - oathPen.peaceLeveragePenalty - (vendettaActive ? 30 : 0)
    );
  }

  // Positive cashTransfer = player demands cash (costs leverage); Negative = player offers cash (adds leverage!)
  const cashPts =
    payload.cashTransfer >= 0
      ? Math.round((payload.cashTransfer / Math.max(20_000, maxDemandCash)) * 45)
      : -Math.round((Math.abs(payload.cashTransfer) / 1_500) * 1.4);
  const indPts = Math.round((safeNonNeg(payload.dailyIndemnity) / 1_000) * 4);
  const treatyCostPoints =
    cashPts +
    indPts +
    (payload.demandTurfShare ? 22 : 0) +
    (payload.demandCouncilVote ? 25 : 0) +
    (payload.demandReleaseVassalId ? 30 : 0) +
    (payload.demandForcedVassalage ? 55 : 0) +
    ((payload.nonAggressionDays ?? 0) > 0 ? 5 : 0);

  const willAccept =
    playerLeverage >= treatyCostPoints &&
    (!payload.demandForcedVassalage || playerWarScore >= 65);

  let lockReasonAr = '';
  let lockReasonEn = '';
  if (isActionCrisisLocked(state)) {
    lockReasonAr = 'مقفل أثناء الأزمات.';
    lockReasonEn = 'Locked during crisis.';
  } else if (!activeWar || !don) {
    lockReasonAr = 'لا توجد حرب نشطة للتفاوض حولها.';
    lockReasonEn = 'No active war to negotiate.';
  } else if (payload.cashTransfer < 0 && totalFunds < Math.abs(payload.cashTransfer)) {
    lockReasonAr = `لا تملك $${formatUsd(Math.abs(payload.cashTransfer))} لدفع عرض السلام.`;
    lockReasonEn = `Insufficient funds for $${formatUsd(Math.abs(payload.cashTransfer))} peace offer.`;
  } else if (!willAccept) {
    lockReasonAr = `شروطك تتجاوز نفوذك التفاوضي (${playerLeverage} مقابل ${treatyCostPoints}) — خفّف المطالب أو أضف عرضًا نقديًا.`;
    lockReasonEn = `Terms exceed your leverage (${playerLeverage} vs ${treatyCostPoints}) — trim demands or offer cash.`;
  }

  return {
    eligible: lockReasonEn === '',
    playerLeverage,
    treatyCostPoints,
    willAccept,
    maxDemandCash,
    maxOfferCash,
    lockReasonAr,
    lockReasonEn,
  };
}

/** Signs a customized Sit-Down Peace Treaty, settling cash, indemnities, turf, vote, vassal release & Non-Aggression Pact! */
export function executePeaceTreaty(
  state: GameState,
  payload: PeaceTreatyPayload,
  actorId: string = 'player'
): GameState {
  const prev = getPeaceTreatyPreview(state, payload, actorId);
  if (!prev.eligible) return state;

  const wf = normalizeWarfareState(state.warfare);
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const don = world.dons[payload.targetRivalId];
  const activeWar = wf.activeWars.find(
    (w) =>
      w.expiresDay >= state.day &&
      ((w.actorA === actorId && w.actorB === payload.targetRivalId) ||
        (w.actorA === payload.targetRivalId && w.actorB === actorId))
  );
  if (!don || !activeWar) return state;

  let dirtyCash = safeNonNeg(state.dirtyCash);
  let cleanCash = safeNonNeg(state.cleanCash);
  let checking = safeNonNeg(state.bank?.checking);
  let donCash = safeNonNeg(don.cash);
  let donNw = safeNonNeg(don.netWorth);
  let netPlayerCashDelta = 0;

  if (payload.cashTransfer < 0) {
    const offer = Math.abs(Math.round(payload.cashTransfer));
    const paid = spendWarFunds(state, offer);
    if (!paid) return state;
    dirtyCash = paid.dirtyCash;
    cleanCash = paid.cleanCash;
    checking = paid.checking;
    donCash += offer;
    donNw += offer;
    netPlayerCashDelta = -offer;
  } else if (payload.cashTransfer > 0) {
    const demand = Math.min(Math.round(payload.cashTransfer), Math.max(0, donCash));
    dirtyCash += demand;
    donCash = Math.max(0, donCash - demand);
    donNw = Math.max(0, donNw - demand);
    netPlayerCashDelta = demand;
  }

  let nextMarketControl = state.marketControl;
  if (payload.demandTurfShare) {
    nextMarketControl = applySabotageMarketShareHit(
      nextMarketControl,
      don.homeCityId,
      don.specialtyCommodities,
      don.id,
      actorId
    );
  }

  const nextRising = { ...world.risingCrews };
  const nextDonsForTreaty = { ...world.dons };
  if (payload.demandReleaseVassalId && nextRising[payload.demandReleaseVassalId]?.sponsorId === don.id) {
    nextRising[payload.demandReleaseVassalId] = {
      ...nextRising[payload.demandReleaseVassalId],
      sponsorId: null,
      sponsorLoyalty: 0,
    };
  } else if (payload.demandReleaseVassalId && nextDonsForTreaty[payload.demandReleaseVassalId]?.sponsorId === don.id) {
    nextDonsForTreaty[payload.demandReleaseVassalId] = {
      ...nextDonsForTreaty[payload.demandReleaseVassalId],
      sponsorId: null,
      sponsorLoyalty: 0,
    };
  }

  const nextIndemnities: ActiveWarIndemnity[] = [...(wf.indemnities || [])];
  const maxDailyInd = Math.max(15_000, Math.round((safeNonNeg(don.netWorth) * 0.05) / 500) * 500);
  const dailyInd = clamp(Math.round(safeNonNeg(payload.dailyIndemnity)), 0, maxDailyInd);
  if (dailyInd > 0) {
    nextIndemnities.push({
      id: `ind-tr-${don.id}-${state.day}`,
      payerId: don.id,
      receiverId: actorId,
      dailyAmount: dailyInd,
      expiresDay: state.day + WARFARE_DEPTH_CONFIG.indemnityDefaultDays,
    });
  }

  const nextPacts: NonAggressionPact[] = [...(wf.nonAggressionPacts || [])];
  const napDays = clamp(Math.round(safeNonNeg(payload.nonAggressionDays)), 0, 30);
  if (napDays > 0) {
    nextPacts.push({ actorA: actorId, actorB: don.id, expiresDay: state.day + napDays });
  }

  const outcome = netPlayerCashDelta > 0 || dailyInd > 0 || payload.demandTurfShare ? 'reparations' : 'truce';
  const archived = archiveResolvedWar(state, activeWar, outcome, outcome === 'reparations' ? actorId : null, actorId);
  const nextWars = wf.activeWars.filter((w) => w.id !== activeWar.id);

  let next: GameState = {
    ...state,
    dirtyCash,
    cleanCash,
    bank: { ...state.bank, checking },
    marketControl: nextMarketControl,
    rivals: state.rivals.map((rv) =>
      rv.id === don.id
        ? {
            ...rv,
            netWorth: donNw,
            bribedForElection: Boolean(rv.bribedForElection || payload.demandCouncilVote),
            lastActionAr: 'وقّع معاهدة سلام رسمية (Sit-Down) وأنهى الحرب.',
            lastActionEn: 'Signed a formal Sit-Down Peace Treaty ending the war.',
          }
        : rv
    ),
    syndicateWorld: {
      ...world,
      risingCrews: nextRising,
      dons: {
        ...nextDonsForTreaty,
        [don.id]: {
          ...don,
          cash: donCash,
          netWorth: donNw,
          bribedForElection: Boolean(don.bribedForElection || payload.demandCouncilVote),
          ...(payload.demandForcedVassalage
            ? {
                sponsorId: actorId,
                sponsorLoyalty: 45,
                tributeRate: 0.15,
              }
            : {}),
          lastActionAr: payload.demandForcedVassalage
            ? 'خضع للتابعية القسرية بموجب معاهدة السلام!'
            : 'وقّع معاهدة سلام رسمية (Sit-Down) وأنهى الحرب.',
          lastActionEn: payload.demandForcedVassalage
            ? 'Forced into Tributary Vassalage under the Peace Treaty!'
            : 'Signed a formal Sit-Down Peace Treaty ending the war.',
        },
      },
    },
    warfare: {
      ...wf,
      activeWars: nextWars,
      pendingPeaceOffer: wf.pendingPeaceOffer?.fromRivalId === don.id ? null : wf.pendingPeaceOffer ?? null,
      warHistory: [archived, ...(wf.warHistory || [])].slice(0, 16),
      indemnities: nextIndemnities.slice(-12),
      nonAggressionPacts: nextPacts.slice(-16),
    },
  };
  next = appendWarLog(
    next,
    'success',
    `معاهدة سلام (Sit-Down) مع ${don.nameAr}! أُنهيت الحرب بشروط مخصّصة${netPlayerCashDelta !== 0 ? ` (${netPlayerCashDelta > 0 ? '+' : '-'}$${formatUsd(Math.abs(netPlayerCashDelta))})` : ''}${dailyInd > 0 ? ` • جزية $${formatUsd(dailyInd)}/ي` : ''}${napDays > 0 ? ` • عدم اعتداء ${napDays}ي` : ''}.`,
    `SIT-DOWN PEACE TREATY signed with ${don.nameEn}! War ended${netPlayerCashDelta !== 0 ? ` (${netPlayerCashDelta > 0 ? '+' : '-'}$${formatUsd(Math.abs(netPlayerCashDelta))})` : ''}${dailyInd > 0 ? ` • $${formatUsd(dailyInd)}/d indemnity` : ''}${napDays > 0 ? ` • ${napDays}d NAP` : ''}.`
  );
  return recordLedger(next, {
    category: 'empire',
    kind: 'war_peace_treaty',
    cityId: don.homeCityId,
    ...(netPlayerCashDelta !== 0 ? { cashDelta: netPlayerCashDelta } : {}),
    titleAr: `معاهدة سلام (Sit-Down) مع ${don.nameAr}`,
    titleEn: `Sit-Down Peace Treaty with ${don.nameEn}`,
    detailAr: `نفوذ ${prev.playerLeverage} • بنود ${prev.treatyCostPoints}`,
    detailEn: `Leverage ${prev.playerLeverage} • Terms ${prev.treatyCostPoints}`,
    severity: netPlayerCashDelta >= 0 ? 'positive' : 'neutral',
  });
}

/**
 * Daily War Depth Tick:
 * - Settles active War Indemnities (real cash transfers!)
 * - Accumulates War Exhaustion based on active stances ('blockade' / 'guerrilla' / 'total_war')
 * - Adapts AI Don stances rationally based on momentum & exhaustion
 * - Prunes expired Non-Aggression Pacts
 */
export function processWarDepthDailyTick(
  state: GameState,
  actorId: string = 'player'
): GameState {
  const wf = normalizeWarfareState(state.warfare);
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  let nextDirtyCash = safeNonNeg(state.dirtyCash);
  const nextDons = { ...world.dons };
  let nextRivals = [...state.rivals];
  let indemnityReceivedTotal = 0;

  // 1. Settle active War Indemnities
  const liveIndemnities: ActiveWarIndemnity[] = [];
  for (const ind of wf.indemnities || []) {
    if (ind.expiresDay < state.day) continue;
    const payerDon = nextDons[ind.payerId];
    if (ind.receiverId === actorId && payerDon) {
      const paid = Math.min(ind.dailyAmount, Math.max(0, safeNonNeg(payerDon.cash)));
      if (paid > 0) {
        nextDirtyCash += paid;
        indemnityReceivedTotal += paid;
        nextDons[ind.payerId] = {
          ...payerDon,
          cash: Math.max(0, payerDon.cash - paid),
          netWorth: Math.max(0, payerDon.netWorth - paid),
        };
        nextRivals = nextRivals.map((rv) =>
          rv.id === ind.payerId ? { ...rv, netWorth: nextDons[ind.payerId].netWorth } : rv
        );
      }
      liveIndemnities.push(ind);
    } else if (ind.receiverId !== actorId && payerDon) {
      liveIndemnities.push(ind);
    }
  }

  // 2. Daily War Exhaustion, Symmetric Elastic Blockade & Exhaustion Attrition (v5.3.0)
  let playerBlockadeDrainTotal = 0;
  let playerSevereExhaustionActive = false;
  const nextWars = wf.activeWars.map((w) => {
    if (w.expiresDay < state.day) return w;
    if (w.frozenUntilDay && w.frozenUntilDay > state.day) return w;
    const stA: WarStance = w.stanceA || 'guerrilla';
    const stB: WarStance = w.stanceB || 'guerrilla';
    const exhAddA = (stA === 'total_war' ? 6 : stA === 'blockade' ? 2 : 3) + (stB === 'guerrilla' ? 3 : 0);
    const exhAddB = (stB === 'total_war' ? 6 : stB === 'blockade' ? 2 : 3) + (stA === 'guerrilla' ? 3 : 0);

    if (stA === 'blockade') {
      if (nextDons[w.actorB]) {
        const drain = Math.min(
          safeNonNeg(nextDons[w.actorB].cash),
          computeElasticProgressiveValue(safeNonNeg(nextDons[w.actorB].cash), 0.015, { floor: 0, roundStep: 100 })
        );
        nextDons[w.actorB] = {
          ...nextDons[w.actorB],
          cash: Math.max(0, nextDons[w.actorB].cash - drain),
          netWorth: Math.max(0, nextDons[w.actorB].netWorth - drain),
        };
      } else if (w.actorB === actorId && !state.spectatorMode && nextDirtyCash > 0) {
        const drain = Math.min(
          nextDirtyCash,
          computeElasticProgressiveValue(nextDirtyCash, 0.015, { floor: 0, roundStep: 100 })
        );
        if (drain > 0) {
          nextDirtyCash = Math.max(0, nextDirtyCash - drain);
          playerBlockadeDrainTotal += drain;
        }
      }
    }
    if (stB === 'blockade') {
      if (nextDons[w.actorA]) {
        const drain = Math.min(
          safeNonNeg(nextDons[w.actorA].cash),
          computeElasticProgressiveValue(safeNonNeg(nextDons[w.actorA].cash), 0.015, { floor: 0, roundStep: 100 })
        );
        nextDons[w.actorA] = {
          ...nextDons[w.actorA],
          cash: Math.max(0, nextDons[w.actorA].cash - drain),
          netWorth: Math.max(0, nextDons[w.actorA].netWorth - drain),
        };
      } else if (w.actorA === actorId && !state.spectatorMode && nextDirtyCash > 0) {
        const drain = Math.min(
          nextDirtyCash,
          computeElasticProgressiveValue(nextDirtyCash, 0.015, { floor: 0, roundStep: 100 })
        );
        if (drain > 0) {
          nextDirtyCash = Math.max(0, nextDirtyCash - drain);
          playerBlockadeDrainTotal += drain;
        }
      }
    }

    const nextExhA = clamp(safeNonNegInt(w.exhaustionA) + exhAddA, 0, 100);
    const nextExhB = clamp(safeNonNegInt(w.exhaustionB) + exhAddB, 0, 100);

    if (nextExhA >= 80) {
      if (nextDons[w.actorA]) {
        nextDons[w.actorA] = { ...nextDons[w.actorA], firepower: Math.max(25, safeNonNeg(nextDons[w.actorA].firepower) - 4) };
      } else if (w.actorA === actorId && !state.spectatorMode) {
        playerSevereExhaustionActive = true;
      }
    }
    if (nextExhB >= 80) {
      if (nextDons[w.actorB]) {
        nextDons[w.actorB] = { ...nextDons[w.actorB], firepower: Math.max(25, safeNonNeg(nextDons[w.actorB].firepower) - 4) };
      } else if (w.actorB === actorId && !state.spectatorMode) {
        playerSevereExhaustionActive = true;
      }
    }

    let nextStA = stA;
    let nextStB = stB;
    if (state.day % 5 === 0) {
      if (w.actorA !== actorId && nextDons[w.actorA]) {
        const momA = getWarMomentumStatus(w, w.actorA).score;
        nextStA = momA <= -20 || nextExhA >= 75 ? 'guerrilla' : nextDons[w.actorA].archetype === 'whale' ? 'blockade' : 'total_war';
      }
      if (w.actorB !== actorId && nextDons[w.actorB]) {
        const momB = getWarMomentumStatus(w, w.actorB).score;
        nextStB = momB <= -20 || nextExhB >= 75 ? 'guerrilla' : nextDons[w.actorB].archetype === 'whale' ? 'blockade' : 'total_war';
      }
    }

    return {
      ...w,
      stanceA: nextStA,
      stanceB: nextStB,
      exhaustionA: nextExhA,
      exhaustionB: nextExhB,
    };
  });

  const livePacts = (wf.nonAggressionPacts || []).filter((p) => p.expiresDay >= state.day);

  // 3. v4.9.0 City Warzone Decay (-6/day) & Symmetric Warzone Heat on AI Dons operating in >=65% Warzones
  const nextCityWarzone: Record<string, number> = {};
  for (const [cid, val] of Object.entries(wf.cityWarzone || {})) {
    const decayed = Math.max(0, Math.round(val - 6));
    if (decayed > 0) nextCityWarzone[cid] = decayed;
  }
  for (const [did, d] of Object.entries(nextDons)) {
    if ((nextCityWarzone[d.cityId] ?? 0) >= 65) {
      nextDons[did] = { ...d, heat: Math.min(100, safeNonNeg(d.heat) + 4) };
    }
  }

  // 4. v4.9.0 Proactive AI Don Sit-Down Peace Offer when exhausted (>=65%) & losing (player momentum >= +20)
  let nextPeaceOffer: RivalPeaceOffer | null =
    wf.pendingPeaceOffer && wf.pendingPeaceOffer.expiresDay >= state.day
      ? wf.pendingPeaceOffer
      : null;
  let peaceOfferLog: { ar: string; en: string } | null = null;
  if (!state.spectatorMode && !nextPeaceOffer) {
    for (const w of nextWars) {
      if (w.expiresDay < state.day) continue;
      const isPlayerA = w.actorA === actorId;
      const isPlayerB = w.actorB === actorId;
      if (!isPlayerA && !isPlayerB) continue;
      const enemyId = isPlayerA ? w.actorB : w.actorA;
      const enemyDon = nextDons[enemyId];
      if (!enemyDon) continue;
      const enemyExh = isPlayerA ? safeNonNegInt(w.exhaustionB) : safeNonNegInt(w.exhaustionA);
      const playerMom = getWarMomentumStatus(w, actorId).score;
      if (enemyExh >= 65 && playerMom >= 20) {
        const offerCash = Math.min(
          Math.max(10_000, safeNonNeg(enemyDon.cash)),
          computeElasticProgressiveValue(safeNonNeg(enemyDon.cash), 0.2, { floor: 10_000, roundStep: 1_000 })
        );
        nextPeaceOffer = {
          id: `poff-${enemyId}-${state.day}`,
          fromRivalId: enemyId,
          fromNameAr: enemyDon.nameAr,
          fromNameEn: enemyDon.nameEn,
          offerCash,
          nonAggressionDays: 15,
          issuedDay: state.day,
          expiresDay: state.day + 3,
          reasonAr: `أنهكت الحرب عائلة ${enemyDon.nameAr} (إرهاق ${enemyExh}%) ويعرض عليك تعويضات لإنهاء القتال.`,
          reasonEn: `${enemyDon.nameEn}'s syndicate is exhausted (${enemyExh}%) and offers war reparations for peace.`,
        };
        peaceOfferLog = {
          ar: `عرض سلام (Sit-Down)! يعرض ${withDonTitleAr(enemyDon.nameAr)} دفع +$${formatUsd(offerCash)} ومعاهدة عدم اعتداء 15 يومًا لوقف الحرب (افتح غرفة الحرب للرد).`,
          en: `PEACE OFFER! Exhausted ${withDonTitleEn(enemyDon.nameEn)} offers +$${formatUsd(offerCash)} reparations & a 15d Non-Aggression Pact (respond in War Theater).`,
        };
        break;
      }
    }
  }

  const nextGangAfterExh = playerSevereExhaustionActive
    ? normalizeGangState({
        ...normalizeGangState(state.gang),
        loyalty: Math.max(0, safeNonNeg(state.gang?.loyalty, 80) - 3),
      })
    : state.gang;

  let next: GameState = {
    ...state,
    dirtyCash: nextDirtyCash,
    gang: nextGangAfterExh,
    rivals: nextRivals.map((rv) =>
      nextDons[rv.id] ? { ...rv, netWorth: nextDons[rv.id].netWorth } : rv
    ),
    syndicateWorld: { ...world, dons: nextDons },
    warfare: {
      ...wf,
      activeWars: nextWars,
      indemnities: liveIndemnities,
      nonAggressionPacts: livePacts,
      pendingPeaceOffer: nextPeaceOffer,
      cityWarzone: nextCityWarzone,
    },
  };
  if (peaceOfferLog) {
    next = appendWarLog(next, 'info', peaceOfferLog.ar, peaceOfferLog.en);
  }

  if (playerBlockadeDrainTotal > 0) {
    next = appendWarLog(
      next,
      'danger',
      `حصار العدو استنزف -$${formatUsd(playerBlockadeDrainTotal)} من سيولتك اليومية! غيّر العقيدة أو اضرب قوافله.`,
      `ENEMY BLOCKADE drained -$${formatUsd(playerBlockadeDrainTotal)} from your daily liquidity! Counter-strike or break the blockade.`
    );
    next = recordLedger(next, {
      category: 'gang',
      kind: 'war_enemy_blockade_drain',
      cityId: state.cityId,
      cashDelta: -playerBlockadeDrainTotal,
      titleAr: 'استنزاف حصار العدو اليومي',
      titleEn: 'Enemy Blockade Liquidity Drain',
      detailAr: 'عقيدة الحصار المطبّقة عليك في الحرب المفتوحة',
      detailEn: 'Active rival Blockade stance during open war',
      severity: 'danger',
    });
  }
  if (indemnityReceivedTotal > 0) {
    next = appendWarLog(
      next,
      'success',
      `تم تحصيل جزية الحرب اليومية (+$${formatUsd(indemnityReceivedTotal)}) من العائلات المنهزمة.`,
      `Collected daily War Indemnity (+$${formatUsd(indemnityReceivedTotal)}) from defeated rivals.`
    );
  }

  return processDiplomacyDailyTick(next, actorId);
}

// ============================================================================
// 5. SYMMETRIC SHADOW WARFARE (Anonymous Police Leak) & JOINT WAR PACTS
// ============================================================================

export const SYMMETRIC_POLITICS_CONFIG = {
  policeLeakCost: 5_000,
  policeLeakHeatAdd: 25,
  policeLeakWpAdd: 120,
  policeLeakDisruptDays: 2,
  policeLeakInfamyPenalty: -110,
  policeLeakCooldownDays: 5,
  jointWarPactCost: 15_000,
  jointWarPactMinRelation: 25,
  jointWarPactRelGain: 10,
} as const;

/**
 * v4.8.0 Symmetric Shadow Warfare: Any player (without needing the Godfather Chair) can anonymously
 * leak a rival Don's operations to Police/FBI ($5,000), spiking their real Heat (+25%) & Wanted (+120 WP)
 * while paying the exact symmetric cost (-110 Standing & granting victim Don Casus Belli!).
 */
export function executeAnonymousPoliceLeak(
  state: GameState,
  targetRivalId: string,
  actorId: string = 'player'
): GameState {
  if (isActionCrisisLocked(state) || isLayingLow(state)) return state;
  const wf = normalizeWarfareState(state.warfare);
  if (state.day < safeNonNegInt(wf.proxyStrikeCooldownUntil, 1)) return state;

  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const don = world.dons[targetRivalId];
  if (!don || areBloodAllies(wf, actorId, targetRivalId)) return state;

  const leakCost = getPoliceLeakCost(don);
  const paid = spendWarFunds(state, leakCost);
  if (!paid) return state;

  const nextDonHeat = Math.min(100, safeNonNeg(don.heat) + SYMMETRIC_POLITICS_CONFIG.policeLeakHeatAdd);
  const nextDonWp = Math.min(2500, safeNonNeg(don.wantedPoints) + SYMMETRIC_POLITICS_CONFIG.policeLeakWpAdd);
  const nextDisrupt = Math.max(
    safeNonNegInt(don.disruptedDaysLeft),
    SYMMETRIC_POLITICS_CONFIG.policeLeakDisruptDays
  );
  const nextRel = Math.max(-100, don.relation - 35);

  const victimCb: CasusBelliRecord = {
    id: `cb-pleak-${don.id}-${actorId}-${state.day}`,
    victimId: don.id,
    againstId: actorId,
    reasonAr: 'تسريب أمني غادر منك للسلطات',
    reasonEn: 'Anonymous police leak traced back to you',
    createdDay: state.day,
    expiresDay: state.day + WARFARE_CONFIG.casusBelliDays,
    consumed: false,
  };

  let next: GameState = {
    ...state,
    dirtyCash: paid.dirtyCash,
    cleanCash: paid.cleanCash,
    bank: { ...state.bank, checking: paid.checking },
    rivals: state.rivals.map((rv) =>
      rv.id === don.id
        ? {
            ...rv,
            relation: nextRel,
            disruptedDaysLeft: nextDisrupt,
            lastActionAr: 'تعرّض لتسريب أمني مجهول وعمليات تمشيط شرطية!',
            lastActionEn: 'Hit by an anonymous police leak & enforcement sweep!',
          }
        : rv
    ),
    syndicateWorld: {
      ...world,
      dons: {
        ...world.dons,
        [don.id]: {
          ...don,
          heat: nextDonHeat,
          wantedPoints: nextDonWp,
          relation: nextRel,
          disruptedDaysLeft: nextDisrupt,
          lastActionAr: 'تعرّض لتسريب أمني مجهول وعمليات تمشيط شرطية!',
          lastActionEn: 'Hit by an anonymous police leak & enforcement sweep!',
        },
      },
    },
    warfare: {
      ...wf,
      grievances: [...wf.grievances, victimCb].slice(-WARFARE_CONSTANTS.grievancesCap),
      proxyStrikeCooldownUntil: state.day + SYMMETRIC_POLITICS_CONFIG.policeLeakCooldownDays,
    },
  };

  next = shiftUnderworldRep(
    next,
    SYMMETRIC_POLITICS_CONFIG.policeLeakInfamyPenalty,
    `تسريب أمني للشرطة ضد ${withDonTitleAr(don.nameAr)}`,
    `Leaked ${withDonTitleEn(don.nameEn)}'s operations to Police/FBI`
  );
  next = appendWarLog(
    next,
    'warn',
    `حرب ظل متبادلة! سرّبت ملف ${don.nameAr} للشرطة (+25% حرارة و+120 WP للدون • -110 سمعة عليك ومنحه مبرر ثأر)!`,
    `SHADOW LEAK EXECUTED! Exposed ${don.nameEn} to Police/FBI (+25% Don Heat & +120 WP • -110 Standing & granted them Casus Belli)!`
  );
  return recordLedger(next, {
    category: 'empire',
    kind: 'war_anonymous_leak',
    cityId: don.cityId,
    cashDelta: -leakCost,
    titleAr: `تسريب أمني ضد ${don.nameAr}`,
    titleEn: `Anonymous Police Leak vs ${don.nameEn}`,
    detailAr: `+25% حرارة للدون • -110 سمعة`,
    detailEn: `+25% Don Heat • -110 Standing`,
    severity: 'warn',
  });
}

/**
 * v4.8.0 Symmetric Coalition Warfare:
 * Bring a friendly Don (relation >= +25) into a Joint War Pact ($15,000) to declare open war
 * against a hostile target Don — creating a live AI-vs-AI war front in War Theater 2.0!
 */
export function proposeJointWarPact(
  state: GameState,
  allyDonId: string,
  targetDonId: string,
  actorId: string = 'player'
): GameState {
  if (isActionCrisisLocked(state) || isLayingLow(state)) return state;
  if (!getModeConfig(state.gameMode).allowKineticWarfare) return state;
  if (allyDonId === targetDonId) return state;

  const wf = normalizeWarfareState(state.warfare);
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const ally = world.dons[allyDonId];
  const target = world.dons[targetDonId];
  if (!ally || !target) return state;
  if (ally.relation < SYMMETRIC_POLITICS_CONFIG.jointWarPactMinRelation) return state;
  if (isAtWar(wf, actorId, allyDonId, state.day)) return state;
  if (isAtWar(wf, allyDonId, targetDonId, state.day)) return state;
  if (areBloodAllies(wf, allyDonId, targetDonId) || areBloodAllies(wf, actorId, targetDonId)) return state;
  if (isCommissionGraceActive(target, state.day)) return state;

  const pactCost = getJointWarPactCost(target);
  const paid = spendWarFunds(state, pactCost);
  if (!paid) return state;

  const pactWar: CartelWar = {
    id: `war-pact-${allyDonId}-${targetDonId}-${state.day}`,
    actorA: allyDonId,
    actorB: targetDonId,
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

  const nextAllyRel = Math.min(100, ally.relation + SYMMETRIC_POLITICS_CONFIG.jointWarPactRelGain);
  const nextAllyCash = safeNonNeg(ally.cash) + Math.round(pactCost * 0.6);
  const nextAllyNw = safeNonNeg(ally.netWorth) + Math.round(pactCost * 0.6);

  let next: GameState = {
    ...state,
    dirtyCash: paid.dirtyCash,
    cleanCash: paid.cleanCash,
    bank: { ...state.bank, checking: paid.checking },
    rivals: state.rivals.map((rv) =>
      rv.id === allyDonId
        ? {
            ...rv,
            relation: nextAllyRel,
            netWorth: nextAllyNw,
            lastActionAr: `انضم إلى حلفك الحربي وأعلن الحرب على ${target.nameAr}!`,
            lastActionEn: `Joined your Joint War Pact and declared war on ${target.nameEn}!`,
          }
        : rv
    ),
    syndicateWorld: {
      ...world,
      dons: {
        ...world.dons,
        [allyDonId]: {
          ...ally,
          relation: nextAllyRel,
          cash: nextAllyCash,
          netWorth: nextAllyNw,
          lastActionAr: `انضم إلى حلفك الحربي وأعلن الحرب على ${target.nameAr}!`,
          lastActionEn: `Joined your Joint War Pact and declared war on ${target.nameEn}!`,
        },
      },
    },
    warfare: {
      ...wf,
      activeWars: [...wf.activeWars, pactWar],
    },
  };

  next = appendWarLog(
    next,
    'success',
    `حلف حربي مشترك! انضم ${withDonTitleAr(ally.nameAr)} إلى جبهتك وأعلن حربًا مفتوحة ضد ${target.nameAr} لمدة ${WARFARE_CONFIG.warDurationDays} يومًا!`,
    `JOINT WAR PACT! Allied ${withDonTitleEn(ally.nameEn)} entered the war and declared a ${WARFARE_CONFIG.warDurationDays}-day Blood Feud against ${target.nameEn}!`
  );
  return recordLedger(next, {
    category: 'empire',
    kind: 'war_joint_pact',
    cityId: ally.homeCityId,
    cashDelta: -pactCost,
    titleAr: `حلف حربي مشترك مع ${ally.nameAr}`,
    titleEn: `Joint War Pact with ${ally.nameEn}`,
    detailAr: `فتح جبهة ضد ${target.nameAr} • +${SYMMETRIC_POLITICS_CONFIG.jointWarPactRelGain} علاقة`,
    detailEn: `Opened war front vs ${target.nameEn} • +${SYMMETRIC_POLITICS_CONFIG.jointWarPactRelGain} relation`,
    severity: 'positive',
  });
}

/**
 * v4.9.0 Respond to an exhausted AI Don's proactive Sit-Down Peace Offer ('accept' or 'reject').
 */
export function respondToPeaceOffer(
  state: GameState,
  choice: 'accept' | 'reject',
  actorId: string = 'player'
): GameState {
  if (isActionCrisisLocked(state)) return state;
  const wf = normalizeWarfareState(state.warfare);
  const offer = wf.pendingPeaceOffer;
  if (!offer) return state;

  if (choice === 'reject') {
    const nextWars = wf.activeWars.map((w) => {
      if (
        (w.actorA === actorId && w.actorB === offer.fromRivalId) ||
        (w.actorB === actorId && w.actorA === offer.fromRivalId)
      ) {
        const enemyIsB = w.actorB === offer.fromRivalId;
        return enemyIsB
          ? { ...w, exhaustionB: clamp(safeNonNegInt(w.exhaustionB) + 10, 0, 100) }
          : { ...w, exhaustionA: clamp(safeNonNegInt(w.exhaustionA) + 10, 0, 100) };
      }
      return w;
    });
    return appendWarLog(
      {
        ...state,
        warfare: { ...wf, activeWars: nextWars, pendingPeaceOffer: null },
      },
      'warn',
      `رفضت عرض السلام من ${offer.fromNameAr}! استمرت الحرب وارتفع إرهاق العدو (+10%).`,
      `Rejected ${offer.fromNameEn}'s peace offer! War continues and enemy Exhaustion rose (+10%).`
    );
  }

  // Accept -> Verify target Don is alive & active war still exists (prevents double-paid peace reparations!)
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const don = world.dons[offer.fromRivalId];
  const matchingWars = wf.activeWars.filter(
    (w) =>
      w.expiresDay >= state.day &&
      ((w.actorA === actorId && w.actorB === offer.fromRivalId) ||
        (w.actorB === actorId && w.actorA === offer.fromRivalId))
  );
  if (!don || matchingWars.length === 0) {
    return { ...state, warfare: { ...wf, pendingPeaceOffer: null } };
  }
  const paidCash = Math.min(offer.offerCash, safeNonNeg(don.cash));
  const archived = matchingWars.map((w) => archiveResolvedWar(state, w, 'reparations', actorId, actorId));
  const nextWars = wf.activeWars.filter(
    (w) =>
      !(
        (w.actorA === actorId && w.actorB === offer.fromRivalId) ||
        (w.actorB === actorId && w.actorA === offer.fromRivalId)
      )
  );
  const nextPacts: NonAggressionPact[] = [
    ...(wf.nonAggressionPacts || []),
    ...(offer.nonAggressionDays > 0
      ? [{ actorA: actorId, actorB: offer.fromRivalId, expiresDay: state.day + offer.nonAggressionDays }]
      : []),
  ].slice(-16);

  const nextDonCash = don ? Math.max(0, safeNonNeg(don.cash) - paidCash) : 0;
  const nextDonNw = don ? Math.max(0, safeNonNeg(don.netWorth) - paidCash) : 0;

  let next: GameState = {
    ...state,
    dirtyCash: safeNonNeg(state.dirtyCash) + paidCash,
    rivals: state.rivals.map((rv) =>
      rv.id === offer.fromRivalId
        ? {
            ...rv,
            netWorth: nextDonNw,
            lastActionAr: `دفع +$${formatUsd(paidCash)} تعويضات سلام وأنهى الحرب.`,
            lastActionEn: `Paid +$${formatUsd(paidCash)} peace reparations & ended the war.`,
          }
        : rv
    ),
    syndicateWorld: don
      ? {
          ...world,
          dons: {
            ...world.dons,
            [offer.fromRivalId]: {
              ...don,
              cash: nextDonCash,
              netWorth: nextDonNw,
              lastActionAr: `دفع +$${formatUsd(paidCash)} تعويضات سلام وأنهى الحرب.`,
              lastActionEn: `Paid +$${formatUsd(paidCash)} peace reparations & ended the war.`,
            },
          },
        }
      : state.syndicateWorld,
    warfare: {
      ...wf,
      activeWars: nextWars,
      pendingPeaceOffer: null,
      nonAggressionPacts: nextPacts,
      warHistory: [...archived, ...(wf.warHistory || [])].slice(0, 16),
    },
  };
  next = appendWarLog(
    next,
    'success',
    `قبلت عرض السلام من ${offer.fromNameAr}! استلمت +$${formatUsd(paidCash)} تعويضات ومعاهدة عدم اعتداء لـ ${offer.nonAggressionDays} يومًا.`,
    `PEACE OFFER ACCEPTED! Received +$${formatUsd(paidCash)} reparations from ${offer.fromNameEn} & a ${offer.nonAggressionDays}d Non-Aggression Pact.`
  );
  return recordLedger(next, {
    category: 'empire',
    kind: 'war_peace_offer_accepted',
    cityId: don?.homeCityId || state.cityId,
    cashDelta: paidCash,
    titleAr: `قبول عرض سلام من ${offer.fromNameAr}`,
    titleEn: `Accepted Peace Offer from ${offer.fromNameEn}`,
    detailAr: `تعويضات +$${formatUsd(paidCash)} • عدم اعتداء ${offer.nonAggressionDays}ي`,
    detailEn: `+$${formatUsd(paidCash)} reparations • ${offer.nonAggressionDays}d NAP`,
    severity: 'positive',
  });
}

import { ASSET_BLUEPRINT_MAP } from '../data/assets';
import { CITY_MAP } from '../data/cities';
import { deductCombatUnits, normalizeGangState } from '../data/upgrades';
import { clampAssetGarrisons } from './assets';
import {
  COMBAT_CONSTANTS,
  applyRelocationAndTime,
  computeCombatDeployment,
  getEscapeChance,
  spendCashOrChecking,
} from './combatCore';
import { getDonAiProfile } from './donStrategyAI';
import { recordLedger } from './ledger';
import {
  computeLocalCombatUnits,
  applyMedicCasualtyReduction,
  deductCombatUnitsByRank,
  deductGarrisonCasualties,
  resolveAssetGarrisonUnits,
  sumGarrisonUnits,
} from './localForce';
import { computeElasticProgressiveValue } from './elasticEconomics';
import { getNetWorth } from './market';
import { getDefensiveOverwatchBonus } from './treatyQueries';
import {
  clamp,
  formatUsd,
  getDifficultyConfig,
  roundTo,
  safeNonNeg,
  safeNonNegInt,
  withDonTitleAr,
  withDonTitleEn,
} from './mathGuards';
import { nextRand } from './prng';
import { awardReputation, penalizeReputation } from './reputation';
import { isCommissionGraceActive, normalizeSyndicateWorldState } from './syndicates';
import {
  CasusBelliRecord,
  GameState,
  MafiaAmbushChoice,
  MafiaAmbushEncounter,
  MafiaAmbushKind,
  ProductionAsset,
  SyndicateActor,
} from './types';
import { shiftUnderworldRep } from './underworld';
import { addWantedPoints } from './wanted';
import { DIPLOMACY_CONFIG, getActorAllies } from './warfareDiplomacy';
import {
  WARFARE_CONFIG,
  WARFARE_CONSTANTS,
  appendWarLog,
  applyKineticAmmoWear,
  archiveResolvedWar,
  getActiveWarBetween,
  getWarExhaustionCombatMult,
  hasValidCasusBelli,
  normalizeWarfareState,
  recordWarClash,
} from './warfareCore';

export interface MafiaAmbushResolutionResult {
  nextState: GameState;
  logType: 'info' | 'warn' | 'danger' | 'success';
  ar: string;
  en: string;
  deferredDays?: number;
}

export const MAFIA_AMBUSH_CONSTANTS = {
  minFightChance: 8,
  maxFightChance: 96,
  underpoweredBaseChance: 10,
  underpoweredSlope: 56,
  overpoweredBaseChance: 68,
  overpoweredSlope: 28,
  minTribute: 8_000,
  maxTributeHitSquad: 280_000,
  maxTributeAssassination: 550_000,
  facilityBurnSealDays: 7,
  facilityLootShare: 0.65,
  stashLootShare: 0.4,
  escapeCashDropRate: 0.22,
  escapeCargoDropRate: 0.25,
  defeatCashLootRate: 0.35,
  defeatCargoLootRate: 0.45,
  winSpoilsCap: 120_000,
  winDonFpLossHit: 0.16,
  winDonFpLossAssassination: 0.24,
  winHeatGain: 12,
  winWpGain: 55,
  winRpReward: 85,
  assassinationWinRpReward: 150,
  hospitalRecoveryDays: 3,
} as const;

/**
 * Builds a live life-or-death Mafia Ambush / Facility Siege / Stash Raid / Assassination Hit
 * scaled symmetrically to the attacking Don's real firepower, difficulty & Hostile Turf control.
 */
export function createMafiaAmbushEncounter(params: {
  state: GameState;
  attacker: SyndicateActor;
  kind: MafiaAmbushKind;
  inHostileTurf: boolean;
  targetAsset?: ProductionAsset;
  reasonAr: string;
  reasonEn: string;
  actorId?: string;
}): MafiaAmbushEncounter {
  const {
    state,
    attacker,
    kind,
    inHostileTurf,
    targetAsset,
    reasonAr,
    reasonEn,
    actorId = 'player',
  } = params;
  const mc = MAFIA_AMBUSH_CONSTANTS;
  const diff = getDifficultyConfig(state.difficulty);
  const aiProf = getDonAiProfile(state.difficulty);
  const deployment = computeCombatDeployment(state);
  const netWorth = getNetWorth(state, actorId);

  const isAssassination = kind === 'assassination_hit';
  const isFacilitySiege = kind === 'facility_siege';

  const kindPowerShare = isAssassination
    ? 0.92
    : isFacilitySiege
    ? 0.72
    : kind === 'stash_raid'
    ? 0.6
    : 0.68;
  // v5.0.0 Symmetric AI Tactical Approach based on attacker archetype
  const aiApproach: 'surgical' | 'shock_awe' | 'inside_job' | undefined =
    attacker.archetype === 'enforcer'
      ? 'shock_awe'
      : attacker.archetype === 'ghost' || attacker.archetype === 'snitch'
      ? 'surgical'
      : (attacker.archetype === 'whale' || attacker.archetype === 'shark') && isFacilitySiege
      ? 'inside_job'
      : undefined;

  // v5.0.0 Cartel Mole Counter-Ambush: Active planted mole inside attacking Don warns you ahead!
  const moleRec = state.warfare?.donIntel?.[attacker.id];
  const moleCountered = Boolean(moleRec && safeNonNegInt(moleRec.moleUntilDay) >= state.day);

  // v5.3.0 War Engine 3.0: Live War Stance, War Exhaustion & Blood Ally Turf Overwatch!
  const wfLive = normalizeWarfareState(state.warfare);
  const ambushCityId = targetAsset?.cityId || state.cityId;
  const activeWar = getActiveWarBetween(wfLive, actorId, attacker.id, state.day);
  const attackerIsWarA = Boolean(activeWar && activeWar.actorA === attacker.id);
  const attackerStance = activeWar
    ? attackerIsWarA
      ? activeWar.stanceA || 'guerrilla'
      : activeWar.stanceB || 'guerrilla'
    : undefined;
  const defenderStance = activeWar
    ? attackerIsWarA
      ? activeWar.stanceB || 'guerrilla'
      : activeWar.stanceA || 'guerrilla'
    : undefined;
  const attackerExh = activeWar
    ? attackerIsWarA
      ? safeNonNegInt(activeWar.exhaustionA)
      : safeNonNegInt(activeWar.exhaustionB)
    : 0;
  const defenderExh = activeWar
    ? attackerIsWarA
      ? safeNonNegInt(activeWar.exhaustionB)
      : safeNonNegInt(activeWar.exhaustionA)
    : 0;
  const attackerExhMult = getWarExhaustionCombatMult(attackerExh);
  const defenderExhMult = getWarExhaustionCombatMult(defenderExh);
  const stanceAttMult =
    (attackerStance === 'total_war' ? 1.12 : 1.0) * (defenderStance === 'guerrilla' ? 0.9 : 1.0);

  const synWorldLive = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const allyIds = getActorAllies(wfLive, actorId);
  const backingAlly = allyIds
    .map((id) => synWorldLive.dons[id])
    .find(
      (d) =>
        Boolean(d) &&
        d.id !== attacker.id &&
        (d.cityId === ambushCityId || d.homeCityId === ambushCityId)
    );
  const overwatchBonus = getDefensiveOverwatchBonus(state, ambushCityId, actorId);
  const allyDefMult = overwatchBonus > 0 ? 1 + overwatchBonus : backingAlly ? 1.12 : 1.0;

  const approachFpMult =
    aiApproach === 'shock_awe' ? 1.12 : aiApproach === 'surgical' ? 0.92 : 1.0;
  const moleFpMult = moleCountered ? 0.75 : 1.0;
  const turfMult = inHostileTurf ? 1.2 : 1.0;
  const enemyFirepower = Math.max(
    isAssassination ? 110 : 60,
    Math.round(
      safeNonNeg(attacker.firepower, 120) *
        kindPowerShare *
        diff.warAggressionMult *
        turfMult *
        approachFpMult *
        moleFpMult *
        stanceAttMult *
        attackerExhMult
    )
  );

  const garrisonInsideMult = aiApproach === 'inside_job' && !moleCountered ? 0.75 : 1.0;
  const garrisonSupportFp =
    isFacilitySiege && targetAsset
      ? Math.round(
          safeNonNegInt(targetAsset.garrison) *
            WARFARE_CONSTANTS.retaliationGarrisonPowerPerGuard *
            garrisonInsideMult
        )
      : 0;
  const playerDefenseFp = Math.round(
    (deployment.totalFirepower + garrisonSupportFp) * defenderExhMult * allyDefMult
  );
  const totalDefenders =
    deployment.totalFighters + (isFacilitySiege && targetAsset ? safeNonNegInt(targetAsset.garrison) : 0);

  const ratio = playerDefenseFp / Math.max(1, enemyFirepower);
  let fightWinChance: number;
  if (totalDefenders <= 0) {
    fightWinChance = 0;
  } else if (ratio < 1.0) {
    fightWinChance = Math.round(mc.underpoweredBaseChance + ratio * mc.underpoweredSlope);
  } else {
    fightWinChance = Math.round(mc.overpoweredBaseChance + (ratio - 1) * mc.overpoweredSlope);
  }
  if (totalDefenders > 0) {
    fightWinChance = clamp(fightWinChance, mc.minFightChance, mc.maxFightChance);
  }

  const baseEsc = getEscapeChance(state, isAssassination);
  const turfPenalty = inHostileTurf ? 10 : 0;
  const surgicalPenalty = aiApproach === 'surgical' ? 5 : 0;
  const moleEscapeBonus = moleCountered ? 15 : 0;
  const guerrillaEscapeBonus = defenderStance === 'guerrilla' ? 12 : 0;
  const allyEscapeBonus = backingAlly ? 10 : 0;
  const escapeChance = clamp(
    baseEsc - turfPenalty - surgicalPenalty + moleEscapeBonus + guerrillaEscapeBonus + allyEscapeBonus,
    8,
    92
  );

  const severity = clamp(
    Math.round(
      (isAssassination ? 8 : isFacilitySiege ? 6 : 5) +
        (inHostileTurf ? 1 : 0) +
        (aiProf.tier === 'ruthless' ? 2 : aiProf.tier === 'tactical' ? 1 : 0)
    ),
    2,
    10
  );

  const nwRate = isAssassination ? 0.13 : isFacilitySiege ? 0.08 : 0.07;
  const rawTribute = computeElasticProgressiveValue(netWorth, nwRate, {
    floor: mc.minTribute,
    roundStep: 500,
  });
  const tributeCost = Math.max(mc.minTribute, Math.round((rawTribute * diff.bribeCostMult) / 500) * 500);

  const bodyguardCountRequired = isAssassination
    ? severity >= 9
      ? 3
      : 2
    : severity >= 7
    ? 2
    : 1;
  const bodyguardLoyaltyHit = isAssassination ? 30 : 20;

  // Assassination hits are ALWAYS lethal; Hostile-Turf Hit Squads on Hard/Legendary are also lethal!
  const isLethal =
    isAssassination ||
    (kind === 'hit_squad' &&
      inHostileTurf &&
      (diff.id === 'hard' || diff.id === 'legendary'));

  const bp = targetAsset ? ASSET_BLUEPRINT_MAP[targetAsset.typeId] : undefined;

  return {
    id: `ambush-${attacker.id}-${kind}-${state.day}`,
    kind,
    attackerId: attacker.id,
    attackerNameAr: attacker.nameAr,
    attackerNameEn: attacker.nameEn,
    cityId: targetAsset?.cityId || state.cityId,
    ...(targetAsset ? { targetAssetId: targetAsset.id } : {}),
    ...(bp ? { targetSiteNameAr: bp.nameAr, targetSiteNameEn: bp.nameEn } : {}),
    enemyFirepower,
    severity,
    isLethal,
    inHostileTurf,
    ...(aiApproach ? { aiApproach } : {}),
    ...(moleCountered ? { moleCountered: true } : {}),
    ...(backingAlly ? { allySupportNameAr: backingAlly.nameAr, allySupportNameEn: backingAlly.nameEn } : {}),
    ...(attackerStance ? { attackerStance } : {}),
    ...(defenderStance ? { defenderStance } : {}),
    ...(attackerExhMult < 1 ? { attackerExhaustionPenaltyPct: Math.round((1 - attackerExhMult) * 100) } : {}),
    ...(defenderExhMult < 1 ? { defenderExhaustionPenaltyPct: Math.round((1 - defenderExhMult) * 100) } : {}),
    fightWinChance,
    escapeChance,
    tributeCost,
    tributeEndsWar: isAssassination || kind === 'hit_squad',
    bodyguardCountRequired,
    bodyguardLoyaltyHit,
    reasonAr,
    reasonEn,
  };
}

function lootPlayerCargoFraction(
  inventory: GameState['inventory'],
  fraction: number
): { nextInventory: GameState['inventory']; lostUnits: number } {
  const nextInventory: GameState['inventory'] = {};
  let lostUnits = 0;
  for (const [cid, item] of Object.entries(inventory || {})) {
    const qty = safeNonNegInt(item?.qty);
    if (qty <= 0) continue;
    const lost = Math.min(qty, Math.max(1, Math.floor(qty * fraction)));
    const keep = qty - lost;
    lostUnits += lost;
    if (keep > 0) {
      nextInventory[cid] = { ...item, qty: keep };
    }
  }
  return { nextInventory, lostUnits };
}

function lootStashHouseFraction(
  stashHouses: GameState['stashHouses'],
  cityId: string,
  fraction: number
): { nextStashHouses: GameState['stashHouses']; lostUnits: number } {
  const house = stashHouses?.[cityId];
  if (!house) return { nextStashHouses: stashHouses, lostUnits: 0 };
  const nextItems: typeof house.items = {};
  let lostUnits = 0;
  for (const [cid, item] of Object.entries(house.items || {})) {
    const qty = safeNonNegInt(item?.qty);
    if (qty <= 0) continue;
    const lost = Math.min(qty, Math.max(1, Math.floor(qty * fraction)));
    lostUnits += lost;
    if (qty - lost > 0) nextItems[cid] = { ...item, qty: qty - lost };
  }
  return {
    nextStashHouses: {
      ...stashHouses,
      [cityId]: { ...house, items: nextItems },
    },
    lostUnits,
  };
}

function applyEnemyDonDamage(
  state: GameState,
  attackerId: string,
  fpLossFrac: number,
  cashDelta: number,
  revokeGrace: boolean = true
): GameState {
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const don = world.dons[attackerId];
  if (!don) return state;

  const nextFp = Math.max(30, Math.round(safeNonNeg(don.firepower) * (1 - fpLossFrac)));
  const nextEnf = Math.max(1, Math.round(nextFp / 32));
  const nextCash = Math.max(0, Math.round(safeNonNeg(don.cash) + cashDelta));
  const nextNw = Math.max(0, Math.round(safeNonNeg(don.netWorth) + cashDelta));
  const nextGrace =
    revokeGrace && isCommissionGraceActive(don, state.day)
      ? state.day
      : don.commissionGraceUntilDay;

  const nextDons = {
    ...world.dons,
    [attackerId]: {
      ...don,
      firepower: nextFp,
      enforcers: nextEnf,
      cash: nextCash,
      netWorth: nextNw,
      commissionGraceUntilDay: nextGrace,
    },
  };
  const nextRivals = state.rivals.map((r) =>
    r.id === attackerId ? { ...r, netWorth: nextNw } : r
  );

  return {
    ...state,
    rivals: nextRivals,
    syndicateWorld: { ...world, dons: nextDons },
  };
}

function grantCounterHitIntelWindow(state: GameState, ambush: MafiaAmbushEncounter): GameState {
  if (ambush.kind !== 'assassination_hit') return state;
  const wf = normalizeWarfareState(state.warfare);
  const prevRec = wf.donIntel?.[ambush.attackerId];
  const reconUntil = Math.max(prevRec?.reconUntilDay ?? 0, state.day + 4);
  const counterUntil = state.day + DIPLOMACY_CONFIG.counterHitWindowDays;
  return {
    ...state,
    warfare: {
      ...wf,
      donIntel: {
        ...(wf.donIntel || {}),
        [ambush.attackerId]: {
          donId: ambush.attackerId,
          reconUntilDay: reconUntil,
          moleUntilDay: prevRec?.moleUntilDay ?? 0,
          ...(prevRec?.moleCodenameAr ? { moleCodenameAr: prevRec.moleCodenameAr } : {}),
          ...(prevRec?.moleCodenameEn ? { moleCodenameEn: prevRec.moleCodenameEn } : {}),
        },
      },
      counterHitUntil: {
        ...(wf.counterHitUntil || {}),
        [ambush.attackerId]: counterUntil,
      },
    },
  };
}

function updateWarAfterAmbush(
  state: GameState,
  ambush: MafiaAmbushEncounter,
  actorId: string,
  endWar: boolean = false,
  clash?: {
    playerWon: boolean;
    playerKia: number;
    enemyKia: number;
    cashLooted: number;
    siteBurned?: boolean;
    summaryAr: string;
    summaryEn: string;
  }
): GameState['warfare'] {
  const wf = normalizeWarfareState(state.warfare);
  let nextWars = wf.activeWars;
  let nextHistory = wf.warHistory || [];

  if (clash) {
    nextWars = recordWarClash(nextWars, {
      day: state.day,
      kind: endWar ? 'tribute' : 'ambush',
      attackerId: ambush.attackerId,
      defenderId: actorId,
      winnerId: clash.playerWon ? actorId : ambush.attackerId,
      cityId: ambush.cityId,
      casualtiesAttacker: clash.enemyKia,
      casualtiesDefender: clash.playerKia,
      cashLooted: clash.cashLooted,
      siteBurned: clash.siteBurned,
      summaryAr: clash.summaryAr,
      summaryEn: clash.summaryEn,
    });
  } else {
    nextWars = nextWars.map((w) =>
      (w.actorA === actorId && w.actorB === ambush.attackerId) ||
      (w.actorB === actorId && w.actorA === ambush.attackerId)
        ? { ...w, lastStrikeDay: state.day }
        : w
    );
  }

  if (endWar) {
    const ending = nextWars.filter(
      (w) =>
        (w.actorA === actorId && w.actorB === ambush.attackerId) ||
        (w.actorB === actorId && w.actorA === ambush.attackerId)
    );
    const archived = ending.map((w) => archiveResolvedWar(state, w, 'truce', null, actorId));
    nextHistory = [...archived, ...nextHistory].slice(0, 16);
    nextWars = nextWars.filter(
      (w) =>
        !(
          (w.actorA === actorId && w.actorB === ambush.attackerId) ||
          (w.actorB === actorId && w.actorA === ambush.attackerId)
        )
    );
  }

  // Grant valid Casus Belli whenever an enemy Don attacks you directly (unless truce was bought)
  let nextGrievances: CasusBelliRecord[] = wf.grievances;
  if (!endWar && !hasValidCasusBelli(wf, actorId, ambush.attackerId, state.day)) {
    nextGrievances = [
      ...wf.grievances,
      {
        id: `cb-ambush-${actorId}-${ambush.attackerId}-${state.day}`,
        victimId: actorId,
        againstId: ambush.attackerId,
        reasonAr: `هجوم مافيا مباشر من ${ambush.attackerNameAr}`,
        reasonEn: `Direct cartel ambush by ${ambush.attackerNameEn}`,
        createdDay: state.day,
        expiresDay: state.day + WARFARE_CONFIG.casusBelliDays,
        consumed: false,
      },
    ].slice(-WARFARE_CONSTANTS.grievancesCap);
  }

  return { ...wf, activeWars: nextWars, grievances: nextGrievances, warHistory: nextHistory };
}

function executeLethalAssassinationGameOver(
  state: GameState,
  ambush: MafiaAmbushEncounter,
  rng: number,
  causeAr: string,
  causeEn: string
): MafiaAmbushResolutionResult {
  const endReasonAr = `تمت تصفيتك واغتيالك على يد فرقة ${withDonTitleAr(ambush.attackerNameAr)}! ${causeAr}`;
  const endReasonEn = `ASSASSINATED! ${withDonTitleEn(ambush.attackerNameEn)}'s hit squad eliminated you. ${causeEn}`;
  const deadState = recordLedger(
    {
      ...state,
      prngState: rng,
      activeMafiaAmbush: null,
      gameOver: true,
      victory: false,
      endReasonAr,
      endReasonEn,
    },
    {
      category: 'gang',
      kind: 'mafia_assassinated',
      cityId: ambush.cityId,
      titleAr: `تمت تصفيتك بواسطة ${ambush.attackerNameAr} (Game Over)`,
      titleEn: `Assassinated by ${ambush.attackerNameEn} (Game Over)`,
      detailAr: causeAr,
      detailEn: causeEn,
      severity: 'danger',
    }
  );
  return {
    nextState: deadState,
    logType: 'danger',
    ar: endReasonAr,
    en: endReasonEn,
  };
}

/**
 * Resolves the player's immediate life-or-death reaction inside `MafiaAmbushModal`.
 */
export function resolveMafiaAmbushChoice(
  state: GameState,
  choice: MafiaAmbushChoice,
  actorId: string = 'player',
  deferTimeAdvance: boolean = false
): MafiaAmbushResolutionResult {
  const ambush = state.activeMafiaAmbush;
  if (!ambush || state.gameOver) {
    return { nextState: state, logType: 'info', ar: '', en: '' };
  }

  const mc = MAFIA_AMBUSH_CONSTANTS;
  const diff = getDifficultyConfig(state.difficulty);
  const r = nextRand(state.prngState);
  const roll = Math.round(r.value * 100);
  const rng = r.nextState;

  // ==================== 1. PAY BLOOD MONEY / TRIBUTE ====================
  if (choice === 'pay_tribute') {
    const paid = spendCashOrChecking(state, ambush.tributeCost);
    if (!paid) {
      return {
        nextState: state,
        logType: 'warn',
        ar: `لا تملك $${formatUsd(ambush.tributeCost)} لدفع الدية! قاتل أو اهرب أو ضحّ بحراسك.`,
        en: `Insufficient funds ($${formatUsd(ambush.tributeCost)}) for Blood Money! Fight, Escape, or deploy Bodyguard Cover.`,
      };
    }

    let next: GameState = {
      ...state,
      prngState: rng,
      dirtyCash: paid.dirtyCash,
      cleanCash: paid.cleanCash,
      bank: { ...state.bank, checking: paid.checking },
      activeMafiaAmbush: null,
      warfare: updateWarAfterAmbush(state, ambush, actorId, ambush.tributeEndsWar, {
        playerWon: false,
        playerKia: 0,
        enemyKia: 0,
        cashLooted: ambush.tributeCost,
        summaryAr: `دفعت دية حرب $${formatUsd(ambush.tributeCost)} لـ ${ambush.attackerNameAr}`,
        summaryEn: `Paid $${formatUsd(ambush.tributeCost)} blood money to ${ambush.attackerNameEn}`,
      }),
    };
    next = applyEnemyDonDamage(next, ambush.attackerId, 0, ambush.tributeCost, false);
    next = recordLedger(
      next,
      {
        category: 'empire',
        kind: 'mafia_ambush_tribute',
        cityId: ambush.cityId,
        cashDelta: -ambush.tributeCost,
        titleAr: `دية حرب لـ ${ambush.attackerNameAr}`,
        titleEn: `War Blood Money to ${ambush.attackerNameEn}`,
        detailAr: ambush.tributeEndsWar
          ? `دفعت $${formatUsd(ambush.tributeCost)} لوقف الكمين وإغلاق جبهة الحرب.`
          : `دفعت $${formatUsd(ambush.tributeCost)} لفك الحصار والنجاة بحياتك.`,
        detailEn: ambush.tributeEndsWar
          ? `Paid $${formatUsd(ambush.tributeCost)} to survive the hit and end the Blood Feud.`
          : `Paid $${formatUsd(ambush.tributeCost)} to lift the siege and walk away alive.`,
        severity: 'warn',
      },
      { totalFinesAndBribes: ambush.tributeCost }
    );
    return {
      nextState: next,
      logType: 'warn',
      ar: `دفعت $${formatUsd(ambush.tributeCost)} دية لـ ${ambush.attackerNameAr} ونجوت بحياتك${ambush.tributeEndsWar ? ' (وانتهت الحرب بينكما)' : ''}.`,
      en: `Paid $${formatUsd(ambush.tributeCost)} Blood Money to ${ambush.attackerNameEn} and survived${ambush.tributeEndsWar ? ' (Blood Feud ended)' : ''}.`,
    };
  }

  // ==================== 2. BODYGUARD REARGUARD SACRIFICE ====================
  if (choice === 'bodyguard_cover') {
    const norm = normalizeGangState(state.gang);
    const localForces = computeLocalCombatUnits(state);
    if (localForces.localFighters < ambush.bodyguardCountRequired) {
      return {
        nextState: state,
        logType: 'warn',
        ar: `تحتاج ${ambush.bodyguardCountRequired} مقاتلين متاحين محليًا على الأقل لتغطية انسحابك!`,
        en: `Need at least ${ambush.bodyguardCountRequired} available local combat fighters for Bodyguard Cover!`,
      };
    }

    const gangAfterSac = deductCombatUnits(norm, ambush.bodyguardCountRequired);
    const nextGang = {
      ...gangAfterSac,
      loyalty: Math.max(COMBAT_CONSTANTS.minLoyaltyFloor, gangAfterSac.loyalty - ambush.bodyguardLoyaltyHit),
    };
    const nextAssets = clampAssetGarrisons(state.assets, nextGang.enforcers, nextGang.combatUnits);

    let next: GameState = {
      ...state,
      prngState: rng,
      gang: nextGang,
      assets: nextAssets,
      activeMafiaAmbush: null,
      warfare: updateWarAfterAmbush(state, ambush, actorId, false, {
        playerWon: false,
        playerKia: ambush.bodyguardCountRequired,
        enemyKia: 1,
        cashLooted: 0,
        summaryAr: `تغطية حراس ضد كمين ${ambush.attackerNameAr} (-${ambush.bodyguardCountRequired} حارس)`,
        summaryEn: `Bodyguard cover vs ${ambush.attackerNameEn}'s ambush (-${ambush.bodyguardCountRequired} guard)`,
      }),
    };
    next = applyEnemyDonDamage(next, ambush.attackerId, 0, 0, true);
    next = recordLedger(
      next,
      {
        category: 'gang',
        kind: 'mafia_ambush_bodyguard',
        cityId: ambush.cityId,
        loyaltyDelta: -ambush.bodyguardLoyaltyHit,
        titleAr: `تغطية حراس ضد كمين ${ambush.attackerNameAr}`,
        titleEn: `Bodyguard Cover vs ${ambush.attackerNameEn}`,
        detailAr: `سقط ${ambush.bodyguardCountRequired} مقاتلين لتأمين نجاتك (-${ambush.bodyguardLoyaltyHit} ولاء).`,
        detailEn: `Sacrificed ${ambush.bodyguardCountRequired} enforcer(s) to escape alive (-${ambush.bodyguardLoyaltyHit} Loyalty).`,
        severity: 'warn',
      },
      { totalFightersLost: ambush.bodyguardCountRequired }
    );

    return {
      nextState: next,
      logType: 'warn',
      ar: `أمّن حراسك انسحابك من كمين ${ambush.attackerNameAr}! سقط ${ambush.bodyguardCountRequired} مقاتلين وهبط الولاء -${ambush.bodyguardLoyaltyHit}، لكنك نجوت بحياتك ومالك وبضاعتك.`,
      en: `Your bodyguards held off ${ambush.attackerNameEn}'s squad! Lost ${ambush.bodyguardCountRequired} fighter(s) & -${ambush.bodyguardLoyaltyHit} Loyalty, but escaped with your life, cash & cargo intact.`,
    };
  }

  // ==================== 3. TACTICAL ESCAPE ====================
  if (choice === 'escape') {
    const escaped = roll <= ambush.escapeChance;
    if (escaped) {
      const cashLost = Math.round(safeNonNeg(state.dirtyCash) * mc.escapeCashDropRate);
      const cargoRes = lootPlayerCargoFraction(state.inventory, mc.escapeCargoDropRate);

      let nextAssets = state.assets;
      if (ambush.kind === 'facility_siege' && ambush.targetAssetId) {
        nextAssets = state.assets.map((a) =>
          a.id === ambush.targetAssetId
            ? {
                ...a,
                storedQty: Math.max(0, Math.floor(safeNonNegInt(a.storedQty) * (1 - mc.facilityLootShare))),
                sealedDaysLeft: Math.max(safeNonNegInt(a.sealedDaysLeft), mc.facilityBurnSealDays),
              }
            : a
        );
      }

      const escStashRes =
        ambush.kind === 'stash_raid'
          ? lootStashHouseFraction(state.stashHouses, ambush.cityId, mc.stashLootShare * 0.5)
          : { nextStashHouses: state.stashHouses, lostUnits: 0 };
      const totalEscLostUnits = cargoRes.lostUnits + escStashRes.lostUnits;

      let next: GameState = {
        ...state,
        prngState: rng,
        dirtyCash: Math.max(0, safeNonNeg(state.dirtyCash) - cashLost),
        inventory: cargoRes.nextInventory,
        assets: nextAssets,
        stashHouses: escStashRes.nextStashHouses,
        activeMafiaAmbush: null,
        warfare: updateWarAfterAmbush(state, ambush, actorId, false, {
          playerWon: false,
          playerKia: 0,
          enemyKia: 0,
          cashLooted: cashLost,
          siteBurned: ambush.kind === 'facility_siege',
          summaryAr: `انسحاب من كمين ${ambush.attackerNameAr} (-$${formatUsd(cashLost)})`,
          summaryEn: `Escaped ${ambush.attackerNameEn}'s ambush (-$${formatUsd(cashLost)})`,
        }),
      };
      next = applyEnemyDonDamage(next, ambush.attackerId, 0, cashLost, true);
      next = grantCounterHitIntelWindow(next, ambush);
      next = recordLedger(
        next,
        {
          category: 'gang',
          kind: 'mafia_ambush_escape',
          cityId: ambush.cityId,
          cashDelta: cashLost > 0 ? -cashLost : undefined,
          titleAr: `هروب تكتيكي من كمين ${ambush.attackerNameAr}`,
          titleEn: `Escaped ${ambush.attackerNameEn}'s Ambush`,
          detailAr: `خسرت $${formatUsd(cashLost)} كاش و${totalEscLostUnits} وحدة بضاعة أثناء الانسحاب.`,
          detailEn: `Dropped $${formatUsd(cashLost)} cash & ${totalEscLostUnits}u cargo while escaping.`,
          severity: 'warn',
        },
        cashLost > 0 ? { totalFinesAndBribes: cashLost } : undefined
      );
      return {
        nextState: next,
        logType: 'warn',
        ar: `أفلتّ من كمين ${ambush.attackerNameAr} بأعجوبة! خسرت $${formatUsd(cashLost)} كاش و${totalEscLostUnits} وحدة بضاعة${ambush.kind === 'facility_siege' ? ' وتعطّلت منشأتك 7 أيام' : ''}.`,
        en: `Barely escaped ${ambush.attackerNameEn}'s ambush! Dropped $${formatUsd(cashLost)} dirty cash & ${totalEscLostUnits}u cargo${ambush.kind === 'facility_siege' ? ' and your facility was torched for 7d' : ''}.`,
      };
    }

    // Escape FAILED!
    const norm = normalizeGangState(state.gang);
    const hasEscapeLifeLine =
      norm.hasSafeHouse && !ambush.inHostileTurf && diff.id !== 'legendary';
    if (ambush.isLethal && !hasEscapeLifeLine) {
      return executeLethalAssassinationGameOver(
        state,
        ambush,
        rng,
        'فشل هروبك وحاصرتك فرقة التصفية بلا مخرج.',
        'Your escape failed and the hit squad cornered you with no way out.'
      );
    }

    const cashLost = Math.round(safeNonNeg(state.dirtyCash) * mc.defeatCashLootRate);
    const cargoRes = lootPlayerCargoFraction(state.inventory, mc.defeatCargoLootRate);
    const lossFighters = applyMedicCasualtyReduction(Math.min(norm.enforcers, Math.max(1, Math.ceil(norm.enforcers * 0.2))), norm.hasMedic);
    const nextGang =
      lossFighters > 0 ? deductCombatUnits(norm, lossFighters) : norm;
    let nextAssets = clampAssetGarrisons(state.assets, nextGang.enforcers, nextGang.combatUnits);
    if (ambush.kind === 'facility_siege' && ambush.targetAssetId) {
      nextAssets = nextAssets.map((a) =>
        a.id === ambush.targetAssetId
          ? {
              ...a,
              storedQty: Math.max(0, Math.floor(safeNonNegInt(a.storedQty) * (1 - mc.facilityLootShare))),
              sealedDaysLeft: Math.max(safeNonNegInt(a.sealedDaysLeft), mc.facilityBurnSealDays),
            }
          : a
      );
    }

    const failEscStashRes =
      ambush.kind === 'stash_raid'
        ? lootStashHouseFraction(state.stashHouses, ambush.cityId, mc.stashLootShare)
        : { nextStashHouses: state.stashHouses, lostUnits: 0 };
    const totalFailEscLost = cargoRes.lostUnits + failEscStashRes.lostUnits;

    let next: GameState = {
      ...state,
      prngState: rng,
      dirtyCash: Math.max(0, safeNonNeg(state.dirtyCash) - cashLost),
      inventory: cargoRes.nextInventory,
      gang: nextGang,
      assets: nextAssets,
      stashHouses: failEscStashRes.nextStashHouses,
      activeMafiaAmbush: null,
      warfare: updateWarAfterAmbush(state, ambush, actorId, false, {
        playerWon: false,
        playerKia: lossFighters,
        enemyKia: 0,
        cashLooted: cashLost,
        siteBurned: ambush.kind === 'facility_siege',
        summaryAr: `فشل هروب من كمين ${ambush.attackerNameAr} (-${lossFighters} قتلى • -$${formatUsd(cashLost)})`,
        summaryEn: `Failed escape vs ${ambush.attackerNameEn} (-${lossFighters} KIA • -$${formatUsd(cashLost)})`,
      }),
    };
    next = applyEnemyDonDamage(next, ambush.attackerId, 0, cashLost, true);
    next = penalizeReputation(next, {
      ratioPenalty: 0.12,
      flatPenalty: 40,
      reasonAr: `إذلال في كمين ${ambush.attackerNameAr}`,
      reasonEn: `Ambushed & robbed by ${ambush.attackerNameEn}`,
      actorId,
    });
    next = recordLedger(
      next,
      {
        category: 'gang',
        kind: 'mafia_ambush_defeat',
        cityId: ambush.cityId,
        cashDelta: cashLost > 0 ? -cashLost : undefined,
        titleAr: `فشل الهروب من كمين ${ambush.attackerNameAr}`,
        titleEn: `Cornered in ${ambush.attackerNameEn}'s Ambush`,
        detailAr: `نُهب $${formatUsd(cashLost)} و${totalFailEscLost} وحدة • سقط ${lossFighters} مقاتلين`,
        detailEn: `Looted $${formatUsd(cashLost)} & ${totalFailEscLost}u • Lost ${lossFighters} fighter(s)`,
        severity: 'danger',
      },
      { totalFightersLost: lossFighters }
    );
    return {
      nextState: next,
      logType: 'danger',
      ar: `فشل هروبك وأُصبت في كمين ${ambush.attackerNameAr}! نهبوا $${formatUsd(cashLost)} و${totalFailEscLost} وحدة بضاعة وسقط ${lossFighters} من رجالك.`,
      en: `Escape failed — cornered by ${ambush.attackerNameEn}'s crew! Looted $${formatUsd(cashLost)} & ${totalFailEscLost}u cargo; lost ${lossFighters} fighter(s).`,
    };
  }

  // ==================== 4. ARMED SHOOTOUT (FIGHT!) ====================
  const deployment = computeCombatDeployment(state);
  const targetSite = ambush.targetAssetId
    ? state.assets.find((a) => a.id === ambush.targetAssetId)
    : undefined;
  const totalDefenders =
    deployment.totalFighters + (ambush.kind === 'facility_siege' && targetSite ? safeNonNegInt(targetSite.garrison) : 0);

  if (totalDefenders <= 0 || ambush.fightWinChance <= 0) {
    if (ambush.isLethal) {
      return executeLethalAssassinationGameOver(
        state,
        ambush,
        rng,
        'لم يكن معك أي مقاتل للدفاع عنك أثناء محاولة الاغتيال.',
        'You had zero fighters to defend yourself against the assassination hit.'
      );
    }
    const cashLost = Math.round(safeNonNeg(state.dirtyCash) * 0.45);
    const cargoRes = lootPlayerCargoFraction(state.inventory, 0.5);
    let defenselessAssets = state.assets;
    if (ambush.kind === 'facility_siege' && ambush.targetAssetId) {
      defenselessAssets = state.assets.map((a) =>
        a.id === ambush.targetAssetId
          ? {
              ...a,
              storedQty: Math.max(0, Math.floor(safeNonNegInt(a.storedQty) * (1 - mc.facilityLootShare))),
              sealedDaysLeft: Math.max(safeNonNegInt(a.sealedDaysLeft), mc.facilityBurnSealDays),
            }
          : a
      );
    }
    const defenselessStashRes =
      ambush.kind === 'stash_raid'
        ? lootStashHouseFraction(state.stashHouses, ambush.cityId, mc.stashLootShare)
        : { nextStashHouses: state.stashHouses, lostUnits: 0 };
    const totalDefenselessLostUnits = cargoRes.lostUnits + defenselessStashRes.lostUnits;
    let next: GameState = {
      ...state,
      prngState: rng,
      dirtyCash: Math.max(0, safeNonNeg(state.dirtyCash) - cashLost),
      inventory: cargoRes.nextInventory,
      assets: defenselessAssets,
      stashHouses: defenselessStashRes.nextStashHouses,
      activeMafiaAmbush: null,
      warfare: updateWarAfterAmbush(state, ambush, actorId, false, {
        playerWon: false,
        playerKia: 0,
        enemyKia: 0,
        cashLooted: cashLost,
        siteBurned: ambush.kind === 'facility_siege',
        summaryAr: `نهب دون مقاومة من ${ambush.attackerNameAr} (-$${formatUsd(cashLost)})`,
        summaryEn: `Robbed defenseless by ${ambush.attackerNameEn} (-$${formatUsd(cashLost)})`,
      }),
    };
    next = applyEnemyDonDamage(next, ambush.attackerId, 0, cashLost, true);
    return {
      nextState: next,
      logType: 'danger',
      ar: `بلا أي مقاتل للدفاع عنك، نهبت فرقة ${ambush.attackerNameAr} $${formatUsd(cashLost)} و${totalDefenselessLostUnits} وحدة بضاعة${ambush.kind === 'facility_siege' ? ' ودمّرت المنشأة' : ''}!`,
      en: `Defenseless with 0 fighters! ${ambush.attackerNameEn}'s crew robbed $${formatUsd(cashLost)} & ${totalDefenselessLostUnits}u cargo${ambush.kind === 'facility_siege' ? ' and torched the facility' : ''}!`,
    };
  }

  const gangAfterAmmo = applyKineticAmmoWear(state.gang, deployment, {
    ammoFraction: 0.65,
    conditionWear: 8,
    extraRpgShot: false,
    extraRpgWear: 0,
  });

  const won = roll <= ambush.fightWinChance;
  const garrisonSupportFp =
    ambush.kind === 'facility_siege' && targetSite
      ? safeNonNegInt(targetSite.garrison) * WARFARE_CONSTANTS.retaliationGarrisonPowerPerGuard
      : 0;
  const ratio = (deployment.totalFirepower + garrisonSupportFp) / Math.max(1, ambush.enemyFirepower);

  if (won) {
    const rawWinKia =
      ratio >= 1.75
        ? 0
        : Math.min(
            Math.max(0, deployment.totalFighters - 1),
            Math.max(1, Math.round((ambush.severity * 0.2) / Math.max(0.7, ratio)))
          );
    const winKia = applyMedicCasualtyReduction(rawWinKia, state.gang?.hasMedic);
    const gangAfterKia =
      winKia > 0
        ? deductCombatUnits(normalizeGangState(gangAfterAmmo), winKia)
        : normalizeGangState(gangAfterAmmo);
    const clampedAssets = clampAssetGarrisons(state.assets, gangAfterKia.enforcers, gangAfterKia.combatUnits);

    const spoils = Math.max(6_000, Math.round(ambush.tributeCost * 0.3));
    const fpLossFrac =
      ambush.kind === 'assassination_hit' ? mc.winDonFpLossAssassination : mc.winDonFpLossHit;
    const prevHeat = safeNonNeg(state.heat);
    const heatAdd = roundTo(mc.winHeatGain * diff.heatGainMult, 1);
    const nextHeat = clamp(roundTo(prevHeat + heatAdd, 1), 0, 100);

    let winState: GameState = {
      ...state,
      prngState: rng,
      dirtyCash: safeNonNeg(state.dirtyCash) + spoils,
      heat: nextHeat,
      gang: gangAfterKia,
      assets: clampedAssets,
      activeMafiaAmbush: null,
      warfare: updateWarAfterAmbush(state, ambush, actorId, false, {
        playerWon: true,
        playerKia: winKia,
        enemyKia: Math.max(2, Math.round(ambush.severity * 0.5)),
        cashLooted: spoils,
        summaryAr: `سحقت كمين ${ambush.attackerNameAr} (+$${formatUsd(spoils)} غنائم)`,
        summaryEn: `Crushed ${ambush.attackerNameEn}'s ambush (+$${formatUsd(spoils)} spoils)`,
      }),
    };
    winState = applyEnemyDonDamage(winState, ambush.attackerId, fpLossFrac, -spoils, true);
    winState = grantCounterHitIntelWindow(winState, ambush);
    winState = addWantedPoints(winState, Math.round(mc.winWpGain * diff.wantedGainMult), {
      identifyOnAdd: false,
      frontCoverApplies: true,
      godfatherApplies: true,
      actorId,
      agency: 'local_pd',
    });
    winState = shiftUnderworldRep(
      winState,
      45,
      `سحق كمين ${withDonTitleAr(ambush.attackerNameAr)} في معركة شوارع`,
      `Crushed ${withDonTitleEn(ambush.attackerNameEn)}'s hit squad in a street shootout`
    );
    winState = awardReputation(
      winState,
      ambush.kind === 'assassination_hit' ? mc.assassinationWinRpReward : mc.winRpReward,
      `إبادة فرقة اغتيال ${ambush.attackerNameAr}`,
      `Wiped out ${ambush.attackerNameEn}'s hit squad`,
      { actorId, milestoneKey: `mafia_ambush_win_${ambush.attackerId}_d${state.day}` }
    );
    winState = recordLedger(
      winState,
      {
        category: 'gang',
        kind: 'mafia_ambush_win',
        cityId: ambush.cityId,
        cashDelta: spoils,
        heatDelta: roundTo(nextHeat - prevHeat, 1),
        titleAr: `انتصار ضد فرقة ${ambush.attackerNameAr}`,
        titleEn: `Crushed ${ambush.attackerNameEn}'s Hit Squad`,
        detailAr: `غنائم +$${formatUsd(spoils)} • خسائرك: ${winKia} قتلى • العدو خسر -${Math.round(fpLossFrac * 100)}% قوة نارية`,
        detailEn: `Spoils +$${formatUsd(spoils)} • Losses: ${winKia} KIA • Enemy lost -${Math.round(fpLossFrac * 100)}% FP`,
        severity: 'positive',
      },
      { firefightsWon: 1, totalFightersLost: winKia }
    );
    return {
      nextState: winState,
      logType: 'success',
      ar: `سحقت فرقة ${ambush.attackerNameAr} في اشتباك دموي! غنمت $${formatUsd(spoils)} وأضعفت جيشه -${Math.round(fpLossFrac * 100)}% FP (خسائرك: ${winKia} قتلى).`,
      en: `Wiped out ${ambush.attackerNameEn}'s hit squad! Looted $${formatUsd(spoils)} & crippled their firepower by -${Math.round(fpLossFrac * 100)}% (Losses: ${winKia} KIA).`,
    };
  }

  // ==================== SHOOTOUT DEFEAT ====================
  const normAfterAmmo = normalizeGangState(gangAfterAmmo);
  const defeatKia = applyMedicCasualtyReduction(
    Math.min(
      normAfterAmmo.enforcers,
      Math.max(1, Math.ceil(normAfterAmmo.enforcers * (ambush.isLethal ? 0.45 : 0.3)))
    ),
    normAfterAmmo.hasMedic
  );

  // SYMMETRIC LETHALITY: Losing a lethal Assassination Hit / Hostile-Turf execution kills the Boss!
  const survivedNearDeath =
    !ambush.isLethal ||
    (ratio >= 0.55 && normAfterAmmo.hasSafeHouse && diff.id !== 'legendary');

  if (!survivedNearDeath) {
    return executeLethalAssassinationGameOver(
      { ...state, gang: deductCombatUnits(normAfterAmmo, defeatKia) },
      ambush,
      rng,
      `خسرت الاشتباك الدموي أمام فرقة قوتها ${ambush.enemyFirepower} FP وسقطت في الميدان.`,
      `Lost the bloody shootout against a ${ambush.enemyFirepower} FP execution squad and were killed in action.`
    );
  }

  // v4.3.2 Fix: Deduct garrison casualties FIRST on facility_siege, then subtract ONLY remaining KIA from active squad (zero double-counting!)
  let nextGang = normAfterAmmo;
  let nextAssets = state.assets;
  let garrisonKia = 0;

  if (ambush.kind === 'facility_siege' && ambush.targetAssetId) {
    const siegeSite = state.assets.find((a) => a.id === ambush.targetAssetId);
    if (siegeSite && safeNonNegInt(siegeSite.garrison) > 0) {
      const gCas = deductGarrisonCasualties(
        resolveAssetGarrisonUnits(siegeSite),
        Math.min(defeatKia, Math.max(1, Math.ceil(siegeSite.garrison * 0.5)))
      );
      garrisonKia = gCas.actualLost;
      if (garrisonKia > 0) {
        nextGang = deductCombatUnitsByRank(nextGang, gCas.lostByRank);
      }
      nextAssets = state.assets.map((a) =>
        a.id === siegeSite.id
          ? {
              ...a,
              garrison: sumGarrisonUnits(gCas.nextUnits),
              garrisonUnits: gCas.nextUnits,
              storedQty: Math.max(0, Math.floor(safeNonNegInt(a.storedQty) * (1 - mc.facilityLootShare))),
              sealedDaysLeft: Math.max(safeNonNegInt(a.sealedDaysLeft), mc.facilityBurnSealDays),
            }
          : a
      );
    } else {
      nextAssets = state.assets.map((a) =>
        a.id === ambush.targetAssetId
          ? {
              ...a,
              storedQty: Math.max(0, Math.floor(safeNonNegInt(a.storedQty) * (1 - mc.facilityLootShare))),
              sealedDaysLeft: Math.max(safeNonNegInt(a.sealedDaysLeft), mc.facilityBurnSealDays),
            }
          : a
      );
    }
  }

  const remainingSquadKia = Math.max(0, defeatKia - garrisonKia);
  if (remainingSquadKia > 0) {
    nextGang = deductCombatUnits(nextGang, remainingSquadKia);
  }
  nextGang = {
    ...nextGang,
    loyalty: Math.max(COMBAT_CONSTANTS.minLoyaltyFloor, nextGang.loyalty - 18),
  };
  nextAssets = clampAssetGarrisons(nextAssets, nextGang.enforcers, nextGang.combatUnits);

  const stashDefeatRes =
    ambush.kind === 'stash_raid'
      ? lootStashHouseFraction(state.stashHouses, ambush.cityId, mc.stashLootShare)
      : { nextStashHouses: state.stashHouses, lostUnits: 0 };
  const nextStashHouses = stashDefeatRes.nextStashHouses;
  const stashLootedUnits = stashDefeatRes.lostUnits;

  const cashLost = Math.round(safeNonNeg(state.dirtyCash) * mc.defeatCashLootRate);
  const cargoRes = lootPlayerCargoFraction(state.inventory, mc.defeatCargoLootRate);
  const recoveryDays = ambush.isLethal ? mc.hospitalRecoveryDays : 0;

  let loseState: GameState = {
    ...state,
    prngState: rng,
    dirtyCash: Math.max(0, safeNonNeg(state.dirtyCash) - cashLost),
    inventory: cargoRes.nextInventory,
    gang: nextGang,
    assets: nextAssets,
    stashHouses: nextStashHouses,
    activeMafiaAmbush: null,
    warfare: updateWarAfterAmbush(state, ambush, actorId, false, {
      playerWon: false,
      playerKia: defeatKia,
      enemyKia: 1,
      cashLooted: cashLost,
      siteBurned: ambush.kind === 'facility_siege',
      summaryAr: `هزيمة في اشتباك ضد ${ambush.attackerNameAr} (-${defeatKia} قتلى • -$${formatUsd(cashLost)})`,
      summaryEn: `Lost shootout vs ${ambush.attackerNameEn} (-${defeatKia} KIA • -$${formatUsd(cashLost)})`,
    }),
  };
  loseState = applyEnemyDonDamage(loseState, ambush.attackerId, 0, cashLost, true);
  loseState = penalizeReputation(loseState, {
    ratioPenalty: 0.15,
    flatPenalty: 55,
    reasonAr: `هزيمة في اشتباك ضد ${ambush.attackerNameAr}`,
    reasonEn: `Defeated in street shootout by ${ambush.attackerNameEn}`,
    actorId,
  });
  loseState = recordLedger(
    loseState,
    {
      category: 'gang',
      kind: 'mafia_ambush_defeat',
      cityId: ambush.cityId,
      cashDelta: cashLost > 0 ? -cashLost : undefined,
      loyaltyDelta: -18,
      titleAr: `هزيمة أمام فرقة ${ambush.attackerNameAr}`,
      titleEn: `Defeated by ${ambush.attackerNameEn}'s Squad`,
      detailAr: `سقط ${defeatKia} قتلى • نُهب $${formatUsd(cashLost)} و${cargoRes.lostUnits + stashLootedUnits} وحدة`,
      detailEn: `Lost ${defeatKia} KIA • Looted $${formatUsd(cashLost)} & ${cargoRes.lostUnits + stashLootedUnits}u`,
      severity: 'danger',
    },
    { firefightsLost: 1, totalFightersLost: defeatKia }
  );

  if (!deferTimeAdvance && recoveryDays > 0) {
    const recovered = applyRelocationAndTime(
      loseState,
      loseState.prngState,
      loseState.cityId,
      recoveryDays,
      false,
      actorId
    );
    loseState = { ...loseState, ...recovered };
  }

  return {
    nextState: loseState,
    logType: 'danger',
    ar: `خسرت الاشتباك ضد فرقة ${ambush.attackerNameAr}! سقط ${defeatKia} مقاتلين ونُهب $${formatUsd(cashLost)} و${cargoRes.lostUnits + stashLootedUnits} وحدة${ambush.isLethal ? ` — نجوت بأعجوبة عبر مخبأك السري (تعافٍ ${recoveryDays} أيام)!` : ''}.`,
    en: `Lost the shootout against ${ambush.attackerNameEn}'s squad! ${defeatKia} KIA, $${formatUsd(cashLost)} & ${cargoRes.lostUnits + stashLootedUnits}u looted${ambush.isLethal ? ` — barely survived via Safe House extraction (${recoveryDays}d hospital recovery)!` : ''}.`,
    ...(deferTimeAdvance && recoveryDays > 0 ? { deferredDays: recoveryDays } : {}),
  };
}

/** Triggers a live Mafia Ambush Modal when arriving in a Hostile Turf city controlled by an enemy Don at war with you. */
export function maybeTriggerHostileTurfTravelAmbush(
  state: GameState,
  targetCityId: string,
  hostileDons: SyndicateActor[],
  actorId: string = 'player'
): GameState {
  if (
    hostileDons.length === 0 ||
    state.activeRaid ||
    state.activeTrial ||
    state.activeMafiaAmbush ||
    state.gameOver
  ) {
    return state;
  }

  const diff = getDifficultyConfig(state.difficulty);
  const aiProf = getDonAiProfile(state.difficulty);
  const strongest = [...hostileDons].sort((a, b) => safeNonNeg(b.firepower) - safeNonNeg(a.firepower))[0];
  const city = CITY_MAP[targetCityId];
  const baseAmbushProb =
    diff.id === 'legendary'
      ? 0.68
      : diff.id === 'hard'
      ? 0.54
      : diff.id === 'medium'
      ? 0.4
      : 0.25;
  const r = nextRand(state.prngState);
  let next: GameState = { ...state, prngState: r.nextState };
  if (r.value >= baseAmbushProb) {
    return next;
  }

  const deployment = computeCombatDeployment(next);
  const overwhelming =
    safeNonNeg(strongest.firepower) >= Math.max(160, deployment.totalFirepower * 1.35) &&
    (aiProf.tier === 'tactical' || aiProf.tier === 'ruthless');
  const kind: MafiaAmbushKind = overwhelming ? 'assassination_hit' : 'hit_squad';

  const encounter = createMafiaAmbushEncounter({
    state: next,
    attacker: strongest,
    kind,
    inHostileTurf: true,
    reasonAr: overwhelming
      ? `دخلت معقل عدوك ${withDonTitleAr(strongest.nameAr)} (${city?.nameAr || targetCityId}) فأطلق عليك فرقة تصفية فورية لاغتيالك!`
      : `رجال ${withDonTitleAr(strongest.nameAr)} نصبوا لك كمينًا مسلحًا فور وصولك إلى ${city?.nameAr || targetCityId}!`,
    reasonEn: overwhelming
      ? `You stepped straight into enemy ${withDonTitleEn(strongest.nameEn)}'s turf (${city?.nameEn || targetCityId}) — they dispatched a lethal execution squad!`
      : `${withDonTitleEn(strongest.nameEn)}'s enforcers ambushed you the moment you arrived in ${city?.nameEn || targetCityId}!`,
    actorId,
  });

  next = appendWarLog(
    { ...next, activeMafiaAmbush: encounter },
    'danger',
    `كمين مافيا دموي في ${city?.nameAr || targetCityId}! فرقة ${strongest.nameAr} حاصرتك — تصرّف فورًا!`,
    `MAFIA AMBUSH in ${city?.nameEn || targetCityId}! ${strongest.nameEn}'s squad boxed you in — respond now!`
  );
  return next;
}

import { CITY_MAP, getRouteTravelMetrics } from '../data/cities';
import { DifficultyConfig } from '../data/difficulty';
import { REPUTATION_CONSTANTS } from '../data/reputation';
import {
  CARGO_UPGRADES,
  DURATION_CONFIGS,
  FLEET_MODE_SPECS,
  FRONT_UPGRADES,
  FrontUpgrade,
  getActiveRaidDeterrence,
  getGangDailyWages,
  normalizeGangState,
} from '../data/upgrades';
import { clampAssetGarrisons, collectAssetOutput, processDailyAssetsTick, transferAssetOutputToStash } from './assets';
import { deductCombatUnitsByRank } from './localForce';
import { processDailyBankTick } from './bank';
import {
  getFrontModeModifiers,
  processDailyBankCreditTick,
  processDailyPlayerLendingTick,
  processDailyUnderworldBorrowingTick,
} from './bankingOverhaul';
import { processDailyGlobalBulkTick, refreshBulkTenders } from './bulkMarket';
import { createRaidEncounter, getActiveFirepower } from './combat';
import {
  createInitialCouncil,
  createInitialRivals,
  processRivalsAndCouncilTurn,
} from './council';
import { processLivingEconomyTick } from './economy';
import {
  HEAT_OPS_CONFIG,
  getEffectiveGoDarkDailyCool,
  getGoDarkDailyUpkeep,
  getPlayerHeatFloor,
  isLayingLow,
  normalizeHeatOpsState,
} from './heatOps';
import { recordDailySnapshot, recordLedger } from './ledger';
import {
  buildDailyCashFactors,
  buildDailyHeatFactors,
  getBankTotal,
  getTotalLiquidAndBank,
} from './ledgerAnalytics';
import { processDebtCollectorTick } from './loanShark';
import {
  calculateCustomsRisk,
  decayAllSaturation,
  decaySupplyDepletion,
  decayRouteHeat,
  doesCustomsBribeApply,
  generateCityPrices,
  getCargoUsed,
  getCustomsBribeCost,
  getHeatEffects,
  getRouteKey,
  isCrossBorderRoute,
} from './market';
import {
  clamp,
  formatUsd,
  getDifficultyConfig,
  isActionCrisisLocked,
  roundTo,
  safeNonNeg,
  safeNonNegInt,
  withDonTitleAr,
} from './mathGuards';
import { buildWorldMarketContext, processDailyMonopolyTick } from './monopoly';
import { nextRand } from './prng';
import { awardReputation, penalizeReputation, reconcileReputationRank } from './reputation';
import { adjustSyndicateDonTreasury } from './rivalSync';
import { processDailySyndicateWorldTick } from './syndicates';
import { appendLog, calculateNetWorth, checkBankruptcy, spendCash } from './turnCore';
import { GameState } from './types';
import { getPlayerUnderworldAlignment, shiftUnderworldRep } from './underworld';
import { evaluateVictoryGoalStatus } from './victory';
import {
  LAW_OPS3_CONFIG,
  addWantedPoints,
  getAgencySuppression,
  getPlayerWantedStars,
  hasActiveMole,
  isMoleCustomsCorridorActive,
  isPrecinctPayrollActive,
  isWantedNoFlyActive,
  normalizeWantedState,
  processDailyWantedTick,
  recordMoleIntercept,
} from './wanted';
import {
  getHostileWarDonsInCity,
  maybeTriggerHostileTurfTravelAmbush,
  processDailyWarfareTick,
} from './warfare';
import { archiveResolvedWar } from './warfareCore';
import { normalizeMapEvents, processGlobalMapEventsTick } from './worldEvents';

/** Named constants for daily turn progression, customs transit, audits, extortion & nightly raids. */
export const DAY_ADVANCER_CONSTANTS = {
  travelRouteHeatBaseGain: 20,
  customsFbiRiskThreshold: 0.38,
  customsFbiHeatThreshold: 70,
  smuggleMinCargoWeight: 25,
  smuggleBaseRp: 15,
  smuggleWeightDivisor: 28,
  smuggleMaxRp: 45,
  smuggleBribedRpMult: 0.7,
  firstSmuggleMilestoneRp: 45,
  openingGraceMaxDay: 4,
  openingGraceInterestMult: 0.5,
  unpaidCoreLoyaltyPenalty: 8,
  unpaidEcoLoyaltyPenalty: 4,
  repelledSiteRaidRp: 40,
  repelledSiteRaidWp: 55,
  repelledSiteRaidInfamy: -40,
  lostSiteWp: 95,
  baseSuspicionDailyDecay: 3,
  powerVacuumMinNetWorth: 2_000_000,
  powerVacuumMinFirepower: 120,
  powerVacuumChance: 0.12,
  powerVacuumTributeMin: 5_000,
  powerVacuumTributeMax: 75_000,
  powerVacuumTributeRate: 0.015,
  auditSevereOffset: 20,
  auditSevereCap: 95,
  auditSevereProb: 0.45,
  auditNormalProb: 0.25,
  auditCleanFineRate: 0.25,
  auditSevereCheckingRate: 0.22,
  auditNormalCheckingRate: 0.15,
  auditFlatBaseFine: 2_500,
  auditResetSuspicion: 20,
  auditSevereHeatBump: 18,
  auditNormalHeatBump: 15,
  auditSevereWp: 100,
  auditNormalWp: 75,
  preCoolManhuntHeatCutoff: 85,
} as const;

interface PendingArrival {
  cityId: string;
  nameAr: string;
  nameEn: string;
  bribed: boolean;
  crossBorder: boolean;
  cargoWeight: number;
}

interface PendingCustomsIntercept {
  agency: 'police' | 'fbi';
  targetNameAr: string;
  targetNameEn: string;
}

/** Stage 0: Validates departure, pays ticket/bribe, records route heat & rolls customs intercept. */
function prepareTravelDeparture(
  currentIn: GameState,
  origState: GameState,
  targetCityId: string,
  withCustomsBribe: boolean,
  actorId: string,
  skipTravelCost: boolean
): {
  aborted: boolean;
  state: GameState;
  pendingArrival: PendingArrival | null;
  pendingCustomsIntercept: PendingCustomsIntercept | null;
} {
  let current = currentIn;
  if (isLayingLow(current)) {
    return {
      aborted: true,
      state: appendLog(
        current,
        'warn',
        'لا يمكنك السفر أثناء الاختفاء في المخبأ السري (Go Dark). اخرج من الاختفاء أولاً.',
        'Cannot travel while Laying Low (Go Dark). Break cover first.'
      ),
      pendingArrival: null,
      pendingCustomsIntercept: null,
    };
  }
  const target = CITY_MAP[targetCityId];
  if (!target) {
    return { aborted: true, state: origState, pendingArrival: null, pendingCustomsIntercept: null };
  }
  const routeMetrics = getRouteTravelMetrics(current.cityId, targetCityId);
  // BL-24 + v6.10.0 Fix: Validate deadline & charge fare using real origin -> destination geographic routing
  if (!skipTravelCost && current.maxDays !== null && current.day + routeMetrics.travelDays > current.maxDays) {
    const remaining = Math.max(0, current.maxDays - current.day);
    return {
      aborted: true,
      state: appendLog(
        current,
        'warn',
        `لا يمكن السفر إلى ${target.nameAr}: الرحلة تستغرق ${routeMetrics.travelDays} أيام ولا يتبقى سوى ${remaining} يوم قبل نهاية الجولة.`,
        `Cannot travel to ${target.nameEn}: trip takes ${routeMetrics.travelDays}d with only ${remaining}d left before the run deadline.`
      ),
      pendingArrival: null,
      pendingCustomsIntercept: null,
    };
  }
  if (
    !skipTravelCost &&
    target.unlockMinNetWorth > 0 &&
    calculateNetWorth(current, actorId) < target.unlockMinNetWorth
  ) {
    return {
      aborted: true,
      state: appendLog(
        current,
        'warn',
        `وجهة ${target.nameAr} مغلقة — تتطلب صافي ثروة $${formatUsd(target.unlockMinNetWorth)} على الأقل.`,
        `${target.nameEn} is locked — requires at least $${formatUsd(target.unlockMinNetWorth)} Net Worth.`
      ),
      pendingArrival: null,
      pendingCustomsIntercept: null,
    };
  }

  const heatFx = getHeatEffects(current.heat);
  const crossBorder = isCrossBorderRoute(current.cityId, targetCityId);
  const bribeApplicable = withCustomsBribe && doesCustomsBribeApply(current, targetCityId);

  if (
    !skipTravelCost &&
    crossBorder &&
    (heatFx.internationalBlocked || isWantedNoFlyActive(current)) &&
    (!current.gang.hasFakePassport || isWantedNoFlyActive(current)) &&
    !bribeApplicable
  ) {
    const isBiometricRed =
      getPlayerWantedStars(current) >= 5 || (current.wanted?.agencyCases?.interpol ?? 0) >= 95;
    return {
      aborted: true,
      state: appendLog(
        current,
        'danger',
        isBiometricRed
          ? 'نشرة الإنتربول الحمراء البيومترية (5★ / لائحة اتهام)! الجواز المزور وحده لا يكفي — تحتاج لعميل إنتربول أو هوية نظيفة أو رشوة جمارك.'
          : 'أنت على قائمة الترقب الدولية! تحتاج لجواز سفر مزور أو رشوة الجمارك أو عميل إنتربول للسفر دوليًا.',
        isBiometricRed
          ? 'Interpol Biometric Red Notice (5★ / Indictment)! Fake Passport alone cannot clear it — use an Interpol Mole, Clean Identity, or Customs Bribe.'
          : 'International No-Fly Alert! You need a Fake Passport, Customs Bribe, or Interpol Mole to travel abroad.'
      ),
      pendingArrival: null,
      pendingCustomsIntercept: null,
    };
  }
  // Consume 1 Clean Identity charge only when not already bypassing via Customs Bribe or Interpol Mole
  if (
    !skipTravelCost &&
    crossBorder &&
    !bribeApplicable &&
    (getPlayerWantedStars(current) >= 5 || (current.wanted?.agencyCases?.interpol ?? 0) >= 95) &&
    !hasActiveMole(current, 'interpol')
  ) {
    const normW = normalizeWantedState(current.wanted);
    if (normW.cleanIdentityCharges > 0) {
      const remainingCharges = normW.cleanIdentityCharges - 1;
      current = appendLog(
        {
          ...current,
          wanted: {
            ...normW,
            cleanIdentityCharges: remainingCharges,
          },
        },
        'info',
        `استُخدمت شحنة هوية نظيفة للعبور الدولي (المتبقي: ${remainingCharges}).`,
        `Consumed 1 Clean Identity charge for cross-border transit (${remainingCharges} left).`
      );
    }
  }

  const bribe = bribeApplicable ? getCustomsBribeCost(current, targetCityId) : 0;
  const routeFare = routeMetrics.travelCost;
  const totalTravelCost = skipTravelCost ? 0 : routeFare + bribe;
  if (totalTravelCost > 0) {
    const paid = spendCash(current, totalTravelCost, true);
    if (!paid) {
      return { aborted: true, state: origState, pendingArrival: null, pendingCustomsIntercept: null };
    }
    current = recordLedger(
      paid,
      {
        category: 'empire',
        kind: 'travel',
        cityId: targetCityId,
        cashDelta: -totalTravelCost,
        titleAr: `سفر إلى ${target.nameAr}${bribe > 0 ? ' (برشوة جمارك)' : ''}`,
        titleEn: `Traveled to ${target.nameEn}${bribe > 0 ? ' (Customs Bribed)' : ''}`,
        detailAr: `تذكرة $${formatUsd(routeFare)}${bribe > 0 ? ` • رشوة جمارك $${formatUsd(bribe)}` : ''}`,
        detailEn: `Ticket $${formatUsd(routeFare)}${bribe > 0 ? ` • Customs bribe $${formatUsd(bribe)}` : ''}`,
        severity: 'neutral',
      },
      routeFare > 0 || bribe > 0
        ? {
            ...(routeFare > 0 ? { totalTravelFares: routeFare } : {}),
            ...(bribe > 0 ? { totalFinesAndBribes: bribe } : {}),
          }
        : undefined
    );
  }

  const cargoUsed = getCargoUsed(current.inventory);
  const customsRisk = calculateCustomsRisk(current, targetCityId, bribeApplicable);
  if (cargoUsed > 0) {
    const rKey = getRouteKey(current.cityId, targetCityId);
    const prevRouteHeat = safeNonNeg(current.routeHeat?.[rKey]);
    const routeMult = Math.max(
      CITY_MAP[current.cityId]?.traits?.routeHeatGainMult ?? 1.0,
      target.traits?.routeHeatGainMult ?? 1.0
    );
    const routeGain = Math.round(DAY_ADVANCER_CONSTANTS.travelRouteHeatBaseGain * routeMult);
    current = {
      ...current,
      routeHeat: { ...(current.routeHeat || {}), [rKey]: Math.min(100, prevRouteHeat + routeGain) },
    };
  }

  let pendingCustomsIntercept: PendingCustomsIntercept | null = null;
  if (customsRisk > 0) {
    const r = nextRand(current.prngState);
    current = { ...current, prngState: r.nextState };
    if (r.value < customsRisk) {
      pendingCustomsIntercept = {
        agency:
          customsRisk > DAY_ADVANCER_CONSTANTS.customsFbiRiskThreshold ||
          safeNonNeg(current.heat) >= DAY_ADVANCER_CONSTANTS.customsFbiHeatThreshold
            ? 'fbi'
            : 'police',
        targetNameAr: target.nameAr,
        targetNameEn: target.nameEn,
      };
    } else {
      // Mole Network 2.0: Mathematically verify if Customs/DEA or Interpol mole saved this cargo!
      const rawNoMoleRisk = calculateCustomsRisk(current, targetCityId, bribeApplicable, true);
      if (r.value < rawNoMoleRisk) {
        const hasDeaCover =
          getAgencySuppression(current, 'customs_dea') > 0 || isMoleCustomsCorridorActive(current);
        const savingAgency = hasDeaCover
          ? 'customs_dea'
          : getAgencySuppression(current, 'interpol') > 0
          ? 'interpol'
          : null;
        if (savingAgency) {
          current = recordMoleIntercept(
            current,
            savingAgency,
            'customs',
            `مرّر شحنتك (${cargoUsed}w) إلى ${target.nameAr} من البوابة الخلفية وتفاديت تفتيشًا محققًا!`,
            `Waved your ${cargoUsed}w cargo into ${target.nameEn} through the back gate, dodging a confirmed customs bust!`
          );
        }
      }
    }
  }

  return {
    aborted: false,
    state: current,
    pendingArrival: {
      cityId: targetCityId,
      nameAr: target.nameAr,
      nameEn: target.nameEn,
      bribed: bribeApplicable,
      crossBorder,
      cargoWeight: cargoUsed,
    },
    pendingCustomsIntercept,
  };
}

/** Stage 1: Logs destination arrival & awards cross-border smuggling reputation. */
function applyCityArrival(
  currentIn: GameState,
  arr: PendingArrival,
  actorId: string
): GameState {
  const dc = DAY_ADVANCER_CONSTANTS;
  let current = appendLog(
    currentIn,
    'info',
    `وصلت إلى ${arr.nameAr}${arr.bribed ? ' (بعد رشوة الجمارك)' : ''}.`,
    `Arrived in ${arr.nameEn}${arr.bribed ? ' (customs bribed)' : ''}.`
  );
  if (arr.crossBorder && arr.cargoWeight >= dc.smuggleMinCargoWeight) {
    const smuggleRp = Math.min(
      dc.smuggleMaxRp,
      Math.round(
        (dc.smuggleBaseRp + arr.cargoWeight / dc.smuggleWeightDivisor) *
          (arr.bribed ? dc.smuggleBribedRpMult : 1.0)
      )
    );
    current = awardReputation(
      current,
      smuggleRp,
      `تهريب دولي ناجح إلى ${arr.nameAr}`,
      `Successful international smuggle to ${arr.nameEn}`,
      { actorId }
    );
    current = awardReputation(
      current,
      dc.firstSmuggleMilestoneRp,
      'إنجاز: أول عملية تهريب دولية ناجحة',
      'Milestone: First successful international smuggling run',
      { milestoneKey: 'first_intl_smuggle', actorId }
    );
  }
  // v4.2.0 Hostile Turf Arrival Ambush: entering an enemy Don's city during an open war risks immediate ambush!
  const hostileDonsHere = getHostileWarDonsInCity(current, arr.cityId, actorId);
  if (hostileDonsHere.length > 0) {
    current = maybeTriggerHostileTurfTravelAmbush(current, arr.cityId, hostileDonsHere, actorId);
  }

  return current;
}

/** Stage 2: Compounds daily debt interest, credits front passive income & deducts core upkeep. */
function applyDebtAndCoreUpkeep(
  currentIn: GameState,
  front: FrontUpgrade,
  cargoUpkeep: number,
  diff: DifficultyConfig,
  hideoutUpkeep: number
): {
  state: GameState;
  dayDebtInterest: number;
  scaledFrontCargoUpkeep: number;
  scaledGangWages: number;
  totalUpkeep: number;
  actualCoreUpkeepPaid: number;
  unpaidCoreUpkeep: number;
} {
  const dc = DAY_ADVANCER_CONSTANTS;
  let debt = safeNonNeg(currentIn.debt);
  let dayDebtInterest = 0;
  if (debt > 0) {
    const prevDebt = debt;
    const isOpeningGrace =
      (currentIn.difficulty === 'legendary' || currentIn.difficulty === 'hard') &&
      (currentIn.durationMode === '30d' || currentIn.durationMode === '90d') &&
      currentIn.day <= dc.openingGraceMaxDay;
    const effectiveRate = isOpeningGrace
      ? safeNonNeg(currentIn.debtInterestRate) * dc.openingGraceInterestMult
      : safeNonNeg(currentIn.debtInterestRate);
    debt = Math.round(debt * (1 + effectiveRate));
    dayDebtInterest = Math.max(0, debt - prevDebt);
  }

  const gangWages = getGangDailyWages(currentIn.gang);
  const scaledFrontUpkeep = Math.round(front.dailyUpkeep * diff.upkeepMult);
  const fleetUpkeepMult = (FLEET_MODE_SPECS[currentIn.fleetMode || 'balanced'] || FLEET_MODE_SPECS.balanced).upkeepMult;
  const scaledCargoUpkeep = Math.round(cargoUpkeep * fleetUpkeepMult * diff.upkeepMult);
  const scaledGangWages = Math.round(gangWages * diff.upkeepMult);
  const scaledFrontCargoUpkeep = scaledFrontUpkeep + scaledCargoUpkeep;
  const totalUpkeep = scaledFrontCargoUpkeep + scaledGangWages + hideoutUpkeep;

  let dirtyCash = safeNonNeg(currentIn.dirtyCash);
  const effectiveFrontPassive = Math.round(front.passiveIncome * getFrontModeModifiers(currentIn).passiveIncomeMult);
  let cleanCash = safeNonNeg(currentIn.cleanCash) + effectiveFrontPassive;
  let gang = currentIn.gang;
  let actualCoreUpkeepPaid = 0;
  let unpaidCoreUpkeep = 0;

  if (totalUpkeep > 0) {
    if (dirtyCash >= totalUpkeep) {
      dirtyCash -= totalUpkeep;
      actualCoreUpkeepPaid = totalUpkeep;
    } else {
      const paidDirty = dirtyCash;
      const rem = totalUpkeep - paidDirty;
      dirtyCash = 0;
      if (cleanCash >= rem) {
        cleanCash -= rem;
        actualCoreUpkeepPaid = totalUpkeep;
      } else {
        const paidClean = cleanCash;
        actualCoreUpkeepPaid = paidDirty + paidClean;
        unpaidCoreUpkeep = Math.max(0, totalUpkeep - actualCoreUpkeepPaid);
        cleanCash = 0;
        gang = normalizeGangState({
          ...gang,
          loyalty: Math.max(0, gang.loyalty - dc.unpaidCoreLoyaltyPenalty),
        });
      }
    }
  }

  return {
    state: { ...currentIn, debt, dirtyCash, cleanCash, gang },
    dayDebtInterest,
    scaledFrontCargoUpkeep,
    scaledGangWages,
    totalUpkeep,
    actualCoreUpkeepPaid,
    unpaidCoreUpkeep,
  };
}

/** Stage 3: Processes daily Production Assets tick and integrates site raid RP/WP/Underworld outcomes. */
function applyAssetsTickStage(
  currentIn: GameState,
  layingLowToday: boolean,
  actorId: string
): {
  state: GameState;
  dayAssetOpEx: number;
  dayAssetInputs: number;
  dayAssetHeat: number;
  dayAssetMutinyOrRaid: boolean;
} {
  if (currentIn.assets.length === 0 || layingLowToday) {
    return {
      state: currentIn,
      dayAssetOpEx: 0,
      dayAssetInputs: 0,
      dayAssetHeat: 0,
      dayAssetMutinyOrRaid: false,
    };
  }

  const dc = DAY_ADVANCER_CONSTANTS;
  const assetRes = processDailyAssetsTick(currentIn);
  let nextGang = currentIn.gang;
  if (assetRes.enforcersLost > 0 || assetRes.loyaltyDelta !== 0) {
    const afterLoss =
      assetRes.enforcersLost > 0
        ? deductCombatUnitsByRank(currentIn.gang, assetRes.enforcersLostByRank)
        : normalizeGangState(currentIn.gang);
    nextGang = normalizeGangState({
      ...afterLoss,
      loyalty: clamp(afterLoss.loyalty + assetRes.loyaltyDelta, 0, 100),
    });
  }
  const finalAssets =
    assetRes.enforcersLost > 0
      ? clampAssetGarrisons(assetRes.nextAssets, nextGang.enforcers, nextGang.combatUnits)
      : assetRes.nextAssets;

  let current: GameState = {
    ...currentIn,
    assets: finalAssets,
    dirtyCash: assetRes.dirtyCash,
    cleanCash: assetRes.cleanCash,
    bank: { ...currentIn.bank, checking: assetRes.checking },
    precursors: assetRes.precursors,
    prngState: assetRes.nextPrng,
    heat: clamp(safeNonNeg(currentIn.heat) + assetRes.heatDelta, 0, 100),
    suspicion: clamp(roundTo(safeNonNeg(currentIn.suspicion) + assetRes.suspicionDelta, 1), 0, 100),
    gang: nextGang,
  };

  for (const l of assetRes.logs) {
    current = appendLog(current, l.type, l.ar, l.en);
  }
  let fightersLostRecorded = false;
  for (const le of assetRes.ledgerEntries) {
    const attachFightersLost =
      !fightersLostRecorded &&
      assetRes.enforcersLost > 0 &&
      (le.kind === 'asset_raid_repelled' ||
        le.kind === 'asset_dismantled' ||
        le.kind === 'asset_sealed');
    if (attachFightersLost) fightersLostRecorded = true;
    current = recordLedger(
      current,
      le,
      attachFightersLost ? { totalFightersLost: assetRes.enforcersLost } : undefined
    );
  }
  if (assetRes.repelledSiteRaids > 0) {
    current = awardReputation(
      current,
      dc.repelledSiteRaidRp * assetRes.repelledSiteRaids,
      'صدّ مداهمة أمنية على منشأتك',
      'Garrison repelled a facility Site Raid',
      { actorId }
    );
    current = addWantedPoints(current, dc.repelledSiteRaidWp * assetRes.repelledSiteRaids, {
      identifyOnAdd: false,
      frontCoverApplies: true,
      godfatherApplies: true,
      actorId,
      agency: 'local_pd',
    });
    current = shiftUnderworldRep(
      current,
      dc.repelledSiteRaidInfamy * assetRes.repelledSiteRaids,
      'اشتباك حامية المصنع وصدّ مداهمة أمنية',
      'Facility garrison repelled an armed Site Raid'
    );
  }
  const lostSites = assetRes.dismantledSites + assetRes.sealedSites;
  if (lostSites > 0) {
    current = addWantedPoints(current, dc.lostSiteWp * lostSites, {
      identifyOnAdd: false,
      frontCoverApplies: true,
      godfatherApplies: true,
      actorId,
      agency: 'fbi',
    });
  }
  if (assetRes.dismantledSites > 0) {
    current = penalizeReputation(current, {
      flatPenalty: REPUTATION_CONSTANTS.siteDismantledRpPenalty * assetRes.dismantledSites,
      reasonAr: 'تفكيك منشأة إنتاجية في مداهمة',
      reasonEn: 'Production facility dismantled in raid',
      actorId,
    });
  }

  // v6.2.0 Assets 4.0 Cloud Premium Auto-Logistics (Auto-Stash / Auto-Cargo)
  if (!layingLowToday) {
    for (const a of current.assets) {
      if (a.mothballed || a.sealedDaysLeft > 0 || a.storedQty <= 0) continue;
      if (a.autoDispatch === 'stash' && current.stashHouses?.[a.cityId]) {
        current = transferAssetOutputToStash(current, a.id, true);
      } else if (a.autoDispatch === 'cargo' && a.cityId === current.cityId) {
        current = collectAssetOutput(current, a.id);
      }
    }
  }

  return {
    state: current,
    dayAssetOpEx: assetRes.opExSpent,
    dayAssetInputs: assetRes.inputCostSpent,
    dayAssetHeat: assetRes.heatDelta,
    dayAssetMutinyOrRaid: assetRes.ledgerEntries.length > 0,
  };
}

/** Stage 4: Integrates Living Economy daily tick (Stash, Drip, Wholesale, Magnet & Thirst). */
function applyLivingEconomyStage(
  currentIn: GameState,
  actorId: string,
  generateMarketMakers: boolean,
  layingLowToday: boolean
) {
  const dc = DAY_ADVANCER_CONSTANTS;
  const ecoRes = processLivingEconomyTick(currentIn, actorId, generateMarketMakers, layingLowToday);
  let current: GameState = {
    ...currentIn,
    stashHouses: ecoRes.stashHouses,
    wholesaleListings: ecoRes.wholesaleListings,
    thirst: ecoRes.thirst,
    saturation: ecoRes.saturation,
    marketControl: ecoRes.marketControl,
    ...(ecoRes.nextSyndicateWorld ? { syndicateWorld: ecoRes.nextSyndicateWorld } : {}),
    prngState: ecoRes.nextPrng,
    heat: clamp(roundTo(safeNonNeg(currentIn.heat) + ecoRes.heatDelta, 1), 0, 100),
  };

  let unpaidEcoUpkeep = 0;
  if (ecoRes.dirtyCashDelta >= 0) {
    current = { ...current, dirtyCash: safeNonNeg(current.dirtyCash) + ecoRes.dirtyCashDelta };
  } else {
    const cost = -ecoRes.dirtyCashDelta;
    const paid = spendCash(current, cost, true);
    if (paid) {
      current = paid;
    } else {
      let rem = cost;
      const takeDirty = Math.min(safeNonNeg(current.dirtyCash), rem);
      rem -= takeDirty;
      const takeClean = Math.min(safeNonNeg(current.cleanCash), rem);
      rem -= takeClean;
      const takeCheck = Math.min(safeNonNeg(current.bank?.checking), rem);
      rem -= takeCheck;
      unpaidEcoUpkeep = Math.max(0, rem);
      current = {
        ...current,
        dirtyCash: Math.max(0, safeNonNeg(current.dirtyCash) - takeDirty),
        cleanCash: Math.max(0, safeNonNeg(current.cleanCash) - takeClean),
        bank: {
          ...current.bank,
          checking: Math.max(0, safeNonNeg(current.bank?.checking) - takeCheck),
        },
        gang: normalizeGangState({
          ...current.gang,
          loyalty: Math.max(0, current.gang.loyalty - dc.unpaidEcoLoyaltyPenalty),
        }),
      };
    }
  }

  if (ecoRes.loyaltyDelta !== 0) {
    current = {
      ...current,
      gang: normalizeGangState({
        ...current.gang,
        loyalty: clamp(current.gang.loyalty + ecoRes.loyaltyDelta, 0, 100),
      }),
    };
  }
  if (ecoRes.stashBustWpDelta > 0) {
    current = addWantedPoints(current, ecoRes.stashBustWpDelta, {
      identifyOnAdd: false,
      frontCoverApplies: true,
      actorId,
      agency: 'local_pd',
    });
    current = recordLedger(current, {
      category: 'trade',
      kind: 'stash_bust',
      cityId: current.cityId,
      heatDelta: 6,
      titleAr: 'مداهمة مخزن سري ومصادرة مخزون',
      titleEn: 'Stash House Bust & Seizure',
      detailAr: `مصادرة 35% من مخزون مخزن ممتلئ • +6% Heat • +${ecoRes.stashBustWpDelta} WP`,
      detailEn: `35% packed stash stock seized • +6% Heat • +${ecoRes.stashBustWpDelta} WP`,
      severity: 'danger',
    });
  }
  for (const l of ecoRes.logs) {
    current = appendLog(current, l.type, l.ar, l.en);
  }
  if (ecoRes.tradeRpEarned > 0) {
    current = awardReputation(
      current,
      ecoRes.tradeRpEarned,
      'أرباح التقطير وبورصة الجملة',
      'Drip & Wholesale trade profits',
      { isTradeProfit: true, actorId }
    );
  }

  return { state: current, ecoRes, unpaidEcoUpkeep };
}

/** Stage 5: Anti-passive retirement Power Vacuum extortion check. */
function applyPowerVacuumExtortionStage(
  currentIn: GameState,
  netWorth: number,
  layingLowToday: boolean,
  isInTransitToday: boolean
): { state: GameState; powerVacuumExtorted: number } {
  const dc = DAY_ADVANCER_CONSTANTS;
  if (
    netWorth < dc.powerVacuumMinNetWorth ||
    layingLowToday ||
    isInTransitToday ||
    currentIn.activeRaid ||
    currentIn.activeTrial ||
    currentIn.activeMafiaAmbush ||
    getPlayerUnderworldAlignment(currentIn).detersRivalExtortion
  ) {
    return { state: currentIn, powerVacuumExtorted: 0 };
  }

  const fp = getActiveFirepower(currentIn);
  if (fp >= dc.powerVacuumMinFirepower) {
    return { state: currentIn, powerVacuumExtorted: 0 };
  }

  const extRoll = nextRand(currentIn.prngState);
  let current: GameState = { ...currentIn, prngState: extRoll.nextState };
  if (extRoll.value >= dc.powerVacuumChance) {
    return { state: current, powerVacuumExtorted: 0 };
  }

  const liquidPool =
    safeNonNeg(current.dirtyCash) +
    safeNonNeg(current.cleanCash) +
    safeNonNeg(current.bank?.checking);
  const tribute = clamp(
    Math.round(liquidPool * dc.powerVacuumTributeRate),
    dc.powerVacuumTributeMin,
    dc.powerVacuumTributeMax
  );
  const paid = spendCash(current, tribute, true);
  if (!paid) {
    return { state: current, powerVacuumExtorted: 0 };
  }

  current = appendLog(
    paid,
    'warn',
    `فراغ أمني: عصابة منافسة فرضت إتاوة حماية (-$${formatUsd(tribute)}) لضعف ردع عصابتك (${fp} FP)!`,
    `Power Vacuum: Rival syndicate extorted $${formatUsd(tribute)} due to weak gang deterrence (${fp} FP)!`
  );
  current = recordLedger(
    current,
    {
      category: 'gang',
      kind: 'power_vacuum_extort',
      cityId: current.cityId,
      cashDelta: -tribute,
      titleAr: `فراغ أمني: إتاوة عصابة منافسة (-$${formatUsd(tribute)})`,
      titleEn: `Power Vacuum Extortion (-$${formatUsd(tribute)})`,
      detailAr: `ضعف الردع (${fp} FP) سمح لعصابة منافسة بفرض إتاوة حماية`,
      detailEn: `Weak gang deterrence (${fp} FP) let a rival syndicate extort protection tribute`,
      severity: 'danger',
    },
    { totalFinesAndBribes: tribute }
  );
  return { state: current, powerVacuumExtorted: tribute };
}

/** Stage 6: Runs Rivals/Council, Syndicate World, Monopoly & Cartel Warfare world ticks. */
function applyWorldPoliticsStage(
  currentIn: GameState,
  actorId: string,
  generateMarketMakers: boolean,
  isInTransitOrCustody: boolean = false
): {
  state: GameState;
  councilDirtyCashDelta: number;
  godfatherTributeDelta: number;
  vassalTributeDelta: number;
  monopolySkimDelta: number;
  councilHeatDelta: number;
  warIndemnityReceived: number;
  warBlockadeDrain: number;
} {
  if (!generateMarketMakers) {
    return {
      state: currentIn,
      councilDirtyCashDelta: 0,
      godfatherTributeDelta: 0,
      vassalTributeDelta: 0,
      monopolySkimDelta: 0,
      councilHeatDelta: 0,
      warIndemnityReceived: 0,
      warBlockadeDrain: 0,
    };
  }

  let current: GameState = {
    ...currentIn,
    saturation: decayAllSaturation(currentIn.saturation, 1),
    supplyDepletion: decaySupplyDepletion(currentIn.supplyDepletion, 1),
  };
  const councilRes = processRivalsAndCouncilTurn(current, actorId);
  const godfatherTributeDelta = Math.max(0, councilRes.dirtyCashDelta);
  let councilDirtyCashDelta = godfatherTributeDelta;
  let councilHeatDelta = councilRes.heatDelta;

  const marco = councilRes.nextRivals[0];
  current = {
    ...current,
    rivals: councilRes.nextRivals,
    council: councilRes.nextCouncil,
    saturation: councilRes.nextSaturation,
    supplyDepletion: councilRes.nextSupplyDepletion,
    thirst: councilRes.nextThirst,
    prngState: councilRes.nextPrng,
    dirtyCash: safeNonNeg(current.dirtyCash) + councilRes.dirtyCashDelta,
    heat: clamp(safeNonNeg(current.heat) + councilRes.heatDelta, 0, 100),
    ...(marco
      ? {
          rival: {
            ...current.rival,
            cityId: marco.cityId,
            netWorth: marco.netWorth,
            lastActionAr: marco.lastActionAr,
            lastActionEn: marco.lastActionEn,
          },
        }
      : {}),
  };
  if (councilRes.wpDelta > 0) {
    current = addWantedPoints(current, councilRes.wpDelta, {
      identifyOnAdd: false,
      frontCoverApplies: true,
      godfatherApplies: false,
      actorId,
      agency: 'fbi',
    });
  }
  if (
    (councilRes.sanctionPlayerUntilDay > current.day ||
      councilRes.newPlayerGrievances.length > 0 ||
      councilRes.haltAllWars) &&
    current.warfare
  ) {
    const archivedAiPax = councilRes.haltAllWars
      ? (current.warfare.activeWars || []).map((w) =>
          archiveResolvedWar(current, w, 'truce', null, actorId)
        )
      : [];
    current = {
      ...current,
      warfare: {
        ...current.warfare,
        ...(councilRes.haltAllWars
          ? {
              activeWars: [],
              pendingUltimatum: null,
              pendingPeaceOffer: null,
              pendingCallToArms: null,
              warHistory: [...archivedAiPax, ...(current.warfare.warHistory || [])].slice(0, 16),
            }
          : {}),
        sanctionedUntilDay: Math.max(
          safeNonNeg(current.warfare.sanctionedUntilDay),
          councilRes.sanctionPlayerUntilDay
        ),
        grievances: [
          ...(current.warfare.grievances || []),
          ...councilRes.newPlayerGrievances,
        ].slice(-40),
      },
    };
  }
  for (const l of councilRes.logs) {
    current = appendLog(current, l.type, l.ar, l.en);
  }

  const synTick = processDailySyndicateWorldTick(current, actorId);
  let vassalTributeDelta = 0;
  current = {
    ...current,
    syndicateWorld: synTick.nextWorld,
    rivals: synTick.nextRivals,
    ...(synTick.nextSaturation ? { saturation: synTick.nextSaturation } : {}),
  };
  if (synTick.tributeDirtyCashDelta > 0) {
    vassalTributeDelta = synTick.tributeDirtyCashDelta;
    councilDirtyCashDelta += vassalTributeDelta;
    current = { ...current, dirtyCash: safeNonNeg(current.dirtyCash) + vassalTributeDelta };
  }
  for (const l of synTick.logs) {
    current = appendLog(current, l.type, l.ar, l.en);
  }
  // v6.0.3 Law 4.0 Grand Symmetry: Handle incoming AI Don RICO framing against Player!
  if (synTick.incomingAiRico && !current.spectatorMode) {
    const rico = synTick.incomingAiRico;
    if (hasActiveMole(current, 'fbi')) {
      current = recordMoleIntercept(
        current,
        'fbi',
        'raid',
        `أحبط تلفيق ملف RICO من ${withDonTitleAr(rico.fromNameAr)} قبل وصوله للقاضي الفيدرالي!`,
        `Killed a fake RICO dossier planted by ${rico.fromNameEn} before it reached the federal judge!`
      );
      if (current.warfare) {
        current = {
          ...current,
          warfare: {
            ...current.warfare,
            grievances: [
              ...(current.warfare.grievances || []),
              {
                id: `cb-airico-${rico.fromDonId}-${actorId}-${current.day}`,
                victimId: actorId,
                againstId: rico.fromDonId,
                reasonAr: `حاول تلفيق قضية RICO فيدرالية ضدك`,
                reasonEn: `Attempted to frame you with a fake Federal RICO dossier`,
                createdDay: current.day,
                expiresDay: current.day + 18,
                consumed: false,
              },
            ].slice(-40),
          },
        };
      }
      current = appendLog(
        current,
        'success',
        `جاسوسك في الـ FBI أحبط تلفيق قضية RICO من ${rico.fromNameAr} وكشف اسمه (حق ثأر ضدّه)!`,
        `Your FBI Mole intercepted a fake RICO frame-up by ${rico.fromNameEn} and exposed them (Casus Belli gained)!`
      );
    } else {
      const wNorm = normalizeWantedState(current.wanted);
      current = {
        ...current,
        wanted: {
          ...wNorm,
          agencyCases: {
            ...wNorm.agencyCases,
            fbi: clamp(wNorm.agencyCases.fbi + rico.fbiCaseAdd, 0, 100),
          },
        },
      };
      current = addWantedPoints(current, rico.wpAdd, {
        identifyOnAdd: false,
        frontCoverApplies: false,
        actorId,
        agency: 'fbi',
      });
      current = appendLog(
        current,
        'danger',
        `ملف RICO ملفّق! قُدّمت أدلة غامضة للـ FBI ضد شبكتك (+${rico.fbiCaseAdd}% ملف FBI و+${rico.wpAdd} WP)!`,
        `ANONYMOUS RICO TIP! A rival fed federal prosecutors a dossier on you (+${rico.fbiCaseAdd}% FBI Case & +${rico.wpAdd} WP)!`
      );
    }
  }

  const monTick = processDailyMonopolyTick(current, actorId);
  let monopolySkimDelta = 0;
  const cdEntries = Object.entries(monTick.counterDumpCosts || {});
  if (cdEntries.length > 0) {
    const nextRivalsAfterCd = current.rivals.map((rv) => {
      const fee = monTick.counterDumpCosts[rv.id] ?? 0;
      return fee > 0 ? { ...rv, netWorth: Math.max(2_000, safeNonNeg(rv.netWorth) - fee) } : rv;
    });
    const nextSynAfterCd = current.syndicateWorld
      ? {
          ...current.syndicateWorld,
          dons: Object.fromEntries(
            Object.entries(current.syndicateWorld.dons).map(([did, d]) => {
              const fee = monTick.counterDumpCosts[did] ?? 0;
              return [
                did,
                fee > 0
                  ? {
                      ...d,
                      cash: Math.max(2_000, safeNonNeg(d.cash) - fee),
                      netWorth: Math.max(2_000, safeNonNeg(d.netWorth) - fee),
                    }
                  : d,
              ];
            })
          ),
        }
      : current.syndicateWorld;
    current = {
      ...current,
      rivals: nextRivalsAfterCd,
      syndicateWorld: nextSynAfterCd,
      marketControl: monTick.nextMarketControl,
    };
  } else {
    current = { ...current, marketControl: monTick.nextMarketControl };
  }
  // v6.10.0 Symmetric AI Monopoly Street Skim: credit AI Dons who hold >=75% monopoly
  for (const [skimDonId, skimAmt] of Object.entries(monTick.aiMonopolySkims || {})) {
    if (skimAmt > 0) {
      const credited = adjustSyndicateDonTreasury(current.rivals, current.syndicateWorld, skimDonId, skimAmt);
      current = { ...current, rivals: credited.rivals, syndicateWorld: credited.syndicateWorld };
    }
  }
  if (monTick.streetSkimDirtyCash > 0) {
    monopolySkimDelta = monTick.streetSkimDirtyCash;
    councilDirtyCashDelta += monopolySkimDelta;
    current = { ...current, dirtyCash: safeNonNeg(current.dirtyCash) + monopolySkimDelta };
  }
  if (monTick.scrutinyHeatDelta > 0) {
    councilHeatDelta = roundTo(councilHeatDelta + monTick.scrutinyHeatDelta, 1);
    current = {
      ...current,
      heat: clamp(roundTo(safeNonNeg(current.heat) + monTick.scrutinyHeatDelta, 1), 0, 100),
    };
  }
  if (monTick.scrutinyWpDelta > 0) {
    current = addWantedPoints(current, monTick.scrutinyWpDelta, {
      identifyOnAdd: false,
      frontCoverApplies: true,
      godfatherApplies: true,
      actorId,
      agency: 'fbi',
    });
  }
  for (const l of monTick.logs) {
    current = appendLog(current, l.type, l.ar, l.en);
  }

  const preWarfareCash = getTotalLiquidAndBank(current);
  current = processDailyWarfareTick(current, actorId, isInTransitOrCustody);
  const warfareCashDelta = getTotalLiquidAndBank(current) - preWarfareCash;
  const warIndemnityReceived = warfareCashDelta > 0 ? warfareCashDelta : 0;
  const warBlockadeDrain = warfareCashDelta < 0 ? -warfareCashDelta : 0;

  return {
    state: current,
    councilDirtyCashDelta,
    godfatherTributeDelta,
    vassalTributeDelta,
    monopolySkimDelta,
    councilHeatDelta,
    warIndemnityReceived,
    warBlockadeDrain,
  };
}

/** Stage 7: Emits the reconciled single daily P&L ledger record when any financial activity occurred. */
function emitDailyPnlLedger(
  currentIn: GameState,
  p: {
    frontPassiveIncome: number;
    godfatherTributeDelta: number;
    vassalTributeDelta: number;
    monopolySkimDelta: number;
    councilDirtyCashDelta: number;
    dripRevenueTotal: number;
    peakDumpRevenueTotal: number;
    dripProfitTotal: number;
    wholesaleRevenueTotal: number;
    wholesaleExpiryLiquidationTotal: number;
    stashUpkeepTotal: number;
    wholesaleCarryFeesTotal: number;
    dayBankYield: number;
    dayDebtInterest: number;
    scaledFrontCargoUpkeep: number;
    scaledGangWages: number;
    hideoutUpkeep: number;
    totalUpkeep: number;
    actualCoreUpkeepPaid: number;
    unpaidCoreUpkeep: number;
    unpaidEcoUpkeep: number;
    dayAssetOpEx: number;
    dayAssetInputs: number;
  }
): GameState {
  const dc = DAY_ADVANCER_CONSTANTS;
  const dayUpkeepPlanned =
    p.totalUpkeep +
    p.dayAssetOpEx +
    p.dayAssetInputs +
    p.stashUpkeepTotal +
    p.wholesaleCarryFeesTotal;
  const totalUnpaidUpkeep = p.unpaidCoreUpkeep + p.unpaidEcoUpkeep;
  const actualDayUpkeepPaid = Math.max(0, dayUpkeepPlanned - totalUnpaidUpkeep);
  const dayPassive = p.frontPassiveIncome + Math.max(0, p.councilDirtyCashDelta);
  const dayAutoSales =
    p.dripRevenueTotal +
    p.peakDumpRevenueTotal +
    p.wholesaleRevenueTotal +
    p.wholesaleExpiryLiquidationTotal;
  const dayNetCash = dayPassive + dayAutoSales + p.dayBankYield - actualDayUpkeepPaid;

  if (
    dayUpkeepPlanned <= 0 &&
    dayPassive <= 0 &&
    dayAutoSales <= 0 &&
    p.dayBankYield <= 0 &&
    p.dayDebtInterest <= 0
  ) {
    return currentIn;
  }

  const detAr: string[] = [];
  const detEn: string[] = [];
  if (p.frontPassiveIncome > 0) {
    detAr.push(`دخل واجهة +$${formatUsd(p.frontPassiveIncome)}`);
    detEn.push(`Front +$${formatUsd(p.frontPassiveIncome)}`);
  }
  if (p.godfatherTributeDelta > 0) {
    detAr.push(`إتاوة عرّاب +$${formatUsd(p.godfatherTributeDelta)}`);
    detEn.push(`Godfather Tribute +$${formatUsd(p.godfatherTributeDelta)}`);
  }
  if (p.vassalTributeDelta > 0) {
    detAr.push(`إتاوة تابعين +$${formatUsd(p.vassalTributeDelta)}`);
    detEn.push(`Vassal Tribute +$${formatUsd(p.vassalTributeDelta)}`);
  }
  if (p.monopolySkimDelta > 0) {
    detAr.push(`كشط احتكار +$${formatUsd(p.monopolySkimDelta)}`);
    detEn.push(`Monopoly Skim +$${formatUsd(p.monopolySkimDelta)}`);
  }
  if (p.peakDumpRevenueTotal > 0) {
    detAr.push(`تفريغ ذروة +$${formatUsd(p.peakDumpRevenueTotal)}`);
    detEn.push(`Peak Dump +$${formatUsd(p.peakDumpRevenueTotal)}`);
  }
  const autoRev = p.dripRevenueTotal + p.wholesaleRevenueTotal;
  if (autoRev > 0) {
    detAr.push(`تقطير/جملة +$${formatUsd(autoRev)}`);
    detEn.push(`Drip/WL +$${formatUsd(autoRev)}`);
  }
  if (p.wholesaleExpiryLiquidationTotal > 0) {
    detAr.push(`تصفية جملة (65%) +$${formatUsd(p.wholesaleExpiryLiquidationTotal)}`);
    detEn.push(`WL Expiry Liq (65%) +$${formatUsd(p.wholesaleExpiryLiquidationTotal)}`);
  }
  if (p.dayBankYield > 0) {
    detAr.push(`عوائد بنك +$${formatUsd(p.dayBankYield)}`);
    detEn.push(`Bank Yield +$${formatUsd(p.dayBankYield)}`);
  }
  if (p.actualCoreUpkeepPaid > 0) {
    if (p.scaledFrontCargoUpkeep > 0) {
      detAr.push(`واجهة/شحن -$${formatUsd(p.scaledFrontCargoUpkeep)}`);
      detEn.push(`Front/Cargo -$${formatUsd(p.scaledFrontCargoUpkeep)}`);
    }
    if (p.scaledGangWages > 0) {
      detAr.push(`رواتب عصابة -$${formatUsd(p.scaledGangWages)}`);
      detEn.push(`Crew Wages -$${formatUsd(p.scaledGangWages)}`);
    }
    if (p.hideoutUpkeep > 0) {
      detAr.push(`اختفاء بالمخبأ -$${formatUsd(p.hideoutUpkeep)}`);
      detEn.push(`Safe House Hideout -$${formatUsd(p.hideoutUpkeep)}`);
    }
  }
  if (p.dayAssetOpEx + p.dayAssetInputs > 0) {
    const assetSpend = p.dayAssetOpEx + p.dayAssetInputs;
    detAr.push(`مصانع -$${formatUsd(assetSpend)}`);
    detEn.push(`Assets -$${formatUsd(assetSpend)}`);
  }
  if (p.stashUpkeepTotal > 0) {
    detAr.push(`مخازن -$${formatUsd(p.stashUpkeepTotal)}`);
    detEn.push(`Stash -$${formatUsd(p.stashUpkeepTotal)}`);
  }
  if (p.wholesaleCarryFeesTotal > 0) {
    detAr.push(`رسوم جملة -$${formatUsd(p.wholesaleCarryFeesTotal)}`);
    detEn.push(`WL Carry -$${formatUsd(p.wholesaleCarryFeesTotal)}`);
  }
  const loyaltyHit =
    (p.unpaidCoreUpkeep > 0 ? dc.unpaidCoreLoyaltyPenalty : 0) +
    (p.unpaidEcoUpkeep > 0 ? dc.unpaidEcoLoyaltyPenalty : 0);
  if (totalUnpaidUpkeep > 0) {
    detAr.push(`عجز مصاريف $${formatUsd(totalUnpaidUpkeep)} (ولاء -${loyaltyHit})`);
    detEn.push(`Unpaid upkeep $${formatUsd(totalUnpaidUpkeep)} (-${loyaltyHit} Loyalty)`);
  }
  if (p.dayDebtInterest > 0) {
    detAr.push(`فائدة دين +$${formatUsd(p.dayDebtInterest)}`);
    detEn.push(`Debt Int +$${formatUsd(p.dayDebtInterest)}`);
  }

  const dailyPnlFactors = buildDailyCashFactors({
    frontPassive: p.frontPassiveIncome,
    councilTribute: p.godfatherTributeDelta,
    vassalTribute: p.vassalTributeDelta,
    monopolySkim: p.monopolySkimDelta,
    dripRevenue: p.dripRevenueTotal,
    peakDumpRevenue: p.peakDumpRevenueTotal,
    wholesaleRevenue: p.wholesaleRevenueTotal,
    wholesaleExpiryLiq: p.wholesaleExpiryLiquidationTotal,
    bankYield: p.dayBankYield,
    bondDefaultLoss: 0,
    frontCargoUpkeep: p.scaledFrontCargoUpkeep,
    gangWages: p.scaledGangWages,
    hideoutUpkeep: p.hideoutUpkeep,
    actualCoreUpkeepPaid: p.actualCoreUpkeepPaid,
    assetOpExAndInputs: p.dayAssetOpEx + p.dayAssetInputs,
    stashUpkeep: p.stashUpkeepTotal,
    wholesaleCarryFees: p.wholesaleCarryFeesTotal,
    actualEcoUpkeepPaid: Math.max(
      0,
      p.stashUpkeepTotal + p.wholesaleCarryFeesTotal - p.unpaidEcoUpkeep
    ),
    unpaidUpkeepShortfall: totalUnpaidUpkeep,
    collectorCashSeized: 0,
    taxAuditActualFine: 0,
  });

  return recordLedger(
    currentIn,
    {
      category: 'finance',
      kind: 'daily_pnl',
      cityId: currentIn.cityId,
      cashDelta: dayNetCash !== 0 ? dayNetCash : undefined,
      debtDelta: p.dayDebtInterest > 0 ? p.dayDebtInterest : undefined,
      titleAr: `ملخص اليوم ${currentIn.day} (Daily P&L)`,
      titleEn: `Day ${currentIn.day} Financial Summary (P&L)`,
      detailAr: detAr.join(' • '),
      detailEn: detEn.join(' • '),
      severity: totalUnpaidUpkeep > 0 ? 'warn' : dayNetCash >= 0 ? 'positive' : 'neutral',
      loyaltyDelta: totalUnpaidUpkeep > 0 ? -loyaltyHit : undefined,
      factors: dailyPnlFactors,
    },
    {
      totalUpkeepPaid: actualDayUpkeepPaid,
      totalPassiveIncome: dayPassive,
      totalInterestAccrued: p.dayDebtInterest,
      totalBankYield: p.dayBankYield,
      totalTradeRevenue: dayAutoSales,
      totalRealizedProfit: p.dripProfitTotal,
    }
  );
}

/** Stage 8: Tax Audit risk evaluation & seizure (Clean Cash + Domestic Checking; Offshore untouched). */
function resolveTaxAuditStage(
  currentIn: GameState,
  diff: DifficultyConfig,
  actorId: string
): {
  state: GameState;
  triggered: boolean;
  taxAuditActualFine: number;
  taxAuditHeatGain: number;
} {
  const dc = DAY_ADVANCER_CONSTANTS;
  const curSusp = safeNonNeg(currentIn.suspicion);
  const auditMinSusp = diff.auditThreshold;
  if (curSusp < auditMinSusp) {
    return { state: currentIn, triggered: false, taxAuditActualFine: 0, taxAuditHeatGain: 0 };
  }

  const severeAuditSusp = Math.min(dc.auditSevereCap, auditMinSusp + dc.auditSevereOffset);
  const rAud = nextRand(currentIn.prngState);
  let current: GameState = { ...currentIn, prngState: rAud.nextState };
  const isSevereAudit = curSusp >= severeAuditSusp;
  const fbiTapBonus = current.wanted?.activeWiretaps?.fbi ? 0.15 : 0;
  const fbiCaseAuditBonus = (current.wanted?.agencyCases?.fbi ?? 0) >= 40 ? 0.12 : 0;
  const baseAuditProb = Math.min(
    0.88,
    (isSevereAudit ? dc.auditSevereProb : dc.auditNormalProb) + fbiTapBonus + fbiCaseAuditBonus
  );
  // Law 3.0: Genuine FBI Mole actively suppresses Federal Tax Audits and records verified intercepts!
  const fbiMoleSupp = hasActiveMole(current, 'fbi') ? getAgencySuppression(current, 'fbi') : 0;
  const auditProb = baseAuditProb * (1 - fbiMoleSupp);
  if (rAud.value >= auditProb) {
    if (fbiMoleSupp > 0 && rAud.value < baseAuditProb) {
      current = recordMoleIntercept(
        current,
        'fbi',
        'raid',
        'جمّد أمر تفتيش ضريبي فيدرالي على حساباتك البنكية قبل توقيعه!',
        'Quashed a Federal Tax Audit order against your domestic accounts before sign-off!'
      );
    }
    return { state: current, triggered: false, taxAuditActualFine: 0, taxAuditHeatGain: 0 };
  }

  const prevClean = safeNonNeg(current.cleanCash);
  const prevChecking = safeNonNeg(current.bank?.checking);
  const auditMult = CITY_MAP[current.cityId]?.traits?.auditFineMult ?? 1.0;
  const checkingRate = isSevereAudit ? dc.auditSevereCheckingRate : dc.auditNormalCheckingRate;
  const fine = Math.round(
    (prevClean * dc.auditCleanFineRate + prevChecking * checkingRate + dc.auditFlatBaseFine) * auditMult
  );

  let cleanCash = prevClean;
  let checking = prevChecking;
  let remFine = fine;
  if (cleanCash >= remFine) {
    cleanCash -= remFine;
    remFine = 0;
  } else {
    remFine -= cleanCash;
    cleanCash = 0;
  }
  if (remFine > 0 && checking > 0) {
    const fromChecking = Math.min(checking, remFine);
    checking -= fromChecking;
  }

  const taxAuditActualFine = Math.max(0, prevClean - cleanCash) + Math.max(0, prevChecking - checking);
  const prevHeatAud = safeNonNeg(current.heat);
  const auditHeatBump = isSevereAudit ? dc.auditSevereHeatBump : dc.auditNormalHeatBump;
  const nextHeat = clamp(prevHeatAud + auditHeatBump, 0, 100);
  const taxAuditHeatGain = roundTo(nextHeat - prevHeatAud, 1);

  current = {
    ...current,
    cleanCash,
    bank: { ...current.bank, checking },
    suspicion: dc.auditResetSuspicion,
    heat: nextHeat,
  };
  current = addWantedPoints(
    current,
    Math.round((isSevereAudit ? dc.auditSevereWp : dc.auditNormalWp) * diff.wantedGainMult),
    {
      identifyOnAdd: isSevereAudit,
      frontCoverApplies: true,
      godfatherApplies: true,
      actorId,
      agency: 'fbi',
    }
  );
  current = appendLog(
    current,
    'danger',
    isSevereAudit
      ? `تفتيش ضريبي فيدرالي شديد (شك ${Math.round(curSusp)}%)! خُصمت غرامة $${formatUsd(taxAuditActualFine)} من النظيف والجاري وارتفع الـ Heat +${auditHeatBump}%.`
      : `تفتيش ضريبي مفاجئ! غرامة $${formatUsd(taxAuditActualFine)} من الكاش النظيف والجاري وارتفاع الـ Heat.`,
    isSevereAudit
      ? `Severe Federal Tax Audit (${Math.round(curSusp)}% Suspicion)! Seized $${formatUsd(taxAuditActualFine)} from Clean Cash & Checking (+${auditHeatBump}% Heat).`
      : `Surprise financial audit! Fined $${formatUsd(taxAuditActualFine)} from Clean Cash & Checking and Heat spiked.`
  );
  current = recordLedger(
    current,
    {
      category: 'finance',
      kind: 'tax_audit',
      cityId: current.cityId,
      cashDelta: taxAuditActualFine > 0 ? -taxAuditActualFine : undefined,
      heatDelta: taxAuditHeatGain,
      suspicionDelta: roundTo(dc.auditResetSuspicion - curSusp, 1),
      titleAr: `غرامة تفتيش ضريبي (-$${formatUsd(taxAuditActualFine)})`,
      titleEn: `Tax Audit Fine (-$${formatUsd(taxAuditActualFine)})`,
      detailAr: `خصم من النظيف/الجاري (دون الأوفشور) • +${auditHeatBump}% Heat`,
      detailEn: `Deducted from Clean/Checking (Offshore safe) • +${auditHeatBump}% Heat`,
      severity: 'danger',
      factors: [
        { code: 'suspicion_trigger', val: Math.round(curSusp), unit: '%', tone: 'warn' },
        { code: 'audit_fine_assessed', val: -fine, unit: '$', tone: 'neg' },
        ...(taxAuditActualFine > 0
          ? [{ code: 'tax_audit_fine', val: -taxAuditActualFine, unit: '$' as const, tone: 'neg' as const }]
          : []),
        { code: 'heat_audit', val: taxAuditHeatGain, unit: '%', tone: 'neg' },
      ],
    },
    taxAuditActualFine > 0 ? { totalFinesAndBribes: taxAuditActualFine } : undefined
  );

  return { state: current, triggered: true, taxAuditActualFine, taxAuditHeatGain };
}

/** Stage 9: Nightly Police / FBI Raid check sharing single-source `HEAT_OPS_CONFIG` thresholds. */
function resolveNightlyRaidStage(
  currentIn: GameState,
  preCoolHeat: number,
  isInTransitToday: boolean,
  layingLowToday: boolean,
  diff: DifficultyConfig,
  actorId: string
): { state: GameState; triggered: boolean } {
  const dc = DAY_ADVANCER_CONSTANTS;
  const hc = HEAT_OPS_CONFIG;
  const raidHeatRef =
    preCoolHeat >= dc.preCoolManhuntHeatCutoff ? preCoolHeat : safeNonNeg(currentIn.heat);
  const fbiCasePct = safeNonNeg(currentIn.wanted?.agencyCases?.fbi, 0);
  const pdCasePct = safeNonNeg(currentIn.wanted?.agencyCases?.local_pd, 0);
  const tipoff = currentIn.wanted?.activeRaidTipoff;
  const scheduledWarrantDue = Boolean(
    tipoff &&
      currentIn.day >= tipoff.scheduledDay &&
      tipoff.cityId === currentIn.cityId &&
      !layingLowToday
  );
  const indictmentRaidDue = !layingLowToday && (fbiCasePct >= 95 || pdCasePct >= 95);
  // v6.10.1 QA Seal: Reconstruct pre-immediate-drop Go Dark entry heat so activating Go Dark at 90%+ Heat
  // (which immediately drops -14% to 76%–86%) still triggers the Day-1 federal manhunt sweep floor!
  const goDarkEntryHeat = layingLowToday
    ? preCoolHeat + safeNonNeg(currentIn.heatOps?.goDarkImmediateDropped)
    : preCoolHeat;
  const extremeGoDarkManhunt = layingLowToday && (goDarkEntryHeat >= 90 || fbiCasePct >= 95);
  const isFbiThreat =
    extremeGoDarkManhunt ||
    (scheduledWarrantDue && tipoff?.agency === 'fbi') ||
    fbiCasePct >= 95 ||
    raidHeatRef >= hc.fbiHeatThreshold ||
    getPlayerWantedStars(currentIn) >= hc.fbiWantedStarMin;
  const hasRaidImmunity =
    currentIn.day < safeNonNeg(currentIn.raidImmunityUntilDay) ||
    (!isFbiThreat && currentIn.day < safeNonNeg(currentIn.policeRaidImmunityUntilDay));

  if (
    isInTransitToday ||
    hasRaidImmunity ||
    (!scheduledWarrantDue && !indictmentRaidDue && !extremeGoDarkManhunt && raidHeatRef < diff.raidHeatThreshold)
  ) {
    return { state: currentIn, triggered: false };
  }

  // Law 4.0: Real Scheduled Warrant (Mole Tip-Off) or 95%+ Indictment executes deterministically if player stayed in town!
  if (scheduledWarrantDue || indictmentRaidDue) {
    const warrantAgency: 'fbi' | 'police' = isFbiThreat ? 'fbi' : 'police';
    const clearWanted = currentIn.wanted
      ? {
          ...currentIn.wanted,
          activeRaidTipoff: null,
          ...(indictmentRaidDue && currentIn.wanted.agencyCases
            ? {
                agencyCases: {
                  ...currentIn.wanted.agencyCases,
                  [warrantAgency === 'fbi' ? 'fbi' : 'local_pd']: Math.max(
                    35,
                    (warrantAgency === 'fbi' ? fbiCasePct : pdCasePct) - 40
                  ),
                },
              }
            : {}),
        }
      : currentIn.wanted;
    const baseWithCleared: GameState = { ...currentIn, wanted: clearWanted };
    const activeRaid = createRaidEncounter(
      baseWithCleared,
      warrantAgency,
      indictmentRaidDue
        ? warrantAgency === 'fbi'
          ? 'صدرت لائحة اتهام RICO (95%+) — قوة FBI الفيدرالية تنفّذ أمر القبض الآن!'
          : 'اكتمل ملف الشرطة المحلية (95%+) — قوة تكتيكية تنفّذ أمر التفتيش!'
        : warrantAgency === 'fbi'
        ? 'نُفّذ أمر المداهمة الفيدرالية الذي حذّرك منه جاسوسك!'
        : 'نُفّذ أمر كبسة الشرطة الذي حذّرك منه جاسوسك!',
      indictmentRaidDue
        ? warrantAgency === 'fbi'
          ? 'FEDERAL INDICTMENT (95%+ Case): FBI task force executing arrest warrant!'
          : 'LOCAL INDICTMENT (95%+ Case): Police tactical warrant raid in progress!'
        : warrantAgency === 'fbi'
        ? 'Scheduled Federal FBI raid warrant executed on your location!'
        : 'Scheduled Local PD raid warrant executed on your location!',
      actorId
    );
    const outState = appendLog(
      { ...baseWithCleared, activeRaid },
      'danger',
      warrantAgency === 'fbi' ? 'تنفيذ أمر قبض FBI! اختر خطة النجاة.' : 'تنفيذ أمر تفتيش شرطة! اختر خطتك.',
      warrantAgency === 'fbi' ? 'FBI WARRANT RAID! Choose your survival plan.' : 'POLICE WARRANT RAID! Choose your move.'
    );
    return { state: outState, triggered: true };
  }

  const rRaid = nextRand(currentIn.prngState);
  let current: GameState = { ...currentIn, prngState: rRaid.nextState };
  const baseRaidProb =
    raidHeatRef >= 85
      ? hc.raidProbHeat85
      : raidHeatRef >= 70
      ? hc.raidProbHeat70
      : raidHeatRef >= 55
      ? hc.raidProbHeat55
      : hc.raidProbBase;
  const deterrenceMult = isFbiThreat
    ? 1
    : (1 - getActiveRaidDeterrence(getActiveFirepower(current))) *
      (isPrecinctPayrollActive(current) ? 1 - LAW_OPS3_CONFIG.precinctPayrollRaidReduction : 1.0) *
      (current.wanted?.hasIronNerve ? 0.85 : 1.0);
  const raidAgency = isFbiThreat ? 'fbi' : 'local_pd';
  const wiretapRaidBoost = current.wanted?.activeWiretaps?.[raidAgency] ? 1.15 : 1.0;
  const warrantCaseBoost = (current.wanted?.agencyCases?.[raidAgency] ?? 0) >= 70 ? 1.18 : 1.0;
  const moleSupp = getAgencySuppression(current, raidAgency);
  const noMoleRawProb = Math.min(
    hc.raidProbMax,
    baseRaidProb * diff.raidProbMult * deterrenceMult * wiretapRaidBoost * warrantCaseBoost
  );
  const rawRaidProb = Math.min(
    hc.raidProbMax,
    baseRaidProb * diff.raidProbMult * deterrenceMult * wiretapRaidBoost * warrantCaseBoost * (1 - moleSupp)
  );
  const hideMult =
    raidHeatRef >= hc.manhuntHeatThreshold ? hc.goDarkManhuntRaidMult : hc.goDarkRaidMult;
  // v6.10.1 QA Seal (EXPLOIT_GODARK_FBI_DODGE): Extreme 90%+ Entry Heat Manhunt or 95%+ Indictment
  // retains a real minimum federal sweep risk on Night 1 of hiding (even on Easy) before the trail cools down.
  const extremeManhuntFloor = extremeGoDarkManhunt
    ? Math.max(0.05, 0.14 * (1 - moleSupp))
    : 0;
  const raidProb = layingLowToday
    ? Math.max(extremeManhuntFloor, rawRaidProb * hideMult)
    : rawRaidProb;
  const noMoleRaidProb = layingLowToday
    ? Math.max(extremeGoDarkManhunt ? 0.14 : 0, noMoleRawProb * hideMult)
    : noMoleRawProb;

  if (rRaid.value >= raidProb) {
    // Mole Network 2.0: Mathematically verified raid cancellation (roll fell strictly in mole shield band)
    if (moleSupp > 0 && rRaid.value < noMoleRaidProb) {
      current = recordMoleIntercept(
        current,
        raidAgency,
        'raid',
        isFbiThreat
          ? 'أخفى مذكرة المداهمة الفيدرالية الليلة وحوّل الفرقة لمسار خاطئ!'
          : 'أوقف مذكرة كبسة الشرطة المحلية الليلة قبل خروج الدوريات!',
        isFbiThreat
          ? 'Buried tonight’s Federal FBI raid warrant and misdirected the task force!'
          : 'Killed tonight’s Local PD raid warrant before patrol cars rolled out!'
      );
    }
    return { state: current, triggered: false };
  }

  // Gang 4.0 Realism: If authorities track you down while Laying Low, your Safe House is COMPROMISED & BURNED!
  const burnedSafeHouse = Boolean(layingLowToday && current.gang?.hasSafeHouse);
  const gangAfterRaid = burnedSafeHouse
    ? normalizeGangState({ ...current.gang, hasSafeHouse: false })
    : current.gang;
  const activeRaid = createRaidEncounter(
    { ...current, gang: gangAfterRaid },
    isFbiThreat ? 'fbi' : 'police',
    burnedSafeHouse
      ? 'تم كشف وحرق المخبأ السري (Safe House) — القوات تحاصرك الآن!'
      : isFbiThreat
      ? 'الـ FBI حاصر موقعك بسبب نشاطك المرتفع!'
      : 'فرقة مكافحة المخدرات داهمت الحي!',
    burnedSafeHouse
      ? 'Your Safe House was compromised & BURNED — agents are breaching now!'
      : isFbiThreat
      ? 'The FBI surrounded your location due to extreme Heat!'
      : 'Local narcotics squad raided your district!',
    actorId
  );
  current = appendLog(
    {
      ...current,
      gang: gangAfterRaid,
      ...(burnedSafeHouse ? { heatOps: { ...normalizeHeatOpsState(current.heatOps), layingLowDaysLeft: 0, goDarkImmediateDropped: 0 } } : {}),
      activeRaid,
    },
    'danger',
    burnedSafeHouse
      ? 'احترق المخبأ السري! تم كشف موقع اختبائك وفقدت الـ Safe House!'
      : isFbiThreat
      ? 'مداهمة FBI فورية! اختر خطة النجاة.'
      : 'كبسة شرطة! اختر خطتك.',
    burnedSafeHouse
      ? 'SAFE HOUSE BURNED! Authorities compromised your hideout — Safe House lost!'
      : isFbiThreat
      ? 'IMMEDIATE FBI RAID! Choose your survival plan.'
      : 'Police raid! Choose your move.'
  );
  return { state: current, triggered: true };
}

export function advanceDays(
  state: GameState,
  days: number,
  targetCityId?: string,
  withCustomsBribe: boolean = false,
  actorId: string = 'player',
  generateMarketMakers: boolean = true,
  skipTravelCost: boolean = false,
  isExternalTransitOrCustody: boolean = false
): GameState {
  const safeDays = Number.isFinite(days) ? Math.floor(days) : 0;
  if (safeDays <= 0) {
    return state;
  }

  // v4.3.1 Offline Spectator Mode: Checked BEFORE isActionCrisisLocked so time advances freely while all player actions remain 100% locked!
  if (state.spectatorMode) {
    let cur: GameState = {
      ...state,
      routeHeat: state.routeHeat || {},
      thirst: state.thirst || {},
      stashHouses: state.stashHouses || {},
      wholesaleListings: state.wholesaleListings || [],
      assets: state.assets || [],
      rivals: Array.isArray(state.rivals) ? state.rivals : createInitialRivals(state.difficulty || 'medium'),
      council: state.council || createInitialCouncil(),
      activeRaid: null,
      activeTrial: null,
      activeMafiaAmbush: null,
      gameOver: false,
    };

    for (let i = 0; i < safeDays; i++) {
      // v4.5.0 BUG-1 Fix: Honor finite Spectator simulation deadline (e.g. 30 Days / 6 Months) cleanly!
      if (cur.maxDays !== null && cur.day >= cur.maxDays) {
        break;
      }
      cur = { ...cur, day: cur.day + 1 };

      if (generateMarketMakers) {
        const evSeed = (cur.prngState ^ Math.imul(cur.day, 0x9e3779b9)) >>> 0;
        const evTick = processGlobalMapEventsTick(cur.mapEvents, cur.day, evSeed);
        cur = { ...cur, mapEvents: evTick.nextEvents };
        for (const l of evTick.logs) {
          cur = appendLog(cur, l.type, l.ar, l.en);
        }

        const polRes = applyWorldPoliticsStage(cur, actorId, generateMarketMakers);
        cur = polRes.state;
      }

      const worldMarketCtx = buildWorldMarketContext(cur, cur.cityId);
      const pRes = generateCityPrices(
        cur.cityId,
        cur.saturation,
        cur.prices,
        cur.prngState,
        cur.difficulty,
        false,
        cur.thirst,
        cur.mapEvents,
        cur.gang,
        cur.reputation?.rank ?? 1,
        worldMarketCtx
      );
      cur = {
        ...cur,
        prices: pRes.prices,
        prngState: pRes.nextPrng,
        gameOver: false,
        activeRaid: null,
        activeTrial: null,
        activeMafiaAmbush: null,
      };
      if (cur.maxDays !== null && cur.day >= cur.maxDays) {
        const leader = [...(cur.rivals || [])].sort(
          (a, b) => safeNonNeg(b.netWorth) - safeNonNeg(a.netWorth)
        )[0];
        cur = appendLog(
          cur,
          'success',
          `انتهت مدة محاكاة المشاهد (${cur.maxDays} يوم)! المتصدر النهائي: ${
            leader ? `${leader.nameAr} ($${formatUsd(leader.netWorth)})` : 'لا يوجد'
          }. يمكنك المتابعة بلا نهاية أو بدء محاكاة جديدة.`,
          `SPECTATOR SIMULATION COMPLETE (Day ${cur.maxDays})! Final Leader: ${
            leader ? `${leader.nameEn} ($${formatUsd(leader.netWorth)})` : 'None'
          }. Continue Endless or start a new simulation.`
        );
        break;
      }
    }
    return cur;
  }

  if (isActionCrisisLocked(state)) {
    return state;
  }

  let current: GameState = {
    ...state,
    routeHeat: state.routeHeat || {},
    thirst: state.thirst || {},
    stashHouses: state.stashHouses || {},
    wholesaleListings: state.wholesaleListings || [],
    cartelPolicy: state.cartelPolicy || 'balanced',
    precursors: safeNonNegInt(state.precursors),
    assets: state.assets || [],
    activeTrial: state.activeTrial ?? null,
    gang: normalizeGangState(state.gang),
    rivals:
      Array.isArray(state.rivals) &&
      (state.rivals.length > 0 ||
        (state.warfare?.eliminatedCount ?? 0) > 0 ||
        (state.syndicateWorld?.fallenSyndicates?.length ?? 0) > 0)
        ? state.rivals
        : createInitialRivals(state.difficulty || 'medium'),
    council: state.council || createInitialCouncil(),
  };

  let pendingArrival: PendingArrival | null = null;
  let pendingCustomsIntercept: PendingCustomsIntercept | null = null;

  if (targetCityId && targetCityId !== current.cityId) {
    const dep = prepareTravelDeparture(
      current,
      state,
      targetCityId,
      withCustomsBribe,
      actorId,
      skipTravelCost
    );
    if (dep.aborted) return dep.state;
    current = dep.state;
    pendingArrival = dep.pendingArrival;
    pendingCustomsIntercept = dep.pendingCustomsIntercept;
  }

  for (let i = 0; i < safeDays; i++) {
    const dayCashStart = getTotalLiquidAndBank(current);
    const dayNetWorthStart = Math.round(calculateNetWorth(current, actorId));
    const dayDebtStart = Math.round(safeNonNeg(current.debt));
    const dayHeatStart = roundTo(safeNonNeg(current.heat), 1);
    const daySuspStart = roundTo(safeNonNeg(current.suspicion), 1);
    const dayLoyaltyStart = Math.round(current.gang.loyalty);
    const dayRpStart = Math.round(current.reputation?.rp ?? 0);

    const prevUltId = current.warfare?.pendingUltimatum?.id ?? null;
    const prevPetId = current.syndicateWorld?.pendingPetition?.id ?? null;
    const prevPeaceId = current.warfare?.pendingPeaceOffer?.id ?? null;
    const prevCtaId = current.warfare?.pendingCallToArms?.id ?? null;

    current = {
      ...current,
      day: current.day + 1,
      launderedToday: 0,
      bankDepositedToday: 0,
      bankWithdrawnToday: 0,
      offshoreWithdrawnToday: 0,
      streetBoughtToday: {},
      hustledToday: false,
    };

    const diff = getDifficultyConfig(current.difficulty);
    const isInTransitToday = (pendingArrival !== null && i < safeDays - 1) || isExternalTransitOrCustody;
    const arrivedNewCity = Boolean(
      pendingArrival && i === safeDays - 1 && pendingArrival.cityId !== current.cityId
    );
    if (pendingArrival && i === safeDays - 1) {
      current = {
        ...current,
        cityId: pendingArrival.cityId,
        // Clear departure city live prices before arrival-day Stash/Bulk ticks so departure prices never leak to destination city
        ...(arrivedNewCity ? { prices: {} } : {}),
      };
    }
    if (pendingArrival && i === safeDays - 1 && !pendingCustomsIntercept) {
      current = applyCityArrival(current, pendingArrival, actorId);
      pendingArrival = null;
    }

    const heatOpsNorm = normalizeHeatOpsState(current.heatOps);
    const layingLowToday = heatOpsNorm.layingLowDaysLeft > 0;
    const hideoutUpkeep = layingLowToday ? getGoDarkDailyUpkeep(current, actorId) : 0;

    const frontIdx = clamp(safeNonNegInt(current.frontLevel), 0, FRONT_UPGRADES.length - 1);
    const cargoIdx = clamp(safeNonNegInt(current.cargoLevel), 0, CARGO_UPGRADES.length - 1);
    const front = FRONT_UPGRADES[frontIdx];
    const cargo = CARGO_UPGRADES[cargoIdx];

    const coreUpkeep = applyDebtAndCoreUpkeep(current, front, cargo.dailyUpkeep, diff, hideoutUpkeep);
    current = coreUpkeep.state;

    const assetsStage = applyAssetsTickStage(current, layingLowToday, actorId);
    current = assetsStage.state;

    const ecoStage = applyLivingEconomyStage(current, actorId, generateMarketMakers, layingLowToday);
    current = ecoStage.state;
    const { ecoRes, unpaidEcoUpkeep } = ecoStage;

    const bankTick = processDailyBankTick(current);
    current = { ...current, bank: bankTick.nextBank, prngState: bankTick.nextPrng };
    for (const l of bankTick.logs) {
      current = appendLog(current, l.type, l.ar, l.en);
    }
    for (const ble of bankTick.ledgerEntries) {
      current = recordLedger(current, ble);
    }

    const bankCreditTick = processDailyBankCreditTick(current, actorId);
    current = bankCreditTick.nextState;

    const playerLendingTick = processDailyPlayerLendingTick(current, actorId);
    current = playerLendingTick.nextState;

    current = processDailyUnderworldBorrowingTick(current, actorId);

    let collectorCashSeized = 0;
    let collectorHeatGain = 0;
    const collRes = processDebtCollectorTick(current);
    if (collRes.triggered) {
      collectorCashSeized = Math.max(
        0,
        getTotalLiquidAndBank(current) - getTotalLiquidAndBank(collRes.nextState)
      );
      collectorHeatGain = Math.max(
        0,
        roundTo(safeNonNeg(collRes.nextState.heat) - safeNonNeg(current.heat), 1)
      );
      current = appendLog(collRes.nextState, 'danger', collRes.logAr, collRes.logEn);
    }

    if (generateMarketMakers) {
      const evSeed = (current.prngState ^ Math.imul(current.day, 0x9e3779b9)) >>> 0;
      const evTick = processGlobalMapEventsTick(current.mapEvents, current.day, evSeed);
      current = { ...current, mapEvents: evTick.nextEvents };
      for (const l of evTick.logs) {
        current = appendLog(current, l.type, l.ar, l.en);
      }
    } else {
      current = { ...current, mapEvents: normalizeMapEvents(current.mapEvents) };
    }

    const netWorth = calculateNetWorth(current, actorId);
    const heatFloor = getPlayerHeatFloor(current, actorId);
    const preCoolHeat = safeNonNeg(current.heat);

    const activeCityTraits = isInTransitToday ? undefined : CITY_MAP[current.cityId]?.traits;
    const cityCoolBonus = activeCityTraits?.heatDecayBonus ?? 0;
    const suspDecayMult = activeCityTraits?.suspicionDecayMult ?? 1.0;
    const lawyerCool = current.gang.hasLawyer ? HEAT_OPS_CONFIG.lawyerCoolBonus : 0;
    const godfatherCool =
      current.council.godfatherId === actorId ? HEAT_OPS_CONFIG.godfatherCoolBonus : 0;
    const goDarkCool = layingLowToday ? getEffectiveGoDarkDailyCool(current) : 0;
    const bonusCool = front.heatDecayBonus + lawyerCool + godfatherCool + cityCoolBonus + goDarkCool;
    const heatDecay = roundTo(HEAT_OPS_CONFIG.baseDailyCool + bonusCool * diff.heatCoolMult, 1);
    const rawCooledHeat = roundTo(preCoolHeat - heatDecay, 1);
    const clampedByHeatFloor = heatFloor > 0 && rawCooledHeat < heatFloor;
    // If player laundered under Skim today and switched to Legit before End Day, enforce Skim suspicion/decay
    const frontModeMod = getFrontModeModifiers(
      current.frontSkimUsedToday ? { ...current, frontMode: 'skim' } : current
    );
    const suspDecayTotal =
      (DAY_ADVANCER_CONSTANTS.baseSuspicionDailyDecay + (front.suspicionDecayBonus ?? 0)) *
      suspDecayMult *
      frontModeMod.suspicionDecayMult;
    const nextSuspAfterMode = clamp(
      roundTo(safeNonNeg(current.suspicion) + frontModeMod.dailySuspicionAdd - suspDecayTotal, 1),
      0,
      100
    );

    current = {
      ...current,
      heat: Math.max(heatFloor, rawCooledHeat),
      suspicion: nextSuspAfterMode,
      routeHeat: decayRouteHeat(current.routeHeat, 1, current.gang.hasDriver ? 1 : 0),
    };

    // Gang 4.0 Real Morale Desertion & Snitch Leak when Loyalty collapses (<25% / <15%)
    const moraleGang = normalizeGangState(current.gang);
    if (!current.spectatorMode && moraleGang.loyalty < 25 && (moraleGang.enforcers > 0 || moraleGang.runners > 0)) {
      const rDes = nextRand(current.prngState);
      current = { ...current, prngState: rDes.nextState };
      const desertChance = moraleGang.loyalty < 15 ? 0.65 : 0.35;
      if (rDes.value < desertChance) {
        let nextDesGang = moraleGang;
        let desertedLabelAr = '';
        let desertedLabelEn = '';
        if (moraleGang.enforcers > 0) {
          const cu = { ...moraleGang.combatUnits };
          const rankPick = (['soldiers', 'sicarios', 'militia', 'specops'] as const).find((k) => cu[k] > 0);
          if (rankPick) {
            cu[rankPick] -= 1;
            nextDesGang = normalizeGangState({ ...moraleGang, combatUnits: cu });
            desertedLabelAr = 'مقاتل';
            desertedLabelEn = 'fighter';
          }
        } else if (moraleGang.runners > 0) {
          const ru = { ...moraleGang.runnerUnits };
          const rankPick = (['mules', 'couriers', 'lieutenants', 'capos'] as const).find((k) => ru[k] > 0);
          if (rankPick) {
            ru[rankPick] -= 1;
            nextDesGang = normalizeGangState({ ...moraleGang, runnerUnits: ru });
            desertedLabelAr = 'موزّع';
            desertedLabelEn = 'dealer';
          }
        }
        if (desertedLabelEn) {
          const nextAssetsDes = clampAssetGarrisons(current.assets, nextDesGang.enforcers, nextDesGang.combatUnits);
          const leakedToCops = moraleGang.loyalty < 15;
          current = {
            ...current,
            gang: nextDesGang,
            assets: nextAssetsDes,
            heat: leakedToCops ? clamp(roundTo(safeNonNeg(current.heat) + 4, 1), 0, 100) : current.heat,
          };
          if (leakedToCops) {
            current = addWantedPoints(current, 25, {
              identifyOnAdd: false,
              frontCoverApplies: true,
              actorId,
              agency: 'local_pd',
            });
          }
          current = appendLog(
            current,
            'danger',
            `انشقاق في العصابة! هرب 1 ${desertedLabelAr} بسبب انهيار الولاء (${moraleGang.loyalty}%)${leakedToCops ? ' وسرّب معلومات للشرطة (+4% Heat، +25 WP)!' : '!'}`,
            `CREW DESERTION! 1 ${desertedLabelEn} abandoned your syndicate due to low Loyalty (${moraleGang.loyalty}%)${leakedToCops ? ' & tipped off Local PD (+4% Heat, +25 WP)!' : '!'}`
          );
        }
      }
    }

    const durCfg = DURATION_CONFIGS[current.durationMode || '90d'];
    current = processDailyWantedTick(current, {
      layingLow: layingLowToday,
      pacingMult: durCfg?.pacingMult ?? 1.0,
    });
    const preBulkSeq = current.ledger?.seq ?? 0;
    current = processDailyGlobalBulkTick(current, actorId, layingLowToday);
    let bulkAutoSalesTotal = 0;
    let bulkAutoRefundsTotal = 0;
    let bulkHeatTotal = 0;
    for (const le of current.ledger?.entries || []) {
      const seqNum = Number(le.id.split('-').pop()) || 0;
      if (seqNum <= preBulkSeq) break;
      if (typeof le.cashDelta === 'number' && le.cashDelta > 0) {
        if (le.kind === 'bulk_buy_order_refund' || le.kind === 'bulk_container_buy') {
          bulkAutoRefundsTotal += le.cashDelta;
        } else if (le.kind === 'bulk_contract_sell' || le.kind === 'bulk_cancel_salvage') {
          bulkAutoSalesTotal += le.cashDelta;
        }
      }
      if (typeof le.heatDelta === 'number' && le.heatDelta > 0) {
        bulkHeatTotal = roundTo(bulkHeatTotal + le.heatDelta, 1);
      }
    }
    current = refreshBulkTenders(current, false);

    const pvRes = applyPowerVacuumExtortionStage(current, netWorth, layingLowToday, isInTransitToday);
    current = pvRes.state;
    const powerVacuumExtorted = pvRes.powerVacuumExtorted;

    const polRes = applyWorldPoliticsStage(current, actorId, generateMarketMakers, isInTransitToday);
    current = {
      ...polRes.state,
      squeezeUsedCitiesToday: {},
      frontSkimUsedToday: false,
    };

    const totalUnpaidUpkeep = coreUpkeep.unpaidCoreUpkeep + unpaidEcoUpkeep;
    const dayBankYield = bankTick.bankYieldEarned;
    current = emitDailyPnlLedger(current, {
      frontPassiveIncome: Math.round(front.passiveIncome * getFrontModeModifiers(current).passiveIncomeMult),
      godfatherTributeDelta: polRes.godfatherTributeDelta,
      vassalTributeDelta: polRes.vassalTributeDelta,
      monopolySkimDelta: polRes.monopolySkimDelta,
      councilDirtyCashDelta: polRes.councilDirtyCashDelta,
      dripRevenueTotal: ecoRes.dripRevenueTotal,
      peakDumpRevenueTotal: ecoRes.peakDumpRevenueTotal,
      dripProfitTotal: ecoRes.dripProfitTotal,
      wholesaleRevenueTotal: ecoRes.wholesaleRevenueTotal,
      wholesaleExpiryLiquidationTotal: ecoRes.wholesaleExpiryLiquidationTotal,
      stashUpkeepTotal: ecoRes.stashUpkeepTotal,
      wholesaleCarryFeesTotal: ecoRes.wholesaleCarryFeesTotal,
      dayBankYield,
      dayDebtInterest: coreUpkeep.dayDebtInterest,
      scaledFrontCargoUpkeep: coreUpkeep.scaledFrontCargoUpkeep,
      scaledGangWages: coreUpkeep.scaledGangWages,
      hideoutUpkeep,
      totalUpkeep: coreUpkeep.totalUpkeep,
      actualCoreUpkeepPaid: coreUpkeep.actualCoreUpkeepPaid,
      unpaidCoreUpkeep: coreUpkeep.unpaidCoreUpkeep,
      unpaidEcoUpkeep,
      dayAssetOpEx: assetsStage.dayAssetOpEx,
      dayAssetInputs: assetsStage.dayAssetInputs,
    });

    let taxAuditActualFine = 0;
    let taxAuditHeatGain = 0;
    let daySnapshotCommitted = false;
    const commitDaySnapshot = (extraFlags: string[] = []) => {
      if (daySnapshotCommitted) return;
      daySnapshotCommitted = true;
      const dayCashEnd = getTotalLiquidAndBank(current);
      const dayNetWorthEnd = Math.round(calculateNetWorth(current, actorId));
      const dayHeatEnd = roundTo(safeNonNeg(current.heat), 1);
      const daySuspEnd = roundTo(safeNonNeg(current.suspicion), 1);
      const dayLoyaltyEnd = Math.round(current.gang.loyalty);
      const dayRpEnd = Math.round(current.reputation?.rp ?? 0);
      const dayDebtEnd = Math.round(safeNonNeg(current.debt));

      const flags: string[] = [...extraFlags];
      if (totalUnpaidUpkeep > 0) flags.push('unpaid_upkeep');
      if (bankTick.bondDefaultLoss > 0) flags.push('bond_default');
      if (collectorCashSeized > 0 || collRes.triggered) flags.push('debt_collector');
      if (assetsStage.dayAssetMutinyOrRaid) flags.push('site_incident');
      if (taxAuditActualFine > 0 || taxAuditHeatGain > 0) flags.push('tax_audit');
      if (powerVacuumExtorted > 0) flags.push('power_vacuum');
      if (current.activeRaid) flags.push('raid');
      if (current.activeMafiaAmbush) flags.push('mafia_ambush');

      const cashFactors = buildDailyCashFactors({
        frontPassive: Math.round(front.passiveIncome * getFrontModeModifiers(current).passiveIncomeMult),
        councilTribute: polRes.godfatherTributeDelta,
        vassalTribute: polRes.vassalTributeDelta,
        monopolySkim: polRes.monopolySkimDelta,
        dripRevenue: ecoRes.dripRevenueTotal,
        peakDumpRevenue: ecoRes.peakDumpRevenueTotal,
        wholesaleRevenue: ecoRes.wholesaleRevenueTotal,
        wholesaleExpiryLiq: ecoRes.wholesaleExpiryLiquidationTotal,
        bulkAutoSales: bulkAutoSalesTotal,
        bulkAutoRefunds: bulkAutoRefundsTotal,
        bankYield: dayBankYield,
        playerLoanRepaid: playerLendingTick.repaidCashTotal,
        playerLoanRepaidByDest: playerLendingTick.repaidByDest,
        bankCreditAutoDebit: bankCreditTick.autoDebitedCash,
        bondDefaultLoss: bankTick.bondDefaultLoss,
        frontCargoUpkeep: coreUpkeep.scaledFrontCargoUpkeep,
        gangWages: coreUpkeep.scaledGangWages,
        hideoutUpkeep,
        actualCoreUpkeepPaid: coreUpkeep.actualCoreUpkeepPaid,
        assetOpExAndInputs: assetsStage.dayAssetOpEx + assetsStage.dayAssetInputs,
        stashUpkeep: ecoRes.stashUpkeepTotal,
        wholesaleCarryFees: ecoRes.wholesaleCarryFeesTotal,
        actualEcoUpkeepPaid: Math.max(
          0,
          ecoRes.stashUpkeepTotal + ecoRes.wholesaleCarryFeesTotal - unpaidEcoUpkeep
        ),
        unpaidUpkeepShortfall: totalUnpaidUpkeep,
        collectorCashSeized,
        taxAuditActualFine,
        powerVacuumExtorted,
        warIndemnityReceived: polRes.warIndemnityReceived,
        warBlockadeDrain: polRes.warBlockadeDrain,
      });

      // QA-05 / BL-17 / BL-18 / BL-21 Fix:
      // 1) Scale all bonus cooling factors by diff.heatCoolMult so Journal matches actual Heat delta
      // 2) Suppress phantom cooling lines when Heat was already at 0% (or at floor) before cooling
      // 3) Include Cartel Bulk fill heat (bulkHeatTotal)
      const hadHeatToCool = preCoolHeat > heatFloor;
      const effBaseCool = hadHeatToCool ? HEAT_OPS_CONFIG.baseDailyCool : 0;
      const effFrontCool = hadHeatToCool ? roundTo(front.heatDecayBonus * diff.heatCoolMult, 1) : 0;
      const effLawyerCool = hadHeatToCool ? roundTo(lawyerCool * diff.heatCoolMult, 1) : 0;
      const effGodfatherCool = hadHeatToCool ? roundTo(godfatherCool * diff.heatCoolMult, 1) : 0;
      const effGoDarkCool = hadHeatToCool ? roundTo(goDarkCool * diff.heatCoolMult, 1) : 0;
      const effCityCool = hadHeatToCool ? roundTo(cityCoolBonus * diff.heatCoolMult, 1) : 0;
      const heatFactors = buildDailyHeatFactors({
        assetHeat: assetsStage.dayAssetHeat,
        ecoHeat: ecoRes.heatDelta,
        bulkHeat: bulkHeatTotal,
        collectorHeat: collectorHeatGain,
        councilHeat: polRes.councilHeatDelta,
        auditHeat: taxAuditHeatGain,
        baseCool: effBaseCool,
        frontCool: effFrontCool,
        lawyerCool: effLawyerCool,
        godfatherCool: effGodfatherCool,
        goDarkCool: effGoDarkCool,
        cityCool: effCityCool,
        heatFloor,
        clampedByFloor: clampedByHeatFloor,
      });

      current = recordDailySnapshot(current, {
        day: current.day,
        cityId: current.cityId,
        ...(layingLowToday ? { layingLow: true } : {}),
        ...(isInTransitToday ? { inTransit: true } : {}),
        dirtyCash: Math.round(safeNonNeg(current.dirtyCash)),
        cleanCash: Math.round(safeNonNeg(current.cleanCash)),
        bankTotal: getBankTotal(current),
        debt: dayDebtEnd,
        netWorth: dayNetWorthEnd,
        heat: dayHeatEnd,
        suspicion: daySuspEnd,
        loyalty: dayLoyaltyEnd,
        rp: dayRpEnd,
        cashStart: dayCashStart,
        cashEnd: dayCashEnd,
        cashDelta: dayCashEnd - dayCashStart,
        netWorthStart: dayNetWorthStart,
        netWorthDelta: dayNetWorthEnd - dayNetWorthStart,
        debtDelta: dayDebtEnd - dayDebtStart,
        heatStart: dayHeatStart,
        heatDelta: roundTo(dayHeatEnd - dayHeatStart, 1),
        suspicionDelta: roundTo(daySuspEnd - daySuspStart, 1),
        loyaltyDelta: dayLoyaltyEnd - dayLoyaltyStart,
        rpDelta: dayRpEnd - dayRpStart,
        cashFactors,
        heatFactors,
        ...(flags.length > 0 ? { riskFlags: Array.from(new Set(flags)) } : {}),
      });
    };

    if (current.gameOver) {
      commitDaySnapshot();
      break;
    }

    const worldMarketCtx = buildWorldMarketContext(current, current.cityId);
    const pRes = generateCityPrices(
      current.cityId,
      current.saturation,
      arrivedNewCity ? null : current.prices,
      current.prngState,
      current.difficulty,
      false,
      current.thirst,
      current.mapEvents,
      current.gang,
      current.reputation?.rank ?? 1,
      worldMarketCtx
    );
    current = { ...current, prices: pRes.prices, prngState: pRes.nextPrng };
    // Reconcile reputation rank BEFORE evaluating victory / maxDays so final-day promotions count!
    current = reconcileReputationRank(current, actorId);

    if (
      current.gameMode !== 'domination' &&
      current.victoryGoal &&
      current.victoryGoal !== 'open'
    ) {
      const goalStatus = evaluateVictoryGoalStatus(current, actorId);
      if (goalStatus.won || goalStatus.lost) {
        current = {
          ...current,
          gameOver: true,
          victory: goalStatus.won,
          endReasonAr: goalStatus.reasonAr,
          endReasonEn: goalStatus.reasonEn,
        };
        commitDaySnapshot();
        break;
      }
    }

    if (current.maxDays !== null && current.day >= current.maxDays) {
      if (pendingArrival) {
        current = appendLog(
          current,
          'info',
          `وصلت إلى ${pendingArrival.nameAr}${pendingArrival.bribed ? ' (بعد رشوة الجمارك)' : ''}.`,
          `Arrived in ${pendingArrival.nameEn}${pendingArrival.bribed ? ' (customs bribed)' : ''}.`
        );
        pendingArrival = null;
      }
      const chosenGoal = current.victoryGoal || 'open';
      if (current.gameMode === 'domination') {
        const survivingDons = Object.keys(current.syndicateWorld?.dons || {}).length;
        const wonDomination = survivingDons === 0;
        current = {
          ...current,
          gameOver: true,
          victory: wonDomination,
          endReasonAr: wonDomination
            ? `نصر ساحق في حرب الكارتيلات! قضيت على كل الدونات المنافسين خلال ${current.maxDays} يومًا.`
            : `انتهت مدة حرب الكارتيلات (${current.maxDays} يوم) وما زال ${survivingDons} دون منافس على قيد الحياة (لم يكتمل شرط Last Don Standing).`,
          endReasonEn: wonDomination
            ? `Cartel War Victory! You eliminated every rival Don within ${current.maxDays} days.`
            : `Cartel War clock expired (${current.maxDays}d) with ${survivingDons} rival Don(s) still standing — Last Don Standing objective unmet.`,
        };
      } else if (chosenGoal !== 'open') {
        const finalEval = evaluateVictoryGoalStatus(current, actorId);
        current = {
          ...current,
          gameOver: true,
          victory: finalEval.won,
          endReasonAr: finalEval.won
            ? finalEval.reasonAr
            : `انتهت مدة الجولة (${current.maxDays} يوم) قبل إتمام هدف الفوز المختار (${finalEval.labelAr}).`,
          endReasonEn: finalEval.won
            ? finalEval.reasonEn
            : `Time expired (${current.maxDays}d) before completing your chosen Victory Goal (${finalEval.labelEn}).`,
        };
      } else {
        current = {
          ...current,
          gameOver: true,
          victory: true,
          endReasonAr: `أنهيت مدة الجولة (${current.maxDays} يوم) بنجاح!`,
          endReasonEn: `You completed the ${current.maxDays}-day run!`,
        };
      }
      commitDaySnapshot();
      break;
    }

    if (pendingCustomsIntercept && i === safeDays - 1) {
      const ci = pendingCustomsIntercept;
      pendingCustomsIntercept = null;
      pendingArrival = null;
      // Gang 4.0 Realism: Border biometrics flag & BURN your Fake Passport on customs interception!
      const burnedPassport = Boolean(current.gang?.hasFakePassport);
      const gangAfterBorder = burnedPassport
        ? normalizeGangState({ ...current.gang, hasFakePassport: false })
        : current.gang;
      const stateAfterBorder: GameState = { ...current, gang: gangAfterBorder };
      const interceptRaid = createRaidEncounter(
        stateAfterBorder,
        ci.agency,
        `كمين جمارك مشدد أثناء العبور إلى ${ci.targetNameAr}${burnedPassport ? ' (احترق جوازك المزوّر!)' : ''}!`,
        `Heavy customs interception crossing into ${ci.targetNameEn}${burnedPassport ? ' (Fake Passport BURNED!)' : ''}!`,
        actorId
      );
      current = appendLog(
        { ...stateAfterBorder, activeRaid: interceptRaid },
        'danger',
        burnedPassport
          ? `إنذار أحمر في جمارك ${ci.targetNameAr}! كشف الفحص البيومتري جوازك المزوّر واحترق بالكامل!`
          : `إنذار أحمر! تم إيقافك في جمارك ${ci.targetNameAr}.`,
        burnedPassport
          ? `RED ALERT at ${ci.targetNameEn} customs! Biometrics flagged & BURNED your Fake Passport!`
          : `RED ALERT! Intercepted at ${ci.targetNameEn} customs.`
      );
      commitDaySnapshot(['raid']);
      break;
    }

    if (layingLowToday) {
      const remLayLow = Math.max(0, heatOpsNorm.layingLowDaysLeft - 1);
      current = {
        ...current,
        heatOps: {
          ...heatOpsNorm,
          layingLowDaysLeft: remLayLow,
          goDarkImmediateDropped: remLayLow === 0 ? 0 : heatOpsNorm.goDarkImmediateDropped,
        },
      };
      if (remLayLow === 0) {
        current = appendLog(
          current,
          'success',
          `انتهت فترة الاختفاء في المخبأ السري! عدت للشارع بحرارة ${Math.round(current.heat)}%.`,
          `Safe House Lay-Low completed! Back on the streets at ${Math.round(current.heat)}% Heat.`
        );
      }
    }

    if (pendingArrival !== null) {
      commitDaySnapshot();
      continue;
    }

    if (current.activeMafiaAmbush) {
      commitDaySnapshot(['mafia_ambush']);
      break;
    }

    if (current.council.electionPending) {
      commitDaySnapshot();
      break;
    }

    const auditRes = resolveTaxAuditStage(current, diff, actorId);
    current = auditRes.state;
    taxAuditActualFine = auditRes.taxAuditActualFine;
    taxAuditHeatGain = auditRes.taxAuditHeatGain;
    if (auditRes.triggered) {
      commitDaySnapshot(['tax_audit']);
      break;
    }

    const raidRes = resolveNightlyRaidStage(
      current,
      preCoolHeat,
      isInTransitToday,
      layingLowToday,
      diff,
      actorId
    );
    current = raidRes.state;
    if (raidRes.triggered) {
      commitDaySnapshot(['raid']);
      break;
    }

    current = reconcileReputationRank(current, actorId);
    current = checkBankruptcy(current, actorId);
    commitDaySnapshot();
    if (current.gameOver) {
      break;
    }
    const newUltId = current.warfare?.pendingUltimatum?.id ?? null;
    const newPetId = current.syndicateWorld?.pendingPetition?.id ?? null;
    const newPeaceId = current.warfare?.pendingPeaceOffer?.id ?? null;
    const newCtaId = current.warfare?.pendingCallToArms?.id ?? null;
    if (
      (newUltId && newUltId !== prevUltId) ||
      (newPetId && newPetId !== prevPetId) ||
      (newPeaceId && newPeaceId !== prevPeaceId) ||
      (newCtaId && newCtaId !== prevCtaId)
    ) {
      break;
    }
  }

  if (!current.gameOver) {
    current = reconcileReputationRank(current, actorId);
    current = checkBankruptcy(current, actorId);
  }

  return current;
}

import { ASSET_BLUEPRINT_MAP } from '../data/assets';
import { CITY_MAP } from '../data/cities';
import { COMMODITY_MAP } from '../data/commodities';
import { getModeConfig } from '../data/modes';
import { computeElasticProgressiveValue } from './elasticEconomics';
import { SPONSORSHIP_CONFIG } from '../data/syndicates';
import { deductCombatUnits, normalizeGangState } from '../data/upgrades';
import { clampAssetGarrisons, getAvailableEnforcers } from './assets';
import { computeCombatDeployment, getActiveFirepower } from './combat';
import { isActorCouncilSanctioned, isPaxMafiosaActive } from './councilDecrees';
import { adjustCityThirst, getStashUsedWeight } from './economy';
import { getSafeItemWeight } from './economyCore';
import { isLayingLow } from './heatOps';
import { recordLedger } from './ledger';
import { applyMedicCasualtyReduction, getEffectiveJamCutoff } from './localForce';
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
import { syncRivalsToSyndicateWorld } from './rivalSync';
import { isCommissionGraceActive, normalizeSyndicateWorldState } from './syndicates';
import {
  AssassinationMode,
  CartelWar,
  CartelWarfareState,
  CasusBelliRecord,
  City,
  FacilityRaidMode,
  GameState,
  NonAggressionPact,
  ProductionAsset,
  RivalUltimatum,
  SyndicateActor,
  UltimatumDemandKind,
  UltimatumResponseChoice,
} from './types';
import { normalizeUnderworldRepState, shiftUnderworldRep } from './underworld';
import { addWantedPoints } from './wanted';
import {
  DIPLOMACY_CONFIG,
  applyDiplomaticRippleOnHostility,
  areBloodAllies,
  getActorAllies,
  getAssassinationCost,
} from './warfareDiplomacy';
import {
  WARFARE_CONFIG,
  WARFARE_CONSTANTS,
  appendWarLog,
  applyKineticAmmoWear,
  applyWarfareUnderworldStanding,
  archiveResolvedWar,
  canRaidFacilityLocally,
  eliminateSyndicateDon,
  evaluateRivalWarResponse,
  getActiveWarBetween,
  getWarExhaustionCombatMult,
  getWarMomentumStatus,
  getWarReparationsAmount,
  getWarTruceCost,
  hasValidCasusBelli,
  isAtWar,
  normalizeWarfareState,
  recordWarClash,
  spendWarFunds,
} from './warfareCore';

/** Pure helper: loots stored facility goods into Pocket -> Local Stash -> 40% Fence Cash. */
function lootFacilityStorage(
  state: GameState,
  targetAsset: ProductionAsset,
  mode: FacilityRaidMode
): {
  nextInventory: GameState['inventory'];
  nextStashHouses: NonNullable<GameState['stashHouses']>;
  rawLoot: number;
  lootedUnits: number;
  fencedCash: number;
} {
  const c = WARFARE_CONSTANTS;
  const nextInventory = { ...state.inventory };
  let nextStashHouses = state.stashHouses ? { ...state.stashHouses } : {};
  const storedQty = safeNonNegInt(targetAsset.storedQty);
  const lootFrac = mode === 'loot_burn' ? c.lootFracBurn : c.lootFracSmash;
  const rawLoot = Math.min(storedQty, Math.max(storedQty > 0 ? 1 : 0, Math.round(storedQty * lootFrac)));
  const com = COMMODITY_MAP[targetAsset.commodityId];
  let lootedUnits = 0;
  let fencedCash = 0;

  if (rawLoot > 0 && com) {
    const unitWeight = getSafeItemWeight(com.weight);
    const assetPurity = safeNonNeg(targetAsset.storedPurity, 1) || 1;
    let remainingLoot = rawLoot;

    if (state.cityId === targetAsset.cityId) {
      const freeW = Math.max(0, getCargoCapacity(state) - getCargoUsed(nextInventory));
      const fitPocket = Math.min(remainingLoot, Math.floor(freeW / unitWeight));
      if (fitPocket > 0) {
        const prev = nextInventory[com.id];
        const prevQty = safeNonNegInt(prev?.qty);
        const nextQty = prevQty + fitPocket;
        const prevAvg = safeNonNeg(prev?.avgCost);
        const prevPur = safeNonNeg(prev?.purity, 1) || 1;
        nextInventory[com.id] = {
          qty: nextQty,
          avgCost: Math.max(1, Math.round((prevQty * prevAvg) / nextQty)),
          purity: Number(((prevQty * prevPur + fitPocket * assetPurity) / nextQty).toFixed(3)),
        };
        lootedUnits += fitPocket;
        remainingLoot -= fitPocket;
      }
    }

    const localHouse = nextStashHouses[targetAsset.cityId];
    if (remainingLoot > 0 && localHouse) {
      const freeStW = Math.max(0, safeNonNeg(localHouse.capacity) - getStashUsedWeight(localHouse));
      const fitStash = Math.min(remainingLoot, Math.floor(freeStW / unitWeight));
      if (fitStash > 0) {
        const prevSt = localHouse.items[com.id] || {
          qty: 0,
          avgCost: 1,
          purity: assetPurity,
          dripEnabled: false,
        };
        const prevQty = safeNonNegInt(prevSt.qty);
        const nextQty = prevQty + fitStash;
        const prevPur = safeNonNeg(prevSt.purity, 1) || 1;
        nextStashHouses = {
          ...nextStashHouses,
          [targetAsset.cityId]: {
            ...localHouse,
            items: {
              ...localHouse.items,
              [com.id]: {
                ...prevSt,
                qty: nextQty,
                purity: Number(((prevQty * prevPur + fitStash * assetPurity) / nextQty).toFixed(3)),
              },
            },
          },
        };
        lootedUnits += fitStash;
        remainingLoot -= fitStash;
      }
    }

    if (remainingLoot > 0) {
      fencedCash = Math.round(remainingLoot * com.basePrice * WARFARE_CONFIG.overflowFenceRate);
    }
  }

  return { nextInventory, nextStashHouses, rawLoot, lootedUnits, fencedCash };
}

/** Pure helper: resolves rival Don's rational response (Vendetta / Asymmetric / Concede & Retreat). */
function resolveRivalRaidResponse(params: {
  state: GameState;
  wf: CartelWarfareState;
  targetDon: SyndicateActor;
  targetAsset: ProductionAsset;
  city: City | undefined;
  actorId: string;
  targetRivalId: string;
  nextDonFp: number;
  nextDonCash: number;
  effectiveAttackFp: number;
  playerCasualties: number;
  victory: boolean;
  burnedSite: boolean;
  lootCashValue: number;
  marketControlIn: GameState['marketControl'];
}): {
  nextWars: CartelWar[];
  nextDonCash: number;
  concedeCash: number;
  responseHeatExtra: number;
  nextMarketControl: GameState['marketControl'];
  responseAr: string;
  responseEn: string;
} {
  const c = WARFARE_CONSTANTS;
  const { state, wf, targetDon, targetAsset, city, actorId, targetRivalId, victory } = params;
  const response = evaluateRivalWarResponse(
    { firepower: params.nextDonFp, archetype: targetDon.archetype },
    params.effectiveAttackFp
  );
  let nextWars = [...wf.activeWars];
  let nextDonCash = params.nextDonCash;
  let concedeCash = 0;
  let responseHeatExtra = 0;
  let nextMarketControl = params.marketControlIn;
  let responseAr = '';
  let responseEn = '';

  const bpName = ASSET_BLUEPRINT_MAP[targetAsset.typeId];
  const clashSummaryAr = victory
    ? params.burnedSite
      ? `أحرقت منشأة ${targetDon.nameAr} (${bpName?.nameAr || targetAsset.typeId} في ${city?.nameAr || targetAsset.cityId})`
      : `نهبت منشأة ${targetDon.nameAr} في ${city?.nameAr || targetAsset.cityId}`
    : `صدّت حامية ${targetDon.nameAr} غارتك في ${city?.nameAr || targetAsset.cityId}`;
  const clashSummaryEn = victory
    ? params.burnedSite
      ? `Burned ${targetDon.nameEn}'s ${bpName?.nameEn || targetAsset.typeId} in ${city?.nameEn || targetAsset.cityId}`
      : `Raided ${targetDon.nameEn}'s site in ${city?.nameEn || targetAsset.cityId}`
    : `${targetDon.nameEn}'s garrison repelled your raid in ${city?.nameEn || targetAsset.cityId}`;

  const alreadyAtWar = isAtWar({ ...wf, activeWars: nextWars }, actorId, targetRivalId, state.day);

  if (response === 'vendetta') {
    if (!alreadyAtWar) {
      nextWars.push({
        id: `war-${actorId}-${targetRivalId}-${state.day}`,
        actorA: actorId,
        actorB: targetRivalId,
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
        recentEvents: [],
        lastStrikeDay: state.day,
      });
    }
    responseAr = `أعلن ${targetDon.nameAr} ثأرًا وحربًا مفتوحة ضدك لمدة ${WARFARE_CONFIG.warDurationDays} يومًا!`;
    responseEn = `${targetDon.nameEn} declared a ${WARFARE_CONFIG.warDurationDays}-day Blood Feud Vendetta against you!`;
  } else if (response === 'asymmetric') {
    responseHeatExtra = c.asymmetricHeatPenalty;
    responseAr = `ردّ ${targetDon.nameAr} بحرب غير متماثلة وسرّب تحركاتك للشرطة (+${c.asymmetricHeatPenalty}% Heat) بدلاً من المواجهة المباشرة.`;
    responseEn = `${targetDon.nameEn} avoided a frontal clash and leaked your raid to police (+${c.asymmetricHeatPenalty}% Heat).`;
  } else {
    concedeCash = Math.min(
      nextDonCash,
      c.concedeMaxCash,
      Math.max(c.concedeMinCash, Math.round(nextDonCash * c.concedeCashShare))
    );
    nextDonCash = Math.max(0, nextDonCash - concedeCash);
    nextMarketControl = applySabotageMarketShareHit(
      nextMarketControl,
      targetAsset.cityId,
      targetDon.specialtyCommodities,
      targetRivalId,
      actorId
    );
    responseAr = `تراجع ${targetDon.nameAr} لضعفه النسبي وتنازل عن نفوذه في ${city?.nameAr || targetAsset.cityId} ودفع $${formatUsd(concedeCash)} لتفادي الدمار الشامل!`;
    responseEn = `${targetDon.nameEn} conceded defeat in ${city?.nameEn || targetAsset.cityId}, surrendering local turf and paying $${formatUsd(concedeCash)} to cut losses!`;
  }

  if (alreadyAtWar || response === 'vendetta') {
    nextWars = recordWarClash(nextWars, {
      day: state.day,
      kind: params.burnedSite ? 'burn' : 'raid',
      attackerId: actorId,
      defenderId: targetRivalId,
      winnerId: victory ? actorId : targetRivalId,
      cityId: targetAsset.cityId,
      casualtiesAttacker: params.playerCasualties,
      casualtiesDefender: victory ? 2 : 1,
      cashLooted: victory ? params.lootCashValue : 0,
      siteBurned: params.burnedSite,
      summaryAr: clashSummaryAr,
      summaryEn: clashSummaryEn,
    });
  }

  return { nextWars, nextDonCash, concedeCash, responseHeatExtra, nextMarketControl, responseAr, responseEn };
}

/** Kinetic Facility Raid ('smash_grab' or 'loot_burn'). */
function hasActiveNap(
  wf: CartelWarfareState,
  actorA: string,
  actorB: string,
  day: number
): boolean {
  return (wf.nonAggressionPacts || []).some(
    (p) =>
      p.expiresDay >= day &&
      ((p.actorA === actorA && p.actorB === actorB) ||
        (p.actorA === actorB && p.actorB === actorA))
  );
}

export function raidRivalFacility(
  state: GameState,
  targetRivalId: string,
  facilityId: string,
  mode: FacilityRaidMode,
  actorId: string = 'player'
): GameState {
  if (mode !== 'smash_grab' && mode !== 'loot_burn') return state;
  if (isActionCrisisLocked(state) || isLayingLow(state)) return state;
  if (!getModeConfig(state.gameMode).allowKineticWarfare) return state;

  const wf = normalizeWarfareState(state.warfare);
  if (state.day < wf.raidCooldownUntil) return state;
  if (areBloodAllies(wf, actorId, targetRivalId)) return state;
  if (hasActiveNap(wf, actorId, targetRivalId, state.day)) return state;

  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const targetDon = world.dons[targetRivalId];
  if (!targetDon) return state;

  const assetIdx = targetDon.assets.findIndex((a) => a.id === facilityId && a.sealedDaysLeft <= 0);
  if (assetIdx === -1) return state;
  const targetAsset = targetDon.assets[assetIdx];
  if (!canRaidFacilityLocally(state, targetAsset.cityId)) return state;

  const c = WARFARE_CONSTANTS;
  const freeEnforcers = getAvailableEnforcers(state);
  if (freeEnforcers < c.raidMinFreeEnforcers) return state;

  const g = normalizeGangState(state.gang);
  const deployment = computeCombatDeployment(state);
  const basePlayerFp = deployment.totalFirepower;
  const rpgStock = g.arsenal.rpg_7;
  const rpgReadyCount =
    deployment.canUseHeavy && safeNonNeg(rpgStock?.condition) > getEffectiveJamCutoff(g)
      ? Math.min(safeNonNegInt(rpgStock?.qty), Math.floor(safeNonNeg(rpgStock?.ammo) / c.rpgAmmoPerShot))
      : 0;
  const hasRpg = rpgReadyCount > 0;

  const armedAfterAmmo = applyKineticAmmoWear(state.gang, deployment, {
    ammoFraction: c.raidAmmoShare,
    conditionWear: c.raidWeaponWear,
    extraRpgShot: mode === 'loot_burn' && hasRpg,
    extraRpgWear: c.rpgExtraWear,
  });

  const rpgBonusFp =
    mode === 'loot_burn' && hasRpg
      ? Math.min(
          Math.round(basePlayerFp * (WARFARE_CONFIG.rpgDemolitionBonusMult - 1)),
          rpgReadyCount * c.rpgBonusCapPerLauncher
        )
      : 0;
  const effectiveAttackFp = basePlayerFp + rpgBonusFp;
  const diff = getDifficultyConfig(state.difficulty);
  const siteDefenseFp = Math.max(
    c.siteDefMinFp,
    Math.round(
      (safeNonNegInt(targetAsset.garrison) * c.siteDefPerGuard +
        safeNonNegInt(targetAsset.tier, 1) * c.siteDefPerTier +
        safeNonNeg(targetDon.firepower) * c.siteDefDonFpShare) *
        diff.warAggressionMult
    )
  );

  const city = CITY_MAP[targetAsset.cityId];
  const policeMult = city?.policeMult ?? c.defaultCityPoliceMult;

  // Preserve exact deterministic PRNG seed mixing & draw order
  let rng = ((state.prngState ^ Math.imul(state.day + 31, 0x9e3779b9)) >>> 0) || 42;
  const rFight = nextRand(rng);
  rng = rFight.nextState;

  const winChance = clamp(
    (effectiveAttackFp / Math.max(1, effectiveAttackFp + siteDefenseFp)) * c.raidWinScale,
    c.raidWinMinChance,
    c.raidWinMaxChance
  );
  const victory = rFight.value < winChance;

  const sanctionedTarget = isActorCouncilSanctioned(state.council, targetRivalId, state.day);
  const hasJustCause =
    sanctionedTarget || hasValidCasusBelli(wf, actorId, targetRivalId, state.day);
  const brokePax = isPaxMafiosaActive(state.council, state.day) && !sanctionedTarget;
  const brokeGrace = isCommissionGraceActive(targetDon, state.day) && !hasJustCause;

  const nextGrievances = wf.grievances.map((gr) => ({ ...gr }));
  if (hasJustCause) {
    const idxG = nextGrievances.findIndex(
      (gr) => !gr.consumed && gr.expiresDay >= state.day && gr.victimId === actorId && gr.againstId === targetRivalId
    );
    if (idxG !== -1) nextGrievances[idxG].consumed = true;
  }

  const baseHeat = mode === 'loot_burn' ? c.raidBaseHeatBurn : c.raidBaseHeatSmash;
  const heatGain = Math.min(c.raidMaxHeatGain, roundTo(baseHeat * policeMult * diff.heatGainMult, 1));
  const wpGain = Math.round(
    (mode === 'loot_burn' ? c.raidBaseWpBurn : c.raidBaseWpSmash) * policeMult * diff.wantedGainMult
  );

  let nextDirtyCash = safeNonNeg(state.dirtyCash);
  let nextInventory = { ...state.inventory };
  let nextStashHouses = state.stashHouses ? { ...state.stashHouses } : {};
  let nextGang = armedAfterAmmo;
  let playerCasualties = 0;
  let lootedUnits = 0;
  let fencedCash = 0;
  let burnedSite = false;

  const updatedAssets: ProductionAsset[] = targetDon.assets.map((a) => ({ ...a }));
  let nextDonFp = safeNonNeg(targetDon.firepower);
  let nextDonEnforcers = safeNonNegInt(targetDon.enforcers, 1);
  let nextDonCash = safeNonNeg(targetDon.cash);
  let nextMarketControl = state.marketControl;
  let nextThirst = state.thirst || {};

  if (victory) {
    playerCasualties = rFight.value > winChance * c.raidVictoryCasualtyRollRatio ? Math.min(freeEnforcers - 1, 1) : 0;
    if (playerCasualties > 0) {
      nextGang = deductCombatUnits(nextGang, playerCasualties);
    }

    const lootRes = lootFacilityStorage(state, targetAsset, mode);
    nextInventory = lootRes.nextInventory;
    nextStashHouses = lootRes.nextStashHouses;
    lootedUnits = lootRes.lootedUnits;
    fencedCash = lootRes.fencedCash;
    nextDirtyCash += fencedCash;

    if (mode === 'loot_burn') {
      burnedSite = true;
      if (hasRpg || targetAsset.tier <= 1) {
        updatedAssets.splice(assetIdx, 1);
      } else {
        updatedAssets[assetIdx] = {
          ...updatedAssets[assetIdx],
          storedQty: 0,
          sealedDaysLeft: WARFARE_CONFIG.burnSealDays,
          assetHeat: c.burnAssetHeatReset,
          garrison: Math.max(0, safeNonNegInt(updatedAssets[assetIdx].garrison) - 1),
        };
      }
      nextThirst = adjustCityThirst(nextThirst, targetAsset.cityId, targetAsset.commodityId, c.burnThirstSpike);
      nextMarketControl = applySabotageMarketShareHit(
        nextMarketControl,
        targetAsset.cityId,
        [targetAsset.commodityId],
        targetRivalId,
        actorId
      );
    } else {
      updatedAssets[assetIdx] = {
        ...updatedAssets[assetIdx],
        storedQty: Math.max(0, safeNonNegInt(targetAsset.storedQty) - lootRes.rawLoot),
        assetHeat: clamp(safeNonNeg(targetAsset.assetHeat) + c.smashAssetHeatGain, 0, 100),
        garrison: safeNonNegInt(updatedAssets[assetIdx].garrison) + 1,
      };
    }

    nextDonFp = Math.max(
      c.donMinFpAfterRaid,
      Math.round(nextDonFp * (mode === 'loot_burn' ? c.donFpMultBurn : c.donFpMultSmash))
    );
    nextDonEnforcers = Math.max(1, Math.round(nextDonFp / c.donEnforcersDivisor));
    nextDonCash = Math.max(
      0,
      Math.round(nextDonCash * (mode === 'loot_burn' ? c.donCashMultBurn : c.donCashMultSmash))
    );
  } else {
    playerCasualties = applyMedicCasualtyReduction(Math.min(freeEnforcers, Math.max(1, Math.ceil(freeEnforcers * c.raidLossCasualtyRatio))), g.hasMedic);
    nextGang = deductCombatUnits(nextGang, playerCasualties);
  }

  const resp = resolveRivalRaidResponse({
    state,
    wf,
    targetDon,
    targetAsset,
    city,
    actorId,
    targetRivalId,
    nextDonFp,
    nextDonCash,
    effectiveAttackFp,
    playerCasualties,
    victory,
    burnedSite,
    lootCashValue: fencedCash + Math.round(lootedUnits * (COMMODITY_MAP[targetAsset.commodityId]?.basePrice ?? 100)),
    marketControlIn: nextMarketControl,
  });
  nextDonCash = resp.nextDonCash;
  nextDirtyCash += resp.concedeCash;
  nextMarketControl = resp.nextMarketControl;

  nextGrievances.push({
    id: `cb-${targetRivalId}-${actorId}-${state.day}`,
    victimId: targetRivalId,
    againstId: actorId,
    reasonAr: `غارة مسلحة على منشأة في ${city?.nameAr || targetAsset.cityId}`,
    reasonEn: `Armed facility raid in ${city?.nameEn || targetAsset.cityId}`,
    createdDay: state.day,
    expiresDay: state.day + WARFARE_CONFIG.casusBelliDays,
    consumed: false,
  });

  let nextSanctionedUntil = wf.sanctionedUntilDay;
  const nextDons: Record<string, SyndicateActor> = { ...world.dons };
  if (brokeGrace) {
    nextSanctionedUntil = Math.max(nextSanctionedUntil, state.day + WARFARE_CONFIG.graceBreakSanctionDays);
    for (const d of Object.values(nextDons)) {
      if (d.id !== targetRivalId && d.underworldScore >= 0) {
        nextGrievances.push({
          id: `cb-grace-${d.id}-${actorId}-${state.day}`,
          victimId: d.id,
          againstId: actorId,
          reasonAr: `خرق حصانة الوافد الجديد (${targetDon.nameAr})`,
          reasonEn: `Violated newcomer Blood Law Grace (${targetDon.nameEn})`,
          createdDay: state.day,
          expiresDay: state.day + WARFARE_CONFIG.casusBelliDays,
          consumed: false,
        });
      }
    }
  }

  const nextDonAssetEq = updatedAssets.reduce(
    (s, a) => s + Math.round(safeNonNeg(a.investedCapEx) * c.donAssetEquityRatio),
    0
  );
  const nextDonNw = Math.max(0, nextDonCash + nextDonAssetEq);
  nextDons[targetRivalId] = {
    ...targetDon,
    assets: updatedAssets,
    cash: nextDonCash,
    netWorth: nextDonNw,
    firepower: nextDonFp,
    enforcers: nextDonEnforcers,
    relation: Math.max(-100, targetDon.relation - (mode === 'loot_burn' ? c.raidRelationDropBurn : c.raidRelationDropSmash)),
    disruptedDaysLeft: Math.max(
      safeNonNegInt(targetDon.disruptedDaysLeft),
      burnedSite ? c.raidDisruptDaysBurn : c.raidDisruptDaysSmash
    ),
    lastActionAr: resp.responseAr,
    lastActionEn: resp.responseEn,
  };

  const nextRivals = state.rivals.map((r) =>
    r.id === targetRivalId
      ? {
          ...r,
          netWorth: nextDonNw,
          relation: nextDons[targetRivalId].relation,
          disruptedDaysLeft: nextDons[targetRivalId].disruptedDaysLeft,
          lastActionAr: resp.responseAr,
          lastActionEn: resp.responseEn,
        }
      : r
  );

  const safeHeat = safeNonNeg(state.heat);
  const totalHeatGain = roundTo(heatGain + resp.responseHeatExtra, 1);

  let next: GameState = {
    ...state,
    prngState: rng,
    dirtyCash: nextDirtyCash,
    heat: clamp(roundTo(safeHeat + totalHeatGain, 1), 0, 100),
    inventory: nextInventory,
    stashHouses: nextStashHouses,
    gang: nextGang,
    assets: playerCasualties > 0 ? clampAssetGarrisons(state.assets, nextGang.enforcers, nextGang.combatUnits) : state.assets,
    rivals: nextRivals,
    thirst: nextThirst,
    marketControl: nextMarketControl,
    syndicateWorld: { ...world, dons: nextDons },
    warfare: {
      ...wf,
      activeWars: resp.nextWars,
      grievances: nextGrievances.slice(-c.grievancesCap),
      raidCooldownUntil: state.day + WARFARE_CONFIG.raidCooldownDays,
      sanctionedUntilDay: nextSanctionedUntil,
    },
  };

  next = addWantedPoints(next, wpGain, {
    identifyOnAdd: true,
    frontCoverApplies: false,
    godfatherApplies: true,
    actorId,
    agency: policeMult >= c.raidFbiPoliceMultMin ? 'fbi' : 'local_pd',
  });

  next = applyWarfareUnderworldStanding(next, {
    brokePax,
    brokeGrace,
    hasJustCause,
    unprovokedDelta:
      mode === 'loot_burn' ? WARFARE_CONFIG.unprovokedBurnInfamy : WARFARE_CONFIG.unprovokedSmashInfamy,
    paxAr: `خرق هدنة المجلس العليا (Pax Mafiosa) بالهجوم على ${targetDon.nameAr}`,
    paxEn: `Broke Pax Mafiosa Commission Ceasefire by raiding ${targetDon.nameEn}`,
    graceAr: `خرق حصانة الدم ضد ${targetDon.nameAr} (عقوبة مجلس 15 يومًا!)`,
    graceEn: `Violated Blood Law Grace against ${targetDon.nameEn} (15d Commission Sanction!)`,
    honorAr: `ثأر شريف ومشروع ضد ${targetDon.nameAr}`,
    honorEn: `Justified Honor Retaliation against ${targetDon.nameEn}`,
    unprovokedAr: `هجوم مسلح بدون مبرر على منشأة ${targetDon.nameAr}`,
    unprovokedEn: `Unprovoked armed raid on ${targetDon.nameEn}'s facility`,
  });

  if (victory) {
    next = awardReputation(
      next,
      mode === 'loot_burn' ? c.raidWinRpBurn : c.raidWinRpSmash,
      `غارة كارتيل ناجحة ضد ${targetDon.nameAr}`,
      `Successful Cartel Raid against ${targetDon.nameEn}`,
      { actorId, milestoneKey: `war_raid_${targetRivalId}_m${Math.floor(state.day / c.raidRpWindowDays)}` }
    );
  }

  const bp = ASSET_BLUEPRINT_MAP[targetAsset.typeId];
  const opAr = mode === 'loot_burn' ? 'نهب وحرق' : 'غارة نهب';
  const opEn = mode === 'loot_burn' ? 'Loot & Burn' : 'Smash & Grab';

  next = appendWarLog(
    next,
    victory ? 'warn' : 'danger',
    victory
      ? `نجحت عملية ${opAr} على ${bp?.nameAr || targetAsset.typeId} (${targetDon.nameAr})! نهبت ${lootedUnits} وحدة${
          fencedCash > 0 ? ` + $${formatUsd(fencedCash)} تصريف فوري` : ''
        }${burnedSite ? ' وتم تدمير/تشميع المنشأة!' : '.'} ${resp.responseAr}`
      : resp.concedeCash > 0
      ? `صُدّت عملية ${opAr} على منشأة ${targetDon.nameAr} (خسرت ${playerCasualties} مقاتلين)، لكن تفوقك الناري أجبره على التهدئة: ${resp.responseAr}`
      : `فشلت عملية ${opAr} ضد ${targetDon.nameAr}! خسرت ${playerCasualties} مقاتلين. ${resp.responseAr}`,
    victory
      ? `${opEn} succeeded on ${targetDon.nameEn}'s ${bp?.nameEn || targetAsset.typeId}! Looted ${lootedUnits}u${
          fencedCash > 0 ? ` + $${formatUsd(fencedCash)} fenced overflow` : ''
        }${burnedSite ? ' and burned the facility!' : '.'} ${resp.responseEn}`
      : resp.concedeCash > 0
      ? `Site guards repelled ${opEn} at ${targetDon.nameEn}'s facility (lost ${playerCasualties} enforcer(s)), yet your firepower forced a truce payout: ${resp.responseEn}`
      : `${opEn} repelled by ${targetDon.nameEn}! Lost ${playerCasualties} enforcer(s). ${resp.responseEn}`
  );

  next = applyDiplomaticRippleOnHostility(
    next,
    targetRivalId,
    actorId,
    mode === 'loot_burn' ? 'heavy' : 'light'
  );
  return recordLedger(next, {
    category: 'gang',
    kind: mode === 'loot_burn' ? 'war_loot_burn' : 'war_smash_grab',
    cityId: targetAsset.cityId,
    cashDelta: fencedCash + resp.concedeCash > 0 ? fencedCash + resp.concedeCash : undefined,
    heatDelta: totalHeatGain,
    titleAr: `${opAr}: ${targetDon.nameAr}`,
    titleEn: `${opEn}: ${targetDon.nameEn}`,
    detailAr: victory
      ? `نهب ${lootedUnits} وحدة${burnedSite ? ' وتدمير المنشأة' : ''} • ${resp.responseAr}`
      : resp.concedeCash > 0
      ? `صُدّ اقتحام المنشأة (خسارة ${playerCasualties} مقاتلين) • تنازل الدون ودفع +$${formatUsd(resp.concedeCash)} لتفادي حرب شاملة`
      : `فشل الهجوم • خسارة ${playerCasualties} مقاتلين`,
    detailEn: victory
      ? `Looted ${lootedUnits}u${burnedSite ? ' & burned site' : ''} • ${resp.responseEn}`
      : resp.concedeCash > 0
      ? `Site raid repelled (lost ${playerCasualties} enforcer(s)) • Rival paid +$${formatUsd(resp.concedeCash)} to de-escalate`
      : `Raid repelled • Lost ${playerCasualties} enforcer(s)`,
    severity: victory ? 'warn' : 'danger',
  });
}

/** Elimination Method #2: Demand Unconditional Capitulation from a broken rival (0 active sites). */
export function demandSyndicateCapitulation(
  state: GameState,
  targetRivalId: string,
  actorId: string = 'player'
): GameState {
  if (isActionCrisisLocked(state) || isLayingLow(state)) return state;
  if (!getModeConfig(state.gameMode).allowSyndicateElimination) return state;

  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const don = world.dons[targetRivalId];
  if (!don) return state;

  const wf = normalizeWarfareState(state.warfare);
  if (state.day < wf.raidCooldownUntil) return state;
  if (areBloodAllies(wf, actorId, targetRivalId)) return state;
  if (hasActiveNap(wf, actorId, targetRivalId, state.day)) return state;

  const c = WARFARE_CONSTANTS;
  const playerFp = getActiveFirepower(state);
  const activeSites = don.assets.filter((a) => a.sealedDaysLeft <= 0).length;
  if (activeSites !== 0 || playerFp < Math.max(c.capMinPlayerFp, Math.round(safeNonNeg(don.firepower) * c.capDonFpMult))) {
    return state;
  }

  const diff = getDifficultyConfig(state.difficulty);
  const sanctionedTarget = isActorCouncilSanctioned(state.council, targetRivalId, state.day);
  const hasJustCause =
    sanctionedTarget || hasValidCasusBelli(wf, actorId, targetRivalId, state.day);
  const brokePax = isPaxMafiosaActive(state.council, state.day) && !sanctionedTarget;
  const brokeGrace = isCommissionGraceActive(don, state.day) && !hasJustCause;
  const nextSanctionedUntil = brokeGrace
    ? Math.max(wf.sanctionedUntilDay, state.day + WARFARE_CONFIG.graceBreakSanctionDays)
    : wf.sanctionedUntilDay;

  const capHeat = Math.min(c.capMaxHeat, roundTo(c.capBaseHeat * diff.heatGainMult, 1));
  const warSpoils = Math.min(c.capSpoilsMax, Math.round(safeNonNeg(don.cash) * c.capSpoilsShare));

  let withSpoils: GameState = {
    ...state,
    dirtyCash: safeNonNeg(state.dirtyCash) + warSpoils,
    heat: clamp(roundTo(safeNonNeg(state.heat) + capHeat, 1), 0, 100),
    marketControl: applySabotageMarketShareHit(
      state.marketControl,
      don.homeCityId,
      don.specialtyCommodities,
      targetRivalId,
      actorId
    ),
    warfare: {
      ...wf,
      raidCooldownUntil: state.day + WARFARE_CONFIG.raidCooldownDays,
      sanctionedUntilDay: nextSanctionedUntil,
    },
  };

  withSpoils = addWantedPoints(withSpoils, Math.round(c.capWpBase * diff.wantedGainMult), {
    identifyOnAdd: true,
    frontCoverApplies: false,
    godfatherApplies: true,
    actorId,
    agency: 'fbi',
  });

  withSpoils = applyWarfareUnderworldStanding(withSpoils, {
    brokePax,
    brokeGrace,
    hasJustCause,
    unprovokedDelta: c.capUnprovokedInfamy,
    paxAr: `خرق هدنة المجلس العليا بفرض الاستسلام على ${don.nameAr}`,
    paxEn: `Broke Pax Mafiosa Ceasefire by forcing ${don.nameEn}'s capitulation`,
    graceAr: `خرق حصانة الدم بفرض الاستسلام على ${don.nameAr}`,
    graceEn: `Violated Blood Law Grace by forcing ${don.nameEn}'s capitulation`,
    honorAr: `استسلام مشروع بعد ثأر شريف ضد ${don.nameAr}`,
    honorEn: `Justified capitulation enforced on ${don.nameEn}`,
    unprovokedAr: `فرض استسلام وحلّ قسري على ${don.nameAr}`,
    unprovokedEn: `Forced coercive dissolution of ${don.nameEn}`,
  });

  withSpoils = recordLedger(withSpoils, {
    category: 'gang',
    kind: 'war_capitulation',
    cityId: don.homeCityId,
    cashDelta: warSpoils > 0 ? warSpoils : undefined,
    heatDelta: capHeat,
    titleAr: `غنائم استسلام: ${don.nameAr}`,
    titleEn: `Capitulation Spoils: ${don.nameEn}`,
    detailAr: `حلّ العائلة القسري • +$${formatUsd(warSpoils)} • +${capHeat}% Heat`,
    detailEn: `Forced dissolution • +$${formatUsd(warSpoils)} • +${capHeat}% Heat`,
    severity: 'warn',
  });

  const rewarded = awardReputation(
    withSpoils,
    c.capRpReward,
    `استسلام غير مشروط من ${don.nameAr}`,
    `Unconditional Capitulation from ${don.nameEn}`,
    { milestoneKey: `elim_${targetRivalId}`, actorId }
  );

  return eliminateSyndicateDon(
    rewarded,
    targetRivalId,
    `استسلام وحلّ العائلة أمام تفوقك (+$${formatUsd(warSpoils)} غنائم)`,
    `Unconditional capitulation & dissolution (+$${formatUsd(warSpoils)} war spoils)`,
    actorId
  );
}

export interface StrongholdStrikePreview {
  playerFp: number;
  guardFp: number;
  winOdds: number;
  winOddsPct: number;
  minFreeEnforcers: number;
  freeEnforcers: number;
  failLossMax: number;
  failHeatGain: number;
  winHeatGain: number;
  estSpoils: number;
}

/**
 * Single Source of Truth for Final Stronghold Hit combat odds & spoils preview.
 * Shared identically by `executeStrongholdElimination` and `CouncilTab` UI so players
 * always see exact Firepower vs Guard FP & Win Odds % before pulling the trigger.
 */
export function getStrongholdStrikePreview(
  state: GameState,
  targetRivalId: string
): StrongholdStrikePreview | null {
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const don = world.dons[targetRivalId];
  if (!don) return null;

  const c = WARFARE_CONSTANTS;
  const diff = getDifficultyConfig(state.difficulty);
  const stDeploy = computeCombatDeployment(state);
  const playerFp = stDeploy.totalFirepower;
  const guardFp = Math.max(
    c.strongholdMinGuardFp,
    Math.round(safeNonNeg(don.firepower) * c.strongholdGuardFpScale * diff.warAggressionMult)
  );
  const winOdds = clamp(
    playerFp / Math.max(1, playerFp + guardFp * c.strongholdGuardOddsWeight),
    c.strongholdWinMinOdds,
    c.strongholdWinMaxOdds
  );
  const estSpoils = Math.min(
    safeNonNeg(don.cash),
    computeElasticProgressiveValue(safeNonNeg(don.cash), c.strongholdWinSpoilsShare, { floor: 0, roundStep: 100 })
  );
  const freeEnforcers = getAvailableEnforcers(state);
  const failLossMax =
    diff.id === 'legendary'
      ? Math.max(c.strongholdFailLossMax, Math.min(freeEnforcers, Math.max(3, Math.ceil(freeEnforcers * 0.35))))
      : diff.id === 'hard'
      ? Math.max(c.strongholdFailLossMax, Math.min(freeEnforcers, Math.max(2, Math.ceil(freeEnforcers * 0.25))))
      : c.strongholdFailLossMax;
  return {
    playerFp,
    guardFp,
    winOdds,
    winOddsPct: Math.round(winOdds * 100),
    minFreeEnforcers: c.strongholdMinFreeEnforcers,
    freeEnforcers,
    failLossMax,
    failHeatGain: c.strongholdFailHeatGain,
    winHeatGain: c.strongholdWinHeatGain,
    estSpoils,
  };
}

/** Elimination Method #3: Final Stronghold Hit on a crippled rival (0 active facilities). */
export function executeStrongholdElimination(
  state: GameState,
  targetRivalId: string,
  actorId: string = 'player'
): GameState {
  if (isActionCrisisLocked(state) || isLayingLow(state)) return state;
  if (!getModeConfig(state.gameMode).allowSyndicateElimination) return state;

  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const don = world.dons[targetRivalId];
  if (!don) return state;

  if (don.assets.some((a) => a.sealedDaysLeft <= 0)) return state;
  if (!canRaidFacilityLocally(state, don.homeCityId)) return state;

  const c = WARFARE_CONSTANTS;
  const freeEnforcers = getAvailableEnforcers(state);
  if (freeEnforcers < c.strongholdMinFreeEnforcers) return state;

  const wf = normalizeWarfareState(state.warfare);
  // BUG-004 Fix: Enforce raidCooldownUntil on Stronghold Elimination attempts
  if (state.day < wf.raidCooldownUntil) return state;
  if (areBloodAllies(wf, actorId, targetRivalId)) return state;
  if (hasActiveNap(wf, actorId, targetRivalId, state.day)) return state;
  const sanctionedTarget = isActorCouncilSanctioned(state.council, targetRivalId, state.day);
  const hasJustCause =
    sanctionedTarget || hasValidCasusBelli(wf, actorId, targetRivalId, state.day);
  const brokePax = isPaxMafiosaActive(state.council, state.day) && !sanctionedTarget;
  const brokeGrace = isCommissionGraceActive(don, state.day) && !hasJustCause;
  const nextSanctionedUntil = brokeGrace
    ? Math.max(wf.sanctionedUntilDay, state.day + WARFARE_CONFIG.graceBreakSanctionDays)
    : wf.sanctionedUntilDay;

  const stDeploy = computeCombatDeployment(state);
  const gangAfterAmmo = applyKineticAmmoWear(state.gang, stDeploy, {
    ammoFraction: c.strongholdAmmoShare,
    conditionWear: c.strongholdWeaponWear,
  });

  const diff = getDifficultyConfig(state.difficulty);
  const preview = getStrongholdStrikePreview(state, targetRivalId);
  const playerFp = preview ? preview.playerFp : stDeploy.totalFirepower;
  const guardFp = preview
    ? preview.guardFp
    : Math.max(
        c.strongholdMinGuardFp,
        Math.round(safeNonNeg(don.firepower) * c.strongholdGuardFpScale * diff.warAggressionMult)
      );
  const winOdds = preview
    ? preview.winOdds
    : clamp(
        playerFp / Math.max(1, playerFp + guardFp * c.strongholdGuardOddsWeight),
        c.strongholdWinMinOdds,
        c.strongholdWinMaxOdds
      );
  const winOddsPct = Math.round(winOdds * 100);
  // Preserve exact deterministic PRNG mixing & draw
  let rng = ((state.prngState ^ Math.imul(state.day + 71, 0x85ebca6b)) >>> 0) || 99;
  const roll = nextRand(rng);
  rng = roll.nextState;

  const nextRaidCd = state.day + WARFARE_CONFIG.raidCooldownDays;
  if (roll.value >= winOdds) {
    const lossCap = preview ? preview.failLossMax : c.strongholdFailLossMax;
    const loss = applyMedicCasualtyReduction(Math.min(freeEnforcers, lossCap), state.gang?.hasMedic);
    const gangAfterLoss = deductCombatUnits(normalizeGangState(gangAfterAmmo), loss);
    const prevHeat = safeNonNeg(state.heat);
    const nextHeat = clamp(roundTo(prevHeat + c.strongholdFailHeatGain, 1), 0, 100);
    let failState: GameState = {
      ...state,
      prngState: rng,
      gang: gangAfterLoss,
      assets: clampAssetGarrisons(state.assets, gangAfterLoss.enforcers, gangAfterLoss.combatUnits),
      heat: nextHeat,
      warfare: { ...wf, raidCooldownUntil: nextRaidCd },
    };
    failState = addWantedPoints(failState, Math.round(65 * diff.wantedGainMult), {
      identifyOnAdd: true,
      frontCoverApplies: false,
      godfatherApplies: true,
      actorId,
      agency: 'fbi',
    });
    failState = recordLedger(
      failState,
      {
        category: 'gang',
        kind: 'war_stronghold_fail',
        cityId: don.homeCityId,
        heatDelta: roundTo(nextHeat - prevHeat, 1),
        titleAr: `فشل الضربة القاضية على مقر ${don.nameAr}`,
        titleEn: `Stronghold Strike Failed: ${don.nameEn}`,
        detailAr: `فرصة النجاح كانت ${winOddsPct}% (${playerFp} FP ضد ${guardFp} حراسة) • خسارة ${loss} مقاتلين • تبريد ${WARFARE_CONFIG.raidCooldownDays} يوم`,
        detailEn: `Odds were ${winOddsPct}% (${playerFp} FP vs ${guardFp} Guard FP) • Lost ${loss} fighter(s) • ${WARFARE_CONFIG.raidCooldownDays}d cooldown`,
        severity: 'danger',
      },
      { totalFightersLost: loss }
    );
    return appendWarLog(
      failState,
      'danger',
      `فشلت الضربة القاضية على مقر ${don.nameAr} (فرصة النجاح ${winOddsPct}% — ${playerFp} FP ضد ${guardFp} حراسة)! خسرت ${loss} مقاتلين وارتفعت الحرارة +${c.strongholdFailHeatGain}% (تبريد ${WARFARE_CONFIG.raidCooldownDays} يوم).`,
      `Stronghold strike on ${don.nameEn} FAILED (${winOddsPct}% odds — ${playerFp} FP vs ${guardFp} Guard FP)! Lost ${loss} fighter(s), +${c.strongholdFailHeatGain}% Heat (${WARFARE_CONFIG.raidCooldownDays}d cooldown).`
    );
  }

  const spoils = Math.min(
    safeNonNeg(don.cash),
    computeElasticProgressiveValue(safeNonNeg(don.cash), c.strongholdWinSpoilsShare, {
      floor: 0,
      roundStep: 100,
    })
  );
  let next: GameState = {
    ...state,
    prngState: rng,
    gang: gangAfterAmmo,
    dirtyCash: safeNonNeg(state.dirtyCash) + spoils,
    heat: clamp(roundTo(safeNonNeg(state.heat) + c.strongholdWinHeatGain, 1), 0, 100),
    warfare: { ...wf, raidCooldownUntil: nextRaidCd, sanctionedUntilDay: nextSanctionedUntil },
  };

  // BUG-004 Fix: Assassinating a rival Don's stronghold triggers serious Federal Wanted Points
  next = addWantedPoints(next, Math.round(135 * diff.wantedGainMult), {
    identifyOnAdd: true,
    frontCoverApplies: false,
    godfatherApplies: true,
    actorId,
    agency: 'fbi',
  });

  next = applyWarfareUnderworldStanding(next, {
    brokePax,
    brokeGrace,
    hasJustCause,
    unprovokedDelta: c.strongholdUnprovokedInfamy,
    paxAr: `خرق هدنة المجلس العليا بتصفية مقر ${don.nameAr}`,
    paxEn: `Broke Pax Mafiosa Ceasefire by eliminating ${don.nameEn}'s stronghold`,
    graceAr: `خرق حصانة الدم بتصفية مقر ${don.nameAr}`,
    graceEn: `Violated Blood Law Grace by eliminating ${don.nameEn}'s stronghold`,
    honorAr: `تصفية شريفة ومشروعة لمقر ${don.nameAr}`,
    honorEn: `Justified stronghold elimination of ${don.nameEn}`,
    unprovokedAr: `تصفية دموية غير مبررة لمقر ${don.nameAr}`,
    unprovokedEn: `Unprovoked stronghold assassination of ${don.nameEn}`,
  });

  next = awardReputation(
    next,
    c.strongholdRpReward,
    `الضربة القاضية وتصفية مقر ${don.nameAr}`,
    `Final Stronghold Elimination of ${don.nameEn}`,
    { milestoneKey: `elim_${targetRivalId}`, actorId }
  );

  return eliminateSyndicateDon(
    next,
    targetRivalId,
    `تصفية مقر الدون نهائيًا (+$${formatUsd(spoils)})`,
    `Stronghold permanently eliminated (+$${formatUsd(spoils)})`,
    actorId
  );
}

/** Negotiate a 15-day Blood Feud Truce with a rival Don. */
export function negotiateWarTruce(
  state: GameState,
  rivalId: string,
  actorId: string = 'player'
): GameState {
  if (isActionCrisisLocked(state)) return state;
  const wf = normalizeWarfareState(state.warfare);
  if (!isAtWar(wf, actorId, rivalId, state.day)) return state;

  const rival = state.rivals.find((r) => r.id === rivalId);
  const worldPre = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  if (!rival && !worldPre.dons[rivalId]) return state;
  const cost = getWarTruceCost(state, rivalId, actorId);
  const paid = spendWarFunds(state, cost);
  if (!paid) return state;

  const matchingWars = wf.activeWars.filter(
    (w) => (w.actorA === actorId && w.actorB === rivalId) || (w.actorA === rivalId && w.actorB === actorId)
  );
  const archivedTruces = matchingWars.map((w) => archiveResolvedWar(state, w, 'truce', null, actorId));
  const nextWars = wf.activeWars.filter(
    (w) => !((w.actorA === actorId && w.actorB === rivalId) || (w.actorA === rivalId && w.actorB === actorId))
  );
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const don = world.dons[rivalId];
  const nextDonCash = don ? safeNonNeg(don.cash) + cost : 0;
  const nextDonNw = don ? safeNonNeg(don.netWorth) + cost : 0;
  const nextPacts: NonAggressionPact[] = [
    ...(wf.nonAggressionPacts || []).filter(
      (p) => !((p.actorA === actorId && p.actorB === rivalId) || (p.actorA === rivalId && p.actorB === actorId))
    ),
    { actorA: actorId, actorB: rivalId, expiresDay: state.day + 15 },
  ].slice(-16);

  const next = appendWarLog(
    {
      ...state,
      dirtyCash: paid.dirtyCash,
      cleanCash: paid.cleanCash,
      bank: { ...state.bank, checking: paid.checking },
      rivals: don
        ? state.rivals.map((rv) => (rv.id === rivalId ? { ...rv, netWorth: nextDonNw } : rv))
        : state.rivals,
      syndicateWorld: don
        ? {
            ...world,
            dons: {
              ...world.dons,
              [rivalId]: { ...don, cash: nextDonCash, netWorth: nextDonNw },
            },
          }
        : state.syndicateWorld,
      warfare: {
        ...wf,
        activeWars: nextWars,
        nonAggressionPacts: nextPacts,
        pendingPeaceOffer:
          wf.pendingPeaceOffer?.fromRivalId === rivalId ? null : wf.pendingPeaceOffer ?? null,
        warHistory: [...archivedTruces, ...(wf.warHistory || [])].slice(0, 16),
      },
    },
    'info',
    `وقّعت هدنة سلام مع ${rival?.nameAr || rivalId} مقابل $${formatUsd(cost)} وأنهيت حالة الحرب!`,
    `Signed a formal Truce with ${rival?.nameEn || rivalId} for $${formatUsd(cost)}, ending the Blood Feud!`
  );
  return recordLedger(next, {
    category: 'empire',
    kind: 'war_truce',
    cityId: state.cityId,
    cashDelta: -cost,
    titleAr: `هدنة حرب مع ${rival?.nameAr || rivalId}`,
    titleEn: `War Truce with ${rival?.nameEn || rivalId}`,
    detailAr: `تعويض سلام -$${formatUsd(cost)}`,
    detailEn: `Peace settlement -$${formatUsd(cost)}`,
    severity: 'neutral',
  });
}

/** Internal pure helper: escalates a defied or expired Ultimatum into Blood Feud + Casus Belli. */
export function escalateUltimatumToWar(
  state: GameState,
  wf: CartelWarfareState,
  ult: RivalUltimatum,
  actorId: string
): GameState {
  const nextWars = [...wf.activeWars];
  if (!isAtWar(wf, actorId, ult.fromRivalId, state.day)) {
    nextWars.push({
      id: `war-ult-${ult.fromRivalId}-${state.day}`,
      actorA: ult.fromRivalId,
      actorB: actorId,
      startedDay: state.day,
      expiresDay: state.day + WARFARE_CONFIG.warDurationDays,
      aggressorId: ult.fromRivalId,
      casualtiesA: 0,
      casualtiesB: 0,
      battlesWonA: 0,
      battlesWonB: 0,
      sitesBurnedA: 0,
      sitesBurnedB: 0,
      cashLootedA: 0,
      cashLootedB: 0,
      warScoreA: 0,
      recentEvents: [],
      lastStrikeDay: state.day,
    });
  }
  const nextGrievances: CasusBelliRecord[] = [
    ...wf.grievances,
    {
      id: `cb-ult-${actorId}-${ult.fromRivalId}-${state.day}`,
      victimId: actorId,
      againstId: ult.fromRivalId,
      reasonAr: `تحدّي إنذار ابتزاز من ${ult.fromNameAr}`,
      reasonEn: `Defied extortion ultimatum from ${ult.fromNameEn}`,
      createdDay: state.day,
      expiresDay: state.day + WARFARE_CONFIG.casusBelliDays,
      consumed: false,
    },
  ];
  return appendWarLog(
    {
      ...state,
      warfare: {
        ...wf,
        activeWars: nextWars,
        grievances: nextGrievances.slice(-WARFARE_CONSTANTS.grievancesCap),
        pendingUltimatum: null,
      },
    },
    'danger',
    `رفضت إنذار ${ult.fromNameAr}! اندلعت حرب مفتوحة وحصلت على حق ثأر شريف (Casus Belli) للرد عليه بدون خسارة سمعة!`,
    `Defied ${ult.fromNameEn}'s ultimatum! Open war declared—you now hold valid Casus Belli to retaliate with Honor!`
  );
}

export interface UltimatumResponsePreview {
  demandKind: UltimatumDemandKind;
  acceptCashCost: number;
  counterOfferCash: number;
  counterAcceptChancePct: number;
  bluffBackdownChancePct: number;
  napDaysOnPeace: number;
  canAffordAccept: boolean;
  canAffordCounter: boolean;
  counterAttempted: boolean;
  playerFp: number;
  donFp: number;
  allyCount: number;
}

/**
 * v5.4.0 Smart AI Ultimatum 2.0 Preview:
 * Computes transparent, rational AI acceptance odds for Counter-Offer (50% settlement)
 * and Bluff Backdown odds for Call Bluff (intimidation without war) based on real power balance,
 * Blood Allies, Underworld Dread, and the Don's archetype!
 */
export function getUltimatumResponsePreview(
  state: GameState,
  actorId: string = 'player'
): UltimatumResponsePreview | null {
  const wf = normalizeWarfareState(state.warfare);
  const ult = wf.pendingUltimatum;
  if (!ult) return null;

  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const don = world.dons[ult.fromRivalId];
  const demandKind: UltimatumDemandKind = ult.demandKind || 'cash_tribute';
  const acceptCashCost = safeNonNeg(ult.demandCash);
  const counterOfferCash =
    acceptCashCost > 0
      ? Math.max(2_500, Math.round((acceptCashCost * 0.5) / 500) * 500)
      : Math.max(8_000, Math.round((safeNonNeg(don?.netWorth, 150_000) * 0.025) / 500) * 500);

  const playerFp = getActiveFirepower(state);
  const donFp = safeNonNeg(don?.firepower, 100);
  const fpRatio = playerFp / Math.max(40, donFp);
  const allyCount = getActorAllies(wf, actorId).length;
  const uwScore = normalizeUnderworldRepState(state.underworldRep).score;
  const dreadBonus = uwScore <= -600 ? 18 : uwScore <= -250 ? 10 : 0;
  const disruptBonus = safeNonNegInt(don?.disruptedDaysLeft) > 0 ? 15 : 0;

  const archCounterShift =
    don?.archetype === 'whale' || don?.archetype === 'ghost'
      ? 14
      : don?.archetype === 'enforcer'
      ? -15
      : 4;
  const archBluffShift =
    don?.archetype === 'ghost' || don?.archetype === 'snitch' || don?.archetype === 'whale'
      ? 12
      : don?.archetype === 'enforcer'
      ? -18
      : 0;

  const counterAcceptChancePct = clamp(
    Math.round(30 + (fpRatio - 0.7) * 42 + allyCount * 10 + archCounterShift + disruptBonus),
    15,
    92
  );
  const bluffBackdownChancePct = clamp(
    Math.round(18 + (fpRatio - 0.8) * 52 + allyCount * 12 + dreadBonus + archBluffShift + disruptBonus),
    10,
    90
  );

  const totalFunds =
    safeNonNeg(state.dirtyCash) + safeNonNeg(state.cleanCash) + safeNonNeg(state.bank?.checking);

  return {
    demandKind,
    acceptCashCost,
    counterOfferCash,
    counterAcceptChancePct,
    bluffBackdownChancePct,
    napDaysOnPeace: 12,
    canAffordAccept: totalFunds >= acceptCashCost,
    canAffordCounter: totalFunds >= counterOfferCash && !ult.counterAttempted,
    counterAttempted: Boolean(ult.counterAttempted),
    playerFp,
    donFp,
    allyCount,
  };
}

/**
 * v5.4.0 Smart AI Ultimatum 2.0 Response Engine:
 * Supports 4 distinct strategic choices:
 * - 'pay': Accept & settle the exact demand (Cash / Market Concession / Election Pledge / Vassal Release) + guaranteed 12d NAP!
 * - 'counter_offer': Propose 50% cash compromise (rational AI accept/reject without instant suicide war!)
 * - 'call_bluff': Intimidate the Don using FP, Blood Allies & Dread — AI rationally backs down (+35 RP, 0 war) or escalates!
 * - 'defy': Immediate defiance & Blood Feud war with valid Casus Belli.
 */
export function respondToUltimatum(
  state: GameState,
  choice: UltimatumResponseChoice,
  actorId: string = 'player'
): GameState {
  if (
    choice !== 'pay' &&
    choice !== 'counter_offer' &&
    choice !== 'call_bluff' &&
    choice !== 'defy'
  ) {
    return state;
  }
  if (isActionCrisisLocked(state)) return state;
  const wf = normalizeWarfareState(state.warfare);
  const ult = wf.pendingUltimatum;
  if (!ult) return state;

  const prev = getUltimatumResponsePreview(state, actorId);
  if (!prev) return state;

  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const don = world.dons[ult.fromRivalId];
  if (!don) {
    return {
      ...state,
      warfare: {
        ...wf,
        pendingUltimatum: null,
      },
    };
  }

  const makeNapList = (days: number): NonAggressionPact[] => {
    const cleaned = (wf.nonAggressionPacts || []).filter(
      (p) =>
        !(
          (p.actorA === actorId && p.actorB === ult.fromRivalId) ||
          (p.actorA === ult.fromRivalId && p.actorB === actorId)
        )
    );
    return [
      ...cleaned,
      {
        id: `nap-ult-${actorId}-${ult.fromRivalId}-${state.day}`,
        actorA: actorId,
        actorB: ult.fromRivalId,
        startedDay: state.day,
        expiresDay: state.day + days,
      },
    ].slice(-16);
  };

  if (choice === 'pay') {
    const paid =
      prev.acceptCashCost > 0
        ? spendWarFunds(state, prev.acceptCashCost)
        : {
            dirtyCash: safeNonNeg(state.dirtyCash),
            cleanCash: safeNonNeg(state.cleanCash),
            checking: safeNonNeg(state.bank?.checking),
          };
    if (!paid) return state;

    let nextMarketControl = state.marketControl;
    const nextRising = { ...world.risingCrews };
    const nextDons = { ...world.dons };
    let nextRivals = [...state.rivals];
    let settlementAr = `دفعت $${formatUsd(prev.acceptCashCost)} لتسوية إنذار ${ult.fromNameAr}`;
    let settlementEn = `Paid $${formatUsd(prev.acceptCashCost)} to settle ${ult.fromNameEn}'s ultimatum`;

    if (prev.demandKind === 'market_concession') {
      const commId = ult.demandCommodityId || don?.specialtyCommodities?.[0] || 'cocaine';
      nextMarketControl = applySabotageMarketShareHit(
        nextMarketControl,
        ult.cityId,
        [commId],
        actorId,
        ult.fromRivalId
      );
      settlementAr = `تنازلت عن حصة سوقية${prev.acceptCashCost > 0 ? ` + $${formatUsd(prev.acceptCashCost)}` : ''} لتسوية إنذار ${ult.fromNameAr}`;
      settlementEn = `Conceded market share${prev.acceptCashCost > 0 ? ` + $${formatUsd(prev.acceptCashCost)}` : ''} to settle ${ult.fromNameEn}'s ultimatum`;
    } else if (prev.demandKind === 'vassal_release' && ult.demandVassalId) {
      if (nextRising[ult.demandVassalId]?.sponsorId === actorId) {
        nextRising[ult.demandVassalId] = {
          ...nextRising[ult.demandVassalId],
          sponsorId: null,
          lastActionAr: `فككت رعايتها استجابةً لإنذار ${ult.fromNameAr}.`,
          lastActionEn: `Released from your patronage under ${ult.fromNameEn}'s ultimatum.`,
        };
      } else if (nextDons[ult.demandVassalId]?.sponsorId === actorId) {
        nextDons[ult.demandVassalId] = {
          ...nextDons[ult.demandVassalId],
          sponsorId: null,
        };
      }
      settlementAr = `أطلقت سراح التابع (${ult.demandVassalNameAr || ult.demandVassalId}) لتسوية إنذار ${ult.fromNameAr}`;
      settlementEn = `Released vassal (${ult.demandVassalNameEn || ult.demandVassalId}) to settle ${ult.fromNameEn}'s ultimatum`;
    } else if (prev.demandKind === 'election_pledge') {
      settlementAr = `قدّمت تعهدًا سياسيًا لعدم منافسة ${ult.fromNameAr} في المجلس`;
      settlementEn = `Granted political non-interference pledge to ${ult.fromNameEn}`;
    }

    if (don) {
      const relBoost = 12;
      const inflBoost = prev.demandKind === 'election_pledge' ? 10 : 0;
      const updatedNw = safeNonNeg(don.netWorth) + prev.acceptCashCost;
      const updatedRel = Math.min(100, don.relation + relBoost);
      nextDons[don.id] = {
        ...nextDons[don.id],
        cash: safeNonNeg(don.cash) + prev.acceptCashCost,
        netWorth: updatedNw,
        relation: updatedRel,
        influence: don.influence + inflBoost,
      };
      nextRivals = nextRivals.map((rv) =>
        rv.id === don.id
          ? { ...rv, netWorth: updatedNw, relation: updatedRel, influence: rv.influence + inflBoost }
          : rv
      );
    }

    const next = appendWarLog(
      {
        ...state,
        dirtyCash: paid.dirtyCash,
        cleanCash: paid.cleanCash,
        bank: { ...state.bank, checking: paid.checking },
        marketControl: nextMarketControl,
        rivals: nextRivals,
        syndicateWorld: { ...world, dons: nextDons, risingCrews: nextRising },
        warfare: {
          ...wf,
          pendingUltimatum: null,
          nonAggressionPacts: makeNapList(prev.napDaysOnPeace),
        },
      },
      'info',
      `${settlementAr} وتجنّبت الحرب مع معاهدة عدم اعتداء مضمونة لـ ${prev.napDaysOnPeace} يومًا (+12 علاقة).`,
      `${settlementEn} and averted war with a guaranteed ${prev.napDaysOnPeace}d Non-Aggression Pact (+12 relation).`
    );
    return recordLedger(next, {
      category: 'empire',
      kind: 'ultimatum_paid',
      cityId: ult.cityId,
      ...(prev.acceptCashCost > 0 ? { cashDelta: -prev.acceptCashCost } : {}),
      titleAr: `تسوية إنذار: ${ult.fromNameAr}`,
      titleEn: `Settled Ultimatum: ${ult.fromNameEn}`,
      detailAr: `${prev.acceptCashCost > 0 ? `دفع -$${formatUsd(prev.acceptCashCost)} • ` : ''}عدم اعتداء ${prev.napDaysOnPeace}ي`,
      detailEn: `${prev.acceptCashCost > 0 ? `Paid -$${formatUsd(prev.acceptCashCost)} • ` : ''}${prev.napDaysOnPeace}d NAP`,
      severity: 'warn',
    });
  }

  if (choice === 'counter_offer') {
    if (ult.counterAttempted || !prev.canAffordCounter) return state;
    const r = nextRand(((state.prngState ^ Math.imul(state.day + 53, 0x85ebca6b)) >>> 0) || 409);
    const accepted = r.value < prev.counterAcceptChancePct / 100;

    if (accepted) {
      const paid = spendWarFunds(state, prev.counterOfferCash);
      if (!paid) return state;
      const nextRivals = state.rivals.map((rv) =>
        rv.id === ult.fromRivalId
          ? {
              ...rv,
              netWorth: safeNonNeg(rv.netWorth) + prev.counterOfferCash,
              relation: Math.min(100, rv.relation + 6),
            }
          : rv
      );
      const nextWorld = syncRivalsToSyndicateWorld(
        don
          ? {
              ...world,
              dons: {
                ...world.dons,
                [don.id]: { ...don, cash: safeNonNeg(don.cash) + prev.counterOfferCash },
              },
            }
          : world,
        nextRivals
      );
      const next = appendWarLog(
        {
          ...state,
          prngState: r.nextState,
          dirtyCash: paid.dirtyCash,
          cleanCash: paid.cleanCash,
          bank: { ...state.bank, checking: paid.checking },
          rivals: nextRivals,
          syndicateWorld: nextWorld,
          warfare: {
            ...wf,
            pendingUltimatum: null,
            nonAggressionPacts: makeNapList(10),
          },
        },
        'success',
        `صفقة تفاوض ذكية! قبل ${ult.fromNameAr} عرضك المضاد ($${formatUsd(prev.counterOfferCash)}) ووقّع عدم اعتداء لـ 10 أيام بدل الحرب!`,
        `COUNTER-OFFER ACCEPTED! ${ult.fromNameEn} took your $${formatUsd(prev.counterOfferCash)} compromise and signed a 10d Non-Aggression Pact!`
      );
      return recordLedger(next, {
        category: 'empire',
        kind: 'ultimatum_counter_accepted',
        cityId: ult.cityId,
        cashDelta: -prev.counterOfferCash,
        titleAr: `تسوية تفاوضية مع ${ult.fromNameAr}`,
        titleEn: `Negotiated Counter-Offer with ${ult.fromNameEn}`,
        detailAr: `دفع مخفّض -$${formatUsd(prev.counterOfferCash)} • عدم اعتداء 10ي`,
        detailEn: `Reduced settlement -$${formatUsd(prev.counterOfferCash)} • 10d NAP`,
        severity: 'positive',
      });
    }

    const nextRivals = state.rivals.map((rv) =>
      rv.id === ult.fromRivalId ? { ...rv, relation: Math.max(-100, rv.relation - 5) } : rv
    );
    return appendWarLog(
      {
        ...state,
        prngState: r.nextState,
        rivals: nextRivals,
        syndicateWorld: syncRivalsToSyndicateWorld(world, nextRivals),
        warfare: {
          ...wf,
          pendingUltimatum: { ...ult, counterAttempted: true },
        },
      },
      'warn',
      `رفض ${ult.fromNameAr} عرضك المضاد ($${formatUsd(prev.counterOfferCash)})! لا يزال أمامك القبول أو كشف الخدعة أو إعلان الحرب.`,
      `${ult.fromNameEn} rejected your $${formatUsd(prev.counterOfferCash)} counter-offer! Choose to Settle, Call Bluff, or Defy into War.`
    );
  }

  if (choice === 'call_bluff') {
    const r = nextRand(((state.prngState ^ Math.imul(state.day + 79, 0x9e3779b9)) >>> 0) || 613);
    const backsDown = r.value < prev.bluffBackdownChancePct / 100;
    if (backsDown) {
      const nextRivals = state.rivals.map((rv) =>
        rv.id === ult.fromRivalId
          ? {
              ...rv,
              influence: Math.max(5, rv.influence - 8),
              lastActionAr: 'تراجع وابتلع إنذاره الحربي أمام قوتك!',
              lastActionEn: 'Backed down and swallowed their ultimatum facing your power!',
            }
          : rv
      );
      let next: GameState = {
        ...state,
        prngState: r.nextState,
        rivals: nextRivals,
        syndicateWorld: syncRivalsToSyndicateWorld(world, nextRivals),
        warfare: {
          ...wf,
          pendingUltimatum: null,
          nonAggressionPacts: makeNapList(10),
        },
      };
      next = awardReputation(
        next,
        35,
        `كشف خدعة وإجبار ${ult.fromNameAr} على التراجع`,
        `Called ${ult.fromNameEn}'s bluff and forced a stand-down`,
        { actorId }
      );
      next = shiftUnderworldRep(
        next,
        30,
        `هيبة الردع أمام إنذار ${ult.fromNameAr}`,
        `Deterred ${ult.fromNameEn}'s extortion ultimatum without bloodshed`
      );
      return appendWarLog(
        next,
        'success',
        `كشفت خدعته! تراجع ${ult.fromNameAr} وابتلع تهديده أمام قوتك وحلفائك (+35 RP • عدم اعتداء 10 أيام بدون حرب)!`,
        `BLUFF CALLED! ${ult.fromNameEn} backed down in front of your power & allies (+35 RP • 10d NAP, zero war)!`
      );
    }

    return escalateUltimatumToWar({ ...state, prngState: r.nextState }, wf, ult, actorId);
  }

  return escalateUltimatumToWar(state, wf, ult, actorId);
}

// ============================================================================
// v4.6.0 SYMMETRIC WARFARE PARITY (Player Counterparts to ALL AI Don Tactics)
// ============================================================================

export interface SendUltimatumPreview {
  eligible: boolean;
  demandCash: number;
  foldLikelihoodAr: string;
  foldLikelihoodEn: string;
  cooldownLeft: number;
  lockReasonAr: string;
  lockReasonEn: string;
}

/** Preview for issuing a symmetric War Ultimatum to an AI Don (mirrors maybeIssueRivalUltimatum). */
export function getSendUltimatumPreview(
  state: GameState,
  targetRivalId: string,
  actorId: string = 'player'
): SendUltimatumPreview {
  const wf = normalizeWarfareState(state.warfare);
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const don = world.dons[targetRivalId];
  const cdLeft = Math.max(0, safeNonNegInt(wf.ultimatumCooldownUntil, 1) - state.day);
  const playerFp = getActiveFirepower(state);
  const demandCash = don
    ? computeElasticProgressiveValue(safeNonNeg(don.netWorth), 0.06, { floor: 10_000, roundStep: 100 })
    : 0;

  const powerRatio = don ? playerFp / Math.max(40, safeNonNeg(don.firepower, 80)) : 0;
  const foldThresh =
    don?.archetype === 'enforcer'
      ? 1.45
      : don?.archetype === 'ghost' || don?.archetype === 'snitch'
      ? 1.1
      : 1.25;
  const likelyFold = powerRatio >= foldThresh;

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
  } else if (areBloodAllies(wf, actorId, targetRivalId)) {
    lockReasonAr = 'لا يمكنك إرسال إنذار حربي لحليف الدم — افسخ التحالف أولًا.';
    lockReasonEn = 'Cannot send a War Ultimatum to your Blood Ally — break the alliance first.';
  } else if (hasActiveNap(wf, actorId, targetRivalId, state.day)) {
    lockReasonAr = 'تجمعكما معاهدة عدم اعتداء سارية حاليًا.';
    lockReasonEn = 'An active Non-Aggression Pact is currently in effect.';
  } else if (isAtWar(wf, actorId, targetRivalId, state.day)) {
    lockReasonAr = 'أنتم بالفعل في حالة حرب مفتوحة.';
    lockReasonEn = 'Already at open war with this Don.';
  } else if (isCommissionGraceActive(don, state.day)) {
    lockReasonAr = 'الدون تحت حصانة الوافد الجديد (Blood Law).';
    lockReasonEn = 'Don is protected by newcomer Blood Law Grace.';
  } else if (safeNonNegInt(don.disruptedDaysLeft) > 0) {
    lockReasonAr = 'الدون معطّل حاليًا.';
    lockReasonEn = 'Target Don is currently disrupted.';
  } else if (cdLeft > 0) {
    lockReasonAr = `انتظار الإنذارات: متبقٍ ${cdLeft} يوم.`;
    lockReasonEn = `Ultimatum cooldown: ${cdLeft}d remaining.`;
  } else if (playerFp < WARFARE_CONSTANTS.ultimatumMinDonFp) {
    lockReasonAr = `يتطلب قوة نارية ${WARFARE_CONSTANTS.ultimatumMinDonFp}+ FP (لديك ${playerFp}).`;
    lockReasonEn = `Requires ${WARFARE_CONSTANTS.ultimatumMinDonFp}+ FP (you have ${playerFp}).`;
  } else if (safeNonNeg(don.netWorth) < 40_000) {
    lockReasonAr = 'ثروة الدون أقل من $40,000.';
    lockReasonEn = 'Target Don Net Worth is below $40,000.';
  }

  return {
    eligible: lockReasonEn === '',
    demandCash,
    foldLikelihoodAr: likelyFold ? 'مرجّح أن يدفع' : 'مرجّح أن يتحدّاك (حرب)',
    foldLikelihoodEn: likelyFold ? 'Likely Pays Tribute' : 'Likely Defies (War)',
    cooldownLeft: cdLeft,
    lockReasonAr,
    lockReasonEn,
  };
}

/** Symmetric Action #1: Send a War Ultimatum to a rival Don — Don rationally pays tribute or defies into War + gets Casus Belli! */
export function sendWarUltimatumToDon(
  state: GameState,
  targetRivalId: string,
  actorId: string = 'player'
): GameState {
  const prev = getSendUltimatumPreview(state, targetRivalId, actorId);
  if (!prev.eligible) return state;

  const wf = normalizeWarfareState(state.warfare);
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const don = world.dons[targetRivalId];
  if (!don) return state;

  const playerFp = getActiveFirepower(state);
  const powerRatio = playerFp / Math.max(40, safeNonNeg(don.firepower, 80));
  const foldThresh =
    don.archetype === 'enforcer'
      ? 1.45
      : don.archetype === 'ghost' || don.archetype === 'snitch'
      ? 1.1
      : 1.25;
  const nextUltCd = state.day + 10;

  if (powerRatio >= foldThresh) {
    const payout = Math.min(prev.demandCash, safeNonNeg(don.cash));
    const nextDonCash = Math.max(0, safeNonNeg(don.cash) - payout);
    const nextDonNw = Math.max(10_000, safeNonNeg(don.netWorth) - payout);
    const nextRel = Math.max(-100, don.relation - 35);

    let next: GameState = {
      ...state,
      dirtyCash: safeNonNeg(state.dirtyCash) + payout,
      rivals: state.rivals.map((r) =>
        r.id === targetRivalId
          ? {
              ...r,
              netWorth: nextDonNw,
              relation: nextRel,
              lastActionAr: `رضخ لإنذارك ودفع $${formatUsd(payout)} لتفادي الحرب.`,
              lastActionEn: `Folded to your ultimatum and paid $${formatUsd(payout)} to avoid war.`,
            }
          : r
      ),
      syndicateWorld: {
        ...world,
        dons: {
          ...world.dons,
          [targetRivalId]: {
            ...don,
            cash: nextDonCash,
            netWorth: nextDonNw,
            relation: nextRel,
            lastActionAr: `رضخ لإنذارك ودفع $${formatUsd(payout)} لتفادي الحرب.`,
            lastActionEn: `Folded to your ultimatum and paid $${formatUsd(payout)} to avoid war.`,
          },
        },
      },
      warfare: { ...wf, ultimatumCooldownUntil: nextUltCd },
    };
    next = shiftUnderworldRep(
      next,
      -45,
      `إنذار حرب وابتزاز ضد ${withDonTitleAr(don.nameAr)}`,
      `Issued War Ultimatum to ${withDonTitleEn(don.nameEn)}`
    );
    next = appendWarLog(
      next,
      'success',
      `رضخ ${withDonTitleAr(don.nameAr)} لإنذارك الحربي ودفع إتاوة $${formatUsd(payout)} لتفادي المواجهة!`,
      `${withDonTitleEn(don.nameEn)} folded to your War Ultimatum and paid $${formatUsd(payout)} tribute!`
    );
    return recordLedger(next, {
      category: 'empire',
      kind: 'war_ultimatum_tribute',
      cityId: state.cityId,
      cashDelta: payout,
      titleAr: `إتاوة إنذار حرب من ${don.nameAr}`,
      titleEn: `War Ultimatum Tribute from ${don.nameEn}`,
      detailAr: `دفع +$${formatUsd(payout)} لتفادي الحرب`,
      detailEn: `Paid +$${formatUsd(payout)} to avoid open war`,
      severity: 'positive',
    });
  }

  // Don defies -> Open Blood Feud + Don receives valid Casus Belli against player (100% symmetric!)
  const newWar: CartelWar = {
    id: `war-pult-${actorId}-${targetRivalId}-${state.day}`,
    actorA: actorId,
    actorB: targetRivalId,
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
    recentEvents: [],
    lastStrikeDay: state.day,
  };
  const rivalCb: CasusBelliRecord = {
    id: `cb-pult-${targetRivalId}-${actorId}-${state.day}`,
    victimId: targetRivalId,
    againstId: actorId,
    reasonAr: 'تحدّي إنذار حرب موجّه منك',
    reasonEn: 'Defied your War Ultimatum',
    createdDay: state.day,
    expiresDay: state.day + WARFARE_CONFIG.casusBelliDays,
    consumed: false,
  };
  const nextRel = Math.max(-100, don.relation - 45);
  return appendWarLog(
    {
      ...state,
      rivals: state.rivals.map((r) =>
        r.id === targetRivalId
          ? {
              ...r,
              relation: nextRel,
              lastActionAr: 'تحدّى إنذارك وأعلن حربًا مفتوحة ضدك!',
              lastActionEn: 'Defied your ultimatum and declared open Blood Feud!',
            }
          : r
      ),
      syndicateWorld: {
        ...world,
        dons: {
          ...world.dons,
          [targetRivalId]: {
            ...don,
            relation: nextRel,
            lastActionAr: 'تحدّى إنذارك وأعلن حربًا مفتوحة ضدك!',
            lastActionEn: 'Defied your ultimatum and declared open Blood Feud!',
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
    `تحدّى ${withDonTitleAr(don.nameAr)} إنذارك الحربي! اندلعت حرب مفتوحة لـ ${WARFARE_CONFIG.warDurationDays} يومًا وحصل على مبرر ثأر (Casus Belli) ضدك!`,
    `${withDonTitleEn(don.nameEn)} DEFIED your War Ultimatum! A ${WARFARE_CONFIG.warDurationDays}-day Blood Feud erupted and they gained valid Casus Belli!`
  );
}

export interface TacticalStrikePreview {
  eligible: boolean;
  winOddsPct: number;
  playerFp: number;
  enemyFp: number;
  opCost: number;
  estSpoils: number;
  homeTurfBonus: boolean;
  assassinationMode?: AssassinationMode;
  isCounterHit?: boolean;
  isPreemptive?: boolean;
  lockReasonAr: string;
  lockReasonEn: string;
}

/** Preview for springing a Mutual Turf Ambush on a warring Don currently inside your city/turf. */
export function getTurfAmbushPreview(
  state: GameState,
  targetRivalId: string,
  actorId: string = 'player'
): TacticalStrikePreview {
  const wf = normalizeWarfareState(state.warfare);
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const don = world.dons[targetRivalId];
  const freeEnf = getAvailableEnforcers(state);
  const basePlayerFp = getActiveFirepower(state);
  const hasOwnedTurf = Boolean(
    don &&
      ((state.assets || []).some((a) => a.cityId === don.cityId && a.sealedDaysLeft <= 0 && !a.mothballed) ||
        Boolean(state.stashHouses?.[don.cityId]))
  );
  const ambWar = getActiveWarBetween(wf, actorId, targetRivalId, state.day);
  const ambIsA = Boolean(ambWar && ambWar.actorA === actorId);
  const ambMyExh = ambWar ? (ambIsA ? safeNonNegInt(ambWar.exhaustionA) : safeNonNegInt(ambWar.exhaustionB)) : 0;
  const ambEnExh = ambWar ? (ambIsA ? safeNonNegInt(ambWar.exhaustionB) : safeNonNegInt(ambWar.exhaustionA)) : 0;
  const effPlayerFp = Math.max(1, Math.round(basePlayerFp * (hasOwnedTurf ? 1.2 : 1.0) * getWarExhaustionCombatMult(ambMyExh)));
  const enemyFp = don ? Math.max(45, Math.round(safeNonNeg(don.firepower, 80) * 0.85 * getWarExhaustionCombatMult(ambEnExh))) : 80;
  const winOdds = clamp(effPlayerFp / Math.max(1, effPlayerFp + enemyFp * 0.9), 0.2, 0.9);
  const estSpoils = don
    ? Math.min(safeNonNeg(don.cash), computeElasticProgressiveValue(safeNonNeg(don.cash), 0.12, { floor: 4_000, roundStep: 100 }))
    : 0;
  const cdLeft = Math.max(0, wf.raidCooldownUntil - state.day);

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
  } else if (!isAtWar(wf, actorId, targetRivalId, state.day)) {
    lockReasonAr = 'يتطلب وجود حرب مفتوحة مع الدون.';
    lockReasonEn = 'Requires an active Blood Feud war.';
  } else if (safeNonNegInt(don.disruptedDaysLeft) > 0) {
    lockReasonAr = 'الدون معطّل حاليًا.';
    lockReasonEn = 'Don is currently disrupted.';
  } else if (cdLeft > 0) {
    lockReasonAr = `تبريد العمليات: ${cdLeft}ي.`;
    lockReasonEn = `Ops cooldown: ${cdLeft}d.`;
  } else if (!canRaidFacilityLocally(state, don.cityId)) {
    const cname = CITY_MAP[don.cityId];
    lockReasonAr = `يتطلب التواجد أو وجود مخزن في ${cname?.nameAr || don.cityId} (موقع الدون).`;
    lockReasonEn = `Requires presence or Stash in ${cname?.nameEn || don.cityId} (Don location).`;
  } else if (freeEnf < 2) {
    lockReasonAr = `يتطلب 2+ مقاتلين أحرار (المتاح ${freeEnf}).`;
    lockReasonEn = `Needs 2+ free fighters (${freeEnf} free).`;
  }

  return {
    eligible: lockReasonEn === '',
    winOddsPct: Math.round(winOdds * 100),
    playerFp: effPlayerFp,
    enemyFp,
    opCost: 0,
    estSpoils,
    homeTurfBonus: hasOwnedTurf,
    lockReasonAr,
    lockReasonEn,
  };
}

/** Symmetric Action #2: Spring a Mutual Turf Ambush when a warring Don enters your city or Stash turf! */
export function springTurfAmbushOnDon(
  state: GameState,
  targetRivalId: string,
  actorId: string = 'player'
): GameState {
  const prev = getTurfAmbushPreview(state, targetRivalId, actorId);
  if (!prev.eligible) return state;

  const wf = normalizeWarfareState(state.warfare);
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const don = world.dons[targetRivalId];
  if (!don) return state;

  const diff = getDifficultyConfig(state.difficulty);
  const deployment = computeCombatDeployment(state);
  const gangAfterAmmo = applyKineticAmmoWear(state.gang, deployment, {
    ammoFraction: 0.45,
    conditionWear: 4,
  });

  const r = nextRand(((state.prngState ^ Math.imul(state.day + 31, 0x9e3779b9)) >>> 0) || 41);
  const victory = r.value < prev.winOddsPct / 100;
  const city = CITY_MAP[don.cityId];
  const nextCd = state.day + WARFARE_CONFIG.raidCooldownDays;
  const freeEnf = getAvailableEnforcers(state);

  if (victory) {
    const spoils = Math.min(prev.estSpoils, safeNonNeg(don.cash));
    const nextDonFp = Math.max(25, Math.round(safeNonNeg(don.firepower) * 0.78));
    const nextDonCash = Math.max(0, safeNonNeg(don.cash) - spoils);
    const nextDonNw = Math.max(0, safeNonNeg(don.netWorth) - spoils);
    const playerKia = r.value > (prev.winOddsPct / 100) * 0.65 ? Math.min(freeEnf - 1, 1) : 0;
    const nextGang = playerKia > 0 ? deductCombatUnits(normalizeGangState(gangAfterAmmo), playerKia) : gangAfterAmmo;
    const updatedWars = recordWarClash(wf.activeWars, {
      day: state.day,
      kind: 'ambush',
      attackerId: actorId,
      defenderId: targetRivalId,
      winnerId: actorId,
      cityId: don.cityId,
      casualtiesAttacker: playerKia,
      casualtiesDefender: 3,
      cashLooted: spoils,
      summaryAr: `كمين إقليمي ناجح ضد ${don.nameAr} في ${city?.nameAr || don.cityId} (+$${formatUsd(spoils)})`,
      summaryEn: `Successful Turf Ambush on ${don.nameEn} in ${city?.nameEn || don.cityId} (+$${formatUsd(spoils)})`,
    });

    let next: GameState = {
      ...state,
      prngState: r.nextState,
      dirtyCash: safeNonNeg(state.dirtyCash) + spoils,
      heat: clamp(roundTo(safeNonNeg(state.heat) + 10 * diff.heatGainMult, 1), 0, 100),
      gang: nextGang,
      assets: playerKia > 0 ? clampAssetGarrisons(state.assets, nextGang.enforcers, nextGang.combatUnits) : state.assets,
      rivals: state.rivals.map((rv) => {
        if (rv.id !== targetRivalId) return rv;
        const dLeft = Math.max(safeNonNegInt(rv.disruptedDaysLeft), 3);
        return {
          ...rv,
          netWorth: nextDonNw,
          disruptedDaysLeft: dLeft,
          lastActionAr: `وقع في كمين إقليمي — قوافله معطّلة (${dLeft}ي متبقية).`,
          lastActionEn: `Caught in Turf Ambush — supply convoys disrupted (${dLeft}d left).`,
        };
      }),
      syndicateWorld: {
        ...world,
        dons: {
          ...world.dons,
          [targetRivalId]: (() => {
            const dLeft = Math.max(safeNonNegInt(don.disruptedDaysLeft), 3);
            return {
              ...don,
              firepower: nextDonFp,
              enforcers: Math.max(1, Math.round(nextDonFp / 32)),
              cash: nextDonCash,
              netWorth: nextDonNw,
              disruptedDaysLeft: dLeft,
              lastActionAr: `وقع في كمين إقليمي — قوافله معطّلة (${dLeft}ي متبقية).`,
              lastActionEn: `Caught in Turf Ambush — supply convoys disrupted (${dLeft}d left).`,
            };
          })(),
        },
      },
      warfare: { ...wf, activeWars: updatedWars, raidCooldownUntil: nextCd },
    };
    next = addWantedPoints(next, Math.round(45 * diff.wantedGainMult), {
      identifyOnAdd: false,
      frontCoverApplies: true,
      godfatherApplies: true,
      actorId,
      agency: 'local_pd',
    });
    next = appendWarLog(
      next,
      'success',
      `كمين إقليمي ناجح! أوقعتَ رجال ${withDonTitleAr(don.nameAr)} في فخ بـ ${city?.nameAr || don.cityId} (-22% قوة نارية، تعطيل 3 أيام، وغنمت $${formatUsd(spoils)})!`,
      `TURF AMBUSH SUCCESS! Boxed ${don.nameEn}'s crew in ${city?.nameEn || don.cityId} (-22% FP, disrupted 3d, +$${formatUsd(spoils)} spoils)!`
    );
    return recordLedger(next, {
      category: 'gang',
      kind: 'war_turf_ambush_win',
      cityId: don.cityId,
      cashDelta: spoils,
      titleAr: `كمين إقليمي ناجح ضد ${don.nameAr}`,
      titleEn: `Turf Ambush Victory vs ${don.nameEn}`,
      detailAr: `غنائم +$${formatUsd(spoils)} • تعطيل الدون 3 أيام`,
      detailEn: `+$${formatUsd(spoils)} spoils • Don disrupted 3d`,
      severity: 'positive',
    });
  }

  // Ambush failed
  const loss = Math.min(freeEnf, Math.max(1, Math.min(2, Math.ceil(freeEnf * 0.2))));
  const nextGang = deductCombatUnits(normalizeGangState(gangAfterAmmo), loss);
  const updatedWars = recordWarClash(wf.activeWars, {
    day: state.day,
    kind: 'ambush',
    attackerId: actorId,
    defenderId: targetRivalId,
    winnerId: targetRivalId,
    cityId: don.cityId,
    casualtiesAttacker: loss,
    casualtiesDefender: 1,
    cashLooted: 0,
    summaryAr: `فشل كمينك الإقليمي ضد ${don.nameAr} (-${loss} مقاتل)`,
    summaryEn: `Your Turf Ambush on ${don.nameEn} was repelled (-${loss} KIA)`,
  });
  return appendWarLog(
    {
      ...state,
      prngState: r.nextState,
      heat: clamp(roundTo(safeNonNeg(state.heat) + 12 * diff.heatGainMult, 1), 0, 100),
      gang: nextGang,
      assets: clampAssetGarrisons(state.assets, nextGang.enforcers, nextGang.combatUnits),
      warfare: { ...wf, activeWars: updatedWars, raidCooldownUntil: nextCd },
    },
    'danger',
    `انقلب الكمين ضدك! صدّ حرس ${withDonTitleAr(don.nameAr)} الهجوم في ${city?.nameAr || don.cityId} وخسرت ${loss} مقاتلين.`,
    `TURF AMBUSH REPELLED! ${don.nameEn}'s escort fought out of your trap in ${city?.nameEn || don.cityId} (-${loss} KIA).`
  );
}

/** v5.1.0 Symmetric Assassination Preview (Direct Field Hit + Remote Hit Contract + Preemptive + Counter-Hit) */
export function getFieldAssassinationPreview(
  state: GameState,
  targetRivalId: string,
  actorId: string = 'player',
  requestedMode: 'auto' | AssassinationMode = 'auto'
): TacticalStrikePreview {
  const wf = normalizeWarfareState(state.warfare);
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const don = world.dons[targetRivalId];
  const diff = getDifficultyConfig(state.difficulty);
  const freeEnf = getAvailableEnforcers(state);
  const playerFp = getActiveFirepower(state);

  const isLocal = Boolean(don && canRaidFacilityLocally(state, don.cityId));
  const mode: AssassinationMode =
    requestedMode === 'auto' ? (isLocal ? 'direct' : 'remote') : requestedMode;

  const isCounterHit = Boolean(
    don && safeNonNegInt(wf.counterHitUntil?.[targetRivalId]) >= state.day
  );
  const atWar = Boolean(don && isAtWar(wf, actorId, targetRivalId, state.day));
  const isPreemptive = !atWar && !isCounterHit;

  const intelRec = wf.donIntel?.[targetRivalId];
  const hasReconOrMole = Boolean(
    intelRec &&
      (safeNonNegInt(intelRec.reconUntilDay) >= state.day ||
        safeNonNegInt(intelRec.moleUntilDay) >= state.day)
  );
  const hasMole = Boolean(intelRec && safeNonNegInt(intelRec.moleUntilDay) >= state.day);
  const hasIntelLock = Boolean(
    isCounterHit ||
      hasReconOrMole ||
      (don && (don.sponsorId === actorId || don.relation >= 15))
  );

  const activeSites = don ? don.assets.filter((a) => a.sealedDaysLeft <= 0).length : 0;
  const totalSiteGarrison = don
    ? don.assets
        .filter((a) => a.sealedDaysLeft <= 0)
        .reduce((s, a) => s + safeNonNegInt(a.garrison), 0)
    : 0;

  const normGangAssass = normalizeGangState(state.gang);
  const sniperStock = normGangAssass.arsenal.sniper_50;
  const hasLoadedSniper = Boolean(
    sniperStock &&
      sniperStock.qty > 0 &&
      sniperStock.ammo > 0 &&
      safeNonNeg(sniperStock.condition) > getEffectiveJamCutoff(normGangAssass)
  );
  const modeAttMult = (mode === 'remote' ? 0.9 : 1.0) * (hasLoadedSniper ? 1.18 : 1.0);
  const intelDefMult = hasMole ? 0.82 : hasReconOrMole ? 0.92 : 1.0;

  const hitWar = getActiveWarBetween(wf, actorId, targetRivalId, state.day);
  const hitIsA = Boolean(hitWar && hitWar.actorA === actorId);
  const hitMyExh = hitWar ? (hitIsA ? safeNonNegInt(hitWar.exhaustionA) : safeNonNegInt(hitWar.exhaustionB)) : 0;
  const hitEnExh = hitWar ? (hitIsA ? safeNonNegInt(hitWar.exhaustionB) : safeNonNegInt(hitWar.exhaustionA)) : 0;
  const effectivePlayerFp = Math.max(1, Math.round(playerFp * modeAttMult * getWarExhaustionCombatMult(hitMyExh)));
  const enemyFp = don
    ? Math.max(
        80,
        Math.round(
          (safeNonNeg(don.firepower, 80) * 0.95 + activeSites * 95 + totalSiteGarrison * 35) *
            diff.warAggressionMult *
            intelDefMult *
            getWarExhaustionCombatMult(hitEnExh)
        )
      )
    : 120;

  const baseOdds = effectivePlayerFp / Math.max(1, effectivePlayerFp + enemyFp * 0.95);
  const counterBonus = isCounterHit ? DIPLOMACY_CONFIG.counterHitOddsBonusPct / 100 : 0;
  const winOdds = clamp(baseOdds + counterBonus, 0.12, 0.88);

  const opCost = don ? getAssassinationCost(state, don, mode, actorId) : 0;
  const estSpoils = don ? Math.round(safeNonNeg(don.cash) * 0.45) : 0;

  const raidCdLeft = Math.max(0, wf.raidCooldownUntil - state.day);
  const remoteCdLeft = Math.max(0, safeNonNegInt(wf.assassinationCooldownUntil, 1) - state.day);
  const totalFunds = safeNonNeg(state.dirtyCash) + safeNonNeg(state.cleanCash) + safeNonNeg(state.bank?.checking);

  let lockReasonAr = '';
  let lockReasonEn = '';
  if (!getModeConfig(state.gameMode).allowSyndicateElimination) {
    lockReasonAr = 'متاح في وضع حرب الكارتيلات فقط.';
    lockReasonEn = 'Cartel War mode only.';
  } else if (isActionCrisisLocked(state) || isLayingLow(state)) {
    lockReasonAr = 'مقفل أثناء الأزمات أو الاختفاء.';
    lockReasonEn = 'Locked during crisis or Go Dark.';
  } else if (!don) {
    lockReasonAr = 'الهدف غير موجود.';
    lockReasonEn = 'Target Don not found.';
  } else if (areBloodAllies(wf, actorId, targetRivalId)) {
    lockReasonAr = 'حليف دم! افسخ التحالف أولًا قبل محاولة اغتياله.';
    lockReasonEn = 'Blood Ally! Break your Blood Alliance first before assassinating them.';
  } else if (hasActiveNap(wf, actorId, targetRivalId, state.day)) {
    lockReasonAr = 'معاهدة عدم اعتداء سارية! انتظر انتهاءها قبل تنفيذ عملية اغتيال.';
    lockReasonEn = 'Active Non-Aggression Pact! Wait until it expires before launching an assassination.';
  } else if (
    isCommissionGraceActive(don, state.day) &&
    !isCounterHit &&
    !hasValidCasusBelli(wf, actorId, targetRivalId, state.day)
  ) {
    lockReasonAr = 'تحت حصانة الدم للوافد الجديد (14 يومًا).';
    lockReasonEn = 'Protected by 14-day newcomer Blood Law Grace.';
  } else if (mode === 'direct' && raidCdLeft > 0) {
    lockReasonAr = `تبريد العمليات: ${raidCdLeft}ي.`;
    lockReasonEn = `Ops cooldown: ${raidCdLeft}d.`;
  } else if (mode === 'remote' && (raidCdLeft > 0 || remoteCdLeft > 0)) {
    const waitD = Math.max(raidCdLeft, remoteCdLeft);
    lockReasonAr = `تبريد عقود الاغتيال عن بُعد: ${waitD}ي.`;
    lockReasonEn = `Remote Hit Contract cooldown: ${waitD}d.`;
  } else if (mode === 'direct' && !isLocal) {
    const cname = CITY_MAP[don.cityId];
    lockReasonAr = `يتطلب التواجد أو مخزن في ${cname?.nameAr || don.cityId} (أو استخدم عقدًا عن بُعد بالاستطلاع).`;
    lockReasonEn = `Requires presence or Stash in ${cname?.nameEn || don.cityId} (or use Remote Hit with Recon).`;
  } else if (mode === 'remote' && !hasIntelLock) {
    lockReasonAr = 'عقد الاغتيال عن بُعد يتطلب تثبيت موقع الدون عبر الاستطلاع (Recon) أو مخبر كارتيل (Intel Lv.2+).';
    lockReasonEn = 'Remote Hit Contract requires locking target location via Field Recon or Cartel Mole (Intel Lv.2+).';
  } else if (freeEnf < 3) {
    lockReasonAr = `يتطلب 3+ مقاتلين أحرار (المتاح ${freeEnf}).`;
    lockReasonEn = `Needs 3+ free fighters (${freeEnf} free).`;
  } else if (totalFunds < opCost) {
    lockReasonAr = `تحتاج $${formatUsd(opCost)} (نسبة من الثروة) لتمويل عقد الاغتيال.`;
    lockReasonEn = `Need $${formatUsd(opCost)} (ratio-scaled) to fund assassination hit.`;
  }

  return {
    eligible: lockReasonEn === '',
    winOddsPct: Math.round(winOdds * 100),
    playerFp: effectivePlayerFp,
    enemyFp,
    opCost,
    estSpoils,
    homeTurfBonus: isLocal,
    assassinationMode: mode,
    isCounterHit,
    isPreemptive,
    lockReasonAr,
    lockReasonEn,
  };
}

/** v5.1.0 Symmetric Assassination Execution (Direct / Remote / Preemptive / Counter-Hit) */
export function executeFieldAssassination(
  state: GameState,
  targetRivalId: string,
  actorId: string = 'player',
  requestedMode: 'auto' | AssassinationMode = 'auto'
): GameState {
  const prev = getFieldAssassinationPreview(state, targetRivalId, actorId, requestedMode);
  if (!prev.eligible) return state;

  const paid = spendWarFunds(state, prev.opCost);
  if (!paid) return state;

  const wf = normalizeWarfareState(state.warfare);
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const don = world.dons[targetRivalId];
  if (!don) return state;

  const mode: AssassinationMode = prev.assassinationMode ?? 'direct';
  const diff = getDifficultyConfig(state.difficulty);
  const deployment = computeCombatDeployment(state);
  const gangAfterAmmo = applyKineticAmmoWear(state.gang, deployment, {
    ammoFraction: 0.65,
    conditionWear: 7,
  });

  const r = nextRand(((state.prngState ^ Math.imul(state.day + 53, 0x85ebca6b)) >>> 0) || 173);
  const victory = r.value < prev.winOddsPct / 100;
  const city = CITY_MAP[don.cityId];
  const nextRaidCd = state.day + WARFARE_CONFIG.raidCooldownDays;
  const nextAssassCd =
    mode === 'remote'
      ? state.day + DIPLOMACY_CONFIG.remoteAssassinationCooldownDays
      : Math.max(safeNonNegInt(wf.assassinationCooldownUntil, 1), nextRaidCd);
  const freeEnf = getAvailableEnforcers(state);
  const nextCounterHit = { ...(wf.counterHitUntil || {}) };
  delete nextCounterHit[targetRivalId];

  const sanctionedTarget = isActorCouncilSanctioned(state.council, targetRivalId, state.day);
  const hasJustCause =
    Boolean(prev.isCounterHit) ||
    hasValidCasusBelli(wf, actorId, targetRivalId, state.day) ||
    sanctionedTarget;
  const brokePax = isPaxMafiosaActive(state.council, state.day) && !sanctionedTarget;
  const brokeGrace = isCommissionGraceActive(don, state.day) && !hasJustCause;
  const nextSanctionedUntil = brokeGrace
    ? Math.max(wf.sanctionedUntilDay, state.day + WARFARE_CONFIG.graceBreakSanctionDays)
    : wf.sanctionedUntilDay;

  const consumedGrievances = wf.grievances.map((gr) => ({ ...gr }));
  if (hasJustCause) {
    const idxG = consumedGrievances.findIndex(
      (gr) => !gr.consumed && gr.expiresDay >= state.day && gr.victimId === actorId && gr.againstId === targetRivalId
    );
    if (idxG !== -1) consumedGrievances[idxG].consumed = true;
  }

  const labelAr = prev.isCounterHit
    ? 'رد اغتيال انتقامي'
    : mode === 'remote'
    ? 'عقد اغتيال عن بُعد'
    : 'اغتيال ميداني مباشر';
  const labelEn = prev.isCounterHit
    ? 'Retaliatory Counter-Hit'
    : mode === 'remote'
    ? 'Remote Hit Contract'
    : 'Direct Field Assassination';

  if (victory) {
    const spoils = prev.estSpoils;
    let next: GameState = {
      ...state,
      prngState: r.nextState,
      dirtyCash: paid.dirtyCash + spoils,
      cleanCash: paid.cleanCash,
      bank: { ...state.bank, checking: paid.checking },
      heat: clamp(
        roundTo(safeNonNeg(state.heat) + (mode === 'remote' ? 20 : 24) * diff.heatGainMult, 1),
        0,
        100
      ),
      gang: gangAfterAmmo,
      warfare: {
        ...wf,
        raidCooldownUntil: nextRaidCd,
        assassinationCooldownUntil: nextAssassCd,
        sanctionedUntilDay: nextSanctionedUntil,
        grievances: consumedGrievances,
        counterHitUntil: nextCounterHit,
      },
    };
    next = addWantedPoints(next, Math.round((mode === 'remote' ? 115 : 130) * diff.wantedGainMult), {
      identifyOnAdd: true,
      frontCoverApplies: false,
      godfatherApplies: true,
      actorId,
      agency: 'fbi',
    });
    if (brokePax || brokeGrace) {
      next = applyWarfareUnderworldStanding(next, {
        brokePax,
        brokeGrace,
        hasJustCause,
        unprovokedDelta: prev.isPreemptive ? -220 : 0,
        paxAr: `خرق هدنة المجلس العليا (Pax Mafiosa) باغتيال ${withDonTitleAr(don.nameAr)}`,
        paxEn: `Broke Pax Mafiosa Commission Ceasefire by assassinating ${withDonTitleEn(don.nameEn)}`,
        graceAr: `خرق حصانة الدم ضد ${withDonTitleAr(don.nameAr)} (عقوبة مجلس 15 يومًا!)`,
        graceEn: `Violated Blood Law Grace against ${withDonTitleEn(don.nameEn)} (15d Commission Sanction!)`,
        honorAr: `${labelAr} مشروع ضد ${withDonTitleAr(don.nameAr)}`,
        honorEn: `Justified ${labelEn} on ${withDonTitleEn(don.nameEn)}`,
        unprovokedAr: `اغتيال استباقي غادر ضد ${withDonTitleAr(don.nameAr)}`,
        unprovokedEn: `Unprovoked preemptive assassination of ${withDonTitleEn(don.nameEn)}`,
      });
    } else if (prev.isCounterHit || hasJustCause) {
      next = shiftUnderworldRep(
        next,
        90,
        `${labelAr} مشروع ضد ${withDonTitleAr(don.nameAr)}`,
        `Justified ${labelEn} on ${withDonTitleEn(don.nameEn)}`
      );
    } else if (prev.isPreemptive) {
      next = shiftUnderworldRep(
        next,
        -220,
        `اغتيال استباقي غادر ضد ${withDonTitleAr(don.nameAr)}`,
        `Unprovoked preemptive assassination of ${withDonTitleEn(don.nameEn)}`
      );
    }
    next = awardReputation(
      next,
      140,
      `${labelAr} ضد ${withDonTitleAr(don.nameAr)}`,
      `${labelEn} of ${withDonTitleEn(don.nameEn)}`,
      { actorId, milestoneKey: `field_hit_${targetRivalId}` }
    );
    next = recordLedger(next, {
      category: 'gang',
      kind: 'war_field_assassination_win',
      cityId: don.cityId,
      cashDelta: spoils - prev.opCost,
      titleAr: `${labelAr} ناجح: ${don.nameAr}`,
      titleEn: `${labelEn} Success: ${don.nameEn}`,
      detailAr: `تكلفة -$${formatUsd(prev.opCost)} • غنائم +$${formatUsd(spoils)}`,
      detailEn: `Cost -$${formatUsd(prev.opCost)} • Spoils +$${formatUsd(spoils)}`,
      severity: 'positive',
    });
    next = applyDiplomaticRippleOnHostility(next, targetRivalId, actorId, 'heavy');
    return eliminateSyndicateDon(
      next,
      targetRivalId,
      `${labelAr} في ${city?.nameAr || don.cityId} (+$${formatUsd(spoils)})`,
      `${labelEn} in ${city?.nameEn || don.cityId} (+$${formatUsd(spoils)})`,
      actorId
    );
  }

  const loss = applyMedicCasualtyReduction(Math.min(freeEnf, Math.max(2, Math.ceil(freeEnf * 0.25))), state.gang?.hasMedic);
  const nextGang = deductCombatUnits(normalizeGangState(gangAfterAmmo), loss);
  const nextWars = [...wf.activeWars];
  const nextGrievances = [...consumedGrievances];
  if (!isAtWar(wf, actorId, targetRivalId, state.day)) {
    nextWars.push({
      id: `war-assass-${actorId}-${targetRivalId}-${state.day}`,
      actorA: actorId,
      actorB: targetRivalId,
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
    nextGrievances.push({
      id: `cb-assass-${targetRivalId}-${actorId}-${state.day}`,
      victimId: targetRivalId,
      againstId: actorId,
      reasonAr: 'نجا من محاولة اغتيال فاشلة دبرتها ضده',
      reasonEn: 'Survived a failed assassination contract you ordered',
      createdDay: state.day,
      expiresDay: state.day + WARFARE_CONFIG.casusBelliDays,
      consumed: false,
    });
  }
  const updatedWars = recordWarClash(nextWars, {
    day: state.day,
    kind: 'stronghold',
    attackerId: actorId,
    defenderId: targetRivalId,
    winnerId: targetRivalId,
    cityId: don.cityId,
    casualtiesAttacker: loss,
    casualtiesDefender: 1,
    cashLooted: 0,
    summaryAr: `فشل ${labelAr} ضد ${don.nameAr} (-${loss} مقاتل)`,
    summaryEn: `${labelEn} on ${don.nameEn} failed (-${loss} KIA)`,
  });

  const nextRel = Math.max(-100, don.relation - 60);
  let failed: GameState = {
    ...state,
    prngState: r.nextState,
    dirtyCash: paid.dirtyCash,
    cleanCash: paid.cleanCash,
    bank: { ...state.bank, checking: paid.checking },
    heat: clamp(roundTo(safeNonNeg(state.heat) + 20 * diff.heatGainMult, 1), 0, 100),
    gang: nextGang,
    assets: clampAssetGarrisons(state.assets, nextGang.enforcers, nextGang.combatUnits),
    rivals: state.rivals.map((rv) => (rv.id === targetRivalId ? { ...rv, relation: nextRel } : rv)),
    syndicateWorld: {
      ...world,
      dons: { ...world.dons, [targetRivalId]: { ...don, relation: nextRel } },
    },
    warfare: {
      ...wf,
      activeWars: updatedWars,
      grievances: nextGrievances.slice(-WARFARE_CONSTANTS.grievancesCap),
      raidCooldownUntil: nextRaidCd,
      assassinationCooldownUntil: nextAssassCd,
      counterHitUntil: nextCounterHit,
    },
  };
  if (prev.isPreemptive && !hasJustCause) {
    failed = shiftUnderworldRep(
      failed,
      -150,
      `محاولة اغتيال استباقية فاشلة ضد ${withDonTitleAr(don.nameAr)}`,
      `Failed preemptive assassination attempt on ${withDonTitleEn(don.nameEn)}`
    );
  }
  failed = addWantedPoints(failed, Math.round(100 * diff.wantedGainMult), {
    identifyOnAdd: true,
    frontCoverApplies: false,
    godfatherApplies: true,
    actorId,
    agency: 'fbi',
  });
  failed = appendWarLog(
    failed,
    'danger',
    `فشل ${labelAr} ضد ${don.nameAr} في ${city?.nameAr || don.cityId}! خسر فريقك ${loss} مقاتلين واشتعلت حرب ثأر (فرصة النجاح كانت ${prev.winOddsPct}%).`,
    `${labelEn.toUpperCase()} FAILED vs ${don.nameEn} in ${city?.nameEn || don.cityId}! Lost ${loss} fighters & sparked Blood Feud (odds were ${prev.winOddsPct}%).`
  );
  failed = recordLedger(failed, {
    category: 'gang',
    kind: 'war_field_assassination_fail',
    cityId: don.cityId,
    cashDelta: -prev.opCost,
    titleAr: `فشل ${labelAr}: ${don.nameAr}`,
    titleEn: `${labelEn} Failed: ${don.nameEn}`,
    detailAr: `خسارة -$${formatUsd(prev.opCost)} و-${loss} مقاتلين`,
    detailEn: `Lost -$${formatUsd(prev.opCost)} & -${loss} KIA`,
    severity: 'danger',
  });
  return applyDiplomaticRippleOnHostility(failed, targetRivalId, actorId, 'light');
}

/** Preview for Intercepting a rival Don's active trade convoy in their current city. */
export function getConvoyInterceptPreview(
  state: GameState,
  targetRivalId: string,
  actorId: string = 'player'
): TacticalStrikePreview {
  const wf = normalizeWarfareState(state.warfare);
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const don = world.dons[targetRivalId];
  const freeEnf = getAvailableEnforcers(state);
  const playerFp = getActiveFirepower(state);
  const convWar = getActiveWarBetween(wf, actorId, targetRivalId, state.day);
  const convIsA = Boolean(convWar && convWar.actorA === actorId);
  const convMyExh = convWar ? (convIsA ? safeNonNegInt(convWar.exhaustionA) : safeNonNegInt(convWar.exhaustionB)) : 0;
  const convEnExh = convWar ? (convIsA ? safeNonNegInt(convWar.exhaustionB) : safeNonNegInt(convWar.exhaustionA)) : 0;
  const effConvPlayerFp = Math.max(1, Math.round(playerFp * getWarExhaustionCombatMult(convMyExh)));
  const enemyFp = don ? Math.max(50, Math.round(safeNonNeg(don.firepower, 80) * 0.55 * getWarExhaustionCombatMult(convEnExh))) : 60;
  const winOdds = clamp((effConvPlayerFp / Math.max(1, effConvPlayerFp + enemyFp)) * 1.15, 0.2, 0.9);
  const estSpoils = don
    ? Math.min(safeNonNeg(don.cash), computeElasticProgressiveValue(safeNonNeg(don.cash), 0.09, { floor: 3_000, roundStep: 100 }))
    : 0;
  const cdLeft = Math.max(0, wf.raidCooldownUntil - state.day);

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
  } else if (areBloodAllies(wf, actorId, targetRivalId)) {
    lockReasonAr = 'لا يمكنك اعتراض قوافل حليف الدم — افسخ التحالف أولًا.';
    lockReasonEn = 'Cannot intercept your Blood Ally’s convoys — break the alliance first.';
  } else if (safeNonNegInt(don.disruptedDaysLeft) > 0) {
    lockReasonAr = 'قوافل الدون متوقفة حاليًا (معطّل).';
    lockReasonEn = 'Don convoys halted (disrupted).';
  } else if (cdLeft > 0) {
    lockReasonAr = `تبريد العمليات: ${cdLeft}ي.`;
    lockReasonEn = `Ops cooldown: ${cdLeft}d.`;
  } else if (!canRaidFacilityLocally(state, don.cityId)) {
    const cname = CITY_MAP[don.cityId];
    lockReasonAr = `يتطلب التواجد أو مخزن في ${cname?.nameAr || don.cityId}.`;
    lockReasonEn = `Requires presence or Stash in ${cname?.nameEn || don.cityId}.`;
  } else if (freeEnf < 2) {
    lockReasonAr = `يتطلب 2+ مقاتلين أحرار (المتاح ${freeEnf}).`;
    lockReasonEn = `Needs 2+ free fighters (${freeEnf} free).`;
  }

  return {
    eligible: lockReasonEn === '',
    winOddsPct: Math.round(winOdds * 100),
    playerFp: effConvPlayerFp,
    enemyFp,
    opCost: 0,
    estSpoils,
    homeTurfBonus: false,
    lockReasonAr,
    lockReasonEn,
  };
}

/** Symmetric Action #4: Intercept a rival Don's supply convoy in their current city (mirrors AI Stash/Bulk Raids). */
export function interceptDonConvoy(
  state: GameState,
  targetRivalId: string,
  actorId: string = 'player'
): GameState {
  const prev = getConvoyInterceptPreview(state, targetRivalId, actorId);
  if (!prev.eligible) return state;

  const wf = normalizeWarfareState(state.warfare);
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const don = world.dons[targetRivalId];
  if (!don) return state;

  const diff = getDifficultyConfig(state.difficulty);
  const deployment = computeCombatDeployment(state);
  const gangAfterAmmo = applyKineticAmmoWear(state.gang, deployment, {
    ammoFraction: 0.35,
    conditionWear: 4,
  });

  const r = nextRand(((state.prngState ^ Math.imul(state.day + 43, 0x9e3779b9)) >>> 0) || 73);
  const victory = r.value < prev.winOddsPct / 100;
  const city = CITY_MAP[don.cityId];
  const nextCd = state.day + WARFARE_CONFIG.raidCooldownDays;
  const freeEnf = getAvailableEnforcers(state);
  const sanctionedTarget = isActorCouncilSanctioned(state.council, targetRivalId, state.day);
  const hasJustCause = sanctionedTarget || hasValidCasusBelli(wf, actorId, targetRivalId, state.day);
  const brokePax = isPaxMafiosaActive(state.council, state.day) && !sanctionedTarget;
  const brokeGrace = isCommissionGraceActive(don, state.day) && !hasJustCause;

  const lootCash = victory ? Math.min(prev.estSpoils, safeNonNeg(don.cash)) : 0;
  const specCommId = don.specialtyCommodities?.[0] || 'cocaine';
  const specComm = COMMODITY_MAP[specCommId];
  let stolenUnits = 0;
  const nextInventory = { ...state.inventory };
  const nextStashHouses = state.stashHouses ? { ...state.stashHouses } : {};
  if (victory && specComm) {
    const unitW = getSafeItemWeight(specComm.weight);
    if (state.cityId === don.cityId) {
      const freeW = Math.max(0, getCargoCapacity(state) - getCargoUsed(state.inventory));
      stolenUnits = Math.min(15, Math.floor((freeW + 1e-9) / Math.max(0.1, unitW)));
      if (stolenUnits > 0) {
        const existing = nextInventory[specCommId];
        const prevQty = safeNonNegInt(existing?.qty);
        const totalQty = prevQty + stolenUnits;
        nextInventory[specCommId] = {
          qty: totalQty,
          avgCost: prevQty > 0 ? Math.round((safeNonNeg(existing?.avgCost) * prevQty) / totalQty) : 0,
          purity: existing?.purity ?? 1.0,
        };
      }
    } else if (nextStashHouses[don.cityId]) {
      // Remote convoy intercept deposits cargo into that city's local Stash House (no cross-continent pocket teleport!)
      const sh = nextStashHouses[don.cityId];
      const shFreeW = Math.max(0, safeNonNeg(sh.capacity) - getStashUsedWeight(sh));
      stolenUnits = Math.min(15, Math.floor((shFreeW + 1e-9) / Math.max(0.1, unitW)));
      if (stolenUnits > 0) {
        const existing = sh.items[specCommId];
        const prevQty = safeNonNegInt(existing?.qty);
        const totalQty = prevQty + stolenUnits;
        nextStashHouses[don.cityId] = {
          ...sh,
          items: {
            ...sh.items,
            [specCommId]: {
              ...(existing || { dripEnabled: false }),
              qty: totalQty,
              avgCost: prevQty > 0 ? Math.round((safeNonNeg(existing?.avgCost) * prevQty) / totalQty) : 0,
              purity: existing?.purity ?? 1.0,
              dripEnabled: existing?.dripEnabled ?? false,
            },
          },
        };
      }
    }
  }

  const playerKia = victory ? 0 : Math.min(freeEnf, 1);
  const nextGang = playerKia > 0 ? deductCombatUnits(normalizeGangState(gangAfterAmmo), playerKia) : gangAfterAmmo;
  const nextDonCash = Math.max(0, safeNonNeg(don.cash) - lootCash);
  const nextDonNw = Math.max(0, safeNonNeg(don.netWorth) - lootCash);
  const nextRel = Math.max(-100, don.relation - 25);

  let nextWars = wf.activeWars;
  const alreadyWar = isAtWar(wf, actorId, targetRivalId, state.day);
  if (alreadyWar) {
    nextWars = recordWarClash(nextWars, {
      day: state.day,
      kind: 'convoy',
      attackerId: actorId,
      defenderId: targetRivalId,
      winnerId: victory ? actorId : targetRivalId,
      cityId: don.cityId,
      casualtiesAttacker: playerKia,
      casualtiesDefender: victory ? 2 : 0,
      cashLooted: lootCash,
      summaryAr: victory
        ? `اعتراض قافلة ${don.nameAr} في ${city?.nameAr || don.cityId} (+$${formatUsd(lootCash)}${stolenUnits > 0 ? ` + ${stolenUnits} ${specComm?.nameAr}` : ''})`
        : `صدّ حرس قافلة ${don.nameAr} كمينك في ${city?.nameAr || don.cityId}`,
      summaryEn: victory
        ? `Intercepted ${don.nameEn}'s convoy in ${city?.nameEn || don.cityId} (+$${formatUsd(lootCash)}${stolenUnits > 0 ? ` + ${stolenUnits}u ${specComm?.nameEn}` : ''})`
        : `${don.nameEn}'s convoy guards repelled your ambush in ${city?.nameEn || don.cityId}`,
    });
  }

  const nextSanctionedUntil = brokeGrace
    ? Math.max(wf.sanctionedUntilDay, state.day + WARFARE_CONFIG.graceBreakSanctionDays)
    : wf.sanctionedUntilDay;
  const nextPactsAfterConvoy = (wf.nonAggressionPacts || []).filter(
    (p) =>
      !((p.actorA === actorId && p.actorB === targetRivalId) || (p.actorA === targetRivalId && p.actorB === actorId))
  );
  const nextGrievancesAfterConvoy: CasusBelliRecord[] = [
    ...wf.grievances,
    {
      id: `cb-convoy-${targetRivalId}-${actorId}-${state.day}`,
      victimId: targetRivalId,
      againstId: actorId,
      reasonAr: 'اعتراض قافلة إمداد تابعة له',
      reasonEn: 'Intercepted one of their supply convoys',
      createdDay: state.day,
      expiresDay: state.day + WARFARE_CONFIG.casusBelliDays,
      consumed: false,
    },
  ].slice(-WARFARE_CONSTANTS.grievancesCap);

  let next: GameState = {
    ...state,
    prngState: r.nextState,
    dirtyCash: safeNonNeg(state.dirtyCash) + lootCash,
    heat: clamp(roundTo(safeNonNeg(state.heat) + (victory ? 8 : 10) * diff.heatGainMult, 1), 0, 100),
    inventory: nextInventory,
    stashHouses: nextStashHouses,
    gang: nextGang,
    assets: playerKia > 0 ? clampAssetGarrisons(state.assets, nextGang.enforcers, nextGang.combatUnits) : state.assets,
    rivals: state.rivals.map((rv) => {
      if (rv.id !== targetRivalId) return rv;
      const dLeft = victory ? Math.max(safeNonNegInt(rv.disruptedDaysLeft), 2) : rv.disruptedDaysLeft;
      return {
        ...rv,
        netWorth: nextDonNw,
        relation: nextRel,
        disruptedDaysLeft: dLeft,
        ...(victory
          ? {
              lastActionAr: `تعرّض لاعتراض قافلة — قوافله معطّلة (${dLeft}ي متبقية).`,
              lastActionEn: `Convoy intercepted — supply convoys disrupted (${dLeft}d left).`,
            }
          : {}),
      };
    }),
    syndicateWorld: {
      ...world,
      dons: {
        ...world.dons,
        [targetRivalId]: (() => {
          const dLeft = victory ? Math.max(safeNonNegInt(don.disruptedDaysLeft), 2) : don.disruptedDaysLeft;
          return {
            ...don,
            cash: nextDonCash,
            netWorth: nextDonNw,
            relation: nextRel,
            disruptedDaysLeft: dLeft,
            ...(victory
              ? {
                  lastActionAr: `تعرّض لاعتراض قافلة — قوافله معطّلة (${dLeft}ي متبقية).`,
                  lastActionEn: `Convoy intercepted — supply convoys disrupted (${dLeft}d left).`,
                }
              : {}),
          };
        })(),
      },
    },
    warfare: {
      ...wf,
      activeWars: nextWars,
      grievances: nextGrievancesAfterConvoy,
      nonAggressionPacts: nextPactsAfterConvoy,
      raidCooldownUntil: nextCd,
      sanctionedUntilDay: nextSanctionedUntil,
    },
  };
  next = addWantedPoints(next, Math.round(35 * diff.wantedGainMult), {
    identifyOnAdd: false,
    frontCoverApplies: true,
    godfatherApplies: true,
    actorId,
    agency: 'local_pd',
  });
  next = applyWarfareUnderworldStanding(next, {
    brokePax,
    brokeGrace,
    hasJustCause,
    unprovokedDelta: -85,
    paxAr: `خرق هدنة المجلس باعتراض قافلة ${don.nameAr}`,
    paxEn: `Broke Pax Mafiosa by intercepting ${don.nameEn}'s convoy`,
    graceAr: `خرق حصانة الدم ضد ${don.nameAr}`,
    graceEn: `Violated Blood Law Grace against ${don.nameEn}`,
    honorAr: `اعتراض قافلة عدو مشروع (${don.nameAr})`,
    honorEn: `Justified convoy strike on ${don.nameEn}`,
    unprovokedAr: `اعتراض قافلة ${don.nameAr} بدون مبرر`,
    unprovokedEn: `Unprovoked convoy heist on ${don.nameEn}`,
  });
  next = appendWarLog(
    next,
    victory ? 'success' : 'danger',
    victory
      ? `اعتراض قافلة ناجح! استوليت على $${formatUsd(lootCash)}${stolenUnits > 0 ? ` و${stolenUnits} وحدة ${specComm?.nameAr}` : ''} من شحنة ${don.nameAr} في ${city?.nameAr || don.cityId}!`
      : `فشل اعتراض قافلة ${don.nameAr} في ${city?.nameAr || don.cityId} وخسرت مقاتلًا!`,
    victory
      ? `CONVOY INTERCEPTED! Seized $${formatUsd(lootCash)}${stolenUnits > 0 ? ` & ${stolenUnits}u ${specComm?.nameEn}` : ''} from ${don.nameEn} in ${city?.nameEn || don.cityId}!`
      : `CONVOY HEIST REPELLED! ${don.nameEn}'s guards fought off your crew in ${city?.nameEn || don.cityId} (-1 KIA).`
  );
  return recordLedger(next, {
    category: 'gang',
    kind: victory ? 'war_convoy_win' : 'war_convoy_fail',
    cityId: don.cityId,
    ...(lootCash > 0 ? { cashDelta: lootCash } : {}),
    titleAr: victory ? `اعتراض قافلة ${don.nameAr}` : `فشل اعتراض قافلة ${don.nameAr}`,
    titleEn: victory ? `Intercepted ${don.nameEn}'s Convoy` : `Convoy Ambush Repelled (${don.nameEn})`,
    detailAr: victory ? `غنائم +$${formatUsd(lootCash)} • +${stolenUnits} وحدة` : 'سقوط 1 مقاتل',
    detailEn: victory ? `+$${formatUsd(lootCash)} cash • +${stolenUnits}u cargo` : 'Lost 1 fighter',
    severity: victory ? 'positive' : 'danger',
  });
}

/** Symmetric Action #5: Demand War Reparations when holding Dominant momentum (+45+) in War Theater 2.0! */
export function demandWarReparations(
  state: GameState,
  rivalId: string,
  actorId: string = 'player'
): GameState {
  if (isActionCrisisLocked(state)) return state;
  const wf = normalizeWarfareState(state.warfare);
  const activeWar = wf.activeWars.find(
    (w) =>
      w.expiresDay >= state.day &&
      ((w.actorA === actorId && w.actorB === rivalId) ||
        (w.actorA === rivalId && w.actorB === actorId))
  );
  if (!activeWar) return state;
  if (getWarMomentumStatus(activeWar, actorId).band !== 'dominant') return state;

  const reparations = getWarReparationsAmount(state, rivalId, actorId);
  if (reparations <= 0) return state;

  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const don = world.dons[rivalId];
  if (!don) return state;

  const actualPaid = Math.min(reparations, safeNonNeg(don.cash));
  const nextDonCash = Math.max(0, safeNonNeg(don.cash) - actualPaid);
  const nextDonNw = Math.max(0, safeNonNeg(don.netWorth) - actualPaid);
  const nextMarketControl = applySabotageMarketShareHit(
    state.marketControl,
    don.homeCityId,
    don.specialtyCommodities,
    rivalId,
    actorId
  );
  const archived = archiveResolvedWar(state, activeWar, 'reparations', actorId, actorId);
  const nextWars = wf.activeWars.filter((w) => w.id !== activeWar.id);

  let next: GameState = {
    ...state,
    dirtyCash: safeNonNeg(state.dirtyCash) + actualPaid,
    marketControl: nextMarketControl,
    rivals: state.rivals.map((rv) =>
      rv.id === rivalId
        ? {
            ...rv,
            netWorth: nextDonNw,
            lastActionAr: `دفع تعويضات حرب ($${formatUsd(actualPaid)}) وتنازل عن نفوذ محلي لإنهاء الحرب.`,
            lastActionEn: `Paid $${formatUsd(actualPaid)} in War Reparations & ceded local turf for peace.`,
          }
        : rv
    ),
    syndicateWorld: {
      ...world,
      dons: {
        ...world.dons,
        [rivalId]: {
          ...don,
          cash: nextDonCash,
          netWorth: nextDonNw,
          lastActionAr: `دفع تعويضات حرب ($${formatUsd(actualPaid)}) وتنازل عن نفوذ محلي لإنهاء الحرب.`,
          lastActionEn: `Paid $${formatUsd(actualPaid)} in War Reparations & ceded local turf for peace.`,
        },
      },
    },
    warfare: {
      ...wf,
      activeWars: nextWars,
      pendingPeaceOffer:
        wf.pendingPeaceOffer?.fromRivalId === rivalId ? null : wf.pendingPeaceOffer ?? null,
      warHistory: [archived, ...(wf.warHistory || [])].slice(0, 16),
    },
  };
  next = awardReputation(
    next,
    75,
    `فرض تعويضات حرب على ${withDonTitleAr(don.nameAr)}`,
    `Imposed War Reparations on ${withDonTitleEn(don.nameEn)}`,
    { actorId, milestoneKey: `reparations_${rivalId}_${state.day}` }
  );
  next = appendWarLog(
    next,
    'success',
    `سلام بفرض القوة! استسلم ${withDonTitleAr(don.nameAr)} لشروطك ودفع تعويضات حرب +$${formatUsd(actualPaid)} وتنازل عن حصة سوقية في معقله!`,
    `VICTOR'S PEACE! ${withDonTitleEn(don.nameEn)} paid +$${formatUsd(actualPaid)} in War Reparations & surrendered home-turf market share!`
  );
  return recordLedger(next, {
    category: 'empire',
    kind: 'war_reparations',
    cityId: don.homeCityId,
    cashDelta: actualPaid,
    titleAr: `تعويضات حرب من ${don.nameAr}`,
    titleEn: `War Reparations from ${don.nameEn}`,
    detailAr: `تعويضات +$${formatUsd(actualPaid)} + تنازل عن حصة سوقية`,
    detailEn: `+$${formatUsd(actualPaid)} reparations + home turf market share`,
    severity: 'positive',
  });
}

/** Symmetric Action #6: Order a sponsored Vassal (Rising Crew or Vassal Don) to execute a Proxy Strike (0 direct Heat/WP to player!). */
/** v5.2.0 Elastic Proxy Strike Cost: 2.5% of target Don's Net Worth (floor $10,000, zero flat ceiling). */
export function getProxyStrikeCost(
  targetDon: Pick<SyndicateActor, 'netWorth'> | undefined
): number {
  return computeElasticProgressiveValue(safeNonNeg(targetDon?.netWorth, 0), 0.025, {
    floor: SPONSORSHIP_CONFIG.proxyStrikeCost,
    roundStep: 500,
  });
}

export function orderVassalProxyStrike(
  state: GameState,
  vassalId: string,
  targetDonId: string,
  actorId: string = 'player'
): GameState {
  if (isActionCrisisLocked(state) || isLayingLow(state)) return state;
  if (!getModeConfig(state.gameMode).allowKineticWarfare) return state;
  if (vassalId === targetDonId) return state;

  const wf = normalizeWarfareState(state.warfare);
  if (state.day < safeNonNegInt(wf.proxyStrikeCooldownUntil, 1)) return state;

  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const isRising = Boolean(world.risingCrews[vassalId]);
  const vassal = isRising ? world.risingCrews[vassalId] : world.dons[vassalId];
  const targetDon = world.dons[targetDonId];
  if (!vassal || vassal.sponsorId !== actorId || !targetDon) return state;
  if (areBloodAllies(wf, actorId, targetDonId)) return state;
  if (hasActiveNap(wf, actorId, targetDonId, state.day)) return state;
  if (isCommissionGraceActive(targetDon, state.day)) return state;

  const cost = getProxyStrikeCost(targetDon);
  const paid = spendWarFunds(state, cost);
  if (!paid) return state;

  // Mafia 4.0 Realistic Proxy Skirmish Roll + Casualties + Exposure Probability
  const rRoll = nextRand(((state.prngState ^ Math.imul(state.day + 53, 0x85ebca6b)) >>> 0) || 311);
  const rExp = nextRand(rRoll.nextState);
  const vassalFp = Math.max(30, safeNonNeg(vassal.firepower, 60));
  const targetFp = Math.max(40, safeNonNeg(targetDon.firepower, 80));
  const winOdds = clamp(vassalFp / Math.max(1, vassalFp + targetFp * 0.85), 0.3, 0.88);
  const won = rRoll.value < winOdds;

  const targetFpMult = won ? 0.85 : 0.94;
  const vassalFpMult = won ? 0.92 : 0.78;
  const cashDrain = won
    ? Math.min(
        safeNonNeg(targetDon.cash),
        computeElasticProgressiveValue(safeNonNeg(targetDon.cash), 0.08, { floor: 0, roundStep: 100 })
      )
    : Math.min(
        safeNonNeg(targetDon.cash),
        computeElasticProgressiveValue(safeNonNeg(targetDon.cash), 0.025, { floor: 0, roundStep: 100 })
      );
  const exposureProb = isRising ? 0.14 : 0.22;
  const exposed = rExp.value < exposureProb;

  const nextTargetFp = Math.max(20, Math.round(targetFp * targetFpMult));
  const nextVassalFp = Math.max(20, Math.round(vassalFp * vassalFpMult));
  const nextTargetCash = Math.max(0, safeNonNeg(targetDon.cash) - cashDrain);
  const nextTargetNw = Math.max(0, safeNonNeg(targetDon.netWorth) - cashDrain);
  const nextTargetRel = exposed ? Math.max(-100, targetDon.relation - 25) : targetDon.relation;
  const nextVassal: SyndicateActor = {
    ...vassal,
    firepower: nextVassalFp,
    enforcers: Math.max(1, Math.round(nextVassalFp / 32)),
    cash: safeNonNeg(vassal.cash) + cashDrain,
    netWorth: safeNonNeg(vassal.netWorth) + cashDrain,
    sponsorLoyalty: Math.max(0, (vassal.sponsorLoyalty ?? 75) - SPONSORSHIP_CONFIG.proxyStrikeLoyaltyDrop),
    ambition: Math.min(100, (vassal.ambition ?? 20) + SPONSORSHIP_CONFIG.proxyStrikeAmbitionGain),
    lastActionAr: won
      ? `نجح في ضربة بالوكالة ضد ${targetDon.nameAr} (-15% FP)!`
      : `تراجع بعد اشتباك بالوكالة ضد ${targetDon.nameAr} (-6% FP للهدف).`,
    lastActionEn: won
      ? `Won a Proxy Strike against ${targetDon.nameEn} (-15% FP)!`
      : `Repelled in a Proxy skirmish vs ${targetDon.nameEn} (-6% target FP).`,
  };

  let nextWars = wf.activeWars;
  if (isAtWar(wf, actorId, targetDonId, state.day)) {
    nextWars = recordWarClash(nextWars, {
      day: state.day,
      kind: 'proxy',
      attackerId: actorId,
      defenderId: targetDonId,
      winnerId: won ? actorId : targetDonId,
      cityId: targetDon.homeCityId,
      casualtiesAttacker: won ? 1 : 2,
      casualtiesDefender: won ? 2 : 1,
      cashLooted: cashDrain,
      summaryAr: `ضربة بالوكالة عبر «${vassal.nameAr}» ضد ${targetDon.nameAr}`,
      summaryEn: `Proxy Strike via "${vassal.nameEn}" against ${targetDon.nameEn}`,
    });
  }

  const nextGrievances = exposed
    ? [
        ...wf.grievances,
        {
          id: `cb-proxyexp-${targetDonId}-${actorId}-${state.day}`,
          victimId: targetDonId,
          againstId: actorId,
          reasonAr: `كشف تمويلك لضربة بالوكالة عبر «${vassal.nameAr}»`,
          reasonEn: `Traced your Proxy Strike funding via "${vassal.nameEn}"`,
          createdDay: state.day,
          expiresDay: state.day + WARFARE_CONFIG.casusBelliDays,
          consumed: false,
        },
      ].slice(-WARFARE_CONSTANTS.grievancesCap)
    : wf.grievances;

  const nextProxyDisrupt = won ? Math.max(safeNonNegInt(targetDon.disruptedDaysLeft), 2) : safeNonNegInt(targetDon.disruptedDaysLeft);
  const proxyTargetActAr = `تعرّض لضربة بالوكالة — قوافله معطّلة (${nextProxyDisrupt}ي متبقية).`;
  const proxyTargetActEn = `Hit by Proxy Strike — supply convoys disrupted (${nextProxyDisrupt}d left).`;
  const nextDons = {
    ...world.dons,
    [targetDonId]: {
      ...targetDon,
      firepower: nextTargetFp,
      enforcers: Math.max(1, Math.round(nextTargetFp / 32)),
      cash: nextTargetCash,
      netWorth: nextTargetNw,
      relation: nextTargetRel,
      disruptedDaysLeft: nextProxyDisrupt,
      lastActionAr: proxyTargetActAr,
      lastActionEn: proxyTargetActEn,
    },
    ...(!isRising ? { [vassalId]: nextVassal } : {}),
  };
  const nextRising = isRising
    ? { ...world.risingCrews, [vassalId]: nextVassal }
    : world.risingCrews;

  const next = appendWarLog(
    {
      ...state,
      prngState: rExp.nextState,
      dirtyCash: paid.dirtyCash,
      cleanCash: paid.cleanCash,
      bank: { ...state.bank, checking: paid.checking },
      rivals: state.rivals.map((rv) =>
        rv.id === targetDonId
          ? {
              ...rv,
              netWorth: nextTargetNw,
              relation: nextTargetRel,
              disruptedDaysLeft: nextProxyDisrupt,
              lastActionAr: proxyTargetActAr,
              lastActionEn: proxyTargetActEn,
            }
          : rv.id === vassalId && !isRising
          ? { ...rv, netWorth: nextVassal.netWorth }
          : rv
      ),
      syndicateWorld: { ...world, dons: nextDons, risingCrews: nextRising },
      warfare: {
        ...wf,
        activeWars: nextWars,
        grievances: nextGrievances,
        proxyStrikeCooldownUntil: state.day + SPONSORSHIP_CONFIG.proxyStrikeCooldownDays,
      },
    },
    won ? 'success' : 'warn',
    `حرب بالوكالة! ${won ? 'نجح' : 'تراجع'} تابعك «${vassal.nameAr}» ضد ${targetDon.nameAr} (${won ? '-15%' : '-6%'} FP للهدف • 0% Heat عليك${exposed ? ' • تنبيه: انكشف تمويلك (-25 علاقة ومبرر ثأر)!' : ''})!`,
    `PROXY STRIKE! Your vassal "${vassal.nameEn}" ${won ? 'won' : 'was repelled'} vs ${targetDon.nameEn} (${won ? '-15%' : '-6%'} target FP • 0 Heat on you${exposed ? ' • EXPOSED (-25 rel & Casus Belli)!' : ''})!`
  );
  return recordLedger(next, {
    category: 'empire',
    kind: 'war_proxy_strike',
    cityId: targetDon.homeCityId,
    cashDelta: -cost,
    titleAr: `ضربة بالوكالة عبر ${vassal.nameAr}`,
    titleEn: `Proxy Strike via ${vassal.nameEn}`,
    detailAr: `ضد ${targetDon.nameAr} • تمويل -$${formatUsd(cost)} • 0% حرارة`,
    detailEn: `Targeted ${targetDon.nameEn} • -$${formatUsd(cost)} funding • 0 Heat`,
    severity: 'positive',
  });
}

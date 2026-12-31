import { COMMODITY_MAP, getEffectiveItemMarketCap } from '../data/commodities';
import { CITY_MAP, getRouteTravelMetrics } from '../data/cities';
import {
  CARGO_UPGRADES,
  FLEET_MODE_SPECS,
  FRONT_UPGRADES,
  RUNNER_RANKS,
  RUNNER_TIERS,
  STASH_HOUSE_TIERS,
  getSyndicateCustomsCover,
  normalizeGangState,
} from '../data/upgrades';
import { getTotalBankCreditOwed, getTotalUnderworldBorrowingOwed } from './bankingOverhaul';
import { getCouncilCustomsModifiers } from './councilDecrees';
import { getTradePactModifiers } from './treatyQueries';
import {
  clamp,
  getDifficultyConfig,
  roundTo,
  safeDivide,
  safeFinite,
  safeNonNeg,
} from './mathGuards';
import { GameState } from './types';
import { getPlayerUnderworldAlignment } from './underworld';
import {
  LAW_OPS3_CONFIG,
  MOLE_NETWORK_CONFIG,
  getAgencySuppression,
  getPlayerWantedStars,
  getWantedCustomsBonus,
  isMoleCustomsCorridorActive,
  isPortGreenlaneActive,
  isWantedNoFlyActive,
} from './wanted';
import { getCityCustomsEventModifiers } from './worldEvents';

export {
  MARKET_PRICING_CONSTANTS,
  generateCityPrices,
  getSupplyDemandPressure,
  getSyndicateMarketAccessMult,
  getThirstPriceMultiplier,
} from './marketPricing';
export type { SupplyDemandPressure } from './marketPricing';

/** Named market, valuation, saturation, masking, and customs constants (zero magic numbers). */
export const MARKET_CONSTANTS = {
  brokerTaxMax: 0.28,
  calmInfamyTaxScale: 0.5,
  defaultCargoCapacity: 100,
  liquidationEquityRatio: 0.55,
  precursorConservativeValue: 200,
  saturationCapMultiplier: 2.2,
  saturationMaxAbs: 0.65,
  saturationDailyRetention: 0.9,
  saturationPruneEpsilon: 0.005,
  supplyDepletionDailyRecovery: 0.2,
  supplyDepletionMax: 0.92,
  supplyDepletionPruneEpsilon: 0.01,
  supplyDepletionScarcityMaxBonus: 0.25,
  routeHeatBaseDailyDecay: 3,
  masking: {
    hotCustomsFactorMin: 1.0,
    minDecoyWeight: 40,
    minDecoyRatio: 2.5,
    baseReduction: 0.12,
    maxReduction: 0.2,
    ratioRampSpan: 1.5,
    bribeReductionShare: 0.5,
  },
  customs: {
    valueWeight: 0.6,
    peakWeight: 0.25,
    cargoWeight: 0.15,
    originRiskScale: 0.72,
    weightPenaltyDivisor: 350,
    weightPenaltyScale: 0.16,
    weightPenaltyCap: 0.32,
    heatPenaltyScale: 0.25,
    routeHeatScale: 0.006,
    routePenaltyCap: 0.4,
    airportWeightThreshold: 120,
    airportPenalty: 0.16,
    minCoverFloor: 0.2,
    bribeRiskMult: 0.45,
    minRisk: 0.03,
    maxRisk: 0.95,
    bribeRouteHeatScale: 0.015,
    bribeValueCutRate: 0.042,
    bribeTravelCostScale: 0.85,
    bribeWeightRate: 16,
    bribeMinCost: 1000,
    bribeRoundStep: 100,
  },
} as const;

const MASKING_DECOY_IDS = new Set<string>([
  'weed',
  'hashish',
  'spice',
  'xanax',
  'codeine',
  'shrooms',
]);

const HEAVY_AIRPORT_CITY_IDS = new Set<string>(['schiphol', 'hongkong']);

export function getRouteKey(cityA: string, cityB: string): string {
  return [cityA, cityB].sort().join('__');
}

export interface HeatTierEffects {
  tier: 'calm' | 'watched' | 'hunted' | 'most_wanted';
  customsBonus: number;
  bribeMult: number;
  brokerTax: number;
  internationalBlocked: boolean;
}

const HEAT_EFFECT_TIERS: readonly { minHeat: number; fx: HeatTierEffects }[] = [
  {
    minHeat: 80,
    fx: { tier: 'most_wanted', customsBonus: 0.28, bribeMult: 1.75, brokerTax: 0.16, internationalBlocked: true },
  },
  {
    minHeat: 60,
    fx: { tier: 'hunted', customsBonus: 0.18, bribeMult: 1.4, brokerTax: 0.1, internationalBlocked: false },
  },
  {
    minHeat: 35,
    fx: { tier: 'watched', customsBonus: 0.08, bribeMult: 1.2, brokerTax: 0, internationalBlocked: false },
  },
];

const CALM_HEAT_EFFECTS: HeatTierEffects = {
  tier: 'calm',
  customsBonus: 0,
  bribeMult: 1.0,
  brokerTax: 0,
  internationalBlocked: false,
};

export function getHeatEffects(heat: number): HeatTierEffects {
  const h = safeNonNeg(heat);
  for (const entry of HEAT_EFFECT_TIERS) {
    if (h >= entry.minHeat) return { ...entry.fx };
  }
  return { ...CALM_HEAT_EFFECTS };
}

export function isCrossBorderRoute(fromCityId: string, toCityId: string): boolean {
  const current = CITY_MAP[fromCityId];
  const target = CITY_MAP[toCityId];
  if (!current || !target) return false;
  return Boolean(current.isInternational || target.isInternational);
}

export interface BrokerTaxBreakdown {
  total: number;
  heatTax: number;
  underworldDelta: number;
  hostileTurfSurcharge: number;
  tradePactMult: number;
}

/** Market 4.0: Single Source of Truth for Broker Tax breakdown (Heat, Standing, Hostile Turf & Trade Pact). */
export function getBrokerTaxBreakdown(
  state: GameState,
  actorId: string = 'player'
): BrokerTaxBreakdown {
  const heatTax = getHeatEffects(state.heat).brokerTax;
  const rawUwDelta = safeFinite(getPlayerUnderworldAlignment(state).brokerTaxDelta, 0);
  const underworldDelta =
    heatTax === 0 && rawUwDelta > 0 ? rawUwDelta * MARKET_CONSTANTS.calmInfamyTaxScale : rawUwDelta;
  const activeWarEnemyIds = new Set(
    (state.warfare?.activeWars || [])
      .filter((w) => w.expiresDay >= state.day && (w.actorA === actorId || w.actorB === actorId))
      .map((w) => (w.actorA === actorId ? w.actorB : w.actorA))
  );
  let hostileTurfSurcharge = 0;
  if (activeWarEnemyIds.size > 0 && state.syndicateWorld?.dons) {
    for (const don of Object.values(state.syndicateWorld.dons)) {
      if (!activeWarEnemyIds.has(don.id) || safeNonNeg(don.disruptedDaysLeft) > 0) continue;
      if (
        don.homeCityId === state.cityId ||
        (don.assets || []).some((a) => a.cityId === state.cityId && safeNonNeg(a.sealedDaysLeft) <= 0)
      ) {
        hostileTurfSurcharge = 0.06;
        break;
      }
    }
  }
  const tradePactTaxMult = getTradePactModifiers(state, state.cityId, undefined, actorId).brokerTaxMult;
  const total = clamp(
    Number(((heatTax + underworldDelta + hostileTurfSurcharge) * tradePactTaxMult).toFixed(3)),
    0,
    MARKET_CONSTANTS.brokerTaxMax
  );
  return {
    total,
    heatTax,
    underworldDelta,
    hostileTurfSurcharge,
    tradePactMult: tradePactTaxMult,
  };
}

export function getEffectiveBrokerTax(state: GameState, actorId: string = 'player'): number {
  return getBrokerTaxBreakdown(state, actorId).total;
}

export function doesCustomsBribeApply(state: GameState, targetCityId: string): boolean {
  if (!isCrossBorderRoute(state.cityId, targetCityId)) return false;
  if (getCargoUsed(state.inventory) > 0) return true;
  const heatFx = getHeatEffects(state.heat);
  // v6.3.1 Fix: isWantedNoFlyActive already honors Fake Passport at 3★-4★ while staying true at 5★ Red Notice / Interpol Indictment!
  return isWantedNoFlyActive(state) || (heatFx.internationalBlocked && !state.gang.hasFakePassport);
}

export function getCargoUsed(inventory: GameState['inventory']): number {
  let used = 0;
  for (const [id, item] of Object.entries(inventory || {})) {
    const qty = safeNonNeg(item?.qty);
    const com = Object.hasOwn(COMMODITY_MAP, id) ? COMMODITY_MAP[id] : undefined;
    if (qty > 0 && com) {
      used += qty * com.weight;
    }
  }
  return roundTo(used, 2);
}

export function getCargoCapacity(state: GameState): number {
  const baseCap = CARGO_UPGRADES[state.cargoLevel]?.capacity ?? MARKET_CONSTANTS.defaultCargoCapacity;
  const norm = normalizeGangState(state.gang);
  const tierMult = RUNNER_TIERS[norm.runnerTier - 1]?.multiplier ?? 1.0;

  let rankCargo = 0;
  for (const r of RUNNER_RANKS) {
    rankCargo += safeNonNeg(norm.runnerUnits[r.id]) * r.cargoBonus;
  }

  const fleetSpec = FLEET_MODE_SPECS[state.fleetMode || 'balanced'] || FLEET_MODE_SPECS.balanced;
  return Math.max(40, Math.round((baseCap + Math.round(rankCargo * tierMult)) * fleetSpec.capMult));
}

function computeInventoryEquity(state: GameState): number {
  let total = 0;
  for (const [id, item] of Object.entries(state.inventory || {})) {
    const qty = safeNonNeg(item?.qty);
    if (qty <= 0) continue;
    const price = safeNonNeg(state.prices?.[id]?.price ?? COMMODITY_MAP[id]?.basePrice);
    const purity = safeNonNeg(item.purity, 1) || 1;
    total += qty * price * purity;
  }
  return total;
}

function computeAssetsEquity(state: GameState): number {
  let total = 0;
  for (const a of state.assets || []) {
    total += Math.round(safeNonNeg(a.investedCapEx) * MARKET_CONSTANTS.liquidationEquityRatio);
    const storedQty = safeNonNeg(a.storedQty);
    if (storedQty > 0) {
      const bp = safeNonNeg(COMMODITY_MAP[a.commodityId]?.basePrice ?? a.storedAvgCost);
      const purity = safeNonNeg(a.storedPurity, 1) || 1;
      total += Math.round(storedQty * bp * purity);
    }
  }
  return total;
}

function computeStashEquity(state: GameState): number {
  let total = 0;
  for (const house of Object.values(state.stashHouses || {})) {
    const isIntl = Boolean(CITY_MAP[house.cityId]?.isInternational);
    const lvl = Math.floor(clamp(house.level || 0, 0, STASH_HOUSE_TIERS.length));
    let investedCapEx = 0;
    for (let t = 0; t < lvl; t++) {
      investedCapEx += isIntl ? STASH_HOUSE_TIERS[t].intlCost : STASH_HOUSE_TIERS[t].localCost;
    }
    total += Math.round(investedCapEx * MARKET_CONSTANTS.liquidationEquityRatio);

    for (const [cid, item] of Object.entries(house.items || {})) {
      const qty = safeNonNeg(item?.qty);
      if (qty <= 0) continue;
      const refPrice =
        house.cityId === state.cityId
          ? safeNonNeg(state.prices?.[cid]?.price ?? COMMODITY_MAP[cid]?.basePrice)
          : safeNonNeg(COMMODITY_MAP[cid]?.basePrice);
      const purity = safeNonNeg(item.purity, 1) || 1;
      total += Math.round(qty * refPrice * purity);
    }
  }
  return total;
}

function computeListingsEquity(state: GameState, actorId: string): number {
  let total = 0;
  for (const l of state.wholesaleListings || []) {
    if (
      l.isHuman &&
      (l.sellerId === actorId || (actorId === 'player' && l.sellerId === 'self')) &&
      safeNonNeg(l.qty) > 0
    ) {
      total += Math.round(safeNonNeg(l.qty) * safeNonNeg(l.unitPrice));
    }
  }
  for (const gl of state.bulkMarket?.globalListings || []) {
    if (
      gl.isHuman &&
      (gl.sellerId === actorId || (actorId === 'player' && gl.sellerId === 'self')) &&
      safeNonNeg(gl.qty) > 0
    ) {
      if (gl.side === 'buy') {
        total += Math.round(safeNonNeg(gl.escrowCash, gl.qty * gl.unitPrice));
      } else {
        const refP =
          gl.originCityId === state.cityId
            ? safeNonNeg(state.prices?.[gl.commodityId]?.price ?? COMMODITY_MAP[gl.commodityId]?.basePrice)
            : safeNonNeg(COMMODITY_MAP[gl.commodityId]?.basePrice);
        const pur = safeNonNeg(gl.purity, 1) || 1;
        total += Math.round(safeNonNeg(gl.qty) * refP * pur);
      }
    }
  }
  return total;
}

export function getNetWorth(state: GameState, actorId: string = 'player'): number {
  const precursorValue = safeNonNeg(state.precursors) * MARKET_CONSTANTS.precursorConservativeValue;
  const cdTotal = (state.bank?.cds || []).reduce((sum, cd) => sum + safeNonNeg(cd.principal), 0);
  const bondTotal = (state.bank?.bonds || []).reduce((sum, b) => sum + safeNonNeg(b.principal), 0);
  const lendingEquity = Math.round(
    (state.bank?.lendingContracts || []).reduce(
      (sum, l) => sum + safeNonNeg(l.principal) * (l.status === 'defaulted' ? 0.45 : 1.0),
      0
    )
  );
  const bankCreditOwed = getTotalBankCreditOwed(state) + getTotalUnderworldBorrowingOwed(state);

  return Math.round(
    safeFinite(state.dirtyCash) +
      safeFinite(state.cleanCash) +
      safeFinite(state.bank?.checking) +
      safeFinite(state.bank?.offshore) +
      cdTotal +
      bondTotal +
      lendingEquity +
      computeInventoryEquity(state) +
      computeAssetsEquity(state) +
      computeStashEquity(state) +
      computeListingsEquity(state, actorId) +
      precursorValue -
      safeNonNeg(state.debt) -
      bankCreditOwed
  );
}

export function applyTradeSaturation(
  saturationMap: GameState['saturation'],
  cityId: string,
  commodityId: string,
  deltaQty: number
): GameState['saturation'] {
  const city = CITY_MAP[cityId];
  if (!city || !Number.isFinite(deltaQty) || deltaQty === 0) return saturationMap;
  const citySat = { ...(saturationMap?.[cityId] || {}) };
  const current = safeFinite(citySat[commodityId], 0);

  const itemCap = getEffectiveItemMarketCap(city, commodityId, 'demand');
  const impact = safeDivide(deltaQty, itemCap * MARKET_CONSTANTS.saturationCapMultiplier, 0);
  const next = clamp(
    current + impact,
    -MARKET_CONSTANTS.saturationMaxAbs,
    MARKET_CONSTANTS.saturationMaxAbs
  );
  citySat[commodityId] = roundTo(next, 3);

  return {
    ...saturationMap,
    [cityId]: citySat,
  };
}

export function decayAllSaturation(
  saturationMap: GameState['saturation'],
  daysPassed: number
): GameState['saturation'] {
  const safeDays = safeNonNeg(daysPassed);
  if (safeDays === 0) return saturationMap || {};
  const factor = Math.pow(MARKET_CONSTANTS.saturationDailyRetention, safeDays);
  const next: GameState['saturation'] = {};

  for (const [cityId, items] of Object.entries(saturationMap || {})) {
    const nextCity: Record<string, number> = {};
    for (const [cid, val] of Object.entries(items || {})) {
      const decayed = safeFinite(val, 0) * factor;
      if (Math.abs(decayed) > MARKET_CONSTANTS.saturationPruneEpsilon) {
        nextCity[cid] = roundTo(decayed, 3);
      }
    }
    next[cityId] = nextCity;
  }

  return next;
}

/**
 * v6.10.0 Persistent Supply Depletion Memory:
 * Records real shelf drawdown when the player or AI Dons buy/hoard stock in a city so
 * source cities gradually refill (~20%/day) instead of magically respawning 100% stock every trip.
 */
export function applySupplyDepletion(
  depletionMap: GameState['supplyDepletion'],
  cityId: string,
  commodityId: string,
  boughtQty: number,
  itemStockCap?: number
): Record<string, Record<string, number>> {
  const city = CITY_MAP[cityId];
  if (!city || !Number.isFinite(boughtQty) || boughtQty <= 0) {
    return depletionMap || {};
  }
  const cap = Math.max(
    8,
    itemStockCap && Number.isFinite(itemStockCap) && itemStockCap > 0
      ? itemStockCap
      : getEffectiveItemMarketCap(city, commodityId, 'stock')
  );
  const cityDep = { ...(depletionMap?.[cityId] || {}) };
  const current = clamp(safeFinite(cityDep[commodityId], 0), 0, MARKET_CONSTANTS.supplyDepletionMax);
  const delta = safeDivide(boughtQty, cap, 0) * 0.85;
  const nextVal = clamp(roundTo(current + delta, 3), 0, MARKET_CONSTANTS.supplyDepletionMax);
  if (nextVal > MARKET_CONSTANTS.supplyDepletionPruneEpsilon) {
    cityDep[commodityId] = nextVal;
  }
  return {
    ...(depletionMap || {}),
    [cityId]: cityDep,
  };
}

/** Daily natural production refill across all depleted city shelves (-20% depletion per day). */
export function decaySupplyDepletion(
  depletionMap: GameState['supplyDepletion'],
  daysPassed: number
): Record<string, Record<string, number>> {
  if (!depletionMap) return {};
  const safeDays = safeNonNeg(daysPassed);
  if (safeDays === 0) return depletionMap;
  const recovery = MARKET_CONSTANTS.supplyDepletionDailyRecovery * safeDays;
  const next: Record<string, Record<string, number>> = {};

  for (const [cityId, items] of Object.entries(depletionMap)) {
    const nextCity: Record<string, number> = {};
    for (const [cid, val] of Object.entries(items || {})) {
      const rem = roundTo(Math.max(0, safeFinite(val, 0) - recovery), 3);
      if (rem > MARKET_CONSTANTS.supplyDepletionPruneEpsilon) {
        nextCity[cid] = rem;
      }
    }
    if (Object.keys(nextCity).length > 0) {
      next[cityId] = nextCity;
    }
  }
  return next;
}

export function decayRouteHeat(
  routeHeat: Record<string, number> | undefined,
  daysPassed: number,
  bonusDecayPerDay: number = 0
): Record<string, number> {
  if (!routeHeat) return {};
  const safeDays = safeNonNeg(daysPassed);
  const perDay = MARKET_CONSTANTS.routeHeatBaseDailyDecay + safeNonNeg(bonusDecayPerDay);
  const next: Record<string, number> = {};
  for (const [key, val] of Object.entries(routeHeat)) {
    const decayed = Math.max(0, safeNonNeg(val) - perDay * safeDays);
    if (decayed > 0) next[key] = decayed;
  }
  return next;
}

export interface CargoMaskingAssessment {
  active: boolean;
  reductionFrac: number;
  reductionPct: number;
  hotWeight: number;
  decoyWeight: number;
  requiredDecoyWeight: number;
}

export function getCargoMaskingAssessment(
  inventory: GameState['inventory']
): CargoMaskingAssessment {
  const mk = MARKET_CONSTANTS.masking;
  let hotWeight = 0;
  let decoyWeight = 0;

  for (const [id, slot] of Object.entries(inventory || {})) {
    const qty = safeNonNeg(slot?.qty);
    const com = COMMODITY_MAP[id];
    if (qty <= 0 || !com) continue;
    const w = qty * com.weight;
    if (com.customsFactor >= mk.hotCustomsFactorMin) hotWeight += w;
    else if (MASKING_DECOY_IDS.has(id)) decoyWeight += w;
  }

  hotWeight = roundTo(hotWeight, 1);
  decoyWeight = roundTo(decoyWeight, 1);
  const requiredDecoyWeight =
    hotWeight > 0 ? Math.max(mk.minDecoyWeight, Math.round(hotWeight * mk.minDecoyRatio)) : 0;

  if (hotWeight <= 0 || decoyWeight < requiredDecoyWeight) {
    return {
      active: false,
      reductionFrac: 0,
      reductionPct: 0,
      hotWeight,
      decoyWeight,
      requiredDecoyWeight,
    };
  }

  const ratio = safeDivide(decoyWeight, Math.max(1, hotWeight), 0);
  const rawFrac = Math.min(
    mk.maxReduction,
    mk.baseReduction +
      Math.max(0, ratio - mk.minDecoyRatio) * ((mk.maxReduction - mk.baseReduction) / mk.ratioRampSpan)
  );
  const reductionFrac = roundTo(rawFrac, 3);
  return {
    active: true,
    reductionFrac,
    reductionPct: Math.round(reductionFrac * 100),
    hotWeight,
    decoyWeight,
    requiredDecoyWeight,
  };
}

function computeWeightedCustomsFactor(
  inventory: GameState['inventory'],
  cargoUsed: number
): number {
  const cu = MARKET_CONSTANTS.customs;
  let weightWeightedSum = 0;
  let valueWeightedSum = 0;
  let totalValue = 0;
  let peakFactor = 0;

  for (const [id, item] of Object.entries(inventory || {})) {
    const qty = safeNonNeg(item?.qty);
    const com = COMMODITY_MAP[id];
    if (qty <= 0 || !com) continue;
    const w = qty * com.weight;
    const purity = safeNonNeg(item.purity, 1) || 1;
    const v = qty * com.basePrice * purity;
    weightWeightedSum += w * com.customsFactor;
    valueWeightedSum += v * com.customsFactor;
    totalValue += v;
    if (com.customsFactor > peakFactor) peakFactor = com.customsFactor;
  }

  const weightAvg = safeDivide(weightWeightedSum, cargoUsed, 0);
  const valueAvg = totalValue > 0 ? safeDivide(valueWeightedSum, totalValue, weightAvg) : weightAvg;
  return valueAvg * cu.valueWeight + peakFactor * cu.peakWeight + weightAvg * cu.cargoWeight;
}

function computeCargoBaseValue(inventory: GameState['inventory']): number {
  let total = 0;
  for (const [id, item] of Object.entries(inventory || {})) {
    const qty = safeNonNeg(item?.qty);
    const com = COMMODITY_MAP[id];
    if (qty <= 0 || !com) continue;
    const purity = safeNonNeg(item.purity, 1) || 1;
    total += qty * com.basePrice * purity;
  }
  return total;
}

export function calculateCustomsRisk(
  state: GameState,
  targetCityId: string,
  withBribe: boolean,
  ignoreMoles: boolean = false
): number {
  if (!isCrossBorderRoute(state.cityId, targetCityId)) return 0;
  const cargoUsed = getCargoUsed(state.inventory);
  if (cargoUsed <= 0) return 0;

  const cu = MARKET_CONSTANTS.customs;
  const target = CITY_MAP[targetCityId];
  const current = CITY_MAP[state.cityId];
  if (!target || !current) return 0;

  const diff = getDifficultyConfig(state.difficulty);
  const heatFx = getHeatEffects(state.heat);
  const avgCustomsFactor = computeWeightedCustomsFactor(state.inventory, cargoUsed);

  const baseRisk = Math.max(target.customsBaseRisk, current.customsBaseRisk * cu.originRiskScale);
  const weightPenalty = Math.min(
    cu.weightPenaltyCap,
    (cargoUsed / cu.weightPenaltyDivisor) * cu.weightPenaltyScale
  );
  const wantedBonus = getWantedCustomsBonus(getPlayerWantedStars(state));
  const heatPenalty =
    (safeNonNeg(state.heat) / 100) * cu.heatPenaltyScale + heatFx.customsBonus + wantedBonus;
  const rHeat = safeNonNeg(state.routeHeat?.[getRouteKey(state.cityId, targetCityId)]);
  const routePenalty = Math.min(cu.routePenaltyCap, rHeat * cu.routeHeatScale);

  const isAirport = Boolean(target.traits?.heavyAirportPenalty || HEAVY_AIRPORT_CITY_IDS.has(targetCityId));
  const airportPenalty = isAirport && cargoUsed > cu.airportWeightThreshold ? cu.airportPenalty : 0;
  const evCustoms = getCityCustomsEventModifiers(state.mapEvents, targetCityId);
  const deaMoleSupp = ignoreMoles ? 0 : getAgencySuppression(state, 'customs_dea');
  const interpolMoleSupp = ignoreMoles ? 0 : getAgencySuppression(state, 'interpol');
  const moleCorridorMult =
    !ignoreMoles && isMoleCustomsCorridorActive(state)
      ? 1 - MOLE_NETWORK_CONFIG.customsCorridorRiskReduction
      : 1;
  const portGreenlaneMult =
    !ignoreMoles && (isPortGreenlaneActive(state, state.cityId) || isPortGreenlaneActive(state, targetCityId))
      ? 1 - LAW_OPS3_CONFIG.portGreenlaneCustomsCut
      : 1;
  const fleetCustomsMult = (FLEET_MODE_SPECS[state.fleetMode || 'balanced'] || FLEET_MODE_SPECS.balanced).customsMult;

  let risk =
    (baseRisk + weightPenalty + heatPenalty + routePenalty + airportPenalty) *
    avgCustomsFactor *
    diff.customsRiskMult *
    evCustoms.riskMult *
    (1 - deaMoleSupp) *
    (1 - interpolMoleSupp * 0.45) *
    moleCorridorMult *
    portGreenlaneMult *
    fleetCustomsMult;

  const frontRed = FRONT_UPGRADES[state.frontLevel]?.customsReduction ?? 0;
  const cargoRed = CARGO_UPGRADES[state.cargoLevel]?.customsReduction ?? 0;
  const syndicateCover = getSyndicateCustomsCover(state.gang);
  risk *= Math.max(cu.minCoverFloor, 1 - frontRed - cargoRed - syndicateCover);

  const masking = getCargoMaskingAssessment(state.inventory);
  if (masking.active) risk *= 1 - masking.reductionFrac;

  const councilCustoms = getCouncilCustomsModifiers(state.council, state.cityId, targetCityId, state.day);
  if (councilCustoms.corridorActive) risk *= councilCustoms.riskMult;
  // Mafia 4.0/4.1: Trade & Smuggling Pact (-15% Customs risk via single treatyQueries source of truth)
  risk *= getTradePactModifiers(state, targetCityId, undefined, 'player', state.cityId).customsRiskMult;
  if (withBribe) risk *= cu.bribeRiskMult;

  return clamp(roundTo(risk, 2), cu.minRisk, cu.maxRisk);
}

export function getCustomsBribeCost(state: GameState, targetCityId: string): number {
  if (!doesCustomsBribeApply(state, targetCityId)) return 0;
  const target = CITY_MAP[targetCityId];
  if (!target) return 0;

  const cu = MARKET_CONSTANTS.customs;
  const cargoUsed = getCargoUsed(state.inventory);
  const cargoBaseValue = computeCargoBaseValue(state.inventory);
  const heatFx = getHeatEffects(state.heat);
  const rHeat = safeNonNeg(state.routeHeat?.[getRouteKey(state.cityId, targetCityId)]);
  const routeMult = 1 + rHeat * cu.bribeRouteHeatScale;

  const cityBribeMult = target.traits?.bribeCostMult ?? 1.0;
  const evCustoms = getCityCustomsEventModifiers(state.mapEvents, targetCityId);
  const syndicateBribeMult = 1 - getSyndicateCustomsCover(state.gang);
  const masking = getCargoMaskingAssessment(state.inventory);
  const maskingBribeMult = masking.active
    ? 1 - masking.reductionFrac * MARKET_CONSTANTS.masking.bribeReductionShare
    : 1.0;
  const councilCustoms = getCouncilCustomsModifiers(state.council, state.cityId, targetCityId, state.day);
  // Law 3.0: Customs/DEA Mole & Port Greenlane directly discount Customs Bribe cost (fixing L-05!)
  const deaBribeMult = 1 - getAgencySuppression(state, 'customs_dea') * 0.5;
  const greenlaneBribeMult =
    isPortGreenlaneActive(state, state.cityId) || isPortGreenlaneActive(state, targetCityId)
      ? 1 - LAW_OPS3_CONFIG.portGreenlaneBribeCut
      : 1.0;
  const interpolBribeMult = 1 - getAgencySuppression(state, 'interpol') * 0.35;
  const diff = getDifficultyConfig(state.difficulty);

  const valueCut = cargoBaseValue * cu.bribeValueCutRate;
  const base =
    (getRouteTravelMetrics(state.cityId, targetCityId).travelCost * cu.bribeTravelCostScale +
      cargoUsed * cu.bribeWeightRate +
      valueCut) *
    heatFx.bribeMult *
    routeMult *
    cityBribeMult *
    evCustoms.bribeMult *
    syndicateBribeMult *
    maskingBribeMult *
    councilCustoms.bribeMult *
    deaBribeMult *
    greenlaneBribeMult *
    interpolBribeMult *
    diff.bribeCostMult;

  return Math.max(cu.bribeMinCost, Math.round(base / cu.bribeRoundStep) * cu.bribeRoundStep);
}

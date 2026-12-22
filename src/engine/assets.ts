import {
  ASSET_BLUEPRINT_MAP,
  INPUT_CONTRACTS,
  PRODUCTION_METHODS,
  getMaxAssets,
} from '../data/assets';
import { CITY_MAP } from '../data/cities';
import { COMMODITY_MAP } from '../data/commodities';
import {
  ASSET_ENGINE_CONSTANTS,
  deductWalletFunds,
  getAssetBuildCapEx,
  getAssetLiquidationBreakdown,
  getAssetScrubCost,
  getAssetTierConfig,
  getAssetUpgradeCost,
  getAvailableCombatUnitsByRank,
  getAvailableEnforcers,
} from './assetEconomics';
import { normalizeGangState } from '../data/upgrades';
import {
  COMBAT_RANK_ORDER,
  createEmptyGarrisonUnits,
  resolveAssetGarrisonUnits,
  sumGarrisonUnits,
} from './localForce';
import { STASH_HOUSE_TIERS, getStashUsedWeight, mergeWeightedLot } from './economyCore';
import { isLayingLow } from './heatOps';
import { addWantedPoints, hasActiveMole } from './wanted';
import { recordLedger } from './ledger';
import { getCargoCapacity, getCargoUsed, getNetWorth } from './market';
import {
  clamp,
  formatUsd,
  getDifficultyConfig,
  isActionCrisisLocked,
  roundTo,
  safeNonNeg,
  safeNonNegInt,
} from './mathGuards';
import { awardReputation } from './reputation';
import {
  AssetAutoDispatchMode,
  AssetTypeId,
  CombatRankId,
  GameState,
  InputContractType,
  PagerMessage,
  ProductionAsset,
  ProductionMethod,
} from './types';

export {
  ASSET_ENGINE_CONSTANTS,
  clampAssetGarrisons,
  computeGarrisonDefenseScore,
  deductWalletFunds,
  getAssetBatchInputCost,
  getAssetBatchOutput,
  getAssetBuildCapEx,
  getAssetDailyHeatRate,
  getAssetDailyOpEx,
  getAssetDuplicateDrag,
  getAssetLiquidationBreakdown,
  getAssetMaxStorage,
  getAssetScrubCost,
  getAssetTierConfig,
  getAssetUnitCostEstimate,
  getAssetUpgradeCost,
  getAvailableCombatUnitsByRank,
  getAvailableEnforcers,
  getDuplicateAssetCount,
  getTotalAssetEquity,
  getTotalGarrisonedByRank,
  getTotalGarrisonedEnforcers,
  isAssetStorageStandby,
  normalizeProductionAssets,
} from './assetEconomics';
export type { GarrisonDefenseAssessment, LiquidWallet } from './assetEconomics';

export { ASSET_TICK_CONSTANTS, processDailyAssetsTick } from './assetsTick';
export { resolveAssetGarrisonUnits } from './localForce';

function pushLog(
  state: GameState,
  type: PagerMessage['type'],
  textAr: string,
  textEn: string
): GameState {
  const nextSeq = state.logSeq + 1;
  return {
    ...state,
    logSeq: nextSeq,
    pagerLog: [
      { id: `log-${state.day}-${nextSeq}`, day: state.day, type, textAr, textEn },
      ...state.pagerLog,
    ].slice(0, ASSET_ENGINE_CONSTANTS.pagerLogCap),
  };
}

function spendStateFunds(
  state: GameState,
  cost: number,
  allowChecking: boolean = true
) {
  return deductWalletFunds(
    {
      dirtyCash: state.dirtyCash,
      cleanCash: state.cleanCash,
      checking: state.bank?.checking ?? 0,
    },
    cost,
    allowChecking
  );
}

export function buildAsset(
  state: GameState,
  typeId: AssetTypeId,
  cityId: string,
  actorId: string = 'player'
): GameState {
  if (isActionCrisisLocked(state) || isLayingLow(state)) return state;
  const bp = ASSET_BLUEPRINT_MAP[typeId];
  const city = CITY_MAP[cityId];
  if (!bp || !city) return state;

  const assets = state.assets || [];
  const frontLv = safeNonNegInt(state.frontLevel);
  if (assets.length >= getMaxAssets(frontLv)) return state;
  if (frontLv < bp.unlockFrontLevel) return state;

  const netWorth = getNetWorth(state, actorId);
  if (netWorth < bp.unlockNetWorth) return state;
  if (city.unlockMinNetWorth > 0 && netWorth < city.unlockMinNetWorth) return state;
  if (bp.agricultural && !bp.idealCities.includes(cityId)) return state;

  const capExInfo = getAssetBuildCapEx(typeId, assets);
  const buildCost = capExInfo.cost;
  const paid = spendStateFunds(state, buildCost, true);
  if (!paid) return state;

  const newAsset: ProductionAsset = {
    id: `asset-${typeId}-${state.day}-${state.logSeq + 1}`,
    typeId,
    cityId,
    commodityId: bp.defaultCommodityId,
    tier: 1,
    method: 'standard',
    methodCooldownUntil: state.day,
    inputContract: 'standard',
    cycleProgress: 0,
    retoolDaysLeft: 0,
    storedQty: 0,
    storedAvgCost: 0,
    storedPurity: 1.0,
    assetHeat: ASSET_ENGINE_CONSTANTS.initialAssetHeat,
    garrison: 0,
    garrisonUnits: createEmptyGarrisonUnits(),
    mothballed: false,
    sealedDaysLeft: 0,
    investedCapEx: buildCost,
    ownerId: actorId,
  };

  let next = pushLog(
    {
      ...state,
      dirtyCash: paid.dirtyCash,
      cleanCash: paid.cleanCash,
      bank: { ...state.bank, checking: paid.checking },
      assets: [...assets, newAsset],
    },
    'success',
    `تم تأسيس ${bp.nameAr} في ${city.nameAr} مقابل $${formatUsd(buildCost)}${
      capExInfo.existingCopies > 0 ? ` (نسخة #${capExInfo.existingCopies + 1} ×${capExInfo.mult})` : ''
    }!`,
    `Established ${bp.nameEn} in ${city.nameEn} for $${formatUsd(buildCost)}${
      capExInfo.existingCopies > 0 ? ` (Copy #${capExInfo.existingCopies + 1} ×${capExInfo.mult})` : ''
    }!`
  );
  next = awardReputation(
    next,
    ASSET_ENGINE_CONSTANTS.buildRpReward,
    `تأسيس منشأة ${bp.nameAr}`,
    `Established ${bp.nameEn}`,
    { milestoneKey: `asset_build_${typeId}`, actorId }
  );
  next = awardReputation(
    next,
    ASSET_ENGINE_CONSTANTS.firstAssetMilestoneRp,
    'إنجاز: تأسيس أول أصل إنتاجي',
    'Milestone: Established your first production facility',
    { milestoneKey: 'first_asset', actorId }
  );
  return recordLedger(next, {
    category: 'empire',
    kind: 'asset_build',
    cityId,
    titleAr: `تأسيس منشأة: ${bp.nameAr}`,
    titleEn: `Built Facility: ${bp.nameEn}`,
    detailAr: `المدينة: ${city.nameAr} • رأس المال: $${formatUsd(buildCost)}`,
    detailEn: `City: ${city.nameEn} • CapEx: $${formatUsd(buildCost)}`,
    cashDelta: -buildCost,
    severity: 'positive',
  });
}

export function upgradeAsset(
  state: GameState,
  assetId: string,
  actorId: string = 'player'
): GameState {
  if (isActionCrisisLocked(state) || isLayingLow(state)) return state;
  const asset = (state.assets || []).find((a) => a.id === assetId);
  if (!asset || safeNonNeg(asset.sealedDaysLeft) > 0) return state;

  const cost = getAssetUpgradeCost(asset);
  if (cost === null) return state;

  const paid = spendStateFunds(state, cost, true);
  if (!paid) return state;

  const nextTier = safeNonNegInt(asset.tier, 1) + 1;
  const tierCfg = getAssetTierConfig(nextTier);
  const bp = ASSET_BLUEPRINT_MAP[asset.typeId];
  if (!bp) return state;

  let next = pushLog(
    {
      ...state,
      dirtyCash: paid.dirtyCash,
      cleanCash: paid.cleanCash,
      bank: { ...state.bank, checking: paid.checking },
      assets: state.assets.map((a) =>
        a.id === assetId
          ? { ...a, tier: nextTier, investedCapEx: safeNonNeg(a.investedCapEx) + cost }
          : a
      ),
    },
    'success',
    `تمت ترقية ${bp.nameAr} إلى المستوى ${nextTier} (${tierCfg.nameAr} • نقاء ${tierCfg.purity}x)!`,
    `Upgraded ${bp.nameEn} to Tier ${nextTier} (${tierCfg.nameEn} • ${tierCfg.purity}x Purity)!`
  );
  next = awardReputation(
    next,
    ASSET_ENGINE_CONSTANTS.upgradeRpReward,
    `ترقية ${bp.nameAr} إلى Tier ${nextTier}`,
    `Upgraded ${bp.nameEn} to Tier ${nextTier}`,
    { milestoneKey: `asset_tier_${asset.typeId}_${nextTier}`, actorId }
  );
  if (nextTier >= 4) {
    next = awardReputation(
      next,
      ASSET_ENGINE_CONSTANTS.tier4MilestoneRp,
      'إنجاز: تشغيل مصنع بمستوى Tier 4 الفائق',
      'Milestone: Reached Tier 4 Industrial Production',
      { milestoneKey: 'tier4_asset', actorId }
    );
  }
  return recordLedger(next, {
    category: 'empire',
    kind: 'asset_upgrade',
    cityId: asset.cityId,
    titleAr: `ترقية ${bp.nameAr} إلى Tier ${nextTier}`,
    titleEn: `Upgraded ${bp.nameEn} to Tier ${nextTier}`,
    detailAr: `نقاء ${tierCfg.purity}x • التكلفة: $${formatUsd(cost)}`,
    detailEn: `${tierCfg.purity}x Purity • Cost: $${formatUsd(cost)}`,
    cashDelta: -cost,
    severity: 'positive',
  });
}

export function switchAssetCommodity(
  state: GameState,
  assetId: string,
  commodityId: string
): GameState {
  if (isActionCrisisLocked(state) || isLayingLow(state)) return state;
  const asset = (state.assets || []).find((a) => a.id === assetId);
  if (!asset || safeNonNeg(asset.sealedDaysLeft) > 0 || asset.commodityId === commodityId) return state;

  const bp = ASSET_BLUEPRINT_MAP[asset.typeId];
  const item = COMMODITY_MAP[commodityId];
  if (!bp || !item || !bp.allowedCommodities.includes(commodityId)) return state;
  if (safeNonNegInt(asset.storedQty) > 0) {
    return pushLog(
      state,
      'warn',
      'فرّغ مخزون الموقع أولاً قبل تبديل خط الإنتاج.',
      'Empty site storage before switching production line.'
    );
  }

  return pushLog(
    {
      ...state,
      assets: state.assets.map((a) =>
        a.id === assetId
          ? {
              ...a,
              commodityId,
              cycleProgress: 0,
              retoolDaysLeft: ASSET_ENGINE_CONSTANTS.retoolDurationDays,
            }
          : a
      ),
    },
    'info',
    `تم تحويل خط إنتاج ${bp.nameAr} إلى ${item.nameAr} (فترة تجهيز يومان).`,
    `Retooling ${bp.nameEn} line to produce ${item.nameEn} (2-day setup).`
  );
}

export function setAssetMethod(
  state: GameState,
  assetId: string,
  method: ProductionMethod
): GameState {
  if (isActionCrisisLocked(state) || isLayingLow(state)) return state;
  const asset = (state.assets || []).find((a) => a.id === assetId);
  const methodCfg = Object.hasOwn(PRODUCTION_METHODS, method) ? PRODUCTION_METHODS[method] : undefined;
  if (!asset || safeNonNeg(asset.sealedDaysLeft) > 0 || !methodCfg || asset.method === method) return state;
  if (state.day < safeNonNegInt(asset.methodCooldownUntil, 1)) return state;
  if (safeNonNegInt(state.frontLevel) < methodCfg.minFrontLevel) return state;

  return pushLog(
    {
      ...state,
      assets: state.assets.map((a) =>
        a.id === assetId
          ? { ...a, method, methodCooldownUntil: state.day + ASSET_ENGINE_CONSTANTS.methodCooldownDays }
          : a
      ),
    },
    'info',
    `تم تغيير أسلوب التشغيل إلى: ${methodCfg.nameAr}.`,
    `Switched production method to: ${methodCfg.nameEn}.`
  );
}

export function setAssetContract(
  state: GameState,
  assetId: string,
  contract: InputContractType
): GameState {
  if (isActionCrisisLocked(state) || isLayingLow(state)) return state;
  const asset = (state.assets || []).find((a) => a.id === assetId);
  const cfg = Object.hasOwn(INPUT_CONTRACTS, contract) ? INPUT_CONTRACTS[contract] : undefined;
  if (!asset || safeNonNeg(asset.sealedDaysLeft) > 0 || !cfg || asset.inputContract === contract) return state;
  if (safeNonNegInt(state.frontLevel) < cfg.minFrontLevel) return state;

  return pushLog(
    {
      ...state,
      assets: state.assets.map((a) =>
        a.id === assetId ? { ...a, inputContract: contract } : a
      ),
    },
    'info',
    `تم تحديث عقد الإمداد إلى: ${cfg.nameAr}.`,
    `Updated input supply contract to: ${cfg.nameEn}.`
  );
}

export function toggleMothballAsset(state: GameState, assetId: string): GameState {
  if (isActionCrisisLocked(state)) return state;
  const asset = (state.assets || []).find((a) => a.id === assetId);
  if (!asset || safeNonNeg(asset.sealedDaysLeft) > 0) return state;
  const bp = ASSET_BLUEPRINT_MAP[asset.typeId];
  if (!bp) return state;
  const nextVal = !asset.mothballed;

  return pushLog(
    {
      ...state,
      assets: state.assets.map((a) =>
        a.id === assetId ? { ...a, mothballed: nextVal } : a
      ),
    },
    'info',
    nextVal
      ? `تم تجميد ${bp.nameAr} مؤقتًا (مصاريف 25% وتبريد مضاعف للحرارة).`
      : `تم إعادة تشغيل ${bp.nameAr}.`,
    nextVal
      ? `Mothballed ${bp.nameEn} (25% upkeep, 2x Heat cooling).`
      : `Resumed operations at ${bp.nameEn}.`
  );
}

export function assignAssetGarrison(
  state: GameState,
  assetId: string,
  delta: number,
  rankId?: CombatRankId
): GameState {
  const safeDelta = Number.isFinite(delta) ? Math.trunc(delta) : 0;
  if (isActionCrisisLocked(state) || isLayingLow(state) || safeDelta === 0) return state;
  const asset = (state.assets || []).find((a) => a.id === assetId);
  if (!asset) return state;
  if (safeDelta > 0 && safeNonNeg(asset.sealedDaysLeft) > 0) return state;

  const normGang = normalizeGangState(state.gang);
  const availByRank = getAvailableCombatUnitsByRank(state);
  const nextUnits = resolveAssetGarrisonUnits(asset, normGang.combatUnits);

  if (rankId) {
    if (safeDelta > 0) {
      if (availByRank[rankId] < safeDelta) return state;
      nextUnits[rankId] += safeDelta;
    } else {
      const removeQty = Math.min(Math.abs(safeDelta), nextUnits[rankId]);
      if (removeQty <= 0) return state;
      nextUnits[rankId] -= removeQty;
    }
  } else if (safeDelta > 0) {
    if (getAvailableEnforcers(state) < safeDelta) return state;
    let rem = safeDelta;
    for (const id of COMBAT_RANK_ORDER) {
      if (rem <= 0) break;
      const take = Math.min(rem, availByRank[id]);
      if (take > 0) {
        nextUnits[id] += take;
        rem -= take;
      }
    }
    if (rem > 0) return state;
  } else {
    let rem = Math.abs(safeDelta);
    for (const id of COMBAT_RANK_ORDER) {
      if (rem <= 0) break;
      const take = Math.min(rem, nextUnits[id]);
      if (take > 0) {
        nextUnits[id] -= take;
        rem -= take;
      }
    }
  }

  const nextGarrison = sumGarrisonUnits(nextUnits);

  return {
    ...state,
    assets: state.assets.map((a) =>
      a.id === assetId
        ? { ...a, garrison: nextGarrison, garrisonUnits: nextUnits }
        : a
    ),
  };
}

export function collectAssetOutput(
  state: GameState,
  assetId: string,
  requestedQty?: number
): GameState {
  if (isActionCrisisLocked(state) || isLayingLow(state)) return state;
  const asset = (state.assets || []).find((a) => a.id === assetId);
  const stored = safeNonNegInt(asset?.storedQty);
  if (!asset || safeNonNeg(asset.sealedDaysLeft) > 0 || stored <= 0) return state;
  if (asset.cityId !== state.cityId) return state;

  const item = COMMODITY_MAP[asset.commodityId];
  if (!item) return state;

  const freeCargo = Math.max(0, getCargoCapacity(state) - getCargoUsed(state.inventory));
  const unitWeight = Math.max(ASSET_ENGINE_CONSTANTS.minItemWeight, item.weight);
  const maxFit = Math.floor((freeCargo + 1e-9) / unitWeight);
  const safeReq =
    typeof requestedQty === 'number' && Number.isFinite(requestedQty) && requestedQty > 0
      ? Math.floor(requestedQty)
      : stored;
  const takeQty = Math.min(stored, maxFit, safeReq);
  if (takeQty <= 0) return state;

  const prev = state.inventory[asset.commodityId] || { qty: 0, avgCost: 0, purity: 1 };
  const prevQty = safeNonNegInt(prev.qty);
  const prevPurity = safeNonNeg(prev.purity, 1) || 1;
  const assetPurity = safeNonNeg(asset.storedPurity, 1) || 1;
  const nextQty = prevQty + takeQty;
  const nextAvgCost = Math.round(
    (prevQty * safeNonNeg(prev.avgCost) + takeQty * safeNonNeg(asset.storedAvgCost)) / nextQty
  );
  const nextPurity = Number(((prevQty * prevPurity + takeQty * assetPurity) / nextQty).toFixed(3));

  const nextState = pushLog(
    {
      ...state,
      inventory: {
        ...state.inventory,
        [asset.commodityId]: { qty: nextQty, avgCost: nextAvgCost, purity: nextPurity },
      },
      assets: state.assets.map((a) =>
        a.id === assetId ? { ...a, storedQty: stored - takeQty } : a
      ),
    },
    'success',
    `استلمت ${takeQty} وحدة من ${item.nameAr} (نقاء ${assetPurity}x) من مخزن الموقع.`,
    `Collected ${takeQty}x ${item.nameEn} (${assetPurity}x Purity) from site storage.`
  );
  return recordLedger(nextState, {
    category: 'trade',
    kind: 'asset_collect',
    cityId: asset.cityId,
    itemId: asset.commodityId,
    qty: takeQty,
    unitPrice: asset.storedAvgCost,
    titleAr: `استلام إنتاج: ${takeQty} ${item.nameAr}`,
    titleEn: `Collected Output: ${takeQty}x ${item.nameEn}`,
    detailAr: `نقاء ${assetPurity}x • تكلفة الوحدة ~$${formatUsd(asset.storedAvgCost)}`,
    detailEn: `${assetPurity}x Purity • Unit cost ~$${formatUsd(asset.storedAvgCost)}`,
    severity: 'positive',
  });
}

export function liquidateAsset(state: GameState, assetId: string): GameState {
  if (isActionCrisisLocked(state) || isLayingLow(state)) return state;
  const asset = (state.assets || []).find((a) => a.id === assetId);
  if (!asset || safeNonNeg(asset.sealedDaysLeft) > 0) return state;

  const bp = ASSET_BLUEPRINT_MAP[asset.typeId];
  if (!bp) return state;
  const { capExRefund, stockSalvage, totalRefund, isFireSale, heatGain } = getAssetLiquidationBreakdown(asset);
  const nextHeat = heatGain > 0 ? clamp(roundTo(safeNonNeg(state.heat) + heatGain, 1), 0, 100) : state.heat;

  const nextState = pushLog(
    {
      ...state,
      dirtyCash: safeNonNeg(state.dirtyCash) + totalRefund,
      heat: nextHeat,
      assets: state.assets.filter((a) => a.id !== assetId),
    },
    'warn',
    isFireSale
      ? `تصفية اضطرارية لموقع ساخن! بيعت ${bp.nameAr} بعائد 35% فقط (+$${formatUsd(totalRefund)}) و+${heatGain}% Heat بسبب التخلص السريع تحت المراقبة!`
      : stockSalvage > 0
      ? `تمت تصفية ${bp.nameAr} واسترداد $${formatUsd(totalRefund)} ($${formatUsd(capExRefund)} رأس مال + $${formatUsd(stockSalvage)} تصفية ${asset.storedQty} وحدة مخزّنة).`
      : `تمت تصفية ${bp.nameAr} واسترداد $${formatUsd(totalRefund)} (55% من رأس المال).`,
    isFireSale
      ? `HOT FIRE-SALE LIQUIDATION! Dumped ${bp.nameEn} under DEA scrutiny for 35% (+$${formatUsd(totalRefund)}) & +${heatGain}% Heat!`
      : stockSalvage > 0
      ? `Liquidated ${bp.nameEn} for $${formatUsd(totalRefund)} ($${formatUsd(capExRefund)} CapEx + $${formatUsd(stockSalvage)} 50% salvage on ${asset.storedQty} stored units).`
      : `Liquidated ${bp.nameEn} for $${formatUsd(totalRefund)} (55% CapEx recovery).`
  );
  return recordLedger(nextState, {
    category: 'empire',
    kind: 'asset_liquidate',
    cityId: asset.cityId,
    titleAr: `تصفية منشأة: ${bp.nameAr}`,
    titleEn: `Liquidated Facility: ${bp.nameEn}`,
    detailAr:
      stockSalvage > 0
        ? `55% رأس المال ($${formatUsd(capExRefund)}) + 50% تصفية مخزون ($${formatUsd(stockSalvage)})`
        : `استرداد 55% من رأس المال (+$${formatUsd(totalRefund)})`,
    detailEn:
      stockSalvage > 0
        ? `55% CapEx ($${formatUsd(capExRefund)}) + 50% stored stock salvage ($${formatUsd(stockSalvage)})`
        : `Recovered 55% CapEx (+$${formatUsd(totalRefund)})`,
    cashDelta: totalRefund,
    severity: 'warn',
  });
}


/**
 * Assets 4.0: Direct-to-Stash Pipe (FREE manual 1-click transfer to a Stash House in the same city).
 * Requires an active Stash House in `asset.cityId` with free storage space.
 */
export function transferAssetOutputToStash(
  state: GameState,
  assetId: string,
  silent: boolean = false
): GameState {
  if (isActionCrisisLocked(state) || isLayingLow(state)) return state;
  const asset = (state.assets || []).find((a) => a.id === assetId);
  const stored = safeNonNegInt(asset?.storedQty);
  if (!asset || safeNonNeg(asset.sealedDaysLeft) > 0 || stored <= 0) return state;

  const stash = state.stashHouses?.[asset.cityId];
  const item = COMMODITY_MAP[asset.commodityId];
  if (!stash || !item) return state;

  const tierIdx = clamp(safeNonNegInt(stash.level, 1) - 1, 0, STASH_HOUSE_TIERS.length - 1);
  const stashCap = STASH_HOUSE_TIERS[tierIdx]?.capacity ?? 120;
  const freeWeight = Math.max(0, stashCap - getStashUsedWeight(stash));
  const unitWeight = Math.max(ASSET_ENGINE_CONSTANTS.minItemWeight, item.weight);
  const maxFit = Math.floor((freeWeight + 1e-9) / unitWeight);
  const moveQty = Math.min(stored, maxFit);
  if (moveQty <= 0) return state;

  const prevStashItem = stash.items?.[asset.commodityId];
  const merged = mergeWeightedLot(
    prevStashItem,
    moveQty,
    safeNonNeg(asset.storedAvgCost),
    safeNonNeg(asset.storedPurity, 1) || 1
  );
  const nextStash = {
    ...stash,
    items: {
      ...(stash.items || {}),
      [asset.commodityId]: {
        ...(prevStashItem || {}),
        ...merged,
      },
    },
  };
  const nextBase: GameState = {
    ...state,
    stashHouses: {
      ...(state.stashHouses || {}),
      [asset.cityId]: nextStash,
    },
    assets: state.assets.map((a) =>
      a.id === assetId ? { ...a, storedQty: stored - moveQty } : a
    ),
  };
  if (silent) return nextBase;

  const city = CITY_MAP[asset.cityId];
  const logged = pushLog(
    nextBase,
    'success',
    `نقلت ${moveQty} وحدة ${item.nameAr} مباشرةً من المصنع إلى المخزن السري في ${city?.nameAr || asset.cityId}!`,
    `Transferred ${moveQty}x ${item.nameEn} directly from facility into your ${city?.nameEn || asset.cityId} Stash House!`
  );
  return recordLedger(logged, {
    category: 'trade',
    kind: 'asset_transfer_stash',
    cityId: asset.cityId,
    itemId: asset.commodityId,
    qty: moveQty,
    titleAr: `تحويل إنتاج للمخزن السري (${moveQty} ${item.nameAr})`,
    titleEn: `Facility → Stash Transfer (${moveQty}x ${item.nameEn})`,
    detailAr: `المدينة: ${city?.nameAr || asset.cityId}`,
    detailEn: `City: ${city?.nameEn || asset.cityId}`,
    severity: 'positive',
  });
}

/**
 * Assets 4.0 Cloud Premium Automation: Configure automatic daily dispatch ('off' | 'stash' | 'cargo').
 * Enabling 'stash' or 'cargo' strictly requires a verified Cloud Premium entitlement (or ADMIN pass).
 */
export function setAssetAutoDispatch(
  state: GameState,
  assetId: string,
  mode: AssetAutoDispatchMode,
  hasPremium: boolean = false
): GameState {
  if (isActionCrisisLocked(state)) return state;
  if (mode !== 'off' && !hasPremium) return state;
  const asset = (state.assets || []).find((a) => a.id === assetId);
  if (!asset || safeNonNeg(asset.sealedDaysLeft) > 0) return state;
  if ((asset.autoDispatch || 'off') === mode) return state;

  const labelAr =
    mode === 'stash' ? 'توجيه تلقائي للمخزن (Auto-Stash)' : mode === 'cargo' ? 'استلام تلقائي للشنطة (Auto-Cargo)' : 'يدوي';
  const labelEn =
    mode === 'stash' ? 'Auto-Stash (Premium)' : mode === 'cargo' ? 'Auto-Collect to Cargo (Premium)' : 'Manual';

  return pushLog(
    {
      ...state,
      assets: state.assets.map((a) => (a.id === assetId ? { ...a, autoDispatch: mode } : a)),
    },
    'info',
    `تم ضبط توجيه إنتاج المنشأة على: ${labelAr}.`,
    `Facility output routing set to: ${labelEn}.`
  );
}

/** Assets 4.0: Computes Internal Affairs Sting risk (0..38%) for Scrubbing/Bribing a hot facility inspector. */
export function getAssetScrubStingRisk(state: GameState, asset: ProductionAsset): number {
  if (hasActiveMole(state, 'customs_dea')) return 0;
  const diff = getDifficultyConfig(state.difficulty);
  const base = 8 + Math.round(safeNonNeg(asset.assetHeat) * 0.22);
  const lawyerCut = state.gang?.hasLawyer ? 6 : 0;
  const diffAdd = diff.id === 'legendary' ? 8 : diff.id === 'hard' ? 4 : 0;
  return clamp(base + diffAdd - lawyerCut, 4, 38);
}

/**
 * Assets 4.0: Scrub Site & Bribe Inspector (-25% Asset Heat, 4d cooldown per facility).
 * Shielded (0% Sting) with an active Customs/DEA Mole; otherwise carries realistic IA Sting risk!
 */
export function scrubAssetSiteHeat(
  state: GameState,
  assetId: string,
  actorId: string = 'player'
): GameState {
  if (isActionCrisisLocked(state) || isLayingLow(state)) return state;
  const asset = (state.assets || []).find((a) => a.id === assetId);
  if (!asset || safeNonNeg(asset.sealedDaysLeft) > 0 || safeNonNeg(asset.assetHeat) < 10) return state;
  if (state.day < safeNonNegInt(asset.scrubCooldownUntil, 1)) return state;

  const bp = ASSET_BLUEPRINT_MAP[asset.typeId];
  const city = CITY_MAP[asset.cityId];
  if (!bp) return state;

  const cost = getAssetScrubCost(asset);
  const paid = spendStateFunds(state, cost, true);
  if (!paid) return state;

  const stingRisk = getAssetScrubStingRisk(state, asset);
  let h = ((safeNonNegInt(state.prngState, 1337) ^ Math.imul(state.day + 53, 0x9e3779b9)) >>> 0);
  for (let i = 0; i < asset.id.length; i++) {
    h = (Math.imul(h ^ asset.id.charCodeAt(i), 0x85ebca6b) >>> 0);
  }
  const stung = stingRisk > 0 && (h % 100) < stingRisk;

  if (stung) {
    const bumpedHeat = clamp(roundTo(safeNonNeg(asset.assetHeat) + 14, 1), 0, 100);
    let nextStung: GameState = {
      ...state,
      dirtyCash: paid.dirtyCash,
      cleanCash: paid.cleanCash,
      bank: { ...state.bank, checking: paid.checking },
      assets: state.assets.map((a) =>
        a.id === assetId
          ? { ...a, assetHeat: bumpedHeat, scrubCooldownUntil: state.day + ASSET_ENGINE_CONSTANTS.scrubCooldownDays }
          : a
      ),
    };
    nextStung = addWantedPoints(nextStung, 45, {
      identifyOnAdd: false,
      frontCoverApplies: true,
      actorId,
      agency: 'customs_dea',
    });
    nextStung = pushLog(
      nextStung,
      'danger',
      `كمين مفتشين (IA Sting) في ${bp.nameAr}! صودرت الرشوة ($${formatUsd(cost)}) وارتفعت حرارة الموقع +14% (+45 WP)!`,
      `INSPECTOR STING at ${bp.nameEn}! Bribe ($${formatUsd(cost)}) seized — Asset Heat +14% & +45 WP!`
    );
    return recordLedger(
      nextStung,
      {
        category: 'empire',
        kind: 'asset_scrub_sting',
        cityId: asset.cityId,
        cashDelta: -cost,
        titleAr: `كمين تطهير موقع: ${bp.nameAr}`,
        titleEn: `Site Scrub Sting: ${bp.nameEn}`,
        detailAr: `مصادرة $${formatUsd(cost)} • +14% حرارة موقع • +45 WP`,
        detailEn: `$${formatUsd(cost)} confiscated • +14% Asset Heat • +45 WP`,
        severity: 'danger',
      },
      { totalFinesAndBribes: cost }
    );
  }

  const cooledHeat = Math.max(0, roundTo(safeNonNeg(asset.assetHeat) - ASSET_ENGINE_CONSTANTS.scrubHeatDrop, 1));
  const nextClean = pushLog(
    {
      ...state,
      dirtyCash: paid.dirtyCash,
      cleanCash: paid.cleanCash,
      bank: { ...state.bank, checking: paid.checking },
      assets: state.assets.map((a) =>
        a.id === assetId
          ? { ...a, assetHeat: cooledHeat, scrubCooldownUntil: state.day + ASSET_ENGINE_CONSTANTS.scrubCooldownDays }
          : a
      ),
    },
    'success',
    `تطهير موقع ناجح في ${bp.nameAr} (${city?.nameAr || asset.cityId}): هبطت حرارة الموقع إلى ${cooledHeat}% مقابل $${formatUsd(cost)}.`,
    `Site Scrubbed at ${bp.nameEn} (${city?.nameEn || asset.cityId}): Asset Heat cooled to ${cooledHeat}% for $${formatUsd(cost)}.`
  );
  return recordLedger(
    nextClean,
    {
      category: 'empire',
      kind: 'asset_scrub',
      cityId: asset.cityId,
      cashDelta: -cost,
      titleAr: `تطهير موقع: ${bp.nameAr}`,
      titleEn: `Scrubbed Site: ${bp.nameEn}`,
      detailAr: `-${ASSET_ENGINE_CONSTANTS.scrubHeatDrop}% حرارة موقع • تبريد 4 أيام`,
      detailEn: `-${ASSET_ENGINE_CONSTANTS.scrubHeatDrop}% Asset Heat • 4d cooldown`,
      severity: 'positive',
    },
    { totalFinesAndBribes: cost }
  );
}

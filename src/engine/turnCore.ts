import { CITY_MAP, getRouteTravelMetrics } from '../data/cities';
import { buildVictoryPresetConfig } from '../data/modes';
import {
  BANK_CONSTANTS,
  CARGO_UPGRADES,
  DURATION_CONFIGS,
  FLEET_MODE_SPECS,
  FRONT_UPGRADES,
  WEAPON_CATALOG,
  createDefaultGangState,
  getAmmoSellValue,
  getGangDailyWages,
  normalizeGangState,
} from '../data/upgrades';
import { deductWalletFunds } from './assetEconomics';
import { createInitialBulkMarket } from './bulkMarket';
import { buildWorldMarketContext } from './monopoly';
import { createInitialCouncil, createInitialRivals } from './council';
import { createInitialMarketMakerListings, getPrecursorCityPrice } from './economy';
import { createInitialHeatOps } from './heatOps';
import { createInitialLedger } from './ledger';
import { createInitialLoanShark, getLoanSharkStatus } from './loanShark';
import { generateCityPrices, getEffectiveBrokerTax, getNetWorth } from './market';
import {
  clamp,
  getDifficultyConfig,
  roundTo,
  safeFinite,
  safeNonNeg,
  safeNonNegInt,
} from './mathGuards';
import { createInitialMarketControl, purgeActorFromMarketControl } from './monopoly';
import { createInitialReputation } from './reputation';
import { createInitialSyndicateWorld } from './syndicates';
import {
  CustomVictoryConfig,
  DifficultyLevel,
  DurationMode,
  GameMode,
  GameState,
  PagerMessage,
  VictoryGoalId,
  WantedStars,
} from './types';
import { createInitialUnderworldRep } from './underworld';
import { createInitialWanted, getWantedHeatSensitivity } from './wanted';
import { createInitialWarfareState } from './warfare';
import { createInitialMapEvents, getEffectiveWeaponSellValue } from './worldEvents';

export const TURN_CORE_CONSTANTS = {
  pagerLogCap: 80,
  initialHeat: 5,
  maxDebtInterestRate: 0.035,
  bankruptMinLiquidFloor: 5,
  tradeHeat: {
    minItemCap: 8,
    defaultCityCap: 100,
    quietShareMax: 0.15,
    quietShockBase: 0.25,
    quietShockSpan: 0.25,
    midShareMax: 0.45,
    midShockBase: 0.5,
    midShockSpan: 0.65,
    loudShockBase: 1.15,
    loudShockSpan: 1.35,
    loudShareSpan: 0.55,
    loudShockCap: 2.5,
    valueLogDivisor: 15_000,
    sellValueCoeff: 2.4,
    buyValueCoeff: 1.9,
    sellWeightCoeff: 0.3,
    buyWeightCoeff: 0.22,
    floodShareCutoff: 0.6,
    floodMaxHeat: 32,
    normalMaxHeat: 22,
    minHeat: 0.1,
  },
} as const;

export function appendLog(
  state: GameState,
  type: PagerMessage['type'],
  textAr: string,
  textEn: string
): GameState {
  const nextSeq = state.logSeq + 1;
  const entry: PagerMessage = {
    id: `log-${state.day}-${nextSeq}`,
    day: state.day,
    type,
    textAr,
    textEn,
  };
  return {
    ...state,
    logSeq: nextSeq,
    pagerLog: [entry, ...state.pagerLog].slice(0, TURN_CORE_CONSTANTS.pagerLogCap),
  };
}

/** NaN-safe wallet payment delegating to single-source `deductWalletFunds`. */
export function spendCash(
  state: GameState,
  cost: number,
  allowChecking: boolean = false
): GameState | null {
  if (!Number.isFinite(cost) || cost < 0) return null;
  const cleanCost = Math.round(cost);
  const paid = deductWalletFunds(
    {
      dirtyCash: state.dirtyCash,
      cleanCash: state.cleanCash,
      checking: state.bank?.checking ?? 0,
    },
    cleanCost,
    allowChecking
  );
  if (!paid) return null;
  return {
    ...state,
    dirtyCash: paid.dirtyCash,
    cleanCash: paid.cleanCash,
    bank: { ...state.bank, checking: paid.checking },
  };
}

export function calculateNetWorth(state: GameState, actorId: string = 'player'): number {
  return getNetWorth(state, actorId);
}

export function createInitialState(
  durationMode: DurationMode = '90d',
  seed: number = Math.floor(Date.now() % 1000000),
  difficulty: DifficultyLevel = 'medium',
  gameMode: GameMode = 'tycoon',
  victoryGoal: VictoryGoalId = 'open',
  customVictory?: CustomVictoryConfig
): GameState {
  const cfg = DURATION_CONFIGS[durationMode] || DURATION_CONFIGS['90d'];
  const diff = getDifficultyConfig(difficulty);
  const { prices, nextPrng } = generateCityPrices('bronx', {}, null, seed, difficulty, true, {});
  const rivals = createInitialRivals(difficulty);
  const syndicateWorld = createInitialSyndicateWorld(rivals, difficulty, seed);
  const marketControl = createInitialMarketControl(rivals);
  const council = createInitialCouncil();
  const mmInit = createInitialMarketMakerListings(rivals, difficulty, nextPrng);

  return {
    seed,
    prngState: mmInit.nextPrng,
    day: 1,
    maxDays: cfg.days,
    durationMode,
    difficulty,
    gameMode,
    victoryGoal: gameMode === 'domination' ? 'open' : victoryGoal,
    customVictory:
      gameMode === 'domination' || victoryGoal === 'open'
        ? undefined
        : customVictory || buildVictoryPresetConfig(victoryGoal, durationMode),
    cityId: 'bronx',

    dirtyCash: diff.startDirtyCash,
    cleanCash: diff.startCleanCash,
    debt: diff.startDebt,
    debtInterestRate: Number(
      Math.min(TURN_CORE_CONSTANTS.maxDebtInterestRate, cfg.debtInterest * diff.debtInterestMult).toFixed(4)
    ),

    heat: TURN_CORE_CONSTANTS.initialHeat,
    suspicion: 0,
    launderedToday: 0,
    bankDepositedToday: 0,
    hustledToday: false,
    raidImmunityUntilDay: 0,

    frontLevel: 0,
    cargoLevel: 0,

    inventory: {},
    saturation: {},
    thirst: {},
    routeHeat: {},
    prices,

    stashHouses: {},
    wholesaleListings: mmInit.listings,
    cartelPolicy: 'balanced',
    cityCartelPolicies: {},
    marketControl,
    precursors: 0,

    bank: {
      checking: 0,
      offshore: 0,
      offshoreUnlocked: false,
      lastOffshoreInterestDay: 0,
      cds: [],
      bonds: [],
    },
    gang: createDefaultGangState(),
    assets: [],
    rival: {
      name: rivals[0].nameEn,
      cityId: rivals[0].cityId,
      netWorth: rivals[0].netWorth,
      truceDaysLeft: 0,
      lastActionAr: rivals[0].lastActionAr,
      lastActionEn: rivals[0].lastActionEn,
    },
    rivals,
    syndicateWorld,
    warfare: createInitialWarfareState(),
    council,
    reputation: createInitialReputation(),
    loanShark: createInitialLoanShark(),
    ledger: createInitialLedger(),
    heatOps: createInitialHeatOps(),
    wanted: createInitialWanted(),
    underworldRep: createInitialUnderworldRep(),
    bulkMarket: createInitialBulkMarket(),
    mapEvents: createInitialMapEvents(seed),

    activeRaid: null,
    activeTrial: null,
    activeMafiaAmbush: null,
    gameOver: false,
    victory: false,
    endReasonAr: '',
    endReasonEn: '',

    logSeq: 1,
    pagerLog: [
      {
        id: 'log-1-1',
        day: 1,
        type: 'info',
        textAr:
          'أهلاً بك في DISORDER. ابنِ إمبراطورية أصولك الإنتاجية، وسّع ترسانتك وذخيرتك، ونافس على كرسي العرّاب!',
        textEn:
          'Welcome to DISORDER. Build your cartel empire, expand your Armory & Ammo Depot, and claim the Godfather seat!',
      },
    ],
  };
}

function getArsenalLiquidationValue(
  state: GameState,
  normGang: ReturnType<typeof normalizeGangState>
): number {
  let value = 0;
  for (const w of WEAPON_CATALOG) {
    const st = normGang.arsenal[w.id];
    if (!st) continue;
    if (safeNonNegInt(st.qty) > 0) {
      value +=
        safeNonNegInt(st.qty) *
        getEffectiveWeaponSellValue(w.id, st.condition, state.cityId, state.cargoLevel);
    }
    if (safeNonNegInt(st.ammo) > 0) {
      value += getAmmoSellValue(w.id, st.ammo);
    }
  }
  return value;
}

export function isBankrupt(state: GameState, actorId: string = 'player'): boolean {
  if (
    state.spectatorMode ||
    state.gameOver ||
    state.activeRaid ||
    state.activeTrial ||
    state.activeMafiaAmbush
  ) {
    return false;
  }

  const diff = getDifficultyConfig(state.difficulty);
  if (diff.allowStreetHustle) return false;
  if (diff.allowLoanShark) {
    const loanSt = getLoanSharkStatus(state);
    if (loanSt.allowed && safeNonNeg(state.debt) < loanSt.maxDebt) return false;
  }

  // 1. Recoverable cargo inventory
  if (Object.values(state.inventory || {}).some((item) => item && safeNonNeg(item.qty) > 0)) {
    return false;
  }

  // 2. Recoverable bank investments & active player lending contracts
  if (
    (state.bank?.cds?.length ?? 0) > 0 ||
    (state.bank?.bonds?.length ?? 0) > 0 ||
    (state.bank?.lendingContracts?.length ?? 0) > 0
  ) {
    return false;
  }

  // 3. Production assets
  if ((state.assets?.length ?? 0) > 0) {
    return false;
  }

  const safeDirty = safeNonNeg(state.dirtyCash);
  const safeClean = safeNonNeg(state.cleanCash);
  const safeChecking = safeNonNeg(state.bank?.checking);
  const safeOffshore = safeNonNeg(state.bank?.offshore);
  const liquidPreCheck = safeDirty + safeClean + safeChecking + safeOffshore;

  // 4. Stash houses (current city, active drip, or reachable)
  for (const [shCityId, sh] of Object.entries(state.stashHouses || {})) {
    if (!sh) continue;
    const hasActiveDrip = Object.values(sh.items || {}).some(
      (it) =>
        it &&
        safeNonNeg(it.qty) > 0 &&
        (it.dripEnabled || safeNonNegInt(it.autoPeakDumpPrice) > 0 || it.spoilageGuard)
    );
    const shCity = CITY_MAP[shCityId];
    const isLocalSameRegion = !shCity?.isInternational && !CITY_MAP[state.cityId]?.isInternational;
    const reachable =
      shCityId === state.cityId ||
      isLocalSameRegion ||
      (shCity ? liquidPreCheck >= getRouteTravelMetrics(state.cityId, shCity.id).travelCost : false);
    if (hasActiveDrip || reachable) return false;
  }

  // 4a. Recoverable Chemical Precursors
  if (
    safeNonNegInt(state.precursors) > 0 &&
    (getPrecursorCityPrice(state.cityId) !== null || !CITY_MAP[state.cityId]?.isInternational)
  ) {
    return false;
  }

  // 4b. Liquidatable upgrades or escape gear
  const normGang = normalizeGangState(state.gang);
  const frontIdx = clamp(safeNonNegInt(state.frontLevel), 0, FRONT_UPGRADES.length - 1);
  const cargoIdx = clamp(safeNonNegInt(state.cargoLevel), 0, CARGO_UPGRADES.length - 1);
  if (
    frontIdx > 0 ||
    cargoIdx > 0 ||
    normGang.armoryLevel > 0 ||
    normGang.ammoDepotLevel > 0 ||
    normGang.hasSafeHouse ||
    normGang.hasEscapeVehicle
  ) {
    return false;
  }

  const arsenalLiquidationValue = getArsenalLiquidationValue(state, normGang);

  // 5. Active wholesale or Cartel Bulk listings (Sell cargo or Buy escrow) owned by player
  if ((state.wholesaleListings || []).some((l) => l.sellerId === actorId && safeNonNeg(l.qty) > 0)) {
    return false;
  }
  if (
    (state.bulkMarket?.globalListings || []).some(
      (gl) => gl.isHuman && gl.sellerId === actorId && safeNonNeg(gl.qty) > 0
    )
  ) {
    return false;
  }

  // 6. Net positive passive income or active Godfather tribute
  const front = FRONT_UPGRADES[frontIdx];
  const cargo = CARGO_UPGRADES[cargoIdx];
  const stashUpkeep = Object.values(state.stashHouses || {}).reduce(
    (sum, sh) => sum + Math.round(safeNonNeg(sh?.dailyUpkeep) * diff.upkeepMult),
    0
  );
  const totalUpkeep =
    Math.round(front.dailyUpkeep * diff.upkeepMult) +
    Math.round(cargo.dailyUpkeep * (FLEET_MODE_SPECS[state.fleetMode || 'balanced'] || FLEET_MODE_SPECS.balanced).upkeepMult * diff.upkeepMult) +
    Math.round(getGangDailyWages(state.gang) * diff.upkeepMult) +
    stashUpkeep;

  if (front.passiveIncome > totalUpkeep) return false;
  if (
    state.council?.godfatherId === actorId &&
    state.day <= safeNonNeg(state.council.marketTaxActiveUntil)
  ) {
    return false;
  }

  // 7. Total liquid reserves vs cheapest street unit & daily drain
  const pocketCash = safeDirty + safeClean + arsenalLiquidationValue;
  const bankReserve = safeChecking + safeOffshore;
  const totalLiquid = pocketCash + bankReserve;

  if (totalLiquid <= 0) return true;

  const brokerTax = getEffectiveBrokerTax(state, actorId);
  let cheapestBuyPrice = Number.POSITIVE_INFINITY;
  for (const entry of Object.values(state.prices || {})) {
    if (!entry || safeNonNegInt(entry.stock) <= 0) continue;
    const eff = Math.round(safeNonNeg(entry.price) * (1 + brokerTax));
    if (eff > 0 && eff < cheapestBuyPrice) cheapestBuyPrice = eff;
  }

  const netDailyDrain = Math.max(0, totalUpkeep - front.passiveIncome);
  const hasOffshoreYield = Math.round(safeOffshore * BANK_CONSTANTS.offshoreMonthlyRate) > 0;
  if (
    cheapestBuyPrice !== Number.POSITIVE_INFINITY &&
    totalLiquid < cheapestBuyPrice &&
    (totalLiquid < TURN_CORE_CONSTANTS.bankruptMinLiquidFloor ||
      (bankReserve === 0 && netDailyDrain >= pocketCash) ||
      (!hasOffshoreYield && netDailyDrain >= pocketCash))
  ) {
    return true;
  }

  return false;
}

export function checkBankruptcy(state: GameState, actorId: string = 'player'): GameState {
  if (!isBankrupt(state, actorId)) return state;
  return appendLog(
    {
      ...state,
      gameOver: true,
      victory: false,
      activeRaid: null,
      activeTrial: null,
      activeMafiaAmbush: null,
      endReasonAr:
        'إفلاس تام! نفدت أموالك وبضائعك وأصولك بالكامل دون أي مخرج للنجاة في هذا المستوى.',
      endReasonEn:
        'Total Bankruptcy! You ran out of all cash, inventory, and recoverable assets with no bailouts available.',
    },
    'danger',
    'إفلاس تام! انتهت الجولة لعدم وجود أموال أو أصول قابلة للاسترداد.',
    'BANKRUPTCY! Run ended automatically — zero recoverable cash or assets left.'
  );
}

/**
 * v4.3.0 Offline Spectator Mode:
 * Transitions either a defeated run (`post_defeat`) OR a fresh campaign (`standalone`)
 * into live AI-vs-AI World Observation with zero player upkeep, raids, or bankruptcy locks.
 */
export function enterSpectatorMode(
  state: GameState,
  reason?: 'standalone' | 'post_defeat'
): GameState {
  const resolvedReason = reason ?? (state.gameOver ? 'post_defeat' : 'standalone');
  const sortedRivals = [...(state.rivals || [])].sort(
    (a, b) => safeNonNeg(b.netWorth) - safeNonNeg(a.netWorth)
  );
  const topDon = sortedRivals[0];
  const nextCouncil =
    state.council.godfatherId === 'player'
      ? {
          ...state.council,
          godfatherId: topDon?.id || 'carlo',
          godfatherNameAr: topDon?.nameAr || 'المجلس الانتقالي',
          godfatherNameEn: topDon?.nameEn || 'Interim Commission',
          electionPending: false,
          electionDeadlineTs: null,
          marketTaxActiveUntil: 0,
        }
      : {
          ...state.council,
          electionPending: false,
          electionDeadlineTs: null,
        };

  const nextWarfare = state.warfare
    ? {
        ...state.warfare,
        pendingUltimatum: null,
        activeWars: (state.warfare.activeWars || []).filter(
          (w) => w.actorA !== 'player' && w.actorB !== 'player'
        ),
        grievances: (state.warfare.grievances || []).filter(
          (g) => g.victimId !== 'player' && g.againstId !== 'player'
        ),
      }
    : createInitialWarfareState();

  const nextSyndicateWorld = state.syndicateWorld
    ? {
        ...state.syndicateWorld,
        pendingPetition: null,
        dons: Object.fromEntries(
          Object.entries(state.syndicateWorld.dons || {}).map(([id, d]) => [
            id,
            d.sponsorId === 'player' ? { ...d, sponsorId: null } : d,
          ])
        ),
        risingCrews: Object.fromEntries(
          Object.entries(state.syndicateWorld.risingCrews || {}).map(([id, c]) => [
            id,
            c.sponsorId === 'player' ? { ...c, sponsorId: null } : c,
          ])
        ),
      }
    : state.syndicateWorld;

  // v4.3.1 Zero-Player Architecture: Completely erase the human player entity from the world!
  const cleanedWholesale = (state.wholesaleListings || []).filter(
    (l) => !(l.isHuman && (l.sellerId === 'player' || l.sellerId === 'self'))
  );
  const cleanedBulk = state.bulkMarket
    ? {
        ...state.bulkMarket,
        globalListings: (state.bulkMarket.globalListings || []).filter(
          (g) => !(g.isHuman && (g.sellerId === 'player' || g.sellerId === 'self'))
        ),
      }
    : state.bulkMarket;

  const baseNext: GameState = {
    ...state,
    spectatorMode: true,
    spectatorReason: resolvedReason,
    spectatorStartedDay: state.day,
    // Always enable kinetic AI-vs-AI warfare in Spectator Mode even if coming from a Tycoon defeat!
    // v4.5.0 BUG-1 Fix: Preserve explicitly chosen finite duration in Standalone Spectator Mode; force Endless only on post-defeat continuation.
    gameMode: 'domination',
    durationMode: resolvedReason === 'post_defeat' ? 'endless' : state.durationMode || 'endless',
    maxDays: resolvedReason === 'post_defeat' ? null : state.maxDays ?? null,
    dirtyCash: 0,
    cleanCash: 0,
    debt: 0,
    heat: 0,
    suspicion: 0,
    frontLevel: 0,
    cargoLevel: 0,
    precursors: 0,
    inventory: {},
    assets: [],
    stashHouses: {},
    gang: createDefaultGangState(),
    bank: {
      checking: 0,
      offshore: 0,
      offshoreUnlocked: false,
      lastOffshoreInterestDay: 0,
      cds: [],
      bonds: [],
    },
    wholesaleListings: cleanedWholesale,
    bulkMarket: cleanedBulk,
    marketControl: purgeActorFromMarketControl(state.marketControl, 'player'),
    gameOver: false,
    victory: false,
    endReasonAr: '',
    endReasonEn: '',
    activeRaid: null,
    activeTrial: null,
    activeMafiaAmbush: null,
    council: nextCouncil,
    warfare: nextWarfare,
    syndicateWorld: nextSyndicateWorld,
  };

  return appendLog(
    baseNext,
    'info',
    resolvedReason === 'post_defeat'
      ? `سقطت إمبراطوريتك في اليوم ${state.day} — دخلت الآن وضع المشاهد الحي (Spectator Mode) لمتابعة صراع العائلات المتبقية!`
      : 'بدأت محاكاة العالم السفلي (وضع المشاهد AI vs AI) — شاهد صراع العائلات الـ 7 والعصابات الصاعدة حتى النهاية!',
    resolvedReason === 'post_defeat'
      ? `Your empire fell on Day ${state.day} — now watching the surviving syndicates battle in Live Spectator Mode!`
      : 'Underworld AI-vs-AI Simulation started (Offline Spectator Mode) — watch the 7 Dons & Rising Crews clash!'
  );
}

/**
 * Free instant camera jump in Offline Spectator Mode ($0, 0 days) to inspect live prices
 * and monopoly dynamics in any city on the atlas.
 */
export function observeSpectatorCity(state: GameState, targetCityId: string): GameState {
  if (!state.spectatorMode || !CITY_MAP[targetCityId] || targetCityId === state.cityId) {
    return state;
  }
  const worldMarketCtx = buildWorldMarketContext(state, targetCityId);
  const pRes = generateCityPrices(
    targetCityId,
    state.saturation,
    null,
    state.prngState,
    state.difficulty,
    false,
    state.thirst,
    state.mapEvents,
    state.gang,
    state.reputation?.rank ?? 1,
    worldMarketCtx
  );
  return {
    ...state,
    cityId: targetCityId,
    prices: pRes.prices,
    prngState: pRes.nextPrng,
  };
}

export function surrenderGame(state: GameState): GameState {
  if (state.gameOver) return state;
  return appendLog(
    {
      ...state,
      gameOver: true,
      victory: false,
      activeRaid: null,
      activeTrial: null,
      activeMafiaAmbush: null,
      endReasonAr: 'أعلنت استسلامك وأنهيت الجولة طوعًا.',
      endReasonEn: 'You surrendered and forfeited the run voluntarily.',
    },
    'danger',
    'أعلنت استسلامك وأنهيت الجولة.',
    'You surrendered and forfeited the run.'
  );
}

/**
 * Heat 3.0 — Operational Noise Engine (NaN-safe & named constants):
 * Quiet (<=15% cap) -> Medium (15%-45%) -> Loud (>45%), scaled by Wanted Stars & Stealth.
 */
export function computeTradeHeatGain(params: {
  qty: number;
  weightPerUnit: number;
  tradeValue: number;
  itemHeatFactor: number;
  cityMarketCapacity: number;
  effectiveItemCap?: number;
  cityPoliceMult: number;
  eventPoliceMult: number;
  diffHeatGainMult: number;
  stealthMult: number;
  wantedStars?: number;
  isSell: boolean;
}): number {
  const th = TURN_CORE_CONSTANTS.tradeHeat;
  const qty = safeNonNeg(params.qty);
  const weightPerUnit = safeNonNeg(params.weightPerUnit, 1);
  const tradeValue = safeNonNeg(params.tradeValue);
  const cap = Math.max(
    th.minItemCap,
    safeFinite(params.effectiveItemCap ?? params.cityMarketCapacity, th.defaultCityCap)
  );
  const marketShare = qty / cap;

  let volumeShock: number;
  if (marketShare <= th.quietShareMax) {
    volumeShock = th.quietShockBase + (marketShare / th.quietShareMax) * th.quietShockSpan;
  } else if (marketShare <= th.midShareMax) {
    volumeShock =
      th.midShockBase +
      ((marketShare - th.quietShareMax) / (th.midShareMax - th.quietShareMax)) * th.midShockSpan;
  } else {
    volumeShock = Math.min(
      th.loudShockCap,
      th.loudShockBase + ((marketShare - th.midShareMax) / th.loudShareSpan) * th.loudShockSpan
    );
  }

  const baseNoise =
    Math.log10(1 + tradeValue / th.valueLogDivisor) *
      (params.isSell ? th.sellValueCoeff : th.buyValueCoeff) +
    Math.sqrt(Math.max(0, qty * weightPerUnit)) *
      (params.isSell ? th.sellWeightCoeff : th.buyWeightCoeff);

  const stars = clamp(Math.floor(safeNonNeg(params.wantedStars)), 0, 5) as WantedStars;
  const wantedSens = getWantedHeatSensitivity(stars);

  const raw =
    baseNoise *
    volumeShock *
    safeNonNeg(params.itemHeatFactor, 1) *
    safeNonNeg(params.cityPoliceMult, 1) *
    safeNonNeg(params.eventPoliceMult, 1) *
    safeNonNeg(params.diffHeatGainMult, 1) *
    wantedSens *
    safeNonNeg(params.stealthMult, 1);

  const maxSingleTrade = marketShare > th.floodShareCutoff ? th.floodMaxHeat : th.normalMaxHeat;
  return clamp(roundTo(raw, 1), th.minHeat, maxSingleTrade);
}

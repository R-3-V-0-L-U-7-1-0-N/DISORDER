import { CITIES, CITY_MAP, getRouteTravelMetrics } from '../data/cities';
import { COMMODITIES, COMMODITY_MAP } from '../data/commodities';
import { getParamilitaryCouncilInfluence } from '../data/upgrades';
import { deductWalletFunds } from './assetEconomics';
import {
  COUNCIL_V2_CONFIG,
  clampLegitimacy,
  evaluateCouncilCoup,
  getActiveCouncilDecrees,
  getCouncilLegitimacy,
  isActorCouncilSanctioned,
  getCouncilMarketModifiers,
  isPaxMafiosaActive,
} from './councilDecrees';
import {
  evaluateAiGodfatherDecreeChoice,
  getDonAiProfile,
  pickStrategicMarketMove,
  selectCoalitionChampion,
} from './donStrategyAI';
import { DIFFICULTY_MARKET_MAKER_MULT, adjustCityThirst } from './economy';
import { computeElasticProgressiveValue, computeElasticWealthCost, getRegimeInstabilityMultiplier } from './elasticEconomics';
import {
  adjustSyndicateDonTreasury,
  hasBloodAllianceBetween,
  isRivalAutoSupportingPlayer,
  syncRivalsToSyndicateWorld,
} from './rivalSync';
import { computeTotalSyndicateFirepower } from './localForce';
import { recordLedger } from './ledger';
import { applySupplyDepletion, applyTradeSaturation, getNetWorth } from './market';
import { estimatePerceivedPlayerFirepower, estimatePlayerSurfaceWealth } from './treatyQueries';
import {
  formatUsd,
  isActionCrisisLocked,
  safeNonNeg,
  safeNonNegInt,
  withDonTitleAr,
  withDonTitleEn,
} from './mathGuards';
import { nextRand } from './prng';
import {
  awardReputation,
  getEffectiveLobbyCost,
  getReputationEffects,
} from './reputation';
import {
  ActiveCouncilDecree,
  AutoVoteMode,
  CasusBelliRecord,
  CouncilRival,
  CouncilState,
  DifficultyLevel,
  ElectionCandidate,
  GameState,
  PagerMessage,
} from './types';
import { getPlayerUnderworldAlignment, normalizeUnderworldRepState } from './underworld';
import { getAgencySuppression } from './wanted';

export const ELECTION_CYCLE_DAYS = 30;
export const ELECTION_WINDOW_SECONDS = 10;

export const COUNCIL_CONSTANTS = {
  maxRivalNetWorth: 250_000_000,
  minIntactRivalNwFloor: 12_000,
  pagerLogCap: 80,
  disruptedThirstAdd: 8,
  disruptedUpkeepRate: 0.012,
  disruptedUpkeepMin: 450,
  zeroAssetsBurnRate: 0.035,
  zeroAssetsBurnMin: 1_500,
  passiveRollCutoff: 0.44,
  passiveWealthRate: 0.0075,
  passiveWealthFlat: 320,
  passiveOverheadRate: 0.0008,
  passiveOverheadFlat: 100,
  passiveBustMinNw: 250_000,
  passiveBustChance: 0.04,
  passiveBustBaseRate: 0.018,
  passiveBustSpanRate: 0.025,
  passiveMultCap: 1.4,
  minUnlockNetWorthFloor: 30_000,
  specialtyPickRollMax: 0.3,
  dumpRollMin: 0.48,
  whaleBaseQty: 40,
  stdBaseQty: 18,
  qtySpan: 25,
  dumpThirstDrop: -10,
  buyThirstAdd: 9,
  whaleGrowthRate: 0.022,
  sharkGrowthRate: 0.019,
  stdGrowthRate: 0.016,
  growthFlatBonus: 650,
  tradeLossNaturalCutoff: 0.07,
  tradeLossSatCutoff: 0.35,
  tradeLossCrackdownChance: 0.45,
  tradeLossBaseRate: 0.014,
  tradeLossSpanRate: 0.022,
  tradeLossFlat: 300,
  majorSetbackLogThreshold: 15_000,
  taperTier1Nw: 1_000_000,
  taperTier2Nw: 10_000_000,
  taperTier3Nw: 50_000_000,
  localLogRollMax: 0.25,
  snitchTipRollMax: 0.08,
  snitchTargetMinNetWorth: 100_000,
  snitchHeatGain: 6,
  marketTaxTributeRate: 0.008,
  marketTaxTributeCap: 25_000,
  aiDecreeMinDay: 20,
  aiDecreeHostileRelMax: -40,
  aiDecreeTriggerChance: 0.08,
  aiDecreeCooldownDays: 8,
  aiDecreeThirstSpike: 18,
  coupResetLegitimacy: 45,
  botSelfVoteWeightMult: 1.35,
  botHostileRelCutoff: -35,
  botHostileHumanWeightMult: 0.15,
  botFriendlyRelCutoff: 15,
  botFriendlyHumanWeightMult: 1.65,
  botNeutralHumanWeightMult: 1.1,
  minCandidateScore: 5,
  minHumanMpScore: 6,
  voteFriendlyAutoSupportRel: 45,
  votedForRivalRelBoost: 25,
  electionWinRp: 120,
  firstGodfatherMilestoneRp: 100,
  lobbyRelBoost: 30,
  decreeBaseCooldownDays: 3,
  marketTaxDurationDays: 5,
  marketTaxRelPenalty: 15,
  marketTaxLegitPenalty: 10,
  marketTaxRpReward: 20,
  bribePrecinctCost: 8_000,
  bribePrecinctHeatDrop: 25,
  martialLawRelPenalty: 25,
  martialLawCooldownDays: 7,
  martialLawDelayDays: 5,
  martialLawHeatGain: 20,
  martialLawLegitPenalty: 22,
  martialLawInfamyShift: -75,
  fbiTipoffCost: 10_000,
  fbiTipoffThirstSpike: 30,
  fbiTipoffWealthRetention: 0.82,
  fbiTipoffMinNetWorth: 5_000,
  fbiTipoffMinCash: 2_000,
  fbiTipoffDisruptDays: 5,
  fbiTipoffLegitPenalty: 15,
  fbiTipoffRpReward: 25,
  fbiTipoffInfamyShift: -110,
  embargoThirstSpike: 20,
  embargoHostileRelDrop: 15,
  priceFloorRelBoost: 6,
  precursorQuotaRelDrop: 8,
  corridorRelBoost: 8,
  paxMafiosaRelBoost: 10,
  paxMafiosaHonorShift: 55,
  sanctionDisruptDays: 5,
  sanctionPriorCbLegitDelta: -5,
  sanctionGrievanceCap: 40,
} as const;

const VALID_AUTO_VOTE_MODES = new Set<string>(['manual', 'self', 'random']);

/** Cycle-free pager log helper identical in shape to `turnProcessor.appendLog`. */
export function appendCouncilLog(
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
    ].slice(0, COUNCIL_CONSTANTS.pagerLogCap),
  };
}

/** Cycle-free, NaN-safe wallet spend replacing `turnProcessor.spendCash` inside council modules. */
export function spendCouncilCash(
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

/**
 * Smooth diminishing-returns taper for Market Maker Dons so they remain strong cartels
 * early/mid-game while plateauing realistically ($20M–$150M, hard cap $250M) instead of $100B runaway.
 */
/** v5.3.2 Live Elastic Market Tax Daily Tribute Estimator (used identically by engine & UI). */
export function getEstimatedMarketTaxDailyTribute(state: Pick<GameState, 'rivals'>): number {
  const totalRivalWealth = (state.rivals || []).reduce((s, r) => s + safeNonNeg(r.netWorth), 0);
  return computeElasticProgressiveValue(totalRivalWealth, COUNCIL_CONSTANTS.marketTaxTributeRate, {
    floor: 0,
    midBreak: 10_000_000,
    ultraBreak: 80_000_000,
    roundStep: 100,
  });
}

export function getRivalGrowthTaper(netWorth: number): number {
  const nw = safeNonNeg(netWorth);
  const c = COUNCIL_CONSTANTS;
  if (nw <= c.taperTier1Nw) return 1.0;
  if (nw <= c.taperTier2Nw) {
    return 1.0 - ((nw - c.taperTier1Nw) / (c.taperTier2Nw - c.taperTier1Nw)) * 0.58;
  }
  if (nw <= c.taperTier3Nw) {
    return 0.42 - ((nw - c.taperTier2Nw) / (c.taperTier3Nw - c.taperTier2Nw)) * 0.3;
  }
  return 0.05;
}

export function createInitialRivals(
  difficulty: DifficultyLevel = 'medium'
): CouncilRival[] {
  const mm = DIFFICULTY_MARKET_MAKER_MULT[difficulty] ?? 1.0;

  return [
    {
      id: 'marco',
      nameAr: 'فيتو كاستيلّانو (قيصر الأرصفة)',
      nameEn: 'Vito Castellano ("The Dockmaster")',
      roleAr: 'بارون الحاويات المهيمن على أرصفة الميناء المحلي',
      roleEn: 'Ironfisted container baron commanding Local Docks',
      archetype: 'whale',
      cityId: 'local_docks',
      homeCityId: 'local_docks',
      specialtyCommodities: ['captagon', 'cocaine', 'ecstasy'],
      marketPower: mm,
      disruptedDaysLeft: 0,
      netWorth: Math.round(18000 * mm),
      influence: 25,
      relation: 0,
      bribedForElection: false,
      lastActionAr: 'يطرح شحنات جملة في الميناء المحلي.',
      lastActionEn: 'Supplying wholesale lots at Local Docks.',
    },
    {
      id: 'viktor',
      nameAr: 'نقولا ديميتروف (شبح صوفيا)',
      nameEn: 'Nikolai Dimitrov ("Ghost of Sofia")',
      roleAr: 'صراف الظل وسيد خطوط قنب الشفشاون السرية',
      roleEn: 'Shadow financier running silent Chefchaouen hashish corridors',
      archetype: 'ghost',
      cityId: 'bronx',
      homeCityId: 'chefchaouen',
      specialtyCommodities: ['hashish', 'weed', 'shrooms'],
      marketPower: mm,
      disruptedDaysLeft: 0,
      netWorth: Math.round(15000 * mm),
      influence: 20,
      relation: 5,
      bribedForElection: false,
      lastActionAr: 'يدير خط إمداد الحشيش للبرونكس.',
      lastActionEn: 'Managing hashish supply into The Bronx.',
    },
    {
      id: 'elena',
      nameAr: 'فاليريا فورونوفا (الأرملة البيضاء)',
      nameEn: 'Valeria Voronova ("The White Widow")',
      roleAr: 'سيدة معامل البراتفا في براغ للمنشطات والمهلوسات الفائقة',
      roleEn: 'Bratva master chemist ruling Prague apex synths & hallucinogens',
      archetype: 'chemist',
      cityId: 'manhattan',
      homeCityId: 'prague',
      specialtyCommodities: ['meth', 'lsd', 'dmt', 'oxycodone'],
      marketPower: mm,
      disruptedDaysLeft: 0,
      netWorth: Math.round(22000 * mm),
      influence: 22,
      relation: -5,
      bribedForElection: false,
      lastActionAr: 'تطرح دفعات نقية في مانهاتن.',
      lastActionEn: 'Supplying high-purity lots in Manhattan.',
    },
    {
      id: 'salem',
      nameAr: 'أوكتافيو ميندوزا (إل باترون)',
      nameEn: 'Octavio Mendoza ("El Patrón")',
      roleAr: 'بارون كارتيل ميديلين وسيد خطوط الكوكايين إلى ميامي',
      roleEn: 'Medellin cartel lord commanding rapid Miami cocaine corridors',
      archetype: 'smuggler',
      cityId: 'miami',
      homeCityId: 'medellin',
      specialtyCommodities: ['cocaine', 'codeine', 'crack'],
      marketPower: mm,
      disruptedDaysLeft: 0,
      netWorth: Math.round(14000 * mm),
      influence: 15,
      relation: 10,
      bribedForElection: false,
      lastActionAr: 'يشحن قافلة من ميديلين إلى ميامي.',
      lastActionEn: 'Running convoys from Medellin to Miami.',
    },
    {
      id: 'carlo',
      nameAr: 'الدون سالفاتوري موريلّي (العجوز)',
      nameEn: 'Don Salvatore Morelli ("Il Vecchio")',
      roleAr: 'بطريرك اللجنة الصقلية في مانهاتن وشبكة الأدوية الفاخرة',
      roleEn: 'Patriarch of Manhattan’s Old Sicilian Commission & luxury pharma',
      archetype: 'enforcer',
      cityId: 'manhattan',
      homeCityId: 'manhattan',
      specialtyCommodities: ['oxycodone', 'xanax', 'cocaine'],
      marketPower: mm,
      disruptedDaysLeft: 0,
      netWorth: Math.round(25000 * mm),
      influence: 35,
      relation: -10,
      bribedForElection: false,
      lastActionAr: 'يحشد الأصوات ويدير سوق الأدوية.',
      lastActionEn: 'Rallying council votes and pharma hubs.',
    },
    {
      id: 'raven',
      nameAr: 'إيميليو فاسكيز (القبر المفتوح)',
      nameEn: 'Emilio Vasquez ("El Soplón")',
      roleAr: 'سمسار استخبارات غادر يبيع المتصدرين للادعاء الفيدرالي',
      roleEn: 'Treacherous Bronx intel broker selling leaders to federal agents',
      archetype: 'snitch',
      cityId: 'bronx',
      homeCityId: 'bronx',
      specialtyCommodities: ['spice', 'speed', 'pcp'],
      marketPower: mm,
      disruptedDaysLeft: 0,
      netWorth: Math.round(11000 * mm),
      influence: 18,
      relation: -15,
      bribedForElection: false,
      lastActionAr: 'يجمع معلومات عن المنافسين.',
      lastActionEn: 'Gathering intel on rivals.',
    },
    {
      id: 'yuki',
      nameAr: 'كوميكو كوروغاوا (الأفعى القرمزية)',
      nameEn: 'Kumiko Kurogawa ("Crimson Viper")',
      roleAr: 'ممولة ثالوث هونج كونج وسيدة الأفيونيات الثقيلة في آسيا',
      roleEn: 'Hong Kong Triad financier ruling Asian heavy opiates & credit',
      archetype: 'shark',
      cityId: 'local_docks',
      homeCityId: 'hongkong',
      specialtyCommodities: ['heroin', 'morphine', 'ketamine', 'fentanyl'],
      marketPower: mm,
      disruptedDaysLeft: 0,
      netWorth: Math.round(20000 * mm),
      influence: 28,
      relation: 0,
      bribedForElection: false,
      lastActionAr: 'تموّل شحنات آسيا وتستغل الأزمات.',
      lastActionEn: 'Financing Asian supply & liquidity spikes.',
    },
  ];
}

export function createInitialCouncil(): CouncilState {
  return {
    godfatherId: 'carlo',
    godfatherNameAr: 'الدون سالفاتوري موريلّي (العجوز)',
    godfatherNameEn: 'Don Salvatore Morelli ("Il Vecchio")',
    nextElectionDay: ELECTION_CYCLE_DAYS,
    electionInterval: ELECTION_CYCLE_DAYS,
    electionPending: false,
    decreeCooldownUntil: 1,
    marketTaxActiveUntil: 0,
    autoVoteMode: 'manual',
    electionDeadlineTs: null,
    legitimacy: COUNCIL_V2_CONFIG.initialLegitimacy,
    activeDecrees: [],
    lastElectionSummaryAr: `الدون سالفاتوري موريلّي يترأس المجلس حاليًا. الانتخابات شهرية (كل ${ELECTION_CYCLE_DAYS} يوم).`,
    lastElectionSummaryEn: `Don Salvatore Morelli currently chairs the Commission. Elections are monthly (every ${ELECTION_CYCLE_DAYS} days).`,
  };
}

export function setAutoVoteMode(state: GameState, mode: AutoVoteMode): GameState {
  if (state.gameOver || !VALID_AUTO_VOTE_MODES.has(mode)) return state;
  return {
    ...state,
    council: { ...state.council, autoVoteMode: mode },
  };
}

export function pickAutoVoteTarget(
  candidateIds: string[],
  myActorId: string,
  mode: AutoVoteMode,
  prngState?: number
): string {
  if (mode === 'random' && candidateIds.length > 0) {
    let seed = typeof prngState === 'number' && Number.isFinite(prngState) ? prngState : 0x9e3779b9;
    for (let i = 0; i < myActorId.length; i++) {
      seed = (Math.imul(seed, 31) + myActorId.charCodeAt(i)) | 0;
    }
    const r = nextRand(seed);
    return candidateIds[Math.floor(r.value * candidateIds.length)];
  }
  return myActorId;
}

type CouncilLog = { type: 'rival' | 'info' | 'warn' | 'success' | 'danger'; ar: string; en: string };

/** Pure per-rival turn step preserving exact r1 -> r2 -> r3 PRNG draw order. */
function tickSingleRival(params: {
  rival: CouncilRival;
  state: GameState;
  actorId: string;
  mm: number;
  saturation: GameState['saturation'];
  supplyDepletion: GameState['supplyDepletion'];
  thirst: Record<string, Record<string, number>>;
  rngStart: number;
}): {
  nextRival: CouncilRival;
  saturation: GameState['saturation'];
  supplyDepletion: GameState['supplyDepletion'];
  thirst: Record<string, Record<string, number>>;
  heatDelta: number;
  wpDelta: number;
  leakedByRivalId?: string;
  nextPrng: number;
  logs: CouncilLog[];
} {
  const c = COUNCIL_CONSTANTS;
  const { rival, state, mm } = params;
  const aiProf = getDonAiProfile(state.difficulty);
  let rng = params.rngStart;
  let nextSaturation = params.saturation;
  let nextDepletion = params.supplyDepletion;
  let nextThirst = params.thirst;
  let heatDelta = 0;
  let wpDelta = 0;
  const logs: CouncilLog[] = [];

  const r1 = nextRand(rng);
  rng = r1.nextState;
  const r2 = nextRand(rng);
  rng = r2.nextState;
  const r3 = nextRand(rng);
  rng = r3.nextState;

  const rivalNw = safeNonNeg(rival.netWorth);
  const donActor = state.syndicateWorld?.dons?.[rival.id];
  const hasZeroActiveAssets = Boolean(
    donActor && (donActor.assets || []).filter((a) => safeNonNeg(a.sealedDaysLeft) <= 0).length === 0
  );
  const floorNw = hasZeroActiveAssets ? 0 : Math.min(rivalNw, c.minIntactRivalNwFloor);

  if (safeNonNegInt(rival.disruptedDaysLeft) > 0) {
    const nextDis = safeNonNegInt(rival.disruptedDaysLeft, 1) - 1;
    const burn = Math.round(Math.max(c.disruptedUpkeepMin, rivalNw * c.disruptedUpkeepRate));
    // v3.7.7 Fix: Sabotage upkeep genuinely drains rival wealth (never frozen at minIntactRivalNwFloor!)
    const burnedNw = Math.max(0, rivalNw - burn);
    const actualBurn = Math.max(0, rivalNw - burnedNw);
    for (const cid of rival.specialtyCommodities || []) {
      nextThirst = adjustCityThirst(nextThirst, rival.cityId, cid, c.disruptedThirstAdd);
    }
    return {
      nextRival: {
        ...rival,
        netWorth: burnedNw,
        disruptedDaysLeft: nextDis,
        lastActionAr:
          nextDis > 0
            ? actualBurn > 0
              ? `قوافله معطّلة (${nextDis} يوم متبقي) وينزف -$${formatUsd(actualBurn)} مصاريف تشغيل.`
              : `قوافله معطّلة (${nextDis} يوم متبقي) ورصيده مستنزف بالكامل ($0).`
            : 'أعاد تشغيل خطوط إمداده للتو.',
        lastActionEn:
          nextDis > 0
            ? actualBurn > 0
              ? `Supply convoys disrupted (${nextDis}d left) — bleeding -$${formatUsd(actualBurn)} upkeep.`
              : `Supply convoys disrupted (${nextDis}d left) — treasury depleted ($0).`
            : 'Just restored supply convoys.',
      },
      saturation: nextSaturation,
      supplyDepletion: nextDepletion,
      thirst: nextThirst,
      heatDelta: 0,
      wpDelta: 0,
      nextPrng: rng,
      logs,
    };
  }

  // Stripped of all active facilities -> genuine operating burn toward bankruptcy (no phantom growth!)
  if (hasZeroActiveAssets) {
    const upkeepBurn = Math.round(Math.max(c.zeroAssetsBurnMin, rivalNw * c.zeroAssetsBurnRate));
    const nextNw = Math.max(0, rivalNw - upkeepBurn);
    return {
      nextRival: {
        ...rival,
        netWorth: nextNw,
        lastActionAr: `بلا منشآت نشطة — ينزف -$${formatUsd(upkeepBurn)} يوميًا نحو الإفلاس.`,
        lastActionEn: `Zero active facilities — bleeding -$${formatUsd(upkeepBurn)}/day toward bankruptcy.`,
      },
      saturation: nextSaturation,
      supplyDepletion: nextDepletion,
      thirst: nextThirst,
      heatDelta: 0,
      wpDelta: 0,
      nextPrng: rng,
      logs,
    };
  }

  // v6.10.0 Grand Symmetry: Real multi-day transit for AI Dons (zero 0-day cross-continent teleport!)
  if (safeNonNegInt(rival.inTransitDaysLeft) > 0 && rival.inTransitDestCityId && CITY_MAP[rival.inTransitDestCityId]) {
    const remTransit = safeNonNegInt(rival.inTransitDaysLeft) - 1;
    const destCity = CITY_MAP[rival.inTransitDestCityId];
    if (remTransit > 0) {
      return {
        nextRival: {
          ...rival,
          inTransitDaysLeft: remTransit,
          lastActionAr: `في طريق الشحن إلى ${destCity.nameAr} (${remTransit}ي متبقية).`,
          lastActionEn: `In transit to ${destCity.nameEn} (${remTransit}d remaining).`,
        },
        saturation: nextSaturation,
        supplyDepletion: nextDepletion,
        thirst: nextThirst,
        heatDelta: 0,
        wpDelta: 0,
        nextPrng: rng,
        logs,
      };
    }
    // Arrived today — complete the planned trade in destination city immediately!
    const arrivalTaper = getRivalGrowthTaper(rivalNw);
    const arrivalSpecs = rival.specialtyCommodities?.length ? rival.specialtyCommodities : ['cocaine'];
    const arrCommId = arrivalSpecs[Math.floor(r2.value * arrivalSpecs.length)] || 'cocaine';
    const arrComm = COMMODITY_MAP[arrCommId] || COMMODITIES[0];
    const arrivalRate =
      rival.archetype === 'whale'
        ? c.whaleGrowthRate
        : rival.archetype === 'shark'
        ? c.sharkGrowthRate
        : c.stdGrowthRate;
    const arrivalHaul = Math.round(
      (rivalNw * arrivalRate * arrivalTaper + c.growthFlatBonus) *
        (1.15 + r1.value * 0.55) *
        aiProf.activeTradeGrowthMult
    );
    const arrQty = Math.round((c.stdBaseQty + r2.value * c.qtySpan) * mm);
    const arrDump = destCity.type === 'luxury' || destCity.type === 'hub' || r3.value > 0.45;
    nextSaturation = applyTradeSaturation(nextSaturation, destCity.id, arrComm.id, arrDump ? arrQty : -arrQty);
    if (!arrDump) {
      nextDepletion = applySupplyDepletion(nextDepletion, destCity.id, arrComm.id, arrQty);
    }
    nextThirst = adjustCityThirst(nextThirst, destCity.id, arrComm.id, arrDump ? c.dumpThirstDrop : c.buyThirstAdd);
    return {
      nextRival: {
        ...rival,
        cityId: destCity.id,
        netWorth: Math.min(c.maxRivalNetWorth, Math.max(floorNw, rivalNw + arrivalHaul)),
        inTransitDaysLeft: 0,
        inTransitDestCityId: undefined,
        lastActionAr: `وصل إلى ${destCity.nameAr} وأتم صفقة ${arrComm.nameAr}.`,
        lastActionEn: `Arrived in ${destCity.nameEn} and closed a ${arrComm.nameEn} shipment.`,
      },
      saturation: nextSaturation,
      supplyDepletion: nextDepletion,
      thirst: nextThirst,
      heatDelta: 0,
      wpDelta: 0,
      nextPrng: rng,
      logs,
    };
  }

  const taper = getRivalGrowthTaper(rivalNw);

  if (r1.value > c.passiveRollCutoff) {
    // High-NW Market Makers face occasional customs/law enforcement seizures just like the player
    if (rivalNw >= c.passiveBustMinNw && r2.value < c.passiveBustChance) {
      const bustLoss = Math.round(
        rivalNw * (c.passiveBustBaseRate + r3.value * c.passiveBustSpanRate)
      );
      const nextNw = Math.max(floorNw, rivalNw - bustLoss);
      const cityAr = CITY_MAP[rival.cityId]?.nameAr || rival.cityId;
      const cityEn = CITY_MAP[rival.cityId]?.nameEn || rival.cityId;
      const actAr = `تعرّض لمصادرة أمنية (-$${formatUsd(bustLoss)}) في ${cityAr}`;
      const actEn = `Hit by enforcement seizure (-$${formatUsd(bustLoss)}) in ${cityEn}`;
      if (bustLoss >= c.majorSetbackLogThreshold && r3.value < 0.45) {
        logs.push({
          type: 'rival',
          ar: `ضربة أمنية لمنافس: ${rival.nameAr} ${actAr}!`,
          en: `Rival Bust: ${rival.nameEn} ${actEn}!`,
        });
      }
      return {
        nextRival: {
          ...rival,
          netWorth: nextNw,
          lastActionAr: actAr,
          lastActionEn: actEn,
        },
        saturation: nextSaturation,
        supplyDepletion: nextDepletion,
        thirst: nextThirst,
        heatDelta: 0,
        wpDelta: 0,
        nextPrng: rng,
        logs,
      };
    }

    const grossPassive =
      (rivalNw * c.passiveWealthRate * taper + c.passiveWealthFlat) * Math.min(aiProf.passiveMultCap, mm);
    const overhead = rivalNw * c.passiveOverheadRate + c.passiveOverheadFlat;
    const netPassive = Math.round(grossPassive - overhead);
    // BUG-1 Fix: Never leave stale zero-active-facilities or convoy-disruption warnings on a healthy passive turn!
    const hasStaleWarning =
      rival.lastActionEn.startsWith('Zero active facilities') ||
      rival.lastActionEn.startsWith('Supply convoys disrupted') ||
      rival.lastActionEn.startsWith('Just restored') ||
      rival.lastActionEn.startsWith('Raided by');
    const passiveCityAr = CITY_MAP[rival.cityId]?.nameAr || rival.cityId;
    const passiveCityEn = CITY_MAP[rival.cityId]?.nameEn || rival.cityId;
    return {
      nextRival: {
        ...rival,
        netWorth: Math.min(c.maxRivalNetWorth, Math.max(floorNw, rivalNw + netPassive)),
        ...(hasStaleWarning
          ? {
              lastActionAr: `يدير خطوط إمداده بهدوء في ${passiveCityAr}.`,
              lastActionEn: `Quietly managing supply lines in ${passiveCityEn}.`,
            }
          : {}),
      },
      saturation: nextSaturation,
      supplyDepletion: nextDepletion,
      thirst: nextThirst,
      heatDelta: 0,
      wpDelta: 0,
      nextPrng: rng,
      logs,
    };
  }

  // v4.1.0 Utility AI market move: smart thirst/saturation reading + hostile Targeted Sniping!
  const move = pickStrategicMarketMove({
    rival,
    state,
    rivalNw,
    r1: r1.value,
    r2: r2.value,
    r3: r3.value,
    saturation: nextSaturation,
    thirst: nextThirst,
  });
  let targetCity = CITY_MAP[move.cityId] || CITIES[0];
  const targetCommodity = COMMODITY_MAP[move.commodityId] || COMMODITIES[0];
  const isDumping = move.isDumping;
  const isTargetedSnipe = move.isTargetedSnipe;

  // v6.10.0 Grand Symmetry: AI Dons under No-Fly (Heat >= 80 or Interpol >= 95) pay a real border bribe or stay local!
  const donHotNoFly =
    safeNonNeg(donActor?.heat) >= 80 || safeNonNeg(donActor?.agencyCases?.interpol) >= 95;
  const crossingBorder =
    targetCity.id !== rival.cityId &&
    Boolean(CITY_MAP[rival.cityId]?.isInternational || targetCity.isInternational);
  let aiBorderBribeFee = 0;
  if (donHotNoFly && crossingBorder) {
    const bribeNeeded = Math.max(3_500, Math.round(getRouteTravelMetrics(rival.cityId, targetCity.id).travelCost * 1.6));
    if (rivalNw > floorNw + bribeNeeded + 6_000) {
      aiBorderBribeFee = bribeNeeded;
    } else {
      targetCity = CITY_MAP[rival.cityId] || CITIES[0];
    }
  }

  // v6.10.0 Multi-day geographic transit: Rational AI Dons only book expensive multi-day flights when wealthy enough to profit; otherwise stay regional/local!
  let routeMetrics = getRouteTravelMetrics(rival.cityId, targetCity.id);
  if (
    targetCity.id !== rival.cityId &&
    routeMetrics.travelDays > 1 &&
    !isTargetedSnipe &&
    rivalNw < Math.max(45_000, (routeMetrics.travelCost + aiBorderBribeFee) * 14)
  ) {
    targetCity = CITY_MAP[rival.cityId] || CITIES[0];
    routeMetrics = getRouteTravelMetrics(rival.cityId, targetCity.id);
  }
  if (targetCity.id !== rival.cityId && routeMetrics.travelDays > 1 && !isTargetedSnipe) {
    const farePaid = Math.min(Math.max(0, rivalNw - floorNw), routeMetrics.travelCost + aiBorderBribeFee);
    const transitDaysRem = routeMetrics.travelDays - 1;
    return {
      nextRival: {
        ...rival,
        netWorth: Math.max(floorNw, rivalNw - farePaid),
        inTransitDaysLeft: transitDaysRem,
        inTransitDestCityId: targetCity.id,
        lastActionAr: `أقلع إلى ${targetCity.nameAr} (${routeMetrics.travelDays}ي سفر • تذكرة $${formatUsd(farePaid)}).`,
        lastActionEn: `Departed for ${targetCity.nameEn} (${routeMetrics.travelDays}d transit • $${formatUsd(farePaid)} fare).`,
      },
      saturation: nextSaturation,
      supplyDepletion: nextDepletion,
      thirst: nextThirst,
      heatDelta: 0,
      wpDelta: 0,
      nextPrng: rng,
      logs,
    };
  }

  const preTradeSat = nextSaturation[targetCity.id]?.[targetCommodity.id] ?? 0;
  const baseQty = (rival.archetype === 'whale' ? c.whaleBaseQty : c.stdBaseQty) * mm;
  const qty = Math.round(baseQty + r2.value * c.qtySpan * mm);
  nextSaturation = applyTradeSaturation(nextSaturation, targetCity.id, targetCommodity.id, isDumping ? qty : -qty);
  if (!isDumping) {
    nextDepletion = applySupplyDepletion(nextDepletion, targetCity.id, targetCommodity.id, qty);
  }
  nextThirst = adjustCityThirst(
    nextThirst,
    targetCity.id,
    targetCommodity.id,
    isDumping ? c.dumpThirstDrop : c.buyThirstAdd
  );

  const hasCityCrackdown = (state.mapEvents || []).some(
    (ev) => ev.cityId === targetCity.id && ev.kind === 'dea_crackdown' && ev.expiresDay >= state.day
  );
  const hitCrackdownBust = hasCityCrackdown && r2.value < c.tradeLossCrackdownChance;
  const hitSaturatedDumpLoss = isDumping && preTradeSat > c.tradeLossSatCutoff;
  const hitBadTrade = hitCrackdownBust || hitSaturatedDumpLoss || r1.value < c.tradeLossNaturalCutoff;

  const cityAr = CITY_MAP[targetCity.id]?.nameAr || targetCity.id;
  const cityEn = CITY_MAP[targetCity.id]?.nameEn || targetCity.id;

  let nextNw: number;
  let lastActionAr: string;
  let lastActionEn: string;

  if (hitBadTrade) {
    const lossMult = hitCrackdownBust ? 1.35 : 1.0;
    const tradeLoss = Math.round(
      (rivalNw * (c.tradeLossBaseRate + r2.value * c.tradeLossSpanRate) + c.tradeLossFlat) *
        Math.max(0.3, taper) *
        lossMult
    );
    nextNw = Math.max(floorNw, rivalNw - tradeLoss);
    lastActionAr = hitCrackdownBust
      ? `تعرّض لمصادرة DEA في ${cityAr} (-$${formatUsd(tradeLoss)}) أثناء تداول ${targetCommodity.nameAr}`
      : `تكبّد خسارة تجارية (-$${formatUsd(tradeLoss)}) على ${targetCommodity.nameAr} في ${cityAr}`;
    lastActionEn = hitCrackdownBust
      ? `Lost -$${formatUsd(tradeLoss)} to a DEA bust trading ${targetCommodity.nameEn} in ${cityEn}`
      : `Took a -$${formatUsd(tradeLoss)} trading loss on ${targetCommodity.nameEn} in ${cityEn}`;

    if (
      (targetCity.id === state.cityId || tradeLoss >= c.majorSetbackLogThreshold) &&
      r1.value < c.localLogRollMax
    ) {
      logs.push({
        type: 'rival',
        ar: `${rival.nameAr} ${lastActionAr}!`,
        en: `${rival.nameEn} ${lastActionEn}!`,
      });
    }
  } else {
    const growthRate =
      rival.archetype === 'whale'
        ? c.whaleGrowthRate
        : rival.archetype === 'shark'
        ? c.sharkGrowthRate
        : c.stdGrowthRate;
    // v6.10.0 Council Decree Symmetry: Active Market Embargo / Price Floor genuinely affect AI Don trade margins!
    const decreeMod = getCouncilMarketModifiers(
      state.council,
      targetCity.id,
      targetCommodity.id,
      targetCommodity.category,
      state.day
    );
    const decreeProfitMult =
      decreeMod.stockMult < 0.8 ? 0.65 : decreeMod.priceMult > 1.05 ? 1.12 : 1.0;
    const profit = Math.round(
      (rivalNw * growthRate * taper + c.growthFlatBonus) *
        (0.75 + r1.value * 0.65) *
        aiProf.activeTradeGrowthMult *
        decreeProfitMult
    );
    const travelFee =
      targetCity.id !== rival.cityId && rivalNw > floorNw + 5_000
        ? Math.min(routeMetrics.travelCost + aiBorderBribeFee, Math.round(profit * 0.35))
        : aiBorderBribeFee;
    nextNw = Math.min(c.maxRivalNetWorth, Math.max(floorNw, rivalNw + profit - travelFee));
    lastActionAr = isTargetedSnipe
      ? `قنص سوقك عمدًا وأغرق ${cityAr} بـ ${targetCommodity.nameAr} لضرب هامش ربحك!`
      : isDumping
      ? `أغرق سوق ${cityAr} بـ ${targetCommodity.nameAr}`
      : `سحب كمية من ${targetCommodity.nameAr} في ${cityAr}`;
    lastActionEn = isTargetedSnipe
      ? `Targeted snipe: flooded ${cityEn} with ${targetCommodity.nameEn} to crush your margin!`
      : isDumping
      ? `Dumped ${targetCommodity.nameEn} in ${cityEn}`
      : `Bought out ${targetCommodity.nameEn} in ${cityEn}`;

    if (isTargetedSnipe || (targetCity.id === state.cityId && r1.value < c.localLogRollMax)) {
      logs.push({
        type: isTargetedSnipe ? 'warn' : 'rival',
        ar: `${rival.nameAr}: ${lastActionAr}`,
        en: `${rival.nameEn}: ${lastActionEn}`,
      });
    }
  }

  // v4.1.0 Asymmetric Dirty War: hostile outgunned Ghost/Snitch Dons leak intel to Police/FBI!
  const playerNwNow = estimatePlayerSurfaceWealth(state);
  const playerFpNow = estimatePerceivedPlayerFirepower(state, rival.id, computeTotalSyndicateFirepower(state));
  const donFpNow = safeNonNeg(donActor?.firepower, 120);
  const isDirtyWarActor =
    (rival.archetype === 'snitch' || rival.archetype === 'ghost') &&
    rival.relation <= -25 &&
    donFpNow < Math.max(200, playerFpNow * 0.9);
  const tipProb = isDirtyWarActor ? Math.max(c.snitchTipRollMax, aiProf.dirtyWarChance) : c.snitchTipRollMax;

  let leakedByRivalId: string | undefined;
  if (
    !state.spectatorMode &&
    (rival.archetype === 'snitch' || isDirtyWarActor) &&
    r2.value < tipProb &&
    playerNwNow > c.snitchTargetMinNetWorth
  ) {
    leakedByRivalId = rival.id;
    // Cross-Pillar Mafia 4.0 × Law 3.0: An active FBI or Local PD Mole intercepts & kills rival police tip-offs!
    const hasLawShieldMole =
      getAgencySuppression(state, 'fbi') > 0 || getAgencySuppression(state, 'local_pd') > 0;
    if (hasLawShieldMole) {
      logs.push({
        type: 'success',
        ar: `جاسوسك القانوني أحبط تسريبًا أمنيًا من ${rival.nameAr} قبل وصوله للشرطة! (0% Heat عليك وحق ثأر ضده)`,
        en: `Your Law Mole intercepted a police tip-off from ${rival.nameEn} before it hit the desk! (0 Heat & Casus Belli gained)`,
      });
    } else {
      const addedHeat = isDirtyWarActor && aiProf.tier === 'ruthless' ? c.snitchHeatGain + 3 : c.snitchHeatGain;
      heatDelta += addedHeat;
      if (isDirtyWarActor && (aiProf.tier === 'tactical' || aiProf.tier === 'ruthless')) {
        wpDelta += aiProf.tier === 'ruthless' ? 45 : 25;
      }
      logs.push({
        type: 'warn',
        ar: `حرب ظل! ${rival.nameAr} سرّب تحركاتك للسلطات (+${addedHeat}% Heat${wpDelta > 0 ? ` و+${wpDelta} WP` : ''}) — حصلت على حق ثأر (Casus Belli) ضده!`,
        en: `Shadow Warfare! ${rival.nameEn} leaked your dossier to authorities (+${addedHeat}% Heat${wpDelta > 0 ? ` & +${wpDelta} WP` : ''}) — you gained valid Casus Belli!`,
      });
    }
  }

  return {
    nextRival: {
      ...rival,
      cityId: targetCity.id,
      netWorth: nextNw,
      lastActionAr,
      lastActionEn,
    },
    saturation: nextSaturation,
    supplyDepletion: nextDepletion,
    thirst: nextThirst,
    heatDelta,
    wpDelta,
    leakedByRivalId,
    nextPrng: rng,
    logs,
  };
}

/** Phase 5 + v4.1.0 Strategic AI Godfather: selects highest-utility hostile decree against the player. */
function maybeIssueHostileAiEmbargo(params: {
  state: GameState;
  actorId: string;
  nextRivals: CouncilRival[];
  nextCouncil: CouncilState;
  liveDecrees: ActiveCouncilDecree[];
  thirstIn: Record<string, Record<string, number>>;
  rngStart: number;
}): {
  council: CouncilState;
  thirst: Record<string, Record<string, number>>;
  heatDelta: number;
  wpDelta: number;
  sanctionPlayerUntilDay: number;
  haltAllWars?: boolean;
  gfCostPaid: number;
  gfId: string | null;
  nextPrng: number;
  log: CouncilLog | null;
} {
  const c = COUNCIL_CONSTANTS;
  const { state, actorId, nextRivals, nextCouncil, liveDecrees, thirstIn } = params;
  const empty = {
    council: nextCouncil,
    thirst: thirstIn,
    heatDelta: 0,
    wpDelta: 0,
    sanctionPlayerUntilDay: 0,
    haltAllWars: false,
    gfCostPaid: 0,
    gfId: null,
    nextPrng: params.rngStart,
    log: null,
  };
  if (
    state.spectatorMode ||
    nextCouncil.godfatherId === actorId ||
    state.day < c.aiDecreeMinDay ||
    state.day < nextCouncil.decreeCooldownUntil ||
    liveDecrees.length >= COUNCIL_V2_CONFIG.maxActiveDecrees ||
    nextCouncil.electionPending
  ) {
    return empty;
  }

  const gfRival = nextRivals.find((r) => r.id === nextCouncil.godfatherId);
  if (!gfRival || gfRival.relation > c.aiDecreeHostileRelMax || safeNonNegInt(gfRival.disruptedDaysLeft) > 0) {
    return empty;
  }

  const aiProf = getDonAiProfile(state.difficulty);
  const rAiDec = nextRand(params.rngStart);
  if (rAiDec.value >= aiProf.aiDecreeChance) {
    return { ...empty, nextPrng: rAiDec.nextState };
  }

  const gfActor = state.syndicateWorld?.dons?.[gfRival.id];
  const playerFp = estimatePerceivedPlayerFirepower(state, gfRival.id, computeTotalSyndicateFirepower(state));
  const playerUwScore = normalizeUnderworldRepState(state.underworldRep).score;
  const isDomination = state.gameMode === 'domination';
  const isAtWarWithGf = (state.warfare?.activeWars || []).some(
    (w) =>
      w.expiresDay >= state.day &&
      ((w.actorA === actorId && w.actorB === gfRival.id) ||
        (w.actorB === actorId && w.actorA === gfRival.id))
  );
  const choice = evaluateAiGodfatherDecreeChoice({
    state,
    gfRival,
    gfActor,
    playerFp,
    playerUnderworldScore: playerUwScore,
    isDomination,
    isAtWarWithGf,
    playerAlreadySanctioned: isActorCouncilSanctioned(nextCouncil, actorId, state.day),
    paxAlreadyActive: isPaxMafiosaActive(nextCouncil, state.day),
  });

  // v5.3.2 Symmetric Elastic Decree Economics: AI Godfather pays the EXACT same elastic cost & legitimacy curve as Player!
  const curGfLegit = getCouncilLegitimacy(nextCouncil);
  const aiInstabilityMult = getRegimeInstabilityMultiplier(curGfLegit);
  const gfNw = safeNonNeg(gfRival.netWorth);
  const computeAiDecreeFee = (floor: number, baseRate: number) =>
    computeElasticWealthCost(gfNw, {
      floor,
      graceThreshold: 350_000,
      baseRate,
      contextMult: aiInstabilityMult,
      roundStep: 500,
    });

  if (choice.kind === 'pax_mafiosa') {
    const cfgPax = COUNCIL_V2_CONFIG.decrees.pax_mafiosa;
    const paxFee = computeAiDecreeFee(cfgPax.cost, 0.013);
    if (gfNw < paxFee + 8_000) {
      return { ...empty, nextPrng: rAiDec.nextState };
    }
    const aiDecree: ActiveCouncilDecree = {
      id: `dec-ai-pax-${gfRival.id}-${state.day}`,
      kind: 'pax_mafiosa',
      issuedBy: gfRival.id,
      issuedDay: state.day,
      expiresDay: state.day + cfgPax.durationDays,
      titleAr: 'هدنة المجلس العليا (Pax Mafiosa)',
      titleEn: 'Pax Mafiosa Ceasefire',
    };
    return {
      council: {
        ...nextCouncil,
        legitimacy: clampLegitimacy(curGfLegit + cfgPax.legitimacyDelta),
        activeDecrees: [...liveDecrees, aiDecree],
        decreeCooldownUntil: state.day + c.aiDecreeCooldownDays,
      },
      thirst: thirstIn,
      heatDelta: 0,
      wpDelta: 0,
      sanctionPlayerUntilDay: 0,
      haltAllWars: true,
      gfCostPaid: paxFee,
      gfId: gfRival.id,
      nextPrng: rAiDec.nextState,
      log: {
        type: 'rival',
        ar: `مناورة ذكية من العرّاب ${gfRival.nameAr}! دفع $${formatUsd(paxFee)} وأعلن «هدنة المجلس العليا» لحماية إمبراطوريته!`,
        en: `STRATEGIC GODFATHER DECREE! ${gfRival.nameEn} paid $${formatUsd(paxFee)} to invoke Pax Mafiosa Ceasefire!`,
      },
    };
  }

  if (choice.kind === 'fbi_tipoff_player') {
    const tipCost = computeElasticWealthCost(Math.max(gfNw, getNetWorth(state, actorId)), {
      floor: c.fbiTipoffCost,
      graceThreshold: 500_000,
      baseRate: 0.014,
      roundStep: 500,
    });
    if (gfNw < tipCost + 8_000) {
      return { ...empty, nextPrng: rAiDec.nextState };
    }
    const heatAdd = aiProf.tier === 'ruthless' ? 14 : 10;
    const wpAdd = aiProf.tier === 'ruthless' ? 90 : 60;
    return {
      council: {
        ...nextCouncil,
        legitimacy: clampLegitimacy(curGfLegit - 15),
        decreeCooldownUntil: state.day + c.aiDecreeCooldownDays,
      },
      thirst: thirstIn,
      heatDelta: heatAdd,
      wpDelta: wpAdd,
      sanctionPlayerUntilDay: 0,
      gfCostPaid: tipCost,
      gfId: gfRival.id,
      nextPrng: rAiDec.nextState,
      log: {
        type: 'danger',
        ar: `ضربة غدر من العرّاب ${gfRival.nameAr}! دفع $${formatUsd(tipCost)} وسرّب ملفك للـ FBI (+${heatAdd}% Heat و+${wpAdd} WP • -15 شرعية)!`,
        en: `HOSTILE GODFATHER TIP-OFF! ${gfRival.nameEn} paid $${formatUsd(tipCost)} to leak your federal file (+${heatAdd}% Heat & +${wpAdd} WP • -15 Legitimacy)!`,
      },
    };
  }

  if (choice.kind === 'council_sanction') {
    const cfgSanc = COUNCIL_V2_CONFIG.decrees.council_sanction;
    const sancFee = computeAiDecreeFee(cfgSanc.cost, 0.019);
    if (gfNw < sancFee + 8_000) {
      return { ...empty, nextPrng: rAiDec.nextState };
    }
    const expDay = state.day + cfgSanc.durationDays;
    const aiDecree: ActiveCouncilDecree = {
      id: `dec-ai-sanc-${gfRival.id}-${state.day}`,
      kind: 'council_sanction',
      issuedBy: gfRival.id,
      issuedDay: state.day,
      expiresDay: expDay,
      targetRivalId: actorId,
      titleAr: 'عقوبة المجلس ضدك (مباح الدم)',
      titleEn: 'Commission Sanction on You',
    };
    return {
      council: {
        ...nextCouncil,
        legitimacy: clampLegitimacy(curGfLegit + cfgSanc.legitimacyDelta),
        activeDecrees: [...liveDecrees, aiDecree],
        decreeCooldownUntil: state.day + c.aiDecreeCooldownDays,
      },
      thirst: thirstIn,
      heatDelta: 0,
      wpDelta: 0,
      sanctionPlayerUntilDay: expDay,
      gfCostPaid: sancFee,
      gfId: gfRival.id,
      nextPrng: rAiDec.nextState,
      log: {
        type: 'danger',
        ar: `عقوبة مجلس المافيا! دفع العرّاب ${gfRival.nameAr} $${formatUsd(sancFee)} (-18 شرعية) لإهدار حمايتك لـ ${cfgSanc.durationDays} أيام!`,
        en: `COMMISSION SANCTION! Godfather ${gfRival.nameEn} paid $${formatUsd(sancFee)} (-18 Legitimacy) to place a ${cfgSanc.durationDays}-day Sanction on YOU!`,
      },
    };
  }

  const cityObj = CITY_MAP[choice.cityId];
  const commObj = COMMODITY_MAP[choice.commodityId];
  const cfgEmb = COUNCIL_V2_CONFIG.decrees.market_embargo;
  const embFee = computeAiDecreeFee(cfgEmb.cost, 0.018);
  if (!cityObj || !commObj || gfNw < embFee + 8_000) {
    return { ...empty, nextPrng: rAiDec.nextState };
  }

  const aiDecree: ActiveCouncilDecree = {
    id: `dec-ai-${gfRival.id}-${state.day}`,
    kind: 'market_embargo',
    issuedBy: gfRival.id,
    issuedDay: state.day,
    expiresDay: state.day + cfgEmb.durationDays,
    cityId: choice.cityId,
    commodityId: choice.commodityId,
    titleAr: `حظر سوق (${commObj.nameAr} في ${cityObj.nameAr})`,
    titleEn: `Market Embargo (${commObj.nameEn} in ${cityObj.nameEn})`,
  };
  return {
    council: {
      ...nextCouncil,
      legitimacy: clampLegitimacy(curGfLegit + cfgEmb.legitimacyDelta),
      activeDecrees: [...liveDecrees, aiDecree],
      decreeCooldownUntil: state.day + c.aiDecreeCooldownDays,
    },
    thirst: adjustCityThirst(thirstIn, choice.cityId, choice.commodityId, c.aiDecreeThirstSpike),
    heatDelta: 0,
    wpDelta: 0,
    sanctionPlayerUntilDay: 0,
    gfCostPaid: embFee,
    gfId: gfRival.id,
    nextPrng: rAiDec.nextState,
    log: {
      type: 'rival',
      ar: `مرسوم معادٍ من العرّاب ${gfRival.nameAr}! دفع $${formatUsd(embFee)} (-12 شرعية) لفرض حظر سوق على ${commObj.nameAr} في ${cityObj.nameAr}!`,
      en: `HOSTILE GODFATHER DECREE! ${gfRival.nameEn} paid $${formatUsd(embFee)} (-12 Legitimacy) to embargo ${commObj.nameEn} in ${cityObj.nameEn}!`,
    },
  };
}

export function processRivalsAndCouncilTurn(
  state: GameState,
  actorId: string = 'player'
): {
  nextRivals: CouncilRival[];
  nextCouncil: CouncilState;
  nextSaturation: GameState['saturation'];
  nextSupplyDepletion: GameState['supplyDepletion'];
  nextThirst: Record<string, Record<string, number>>;
  nextPrng: number;
  dirtyCashDelta: number;
  heatDelta: number;
  wpDelta: number;
  sanctionPlayerUntilDay: number;
  haltAllWars: boolean;
  newPlayerGrievances: CasusBelliRecord[];
  logs: CouncilLog[];
} {
  const c = COUNCIL_CONSTANTS;
  let rng = state.prngState;
  let nextSaturation = state.saturation;
  let nextSupplyDepletion = state.supplyDepletion || {};
  let nextThirst = state.thirst || {};
  let dirtyCashDelta = 0;
  let heatDelta = 0;
  let wpDelta = 0;
  let sanctionPlayerUntilDay = 0;
  const newPlayerGrievances: CasusBelliRecord[] = [];
  const logs: CouncilLog[] = [];
  const mm = DIFFICULTY_MARKET_MAKER_MULT[state.difficulty || 'medium'] ?? 1.0;

  const playerNwForHegemony = estimatePlayerSurfaceWealth(state);
  const avgRivalNw =
    state.rivals.length > 0
      ? state.rivals.reduce((s, rv) => s + safeNonNeg(rv.netWorth), 0) / state.rivals.length
      : 50_000;
  const isDominantHegemon =
    state.council.godfatherId === actorId || playerNwForHegemony >= Math.max(500_000, avgRivalNw * 4);
  const hegemonyDecayStep =
    isDominantHegemon && state.day >= 30 && state.day % 10 === 0
      ? state.gameMode === 'domination'
        ? 4
        : 2
      : 0;

  const nextRivals: CouncilRival[] = [];
  for (const rival of state.rivals) {
    const step = tickSingleRival({
      rival,
      state,
      actorId,
      mm,
      saturation: nextSaturation,
      supplyDepletion: nextSupplyDepletion,
      thirst: nextThirst,
      rngStart: rng,
    });
    const isBloodAlly = hasBloodAllianceBetween(state.warfare, actorId, rival.id);
    const isSponsoredVassal = state.syndicateWorld?.dons?.[rival.id]?.sponsorId === actorId;
    const decayedRival =
      hegemonyDecayStep > 0 && !step.nextRival.bribedForElection && !isBloodAlly && !isSponsoredVassal
        ? {
            ...step.nextRival,
            relation: Math.max(-100, step.nextRival.relation - hegemonyDecayStep),
          }
        : step.nextRival;
    nextRivals.push(decayedRival);
    nextSaturation = step.saturation;
    nextSupplyDepletion = step.supplyDepletion || {};
    nextThirst = step.thirst;
    heatDelta += step.heatDelta;
    wpDelta += step.wpDelta;
    if (step.leakedByRivalId) {
      newPlayerGrievances.push({
        id: `cb-leak-${actorId}-${step.leakedByRivalId}-${state.day}`,
        victimId: actorId,
        againstId: step.leakedByRivalId,
        reasonAr: `تسريب أمني غادر من ${rival.nameAr} للسلطات`,
        reasonEn: `Treacherous police leak by ${rival.nameEn}`,
        createdDay: state.day,
        expiresDay: state.day + 15,
        consumed: false,
      });
    }
    rng = step.nextPrng;
    logs.push(...step.logs);
  }

  const liveDecrees = getActiveCouncilDecrees(state.council, state.day);
  const curLegit = getCouncilLegitimacy(state.council);
  const nextLegit =
    curLegit < COUNCIL_V2_CONFIG.initialLegitimacy && state.day > state.council.marketTaxActiveUntil
      ? Math.min(COUNCIL_V2_CONFIG.initialLegitimacy, curLegit + 1)
      : curLegit;

  let nextCouncil: CouncilState = {
    ...state.council,
    electionInterval: ELECTION_CYCLE_DAYS,
    legitimacy: nextLegit,
    activeDecrees: liveDecrees,
  };

  if (nextCouncil.godfatherId === actorId && state.day <= nextCouncil.marketTaxActiveUntil) {
    const totalRivalWealth = nextRivals.reduce((s, r) => s + safeNonNeg(r.netWorth), 0);
    const targetTax = computeElasticProgressiveValue(totalRivalWealth, c.marketTaxTributeRate, {
      floor: 0,
      midBreak: 10_000_000,
      ultraBreak: 80_000_000,
      roundStep: 100,
    });
    // v6.9.0 Grand Symmetry: Godfather Market Tax is genuinely deducted proportionally from each rival's wealth!
    if (targetTax > 0 && totalRivalWealth > 0) {
      let collectedTax = 0;
      for (let idx = 0; idx < nextRivals.length; idx++) {
        const rv = nextRivals[idx];
        const share = Math.round(targetTax * (safeNonNeg(rv.netWorth) / totalRivalWealth));
        const maxTake = Math.max(0, safeNonNeg(rv.netWorth) - 2_000);
        const actualTake = Math.min(share, maxTake);
        if (actualTake > 0) {
          nextRivals[idx] = { ...rv, netWorth: Math.max(2_000, safeNonNeg(rv.netWorth) - actualTake) };
          collectedTax += actualTake;
        }
      }
      dirtyCashDelta += collectedTax;
    }
  }

  const aiDecRes = maybeIssueHostileAiEmbargo({
    state,
    actorId,
    nextRivals,
    nextCouncil,
    liveDecrees,
    thirstIn: nextThirst,
    rngStart: rng,
  });
  nextCouncil = aiDecRes.council;
  nextThirst = aiDecRes.thirst;
  heatDelta += aiDecRes.heatDelta;
  wpDelta += aiDecRes.wpDelta;
  sanctionPlayerUntilDay = Math.max(sanctionPlayerUntilDay, aiDecRes.sanctionPlayerUntilDay);
  const haltAllWars = Boolean(aiDecRes.haltAllWars);
  if (aiDecRes.gfCostPaid > 0 && aiDecRes.gfId) {
    const gfIdx = nextRivals.findIndex((rv) => rv.id === aiDecRes.gfId);
    if (gfIdx !== -1) {
      nextRivals[gfIdx] = {
        ...nextRivals[gfIdx],
        netWorth: Math.max(2_000, safeNonNeg(nextRivals[gfIdx].netWorth) - aiDecRes.gfCostPaid),
      };
    }
  }
  rng = aiDecRes.nextPrng;
  if (aiDecRes.log) logs.push(aiDecRes.log);

  // Symmetric Hegemony Legitimacy Drag on dominant AI Godfather too!
  if (nextCouncil.godfatherId !== actorId && state.day >= 30 && state.day % 10 === 0) {
    nextCouncil = {
      ...nextCouncil,
      legitimacy: clampLegitimacy(getCouncilLegitimacy(nextCouncil) - 2),
    };
  }

  if (nextCouncil.godfatherId === actorId && !nextCouncil.electionPending) {
    const coup = evaluateCouncilCoup(nextCouncil, nextRivals);
    if (coup.triggered) {
      nextCouncil = {
        ...nextCouncil,
        electionPending: true,
        electionDeadlineTs: null,
        legitimacy: c.coupResetLegitimacy,
      };
      logs.push({
        type: 'danger',
        ar: `انقلاب في مجلس المافيا! انهارت شرعيتك (${coup.legitimacy}%) وتوحّد ${coup.hostileCount} دونات لعزلك — انتخابات طارئة فورية!`,
        en: `COMMISSION COUP! Your legitimacy collapsed (${coup.legitimacy}%) and ${coup.hostileCount} hostile Dons forced an Emergency Snap Election!`,
      });
    }
  } else if (
    nextCouncil.godfatherId !== actorId &&
    !nextCouncil.electionPending &&
    !state.spectatorMode &&
    getCouncilLegitimacy(nextCouncil) <= COUNCIL_V2_CONFIG.coupLegitimacyThreshold
  ) {
    // v4.8.0 Symmetric Commission Coup: AI Godfathers who abuse decrees & collapse legitimacy ALSO face Emergency Snap Elections!
    const aiLegit = getCouncilLegitimacy(nextCouncil);
    nextCouncil = {
      ...nextCouncil,
      electionPending: true,
      electionDeadlineTs: null,
      legitimacy: c.coupResetLegitimacy,
    };
    logs.push({
      type: 'success',
      ar: `انقلاب في مجلس المافيا ضد العرّاب ${nextCouncil.godfatherNameAr}! انهارت شرعيته (${aiLegit}%) وفُرضت انتخابات طارئة فورية!`,
      en: `COMMISSION COUP vs AI GODFATHER! ${nextCouncil.godfatherNameEn}'s legitimacy collapsed (${aiLegit}%) — Emergency Snap Election triggered!`,
    });
  }

  if (state.day >= nextCouncil.nextElectionDay && !nextCouncil.electionPending) {
    if (state.spectatorMode && nextRivals.length > 0) {
      // v4.3.0 Spectator Mode: Auto-resolve Godfather Elections strictly among surviving AI Dons!
      const aiCands = nextRivals.map((r) => ({
        id: r.id,
        nameAr: r.nameAr,
        nameEn: r.nameEn,
        isHuman: false,
        score: Math.max(c.minCandidateScore, Math.sqrt(safeNonNeg(r.netWorth)) / 8 + safeNonNeg(r.influence) * 0.55),
        votes: 0,
      }));
      for (const voter of nextRivals) {
        const pick = pickBotVoteTarget(voter, aiCands, rng);
        rng = pick.nextPrng;
        const chosen = aiCands.find((cand) => cand.id === pick.targetId);
        if (chosen) chosen.votes += 1;
      }
      aiCands.sort((a, b) => b.votes - a.votes || b.score - a.score);
      const aiWinner = aiCands[0];
      nextCouncil = {
        ...nextCouncil,
        godfatherId: aiWinner.id,
        godfatherNameAr: aiWinner.nameAr,
        godfatherNameEn: aiWinner.nameEn,
        electionPending: false,
        electionDeadlineTs: null,
        nextElectionDay: state.day + ELECTION_CYCLE_DAYS,
        legitimacy: COUNCIL_V2_CONFIG.initialLegitimacy,
        lastElectionSummaryAr: `انتُخب ${withDonTitleAr(aiWinner.nameAr)} عرّابًا للمجلس (${aiWinner.votes}/${nextRivals.length} صوتًا).`,
        lastElectionSummaryEn: `${withDonTitleEn(aiWinner.nameEn)} was elected Commission Godfather (${aiWinner.votes}/${nextRivals.length} votes).`,
      };
      logs.push({
        type: 'rival',
        ar: `انتخابات المجلس (مشاهد): فاز ${withDonTitleAr(aiWinner.nameAr)} بكرسي العرّاب (${aiWinner.votes}/${nextRivals.length} أصوات)!`,
        en: `Commission Election (Spectator): ${withDonTitleEn(aiWinner.nameEn)} claimed the Godfather Chair (${aiWinner.votes}/${nextRivals.length} votes)!`,
      });
    } else if (nextRivals.length === 0) {
      nextCouncil = {
        ...nextCouncil,
        nextElectionDay: state.day + ELECTION_CYCLE_DAYS,
        godfatherId: actorId,
        godfatherNameAr: 'أنت (الزعيم)',
        godfatherNameEn: 'You (Boss)',
        lastElectionSummaryAr: `أنت (الزعيم) تترأس مجلس العرّاب بالتزكية لعدم وجود منافسين.`,
        lastElectionSummaryEn: `You (Boss) currently chair the Commission unopposed.`,
      };
    } else {
      nextCouncil = {
        ...nextCouncil,
        electionPending: true,
        electionDeadlineTs: null,
      };
      logs.push({
        type: 'info',
        ar: `حان موعد انتخابات مجلس العرّاب الشهرية (${ELECTION_WINDOW_SECONDS} ثوانٍ للتصويت)!`,
        en: `Monthly Godfather Election Day (${ELECTION_WINDOW_SECONDS}s voting window)!`,
      });
    }
  }

  return {
    nextRivals,
    nextCouncil,
    nextSaturation,
    nextSupplyDepletion,
    nextThirst,
    nextPrng: rng,
    dirtyCashDelta,
    heatDelta,
    wpDelta,
    sanctionPlayerUntilDay,
    haltAllWars,
    newPlayerGrievances,
    logs,
  };
}

function pickBotVoteTarget(
  voter: CouncilRival,
  candidates: { id: string; isHuman: boolean; score: number }[],
  rngState: number,
  coalition?: { championId: string | null; boost: number }
): { targetId: string; nextPrng: number } {
  const c = COUNCIL_CONSTANTS;
  const isAntiPlayerCoalitionVoter =
    Boolean(coalition?.championId) &&
    (coalition?.boost ?? 1) > 1.0 &&
    (voter.relation <= -20 || Boolean(voter.betrayedByPlayer));
  const weighted = candidates.map((cand) => {
    let w = Math.max(2, cand.score);
    if (cand.id === voter.id) {
      w *= isAntiPlayerCoalitionVoter && cand.id !== coalition?.championId ? 0.85 : c.botSelfVoteWeightMult;
    } else if (cand.isHuman) {
      if (voter.betrayedByPlayer || voter.relation < c.botHostileRelCutoff) {
        w *= voter.betrayedByPlayer ? 0.03 : c.botHostileHumanWeightMult;
      } else if (voter.relation >= c.botFriendlyRelCutoff) {
        w *= c.botFriendlyHumanWeightMult;
      } else {
        w *= c.botNeutralHumanWeightMult;
      }
    }
    // v4.1.0 Anti-Snowball Coalition: hostile Dons unite behind one strong AI Champion instead of splitting votes!
    if (isAntiPlayerCoalitionVoter && cand.id === coalition?.championId) {
      w *= coalition!.boost;
    }
    return { id: cand.id, weight: w };
  });

  const totalWeight = weighted.reduce((s, x) => s + x.weight, 0);
  const r = nextRand(rngState);
  let roll = r.value * totalWeight;
  for (const entry of weighted) {
    roll -= entry.weight;
    if (roll <= 0) return { targetId: entry.id, nextPrng: r.nextState };
  }
  return { targetId: weighted[0].id, nextPrng: r.nextState };
}

export function castElectionVote(state: GameState, candidateId: string): GameState {
  if (!state.council.electionPending || state.gameOver) return state;

  const c = COUNCIL_CONSTANTS;
  let rng = state.prngState;
  const playerNet = getNetWorth(state);
  const repFx = getReputationEffects(state);
  const gangClout = getParamilitaryCouncilInfluence(state.gang);

  const candidates = [
    {
      id: 'player',
      nameAr: 'أنت (الزعيم)',
      nameEn: 'You (Boss)',
      isHuman: true,
      score: Math.max(
        c.minCandidateScore,
        (Math.sqrt(safeNonNeg(playerNet)) / 8 +
          safeNonNegInt(state.frontLevel) * 12 +
          repFx.councilInfluenceBonus +
          gangClout) *
          getPlayerUnderworldAlignment(state).councilWeightMult
      ),
      votes: 0,
    },
    ...state.rivals.map((r) => ({
      id: r.id,
      nameAr: r.nameAr,
      nameEn: r.nameEn,
      isHuman: false,
      score: Math.max(c.minCandidateScore, Math.sqrt(safeNonNeg(r.netWorth)) / 8 + safeNonNeg(r.influence) * 0.55),
      votes: 0,
    })),
  ];

  const playerChoice = candidates.find((cand) => cand.id === candidateId) || candidates[0];
  playerChoice.votes += 1;

  const aiProf = getDonAiProfile(state.difficulty);
  const coalitionChampionId = selectCoalitionChampion(candidates);
  const coalitionCtx = { championId: coalitionChampionId, boost: aiProf.coalitionBoost };

  const nextRivals = state.rivals.map((voter) => {
    if (isRivalAutoSupportingPlayer(state, voter, { friendlyThreshold: c.voteFriendlyAutoSupportRel })) {
      candidates[0].votes += 1;
    } else {
      const pick = pickBotVoteTarget(voter, candidates, rng, coalitionCtx);
      rng = pick.nextPrng;
      const chosen = candidates.find((cand) => cand.id === pick.targetId);
      if (chosen) chosen.votes += 1;
    }

    return {
      ...voter,
      bribedForElection: false,
      relation:
        voter.id === candidateId
          ? Math.min(100, voter.relation + c.votedForRivalRelBoost)
          : voter.relation,
    };
  });

  candidates.sort((a, b) => b.votes - a.votes || b.score - a.score);
  const winner = candidates[0];
  const totalVoters = 1 + state.rivals.length;

  const nextCouncil: CouncilState = {
    ...state.council,
    godfatherId: winner.id,
    godfatherNameAr: winner.nameAr,
    godfatherNameEn: winner.nameEn,
    electionPending: false,
    electionDeadlineTs: null,
    electionInterval: ELECTION_CYCLE_DAYS,
    nextElectionDay: state.day + ELECTION_CYCLE_DAYS,
    legitimacy: COUNCIL_V2_CONFIG.initialLegitimacy,
    lastElectionSummaryAr: `فاز ${winner.nameAr} بانتخابات العرّاب (${winner.votes} أصوات من ${totalVoters})!`,
    lastElectionSummaryEn: `${winner.nameEn} won the Godfather Election (${winner.votes}/${totalVoters} votes)!`,
  };

  let next = appendCouncilLog(
    { ...state, prngState: rng, rivals: nextRivals, syndicateWorld: syncRivalsToSyndicateWorld(state.syndicateWorld, nextRivals), council: nextCouncil },
    winner.id === 'player' ? 'success' : 'rival',
    `نتيجة الانتخابات: ${nextCouncil.lastElectionSummaryAr}`,
    `Election Result: ${nextCouncil.lastElectionSummaryEn}`
  );
  if (winner.id === 'player') {
    next = awardReputation(
      next,
      c.electionWinRp,
      'الفوز بانتخابات مجلس العرّاب!',
      'Won the Godfather Council Election!'
    );
    next = awardReputation(
      next,
      c.firstGodfatherMilestoneRp,
      'إنجاز: تنصيبك عرّابًا للمرة الأولى',
      'Milestone: First Godfather Election Victory',
      { milestoneKey: 'first_godfather' }
    );
  }
  return next;
}

export function resolveMultiplayerElection(
  rivals: CouncilRival[],
  council: CouncilState,
  day: number,
  humanPlayers: {
    socketId: string;
    name: string;
    netWorth: number;
    frontLevel: number;
    bribedRivalIds: string[];
    reputationBonus?: number;
    paramilitaryBonus?: number;
    underworldWeightMult?: number;
  }[],
  humanVotes: Record<string, string>,
  prngState: number
): {
  nextRivals: CouncilRival[];
  nextCouncil: CouncilState;
  nextPrng: number;
} {
  const c = COUNCIL_CONSTANTS;
  let rng = prngState;

  const candidates: (ElectionCandidate & { score: number; votes: number })[] = [
    ...humanPlayers.map((p) => ({
      id: p.socketId,
      nameAr: p.name,
      nameEn: p.name,
      isHuman: true,
      netWorth: safeNonNeg(p.netWorth),
      influence: Math.max(
        c.minCandidateScore,
        15 +
          safeNonNegInt(p.frontLevel) * 10 +
          (Number.isFinite(p.reputationBonus) ? (p.reputationBonus ?? 0) : 0) +
          safeNonNeg(p.paramilitaryBonus)
      ),
      score: Math.max(
        c.minHumanMpScore,
        (Math.sqrt(safeNonNeg(p.netWorth)) / 8 +
          safeNonNegInt(p.frontLevel) * 12 +
          (Number.isFinite(p.reputationBonus) ? (p.reputationBonus ?? 0) : 0) +
          safeNonNeg(p.paramilitaryBonus)) *
          (safeNonNeg(p.underworldWeightMult, 1) || 1)
      ),
      votes: 0,
    })),
    ...rivals.map((r) => ({
      id: r.id,
      nameAr: r.nameAr,
      nameEn: r.nameEn,
      isHuman: false,
      netWorth: safeNonNeg(r.netWorth),
      influence: safeNonNeg(r.influence),
      score: Math.max(c.minCandidateScore, Math.sqrt(safeNonNeg(r.netWorth)) / 8 + safeNonNeg(r.influence) * 0.55),
      votes: 0,
    })),
  ];

  for (const p of humanPlayers) {
    const chosenId = humanVotes[p.socketId] || p.socketId;
    const target = candidates.find((cand) => cand.id === chosenId) || candidates[0];
    if (target) target.votes += 1;
  }

  const nextRivals = rivals.map((bot) => {
    const bribers = humanPlayers.filter((p) => p.bribedRivalIds.includes(bot.id));
    if (bribers.length > 0) {
      const topBriber = [...bribers].sort((a, b) => b.netWorth - a.netWorth)[0];
      const chosen = candidates.find((cand) => cand.id === topBriber.socketId);
      if (chosen) chosen.votes += 1;
    } else {
      const pick = pickBotVoteTarget(bot, candidates, rng);
      rng = pick.nextPrng;
      const chosen = candidates.find((cand) => cand.id === pick.targetId);
      if (chosen) chosen.votes += 1;
    }

    return { ...bot, bribedForElection: false };
  });

  candidates.sort((a, b) => b.votes - a.votes || b.score - a.score);
  const winner = candidates[0];
  const totalVoters = humanPlayers.length + rivals.length;

  const nextCouncil: CouncilState = {
    ...council,
    godfatherId: winner.id,
    godfatherNameAr: winner.nameAr,
    godfatherNameEn: winner.nameEn,
    electionPending: false,
    electionDeadlineTs: null,
    electionInterval: ELECTION_CYCLE_DAYS,
    nextElectionDay: day + ELECTION_CYCLE_DAYS,
    legitimacy: COUNCIL_V2_CONFIG.initialLegitimacy,
    candidates: candidates.map(({ id, nameAr, nameEn, isHuman, netWorth, influence }) => ({
      id,
      nameAr,
      nameEn,
      isHuman,
      netWorth,
      influence,
    })),
    lastElectionSummaryAr: `فاز ${winner.nameAr} بانتخابات العرّاب المشتركة (${winner.votes} أصوات من ${totalVoters})!`,
    lastElectionSummaryEn: `${winner.nameEn} won the shared Godfather Election (${winner.votes}/${totalVoters} votes)!`,
  };

  return { nextRivals, nextCouncil, nextPrng: rng };
}

export function lobbyRival(
  state: GameState,
  rivalId: string,
  actorId: string = 'player'
): GameState {
  const rival = state.rivals.find((r) => r.id === rivalId);
  if (!rival || rival.bribedForElection || isActionCrisisLocked(state)) {
    return state;
  }

  const cost = getEffectiveLobbyCost(rival.netWorth, state, actorId, {
    betrayedByPlayer: rival.betrayedByPlayer,
    relation: rival.relation,
  });
  const paid = spendCouncilCash(state, cost, true);
  if (!paid) return state;

  const c = COUNCIL_CONSTANTS;
  const relRivals = paid.rivals.map((r) =>
    r.id === rivalId
      ? { ...r, relation: Math.min(100, r.relation + c.lobbyRelBoost), bribedForElection: true }
      : r
  );
  // v6.9.0 Grand Symmetry: Political lobby payment flows directly into the bribed Don's treasury!
  const lobbySyncedWorld = syncRivalsToSyndicateWorld(paid.syndicateWorld, relRivals);
  const creditedLobby = adjustSyndicateDonTreasury(relRivals, lobbySyncedWorld, rivalId, cost);

  const nextState = appendCouncilLog(
    { ...paid, rivals: creditedLobby.rivals, syndicateWorld: creditedLobby.syndicateWorld },
    'success',
    `دفعت رشوة سياسية ($${formatUsd(cost)}) لـ ${rival.nameAr} — ضمنت صوته في الانتخابات القادمة!`,
    `Lobbied ${rival.nameEn} ($${formatUsd(cost)}) — secured their vote for the next election!`
  );
  return recordLedger(
    nextState,
    {
      category: 'empire',
      kind: 'council_lobby',
      cityId: state.cityId,
      cashDelta: -cost,
      titleAr: `رشوة سياسية: ${rival.nameAr}`,
      titleEn: `Council Lobby: ${rival.nameEn}`,
      detailAr: `ضمان صوته في انتخابات العرّاب القادمة (+${c.lobbyRelBoost} علاقة)`,
      detailEn: `Secured vote for next Godfather election (+${c.lobbyRelBoost} relation)`,
      severity: 'neutral',
    },
    { totalFinesAndBribes: cost }
  );
}

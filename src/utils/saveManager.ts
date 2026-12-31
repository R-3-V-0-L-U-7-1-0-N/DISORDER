import { CITY_MAP } from '../data/cities';
import { COMMODITIES, COMMODITY_MAP } from '../data/commodities';
import { DIFFICULTY_CONFIGS } from '../data/difficulty';
import { normalizeCustomVictory, normalizeVictoryGoal } from '../data/modes';
import { getRankConfig } from '../data/reputation';
import {
  CARGO_UPGRADES,
  DURATION_CONFIGS,
  FRONT_UPGRADES,
  normalizeGangState,
} from '../data/upgrades';
import { normalizeProductionAssets } from '../engine/assets';
import { normalizeBulkMarketState } from '../engine/bulkMarket';
import {
  ELECTION_CYCLE_DAYS,
  ELECTION_WINDOW_SECONDS,
  createInitialCouncil,
  createInitialRivals,
} from '../engine/council';
import { getCouncilLegitimacy, sanitizeActiveDecrees } from '../engine/councilDecrees';
import { normalizeHeatOpsState } from '../engine/heatOps';
import { normalizeLedgerState } from '../engine/ledger';
import { normalizeLoanSharkState } from '../engine/loanShark';
import { generateCityPrices, getNetWorth } from '../engine/market';
import { clamp, safeNonNeg } from '../engine/mathGuards';
import { normalizeMarketControl } from '../engine/monopoly';
import { getReputationEffects, normalizeReputationState } from '../engine/reputation';
import { normalizeSyndicateWorldState } from '../engine/syndicates';
import {
  BankCreditLoan,
  BankState,
  BondHolding,
  CDAccount,
  FrontOperatingMode,
  PlayerLoanContract,
  CartelPricingPolicy,
  DifficultyLevel,
  DurationMode,
  GameMode,
  GameState,
  LegalCase,
  MafiaAmbushEncounter,
  MafiaAmbushKind,
  PagerMessage,
  RaidEncounter,
  WholesaleListing,
  WholesalePriceTier,
} from '../engine/types';
import { normalizeUnderworldRepState } from '../engine/underworld';
import { normalizeWantedState } from '../engine/wanted';
import { normalizeWarfareState } from '../engine/warfare';
import { normalizeMapEvents } from '../engine/worldEvents';

export const SAVE_SCHEMA_VERSION = 1;
export const SAVE_MAGIC = 'DISORDER_SAVE' as const;
export const MAX_MANUAL_SLOTS = 5;
export const MAX_EXPANDED_MANUAL_SLOTS = 10;
const MAX_IMPORT_BYTES = 2_000_000;
const MAX_PAGER_LOG_ITEMS = 80;
const MAX_WHOLESALE_LISTINGS = 60;

export const LEGACY_AUTOSAVE_KEY = 'disorder_v03_save';
export const AUTOSAVE_KEY = 'disorder_autosave_v1';
export const MANUAL_SLOTS_KEY = 'disorder_manual_slots_v1';

export type RunIntegrity = 'ironman' | 'standard' | 'sandbox';

export interface SaveMetadata {
  label: string;
  savedAt: number;
  day: number;
  maxDays: number | null;
  durationMode: DurationMode;
  difficulty: DifficultyLevel;
  gameMode?: GameMode;
  cityId: string;
  netWorth: number;
  rank: number;
  isSnitch: boolean;
  integrity: RunIntegrity;
  gameOver: boolean;
  victory: boolean;
}

export interface SaveEnvelope {
  schemaVersion: number;
  magic: typeof SAVE_MAGIC;
  slotId: string;
  meta: SaveMetadata;
  integritySeal?: string;
  state: GameState;
}

export interface SaveOpResult {
  ok: boolean;
  errorAr?: string;
  errorEn?: string;
  slots?: (SaveEnvelope | null)[];
  envelope?: SaveEnvelope;
}

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function safeNum(v: unknown, fallback: number = 0): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function clampInt(v: unknown, min: number, max: number, fb: number): number {
  return typeof v === 'number' && Number.isFinite(v)
    ? Math.max(min, Math.min(max, Math.round(v)))
    : fb;
}

/** Prototype-pollution-safe JSON parser shared across AutoSave, Manual Slots & .blsave Import. */
function safeJsonParse(rawText: string): unknown {
  return JSON.parse(rawText, (key, value: unknown) =>
    key === '__proto__' || key === 'constructor' || key === 'prototype' ? undefined : value
  );
}

/** P3-06 Security: Strictly sanitize activeRaid from imported saves so negative bribeCost can never mint cash! */
function sanitizeRaidEncounter(raw: unknown): RaidEncounter | null {
  if (!isPlainRecord(raw)) return null;
  const agency = raw.agency === 'fbi' ? 'fbi' : raw.agency === 'police' ? 'police' : null;
  if (!agency) return null;
  return {
    agency,
    severity: clampInt(raw.severity, 1, 10, agency === 'fbi' ? 6 : 3),
    requiredFirepower: clampInt(raw.requiredFirepower, 10, 50_000, 100),
    bribeCost: clampInt(raw.bribeCost, 1_000, 50_000_000, 15_000),
    bribeChance: clampInt(raw.bribeChance, 0, 100, 60),
    bailCost: clampInt(raw.bailCost, 1_000, 50_000_000, 10_000),
    escapeChance: clampInt(raw.escapeChance, 0, 100, 35),
    firefightChance: clampInt(raw.firefightChance, 0, 100, 0),
    reasonAr: typeof raw.reasonAr === 'string' ? raw.reasonAr.slice(0, 200) : 'مداهمة أمنية',
    reasonEn: typeof raw.reasonEn === 'string' ? raw.reasonEn.slice(0, 200) : 'Active raid',
    ...(raw.fallGuyCost !== undefined ? { fallGuyCost: clampInt(raw.fallGuyCost, 0, 50_000_000, 5_000) } : {}),
    ...(raw.fallGuyCount !== undefined ? { fallGuyCount: clampInt(raw.fallGuyCount, 1, 10, 1) } : {}),
    ...(raw.fallGuyMinRank !== undefined ? { fallGuyMinRank: clampInt(raw.fallGuyMinRank, 1, 4, 1) } : {}),
    ...(raw.fallGuyAltCount !== undefined ? { fallGuyAltCount: clampInt(raw.fallGuyAltCount, 1, 12, 2) } : {}),
    ...(raw.fallGuyLoyaltyHit !== undefined ? { fallGuyLoyaltyHit: clampInt(raw.fallGuyLoyaltyHit, 0, 100, 25) } : {}),
    ...(raw.hasMoleInside ? { hasMoleInside: true } : {}),
    ...(raw.moleAgency === 'local_pd' || raw.moleAgency === 'fbi' ? { moleAgency: raw.moleAgency } : {}),
  };
}

/** v4.2.0 Security: Strictly sanitize activeMafiaAmbush from imported saves so tributeCost cannot be forged. */
function sanitizeMafiaAmbushEncounter(raw: unknown): MafiaAmbushEncounter | null {
  if (!isPlainRecord(raw)) return null;
  const kind: MafiaAmbushKind | null =
    raw.kind === 'hit_squad' ||
    raw.kind === 'facility_siege' ||
    raw.kind === 'stash_raid' ||
    raw.kind === 'assassination_hit'
      ? raw.kind
      : null;
  if (!kind || typeof raw.attackerId !== 'string' || !raw.attackerId.trim()) return null;
  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.slice(0, 80) : `ambush-${raw.attackerId}`,
    kind,
    attackerId: raw.attackerId.slice(0, 64),
    attackerNameAr: typeof raw.attackerNameAr === 'string' ? raw.attackerNameAr.slice(0, 100) : raw.attackerId,
    attackerNameEn: typeof raw.attackerNameEn === 'string' ? raw.attackerNameEn.slice(0, 100) : raw.attackerId,
    cityId: typeof raw.cityId === 'string' && CITY_MAP[raw.cityId] ? raw.cityId : 'bronx',
    ...(typeof raw.targetAssetId === 'string' && raw.targetAssetId.trim()
      ? { targetAssetId: raw.targetAssetId.slice(0, 80) }
      : {}),
    ...(typeof raw.targetSiteNameAr === 'string' ? { targetSiteNameAr: raw.targetSiteNameAr.slice(0, 100) } : {}),
    ...(typeof raw.targetSiteNameEn === 'string' ? { targetSiteNameEn: raw.targetSiteNameEn.slice(0, 100) } : {}),
    enemyFirepower: clampInt(raw.enemyFirepower, 20, 50_000, 150),
    severity: clampInt(raw.severity, 1, 10, 5),
    isLethal: Boolean(raw.isLethal),
    inHostileTurf: Boolean(raw.inHostileTurf),
    ...(raw.aiApproach === 'surgical' ||
    raw.aiApproach === 'shock_awe' ||
    raw.aiApproach === 'inside_job' ||
    raw.aiApproach === 'false_flag'
      ? { aiApproach: raw.aiApproach }
      : {}),
    ...(raw.moleCountered ? { moleCountered: true } : {}),
    ...(typeof raw.allySupportNameAr === 'string' && raw.allySupportNameAr.trim()
      ? { allySupportNameAr: raw.allySupportNameAr.slice(0, 100) }
      : {}),
    ...(typeof raw.allySupportNameEn === 'string' && raw.allySupportNameEn.trim()
      ? { allySupportNameEn: raw.allySupportNameEn.slice(0, 100) }
      : {}),
    ...(raw.attackerStance === 'blockade' || raw.attackerStance === 'guerrilla' || raw.attackerStance === 'total_war'
      ? { attackerStance: raw.attackerStance }
      : {}),
    ...(raw.defenderStance === 'blockade' || raw.defenderStance === 'guerrilla' || raw.defenderStance === 'total_war'
      ? { defenderStance: raw.defenderStance }
      : {}),
    ...(typeof raw.attackerExhaustionPenaltyPct === 'number' && raw.attackerExhaustionPenaltyPct > 0
      ? { attackerExhaustionPenaltyPct: clampInt(raw.attackerExhaustionPenaltyPct, 1, 50, 10) }
      : {}),
    ...(typeof raw.defenderExhaustionPenaltyPct === 'number' && raw.defenderExhaustionPenaltyPct > 0
      ? { defenderExhaustionPenaltyPct: clampInt(raw.defenderExhaustionPenaltyPct, 1, 50, 10) }
      : {}),
    fightWinChance: clampInt(raw.fightWinChance, 0, 100, 0),
    escapeChance: clampInt(raw.escapeChance, 0, 100, 35),
    tributeCost: clampInt(raw.tributeCost, 5_000, 50_000_000, 20_000),
    tributeEndsWar: Boolean(raw.tributeEndsWar),
    bodyguardCountRequired: clampInt(raw.bodyguardCountRequired, 1, 6, 1),
    bodyguardLoyaltyHit: clampInt(raw.bodyguardLoyaltyHit, 5, 60, 20),
    reasonAr: typeof raw.reasonAr === 'string' ? raw.reasonAr.slice(0, 240) : 'كمين مافيا معادٍ',
    reasonEn: typeof raw.reasonEn === 'string' ? raw.reasonEn.slice(0, 240) : 'Hostile Mafia Ambush',
  };
}

/** P3-06 Security: Strictly sanitize activeTrial from imported saves. */
function sanitizeLegalCase(raw: unknown): LegalCase | null {
  if (!isPlainRecord(raw)) return null;
  const agency = raw.agency === 'fbi' ? 'fbi' : raw.agency === 'police' ? 'police' : null;
  if (!agency) return null;
  return {
    agency,
    caseStrength: clampInt(raw.caseStrength, 0, 100, 50),
    bailCost: clampInt(raw.bailCost, 0, 50_000_000, 10_000),
    pleaFine: clampInt(raw.pleaFine, 0, 50_000_000, 20_000),
    defenseLegalFee: clampInt(raw.defenseLegalFee, 0, 50_000_000, 10_000),
    acquittalChance: clampInt(raw.acquittalChance, 0, 100, 40),
    defenseWinChance: clampInt(raw.defenseWinChance, 0, 100, 40),
    seizedCargoValue: clampInt(raw.seizedCargoValue, 0, 500_000_000, 0),
    seizedDirtyCash: clampInt(raw.seizedDirtyCash, 0, 500_000_000, 0),
    reasonAr: typeof raw.reasonAr === 'string' ? raw.reasonAr.slice(0, 200) : 'قضية قانونية',
    reasonEn: typeof raw.reasonEn === 'string' ? raw.reasonEn.slice(0, 200) : 'Legal case',
    ...(raw.kompromatUsed ? { kompromatUsed: true } : {}),
    ...(raw.witnessIntimidated ? { witnessIntimidated: true } : {}),
    ...(raw.fallGuyDeployed ? { fallGuyDeployed: true } : {}),
  };
}

function sanitizeInventoryMap(raw: unknown): GameState['inventory'] {
  const out: GameState['inventory'] = {};
  if (!isPlainRecord(raw)) return out;
  for (const [cid, slot] of Object.entries(raw)) {
    if (!COMMODITY_MAP[cid] || !isPlainRecord(slot)) continue;
    const qty = Math.floor(safeNum(slot.qty, 0));
    if (qty <= 0) continue;
    out[cid] = {
      qty,
      avgCost: Math.max(1, Math.round(safeNum(slot.avgCost, COMMODITY_MAP[cid].basePrice))),
      purity: clamp(safeNum(slot.purity, 1), 0.5, 2.0),
    };
  }
  return out;
}

function sanitizeStashHousesMap(raw: unknown): NonNullable<GameState['stashHouses']> {
  const out: NonNullable<GameState['stashHouses']> = {};
  if (!isPlainRecord(raw)) return out;
  for (const [shCity, house] of Object.entries(raw)) {
    if (!CITY_MAP[shCity] || !isPlainRecord(house)) continue;
    const level = clampInt(house.level, 1, 3, 1);
    const items: NonNullable<GameState['stashHouses']>[string]['items'] = {};
    if (isPlainRecord(house.items)) {
      for (const [cid, st] of Object.entries(house.items)) {
        if (!COMMODITY_MAP[cid] || !isPlainRecord(st)) continue;
        const qty = Math.floor(safeNum(st.qty, 0));
        if (qty <= 0) continue;
        const dripMinPrice =
          typeof st.dripMinPrice === 'number' && Number.isFinite(st.dripMinPrice) && st.dripMinPrice >= 1
            ? Math.min(10_000_000, Math.round(st.dripMinPrice))
            : undefined;
        const autoPeakDumpPrice =
          typeof st.autoPeakDumpPrice === 'number' &&
          Number.isFinite(st.autoPeakDumpPrice) &&
          st.autoPeakDumpPrice >= 1
            ? Math.min(10_000_000, Math.round(st.autoPeakDumpPrice))
            : undefined;
        const reserveQty =
          typeof st.reserveQty === 'number' && Number.isFinite(st.reserveQty) && st.reserveQty >= 1
            ? Math.min(50_000, Math.floor(st.reserveQty))
            : undefined;
        items[cid] = {
          qty,
          avgCost: Math.max(1, Math.round(safeNum(st.avgCost, COMMODITY_MAP[cid].basePrice))),
          purity: clamp(safeNum(st.purity, 1), 0.5, 2.0),
          dripEnabled: Boolean(st.dripEnabled),
          ...(dripMinPrice !== undefined ? { dripMinPrice } : {}),
          ...(autoPeakDumpPrice !== undefined ? { autoPeakDumpPrice } : {}),
          ...(reserveQty !== undefined ? { reserveQty } : {}),
          ...(st.spoilageGuard ? { spoilageGuard: true } : {}),
        };
      }
    }
    const maxHeatPause =
      typeof house.maxHeatPause === 'number' &&
      Number.isFinite(house.maxHeatPause) &&
      house.maxHeatPause > 0
        ? Math.round(clamp(house.maxHeatPause, 30, 95))
        : undefined;
    out[shCity] = {
      cityId: shCity,
      level,
      capacity: Math.max(100, Math.round(safeNum(house.capacity, 350))),
      dailyUpkeep: Math.max(0, Math.round(safeNum(house.dailyUpkeep, 160))),
      items,
      ...(maxHeatPause !== undefined ? { maxHeatPause } : {}),
      ownerId:
        typeof house.ownerId === 'string' && house.ownerId.trim()
          ? house.ownerId.slice(0, 80)
          : 'player',
    };
  }
  return out;
}

/** Deep-sanitizes BankState including every numeric field of CDs & Bonds so tampered saves cannot poison `bank.ts`. */
function sanitizeBankState(raw: unknown, hydratedDay: number): BankState {
  const src = isPlainRecord(raw) ? raw : {};
  const cds: CDAccount[] = [];
  if (Array.isArray(src.cds)) {
    for (const cd of src.cds) {
      if (!isPlainRecord(cd) || typeof cd.id !== 'string' || !cd.id.trim()) continue;
      const principal = Math.round(safeNum(cd.principal, 0));
      if (principal <= 0) continue;
      const startDay = clampInt(cd.startDay, 1, 100_000, hydratedDay);
      const termDays = clampInt(cd.termDays, 7, 730, 30);
      const maturityDay = clampInt(cd.maturityDay, startDay + 1, 100_730, startDay + termDays);
      cds.push({
        id: cd.id.slice(0, 64),
        principal,
        rate: clamp(safeNum(cd.rate, 0.04), 0, 1.0),
        termDays,
        startDay,
        maturityDay,
      });
    }
  }

  const bonds: BondHolding[] = [];
  if (Array.isArray(src.bonds)) {
    for (const b of src.bonds) {
      if (!isPlainRecord(b) || typeof b.id !== 'string' || !b.id.trim()) continue;
      const principal = Math.round(safeNum(b.principal, 0));
      if (principal <= 0) continue;
      const startDay = clampInt(b.startDay, 1, 100_000, hydratedDay);
      const maturityDay = clampInt(b.maturityDay, startDay + 1, 101_000, startDay + 90);
      bonds.push({
        id: b.id.slice(0, 64),
        kind: b.kind === 'corp' ? 'corp' : 'gov',
        principal,
        monthlyCouponRate: clamp(safeNum(b.monthlyCouponRate, 0.02), 0, 0.5),
        startDay,
        maturityDay,
        lastCouponDay: clampInt(b.lastCouponDay, startDay, maturityDay, startDay),
      });
    }
  }

  const creditLoans: BankCreditLoan[] = [];
  if (Array.isArray(src.creditLoans)) {
    for (const cl of src.creditLoans.slice(0, 6)) {
      if (!isPlainRecord(cl) || typeof cl.id !== 'string' || !cl.id.trim()) continue;
      const principal = Math.round(safeNum(cl.principal, 0));
      const remainingBalance = Math.round(safeNum(cl.remainingBalance, principal));
      if (principal <= 0 || remainingBalance <= 0) continue;
      const startDay = clampInt(cl.startDay, 1, 100_000, hydratedDay);
      const termDays = clampInt(cl.termDays, 5, 60, 15);
      const dueDay = clampInt(cl.dueDay, startDay + 1, 100_100, startDay + termDays);
      creditLoans.push({
        id: cl.id.slice(0, 64),
        principal,
        remainingBalance,
        dailyRate: clamp(safeNum(cl.dailyRate, 0.005), 0.0005, 0.05),
        termDays,
        startDay,
        dueDay,
        defaulted: Boolean(cl.defaulted),
        ...(cl.kind === 'swiss_lombard' ? { kind: 'swiss_lombard' as const } : {}),
        ...(typeof cl.pledgedOffshore === 'number' && Number.isFinite(cl.pledgedOffshore) && cl.pledgedOffshore > 0
          ? { pledgedOffshore: Math.round(cl.pledgedOffshore) }
          : {}),
        ...(typeof cl.refinancedCount === 'number' && Number.isFinite(cl.refinancedCount) && cl.refinancedCount > 0
          ? { refinancedCount: clampInt(cl.refinancedCount, 0, 5, 0) }
          : {}),
        ...(cl.autoCleanFallback ? { autoCleanFallback: true } : {}),
      });
    }
  }

  const lendingContracts: PlayerLoanContract[] = [];
  if (Array.isArray(src.lendingContracts)) {
    for (const lc of src.lendingContracts.slice(0, 16)) {
      if (!isPlainRecord(lc) || typeof lc.id !== 'string' || !lc.id.trim()) continue;
      const principal = Math.round(safeNum(lc.principal, 0));
      const totalDue = Math.round(safeNum(lc.totalDue, principal));
      if (principal <= 0 || totalDue <= 0) continue;
      const tier =
        lc.borrowerTier === 'cartel' || lc.borrowerTier === 'broker' || lc.borrowerTier === 'crew'
          ? lc.borrowerTier
          : 'merchant';
      const startDay = clampInt(lc.startDay, 1, 200_000, hydratedDay);
      const termDays = clampInt(lc.termDays, 1, 365, 7);
      const dueDay = clampInt(lc.dueDay, startDay + 1, 201_000, startDay + termDays);
      const repaymentDest =
        lc.repaymentDest === 'clean' ||
        lc.repaymentDest === 'checking' ||
        lc.repaymentDest === 'offshore'
          ? lc.repaymentDest
          : 'dirty';
      const fundingSource = lc.fundingSource === 'offshore' ? 'offshore' : 'local';
      lendingContracts.push({
        id: lc.id.slice(0, 64),
        borrowerTier: tier,
        borrowerNameAr:
          typeof lc.borrowerNameAr === 'string' && lc.borrowerNameAr.trim()
            ? lc.borrowerNameAr.slice(0, 80)
            : 'مقترض محلي',
        borrowerNameEn:
          typeof lc.borrowerNameEn === 'string' && lc.borrowerNameEn.trim()
            ? lc.borrowerNameEn.slice(0, 80)
            : 'Local Borrower',
        principal,
        interestRate: clamp(safeNum(lc.interestRate, 0.2), 0.01, 2.5),
        totalDue,
        termDays,
        startDay,
        dueDay,
        defaultRiskPct: clamp(Math.round(safeNum(lc.defaultRiskPct, 20)), 5, 95),
        status: lc.status === 'defaulted' ? 'defaulted' : 'active',
        extensionsUsed: clampInt(lc.extensionsUsed, 0, 3, 0),
        repaymentDest,
        fundingSource,
        ...(lc.structure === 'weekly_vig' ? { structure: 'weekly_vig' as const } : {}),
        ...(lc.collateralType === 'kompromat' ||
        lc.collateralType === 'cargo_precursors' ||
        lc.collateralType === 'enforcer_retainer'
          ? { collateralType: lc.collateralType }
          : {}),
        ...(lc.entityKind === 'rising_crew' || lc.entityKind === 'don' || lc.entityKind === 'street'
          ? { entityKind: lc.entityKind }
          : {}),
        ...(typeof lc.entityId === 'string' && lc.entityId.trim() ? { entityId: lc.entityId.slice(0, 64) } : {}),
        ...(typeof lc.lastVigDay === 'number' && Number.isFinite(lc.lastVigDay)
          ? { lastVigDay: clampInt(lc.lastVigDay, 1, 200_000, startDay) }
          : {}),
      });
    }
  }

  const rawHist = isPlainRecord(src.creditHistory) ? src.creditHistory : null;
  const creditHistory = rawHist
    ? {
        repaidOnTime: clampInt(rawHist.repaidOnTime, 0, 500, 0),
        defaults: clampInt(rawHist.defaults, 0, 500, 0),
      }
    : undefined;
  const syndicateLoans = Array.isArray(src.syndicateLoans)
    ? src.syndicateLoans
        .filter((sl) => isPlainRecord(sl) && typeof sl.id === 'string' && typeof sl.lenderDonId === 'string')
        .slice(0, 6)
        .map((sl) => {
          const startDay = clampInt(sl.startDay, 1, 200_000, hydratedDay);
          const termDays = clampInt(sl.termDays, 3, 90, 14);
          return {
            id: String(sl.id).slice(0, 64),
            lenderDonId: String(sl.lenderDonId).slice(0, 64),
            lenderNameAr: typeof sl.lenderNameAr === 'string' ? sl.lenderNameAr.slice(0, 80) : String(sl.lenderDonId),
            lenderNameEn: typeof sl.lenderNameEn === 'string' ? sl.lenderNameEn.slice(0, 80) : String(sl.lenderDonId),
            principal: Math.max(1, Math.round(safeNum(sl.principal, 10_000))),
            remainingBalance: Math.max(1, Math.round(safeNum(sl.remainingBalance, 10_000))),
            dailyRate: clamp(safeNum(sl.dailyRate, 0.015), 0.001, 0.08),
            termDays,
            startDay,
            dueDay: clampInt(sl.dueDay, startDay + 1, 200_100, startDay + termDays),
            defaulted: Boolean(sl.defaulted),
          };
        })
    : undefined;
  const rawPawn = isPlainRecord(src.pawnLoan) ? src.pawnLoan : null;
  const pawnLoan =
    rawPawn &&
    typeof rawPawn.id === 'string' &&
    typeof rawPawn.commodityId === 'string' &&
    COMMODITY_MAP[rawPawn.commodityId] &&
    safeNum(rawPawn.principal, 0) > 0
      ? {
          id: rawPawn.id.slice(0, 64),
          cityId: typeof rawPawn.cityId === 'string' && CITY_MAP[rawPawn.cityId] ? rawPawn.cityId : 'bronx',
          commodityId: rawPawn.commodityId,
          pledgedQty: clampInt(rawPawn.pledgedQty, 1, 100_000, 1),
          pledgedAvgCost: Math.max(1, Math.round(safeNum(rawPawn.pledgedAvgCost, 100))),
          pledgedPurity: clamp(safeNum(rawPawn.pledgedPurity, 1), 0.5, 2.0),
          principal: Math.round(safeNum(rawPawn.principal, 0)),
          totalDue: Math.max(1, Math.round(safeNum(rawPawn.totalDue, safeNum(rawPawn.principal, 1)))),
          startDay: clampInt(rawPawn.startDay, 1, 200_000, hydratedDay),
          dueDay: clampInt(rawPawn.dueDay, 2, 200_100, hydratedDay + 10),
        }
      : null;

  const lendingDeals = Array.isArray(src.lendingDeals)
    ? src.lendingDeals
        .filter(
          (d) =>
            isPlainRecord(d) &&
            typeof d.id === 'string' &&
            d.id.trim().length > 0 &&
            typeof d.borrowerNameEn === 'string'
        )
        .slice(0, 8)
        .map((d) => {
          const tier =
            d.borrowerTier === 'cartel' || d.borrowerTier === 'broker' || d.borrowerTier === 'crew'
              ? d.borrowerTier
              : 'merchant';
          const entityKind =
            d.entityKind === 'rising_crew' || d.entityKind === 'don' ? d.entityKind : 'street';
          const collateralHint =
            d.collateralHint === 'kompromat' ||
            d.collateralHint === 'cargo_precursors' ||
            d.collateralHint === 'enforcer_retainer'
              ? d.collateralHint
              : 'unsecured';
          const minAmount = Math.max(1_000, Math.round(safeNum(d.minAmount, 2_000)));
          const maxAmount = Math.max(minAmount, Math.round(safeNum(d.maxAmount, minAmount)));
          return {
            id: String(d.id).slice(0, 64),
            borrowerTier: tier,
            entityKind,
            ...(typeof d.entityId === 'string' && d.entityId.trim()
              ? { entityId: d.entityId.slice(0, 64) }
              : {}),
            borrowerNameAr:
              typeof d.borrowerNameAr === 'string' && d.borrowerNameAr.trim()
                ? d.borrowerNameAr.slice(0, 80)
                : String(d.borrowerNameEn).slice(0, 80),
            borrowerNameEn: String(d.borrowerNameEn).slice(0, 80),
            traitAr: typeof d.traitAr === 'string' ? d.traitAr.slice(0, 140) : '',
            traitEn: typeof d.traitEn === 'string' ? d.traitEn.slice(0, 140) : '',
            minAmount,
            maxAmount,
            recommendedRate: clampInt(d.recommendedRate, 1, 250, 25),
            recommendedTerm: clampInt(d.recommendedTerm, 7, 90, 14),
            baseRiskDelta: clampInt(d.baseRiskDelta, -30, 30, 0),
            collateralHint,
            expiresDay: clampInt(d.expiresDay, 1, 200_100, hydratedDay + 3),
          };
        })
    : undefined;
  const lendingDealsRefreshedDay =
    typeof src.lendingDealsRefreshedDay === 'number' && Number.isFinite(src.lendingDealsRefreshedDay)
      ? clampInt(src.lendingDealsRefreshedDay, 0, 200_000, 0)
      : undefined;

  return {
    checking: Math.max(0, Math.round(safeNum(src.checking, 0))),
    offshore: Math.max(0, Math.round(safeNum(src.offshore, 0))),
    offshoreUnlocked: Boolean(src.offshoreUnlocked),
    lastOffshoreInterestDay: Math.max(0, Math.floor(safeNum(src.lastOffshoreInterestDay, 0))),
    cds,
    bonds,
    creditLoans,
    bankLienAmount: Math.max(0, Math.round(safeNum(src.bankLienAmount, 0))),
    lendingContracts,
    ...(typeof src.creditScore === 'number' && Number.isFinite(src.creditScore)
      ? { creditScore: clampInt(src.creditScore, 300, 850, 650) }
      : {}),
    ...(typeof src.offshorePledged === 'number' && Number.isFinite(src.offshorePledged) && src.offshorePledged > 0
      ? { offshorePledged: Math.round(src.offshorePledged) }
      : {}),
    ...(creditHistory ? { creditHistory } : {}),
    ...(lendingDeals && lendingDeals.length > 0 ? { lendingDeals } : {}),
    ...(lendingDealsRefreshedDay !== undefined && lendingDealsRefreshedDay > 0
      ? { lendingDealsRefreshedDay }
      : {}),
    ...(syndicateLoans && syndicateLoans.length > 0 ? { syndicateLoans } : {}),
    ...(pawnLoan ? { pawnLoan } : {}),
  };
}

function sanitizeWholesaleListings(raw: unknown, hydratedDay: number): WholesaleListing[] {
  if (!Array.isArray(raw)) return [];
  const out: WholesaleListing[] = [];
  for (const l of raw) {
    if (out.length >= MAX_WHOLESALE_LISTINGS) break;
    if (!isPlainRecord(l) || typeof l.id !== 'string' || !l.id.trim()) continue;
    const commodityId = typeof l.commodityId === 'string' ? l.commodityId : '';
    const cityId = typeof l.cityId === 'string' ? l.cityId : '';
    if (!COMMODITY_MAP[commodityId] || !CITY_MAP[cityId]) continue;
    const qty = Math.floor(safeNum(l.qty, 0));
    if (qty <= 0) continue;
    const tier: WholesalePriceTier =
      l.priceTier === 'undercut' || l.priceTier === 'premium' ? l.priceTier : 'market';
    const baseRef = COMMODITY_MAP[commodityId].basePrice;
    const unitPrice = clampInt(l.unitPrice, 1, 10_000_000, baseRef);
    out.push({
      id: l.id.slice(0, 80),
      cityId,
      commodityId,
      sellerId: typeof l.sellerId === 'string' && l.sellerId.trim() ? l.sellerId.slice(0, 64) : 'rival',
      sellerNameAr: typeof l.sellerNameAr === 'string' ? l.sellerNameAr.slice(0, 80) : 'سمسار',
      sellerNameEn: typeof l.sellerNameEn === 'string' ? l.sellerNameEn.slice(0, 80) : 'Broker',
      isHuman: Boolean(l.isHuman),
      qty,
      unitPrice,
      ...(l.origAvgCost !== undefined
        ? { origAvgCost: clampInt(l.origAvgCost, 1, 10_000_000, unitPrice) }
        : {}),
      priceTier: tier,
      purity: clamp(safeNum(l.purity, 1), 0.5, 2.0),
      createdDay: clampInt(l.createdDay, 1, 100_000, hydratedDay),
      expiresDay: clampInt(l.expiresDay, 1, 100_100, hydratedDay + 4),
    });
  }
  return out;
}

function sanitizeStreetBoughtToday(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!isPlainRecord(raw)) return out;
  for (const [cid, val] of Object.entries(raw)) {
    if (!COMMODITY_MAP[cid]) continue;
    const clean = Math.max(0, Math.floor(safeNum(val, 0)));
    if (clean > 0) out[cid] = clean;
  }
  return out;
}

const VALID_PAGER_TYPES = new Set<string>(['info', 'warn', 'danger', 'success', 'rival']);

function sanitizePagerLog(raw: unknown): PagerMessage[] {
  if (!Array.isArray(raw)) return [];
  const out: PagerMessage[] = [];
  for (const entry of raw) {
    if (out.length >= MAX_PAGER_LOG_ITEMS) break;
    if (!isPlainRecord(entry) || typeof entry.id !== 'string' || !entry.id.trim()) continue;
    const rawType = typeof entry.type === 'string' && VALID_PAGER_TYPES.has(entry.type)
      ? (entry.type as PagerMessage['type'])
      : 'info';
    out.push({
      id: entry.id.slice(0, 80),
      day: Math.max(1, Math.floor(safeNum(entry.day, 1))),
      type: rawType,
      textAr: typeof entry.textAr === 'string' ? entry.textAr.slice(0, 400) : '',
      textEn: typeof entry.textEn === 'string' ? entry.textEn.slice(0, 400) : '',
    });
  }
  return out;
}

function sanitizeNestedNumberMap(raw: unknown): Record<string, Record<string, number>> {
  const out: Record<string, Record<string, number>> = {};
  if (!isPlainRecord(raw)) return out;
  for (const [cityId, inner] of Object.entries(raw)) {
    if (!CITY_MAP[cityId] || !isPlainRecord(inner)) continue;
    const cleanInner: Record<string, number> = {};
    for (const [cid, val] of Object.entries(inner)) {
      if (!COMMODITY_MAP[cid]) continue;
      if (typeof val === 'number' && Number.isFinite(val)) {
        cleanInner[cid] = val;
      }
    }
    if (Object.keys(cleanInner).length > 0) out[cityId] = cleanInner;
  }
  return out;
}

function sanitizeRouteHeatMap(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!isPlainRecord(raw)) return out;
  for (const [key, val] of Object.entries(raw)) {
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      out[key.slice(0, 80)] = clamp(val, 0, 100);
    }
  }
  return out;
}

/**
 * Deterministic FNV-1a seal over (integrity + state) to detect casual text-editor tampering
 * (e.g. changing "sandbox" -> "ironman" inside an exported .blsave file).
 */
export function computeIntegritySeal(
  state: GameState,
  integrity: RunIntegrity
): string {
  const input = `BL_SEAL_V1|${integrity}|${JSON.stringify(state)}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

/**
 * Single source of truth for hydrating any saved GameState (legacy or v1).
 * Safely backfills newer fields, deep-sanitizes all nested collections, and refreshes expired election timers.
 */
export function hydrateSavedState(parsed: GameState): GameState {
  const diff: DifficultyLevel =
    typeof parsed.difficulty === 'string' && parsed.difficulty in DIFFICULTY_CONFIGS
      ? (parsed.difficulty as DifficultyLevel)
      : 'medium';
  const durationMode: DurationMode =
    typeof parsed.durationMode === 'string' && parsed.durationMode in DURATION_CONFIGS
      ? (parsed.durationMode as DurationMode)
      : '90d';
  const defaultMaxDays = DURATION_CONFIGS[durationMode].days;
  const maxDays =
    parsed.maxDays === null
      ? null
      : typeof parsed.maxDays === 'number' && Number.isFinite(parsed.maxDays) && parsed.maxDays >= 1
      ? Math.floor(parsed.maxDays)
      : defaultMaxDays;

  const cityId =
    typeof parsed.cityId === 'string' && CITY_MAP[parsed.cityId] ? parsed.cityId : 'bronx';
  const cleanSaturation = sanitizeNestedNumberMap(parsed.saturation);
  const cleanSupplyDepletion = sanitizeNestedNumberMap(parsed.supplyDepletion);
  const cleanRouteHeat = sanitizeRouteHeatMap(parsed.routeHeat);
  const cleanThirst = sanitizeNestedNumberMap(parsed.thirst);

  const rawPrices = isPlainRecord(parsed.prices) ? parsed.prices : null;
  const pricesComplete =
    rawPrices !== null &&
    COMMODITIES.every((c) => {
      const entry = rawPrices[c.id];
      return (
        isPlainRecord(entry) &&
        typeof entry.price === 'number' &&
        Number.isFinite(entry.price) &&
        entry.price > 0 &&
        typeof entry.stock === 'number' &&
        Number.isFinite(entry.stock)
      );
    });

  let prices = rawPrices as GameState['prices'];
  let prngState = Math.floor(safeNum(parsed.prngState, 12345)) >>> 0;
  if (!pricesComplete) {
    const gen = generateCityPrices(
      cityId,
      cleanSaturation,
      rawPrices as GameState['prices'] | null,
      prngState || 12345,
      diff,
      false,
      cleanThirst
    );
    prices = gen.prices;
    prngState = gen.nextPrng;
  }

  const hydratedDay = Math.max(1, Math.floor(safeNum(parsed.day, 1)));
  const councilBase = isPlainRecord(parsed.council)
    ? {
        ...createInitialCouncil(),
        ...parsed.council,
        electionInterval: ELECTION_CYCLE_DAYS,
        legitimacy: getCouncilLegitimacy(parsed.council),
        activeDecrees: sanitizeActiveDecrees(parsed.council.activeDecrees, hydratedDay),
      }
    : createInitialCouncil();

  if (councilBase.electionPending) {
    councilBase.electionDeadlineTs = Date.now() + ELECTION_WINDOW_SECONDS * 1000;
  }

  const cleanCityPolicies: Record<string, CartelPricingPolicy> = {};
  if (isPlainRecord(parsed.cityCartelPolicies)) {
    for (const [cid, pol] of Object.entries(parsed.cityCartelPolicies)) {
      if (CITY_MAP[cid] && (pol === 'undercut' || pol === 'balanced' || pol === 'squeeze')) {
        cleanCityPolicies[cid] = pol;
      }
    }
  }

  const hasEliminatedDons = Boolean(
    (isPlainRecord(parsed.warfare) && Number(parsed.warfare.eliminatedCount) > 0) ||
      (isPlainRecord(parsed.syndicateWorld) &&
        Array.isArray(parsed.syndicateWorld.fallenSyndicates) &&
        parsed.syndicateWorld.fallenSyndicates.length > 0)
  );
  const validRivalsArray =
    Array.isArray(parsed.rivals) &&
    parsed.rivals.every(
      (r) => isPlainRecord(r) && typeof r.id === 'string' && Number.isFinite(r.netWorth)
    );
  const cleanRivals =
    validRivalsArray && (parsed.rivals.length > 0 || hasEliminatedDons)
      ? parsed.rivals
      : createInitialRivals(diff);
  const hydratedVictoryGoal = normalizeVictoryGoal(parsed.victoryGoal);

  return {
    ...parsed,
    day: hydratedDay,
    maxDays,
    durationMode,
    cityId,
    prngState,
    prices,
    difficulty: diff,
    gameMode: parsed.gameMode === 'domination' ? 'domination' : 'tycoon',
    victoryGoal: hydratedVictoryGoal,
    customVictory: normalizeCustomVictory(parsed.customVictory, hydratedVictoryGoal, durationMode),
    dirtyCash: Math.max(0, Math.round(safeNum(parsed.dirtyCash, 0))),
    cleanCash: Math.max(0, Math.round(safeNum(parsed.cleanCash, 0))),
    debt: Math.max(0, Math.round(safeNum(parsed.debt, 0))),
    debtInterestRate: clamp(safeNum(parsed.debtInterestRate, 0.025), 0, 0.25),
    heat: clamp(safeNum(parsed.heat, 0), 0, 100),
    suspicion: clamp(safeNum(parsed.suspicion, 0), 0, 100),
    launderedToday: Math.max(0, Math.round(safeNum(parsed.launderedToday, 0))),
    bankDepositedToday: Math.max(0, Math.round(safeNum(parsed.bankDepositedToday, 0))),
    bankWithdrawnToday: Math.max(0, Math.round(safeNum(parsed.bankWithdrawnToday, 0))),
    offshoreWithdrawnToday: Math.max(0, Math.round(safeNum(parsed.offshoreWithdrawnToday, 0))),
    streetBoughtToday: sanitizeStreetBoughtToday(parsed.streetBoughtToday),
    frontLevel: clamp(Math.floor(safeNum(parsed.frontLevel, 0)), 0, FRONT_UPGRADES.length - 1),
    frontMode: (
      parsed.frontMode === 'legit' || parsed.frontMode === 'skim' ? parsed.frontMode : 'balanced'
    ) as FrontOperatingMode,
    cargoLevel: clamp(Math.floor(safeNum(parsed.cargoLevel, 0)), 0, CARGO_UPGRADES.length - 1),
    fleetMode:
      parsed.fleetMode === 'stealth' || parsed.fleetMode === 'overload'
        ? parsed.fleetMode
        : 'balanced',
    hustledToday: Boolean(parsed.hustledToday),
    rewindEverUsed: Boolean(parsed.rewindEverUsed),
    spectatorMode: Boolean(parsed.spectatorMode),
    ...(parsed.spectatorReason === 'standalone' || parsed.spectatorReason === 'post_defeat'
      ? { spectatorReason: parsed.spectatorReason }
      : {}),
    ...(typeof parsed.spectatorStartedDay === 'number' && Number.isFinite(parsed.spectatorStartedDay)
      ? { spectatorStartedDay: Math.max(1, Math.floor(parsed.spectatorStartedDay)) }
      : {}),
    raidImmunityUntilDay: Math.max(0, Math.floor(safeNum(parsed.raidImmunityUntilDay, 0))),
    policeRaidImmunityUntilDay: Math.max(0, Math.floor(safeNum(parsed.policeRaidImmunityUntilDay, 0))),
    inventory: sanitizeInventoryMap(parsed.inventory),
    saturation: cleanSaturation,
    ...(Object.keys(cleanSupplyDepletion).length > 0 ? { supplyDepletion: cleanSupplyDepletion } : {}),
    routeHeat: cleanRouteHeat,
    thirst: cleanThirst,
    stashHouses: sanitizeStashHousesMap(parsed.stashHouses),
    wholesaleListings: sanitizeWholesaleListings(parsed.wholesaleListings, hydratedDay),
    cartelPolicy:
      parsed.cartelPolicy === 'undercut' || parsed.cartelPolicy === 'squeeze'
        ? parsed.cartelPolicy
        : 'balanced',
    cityCartelPolicies: cleanCityPolicies,
    marketControl: normalizeMarketControl(parsed.marketControl, cleanRivals),
    precursors: clamp(Math.floor(safeNum(parsed.precursors, 0)), 0, 500),
    bank: sanitizeBankState(parsed.bank, hydratedDay),
    assets: normalizeProductionAssets(parsed.assets),
    activeTrial: sanitizeLegalCase(parsed.activeTrial),
    activeRaid: sanitizeRaidEncounter(parsed.activeRaid),
    activeMafiaAmbush: sanitizeMafiaAmbushEncounter(parsed.activeMafiaAmbush),
    pagerLog: sanitizePagerLog(parsed.pagerLog),
    logSeq: Math.max(0, Math.floor(safeNonNeg(parsed.logSeq))),
    gang: normalizeGangState(
      isPlainRecord(parsed.gang) ? (parsed.gang as unknown as GameState['gang']) : ({} as GameState['gang'])
    ),
    rivals: cleanRivals,
    syndicateWorld: normalizeSyndicateWorldState(parsed.syndicateWorld, cleanRivals, diff),
    warfare: normalizeWarfareState(parsed.warfare),
    council: councilBase,
    reputation: normalizeReputationState(parsed.reputation),
    loanShark: normalizeLoanSharkState(parsed.loanShark),
    ledger: normalizeLedgerState(parsed.ledger),
    heatOps: normalizeHeatOpsState(parsed.heatOps),
    wanted: normalizeWantedState(parsed.wanted),
    underworldRep: normalizeUnderworldRepState(parsed.underworldRep),
    bulkMarket: normalizeBulkMarketState(parsed.bulkMarket),
    mapEvents: normalizeMapEvents(parsed.mapEvents),
  };
}

export function isCrisisLocked(state: GameState): boolean {
  return Boolean(
    state.activeRaid ||
      state.activeTrial ||
      state.activeMafiaAmbush ||
      state.warfare?.pendingUltimatum ||
      state.council?.electionPending
  );
}

export function isIronmanDifficulty(difficulty?: DifficultyLevel): boolean {
  return difficulty === 'legendary';
}

export function computeRunIntegrity(
  state: GameState,
  sandboxUsed: boolean
): RunIntegrity {
  if (sandboxUsed) return 'sandbox';
  if (isIronmanDifficulty(state.difficulty)) return 'ironman';
  return 'standard';
}

export function buildSaveEnvelope(
  state: GameState,
  slotId: string,
  label: string,
  sandboxUsed: boolean
): SaveEnvelope {
  const repFx = getReputationEffects(state, 'player');
  const city = CITY_MAP[state.cityId];
  const cleanLabel =
    label.trim().slice(0, 48) ||
    `${city ? city.nameEn : state.cityId} — D${state.day}`;

  const integrity = computeRunIntegrity(state, sandboxUsed);
  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    magic: SAVE_MAGIC,
    slotId,
    meta: {
      label: cleanLabel,
      savedAt: Date.now(),
      day: state.day,
      maxDays: state.maxDays,
      durationMode: state.durationMode,
      difficulty: state.difficulty || 'medium',
      gameMode: state.gameMode === 'domination' ? 'domination' : 'tycoon',
      cityId: state.cityId,
      netWorth: getNetWorth(state, 'player'),
      rank: repFx.rank,
      isSnitch: repFx.isSnitch,
      integrity,
      gameOver: Boolean(state.gameOver),
      victory: Boolean(state.victory),
    },
    integritySeal: computeIntegritySeal(state, integrity),
    state,
  };
}

function getStorage(): Storage | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

export function writeAutoSave(
  state: GameState,
  sandboxUsed: boolean
): SaveOpResult {
  const storage = getStorage();
  if (!storage) {
    return {
      ok: false,
      errorAr: 'التخزين المحلي غير متاح في هذا المتصفح.',
      errorEn: 'Local storage is unavailable in this browser.',
    };
  }
  try {
    const env = buildSaveEnvelope(state, 'autosave', 'Auto-Save', sandboxUsed);
    storage.setItem(AUTOSAVE_KEY, JSON.stringify(env));
    return { ok: true, envelope: env };
  } catch {
    return {
      ok: false,
      errorAr: 'مساحة التخزين في المتصفح ممتلئة — تعذّر الحفظ التلقائي.',
      errorEn: 'Browser storage quota exceeded — Auto-Save failed.',
    };
  }
}

export function readAutoSave(): SaveEnvelope | null {
  const storage = getStorage();
  if (!storage) return null;

  try {
    const raw = storage.getItem(AUTOSAVE_KEY);
    if (raw) {
      const parsed = safeJsonParse(raw);
      if (isPlainRecord(parsed) && parsed.magic === SAVE_MAGIC && isPlainRecord(parsed.state)) {
        const hydrated = hydrateSavedState(parsed.state as unknown as GameState);
        const metaRec = isPlainRecord(parsed.meta) ? parsed.meta : null;
        const hasValidMeta =
          metaRec !== null &&
          typeof metaRec.day === 'number' &&
          Number.isFinite(metaRec.day) &&
          typeof metaRec.netWorth === 'number' &&
          Number.isFinite(metaRec.netWorth) &&
          typeof metaRec.rank === 'number' &&
          Number.isFinite(metaRec.rank);
        if (hasValidMeta) {
          return { ...(parsed as unknown as SaveEnvelope), state: hydrated };
        }
        return buildSaveEnvelope(
          hydrated,
          'autosave',
          'Auto-Save',
          metaRec?.integrity === 'sandbox'
        );
      }
    }
  } catch {
    // fall through to legacy save
  }

  try {
    const legacyRaw = storage.getItem(LEGACY_AUTOSAVE_KEY);
    if (legacyRaw) {
      const legacyParsed = safeJsonParse(legacyRaw);
      if (isPlainRecord(legacyParsed)) {
        const legacyState = hydrateSavedState(legacyParsed as unknown as GameState);
        return buildSaveEnvelope(legacyState, 'autosave', 'Auto-Save', false);
      }
    }
  } catch {
    // ignore corrupted legacy save
  }

  return null;
}

export function readManualSlots(maxSlots: number = MAX_MANUAL_SLOTS): (SaveEnvelope | null)[] {
  const count = Math.max(MAX_MANUAL_SLOTS, Math.min(MAX_EXPANDED_MANUAL_SLOTS, Math.floor(maxSlots || MAX_MANUAL_SLOTS)));
  const empty: (SaveEnvelope | null)[] = Array.from({ length: count }, () => null);
  const storage = getStorage();
  if (!storage) return empty;

  try {
    const raw = storage.getItem(MANUAL_SLOTS_KEY);
    if (!raw) return empty;
    const arr = safeJsonParse(raw);
    if (!Array.isArray(arr)) return empty;

    return empty.map((_, idx) => {
      const entry: unknown = arr[idx];
      if (!isPlainRecord(entry) || entry.magic !== SAVE_MAGIC || !isPlainRecord(entry.state)) {
        return null;
      }
      const metaRec = isPlainRecord(entry.meta) ? entry.meta : null;
      const hasValidMeta =
        metaRec !== null &&
        typeof metaRec.day === 'number' &&
        Number.isFinite(metaRec.day) &&
        typeof metaRec.netWorth === 'number' &&
        Number.isFinite(metaRec.netWorth) &&
        typeof metaRec.rank === 'number' &&
        Number.isFinite(metaRec.rank);
      if (hasValidMeta) return entry as unknown as SaveEnvelope;
      const hydrated = hydrateSavedState(entry.state as unknown as GameState);
      return buildSaveEnvelope(
        hydrated,
        `slot-${idx + 1}`,
        typeof metaRec?.label === 'string' ? metaRec.label : `Slot ${idx + 1}`,
        metaRec?.integrity === 'sandbox'
      );
    });
  } catch {
    return empty;
  }
}

function writeManualSlotsArray(slots: (SaveEnvelope | null)[]): boolean {
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.setItem(MANUAL_SLOTS_KEY, JSON.stringify(slots));
    return true;
  } catch {
    return false;
  }
}

export function saveToManualSlot(
  slotIndex: number,
  state: GameState,
  label: string,
  sandboxUsed: boolean,
  maxSlots: number = MAX_MANUAL_SLOTS
): SaveOpResult {
  const count = Math.max(MAX_MANUAL_SLOTS, Math.min(MAX_EXPANDED_MANUAL_SLOTS, Math.floor(maxSlots || MAX_MANUAL_SLOTS)));
  const slots = readManualSlots(count);
  if (slotIndex < 0 || slotIndex >= count) {
    return {
      ok: false,
      errorAr: 'رقم الخانة غير صالح.',
      errorEn: 'Invalid save slot index.',
      slots,
    };
  }

  if (isIronmanDifficulty(state.difficulty) && !sandboxUsed) {
    return {
      ok: false,
      errorAr:
        'مستوى Legendary يعمل بنظام Ironman الصارم (حفظ تلقائي فقط بدون خانات يدوية). يمكنك تصدير ملف .dsave لنقل الجولة لجهاز آخر.',
      errorEn:
        'Legendary runs enforce Ironman Mode (Auto-Save only, no manual checkpoints). Use Export .dsave to transfer across devices.',
      slots,
    };
  }

  if (isCrisisLocked(state)) {
    return {
      ok: false,
      errorAr:
        'الحفظ اليدوي مغلق أثناء المداهمات والمحاكمات والانتخابات. أنهِ الأزمة أولاً (الحفظ التلقائي يحميك لو أغلقت الجهاز).',
      errorEn:
        'Manual saving is locked during active Raids, Trials, or Elections. Resolve the crisis first (Auto-Save still protects against shutdowns).',
      slots,
    };
  }

  const envelope = buildSaveEnvelope(state, `slot-${slotIndex + 1}`, label, sandboxUsed);
  const nextSlots = [...slots];
  nextSlots[slotIndex] = envelope;

  if (!writeManualSlotsArray(nextSlots)) {
    return {
      ok: false,
      errorAr: 'تعذّر الحفظ — مساحة التخزين المحلي ممتلئة أو محظورة.',
      errorEn: 'Failed to save — browser storage is full or restricted.',
      slots,
    };
  }

  return { ok: true, envelope, slots: nextSlots };
}

export function loadFromManualSlot(
  slotIndex: number,
  maxSlots: number = MAX_MANUAL_SLOTS
): SaveOpResult {
  const slots = readManualSlots(maxSlots);
  const entry = slots[slotIndex];
  if (!entry || !entry.state) {
    return {
      ok: false,
      errorAr: 'هذه الخانة فارغة.',
      errorEn: 'This save slot is empty.',
      slots,
    };
  }

  return {
    ok: true,
    envelope: { ...entry, state: hydrateSavedState(entry.state) },
    slots,
  };
}

export function deleteManualSlot(
  slotIndex: number,
  maxSlots: number = MAX_MANUAL_SLOTS
): (SaveEnvelope | null)[] {
  const count = Math.max(MAX_MANUAL_SLOTS, Math.min(MAX_EXPANDED_MANUAL_SLOTS, Math.floor(maxSlots || MAX_MANUAL_SLOTS)));
  const slots = readManualSlots(count);
  if (slotIndex < 0 || slotIndex >= count) return slots;
  const nextSlots = [...slots];
  nextSlots[slotIndex] = null;
  writeManualSlotsArray(nextSlots);
  return nextSlots;
}

export function serializeSaveFile(envelope: SaveEnvelope): string {
  return JSON.stringify(envelope, null, 2);
}

export function buildExportFilename(meta: SaveMetadata): string {
  const rankName = getRankConfig(meta.rank).nameEn.replace(/[^a-zA-Z0-9]+/g, '');
  return `DISORDER_D${meta.day}_R${meta.rank}_${rankName}.dsave`;
}

export function parseAndValidateSaveFile(rawText: string): SaveOpResult {
  if (!rawText || rawText.length > MAX_IMPORT_BYTES) {
    return {
      ok: false,
      errorAr: 'حجم الملف غير صالح أو فارغ.',
      errorEn: 'File is empty or exceeds maximum save size.',
    };
  }

  try {
    const parsed = safeJsonParse(rawText);
    if (!isPlainRecord(parsed)) {
      return {
        ok: false,
        errorAr: 'ملف الحفظ تالف (صيغة غير صالحة).',
        errorEn: 'Corrupted save file (invalid JSON object).',
      };
    }

    const rawStateCandidate: unknown =
      parsed.magic === SAVE_MAGIC && isPlainRecord(parsed.state)
        ? parsed.state
        : parsed.day !== undefined
        ? parsed
        : undefined;

    if (
      !isPlainRecord(rawStateCandidate) ||
      typeof rawStateCandidate.day !== 'number' ||
      !Number.isFinite(rawStateCandidate.day) ||
      rawStateCandidate.day < 1 ||
      typeof rawStateCandidate.cityId !== 'string' ||
      !isPlainRecord(rawStateCandidate.bank) ||
      !isPlainRecord(rawStateCandidate.gang)
    ) {
      return {
        ok: false,
        errorAr: 'هذا الملف ليس ملف حفظ صالحًا للعبة DISORDER.',
        errorEn: 'This file is not a valid DISORDER save file.',
      };
    }

    const rawState = rawStateCandidate as unknown as GameState;
    const hydrated = hydrateSavedState(rawState);
    const metaRec = isPlainRecord(parsed.meta) ? parsed.meta : null;
    let sandboxUsed = metaRec?.integrity === 'sandbox';

    // Strict FNV-1a integrity verification: ANY non-sandbox import (standard OR ironman)
    // must carry SAVE_MAGIC, meta, and a valid matching integritySeal. Forged/unsealed
    // or unwrapped raw GameState imports are automatically downgraded to sandbox integrity.
    if (!sandboxUsed) {
      if (parsed.magic === SAVE_MAGIC && metaRec && typeof parsed.integritySeal === 'string') {
        const claimedIntegrity: RunIntegrity =
          metaRec.integrity === 'ironman'
            ? 'ironman'
            : metaRec.integrity === 'standard'
            ? 'standard'
            : 'sandbox';
        if (claimedIntegrity === 'sandbox') {
          sandboxUsed = true;
        } else {
          const expectedSeal = computeIntegritySeal(rawState, claimedIntegrity);
          if (parsed.integritySeal !== expectedSeal) {
            sandboxUsed = true;
          }
        }
      } else {
        sandboxUsed = true;
      }
    }

    const label =
      typeof metaRec?.label === 'string' && metaRec.label.trim()
        ? metaRec.label.trim()
        : `Imported D${hydrated.day}`;

    const envelope = buildSaveEnvelope(hydrated, 'imported', label, sandboxUsed);
    return { ok: true, envelope };
  } catch {
    return {
      ok: false,
      errorAr: 'تعذّر قراءة الملف — تأكد أنه ملف .dsave أو .blsave أو JSON سليم.',
      errorEn: 'Failed to parse file — ensure it is a valid .dsave, .blsave, or JSON file.',
    };
  }
}

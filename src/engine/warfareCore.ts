import { CITY_MAP } from '../data/cities';
import { getModeConfig } from '../data/modes';
import { WEAPON_CATALOG, normalizeGangState } from '../data/upgrades';
import { LiquidWallet, deductWalletFunds } from './assetEconomics';
import { CombatDeployment } from './combat';
import { COUNCIL_V2_CONFIG } from './councilDecrees';
import { computeElasticProgressiveValue } from './elasticEconomics';
import { recordLedger } from './ledger';
import {
  clamp,
  getDifficultyConfig,
  safeFinite,
  safeNonNeg,
  safeNonNegInt,
  withDonTitleAr,
  withDonTitleEn,
} from './mathGuards';
import { purgeActorFromMarketControl } from './monopoly';
import { normalizeSyndicateWorldState } from './syndicates';
import {
  ActiveWarIndemnity,
  BloodAlliance,
  CallToArmsRequest,
  CartelWar,
  CartelWarfareState,
  CasusBelliRecord,
  DonIntelRecord,
  FallenSyndicate,
  GameState,
  NonAggressionPact,
  PagerMessage,
  RivalPeaceOffer,
  SyndicateActor,
  WarArchiveEntry,
  WarArchiveOutcome,
  WarClashEvent,
  WarClashKind,
  WarStance,
} from './types';
import { shiftUnderworldRep } from './underworld';

export const WARFARE_CONFIG = {
  raidCooldownDays: 2,
  warDurationDays: 15,
  casusBelliDays: 15,
  ultimatumWindowDays: 2,
  graceBreakInfamyPenalty: -350,
  graceBreakSanctionDays: 15,
  unprovokedSmashInfamy: -130,
  unprovokedBurnInfamy: -210,
  justifiedRetaliationHonor: 65,
  rpgDemolitionBonusMult: 1.35,
  overflowFenceRate: 0.4,
  burnSealDays: 12,
  bankruptcyCashFloor: 12_000,
  bankruptcyDaysRequired: 3,
  capitulationPowerRatio: 3.0,
  capitulationMaxRivalNw: 160_000,
  truceBaseCost: 22_000,
} as const;

export const WARFARE_CONSTANTS = {
  pagerLogCap: 80,
  fallenSyndicatesCap: 30,
  grievancesCap: 40,
  minUltimatumDemand: 5_000,
  defaultUltimatumDemand: 15_000,
  minSafeAttackerFp: 25,
  enforcerVendettaRatio: 0.65,
  stealthVendettaRatio: 0.9,
  stdVendettaRatio: 0.75,
  asymmetricMinRatio: 0.4,
  raidMinFreeEnforcers: 2,
  rpgAmmoPerShot: 2,
  rpgBonusCapPerLauncher: 160,
  raidAmmoShare: 0.5,
  raidWeaponWear: 5,
  rpgExtraWear: 8,
  siteDefMinFp: 45,
  siteDefPerGuard: 42,
  siteDefPerTier: 35,
  siteDefDonFpShare: 0.25,
  defaultCityPoliceMult: 1.2,
  raidWinMinChance: 0.15,
  raidWinMaxChance: 0.92,
  raidWinScale: 1.18,
  raidBaseHeatBurn: 16,
  raidBaseHeatSmash: 9,
  raidMaxHeatGain: 40,
  raidBaseWpBurn: 95,
  raidBaseWpSmash: 45,
  raidFbiPoliceMultMin: 1.5,
  raidVictoryCasualtyRollRatio: 0.55,
  raidLossCasualtyRatio: 0.25,
  lootFracBurn: 0.35,
  lootFracSmash: 0.9,
  burnAssetHeatReset: 75,
  burnThirstSpike: 28,
  smashAssetHeatGain: 20,
  donMinFpAfterRaid: 20,
  donFpMultBurn: 0.78,
  donFpMultSmash: 0.88,
  donEnforcersDivisor: 32,
  donCashMultBurn: 0.8,
  donCashMultSmash: 0.92,
  asymmetricHeatPenalty: 8,
  concedeMinCash: 4_000,
  concedeMaxCash: 75_000,
  concedeCashShare: 0.14,
  donAssetEquityRatio: 0.55,
  raidRelationDropBurn: 50,
  raidRelationDropSmash: 30,
  raidDisruptDaysBurn: 6,
  raidDisruptDaysSmash: 2,
  raidWinRpBurn: 55,
  raidWinRpSmash: 30,
  raidRpWindowDays: 30,
  capMinPlayerFp: 120,
  capDonFpMult: 1.5,
  capBaseHeat: 8,
  capMaxHeat: 20,
  capSpoilsMax: 150_000,
  capSpoilsShare: 0.45,
  capWpBase: 45,
  capUnprovokedInfamy: -90,
  capRpReward: 120,
  strongholdMinFreeEnforcers: 3,
  strongholdAmmoShare: 0.6,
  strongholdWeaponWear: 6,
  strongholdMinGuardFp: 60,
  strongholdGuardFpScale: 0.75,
  strongholdWinMinOdds: 0.25,
  strongholdWinMaxOdds: 0.95,
  strongholdGuardOddsWeight: 0.7,
  strongholdFailLossMax: 2,
  strongholdFailHeatGain: 15,
  strongholdWinSpoilsMax: 250_000,
  strongholdWinSpoilsShare: 0.6,
  strongholdWinHeatGain: 18,
  strongholdUnprovokedInfamy: -180,
  strongholdRpReward: 150,
  truceMaxBaseCost: 75_000,
  truceRivalNwRate: 0.12,
  truceFallbackRivalNw: 50_000,
  ultimatumMinPlayerNw: 180_000,
  ultimatumBaseChance: 0.08,
  ultimatumMaxChance: 0.22,
  ultimatumHostileRelMax: -25,
  ultimatumMinDonFp: 90,
  ultimatumPlayerFpRatio: 0.9,
  ultimatumDemandMin: 15_000,
  ultimatumDemandMax: 60_000,
  ultimatumDemandNwRate: 0.06,
  retaliationMinIntervalDays: 4,
  retaliationBaseChance: 0.25,
  retaliationMaxChance: 0.45,
  retaliationGarrisonPowerPerGuard: 48,
  retaliationDonFpRatio: 0.45,
  retaliationStealShare: 0.5,
  retaliationSealDays: 3,
} as const;

export function createInitialWarfareState(): CartelWarfareState {
  return {
    activeWars: [],
    grievances: [],
    pendingUltimatum: null,
    raidCooldownUntil: 1,
    sanctionedUntilDay: 0,
    eliminatedCount: 0,
    playerEliminatedCount: 0,
    warHistory: [],
    ultimatumCooldownUntil: 1,
    proxyStrikeCooldownUntil: 1,
    donIntel: {},
    indemnities: [],
    nonAggressionPacts: [],
    pendingPeaceOffer: null,
    cityWarzone: {},
    donRelations: {},
    bloodAlliances: [],
    pendingCallToArms: null,
    oathbreakerUntilDay: 0,
    oathbreakerByActor: {},
    intelMatrix: {},
    assassinationCooldownUntil: 1,
    counterHitUntil: {},
    treaties: [],
    activePlots: [],
    bloodVendettas: [],
    pendingVassalMutiny: null,
    capoSabotageUntil: {},
  };
}

export function normalizeWarfareState(
  raw?: Partial<CartelWarfareState> | null
): CartelWarfareState {
  if (!raw || typeof raw !== 'object') return createInitialWarfareState();
  const num = (v: unknown, fb: number): number =>
    typeof v === 'number' && Number.isFinite(v) ? Math.floor(v) : fb;

  const activeWars: CartelWar[] = Array.isArray(raw.activeWars)
    ? raw.activeWars
        .filter((w) => w && typeof w.id === 'string' && typeof w.actorA === 'string' && typeof w.actorB === 'string')
        .map((w) => ({
          id: w.id,
          actorA: w.actorA,
          actorB: w.actorB,
          startedDay: Math.max(1, num(w.startedDay, 1)),
          expiresDay: Math.max(1, num(w.expiresDay, 15)),
          aggressorId: typeof w.aggressorId === 'string' ? w.aggressorId : w.actorA,
          casualtiesA: Math.max(0, num(w.casualtiesA, 0)),
          casualtiesB: Math.max(0, num(w.casualtiesB, 0)),
          lastStrikeDay: w.lastStrikeDay !== undefined ? Math.max(1, num(w.lastStrikeDay, 1)) : undefined,
          battlesWonA: Math.max(0, num(w.battlesWonA, 0)),
          battlesWonB: Math.max(0, num(w.battlesWonB, 0)),
          sitesBurnedA: Math.max(0, num(w.sitesBurnedA, 0)),
          sitesBurnedB: Math.max(0, num(w.sitesBurnedB, 0)),
          cashLootedA: Math.max(0, num(w.cashLootedA, 0)),
          cashLootedB: Math.max(0, num(w.cashLootedB, 0)),
          warScoreA: clamp(num(w.warScoreA, 0), -100, 100),
          recentEvents: Array.isArray(w.recentEvents)
            ? w.recentEvents
                .filter((ev) => ev && typeof ev.attackerId === 'string' && typeof ev.defenderId === 'string')
                .slice(0, 6)
            : [],
          stanceA: (w.stanceA === 'blockade' || w.stanceA === 'guerrilla' || w.stanceA === 'total_war'
            ? w.stanceA
            : 'guerrilla') as WarStance,
          stanceB: (w.stanceB === 'blockade' || w.stanceB === 'guerrilla' || w.stanceB === 'total_war'
            ? w.stanceB
            : 'guerrilla') as WarStance,
          stanceChangedDayA: Math.max(0, num(w.stanceChangedDayA, 0)),
          stanceChangedDayB: Math.max(0, num(w.stanceChangedDayB, 0)),
          exhaustionA: clamp(num(w.exhaustionA, 0), 0, 100),
          exhaustionB: clamp(num(w.exhaustionB, 0), 0, 100),
          ...(w.warGoal ? { warGoal: w.warGoal } : {}),
          ...(Array.isArray(w.contestedCities) ? { contestedCities: w.contestedCities } : {}),
          ...(w.cityControlA && typeof w.cityControlA === 'object' ? { cityControlA: w.cityControlA } : {}),
          ...(w.lastClashDay !== undefined ? { lastClashDay: Math.max(1, num(w.lastClashDay, 1)) } : {}),
          ...(w.frozenUntilDay !== undefined ? { frozenUntilDay: Math.max(0, num(w.frozenUntilDay, 0)) } : {}),
        }))
    : [];

  const warHistory: WarArchiveEntry[] = Array.isArray(raw.warHistory)
    ? raw.warHistory
        .filter((h) => h && typeof h.id === 'string' && typeof h.actorA === 'string' && typeof h.actorB === 'string')
        .slice(0, 16)
    : [];

  const grievances: CasusBelliRecord[] = Array.isArray(raw.grievances)
    ? raw.grievances
        .filter((g) => g && typeof g.id === 'string' && typeof g.victimId === 'string' && typeof g.againstId === 'string')
        .map((g) => ({
          id: g.id,
          victimId: g.victimId,
          againstId: g.againstId,
          reasonAr: typeof g.reasonAr === 'string' ? g.reasonAr : '',
          reasonEn: typeof g.reasonEn === 'string' ? g.reasonEn : '',
          createdDay: Math.max(1, num(g.createdDay, 1)),
          expiresDay: Math.max(1, num(g.expiresDay, 15)),
          consumed: Boolean(g.consumed),
        }))
    : [];

  const rawUlt = raw.pendingUltimatum;
  const rawDemandKind =
    rawUlt &&
    (rawUlt.demandKind === 'cash_tribute' ||
      rawUlt.demandKind === 'market_concession' ||
      rawUlt.demandKind === 'election_pledge' ||
      rawUlt.demandKind === 'vassal_release')
      ? rawUlt.demandKind
      : undefined;
  const isNonCashUlt = rawDemandKind === 'vassal_release' || rawDemandKind === 'election_pledge';
  const pendingUltimatum =
    rawUlt &&
    typeof rawUlt.id === 'string' &&
    typeof rawUlt.fromRivalId === 'string'
      ? {
          id: rawUlt.id,
          fromRivalId: rawUlt.fromRivalId,
          fromNameAr: rawUlt.fromNameAr || rawUlt.fromRivalId,
          fromNameEn: rawUlt.fromNameEn || rawUlt.fromRivalId,
          cityId: CITY_MAP[rawUlt.cityId] ? rawUlt.cityId : 'bronx',
          demandCash: isNonCashUlt
            ? Math.max(0, num(rawUlt.demandCash, 0))
            : Math.max(
                WARFARE_CONSTANTS.minUltimatumDemand,
                num(rawUlt.demandCash, WARFARE_CONSTANTS.defaultUltimatumDemand)
              ),
          ...(rawDemandKind ? { demandKind: rawDemandKind } : {}),
          ...(typeof rawUlt.demandCommodityId === 'string' && rawUlt.demandCommodityId.trim()
            ? { demandCommodityId: rawUlt.demandCommodityId }
            : {}),
          ...(typeof rawUlt.demandVassalId === 'string' && rawUlt.demandVassalId.trim()
            ? { demandVassalId: rawUlt.demandVassalId }
            : {}),
          ...(typeof rawUlt.demandVassalNameAr === 'string'
            ? { demandVassalNameAr: rawUlt.demandVassalNameAr }
            : {}),
          ...(typeof rawUlt.demandVassalNameEn === 'string'
            ? { demandVassalNameEn: rawUlt.demandVassalNameEn }
            : {}),
          ...(rawUlt.counterAttempted ? { counterAttempted: true } : {}),
          issuedDay: Math.max(1, num(rawUlt.issuedDay, 1)),
          deadlineDay: Math.max(1, num(rawUlt.deadlineDay, 3)),
          reasonAr: rawUlt.reasonAr || '',
          reasonEn: rawUlt.reasonEn || '',
        }
      : null;

  return {
    activeWars,
    grievances,
    pendingUltimatum,
    raidCooldownUntil: Math.max(1, num(raw.raidCooldownUntil, 1)),
    sanctionedUntilDay: Math.max(0, num(raw.sanctionedUntilDay, 0)),
    eliminatedCount: Math.max(0, num(raw.eliminatedCount, 0)),
    playerEliminatedCount: Math.max(0, num(raw.playerEliminatedCount, 0)),
    warHistory,
    ultimatumCooldownUntil: Math.max(1, num(raw.ultimatumCooldownUntil, 1)),
    proxyStrikeCooldownUntil: Math.max(1, num(raw.proxyStrikeCooldownUntil, 1)),
    donIntel:
      raw.donIntel && typeof raw.donIntel === 'object'
        ? Object.fromEntries(
            Object.entries(raw.donIntel as Record<string, DonIntelRecord>)
              .filter(([k, v]) => Boolean(k) && v && typeof v === 'object')
              .map(([k, v]) => [
                k,
                {
                  donId: k,
                  reconUntilDay: Math.max(0, num(v.reconUntilDay, 0)),
                  moleUntilDay: Math.max(0, num(v.moleUntilDay, 0)),
                  ...(typeof v.moleCodenameAr === 'string' ? { moleCodenameAr: v.moleCodenameAr } : {}),
                  ...(typeof v.moleCodenameEn === 'string' ? { moleCodenameEn: v.moleCodenameEn } : {}),
                  ...(v.moleExposure !== undefined ? { moleExposure: clamp(num(v.moleExposure, 0), 0, 100) } : {}),
                },
              ])
          )
        : {},
    indemnities: Array.isArray(raw.indemnities)
      ? (raw.indemnities as ActiveWarIndemnity[])
          .filter((x) => x && typeof x.id === 'string' && typeof x.payerId === 'string' && typeof x.receiverId === 'string')
          .map((x) => ({
            id: x.id,
            payerId: x.payerId,
            receiverId: x.receiverId,
            dailyAmount: Math.max(0, num(x.dailyAmount, 0)),
            expiresDay: Math.max(1, num(x.expiresDay, 1)),
          }))
          .slice(0, 12)
      : [],
    nonAggressionPacts: Array.isArray(raw.nonAggressionPacts)
      ? (raw.nonAggressionPacts as NonAggressionPact[])
          .filter((p) => p && typeof p.actorA === 'string' && typeof p.actorB === 'string')
          .map((p) => ({
            actorA: p.actorA,
            actorB: p.actorB,
            expiresDay: Math.max(1, num(p.expiresDay, 1)),
          }))
          .slice(0, 16)
      : [],
    pendingPeaceOffer:
      raw.pendingPeaceOffer &&
      typeof raw.pendingPeaceOffer.id === 'string' &&
      typeof raw.pendingPeaceOffer.fromRivalId === 'string'
        ? {
            id: raw.pendingPeaceOffer.id,
            fromRivalId: raw.pendingPeaceOffer.fromRivalId,
            fromNameAr: raw.pendingPeaceOffer.fromNameAr || raw.pendingPeaceOffer.fromRivalId,
            fromNameEn: raw.pendingPeaceOffer.fromNameEn || raw.pendingPeaceOffer.fromRivalId,
            offerCash: Math.max(0, num(raw.pendingPeaceOffer.offerCash, 10_000)),
            nonAggressionDays: clamp(num(raw.pendingPeaceOffer.nonAggressionDays, 15), 0, 30),
            issuedDay: Math.max(1, num(raw.pendingPeaceOffer.issuedDay, 1)),
            expiresDay: Math.max(1, num(raw.pendingPeaceOffer.expiresDay, 3)),
            reasonAr: raw.pendingPeaceOffer.reasonAr || '',
            reasonEn: raw.pendingPeaceOffer.reasonEn || '',
          }
        : null,
    cityWarzone:
      raw.cityWarzone && typeof raw.cityWarzone === 'object'
        ? Object.fromEntries(
            Object.entries(raw.cityWarzone as Record<string, unknown>)
              .filter(([cid]) => Boolean(CITY_MAP[cid]))
              .map(([cid, v]) => [cid, clamp(num(v, 0), 0, 100)])
              .filter(([, v]) => (v as number) > 0)
          )
        : {},
    donRelations:
      raw.donRelations && typeof raw.donRelations === 'object'
        ? Object.fromEntries(
            Object.entries(raw.donRelations as Record<string, Record<string, unknown>>)
              .filter(([k, row]) => Boolean(k) && row && typeof row === 'object')
              .map(([k, row]) => [
                k,
                Object.fromEntries(
                  Object.entries(row)
                    .filter(([k2]) => Boolean(k2) && k2 !== k)
                    .map(([k2, v]) => [k2, clamp(Math.round(num(v, 0)), -100, 100)])
                ),
              ])
          )
        : {},
    bloodAlliances: Array.isArray(raw.bloodAlliances)
      ? (raw.bloodAlliances as BloodAlliance[])
          .filter((a) => a && typeof a.actorA === 'string' && typeof a.actorB === 'string' && a.actorA !== a.actorB)
          .map((a) => ({
            id: typeof a.id === 'string' && a.id ? a.id : `ally-${a.actorA}-${a.actorB}`,
            actorA: a.actorA,
            actorB: a.actorB,
            formedDay: Math.max(1, num(a.formedDay, 1)),
          }))
          .slice(0, 20)
      : [],
    pendingCallToArms:
      raw.pendingCallToArms &&
      typeof raw.pendingCallToArms.id === 'string' &&
      typeof raw.pendingCallToArms.allyId === 'string' &&
      typeof raw.pendingCallToArms.targetEnemyId === 'string'
        ? ({
            id: raw.pendingCallToArms.id,
            allyId: raw.pendingCallToArms.allyId,
            allyNameAr: raw.pendingCallToArms.allyNameAr || raw.pendingCallToArms.allyId,
            allyNameEn: raw.pendingCallToArms.allyNameEn || raw.pendingCallToArms.allyId,
            targetEnemyId: raw.pendingCallToArms.targetEnemyId,
            targetNameAr: raw.pendingCallToArms.targetNameAr || raw.pendingCallToArms.targetEnemyId,
            targetNameEn: raw.pendingCallToArms.targetNameEn || raw.pendingCallToArms.targetEnemyId,
            issuedDay: Math.max(1, num(raw.pendingCallToArms.issuedDay, 1)),
            expiresDay: Math.max(1, num(raw.pendingCallToArms.expiresDay, 3)),
          } as CallToArmsRequest)
        : null,
    oathbreakerUntilDay: Math.max(
      0,
      num(raw.oathbreakerUntilDay, 0),
      num(raw.oathbreakerByActor?.player, 0)
    ),
    oathbreakerByActor: (() => {
      const out: Record<string, number> = {};
      if (raw.oathbreakerByActor && typeof raw.oathbreakerByActor === 'object') {
        for (const [k, v] of Object.entries(raw.oathbreakerByActor as Record<string, unknown>)) {
          if (!k) continue;
          const d = Math.max(0, Math.round(num(v, 0)));
          if (d > 0) out[k] = d;
        }
      }
      const legacyPlayer = Math.max(0, Math.round(num(raw.oathbreakerUntilDay, 0)));
      if (legacyPlayer > 0) out.player = Math.max(out.player ?? 0, legacyPlayer);
      return out;
    })(),
    intelMatrix: (() => {
      const out: Record<string, Record<string, DonIntelRecord>> = {};
      if (raw.intelMatrix && typeof raw.intelMatrix === 'object') {
        for (const [obs, row] of Object.entries(raw.intelMatrix as Record<string, unknown>)) {
          if (!obs || !row || typeof row !== 'object') continue;
          const cleanRow: Record<string, DonIntelRecord> = {};
          for (const [tgt, v] of Object.entries(row as Record<string, unknown>)) {
            if (!tgt || tgt === obs || !v || typeof v !== 'object') continue;
            const rec = v as Partial<DonIntelRecord>;
            cleanRow[tgt] = {
              donId: tgt,
              reconUntilDay: Math.max(0, num(rec.reconUntilDay, 0)),
              moleUntilDay: Math.max(0, num(rec.moleUntilDay, 0)),
              ...(typeof rec.moleCodenameAr === 'string' ? { moleCodenameAr: rec.moleCodenameAr.slice(0, 48) } : {}),
              ...(typeof rec.moleCodenameEn === 'string' ? { moleCodenameEn: rec.moleCodenameEn.slice(0, 48) } : {}),
              ...(rec.moleExposure !== undefined ? { moleExposure: clamp(num(rec.moleExposure, 0), 0, 100) } : {}),
            };
          }
          if (Object.keys(cleanRow).length > 0) out[obs] = cleanRow;
        }
      }
      return out;
    })(),
    assassinationCooldownUntil: Math.max(1, num(raw.assassinationCooldownUntil, 1)),
    counterHitUntil:
      raw.counterHitUntil && typeof raw.counterHitUntil === 'object'
        ? Object.fromEntries(
            Object.entries(raw.counterHitUntil as Record<string, unknown>)
              .filter(([k]) => Boolean(k))
              .map(([k, v]) => [k, Math.max(0, Math.round(num(v, 0)))])
              .filter(([, v]) => (v as number) > 0)
          )
        : {},
    treaties: Array.isArray(raw.treaties)
      ? raw.treaties
          .filter(
            (t) =>
              t &&
              typeof t.id === 'string' &&
              typeof t.actorA === 'string' &&
              typeof t.actorB === 'string' &&
              t.actorA !== t.actorB &&
              (t.tier === 'nap' || t.tier === 'trade' || t.tier === 'defensive' || t.tier === 'blood')
          )
          .map((t) => ({
            id: t.id.slice(0, 80),
            tier: t.tier,
            actorA: t.actorA.slice(0, 64),
            actorB: t.actorB.slice(0, 64),
            startedDay: Math.max(1, num(t.startedDay, 1)),
            expiresDay: Math.max(0, num(t.expiresDay, 0)),
            ...(typeof t.brokenBy === 'string' ? { brokenBy: t.brokenBy.slice(0, 64) } : {}),
          }))
          .slice(0, 32)
      : [],
    activePlots: Array.isArray(raw.activePlots)
      ? raw.activePlots
          .filter(
            (p) =>
              p &&
              typeof p.id === 'string' &&
              typeof p.targetId === 'string' &&
              typeof p.initiatorId === 'string' &&
              (p.kind === 'red_wedding' ||
                p.kind === 'subvert_vassal' ||
                p.kind === 'buy_capo' ||
                p.kind === 'secret_funding' ||
                p.kind === 'council_coup')
          )
          .map((p) => ({
            id: p.id.slice(0, 80),
            kind: p.kind,
            initiatorId: p.initiatorId.slice(0, 64),
            targetId: p.targetId.slice(0, 64),
            ...(typeof p.secondaryTargetId === 'string' ? { secondaryTargetId: p.secondaryTargetId.slice(0, 64) } : {}),
            ...(Array.isArray(p.coConspirators)
              ? { coConspirators: p.coConspirators.filter((x): x is string => typeof x === 'string').slice(0, 6) }
              : {}),
            startedDay: Math.max(1, num(p.startedDay, 1)),
            readyDay: Math.max(1, num(p.readyDay, 1)),
            secrecyPct: clamp(num(p.secrecyPct, 70), 5, 100),
            ...(p.fundedAmount !== undefined ? { fundedAmount: Math.max(0, num(p.fundedAmount, 0)) } : {}),
            ...(p.exposed !== undefined ? { exposed: Boolean(p.exposed) } : {}),
          }))
          .slice(0, 10)
      : [],
    bloodVendettas: Array.isArray(raw.bloodVendettas)
      ? raw.bloodVendettas
          .filter((v) => v && typeof v.actorA === 'string' && typeof v.actorB === 'string' && v.actorA !== v.actorB)
          .map((v) => ({
            actorA: v.actorA.slice(0, 64),
            actorB: v.actorB.slice(0, 64),
            expiresDay: Math.max(1, num(v.expiresDay, 1)),
            reasonAr: typeof v.reasonAr === 'string' ? v.reasonAr.slice(0, 140) : '',
            reasonEn: typeof v.reasonEn === 'string' ? v.reasonEn.slice(0, 140) : '',
          }))
          .slice(0, 16)
      : [],
    pendingVassalMutiny:
      raw.pendingVassalMutiny &&
      typeof raw.pendingVassalMutiny.vassalId === 'string' &&
      raw.pendingVassalMutiny.vassalId.trim()
        ? {
            vassalId: raw.pendingVassalMutiny.vassalId.slice(0, 64),
            vassalNameAr: typeof raw.pendingVassalMutiny.vassalNameAr === 'string' ? raw.pendingVassalMutiny.vassalNameAr.slice(0, 80) : raw.pendingVassalMutiny.vassalId,
            vassalNameEn: typeof raw.pendingVassalMutiny.vassalNameEn === 'string' ? raw.pendingVassalMutiny.vassalNameEn.slice(0, 80) : raw.pendingVassalMutiny.vassalId,
            issuedDay: Math.max(1, num(raw.pendingVassalMutiny.issuedDay, 1)),
            buyoutCost: Math.max(0, num(raw.pendingVassalMutiny.buyoutCost, 15_000)),
          }
        : null,
    capoSabotageUntil:
      raw.capoSabotageUntil && typeof raw.capoSabotageUntil === 'object'
        ? Object.fromEntries(
            Object.entries(raw.capoSabotageUntil as Record<string, unknown>)
              .filter(([k]) => Boolean(k))
              .map(([k, v]) => [k, Math.max(0, Math.round(num(v, 0)))])
              .filter(([, v]) => (v as number) > 0)
          )
        : {},
  };
}

/** Increments local City Warzone escalation (0..100) after kinetic clashes. */
export function addCityWarzoneHeat(
  current: Record<string, number> | undefined,
  cityId: string,
  delta: number
): Record<string, number> {
  if (!CITY_MAP[cityId] || !Number.isFinite(delta) || delta <= 0) {
    return current ? { ...current } : {};
  }
  const prev = safeNonNeg(current?.[cityId]);
  return {
    ...(current || {}),
    [cityId]: clamp(Math.round(prev + delta), 0, 100),
  };
}

export type WarMomentumBand = 'dominant' | 'winning' | 'stalemate' | 'losing' | 'critical';

export interface WarMomentumInfo {
  score: number;
  band: WarMomentumBand;
  labelAr: string;
  labelEn: string;
  truceMult: number;
}

/** Computes live momentum score (-100..+100), tactical label & truce pricing multiplier from perspectiveActorId's view. */
export function getWarMomentumStatus(
  war: CartelWar,
  perspectiveActorId: string
): WarMomentumInfo {
  const rawScoreA = clamp(
    typeof war.warScoreA === 'number' && Number.isFinite(war.warScoreA)
      ? Math.round(war.warScoreA)
      : Math.round(
          ((war.battlesWonA ?? 0) - (war.battlesWonB ?? 0)) * 16 +
            ((war.sitesBurnedA ?? 0) - (war.sitesBurnedB ?? 0)) * 24 +
            (safeNonNeg(war.casualtiesB) - safeNonNeg(war.casualtiesA)) * 5
        ),
    -100,
    100
  );
  const score = war.actorB === perspectiveActorId ? -rawScoreA : rawScoreA;
  if (score >= 45) {
    return { score, band: 'dominant', labelAr: 'هيمنة مطلقة', labelEn: 'Dominant', truceMult: 0.55 };
  }
  if (score >= 15) {
    return { score, band: 'winning', labelAr: 'متفوّق ميدانيًا', labelEn: 'Advantage', truceMult: 0.75 };
  }
  if (score <= -45) {
    return { score, band: 'critical', labelAr: 'وضع حرج', labelEn: 'Critical', truceMult: 1.45 };
  }
  if (score <= -15) {
    return { score, band: 'losing', labelAr: 'تحت الضغط', labelEn: 'Under Pressure', truceMult: 1.25 };
  }
  return { score, band: 'stalemate', labelAr: 'تعادل دموي', labelEn: 'Bloody Stalemate', truceMult: 1.0 };
}

/** Records a verified combat clash into the matching active war, accurately aligning attacker/defender to actorA/actorB. */
export function recordWarClash(
  wars: CartelWar[],
  params: {
    day: number;
    kind: WarClashKind;
    attackerId: string;
    defenderId: string;
    winnerId: string;
    cityId: string;
    casualtiesAttacker: number;
    casualtiesDefender: number;
    cashLooted?: number;
    siteBurned?: boolean;
    summaryAr: string;
    summaryEn: string;
  }
): CartelWar[] {
  const attCas = safeNonNegInt(params.casualtiesAttacker);
  const defCas = safeNonNegInt(params.casualtiesDefender);
  const loot = safeNonNegInt(params.cashLooted);
  const burned = Boolean(params.siteBurned);

  const event: WarClashEvent = {
    day: params.day,
    kind: params.kind,
    attackerId: params.attackerId,
    defenderId: params.defenderId,
    winnerId: params.winnerId,
    cityId: params.cityId,
    casualtiesAttacker: attCas,
    casualtiesDefender: defCas,
    cashLooted: loot,
    summaryAr: params.summaryAr,
    summaryEn: params.summaryEn,
  };

  return wars.map((w) => {
    const isAttA = w.actorA === params.attackerId && w.actorB === params.defenderId;
    const isAttB = w.actorB === params.attackerId && w.actorA === params.defenderId;
    if (!isAttA && !isAttB) return w;

    const addCasA = isAttA ? attCas : defCas;
    const addCasB = isAttA ? defCas : attCas;
    const winA = params.winnerId === w.actorA ? 1 : 0;
    const winB = params.winnerId === w.actorB ? 1 : 0;
    const burnByA = burned && params.winnerId === w.actorA ? 1 : 0;
    const burnByB = burned && params.winnerId === w.actorB ? 1 : 0;
    const lootByA = params.winnerId === w.actorA ? loot : 0;
    const lootByB = params.winnerId === w.actorB ? loot : 0;

    const nextCasA = safeNonNegInt(w.casualtiesA) + addCasA;
    const nextCasB = safeNonNegInt(w.casualtiesB) + addCasB;
    const nextWinA = safeNonNegInt(w.battlesWonA) + winA;
    const nextWinB = safeNonNegInt(w.battlesWonB) + winB;
    const nextBurnA = safeNonNegInt(w.sitesBurnedA) + burnByA;
    const nextBurnB = safeNonNegInt(w.sitesBurnedB) + burnByB;
    const nextLootA = safeNonNegInt(w.cashLootedA) + lootByA;
    const nextLootB = safeNonNegInt(w.cashLootedB) + lootByB;

    const lootScore = Math.round(clamp((nextLootA - nextLootB) / 15_000, -18, 18));
    const nextScoreA = clamp(
      (nextWinA - nextWinB) * 16 +
        (nextBurnA - nextBurnB) * 24 +
        (nextCasB - nextCasA) * 5 +
        lootScore,
      -100,
      100
    );

    const prevCityCtrl = w.cityControlA?.[params.cityId] ?? 0;
    const ctrlShift = winA > 0 ? 35 : winB > 0 ? -35 : 0;
    const nextCityControlA = {
      ...(w.cityControlA || {}),
      [params.cityId]: clamp(prevCityCtrl + ctrlShift, -100, 100),
    };

    return {
      ...w,
      lastStrikeDay: params.day,
      lastClashDay: params.day,
      cityControlA: nextCityControlA,
      casualtiesA: nextCasA,
      casualtiesB: nextCasB,
      battlesWonA: nextWinA,
      battlesWonB: nextWinB,
      sitesBurnedA: nextBurnA,
      sitesBurnedB: nextBurnB,
      cashLootedA: nextLootA,
      cashLootedB: nextLootB,
      warScoreA: nextScoreA,
      exhaustionA: clamp(
        safeNonNegInt(w.exhaustionA) + addCasA * 4 + burnByB * 14 + (winB ? 5 : 2),
        0,
        100
      ),
      exhaustionB: clamp(
        safeNonNegInt(w.exhaustionB) + addCasB * 4 + burnByA * 14 + (winA ? 5 : 2),
        0,
        100
      ),
      recentEvents: [event, ...(w.recentEvents || [])].slice(0, 6),
    };
  });
}

/** Single Source of Truth for Truce pricing (used by BOTH UI & negotiateWarTruce) — dynamically adjusts to War Momentum! */
export function getWarTruceCost(
  state: GameState,
  rivalId: string,
  actorId: string = 'player'
): number {
  const c = WARFARE_CONSTANTS;
  const wf = normalizeWarfareState(state.warfare);
  const rival = state.rivals.find((r) => r.id === rivalId);
  const don = state.syndicateWorld?.dons?.[rivalId];
  const truceMult = getDifficultyConfig(state.difficulty).bribeCostMult;
  const rivalNw =
    safeNonNeg(don?.netWorth ?? rival?.netWorth, c.truceFallbackRivalNw) || c.truceFallbackRivalNw;
  const base = computeElasticProgressiveValue(rivalNw, c.truceRivalNwRate, {
    floor: WARFARE_CONFIG.truceBaseCost,
    roundStep: 100,
  });
  const activeWar = wf.activeWars.find(
    (w) =>
      w.expiresDay >= state.day &&
      ((w.actorA === actorId && w.actorB === rivalId) || (w.actorA === rivalId && w.actorB === actorId))
  );
  const momentumMult = activeWar ? getWarMomentumStatus(activeWar, actorId).truceMult : 1.0;
  return Math.max(
    4_000,
    Math.round((base * truceMult * momentumMult) / 100) * 100
  );
}

/**
 * v4.6.0 Symmetric Peace Terms:
 * When the player holds Dominant momentum (score >= +45) in an active war, the enemy Don
 * pays War Reparations to end the war instead of the player paying a Truce!
 */
export function getWarReparationsAmount(
  state: GameState,
  rivalId: string,
  actorId: string = 'player'
): number {
  const wf = normalizeWarfareState(state.warfare);
  const activeWar = wf.activeWars.find(
    (w) =>
      w.expiresDay >= state.day &&
      ((w.actorA === actorId && w.actorB === rivalId) ||
        (w.actorA === rivalId && w.actorB === actorId))
  );
  if (!activeWar) return 0;
  const mom = getWarMomentumStatus(activeWar, actorId);
  if (mom.band !== 'dominant') return 0;
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const don = world.dons[rivalId];
  const rival = state.rivals.find((r) => r.id === rivalId);
  const pool = safeNonNeg(don?.cash ?? rival?.netWorth);
  return computeElasticProgressiveValue(pool, 0.22, { floor: 12_000, roundStep: 100 });
}

/** Resolves display names for an actor ID (player or AI Don / Fallen Syndicate). */
export function resolveWarActorName(
  state: GameState,
  id: string,
  actorId: string = 'player'
): { ar: string; en: string } {
  if (id === actorId || id === 'player') {
    return { ar: 'أنت (الزعيم)', en: 'You (Boss)' };
  }
  const don = state.syndicateWorld?.dons?.[id];
  if (don) return { ar: don.nameAr, en: don.nameEn };
  const rival = state.rivals.find((r) => r.id === id);
  if (rival) return { ar: rival.nameAr, en: rival.nameEn };
  const fallen = (state.syndicateWorld?.fallenSyndicates || []).find((f) => f.id === id);
  if (fallen) return { ar: fallen.nameAr, en: fallen.nameEn };
  return { ar: id, en: id };
}

/** Converts a concluded CartelWar into a rich WarArchiveEntry for history & Pager reporting. */
export function archiveResolvedWar(
  state: GameState,
  war: CartelWar,
  forcedOutcome?: WarArchiveOutcome,
  forcedWinnerId?: string | null,
  actorId: string = 'player'
): WarArchiveEntry {
  const nA = resolveWarActorName(state, war.actorA, actorId);
  const nB = resolveWarActorName(state, war.actorB, actorId);
  const momA = getWarMomentumStatus(war, war.actorA);

  let outcome: WarArchiveOutcome;
  let winnerId: string | null = forcedWinnerId ?? null;
  if (forcedOutcome) {
    outcome = forcedOutcome;
  } else if (momA.score >= 15) {
    outcome = 'victory_a';
    winnerId = war.actorA;
  } else if (momA.score <= -15) {
    outcome = 'victory_b';
    winnerId = war.actorB;
  } else {
    outcome = 'stalemate';
    winnerId = null;
  }

  const casA = safeNonNegInt(war.casualtiesA);
  const casB = safeNonNegInt(war.casualtiesB);
  const burnA = safeNonNegInt(war.sitesBurnedA);
  const burnB = safeNonNegInt(war.sitesBurnedB);
  const lootA = safeNonNegInt(war.cashLootedA);
  const lootB = safeNonNegInt(war.cashLootedB);

  let summaryAr: string;
  let summaryEn: string;
  if (outcome === 'truce') {
    summaryAr = `انتهت بهدنة سلام بين ${nA.ar} و${nB.ar} (قتلى ${casA} مقابل ${casB} • مصانع محروقة ${burnA} مقابل ${burnB}).`;
    summaryEn = `Settled via Truce between ${nA.en} & ${nB.en} (KIA ${casA} vs ${casB} • Sites burned ${burnA} vs ${burnB}).`;
  } else if (outcome === 'reparations') {
    const winName = winnerId === war.actorA ? nA : winnerId === war.actorB ? nB : nA;
    summaryAr = `انتهت بفرض تعويضات حرب لصالح ${winName.ar} (قتلى ${casA} مقابل ${casB} • مصانع محروقة ${burnA} مقابل ${burnB}).`;
    summaryEn = `Concluded with War Reparations paid to ${winName.en} (KIA ${casA} vs ${casB} • Sites burned ${burnA} vs ${burnB}).`;
  } else if (outcome === 'elimination') {
    const winName = winnerId === war.actorA ? nA : winnerId === war.actorB ? nB : nA;
    summaryAr = `انتهت بتصفية كاملة! حسمها ${winName.ar} (قتلى ${casA} مقابل ${casB}).`;
    summaryEn = `Ended in Total Elimination! Won by ${winName.en} (KIA ${casA} vs ${casB}).`;
  } else if (outcome === 'victory_a') {
    summaryAr = `تفوّق ${nA.ar} في الحرب ضد ${nB.ar} (نتيجة +${momA.score} • قتلى ${casA} مقابل ${casB} • مصانع محروقة ${burnA}).`;
    summaryEn = `${nA.en} prevailed over ${nB.en} (Momentum +${momA.score} • KIA ${casA} vs ${casB} • Sites burned ${burnA}).`;
  } else if (outcome === 'victory_b') {
    summaryAr = `تفوّق ${nB.ar} في الحرب ضد ${nA.ar} (نتيجة +${Math.abs(momA.score)} • قتلى ${casB} مقابل ${casA} • مصانع محروقة ${burnB}).`;
    summaryEn = `${nB.en} prevailed over ${nA.en} (Momentum +${Math.abs(momA.score)} • KIA ${casB} vs ${casA} • Sites burned ${burnB}).`;
  } else {
    summaryAr = `انتهت بتعادل استنزافي بين ${nA.ar} و${nB.ar} (قتلى ${casA} مقابل ${casB}).`;
    summaryEn = `Ended in a bloody stalemate between ${nA.en} & ${nB.en} (KIA ${casA} vs ${casB}).`;
  }

  return {
    id: `${war.id}-end-${state.day}`,
    actorA: war.actorA,
    actorB: war.actorB,
    nameAAr: nA.ar,
    nameAEn: nA.en,
    nameBAr: nB.ar,
    nameBEn: nB.en,
    startedDay: war.startedDay,
    endedDay: state.day,
    outcome,
    winnerId,
    casualtiesA: casA,
    casualtiesB: casB,
    sitesBurnedA: burnA,
    sitesBurnedB: burnB,
    cashLootedA: lootA,
    cashLootedB: lootB,
    finalScoreA: momA.score,
    summaryAr,
    summaryEn,
  };
}

/**
 * v5.3.0 War Exhaustion Combat Multiplier (Symmetric for Player & AI Dons):
 * - 0%–49%: 1.00× full combat effectiveness
 * - 50%–79%: 0.90× (-10% combat FP attrition)
 * - 80%–100%: 0.78× (-22% severe combat FP collapse)
 */
export function getWarExhaustionCombatMult(exhaustionPct: number): number {
  const exh = clamp(safeNonNeg(exhaustionPct, 0), 0, 100);
  if (exh >= 80) return 0.78;
  if (exh >= 50) return 0.9;
  return 1.0;
}

/** Returns the active unexpired CartelWar between two actors (if any). */
export function getActiveWarBetween(
  wf: CartelWarfareState | undefined,
  actorA: string,
  actorB: string,
  day: number
): CartelWar | undefined {
  if (!wf || !wf.activeWars?.length) return undefined;
  return wf.activeWars.find(
    (w) =>
      w.expiresDay >= day &&
      ((w.actorA === actorA && w.actorB === actorB) ||
        (w.actorB === actorA && w.actorA === actorB))
  );
}

export function isAtWar(
  warfare: CartelWarfareState | undefined,
  actorA: string,
  actorB: string,
  currentDay: number
): boolean {
  if (!warfare) return false;
  return warfare.activeWars.some(
    (w) =>
      w.expiresDay >= currentDay &&
      ((w.actorA === actorA && w.actorB === actorB) ||
        (w.actorA === actorB && w.actorB === actorA))
  );
}

export function hasValidCasusBelli(
  warfare: CartelWarfareState | undefined,
  victimId: string,
  againstId: string,
  currentDay: number
): boolean {
  if (!warfare) return false;
  return warfare.grievances.some(
    (g) =>
      !g.consumed &&
      g.expiresDay >= currentDay &&
      g.victimId === victimId &&
      g.againstId === againstId
  );
}

export function isCommissionSanctioned(
  warfare: CartelWarfareState | undefined,
  currentDay: number
): boolean {
  if (!warfare) return false;
  return currentDay < safeNonNeg(warfare.sanctionedUntilDay);
}

/** Returns all currently active Cartel Wars involving `actorId`. */
export function getActivePlayerWars(
  state: GameState,
  actorId: string = 'player'
): CartelWar[] {
  const wf = normalizeWarfareState(state.warfare);
  return wf.activeWars.filter(
    (w) => w.expiresDay >= state.day && (w.actorA === actorId || w.actorB === actorId)
  );
}

/**
 * Returns every living Commission Don currently at war with `actorId` who controls
 * or occupies `cityId` (home turf, active production facility, or current city presence).
 */
export function getHostileWarDonsInCity(
  state: GameState,
  cityId: string,
  actorId: string = 'player'
): SyndicateActor[] {
  const activeWars = getActivePlayerWars(state, actorId);
  if (activeWars.length === 0) return [];
  const enemyIds = new Set(
    activeWars.map((w) => (w.actorA === actorId ? w.actorB : w.actorA))
  );
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const matches: SyndicateActor[] = [];
  for (const don of Object.values(world.dons)) {
    if (!enemyIds.has(don.id) || safeNonNegInt(don.disruptedDaysLeft) > 0) continue;
    const controlsCity =
      don.homeCityId === cityId ||
      don.cityId === cityId ||
      (don.assets || []).some((a) => a.cityId === cityId && safeNonNeg(a.sealedDaysLeft) <= 0);
    if (controlsCity) {
      matches.push(don);
    }
  }
  return matches;
}

/**
 * Rational AI Strategy Evaluator (Zero mindless suicide attacks!):
 * - powerRatio >= 0.75 (or enforcer >= 0.65 / ghost,snitch >= 0.90) -> Vendetta
 * - powerRatio >= 0.40 -> Asymmetric Response
 * - powerRatio < 0.40 -> Concede & Retreat
 */
export function evaluateRivalWarResponse(
  rival: Pick<SyndicateActor, 'firepower' | 'archetype'>,
  attackerFp: number
): 'vendetta' | 'asymmetric' | 'concede' {
  const c = WARFARE_CONSTANTS;
  const safeAttacker = Math.max(c.minSafeAttackerFp, safeFinite(attackerFp, 0));
  const ratio = safeNonNeg(rival.firepower) / safeAttacker;
  const vendettaThreshold =
    rival.archetype === 'enforcer'
      ? c.enforcerVendettaRatio
      : rival.archetype === 'ghost' || rival.archetype === 'snitch'
      ? c.stealthVendettaRatio
      : c.stdVendettaRatio;
  if (ratio >= vendettaThreshold) return 'vendetta';
  if (ratio >= c.asymmetricMinRatio) return 'asymmetric';
  return 'concede';
}

export function canRaidFacilityLocally(
  state: GameState,
  targetCityId: string
): boolean {
  if (state.cityId === targetCityId) return true;
  return Boolean(state.stashHouses?.[targetCityId]);
}

export function appendWarLog(
  state: GameState,
  type: PagerMessage['type'],
  textAr: string,
  textEn: string
): GameState {
  const nextSeq = state.logSeq + 1;
  return {
    ...state,
    logSeq: nextSeq,
    pagerLog: [{ id: `war-${nextSeq}`, day: state.day, type, textAr, textEn }, ...state.pagerLog].slice(
      0,
      WARFARE_CONSTANTS.pagerLogCap
    ),
  };
}

/** NaN-safe war payment delegating to single-source `deductWalletFunds`. */
export function spendWarFunds(state: GameState, amount: number): LiquidWallet | null {
  return deductWalletFunds(
    {
      dirtyCash: state.dirtyCash,
      cleanCash: state.cleanCash,
      checking: state.bank?.checking ?? 0,
    },
    amount,
    true
  );
}

/** Shared kinetic ammo consumption & condition wear helper (DRY across Facility Raids & Stronghold Hits). */
export function applyKineticAmmoWear(
  gang: GameState['gang'],
  deployment: CombatDeployment,
  opts: {
    ammoFraction: number;
    conditionWear: number;
    extraRpgShot?: boolean;
    extraRpgWear?: number;
  }
): GameState['gang'] {
  const g = normalizeGangState(gang);
  const spentArsenal = { ...g.arsenal };
  for (const w of WEAPON_CATALOG) {
    spentArsenal[w.id] = { ...g.arsenal[w.id] };
  }

  const armorerWearMult = g.hasArmorer ? 0.7 : 1.0;
  const effectiveWear = Math.max(1, Math.round(opts.conditionWear * armorerWearMult));
  let rpgSpentInCombat = false;
  for (const asgn of deployment.assignments) {
    const st = spentArsenal[asgn.weaponId];
    if (st && st.qty > 0) {
      const usedAmmo = Math.min(
        safeNonNeg(st.ammo),
        Math.max(1, Math.ceil(asgn.count * asgn.ammoPerFight * opts.ammoFraction))
      );
      st.ammo = Math.max(0, safeNonNeg(st.ammo) - usedAmmo);
      st.condition = clamp(safeNonNeg(st.condition) - effectiveWear, 0, 100);
      if (asgn.weaponId === 'rpg_7' && usedAmmo > 0) rpgSpentInCombat = true;
    }
  }

  if (opts.extraRpgShot && !rpgSpentInCombat && safeNonNeg(spentArsenal.rpg_7.ammo) > 0) {
    spentArsenal.rpg_7.ammo = Math.max(0, safeNonNeg(spentArsenal.rpg_7.ammo) - 1);
    const effRpgWear = Math.max(1, Math.round((opts.extraRpgWear ?? WARFARE_CONSTANTS.rpgExtraWear) * armorerWearMult));
    spentArsenal.rpg_7.condition = clamp(
      safeNonNeg(spentArsenal.rpg_7.condition) - effRpgWear,
      0,
      100
    );
  }

  return normalizeGangState({ ...g, arsenal: spentArsenal });
}

/** Single Source of Truth for 4-branch Underworld Standing shift across Raids, Capitulation & Stronghold Hits. */
export function applyWarfareUnderworldStanding(
  state: GameState,
  flags: {
    brokePax: boolean;
    brokeGrace: boolean;
    hasJustCause: boolean;
    unprovokedDelta: number;
    paxAr: string;
    paxEn: string;
    graceAr: string;
    graceEn: string;
    honorAr: string;
    honorEn: string;
    unprovokedAr: string;
    unprovokedEn: string;
  }
): GameState {
  if (flags.brokePax) {
    return shiftUnderworldRep(state, COUNCIL_V2_CONFIG.paxMafiosaBreakInfamy, flags.paxAr, flags.paxEn);
  }
  if (flags.brokeGrace) {
    return shiftUnderworldRep(state, WARFARE_CONFIG.graceBreakInfamyPenalty, flags.graceAr, flags.graceEn);
  }
  if (flags.hasJustCause) {
    return shiftUnderworldRep(state, WARFARE_CONFIG.justifiedRetaliationHonor, flags.honorAr, flags.honorEn);
  }
  return shiftUnderworldRep(state, flags.unprovokedDelta, flags.unprovokedAr, flags.unprovokedEn);
}

/**
 * Eliminates a defeated/bankrupt/capitulated Commission Don cleanly into fallenSyndicates,
 * clears their active wars/grievances/listings/marketControl, and checks Last Don Standing victory!
 */
export function eliminateSyndicateDon(
  state: GameState,
  targetId: string,
  reasonAr: string,
  reasonEn: string,
  eliminatorId: string = 'player'
): GameState {
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const targetDon = world.dons[targetId];
  const targetRival = state.rivals.find((r) => r.id === targetId);
  if (!targetDon && !targetRival) return state;

  const isAiDonKiller = Boolean(world.dons[eliminatorId]);
  const isPlayerKill = eliminatorId !== 'bankruptcy' && !isAiDonKiller;

  const fallenEntry: FallenSyndicate = {
    id: targetId,
    nameAr: targetDon?.nameAr || targetRival?.nameAr || targetId,
    nameEn: targetDon?.nameEn || targetRival?.nameEn || targetId,
    archetype: targetDon?.archetype || targetRival?.archetype || 'smuggler',
    homeCityId: targetDon?.homeCityId || targetRival?.homeCityId || targetRival?.cityId || 'bronx',
    eliminatedDay: state.day,
    eliminatorId,
    reasonAr,
    reasonEn,
  };

  const nextDons: Record<string, SyndicateActor> = {};
  for (const [did, d] of Object.entries(world.dons)) {
    if (did === targetId) continue;
    nextDons[did] = d.sponsorId === targetId ? { ...d, sponsorId: null } : d;
  }
  const nextRisingCrews: Record<string, SyndicateActor> = {};
  for (const [cid, rc] of Object.entries(world.risingCrews || {})) {
    nextRisingCrews[cid] = rc.sponsorId === targetId ? { ...rc, sponsorId: null } : rc;
  }

  const nextRivals = state.rivals.filter((r) => r.id !== targetId);
  const nextListings = (state.wholesaleListings || []).filter((l) => l.sellerId !== targetId);

  const wf = normalizeWarfareState(state.warfare);
  const endedByElim = wf.activeWars.filter((w) => w.actorA === targetId || w.actorB === targetId);
  const archivedElim = endedByElim.map((w) => {
    const victorId = w.actorA === targetId ? w.actorB : w.actorA;
    return archiveResolvedWar(state, w, 'elimination', victorId);
  });
  const nextWarHistory = [...archivedElim, ...(wf.warHistory || [])].slice(0, 16);
  const nextWars = wf.activeWars.filter((w) => w.actorA !== targetId && w.actorB !== targetId);
  const nextGrievances = wf.grievances.filter(
    (g) => g.victimId !== targetId && g.againstId !== targetId
  );
  const nextUlt =
    wf.pendingUltimatum?.fromRivalId === targetId ||
    wf.pendingUltimatum?.demandVassalId === targetId
      ? null
      : wf.pendingUltimatum;
  const nextPeaceOff: RivalPeaceOffer | null =
    wf.pendingPeaceOffer?.fromRivalId === targetId ? null : wf.pendingPeaceOffer ?? null;
  const nextAlliances = (wf.bloodAlliances || []).filter(
    (a) => a.actorA !== targetId && a.actorB !== targetId
  );
  const nextCta: CallToArmsRequest | null =
    wf.pendingCallToArms &&
    (wf.pendingCallToArms.allyId === targetId || wf.pendingCallToArms.targetEnemyId === targetId)
      ? null
      : wf.pendingCallToArms ?? null;
  const nextCounterHit = { ...(wf.counterHitUntil || {}) };
  delete nextCounterHit[targetId];
  const nextIndemnities = (wf.indemnities || []).filter(
    (ind) => ind.payerId !== targetId && ind.receiverId !== targetId
  );
  const nextPacts = (wf.nonAggressionPacts || []).filter(
    (p) => p.actorA !== targetId && p.actorB !== targetId
  );
  const nextDonIntel = { ...(wf.donIntel || {}) };
  delete nextDonIntel[targetId];
  const nextDonRelations: Record<string, Record<string, number>> = {};
  for (const [k, row] of Object.entries(wf.donRelations || {})) {
    if (k === targetId || !row) continue;
    const cleanedRow: Record<string, number> = {};
    for (const [innerK, val] of Object.entries(row)) {
      if (innerK !== targetId) cleanedRow[innerK] = val;
    }
    nextDonRelations[k] = cleanedRow;
  }
  const nextTreaties = (wf.treaties || []).filter(
    (t) => t.actorA !== targetId && t.actorB !== targetId
  );
  const nextActivePlots = (wf.activePlots || []).filter(
    (pl) =>
      pl.initiatorId !== targetId &&
      pl.targetId !== targetId &&
      pl.secondaryTargetId !== targetId &&
      !(pl.coConspirators || []).includes(targetId)
  );
  const nextBloodVendettas = (wf.bloodVendettas || []).filter(
    (v) => v.actorA !== targetId && v.actorB !== targetId
  );
  const nextPendingVassalMutiny =
    wf.pendingVassalMutiny?.vassalId === targetId ? null : wf.pendingVassalMutiny ?? null;
  const nextIntelMatrix: NonNullable<CartelWarfareState['intelMatrix']> = {};
  for (const [obsId, targets] of Object.entries(wf.intelMatrix || {})) {
    if (obsId === targetId || !targets) continue;
    const cleanedTargets: typeof targets = {};
    for (const [tId, rec] of Object.entries(targets)) {
      if (tId !== targetId) cleanedTargets[tId] = rec;
    }
    nextIntelMatrix[obsId] = cleanedTargets;
  }
  const nextOathbreakerByActor = { ...(wf.oathbreakerByActor || {}) };
  delete nextOathbreakerByActor[targetId];
  const nextCapoSabotageUntil = { ...(wf.capoSabotageUntil || {}) };
  delete nextCapoSabotageUntil[targetId];

  let nextCouncil = {
    ...state.council,
    activeDecrees: (state.council.activeDecrees || []).filter(
      (dec) => dec.targetRivalId !== targetId && dec.issuedBy !== targetId
    ),
  };
  if (state.council.godfatherId === targetId) {
    // Only transfer chair to human eliminator if a human killed the Godfather or no AI Dons remain!
    const aiSuccessor =
      !isPlayerKill && eliminatorId !== 'bankruptcy' && nextDons[eliminatorId]
        ? nextDons[eliminatorId]
        : !isPlayerKill
        ? Object.values(nextDons).sort((a, b) => safeNonNeg(b.netWorth) - safeNonNeg(a.netWorth))[0]
        : undefined;
    if (aiSuccessor) {
      nextCouncil = {
        ...nextCouncil,
        godfatherId: aiSuccessor.id,
        godfatherNameAr: aiSuccessor.nameAr,
        godfatherNameEn: aiSuccessor.nameEn,
        lastElectionSummaryAr: `تولّى ${withDonTitleAr(aiSuccessor.nameAr)} رئاسة مجلس العرّاب بعد سقوط ${fallenEntry.nameAr}.`,
        lastElectionSummaryEn: `${withDonTitleEn(aiSuccessor.nameEn)} assumed the Commission Chair following the fall of ${fallenEntry.nameEn}.`,
      };
    } else {
      nextCouncil = {
        ...nextCouncil,
        godfatherId: isPlayerKill ? eliminatorId : 'player',
        godfatherNameAr: 'أنت (الزعيم)',
        godfatherNameEn: 'You (Boss)',
        lastElectionSummaryAr: `أنت (الزعيم) تترأس مجلس العرّاب حاليًا بعد سقوط ${fallenEntry.nameAr}.`,
        lastElectionSummaryEn: `You (Boss) currently chair the Commission following the fall of ${fallenEntry.nameEn}.`,
      };
    }
  }

  const purgedMarketControl = purgeActorFromMarketControl(state.marketControl, targetId);

  let next: GameState = {
    ...state,
    rivals: nextRivals,
    wholesaleListings: nextListings,
    marketControl: purgedMarketControl,
    council: nextCouncil,
    syndicateWorld: {
      ...world,
      dons: nextDons,
      risingCrews: nextRisingCrews,
      fallenSyndicates: [fallenEntry, ...world.fallenSyndicates].slice(
        0,
        WARFARE_CONSTANTS.fallenSyndicatesCap
      ),
    },
    warfare: {
      ...wf,
      activeWars: nextWars,
      grievances: nextGrievances,
      pendingUltimatum: nextUlt,
      pendingPeaceOffer: nextPeaceOff,
      bloodAlliances: nextAlliances,
      pendingCallToArms: nextCta,
      counterHitUntil: nextCounterHit,
      indemnities: nextIndemnities,
      nonAggressionPacts: nextPacts,
      donIntel: nextDonIntel,
      donRelations: nextDonRelations,
      treaties: nextTreaties,
      activePlots: nextActivePlots,
      bloodVendettas: nextBloodVendettas,
      pendingVassalMutiny: nextPendingVassalMutiny,
      intelMatrix: nextIntelMatrix,
      oathbreakerByActor: nextOathbreakerByActor,
      capoSabotageUntil: nextCapoSabotageUntil,
      eliminatedCount: safeNonNegInt(wf.eliminatedCount) + 1,
      playerEliminatedCount:
        safeNonNegInt(wf.playerEliminatedCount) + (isPlayerKill ? 1 : 0),
      warHistory: nextWarHistory,
    },
  };

  if (isPlayerKill) {
    next = appendWarLog(
      next,
      'success',
      `سقوط عائلة كبرى! قضيتَ على ${fallenEntry.nameAr} (${reasonAr}) وأخرجته من الخريطة نهائيًا!`,
      `SYNDICATE ELIMINATED! ${fallenEntry.nameEn} has fallen (${reasonEn}) and been wiped off the map!`
    );

    next = recordLedger(next, {
      category: 'empire',
      kind: 'syndicate_eliminated',
      cityId: fallenEntry.homeCityId,
      titleAr: `تصفية عائلة: ${fallenEntry.nameAr}`,
      titleEn: `Eliminated Syndicate: ${fallenEntry.nameEn}`,
      detailAr: reasonAr,
      detailEn: reasonEn,
      severity: 'positive',
    });
  } else {
    next = appendWarLog(
      next,
      'rival',
      `سقوط عائلة في حرب العائلات! خرج ${fallenEntry.nameAr} من الخريطة (${reasonAr}).`,
      `CARTEL ELIMINATION! ${fallenEntry.nameEn} has been wiped off the map (${reasonEn}).`
    );
  }

  const modeCfg = getModeConfig(next.gameMode);
  if (modeCfg.victoryRule === 'last_don_standing' && Object.keys(nextDons).length === 0) {
    next = {
      ...next,
      gameOver: true,
      victory: true,
      endReasonAr: `انتصار مطلق (الناجي الأخير)! قضيت على جميع العائلات المنافسة وأصبحت العرّاب الأوحد للعالم السفلي في اليوم ${next.day}.`,
      endReasonEn: `SUPREME DON VICTORY (Last Don Standing)! You eliminated every rival syndicate and conquered the entire underworld on Day ${next.day}.`,
    };
  }

  return next;
}

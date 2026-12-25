import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Crosshair,
  Crown,
  Eye,
  Factory,
  Flame,
  Gavel,
  Gift,
  Handshake,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Shuffle,
  Siren,
  Skull,
  Sparkles,
  Swords,
  TrendingUp,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { CITIES, CITY_MAP } from '../data/cities';
import { COMMODITIES, COMMODITY_MAP } from '../data/commodities';
import { normalizeGangState } from '../data/upgrades';
import {
  AssassinationMode,
  AutoVoteMode,
  CommodityCategory,
  CustomUltimatumPayload,
  ExpandedCouncilDecreeKind,
  ExpandedDecreePayload,
  FacilityRaidMode,
  GameState,
  GodfatherDecree,
  Lang,
  PeaceTreatyPayload,
  PlannedStrikePayload,
  PlannedStrikeType,
  SecretPlotKind,
  TreatyTier,
  UltimatumResponseChoice,
  WarStance,
} from '../engine/types';
import {
  COUNCIL_V2_CONFIG,
  getActiveCouncilDecrees,
  getCouncilLegitimacy,
} from '../engine/councilDecrees';
import { getModeConfig } from '../data/modes';
import { DON_MEMBERSHIP_REQUIREMENTS, SPONSORSHIP_CONFIG } from '../data/syndicates';
import { ASSET_BLUEPRINT_MAP } from '../data/assets';
import { WarDecisionModal, WarDecisionMode } from './WarDecisionModal';
import { WarTheaterPanel } from './WarTheaterPanel';
import { DiplomacyTreatiesBar } from './mafia/DiplomacyTreatiesBar';
import { ShadowPlotsPanel } from './mafia/ShadowPlotsPanel';
import { VassalMutinyBanner } from './mafia/VassalMutinyBanner';
import { getAvailableEnforcers } from '../engine/assets';
import { getActiveFirepower } from '../engine/combat';
import { getNetWorth } from '../engine/market';
import { safeNonNeg } from '../engine/mathGuards';
import {
  SYMMETRIC_POLITICS_CONFIG,
  WARFARE_CONSTANTS,
  areBloodAllies,
  canRaidFacilityLocally,
  getActorAllies,
  getBloodAlliancePreview,
  getCartelMoleCost,
  getCommonEnemies,
  getConvoyInterceptPreview,
  getDonEnemies,
  getDonIntelProfile,
  getDonReconCost,
  getFieldAssassinationPreview,
  getProxyStrikeCost,
  getJointWarPactCost,
  getPoliceLeakCost,
  getSendUltimatumPreview,
  getStrongholdStrikePreview,
  getTurfAmbushPreview,
  getUltimatumResponsePreview,
  getWarMomentumStatus,
  getWarReparationsAmount,
  getWarTruceCost,
  hasValidCasusBelli,
  isAtWar,
  isCommissionSanctioned,
  normalizeWarfareState,
} from '../engine/warfare';
import { INCITE_COUP_CONFIG, getEffectiveExpandedDecreeCost, getEffectiveGodfatherDecreeCost, getEstimatedMarketTaxDailyTribute, getInciteCoupCost } from '../engine/council';
import { hasBloodAllianceBetween, isRivalAutoSupportingPlayer } from '../engine/rivalSync';
import { getRivalSabotageCost } from '../engine/economy';
import { getEffectiveLobbyCost } from '../engine/reputation';
import {
  checkDonRequirements,
  getPoachVassalCost,
  getSponsorCrewCost,
  isCommissionGraceActive,
  normalizeSyndicateWorldState,
} from '../engine/syndicates';
import {
  UNDERWORLD_LADDER_HONOR,
  UNDERWORLD_LADDER_INFAMY,
  UNDERWORLD_REP_MAX,
  UNDERWORLD_WASH_CONFIG,
  EXTORT_TIER_RATES,
  getEffectiveFamilyExtortPayout,
  getFamilyExtortPreview,
  getFamilyAlignmentAffinity,
  getBloodStatementCost,
  getFamilyGiftCost,
  getPlayerUnderworldAlignment,
  getUnderworldTributeCost,
  normalizeUnderworldRepState,
} from '../engine/underworld';

interface Props {
  state: GameState;
  lang: Lang;
  myActorId?: string;
  isOnline?: boolean;
  onLobby: (rivalId: string) => void;
  onDecree: (decree: GodfatherDecree, targetRivalId?: string) => void;
  onExpandedDecree?: (kind: ExpandedCouncilDecreeKind, payload: ExpandedDecreePayload) => void;
  onSabotage?: (rivalId: string) => void;
  onSetAutoVoteMode?: (mode: AutoVoteMode) => void;
  onWashRep?: (direction: 'honor' | 'infamous') => void;
  onFamilyGift?: (rivalId: string) => void;
  onFamilyExtort?: (rivalId: string, tier?: 'light' | 'harsh' | 'humiliate') => void;
  onSponsorCrew?: (crewId: string) => void;
  onSetVassalTribute?: (targetId: string, rate: number) => void;
  onVotePetition?: (vote: 'approve' | 'reject') => void;
  onRaidFacility?: (targetRivalId: string, facilityId: string, mode: FacilityRaidMode) => void;
  onDemandCapitulation?: (targetRivalId: string) => void;
  onStrongholdEliminate?: (targetRivalId: string) => void;
  onNegotiateTruce?: (rivalId: string) => void;
  onRespondUltimatum?: (choice: UltimatumResponseChoice) => void;
  onSendUltimatum?: (targetRivalId: string) => void;
  onSpringTurfAmbush?: (targetRivalId: string) => void;
  onFieldAssassination?: (targetRivalId: string, mode?: AssassinationMode) => void;
  onInterceptConvoy?: (targetRivalId: string) => void;
  onDemandReparations?: (rivalId: string) => void;
  onPoachVassal?: (crewId: string) => void;
  onOrderProxyStrike?: (vassalId: string, targetDonId: string) => void;
  onRunDonRecon?: (targetRivalId: string) => void;
  onPlantCartelMole?: (targetRivalId: string) => void;
  onSendCustomUltimatum?: (payload: CustomUltimatumPayload) => void;
  onExecutePlannedStrike?: (payload: PlannedStrikePayload) => void;
  onSetWarStance?: (warId: string, stance: WarStance) => void;
  onExecutePeaceTreaty?: (payload: PeaceTreatyPayload) => void;
  onInciteCoup?: () => void;
  onAnonymousPoliceLeak?: (targetRivalId: string) => void;
  onProposeJointWarPact?: (allyDonId: string, targetDonId: string) => void;
  onRespondPeaceOffer?: (choice: 'accept' | 'reject') => void;
  onForgeBloodAlliance?: (targetDonId: string) => void;
  onBreakBloodAlliance?: (allyDonId: string) => void;
  onCallAllyToArms?: (allyDonId: string, targetEnemyId: string) => void;
  onRespondCallToArms?: (choice: 'accept' | 'decline') => void;
  onSignTreaty?: (targetDonId: string, tier: TreatyTier) => void;
  onBreakTreaty?: (targetDonId: string) => void;
  onPayBloodPenance?: () => void;
  onInitiatePlot?: (payload: {
    kind: SecretPlotKind;
    targetDonId: string;
    coConspiratorIds?: string[];
  }) => void;
  onExecutePlot?: (plotId: string) => void;
  onCancelPlot?: (plotId: string) => void;
  onManageCartelMole?: (targetDonId: string, action: 'cover_tracks' | 'extract') => void;
  onWeaponizeLawMole?: (targetDonId: string, agency: 'fbi' | 'customs_dea') => void;
  onResolveVassalMutiny?: (choice: 'appease' | 'crush' | 'release') => void;
  navIntent?: { seq: number; subView?: string; focusEntityId?: string };
}

type MafiaView = 'overview' | 'families' | 'shadow' | 'rising' | 'council';

export const CouncilTab: React.FC<Props> = React.memo(({
  state,
  lang,
  myActorId = 'player',
  isOnline = false,
  onLobby,
  onDecree,
  onExpandedDecree,
  onSabotage,
  onSetAutoVoteMode,
  onWashRep,
  onFamilyGift,
  onFamilyExtort,
  onSponsorCrew,
  onSetVassalTribute,
  onVotePetition,
  onRaidFacility,
  onDemandCapitulation,
  onStrongholdEliminate,
  onNegotiateTruce,
  onRespondUltimatum,
  onSendUltimatum,
  onSpringTurfAmbush,
  onFieldAssassination,
  onInterceptConvoy,
  onDemandReparations,
  onPoachVassal,
  onOrderProxyStrike,
  onRunDonRecon,
  onPlantCartelMole,
  onSendCustomUltimatum,
  onExecutePlannedStrike,
  onSetWarStance,
  onExecutePeaceTreaty,
  onInciteCoup,
  onAnonymousPoliceLeak,
  onProposeJointWarPact,
  onRespondPeaceOffer,
  onForgeBloodAlliance,
  onBreakBloodAlliance,
  onCallAllyToArms,
  onRespondCallToArms,
  onSignTreaty,
  onBreakTreaty,
  onPayBloodPenance,
  onInitiatePlot,
  onExecutePlot,
  onCancelPlot,
  onManageCartelMole,
  onWeaponizeLawMole,
  onResolveVassalMutiny,
  navIntent,
}) => {
  const isAr = lang === 'ar';
  const [view, setView] = useState<MafiaView>('overview');
  const [targetId, setTargetId] = useState(state.rivals[0]?.id || '');
  const effectiveTargetId = state.rivals.some((r) => r.id === targetId) ? targetId : (state.rivals[0]?.id || '');
  const [decreeCityId, setDecreeCityId] = useState(state.cityId || 'miami');
  const [decreeCommId, setDecreeCommId] = useState('cocaine');
  const [decreeCategory, setDecreeCategory] = useState<CommodityCategory>('stimulants');
  const [confirmWarKey, setConfirmWarKey] = useState<string | null>(null);
  const [extortTier, setExtortTier] = useState<'light' | 'harsh' | 'humiliate'>('harsh');
  const [proxyTargetMap, setProxyTargetMap] = useState<Record<string, string>>({});
  const [decisionModal, setDecisionModal] = useState<{
    mode: WarDecisionMode;
    targetRivalId: string;
    strikeType?: PlannedStrikeType;
    facilityId?: string;
  } | null>(null);
  const [highlightedEntityId, setHighlightedEntityId] = useState<string | null>(null);

  useEffect(() => {
    if (!navIntent) return;
    const validViews: MafiaView[] = ['overview', 'families', 'shadow', 'rising', 'council'];
    const targetSub = navIntent.subView as MafiaView | undefined;
    const timers: number[] = [];
    if (targetSub && validViews.includes(targetSub)) {
      timers.push(window.setTimeout(() => setView(targetSub), 0));
    }
    if (navIntent.focusEntityId) {
      const entityId = navIntent.focusEntityId;
      timers.push(
        window.setTimeout(() => {
          setHighlightedEntityId(entityId);
          if (typeof document !== 'undefined') {
            const el = document.querySelector(`[data-entity-id="${entityId}"]`);
            if (el && typeof el.scrollIntoView === 'function') {
              el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
          }
        }, 60)
      );
      timers.push(window.setTimeout(() => setHighlightedEntityId(null), 3800));
    }
    return () => {
      for (const id of timers) window.clearTimeout(id);
    };
  }, [navIntent]);

  useEffect(() => {
    if (!confirmWarKey) return;
    const t = setTimeout(() => setConfirmWarKey(null), 4000);
    return () => clearTimeout(t);
  }, [confirmWarKey]);

  const isGodfather = state.council.godfatherId === myActorId;
  const daysToElection = Math.max(0, state.council.nextElectionDay - state.day);
  const cooldownLeft = Math.max(0, state.council.decreeCooldownUntil - state.day);
  const totalCash = state.dirtyCash + state.cleanCash;
  const totalWithChecking = totalCash + state.bank.checking;
  const autoMode: AutoVoteMode = state.council.autoVoteMode || 'manual';

  const totalSeats = state.council.candidates?.length || 1 + state.rivals.length;
  const expectedVotes =
    1 +
    state.rivals.filter((r) =>
      isRivalAutoSupportingPlayer(state, r, { isOnline, actorId: myActorId })
    ).length;

  const uwState = normalizeUnderworldRepState(state.underworldRep);
  const uwAlign = getPlayerUnderworldAlignment(state);
  const scoreRatio = Math.min(1, Math.abs(uwState.score) / UNDERWORLD_REP_MAX);
  const halfBeamPct = scoreRatio * 50; // 0..50% extending outward from the exact 50% center fulcrum
  const markerLeftPct = Math.max(
    1.5,
    Math.min(98.5, 50 + (uwState.score / UNDERWORLD_REP_MAX) * 50)
  );
  const washCdLeft = Math.max(0, (uwState.washCooldownUntil ?? 1) - state.day);
  const familyCdLeft = Math.max(0, (uwState.familyActionCooldownUntil ?? 1) - state.day);
  const tributeCost = getUnderworldTributeCost(state);
  const bloodStatementCost = getBloodStatementCost(state);
  const enforcersCount = normalizeGangState(state.gang).enforcers;
  const freeEnforcersCount = getAvailableEnforcers(state);
  const activePlayerFp = getActiveFirepower(state);
  const layingLow = (state.heatOps?.layingLowDaysLeft ?? 0) > 0;
  const isBlocked = Boolean(
    state.gameOver || state.activeRaid || state.activeTrial || state.activeMafiaAmbush || state.spectatorMode || state.council?.electionPending
  );

  const tributeLockedReason = isBlocked
    ? isAr
      ? 'مغلق أثناء الأزمات'
      : 'Locked during crisis'
    : washCdLeft > 0
    ? isAr
      ? `انتظار ${washCdLeft} يوم`
      : `Cooldown ${washCdLeft}d`
    : totalWithChecking < tributeCost
    ? isAr
      ? `تحتاج $${tributeCost.toLocaleString('en-US')}`
      : `Requires $${tributeCost.toLocaleString('en-US')}`
    : '';

  const bloodLockedReason = isBlocked
    ? isAr
      ? 'مغلق أثناء الأزمات'
      : 'Locked during crisis'
    : layingLow
    ? isAr
      ? 'مغلق أثناء الاختفاء (Go Dark)'
      : 'Locked while Laying Low (Go Dark)'
    : washCdLeft > 0
    ? isAr
      ? `انتظار ${washCdLeft} يوم`
      : `Cooldown ${washCdLeft}d`
    : enforcersCount < UNDERWORLD_WASH_CONFIG.bloodStatementMinEnforcers
    ? isAr
      ? `يتطلب ${UNDERWORLD_WASH_CONFIG.bloodStatementMinEnforcers} مقاتلين على الأقل`
      : `Requires ${UNDERWORLD_WASH_CONFIG.bloodStatementMinEnforcers}+ Enforcers`
    : totalWithChecking < bloodStatementCost
    ? isAr
      ? `تحتاج $${bloodStatementCost.toLocaleString('en-US')}`
      : `Requires $${bloodStatementCost.toLocaleString('en-US')}`
    : '';

  const synWorld = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const risingCrewList = Object.values(synWorld.risingCrews);
  const pendingPetition = synWorld.pendingPetition;
  const modeCfg = getModeConfig(state.gameMode);
  const warfare = normalizeWarfareState(state.warfare);
  const raidCdLeft = Math.max(0, warfare.raidCooldownUntil - state.day);
  const proxyCdLeft = Math.max(0, (warfare.proxyStrikeCooldownUntil ?? 1) - state.day);
  const playerNetWorth = getNetWorth(state, myActorId);
  const sanctioned = isCommissionSanctioned(warfare, state.day);
  const councilLegit = getCouncilLegitimacy(state.council);
  const activeDecrees = getActiveCouncilDecrees(state.council, state.day);
  const atDecreeCap = activeDecrees.length >= COUNCIL_V2_CONFIG.maxActiveDecrees;
  const activeVassalCount = [
    ...Object.values(synWorld.dons),
    ...Object.values(synWorld.risingCrews),
  ].filter((a) => a.sponsorId === myActorId).length;
  const atVassalCap = activeVassalCount >= SPONSORSHIP_CONFIG.maxActiveVassals;

  const showFamilies = view === 'overview' || view === 'families';
  const showShadow = view === 'overview' || view === 'shadow';
  const showRising = view === 'overview' || view === 'rising';
  const showCouncil = view === 'overview' || view === 'council';

  // Display Infamy left-to-right from Tier 5 (-1300) inward to Tier 1 (-100)
  const infamyLeftToCenter = [...UNDERWORLD_LADDER_INFAMY].reverse();

  return (
    <div className="space-y-4 text-xs">
      {/* ================= HERO: LUXURY NOIR UNDERWORLD STANDING ================= */}
      <div className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-zinc-950 shadow-[0_12px_40px_rgba(0,0,0,0.55)]">
        {/* Dynamic Ambient Aura */}
        <div
          className={`pointer-events-none absolute inset-0 ${
            uwAlign.side === 'infamy'
              ? 'bg-[radial-gradient(ellipse_at_top_left,_rgba(225,29,72,0.16),_transparent_58%)]'
              : uwAlign.side === 'honor'
              ? 'bg-[radial-gradient(ellipse_at_top_right,_rgba(16,185,129,0.16),_transparent_58%)]'
              : 'bg-[radial-gradient(ellipse_at_top,_rgba(245,158,11,0.08),_transparent_55%)]'
          }`}
        />

        <div className="relative p-4 sm:p-5 space-y-4">
          {/* Top Title & Sub-View Bar */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div
                className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${
                  uwAlign.side === 'infamy'
                    ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                    : uwAlign.side === 'honor'
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-zinc-900 border-white/[0.1] text-amber-300'
                }`}
              >
                {uwAlign.side === 'infamy' ? (
                  <Skull className="w-5 h-5" />
                ) : uwAlign.side === 'honor' ? (
                  <ShieldCheck className="w-5 h-5" />
                ) : (
                  <Crown className="w-5 h-5" />
                )}
              </div>

              <div>
                <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-zinc-400">
                  {isAr ? 'السمعة والمكانة في عالم المافيا' : 'SYNDICATE // UNDERWORLD STANDING'}
                </div>
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  <h2
                    className={`font-black text-base ${
                      uwAlign.side === 'infamy'
                        ? 'text-rose-300'
                        : uwAlign.side === 'honor'
                        ? 'text-emerald-300'
                        : 'text-zinc-100'
                    }`}
                  >
                    {isAr ? uwAlign.nameAr : uwAlign.nameEn}
                  </h2>
                  <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-md bg-white/[0.05] border border-white/[0.08] text-zinc-200">
                    {uwState.score > 0 ? `+${uwState.score}` : uwState.score} UP
                  </span>
                  {uwAlign.level > 0 && (
                    <span
                      className={`text-[10px] font-mono font-black px-1.5 py-0.5 rounded border ${
                        uwAlign.side === 'infamy'
                          ? 'bg-rose-500/15 text-rose-300 border-rose-500/35'
                          : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                      }`}
                    >
                      {uwAlign.side === 'infamy' ? `INFAMY ${uwAlign.level}/5` : `HONOR ${uwAlign.level}/5`}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-zinc-400 mt-0.5">
                  {uwAlign.nextTierNameEn ? (
                    isAr ? (
                      <>
                        اللقب التالي:{' '}
                        <strong className="text-zinc-200">{uwAlign.nextTierNameAr}</strong> (متبقي{' '}
                        <span className="font-mono text-amber-300">{uwAlign.pointsToNext}</span> نقطة)
                      </>
                    ) : (
                      <>
                        Next Title:{' '}
                        <strong className="text-zinc-200">{uwAlign.nextTierNameEn}</strong> (
                        <span className="font-mono text-amber-300">{uwAlign.pointsToNext} UP</span> needed)
                      </>
                    )
                  ) : isAr ? (
                    'وصلت لذروة المسار الأعلى في العالم السفلي!'
                  ) : (
                    'Apex Underworld Legend achieved!'
                  )}
                </div>
              </div>
            </div>

            {/* Active Modifier Pills */}
            <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
              <div className="px-2.5 py-1.5 rounded-lg bg-zinc-900/90 border border-white/[0.07]">
                <span className="text-zinc-500">{isAr ? 'الوسطاء ' : 'Broker '}</span>
                <b
                  className={
                    uwAlign.brokerTaxDelta > 0
                      ? 'text-rose-400'
                      : uwAlign.brokerTaxDelta < 0
                      ? 'text-emerald-400'
                      : 'text-zinc-200'
                  }
                >
                  {uwAlign.brokerTaxDelta > 0
                    ? `+${Math.round(uwAlign.brokerTaxDelta * 100)}%`
                    : `${Math.round(uwAlign.brokerTaxDelta * 100)}%`}
                </b>
              </div>
              <div className="px-2.5 py-1.5 rounded-lg bg-zinc-900/90 border border-white/[0.07]">
                <span className="text-zinc-500">{isAr ? 'التهديد ' : 'Threat '}</span>
                <b
                  className={
                    uwAlign.threatBonus > 0
                      ? 'text-rose-300'
                      : uwAlign.threatBonus < 0
                      ? 'text-zinc-400'
                      : 'text-zinc-200'
                  }
                >
                  {uwAlign.threatBonus > 0
                    ? `+${Math.round(uwAlign.threatBonus * 100)}%`
                    : `${Math.round(uwAlign.threatBonus * 100)}%`}
                </b>
              </div>
              <div className="px-2.5 py-1.5 rounded-lg bg-zinc-900/90 border border-white/[0.07]">
                <span className="text-zinc-500">{isAr ? 'المجلس ' : 'Council '}</span>
                <b className="text-amber-300">{uwAlign.councilWeightMult.toFixed(2)}×</b>
              </div>
              {uwAlign.combatHireDiscount > 0 && (
                <div className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 border border-rose-500/35 text-rose-300 font-bold">
                  {isAr
                    ? `تجنيد -${Math.round(uwAlign.combatHireDiscount * 100)}%`
                    : `Hire -${Math.round(uwAlign.combatHireDiscount * 100)}%`}
                </div>
              )}
              {uwAlign.vipContractsUnlocked && (
                <div className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-bold">
                  VIP BULK
                </div>
              )}
            </div>
          </div>

          {/* Precision Center-Outward Bipolar Standing Gauge */}
          <div className="bg-black/45 border border-white/[0.06] rounded-xl p-3.5 space-y-3">
            {/* Axis Labels — U4-01 RTL Fix: dir="ltr" locks Infamy (-1,500) on left & Honor (+1,500) on right to match track below */}
            <div dir="ltr" className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider">
              <span className="text-rose-400 font-black flex items-center gap-1">
                <Skull className="w-3 h-3" />
                {isAr ? 'مسار الرهبة والدموية (-1,500)' : 'PATH OF INFAMY (-1,500)'}
              </span>
              <span className="text-zinc-500 font-bold">0</span>
              <span className="text-emerald-400 font-black flex items-center gap-1">
                {isAr ? 'مسار الشرف والمكانة (+1,500)' : 'PATH OF HONOR (+1,500)'}
                <ShieldCheck className="w-3 h-3" />
              </span>
            </div>

            {/* Precision Architectural Track (dir="ltr" so left is ALWAYS negative/Infamy & right is ALWAYS positive/Honor) */}
            <div dir="ltr" className="relative h-4 flex items-center">
              <div className="relative w-full h-2.5 rounded-full bg-zinc-900 border border-white/[0.08] overflow-hidden">
                {/* Directional Luminous Beam Radiating From Exact Center (50%) */}
                {uwState.score < 0 && (
                  <div
                    className="absolute inset-y-0 bg-gradient-to-l from-rose-600/80 via-rose-500 to-rose-400 shadow-[0_0_12px_rgba(244,63,94,0.65)] transition-all duration-300"
                    style={{
                      right: '50%',
                      width: `${halfBeamPct}%`,
                    }}
                  />
                )}
                {uwState.score > 0 && (
                  <div
                    className="absolute inset-y-0 bg-gradient-to-r from-emerald-600/80 via-emerald-400 to-amber-300 shadow-[0_0_12px_rgba(16,185,129,0.65)] transition-all duration-300"
                    style={{
                      left: '50%',
                      width: `${halfBeamPct}%`,
                    }}
                  />
                )}

                {/* 10 Etched Milestone Ticks */}
                {UNDERWORLD_LADDER_INFAMY.map((t) => (
                  <div
                    key={t.tier}
                    className="absolute inset-y-0 w-px bg-white/15"
                    style={{ left: `${50 - (t.threshold / UNDERWORLD_REP_MAX) * 50}%` }}
                  />
                ))}
                {UNDERWORLD_LADDER_HONOR.map((t) => (
                  <div
                    key={t.tier}
                    className="absolute inset-y-0 w-px bg-white/15"
                    style={{ left: `${50 + (t.threshold / UNDERWORLD_REP_MAX) * 50}%` }}
                  />
                ))}
              </div>

              {/* Center Fulcrum Diamond */}
              <div className="absolute left-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-zinc-700 border border-white/40 z-10" />

              {/* Active Score Indicator Needle */}
              <div
                className={`absolute -translate-x-1/2 w-3.5 h-3.5 rounded-full border-2 border-zinc-950 z-20 transition-all duration-300 shadow-lg ${
                  uwState.score < 0
                    ? 'bg-rose-400 shadow-[0_0_10px_rgba(244,63,94,0.9)]'
                    : uwState.score > 0
                    ? 'bg-emerald-300 shadow-[0_0_10px_rgba(52,211,153,0.9)]'
                    : 'bg-amber-300 shadow-[0_0_8px_rgba(251,191,36,0.8)]'
                }`}
                style={{ left: `${markerLeftPct}%` }}
              />
            </div>

            {/* Symmetric 5 vs 5 Escalating Title Ladder */}
            <div dir="ltr" className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
              {/* Left 5: Infamy Ladder (T5 -> T1) */}
              <div className="grid grid-cols-5 gap-1">
                {infamyLeftToCenter.map((t) => {
                  const reached = uwState.score <= -t.threshold;
                  const active = uwAlign.tier === t.tier;
                  return (
                    <div
                      key={t.tier}
                      title={`${isAr ? t.nameAr : t.nameEn} (-${t.threshold} UP)`}
                      className={`rounded-lg px-1 py-1.5 text-center border transition ${
                        active
                          ? 'bg-rose-500/20 border-rose-400/70 text-rose-200 shadow-[0_0_12px_rgba(244,63,94,0.2)]'
                          : reached
                          ? 'bg-rose-950/35 border-rose-500/25 text-rose-300/80'
                          : 'bg-zinc-900/50 border-white/[0.04] text-zinc-500'
                      }`}
                    >
                      <div className="text-[9px] font-bold truncate">
                        {isAr ? t.shortAr : t.shortEn}
                      </div>
                      <div className="text-[8px] font-mono opacity-75">-{t.threshold}</div>
                    </div>
                  );
                })}
              </div>

              {/* Right 5: Honor Ladder (T1 -> T5) */}
              <div className="grid grid-cols-5 gap-1">
                {UNDERWORLD_LADDER_HONOR.map((t) => {
                  const reached = uwState.score >= t.threshold;
                  const active = uwAlign.tier === t.tier;
                  return (
                    <div
                      key={t.tier}
                      title={`${isAr ? t.nameAr : t.nameEn} (+${t.threshold} UP)`}
                      className={`rounded-lg px-1 py-1.5 text-center border transition ${
                        active
                          ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200 shadow-[0_0_12px_rgba(16,185,129,0.2)]'
                          : reached
                          ? 'bg-emerald-950/35 border-emerald-500/25 text-emerald-300/80'
                          : 'bg-zinc-900/50 border-white/[0.04] text-zinc-500'
                      }`}
                    >
                      <div className="text-[9px] font-bold truncate">
                        {isAr ? t.shortAr : t.shortEn}
                      </div>
                      <div className="text-[8px] font-mono opacity-75">+{t.threshold}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* High-Craft Steering Action Cards (Explicit Lock Reasons, Zero Dead Blobs) */}
          {onWashRep && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={Boolean(tributeLockedReason)}
                onClick={() => onWashRep('honor')}
                className="group rounded-xl border border-emerald-500/35 bg-gradient-to-br from-emerald-950/45 to-zinc-950 hover:border-emerald-400/60 disabled:opacity-45 p-3 text-start cursor-pointer transition"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-black text-emerald-300 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 shrink-0" />
                    {isAr ? 'توزيعات الشرف والمجاملات' : 'Underworld Tribute'}
                  </span>
                  <span className="font-mono text-[11px] font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 rounded-md">
                    +{UNDERWORLD_WASH_CONFIG.tributeShift} UP
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 mt-1.5 text-[10px] font-mono">
                  <span className="text-zinc-400">
                    {tributeLockedReason ||
                      (isAr
                        ? `التكلفة: $${tributeCost.toLocaleString('en-US')} • +${UNDERWORLD_WASH_CONFIG.tributeRelationBoost} علاقات العائلات`
                        : `Cost: $${tributeCost.toLocaleString('en-US')} • +${UNDERWORLD_WASH_CONFIG.tributeRelationBoost} family relations`)}
                  </span>
                  <span className="text-zinc-500">CD {UNDERWORLD_WASH_CONFIG.washCooldownDays}d</span>
                </div>
              </button>

              <button
                type="button"
                disabled={Boolean(bloodLockedReason)}
                onClick={() => onWashRep('infamous')}
                className="group rounded-xl border border-rose-500/35 bg-gradient-to-br from-rose-950/45 to-zinc-950 hover:border-rose-400/60 disabled:opacity-45 p-3 text-start cursor-pointer transition"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-black text-rose-300 flex items-center gap-1.5">
                    <Skull className="w-4 h-4 shrink-0" />
                    {isAr ? 'استعراض قوة دموي' : 'Blood Statement'}
                  </span>
                  <span className="font-mono text-[11px] font-bold text-rose-300 bg-rose-500/15 border border-rose-500/30 px-2 py-0.5 rounded-md">
                    {UNDERWORLD_WASH_CONFIG.bloodStatementShift} UP
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 mt-1.5 text-[10px] font-mono">
                  <span className="text-zinc-400">
                    {bloodLockedReason ||
                      (isAr
                        ? `$${bloodStatementCost.toLocaleString('en-US')} • +${UNDERWORLD_WASH_CONFIG.bloodStatementLoyaltyGain} ولاء • +${UNDERWORLD_WASH_CONFIG.bloodStatementHeatGain}% Heat`
                        : `$${bloodStatementCost.toLocaleString('en-US')} • +${UNDERWORLD_WASH_CONFIG.bloodStatementLoyaltyGain} Loyalty • +${UNDERWORLD_WASH_CONFIG.bloodStatementHeatGain}% Heat`)}
                  </span>
                  <span className="text-zinc-500">CD {UNDERWORLD_WASH_CONFIG.washCooldownDays}d</span>
                </div>
              </button>
            </div>
          )}
        </div>

        {/* Segmented Mafia Section Switcher (5 Clean Panels — Odd Last Tab Spans Full Width on Mobile) */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 p-1.5 border-t border-white/[0.07] bg-zinc-900/60">
          {(
            [
              { id: 'overview', icon: Crown, ar: 'نظرة شاملة', en: 'Overview', badge: 0 },
              { id: 'families', icon: Users, ar: `الدونات والمعاهدات (${state.rivals.length})`, en: `Dons & Treaties (${state.rivals.length})`, badge: 0 },
              {
                id: 'shadow',
                icon: Skull,
                ar: `الظل والمؤامرات (${warfare.activePlots?.length ?? 0})`,
                en: `Shadow & Plots (${warfare.activePlots?.length ?? 0})`,
                badge: (warfare.activePlots || []).filter((p) => state.day >= p.readyDay).length,
              },
              {
                id: 'rising',
                icon: TrendingUp,
                ar: `التابعون (${risingCrewList.length})`,
                en: `Vassals (${risingCrewList.length})`,
                badge: (pendingPetition ? 1 : 0) + (warfare.pendingVassalMutiny ? 1 : 0),
              },
              { id: 'council', icon: Gavel, ar: 'مجلس العرّاب', en: 'Council', badge: 0 },
            ] as const
          ).map((tabOpt, idx, arr) => {
            const Icon = tabOpt.icon;
            const active = view === tabOpt.id;
            const isFullWidthLast = arr.length % 2 === 1 && idx === arr.length - 1;
            return (
              <button
                key={tabOpt.id}
                type="button"
                data-tour={`council-subtab-${tabOpt.id}`}
                onClick={() => setView(tabOpt.id)}
                className={`${isFullWidthLast ? 'col-span-2 sm:col-span-1 ' : ''}min-h-[42px] flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg font-bold text-[11px] cursor-pointer transition border ${
                  active
                    ? 'bg-zinc-900 text-amber-300 border-amber-400/70 shadow-sm'
                    : 'bg-zinc-950/45 text-zinc-300 border-white/[0.08] hover:text-zinc-100 hover:bg-zinc-900/60 hover:border-white/[0.15]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{isAr ? tabOpt.ar : tabOpt.en}</span>
                {tabOpt.badge > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-zinc-950 font-mono text-[9px] font-black animate-pulse">
                    !
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Mafia 4.0 Interactive Vassal Mutiny Crisis Banner */}
      <VassalMutinyBanner
        state={state}
        lang={lang}
        isBlocked={isBlocked}
        onResolveMutiny={onResolveVassalMutiny}
      />

      {/* Mafia 4.0 4-Tier Diplomatic Treaty Ladder (Tycoon & Domination) */}
      {showFamilies && (
        <DiplomacyTreatiesBar
          state={state}
          lang={lang}
          myActorId={myActorId}
          isBlocked={isBlocked}
          layingLow={layingLow}
          onSignTreaty={onSignTreaty}
          onBreakTreaty={onBreakTreaty}
          onPayBloodPenance={onPayBloodPenance}
        />
      )}

      {/* Mafia 4.0 Shadow Conspiracies, Cartel Moles & Law Mole Weaponization */}
      {showShadow && (
        <ShadowPlotsPanel
          state={state}
          lang={lang}
          myActorId={myActorId}
          isBlocked={isBlocked}
          layingLow={layingLow}
          onInitiatePlot={onInitiatePlot}
          onExecutePlot={onExecutePlot}
          onCancelPlot={onCancelPlot}
          onManageCartelMole={onManageCartelMole}
          onWeaponizeLawMole={onWeaponizeLawMole}
        />
      )}

      {/* ================= INTEGRATED FEATURE: GODFATHER COUNCIL ================= */}
      {showCouncil && (
        <>
          <div data-alert-focus="council-header" className="bg-amber-950/25 border border-amber-500/35 rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <h3 className="font-black text-sm text-amber-300 flex items-center gap-1.5">
                  <Crown className="w-4 h-4" />
                  {isAr
                    ? 'مجلس العرّاب (انتخابات كل 30 يوم)'
                    : 'Godfather Council (30d Senate Cycle)'}
                </h3>
                <p className="text-zinc-200">
                  {isAr ? 'العرّاب الحالي:' : 'Current Godfather:'}{' '}
                  <span className="font-bold text-amber-300">
                    {isAr ? state.council.godfatherNameAr : state.council.godfatherNameEn}
                  </span>
                </p>
                <p className="text-[11px] text-zinc-400">
                  {isAr ? state.council.lastElectionSummaryAr : state.council.lastElectionSummaryEn}
                </p>
              </div>

              <div className="w-full sm:w-auto grid grid-cols-2 sm:flex gap-2 sm:gap-3 font-mono">
                <div className="bg-zinc-950 border border-white/[0.07] rounded-xl px-3 py-2 text-center">
                  <div className="text-[10px] text-zinc-400">
                    {isAr ? 'الانتخابات بعد' : 'Next Election'}
                  </div>
                  <div className="text-sm font-black text-sky-300">
                    {daysToElection} {isAr ? 'يوم' : 'd'}
                  </div>
                </div>
                <div className="bg-zinc-950 border border-white/[0.07] rounded-xl px-3 py-2 text-center">
                  <div className="text-[10px] text-zinc-400">
                    {isAr ? 'أصوات مضمونة' : 'Secured Votes'}
                  </div>
                  <div className="text-sm font-black text-emerald-400">
                    {expectedVotes} / {totalSeats}
                  </div>
                </div>
                <div className="col-span-2 sm:col-span-1 bg-zinc-950 border border-white/[0.07] rounded-xl px-3 py-2 text-center">
                  <div className="text-[10px] text-zinc-400">
                    {isAr ? 'شرعية العرّاب' : 'Legitimacy'}
                  </div>
                  <div
                    className={`text-sm font-black ${
                      councilLegit <= 25
                        ? 'text-rose-400 animate-pulse'
                        : councilLegit <= 50
                        ? 'text-amber-300'
                        : 'text-emerald-400'
                    }`}
                  >
                    {councilLegit}%
                  </div>
                </div>
              </div>
            </div>

            {!isGodfather && onInciteCoup && !state.council.electionPending && (() => {
              const friendlyCount = state.rivals.filter(
                (rv) => rv.id !== state.council.godfatherId && (rv.bribedForElection || rv.relation >= 25)
              ).length;
              const eligibleSupport =
                councilLegit <= INCITE_COUP_CONFIG.maxLegitimacyToIncite ||
                friendlyCount >= INCITE_COUP_CONFIG.minFriendlySupport;
              const coupCost = getInciteCoupCost(state);
              const canIncite =
                !isBlocked &&
                !layingLow &&
                eligibleSupport &&
                totalWithChecking >= coupCost;
              return (
                <div className="pt-2 border-t border-amber-500/20 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-amber-200/85">
                    {isAr
                      ? `عزل العرّاب الـ AI: خفض الشرعية -${INCITE_COUP_CONFIG.legitimacyDrop}% (انتخابات طارئة عند ≤${COUNCIL_V2_CONFIG.coupLegitimacyThreshold}%)`
                      : `Oust AI Godfather: Drop Legitimacy -${INCITE_COUP_CONFIG.legitimacyDrop}% (Snap Election at ≤${COUNCIL_V2_CONFIG.coupLegitimacyThreshold}%)`}
                  </span>
                  <button
                    type="button"
                    data-council-incite-coup="true"
                    disabled={!canIncite}
                    title={
                      !eligibleSupport
                        ? isAr
                          ? `يتطلب شرعية ≤${INCITE_COUP_CONFIG.maxLegitimacyToIncite}% أو ${INCITE_COUP_CONFIG.minFriendlySupport}+ دونات مؤيدين (لديك ${friendlyCount})`
                          : `Requires Legitimacy ≤${INCITE_COUP_CONFIG.maxLegitimacyToIncite}% or ${INCITE_COUP_CONFIG.minFriendlySupport}+ friendly/lobbied Dons (${friendlyCount})`
                        : undefined
                    }
                    onClick={onInciteCoup}
                    className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-rose-600/25 hover:bg-rose-600/40 disabled:opacity-35 text-rose-200 border border-rose-500/45 font-mono font-bold text-[11px] cursor-pointer transition"
                  >
                    <Gavel className="w-3.5 h-3.5" />
                    <span>
                      {isAr
                        ? `تحريض على انقلاب ($${Math.round(coupCost / 1000)}K)`
                        : `Incite Coup ($${Math.round(coupCost / 1000)}K)`}
                    </span>
                  </button>
                </div>
              );
            })()}

            {activeDecrees.length > 0 && (
              <div className="pt-2.5 border-t border-amber-500/20 space-y-1.5">
                <div className="text-[10px] font-mono font-bold text-amber-300 uppercase">
                  {isAr
                    ? `المراسيم النشطة (${activeDecrees.length}/${COUNCIL_V2_CONFIG.maxActiveDecrees})`
                    : `Active Commission Decrees (${activeDecrees.length}/${COUNCIL_V2_CONFIG.maxActiveDecrees})`}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {activeDecrees.map((ad) => (
                    <span
                      key={ad.id}
                      className="text-[10px] font-mono bg-amber-500/15 border border-amber-500/40 text-amber-100 px-2 py-1 rounded-lg"
                    >
                      ⚖ {isAr ? ad.titleAr : ad.titleEn} ({Math.max(1, ad.expiresDay - state.day + 1)}d)
                    </span>
                  ))}
                </div>
              </div>
            )}

            {onSetAutoVoteMode && (
              <div
                data-tour="council-autovote"
                className="pt-2.5 border-t border-amber-500/20 flex flex-wrap items-center justify-between gap-2"
              >
                <span className="text-[11px] text-zinc-300 font-semibold">
                  {isAr
                    ? 'وضع التصويت التلقائي (AFK-Safe):'
                    : 'Auto-Vote Preference (AFK-Safe):'}
                </span>
                <div className="w-full sm:w-auto grid grid-cols-3 sm:flex sm:flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'manual', icon: Clock, ar: 'يدوي (10ث)', en: 'Manual (10s)' },
                      { id: 'self', icon: UserCheck, ar: 'تلقائي: لنفسي', en: 'Auto: Myself' },
                      { id: 'random', icon: Shuffle, ar: 'تلقائي: عشوائي', en: 'Auto: Random' },
                    ] as const
                  ).map((opt) => {
                    const Icon = opt.icon;
                    return (
                      <button
                        key={opt.id}
                        onClick={() => onSetAutoVoteMode(opt.id)}
                        className={`min-h-[36px] sm:min-h-0 flex items-center justify-center gap-1 px-2.5 py-1.5 sm:py-1 rounded-lg border font-bold cursor-pointer transition text-[10px] sm:text-xs ${
                          autoMode === opt.id
                            ? 'bg-amber-500 text-zinc-950 border-amber-300'
                            : 'bg-zinc-950 text-zinc-300 border-zinc-700 hover:bg-zinc-800'
                        }`}
                      >
                        <Icon className="w-3 h-3" />
                        <span>{isAr ? opt.ar : opt.en}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Godfather Decrees */}
          <div className="bg-zinc-950/90 border border-white/[0.08] rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-sm text-emerald-400 flex items-center gap-1.5">
                <Gavel className="w-4 h-4" />
                {isAr ? 'مراسيم العرّاب (Godfather Decrees)' : 'Godfather Decrees'}
              </h3>
              {isGodfather ? (
                <span className="text-[11px] font-mono text-amber-300">
                  {cooldownLeft > 0
                    ? isAr
                      ? `فترة انتظار: ${cooldownLeft} يوم`
                      : `Cooldown: ${cooldownLeft}d`
                    : isAr
                    ? 'جاهز للإصدار'
                    : 'Ready to Issue'}
                </span>
              ) : (
                <span className="text-[11px] text-zinc-500">
                  {isAr ? 'فُز بانتخابات العرّاب أولاً' : 'Win the Election to unlock'}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                disabled={isBlocked || !isGodfather || cooldownLeft > 0}
                onClick={() => onDecree('market_tax')}
                className="bg-zinc-900/70 hover:bg-zinc-900 disabled:opacity-35 border border-white/[0.07] rounded-xl p-3 text-start cursor-pointer transition space-y-1"
              >
                <div className="font-bold text-emerald-400">
                  {isAr ? '1. ضريبة السوق (إتاوة 5 أيام)' : '1. Market Tax (5d Tribute)'}
                </div>
                <div className="text-[11px] text-zinc-400">
                  {(() => {
                    const estTax = getEstimatedMarketTaxDailyTribute(state);
                    return isAr
                      ? `إتاوة يومية مرنة من المنافسين (~$${estTax.toLocaleString('en-US')}/يوم) • مجاني • -15 علاقات`
                      : `Elastic daily tribute from rivals (~$${estTax.toLocaleString('en-US')}/d) • Free • -15 Council relations`;
                  })()}
                </div>
              </button>

              <button
                disabled={
                  isBlocked ||
                  !isGodfather ||
                  cooldownLeft > 0 ||
                  totalWithChecking < getEffectiveGodfatherDecreeCost(state, 'bribe_precinct', myActorId)
                }
                onClick={() => onDecree('bribe_precinct')}
                className="bg-zinc-900/70 hover:bg-zinc-900 disabled:opacity-35 border border-white/[0.07] rounded-xl p-3 text-start cursor-pointer transition space-y-1"
              >
                <div className="font-bold text-sky-400">
                  {isAr
                    ? `2. رشوة قطاع الشرطة ($${getEffectiveGodfatherDecreeCost(state, 'bribe_precinct', myActorId).toLocaleString('en-US')})`
                    : `2. Bribe Precinct ($${getEffectiveGodfatherDecreeCost(state, 'bribe_precinct', myActorId).toLocaleString('en-US')})`}
                </div>
                <div className="text-[11px] text-zinc-400">
                  {isAr
                    ? 'خفض فوري للحرارة -25% Heat عبر نفوذك كعرّاب'
                    : 'Instant -25% tactical Heat drop using Godfather pull'}
                </div>
              </button>

              <button
                disabled={isBlocked || !isGodfather || cooldownLeft > 0}
                onClick={() => onDecree('martial_law')}
                className="bg-zinc-900/70 hover:bg-zinc-900 disabled:opacity-35 border border-white/[0.07] rounded-xl p-3 text-start cursor-pointer transition space-y-1"
              >
                <div className="font-bold text-amber-400 flex items-center gap-1">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  {isAr ? '3. الأحكام العرفية (+5 أيام)' : '3. Martial Law (+5d Election Delay)'}
                </div>
                <div className="text-[11px] text-zinc-400">
                  {isAr
                    ? 'يؤجّل الانتخابات +5 أيام • +20% Heat • -25 علاقة • انتظار 7 أيام'
                    : 'Delays next election +5d • +20% Heat • -25 relations • 7d CD'}
                </div>
              </button>

              <div className="bg-zinc-900/70 border border-white/[0.07] rounded-xl p-3 space-y-2 min-w-0 overflow-hidden">
                <div className="font-bold text-rose-400 flex items-center gap-1">
                  <Siren className="w-3.5 h-3.5" />
                  {isAr
                    ? `4. بلاغ FBI ضد منافس ($${getEffectiveGodfatherDecreeCost(state, 'fbi_tipoff', myActorId, effectiveTargetId).toLocaleString('en-US')})`
                    : `4. FBI Tip-Off Strike ($${getEffectiveGodfatherDecreeCost(state, 'fbi_tipoff', myActorId, effectiveTargetId).toLocaleString('en-US')})`}
                </div>
                <div className="flex flex-col sm:flex-row gap-1.5 min-w-0">
                  <select
                    value={effectiveTargetId}
                    onChange={(e) => setTargetId(e.target.value)}
                    className="w-full sm:flex-1 min-w-0 min-h-[40px] sm:min-h-[32px] bg-zinc-950 border border-zinc-700 rounded-lg px-2.5 py-1 text-zinc-100 text-base sm:text-xs"
                  >
                    {state.rivals.map((r) => (
                      <option key={r.id} value={r.id}>
                        {isAr ? r.nameAr : r.nameEn}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={
                      isBlocked ||
                      !isGodfather ||
                      cooldownLeft > 0 ||
                      totalWithChecking < getEffectiveGodfatherDecreeCost(state, 'fbi_tipoff', myActorId, effectiveTargetId) ||
                      !effectiveTargetId ||
                      hasBloodAllianceBetween(warfare, myActorId, effectiveTargetId)
                    }
                    onClick={() => onDecree('fbi_tipoff', effectiveTargetId)}
                    className="w-full sm:w-auto shrink-0 min-h-[40px] sm:min-h-[32px] bg-rose-600 hover:bg-rose-500 disabled:opacity-35 text-white px-3 py-1 rounded-lg font-bold cursor-pointer"
                  >
                    {isAr ? 'اضرب' : 'Strike'}
                  </button>
                </div>
              </div>
            </div>

            {/* Phase 5: Godfather Council 2.0 Strategic Market & War Decrees */}
            {onExpandedDecree && (
              <div data-tour="council-v2-decrees" className="pt-3 border-t border-white/[0.08] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-black text-xs text-amber-300 flex items-center gap-1.5">
                    <Crown className="w-3.5 h-3.5" />
                    {isAr
                      ? 'مراسيم السوق والسياسة العليا (Council 2.0)'
                      : 'Strategic Market & Law Decrees (Council 2.0)'}
                  </div>
                  <span className="text-[10px] font-mono text-zinc-400">
                    {isAr
                      ? `حد أقصى مرسومان نشطان (${activeDecrees.length}/${COUNCIL_V2_CONFIG.maxActiveDecrees})`
                      : `Max ${COUNCIL_V2_CONFIG.maxActiveDecrees} concurrent (${activeDecrees.length}/${COUNCIL_V2_CONFIG.maxActiveDecrees})`}
                  </span>
                </div>

                {(() => {
                  const embargoCost = getEffectiveExpandedDecreeCost(state, 'market_embargo', myActorId);
                  const floorCost = getEffectiveExpandedDecreeCost(state, 'price_floor', myActorId);
                  const quotaCost = getEffectiveExpandedDecreeCost(state, 'precursor_quota', myActorId);
                  const corridorCost = getEffectiveExpandedDecreeCost(state, 'customs_corridor', myActorId);
                  const paxCost = getEffectiveExpandedDecreeCost(state, 'pax_mafiosa', myActorId);
                  const sanctionCost = getEffectiveExpandedDecreeCost(state, 'council_sanction', myActorId);
                  return (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {/* 5. Market Embargo */}
                  <div className="bg-zinc-900/70 border border-white/[0.07] rounded-xl p-3 space-y-2 min-w-0 overflow-hidden">
                    <div className="font-bold text-amber-300 text-xs">
                      {isAr ? `5. حظر سوق (Embargo • $${embargoCost.toLocaleString('en-US')})` : `5. Market Embargo ($${embargoCost.toLocaleString('en-US')})`}
                    </div>
                    <div className="text-[10px] text-zinc-400">
                      {isAr ? '-55% معروض منافس • +22% سعر • +20 عطش (6 أيام • -12 شرعية)' : '-55% stock • +22% price • +20 Thirst (6d • -12 Legitimacy)'}
                    </div>
                    <div className="space-y-1.5 min-w-0">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 min-w-0">
                        <select
                          value={decreeCityId}
                          onChange={(e) => setDecreeCityId(e.target.value)}
                          className="w-full min-w-0 min-h-[40px] sm:min-h-[32px] bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-1 text-zinc-100 text-base sm:text-xs"
                        >
                          {CITIES.map((c) => (
                            <option key={c.id} value={c.id}>
                              {isAr ? c.nameAr : c.nameEn}
                            </option>
                          ))}
                        </select>
                        <select
                          value={decreeCommId}
                          onChange={(e) => setDecreeCommId(e.target.value)}
                          className="w-full min-w-0 min-h-[40px] sm:min-h-[32px] bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-1 text-zinc-100 text-base sm:text-xs"
                        >
                          {COMMODITIES.map((c) => (
                            <option key={c.id} value={c.id}>
                              {isAr ? c.nameAr : c.nameEn}
                            </option>
                          ))}
                        </select>
                      </div>
                      <button
                        type="button"
                        disabled={isBlocked || !isGodfather || cooldownLeft > 0 || atDecreeCap || totalWithChecking < embargoCost}
                        onClick={() =>
                          onExpandedDecree('market_embargo', {
                            cityId: decreeCityId,
                            commodityId: decreeCommId,
                          })
                        }
                        className="w-full min-h-[40px] sm:min-h-[32px] bg-amber-600 hover:bg-amber-500 disabled:opacity-35 text-white px-3 py-1 rounded-lg font-bold text-xs cursor-pointer"
                      >
                        {isAr ? 'حظر' : 'Enact'}
                      </button>
                    </div>
                  </div>

                  {/* 6. Cartel Price Floor */}
                  <div className="bg-zinc-900/70 border border-white/[0.07] rounded-xl p-3 space-y-2 min-w-0 overflow-hidden">
                    <div className="font-bold text-emerald-300 text-xs">
                      {isAr ? `6. تثبيت سعر الفئة ($${floorCost.toLocaleString('en-US')})` : `6. Cartel Price Floor ($${floorCost.toLocaleString('en-US')})`}
                    </div>
                    <div className="text-[10px] text-zinc-400">
                      {isAr ? '+15% سعر في الفاخرة والمواني لمدة 6 أيام (+6 شرعية)' : '+15% price in Luxury/Hubs for 6d (+6 Legitimacy)'}
                    </div>
                    <div className="flex flex-col sm:flex-row gap-1.5 min-w-0">
                      <select
                        value={decreeCategory}
                        onChange={(e) => setDecreeCategory(e.target.value as CommodityCategory)}
                        className="w-full sm:flex-1 min-w-0 min-h-[40px] sm:min-h-[32px] bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-1 text-zinc-100 text-base sm:text-xs"
                      >
                        <option value="cannabis">{isAr ? 'القنب' : 'Cannabis'}</option>
                        <option value="pharma">{isAr ? 'الأدوية' : 'Pharma'}</option>
                        <option value="hallucinogens">{isAr ? 'المهلوسات' : 'Hallucinogens'}</option>
                        <option value="stimulants">{isAr ? 'المنشطات' : 'Stimulants'}</option>
                        <option value="depressants">{isAr ? 'المهدئات والأفيونيات' : 'Depressants'}</option>
                      </select>
                      <button
                        type="button"
                        disabled={isBlocked || !isGodfather || cooldownLeft > 0 || atDecreeCap || totalWithChecking < floorCost}
                        onClick={() => onExpandedDecree('price_floor', { category: decreeCategory })}
                        className="w-full sm:w-auto shrink-0 min-h-[40px] sm:min-h-[32px] bg-emerald-600 hover:bg-emerald-500 disabled:opacity-35 text-white px-3 py-1 rounded-lg font-bold text-xs cursor-pointer"
                      >
                        {isAr ? 'تثبيت' : 'Enact'}
                      </button>
                    </div>
                  </div>

                  {/* 7. Precursor Quota Redirect */}
                  <button
                    type="button"
                    disabled={isBlocked || !isGodfather || cooldownLeft > 0 || atDecreeCap || totalWithChecking < quotaCost}
                    onClick={() => onExpandedDecree('precursor_quota', {})}
                    className="bg-zinc-900/70 hover:bg-zinc-900 disabled:opacity-35 border border-white/[0.07] rounded-xl p-3 text-start cursor-pointer transition space-y-1"
                  >
                    <div className="font-bold text-purple-300 text-xs">
                      {isAr ? `7. توجيه حصص السلائف ($${quotaCost.toLocaleString('en-US')})` : `7. Precursor Quota Redirect ($${quotaCost.toLocaleString('en-US')})`}
                    </div>
                    <div className="text-[10px] text-zinc-400">
                      {isAr
                        ? '-25% سعر براميل السلائف و-15% خامات معامل الكيمياء (7 أيام • -10 شرعية)'
                        : '-25% precursor drum cost & -15% chem lab inputs (7d • -10 Legitimacy)'}
                    </div>
                  </button>

                  {/* 8. Syndicate Customs Corridor */}
                  <div className="bg-zinc-900/70 border border-white/[0.07] rounded-xl p-3 space-y-2 min-w-0 overflow-hidden">
                    <div className="font-bold text-sky-300 text-xs">
                      {isAr ? `8. فتح ممر جمركي ($${corridorCost.toLocaleString('en-US')})` : `8. Customs Corridor ($${corridorCost.toLocaleString('en-US')})`}
                    </div>
                    <div className="text-[10px] text-zinc-400">
                      {isAr ? '-30% خطر جمارك و-20% رشوة لمدة 5 أيام (+8 شرعية)' : '-30% customs risk & -20% bribe for 5d (+8 Legitimacy)'}
                    </div>
                    <div className="flex flex-col sm:flex-row gap-1.5 min-w-0">
                      <select
                        value={decreeCityId}
                        onChange={(e) => setDecreeCityId(e.target.value)}
                        className="w-full sm:flex-1 min-w-0 min-h-[40px] sm:min-h-[32px] bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-1 text-zinc-100 text-base sm:text-xs"
                      >
                        {CITIES.map((c) => (
                          <option key={c.id} value={c.id}>
                            {isAr ? c.nameAr : c.nameEn}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={isBlocked || !isGodfather || cooldownLeft > 0 || atDecreeCap || totalWithChecking < corridorCost}
                        onClick={() => onExpandedDecree('customs_corridor', { cityId: decreeCityId })}
                        className="w-full sm:w-auto shrink-0 min-h-[40px] sm:min-h-[32px] bg-sky-600 hover:bg-sky-500 disabled:opacity-35 text-white px-3 py-1 rounded-lg font-bold text-xs cursor-pointer"
                      >
                        {isAr ? 'فتح' : 'Open'}
                      </button>
                    </div>
                  </div>

                  {/* 9 & 10: War Decrees (Active in Cartel War / Domination Mode) */}
                  {modeCfg.councilWarDecrees && (
                    <>
                      <button
                        type="button"
                        disabled={isBlocked || !isGodfather || cooldownLeft > 0 || atDecreeCap || totalWithChecking < paxCost}
                        onClick={() => onExpandedDecree('pax_mafiosa', {})}
                        className="bg-emerald-950/35 hover:bg-emerald-950/55 disabled:opacity-35 border border-emerald-500/35 rounded-xl p-3 text-start cursor-pointer transition space-y-1"
                      >
                        <div className="font-bold text-emerald-300 text-xs">
                          {isAr ? `9. هدنة المجلس العليا — Pax Mafiosa ($${paxCost.toLocaleString('en-US')})` : `9. Pax Mafiosa Ceasefire ($${paxCost.toLocaleString('en-US')})`}
                        </div>
                        <div className="text-[10px] text-zinc-300">
                          {isAr
                            ? 'توقف كل الحروب 10 أيام • +12 شرعية • +55 شرف • كسرها يخصم -300 رهبة!'
                            : 'Halts all Blood Feuds 10d • +12 Legitimacy • +55 Honor • Breaking costs -300 Infamy!'}
                        </div>
                      </button>

                      <div className="bg-rose-950/30 border border-rose-500/35 rounded-xl p-3 space-y-2 min-w-0 overflow-hidden">
                        <div className="font-bold text-rose-300 text-xs">
                          {isAr ? `10. عقوبة مجلس ورفع حماية ($${sanctionCost.toLocaleString('en-US')})` : `10. Commission Sanction ($${sanctionCost.toLocaleString('en-US')})`}
                        </div>
                        <div className="text-[10px] text-zinc-300">
                          {isAr ? 'تمسح عروضه وتمنحك Casus Belli شريف 10 أيام (-18 شرعية)' : 'Wipes listings & grants 10d Casus Belli (-18 Legitimacy)'}
                        </div>
                        <div className="flex flex-col sm:flex-row gap-1.5 min-w-0">
                          <select
                            value={effectiveTargetId}
                            onChange={(e) => setTargetId(e.target.value)}
                            className="w-full sm:flex-1 min-w-0 min-h-[40px] sm:min-h-[32px] bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-1 text-zinc-100 text-base sm:text-xs"
                          >
                            {state.rivals.map((r) => (
                              <option key={r.id} value={r.id}>
                                {isAr ? r.nameAr : r.nameEn}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={isBlocked || !isGodfather || cooldownLeft > 0 || atDecreeCap || totalWithChecking < sanctionCost || !effectiveTargetId || hasBloodAllianceBetween(warfare, myActorId, effectiveTargetId)}
                            onClick={() => onExpandedDecree('council_sanction', { targetRivalId: effectiveTargetId })}
                            className="w-full sm:w-auto shrink-0 min-h-[40px] sm:min-h-[32px] bg-rose-600 hover:bg-rose-500 disabled:opacity-35 text-white px-3 py-1 rounded-lg font-bold text-xs cursor-pointer"
                          >
                            {isAr ? 'معاقبة' : 'Sanction'}
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
                  );
                })()}
              </div>
            )}
          </div>
        </>
      )}

      {/* ================= CARTEL WARFARE: PENDING ULTIMATUM & SANCTION BANNER ================= */}
      {showFamilies && modeCfg.allowKineticWarfare && (warfare.pendingUltimatum || sanctioned) && (
        <div className="space-y-2.5">
          {warfare.pendingUltimatum && (
            <div data-alert-focus="council-ultimatum" className="rounded-2xl border border-rose-500/60 bg-rose-950/35 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-black text-rose-200 text-xs flex items-center gap-1.5">
                    <Swords className="w-4 h-4 text-rose-400" />
                    {isAr
                      ? `إنذار حرب من ${warfare.pendingUltimatum.fromNameAr} (المهلة: اليوم ${warfare.pendingUltimatum.deadlineDay})`
                      : `WAR ULTIMATUM from ${warfare.pendingUltimatum.fromNameEn} (Deadline: Day ${warfare.pendingUltimatum.deadlineDay})`}
                  </div>
                  <p className="text-[11px] text-rose-100/80 mt-0.5">
                    {isAr ? warfare.pendingUltimatum.reasonAr : warfare.pendingUltimatum.reasonEn}
                  </p>
                </div>
                {onRespondUltimatum && (() => {
                  const ultPrev = getUltimatumResponsePreview(state, myActorId);
                  return (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isBlocked || !(ultPrev ? ultPrev.canAffordAccept : totalWithChecking >= warfare.pendingUltimatum!.demandCash)}
                        onClick={() => onRespondUltimatum('pay')}
                        className="min-h-[34px] px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-35 text-zinc-950 font-black text-[11px] cursor-pointer"
                      >
                        {warfare.pendingUltimatum!.demandCash > 0
                          ? isAr
                            ? `قبول ($${warfare.pendingUltimatum!.demandCash.toLocaleString('en-US')} • 12ي سلام)`
                            : `Settle ($${warfare.pendingUltimatum!.demandCash.toLocaleString('en-US')} • 12d NAP)`
                          : isAr
                          ? 'قبول المطلب (12ي سلام)'
                          : 'Accept (12d NAP)'}
                      </button>
                      {ultPrev && (
                        <button
                          type="button"
                          disabled={isBlocked || !ultPrev.canAffordCounter}
                          onClick={() => onRespondUltimatum('counter_offer')}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg bg-sky-600/30 hover:bg-sky-600/45 disabled:opacity-35 text-sky-100 border border-sky-400/50 font-bold text-[11px] cursor-pointer"
                        >
                          {isAr
                            ? `عرض مضاد $${Math.round(ultPrev.counterOfferCash / 1000)}K (${ultPrev.counterAcceptChancePct}%)`
                            : `Counter $${Math.round(ultPrev.counterOfferCash / 1000)}K (${ultPrev.counterAcceptChancePct}%)`}
                        </button>
                      )}
                      {ultPrev && (
                        <button
                          type="button"
                          disabled={isBlocked}
                          onClick={() => onRespondUltimatum('call_bluff')}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg bg-emerald-600/30 hover:bg-emerald-600/45 disabled:opacity-35 text-emerald-100 border border-emerald-400/50 font-bold text-[11px] cursor-pointer"
                        >
                          {isAr
                            ? `كشف الخدعة (${ultPrev.bluffBackdownChancePct}%)`
                            : `Call Bluff (${ultPrev.bluffBackdownChancePct}%)`}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isBlocked}
                        onClick={() => onRespondUltimatum('defy')}
                        className="min-h-[34px] px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-35 text-white font-bold text-[11px] cursor-pointer"
                      >
                        {isAr ? 'حرب (+Casus Belli)' : 'Defy (War)'}
                      </button>
                    </div>
                  );
                })()}
              </div>
            </div>
          )}
          {sanctioned && (
            <div className="rounded-xl border border-rose-500/45 bg-rose-950/25 px-3.5 py-2 text-[11px] text-rose-200 font-semibold">
              {isAr
                ? `عقوبة مجلس نشطة حتى اليوم ${warfare.sanctionedUntilDay} بسبب خرق حصانة الوافد الجديد!`
                : `Active Commission Sanction until Day ${warfare.sanctionedUntilDay} for violating Blood Law Grace!`}
            </div>
          )}
        </div>
      )}

      {/* ================= LIVE WAR THEATER 2.0 ================= */}
      {showFamilies && modeCfg.allowKineticWarfare && (
        <WarTheaterPanel
          state={state}
          lang={lang}
          myActorId={myActorId}
          mode="player"
          isBlocked={isBlocked}
          totalWithChecking={totalWithChecking}
          onNegotiateTruce={onNegotiateTruce}
          onDemandReparations={onDemandReparations}
          onSetWarStance={onSetWarStance}
          onRespondPeaceOffer={onRespondPeaceOffer}
          onRespondCallToArms={onRespondCallToArms}
          onOpenPeaceTreaty={
            onExecutePeaceTreaty
              ? (donId) => setDecisionModal({ mode: 'treaty', targetRivalId: donId })
              : undefined
          }
          onFocusDon={(donId) => {
            setHighlightedEntityId(donId);
            if (typeof document !== 'undefined') {
              document
                .querySelector(`[data-entity-id="${donId}"]`)
                ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
          }}
        />
      )}

      {/* ================= THE MAFIA FAMILIES ================= */}
      {showFamilies && (
        <div data-alert-focus="council-families" className="bg-zinc-950/90 border border-white/[0.08] rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-black text-sm text-zinc-100 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-amber-400" />
              {isAr
                ? `دونات المجلس والدبلوماسية (${state.rivals.length})`
                : `Commission Dons & Diplomacy (${state.rivals.length})`}
            </h3>
            <span className="text-[11px] font-mono text-zinc-400">
              {familyCdLeft > 0
                ? isAr
                  ? `انتظار هدية/خاوة: ${familyCdLeft}ي`
                  : `Gift/Extort CD: ${familyCdLeft}d`
                : isAr
                ? 'هدية (+45 شرف) • خاوة (غير مضمونة!) • تخريب • شراء صوت'
                : 'Gift (+45 Honor) • Extort (Risky!) • Sabotage • Lobby'}
            </span>
          </div>
          {onFamilyExtort && (
            <div data-extort-tier-bar="true" className="flex flex-wrap items-center gap-1.5 text-[10px]">
              <span className="text-zinc-400 font-bold">
                {isAr ? 'شدة الخاوة:' : 'Extort Pressure:'}
              </span>
              {(['light', 'harsh', 'humiliate'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setExtortTier(t)}
                  className={`px-2 py-0.5 rounded-lg border font-mono font-bold cursor-pointer transition ${
                    extortTier === t
                      ? 'bg-amber-500/25 border-amber-400 text-amber-100'
                      : 'bg-zinc-900 border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {isAr ? EXTORT_TIER_RATES[t].labelAr : EXTORT_TIER_RATES[t].labelEn}
                </button>
              ))}
            </div>
          )}

          {(() => {
            const latestWarOutcome = state.pagerLog.find(
              (m) => m.day === state.day && m.id.startsWith('war-')
            );
            if (!latestWarOutcome) return null;
            return (
              <div
                data-warfare-outcome-banner="true"
                className={`rounded-xl border px-3.5 py-2.5 flex items-center gap-2.5 text-xs ${
                  latestWarOutcome.type === 'danger'
                    ? 'bg-rose-950/55 border-rose-500/50 text-rose-100'
                    : latestWarOutcome.type === 'warn'
                    ? 'bg-amber-950/45 border-amber-500/45 text-amber-100'
                    : 'bg-emerald-950/45 border-emerald-500/45 text-emerald-100'
                }`}
              >
                {latestWarOutcome.type === 'danger' ? (
                  <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
                ) : (
                  <Swords className="w-4 h-4 text-emerald-400 shrink-0" />
                )}
                <span className="leading-snug font-semibold">
                  {isAr ? latestWarOutcome.textAr : latestWarOutcome.textEn}
                </span>
              </div>
            );
          })()}

          <div data-tour="council-rivals" className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {state.rivals.map((r) => {
              const lobbyCost = getEffectiveLobbyCost(r.netWorth, state, myActorId, {
                betrayedByPlayer: r.betrayedByPlayer,
                relation: r.relation,
              });
              const sabotageCost = getRivalSabotageCost(state, r);
              const giftCost = getFamilyGiftCost(r.netWorth);
              const extortPayout = getEffectiveFamilyExtortPayout(state, r.id, extortTier);
              const extortPrev = getFamilyExtortPreview(state, r.id, extortTier, myActorId);
              const affinity = getFamilyAlignmentAffinity(r.archetype);
              const city = CITY_MAP[r.cityId];
              const disrupted = (r.disruptedDaysLeft ?? 0) > 0;
              const donActor = synWorld.dons[r.id];
              const inGrace = isCommissionGraceActive(donActor, state.day);
              const graceLeft = inGrace && donActor?.commissionGraceUntilDay
                ? Math.max(1, donActor.commissionGraceUntilDay - state.day)
                : 0;
              const isMyVassal = donActor?.sponsorId === myActorId;

              return (
                <div
                  key={r.id}
                  data-entity-id={r.id}
                  className={`bg-zinc-900/70 border rounded-xl p-3.5 space-y-2.5 transition-all ${
                    highlightedEntityId === r.id
                      ? 'border-amber-400 ring-2 ring-amber-400/70 shadow-[0_0_24px_rgba(245,158,11,0.35)]'
                      : disrupted
                      ? 'border-rose-500/50'
                      : 'border-white/[0.07]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-zinc-100 flex items-center gap-1.5">
                        {state.council.godfatherId === r.id && (
                          <Crown className="w-3.5 h-3.5 text-amber-400" />
                        )}
                        {isAr ? r.nameAr : r.nameEn}
                        {disrupted && (
                          <span className="text-[10px] font-mono bg-rose-600/25 text-rose-300 px-1.5 py-0.5 rounded">
                            {isAr
                              ? `معطّل (${r.disruptedDaysLeft}d)`
                              : `Disrupted (${r.disruptedDaysLeft}d)`}
                          </span>
                        )}
                        {inGrace && (
                          <span className="text-[10px] font-mono bg-sky-500/20 border border-sky-500/40 text-sky-200 px-1.5 py-0.5 rounded inline-flex items-center gap-0.5">
                            <Shield className="w-2.5 h-2.5" />
                            {isAr ? `حصانة ${graceLeft}ي` : `Grace ${graceLeft}d`}
                          </span>
                        )}
                        {isMyVassal && (
                          <span className="text-[10px] font-mono bg-emerald-500/20 border border-emerald-500/40 text-emerald-200 px-1.5 py-0.5 rounded">
                            {isAr ? 'تابع لك' : 'VASSAL'}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-zinc-400">
                        {isAr ? r.roleAr : r.roleEn}
                      </div>
                      <div className="text-[10px] text-zinc-500 mt-0.5">
                        {isAr ? affinity.labelAr : affinity.labelEn}
                      </div>
                    </div>
                    <div className="text-end font-mono">
                      <div data-don-wealth-display={r.id} className="text-emerald-400 font-bold">
                        {donActor ? getDonIntelProfile(state, donActor.id, myActorId).cashDisplay : '~$??K'}
                      </div>
                      <div className="text-[10px] text-zinc-500">
                        {city ? (isAr ? city.nameAr : city.nameEn) : r.cityId}
                      </div>
                    </div>
                  </div>

                  {donActor && (() => {
                    const donIntel = getDonIntelProfile(state, donActor.id, myActorId);
                    return (
                    <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono text-zinc-300 bg-zinc-950/80 border border-white/[0.05] rounded-lg px-2 py-1">
                      <span
                        data-don-fp-display={donActor.id}
                        className="inline-flex items-center gap-1 text-rose-300"
                      >
                        <Swords className="w-3 h-3" /> {donIntel.fpDisplay}
                      </span>
                      <span
                        data-don-intel-level={donIntel.level}
                        title={isAr ? donIntel.labelAr : donIntel.labelEn}
                        className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border text-[9px] font-bold ${
                          donIntel.level === 0
                            ? 'bg-amber-950/70 border-amber-500/45 text-amber-300'
                            : donIntel.level >= 2
                            ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                            : 'bg-zinc-900 border-zinc-700 text-zinc-400'
                        }`}
                      >
                        <Eye className="w-2.5 h-2.5" />
                        {donIntel.level === 0
                          ? isAr
                            ? 'ضباب حرب'
                            : 'FOG'
                          : `L${donIntel.level}`}
                      </span>
                      {(() => {
                        const activeCnt = donActor.assets.filter((a) => a.sealedDaysLeft <= 0).length;
                        const burnedCnt = donActor.assets.length - activeCnt;
                        return (
                          <span
                            data-don-active-sites={activeCnt}
                            className="inline-flex items-center gap-1 text-amber-300"
                          >
                            <Factory className="w-3 h-3" /> {activeCnt}{' '}
                            {isAr ? 'منشأة' : 'Site(s)'}
                            {burnedCnt > 0 && (
                              <span className="text-rose-300/90">
                                ({burnedCnt} {isAr ? 'محروق' : 'burned'})
                              </span>
                            )}
                          </span>
                        );
                      })()}
                      {donActor.aiStrategyTag && (
                        <span
                          data-don-ai-tag={donActor.aiStrategyTag}
                          className="px-1.5 py-0.5 rounded bg-zinc-800/90 border border-white/10 text-[9px] text-zinc-200 uppercase"
                        >
                          {donActor.aiStrategyTag === 'militarist'
                            ? isAr
                              ? 'حربي'
                              : 'Militarist'
                            : donActor.aiStrategyTag === 'shadow'
                            ? isAr
                              ? 'حرب ظل'
                              : 'Shadow'
                            : donActor.aiStrategyTag === 'coalition'
                            ? isAr
                              ? 'تكتل'
                              : 'Coalition'
                            : isAr
                            ? 'توسعي'
                            : 'Economic'}
                        </span>
                      )}
                      {(r.betrayedByPlayer || donActor.betrayedByPlayer) && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-950/80 border border-rose-500/40 text-[9px] text-rose-300 font-bold">
                          {isAr ? 'ذاكرة غدر' : 'BETRAYED'}
                        </span>
                      )}
                      {donIntel.level >= 2 && (safeNonNeg(donActor.heat) > 0 || safeNonNeg(donActor.wantedPoints) > 0) && (
                        <span
                          data-don-heat-display={donActor.id}
                          className={`inline-flex items-center gap-0.5 ${
                            safeNonNeg(donActor.heat) >= 62 ? 'text-rose-400 font-bold' : 'text-orange-300'
                          }`}
                        >
                          <Flame className="w-3 h-3" />
                          {Math.round(safeNonNeg(donActor.heat))}%
                          {safeNonNeg(donActor.wantedPoints) > 0 && ` • ${Math.round(safeNonNeg(donActor.wantedPoints))} WP`}
                        </span>
                      )}
                      {isMyVassal && (
                        <span className="text-emerald-300">
                          {isAr
                            ? `ولاء ${donActor.sponsorLoyalty ?? 70}% • طموح ${donActor.ambition ?? 20}%`
                            : `Loy ${donActor.sponsorLoyalty ?? 70}% • Amb ${donActor.ambition ?? 20}%`}
                        </span>
                      )}
                    </div>
                    {donIntel.vulnerabilityAr && (
                      <div className="text-[10px] font-mono text-emerald-300/90 bg-emerald-950/25 border border-emerald-500/25 rounded-lg px-2 py-1">
                        {isAr ? donIntel.vulnerabilityAr : donIntel.vulnerabilityEn}
                      </div>
                    )}
                    {(() => {
                      const isBloodAlly = areBloodAllies(warfare, myActorId, donActor.id);
                      const commonFoes = getCommonEnemies(state, donActor.id, myActorId);
                      const donAlliesIds = getActorAllies(warfare, donActor.id).filter((id) => id !== myActorId);
                      const donEnemyIds = getDonEnemies(state, donActor.id).slice(0, 2);
                      const reconCost = getDonReconCost(donActor);
                      const moleCost = getCartelMoleCost(donActor);
                      const allyPrev = getBloodAlliancePreview(state, donActor.id, myActorId);
                      return (
                        <div className="space-y-1.5">
                          {(isBloodAlly || commonFoes.length > 0 || donAlliesIds.length > 0 || donEnemyIds.length > 0) && (
                            <div
                              data-don-diplomacy-web={donActor.id}
                              className="flex flex-wrap items-center gap-1 text-[9.5px] font-mono"
                            >
                              {isBloodAlly && (
                                <span
                                  data-don-blood-ally={donActor.id}
                                  className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/55 text-emerald-200 font-black"
                                >
                                  {isAr ? '🤝 حليف دم' : '🤝 BLOOD ALLY'}
                                </span>
                              )}
                              {!isBloodAlly && commonFoes.length > 0 && (
                                <span
                                  data-don-common-enemy={donActor.id}
                                  className="px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-400/50 text-sky-200 font-bold"
                                >
                                  {isAr
                                    ? `عدو مشترك: ${commonFoes[0].nameAr.split(' ')[0]} (-50% تحالف)`
                                    : `Common Enemy: ${commonFoes[0].nameEn.split(' ')[0]} (-50% Ally)`}
                                </span>
                              )}
                              {donAlliesIds.length > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-zinc-900 border border-emerald-500/30 text-emerald-300/90">
                                  {isAr ? 'حلفاؤه: ' : 'Allies: '}
                                  {donAlliesIds
                                    .map((id) => {
                                      const d = synWorld.dons[id];
                                      return d ? (isAr ? d.nameAr.split(' ')[0] : d.nameEn.split(' ')[0]) : id;
                                    })
                                    .join('، ')}
                                </span>
                              )}
                              {donEnemyIds.length > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-zinc-900 border border-rose-500/30 text-rose-300/90">
                                  {isAr ? 'خصومه: ' : 'Rivals: '}
                                  {donEnemyIds
                                    .map((id) => {
                                      const d = synWorld.dons[id];
                                      return d ? (isAr ? d.nameAr.split(' ')[0] : d.nameEn.split(' ')[0]) : id;
                                    })
                                    .join('، ')}
                                </span>
                              )}
                            </div>
                          )}

                          {modeCfg.allowKineticWarfare && (
                            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                              {donIntel.level < 2 && onRunDonRecon && (
                                <button
                                  type="button"
                                  data-don-recon-btn={donActor.id}
                                  disabled={isBlocked || layingLow || totalWithChecking < reconCost}
                                  title={
                                    totalWithChecking < reconCost
                                      ? isAr
                                        ? `تحتاج $${reconCost.toLocaleString('en-US')} (2% من ثروة الدون)`
                                        : `Need $${reconCost.toLocaleString('en-US')} (2% of Don NW)`
                                      : isAr
                                      ? `استطلاع ميداني 6 أيام • -8% دفاع • يفتح الاغتيال عن بُعد`
                                      : `6d Field Recon • -8% enemy defense • Unlocks Remote Hit`
                                  }
                                  onClick={() => onRunDonRecon(donActor.id)}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-600/20 hover:bg-sky-600/35 disabled:opacity-35 text-sky-200 border border-sky-500/40 font-bold cursor-pointer"
                                >
                                  <Eye className="w-3 h-3" />
                                  <span>
                                    {isAr
                                      ? `استطلاع ($${Math.round(reconCost / 1000)}K)`
                                      : `Recon ($${Math.round(reconCost / 1000)}K)`}
                                  </span>
                                </button>
                              )}
                              {donIntel.level < 3 && onPlantCartelMole && (
                                <button
                                  type="button"
                                  data-don-mole-btn={donActor.id}
                                  disabled={isBlocked || layingLow || totalWithChecking < moleCost}
                                  title={
                                    totalWithChecking < moleCost
                                      ? isAr
                                        ? `تحتاج $${moleCost.toLocaleString('en-US')} (6% من ثروة الدون)`
                                        : `Need $${moleCost.toLocaleString('en-US')} (6% of Don NW)`
                                      : isAr
                                      ? `مخبر 12 يومًا • -18% دفاع • إنذار كمائن مبكر (-25% قوة كمين العدو)`
                                      : `12d Cartel Mole • -18% def • Early ambush warning (-25% enemy ambush FP)`
                                  }
                                  onClick={() => onPlantCartelMole(donActor.id)}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 disabled:opacity-35 text-emerald-200 border border-emerald-500/40 font-bold cursor-pointer"
                                >
                                  <Eye className="w-3 h-3" />
                                  <span>
                                    {isAr
                                      ? `زرع مخبر ($${Math.round(moleCost / 1000)}K)`
                                      : `Plant Mole ($${Math.round(moleCost / 1000)}K)`}
                                  </span>
                                </button>
                              )}
                              {!isBloodAlly && onForgeBloodAlliance && (
                                <button
                                  type="button"
                                  data-war-blood-alliance={donActor.id}
                                  disabled={!allyPrev.eligible}
                                  title={
                                    allyPrev.eligible
                                      ? isAr
                                        ? `عقد تحالف دم ($${allyPrev.cost.toLocaleString('en-US')}) — استخبارات Lv.3 ونداء دم مجاني`
                                        : `Seal Blood Alliance ($${allyPrev.cost.toLocaleString('en-US')}) — Lv.3 Intel & Free Call to Arms`
                                      : isAr
                                      ? allyPrev.lockReasonAr
                                      : allyPrev.lockReasonEn
                                  }
                                  onClick={() => onForgeBloodAlliance(donActor.id)}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-600/20 hover:bg-amber-600/35 disabled:opacity-35 text-amber-200 border border-amber-500/45 font-bold cursor-pointer"
                                >
                                  <Handshake className="w-3 h-3" />
                                  <span>
                                    {isAr
                                      ? `تحالف دم ($${Math.round(allyPrev.cost / 1000)}K)`
                                      : `Blood Ally ($${Math.round(allyPrev.cost / 1000)}K)`}
                                  </span>
                                </button>
                              )}
                              {isBloodAlly && onBreakBloodAlliance && (
                                <button
                                  type="button"
                                  data-war-break-alliance={donActor.id}
                                  disabled={isBlocked}
                                  title={
                                    isAr
                                      ? 'فسخ تحالف الدم (-45 علاقة، -100 سمعة، 12ي غادر)'
                                      : 'Break Blood Alliance (-45 rel, -100 Standing, 12d Oathbreaker)'
                                  }
                                  onClick={() => onBreakBloodAlliance(donActor.id)}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-zinc-900 hover:bg-rose-950/60 disabled:opacity-35 text-zinc-300 border border-zinc-700 font-bold cursor-pointer"
                                >
                                  <span>{isAr ? 'فسخ التحالف' : 'Break Alliance'}</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                    </div>
                    );
                  })()}

                  {/* Vassal Don Tax Cut Controls — explicit loyalty/ambition impact labels (MAFIA-01) */}
                  {isMyVassal && donActor && onSetVassalTribute && (
                    <div className="space-y-1.5 bg-emerald-950/25 border border-emerald-500/25 rounded-lg p-2">
                      <div className="flex items-center justify-between gap-1 text-[10px]">
                        <span className="text-emerald-200 font-semibold">
                          {isAr ? 'الضريبة المسحوبة من التابع:' : 'Tax Cut You Collect:'}
                        </span>
                        <span className="text-[9px] text-zinc-400">
                          {isAr ? 'الأقل يرفع الولاء' : 'Lower = higher loyalty'}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        {SPONSORSHIP_CONFIG.tributeRates.map((rate) => {
                          const active = Math.abs((donActor.tributeRate ?? 0.12) - rate) < 0.01;
                          const tag =
                            rate <= 0.06
                              ? isAr ? '+3 ولاء' : '+3 Loy'
                              : rate >= 0.2
                              ? isAr ? '-3 ولاء' : '-3 Loy'
                              : isAr ? '+1 ولاء' : '+1 Loy';
                          return (
                            <button
                              key={rate}
                              type="button"
                              onClick={() => onSetVassalTribute(donActor.id, rate)}
                              className={`min-h-[34px] px-1.5 py-1 rounded text-[10px] font-mono font-bold border cursor-pointer flex flex-col items-center leading-tight ${
                                active
                                  ? rate >= 0.2
                                    ? 'bg-rose-600 text-white border-rose-400'
                                    : 'bg-emerald-600 text-white border-emerald-400'
                                  : 'bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-zinc-600'
                              }`}
                            >
                              <span>{Math.round(rate * 100)}%</span>
                              <span className="text-[9px] opacity-85">{tag}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {r.specialtyCommodities && r.specialtyCommodities.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {r.specialtyCommodities.map((cid) => (
                        <span
                          key={cid}
                          className="text-[10px] bg-zinc-950 border border-white/[0.06] text-zinc-300 px-1.5 py-0.5 rounded"
                        >
                          {isAr ? COMMODITY_MAP[cid]?.nameAr : COMMODITY_MAP[cid]?.nameEn}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="text-[11px] text-zinc-400 italic">
                    {isAr ? r.lastActionAr : r.lastActionEn}
                  </div>

                  <div className="space-y-2 pt-2 border-t border-white/[0.06]">
                    <div className="flex items-center justify-between">
                      <span
                        className={`font-mono text-[11px] ${
                          isRivalAutoSupportingPlayer(state, r, { isOnline, actorId: myActorId })
                            ? 'text-emerald-400 font-bold'
                            : r.relation < 0
                            ? 'text-rose-400'
                            : 'text-zinc-400'
                        }`}
                      >
                        {r.bribedForElection
                          ? isAr
                            ? '✓ صوته مضمون لك'
                            : '✓ Vote Secured'
                          : `${isAr ? 'العلاقة:' : 'Rel:'} ${r.relation}`}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      {(() => {
                        const showSabotageBtn = Boolean(
                          onSabotage && (!modeCfg.allowKineticWarfare || !onExecutePlannedStrike)
                        );
                        const preLobbyBtnCount =
                          (onFamilyGift ? 1 : 0) +
                          (onFamilyExtort ? 1 : 0) +
                          (showSabotageBtn ? 1 : 0);
                        const lobbySpanFull = preLobbyBtnCount % 2 === 0;
                        return (
                          <>
                            {onFamilyGift && (
                              <button
                                type="button"
                                disabled={isBlocked || familyCdLeft > 0 || totalWithChecking < giftCost || isAtWar(warfare, myActorId, r.id, state.day)}
                                onClick={() => onFamilyGift(r.id)}
                                className="min-h-[34px] flex items-center justify-center gap-1 bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-30 text-emerald-300 border border-emerald-500/35 px-2 py-1 rounded-lg font-semibold cursor-pointer text-[11px]"
                              >
                                <Gift className="w-3 h-3 shrink-0" />
                                <span className="truncate">
                                  {isAr
                                    ? `هدية ($${giftCost.toLocaleString('en-US')})`
                                    : `Gift ($${giftCost.toLocaleString('en-US')})`}
                                </span>
                              </button>
                            )}

                            {onFamilyExtort && (
                              <button
                                type="button"
                                disabled={
                                  isBlocked ||
                                  layingLow ||
                                  familyCdLeft > 0 ||
                                  freeEnforcersCount < 2 ||
                                  extortPayout <= 0 ||
                                  hasBloodAllianceBetween(warfare, myActorId, r.id)
                                }
                                title={isAr ? `نسبة الخضوع التقديرية: ${extortPrev.fullFoldOddsPct}% • ${EXTORT_TIER_RATES[extortTier].labelAr}` : `Est. Fold Odds: ${extortPrev.fullFoldOddsPct}% • ${EXTORT_TIER_RATES[extortTier].labelEn}`}
                                onClick={() => {
                                  const k = `extort_${r.id}`;
                                  if (confirmWarKey === k) {
                                    setConfirmWarKey(null);
                                    onFamilyExtort(r.id, extortTier);
                                  } else {
                                    setConfirmWarKey(k);
                                  }
                                }}
                                className={`min-h-[40px] sm:min-h-[34px] flex items-center justify-center gap-1 disabled:opacity-30 border px-2 py-1 rounded-lg font-semibold cursor-pointer text-[11px] transition active:scale-[0.98] ${
                                  confirmWarKey === `extort_${r.id}`
                                    ? 'bg-amber-500 text-zinc-950 border-amber-200 font-black'
                                    : 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border-amber-500/35'
                                }`}
                              >
                                <Skull className="w-3 h-3 shrink-0" />
                                <span className="truncate">
                                  {confirmWarKey === `extort_${r.id}`
                                    ? isAr
                                      ? 'تأكيد الخاوة؟'
                                      : 'Confirm Extort?'
                                    : isAr
                                    ? `خاوة ${extortPrev.requestedPct}% (~${extortPrev.fullFoldOddsPct}% نجاح)`
                                    : `Extort ${extortPrev.requestedPct}% (~${extortPrev.fullFoldOddsPct}%)`}
                                </span>
                              </button>
                            )}

                            {showSabotageBtn && onSabotage && (
                              <button
                                type="button"
                                disabled={isBlocked || layingLow || disrupted || totalWithChecking < sabotageCost || hasBloodAllianceBetween(warfare, myActorId, r.id)}
                                onClick={() => {
                                  const k = `sabotage_${r.id}`;
                                  if (confirmWarKey === k) {
                                    setConfirmWarKey(null);
                                    onSabotage(r.id);
                                  } else {
                                    setConfirmWarKey(k);
                                  }
                                }}
                                className={`min-h-[40px] sm:min-h-[34px] flex items-center justify-center gap-1 disabled:opacity-30 border px-2 py-1 rounded-lg font-semibold cursor-pointer text-[11px] transition active:scale-[0.98] ${
                                  confirmWarKey === `sabotage_${r.id}`
                                    ? 'bg-rose-600 text-white border-rose-300 font-black'
                                    : 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border-rose-500/35'
                                }`}
                              >
                                <Flame className="w-3 h-3 shrink-0" />
                                <span className="truncate">
                                  {confirmWarKey === `sabotage_${r.id}`
                                    ? isAr
                                      ? 'تأكيد التخريب؟'
                                      : 'Confirm Sabotage?'
                                    : isAr
                                    ? `تخريب ($${sabotageCost.toLocaleString('en-US')})`
                                    : `Sabotage ($${sabotageCost.toLocaleString('en-US')})`}
                                </span>
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={isBlocked || r.bribedForElection || totalWithChecking < lobbyCost}
                              onClick={() => onLobby(r.id)}
                              className={`${
                                lobbySpanFull ? 'col-span-2 ' : ''
                              }min-h-[34px] flex items-center justify-center gap-1 bg-sky-600 hover:bg-sky-500 disabled:opacity-30 text-white px-2 py-1 rounded-lg font-semibold cursor-pointer text-[11px]`}
                            >
                              <Handshake className="w-3 h-3 shrink-0" />
                              <span className="truncate">
                                {isAr
                                  ? `شراء صوت ($${lobbyCost.toLocaleString('en-US')})`
                                  : `Lobby ($${lobbyCost.toLocaleString('en-US')})`}
                              </span>
                            </button>
                          </>
                        );
                      })()}
                    </div>

                    {/* Phase 4: Cartel Warfare Operations (Active in Domination / Cartel War Mode) */}
                    {modeCfg.allowKineticWarfare && donActor && (
                      <div className="pt-2 border-t border-rose-500/20 space-y-2">
                        {(() => {
                          const activeWarObj = warfare.activeWars.find(
                            (w) =>
                              w.expiresDay >= state.day &&
                              ((w.actorA === myActorId && w.actorB === r.id) ||
                                (w.actorB === myActorId && w.actorA === r.id))
                          );
                          const warActive = Boolean(activeWarObj) || isAtWar(warfare, myActorId, r.id, state.day);
                          const warMom = activeWarObj ? getWarMomentumStatus(activeWarObj, myActorId) : null;
                          const warDaysLeft = activeWarObj ? Math.max(1, activeWarObj.expiresDay - state.day + 1) : 0;
                          const hasCb = hasValidCasusBelli(warfare, myActorId, r.id, state.day);
                          const activeSites = donActor.assets.filter((a) => a.sealedDaysLeft <= 0);
                          const truceCost = getWarTruceCost(state, r.id, myActorId);
                          return (
                            <>
                              <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] font-mono">
                                <span className="font-bold text-rose-300 flex items-center gap-1">
                                  <Swords className="w-3 h-3" />
                                  {isAr ? 'عمليات حرب الكارتيلات' : 'Cartel Warfare Ops'}
                                </span>
                                <div className="flex items-center gap-1 flex-wrap">
                                  {raidCdLeft > 0 && (
                                    <span
                                      data-warfare-cooldown="true"
                                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-950/75 border border-amber-500/45 text-amber-200 font-bold"
                                    >
                                      <Clock className="w-2.5 h-2.5" />
                                      {isAr ? `تبريد: ${raidCdLeft}ي` : `Cooldown: ${raidCdLeft}d`}
                                    </span>
                                  )}
                                  {warActive && (
                                    <span className="px-1.5 py-0.5 rounded bg-rose-600/35 text-rose-200 font-bold">
                                      {isAr
                                        ? `حرب نشطة${warDaysLeft > 0 ? ` (${warDaysLeft}ي)` : ''}${warMom ? ` • ${warMom.labelAr}` : ''}`
                                        : `AT WAR${warDaysLeft > 0 ? ` (${warDaysLeft}d)` : ''}${warMom ? ` • ${warMom.labelEn}` : ''}`}
                                    </span>
                                  )}
                                  {hasCb && (
                                    <span className="px-1.5 py-0.5 rounded bg-emerald-600/25 border border-emerald-500/40 text-emerald-200 font-bold">
                                      {isAr ? 'ثأر شريف (+Honor)' : 'Casus Belli (+Honor)'}
                                    </span>
                                  )}
                                </div>
                              </div>

                              {activeSites.length > 0 && (onExecutePlannedStrike || onRaidFacility) && (
                                <div className="space-y-1.5">
                                  {activeSites.map((site) => {
                                    const bp = ASSET_BLUEPRINT_MAP[site.typeId];
                                    const siteCity = CITY_MAP[site.cityId];
                                    const localReach = canRaidFacilityLocally(state, site.cityId);
                                    const minRaidEnf = WARFARE_CONSTANTS.raidMinFreeEnforcers;
                                    const canRaid =
                                      !isBlocked &&
                                      !layingLow &&
                                      raidCdLeft === 0 &&
                                      localReach &&
                                      freeEnforcersCount >= minRaidEnf;
                                    const raidLockNote =
                                      raidCdLeft > 0
                                        ? isAr
                                          ? `تبريد الغارات: متبقٍ ${raidCdLeft} يوم قبل الهجوم التالي.`
                                          : `Raid Cooldown: ${raidCdLeft}d remaining before next strike.`
                                        : layingLow
                                        ? isAr
                                          ? 'مقفل أثناء الاختفاء (Go Dark).'
                                          : 'Locked while Laying Low (Go Dark).'
                                        : !localReach
                                        ? isAr
                                          ? `مقفل: يتطلب التواجد في ${siteCity?.nameAr} أو فتح مخزن سري هناك.`
                                          : `Locked: Travel to ${siteCity?.nameEn} or open a local Stash House.`
                                        : freeEnforcersCount < minRaidEnf
                                        ? isAr
                                          ? `مقفل: تحتاج ${minRaidEnf}+ مقاتلين أحرار (المتاح: ${freeEnforcersCount}).`
                                          : `Locked: Need ${minRaidEnf}+ free fighters (${freeEnforcersCount} free).`
                                        : '';
                                    const useUnifiedPlanner = Boolean(onExecutePlannedStrike);
                                    return (
                                      <div
                                        key={site.id}
                                        className="bg-zinc-950/90 border border-white/[0.06] rounded-lg px-2.5 py-1.5 space-y-1.5"
                                      >
                                        <div className="flex items-center justify-between text-[10px] font-mono text-zinc-300">
                                          <span className="truncate font-bold">
                                            {isAr ? bp?.nameAr : bp?.nameEn} ({isAr ? siteCity?.nameAr : siteCity?.nameEn})
                                          </span>
                                          <span className="text-amber-300 shrink-0">
                                            T{site.tier} • {site.storedQty}u • {site.garrison}G
                                          </span>
                                        </div>
                                        {!useUnifiedPlanner && onRaidFacility && (
                                        <div className="grid grid-cols-2 gap-1.5">
                                          <button
                                            type="button"
                                            disabled={!canRaid}
                                            title={raidLockNote}
                                            onClick={() => {
                                              if (!canRaid) return;
                                              const k = `smash_${site.id}`;
                                              if (confirmWarKey === k) {
                                                setConfirmWarKey(null);
                                                onRaidFacility(r.id, site.id, 'smash_grab');
                                              } else {
                                                setConfirmWarKey(k);
                                              }
                                            }}
                                            className={`min-h-[40px] sm:min-h-[34px] px-2.5 py-1.5 rounded-lg disabled:opacity-35 disabled:cursor-not-allowed border font-bold text-[11px] cursor-pointer transition active:scale-[0.98] ${
                                              confirmWarKey === `smash_${site.id}`
                                                ? 'bg-amber-500 text-zinc-950 border-amber-300'
                                                : 'bg-amber-600/20 hover:bg-amber-600/35 text-amber-200 border-amber-500/40'
                                            }`}
                                          >
                                            {raidCdLeft > 0
                                              ? isAr
                                                ? `نهب سريع (تبريد ${raidCdLeft}ي)`
                                                : `Smash (CD ${raidCdLeft}d)`
                                              : confirmWarKey === `smash_${site.id}`
                                              ? isAr
                                                ? 'تأكيد النهب؟'
                                                : 'Confirm Raid?'
                                              : isAr
                                              ? 'نهب سريع (Smash)'
                                              : 'Smash & Grab'}
                                          </button>
                                          <button
                                            type="button"
                                            disabled={!canRaid}
                                            title={raidLockNote}
                                            onClick={() => {
                                              if (!canRaid) return;
                                              const k = `burn_${site.id}`;
                                              if (confirmWarKey === k) {
                                                setConfirmWarKey(null);
                                                onRaidFacility(r.id, site.id, 'loot_burn');
                                              } else {
                                                setConfirmWarKey(k);
                                              }
                                            }}
                                            className={`min-h-[40px] sm:min-h-[34px] px-2.5 py-1.5 rounded-lg disabled:opacity-35 disabled:cursor-not-allowed border font-bold text-[11px] cursor-pointer transition active:scale-[0.98] ${
                                              confirmWarKey === `burn_${site.id}`
                                                ? 'bg-rose-600 text-white border-rose-300'
                                                : 'bg-rose-600/25 hover:bg-rose-600/40 text-rose-200 border-rose-500/45'
                                            }`}
                                          >
                                            {raidCdLeft > 0
                                              ? isAr
                                                ? `نهب وحرق (تبريد ${raidCdLeft}ي)`
                                                : `Burn (CD ${raidCdLeft}d)`
                                              : confirmWarKey === `burn_${site.id}`
                                              ? isAr
                                                ? 'تأكيد الحرق؟'
                                                : 'Confirm Burn?'
                                              : isAr
                                              ? 'نهب وحرق (Burn)'
                                              : 'Loot & Burn'}
                                          </button>
                                        </div>
                                        )}
                                        {!useUnifiedPlanner && raidLockNote && (
                                          <div className="text-[10px] text-amber-300/90 leading-snug">
                                            {raidLockNote}
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              )}

                              {(() => {
                                const minStrongholdEnf = WARFARE_CONSTANTS.strongholdMinFreeEnforcers;
                                const strongholdPreview =
                                  activeSites.length === 0 ? getStrongholdStrikePreview(state, r.id) : null;
                                const strongholdLocalReach = canRaidFacilityLocally(state, donActor.homeCityId);
                                const strongholdCityName = isAr
                                  ? CITY_MAP[donActor.homeCityId]?.nameAr || donActor.homeCityId
                                  : CITY_MAP[donActor.homeCityId]?.nameEn || donActor.homeCityId;
                                const capRequiredFp = Math.max(
                                  WARFARE_CONSTANTS.capMinPlayerFp,
                                  Math.round(Math.max(0, donActor.firepower) * WARFARE_CONSTANTS.capDonFpMult)
                                );
                                const canCapitulate =
                                  !isBlocked &&
                                  !layingLow &&
                                  modeCfg.allowSyndicateElimination &&
                                  raidCdLeft === 0 &&
                                  activePlayerFp >= capRequiredFp;
                                const canStrongholdHit =
                                  !isBlocked &&
                                  !layingLow &&
                                  modeCfg.allowSyndicateElimination &&
                                  raidCdLeft === 0 &&
                                  strongholdLocalReach &&
                                  freeEnforcersCount >= minStrongholdEnf;

                                const capLockReason =
                                  raidCdLeft > 0
                                    ? isAr
                                      ? `تبريد العمليات: متبقٍ ${raidCdLeft} يوم`
                                      : `Cooldown: ${raidCdLeft}d remaining`
                                    : layingLow
                                    ? isAr
                                      ? 'مقفل أثناء الاختفاء (Go Dark)'
                                      : 'Locked while Laying Low (Go Dark)'
                                    : !modeCfg.allowSyndicateElimination
                                    ? isAr
                                      ? 'متاح فقط في وضع حرب الكارتيلات'
                                      : 'Available only in Cartel War mode'
                                    : activePlayerFp < capRequiredFp
                                    ? isAr
                                      ? `الاستسلام يتطلب ${capRequiredFp} قوة نارية (لديك ${activePlayerFp})`
                                      : `Capitulation needs ${capRequiredFp} FP (you have ${activePlayerFp})`
                                    : '';

                                const strongholdLockReason =
                                  raidCdLeft > 0
                                    ? isAr
                                      ? `تبريد الضربات: متبقٍ ${raidCdLeft} يوم قبل الضربة القاضية`
                                      : `Cooldown: ${raidCdLeft}d remaining before Final Stronghold Hit`
                                    : layingLow
                                    ? isAr
                                      ? 'مقفل أثناء الاختفاء (Go Dark)'
                                      : 'Locked while Laying Low (Go Dark)'
                                    : !modeCfg.allowSyndicateElimination
                                    ? isAr
                                      ? 'متاح فقط في وضع حرب الكارتيلات'
                                      : 'Available only in Cartel War mode'
                                    : !strongholdLocalReach
                                    ? isAr
                                      ? `يتطلب التواجد في ${strongholdCityName} أو فتح مخزن سري هناك`
                                      : `Travel to ${strongholdCityName} or own a local Stash House`
                                    : freeEnforcersCount < minStrongholdEnf
                                    ? isAr
                                      ? `يتطلب ${minStrongholdEnf}+ مقاتلين أحرار (المتاح حاليًا: ${freeEnforcersCount})`
                                      : `Requires ${minStrongholdEnf}+ free fighters (${freeEnforcersCount} free)`
                                    : '';

                                return (
                                  <div className="space-y-1.5">
                                    {activeSites.length === 0 && strongholdPreview && onStrongholdEliminate && (
                                      <div
                                        data-stronghold-preview={r.id}
                                        className="rounded-lg bg-zinc-950/90 border border-rose-500/25 px-2.5 py-2 space-y-1"
                                      >
                                        <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] font-mono">
                                          <span className="text-zinc-400">
                                            {isAr ? 'فرصة الضربة القاضية للمقر' : 'Stronghold Hit Win Odds'}
                                          </span>
                                          <span
                                            className={`font-black ${
                                              strongholdPreview.winOddsPct >= 70
                                                ? 'text-emerald-400'
                                                : strongholdPreview.winOddsPct >= 45
                                                ? 'text-amber-300'
                                                : 'text-rose-400'
                                            }`}
                                          >
                                            {strongholdPreview.winOddsPct}% ({strongholdPreview.playerFp} FP vs{' '}
                                            {strongholdPreview.guardFp} {isAr ? 'حراسة' : 'Guard FP'})
                                          </span>
                                        </div>
                                        <div className="h-1.5 rounded-full bg-zinc-900 overflow-hidden">
                                          <div
                                            className={`h-full rounded-full ${
                                              strongholdPreview.winOddsPct >= 70
                                                ? 'bg-emerald-500'
                                                : strongholdPreview.winOddsPct >= 45
                                                ? 'bg-amber-400'
                                                : 'bg-rose-500'
                                            }`}
                                            style={{ width: `${strongholdPreview.winOddsPct}%` }}
                                          />
                                        </div>
                                        {strongholdPreview.winOddsPct < 50 && (
                                          <div className="text-[10px] text-rose-300/90">
                                            {isAr
                                              ? 'تحذير: فرصتك منخفضة — جنّد مقاتلين وسلّحهم من الترسانة قبل الهجوم لتجنّب الفشل وخسارة المقاتلين.'
                                              : 'Warning: Low win odds — recruit fighters & equip Armory weapons before striking to avoid heavy losses.'}
                                          </div>
                                        )}
                                      </div>
                                    )}
                                    {/* v4.6.0 Symmetric Tactical Ops (Ultimatum, Turf Ambush, Convoy Intercept, Field Assassination) */}
                                    {(onSendCustomUltimatum || onExecutePlannedStrike || onAnonymousPoliceLeak || onProposeJointWarPact || onSendUltimatum || onSpringTurfAmbush || onInterceptConvoy || onFieldAssassination) && (() => {
                                      const ultPrev = !warActive ? getSendUltimatumPreview(state, r.id, myActorId) : null;
                                      const ambPrev = warActive ? getTurfAmbushPreview(state, r.id, myActorId) : null;
                                      const convPrev = getConvoyInterceptPreview(state, r.id, myActorId);
                                      const hitPrev = getFieldAssassinationPreview(state, r.id, myActorId, 'auto');
                                      const leakCost = getPoliceLeakCost(donActor);
                                      return (
                                        <div
                                          data-symmetric-war-ops={r.id}
                                          className="flex flex-wrap gap-1.5 pt-1 border-t border-white/[0.06]"
                                        >
                                          {!warActive && ultPrev && (onSendCustomUltimatum || onSendUltimatum) && (
                                            <button
                                              type="button"
                                              data-war-send-ultimatum={r.id}
                                              disabled={!ultPrev.eligible}
                                              title={
                                                ultPrev.eligible
                                                  ? isAr
                                                    ? 'صياغة إنذار حربي بمطالبك المخصّصة (كاش / نفوذ / صوت / تابع)'
                                                    : 'Compose a Custom War Ultimatum with your exact demands'
                                                  : isAr
                                                  ? ultPrev.lockReasonAr
                                                  : ultPrev.lockReasonEn
                                              }
                                              onClick={() => {
                                                if (onSendCustomUltimatum) {
                                                  setDecisionModal({ mode: 'ultimatum', targetRivalId: r.id });
                                                } else if (onSendUltimatum) {
                                                  onSendUltimatum(r.id);
                                                }
                                              }}
                                              className="flex-1 min-w-[115px] min-h-[34px] px-2 py-1 rounded-lg border font-bold text-[10.5px] cursor-pointer transition disabled:opacity-35 disabled:cursor-not-allowed bg-amber-600/20 hover:bg-amber-600/35 text-amber-200 border-amber-500/40"
                                            >
                                              {isAr ? 'صياغة إنذار حربي...' : 'Custom Ultimatum...'}
                                            </button>
                                          )}

                                          {onExecutePlannedStrike && (
                                            <button
                                              type="button"
                                              data-war-strike-planner={r.id}
                                              disabled={isBlocked || layingLow || raidCdLeft > 0 || hasBloodAllianceBetween(warfare, myActorId, r.id)}
                                              onClick={() =>
                                                setDecisionModal({
                                                  mode: 'strike',
                                                  targetRivalId: r.id,
                                                  strikeType: hitPrev?.isCounterHit
                                                    ? 'field_assassination'
                                                    : activeSites.length > 0
                                                    ? 'smash_grab'
                                                    : 'convoy',
                                                  facilityId: activeSites[0]?.id,
                                                })
                                              }
                                              className={`flex-1 min-w-[130px] min-h-[36px] inline-flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-lg border font-black text-[11px] cursor-pointer transition disabled:opacity-35 ${
                                                hitPrev?.isCounterHit
                                                  ? 'bg-amber-500/25 hover:bg-amber-500/40 text-amber-100 border-amber-400/70'
                                                  : 'bg-rose-600/25 hover:bg-rose-600/40 text-rose-100 border-rose-500/50'
                                              }`}
                                            >
                                              <Crosshair className="w-3.5 h-3.5 shrink-0" />
                                              <span>
                                                {hitPrev?.isCounterHit
                                                  ? isAr
                                                    ? '⚡ عملية / رد اغتيال...'
                                                    : '⚡ Plan Strike / Counter-Hit...'
                                                  : isAr
                                                  ? 'تنفيذ عملية عسكرية...'
                                                  : 'Plan Strike...'}
                                              </span>
                                            </button>
                                          )}

                                          {warActive && onExecutePeaceTreaty && (
                                            <button
                                              type="button"
                                              data-war-sit-down-treaty={r.id}
                                              disabled={isBlocked}
                                              onClick={() =>
                                                setDecisionModal({ mode: 'treaty', targetRivalId: r.id })
                                              }
                                              className="flex-1 min-w-[120px] min-h-[36px] inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-lg border font-bold text-[11px] cursor-pointer transition disabled:opacity-35 bg-amber-600/20 hover:bg-amber-600/35 text-amber-200 border-amber-500/45"
                                            >
                                              <span>{isAr ? 'طاولة السلام (Sit-Down)...' : 'Sit-Down Peace...'}</span>
                                            </button>
                                          )}

                                          {onAnonymousPoliceLeak && (
                                            <button
                                              type="button"
                                              data-war-police-leak={r.id}
                                              disabled={
                                                isBlocked ||
                                                layingLow ||
                                                proxyCdLeft > 0 ||
                                                totalWithChecking < leakCost ||
                                                hasBloodAllianceBetween(warfare, myActorId, r.id)
                                              }
                                              title={
                                                isAr
                                                  ? 'تسريب أمني للشرطة (+25% حرارة و+120 WP للدون • -110 سمعة عليك)'
                                                  : 'Anonymous Police Leak (+25% Don Heat & +120 WP • -110 Standing on you)'
                                              }
                                              onClick={() => {
                                                const k = `leak_${r.id}`;
                                                if (confirmWarKey === k) {
                                                  setConfirmWarKey(null);
                                                  onAnonymousPoliceLeak(r.id);
                                                } else {
                                                  setConfirmWarKey(k);
                                                }
                                              }}
                                              className={`flex-1 min-w-[115px] min-h-[34px] px-2 py-1 rounded-lg border font-bold text-[10.5px] cursor-pointer transition disabled:opacity-35 ${
                                                confirmWarKey === `leak_${r.id}`
                                                  ? 'bg-rose-500 text-white border-rose-200 font-black'
                                                  : 'bg-zinc-900 hover:bg-rose-950/60 text-zinc-200 border-zinc-700'
                                              }`}
                                            >
                                              {confirmWarKey === `leak_${r.id}`
                                                ? isAr
                                                  ? 'تأكيد التسريب (-110 سمعة)؟'
                                                  : 'Confirm Leak (-110 UP)?'
                                                : isAr
                                                ? `تسريب للشرطة ($${Math.round(leakCost / 1000)}K)`
                                                : `Police Leak ($${Math.round(leakCost / 1000)}K)`}
                                            </button>
                                          )}

                                          {(onCallAllyToArms || onProposeJointWarPact) && !warActive && (() => {
                                            const isBloodAlly = areBloodAllies(warfare, myActorId, r.id);
                                            if (!isBloodAlly && r.relation < SYMMETRIC_POLITICS_CONFIG.jointWarPactMinRelation) {
                                              return null;
                                            }
                                            const activeEnemyWar = warfare.activeWars.find(
                                              (w) =>
                                                w.expiresDay >= state.day &&
                                                (w.actorA === myActorId || w.actorB === myActorId)
                                            );
                                            const enemyId = activeEnemyWar
                                              ? activeEnemyWar.actorA === myActorId
                                                ? activeEnemyWar.actorB
                                                : activeEnemyWar.actorA
                                              : null;
                                            const enemyDon = enemyId ? synWorld.dons[enemyId] : null;
                                            if (!enemyDon || enemyId === r.id || isAtWar(warfare, r.id, enemyDon.id, state.day)) {
                                              return null;
                                            }
                                            if (isBloodAlly && onCallAllyToArms) {
                                              return (
                                                <button
                                                  type="button"
                                                  data-war-call-ally={r.id}
                                                  disabled={isBlocked || layingLow || areBloodAllies(warfare, r.id, enemyDon.id)}
                                                  onClick={() => onCallAllyToArms(r.id, enemyDon.id)}
                                                  className="flex-1 min-w-[130px] min-h-[34px] px-2 py-1 rounded-lg border font-bold text-[10.5px] cursor-pointer transition disabled:opacity-35 bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 border-amber-400/55"
                                                >
                                                  {isAr
                                                    ? `نداء دم ضد ${enemyDon.nameAr.split(' ')[0]} (مجاني)`
                                                    : `Call Ally vs ${enemyDon.nameEn.split(' ')[0]} (FREE)`}
                                                </button>
                                              );
                                            }
                                            if (!onProposeJointWarPact) return null;
                                            const pactCost = getJointWarPactCost(enemyDon);
                                            return (
                                              <button
                                                type="button"
                                                data-war-joint-pact={r.id}
                                                disabled={isBlocked || layingLow || totalWithChecking < pactCost}
                                                onClick={() => onProposeJointWarPact(r.id, enemyDon.id)}
                                                className="flex-1 min-w-[130px] min-h-[34px] px-2 py-1 rounded-lg border font-bold text-[10.5px] cursor-pointer transition disabled:opacity-35 bg-emerald-600/20 hover:bg-emerald-600/35 text-emerald-200 border-emerald-500/45"
                                              >
                                                {isAr
                                                  ? `حلف حرب ضد ${enemyDon.nameAr.split(' ')[0]} ($${Math.round(pactCost / 1000)}K)`
                                                  : `Joint War vs ${enemyDon.nameEn.split(' ')[0]} ($${Math.round(pactCost / 1000)}K)`}
                                              </button>
                                            );
                                          })()}

                                          {!onExecutePlannedStrike && onInterceptConvoy && (
                                            <button
                                              type="button"
                                              data-war-intercept-convoy={r.id}
                                              disabled={!convPrev.eligible}
                                              title={
                                                convPrev.eligible
                                                  ? isAr
                                                    ? `فرصة ${convPrev.winOddsPct}% • غنيمة ~$${convPrev.estSpoils.toLocaleString('en-US')} + بضاعة`
                                                    : `${convPrev.winOddsPct}% odds • ~$${convPrev.estSpoils.toLocaleString('en-US')} + cargo`
                                                  : isAr
                                                  ? convPrev.lockReasonAr
                                                  : convPrev.lockReasonEn
                                              }
                                              onClick={() => {
                                                if (onExecutePlannedStrike) {
                                                  setDecisionModal({
                                                    mode: 'strike',
                                                    targetRivalId: r.id,
                                                    strikeType: 'convoy',
                                                  });
                                                  return;
                                                }
                                                const k = `conv_${r.id}`;
                                                if (confirmWarKey === k) {
                                                  setConfirmWarKey(null);
                                                  onInterceptConvoy(r.id);
                                                } else {
                                                  setConfirmWarKey(k);
                                                }
                                              }}
                                              className={`flex-1 min-w-[115px] min-h-[34px] px-2 py-1 rounded-lg border font-bold text-[10.5px] cursor-pointer transition disabled:opacity-35 disabled:cursor-not-allowed ${
                                                confirmWarKey === `conv_${r.id}`
                                                  ? 'bg-sky-500 text-zinc-950 border-sky-300 font-black'
                                                  : 'bg-sky-600/20 hover:bg-sky-600/35 text-sky-200 border-sky-500/40'
                                              }`}
                                            >
                                              {confirmWarKey === `conv_${r.id}`
                                                ? isAr
                                                  ? 'تأكيد اعتراض القافلة؟'
                                                  : 'Confirm Convoy Hit?'
                                                : isAr
                                                ? `اعتراض قافلة (${convPrev.winOddsPct}%)`
                                                : `Intercept Convoy (${convPrev.winOddsPct}%)`}
                                            </button>
                                          )}

                                          {!onExecutePlannedStrike && warActive && ambPrev && onSpringTurfAmbush && (
                                            <button
                                              type="button"
                                              data-war-turf-ambush={r.id}
                                              disabled={!ambPrev.eligible}
                                              title={
                                                ambPrev.eligible
                                                  ? isAr
                                                    ? `فرصة ${ambPrev.winOddsPct}%${ambPrev.homeTurfBonus ? ' (+20% كمين أرضك)' : ''} • تعطيل 3 أيام`
                                                    : `${ambPrev.winOddsPct}% odds${ambPrev.homeTurfBonus ? ' (+20% home turf)' : ''} • disrupts 3d`
                                                  : isAr
                                                  ? ambPrev.lockReasonAr
                                                  : ambPrev.lockReasonEn
                                              }
                                              onClick={() => {
                                                if (onExecutePlannedStrike) {
                                                  setDecisionModal({
                                                    mode: 'strike',
                                                    targetRivalId: r.id,
                                                    strikeType: 'turf_ambush',
                                                  });
                                                  return;
                                                }
                                                const k = `amb_${r.id}`;
                                                if (confirmWarKey === k) {
                                                  setConfirmWarKey(null);
                                                  onSpringTurfAmbush(r.id);
                                                } else {
                                                  setConfirmWarKey(k);
                                                }
                                              }}
                                              className={`flex-1 min-w-[115px] min-h-[34px] px-2 py-1 rounded-lg border font-bold text-[10.5px] cursor-pointer transition disabled:opacity-35 disabled:cursor-not-allowed ${
                                                confirmWarKey === `amb_${r.id}`
                                                  ? 'bg-orange-500 text-zinc-950 border-orange-300 font-black'
                                                  : 'bg-orange-600/20 hover:bg-orange-600/35 text-orange-200 border-orange-500/40'
                                              }`}
                                            >
                                              {confirmWarKey === `amb_${r.id}`
                                                ? isAr
                                                  ? 'تأكيد نصب الكمين؟'
                                                  : 'Confirm Ambush?'
                                                : isAr
                                                ? `كمين إقليمي (${ambPrev.winOddsPct}%)`
                                                : `Turf Ambush (${ambPrev.winOddsPct}%)`}
                                            </button>
                                          )}

                                          {!onExecutePlannedStrike && hitPrev && onFieldAssassination && (
                                            <button
                                              type="button"
                                              data-war-field-assassination={r.id}
                                              data-assassination-mode={hitPrev.assassinationMode || 'direct'}
                                              disabled={!hitPrev.eligible}
                                              title={
                                                hitPrev.eligible
                                                  ? isAr
                                                    ? `${hitPrev.isCounterHit ? 'رد اغتيال (+12% فرصة!)' : hitPrev.assassinationMode === 'remote' ? 'عقد اغتيال عن بُعد (بأي مدينة)' : 'اغتيال ميداني مباشر'} • التكلفة $${hitPrev.opCost.toLocaleString('en-US')} • فرصة ${hitPrev.winOddsPct}% (${hitPrev.playerFp} vs ${hitPrev.enemyFp} FP)`
                                                    : `${hitPrev.isCounterHit ? 'Counter-Hit (+12% bonus!)' : hitPrev.assassinationMode === 'remote' ? 'Remote Hit Contract (Any City)' : 'Direct Field Hit'} • $${hitPrev.opCost.toLocaleString('en-US')} • ${hitPrev.winOddsPct}% odds (${hitPrev.playerFp} vs ${hitPrev.enemyFp} FP)`
                                                  : isAr
                                                  ? hitPrev.lockReasonAr
                                                  : hitPrev.lockReasonEn
                                              }
                                              onClick={() => {
                                                if (onExecutePlannedStrike) {
                                                  setDecisionModal({
                                                    mode: 'strike',
                                                    targetRivalId: r.id,
                                                    strikeType: 'field_assassination',
                                                  });
                                                  return;
                                                }
                                                const k = `fhit_${r.id}`;
                                                if (confirmWarKey === k) {
                                                  setConfirmWarKey(null);
                                                  onFieldAssassination(r.id, hitPrev.assassinationMode);
                                                } else {
                                                  setConfirmWarKey(k);
                                                }
                                              }}
                                              className={`flex-1 min-w-[130px] min-h-[34px] px-2 py-1 rounded-lg border font-bold text-[10.5px] cursor-pointer transition disabled:opacity-35 disabled:cursor-not-allowed ${
                                                confirmWarKey === `fhit_${r.id}`
                                                  ? 'bg-rose-500 text-white border-rose-200 font-black'
                                                  : hitPrev.isCounterHit
                                                  ? 'bg-amber-600/35 hover:bg-amber-600/50 text-amber-100 border-amber-400/70'
                                                  : 'bg-rose-900/50 hover:bg-rose-800/65 text-rose-100 border-rose-500/55'
                                              }`}
                                            >
                                              {confirmWarKey === `fhit_${r.id}`
                                                ? isAr
                                                  ? 'تأكيد عقد الاغتيال؟'
                                                  : 'Confirm Hit Contract?'
                                                : hitPrev.isCounterHit
                                                ? isAr
                                                  ? `رد اغتيال (${hitPrev.winOddsPct}% • $${Math.round(hitPrev.opCost / 1000)}K)`
                                                  : `Counter-Hit (${hitPrev.winOddsPct}% • $${Math.round(hitPrev.opCost / 1000)}K)`
                                                : hitPrev.assassinationMode === 'remote'
                                                ? isAr
                                                  ? `عقد اغتيال عن بُعد (${hitPrev.winOddsPct}% • $${Math.round(hitPrev.opCost / 1000)}K)`
                                                  : `Remote Hit (${hitPrev.winOddsPct}% • $${Math.round(hitPrev.opCost / 1000)}K)`
                                                : isAr
                                                ? `اغتيال مباشر (${hitPrev.winOddsPct}% • $${Math.round(hitPrev.opCost / 1000)}K)`
                                                : `Direct Hit (${hitPrev.winOddsPct}% • $${Math.round(hitPrev.opCost / 1000)}K)`}
                                            </button>
                                          )}
                                        </div>
                                      );
                                    })()}

                                    <div className="flex flex-wrap gap-1.5">
                                      {!onExecutePlannedStrike && warActive && warMom?.band === 'dominant' && onDemandReparations && (() => {
                                        const repAmt = getWarReparationsAmount(state, r.id, myActorId);
                                        if (repAmt <= 0) return null;
                                        return (
                                          <button
                                            type="button"
                                            data-warfare-reparations={r.id}
                                            disabled={isBlocked}
                                            onClick={() => onDemandReparations(r.id)}
                                            className="flex-1 min-h-[40px] sm:min-h-[34px] px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-30 text-zinc-950 font-black text-[11px] cursor-pointer transition"
                                          >
                                            {isAr
                                              ? `فرض تعويضات (+$${repAmt.toLocaleString('en-US')})`
                                              : `Reparations (+$${repAmt.toLocaleString('en-US')})`}
                                          </button>
                                        );
                                      })()}
                                      {!onExecutePlannedStrike && warActive && onNegotiateTruce && (
                                        <button
                                          type="button"
                                          disabled={isBlocked || totalWithChecking < truceCost}
                                          onClick={() => onNegotiateTruce(r.id)}
                                          className="flex-1 min-h-[40px] sm:min-h-[34px] px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-30 disabled:cursor-not-allowed text-zinc-200 border border-zinc-600 font-bold text-[11px] cursor-pointer transition"
                                        >
                                          {isAr ? `هدنة ($${truceCost.toLocaleString('en-US')})` : `Truce ($${truceCost.toLocaleString('en-US')})`}
                                        </button>
                                      )}
                                      {activeSites.length === 0 && onDemandCapitulation && (
                                        <button
                                          type="button"
                                          data-warfare-capitulation={r.id}
                                          disabled={!canCapitulate}
                                          title={capLockReason}
                                          onClick={() => {
                                            if (!canCapitulate) return;
                                            const k = `cap_${r.id}`;
                                            if (confirmWarKey === k) {
                                              setConfirmWarKey(null);
                                              onDemandCapitulation(r.id);
                                            } else {
                                              setConfirmWarKey(k);
                                            }
                                          }}
                                          className={`flex-1 min-h-[40px] sm:min-h-[34px] px-2.5 py-1.5 rounded-lg disabled:opacity-35 disabled:cursor-not-allowed text-white font-bold text-[11px] cursor-pointer transition active:scale-[0.98] ${
                                            confirmWarKey === `cap_${r.id}`
                                              ? 'bg-emerald-500 ring-2 ring-emerald-300'
                                              : 'bg-emerald-600 hover:bg-emerald-500'
                                          }`}
                                        >
                                          {raidCdLeft > 0
                                            ? isAr
                                              ? `طلب استسلام (تبريد ${raidCdLeft}ي)`
                                              : `Demand Capitulation (Cooldown: ${raidCdLeft}d)`
                                            : confirmWarKey === `cap_${r.id}`
                                            ? isAr
                                              ? 'تأكيد فرض الاستسلام؟'
                                              : 'Confirm Capitulation?'
                                            : isAr
                                            ? 'طلب استسلام وتصفية'
                                            : 'Demand Capitulation'}
                                        </button>
                                      )}
                                      {activeSites.length === 0 && onStrongholdEliminate && (
                                        <button
                                          type="button"
                                          data-warfare-stronghold={r.id}
                                          disabled={!canStrongholdHit}
                                          title={strongholdLockReason}
                                          onClick={() => {
                                            if (!canStrongholdHit) return;
                                            const k = `strong_${r.id}`;
                                            if (confirmWarKey === k) {
                                              setConfirmWarKey(null);
                                              onStrongholdEliminate(r.id);
                                            } else {
                                              setConfirmWarKey(k);
                                            }
                                          }}
                                          className={`flex-1 min-h-[40px] sm:min-h-[34px] px-2.5 py-1.5 rounded-lg disabled:opacity-35 disabled:cursor-not-allowed text-white font-bold text-[11px] cursor-pointer transition active:scale-[0.98] ${
                                            confirmWarKey === `strong_${r.id}`
                                              ? 'bg-rose-500 ring-2 ring-rose-300'
                                              : 'bg-rose-700 hover:bg-rose-600'
                                          }`}
                                        >
                                          {raidCdLeft > 0
                                            ? isAr
                                              ? `الضربة القاضية (تبريد ${raidCdLeft}ي)`
                                              : `Final Stronghold Hit (Cooldown: ${raidCdLeft}d)`
                                            : confirmWarKey === `strong_${r.id}`
                                            ? isAr
                                              ? 'تأكيد تصفية المقر؟'
                                              : 'Confirm Final Hit?'
                                            : isAr
                                            ? 'الضربة القاضية للمقر'
                                            : 'Final Stronghold Hit'}
                                        </button>
                                      )}
                                    </div>
                                    {activeSites.length === 0 && (strongholdLockReason || capLockReason) && (
                                      <div className="text-[10px] text-amber-300/90 leading-snug space-y-0.5">
                                        {raidCdLeft > 0 ? (
                                          <div className="inline-flex items-center gap-1 font-mono">
                                            <Clock className="w-3 h-3 shrink-0" />
                                            <span>
                                              {isAr
                                                ? `فترة تبريد نشطة: متبقٍ ${raidCdLeft} يوم قبل تنفيذ الضربة القاضية أو فرض الاستسلام.`
                                                : `Cooldown active: ${raidCdLeft}d remaining before Final Stronghold Hit or Capitulation.`}
                                            </span>
                                          </div>
                                        ) : (
                                          <>
                                            {strongholdLockReason && onStrongholdEliminate && (
                                              <div>• {strongholdLockReason}</div>
                                            )}
                                            {capLockReason &&
                                              onDemandCapitulation &&
                                              capLockReason !== strongholdLockReason && (
                                                <div>• {capLockReason}</div>
                                              )}
                                          </>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                );
                              })()}
                            </>
                          );
                        })()}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {synWorld.fallenSyndicates.length > 0 && (
            <div className="pt-3 border-t border-white/[0.06] space-y-1.5">
              <div className="text-[11px] font-bold text-zinc-400">
                {isAr
                  ? `سجل العائلات الساقطة (${synWorld.fallenSyndicates.length})`
                  : `Fallen Syndicates Archive (${synWorld.fallenSyndicates.length})`}
              </div>
              <div className="flex flex-wrap gap-2">
                {synWorld.fallenSyndicates.map((f) => (
                  <span
                    key={f.id}
                    className="text-[10px] font-mono bg-zinc-900/90 border border-zinc-800 text-zinc-400 px-2 py-1 rounded-lg"
                  >
                    ☠ {isAr ? f.nameAr : f.nameEn} (D{f.eliminatedDay})
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= RISING STREET CREWS & COMMISSION PETITIONS ================= */}
      {showRising && (
        <div className="bg-zinc-950/90 border border-white/[0.08] rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-black text-sm text-zinc-100 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-emerald-400" />
              {isAr
                ? 'العصابات الصاعدة وتصويت الانضمام للمجلس'
                : 'Rising Street Crews & Commission Admissions'}
            </h3>
            <span className="text-[11px] font-mono text-zinc-400">
              {isAr
                ? `شروط الـ Don: $${DON_MEMBERSHIP_REQUIREMENTS.minNetWorth.toLocaleString('en-US')} • ${DON_MEMBERSHIP_REQUIREMENTS.minFirepower} FP • ${DON_MEMBERSHIP_REQUIREMENTS.minAssets}+ منشأة • ${DON_MEMBERSHIP_REQUIREMENTS.minSurvivalDays}+ يوم`
                : `Don Reqs: $${DON_MEMBERSHIP_REQUIREMENTS.minNetWorth.toLocaleString('en-US')} • ${DON_MEMBERSHIP_REQUIREMENTS.minFirepower} FP • ${DON_MEMBERSHIP_REQUIREMENTS.minAssets}+ Site • ${DON_MEMBERSHIP_REQUIREMENTS.minSurvivalDays}+d`}
            </span>
          </div>

          {pendingPetition && (
            <div
              data-tour="council-petition"
              data-alert-focus="council-petition"
              className="rounded-xl border border-amber-500/50 bg-amber-950/30 p-3.5 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-black text-amber-200 text-xs flex items-center gap-1.5">
                    <Gavel className="w-4 h-4 text-amber-400" />
                    {isAr
                      ? `طلب انضمام للمجلس: ${pendingPetition.crewNameAr}`
                      : `Commission Membership Petition: ${pendingPetition.crewNameEn}`}
                  </div>
                  <p className="text-[11px] text-amber-100/80 mt-0.5">
                    {isAr
                      ? `استوفت العصابة كل شروط الـ Don. يتطلب القبول أغلبية صارمة (${pendingPetition.requiredVotes} من ${pendingPetition.totalVoters} أصوات).`
                      : `Crew satisfied all Don requirements. Admission requires a strict majority (${pendingPetition.requiredVotes}/${pendingPetition.totalVoters} votes).`}
                  </p>
                </div>
                {onVotePetition && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isBlocked}
                      onClick={() => onVotePetition('approve')}
                      className="min-h-[36px] flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-35 text-white font-bold text-xs cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {isAr ? 'تصويت: موافقة (قبول)' : 'Vote Yes (Approve Seat)'}
                    </button>
                    <button
                      type="button"
                      disabled={isBlocked}
                      onClick={() => onVotePetition('reject')}
                      className="min-h-[36px] flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-35 text-white font-bold text-xs cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      {isAr ? 'تصويت: رفض' : 'Vote No (Reject)'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {risingCrewList.length === 0 ? (
            <div className="text-xs text-zinc-500 italic py-4 text-center">
              {isAr
                ? 'لا توجد عصابات صاعدة نشطة حاليًا.'
                : 'No active Rising Street Crews at the moment.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {risingCrewList.map((crew) => {
                const req = checkDonRequirements(crew, state.day);
                const city = CITY_MAP[crew.homeCityId];
                const isSponsoredByMe = crew.sponsorId === myActorId;
                const aiPatronDon =
                  crew.sponsorId && !isSponsoredByMe ? synWorld.dons[crew.sponsorId] : undefined;
                const sponsorCost = getSponsorCrewCost(state, crew, playerNetWorth);
                const poachCost = getPoachVassalCost(state, crew);
                const hasLivePatron = isSponsoredByMe || Boolean(aiPatronDon);
                const meetsSponsorNw = playerNetWorth >= SPONSORSHIP_CONFIG.minPatronNetWorth;
                const canSponsor =
                  !isBlocked &&
                  !layingLow &&
                  !hasLivePatron &&
                  !atVassalCap &&
                  meetsSponsorNw &&
                  totalWithChecking >= sponsorCost;
                const canPoach =
                  !isBlocked &&
                  !layingLow &&
                  Boolean(aiPatronDon) &&
                  proxyCdLeft === 0 &&
                  totalWithChecking >= poachCost;
                const rebelDanger =
                  isSponsoredByMe &&
                  (crew.ambition ?? 0) >= SPONSORSHIP_CONFIG.betrayalWarningAmbition &&
                  (crew.sponsorLoyalty ?? 100) <= SPONSORSHIP_CONFIG.betrayalWarningLoyalty;

                return (
                  <div
                    key={crew.id}
                    data-entity-id={crew.id}
                    className={`bg-zinc-900/70 border rounded-xl p-3.5 space-y-2.5 transition-all ${
                      highlightedEntityId === crew.id
                        ? 'border-amber-400 ring-2 ring-amber-400/70 shadow-[0_0_24px_rgba(245,158,11,0.35)]'
                        : rebelDanger
                        ? 'border-rose-500/60'
                        : isSponsoredByMe
                        ? 'border-emerald-500/40'
                        : 'border-white/[0.07]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-zinc-100 flex flex-wrap items-center gap-1.5">
                          <span>{isAr ? crew.nameAr : crew.nameEn}</span>
                          {isSponsoredByMe && (
                            <span className="text-[10px] font-mono bg-emerald-500/20 border border-emerald-500/40 text-emerald-200 px-1.5 py-0.5 rounded">
                              {isAr ? 'تحت رعايتك' : 'SPONSORED'}
                            </span>
                          )}
                          {aiPatronDon && (
                            <span
                              data-crew-ai-patron={aiPatronDon.id}
                              className="text-[10px] font-mono bg-amber-500/20 border border-amber-400/45 text-amber-200 px-1.5 py-0.5 rounded"
                            >
                              {isAr
                                ? `برعاية: ${aiPatronDon.nameAr}`
                                : `Patron: ${aiPatronDon.nameEn}`}
                            </span>
                          )}
                          {rebelDanger && (
                            <span className="text-[10px] font-mono bg-rose-600/30 border border-rose-500/50 text-rose-200 px-1.5 py-0.5 rounded animate-pulse">
                              {isAr ? 'خطر انقلاب!' : 'REBELLION RISK!'}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-zinc-400">
                          {isAr ? crew.roleAr : crew.roleEn}
                        </div>
                      </div>
                      <div className="text-end font-mono">
                        <div data-crew-wealth-display={crew.id} className="text-emerald-400 font-bold">
                          {crew.sponsorId === myActorId
                            ? `$${crew.netWorth.toLocaleString('en-US')}`
                            : crew.netWorth >= 200_000
                            ? isAr ? 'قريب من الترقية' : 'Near Don Cap'
                            : isAr ? 'ثروة مخفية' : 'Hidden NW'}
                        </div>
                        <div className="text-[10px] text-zinc-500">
                          {city ? (isAr ? city.nameAr : city.nameEn) : crew.homeCityId}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 text-[10px] font-mono">
                      <div
                        className={`px-2 py-1 rounded border ${
                          req.meetsNetWorth
                            ? 'bg-emerald-950/40 border-emerald-500/35 text-emerald-300'
                            : 'bg-zinc-950 border-white/[0.06] text-zinc-400'
                        }`}
                      >
                        {req.meetsNetWorth ? '✓' : '○'} NW: {crew.sponsorId === myActorId ? `$${(crew.netWorth / 1000).toFixed(0)}K` : req.meetsNetWorth ? 'READY' : '???'} / 250K
                      </div>
                      <div
                        className={`px-2 py-1 rounded border ${
                          req.meetsFirepower
                            ? 'bg-emerald-950/40 border-emerald-500/35 text-emerald-300'
                            : 'bg-zinc-950 border-white/[0.06] text-zinc-400'
                        }`}
                      >
                        {req.meetsFirepower ? '✓' : '○'} FP: {crew.sponsorId === myActorId ? crew.firepower : req.meetsFirepower ? 'READY' : '???'} / {DON_MEMBERSHIP_REQUIREMENTS.minFirepower}
                      </div>
                      <div
                        className={`px-2 py-1 rounded border ${
                          req.meetsAssets
                            ? 'bg-emerald-950/40 border-emerald-500/35 text-emerald-300'
                            : 'bg-zinc-950 border-white/[0.06] text-zinc-400'
                        }`}
                      >
                        {req.meetsAssets ? '✓' : '○'} {isAr ? 'منشآت:' : 'Sites:'} {req.activeAssetsCount} / 1
                      </div>
                      <div
                        className={`px-2 py-1 rounded border ${
                          req.meetsDays
                            ? 'bg-emerald-950/40 border-emerald-500/35 text-emerald-300'
                            : 'bg-zinc-950 border-white/[0.06] text-zinc-400'
                        }`}
                      >
                        {req.meetsDays ? '✓' : '○'} {isAr ? 'صمود:' : 'Age:'} {req.daysActive} / {DON_MEMBERSHIP_REQUIREMENTS.minSurvivalDays}d
                      </div>
                    </div>

                    <div className="text-[11px] text-zinc-400 italic">
                      {pendingPetition?.crewId === crew.id
                        ? isAr
                          ? `طلب انضمام للمجلس قيد التصويت الآن (${pendingPetition.requiredVotes}/${pendingPetition.totalVoters} أصوات مطلوبة)!`
                          : `Commission admission ballot active now (${pendingPetition.requiredVotes}/${pendingPetition.totalVoters} votes required)!`
                        : isAr
                        ? crew.lastActionAr
                        : crew.lastActionEn}
                    </div>

                    {isSponsoredByMe ? (
                      <div className="pt-2 border-t border-white/[0.06] space-y-2">
                        <div className="flex items-center justify-between text-[11px] font-mono">
                          <span className="text-emerald-300">
                            {isAr ? `الولاء: ${crew.sponsorLoyalty ?? 75}%` : `Loyalty: ${crew.sponsorLoyalty ?? 75}%`}
                          </span>
                          <span className={(crew.ambition ?? 0) >= 65 ? 'text-rose-400 font-bold' : 'text-amber-300'}>
                            {isAr ? `الطموح: ${crew.ambition ?? 20}%` : `Ambition: ${crew.ambition ?? 20}%`}
                          </span>
                        </div>
                        {onSetVassalTribute && (
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-[10px]">
                              <span className="text-zinc-300 font-semibold">
                                {isAr ? 'الضريبة المسحوبة من التابع:' : 'Tax Cut You Collect:'}
                              </span>
                              <span className="text-[9px] text-zinc-400">
                                {isAr ? 'الأقل يرفع الولاء' : 'Lower = higher loyalty'}
                              </span>
                            </div>
                            <div className="grid grid-cols-3 gap-1">
                              {SPONSORSHIP_CONFIG.tributeRates.map((rate) => {
                                const active = Math.abs((crew.tributeRate ?? 0.12) - rate) < 0.01;
                                const tag =
                                  rate <= 0.06
                                    ? isAr ? '+3 ولاء' : '+3 Loy'
                                    : rate >= 0.2
                                    ? isAr ? '-3 ولاء' : '-3 Loy'
                                    : isAr ? '+1 ولاء' : '+1 Loy';
                                return (
                                  <button
                                    key={rate}
                                    type="button"
                                    onClick={() => onSetVassalTribute(crew.id, rate)}
                                    className={`min-h-[34px] px-1.5 py-1 rounded text-[10px] font-mono font-bold border cursor-pointer flex flex-col items-center leading-tight ${
                                      active
                                        ? rate >= 0.2
                                          ? 'bg-rose-600 text-white border-rose-400'
                                          : 'bg-emerald-600 text-white border-emerald-400'
                                        : 'bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-zinc-600'
                                    }`}
                                  >
                                    <span>{Math.round(rate * 100)}%</span>
                                    <span className="text-[9px] opacity-85">{tag}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                        {modeCfg.allowKineticWarfare && onOrderProxyStrike && state.rivals.length > 0 && (() => {
                          const eligibleTargets = state.rivals.filter((rv) => !isCommissionGraceActive(synWorld.dons[rv.id], state.day));
                          const chosenTarget =
                            proxyTargetMap[crew.id] && eligibleTargets.some((rv) => rv.id === proxyTargetMap[crew.id])
                              ? proxyTargetMap[crew.id]
                              : eligibleTargets[0]?.id || '';
                          const chosenTargetDon = chosenTarget ? synWorld.dons[chosenTarget] : undefined;
                          const proxyCost = getProxyStrikeCost(chosenTargetDon);
                          const canProxy =
                            !isBlocked &&
                            !layingLow &&
                            proxyCdLeft === 0 &&
                            Boolean(chosenTarget) &&
                            totalWithChecking >= proxyCost;
                          return (
                            <div
                              data-vassal-proxy-box={crew.id}
                              className="pt-2 border-t border-white/[0.06] space-y-1.5"
                            >
                              <div className="flex items-center justify-between text-[10px] font-mono text-rose-300">
                                <span className="font-bold">
                                  {isAr ? 'ضربة بالوكالة (0% حرارة عليك)' : 'Proxy Strike (0% Heat on You)'}
                                </span>
                                {proxyCdLeft > 0 && (
                                  <span className="text-amber-300">CD {proxyCdLeft}d</span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5">
                                <select
                                  aria-label={isAr ? 'هدف الضربة بالوكالة' : 'Proxy strike target'}
                                  value={chosenTarget}
                                  onChange={(e) =>
                                    setProxyTargetMap((prev) => ({ ...prev, [crew.id]: e.target.value }))
                                  }
                                  className="flex-1 min-w-0 min-h-[34px] bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-1 text-[10.5px] text-zinc-100"
                                >
                                  {eligibleTargets.map((rv) => (
                                    <option key={rv.id} value={rv.id}>
                                      {isAr ? rv.nameAr : rv.nameEn}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  data-vassal-proxy-btn={crew.id}
                                  disabled={!canProxy}
                                  onClick={() => onOrderProxyStrike(crew.id, chosenTarget)}
                                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-rose-600/25 hover:bg-rose-600/40 disabled:opacity-35 text-rose-100 border border-rose-500/45 font-mono font-bold text-[10.5px] cursor-pointer shrink-0"
                                >
                                  {isAr
                                    ? `هجوم ($${Math.round(proxyCost / 1000)}K)`
                                    : `Strike ($${Math.round(proxyCost / 1000)}K)`}
                                </button>
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    ) : aiPatronDon ? (
                      <div className="pt-2 border-t border-white/[0.06] space-y-1.5">
                        <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400">
                          <span>
                            {isAr
                              ? `ولاء للراعي: ${crew.sponsorLoyalty ?? 75}%`
                              : `Patron Loyalty: ${crew.sponsorLoyalty ?? 75}%`}
                          </span>
                          <span>
                            {isAr
                              ? `الطموح: ${crew.ambition ?? 20}%`
                              : `Ambition: ${crew.ambition ?? 20}%`}
                          </span>
                        </div>
                        {onPoachVassal && (
                          <button
                            type="button"
                            data-crew-poach-btn={crew.id}
                            disabled={!canPoach}
                            title={
                              proxyCdLeft > 0
                                ? isAr
                                  ? `انتظار ${proxyCdLeft} يوم`
                                  : `Cooldown ${proxyCdLeft}d`
                                : isAr
                                ? 'تحريض التابع للانشقاق عن الدون المنافس (-30 ولاء / +25 طموح)'
                                : 'Incite vassal breakaway from rival Don (-30 Loy / +25 Amb)'
                            }
                            onClick={() => onPoachVassal(crew.id)}
                            className="w-full min-h-[34px] flex items-center justify-center gap-1.5 bg-amber-600/20 hover:bg-amber-600/35 disabled:opacity-35 text-amber-200 border border-amber-500/40 px-3 py-1.5 rounded-lg font-bold text-[11px] cursor-pointer"
                          >
                            <Flame className="w-3.5 h-3.5" />
                            <span>
                              {proxyCdLeft > 0
                                ? isAr
                                  ? `تحريض على الانشقاق (انتظار ${proxyCdLeft}ي)`
                                  : `Poach Vassal (CD ${proxyCdLeft}d)`
                                : isAr
                                ? `تحريض على الانشقاق ($${poachCost.toLocaleString('en-US')})`
                                : `Poach Vassal ($${poachCost.toLocaleString('en-US')})`}
                            </span>
                          </button>
                        )}
                      </div>
                    ) : (
                      onSponsorCrew && !hasLivePatron && (
                        <div className="pt-2 border-t border-white/[0.06]">
                          <button
                            type="button"
                            data-crew-sponsor-btn={crew.id}
                            disabled={!canSponsor}
                            onClick={() => onSponsorCrew(crew.id)}
                            className="w-full min-h-[34px] flex items-center justify-center gap-1.5 bg-emerald-600/20 hover:bg-emerald-600/35 disabled:opacity-35 text-emerald-200 border border-emerald-500/40 px-3 py-1.5 rounded-lg font-bold text-[11px] cursor-pointer"
                          >
                            <Handshake className="w-3.5 h-3.5" />
                            {atVassalCap
                              ? isAr
                                ? `الحد الأقصى للتابعين (${SPONSORSHIP_CONFIG.maxActiveVassals}/${SPONSORSHIP_CONFIG.maxActiveVassals})`
                                : `Max Vassals (${SPONSORSHIP_CONFIG.maxActiveVassals}/${SPONSORSHIP_CONFIG.maxActiveVassals})`
                              : !meetsSponsorNw
                              ? isAr
                                ? `يتطلب صافي ثروة $${(SPONSORSHIP_CONFIG.minPatronNetWorth / 1000).toFixed(0)}K`
                                : `Needs $${(SPONSORSHIP_CONFIG.minPatronNetWorth / 1000).toFixed(0)}K Net Worth`
                              : isAr
                              ? `رعاية وتبنّي ($${sponsorCost.toLocaleString('en-US')})`
                              : `Sponsor Crew ($${sponsorCost.toLocaleString('en-US')})`}
                          </button>
                        </div>
                      )
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* v4.7.0 Interactive Strategic Decision Builder (Ultimatum / Strike Planner / Sit-Down Treaty) */}
      {decisionModal && (
        <WarDecisionModal
          key={`${decisionModal.mode}-${decisionModal.targetRivalId}-${decisionModal.strikeType || ''}`}
          open
          mode={decisionModal.mode}
          targetRivalId={decisionModal.targetRivalId}
          initialStrikeType={decisionModal.strikeType}
          initialFacilityId={decisionModal.facilityId}
          state={state}
          lang={lang}
          myActorId={myActorId}
          onClose={() => setDecisionModal(null)}
          onSendCustomUltimatum={onSendCustomUltimatum}
          onExecutePlannedStrike={onExecutePlannedStrike}
          onExecutePeaceTreaty={onExecutePeaceTreaty}
        />
      )}
    </div>
  );
});

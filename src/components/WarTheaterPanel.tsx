import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Flame,
  Handshake,
  History,
  Skull,
  Swords,
  Trophy,
} from 'lucide-react';
import { CITY_MAP } from '../data/cities';
import { getActiveFirepower } from '../engine/combat';
import { normalizeSyndicateWorldState } from '../engine/syndicates';
import { CartelWar, GameState, Lang, WarStance } from '../engine/types';
import {
  getDonIntelProfile,
  getWarMomentumStatus,
  getWarReparationsAmount,
  getWarTruceCost,
  normalizeWarfareState,
  resolveWarActorName,
} from '../engine/warfare';
import { formatMoney } from '../utils/format';

interface WarTheaterPanelProps {
  state: GameState;
  lang: Lang;
  myActorId?: string;
  mode: 'player' | 'spectator';
  isBlocked?: boolean;
  totalWithChecking?: number;
  onNegotiateTruce?: (rivalId: string) => void;
  onDemandReparations?: (rivalId: string) => void;
  onSetWarStance?: (warId: string, stance: WarStance) => void;
  onOpenPeaceTreaty?: (rivalId: string) => void;
  onRespondPeaceOffer?: (choice: 'accept' | 'reject') => void;
  onRespondCallToArms?: (choice: 'accept' | 'decline') => void;
  onFocusDon?: (donId: string) => void;
}

export const WarTheaterPanel: React.FC<WarTheaterPanelProps> = ({
  state,
  lang,
  myActorId = 'player',
  mode,
  isBlocked = false,
  totalWithChecking = 0,
  onNegotiateTruce,
  onDemandReparations,
  onSetWarStance,
  onOpenPeaceTreaty,
  onRespondPeaceOffer,
  onRespondCallToArms,
  onFocusDon,
}) => {
  const isAr = lang === 'ar';
  const [expandedWarId, setExpandedWarId] = useState<string | null>(null);
  const [showArchive, setShowArchive] = useState<boolean>(false);

  const warfare = normalizeWarfareState(state.warfare);
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const playerFp = mode === 'player' ? getActiveFirepower(state) : 0;

  const liveWars = warfare.activeWars.filter((w) => {
    if (w.expiresDay < state.day) return false;
    if (mode === 'spectator') {
      return w.actorA !== 'player' && w.actorB !== 'player';
    }
    return true;
  });

  const warHistory = warfare.warHistory || [];
  const pendingPeaceOffer =
    mode === 'player' && warfare.pendingPeaceOffer && warfare.pendingPeaceOffer.expiresDay >= state.day
      ? warfare.pendingPeaceOffer
      : null;
  const pendingCta =
    mode === 'player' && warfare.pendingCallToArms && warfare.pendingCallToArms.expiresDay >= state.day
      ? warfare.pendingCallToArms
      : null;
  const activeIndemnities = (warfare.indemnities || []).filter((x) => x.expiresDay >= state.day);
  const activeNaps = (warfare.nonAggressionPacts || []).filter(
    (p) => p.expiresDay >= state.day && (mode === 'spectator' || p.actorA === myActorId || p.actorB === myActorId)
  );
  const hotWarzones = Object.entries(warfare.cityWarzone || {})
    .filter(([, v]) => v >= 40)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);

  if (
    mode === 'player' &&
    liveWars.length === 0 &&
    warHistory.length === 0 &&
    !pendingPeaceOffer &&
    !pendingCta &&
    activeIndemnities.length === 0 &&
    activeNaps.length === 0 &&
    hotWarzones.length === 0
  ) {
    return null;
  }

  const getActorCombatStats = (id: string) => {
    if (id === myActorId || id === 'player') {
      const activeAssets = (state.assets || []).filter((a) => a.sealedDaysLeft <= 0 && !a.mothballed).length;
      const totalAssets = (state.assets || []).length;
      return { fp: playerFp, activeAssets, totalAssets };
    }
    const don = world.dons[id];
    const activeAssets = don ? don.assets.filter((a) => a.sealedDaysLeft <= 0 && !a.mothballed).length : 0;
    const totalAssets = don ? don.assets.length : 0;
    if (mode === 'spectator') {
      return { fp: don?.firepower ?? 0, activeAssets, totalAssets };
    }
    const intel = don ? getDonIntelProfile(state, don.id, myActorId) : null;
    return {
      fp: intel ? intel.fpDisplay : '??? FP',
      activeAssets: intel && intel.level >= 2 ? activeAssets : '?',
      totalAssets: intel && intel.level >= 2 ? totalAssets : '?',
    };
  };

  const renderWarCard = (w: CartelWar) => {
    const isPlayerInvolved = w.actorA === myActorId || w.actorB === myActorId;
    const perspectiveId = isPlayerInvolved ? myActorId : w.actorA;
    const leftId = isPlayerInvolved ? myActorId : w.actorA;
    const rightId = leftId === w.actorA ? w.actorB : w.actorA;
    const leftIsA = leftId === w.actorA;

    const leftName = resolveWarActorName(state, leftId, myActorId);
    const rightName = resolveWarActorName(state, rightId, myActorId);
    const leftStats = getActorCombatStats(leftId);
    const rightStats = getActorCombatStats(rightId);

    const leftKia = leftIsA ? w.casualtiesA : w.casualtiesB;
    const rightKia = leftIsA ? w.casualtiesB : w.casualtiesA;
    const leftWins = leftIsA ? (w.battlesWonA ?? 0) : (w.battlesWonB ?? 0);
    const rightWins = leftIsA ? (w.battlesWonB ?? 0) : (w.battlesWonA ?? 0);
    const leftBurns = leftIsA ? (w.sitesBurnedA ?? 0) : (w.sitesBurnedB ?? 0);
    const rightBurns = leftIsA ? (w.sitesBurnedB ?? 0) : (w.sitesBurnedA ?? 0);
    const leftLoot = leftIsA ? (w.cashLootedA ?? 0) : (w.cashLootedB ?? 0);
    const rightLoot = leftIsA ? (w.cashLootedB ?? 0) : (w.cashLootedA ?? 0);
    const leftExh = leftIsA ? (w.exhaustionA ?? 0) : (w.exhaustionB ?? 0);
    const rightExh = leftIsA ? (w.exhaustionB ?? 0) : (w.exhaustionA ?? 0);
    const leftStance: WarStance = (leftIsA ? w.stanceA : w.stanceB) || 'guerrilla';
    const rightStance: WarStance = (leftIsA ? w.stanceB : w.stanceA) || 'guerrilla';
    const lastStanceDay = leftIsA ? (w.stanceChangedDayA ?? 0) : (w.stanceChangedDayB ?? 0);
    const stanceCdLeft = lastStanceDay > 0 ? Math.max(0, lastStanceDay + 3 - state.day) : 0;

    const momentum = getWarMomentumStatus(w, perspectiveId);
    const barLeftPct = Math.max(8, Math.min(92, Math.round((momentum.score + 100) / 2)));
    // BUG-2 Fix: Active wars are inclusive of expiresDay (expiresDay >= state.day), so remaining days = expiresDay - day + 1
    // (smooth monotonic countdown: 3d -> 2d -> 1d -> removed, never repeating 1d twice!).
    const daysLeft = Math.max(1, w.expiresDay - state.day + 1);
    const events = w.recentEvents || [];
    const expanded = expandedWarId === w.id;
    const truceCost = isPlayerInvolved ? getWarTruceCost(state, rightId, myActorId) : 0;
    const reparationsAmt =
      isPlayerInvolved && momentum.band === 'dominant'
        ? getWarReparationsAmount(state, rightId, myActorId)
        : 0;
    const aggressorLabel = w.aggressorId === leftId ? leftName : rightName;

    const bandClass =
      momentum.band === 'dominant'
        ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-200'
        : momentum.band === 'winning'
        ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
        : momentum.band === 'critical'
        ? 'bg-rose-600/35 border-rose-400/75 text-rose-100'
        : momentum.band === 'losing'
        ? 'bg-amber-600/25 border-amber-400/55 text-amber-200'
        : 'bg-zinc-800/90 border-zinc-600/70 text-zinc-200';

    return (
      <div
        key={w.id}
        data-war-theater-card={w.id}
        data-spectator-war-card={mode === 'spectator' ? w.id : undefined}
        className="rounded-xl bg-rose-950/20 border border-rose-500/40 p-3 space-y-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 min-w-0 font-black">
            <span className="text-emerald-200 truncate">
              {isAr ? leftName.ar : leftName.en}
            </span>
            <span className="text-[10px] font-mono text-rose-400 px-1.5 py-0.5 rounded bg-black/50 shrink-0">
              VS
            </span>
            <span className="text-rose-200 truncate">
              {isAr ? rightName.ar : rightName.en}
            </span>
          </div>
          <div className="flex items-center gap-1.5 font-mono text-[10px] shrink-0">
            <span
              data-war-momentum-badge={momentum.band}
              className={`px-1.5 py-0.5 rounded border font-bold ${bandClass}`}
            >
              {isAr ? momentum.labelAr : momentum.labelEn} ({momentum.score >= 0 ? `+${momentum.score}` : momentum.score})
            </span>
            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-zinc-300">
              <Clock className="w-2.5 h-2.5" />
              {daysLeft}d
            </span>
          </div>
        </div>

        <div className="space-y-1">
          <div
            dir="ltr"
            className="h-2.5 rounded-full bg-zinc-900 overflow-hidden flex border border-white/10 relative"
          >
            <div
              className="bg-gradient-to-r from-emerald-600 to-emerald-400 h-full transition-all"
              style={{ width: `${barLeftPct}%` }}
            />
            <div
              className="bg-gradient-to-r from-rose-500 to-rose-700 h-full transition-all"
              style={{ width: `${100 - barLeftPct}%` }}
            />
            <span className="absolute left-1/2 top-0 bottom-0 w-0.5 bg-white/50 -translate-x-1/2" />
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400">
            <span>
              {typeof leftStats.fp === 'number' ? `${leftStats.fp} FP` : leftStats.fp} • {leftStats.activeAssets}/{leftStats.totalAssets}{' '}
              {isAr ? 'منشأة نشطة' : 'active sites'}
            </span>
            <span>
              {typeof rightStats.fp === 'number' ? `${rightStats.fp} FP` : rightStats.fp} • {rightStats.activeAssets}/{rightStats.totalAssets}{' '}
              {isAr ? 'منشأة نشطة' : 'active sites'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[10px] font-mono">
          <div className="bg-zinc-950/85 border border-white/[0.06] rounded-lg px-2 py-1.5">
            <div className="text-zinc-500 flex items-center gap-1">
              <Trophy className="w-2.5 h-2.5 text-amber-400" />
              {isAr ? 'اشتباكات رابحة' : 'Clashes Won'}
            </div>
            <div className="font-bold text-zinc-100 mt-0.5">
              <span className="text-emerald-300">{leftWins}</span>
              <span className="text-zinc-500"> vs </span>
              <span className="text-rose-300">{rightWins}</span>
            </div>
          </div>

          <div className="bg-zinc-950/85 border border-white/[0.06] rounded-lg px-2 py-1.5">
            <div className="text-zinc-500 flex items-center gap-1">
              <Skull className="w-2.5 h-2.5 text-rose-400" />
              {isAr ? 'القتلى (KIA)' : 'Casualties (KIA)'}
            </div>
            <div className="font-bold text-zinc-100 mt-0.5">
              <span className="text-amber-300">{leftKia}</span>
              <span className="text-zinc-500"> vs </span>
              <span className="text-emerald-300">{rightKia}</span>
            </div>
          </div>

          <div className="bg-zinc-950/85 border border-white/[0.06] rounded-lg px-2 py-1.5">
            <div className="text-zinc-500 flex items-center gap-1">
              <Flame className="w-2.5 h-2.5 text-orange-400" />
              {isAr ? 'مصانع محروقة' : 'Sites Burned'}
            </div>
            <div className="font-bold text-zinc-100 mt-0.5">
              <span className="text-emerald-300">{leftBurns}</span>
              <span className="text-zinc-500"> vs </span>
              <span className="text-rose-300">{rightBurns}</span>
            </div>
          </div>

          <div className="bg-zinc-950/85 border border-white/[0.06] rounded-lg px-2 py-1.5">
            <div className="text-zinc-500">{isAr ? 'غنائم الحرب' : 'War Spoils'}</div>
            <div className="font-bold text-zinc-100 mt-0.5 truncate">
              <span className="text-emerald-300">{formatMoney(leftLoot)}</span>
              <span className="text-zinc-500"> / </span>
              <span className="text-rose-300">{formatMoney(rightLoot)}</span>
            </div>
          </div>
        </div>

        {/* v4.7.0 War Stance & Exhaustion Telemetry */}
        <div
          data-war-exhaustion-bar={w.id}
          className="rounded-lg bg-zinc-950/80 border border-white/[0.06] px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-zinc-400">
              {isAr ? 'الإرهاق الحربي:' : 'Exhaustion:'}{' '}
              <strong className={leftExh >= 65 ? 'text-rose-400' : 'text-amber-300'}>{leftExh}%</strong>
              <span className="text-zinc-600"> vs </span>
              <strong className={rightExh >= 65 ? 'text-emerald-400' : 'text-zinc-200'}>{rightExh}%</strong>
            </span>
            <span className="text-zinc-500">
              {isAr ? 'عقيدة الخصم:' : 'Enemy Stance:'}{' '}
              <strong className="text-rose-300 uppercase">{rightStance.replace('_', ' ')}</strong>
            </span>
          </div>
          {mode === 'player' && isPlayerInvolved && onSetWarStance && (
            <div className="inline-flex items-center gap-1">
              {(
                [
                  { id: 'blockade', ar: 'حصار', en: 'Blockade' },
                  { id: 'guerrilla', ar: 'عصابات', en: 'Guerrilla' },
                  { id: 'total_war', ar: 'شاملة', en: 'Total War' },
                ] as const
              ).map((stOpt) => (
                <button
                  key={stOpt.id}
                  type="button"
                  data-war-stance-btn={`${w.id}:${stOpt.id}`}
                  disabled={isBlocked || (stanceCdLeft > 0 && leftStance !== stOpt.id)}
                  title={stanceCdLeft > 0 ? (isAr ? `انتظار ${stanceCdLeft}ي` : `CD ${stanceCdLeft}d`) : undefined}
                  onClick={() => onSetWarStance(w.id, stOpt.id)}
                  className={`px-2 py-0.5 rounded border text-[9.5px] font-bold cursor-pointer transition disabled:opacity-35 ${
                    leftStance === stOpt.id
                      ? 'bg-amber-500 text-zinc-950 border-amber-300'
                      : 'bg-zinc-900 text-zinc-400 border-zinc-700 hover:text-zinc-100'
                  }`}
                >
                  {isAr ? stOpt.ar : stOpt.en}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/[0.06] text-[10.5px]">
          <div className="flex flex-wrap items-center gap-2 text-zinc-400 font-mono">
            <span>
              {isAr
                ? `بدأت ي${w.startedDay} • المعتدي: ${aggressorLabel.ar}`
                : `Started D${w.startedDay} • Aggressor: ${aggressorLabel.en}`}
            </span>
            {events.length > 0 && (
              <button
                type="button"
                onClick={() => setExpandedWarId((prev) => (prev === w.id ? null : w.id))}
                className="inline-flex items-center gap-0.5 text-amber-300 hover:text-amber-200 font-bold cursor-pointer"
              >
                <span>
                  {isAr ? `سجل المعارك (${events.length})` : `Dispatches (${events.length})`}
                </span>
                {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {onFocusDon && mode === 'player' && isPlayerInvolved && (
              <button
                type="button"
                onClick={() => onFocusDon(rightId)}
                className="px-2 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-bold text-[10px] cursor-pointer"
              >
                {isAr ? 'بطاقة الخصم' : 'Target Card'}
              </button>
            )}
            {mode === 'player' && isPlayerInvolved && reparationsAmt > 0 && onDemandReparations && (
              <button
                type="button"
                data-war-theater-reparations={rightId}
                disabled={isBlocked}
                onClick={() => onDemandReparations(rightId)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-35 text-zinc-950 font-mono font-black text-[10px] cursor-pointer transition"
              >
                <Trophy className="w-3 h-3" />
                <span>
                  {isAr
                    ? `فرض تعويضات (+$${reparationsAmt.toLocaleString('en-US')})`
                    : `Demand Reparations (+$${reparationsAmt.toLocaleString('en-US')})`}
                </span>
              </button>
            )}
            {mode === 'player' && isPlayerInvolved && onOpenPeaceTreaty && (
              <button
                type="button"
                data-war-theater-sitdown={rightId}
                disabled={isBlocked}
                onClick={() => onOpenPeaceTreaty(rightId)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/40 disabled:opacity-35 text-emerald-200 border border-emerald-500/45 font-mono font-bold text-[10px] cursor-pointer transition"
              >
                <Handshake className="w-3 h-3" />
                <span>{isAr ? 'مفاوضات سلام' : 'Sit-Down Treaty'}</span>
              </button>
            )}
            {mode === 'player' && isPlayerInvolved && onNegotiateTruce && (
              <button
                type="button"
                data-war-theater-truce={rightId}
                disabled={isBlocked || totalWithChecking < truceCost}
                onClick={() => onNegotiateTruce(rightId)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-35 text-zinc-100 border border-zinc-600 font-mono font-bold text-[10px] cursor-pointer transition"
              >
                <Handshake className="w-3 h-3 text-emerald-300" />
                <span>
                  {isAr
                    ? `هدنة ($${truceCost.toLocaleString('en-US')})`
                    : `Truce ($${truceCost.toLocaleString('en-US')})`}
                </span>
              </button>
            )}
          </div>
        </div>

        {expanded && events.length > 0 && (
          <div className="space-y-1 pt-1 border-t border-white/[0.06] font-mono text-[10px]">
            {events.map((ev, idx) => {
              const city = CITY_MAP[ev.cityId];
              return (
                <div
                  key={`${w.id}-ev-${idx}`}
                  className="bg-zinc-950/90 border border-white/[0.05] rounded-lg px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-1 text-zinc-300"
                >
                  <span>
                    <strong className="text-amber-300">[D{ev.day}]</strong>{' '}
                    {isAr ? ev.summaryAr : ev.summaryEn}
                  </span>
                  <span className="text-zinc-500">
                    {city ? (isAr ? city.nameAr : city.nameEn) : ev.cityId}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      data-war-theater="true"
      data-spectator-war-board={mode === 'spectator' ? 'true' : undefined}
      className="rounded-2xl bg-zinc-950/95 border border-rose-500/35 p-4 space-y-3 shadow-[0_8px_28px_rgba(0,0,0,0.45)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="font-black text-sm text-rose-200 flex items-center gap-2">
          <Swords className="w-4 h-4 text-rose-400" />
          <span>
            {mode === 'spectator'
              ? isAr
                ? `غرفة عمليات حروب العائلات الحية (${liveWars.length})`
                : `Live AI-vs-AI War Theater (${liveWars.length})`
              : isAr
              ? `غرفة عمليات الحرب الحية (${liveWars.length})`
              : `Live Cartel War Theater (${liveWars.length})`}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {warHistory.length > 0 && (
            <button
              type="button"
              data-war-archive-toggle="true"
              onClick={() => setShowArchive((v) => !v)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[10px] font-mono font-bold text-zinc-300 cursor-pointer"
            >
              <History className="w-3 h-3 text-amber-400" />
              <span>
                {isAr
                  ? `أرشيف الحروب (${warHistory.length})`
                  : `War Archive (${warHistory.length})`}
              </span>
            </button>
          )}
        </div>
      </div>

      {pendingCta && onRespondCallToArms && (
        <div
          data-war-call-to-arms={pendingCta.allyId}
          className="rounded-xl bg-amber-950/40 border border-amber-400/60 p-3 flex flex-wrap items-center justify-between gap-2.5"
        >
          <div className="space-y-0.5 min-w-0">
            <div className="font-black text-xs text-amber-200 flex items-center gap-1.5">
              <Swords className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                {isAr
                  ? `نداء دم (Call to Arms) من حليفك ${pendingCta.allyNameAr} ضد ${pendingCta.targetNameAr}!`
                  : `Blood Alliance Call to Arms! ${pendingCta.allyNameEn} calls you vs ${pendingCta.targetNameEn}!`}
              </span>
            </div>
            <p className="text-[11px] text-amber-100/80">
              {isAr
                ? `المهلة حتى اليوم ${pendingCta.expiresDay} — الوفاء يمنحك +65 شرف و+20 علاقة؛ الرفض يفسخ التحالف ويوسمك بالغادر 20 يومًا.`
                : `Deadline Day ${pendingCta.expiresDay} — Honoring grants +65 Honor & +20 rel; declining breaks alliance & marks Oathbreaker (20d).`}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-cta-accept="true"
              disabled={isBlocked}
              onClick={() => onRespondCallToArms('accept')}
              className="min-h-[34px] px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-35 text-zinc-950 font-black text-[11px] cursor-pointer transition"
            >
              {isAr ? 'الوفاء بالتحالف (+65 شرف)' : 'Honor Alliance (+65 Honor)'}
            </button>
            <button
              type="button"
              data-cta-decline="true"
              disabled={isBlocked}
              onClick={() => onRespondCallToArms('decline')}
              className="min-h-[34px] px-2.5 py-1 rounded-lg bg-rose-950/70 hover:bg-rose-900/70 disabled:opacity-35 text-rose-200 border border-rose-500/45 font-bold text-[11px] cursor-pointer transition"
            >
              {isAr ? 'تخلّي (غادر)' : 'Abandon (Oathbreaker)'}
            </button>
          </div>
        </div>
      )}

      {pendingPeaceOffer && onRespondPeaceOffer && (
        <div
          data-war-peace-offer={pendingPeaceOffer.fromRivalId}
          className="rounded-xl bg-emerald-950/35 border border-emerald-400/55 p-3 flex flex-wrap items-center justify-between gap-2.5"
        >
          <div className="space-y-0.5 min-w-0">
            <div className="font-black text-xs text-emerald-200 flex items-center gap-1.5">
              <Handshake className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                {isAr
                  ? `عرض سلام (Sit-Down) من ${pendingPeaceOffer.fromNameAr} (+$${pendingPeaceOffer.offerCash.toLocaleString('en-US')} • عدم اعتداء ${pendingPeaceOffer.nonAggressionDays}ي)`
                  : `Sit-Down Peace Offer from ${pendingPeaceOffer.fromNameEn} (+$${pendingPeaceOffer.offerCash.toLocaleString('en-US')} • ${pendingPeaceOffer.nonAggressionDays}d NAP)`}
              </span>
            </div>
            <p className="text-[11px] text-emerald-100/80">
              {isAr ? pendingPeaceOffer.reasonAr : pendingPeaceOffer.reasonEn}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-peace-offer-accept="true"
              disabled={isBlocked}
              onClick={() => onRespondPeaceOffer('accept')}
              className="min-h-[34px] px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-35 text-zinc-950 font-black text-[11px] cursor-pointer transition"
            >
              {isAr ? 'قبول التعويضات' : 'Accept Peace'}
            </button>
            <button
              type="button"
              data-peace-offer-reject="true"
              disabled={isBlocked}
              onClick={() => onRespondPeaceOffer('reject')}
              className="min-h-[34px] px-2.5 py-1 rounded-lg bg-rose-950/70 hover:bg-rose-900/70 disabled:opacity-35 text-rose-200 border border-rose-500/45 font-bold text-[11px] cursor-pointer transition"
            >
              {isAr ? 'رفض (مواصلة الحرب)' : 'Reject'}
            </button>
          </div>
        </div>
      )}

      {liveWars.length === 0 ? (
        <div className="rounded-xl bg-zinc-900/60 border border-white/[0.05] p-3 text-xs text-zinc-400">
          {mode === 'spectator'
            ? isAr
              ? 'الهدوء يسود الشوارع حاليًا — مرّر الأيام لترى اشتعال حروب العائلات وتصفيات المقرات.'
              : 'Cold truce across the atlas right now — advance days to watch rival Dons declare Blood Feuds and torch facilities.'
            : isAr
            ? 'لا توجد حروب مفتوحة نشطة حاليًا — يمكنك مراجعة أرشيف الحروب السابقة أعلاه.'
            : 'No open Blood Feuds active right now — expand War Archive above for past war records.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2.5">{liveWars.map(renderWarCard)}</div>
      )}

      {(activeIndemnities.length > 0 || activeNaps.length > 0 || hotWarzones.length > 0) && (
        <div
          data-war-treaties-strip="true"
          className="rounded-xl bg-zinc-900/75 border border-white/[0.07] px-3 py-2 flex flex-wrap items-center gap-2 text-[10px] font-mono"
        >
          {activeIndemnities.map((ind) => {
            const payer = resolveWarActorName(state, ind.payerId, myActorId);
            const leftD = Math.max(1, ind.expiresDay - state.day + 1);
            return (
              <span
                key={ind.id}
                data-active-indemnity={ind.payerId}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 font-bold"
              >
                {isAr
                  ? `جزية: +$${ind.dailyAmount.toLocaleString('en-US')}/ي من ${payer.ar} (${leftD}ي)`
                  : `Indemnity: +$${ind.dailyAmount.toLocaleString('en-US')}/d from ${payer.en} (${leftD}d)`}
              </span>
            );
          })}
          {activeNaps.map((p, idx) => {
            const otherId = p.actorA === myActorId ? p.actorB : p.actorA;
            const other = resolveWarActorName(state, otherId, myActorId);
            const leftD = Math.max(1, p.expiresDay - state.day + 1);
            return (
              <span
                key={`nap-${p.actorA}-${p.actorB}-${idx}`}
                data-active-nap={otherId}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-violet-950/60 border border-violet-500/40 text-violet-200 font-bold"
              >
                {isAr
                  ? `عدم اعتداء: ${other.ar} (${leftD}ي)`
                  : `NAP: ${other.en} (${leftD}d)`}
              </span>
            );
          })}
          {hotWarzones.map(([cid, pct]) => {
            const cObj = CITY_MAP[cid];
            return (
              <span
                key={`wz-${cid}`}
                data-war-theater-warzone={cid}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-bold ${
                  pct >= 65
                    ? 'bg-rose-950/75 border-rose-500/50 text-rose-200'
                    : 'bg-amber-950/60 border-amber-500/45 text-amber-200'
                }`}
              >
                <Flame className="w-2.5 h-2.5 shrink-0" />
                {isAr
                  ? `منطقة حرب ${cObj?.nameAr || cid}: ${pct}%`
                  : `Warzone ${cObj?.nameEn || cid}: ${pct}%`}
              </span>
            );
          })}
        </div>
      )}

      {showArchive && warHistory.length > 0 && (
        <div
          data-war-archive-list="true"
          className="pt-2 border-t border-white/[0.08] space-y-1.5"
        >
          <div className="text-[10.5px] font-mono font-bold text-zinc-400">
            {isAr ? 'سجل الحروب المنتهية:' : 'Concluded Cartel Wars:'}
          </div>
          <div className="space-y-1.5 max-h-48 overflow-y-auto pe-1">
            {warHistory.map((h) => (
              <div
                key={h.id}
                className="rounded-lg bg-zinc-900/75 border border-white/[0.06] px-3 py-2 text-[11px] flex flex-wrap items-center justify-between gap-1.5"
              >
                <span className="text-zinc-200">{isAr ? h.summaryAr : h.summaryEn}</span>
                <span className="text-[10px] font-mono text-zinc-500 shrink-0">
                  D{h.startedDay}–D{h.endedDay}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

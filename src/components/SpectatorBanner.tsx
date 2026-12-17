import React from 'react';
import { Crown, Eye, FastForward, Pause, Play, RotateCcw, Skull, Swords } from 'lucide-react';
import { GameState, Lang } from '../engine/types';
import { AutoAdvanceSpeed } from '../hooks/useAutoAdvance';

interface SpectatorBannerProps {
  state: GameState;
  lang: Lang;
  autoPlaying: boolean;
  speedMult: AutoAdvanceSpeed;
  onStepDay: () => void;
  onStepWeek: () => void;
  onStepMonth: () => void;
  onToggleAutoPlay: () => void;
  onChangeSpeed: (speed: AutoAdvanceSpeed) => void;
  onStartNewRun: () => void;
  onContinueEndless?: () => void;
}

const SPEEDS: readonly AutoAdvanceSpeed[] = [1, 4, 10];

export const SpectatorBanner: React.FC<SpectatorBannerProps> = ({
  state,
  lang,
  autoPlaying,
  speedMult,
  onStepDay,
  onStepWeek,
  onStepMonth,
  onToggleAutoPlay,
  onChangeSpeed,
  onStartNewRun,
  onContinueEndless,
}) => {
  if (!state.spectatorMode) return null;
  const isAr = lang === 'ar';
  const deadlineReached = state.maxDays !== null && state.day >= state.maxDays;
  const aliveDons = Object.keys(state.syndicateWorld?.dons || {}).length;
  const fallenDons = (state.syndicateWorld?.fallenSyndicates || []).length;
  const activeAiWars = (state.warfare?.activeWars || []).filter(
    (w) => w.expiresDay >= state.day && w.actorA !== 'player' && w.actorB !== 'player'
  ).length;
  const godfatherName = isAr
    ? state.council.godfatherNameAr
    : state.council.godfatherNameEn;

  return (
    <div
      data-spectator-banner="true"
      className="max-w-7xl mx-auto px-2.5 sm:px-4 pt-3"
    >
      <div className="rounded-2xl border border-violet-400/55 bg-gradient-to-r from-violet-950/90 via-zinc-950/95 to-rose-950/75 px-3.5 py-2.5 shadow-[0_0_24px_rgba(139,92,246,0.22)] flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-violet-500/25 border border-violet-300/60 text-violet-100 font-black">
            <Eye className="w-3.5 h-3.5 text-violet-200 animate-pulse" />
            {isAr ? 'وضع المشاهد الحي (AI vs AI)' : 'LIVE SPECTATOR MODE (AI vs AI)'}
          </span>
          {state.spectatorReason === 'post_defeat' && (
            <span className="text-[10.5px] font-mono text-rose-200 bg-rose-950/70 border border-rose-500/40 px-2 py-0.5 rounded-md">
              {isAr
                ? `متابعة بعد السقوط (ي${state.spectatorStartedDay ?? state.day})`
                : `Post-Defeat Observer (D${state.spectatorStartedDay ?? state.day})`}
            </span>
          )}
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-zinc-200">
            <span className="inline-flex items-center gap-1 text-amber-300">
              <Crown className="w-3.5 h-3.5 shrink-0" />
              {godfatherName}
            </span>
            <span className="text-zinc-500">•</span>
            <span className="text-emerald-300">
              {isAr ? `أحياء: ${aliveDons}` : `Alive: ${aliveDons}`}
            </span>
            <span className="inline-flex items-center gap-0.5 text-rose-300">
              <Swords className="w-3 h-3 shrink-0" />
              {isAr ? `حروب: ${activeAiWars}` : `Wars: ${activeAiWars}`}
            </span>
            <span className="inline-flex items-center gap-0.5 text-zinc-400">
              <Skull className="w-3 h-3 shrink-0" />
              {isAr ? `سقطوا: ${fallenDons}` : `Fallen: ${fallenDons}`}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            data-spectator-step="1"
            disabled={deadlineReached}
            onClick={onStepDay}
            className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 disabled:opacity-35 border border-zinc-700 text-zinc-100 font-mono font-bold text-[11px] cursor-pointer transition"
          >
            {isAr ? '+1 يوم' : '+1d'}
          </button>
          <button
            type="button"
            data-spectator-step="7"
            disabled={deadlineReached}
            onClick={onStepWeek}
            className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 disabled:opacity-35 border border-zinc-700 text-zinc-100 font-mono font-bold text-[11px] cursor-pointer transition"
          >
            {isAr ? '+7 أيام' : '+7d'}
          </button>
          <button
            type="button"
            data-spectator-step="30"
            disabled={deadlineReached}
            onClick={onStepMonth}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 disabled:opacity-35 border border-violet-500/45 text-violet-200 font-mono font-bold text-[11px] cursor-pointer transition"
          >
            <FastForward className="w-3 h-3" />
            {isAr ? '+30 يوم' : '+30d'}
          </button>

          {deadlineReached && onContinueEndless ? (
            <button
              type="button"
              data-spectator-banner-continue="true"
              onClick={onContinueEndless}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black text-[11px] cursor-pointer transition"
            >
              {isAr ? 'متابعة ∞' : 'Continue ∞'}
            </button>
          ) : (
            <button
              type="button"
              data-spectator-autoplay="true"
              disabled={deadlineReached}
              onClick={onToggleAutoPlay}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-bold text-[11px] disabled:opacity-35 cursor-pointer transition ${
                autoPlaying
                  ? 'bg-rose-600/85 hover:bg-rose-500 border-rose-300/70 text-white'
                  : 'bg-violet-600/85 hover:bg-violet-500 border-violet-300/70 text-white'
              }`}
            >
              {autoPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              <span>{autoPlaying ? (isAr ? 'إيقاف' : 'Pause') : isAr ? 'تشغيل' : 'Auto'}</span>
            </button>
          )}

          <div className="inline-flex items-center rounded-lg bg-zinc-950/90 border border-zinc-800 p-0.5 font-mono text-[10px]">
            {SPEEDS.map((sp) => (
              <button
                key={sp}
                type="button"
                data-spectator-speed={sp}
                onClick={() => onChangeSpeed(sp)}
                className={`px-1.5 py-1 rounded-md font-bold cursor-pointer transition ${
                  speedMult === sp
                    ? 'bg-violet-500 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {sp}×
              </button>
            ))}
          </div>

          <button
            type="button"
            data-spectator-exit="true"
            onClick={onStartNewRun}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 text-white font-bold text-[11px] cursor-pointer transition"
          >
            <RotateCcw className="w-3 h-3" />
            <span>{isAr ? 'جولة جديدة' : 'New Run'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

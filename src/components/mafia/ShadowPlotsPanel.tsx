import React, { useState } from 'react';
import { Eye, Flame, Radio, ShieldAlert, Skull, UserX, Zap } from 'lucide-react';
import { normalizeSyndicateWorldState } from '../../engine/syndicates';
import { GameState, Lang, SecretPlotKind } from '../../engine/types';
import { getAgencySuppression } from '../../engine/wanted';
import {
  PLOTS4_CONFIG,
  getSecretPlotCost,
  normalizeWarfareState,
} from '../../engine/warfare';

interface Props {
  state: GameState;
  lang: Lang;
  myActorId?: string;
  isBlocked?: boolean;
  layingLow?: boolean;
  onInitiatePlot?: (payload: {
    kind: SecretPlotKind;
    targetDonId: string;
    coConspiratorIds?: string[];
  }) => void;
  onExecutePlot?: (plotId: string) => void;
  onCancelPlot?: (plotId: string) => void;
  onManageCartelMole?: (targetDonId: string, action: 'cover_tracks' | 'extract') => void;
  onWeaponizeLawMole?: (targetDonId: string, agency: 'fbi' | 'customs_dea') => void;
}

const PLOT_META: Record<
  SecretPlotKind,
  { nameAr: string; nameEn: string; descAr: string; descEn: string; danger?: boolean }
> = {
  red_wedding: {
    nameAr: 'الزفاف الأحمر (كمين القمة الغادر)',
    nameEn: 'The Red Wedding (Summit Ambush)',
    descAr: 'يستهدف أي دون (حتى حليف الدم!): -38% قوة، نهب 28% كاش + حرق أكبر منشأة • الثمن: ثأر دم 30ي، غادر 30ي، -250 سمعة!',
    descEn: 'Targets ANY Don (even Blood Allies!): -38% FP, 28% cash siphon & torches top site • Price: 30d Blood Vendetta, 30d Oathbreaker, -250 Honor!',
    danger: true,
  },
  buy_capo: {
    nameAr: 'شراء كابو / قلب ولاء تابع',
    nameEn: 'Buy Capo / Subvert Vassal',
    descAr: 'إذا كان للهدف تابع يقلبه لصفك فورًا؛ وإلا يشتري كابو بالداخل يقص دفاع حامياته -40% لمدة 5 أيام!',
    descEn: 'Flips one of the target’s Vassals directly to you, or buys an insider Capo (-40% garrison defense for 5d)!',
  },
  subvert_vassal: {
    nameAr: 'انشقاق تابع داخلي',
    nameEn: 'Vassal Subversion',
    descAr: 'يقلب ولاء تابع العدو لصفك.',
    descEn: 'Flips an enemy Vassal to your banner.',
  },
  secret_funding: {
    nameAr: 'تمويل سري بالوكالة (فوري)',
    nameEn: 'Secret Proxy Funding (Instant)',
    descAr: 'إرسال كاش وسلاح (+35 FP و+15 علاقة) سرًا لأي دون — خطر انكشاف إذا كان يحارب حليفك!',
    descEn: 'Clandestinely send cash & arms (+35 FP & +15 rel) to any Don — exposure risk if fighting your ally!',
  },
  council_coup: {
    nameAr: 'ليلة السكاكين الطويلة (انقلاب العرّاب)',
    nameEn: 'Night of the Long Knives (Coup)',
    descAr: 'تجنيد دونَين+ متآمرين ضد العرّاب الحالي لفرض انتخابات طارئة بأصوات متآمرين مضمونة لك!',
    descEn: 'Recruit 2+ friendly Dons against the sitting AI Godfather to trigger a Snap Election with locked votes!',
    danger: true,
  },
};

export const ShadowPlotsPanel: React.FC<Props> = ({
  state,
  lang,
  myActorId = 'player',
  isBlocked = false,
  layingLow = false,
  onInitiatePlot,
  onExecutePlot,
  onCancelPlot,
  onManageCartelMole,
  onWeaponizeLawMole,
}) => {
  const isAr = lang === 'ar';
  const [plotKind, setPlotKind] = useState<SecretPlotKind>('buy_capo');
  const [targetId, setTargetId] = useState<string>(state.rivals[0]?.id || '');
  const [confirmExecId, setConfirmExecId] = useState<string | null>(null);
  const [lawMoleTargetId, setLawMoleTargetId] = useState<string>(state.rivals[0]?.id || '');

  const wf = normalizeWarfareState(state.warfare);
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const effectiveTargetId =
    plotKind === 'council_coup'
      ? state.council.godfatherId !== myActorId && world.dons[state.council.godfatherId]
        ? state.council.godfatherId
        : state.rivals[0]?.id || ''
      : world.dons[targetId]
      ? targetId
      : state.rivals[0]?.id || '';
  const effectiveLawTarget = world.dons[lawMoleTargetId]
    ? lawMoleTargetId
    : state.rivals[0]?.id || '';

  const totalFunds = state.dirtyCash + state.cleanCash + state.bank.checking;
  const allActivePlots = wf.activePlots || [];
  const activePlots = allActivePlots.filter((p) => p.initiatorId === myActorId);
  const exposedIncomingPlots = allActivePlots.filter(
    (p) => p.initiatorId !== myActorId && p.targetId === myActorId && Boolean(p.exposed)
  );
  const plotCost = effectiveTargetId ? getSecretPlotCost(state, plotKind, effectiveTargetId) : 0;

  const friendlyCoupDons = Object.values(world.dons).filter(
    (d) => d.id !== state.council.godfatherId && (d.relation >= 15 || Boolean(d.bribedForElection))
  );
  const canLaunchCoup =
    plotKind !== 'council_coup' ||
    (state.council.godfatherId !== myActorId &&
      friendlyCoupDons.length >= PLOTS4_CONFIG.councilCoupMinCoConspirators);

  const opsLocked = isBlocked || layingLow;
  const canLaunchPlot =
    !opsLocked &&
    Boolean(onInitiatePlot) &&
    Boolean(effectiveTargetId) &&
    activePlots.length < PLOTS4_CONFIG.maxActivePlots &&
    totalFunds >= plotCost &&
    canLaunchCoup &&
    !activePlots.some((p) => p.kind === plotKind && p.targetId === effectiveTargetId);

  const activeCartelMoles = Object.values(wf.donIntel || {}).filter(
    (rec) => rec.moleUntilDay > state.day && Boolean(world.dons[rec.donId])
  );
  const hasFbiMole = getAgencySuppression(state, 'fbi') > 0;
  const hasDeaMole = getAgencySuppression(state, 'customs_dea') > 0;
  const proxyCdLeft = Math.max(0, (wf.proxyStrikeCooldownUntil ?? 1) - state.day);

  return (
    <div
      data-mafia-shadow-panel="true"
      className="space-y-3 text-xs"
    >
      {/* Active Conspiracies + Launch New Conspiracy */}
      <div className="rounded-2xl border border-fuchsia-500/30 bg-zinc-950/90 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-black text-fuchsia-300 flex items-center gap-1.5 text-xs uppercase tracking-wider">
            <Skull className="w-4 h-4 shrink-0" />
            <span>
              {isAr
                ? `المؤامرات السرية والخيانات (${activePlots.length}/${PLOTS4_CONFIG.maxActivePlots})`
                : `Shadow Conspiracies & Betrayals (${activePlots.length}/${PLOTS4_CONFIG.maxActivePlots})`}
            </span>
          </div>
          <span className="text-[10px] font-mono text-zinc-400">
            {isAr ? 'الزفاف الأحمر • شراء كابو • تمويل سري • انقلاب' : 'Red Wedding • Capo • Secret Funding • Coup'}
          </span>
        </div>

        {/* Exposed Incoming AI Conspiracies (Counter-Intel Alert — hidden plots never leak!) */}
        {exposedIncomingPlots.length > 0 && (
          <div className="space-y-2">
            {exposedIncomingPlots.map((plot) => {
              const plotter = world.dons[plot.initiatorId];
              const meta = PLOT_META[plot.kind];
              const daysLeft = Math.max(0, plot.readyDay - state.day);
              return (
                <div
                  key={plot.id}
                  data-incoming-ai-plot={plot.id}
                  className="rounded-xl border border-rose-500/55 bg-rose-950/35 p-3 flex items-center justify-between gap-2.5"
                >
                  <div className="flex items-start gap-2 min-w-0">
                    <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="font-black text-rose-200 text-xs">
                        {isAr ? 'مؤامرة معادية مكشوفة ضدك!' : 'EXPOSED ENEMY CONSPIRACY!'}
                      </div>
                      <div className="text-[11px] text-rose-200/85">
                        {isAr
                          ? `${plotter?.nameAr || plot.initiatorId} يُعدّ «${meta.nameAr}» ضد عصابتك — مخبرك جاهز لإحباط الضربة.`
                          : `${plotter?.nameEn || plot.initiatorId} is plotting "${meta.nameEn}" against you — your mole will foil cash theft.`}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono text-[10px] font-black px-2 py-0.5 rounded bg-rose-500/20 text-rose-200 border border-rose-400/45 shrink-0">
                    {daysLeft <= 0 ? (isAr ? 'اليوم!' : 'TODAY!') : isAr ? `${daysLeft}ي` : `${daysLeft}d`}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* Active Plots List */}
        {activePlots.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {activePlots.map((plot) => {
              const targetDon = world.dons[plot.targetId];
              const meta = PLOT_META[plot.kind];
              const isReady = state.day >= plot.readyDay;
              return (
                <div
                  key={plot.id}
                  data-active-plot={plot.id}
                  className="rounded-xl border border-fuchsia-500/40 bg-fuchsia-950/20 p-3 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-black text-fuchsia-200 text-xs">
                        {isAr ? meta.nameAr : meta.nameEn}
                      </div>
                      <div className="text-[10px] text-zinc-400">
                        {isAr ? 'الهدف:' : 'Target:'}{' '}
                        <strong className="text-zinc-100">
                          {isAr ? targetDon?.nameAr || plot.targetId : targetDon?.nameEn || plot.targetId}
                        </strong>
                      </div>
                    </div>
                    <span
                      className={`font-mono text-[10px] font-black px-2 py-0.5 rounded ${
                        isReady
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/45'
                          : 'bg-amber-500/15 text-amber-300 border border-amber-400/35'
                      }`}
                    >
                      {isReady
                        ? isAr
                          ? 'جاهز للتنفيذ!'
                          : 'READY!'
                        : isAr
                        ? `ي${plot.readyDay - state.day}`
                        : `${plot.readyDay - state.day}d`}
                    </span>
                  </div>

                  {/* Secrecy Meter */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span className="text-zinc-400">{isAr ? 'السرية (Secrecy)' : 'Plot Secrecy'}</span>
                      <span className={plot.secrecyPct >= 65 ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                        {plot.secrecyPct}%
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-zinc-900 overflow-hidden">
                      <div
                        className={plot.secrecyPct >= 65 ? 'h-full bg-emerald-500' : 'h-full bg-rose-500'}
                        style={{ width: `${plot.secrecyPct}%` }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    {onExecutePlot && (
                      <button
                        type="button"
                        data-execute-plot={plot.id}
                        disabled={!isReady || opsLocked}
                        onClick={() => {
                          if (meta.danger && confirmExecId !== plot.id) {
                            setConfirmExecId(plot.id);
                          } else {
                            setConfirmExecId(null);
                            onExecutePlot(plot.id);
                          }
                        }}
                        className={`min-h-[34px] rounded-lg border font-bold text-[10.5px] cursor-pointer transition disabled:opacity-35 ${
                          confirmExecId === plot.id
                            ? 'bg-rose-600 border-rose-300 text-white'
                            : 'bg-fuchsia-600/25 hover:bg-fuchsia-600/40 border-fuchsia-400/50 text-fuchsia-100'
                        }`}
                      >
                        {confirmExecId === plot.id
                          ? isAr
                            ? 'تأكيد التنفيذ الآن؟'
                            : 'Confirm Strike?'
                          : isAr
                          ? 'تنفيذ المؤامرة'
                          : 'Execute Plot'}
                      </button>
                    )}
                    {onCancelPlot && (
                      <button
                        type="button"
                        disabled={isBlocked}
                        onClick={() => onCancelPlot(plot.id)}
                        className="min-h-[34px] rounded-lg bg-zinc-900 hover:bg-zinc-800 disabled:opacity-35 border border-zinc-700 text-zinc-300 font-bold text-[10.5px] cursor-pointer transition"
                      >
                        {isAr ? 'إلغاء (استرداد 40%)' : 'Abort (40% Refund)'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Initiate New Plot Drawer */}
        {onInitiatePlot && state.rivals.length > 0 && (
          <div className="rounded-xl bg-zinc-900/75 border border-white/[0.06] p-3 space-y-2.5">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 font-mono text-[10px]">
              {(['red_wedding', 'buy_capo', 'subvert_vassal', 'secret_funding', 'council_coup'] as SecretPlotKind[]).map(
                (k) => (
                  <button
                    key={k}
                    type="button"
                    data-plot-kind-btn={k}
                    onClick={() => setPlotKind(k)}
                    className={`min-h-[36px] px-2 py-1 rounded-lg border font-bold cursor-pointer transition ${
                      plotKind === k
                        ? 'bg-fuchsia-600/30 border-fuchsia-400 text-fuchsia-100'
                        : 'bg-zinc-950 border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {k === 'red_wedding'
                      ? isAr
                        ? 'الزفاف الأحمر'
                        : 'Red Wedding'
                      : k === 'buy_capo'
                      ? isAr
                        ? 'شراء كابو'
                        : 'Buy Capo'
                      : k === 'subvert_vassal'
                      ? isAr
                        ? 'انشقاق تابع'
                        : 'Flip Vassal'
                      : k === 'secret_funding'
                      ? isAr
                        ? 'تمويل سري'
                        : 'Secret Fund'
                      : isAr
                      ? 'انقلاب العرّاب'
                      : 'Council Coup'}
                  </button>
                )
              )}
            </div>

            <p className="text-[11px] text-zinc-300 leading-snug bg-zinc-950/90 border border-white/[0.05] rounded-lg px-2.5 py-2">
              {isAr ? PLOT_META[plotKind].descAr : PLOT_META[plotKind].descEn}
            </p>

            <div className="flex flex-col sm:flex-row gap-2">
              {plotKind !== 'council_coup' ? (
                <select
                  value={effectiveTargetId}
                  onChange={(e) => setTargetId(e.target.value)}
                  className="flex-1 min-h-[38px] bg-zinc-950 border border-white/[0.12] rounded-lg px-2.5 py-1.5 text-base md:text-xs text-zinc-100"
                >
                  {state.rivals.map((r) => (
                    <option key={r.id} value={r.id}>
                      {isAr ? r.nameAr : r.nameEn}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="flex-1 min-h-[38px] rounded-lg bg-zinc-950 border border-white/[0.1] px-2.5 py-2 text-[11px] text-amber-200 flex items-center">
                  {state.council.godfatherId === myActorId
                    ? isAr
                      ? 'أنت العرّاب بالفعل!'
                      : 'You already hold the Godfather Chair!'
                    : isAr
                    ? `الهدف: العرّاب ${state.council.godfatherNameAr} • متآمرون متاحون: ${friendlyCoupDons.length}/2`
                    : `Target: Godfather ${state.council.godfatherNameEn} • Ready Conspirators: ${friendlyCoupDons.length}/2`}
                </div>
              )}

              <button
                type="button"
                data-launch-plot-btn="true"
                disabled={!canLaunchPlot}
                onClick={() =>
                  effectiveTargetId &&
                  onInitiatePlot({
                    kind: plotKind,
                    targetDonId: effectiveTargetId,
                    ...(plotKind === 'council_coup'
                      ? { coConspiratorIds: friendlyCoupDons.slice(0, 3).map((d) => d.id) }
                      : {}),
                  })
                }
                className="min-h-[38px] px-4 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 disabled:opacity-35 text-white font-black text-[11px] flex items-center justify-center gap-1.5 cursor-pointer transition shrink-0"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>
                  {isAr
                    ? `إطلاق المؤامرة ($${plotCost.toLocaleString('en-US')})`
                    : `Launch Plot ($${plotCost.toLocaleString('en-US')})`}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Cartel Moles Exposure Roster + Weaponize Law Mole */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Active Cartel Moles */}
        <div className="rounded-2xl border border-sky-500/25 bg-zinc-950/90 p-3.5 space-y-2.5">
          <div className="font-black text-sky-300 flex items-center gap-1.5 text-xs uppercase tracking-wider">
            <Eye className="w-4 h-4 shrink-0" />
            <span>
              {isAr
                ? `مخبرو الكارتيلات المزروعون (${activeCartelMoles.length})`
                : `Active Cartel Moles (${activeCartelMoles.length})`}
            </span>
          </div>
          {activeCartelMoles.length === 0 ? (
            <p className="text-[11px] text-zinc-500">
              {isAr
                ? 'لا يوجد مخبرون مزروعون داخل عائلات المنافسين — ازرع مخبرًا من بطاقة أي دون.'
                : 'No active Cartel Moles — plant one on any rival Don card to unlock Lv.3 Intel & espionage.'}
            </p>
          ) : (
            <div className="space-y-2">
              {activeCartelMoles.map((rec) => {
                const don = world.dons[rec.donId];
                const exp = Math.round(rec.moleExposure ?? 0);
                const coverCost = Math.max(
                  PLOTS4_CONFIG.cartelMoleCoverBaseCost,
                  Math.round((Math.max(50_000, don?.netWorth ?? 50_000) * 0.025) / 500) * 500
                );
                return (
                  <div
                    key={rec.donId}
                    className="rounded-xl border border-sky-500/30 bg-zinc-900/75 p-2.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-bold text-zinc-100">
                        {isAr ? rec.moleCodenameAr || don?.nameAr : rec.moleCodenameEn || don?.nameEn} (
                        {isAr ? don?.nameAr : don?.nameEn})
                      </span>
                      <span className="font-mono text-[10px] text-sky-300">
                        {rec.moleUntilDay - state.day}
                        {isAr ? 'ي' : 'd'} • Exp {exp}%
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-zinc-950 overflow-hidden">
                      <div
                        className={exp >= 75 ? 'h-full bg-rose-500' : 'h-full bg-sky-400'}
                        style={{ width: `${Math.min(100, exp)}%` }}
                      />
                    </div>
                    {onManageCartelMole && (
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          disabled={opsLocked || exp === 0 || totalFunds < coverCost}
                          onClick={() => onManageCartelMole(rec.donId, 'cover_tracks')}
                          className="min-h-[32px] rounded-lg bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-35 border border-sky-400/40 text-sky-200 font-bold text-[10px] cursor-pointer"
                        >
                          {isAr
                            ? `تغطية الأثر ($${coverCost.toLocaleString('en-US')})`
                            : `Cover ($${coverCost.toLocaleString('en-US')})`}
                        </button>
                        <button
                          type="button"
                          disabled={isBlocked}
                          onClick={() => onManageCartelMole(rec.donId, 'extract')}
                          className="min-h-[32px] rounded-lg bg-zinc-900 hover:bg-rose-950/50 disabled:opacity-35 border border-zinc-700 text-zinc-300 font-bold text-[10px] inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <UserX className="w-3 h-3" />
                          {isAr ? 'سحب بأمان' : 'Extract'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Cross-Pillar Synergy: Weaponize Law Mole (FBI / DEA) */}
        <div className="rounded-2xl border border-amber-500/25 bg-zinc-950/90 p-3.5 space-y-2.5">
          <div className="font-black text-amber-300 flex items-center gap-1.5 text-xs uppercase tracking-wider">
            <Radio className="w-4 h-4 shrink-0" />
            <span>
              {isAr
                ? 'تسليح جواسيس القانون ضد الدونات (0 عقوبة شرف!)'
                : 'Weaponize Law Moles vs Rival Dons (0 Infamy!)'}
            </span>
          </div>
          {!hasFbiMole && !hasDeaMole ? (
            <div className="flex items-start gap-2 text-[11px] text-zinc-500">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-zinc-600" />
              <span>
                {isAr
                  ? 'يتطلب زرع جاسوس في الـ FBI أو الجمارك (DEA) من تبويب القانون أولاً لتوجيه مداهمات فيدرالية نظيفة على منافسيك دون أي عقوبة شرف!'
                  : 'Plant an FBI or DEA Mole in the Law tab first to direct clean enforcement raids onto rival Dons with ZERO Mafia Infamy!'}
              </span>
            </div>
          ) : (
            <div className="space-y-2">
              <select
                value={effectiveLawTarget}
                onChange={(e) => setLawMoleTargetId(e.target.value)}
                className="w-full min-h-[36px] bg-zinc-950 border border-white/[0.12] rounded-lg px-2.5 py-1 text-base md:text-xs text-zinc-100"
              >
                {state.rivals.map((r) => (
                  <option key={r.id} value={r.id}>
                    {isAr ? r.nameAr : r.nameEn}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-1.5">
                {hasFbiMole && onWeaponizeLawMole && (
                  <button
                    type="button"
                    data-weaponize-law-mole="fbi"
                    disabled={opsLocked || proxyCdLeft > 0 || !effectiveLawTarget}
                    onClick={() => onWeaponizeLawMole(effectiveLawTarget, 'fbi')}
                    className="min-h-[36px] rounded-lg bg-amber-500/20 hover:bg-amber-500/35 disabled:opacity-35 border border-amber-400/45 text-amber-100 font-bold text-[10.5px] cursor-pointer"
                  >
                    {isAr ? 'مداهمة FBI (+32% Heat)' : 'FBI Raid (+32% Heat)'}
                  </button>
                )}
                {hasDeaMole && onWeaponizeLawMole && (
                  <button
                    type="button"
                    data-weaponize-law-mole="customs_dea"
                    disabled={opsLocked || proxyCdLeft > 0 || !effectiveLawTarget}
                    onClick={() => onWeaponizeLawMole(effectiveLawTarget, 'customs_dea')}
                    className="min-h-[36px] rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 disabled:opacity-35 border border-emerald-400/45 text-emerald-100 font-bold text-[10.5px] cursor-pointer"
                  >
                    {isAr ? 'تفتيش DEA (+32% Heat)' : 'DEA Sweep (+32% Heat)'}
                  </button>
                )}
              </div>
              {proxyCdLeft > 0 && (
                <div className="text-[10px] font-mono text-amber-300 flex items-center gap-1">
                  <Flame className="w-3 h-3" />
                  {isAr ? `انتظار عمليات الظل: ${proxyCdLeft}ي` : `Shadow Ops CD: ${proxyCdLeft}d`}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

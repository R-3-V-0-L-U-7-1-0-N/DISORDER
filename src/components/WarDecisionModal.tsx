import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Crosshair,
  Eye,
  Flame,
  Gavel,
  Handshake,
  Scale,
  Shield,
  Skull,
  Swords,
} from 'lucide-react';
import { ASSET_BLUEPRINT_MAP } from '../data/assets';
import { CITY_MAP } from '../data/cities';
import { normalizeSyndicateWorldState } from '../engine/syndicates';
import {
  CustomUltimatumPayload,
  GameState,
  Lang,
  PeaceTreatyPayload,
  PlannedStrikePayload,
  PlannedStrikeType,
  StrikeApproach,
  StrikeRoe,
  TaskForceScale,
} from '../engine/types';
import {
  WARFARE_DEPTH_CONFIG,
  getCustomUltimatumPreview,
  getDonIntelProfile,
  getPeaceTreatyPreview,
  getPlannedStrikePreview,
  getStrikeApproachPrepCost,
  getTreatyDefaultDailyIndemnity,
  getUltimatumDailyIndemnity,
  isAtWar,
} from '../engine/warfare';
import { ModalShell } from './ui/ModalShell';

export type WarDecisionMode = 'ultimatum' | 'strike' | 'treaty';

interface WarDecisionModalProps {
  open: boolean;
  mode: WarDecisionMode;
  targetRivalId: string;
  initialStrikeType?: PlannedStrikeType;
  initialFacilityId?: string;
  state: GameState;
  lang: Lang;
  myActorId?: string;
  onClose: () => void;
  onSendCustomUltimatum?: (payload: CustomUltimatumPayload) => void;
  onExecutePlannedStrike?: (payload: PlannedStrikePayload) => void;
  onExecutePeaceTreaty?: (payload: PeaceTreatyPayload) => void;
}

export const WarDecisionModal: React.FC<WarDecisionModalProps> = ({
  open,
  mode,
  targetRivalId,
  initialStrikeType = 'smash_grab',
  initialFacilityId,
  state,
  lang,
  myActorId = 'player',
  onClose,
  onSendCustomUltimatum,
  onExecutePlannedStrike,
  onExecutePeaceTreaty,
}) => {
  const isAr = lang === 'ar';
  const world = useMemo(
    () => normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty),
    [state.syndicateWorld, state.rivals, state.difficulty]
  );
  const don = world.dons[targetRivalId];
  const atWar = isAtWar(state.warfare, myActorId, targetRivalId, state.day);
  const intel = don ? getDonIntelProfile(state, don.id, myActorId) : null;
  const activeSites = useMemo(
    () => (don ? don.assets.filter((a) => a.sealedDaysLeft <= 0) : []),
    [don]
  );
  const donVassals = useMemo(
    () => [
      ...Object.values(world.risingCrews).filter((c) => c.sponsorId === targetRivalId),
      ...Object.values(world.dons).filter((d) => d.sponsorId === targetRivalId),
    ],
    [world.risingCrews, world.dons, targetRivalId]
  );
  const thirdPartyDons = useMemo(
    () => Object.values(world.dons).filter((d) => d.id !== targetRivalId),
    [world.dons, targetRivalId]
  );

  // --- Mode 1: Custom Ultimatum State ---
  const [ultCash, setUltCash] = useState<number>(20_000);
  const [ultTurf, setUltTurf] = useState<boolean>(false);
  const [ultVote, setUltVote] = useState<boolean>(false);
  const [ultIndemnity, setUltIndemnity] = useState<boolean>(false);
  const [ultReleaseVassal, setUltReleaseVassal] = useState<string>('');

  // --- Mode 2: Strike Planner State ---
  const [strikeType, setStrikeType] = useState<PlannedStrikeType>(initialStrikeType);
  const [facilityId, setFacilityId] = useState<string>(initialFacilityId || activeSites[0]?.id || '');
  const [scale, setScale] = useState<TaskForceScale>('balanced');
  const [approach, setApproach] = useState<StrikeApproach>('surgical');
  const [roe, setRoe] = useState<StrikeRoe>('standard');
  const [frameRivalId, setFrameRivalId] = useState<string>(thirdPartyDons[0]?.id || '');

  // --- Mode 3: Sit-Down Peace Treaty State ---
  const [treatyCash, setTreatyCash] = useState<number>(0);
  const [treatyIndemnity, setTreatyIndemnity] = useState<number>(0);
  const [treatyTurf, setTreatyTurf] = useState<boolean>(false);
  const [treatyVote, setTreatyVote] = useState<boolean>(false);
  const [treatyReleaseVassal, setTreatyReleaseVassal] = useState<string>('');
  const [treatyForcedVassalage, setTreatyForcedVassalage] = useState<boolean>(false);
  const [treatyNapDays, setTreatyNapDays] = useState<number>(15);

  if (!open || !don) return null;

  const donName = isAr ? don.nameAr : don.nameEn;

  const rawUltPayload: CustomUltimatumPayload = {
    targetRivalId,
    demandCash: ultCash,
    demandTurfShare: ultTurf,
    demandCouncilVote: ultVote,
    demandIndemnity: ultIndemnity,
    ...(ultReleaseVassal ? { demandReleaseVassalId: ultReleaseVassal } : {}),
  };
  const ultPrev =
    mode === 'ultimatum' ? getCustomUltimatumPreview(state, rawUltPayload, myActorId) : null;
  const ultPayload: CustomUltimatumPayload = ultPrev
    ? { ...rawUltPayload, demandCash: Math.min(ultCash, ultPrev.maxCashDemand) }
    : rawUltPayload;

  const resolvedFacId =
    facilityId && activeSites.some((a) => a.id === facilityId)
      ? facilityId
      : activeSites[0]?.id || undefined;
  const resolvedFrameId =
    frameRivalId && thirdPartyDons.some((d) => d.id === frameRivalId)
      ? frameRivalId
      : thirdPartyDons[0]?.id || undefined;

  const strikePayload: PlannedStrikePayload = {
    targetRivalId,
    strikeType,
    ...(resolvedFacId ? { facilityId: resolvedFacId } : {}),
    scale,
    approach,
    roe,
    ...(approach === 'false_flag' && resolvedFrameId ? { frameRivalId: resolvedFrameId } : {}),
  };
  const strikePrev =
    mode === 'strike' ? getPlannedStrikePreview(state, strikePayload, myActorId) : null;

  const treatyPayload: PeaceTreatyPayload = {
    targetRivalId,
    cashTransfer: treatyCash,
    dailyIndemnity: treatyIndemnity,
    demandTurfShare: treatyTurf,
    demandCouncilVote: treatyVote,
    ...(treatyReleaseVassal ? { demandReleaseVassalId: treatyReleaseVassal } : {}),
    demandForcedVassalage: treatyForcedVassalage,
    nonAggressionDays: treatyNapDays,
  };
  const treatyPrev =
    mode === 'treaty' ? getPeaceTreatyPreview(state, treatyPayload, myActorId) : null;

  const title =
    mode === 'ultimatum'
      ? isAr
        ? `صياغة إنذار حربي مخصّص — ${donName}`
        : `Custom War Ultimatum — ${donName}`
      : mode === 'strike'
      ? isAr
        ? `مُصمّم العملية التكتيكية — ${donName}`
        : `Tactical Strike Planner — ${donName}`
      : isAr
      ? `طاولة مفاوضات السلام (Sit-Down) — ${donName}`
      : `Sit-Down Peace Treaty — ${donName}`;

  const eyebrow =
    mode === 'ultimatum'
      ? isAr
        ? 'دبلوماسية الإكراه // ULTIMATUM BUILDER'
        : 'COERCIVE DIPLOMACY // ULTIMATUM BUILDER'
      : mode === 'strike'
      ? isAr
        ? 'غرفة تخطيط العمليات // STRIKE PLANNER'
        : 'WAR ROOM OPS // STRIKE PLANNER'
      : isAr
      ? 'مفاوضات السلام // SIT-DOWN TREATY'
      : 'PEACE NEGOTIATION // SIT-DOWN TREATY';

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={title}
      eyebrow={eyebrow}
      tone={mode === 'treaty' ? 'gold' : 'crimson'}
      size="lg"
      lang={lang}
      icon={
        mode === 'ultimatum' ? (
          <Gavel className="w-5 h-5" />
        ) : mode === 'strike' ? (
          <Crosshair className="w-5 h-5" />
        ) : (
          <Handshake className="w-5 h-5" />
        )
      }
    >
      <div data-war-decision-modal={mode} className="space-y-4 text-xs">
        {/* Intel & Fog of War Header Banner */}
        {intel && (
          <div
            data-decision-intel-banner={intel.source}
            className={`rounded-xl border px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono ${
              intel.level === 0
                ? 'bg-amber-950/35 border-amber-500/45 text-amber-200'
                : intel.level >= 2
                ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-200'
                : 'bg-zinc-900/80 border-zinc-700 text-zinc-300'
            }`}
          >
            <div className="flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 shrink-0" />
              <span className="font-bold">{isAr ? intel.labelAr : intel.labelEn}</span>
              <span>• {intel.fpDisplay}</span>
              {intel.defenseDebuffPct > 0 && (
                <span className="text-emerald-300 font-bold">
                  (-{intel.defenseDebuffPct}% {isAr ? 'دفاع العدو' : 'Enemy Def'})
                </span>
              )}
            </div>
            {intel.vulnerabilityAr && (
              <span className="text-[10px] text-zinc-200">
                {isAr ? intel.vulnerabilityAr : intel.vulnerabilityEn}
              </span>
            )}
          </div>
        )}

        {/* ================= MODE 1: CUSTOM WAR ULTIMATUM BUILDER ================= */}
        {mode === 'ultimatum' && ultPrev && (
          <div className="space-y-3.5">
            <div className="rounded-xl bg-zinc-900/80 border border-white/[0.08] p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="font-bold text-zinc-200">
                  {isAr ? '1. مطلب الإتاوة النقدية الفورية ($)' : '1. Immediate Cash Tribute Demand ($)'}
                </label>
                <span className="font-mono font-black text-amber-300">
                  ${Math.min(ultCash, ultPrev.maxCashDemand).toLocaleString('en-US')} / $
                  {ultPrev.maxCashDemand.toLocaleString('en-US')}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={ultPrev.maxCashDemand}
                step={2000}
                value={Math.min(ultCash, ultPrev.maxCashDemand)}
                onChange={(e) => setUltCash(Number(e.target.value))}
                className="w-full accent-amber-500 cursor-pointer"
              />
              <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
                {[
                  0,
                  Math.round((ultPrev.maxCashDemand * 0.25) / 1_000) * 1_000,
                  Math.round((ultPrev.maxCashDemand * 0.5) / 1_000) * 1_000,
                  Math.round((ultPrev.maxCashDemand * 0.75) / 1_000) * 1_000,
                  ultPrev.maxCashDemand,
                ]
                  .filter((v, idx, arr) => v >= 0 && v <= ultPrev.maxCashDemand && arr.indexOf(v) === idx)
                  .map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setUltCash(amt)}
                      className={`px-2 py-1 rounded-lg border cursor-pointer ${
                        Math.min(ultCash, ultPrev.maxCashDemand) === amt
                          ? 'bg-amber-500 text-zinc-950 border-amber-300 font-black'
                          : 'bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-zinc-600'
                      }`}
                    >
                      {amt === 0 ? '$0' : `$${Math.round(amt / 1000)}K`}
                    </button>
                  ))}
              </div>
            </div>

            <div className="rounded-xl bg-zinc-900/80 border border-white/[0.08] p-3 space-y-2">
              <div className="font-bold text-zinc-200">
                {isAr ? '2. مطالب استراتيجية إضافية (اختياري)' : '2. Additional Strategic Clauses (Optional)'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  data-ult-clause="turf"
                  onClick={() => setUltTurf((v) => !v)}
                  className={`p-2.5 rounded-xl border text-start cursor-pointer transition ${
                    ultTurf
                      ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <div className="font-bold">
                    {isAr ? 'تنازل عن حصة سوقية في معقله' : 'Surrender Home-Turf Market Share'}
                  </div>
                  <div className="text-[10px] font-mono opacity-80">
                    {isAr ? 'وزن المطلب: +22' : 'Demand Weight: +22'}
                  </div>
                </button>

                <button
                  type="button"
                  data-ult-clause="vote"
                  onClick={() => setUltVote((v) => !v)}
                  className={`p-2.5 rounded-xl border text-start cursor-pointer transition ${
                    ultVote
                      ? 'bg-sky-500/20 border-sky-400 text-sky-100'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <div className="font-bold">
                    {isAr ? 'تعهد بصوته في انتخابات العرّاب' : 'Pledge Next Godfather Election Vote'}
                  </div>
                  <div className="text-[10px] font-mono opacity-80">
                    {isAr ? 'وزن المطلب: +25' : 'Demand Weight: +25'}
                  </div>
                </button>

                <button
                  type="button"
                  data-ult-clause="indemnity"
                  onClick={() => setUltIndemnity((v) => !v)}
                  className={`p-2.5 rounded-xl border text-start cursor-pointer transition ${
                    ultIndemnity
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-100'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <div className="font-bold">
                    {(() => {
                      const dAmt = getUltimatumDailyIndemnity(don);
                      return isAr
                        ? `جزية يومية ($${dAmt.toLocaleString('en-US')}/ي × ${WARFARE_DEPTH_CONFIG.ultimatumIndemnityDays}ي)`
                        : `Daily Indemnity ($${dAmt.toLocaleString('en-US')}/d × ${WARFARE_DEPTH_CONFIG.ultimatumIndemnityDays}d)`;
                    })()}
                  </div>
                  <div className="text-[10px] font-mono opacity-80">
                    {isAr ? 'وزن المطلب: +20' : 'Demand Weight: +20'}
                  </div>
                </button>

                {donVassals.length > 0 && (
                  <button
                    type="button"
                    data-ult-clause="vassal"
                    onClick={() =>
                      setUltReleaseVassal((cur) => (cur ? '' : donVassals[0].id))
                    }
                    className={`p-2.5 rounded-xl border text-start cursor-pointer transition ${
                      ultReleaseVassal
                        ? 'bg-rose-500/20 border-rose-400 text-rose-100'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <div className="font-bold">
                      {isAr
                        ? `فك رعاية التابع (${donVassals[0].nameAr})`
                        : `Release Vassal (${donVassals[0].nameEn})`}
                    </div>
                    <div className="text-[10px] font-mono opacity-80">
                      {isAr ? 'وزن المطلب: +30' : 'Demand Weight: +30'}
                    </div>
                  </button>
                )}
              </div>
            </div>

            {/* Live Rational Acceptance Telemetry */}
            <div className="rounded-xl bg-zinc-950 border border-white/10 p-3 space-y-2 font-mono">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="text-zinc-400">
                  {isAr
                    ? `نفوذك: ${ultPrev.playerLeverage} مقابل ثقل المطالب: ${ultPrev.demandWeight}`
                    : `Your Leverage: ${ultPrev.playerLeverage} vs Demand Weight: ${ultPrev.demandWeight}`}
                </span>
                <span
                  className={`font-black ${
                    ultPrev.acceptChancePct >= 60
                      ? 'text-emerald-400'
                      : ultPrev.acceptChancePct >= 40
                      ? 'text-amber-300'
                      : 'text-rose-400'
                  }`}
                >
                  {isAr
                    ? `احتمال الرضوخ: ${ultPrev.acceptChancePct}%`
                    : `Fold Odds: ${ultPrev.acceptChancePct}%`}
                </span>
              </div>
              <div className="h-2 rounded-full bg-zinc-900 overflow-hidden">
                <div
                  className={`h-full transition-all ${
                    ultPrev.acceptChancePct >= 60
                      ? 'bg-emerald-500'
                      : ultPrev.acceptChancePct >= 40
                      ? 'bg-amber-400'
                      : 'bg-rose-500'
                  }`}
                  style={{ width: `${ultPrev.acceptChancePct}%` }}
                />
              </div>
              {!ultPrev.eligible && (
                <div className="text-[10.5px] text-amber-300 font-sans">
                  {isAr ? ultPrev.lockReasonAr : ultPrev.lockReasonEn}
                </div>
              )}
            </div>

            <button
              type="button"
              data-decision-submit="ultimatum"
              disabled={!ultPrev.eligible || !onSendCustomUltimatum}
              onClick={() => {
                if (onSendCustomUltimatum && ultPrev.eligible) {
                  onSendCustomUltimatum(ultPayload);
                  onClose();
                }
              }}
              className="w-full min-h-[42px] rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-35 text-zinc-950 font-black text-xs cursor-pointer transition"
            >
              {isAr ? `إرسال الإنذار المخصّص إلى ${donName}` : `Send Custom Ultimatum to ${donName}`}
            </button>
          </div>
        )}

        {/* ================= MODE 2: TACTICAL STRIKE PLANNER ================= */}
        {mode === 'strike' && strikePrev && (
          <div className="space-y-3.5">
            {/* Step 1: Operation Type & Target Facility */}
            <div className="rounded-xl bg-zinc-900/80 border border-white/[0.08] p-3 space-y-2">
              <div className="font-bold text-zinc-200">
                {isAr ? '1. نوع العملية والهدف' : '1. Operation Type & Target'}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 font-mono text-[10.5px]">
                {(
                  [
                    { id: 'smash_grab', ar: 'نهب مصنع', en: 'Smash & Grab', reqWar: false },
                    { id: 'loot_burn', ar: 'حرق مصنع', en: 'Loot & Burn', reqWar: false },
                    { id: 'capture_intact', ar: 'استيلاء سليم', en: 'Capture Intact', reqWar: false },
                    { id: 'convoy', ar: 'اعتراض قافلة', en: 'Convoy Hit', reqWar: false },
                    { id: 'turf_ambush', ar: 'كمين إقليمي', en: 'Turf Ambush', reqWar: true },
                    { id: 'field_assassination', ar: 'اغتيال / عقد', en: 'Assassinate', reqWar: false },
                  ] as const
                ).map((op) => {
                  const needsSite =
                    op.id === 'smash_grab' || op.id === 'loot_burn' || op.id === 'capture_intact';
                  const locked = (op.reqWar && !atWar) || (needsSite && activeSites.length === 0);
                  return (
                    <button
                      key={op.id}
                      type="button"
                      disabled={locked}
                      onClick={() => setStrikeType(op.id)}
                      className={`min-h-[34px] px-2 py-1 rounded-lg border font-bold cursor-pointer transition disabled:opacity-35 ${
                        strikeType === op.id
                          ? 'bg-rose-600 text-white border-rose-300'
                          : 'bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-zinc-600'
                      }`}
                    >
                      {isAr ? op.ar : op.en}
                    </button>
                  );
                })}
              </div>

              <div className="rounded-lg bg-zinc-950/90 border border-white/[0.06] px-2.5 py-1.5 text-[10.5px] text-zinc-300 leading-snug">
                {strikeType === 'smash_grab'
                  ? isAr
                    ? 'نهب سريع (أعلى غنيمة): يستولي على 90% من بضاعة المصنع + 16% كاش بفرصة +10% وحرارة منخفضة — والمصنع يظل شغالًا لتنهبه مجددًا.'
                    : 'Smash & Grab (MAX LOOT): Seizes 90% of site cargo + 16% cash with +10% attack bonus & low Heat — site stays open to milk again.'
                  : strikeType === 'loot_burn'
                  ? isAr
                    ? 'أرض محروقة (تدمير اقتصادي): يُدمّر المصنع (مع T1 أو RPG-7 أو صدمة) أو يُشمّعه 12ي، +28 عطش سوق و+24 زخم حرب • غنيمة أقل (35% بضاعة + 8% كاش).'
                    : 'Loot & Burn (SCORCHED EARTH): Destroys/seals site 12d (RPG-7 +35% FP & destroys T2+), +28 Thirst & +24 War Score • Lower loot (35% cargo + 8% cash).'
                  : strikeType === 'capture_intact'
                  ? isAr
                    ? 'استيلاء سليم (غزو أصول): أصعب بـ +12% دفاع لكنه ينقل ملكية المنشأة مباشرة لإمبراطوريتك بمستوى (Tier - 1) مع إصلاح 4 أيام!'
                    : 'Capture Intact (HOSTILE TAKEOVER): +12% enemy defense, but transfers the facility directly into your empire at (Tier - 1) with a 4d repair seal!'
                  : strikeType === 'convoy'
                  ? isAr
                    ? 'اعتراض قافلة (هدف سهل): أضعف دفاع للعدو (55% FP) • ينهب 10% كاش + حتى 18 وحدة سلعة ويُعطّل الدون 3 أيام (+14% مع عقيدة الحصار).'
                    : 'Convoy Hit (SOFT TARGET): Weakest enemy defense (55% FP) • Loots 10% cash + up to 18u cargo & disrupts Don 3d (+14% with Blockade stance).'
                  : strikeType === 'turf_ambush'
                  ? isAr
                    ? 'كمين إقليمي (حرب مفتوحة): بونص +20% على أرضك (مصنع/مخزن)، يكسر قوة الدون -25% ويرفع إرهاقه الحربي بشدة.'
                    : 'Turf Ambush (OPEN WAR): +20% Home Turf bonus, slashes enemy firepower -25% & inflicts heavy War Exhaustion.'
                  : isAr
                    ? 'تصفية نهائية (اغتيال): يُخرج الدون من الخريطة نهائيًا • مباشر أو عن بُعد (Intel Lv.2+)، يستفيد من قناصة .50 Cal (+18%) وعلم زائف.'
                    : 'Assassination (ELIMINATION): Permanently removes Don • Direct or Remote (Intel Lv.2+), boosted by .50 Cal (+18%) & False Flag framing.'}
              </div>

              {(strikeType === 'smash_grab' || strikeType === 'loot_burn' || strikeType === 'capture_intact') && activeSites.length > 0 && (
                <select
                  aria-label={isAr ? 'اختر المنشأة المستهدفة' : 'Select target facility'}
                  value={resolvedFacId || ''}
                  onChange={(e) => setFacilityId(e.target.value)}
                  className="w-full min-h-[36px] bg-zinc-950 border border-zinc-700 rounded-lg px-2.5 py-1 text-zinc-100 text-xs"
                >
                  {activeSites.map((s) => {
                    const bp = ASSET_BLUEPRINT_MAP[s.typeId];
                    const cObj = CITY_MAP[s.cityId];
                    return (
                      <option key={s.id} value={s.id}>
                        {isAr ? bp?.nameAr || s.typeId : bp?.nameEn || s.typeId} (
                        {isAr ? cObj?.nameAr || s.cityId : cObj?.nameEn || s.cityId}) — T{s.tier} • {s.garrison}G
                      </option>
                    );
                  })}
                </select>
              )}
            </div>

            {/* Step 2: Operational Approach (Surgical | Shock & Awe | Inside Job | False Flag) */}
            <div className="rounded-xl bg-zinc-900/80 border border-white/[0.08] p-3 space-y-2">
              <div className="font-bold text-zinc-200">
                {isAr ? '2. أسلوب التنفيذ التكتيكي' : '2. Operational Approach'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(
                  [
                    {
                      id: 'surgical',
                      ar: `جراحي صامت ($${Math.round(getStrikeApproachPrepCost(don, 'surgical') / 1000)}K)`,
                      en: `Surgical Silent ($${Math.round(getStrikeApproachPrepCost(don, 'surgical') / 1000)}K)`,
                      descAr: '-45% حرارة و-40% مطلوبية و-30% قتلى • ضعيف ضد T3+ المحصّن',
                      descEn: '-45% Heat, -40% WP & -30% KIA • Weak vs fortified T3+ sites',
                    },
                    {
                      id: 'shock_awe',
                      ar: 'صدمة وترويع ($0)',
                      en: 'Shock & Awe ($0)',
                      descAr: '+22% قوة هجومية وتدمير شامل وإرهاق عدو • +60% حرارة ومطلوبية FBI',
                      descEn: '+22% Attack FP, max destruction & enemy Exhaustion • +60% Heat/FBI',
                    },
                    {
                      id: 'inside_job',
                      ar: `اختراق بالرشوة ($${Math.round(getStrikeApproachPrepCost(don, 'inside_job') / 1000)}K)`,
                      en: `Inside Job Bribe ($${Math.round(getStrikeApproachPrepCost(don, 'inside_job') / 1000)}K)`,
                      descAr: 'رشوة الحرس لقصّ دفاع العدو -35% (قاهر الحصون!) • +5% شك مالي',
                      descEn: 'Bribe guards to slash enemy defense -35% (fortress counter!) • +5% Susp',
                    },
                    {
                      id: 'false_flag',
                      ar: `علم زائف ($${Math.round(getStrikeApproachPrepCost(don, 'false_flag') / 1000)}K)`,
                      en: `False Flag ($${Math.round(getStrikeApproachPrepCost(don, 'false_flag') / 1000)}K)`,
                      descAr: 'تلبيس العملية لدون ثالث وإشعال الحرب بينهما! (مخاطرة انكشاف)',
                      descEn: 'Frame a 3rd Don to spark AI-vs-AI war! (Blowback risk if exposed)',
                    },
                  ] as const
                ).map((ap) => (
                  <button
                    key={ap.id}
                    type="button"
                    data-strike-approach={ap.id}
                    onClick={() => setApproach(ap.id)}
                    className={`p-2.5 rounded-xl border text-start cursor-pointer transition ${
                      approach === ap.id
                        ? 'bg-rose-600/25 border-rose-400 text-rose-100'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <div className="font-bold text-[11px]">{isAr ? ap.ar : ap.en}</div>
                    <div className="text-[10px] opacity-85 mt-0.5 leading-snug">
                      {isAr ? ap.descAr : ap.descEn}
                    </div>
                  </button>
                ))}
              </div>

              {approach === 'false_flag' && thirdPartyDons.length > 0 && (
                <div className="pt-1 space-y-1">
                  <label className="text-[10.5px] font-bold text-amber-300 block">
                    {isAr
                      ? `الدون الثالث المُلبّس له التهمة (نجاح التغطية ${strikePrev.falseFlagCoverPct}%):`
                      : `3rd Don to Frame (Cover Hold Chance ${strikePrev.falseFlagCoverPct}%):`}
                  </label>
                  <select
                    aria-label={isAr ? 'اختر الدون الثالث' : 'Select framed Don'}
                    value={resolvedFrameId || ''}
                    onChange={(e) => setFrameRivalId(e.target.value)}
                    className="w-full min-h-[36px] bg-zinc-950 border border-amber-500/50 rounded-lg px-2.5 py-1 text-amber-100 text-xs"
                  >
                    {thirdPartyDons.map((d) => (
                      <option key={d.id} value={d.id}>
                        {isAr ? d.nameAr : d.nameEn}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Step 3: Task Force Scale & Rules of Engagement (ROE) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-zinc-900/80 border border-white/[0.08] p-3 space-y-1.5">
                <div className="font-bold text-zinc-200 text-[11px]">
                  {isAr ? '3. حجم الفرقة الميدانية' : '3. Task Force Scale'}
                </div>
                <div className="grid grid-cols-3 gap-1 font-mono text-[10px]">
                  {(
                    [
                      { id: 'light', ar: 'خفيفة', en: 'Light' },
                      { id: 'balanced', ar: 'متوازنة', en: 'Balanced' },
                      { id: 'all_in', ar: 'شاملة', en: 'All-In' },
                    ] as const
                  ).map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => setScale(sc.id)}
                      className={`py-1.5 rounded-lg border font-bold cursor-pointer ${
                        scale === sc.id
                          ? 'bg-sky-500 text-zinc-950 border-sky-300'
                          : 'bg-zinc-950 text-zinc-400 border-zinc-800'
                      }`}
                    >
                      {isAr ? sc.ar : sc.en}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-zinc-900/80 border border-white/[0.08] p-3 space-y-1.5">
                <div className="font-bold text-zinc-200 text-[11px]">
                  {isAr ? '4. قواعد الاشتباك (ROE)' : '4. Rules of Engagement'}
                </div>
                <div className="grid grid-cols-3 gap-1 font-mono text-[10px]">
                  {(
                    [
                      { id: 'abort_first_kia', ar: 'حماية النخبة', en: 'Safe Abort' },
                      { id: 'standard', ar: 'قياسي', en: 'Standard' },
                      { id: 'no_witnesses', ar: 'بلا شهود', en: 'No Witness' },
                    ] as const
                  ).map((rOpt) => (
                    <button
                      key={rOpt.id}
                      type="button"
                      onClick={() => setRoe(rOpt.id)}
                      className={`py-1.5 rounded-lg border font-bold cursor-pointer ${
                        roe === rOpt.id
                          ? 'bg-amber-500 text-zinc-950 border-amber-300'
                          : 'bg-zinc-950 text-zinc-400 border-zinc-800'
                      }`}
                    >
                      {isAr ? rOpt.ar : rOpt.en}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* v5.3.0 War Engine 3.0 Active Tactical Modifiers & Conditions Strip */}
            {(strikePrev.assassinationMode ||
              strikePrev.sniperBonusPct ||
              strikePrev.rpgBonusPct ||
              strikePrev.smashBonusPct ||
              strikePrev.homeTurfBonusPct ||
              strikePrev.isCounterHit ||
              strikePrev.intelBonusPct > 0 ||
              strikePrev.myStance ||
              strikePrev.myExhaustionPenaltyPct ||
              strikePrev.enemyExhaustionPenaltyPct ||
              strikePrev.warzonePct) && (
              <div
                data-strike-modifiers-strip="true"
                className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]"
              >
                {strikePrev.assassinationMode && (
                  <span className="px-2 py-0.5 rounded-md bg-rose-950/75 border border-rose-500/45 text-rose-200 font-bold">
                    {strikePrev.assassinationMode === 'remote'
                      ? isAr
                        ? 'وضع التنفيذ: عقد عن بُعد (Remote -10% FP)'
                        : 'Mode: Remote Contract (-10% FP)'
                      : isAr
                      ? 'وضع التنفيذ: اغتيال مباشر (Direct)'
                      : 'Mode: Direct Field Hit'}
                  </span>
                )}
                {strikePrev.isCounterHit && (
                  <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/60 text-amber-200 font-black">
                    {isAr ? 'رد اغتيال مشروع (+12% فرصة • +90 شرف)' : 'Counter-Hit (+12% Odds • +90 Honor)'}
                  </span>
                )}
                {(strikePrev.sniperBonusPct ?? 0) > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 font-bold">
                    {isAr ? `قناصة .50 Cal (+${strikePrev.sniperBonusPct}% FP)` : `.50 Cal Sniper (+${strikePrev.sniperBonusPct}% FP)`}
                  </span>
                )}
                {(strikePrev.rpgBonusPct ?? 0) > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 font-bold">
                    {isAr ? `RPG-7 (+${strikePrev.rpgBonusPct}% وتدمير T2+)` : `RPG-7 (+${strikePrev.rpgBonusPct}% & Destroys T2+)`}
                  </span>
                )}
                {(strikePrev.smashBonusPct ?? 0) > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/50 text-amber-200 font-bold">
                    {isAr ? `خطف سريع (+${strikePrev.smashBonusPct}% FP • 90% بضاعة)` : `Fast Heist (+${strikePrev.smashBonusPct}% FP • 90% Cargo)`}
                  </span>
                )}
                {(strikePrev.homeTurfBonusPct ?? 0) > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 font-bold">
                    {isAr ? `كمين أرضك (+${strikePrev.homeTurfBonusPct}% FP)` : `Home Turf (+${strikePrev.homeTurfBonusPct}% FP)`}
                  </span>
                )}
                {strikePrev.intelBonusPct > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-sky-500/20 border border-sky-400/50 text-sky-200 font-bold">
                    {isAr ? `اختراق استخباراتي (-${strikePrev.intelBonusPct}% دفاع العدو)` : `Intel Lock (-${strikePrev.intelBonusPct}% Enemy Def)`}
                  </span>
                )}
                {strikePrev.myStance && (
                  <span className="px-2 py-0.5 rounded-md bg-fuchsia-500/15 border border-fuchsia-400/45 text-fuchsia-200 font-bold">
                    {strikePrev.myStance === 'total_war'
                      ? isAr
                        ? 'عقيدة: حرب شاملة (+16% FP)'
                        : 'Stance: Total War (+16% FP)'
                      : strikePrev.myStance === 'blockade'
                      ? isAr
                        ? 'عقيدة: حصار (+14% قوافل)'
                        : 'Stance: Blockade (+14% Convoy)'
                      : isAr
                      ? 'عقيدة: عصابات (-35% قتلى)'
                      : 'Stance: Guerrilla (-35% KIA)'}
                  </span>
                )}
                {(strikePrev.enemyExhaustionPenaltyPct ?? 0) > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 font-bold">
                    {isAr ? `إرهاق العدو (-${strikePrev.enemyExhaustionPenaltyPct}% دفاعه)` : `Enemy Exhausted (-${strikePrev.enemyExhaustionPenaltyPct}% Def)`}
                  </span>
                )}
                {(strikePrev.myExhaustionPenaltyPct ?? 0) > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-rose-500/20 border border-rose-400/50 text-rose-200 font-bold">
                    {isAr ? `إرهاق رجالك (-${strikePrev.myExhaustionPenaltyPct}% قوتك)` : `Your Exhaustion (-${strikePrev.myExhaustionPenaltyPct}% FP)`}
                  </span>
                )}
                {(strikePrev.warzonePct ?? 0) >= 65 && (
                  <span className="px-2 py-0.5 rounded-md bg-orange-500/20 border border-orange-400/50 text-orange-200 font-bold">
                    {isAr ? `منطقة حرب ${strikePrev.warzonePct}% (+20% حرارة)` : `Warzone ${strikePrev.warzonePct}% (+20% Heat)`}
                  </span>
                )}
              </div>
            )}

            {strikeType === 'field_assassination' && approach === 'false_flag' && (
              <div className="rounded-lg bg-fuchsia-950/40 border border-fuchsia-500/40 px-2.5 py-1.5 text-[10.5px] text-fuchsia-200">
                {isAr
                  ? `اغتيال علم زائف (${strikePrev.falseFlagCoverPct}% ستر): إذا نجح الستر يُصفّى الهدف وتُشعل حربًا بين حلفائه والدون المُلفَّق له دون أي غضب دبلوماسي عليك!`
                  : `False Flag Assassination (${strikePrev.falseFlagCoverPct}% cover): If cover holds, target is eliminated and their allies blame & wage war on the framed Don with ZERO diplomatic backlash on you!`}
              </div>
            )}

            {/* Live Mission Telemetry Strip */}
            <div className="rounded-xl bg-zinc-950 border border-rose-500/30 p-3 grid grid-cols-2 sm:grid-cols-5 gap-2 font-mono text-[10.5px]">
              <div>
                <span className="text-zinc-500 block font-sans">{isAr ? 'فرصة النجاح' : 'Win Odds'}</span>
                <strong className={strikePrev.winOddsPct >= 65 ? 'text-emerald-400' : strikePrev.winOddsPct >= 45 ? 'text-amber-300' : 'text-rose-400'}>
                  {strikePrev.fogWarning ? `~${strikePrev.winOddsPct}% ±15%` : `${strikePrev.winOddsPct}%`}
                </strong>
              </div>
              <div>
                <span className="text-zinc-500 block font-sans">{isAr ? 'التكلفة' : 'Prep Cost'}</span>
                <strong className="text-amber-300">${strikePrev.prepCost.toLocaleString('en-US')}</strong>
              </div>
              <div>
                <span className="text-zinc-500 block font-sans">{isAr ? 'الحرارة' : 'Est. Heat'}</span>
                <strong className="text-orange-300">+{strikePrev.estHeatGain}%</strong>
              </div>
              <div>
                <span className="text-zinc-500 block font-sans">{isAr ? 'المطلوبية' : 'Est. WP'}</span>
                <strong className="text-rose-300">+{strikePrev.estWpGain} WP</strong>
              </div>
              <div>
                <span className="text-zinc-500 block font-sans">{isAr ? 'أقصى قتلى' : 'Max KIA'}</span>
                <strong className="text-zinc-100">{strikePrev.maxPlayerKia}</strong>
              </div>
            </div>

            {!strikePrev.eligible && (
              <div className="flex items-center gap-1.5 text-[11px] text-amber-300 bg-amber-950/35 border border-amber-500/40 rounded-lg px-2.5 py-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>{isAr ? strikePrev.lockReasonAr : strikePrev.lockReasonEn}</span>
              </div>
            )}

            <button
              type="button"
              data-decision-submit="strike"
              disabled={!strikePrev.eligible || !onExecutePlannedStrike}
              onClick={() => {
                if (onExecutePlannedStrike && strikePrev.eligible) {
                  onExecutePlannedStrike(strikePayload);
                  onClose();
                }
              }}
              className="w-full min-h-[42px] rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-35 text-white font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer transition"
            >
              <Swords className="w-4 h-4" />
              <span>{isAr ? 'تنفيذ العملية المخطّطة الآن' : 'Launch Planned Operation'}</span>
            </button>
          </div>
        )}

        {/* ================= MODE 3: SIT-DOWN PEACE TREATY BUILDER ================= */}
        {mode === 'treaty' && treatyPrev && (
          <div className="space-y-3.5">
            <div className="rounded-xl bg-zinc-950 border border-amber-500/35 p-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
              <span className="inline-flex items-center gap-1.5 text-amber-300 font-bold">
                <Scale className="w-4 h-4" />
                {isAr
                  ? `نفوذك التفاوضي: ${treatyPrev.playerLeverage}`
                  : `Your Leverage: ${treatyPrev.playerLeverage}`}
              </span>
              <span className="text-zinc-300">
                {isAr
                  ? `كلفة البنود: ${treatyPrev.treatyCostPoints}`
                  : `Treaty Cost: ${treatyPrev.treatyCostPoints}`}
              </span>
              <span
                data-treaty-verdict={treatyPrev.willAccept ? 'accept' : 'reject'}
                className={`px-2 py-0.5 rounded font-black ${
                  treatyPrev.willAccept
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/45'
                    : 'bg-rose-600/25 text-rose-200 border border-rose-500/50'
                }`}
              >
                {treatyPrev.willAccept
                  ? isAr
                    ? 'سيقبل الدون الاتفاق'
                    : 'DON WILL ACCEPT'
                  : isAr
                  ? 'سيرفض الدون الاتفاق'
                  : 'DON WILL REJECT'}
              </span>
            </div>

            <div className="rounded-xl bg-zinc-900/80 border border-white/[0.08] p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-zinc-200">
                  {isAr
                    ? 'التسوية النقدية (موجب = تطالب به / سالب = تدفعه)'
                    : 'Cash Settlement (+ Demand / - Offer)'}
                </span>
                <span
                  className={`font-mono font-black ${
                    treatyCash > 0 ? 'text-emerald-400' : treatyCash < 0 ? 'text-rose-300' : 'text-zinc-300'
                  }`}
                >
                  {treatyCash >= 0
                    ? `+$${treatyCash.toLocaleString('en-US')}`
                    : `-$${Math.abs(treatyCash).toLocaleString('en-US')}`}
                </span>
              </div>
              <input
                type="range"
                min={-treatyPrev.maxOfferCash}
                max={treatyPrev.maxDemandCash}
                step={2000}
                value={treatyCash}
                onChange={(e) => setTreatyCash(Number(e.target.value))}
                className="w-full accent-amber-500 cursor-pointer"
              />
            </div>

            <div className="rounded-xl bg-zinc-900/80 border border-white/[0.08] p-3 space-y-2">
              <div className="font-bold text-zinc-200">
                {isAr ? 'بنود المعاهدة الإضافية' : 'Peace Treaty Clauses'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(() => {
                  const defaultInd = getTreatyDefaultDailyIndemnity(don);
                  return (
                    <button
                      type="button"
                      onClick={() => setTreatyIndemnity((v) => (v > 0 ? 0 : defaultInd))}
                      className={`p-2 rounded-xl border text-start cursor-pointer ${
                        treatyIndemnity > 0
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-100'
                          : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                      }`}
                    >
                      <div className="font-bold">
                        {isAr
                          ? `جزية حرب يومية ($${Math.round(defaultInd / 1000)}K/ي × 10ي)`
                          : `War Indemnity ($${Math.round(defaultInd / 1000)}K/d × 10d)`}
                      </div>
                    </button>
                  );
                })()}
                <button
                  type="button"
                  onClick={() => setTreatyTurf((v) => !v)}
                  className={`p-2 rounded-xl border text-start cursor-pointer ${
                    treatyTurf
                      ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                  }`}
                >
                  <div className="font-bold">
                    {isAr ? 'تنازل عن حصة سوقية في معقله' : 'Cede Home-Turf Market Share'}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setTreatyVote((v) => !v)}
                  className={`p-2 rounded-xl border text-start cursor-pointer ${
                    treatyVote
                      ? 'bg-sky-500/20 border-sky-400 text-sky-100'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                  }`}
                >
                  <div className="font-bold">
                    {isAr ? 'صوت انتخابي مضمون للعرّاب' : 'Pledge Next Council Election Vote'}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setTreatyNapDays((v) => (v > 0 ? 0 : 15))}
                  className={`p-2 rounded-xl border text-start cursor-pointer ${
                    treatyNapDays > 0
                      ? 'bg-violet-500/20 border-violet-400 text-violet-100'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                  }`}
                >
                  <div className="font-bold flex items-center gap-1">
                    <Shield className="w-3.5 h-3.5" />
                    {isAr ? 'معاهدة عدم اعتداء (15 يومًا)' : 'Binding 15d Non-Aggression Pact'}
                  </div>
                </button>
                <button
                  type="button"
                  data-treaty-forced-vassalage="true"
                  onClick={() => setTreatyForcedVassalage((v) => !v)}
                  className={`p-2 rounded-xl border text-start cursor-pointer sm:col-span-2 ${
                    treatyForcedVassalage
                      ? 'bg-fuchsia-500/20 border-fuchsia-400 text-fuchsia-100'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                  }`}
                >
                  <div className="font-bold flex items-center justify-between gap-2">
                    <span>
                      {isAr
                        ? 'إخضاع وتابعية قسرية (15% جزية دائمة — يتطلب +65 War Score)'
                        : 'Forced Tributary Vassalage (15% Tribute — Requires +65 War Score)'}
                    </span>
                    <span className="font-mono text-[10px] opacity-85">+55 pts</span>
                  </div>
                </button>
                {donVassals.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setTreatyReleaseVassal((cur) => (cur ? '' : donVassals[0].id))}
                    className={`p-2 rounded-xl border text-start cursor-pointer sm:col-span-2 ${
                      treatyReleaseVassal
                        ? 'bg-rose-500/20 border-rose-400 text-rose-100'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                    }`}
                  >
                    <div className="font-bold flex items-center gap-1">
                      <Skull className="w-3.5 h-3.5" />
                      {isAr
                        ? `تسليم وفك رعاية التابع (${donVassals[0].nameAr})`
                        : `Force Vassal Release (${donVassals[0].nameEn})`}
                    </div>
                  </button>
                )}
              </div>
            </div>

            {!treatyPrev.eligible && (
              <div className="text-[11px] text-amber-300 flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 shrink-0" />
                <span>{isAr ? treatyPrev.lockReasonAr : treatyPrev.lockReasonEn}</span>
              </div>
            )}

            <button
              type="button"
              data-decision-submit="treaty"
              disabled={!treatyPrev.eligible || !onExecutePeaceTreaty}
              onClick={() => {
                if (onExecutePeaceTreaty && treatyPrev.eligible) {
                  onExecutePeaceTreaty(treatyPayload);
                  onClose();
                }
              }}
              className="w-full min-h-[42px] rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-35 text-zinc-950 font-black text-xs cursor-pointer transition"
            >
              {isAr ? `توقيع معاهدة السلام مع ${donName}` : `Sign Sit-Down Peace Treaty with ${donName}`}
            </button>
          </div>
        )}
      </div>
    </ModalShell>
  );
};

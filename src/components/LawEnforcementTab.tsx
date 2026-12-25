import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Eye,
  FileWarning,
  Flame,
  FolderLock,
  Globe,
  Radio,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Siren,
  Skull,
  Star,
  UserMinus,
  UserX,
  Zap,
} from 'lucide-react';
import { CITY_MAP } from '../data/cities';
import { HEAT_OPS_CONFIG, getHeatOpsStatus } from '../engine/heatOps';
import {
  DIRECT_THREAT_ALLOWED_AGENCIES,
  LAW_AGENCIES,
  LAW_OPS3_CONFIG,
  LAW_PERKS,
  MOLE_NETWORK_CONFIG,
  UNIDENTIFIED_WP_CAP,
  WANTED_CONFIG,
  WANTED_MAX_POINTS,
  WANTED_STAR_THRESHOLDS,
  getAgencyCaseStage,
  getAgencySuppression,
  getBlackmailPreview,
  getDetectedWiretaps,
  getDirectThreatPreview,
  getGatherIntelCost,
  getLawOpCost,
  getLawOpStingRisk,
  getLawPerkCost,
  getMoleCoverTracksCost,
  getWantedAgencyLabel,
  getWantedProgress,
  isPortGreenlaneActive,
  isPrecinctPayrollActive,
  isWantedNoFlyActive,
  normalizeWantedState,
} from '../engine/wanted';
import {
  BlackmailMode,
  GameState,
  Lang,
  LawAgencyId,
  LawPerkId,
  LeverageTier,
  MoleManageAction,
} from '../engine/types';

interface Props {
  state: GameState;
  lang: Lang;
  myActorId?: string;
  onOpenHeat?: () => void;
  onBuyLawPerk: (perkId: LawPerkId) => void;
  onGatherIntel: (agency: LawAgencyId, requestedTier?: LeverageTier) => void;
  onBlackmail: (fileId: string, mode: BlackmailMode) => void;
  onDirectThreat: (agency: LawAgencyId) => void;
  onCallMoleFavor?: (agency: LawAgencyId) => void;
  onManageMole?: (agency: LawAgencyId, action: MoleManageAction) => void;
  onActivatePrecinctPayroll?: () => void;
  onActivatePortGreenlane?: () => void;
  onCounterSweep?: () => void;
  onPlantRicoEvidence?: (targetRivalId: string) => void;
  onAcquireCleanIdentity?: () => void;
  onIdentityPurge?: () => void;
  onBurnDossier?: () => void;
  onScapegoat?: () => void;
  navIntent?: { seq: number; subView?: string; focusEntityId?: string };
}

type LawSectionView = 'agencies' | 'vault';

const AGENCY_STAR_BADGE: Record<LawAgencyId, string> = {
  local_pd: '1★',
  customs_dea: '2★',
  fbi: '3★–4★',
  interpol: '5★',
};

const MOLE_EFFECT_LABEL: Record<LawAgencyId, { ar: string; en: string }> = {
  local_pd: {
    ar: 'يخفض احتمال مداهمات الشرطة الليلية + -20% قوة العدو و-25% رشوة داخل المداهمة',
    en: 'Cuts nightly Police raids + -20% enemy FP & -25% bribe cost inside raids',
  },
  customs_dea: {
    ar: 'يخفض خطر ورشاوى الجمارك الدولية، مداهمات المواقع الإنتاجية، ومخاطر الحاويات',
    en: 'Cuts intl Customs checks & bribes, production Site Raids, and Cartel Bulk risk',
  },
  fbi: {
    ar: 'يخفض مداهمات الـ FBI والتدقيق الضريبي + يمنحك +15% سماح شك بنكي ويدعمك داخل المداهمة',
    en: 'Cuts FBI raids & Tax Audits, adds +15% bank suspicion buffer, and aids inside raids',
  },
  interpol: {
    ar: 'يتجاوز النشرة الحمراء 5★، يخفض الجمارك الدولية -45%، ويُضعف المحاكمات الفيدرالية',
    en: 'Bypasses 5★ Biometric Red Notice, cuts intl customs up to -45%, and weakens Federal Trials',
  },
};

const MOLE_FAVOR_META: Record<
  LawAgencyId,
  { titleAr: string; titleEn: string; descAr: string; descEn: string }
> = {
  local_pd: {
    titleAr: 'تجميد دوريات الحي (2ي)',
    titleEn: 'Freeze Street Patrols (2d)',
    descAr: 'مناعة ضد مداهمات الشرطة المحلية ليومين (+26% انكشاف)',
    descEn: '2d Local PD raid immunity (+26% Exposure)',
  },
  customs_dea: {
    titleAr: 'فتح بوابة الجمارك (3ي)',
    titleEn: 'Clear Customs Gate (3d)',
    descAr: '-35% خطر جمارك دولية إضافي لمدة 3 أيام (+28% انكشاف)',
    descEn: 'Extra -35% intl customs risk for 3d (+28% Exposure)',
  },
  fbi: {
    titleAr: 'إتلاف أدلة فيدرالية',
    titleEn: 'Shred Federal Evidence',
    descAr: 'خصم فوري -120 WP و-6% Heat (+32% انكشاف)',
    descEn: 'Instant -120 WP & -6% Heat (+32% Exposure)',
  },
  interpol: {
    titleAr: 'تنظيف مسارات + هويتين',
    titleEn: 'Scrub Routes + 2 Clean IDs',
    descAr: '+2 شحنات هوية نظيفة، -18% ملف إنتربول، -90 WP، وتصفير Route Heat (+28% انكشاف)',
    descEn: '+2 Clean ID charges, -18% Interpol Case, -90 WP, & wipe Route Heat (+28% Exposure)',
  },
};

export const LawEnforcementTab: React.FC<Props> = React.memo(({
  state,
  lang,
  myActorId = 'player',
  onOpenHeat,
  onBuyLawPerk,
  onGatherIntel,
  onBlackmail,
  onDirectThreat,
  onCallMoleFavor,
  onManageMole,
  onActivatePrecinctPayroll,
  onActivatePortGreenlane,
  onCounterSweep,
  onPlantRicoEvidence,
  onAcquireCleanIdentity,
  onIdentityPurge,
  onBurnDossier,
  onScapegoat,
  navIntent,
}) => {
  const isAr = lang === 'ar';
  const [view, setView] = useState<LawSectionView>('agencies');
  const [confirmLawKey, setConfirmLawKey] = useState<string | null>(null);
  const [selectedIntelTier, setSelectedIntelTier] = useState<LeverageTier>(1);
  const [ricoTargetId, setRicoTargetId] = useState<string>(state.rivals[0]?.id || '');

  useEffect(() => {
    if (!navIntent?.subView) return;
    if (navIntent.subView === 'agencies' || navIntent.subView === 'vault') {
      const target = navIntent.subView;
      const t = window.setTimeout(() => setView(target), 0);
      return () => window.clearTimeout(t);
    }
  }, [navIntent]);

  useEffect(() => {
    if (!confirmLawKey) return;
    const t = setTimeout(() => setConfirmLawKey(null), 4000);
    return () => clearTimeout(t);
  }, [confirmLawKey]);

  const wanted = normalizeWantedState(state.wanted);
  const progress = getWantedProgress(wanted.points);
  const stars = progress.stars;
  const heatNoFly = state.heat >= 80 && !state.gang.hasFakePassport;
  const noFlyActive = isWantedNoFlyActive(state) || heatNoFly;
  const agencyLabel = getWantedAgencyLabel(stars);
  const ops = getHeatOpsStatus(state, myActorId);
  const totalFunds = state.dirtyCash + state.cleanCash + state.bank.checking;
  const isBlocked = Boolean(
    state.gameOver ||
      state.activeRaid ||
      state.activeTrial ||
      state.activeMafiaAmbush ||
      state.spectatorMode ||
      state.council?.electionPending
  );

  const intelCdLeft = Math.max(0, (wanted.intelCooldownUntil ?? 1) - state.day);
  const blackmailCdLeft = Math.max(0, (wanted.blackmailCooldownUntil ?? 1) - state.day);
  const threatCdLeft = Math.max(0, (wanted.threatCooldownUntil ?? 1) - state.day);
  const agencyOpCdLeft = Math.max(0, (wanted.agencyOpCooldownUntil ?? 1) - state.day);
  const plantRicoCdLeft = Math.max(0, (wanted.plantEvidenceCooldownUntil ?? 1) - state.day);
  const purgeCdLeft = Math.max(0, (wanted.identityPurgeCooldownUntil ?? 1) - state.day);
  const currentCityName = isAr
    ? CITY_MAP[state.cityId]?.nameAr || state.cityId
    : CITY_MAP[state.cityId]?.nameEn || state.cityId;

  const payrollActive = isPrecinctPayrollActive(state, state.cityId);
  const greenlaneActive = isPortGreenlaneActive(state, state.cityId);
  const payrollStingRisk = getLawOpStingRisk(state, 'precinct_payroll');
  const greenlaneStingRisk = getLawOpStingRisk(state, 'port_greenlane');
  const detectedWiretaps = getDetectedWiretaps(state);
  const raidTipoff =
    wanted.activeRaidTipoff && wanted.activeRaidTipoff.scheduledDay >= state.day
      ? wanted.activeRaidTipoff
      : null;
  const cleanIdCharges = wanted.cleanIdentityCharges ?? 0;
  const effectiveRicoTarget = state.rivals.some((r) => r.id === ricoTargetId)
    ? ricoTargetId
    : state.rivals[0]?.id || '';
  const ricoIntelRec = effectiveRicoTarget
    ? state.warfare?.donIntel?.[effectiveRicoTarget]
    : undefined;
  const hasIntelOnRicoTarget = Boolean(
    ricoIntelRec &&
      ((ricoIntelRec.reconUntilDay ?? 0) > state.day ||
        (ricoIntelRec.moleUntilDay ?? 0) > state.day)
  );

  const payrollCost = getLawOpCost(state, 'precinct_payroll');
  const greenlaneCost = getLawOpCost(state, 'port_greenlane');
  const sweepCost = getLawOpCost(state, 'counter_sweep');
  const ricoCost = getLawOpCost(state, 'plant_rico', hasIntelOnRicoTarget);
  const cleanIdCost = getLawOpCost(state, 'clean_identity');
  const purgeCost = getLawOpCost(state, 'identity_purge');

  const activeMoles = LAW_AGENCIES.flatMap((ag) => {
    const supp = getAgencySuppression(state, ag.id);
    const comp = wanted.compromisedOfficials.find(
      (c) => c.agency === ag.id && c.untilDay > state.day
    );
    if (supp <= 0 || !comp) return [];
    const exposure = Math.round(comp.exposure ?? MOLE_NETWORK_CONFIG.initialExposure);
    const savesCount = comp.savesCount ?? 0;
    const favorCdLeft = Math.max(0, (comp.favorCooldownUntil ?? 1) - state.day);
    const coverCost = getMoleCoverTracksCost(state, ag.id);
    return [
      {
        agency: ag,
        comp,
        suppPct: Math.round(supp * 100),
        daysLeft: comp.untilDay - state.day,
        exposure,
        savesCount,
        favorCdLeft,
        coverCost,
      },
    ];
  });
  const activeMolesCount = activeMoles.length;
  const latestLawOutcome = state.pagerLog.find(
    (m) => m.day === state.day && (m.id.startsWith('law-') || m.id.startsWith('law3-'))
  );
  const effectiveTier: LeverageTier =
    selectedIntelTier === 3 && !wanted.hasWiretapNetwork ? 2 : selectedIntelTier;

  return (
    <div className="space-y-4 text-xs">
      {/* ================= CLASSIFIED FEDERAL DOSSIER HERO ================= */}
      <div
        data-alert-focus="law-dossier"
        className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-zinc-950 shadow-[0_12px_40px_rgba(0,0,0,0.55)]"
      >
        <div
          className={`pointer-events-none absolute inset-0 ${
            stars >= 4
              ? 'bg-[radial-gradient(ellipse_at_top_right,_rgba(225,29,72,0.18),_transparent_60%)]'
              : stars >= 2
              ? 'bg-[radial-gradient(ellipse_at_top_right,_rgba(245,158,11,0.14),_transparent_60%)]'
              : 'bg-[radial-gradient(ellipse_at_top_right,_rgba(16,185,129,0.10),_transparent_60%)]'
          }`}
        />

        <div className="relative p-4 sm:p-5 space-y-4">
          {/* Header Row */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div
                className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${
                  stars >= 3
                    ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                    : stars >= 1
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                    : 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
                }`}
              >
                <Scale className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-zinc-400">
                  {isAr ? 'ملف الجهات القانونية والملاحقة' : 'LAW ENFORCEMENT // COUNTER-INTEL 3.0'}
                </div>
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star
                        key={n}
                        className={`w-4 h-4 transition ${
                          n <= stars
                            ? stars >= 4
                              ? 'text-rose-400 fill-rose-400 drop-shadow-[0_0_6px_rgba(244,63,94,0.65)]'
                              : 'text-amber-400 fill-amber-400 drop-shadow-[0_0_6px_rgba(251,191,36,0.55)]'
                            : 'text-zinc-800 fill-zinc-900'
                        }`}
                      />
                    ))}
                  </div>
                  <h2 className="font-black text-base text-zinc-100">
                    {isAr ? agencyLabel.nameAr : agencyLabel.nameEn}
                  </h2>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 text-[10px] font-mono font-bold tracking-wider px-2.5 py-1 rounded-full border ${
                  wanted.identified
                    ? 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                    : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                }`}
              >
                {wanted.identified ? (
                  <Siren className="w-3 h-3" />
                ) : (
                  <ShieldCheck className="w-3 h-3" />
                )}
                {wanted.identified
                  ? isAr
                    ? `هوية موثّقة • ${wanted.timesArrested} قبض`
                    : `IDENTIFIED • ${wanted.timesArrested} ARRESTS`
                  : isAr
                  ? `شبح غير مُعرّف (سقف ${UNIDENTIFIED_WP_CAP} WP)`
                  : `GHOST • 1★ CAP (${UNIDENTIFIED_WP_CAP} WP)`}
              </span>

              {wanted.identified && onIdentityPurge && (
                <button
                  type="button"
                  data-law-identity-purge="true"
                  disabled={isBlocked || agencyOpCdLeft > 0 || purgeCdLeft > 0 || totalFunds < purgeCost}
                  onClick={() => {
                    const k = 'law_identity_purge';
                    if (confirmLawKey === k) {
                      setConfirmLawKey(null);
                      onIdentityPurge();
                    } else {
                      setConfirmLawKey(k);
                    }
                  }}
                  className={`px-2.5 py-1 rounded-full border text-[10px] font-mono font-bold cursor-pointer transition disabled:opacity-35 ${
                    confirmLawKey === 'law_identity_purge'
                      ? 'bg-rose-600 border-rose-300 text-white'
                      : 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-400/40 text-amber-200'
                  }`}
                >
                  {confirmLawKey === 'law_identity_purge'
                    ? isAr
                      ? `تأكيد مسح الهوية ($${purgeCost.toLocaleString('en-US')})؟`
                      : `Confirm Identity Purge ($${purgeCost.toLocaleString('en-US')})?`
                    : purgeCdLeft > 0
                    ? isAr
                      ? `مسح الهوية (انتظر ${purgeCdLeft}ي)`
                      : `ID Purge (${purgeCdLeft}d CD)`
                    : isAr
                    ? `مسح الهوية والشهادة ($${purgeCost.toLocaleString('en-US')})`
                    : `Witness & ID Purge ($${purgeCost.toLocaleString('en-US')})`}
                </button>
              )}
            </div>
          </div>

          {/* Escalating Non-Linear Wanted Points Progress Track */}
          <div className="space-y-2 bg-black/40 border border-white/[0.06] rounded-xl p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
              <span className="text-zinc-200 font-bold">
                {progress.points.toLocaleString('en-US')} /{' '}
                {(progress.nextStarThreshold ?? WANTED_MAX_POINTS).toLocaleString('en-US')} WP
              </span>
              <span className="text-zinc-400">
                {progress.nextStarThreshold
                  ? isAr
                    ? `المتبقي للنجمة ${stars + 1}★: ${progress.wpToNextStar.toLocaleString('en-US')} WP`
                    : `${progress.wpToNextStar.toLocaleString('en-US')} WP to ${stars + 1}★`
                  : isAr
                  ? 'أقصى مستوى مطلوبية عالمية (5★ نشرة حمراء بيومترية)'
                  : 'APEX GLOBAL MANHUNT (5★ BIOMETRIC RED NOTICE)'}
              </span>
            </div>

            <div className="relative h-2.5 rounded-full bg-zinc-900 border border-white/[0.07] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  stars >= 4
                    ? 'bg-gradient-to-r from-amber-500 via-rose-500 to-rose-400'
                    : stars >= 2
                    ? 'bg-gradient-to-r from-amber-600 to-amber-400'
                    : 'bg-gradient-to-r from-emerald-500 to-amber-400'
                }`}
                style={{
                  width: `${Math.min(100, (progress.points / WANTED_MAX_POINTS) * 100)}%`,
                }}
              />
            </div>

            {/* Escalating Star Threshold Legend */}
            <div className="grid grid-cols-5 gap-1 pt-0.5 text-[10px] font-mono text-center">
              {[1, 2, 3, 4, 5].map((st) => {
                const req = WANTED_STAR_THRESHOLDS[st];
                const reached = progress.points >= req;
                return (
                  <div
                    key={st}
                    className={`rounded-md py-1 border ${
                      reached
                        ? st >= 4
                          ? 'bg-rose-500/15 border-rose-500/35 text-rose-300 font-bold'
                          : 'bg-amber-500/15 border-amber-500/35 text-amber-300 font-bold'
                        : 'bg-zinc-900/60 border-white/[0.04] text-zinc-500'
                    }`}
                  >
                    {st}★ • {req.toLocaleString('en-US')}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Law 3.0: 4 Independent Agency Case Files */}
          <div
            data-law-agency-cases="true"
            className="grid grid-cols-2 sm:grid-cols-4 gap-2"
          >
            {LAW_AGENCIES.map((ag) => {
              const casePct = Math.round(wanted.agencyCases?.[ag.id] ?? 0);
              const caseStage = getAgencyCaseStage(casePct);
              const hasTap = detectedWiretaps.includes(ag.id);
              const intim = wanted.intimidatedAgencies?.[ag.id];
              const isIntim = Boolean(intim && intim.untilDay > state.day);
              return (
                <div
                  key={ag.id}
                  className={`rounded-xl border p-2.5 space-y-1.5 ${
                    hasTap
                      ? 'bg-rose-950/35 border-rose-500/50'
                      : casePct >= 50
                      ? 'bg-amber-950/25 border-amber-500/35'
                      : 'bg-zinc-900/70 border-white/[0.06]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[10px] font-mono">
                    <span className="text-zinc-300 font-bold truncate">
                      {isAr ? ag.nameAr.split(' (')[0] : ag.nameEn.split(' (')[0]}
                    </span>
                    <span
                      className={`font-black ${
                        casePct >= 70
                          ? 'text-rose-400'
                          : casePct >= 40
                          ? 'text-amber-300'
                          : 'text-emerald-400'
                      }`}
                    >
                      {casePct}%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-zinc-950 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        casePct >= 70
                          ? 'bg-rose-500'
                          : casePct >= 40
                          ? 'bg-amber-400'
                          : 'bg-emerald-500'
                      }`}
                      style={{ width: `${Math.min(100, casePct)}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap gap-1 text-[9px] font-mono">
                    {hasTap && (
                      <span className="px-1 py-0.5 rounded bg-rose-500/25 text-rose-200 border border-rose-400/40 font-bold">
                        {isAr ? 'تنصّت!' : 'WIRETAP!'}
                      </span>
                    )}
                    {ag.id === 'local_pd' && payrollActive && (
                      <span className="px-1 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                        {isAr ? 'رواتب نشطة' : 'Payroll'}
                      </span>
                    )}
                    {ag.id === 'customs_dea' && greenlaneActive && (
                      <span className="px-1 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                        {isAr ? 'ممر أخضر' : 'Greenlane'}
                      </span>
                    )}
                    {isIntim && (
                      <span className="px-1 py-0.5 rounded bg-amber-500/20 text-amber-300">
                        {isAr ? 'مُرهَب' : 'Intimidated'}
                      </span>
                    )}
                    {!hasTap &&
                      !(ag.id === 'local_pd' && payrollActive) &&
                      !(ag.id === 'customs_dea' && greenlaneActive) &&
                      !isIntim && (
                        <span
                          data-agency-case-stage={caseStage.stage}
                          className={
                            caseStage.stage === 'indictment'
                              ? 'text-rose-300 font-bold'
                              : caseStage.stage === 'warrant'
                              ? 'text-amber-300 font-bold'
                              : caseStage.stage === 'active'
                              ? 'text-sky-300'
                              : 'text-zinc-500'
                          }
                        >
                          {isAr ? caseStage.labelAr : caseStage.labelEn}
                        </span>
                      )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* 4 Live Law Telemetry KPI Tiles */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono">
            <div className="bg-zinc-900/70 border border-white/[0.06] rounded-xl p-2.5">
              <div className="text-[10px] text-zinc-500 font-sans">
                {isAr ? 'حساسية الحرارة' : 'Heat Sensitivity'}
              </div>
              <div className="text-sm font-black text-amber-300 mt-0.5">
                {(1 + stars * 0.12).toFixed(2)}×
              </div>
            </div>

            <div className="bg-zinc-900/70 border border-white/[0.06] rounded-xl p-2.5">
              <div className="text-[10px] text-zinc-500 font-sans">
                {isAr ? 'تبريد الملف (Cold Case)' : 'Cold-Case Streak'}
              </div>
              <div
                data-coldcase-streak="true"
                className="text-sm font-black text-emerald-400 mt-0.5"
              >
                {wanted.calmStreakDays >= WANTED_CONFIG.coldCaseStartDays
                  ? isAr
                    ? `نشط (${wanted.calmStreakDays}ي)`
                    : `ACTIVE (${wanted.calmStreakDays}d)`
                  : isAr
                  ? `${wanted.calmStreakDays}/${WANTED_CONFIG.coldCaseStartDays}ي`
                  : `${wanted.calmStreakDays}/${WANTED_CONFIG.coldCaseStartDays}d`}
                {state.gang.hasLawyer ? ' • 2×' : ''}
              </div>
            </div>

            <div className="bg-zinc-900/70 border border-white/[0.06] rounded-xl p-2.5">
              <div className="text-[10px] text-zinc-500 font-sans">
                {stars >= 5
                  ? isAr
                    ? 'النشرة الحمراء (5★ بيومتري)'
                    : '5★ Biometric Red Notice'
                  : isAr
                  ? 'قائمة المطارات (3★+)'
                  : 'Airport Watchlist'}
              </div>
              <div
                className={`text-sm font-black mt-0.5 ${
                  noFlyActive ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                {noFlyActive
                  ? stars >= 5
                    ? isAr
                      ? 'حظر بيومتري'
                      : 'BIOMETRIC LOCK'
                    : heatNoFly && stars < 3
                    ? isAr
                      ? 'حظر (Heat 80%+)'
                      : 'NO-FLY (HEAT 80%+)'
                    : isAr
                    ? 'حظر طيران'
                    : 'NO-FLY'
                  : stars >= 5
                  ? cleanIdCharges > 0
                    ? isAr
                      ? `هوية نظيفة (${cleanIdCharges})`
                      : `CLEAN ID (${cleanIdCharges})`
                    : isAr
                    ? 'متجاوز (عميل)'
                    : 'BYPASSED (MOLE)'
                  : stars >= 3
                  ? state.gang.hasFakePassport
                    ? isAr
                      ? 'متجاوز'
                      : 'BYPASSED'
                    : isAr
                    ? 'متجاوز (عميل)'
                    : 'BYPASSED (MOLE)'
                  : isAr
                  ? 'مفتوح'
                  : 'CLEAR'}
              </div>
            </div>

            <div className="bg-zinc-900/70 border border-white/[0.06] rounded-xl p-2.5">
              <div className="text-[10px] text-zinc-500 font-sans">
                {isAr ? 'عملاء مُخترَقون' : 'Compromised Moles'}
              </div>
              <div className="text-sm font-black text-sky-300 mt-0.5">
                {activeMolesCount} / {LAW_AGENCIES.length}
              </div>
            </div>
          </div>
        </div>

        {/* Active Counter-Intel Alert Strips (Raid Tip-Off & Detected Wiretaps) */}
        {(raidTipoff || detectedWiretaps.length > 0) && (
          <div className="px-4 py-2.5 border-t border-white/[0.06] bg-black/50 space-y-2">
            {raidTipoff && (
              <div
                data-law-raid-tipoff="true"
                className="rounded-xl border border-amber-500/45 bg-amber-950/35 px-3 py-2 flex items-start gap-2 text-amber-200 text-[11px]"
              >
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-amber-300">
                    {isAr
                      ? `إنذار جاسوس مسبق (اليوم ${raidTipoff.scheduledDay}): `
                      : `Mole Raid Tip-Off (Day ${raidTipoff.scheduledDay}): `}
                  </span>
                  {isAr
                    ? `حذّرك ${raidTipoff.moleCodenameAr || 'جاسوسك'} من مداهمة ${raidTipoff.agency === 'fbi' ? 'FBI' : 'شرطة'} وشيكة — اختفِ أو هدّئ حرارتك الآن!`
                    : `${raidTipoff.moleCodenameEn || 'Your Mole'} warns of an imminent ${raidTipoff.agency === 'fbi' ? 'FBI' : 'Police'} raid — Go Dark or cool Heat now!`}
                </div>
              </div>
            )}
            {detectedWiretaps.length > 0 && (
              <div
                data-law-wiretap-alert="true"
                className="rounded-xl border border-rose-500/50 bg-rose-950/40 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-rose-200 text-[11px]"
              >
                <span className="flex items-center gap-1.5 font-semibold">
                  <Radio className="w-4 h-4 text-rose-400 shrink-0 animate-pulse" />
                  {isAr
                    ? `جهاز تنصّت نشط (${detectedWiretaps.map((w) => w.toUpperCase()).join('، ')}): +2%/ي نمو ملف التحقيق و+15% خطر مداهمة وتدقيق!`
                    : `Active Wiretap Detected (${detectedWiretaps.map((w) => w.toUpperCase()).join(', ')}): +2%/d Case growth & +15% Raid/Audit risk!`}
                </span>
                {onCounterSweep && (
                  <button
                    type="button"
                    disabled={isBlocked || agencyOpCdLeft > 0 || totalFunds < sweepCost}
                    onClick={onCounterSweep}
                    className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-35 text-white font-bold text-[10px] cursor-pointer transition shrink-0"
                  >
                    {isAr
                      ? `مسح مضاد للتنصت ($${sweepCost.toLocaleString('en-US')})`
                      : `Sweep Wiretaps ($${sweepCost.toLocaleString('en-US')})`}
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Compact Tactical Heat Bridge Strip */}
        {onOpenHeat && (
          <div className="px-4 py-2 border-t border-white/[0.06] bg-black/35 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-2 font-mono text-zinc-300">
              <Flame className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span>
                {isAr
                  ? `الحرارة الميدانية: ${Math.round(state.heat)}% • مداهمة الليلة: ${ops.tonightRaidChancePct}% • تبريد: -${ops.dailyCoolRate}%/ي`
                  : `Tactical Heat: ${Math.round(state.heat)}% • Raid Tonight: ${ops.tonightRaidChancePct}% • Cool: -${ops.dailyCoolRate}%/d`}
              </span>
            </div>
            <button
              type="button"
              onClick={onOpenHeat}
              className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 border border-rose-500/35 font-bold cursor-pointer transition"
            >
              {isAr ? 'عمليات التبريد السريع ←' : 'Quick Heat Ops →'}
            </button>
          </div>
        )}

        {/* Segmented Command Deck Switcher */}
        <div className="grid grid-cols-2 border-t border-white/[0.07] bg-zinc-900/60">
          {(
            [
              {
                id: 'agencies',
                icon: Siren,
                ar: 'الجهات والعمليات المضادة',
                en: 'Agencies & Jurisdiction Ops',
              },
              {
                id: 'vault',
                icon: FolderLock,
                ar: `خزنة الابتزاز والمزايا (${wanted.leverageFiles.length})`,
                en: `Kompromat Vault & Perks (${wanted.leverageFiles.length})`,
              },
            ] as const
          ).map((seg) => {
            const Icon = seg.icon;
            const active = view === seg.id;
            return (
              <button
                key={seg.id}
                type="button"
                onClick={() => setView(seg.id)}
                className={`min-h-[42px] flex items-center justify-center gap-1.5 px-2 py-2.5 font-bold text-[11px] cursor-pointer transition border-b-2 ${
                  active
                    ? 'bg-zinc-900 text-amber-300 border-amber-400'
                    : 'text-zinc-400 border-transparent hover:text-zinc-200 hover:bg-zinc-900/40'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{isAr ? seg.ar : seg.en}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Law Operation Outcome Banner */}
      {latestLawOutcome && (
        <div
          data-law-outcome-banner="true"
          className={`rounded-xl border px-3.5 py-2.5 flex items-center gap-2.5 text-xs ${
            latestLawOutcome.type === 'danger'
              ? 'bg-rose-950/50 border-rose-500/45 text-rose-100'
              : latestLawOutcome.type === 'warn'
              ? 'bg-amber-950/45 border-amber-500/45 text-amber-100'
              : 'bg-emerald-950/45 border-emerald-500/45 text-emerald-100'
          }`}
        >
          {latestLawOutcome.type === 'danger' ? (
            <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span className="leading-snug font-semibold">
            {isAr ? latestLawOutcome.textAr : latestLawOutcome.textEn}
          </span>
        </div>
      )}

      {/* Mole Network 2.0: Living Espionage Command Desk */}
      {activeMoles.length > 0 && (
        <div
          data-active-moles-roster="true"
          data-alert-focus="law-moles"
          className="rounded-2xl border border-emerald-500/35 bg-emerald-950/20 p-3.5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-black text-emerald-300 flex items-center gap-1.5 text-xs uppercase tracking-wider">
              <Eye className="w-4 h-4 shrink-0" />
              <span>
                {isAr
                  ? `شبكة الجواسيس الحية (${activeMoles.length}/${LAW_AGENCIES.length})`
                  : `Living Mole Network (${activeMoles.length}/${LAW_AGENCIES.length})`}
              </span>
            </div>
            <span className="text-[10px] font-mono text-emerald-300/85">
              {isAr
                ? 'إنقاذات حقيقية • أوامر ميدانية • مراقبة الشؤون الداخلية'
                : 'Live Intercepts • Active Favors • Internal Affairs Exposure'}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {activeMoles.map(
              ({ agency, comp, suppPct, daysLeft, exposure, savesCount, favorCdLeft, coverCost }) => {
                const favMeta = MOLE_FAVOR_META[agency.id];
                const expDanger = exposure >= MOLE_NETWORK_CONFIG.burnRiskThreshold;
                const expWarn = exposure >= 55 && !expDanger;
                const canCallFavor = !isBlocked && favorCdLeft === 0 && Boolean(onCallMoleFavor);
                const canCover =
                  !isBlocked && exposure > 0 && totalFunds >= coverCost && Boolean(onManageMole);
                const cutKey = `mole_cut_${agency.id}`;
                return (
                  <div
                    key={agency.id}
                    data-mole-card={agency.id}
                    data-alert-focus={`mole-${agency.id}`}
                    className={`rounded-xl border bg-zinc-950/95 px-3 py-3 space-y-2.5 ${
                      expDanger
                        ? 'border-rose-500/60 shadow-[0_0_20px_rgba(244,63,94,0.14)]'
                        : expWarn
                        ? 'border-amber-500/45'
                        : 'border-emerald-500/30'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-black text-zinc-100 text-xs flex flex-wrap items-center gap-1.5">
                          <span>
                            {isAr ? comp.codenameAr || agency.nameAr : comp.codenameEn || agency.nameEn}
                          </span>
                          <span className="text-[10px] font-mono font-bold text-sky-300 bg-sky-500/15 border border-sky-400/35 px-1.5 py-0.5 rounded">
                            {isAr ? `إنقاذات: ${savesCount}` : `Saves: ${savesCount}`}
                          </span>
                        </div>
                        <div className="text-[10px] text-zinc-400 mt-0.5">
                          {isAr ? agency.nameAr : agency.nameEn} •{' '}
                          {isAr
                            ? comp.roleAr || MOLE_EFFECT_LABEL[agency.id].ar
                            : comp.roleEn || MOLE_EFFECT_LABEL[agency.id].en}
                        </div>
                      </div>
                      <span className="font-mono text-[10px] font-black px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 shrink-0">
                        -{suppPct}% • {daysLeft}
                        {isAr ? 'ي' : 'd'}
                      </span>
                    </div>

                    {/* Internal Affairs Exposure Meter */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[10px] font-mono">
                        <span className="text-zinc-400">
                          {isAr ? 'انكشاف الشؤون الداخلية (Exposure)' : 'Internal Affairs Exposure'}
                        </span>
                        <span
                          className={`font-black ${
                            expDanger
                              ? 'text-rose-400'
                              : expWarn
                              ? 'text-amber-300'
                              : 'text-emerald-300'
                          }`}
                        >
                          {exposure}%
                          {expDanger ? (isAr ? ' • خطر سقوط!' : ' • BURN RISK!') : ''}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-zinc-900 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            expDanger
                              ? 'bg-rose-500'
                              : expWarn
                              ? 'bg-amber-400'
                              : 'bg-emerald-500'
                          }`}
                          style={{ width: `${Math.min(100, exposure)}%` }}
                        />
                      </div>
                    </div>

                    {(comp.lastReportAr || comp.lastReportEn) && (
                      <div className="rounded-lg bg-zinc-900/80 border border-white/[0.06] px-2.5 py-1.5 text-[10px] text-zinc-300 leading-snug">
                        <span className="font-mono text-amber-300 font-bold">
                          {isAr
                            ? `آخر برقية (ي${comp.lastReportDay || state.day}): `
                            : `Last Wire (D${comp.lastReportDay || state.day}): `}
                        </span>
                        {isAr ? comp.lastReportAr : comp.lastReportEn}
                      </div>
                    )}

                    <p className="text-[10px] text-zinc-400 leading-snug">
                      {isAr ? MOLE_EFFECT_LABEL[agency.id].ar : MOLE_EFFECT_LABEL[agency.id].en}
                    </p>

                    {(onCallMoleFavor || onManageMole) && (
                      <div className="space-y-1.5 pt-1 border-t border-white/[0.06]">
                        {onCallMoleFavor && (
                          <button
                            type="button"
                            data-mole-favor={agency.id}
                            disabled={!canCallFavor}
                            onClick={() => onCallMoleFavor(agency.id)}
                            title={isAr ? favMeta.descAr : favMeta.descEn}
                            className="w-full min-h-[38px] px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-35 disabled:cursor-not-allowed border border-amber-400/45 text-amber-100 font-bold text-[11px] flex items-center justify-between gap-2 cursor-pointer transition"
                          >
                            <span className="inline-flex items-center gap-1.5 truncate">
                              <Zap className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                              <span className="truncate">
                                {favorCdLeft > 0
                                  ? isAr
                                    ? `${favMeta.titleAr} (تبريد ${favorCdLeft}ي)`
                                    : `${favMeta.titleEn} (CD ${favorCdLeft}d)`
                                  : isAr
                                  ? favMeta.titleAr
                                  : favMeta.titleEn}
                              </span>
                            </span>
                            <span className="text-[9px] font-mono text-amber-300/90 shrink-0">
                              +{MOLE_NETWORK_CONFIG.favors[agency.id].exposureGain}% Exp
                            </span>
                          </button>
                        )}
                        {onManageMole && (
                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              data-mole-cover={agency.id}
                              disabled={!canCover}
                              onClick={() => onManageMole(agency.id, 'cover_tracks')}
                              className="min-h-[34px] px-2 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-35 disabled:cursor-not-allowed border border-sky-400/35 text-sky-200 font-bold text-[10px] cursor-pointer transition"
                            >
                              {isAr
                                ? `تغطية الأثر ($${coverCost.toLocaleString('en-US')})`
                                : `Cover Tracks ($${coverCost.toLocaleString('en-US')})`}
                            </button>
                            <button
                              type="button"
                              data-mole-cut={agency.id}
                              disabled={isBlocked}
                              onClick={() => {
                                if (confirmLawKey === cutKey) {
                                  setConfirmLawKey(null);
                                  onManageMole(agency.id, 'cut_loose');
                                } else {
                                  setConfirmLawKey(cutKey);
                                }
                              }}
                              className={`min-h-[34px] px-2 py-1 rounded-lg border font-bold text-[10px] inline-flex items-center justify-center gap-1 cursor-pointer transition disabled:opacity-35 ${
                                confirmLawKey === cutKey
                                  ? 'bg-rose-600 border-rose-400 text-white'
                                  : 'bg-zinc-900 hover:bg-rose-950/60 border-zinc-700 hover:border-rose-500/45 text-zinc-300 hover:text-rose-200'
                              }`}
                            >
                              <UserX className="w-3 h-3 shrink-0" />
                              <span>
                                {confirmLawKey === cutKey
                                  ? isAr
                                    ? 'تأكيد الفصل؟'
                                    : 'Confirm Cut?'
                                  : isAr
                                  ? 'حرق القناة بأمان'
                                  : 'Cut Loose'}
                              </span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              }
            )}
          </div>
        </div>
      )}

      {/* ================= VIEW 1: AGENCIES & JURISDICTION OPS ================= */}
      {view === 'agencies' && (
        <div className="space-y-3">
          {/* Targeted Intel Tier Selector + Cooldowns Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-zinc-950/80 px-3 py-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold text-zinc-400">
                {isAr ? 'مستوى استخبارات Kompromat:' : 'Target Intel Op Tier:'}
              </span>
              {([1, 2, 3] as LeverageTier[]).map((tier) => {
                const locked = tier === 3 && !wanted.hasWiretapNetwork;
                const active = effectiveTier === tier;
                return (
                  <button
                    key={tier}
                    type="button"
                    disabled={locked}
                    onClick={() => setSelectedIntelTier(tier)}
                    className={`px-2 py-0.5 rounded-md font-mono text-[10px] font-bold border cursor-pointer transition disabled:opacity-35 disabled:cursor-not-allowed ${
                      active
                        ? 'bg-sky-500/25 border-sky-400/60 text-sky-200'
                        : 'bg-zinc-900 border-white/[0.07] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    T{tier}
                    {tier === 1
                      ? isAr
                        ? ' عادي'
                        : ' Std'
                      : tier === 2
                      ? ' 1.65×'
                      : isAr
                      ? ' 2.6× (تنصت)'
                      : ' 2.6× (Net)'}
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
              <span className="px-2 py-0.5 rounded bg-zinc-900 border border-white/[0.07] text-sky-300">
                {intelCdLeft > 0
                  ? isAr
                    ? `استخبارات: ${intelCdLeft}ي`
                    : `Intel CD: ${intelCdLeft}d`
                  : isAr
                  ? 'استخبارات: جاهز'
                  : 'Intel: READY'}
              </span>
              <span className="px-2 py-0.5 rounded bg-zinc-900 border border-white/[0.07] text-emerald-300">
                {agencyOpCdLeft > 0
                  ? isAr
                    ? `عمليات: ${agencyOpCdLeft}ي`
                    : `Ops CD: ${agencyOpCdLeft}d`
                  : isAr
                  ? 'عمليات: جاهز'
                  : 'Ops: READY'}
              </span>
              <span className="px-2 py-0.5 rounded bg-zinc-900 border border-white/[0.07] text-rose-300">
                {threatCdLeft > 0
                  ? isAr
                    ? `تهديد: ${threatCdLeft}ي`
                    : `Threat CD: ${threatCdLeft}d`
                  : isAr
                  ? 'تهديد: جاهز'
                  : 'Threat: READY'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {LAW_AGENCIES.map((ag) => {
              const supp = getAgencySuppression(state, ag.id);
              const comp = wanted.compromisedOfficials.find(
                (c) => c.agency === ag.id && c.untilDay > state.day
              );
              const gatherCost = getGatherIntelCost(state, ag.id, effectiveTier);
              const canGather =
                !isBlocked &&
                intelCdLeft === 0 &&
                wanted.leverageFiles.length < 12 &&
                totalFunds >= gatherCost;
              const allowsThreat = DIRECT_THREAT_ALLOWED_AGENCIES.has(ag.id);
              const threatPrev = getDirectThreatPreview(state, ag.id);
              const casePct = Math.round(wanted.agencyCases?.[ag.id] ?? 0);

              return (
                <div
                  key={ag.id}
                  data-law-agency-card={ag.id}
                  className={`rounded-2xl border p-4 space-y-3 bg-zinc-950/90 transition ${
                    supp > 0
                      ? 'border-emerald-500/45 shadow-[0_0_24px_rgba(16,185,129,0.08)]'
                      : 'border-white/[0.08] hover:border-white/[0.14]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono font-black px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                          {AGENCY_STAR_BADGE[ag.id]}
                        </span>
                        <h3 className="font-black text-sm text-zinc-100">
                          {isAr ? ag.nameAr : ag.nameEn}
                        </h3>
                      </div>
                      <p className="text-[11px] text-zinc-400 mt-1">
                        {isAr ? ag.jurisdictionAr : ag.jurisdictionEn}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span className="text-[10px] font-mono font-bold bg-zinc-900 text-zinc-200 border border-white/[0.08] px-2 py-0.5 rounded">
                        {isAr ? `ملف: ${casePct}%` : `Case: ${casePct}%`}
                      </span>
                      {supp > 0 && comp && (
                        <span className="text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 px-2 py-0.5 rounded-lg">
                          -{Math.round(supp * 100)}% • {comp.untilDay - state.day}
                          {isAr ? 'ي' : 'd'}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Direct Threat Odds Bar ONLY for Local PD & Customs/DEA */}
                  {allowsThreat ? (
                    <div className="bg-zinc-900/70 border border-white/[0.05] rounded-xl p-2.5 space-y-1.5">
                      <div className="flex items-center justify-between text-[10px] font-mono">
                        <span className="text-zinc-400">
                          {ag.id === 'customs_dea'
                            ? isAr
                              ? 'احتمال ترهيب مفتش الميناء'
                              : 'Port Inspector Intimidation Odds'
                            : isAr
                            ? 'احتمال نجاح التهديد المباشر'
                            : 'Direct Threat Success Odds'}
                        </span>
                        <span
                          className={`font-black ${
                            threatPrev.successChancePct >= 65
                              ? 'text-emerald-400'
                              : threatPrev.successChancePct >= 40
                              ? 'text-amber-300'
                              : 'text-rose-400'
                          }`}
                        >
                          {threatPrev.successChancePct}%
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-zinc-950 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            threatPrev.successChancePct >= 65
                              ? 'bg-emerald-500'
                              : threatPrev.successChancePct >= 40
                              ? 'bg-amber-500'
                              : 'bg-rose-500'
                          }`}
                          style={{ width: `${threatPrev.successChancePct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500">
                        <span className="text-emerald-400/90">
                          {isAr
                            ? `نجاح: -${threatPrev.wpReduction} WP`
                            : `Win: -${threatPrev.wpReduction} WP`}
                        </span>
                        <span className="text-rose-400/90">
                          {isAr
                            ? `فشل: +${threatPrev.failHeatGain}% Heat / +${threatPrev.failWpGain} WP`
                            : `Fail: +${threatPrev.failHeatGain}% / +${threatPrev.failWpGain} WP`}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-zinc-900/70 border border-white/[0.05] rounded-xl p-2.5 text-[10px] text-zinc-400 leading-relaxed">
                      {ag.id === 'fbi'
                        ? isAr
                          ? 'الـ FBI هيئة فيدرالية محصّنة ضد الترهيب المباشر — استخدم المسح المضاد للتنصت، تلفيق RICO لمنافس، أو اختراق جاسوس.'
                          : 'FBI task forces cannot be street-threatened — use Counter-Surveillance Sweep, Plant RICO Evidence, or Kompromat Moles.'
                        : isAr
                        ? 'الإنتربول شبكة دولية فوق الترهيب المحلي — تجاوز النشرة الحمراء 5★ عبر الهوية النظيفة أو عميل إنتربول.'
                        : 'Interpol cannot be street-threatened — bypass 5★ Biometric Red Notices via Clean Identity Pouches or an Interpol Mole.'}
                    </div>
                  )}

                  {/* Primary Action Row: Gather Intel + Agency-Authentic Operation 1 */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={!canGather}
                      onClick={() => onGatherIntel(ag.id, effectiveTier)}
                      className="min-h-[44px] flex flex-col items-center justify-center rounded-xl bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-35 text-sky-200 border border-sky-500/35 px-2 py-1.5 font-bold cursor-pointer transition"
                    >
                      <span className="flex items-center gap-1 text-[11px]">
                        <FolderLock className="w-3.5 h-3.5" />
                        {isAr ? `جمع ملف T${effectiveTier}` : `Gather T${effectiveTier} Intel`}
                      </span>
                      <span className="text-[10px] font-mono text-sky-300">
                        ${gatherCost.toLocaleString('en-US')}
                      </span>
                    </button>

                    {allowsThreat ? (
                      <button
                        type="button"
                        disabled={!threatPrev.eligible}
                        onClick={() => {
                          const k = `threat_${ag.id}`;
                          if (confirmLawKey === k) {
                            setConfirmLawKey(null);
                            onDirectThreat(ag.id);
                          } else {
                            setConfirmLawKey(k);
                          }
                        }}
                        className={`min-h-[44px] flex flex-col items-center justify-center rounded-xl disabled:opacity-35 border px-2 py-1.5 font-bold cursor-pointer transition active:scale-[0.98] ${
                          confirmLawKey === `threat_${ag.id}`
                            ? 'bg-rose-600 text-white border-rose-300 ring-2 ring-rose-400/50'
                            : 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 border-rose-500/35'
                        }`}
                      >
                        <span className="flex items-center gap-1 text-xs">
                          <Skull className="w-3.5 h-3.5" />
                          {confirmLawKey === `threat_${ag.id}`
                            ? isAr
                              ? 'تأكيد التهديد؟'
                              : 'Confirm Threat?'
                            : isAr
                            ? 'تهديد مباشر'
                            : 'Direct Threat'}
                        </span>
                        <span className="text-[10px] font-mono text-rose-300">
                          {(state.heatOps?.layingLowDaysLeft ?? 0) > 0
                            ? isAr
                              ? 'مغلق (اختفاء)'
                              : 'Locked (Go Dark)'
                            : threatPrev.enforcersCount < 1
                            ? isAr
                              ? 'يتطلب مقاتل 1+ بالمدينة'
                              : 'Need 1+ Local Fighter'
                            : threatCdLeft > 0
                            ? `CD ${threatCdLeft}d`
                            : wanted.points <= 0
                            ? isAr
                              ? `${threatPrev.successChancePct}% • غير مستفز (+8% Heat)`
                              : `${threatPrev.successChancePct}% • Unprovoked (+8% Heat)`
                            : `${threatPrev.successChancePct}% • -${threatPrev.wpReduction} WP`}
                        </span>
                      </button>
                    ) : ag.id === 'fbi' ? (
                      <button
                        type="button"
                        data-law-op="counter_sweep"
                        disabled={
                          !onCounterSweep ||
                          isBlocked ||
                          agencyOpCdLeft > 0 ||
                          totalFunds < sweepCost
                        }
                        onClick={() => onCounterSweep?.()}
                        className="min-h-[44px] flex flex-col items-center justify-center rounded-xl bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-35 text-amber-200 border border-amber-500/35 px-2 py-1.5 font-bold cursor-pointer transition"
                      >
                        <span className="flex items-center gap-1 text-[11px]">
                          <Radio className="w-3.5 h-3.5" />
                          {isAr ? 'مسح مضاد للتنصت' : 'Counter-Sweep'}
                        </span>
                        <span className="text-[10px] font-mono text-amber-300">
                          ${sweepCost.toLocaleString('en-US')} • -{LAW_OPS3_CONFIG.sweepCaseCut}%
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        data-law-op="clean_identity"
                        disabled={
                          !onAcquireCleanIdentity ||
                          isBlocked ||
                          agencyOpCdLeft > 0 ||
                          totalFunds < cleanIdCost
                        }
                        onClick={() => onAcquireCleanIdentity?.()}
                        className="min-h-[44px] flex flex-col items-center justify-center rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-35 text-emerald-200 border border-emerald-500/35 px-2 py-1.5 font-bold cursor-pointer transition"
                      >
                        <span className="flex items-center gap-1 text-[11px]">
                          <Globe className="w-3.5 h-3.5" />
                          {isAr
                            ? `حقيبة هوية نظيفة (+${LAW_OPS3_CONFIG.cleanIdentityCharges})`
                            : `Clean ID Pouch (+${LAW_OPS3_CONFIG.cleanIdentityCharges})`}
                        </span>
                        <span className="text-[10px] font-mono text-emerald-300">
                          ${cleanIdCost.toLocaleString('en-US')} • {isAr ? `رصيد ${cleanIdCharges}` : `Has ${cleanIdCharges}`}
                        </span>
                      </button>
                    )}
                  </div>

                  {/* Secondary Jurisdiction-Authentic Operation Strip */}
                  {ag.id === 'local_pd' && onActivatePrecinctPayroll && (
                    <button
                      type="button"
                      data-law-op="precinct_payroll"
                      disabled={isBlocked || agencyOpCdLeft > 0 || totalFunds < payrollCost}
                      onClick={onActivatePrecinctPayroll}
                      className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 disabled:opacity-35 border border-emerald-500/30 text-emerald-200 flex items-center justify-between gap-2 font-bold text-[11px] cursor-pointer transition"
                    >
                      <span>
                        {isAr
                          ? `رواتب قسم ${currentCityName} (${LAW_OPS3_CONFIG.precinctPayrollDays}ي • -25% مداهمات • كمين ${payrollStingRisk}%)`
                          : `${currentCityName} Precinct Payroll (${LAW_OPS3_CONFIG.precinctPayrollDays}d • -25% Raids • ${payrollStingRisk}% Sting)`}
                      </span>
                      <span className="font-mono text-[10px] text-emerald-300 shrink-0">
                        ${payrollCost.toLocaleString('en-US')}
                      </span>
                    </button>
                  )}

                  {ag.id === 'customs_dea' && onActivatePortGreenlane && (
                    <button
                      type="button"
                      data-law-op="port_greenlane"
                      disabled={isBlocked || agencyOpCdLeft > 0 || totalFunds < greenlaneCost}
                      onClick={onActivatePortGreenlane}
                      className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 disabled:opacity-35 border border-emerald-500/30 text-emerald-200 flex items-center justify-between gap-2 font-bold text-[11px] cursor-pointer transition"
                    >
                      <span>
                        {isAr
                          ? `ميناء ${currentCityName} الأخضر (${LAW_OPS3_CONFIG.portGreenlaneDays}ي • -30% جمارك • كمين ${greenlaneStingRisk}%)`
                          : `${currentCityName} Port Greenlane (${LAW_OPS3_CONFIG.portGreenlaneDays}d • -30% Customs • ${greenlaneStingRisk}% Sting)`}
                      </span>
                      <span className="font-mono text-[10px] text-emerald-300 shrink-0">
                        ${greenlaneCost.toLocaleString('en-US')}
                      </span>
                    </button>
                  )}

                  {ag.id === 'fbi' && onPlantRicoEvidence && state.rivals.length > 0 && (
                    <div className="rounded-xl border border-rose-500/25 bg-rose-950/20 p-2.5 space-y-2">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="font-bold text-rose-300">
                          {(() => {
                            const ricoRisk = getLawOpStingRisk(state, 'plant_rico', hasIntelOnRicoTarget);
                            return isAr
                              ? `تلفيق ملف RICO لمنافس (${ricoRisk === 0 ? 'محمي بجاسوس FBI' : `خطر انكشاف ${ricoRisk}%`})`
                              : `Plant RICO on Rival (${ricoRisk === 0 ? 'FBI Mole Shielded' : `${ricoRisk}% Backfire Risk`})`;
                          })()}
                        </span>
                        <span className="font-mono text-zinc-400">
                          {plantRicoCdLeft > 0
                            ? `CD ${plantRicoCdLeft}d`
                            : `$${ricoCost.toLocaleString('en-US')}`}
                        </span>
                      </div>
                      <div className="flex gap-1.5">
                        <select
                          value={effectiveRicoTarget}
                          onChange={(e) => setRicoTargetId(e.target.value)}
                          className="flex-1 min-w-0 min-h-[36px] bg-zinc-950 border border-white/[0.12] rounded-lg px-2 py-1 text-base md:text-xs text-zinc-200"
                        >
                          {state.rivals.map((r) => (
                            <option key={r.id} value={r.id}>
                              {isAr ? r.nameAr : r.nameEn}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          data-law-op="plant_rico"
                          disabled={
                            isBlocked ||
                            plantRicoCdLeft > 0 ||
                            !effectiveRicoTarget ||
                            totalFunds < ricoCost
                          }
                          onClick={() => {
                            const k = `rico_${effectiveRicoTarget}`;
                            if (confirmLawKey === k) {
                              setConfirmLawKey(null);
                              onPlantRicoEvidence(effectiveRicoTarget);
                            } else {
                              setConfirmLawKey(k);
                            }
                          }}
                          className={`px-3 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition disabled:opacity-35 shrink-0 ${
                            confirmLawKey === `rico_${effectiveRicoTarget}`
                              ? 'bg-rose-600 border-rose-300 text-white'
                              : 'bg-rose-500/20 hover:bg-rose-500/35 border-rose-400/45 text-rose-200'
                          }`}
                        >
                          {confirmLawKey === `rico_${effectiveRicoTarget}`
                            ? isAr
                              ? 'تأكيد التلفيق؟'
                              : 'Confirm Frame?'
                            : isAr
                            ? 'تلفيق RICO'
                            : 'Plant RICO'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================= VIEW 2: KOMPROMAT VAULT, HEAT OPS & LAW PERKS ================= */}
      {view === 'vault' && (
        <div className="space-y-4">
          {/* Direct Federal Dossier & Scapegoat Access (L-06 Fix: usable even at 0% Heat!) */}
          {(onBurnDossier || onScapegoat) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {onBurnDossier && (
                <div className="rounded-2xl border border-amber-500/30 bg-zinc-950/90 p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-amber-300 flex items-center gap-1.5 text-xs">
                      <FileWarning className="w-4 h-4 shrink-0" />
                      {isAr ? 'طمس الملف الفيدرالي (Burn Dossier)' : 'Burn Federal Dossier'}
                    </span>
                    <span className="font-mono text-[10px] text-emerald-400 font-bold">
                      -{HEAT_OPS_CONFIG.dossierCool}% / -{WANTED_CONFIG.dossierWantedReduction} WP
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={!ops.dossierEligible}
                    onClick={onBurnDossier}
                    className="w-full min-h-[38px] rounded-xl bg-amber-500/20 hover:bg-amber-500/30 disabled:opacity-35 text-amber-200 border border-amber-500/40 font-bold text-[11px] cursor-pointer transition"
                  >
                    {ops.dossierEligible
                      ? isAr
                        ? `طمس الملفات (-$${ops.dossierCost.toLocaleString('en-US')} نظيف/جاري)`
                        : `Burn Dossier (-$${ops.dossierCost.toLocaleString('en-US')} Clean/Checking)`
                      : isAr
                      ? ops.dossierLockAr
                      : ops.dossierLockEn}
                  </button>
                </div>
              )}
              {onScapegoat && (
                <div className="rounded-2xl border border-rose-500/30 bg-zinc-950/90 p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-rose-300 flex items-center gap-1.5 text-xs">
                      <UserMinus className="w-4 h-4 shrink-0" />
                      {isAr ? 'كبش فداء استباقي (Scapegoat)' : 'Preemptive Scapegoat'}
                    </span>
                    <span className="font-mono text-[10px] text-emerald-400 font-bold">
                      -{HEAT_OPS_CONFIG.scapegoatCool}% / -{WANTED_CONFIG.scapegoatWantedReduction} WP
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={!ops.scapegoatEligible}
                    onClick={() => {
                      const k = 'law_vault_scapegoat';
                      if (confirmLawKey === k) {
                        setConfirmLawKey(null);
                        onScapegoat();
                      } else {
                        setConfirmLawKey(k);
                      }
                    }}
                    className={`w-full min-h-[38px] rounded-xl disabled:opacity-35 border font-bold text-[11px] cursor-pointer transition ${
                      confirmLawKey === 'law_vault_scapegoat'
                        ? 'bg-rose-600 text-white border-rose-300'
                        : 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 border-rose-500/40'
                    }`}
                  >
                    {ops.scapegoatEligible
                      ? confirmLawKey === 'law_vault_scapegoat'
                        ? isAr
                          ? 'تأكيد التضحية بكبش الفداء؟'
                          : 'Confirm Scapegoat Sacrifice?'
                        : isAr
                        ? 'تنفيذ كبش فداء لخفض WP والحرارة'
                        : 'Execute Scapegoat (Cut WP & Heat)'
                      : isAr
                      ? ops.scapegoatLockAr
                      : ops.scapegoatLockEn}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 3 Counter-Intelligence Perks */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 font-black text-amber-300 text-xs uppercase tracking-wider px-1">
              <Radio className="w-3.5 h-3.5" />
              {isAr
                ? 'البنية الاستخباراتية للنفوذ القانوني (Law Perks)'
                : 'Counter-Intelligence Infrastructure'}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {(Object.keys(LAW_PERKS) as LawPerkId[]).map((pid) => {
                const perk = LAW_PERKS[pid];
                const owned =
                  (pid === 'wiretap' && Boolean(wanted.hasWiretapNetwork)) ||
                  (pid === 'fixer' && Boolean(wanted.hasMediaFixer)) ||
                  (pid === 'iron_nerve' && Boolean(wanted.hasIronNerve));
                const perkCost = getLawPerkCost(state, pid);
                const canBuy = !owned && !isBlocked && totalFunds >= perkCost;
                return (
                  <div
                    key={pid}
                    className={`rounded-2xl border p-3.5 flex flex-col justify-between gap-3 bg-zinc-950/90 ${
                      owned ? 'border-emerald-500/45' : 'border-white/[0.08]'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-black text-zinc-100 text-xs">
                          {isAr ? perk.nameAr : perk.nameEn}
                        </span>
                        {owned && (
                          <span className="text-[9px] font-mono font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-1.5 py-0.5 rounded">
                            ACTIVE
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-zinc-400 leading-relaxed">
                        {isAr ? perk.descAr : perk.descEn}
                      </p>
                    </div>
                    {!owned && (
                      <button
                        type="button"
                        disabled={!canBuy}
                        onClick={() => onBuyLawPerk(pid)}
                        className="w-full min-h-[36px] rounded-xl bg-amber-500/20 hover:bg-amber-500/30 disabled:opacity-35 text-amber-200 border border-amber-500/40 font-mono font-bold cursor-pointer transition"
                      >
                        {isAr
                          ? `تفعيل ($${perkCost.toLocaleString('en-US')})`
                          : `Unlock ($${perkCost.toLocaleString('en-US')})`}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Collected Kompromat Dossier Vault */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <div className="font-black text-zinc-200 flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-amber-400" />
                {isAr
                  ? `ملفات الابتزاز المحفوظة (${wanted.leverageFiles.length} / 12)`
                  : `Collected Kompromat Vault (${wanted.leverageFiles.length} / 12)`}
              </div>
              {blackmailCdLeft > 0 && (
                <span className="text-[10px] font-mono text-rose-300 bg-rose-500/10 border border-rose-500/30 px-2 py-0.5 rounded-full">
                  {isAr ? `انتظار الابتزاز: ${blackmailCdLeft}ي` : `Blackmail CD: ${blackmailCdLeft}d`}
                </span>
              )}
            </div>

            {wanted.leverageFiles.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/[0.1] bg-zinc-950/60 p-8 text-center space-y-2">
                <FolderLock className="w-7 h-7 text-zinc-600 mx-auto" />
                <p className="text-zinc-400 font-semibold">
                  {isAr
                    ? 'الخزنة فارغة حاليًا. اذهب لتبويب «الجهات والعمليات المضادة» لجمع ملفات Kompromat على المسؤولين (أو احجزها للاستخدام داخل المحكمة!).'
                    : 'Your Kompromat Vault is empty. Switch to "Agencies & Jurisdiction Ops" to gather dirt on officials (also usable inside Trial!).'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {wanted.leverageFiles.map((file) => {
                  const prev = getBlackmailPreview(state, file, myActorId);
                  const canUse = !isBlocked && blackmailCdLeft === 0;
                  const canExpunge = canUse && !(wanted.points <= 0 && state.heat <= 5);
                  const expiresIn =
                    file.expiresDay !== undefined
                      ? Math.max(0, file.expiresDay - state.day)
                      : null;
                  return (
                    <div
                      key={file.id}
                      className="rounded-2xl border border-amber-500/30 bg-zinc-950/90 p-3.5 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[10px] font-mono font-black bg-amber-500/20 text-amber-300 border border-amber-500/40 px-1.5 py-0.5 rounded">
                              TIER {file.tier}
                            </span>
                            <span className="text-[10px] font-mono text-zinc-400 uppercase">
                              {file.agency.replace('_', ' ')}
                            </span>
                            {expiresIn !== null && (
                              <span
                                className={`text-[9px] font-mono px-1.5 py-0.5 rounded ${
                                  expiresIn <= 7
                                    ? 'bg-rose-500/20 text-rose-300 font-bold'
                                    : 'bg-zinc-900 text-zinc-400'
                                }`}
                              >
                                {isAr ? `صلاحية ${expiresIn}ي` : `Expires ${expiresIn}d`}
                              </span>
                            )}
                          </div>
                          <div className="font-bold text-zinc-100 mt-1">
                            {isAr ? file.labelAr : file.labelEn}
                          </div>
                        </div>
                        <span className="font-mono font-black text-emerald-400 text-sm">
                          {prev.successChancePct}%
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] font-mono text-zinc-400 bg-zinc-900/70 border border-white/[0.05] rounded-lg px-2.5 py-1.5">
                        <span>
                          {isAr
                            ? `فشل: +${prev.failHeatGain}% Heat / +${prev.failWpGain} WP`
                            : `Fail: +${prev.failHeatGain}% / +${prev.failWpGain} WP`}
                        </span>
                        <span>
                          {isAr ? `شك: +${prev.suspicionGain}%` : `Susp: +${prev.suspicionGain}%`}
                          {prev.jurisdictionScalePct < 100
                            ? isAr
                              ? ` • اختصاص ${prev.jurisdictionScalePct}%`
                              : ` • Juris ${prev.jurisdictionScalePct}%`
                            : ''}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={!canExpunge}
                          onClick={() => {
                            const k = `bm_exp_${file.id}`;
                            if (confirmLawKey === k) {
                              setConfirmLawKey(null);
                              onBlackmail(file.id, 'expunge');
                            } else {
                              setConfirmLawKey(k);
                            }
                          }}
                          className={`min-h-[44px] sm:min-h-[38px] px-2.5 py-1.5 rounded-xl disabled:opacity-35 border font-bold text-[11px] cursor-pointer transition active:scale-[0.98] ${
                            confirmLawKey === `bm_exp_${file.id}`
                              ? 'bg-amber-500 text-zinc-950 border-amber-200 font-black'
                              : 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border-amber-500/40'
                          }`}
                        >
                          {confirmLawKey === `bm_exp_${file.id}`
                            ? isAr
                              ? 'تأكيد الشطب؟'
                              : 'Confirm Expunge?'
                            : isAr
                            ? `شطب (-${prev.wpReductionExpunge} WP)`
                            : `Expunge (-${prev.wpReductionExpunge} WP)`}
                        </button>
                        <button
                          type="button"
                          disabled={!canUse}
                          onClick={() => {
                            const k = `bm_mole_${file.id}`;
                            if (confirmLawKey === k) {
                              setConfirmLawKey(null);
                              onBlackmail(file.id, 'compromise');
                            } else {
                              setConfirmLawKey(k);
                            }
                          }}
                          className={`min-h-[44px] sm:min-h-[38px] px-2.5 py-1.5 rounded-xl disabled:opacity-35 border font-bold text-[11px] cursor-pointer transition active:scale-[0.98] ${
                            confirmLawKey === `bm_mole_${file.id}`
                              ? 'bg-emerald-500 text-zinc-950 border-emerald-200 font-black'
                              : 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border-emerald-500/40'
                          }`}
                        >
                          {confirmLawKey === `bm_mole_${file.id}`
                            ? isAr
                              ? 'تأكيد الاختراق؟'
                              : 'Confirm Mole?'
                            : isAr
                            ? `اختراق ${WANTED_CONFIG.compromiseDurationDays}ي (-${prev.compromiseStrengthPct}%)`
                            : `Mole ${WANTED_CONFIG.compromiseDurationDays}d (-${prev.compromiseStrengthPct}%)`}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
});

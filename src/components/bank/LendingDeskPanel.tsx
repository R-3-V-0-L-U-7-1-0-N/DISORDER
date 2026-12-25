import React, { useState } from 'react';
import {
  AlertTriangle,
  Briefcase,
  RefreshCw,
  Shield,
  Skull,
  Sparkles,
} from 'lucide-react';
import { getAvailableEnforcers } from '../../engine/assets';
import {
  BORROWER_TIERS,
  PLAYER_LENDING_CONFIG,
  PlayerLendingOptions,
  getActiveLendingDeals,
  getDealBoardRefreshStatus,
  getPlayerLendingPreview,
} from '../../engine/bankingOverhaul';
import { computeLocalCombatUnits } from '../../engine/localForce';
import {
  BorrowerTierId,
  DefaultLoanAction,
  GameState,
  Lang,
  LendingAccountId,
  LendingCollateralType,
  LendingDealOffer,
  LendingFundingSource,
  LendingStructure,
} from '../../engine/types';

interface LendingDeskPanelProps {
  state: GameState;
  lang: Lang;
  isCrisis: boolean;
  onIssuePlayerLoan?: (
    tier: BorrowerTierId,
    amount: number,
    termDays: number,
    interestPct: number,
    opts?: PlayerLendingOptions
  ) => void;
  onResolveDefaultedLoan?: (id: string, action: DefaultLoanAction) => void;
  onRefreshLendingDeals?: () => void;
  onRecallPlayerLoan?: (id: string) => void;
  onFactorPlayerLoan?: (id: string) => void;
  onReroutePlayerLoan?: (id: string, newDest: LendingAccountId) => void;
}

export const LendingDeskPanel: React.FC<LendingDeskPanelProps> = ({
  state,
  lang,
  isCrisis,
  onIssuePlayerLoan,
  onResolveDefaultedLoan,
  onRefreshLendingDeals,
  onRecallPlayerLoan,
  onFactorPlayerLoan,
  onReroutePlayerLoan,
}) => {
  const isAr = lang === 'ar';
  const [lendTier, setLendTier] = useState<BorrowerTierId>('merchant');
  const [lendAmtInput, setLendAmtInput] = useState<string>('1000');
  const [lendTermInput, setLendTermInput] = useState<string>('7');
  const [lendRateInput, setLendRateInput] = useState<string>('25');
  const [lendFundingSource, setLendFundingSource] = useState<LendingFundingSource>('local');
  const [lendRepaymentDest, setLendRepaymentDest] = useState<LendingAccountId>('dirty');
  const [lendStructure, setLendStructure] = useState<LendingStructure>('bullet');
  const [lendCollateral, setLendCollateral] = useState<LendingCollateralType>('unsecured');
  const [retainerFighters, setRetainerFighters] = useState<number>(1);
  const [selectedDeal, setSelectedDeal] = useState<LendingDealOffer | null>(null);

  const deals = getActiveLendingDeals(state);
  const refreshStatus = getDealBoardRefreshStatus(state);
  const lendAmt = Math.max(0, Math.floor(Number(lendAmtInput) || 0));
  const lendTerm = Math.max(0, Math.floor(Number(lendTermInput) || 0));
  const lendRate = Math.max(0, Math.round(Number(lendRateInput) || 0));

  const lendingOpts: PlayerLendingOptions = {
    repaymentDest: lendRepaymentDest,
    fundingSource: lendFundingSource,
    structure: lendStructure,
    collateralType: lendCollateral,
    retainerFighters,
    ...(selectedDeal
      ? {
          entityKind: selectedDeal.entityKind,
          entityId: selectedDeal.entityId,
          borrowerNameAr: selectedDeal.borrowerNameAr,
          borrowerNameEn: selectedDeal.borrowerNameEn,
          riskDelta: selectedDeal.baseRiskDelta,
        }
      : {}),
  };

  const lendPrev = getPlayerLendingPreview(state, lendTier, lendAmt, lendTerm, lendRate, lendingOpts);
  const activeLendingContracts = state.bank.lendingContracts || [];
  const { localFighters } = computeLocalCombatUnits(state);
  const freeEnf = getAvailableEnforcers(state);
  const canEnforce = Math.max(localFighters, freeEnf) >= 1;

  const handleSelectDeal = (deal: LendingDealOffer) => {
    setSelectedDeal(deal);
    setLendTier(deal.borrowerTier);
    setLendAmtInput(String(deal.minAmount));
    setLendTermInput(String(deal.recommendedTerm));
    setLendRateInput(String(deal.recommendedRate));
    setLendCollateral(deal.collateralHint);
  };

  const destChoices: Array<{ id: LendingAccountId; labelAr: string; labelEn: string }> = [
    { id: 'dirty', labelAr: 'قذر', labelEn: 'Dirty' },
    { id: 'clean', labelAr: 'نظيف', labelEn: 'Clean' },
    { id: 'checking', labelAr: 'جاري', labelEn: 'Checking' },
    { id: 'offshore', labelAr: 'أوفشور', labelEn: 'Offshore' },
  ];

  return (
    <div
      data-tour="bank-lending-desk"
      data-lending-desk="true"
      data-alert-focus="bank-lending-desk"
      className="bg-zinc-950/90 border border-emerald-500/30 rounded-2xl p-4 space-y-4 shadow-[0_8px_28px_rgba(0,0,0,0.4)]"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-emerald-300/85 flex items-center gap-1.5">
            <Briefcase className="w-3.5 h-3.5" />
            <span>{isAr ? 'مكتب الإقراض السفلي 4.0 (Loan Shark Desk)' : 'UNDERWORLD LENDING DESK 4.0'}</span>
          </div>
          <div className="font-black text-sm text-zinc-100 mt-0.5">
            {isAr
              ? `المحفظة النشطة: ${lendPrev.activeCount}/${lendPrev.maxActive} عقود • $${lendPrev.activeExposure.toLocaleString('en-US')} / $${lendPrev.portfolioCap.toLocaleString('en-US')}`
              : `Portfolio: ${lendPrev.activeCount}/${lendPrev.maxActive} loans • $${lendPrev.activeExposure.toLocaleString('en-US')} / $${lendPrev.portfolioCap.toLocaleString('en-US')}`}
          </div>
        </div>
        {onRefreshLendingDeals && (
          <button
            type="button"
            disabled={isCrisis || !refreshStatus.canRefresh}
            title={refreshStatus.canRefresh ? undefined : isAr ? refreshStatus.lockReasonAr : refreshStatus.lockReasonEn}
            onClick={() => {
              setSelectedDeal(null);
              onRefreshLendingDeals();
            }}
            className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-bold text-[11px] cursor-pointer disabled:opacity-35"
          >
            <RefreshCw className="w-3.5 h-3.5 text-emerald-400" />
            <span>
              {refreshStatus.refreshedToday
                ? isAr
                  ? 'تم التحديث اليوم'
                  : 'Refreshed Today'
                : refreshStatus.fee > 0
                ? isAr
                  ? `تحديث الصفقات ($${refreshStatus.fee.toLocaleString('en-US')})`
                  : `Refresh Board ($${refreshStatus.fee.toLocaleString('en-US')})`
                : isAr
                ? 'تحديث لوحة الصفقات (مجاني)'
                : 'Refresh Deal Board (Free)'}
            </span>
          </button>
        )}
      </div>

      {/* Live Inspectable Deal Board (Rising Crews + AI Dons + Trait Street Deals) */}
      <div className="space-y-1.5">
        <div className="text-[10px] font-bold uppercase text-zinc-400 flex items-center justify-between">
          <span>{isAr ? 'لوحة صفقات الإقراض الحية (اضغط للتعبئة)' : 'Live Lending Deal Board (Click to Prefill)'}</span>
          {selectedDeal && (
            <button
              type="button"
              onClick={() => setSelectedDeal(null)}
              className="text-sky-300 hover:underline cursor-pointer"
            >
              {isAr ? 'إلغاء التحديد (عقد مخصّص)' : 'Clear Selection (Custom)'}
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {deals.map((deal) => {
            const isSel = selectedDeal?.id === deal.id;
            const isWorld = deal.entityKind !== 'street';
            return (
              <button
                key={deal.id}
                type="button"
                data-lending-deal={deal.entityKind}
                onClick={() => handleSelectDeal(deal)}
                className={`p-2.5 rounded-xl border text-start cursor-pointer transition space-y-1 ${
                  isSel
                    ? 'bg-emerald-500/20 border-emerald-400 ring-1 ring-emerald-400/40'
                    : isWorld
                    ? 'bg-amber-950/25 border-amber-500/35 hover:border-amber-400/60'
                    : 'bg-zinc-900/75 border-white/[0.06] hover:border-zinc-600'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="font-bold text-[11px] text-zinc-100 truncate flex items-center gap-1">
                    {isWorld && <Sparkles className="w-3 h-3 text-amber-400 shrink-0" />}
                    <span>{isAr ? deal.borrowerNameAr : deal.borrowerNameEn}</span>
                  </span>
                  <span className="font-mono text-[9.5px] px-1.5 py-0.5 rounded bg-zinc-950 border border-white/[0.08] text-emerald-300 shrink-0">
                    {deal.recommendedRate}% / {deal.recommendedTerm}d
                  </span>
                </div>
                <div className="text-[10px] text-zinc-400 leading-snug">
                  {isAr ? deal.traitAr : deal.traitEn}
                </div>
                <div className="font-mono text-[9.5px] text-zinc-500">
                  ${deal.minAmount.toLocaleString('en-US')} – ${deal.maxAmount.toLocaleString('en-US')}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Borrower Tier Selector (Preserves data-lending-tier="cartel" etc.) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {(['merchant', 'broker', 'crew', 'cartel'] as BorrowerTierId[]).map((tid) => {
          const spec = BORROWER_TIERS[tid];
          const active = lendTier === tid;
          return (
            <button
              key={tid}
              type="button"
              data-lending-tier={tid}
              onClick={() => {
                setSelectedDeal(null);
                setLendTier(tid);
                setLendAmtInput(String(spec.minAmount));
              }}
              className={`p-2 rounded-xl border text-start cursor-pointer transition ${
                active
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-100'
                  : 'bg-zinc-900/75 border-white/[0.06] text-zinc-400 hover:border-zinc-600'
              }`}
            >
              <div className="font-bold text-[11px]">{isAr ? spec.nameAr : spec.nameEn}</div>
              <div className="text-[9.5px] opacity-80 mt-0.5">{isAr ? spec.descAr : spec.descEn}</div>
            </button>
          );
        })}
      </div>

      {/* Funding Source, Repayment Destination, Structure & Collateral Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
            <span className="text-zinc-400 font-bold">{isAr ? 'التمويل:' : 'Funding:'}</span>
            <button
              type="button"
              data-lending-source="local"
              onClick={() => setLendFundingSource('local')}
              className={`px-2.5 py-1 rounded-lg border font-bold cursor-pointer ${
                lendFundingSource === 'local'
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                  : 'bg-zinc-900 border-zinc-700 text-zinc-400'
              }`}
            >
              {isAr ? 'محلي (قذر←نظيف←جاري)' : 'Local Pool'}
            </button>
            <button
              type="button"
              data-lending-source="offshore"
              onClick={() => setLendFundingSource('offshore')}
              className={`px-2.5 py-1 rounded-lg border font-bold cursor-pointer ${
                lendFundingSource === 'offshore'
                  ? 'bg-teal-500/20 border-teal-400 text-teal-200'
                  : 'bg-zinc-900 border-zinc-700 text-zinc-400'
              }`}
            >
              {isAr ? 'الأوفشور' : 'Offshore'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
            <span className="text-zinc-400 font-bold">{isAr ? 'وجهة السداد:' : 'Repay To:'}</span>
            {destChoices.map((d) => (
              <button
                key={d.id}
                type="button"
                data-lending-dest={d.id}
                onClick={() => setLendRepaymentDest(d.id)}
                className={`px-2.5 py-1 rounded-lg border font-bold cursor-pointer ${
                  lendRepaymentDest === d.id
                    ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                    : 'bg-zinc-900 border-zinc-700 text-zinc-400'
                }`}
              >
                {isAr ? d.labelAr : d.labelEn}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
            <span className="text-zinc-400 font-bold">{isAr ? 'الهيكل:' : 'Structure:'}</span>
            {(['bullet', 'weekly_vig'] as LendingStructure[]).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setLendStructure(st)}
                className={`px-2.5 py-1 rounded-lg border font-bold cursor-pointer ${
                  lendStructure === st
                    ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                    : 'bg-zinc-900 border-zinc-700 text-zinc-400'
                }`}
              >
                {st === 'bullet'
                  ? isAr
                    ? 'دفعة واحدة (Bullet)'
                    : 'Bullet Maturity'
                  : isAr
                  ? 'فائدة أسبوعية (Vig -6% خطر)'
                  : 'Weekly Vig (-6% Risk)'}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
            <span className="text-zinc-400 font-bold">{isAr ? 'شرط الضمان:' : 'Collateral:'}</span>
            {(
              [
                { id: 'unsecured', ar: 'بلا ضمان', en: 'Unsecured' },
                { id: 'kompromat', ar: 'Kompromat', en: 'Kompromat' },
                { id: 'cargo_precursors', ar: 'سلائف/بضاعة', en: 'Precursors' },
                { id: 'enforcer_retainer', ar: 'حرس تحصيل', en: 'Enforcers' },
              ] as const
            ).map((col) => (
              <button
                key={col.id}
                type="button"
                onClick={() => setLendCollateral(col.id)}
                className={`px-2 py-1 rounded-lg border font-bold cursor-pointer ${
                  lendCollateral === col.id
                    ? 'bg-purple-500/20 border-purple-400 text-purple-200'
                    : 'bg-zinc-900 border-zinc-700 text-zinc-400'
                }`}
              >
                {isAr ? col.ar : col.en}
              </button>
            ))}
            {lendCollateral === 'enforcer_retainer' && (
              <input
                type="number"
                min={1}
                max={Math.max(1, Math.min(5, freeEnf))}
                value={retainerFighters}
                onChange={(e) => setRetainerFighters(Math.max(1, Math.min(5, Number(e.target.value) || 1)))}
                className="w-14 bg-zinc-900 border border-purple-500/40 rounded px-1.5 py-0.5 font-mono text-xs text-purple-200"
              />
            )}
          </div>
        </div>
      </div>

      {/* Amount / Term / Rate Inputs */}
      <div className="grid grid-cols-3 gap-2">
        <div>
          <label className="text-[10px] text-zinc-400 block mb-1">{isAr ? 'الأصل ($)' : 'Principal ($)'}</label>
          <input
            type="number"
            inputMode="numeric"
            value={lendAmtInput}
            onChange={(e) => setLendAmtInput(e.target.value)}
            className="w-full min-h-[38px] bg-zinc-900 border border-zinc-700 rounded-xl px-2.5 py-1.5 font-mono text-base md:text-xs text-zinc-100"
          />
        </div>
        <div>
          <label className="text-[10px] text-zinc-400 block mb-1">
            {isAr ? `المدة (${PLAYER_LENDING_CONFIG.minTermDays}–${PLAYER_LENDING_CONFIG.maxTermDays}ي)` : `Term (${PLAYER_LENDING_CONFIG.minTermDays}–${PLAYER_LENDING_CONFIG.maxTermDays}d)`}
          </label>
          <input
            type="number"
            inputMode="numeric"
            value={lendTermInput}
            onChange={(e) => setLendTermInput(e.target.value)}
            className="w-full min-h-[38px] bg-zinc-900 border border-zinc-700 rounded-xl px-2.5 py-1.5 font-mono text-base md:text-xs text-zinc-100"
          />
        </div>
        <div>
          <label className="text-[10px] text-zinc-400 block mb-1">
            {isAr ? `الفائدة (حتى ${lendPrev.maxAcceptablePct}%)` : `Rate (max ${lendPrev.maxAcceptablePct}%)`}
          </label>
          <input
            type="number"
            inputMode="numeric"
            value={lendRateInput}
            onChange={(e) => setLendRateInput(e.target.value)}
            className="w-full min-h-[38px] bg-zinc-900 border border-zinc-700 rounded-xl px-2.5 py-1.5 font-mono text-base md:text-xs text-zinc-100"
          />
        </div>
      </div>

      {/* Predatory Shark Rate Presets */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[10px] text-zinc-400 font-bold">
          {isAr ? 'ضبط فائدة سريع:' : 'Quick Shark Rate:'}
        </span>
        {[
          { labelAr: '25% عادي', labelEn: '25%', val: Math.min(25, lendPrev.maxAcceptablePct) },
          { labelAr: '50% قاسي', labelEn: '50% Harsh', val: Math.min(50, lendPrev.maxAcceptablePct) },
          { labelAr: '100% مضاعفة ×2', labelEn: '100% ×2', val: Math.min(100, lendPrev.maxAcceptablePct) },
          { labelAr: `سفّاح MAX (${lendPrev.maxAcceptablePct}%)`, labelEn: `MAX (${lendPrev.maxAcceptablePct}%)`, val: lendPrev.maxAcceptablePct },
        ].map((preset, idx) => (
          <button
            key={idx}
            type="button"
            disabled={isCrisis}
            onClick={() => setLendRateInput(String(preset.val))}
            className={`px-2 py-1 rounded-lg border font-mono text-[10px] font-bold cursor-pointer transition ${
              lendRate === preset.val
                ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                : 'bg-zinc-900/80 border-white/[0.08] text-zinc-300 hover:border-zinc-500'
            }`}
          >
            {isAr ? preset.labelAr : preset.labelEn}
          </button>
        ))}
      </div>

      {/* Honest Preview + Explicit Overflow / Suspicion / WP Warning */}
      <div className="bg-zinc-900/80 border border-white/[0.06] rounded-xl p-2.5 font-mono text-[10.5px] space-y-1">
        <div className="flex flex-wrap justify-between gap-2">
          <span className="text-zinc-300">
            {isAr
              ? `العائد الصافي: $${lendPrev.netReturn.toLocaleString('en-US')} (ربح +$${Math.max(0, lendPrev.expectedProfit).toLocaleString('en-US')})`
              : `Net Return: $${lendPrev.netReturn.toLocaleString('en-US')} (+$${Math.max(0, lendPrev.expectedProfit).toLocaleString('en-US')} profit)`}
          </span>
          <span
            className={`font-bold ${
              lendPrev.defaultRiskPct >= 40
                ? 'text-rose-400'
                : lendPrev.defaultRiskPct >= 22
                ? 'text-amber-300'
                : 'text-emerald-400'
            }`}
          >
            {isAr ? `خطر التعثر: ${lendPrev.defaultRiskPct}%` : `Default Risk: ${lendPrev.defaultRiskPct}%`}
          </span>
        </div>
        {(lendPrev.estOverflowToDirty > 0 || lendPrev.estExtraSuspicion > 0 || lendPrev.estExtraWp > 0) && (
          <div className="flex items-start gap-1.5 text-purple-200 bg-purple-950/40 border border-purple-500/35 rounded-lg p-2 font-sans text-[10.5px]">
            <AlertTriangle className="w-3.5 h-3.5 text-purple-300 shrink-0 mt-0.5" />
            <span>
              {isAr
                ? `تنبيه سقف الغسيل ($${lendPrev.safeWashCap.toLocaleString('en-US')}): ${
                    lendPrev.estOverflowToDirty > 0
                      ? `فائض $${lendPrev.estOverflowToDirty.toLocaleString('en-US')} سيُحوّل للكاش القذر (0% رسوم عليه)`
                      : ''
                  }${lendPrev.estExtraSuspicion > 0 ? ` • +${lendPrev.estExtraSuspicion}% شك إضافي` : ''}${
                    lendPrev.estExtraWp > 0 ? ` • +${lendPrev.estExtraWp} FBI WP` : ''
                  }`
                : `Wash Cap Alert ($${lendPrev.safeWashCap.toLocaleString('en-US')}): ${
                    lendPrev.estOverflowToDirty > 0
                      ? `$${lendPrev.estOverflowToDirty.toLocaleString('en-US')} overflows to Dirty (0% fee on overflow)`
                      : ''
                  }${lendPrev.estExtraSuspicion > 0 ? ` • +${lendPrev.estExtraSuspicion}% extra Suspicion` : ''}${
                    lendPrev.estExtraWp > 0 ? ` • +${lendPrev.estExtraWp} FBI WP` : ''
                  }`}
            </span>
          </div>
        )}
      </div>

      {!lendPrev.canIssue && lendPrev.lockReasonEn && (
        <div className="text-[10.5px] text-amber-300/90">
          {isAr ? lendPrev.lockReasonAr : lendPrev.lockReasonEn}
        </div>
      )}

      <button
        type="button"
        disabled={!lendPrev.canIssue || !onIssuePlayerLoan}
        onClick={() => {
          onIssuePlayerLoan?.(lendTier, lendAmt, lendTerm, lendRate, lendingOpts);
          if (selectedDeal) setSelectedDeal(null);
        }}
        className="min-h-[40px] w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-35 text-zinc-950 font-black text-xs cursor-pointer"
      >
        {isAr
          ? `توقيع وإصدار القرض ($${lendAmt.toLocaleString('en-US')})`
          : `Issue Loan Contract ($${lendAmt.toLocaleString('en-US')})`}
      </button>

      {/* Active & Defaulted Portfolio */}
      {activeLendingContracts.length > 0 && (
        <div className="space-y-2.5 pt-2 border-t border-white/[0.06]">
          <div className="text-[10px] font-bold uppercase text-zinc-400">
            {isAr ? `دفتر العقود النشطة والمتعثرة (${activeLendingContracts.length})` : `Active & Defaulted Contracts (${activeLendingContracts.length})`}
          </div>
          {activeLendingContracts.map((c) => {
            const isDef = c.status === 'defaulted';
            const daysLeft = c.dueDay - state.day;
            return (
              <div
                key={c.id}
                className={`p-3 rounded-xl border space-y-2 ${
                  isDef
                    ? 'bg-rose-950/35 border-rose-500/50'
                    : 'bg-zinc-900/80 border-white/[0.08]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-xs text-zinc-100 flex items-center gap-1.5">
                      <span>{isAr ? c.borrowerNameAr : c.borrowerNameEn}</span>
                      {isDef && (
                        <span className="font-mono text-[9.5px] px-1.5 py-0.5 rounded bg-rose-500 text-white font-black">
                          DEFAULTED
                        </span>
                      )}
                      {c.structure === 'weekly_vig' && (
                        <span className="font-mono text-[9.5px] px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200">
                          VIG
                        </span>
                      )}
                    </div>
                    <div className="font-mono text-[10px] text-zinc-400 mt-0.5">
                      {isAr
                        ? `أصل $${c.principal.toLocaleString('en-US')} → مستحق $${c.totalDue.toLocaleString('en-US')} • استحقاق ي${c.dueDay} • وجهة: ${(c.repaymentDest || 'dirty').toUpperCase()} • تعثّر ${c.defaultRiskPct}%`
                        : `Principal $${c.principal.toLocaleString('en-US')} → Due $${c.totalDue.toLocaleString('en-US')} • Due D${c.dueDay} • To ${(c.repaymentDest || 'dirty').toUpperCase()} • ${c.defaultRiskPct}% risk`}
                    </div>
                  </div>
                </div>

                {isDef ? (
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      disabled={isCrisis || !canEnforce || !onResolveDefaultedLoan}
                      onClick={() => onResolveDefaultedLoan?.(c.id, 'enforce')}
                      className="min-h-[34px] inline-flex items-center gap-1 px-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-35 text-white font-bold text-[11px] cursor-pointer"
                    >
                      <Skull className="w-3 h-3" />
                      <span>{isAr ? 'تحصيل بالقوة (Enforce)' : 'Enforce'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={isCrisis || c.extensionsUsed >= PLAYER_LENDING_CONFIG.maxExtensionsPerLoan || !onResolveDefaultedLoan}
                      onClick={() => onResolveDefaultedLoan?.(c.id, 'workout')}
                      className="min-h-[34px] px-2.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-200 font-bold text-[11px] cursor-pointer disabled:opacity-35"
                    >
                      {isAr ? 'تسوية عادلة (25%+14ي)' : 'Fair Workout (25%)'}
                    </button>
                    <button
                      type="button"
                      disabled={isCrisis || c.extensionsUsed >= PLAYER_LENDING_CONFIG.maxExtensionsPerLoan || !onResolveDefaultedLoan}
                      onClick={() => onResolveDefaultedLoan?.(c.id, 'double_down')}
                      className="min-h-[34px] px-2.5 rounded-lg bg-rose-500/25 hover:bg-rose-500/35 border border-rose-400/50 text-rose-100 font-black text-[11px] cursor-pointer disabled:opacity-35"
                    >
                      {isAr ? 'مضاعفة الدين (×2)' : 'Double Debt (×2)'}
                    </button>
                    <button
                      type="button"
                      disabled={isCrisis || c.extensionsUsed >= PLAYER_LENDING_CONFIG.maxExtensionsPerLoan || !onResolveDefaultedLoan}
                      onClick={() => onResolveDefaultedLoan?.(c.id, 'extend')}
                      className="min-h-[34px] px-2.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 font-bold text-[11px] cursor-pointer disabled:opacity-35"
                    >
                      {isAr ? 'تمديد قاسٍ (+50%)' : 'Roll +50%'}
                    </button>
                    <button
                      type="button"
                      disabled={isCrisis || !onResolveDefaultedLoan}
                      onClick={() => onResolveDefaultedLoan?.(c.id, 'enlist')}
                      className="min-h-[34px] px-2.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/45 text-indigo-200 font-bold text-[11px] cursor-pointer disabled:opacity-35"
                    >
                      {isAr ? 'تجنيد قسري (Enlist)' : 'Debt Enlist'}
                    </button>
                    <button
                      type="button"
                      disabled={isCrisis || !onResolveDefaultedLoan}
                      onClick={() => onResolveDefaultedLoan?.(c.id, 'seize')}
                      className="min-h-[34px] inline-flex items-center gap-1 px-2.5 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/40 text-purple-200 font-bold text-[11px] cursor-pointer disabled:opacity-35"
                    >
                      <Shield className="w-3 h-3" />
                      <span>{isAr ? 'مصادرة الضمان (Seize)' : 'Seize'}</span>
                    </button>
                    {onFactorPlayerLoan && (
                      <button
                        type="button"
                        disabled={isCrisis}
                        onClick={() => onFactorPlayerLoan(c.id)}
                        className="min-h-[34px] px-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-600 text-zinc-200 font-bold text-[11px] cursor-pointer disabled:opacity-35"
                      >
                        {isAr ? 'بيع الدين (35%)' : 'Factor (35%)'}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isCrisis || !onResolveDefaultedLoan}
                      onClick={() => onResolveDefaultedLoan?.(c.id, 'write_off')}
                      className="min-h-[34px] px-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-400 font-bold text-[11px] cursor-pointer disabled:opacity-35"
                    >
                      {isAr ? 'شطب (+5 شرف)' : 'Write-Off (+5 Honor)'}
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {onRecallPlayerLoan && (
                      <button
                        type="button"
                        disabled={isCrisis}
                        onClick={() => onRecallPlayerLoan(c.id)}
                        className="min-h-[32px] px-2.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-200 font-bold text-[10.5px] cursor-pointer disabled:opacity-35"
                      >
                        {isAr ? 'استدعاء مبكر' : 'Early Recall'}
                      </button>
                    )}
                    {onFactorPlayerLoan && (
                      <button
                        type="button"
                        disabled={isCrisis}
                        onClick={() => onFactorPlayerLoan(c.id)}
                        className="min-h-[32px] px-2.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-sky-200 font-bold text-[10.5px] cursor-pointer disabled:opacity-35"
                      >
                        {isAr ? 'بيع العقد (82%)' : 'Factor Debt (82%)'}
                      </button>
                    )}
                    {onReroutePlayerLoan && daysLeft >= 2 && (
                      <select
                        aria-label={isAr ? 'تغيير وجهة السداد' : 'Reroute Payout'}
                        value={c.repaymentDest || 'dirty'}
                        onChange={(e) => onReroutePlayerLoan(c.id, e.target.value as LendingAccountId)}
                        className="min-h-[32px] bg-zinc-950 border border-zinc-700 rounded-lg px-2 text-[10.5px] text-zinc-200"
                      >
                        <option value="dirty">{isAr ? '← كاش قذر' : '→ Dirty'}</option>
                        <option value="clean">{isAr ? '← كاش نظيف' : '→ Clean'}</option>
                        <option value="checking">{isAr ? '← جاري' : '→ Checking'}</option>
                        {state.bank.offshoreUnlocked && (
                          <option value="offshore">{isAr ? '← أوفشور' : '→ Offshore'}</option>
                        )}
                      </select>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

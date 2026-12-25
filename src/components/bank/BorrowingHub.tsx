import React, { useState } from 'react';
import {
  AlertTriangle,
  Handshake,
  Landmark,
  Package,
  RefreshCw,
  ShieldCheck,
  Skull,
} from 'lucide-react';
import { COMMODITY_MAP } from '../../data/commodities';
import { DIFFICULTY_CONFIGS } from '../../data/difficulty';
import {
  BANK_CREDIT_CONFIG,
  CREDIT_SCORE_CONFIG,
  getBankCreditPreview,
  getCreditScoreProfile,
  getPawnBridgePreview,
  getPawnRedeemStatus,
  getPlayerCreditScore,
  getRefinanceLoanPreview,
  getSwissLombardPreview,
  getSyndicateCreditOptions,
} from '../../engine/bankingOverhaul';
import { isLayingLow } from '../../engine/heatOps';
import { getLoanSharkStatus } from '../../engine/loanShark';
import { GameState, Lang } from '../../engine/types';

interface BorrowingHubProps {
  state: GameState;
  lang: Lang;
  myActorId?: string;
  isCrisis: boolean;
  onTakeBankCredit?: (amount: number, termDays: number, opts?: { autoCleanFallback?: boolean }) => void;
  onRepayBankCredit?: (id: string, amount: number) => void;
  onRepayBankLien?: (amount: number) => void;
  onRefinanceBankCredit?: (id: string) => void;
  onConsolidateDebt?: (termDays?: number) => void;
  onTakeSwissLombard?: (amount: number, termDays: number) => void;
  onPayDebt?: (amount: number) => void;
  onEmergencyLoan: (amount?: number) => void;
  onStreetHustle: () => void;
  onTakePawnLoan?: (commodityId: string, qty: number, termDays?: number) => void;
  onRepayPawnLoan?: () => void;
  onBorrowSyndicateDon?: (donId: string, amount: number, termDays: number) => void;
  onRepaySyndicateLoan?: (loanId: string, amount?: number) => void;
}

export const BorrowingHub: React.FC<BorrowingHubProps> = ({
  state,
  lang,
  myActorId = 'player',
  isCrisis,
  onTakeBankCredit,
  onRepayBankCredit,
  onRepayBankLien,
  onRefinanceBankCredit,
  onConsolidateDebt,
  onTakeSwissLombard,
  onPayDebt,
  onEmergencyLoan,
  onStreetHustle,
  onTakePawnLoan,
  onRepayPawnLoan,
  onBorrowSyndicateDon,
  onRepaySyndicateLoan,
}) => {
  const isAr = lang === 'ar';
  const [creditAmtInput, setCreditAmtInput] = useState<string>('10000');
  const [creditTermInput, setCreditTermInput] = useState<string>('15');
  const [autoCleanFallback, setAutoCleanFallback] = useState<boolean>(false);
  const [repayCreditMap, setRepayCreditMap] = useState<Record<string, string>>({});

  const [lombardAmtInput, setLombardAmtInput] = useState<string>('10000');
  const [lombardTermInput, setLombardTermInput] = useState<string>('20');

  const [channel, setChannel] = useState<'all' | 'formal' | 'street' | 'syndicate'>('all');
  const [sharkAmtInput, setSharkAmtInput] = useState<string>('3000');
  const [synDonId, setSynDonId] = useState<string>('');
  const [synAmtInput, setSynAmtInput] = useState<string>('25000');
  const [synTermInput, setSynTermInput] = useState<string>('20');
  const [repaySynMap, setRepaySynMap] = useState<Record<string, string>>({});

  const invEntries = Object.entries(state.inventory || {}).filter(([, it]) => it && it.qty > 0);
  const [pawnCid, setPawnCid] = useState<string>(invEntries[0]?.[0] || '');
  const effectivePawnCid = state.inventory?.[pawnCid]?.qty ? pawnCid : invEntries[0]?.[0] || '';
  const pawnMaxQty = state.inventory?.[effectivePawnCid]?.qty ?? 0;
  const [pawnQtyInput, setPawnQtyInput] = useState<string>('5');
  const [pawnTermInput, setPawnTermInput] = useState<string>('10');

  const creditAmt = Math.max(0, Math.floor(Number(creditAmtInput) || 0));
  const creditTerm = Math.max(0, Math.floor(Number(creditTermInput) || 0));
  const creditPrev = getBankCreditPreview(state, creditAmt, creditTerm);
  const score = getPlayerCreditScore(state);
  const scoreProf = getCreditScoreProfile(score);
  const activeCreditLoans = state.bank.creditLoans || [];
  const bankLienAmount = state.bank.bankLienAmount ?? 0;

  const lombardAmt = Math.max(0, Math.floor(Number(lombardAmtInput) || 0));
  const lombardTerm = Math.max(0, Math.floor(Number(lombardTermInput) || 0));
  const lombardPrev = getSwissLombardPreview(state, lombardAmt, lombardTerm);

  const sharkReq = Math.max(0, Math.floor(Number(sharkAmtInput) || 0));
  const loanStatus = getLoanSharkStatus(state, sharkReq > 0 ? sharkReq : undefined);
  const diff = DIFFICULTY_CONFIGS[state.difficulty || 'medium'];
  const totalLiquid = state.dirtyCash + state.cleanCash + state.bank.checking;
  const hasStashStock = Object.values(state.stashHouses || {}).some((h) =>
    Object.values(h?.items || {}).some((it) => it && it.qty > 0)
  );
  const canStreetHustle =
    !isCrisis &&
    !isLayingLow(state) &&
    diff.allowStreetHustle &&
    !state.hustledToday &&
    totalLiquid + state.bank.offshore < 500 &&
    invEntries.length === 0 &&
    (state.assets?.length ?? 0) === 0 &&
    !hasStashStock;

  const synOptions = getSyndicateCreditOptions(state, myActorId);
  const activeSynDon = synOptions.find((o) => o.donId === synDonId) || synOptions[0];
  const synAmt = Math.max(0, Math.floor(Number(synAmtInput) || 0));
  const synTerm = Math.max(10, Math.min(30, Math.floor(Number(synTermInput) || 20)));
  const activeSynLoans = state.bank.syndicateLoans || [];

  const pawnQty = Math.min(pawnMaxQty, Math.max(1, Math.floor(Number(pawnQtyInput) || 1)));
  const pawnTerm = Math.max(
    CREDIT_SCORE_CONFIG.pawnMinTerm,
    Math.min(CREDIT_SCORE_CONFIG.pawnMaxTerm, Math.floor(Number(pawnTermInput) || 10))
  );
  const pawnPrev = effectivePawnCid ? getPawnBridgePreview(state, effectivePawnCid, pawnQty, pawnTerm) : null;
  const activePawn = state.bank.pawnLoan || null;
  const pawnRedeem = activePawn ? getPawnRedeemStatus(state) : null;

  const consolidateTerm = Math.max(
    BANK_CREDIT_CONFIG.minTermDays,
    Math.min(30, creditPrev.maxAllowedTerm || 30)
  );
  const canConsolidate =
    Boolean(onConsolidateDebt) &&
    state.debt >= BANK_CREDIT_CONFIG.minLoanAmount &&
    getBankCreditPreview(state, Math.min(state.debt, creditPrev.availableCredit), consolidateTerm).eligible;

  const showFormal = channel === 'all' || channel === 'formal';
  const showStreet = channel === 'all' || channel === 'street';
  const showSyndicate = channel === 'all' || channel === 'syndicate';

  return (
    <div className="space-y-4">
      {/* Borrowing Channel Filter Pills */}
      <div
        data-borrowing-channels="true"
        className="flex flex-wrap items-center gap-1.5 bg-zinc-950/80 border border-white/[0.07] rounded-2xl p-2"
      >
        {(
          [
            { id: 'all', ar: 'كل قنوات الاقتراض', en: 'All Channels' },
            { id: 'formal', ar: 'البنك الرسمي ولومبارد', en: 'Formal & Lombard' },
            { id: 'street', ar: 'الشارع والرهن', en: 'Street & Pawn' },
            { id: 'syndicate', ar: 'قروض المافيا', en: 'Syndicate Dons' },
          ] as const
        ).map((ch) => (
          <button
            key={ch.id}
            type="button"
            onClick={() => setChannel(ch.id)}
            className={`min-h-[32px] px-3 py-1 rounded-xl text-[11px] font-bold border cursor-pointer transition ${
              channel === ch.id
                ? 'bg-sky-500/20 border-sky-400 text-sky-100'
                : 'bg-zinc-900/80 border-white/[0.06] text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {isAr ? ch.ar : ch.en}
          </button>
        ))}
      </div>

      {/* ================= 1. FORMAL BANK CREDIT + SWISS LOMBARD ================= */}
      {showFormal && (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Front-Backed Formal Bank Credit Line */}
        <div
          data-tour="bank-credit-card"
          data-bank-credit-card="true"
          data-alert-focus="bank-credit-card"
          className="bg-zinc-950/90 border border-sky-500/30 rounded-2xl p-4 space-y-3 shadow-[0_8px_28px_rgba(0,0,0,0.4)]"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-sky-300/80 flex items-center gap-1.5">
                <Landmark className="w-3.5 h-3.5" />
                <span>{isAr ? 'خط الائتمان البنكي المرن' : 'FORMAL BANK CREDIT LINE'}</span>
              </div>
              <div className="font-black text-sm text-zinc-100 mt-0.5">
                {isAr
                  ? `السقف المتاح: $${creditPrev.availableCredit.toLocaleString('en-US')} / $${creditPrev.creditLimit.toLocaleString('en-US')}`
                  : `Available: $${creditPrev.availableCredit.toLocaleString('en-US')} / $${creditPrev.creditLimit.toLocaleString('en-US')}`}
              </div>
            </div>
            <span className="font-mono text-[10px] px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-400/40 text-sky-200 font-bold">
              {scoreProf.grade} • {score}
            </span>
          </div>

          <div className="text-[10.5px] text-zinc-400 leading-relaxed">
            {isAr
              ? `فائدة مركّبة يوميًا • السحب التلقائي عند الاستحقاق من الحساب الجاري فقط (Checking ONLY) ما لم تفعّل السحب الاحتياطي من الكاش النظيف. حد الشك المقبول لك: <${creditPrev.maxSuspicionAllowed}%.`
              : `Daily compounding • Auto-debit at maturity draws from Checking ONLY unless Clean Fallback is toggled. Your max Suspicion gate: <${creditPrev.maxSuspicionAllowed}%.`}
          </div>

          {bankLienAmount > 0 && (
            <div className="p-3 rounded-xl bg-rose-950/45 border border-rose-500/50 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-rose-200">
                <span className="flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-rose-400" />
                  <span>{isAr ? 'حجز بنكي نشط (Bank Lien)' : 'Active Bank Lien'}</span>
                </span>
                <span className="font-mono">${bankLienAmount.toLocaleString('en-US')}</span>
              </div>
              {onRepayBankLien && (
                <button
                  type="button"
                  disabled={isCrisis || state.cleanCash + state.bank.checking <= 0}
                  onClick={() => onRepayBankLien(bankLienAmount)}
                  className="min-h-[34px] w-full rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-[11px] cursor-pointer disabled:opacity-35"
                >
                  {isAr ? 'سداد الحجز البنكي من النظيف/الجاري' : 'Clear Bank Lien (Clean/Checking)'}
                </button>
              )}
            </div>
          )}

          {/* Borrow Inputs */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] text-zinc-400 block mb-1">
                {isAr ? 'المبلغ ($)' : 'Amount ($)'}
              </label>
              <input
                type="number"
                inputMode="numeric"
                value={creditAmtInput}
                onChange={(e) => setCreditAmtInput(e.target.value)}
                className="w-full min-h-[38px] bg-zinc-900 border border-zinc-700 rounded-xl px-2.5 py-1.5 font-mono text-base md:text-xs text-zinc-100"
              />
            </div>
            <div>
              <label className="text-[10px] text-zinc-400 block mb-1">
                {isAr ? `المدة (5–${creditPrev.maxAllowedTerm}ي)` : `Term (5–${creditPrev.maxAllowedTerm}d)`}
              </label>
              <input
                type="number"
                inputMode="numeric"
                value={creditTermInput}
                onChange={(e) => setCreditTermInput(e.target.value)}
                className="w-full min-h-[38px] bg-zinc-900 border border-zinc-700 rounded-xl px-2.5 py-1.5 font-mono text-base md:text-xs text-zinc-100"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-[11px] text-zinc-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoCleanFallback}
              onChange={(e) => setAutoCleanFallback(e.target.checked)}
              className="accent-sky-400"
            />
            <span>
              {isAr
                ? 'سحب احتياطي تلقائي من الكاش النظيف عند الاستحقاق لتفادي التعثّر'
                : 'Auto-draw Clean Cash fallback at maturity if Checking is short'}
            </span>
          </label>

          {/* Exact Compound Preview */}
          <div className="bg-zinc-900/80 border border-white/[0.06] rounded-xl p-2.5 font-mono text-[10.5px] flex flex-wrap justify-between gap-2">
            <span className="text-zinc-400">
              {isAr ? `الفائدة: ${(creditPrev.dailyRate * 100).toFixed(2)}%/ي (مركّبة)` : `Rate: ${(creditPrev.dailyRate * 100).toFixed(2)}%/d (compound)`}
            </span>
            <span className="text-sky-300 font-bold">
              {isAr
                ? `إجمالي السداد الدقيق: $${creditPrev.estTotalRepay.toLocaleString('en-US')}`
                : `Exact Compound Repay: $${creditPrev.estTotalRepay.toLocaleString('en-US')}`}
            </span>
          </div>

          {!creditPrev.eligible && creditPrev.lockReasonEn && (
            <div className="text-[10.5px] text-amber-300/90">
              {isAr ? creditPrev.lockReasonAr : creditPrev.lockReasonEn}
            </div>
          )}

          <button
            type="button"
            disabled={!creditPrev.eligible || !onTakeBankCredit}
            onClick={() => onTakeBankCredit?.(creditAmt, creditTerm, { autoCleanFallback })}
            className="min-h-[40px] w-full rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-35 text-zinc-950 font-black text-xs cursor-pointer"
          >
            {isAr
              ? `سحب قرض بنكي ($${creditAmt.toLocaleString('en-US')})`
              : `Draw Bank Credit ($${creditAmt.toLocaleString('en-US')})`}
          </button>

          {/* Active Bank Credit & Lombard Loans List */}
          {activeCreditLoans.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-white/[0.06]">
              <div className="text-[10px] font-bold uppercase text-zinc-400">
                {isAr ? `القروض البنكية النشطة (${activeCreditLoans.length})` : `Active Formal Loans (${activeCreditLoans.length})`}
              </div>
              {activeCreditLoans.map((loan) => {
                const refPrev = getRefinanceLoanPreview(state, loan.id);
                const repayVal = Math.max(
                  0,
                  Math.floor(Number(repayCreditMap[loan.id] ?? loan.remainingBalance) || 0)
                );
                const isLombard = loan.kind === 'swiss_lombard';
                return (
                  <div
                    key={loan.id}
                    className={`p-2.5 rounded-xl border space-y-2 ${
                      isLombard
                        ? 'bg-teal-950/25 border-teal-500/35'
                        : 'bg-zinc-900/75 border-zinc-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                      <span className={`font-bold ${isLombard ? 'text-teal-300' : 'text-sky-300'}`}>
                        {isLombard
                          ? isAr
                            ? '🇨🇭 لومبارد سويسري'
                            : '🇨🇭 Swiss Lombard'
                          : isAr
                          ? '🏦 قرض واجهة'
                          : '🏦 Front Credit'}{' '}
                        • ${Math.round(loan.remainingBalance).toLocaleString('en-US')}
                      </span>
                      <span className="text-zinc-400">
                        {isAr ? `استحقاق ي${loan.dueDay}` : `Due D${loan.dueDay}`} ({(loan.dailyRate * 100).toFixed(2)}%/d)
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <input
                        type="number"
                        inputMode="numeric"
                        value={repayCreditMap[loan.id] ?? String(Math.round(loan.remainingBalance))}
                        onChange={(e) =>
                          setRepayCreditMap((m) => ({ ...m, [loan.id]: e.target.value }))
                        }
                        className="w-28 min-h-[34px] bg-zinc-950 border border-zinc-700 rounded-lg px-2 font-mono text-xs text-zinc-100"
                      />
                      <button
                        type="button"
                        disabled={isCrisis || !onRepayBankCredit || repayVal <= 0}
                        onClick={() => onRepayBankCredit?.(loan.id, repayVal)}
                        className="min-h-[34px] px-3 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-200 font-bold text-[11px] cursor-pointer disabled:opacity-35"
                      >
                        {isAr ? 'سداد' : 'Repay'}
                      </button>
                      {onRefinanceBankCredit && (
                        <button
                          type="button"
                          disabled={!refPrev.eligible}
                          title={isAr ? refPrev.lockReasonAr : refPrev.lockReasonEn}
                          onClick={() => onRefinanceBankCredit(loan.id)}
                          className="min-h-[34px] inline-flex items-center gap-1 px-2.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-200 font-bold text-[10.5px] cursor-pointer disabled:opacity-30"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>
                            {isAr
                              ? `تمديد +${CREDIT_SCORE_CONFIG.refinanceExtraDays}ي ($${refPrev.totalUpfrontCost.toLocaleString('en-US')})`
                              : `Refinance +${CREDIT_SCORE_CONFIG.refinanceExtraDays}d ($${refPrev.totalUpfrontCost.toLocaleString('en-US')})`}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Swiss Lombard Offshore Credit (70% LTV, 0% Suspicion) */}
        <div
          data-bank-lombard-card="true"
          className="bg-zinc-950/90 border border-teal-500/35 rounded-2xl p-4 space-y-3 shadow-[0_8px_28px_rgba(0,0,0,0.4)]"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-teal-300/85 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{isAr ? 'ائتمان لومبارد السويسري (بضمان الأوفشور)' : 'SWISS LOMBARD OFFSHORE CREDIT'}</span>
              </div>
              <div className="font-black text-sm text-zinc-100 mt-0.5">
                {isAr
                  ? `الحد المتاح (70% LTV): $${lombardPrev.maxLombardLoan.toLocaleString('en-US')}`
                  : `Max Available (70% LTV): $${lombardPrev.maxLombardLoan.toLocaleString('en-US')}`}
              </div>
            </div>
            <span className="font-mono text-[10px] px-2 py-0.5 rounded-md bg-teal-500/15 border border-teal-400/40 text-teal-200 font-bold">
              0% Suspicion • 0 FBI
            </span>
          </div>

          <div className="text-[10.5px] text-zinc-400 leading-relaxed">
            {isAr
              ? 'ارهن حتى 70% من رصيد الأوفشور الحر لتحصل على سيولة فورية في الحساب الجاري بفائدة 0.12%–0.22%/ي و0% رسوم تحويل أو شك مالي! يعمل حتى لو تجمّدت البنوك المحلية، والتعثّر يصفي الرهن بسرية سويسرية تامة.'
              : 'Pledge up to 70% of unpledged Offshore for instant Checking liquidity at 0.12%–0.22%/d with 0% wire fee & 0% Suspicion! Works even when domestic banks freeze; default liquidates collateral privately with 0 FBI report.'}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] text-zinc-400 block mb-1">
                {isAr ? 'مبلغ القرض ($)' : 'Loan Amount ($)'}
              </label>
              <input
                type="number"
                inputMode="numeric"
                value={lombardAmtInput}
                onChange={(e) => setLombardAmtInput(e.target.value)}
                className="w-full min-h-[38px] bg-zinc-900 border border-zinc-700 rounded-xl px-2.5 py-1.5 font-mono text-base md:text-xs text-zinc-100"
              />
            </div>
            <div>
              <label className="text-[10px] text-zinc-400 block mb-1">
                {isAr ? `المدة (7–${lombardPrev.maxAllowedTerm}ي)` : `Term (7–${lombardPrev.maxAllowedTerm}d)`}
              </label>
              <input
                type="number"
                inputMode="numeric"
                value={lombardTermInput}
                onChange={(e) => setLombardTermInput(e.target.value)}
                className="w-full min-h-[38px] bg-zinc-900 border border-zinc-700 rounded-xl px-2.5 py-1.5 font-mono text-base md:text-xs text-zinc-100"
              />
            </div>
          </div>

          <div className="bg-zinc-900/80 border border-white/[0.06] rounded-xl p-2.5 font-mono text-[10.5px] space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">{isAr ? 'ضمان الأوفشور المقفول:' : 'Locked Offshore Pledge:'}</span>
              <span className="text-amber-300 font-bold">${lombardPrev.requiredPledge.toLocaleString('en-US')}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-400">
                {isAr ? `السداد (${(lombardPrev.dailyRate * 100).toFixed(2)}%/ي):` : `Compound Repay (${(lombardPrev.dailyRate * 100).toFixed(2)}%/d):`}
              </span>
              <span className="text-teal-300 font-bold">${lombardPrev.estTotalRepay.toLocaleString('en-US')}</span>
            </div>
          </div>

          {!lombardPrev.eligible && lombardPrev.lockReasonEn && (
            <div className="text-[10.5px] text-amber-300/90">
              {isAr ? lombardPrev.lockReasonAr : lombardPrev.lockReasonEn}
            </div>
          )}

          <button
            type="button"
            disabled={!lombardPrev.eligible || !onTakeSwissLombard}
            onClick={() => onTakeSwissLombard?.(lombardAmt, lombardTerm)}
            className="min-h-[40px] w-full rounded-xl bg-teal-500 hover:bg-teal-400 disabled:opacity-35 text-zinc-950 font-black text-xs cursor-pointer"
          >
            {isAr
              ? `سحب قرض لومبارد ($${lombardAmt.toLocaleString('en-US')})`
              : `Draw Swiss Lombard ($${lombardAmt.toLocaleString('en-US')})`}
          </button>
        </div>
      </div>
      )}

      {/* ================= 2. UNDERWORLD BORROWING (STREET SHARK + PAWN + SYNDICATE DON) ================= */}
      {(showStreet || showSyndicate) && (
      <div className={`grid grid-cols-1 ${showStreet && showSyndicate ? 'lg:grid-cols-2' : ''} gap-4`}>
        {/* Street Debt, Scalable Loan Shark & Pawn Bridge */}
        {showStreet && (
        <div
          data-alert-focus="bank-emergency-loan"
          className="bg-zinc-950/90 border border-amber-500/30 rounded-2xl p-4 space-y-3 shadow-[0_8px_28px_rgba(0,0,0,0.4)]"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-amber-300/85 flex items-center gap-1.5">
                <Skull className="w-3.5 h-3.5" />
                <span>{isAr ? 'دين الشارع، المرابي ورهن البضائع' : 'STREET DEBT, SHARK & PAWN BRIDGE'}</span>
              </div>
              <div className="font-black text-sm text-zinc-100 mt-0.5">
                {isAr
                  ? `دين الشارع الحالي: $${state.debt.toLocaleString('en-US')}`
                  : `Street Debt Balance: $${state.debt.toLocaleString('en-US')}`}
              </div>
            </div>
            {loanStatus.collectorActive && (
              <span className="font-mono text-[10px] px-2 py-0.5 rounded-md bg-rose-500/20 border border-rose-500/40 text-rose-200 font-bold">
                {isAr ? `محصّلون خلال ${loanStatus.collectorDaysLeft}ي` : `Collectors in ${loanStatus.collectorDaysLeft}d`}
              </span>
            )}
          </div>

          {/* Direct Street Debt Payoff (supports Checking!) + Consolidation */}
          {state.debt > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {onPayDebt && (
                <>
                  <button
                    type="button"
                    disabled={isCrisis || totalLiquid <= 0}
                    onClick={() => onPayDebt(Math.min(state.debt, 5_000))}
                    className="min-h-[34px] px-3 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-200 font-bold text-[11px] cursor-pointer disabled:opacity-30"
                  >
                    {isAr ? 'سداد $5,000' : 'Pay $5,000'}
                  </button>
                  <button
                    type="button"
                    disabled={isCrisis || totalLiquid <= 0}
                    onClick={() => onPayDebt(state.debt)}
                    className="min-h-[34px] px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-[11px] cursor-pointer disabled:opacity-30"
                  >
                    {isAr ? 'سداد الدين كاملًا (كاش/جاري)' : 'Pay Off All (Cash/Checking)'}
                  </button>
                </>
              )}
              {onConsolidateDebt && (
                <button
                  type="button"
                  disabled={!canConsolidate}
                  onClick={() => onConsolidateDebt(consolidateTerm)}
                  className="min-h-[34px] px-3 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-200 font-bold text-[11px] cursor-pointer disabled:opacity-30"
                >
                  {isAr ? 'دمج في البنك (Consolidate)' : 'Consolidate to Bank'}
                </button>
              )}
            </div>
          )}

          {/* Scalable Loan Shark */}
          <div className="p-3 rounded-xl bg-zinc-900/80 border border-white/[0.06] space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-amber-200">
                {isAr
                  ? `قرض المرابي (السقف لرتبتك: $${loanStatus.maxLoanAmount.toLocaleString('en-US')})`
                  : `Street Loan Shark (Rank Cap: $${loanStatus.maxLoanAmount.toLocaleString('en-US')})`}
              </span>
              <span className="font-mono text-[10px] text-zinc-400">
                +{Math.round(loanStatus.feeRate * 100)}% fee
              </span>
            </div>
            {loanStatus.allowed ? (
              <div className="flex gap-2">
                <input
                  type="number"
                  inputMode="numeric"
                  min={1000}
                  max={loanStatus.maxLoanAmount}
                  value={sharkAmtInput}
                  onChange={(e) => setSharkAmtInput(e.target.value)}
                  className="w-32 min-h-[36px] bg-zinc-950 border border-zinc-700 rounded-lg px-2.5 font-mono text-xs text-zinc-100"
                />
                <button
                  type="button"
                  disabled={!loanStatus.eligible}
                  onClick={() => onEmergencyLoan(loanStatus.loanAmount)}
                  className="flex-1 min-h-[36px] rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 font-bold text-[11px] cursor-pointer disabled:opacity-35"
                >
                  {isAr
                    ? `اقتراض $${loanStatus.loanAmount.toLocaleString('en-US')} (+$${loanStatus.debtAdded.toLocaleString('en-US')} دين)`
                    : `Borrow $${loanStatus.loanAmount.toLocaleString('en-US')} (+$${loanStatus.debtAdded.toLocaleString('en-US')} debt)`}
                </button>
              </div>
            ) : null}
            {!loanStatus.eligible && loanStatus.lockReasonEn && (
              <div className="text-[10px] text-zinc-400">
                {isAr ? loanStatus.lockReasonAr : loanStatus.lockReasonEn}
              </div>
            )}

            {/* Street Hustle fallback (Preserves exact Hard & Legendary notice!) */}
            {diff.allowStreetHustle ? (
              <button
                type="button"
                disabled={!canStreetHustle}
                onClick={onStreetHustle}
                className="min-h-[34px] w-full rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200 font-bold text-[11px] cursor-pointer disabled:opacity-35"
              >
                {isAr ? 'شغلانة شارع طارئة (+$1,000 عند الإفلاس التام)' : 'Emergency Street Hustle (+$1,000 when broke)'}
              </button>
            ) : (
              <div className="text-[10px] text-zinc-500">
                {isAr
                  ? 'شغلانة الشارع معطّلة في Hard & Legendary.'
                  : 'Street Hustle is disabled on Hard & Legendary.'}
              </div>
            )}
          </div>

          {/* Pawn Bridge Loan (45% LTV Inventory Collateral) */}
          <div className="p-3 rounded-xl bg-zinc-900/80 border border-white/[0.06] space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-zinc-200 flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5 text-amber-300" />
                <span>{isAr ? 'قرض رهن البضاعة (Pawn Bridge 45% LTV)' : 'Cargo Pawn Bridge (45% LTV)'}</span>
              </span>
              <span className="font-mono text-[10px] text-zinc-400">
                10% flat • {CREDIT_SCORE_CONFIG.pawnMinTerm}–{CREDIT_SCORE_CONFIG.pawnMaxTerm}d
              </span>
            </div>

            {activePawn && pawnRedeem ? (
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="text-amber-200 font-mono">
                    {activePawn.pledgedQty}x {isAr ? COMMODITY_MAP[activePawn.commodityId]?.nameAr : COMMODITY_MAP[activePawn.commodityId]?.nameEn} ({isAr ? pawnRedeem.cityNameAr : pawnRedeem.cityNameEn}) •{' '}
                    {isAr ? `استرداد $${activePawn.totalDue.toLocaleString('en-US')} حتى ي${activePawn.dueDay}` : `Redeem $${activePawn.totalDue.toLocaleString('en-US')} by D${activePawn.dueDay}`}
                  </span>
                  <button
                    type="button"
                    disabled={!pawnRedeem.canRedeem || !onRepayPawnLoan}
                    onClick={() => onRepayPawnLoan?.()}
                    className="min-h-[32px] px-3 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-200 font-bold cursor-pointer disabled:opacity-35"
                  >
                    {isAr ? 'فك الرهن' : 'Redeem'}
                  </button>
                </div>
                {!pawnRedeem.canRedeem && pawnRedeem.lockReasonEn && (
                  <div className="text-[10px] text-rose-300/90">
                    {isAr ? pawnRedeem.lockReasonAr : pawnRedeem.lockReasonEn}
                  </div>
                )}
              </div>
            ) : invEntries.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                <select
                  value={effectivePawnCid}
                  onChange={(e) => setPawnCid(e.target.value)}
                  className="flex-1 min-h-[36px] bg-zinc-950 border border-zinc-700 rounded-lg px-2 text-xs text-zinc-100"
                >
                  {invEntries.map(([cid, it]) => (
                    <option key={cid} value={cid}>
                      {isAr ? COMMODITY_MAP[cid]?.nameAr : COMMODITY_MAP[cid]?.nameEn} ({it.qty})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={pawnMaxQty}
                  value={pawnQtyInput}
                  onChange={(e) => setPawnQtyInput(e.target.value)}
                  title={isAr ? 'الكمية' : 'Quantity'}
                  className="w-20 min-h-[36px] bg-zinc-950 border border-zinc-700 rounded-lg px-2 font-mono text-xs text-zinc-100"
                />
                <input
                  type="number"
                  inputMode="numeric"
                  min={CREDIT_SCORE_CONFIG.pawnMinTerm}
                  max={CREDIT_SCORE_CONFIG.pawnMaxTerm}
                  value={pawnTermInput}
                  onChange={(e) => setPawnTermInput(e.target.value)}
                  title={isAr ? 'المدة (7–14 يومًا)' : 'Term (7–14 days)'}
                  className="w-16 min-h-[36px] bg-zinc-950 border border-zinc-700 rounded-lg px-2 font-mono text-xs text-zinc-100"
                />
                <button
                  type="button"
                  disabled={!pawnPrev?.eligible || !onTakePawnLoan}
                  onClick={() => onTakePawnLoan?.(effectivePawnCid, pawnQty, pawnTerm)}
                  className="min-h-[36px] px-3 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 font-bold text-[11px] cursor-pointer disabled:opacity-35"
                >
                  {isAr
                    ? `رهن ${pawnTerm}ي (+$${(pawnPrev?.principal ?? 0).toLocaleString('en-US')})`
                    : `Pawn ${pawnTerm}d (+$${(pawnPrev?.principal ?? 0).toLocaleString('en-US')})`}
                </button>
              </div>
            ) : (
              <div className="text-[10.5px] text-zinc-500">
                {isAr ? 'احمل بضاعة في شنطتك لرهنها مقابل سيولة سريعة بدون حرارة.' : 'Carry inventory cargo to pledge for instant 0-Heat Dirty Cash.'}
              </div>
            )}
          </div>
        </div>
        )}

        {/* Allied Don Syndicate Credit */}
        {showSyndicate && (
        <div
          data-bank-syndicate-credit="true"
          className="bg-zinc-950/90 border border-rose-500/30 rounded-2xl p-4 space-y-3 shadow-[0_8px_28px_rgba(0,0,0,0.4)]"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-rose-300/85 flex items-center gap-1.5">
                <Handshake className="w-3.5 h-3.5" />
                <span>{isAr ? 'ائتمان عائلات المافيا (Syndicate Credit)' : 'ALLIED DON SYNDICATE CREDIT'}</span>
              </div>
              <div className="font-black text-sm text-zinc-100 mt-0.5">
                {isAr ? 'اقتراض كاش قذر خارج البنوك الرسمية' : 'Off-Book Dirty Cash Borrowing'}
              </div>
            </div>
            <span className="font-mono text-[10px] px-2 py-0.5 rounded-md bg-rose-500/15 border border-rose-400/35 text-rose-200 font-bold">
              {isAr ? 'بلا سقف شك مالي' : 'No Suspicion Gate'}
            </span>
          </div>

          <div className="text-[10.5px] text-zinc-400 leading-relaxed">
            {isAr
              ? 'اقترض من أي دون حليف أو ذي علاقة +35 فما فوق ($10K–$5M). يخفض الشرف (Honor) سعر الفائدة؛ لكن التعثر يهبط العلاقة -60 ويمزّق المعاهدات ويمنحه حق ثأر (Casus Belli) ضدك!'
              : 'Borrow $10K–$5M Dirty Cash from any Allied or +35 Relation Don even if banks freeze. Honor lowers rates; defaulting drops relation -60, severs treaties, and grants instant Casus Belli!'}
          </div>

          {synOptions.length > 0 && activeSynDon ? (
            <div className="space-y-2">
              <select
                value={activeSynDon.donId}
                onChange={(e) => setSynDonId(e.target.value)}
                className="w-full min-h-[38px] bg-zinc-900 border border-zinc-700 rounded-xl px-2.5 text-base md:text-xs text-zinc-100"
              >
                {synOptions.map((o) => (
                  <option key={o.donId} value={o.donId}>
                    {isAr ? o.nameAr : o.nameEn} • {isAr ? 'حتى' : 'Max'} ${o.maxLoan.toLocaleString('en-US')} ({(o.dailyRate * 100).toFixed(2)}%/d)
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  inputMode="numeric"
                  min={10000}
                  max={activeSynDon.maxLoan}
                  value={synAmtInput}
                  onChange={(e) => setSynAmtInput(e.target.value)}
                  className="min-h-[38px] bg-zinc-900 border border-zinc-700 rounded-xl px-2.5 font-mono text-xs text-zinc-100"
                />
                <input
                  type="number"
                  inputMode="numeric"
                  min={10}
                  max={30}
                  value={synTermInput}
                  onChange={(e) => setSynTermInput(e.target.value)}
                  className="min-h-[38px] bg-zinc-900 border border-zinc-700 rounded-xl px-2.5 font-mono text-xs text-zinc-100"
                />
              </div>
              <button
                type="button"
                disabled={isCrisis || !onBorrowSyndicateDon || synAmt < 10_000 || synAmt > activeSynDon.maxLoan}
                onClick={() => onBorrowSyndicateDon?.(activeSynDon.donId, synAmt, synTerm)}
                className="min-h-[40px] w-full rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-35 text-white font-black text-xs cursor-pointer"
              >
                {isAr
                  ? `اقتراض $${synAmt.toLocaleString('en-US')} من ${activeSynDon.nameAr}`
                  : `Borrow $${synAmt.toLocaleString('en-US')} from ${activeSynDon.nameEn}`}
              </button>
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-zinc-900/70 border border-white/[0.06] text-[11px] text-zinc-400">
              {isAr
                ? 'لا يوجد دون مؤهّل حاليًا — ارفع علاقتك مع دون إلى +35 أو وقّع ميثاق تجارة/تحالف دم في تبويب المافيا.'
                : 'No eligible Don lender yet — raise a Don to +35 relation or sign a Trade/Blood Pact in Mafia.'}
            </div>
          )}

          {activeSynLoans.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-white/[0.06]">
              {activeSynLoans.map((sl) => {
                const rawRepay = repaySynMap[sl.id];
                const parsedRepay =
                  rawRepay !== undefined && rawRepay.trim() !== ''
                    ? Math.max(0, Math.floor(Number(rawRepay) || 0))
                    : Math.round(sl.remainingBalance);
                return (
                  <div
                    key={sl.id}
                    className="p-2.5 rounded-xl bg-rose-950/25 border border-rose-500/35 space-y-2 text-[11px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-rose-200 truncate">
                          {isAr ? sl.lenderNameAr : sl.lenderNameEn}
                        </div>
                        <div className="font-mono text-[10px] text-zinc-400">
                          ${Math.round(sl.remainingBalance).toLocaleString('en-US')} • {isAr ? `استحقاق ي${sl.dueDay}` : `Due D${sl.dueDay}`}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={isCrisis || !onRepaySyndicateLoan || totalLiquid <= 0}
                        onClick={() => onRepaySyndicateLoan?.(sl.id)}
                        className="min-h-[32px] px-2.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-200 font-bold cursor-pointer disabled:opacity-35 shrink-0"
                      >
                        {isAr ? 'سداد كامل' : 'Pay Full'}
                      </button>
                    </div>
                    <div className="flex gap-1.5">
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={Math.round(sl.remainingBalance)}
                        placeholder={String(Math.round(sl.remainingBalance))}
                        value={rawRepay ?? ''}
                        onChange={(e) =>
                          setRepaySynMap((prev) => ({ ...prev, [sl.id]: e.target.value }))
                        }
                        className="flex-1 min-h-[32px] bg-zinc-950 border border-zinc-700 rounded-lg px-2 font-mono text-xs text-zinc-100"
                      />
                      <button
                        type="button"
                        disabled={isCrisis || !onRepaySyndicateLoan || totalLiquid <= 0 || parsedRepay <= 0}
                        onClick={() => onRepaySyndicateLoan?.(sl.id, parsedRepay)}
                        className="min-h-[32px] px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-600 text-zinc-200 font-bold text-[10.5px] cursor-pointer disabled:opacity-35 shrink-0"
                      >
                        {isAr ? 'دفعة جزئية' : 'Pay Partial'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        )}
      </div>
      )}
    </div>
  );
};

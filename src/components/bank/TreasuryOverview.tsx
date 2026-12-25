import React from 'react';
import { ArrowLeftRight, Landmark, Lock, ShieldCheck, Wallet } from 'lucide-react';
import { CITY_MAP } from '../../data/cities';
import { getIndustrialSynergies } from '../../data/assets';
import { BANK_CONSTANTS, FRONT_UPGRADES } from '../../data/upgrades';
import {
  getCreditScoreProfile,
  getPlayerCreditScore,
  getTotalBankCreditOwed,
  getTotalUnderworldBorrowingOwed,
  getUnpledgedOffshore,
} from '../../engine/bankingOverhaul';
import {
  getActiveCityEvent,
  getEffectiveCityOffshoreFeeRate,
  getEffectiveDailyLaunderCap,
  getEffectiveOffshoreRepatriationRate,
} from '../../engine/worldEvents';
import { GameState, Lang } from '../../engine/types';
import { BankAccountId } from '../BankTransferModal';

export type BankSubView = 'all' | 'front_cargo' | 'accounts' | 'credit_lending';

interface TreasuryOverviewProps {
  state: GameState;
  lang: Lang;
  isCrisis: boolean;
  bankView: BankSubView;
  onChangeBankView: (view: BankSubView) => void;
  showAccounts: boolean;
  onOpenTransfer: (from: BankAccountId) => void;
  onUnlockOffshore: () => void;
}

const OFFSHORE_UNLOCK_COST = BANK_CONSTANTS.offshoreUnlockCost;

export const TreasuryOverview: React.FC<TreasuryOverviewProps> = ({
  state,
  lang,
  isCrisis,
  bankView,
  onChangeBankView,
  showAccounts,
  onOpenTransfer,
  onUnlockOffshore,
}) => {
  const isAr = lang === 'ar';
  const front = FRONT_UPGRADES[state.frontLevel];
  const score = getPlayerCreditScore(state);
  const scoreProf = getCreditScoreProfile(score);
  const bankInvestable = state.cleanCash + state.bank.checking;
  const activeLendingPrincipal = (state.bank.lendingContracts || [])
    .filter((c) => c.status === 'active')
    .reduce((s, c) => s + c.principal, 0);
  const totalBankingAssets =
    state.cleanCash + state.bank.checking + state.bank.offshore + activeLendingPrincipal;
  const totalAllDebt =
    state.debt + getTotalBankCreditOwed(state) + getTotalUnderworldBorrowingOwed(state);
  const netTreasuryEquity = totalBankingAssets - totalAllDebt;
  const pledgedOffshore = Math.max(0, state.bank.offshorePledged ?? 0);
  const unpledgedOffshore = getUnpledgedOffshore(state);
  const offshoreWirePct = Math.round(getEffectiveCityOffshoreFeeRate(state) * 100);
  const offshoreRepatPct = Math.round(getEffectiveOffshoreRepatriationRate(state) * 100);
  const safeRepatCap = Math.max(
    10_000,
    Math.round(Math.max(getEffectiveDailyLaunderCap(state), state.bank.offshore * 0.15))
  );
  const repatUsedToday = Math.max(0, state.offshoreWithdrawnToday ?? 0);
  const safeRepatLeft = Math.max(0, safeRepatCap - repatUsedToday);

  const curCity = CITY_MAP[state.cityId];
  const curTraits = curCity?.traits;
  const activeCityEvent = getActiveCityEvent(state.mapEvents, state.cityId);
  const hasShadowEvent = activeCityEvent?.kind === 'shadow_amnesty';
  const pharmaSynergy = getIndustrialSynergies(state.assets);
  const hasFinanceModifier = Boolean(
    hasShadowEvent ||
      pharmaSynergy.pharmaTier > 0 ||
      curTraits?.offshoreFeeDelta ||
      curTraits?.offshoreWithdrawDelta ||
      curTraits?.launderCapMult ||
      curTraits?.launderSuspMult ||
      curTraits?.suspicionDecayMult
  );
  const isFinanceWarningOnly = Boolean(
    !hasShadowEvent &&
      pharmaSynergy.pharmaTier === 0 &&
      curTraits?.launderSuspMult &&
      !curTraits?.offshoreFeeDelta &&
      !curTraits?.launderCapMult
  );

  const subTabs: Array<{ id: BankSubView; labelAr: string; labelEn: string }> = [
    { id: 'all', labelAr: 'الكل', labelEn: 'All' },
    { id: 'accounts', labelAr: 'الحسابات والأوفشور', labelEn: 'Treasury & Offshore' },
    { id: 'front_cargo', labelAr: 'الواجهة والغسيل', labelEn: 'Legal Front' },
    { id: 'credit_lending', labelAr: 'الاقتراض والإقراض', labelEn: 'Credit & Lending' },
  ];

  return (
    <>
      {/* ================= SHADOW TREASURY 2.0 HERO ================= */}
      <div className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-zinc-950 shadow-[0_12px_40px_rgba(0,0,0,0.55)]">
        <div
          className={`pointer-events-none absolute inset-0 ${
            state.suspicion >= 60
              ? 'bg-[radial-gradient(ellipse_at_top_right,_rgba(168,85,247,0.16),_transparent_58%)]'
              : hasFinanceModifier && !isFinanceWarningOnly
              ? 'bg-[radial-gradient(ellipse_at_top_right,_rgba(20,184,166,0.15),_transparent_58%)]'
              : 'bg-[radial-gradient(ellipse_at_top_right,_rgba(14,165,233,0.13),_transparent_58%)]'
          }`}
        />

        <div className="relative p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-500/35 text-sky-300 flex items-center justify-center shrink-0">
                <Landmark className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-zinc-400">
                  {isAr ? 'الخزينة والمصرفية السرية 2.0' : 'SHADOW TREASURY 2.0 // BANK & FINANCE'}
                </div>
                <div className="flex flex-wrap items-center gap-2 mt-0.5">
                  <h2 className="font-black text-base text-zinc-100">
                    {isAr ? front.nameAr : front.nameEn}
                  </h2>
                  <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/35 text-emerald-300">
                    Front Lv.{state.frontLevel + 1}/{FRONT_UPGRADES.length}
                  </span>
                  <span
                    data-credit-score-badge="true"
                    className={`font-mono text-[10px] font-black px-2 py-0.5 rounded-md border ${
                      score >= 740
                        ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                        : score >= 600
                        ? 'bg-sky-500/15 border-sky-400/40 text-sky-300'
                        : 'bg-rose-500/15 border-rose-400/40 text-rose-300'
                    }`}
                  >
                    {isAr ? `ائتمان ${scoreProf.grade} (${score})` : `Credit ${scoreProf.grade} (${score})`}
                  </span>
                </div>
              </div>
            </div>

            <div className="text-end font-mono">
              <div className="text-[9px] uppercase tracking-wider text-zinc-400">
                {isAr ? 'صافي حقوق الخزينة (شامل الإقراض − الديون)' : 'Net Treasury Equity (incl. Lending − Debt)'}
              </div>
              <div className={`text-lg font-black ${netTreasuryEquity >= 0 ? 'text-sky-300' : 'text-rose-400'}`}>
                {netTreasuryEquity < 0 ? '-' : ''}${Math.abs(netTreasuryEquity).toLocaleString('en-US')}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="bg-black/40 border border-white/[0.06] rounded-xl p-2.5">
              <div className="text-[10px] text-zinc-400">{isAr ? 'كاش نظيف + جاري' : 'Clean + Checking'}</div>
              <div className="font-mono font-black text-sm text-emerald-300 mt-0.5">
                ${bankInvestable.toLocaleString('en-US')}
              </div>
            </div>
            <div className="bg-black/40 border border-white/[0.06] rounded-xl p-2.5">
              <div className="text-[10px] text-zinc-400">{isAr ? 'خزنة الأوفشور (حر)' : 'Offshore (Free)'}</div>
              <div className="font-mono font-black text-sm text-teal-300 mt-0.5">
                ${unpledgedOffshore.toLocaleString('en-US')}
                {pledgedOffshore > 0 && (
                  <span className="text-[10px] text-amber-300 ms-1">
                    (🔒${pledgedOffshore.toLocaleString('en-US')})
                  </span>
                )}
              </div>
            </div>
            <div className="bg-black/40 border border-white/[0.06] rounded-xl p-2.5">
              <div className="text-[10px] text-zinc-400">{isAr ? 'إجمالي الديون' : 'Total Debt'}</div>
              <div className={`font-mono font-black text-sm mt-0.5 ${totalAllDebt > 0 ? 'text-rose-300' : 'text-zinc-300'}`}>
                ${totalAllDebt.toLocaleString('en-US')}
              </div>
            </div>
            <div className="bg-black/40 border border-white/[0.06] rounded-xl p-2.5">
              <div className="text-[10px] text-zinc-400">{isAr ? 'الشك المالي (Audit)' : 'Audit Suspicion'}</div>
              <div className="flex items-center gap-2 mt-0.5">
                <span
                  className={`font-mono font-black text-sm ${
                    state.suspicion >= 60
                      ? 'text-purple-300'
                      : state.suspicion >= 35
                      ? 'text-amber-300'
                      : 'text-emerald-300'
                  }`}
                >
                  {Math.round(state.suspicion)}%
                </span>
                <div className="flex-1 h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      state.suspicion >= 60 ? 'bg-purple-500' : state.suspicion >= 35 ? 'bg-amber-400' : 'bg-emerald-500'
                    }`}
                    style={{ width: `${Math.min(100, Math.round(state.suspicion))}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {hasFinanceModifier && (
            <div
              className={`flex flex-wrap items-center gap-2 text-[11px] rounded-xl px-3 py-2 border ${
                isFinanceWarningOnly
                  ? 'bg-rose-950/35 border-rose-500/35 text-rose-200'
                  : 'bg-teal-950/35 border-teal-500/35 text-teal-200'
              }`}
            >
              <span className="font-bold">
                {isAr ? `امتيازات ${curCity?.nameAr}:` : `${curCity?.nameEn} Modifiers:`}
              </span>
              {hasShadowEvent && (
                <span className="font-mono text-[10px] bg-teal-500/20 px-1.5 py-0.5 rounded">
                  {isAr ? 'عفو مالي (+50% سقف غسيل)' : 'Shadow Amnesty (+50% Launder Cap)'}
                </span>
              )}
              {pharmaSynergy.pharmaTier > 0 && (
                <span className="font-mono text-[10px] bg-emerald-500/20 px-1.5 py-0.5 rounded">
                  {isAr
                    ? `تآزر فارما T${pharmaSynergy.pharmaTier} (+${Math.round(pharmaSynergy.launderCapBonusPct * 100)}% سقف غسيل)`
                    : `Pharma Synergy T${pharmaSynergy.pharmaTier} (+${Math.round(pharmaSynergy.launderCapBonusPct * 100)}% Cap)`}
                </span>
              )}
              {curTraits?.offshoreFeeDelta && (
                <span className="font-mono text-[10px] bg-sky-500/20 px-1.5 py-0.5 rounded">
                  {isAr ? `حوالة أوفشور ${offshoreWirePct}%` : `Offshore Wire ${offshoreWirePct}%`}
                </span>
              )}
              {curTraits?.launderSuspMult && curTraits.launderSuspMult > 1 && (
                <span className="font-mono text-[10px] bg-rose-500/20 px-1.5 py-0.5 rounded">
                  {isAr ? 'رقابة مالية مشددة (+20% شك)' : 'Strict Financial Watch (+20% Suspicion)'}
                </span>
              )}
            </div>
          )}

          {/* Sub-View Switcher (Preserves data-bank-subtabs & exact IDs for Academy/Tests) */}
          <div
            data-bank-subtabs="true"
            className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/[0.06]"
          >
            {subTabs.map((t) => {
              const active = bankView === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  data-bank-subtab={t.id}
                  onClick={() => onChangeBankView(t.id)}
                  className={`min-h-[34px] px-3 py-1 rounded-xl text-[11px] font-bold border cursor-pointer transition ${
                    active
                      ? 'bg-sky-500 text-zinc-950 border-sky-300 shadow-[0_0_16px_rgba(14,165,233,0.3)]'
                      : 'bg-zinc-900/90 text-zinc-300 border-white/[0.08] hover:border-zinc-600'
                  }`}
                >
                  {isAr ? t.labelAr : t.labelEn}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ================= ACCOUNTS & SWISS OFFSHORE VAULT ================= */}
      {showAccounts && (
        <div className="bg-zinc-950/90 border border-white/[0.08] rounded-2xl p-4 space-y-3 shadow-[0_8px_28px_rgba(0,0,0,0.4)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-sky-300/80">
                {isAr ? 'الحسابات المصرفية والأوفشور' : 'PRIVATE ACCOUNTS & SWISS VAULT'}
              </div>
              <div className="font-black text-sm text-zinc-100 mt-0.5">
                {isAr ? 'إدارة السيولة النظيفة والتحويلات السرية' : 'Clean Liquidity & Offshore Wire Hub'}
              </div>
            </div>
            <button
              type="button"
              disabled={isCrisis}
              onClick={() => onOpenTransfer('checking')}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-200 font-bold text-xs cursor-pointer disabled:opacity-35"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>{isAr ? 'تحويل بين الحسابات' : 'Wire Transfer'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* Clean Cash */}
            <div className="bg-zinc-900/80 border border-emerald-500/30 rounded-xl p-3.5 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-bold text-emerald-300 flex items-center gap-1.5">
                    <Wallet className="w-3.5 h-3.5" />
                    <span>{isAr ? 'الكاش النظيف' : 'Clean Cash'}</span>
                  </div>
                  <div className="font-mono font-black text-lg text-zinc-100 mt-1">
                    ${state.cleanCash.toLocaleString('en-US')}
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={isCrisis || state.cleanCash <= 0}
                onClick={() => onOpenTransfer('clean')}
                className="min-h-[38px] w-full rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-200 font-bold text-[11px] cursor-pointer disabled:opacity-30"
              >
                {isAr ? 'إيداع في الحساب الجاري' : 'Deposit to Checking'}
              </button>
            </div>

            {/* Checking */}
            <div className="bg-zinc-900/80 border border-sky-500/30 rounded-xl p-3.5 flex flex-col justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold text-sky-300 flex items-center gap-1.5">
                  <Landmark className="w-3.5 h-3.5" />
                  <span>{isAr ? 'الحساب الجاري (Checking)' : 'Checking Account'}</span>
                </div>
                <div className="font-mono font-black text-lg text-zinc-100 mt-1">
                  ${state.bank.checking.toLocaleString('en-US')}
                </div>
                <div className="text-[10px] text-zinc-400 mt-1">
                  {isAr
                    ? 'جسر التحويل للأوفشور (رسوم ' + offshoreWirePct + '%) وسداد القروض البنكية.'
                    : `Bridge for Offshore wires (${offshoreWirePct}% fee) & Bank Credit repayment.`}
                </div>
              </div>
              <button
                type="button"
                disabled={isCrisis || state.bank.checking <= 0}
                onClick={() => onOpenTransfer('checking')}
                className="min-h-[38px] w-full rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-sky-200 font-bold text-[11px] cursor-pointer disabled:opacity-30"
              >
                {isAr ? 'تحويل / سحب / أوفشور' : 'Transfer / Withdraw / Wire'}
              </button>
            </div>

            {/* Swiss Offshore Vault */}
            <div
              data-tour="bank-offshore-card"
              className="bg-zinc-950 border border-teal-500/35 rounded-xl p-3.5 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[11px] font-bold text-teal-300 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>{isAr ? 'خزنة الأوفشور السويسرية' : 'Swiss Offshore Vault'}</span>
                  </div>
                  <span className="font-mono text-[10px] text-teal-300/80">
                    {offshoreWirePct}% → / {offshoreRepatPct}% ←
                  </span>
                </div>

                {state.bank.offshoreUnlocked ? (
                  <>
                    <div className="font-mono font-black text-lg text-teal-200 mt-1">
                      ${state.bank.offshore.toLocaleString('en-US')}
                    </div>
                    <div className="text-[10px] text-zinc-400 space-y-0.5 mt-1 font-mono">
                      <div>
                        {isAr
                          ? `سقف الاسترداد الآمن اليوم: $${safeRepatLeft.toLocaleString('en-US')} / $${safeRepatCap.toLocaleString('en-US')}`
                          : `Safe Repat Cap Today: $${safeRepatLeft.toLocaleString('en-US')} / $${safeRepatCap.toLocaleString('en-US')}`}
                      </div>
                      {pledgedOffshore > 0 && (
                        <div className="text-amber-300 flex items-center gap-1">
                          <Lock className="w-3 h-3 shrink-0" />
                          <span>
                            {isAr
                              ? `مرهون للومبارد: $${pledgedOffshore.toLocaleString('en-US')}`
                              : `Pledged (Lombard): $${pledgedOffshore.toLocaleString('en-US')}`}
                          </span>
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="text-[11px] text-zinc-400 mt-1.5 leading-relaxed">
                    {isAr
                      ? 'محصّن 100% ضد التفتيش والمحكمة الفيدرالية، ويفتح ائتمان لومبارد السويسري (70% LTV). يُفتح من Clean/Checking.'
                      : '100% FBI-proof backup & unlocks Swiss Lombard Credit (70% LTV). Paid from Clean/Checking.'}
                  </div>
                )}
              </div>

              {state.bank.offshoreUnlocked ? (
                <button
                  type="button"
                  disabled={isCrisis || unpledgedOffshore <= 0}
                  onClick={() => onOpenTransfer('offshore')}
                  className="min-h-[38px] w-full rounded-lg bg-teal-500/15 hover:bg-teal-500/25 border border-teal-500/40 text-teal-200 font-bold text-[11px] cursor-pointer disabled:opacity-30"
                >
                  {isAr ? 'استرداد إلى الجاري' : 'Repatriate to Checking'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isCrisis || bankInvestable < OFFSHORE_UNLOCK_COST}
                  onClick={onUnlockOffshore}
                  className="min-h-[38px] w-full rounded-lg bg-teal-600 hover:bg-teal-500 disabled:opacity-35 text-zinc-950 font-black text-[11px] cursor-pointer"
                >
                  {isAr
                    ? `فتح الأوفشور ($${OFFSHORE_UNLOCK_COST.toLocaleString('en-US')} Clean/Checking)`
                    : `Unlock Offshore ($${OFFSHORE_UNLOCK_COST.toLocaleString('en-US')} Clean/Checking)`}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

import React, { useEffect, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowLeftRight,
  Building2,
  Landmark,
  Lock,
  ShieldCheck,
  Truck,
  Wallet,
  Zap,
} from 'lucide-react';
import {
  BANK_CONSTANTS,
  CARGO_UPGRADES,
  FRONT_UPGRADES,
  RUNNER_RANKS,
  getMaxRunners,
} from '../data/upgrades';
import { getIndustrialSynergies } from '../data/assets';
import { DIFFICULTY_CONFIGS } from '../data/difficulty';
import {
  BorrowerTierId,
  DefaultLoanAction,
  FrontOperatingMode,
  GameState,
  Lang,
  LendingAccountId,
  LendingFundingSource,
} from '../engine/types';
import {
  BANK_CREDIT_CONFIG,
  BORROWER_TIERS,
  FRONT_MODE_SPECS,
  PLAYER_LENDING_CONFIG,
  getBankCreditPreview,
  getFrontModeModifiers,
  getPlayerLendingPreview,
  getTotalBankCreditOwed,
} from '../engine/bankingOverhaul';
import { getAvailableEnforcers } from '../engine/assets';
import { computeLocalCombatUnits } from '../engine/localForce';
import { getLoanSharkStatus } from '../engine/loanShark';
import { STREET_ACTION_CONSTANTS } from '../engine/streetActions';
import { isLayingLow } from '../engine/heatOps';
import { CITY_MAP } from '../data/cities';
import {
  getActiveCityEvent,
  getEffectiveCityOffshoreFeeRate,
  getEffectiveDailyLaunderCap,
  getEffectiveOffshoreRepatriationRate,
} from '../engine/worldEvents';
import { getCargoDowngradeStatus, getFrontDowngradeStatus } from '../engine/turnProcessor';
import { subscribeNestedBack } from '../utils/nativeBridge';
import { BankAccountId, BankTransferModal } from './BankTransferModal';

interface Props {
  state: GameState;
  lang: Lang;
  onLaunder: (amount: number) => void;
  onUpgradeFront: () => void;
  onDowngradeFront: () => void;
  onUpgradeCargo: () => void;
  onDowngradeCargo: () => void;
  onDepositChecking: (amount: number) => void;
  onWithdrawChecking: (amount: number) => void;
  onSetFrontMode?: (mode: FrontOperatingMode) => void;
  onTakeBankCredit?: (amount: number, termDays: number) => void;
  onRepayBankCredit?: (id: string, amount: number) => void;
  onRepayBankLien?: (amount: number) => void;
  onIssuePlayerLoan?: (
    tier: BorrowerTierId,
    amount: number,
    termDays: number,
    interestPct: number,
    opts?: { repaymentDest?: LendingAccountId; fundingSource?: LendingFundingSource }
  ) => void;
  onResolveDefaultedLoan?: (id: string, action: DefaultLoanAction) => void;
  onUnlockOffshore: () => void;
  onDepositOffshore: (amount: number) => void;
  onWithdrawOffshore: (amount: number) => void;
  onEmergencyLoan: () => void;
  onStreetHustle: () => void;
  navIntent?: { seq: number; subView?: string; focusEntityId?: string };
}

const OFFSHORE_UNLOCK_COST = BANK_CONSTANTS.offshoreUnlockCost;

export const BankFrontTab: React.FC<Props> = React.memo(({
  state,
  lang,
  onLaunder,
  onUpgradeFront,
  onDowngradeFront,
  onUpgradeCargo,
  onDowngradeCargo,
  onDepositChecking,
  onWithdrawChecking,
  onSetFrontMode,
  onTakeBankCredit,
  onRepayBankCredit,
  onRepayBankLien,
  onIssuePlayerLoan,
  onResolveDefaultedLoan,
  onUnlockOffshore,
  onDepositOffshore,
  onWithdrawOffshore,
  onEmergencyLoan,
  onStreetHustle,
  navIntent,
}) => {
  const isAr = lang === 'ar';
  type BankSubView = 'all' | 'front_cargo' | 'accounts' | 'credit_lending';
  const [bankView, setBankView] = useState<BankSubView>('all');

  useEffect(() => {
    if (!navIntent) return;
    if (
      navIntent.subView === 'all' ||
      navIntent.subView === 'front_cargo' ||
      navIntent.subView === 'accounts' ||
      navIntent.subView === 'credit_lending'
    ) {
      const target = navIntent.subView;
      const t = window.setTimeout(() => setBankView(target), 0);
      return () => window.clearTimeout(t);
    }
    if (navIntent.focusEntityId) {
      const t = window.setTimeout(() => setBankView('all'), 0);
      return () => window.clearTimeout(t);
    }
  }, [navIntent]);

  const showFrontCargo = bankView === 'all' || bankView === 'front_cargo';
  const showAccounts = bankView === 'all' || bankView === 'accounts';
  const showCreditLending = bankView === 'all' || bankView === 'credit_lending';
  const [launderInput, setLaunderInput] = useState<string>('5000');
  const [creditAmtInput, setCreditAmtInput] = useState<string>('10000');
  const [creditTermInput, setCreditTermInput] = useState<string>('15');
  const [repayCreditMap, setRepayCreditMap] = useState<Record<string, string>>({});
  const [lendTier, setLendTier] = useState<BorrowerTierId>('merchant');
  const [lendAmtInput, setLendAmtInput] = useState<string>('1000');
  const [lendTermInput, setLendTermInput] = useState<string>('7');
  const [lendRateInput, setLendRateInput] = useState<string>('5');
  const [lendFundingSource, setLendFundingSource] = useState<LendingFundingSource>('local');
  const [lendRepaymentDest, setLendRepaymentDest] = useState<LendingAccountId>('dirty');

  // Clean Transfer Modal Trigger (Zero cluttered inline buttons!)
  const [transferModalFrom, setTransferModalFrom] = useState<BankAccountId | null>(null);
  const [confirmKey, setConfirmKey] = useState<string | null>(null);

  useEffect(() => {
    if (!confirmKey) return;
    const t = setTimeout(() => setConfirmKey(null), 4000);
    return () => clearTimeout(t);
  }, [confirmKey]);

  useEffect(() => {
    if (transferModalFrom === null) return;
    return subscribeNestedBack(() => setTransferModalFrom(null));
  }, [transferModalFrom]);

  const frontDown = getFrontDowngradeStatus(state);
  const cargoDown = getCargoDowngradeStatus(state);

  const front = FRONT_UPGRADES[state.frontLevel];
  const nextFront = FRONT_UPGRADES[state.frontLevel + 1];
  const cargo = CARGO_UPGRADES[state.cargoLevel];
  const nextCargo = CARGO_UPGRADES[state.cargoLevel + 1];
  const diff = DIFFICULTY_CONFIGS[state.difficulty || 'medium'];

  const isCrisis =
    state.gameOver ||
    Boolean(state.activeRaid) ||
    Boolean(state.activeTrial) ||
    Boolean(state.activeMafiaAmbush) ||
    Boolean(state.spectatorMode) ||
    Boolean(state.council?.electionPending);
  const totalAllFunds = state.dirtyCash + state.cleanCash + state.bank.checking;
  const bankInvestable = state.cleanCash + state.bank.checking;
  const frontModeSpec = getFrontModeModifiers(state);
  const effectivePassiveIncome = Math.round(front.passiveIncome * frontModeSpec.passiveIncomeMult);
  const effectiveDailyCap = getEffectiveDailyLaunderCap(state);
  const launderAmt = Math.max(0, Math.floor(Number(launderInput) || 0));
  const safeRemaining = Math.max(0, effectiveDailyCap - state.launderedToday);
  const safeMaxLaunder = Math.min(state.dirtyCash, safeRemaining);

  const creditAmt = Math.max(0, Math.floor(Number(creditAmtInput) || 0));
  const creditTerm = Math.max(0, Math.floor(Number(creditTermInput) || 0));
  const creditPrev = getBankCreditPreview(state, creditAmt, creditTerm);
  const activeCreditLoans = state.bank.creditLoans || [];
  const bankLienAmount = state.bank.bankLienAmount ?? 0;
  const totalBankCreditOwed = getTotalBankCreditOwed(state);

  const lendAmt = Math.max(0, Math.floor(Number(lendAmtInput) || 0));
  const lendTerm = Math.max(0, Math.floor(Number(lendTermInput) || 0));
  const lendRate = Math.max(0, Math.round(Number(lendRateInput) || 0));
  const lendPrev = getPlayerLendingPreview(state, lendTier, lendAmt, lendTerm, lendRate, {
    repaymentDest: lendRepaymentDest,
    fundingSource: lendFundingSource,
  });
  const activeLendingContracts = state.bank.lendingContracts || [];

  const offshoreWirePct = Math.round(getEffectiveCityOffshoreFeeRate(state) * 100);
  const offshoreRepatPct = Math.round(getEffectiveOffshoreRepatriationRate(state) * 100);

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

  const loanStatus = getLoanSharkStatus(state);
  const hasStashStock = Object.values(state.stashHouses || {}).some((h) =>
    Object.values(h?.items || {}).some((it) => it && it.qty > 0)
  );
  const canStreetHustle =
    !isCrisis &&
    !isLayingLow(state) &&
    diff.allowStreetHustle &&
    !state.hustledToday &&
    state.dirtyCash + state.cleanCash + (state.bank.checking || 0) + (state.bank.offshore || 0) < 500 &&
    Object.keys(state.inventory).length === 0 &&
    (state.assets?.length ?? 0) === 0 &&
    !hasStashStock;

  const totalBankingAssets =
    state.cleanCash +
    state.bank.checking +
    state.bank.offshore +
    state.bank.cds.reduce((s, c) => s + c.principal, 0) +
    state.bank.bonds.reduce((s, b) => s + b.principal, 0);

  return (
    <div className="space-y-4 text-xs">
      {/* ================= LUXURY NOIR SHADOW TREASURY HERO ================= */}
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
                  {isAr ? 'الخزينة السرية والغسيل واللوجستيات' : 'SHADOW TREASURY // BANK & FRONT'}
                </div>
                <div className="flex flex-wrap items-center gap-2 mt-0.5">
                  <h2 className="font-black text-base text-zinc-100">
                    {isAr ? front.nameAr : front.nameEn}
                  </h2>
                  <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/35 text-emerald-300">
                    Front Lv.{state.frontLevel + 1}/{FRONT_UPGRADES.length}
                  </span>
                  <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/35 text-amber-300">
                    Cargo Lv.{state.cargoLevel + 1}/{CARGO_UPGRADES.length}
                  </span>
                </div>
              </div>
            </div>

            <span className="font-mono text-[10px] px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] text-zinc-300">
              {isAr
                ? `أوفشور: إيداع ${offshoreWirePct}% • سحب ${offshoreRepatPct}%`
                : `Offshore: In ${offshoreWirePct}% • Out ${offshoreRepatPct}%`}
            </span>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 font-mono">
            <div className="bg-zinc-900/75 border border-white/[0.06] rounded-xl p-2.5">
              <div className="text-[10px] text-zinc-400 font-sans">
                {isAr ? 'سقف الغسيل الآمن اليوم' : 'Safe Launder Left'}
              </div>
              <div className="text-sm font-black text-emerald-400 mt-0.5">
                ${safeRemaining.toLocaleString('en-US')}
              </div>
              <div className="text-[10px] text-zinc-500">
                / ${effectiveDailyCap.toLocaleString('en-US')}
              </div>
            </div>

            <div className="bg-zinc-900/75 border border-white/[0.06] rounded-xl p-2.5">
              <div className="text-[10px] text-zinc-400 font-sans">
                {isAr ? 'إجمالي الأصول النظيفة' : 'Clean & Bank Equity'}
              </div>
              <div className="text-sm font-black text-sky-300 mt-0.5">
                ${totalBankingAssets.toLocaleString('en-US')}
              </div>
            </div>

            <div className="bg-zinc-900/75 border border-white/[0.06] rounded-xl p-2.5">
              <div className="text-[10px] text-zinc-400 font-sans">
                {isAr ? 'خزنة الأوفشور' : 'Offshore Vault'}
              </div>
              <div className="text-sm font-black text-teal-300 mt-0.5">
                {state.bank.offshoreUnlocked
                  ? `$${state.bank.offshore.toLocaleString('en-US')}`
                  : isAr
                  ? 'مغلق'
                  : 'LOCKED'}
              </div>
            </div>

            <div className="bg-zinc-900/75 border border-white/[0.06] rounded-xl p-2.5">
              <div className="text-[10px] text-zinc-400 font-sans">
                {isAr ? 'مؤشر التدقيق المالي' : 'Audit Suspicion'}
              </div>
              {(() => {
                const auditMin = diff.auditThreshold;
                const severeAudit = Math.min(95, auditMin + 20);
                return (
                  <div
                    className={`text-sm font-black mt-0.5 ${
                      state.suspicion >= severeAudit
                        ? 'text-rose-400 animate-pulse'
                        : state.suspicion >= auditMin
                        ? 'text-rose-400'
                        : state.suspicion >= Math.max(25, auditMin - 20)
                        ? 'text-purple-300'
                        : 'text-emerald-400'
                    }`}
                  >
                    {Math.round(state.suspicion)}%
                    {state.suspicion >= auditMin && (
                      <span className="ms-1 text-[10px] font-mono text-rose-300">
                        ({state.suspicion >= severeAudit ? '45%/d' : '25%/d'})
                      </span>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>

          {hasFinanceModifier && curCity && (
            <div
              className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[11px] ${
                isFinanceWarningOnly
                  ? 'bg-amber-950/40 border-amber-500/45 text-amber-200'
                  : 'bg-teal-950/35 border-teal-500/40 text-teal-100'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Landmark className="w-3.5 h-3.5 shrink-0" />
                <span className="font-bold">
                  {isAr
                    ? `ميزة ${curCity.nameAr} المالية:`
                    : `${curCity.nameEn} Finance Modifier:`}
                </span>
                <span className="opacity-95">
                  {[
                    curTraits?.badgeAr && curTraits?.badgeEn
                      ? isAr
                        ? curTraits.badgeAr
                        : curTraits.badgeEn
                      : null,
                    hasShadowEvent
                      ? isAr
                        ? 'نافذة تمويل ظل (-2% أوفشور • +30% سقف غسيل)'
                        : 'Shadow Finance Window (-2% Offshore • +30% Launder Cap)'
                      : null,
                    pharmaSynergy.pharmaTier > 0
                      ? isAr
                        ? `تآزر الفارما T${pharmaSynergy.pharmaTier} (+${Math.round(pharmaSynergy.launderCapBonusPct * 100)}% سقف غسيل)`
                        : `Pharma Synergy T${pharmaSynergy.pharmaTier} (+${Math.round(pharmaSynergy.launderCapBonusPct * 100)}% Launder Cap)`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' • ')}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* v4.4.0 Clean 4-Way Shadow Treasury Sub-View Bar (default 'all' keeps full overview & instant section focus) */}
        <div
          data-bank-subtabs="true"
          className="grid grid-cols-2 sm:grid-cols-4 border-t border-white/[0.07] bg-zinc-900/65"
        >
          {(
            [
              { id: 'all', ar: 'الكل (شامل)', en: 'All Overview' },
              { id: 'front_cargo', ar: 'الواجهة والشحن', en: 'Front & Cargo' },
              { id: 'accounts', ar: 'الحسابات والأوفشور', en: 'Accounts' },
              { id: 'credit_lending', ar: 'الائتمان والإقراض', en: 'Credit & Loans' },
            ] as const
          ).map((t) => {
            const active = bankView === t.id;
            return (
              <button
                key={t.id}
                type="button"
                data-bank-subtab={t.id}
                onClick={() => setBankView(t.id)}
                className={`min-h-[38px] px-2 py-2 text-[11px] font-bold border-b-2 cursor-pointer transition ${
                  active
                    ? 'bg-zinc-900 text-amber-300 border-amber-400'
                    : 'text-zinc-400 border-transparent hover:text-zinc-200 hover:bg-zinc-900/40'
                }`}
              >
                {isAr ? t.ar : t.en}
              </button>
            );
          })}
        </div>
      </div>

      {/* Top Row: Front & Cargo Upgrades */}
      {showFrontCargo && (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Money Laundering & Legal Front */}
        <div data-tour="bank-front-card" data-alert-focus="bank-front-launder" className="bg-zinc-950/90 border border-white/[0.08] rounded-2xl p-4 space-y-3 shadow-[0_8px_28px_rgba(0,0,0,0.4)]">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-emerald-400 flex items-center gap-1.5">
              <Building2 className="w-4 h-4" />
              {isAr ? 'غسيل الأموال والواجهة الشرعية' : 'Money Laundering & Front'}
            </h3>
            <span className="font-mono text-zinc-400">
              Lv.{state.frontLevel + 1}/{FRONT_UPGRADES.length}
            </span>
          </div>

          <div className="bg-zinc-950 border border-zinc-800 rounded-lg p-3 space-y-1">
            <div className="font-bold text-zinc-100">
              {isAr ? front.nameAr : front.nameEn}
            </div>
            <div className="text-[11px] font-mono text-zinc-400 flex flex-wrap gap-x-3 gap-y-1">
              <span>
                {isAr ? 'السقف الآمن:' : 'Safe Cap:'} $
                {state.launderedToday.toLocaleString('en-US')} / $
                {effectiveDailyCap.toLocaleString('en-US')}
              </span>
              <span>
                {isAr ? 'العمولة:' : 'Fee:'} {Math.round(front.feeRate * 100)}%
              </span>
              {effectivePassiveIncome > 0 && (
                <span className="text-emerald-400">
                  {isAr ? 'دخل نظيف:' : 'Clean Income:'} +$
                  {effectivePassiveIncome.toLocaleString('en-US')}/d
                </span>
              )}
              {front.dailyUpkeep > 0 && (
                <span className="text-amber-300">
                  {isAr ? 'تشغيل:' : 'Upkeep:'} ${Math.round(front.dailyUpkeep * diff.upkeepMult).toLocaleString('en-US')}/d
                  {diff.upkeepMult !== 1 && (
                    <span className="text-zinc-500">
                      {' '}({isAr ? `أساسي $${front.dailyUpkeep.toLocaleString('en-US')}` : `base $${front.dailyUpkeep.toLocaleString('en-US')}`})
                    </span>
                  )}
                </span>
              )}
            </div>
          </div>

          {/* Legal Front 2.0 Operating Posture Selector */}
          {onSetFrontMode && (
            <div
              data-front-mode-bar="true"
              className="bg-zinc-900/75 border border-white/[0.06] rounded-xl p-2 space-y-1.5"
            >
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-bold text-zinc-300">
                  {isAr ? 'سياسة تشغيل الواجهة الشرعية' : 'Legal Front Operating Mode'}
                </span>
                <span className="text-zinc-400 truncate">
                  {isAr ? frontModeSpec.descAr : frontModeSpec.descEn}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['legit', 'balanced', 'skim'] as FrontOperatingMode[]).map((m) => {
                  const spec = FRONT_MODE_SPECS[m];
                  const active = (state.frontMode || 'balanced') === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      disabled={isCrisis}
                      onClick={() => onSetFrontMode(m)}
                      className={`min-h-[34px] px-2 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition disabled:opacity-35 ${
                        active
                          ? m === 'skim'
                            ? 'bg-amber-600/30 border-amber-400 text-amber-100'
                            : m === 'legit'
                            ? 'bg-sky-600/30 border-sky-400 text-sky-100'
                            : 'bg-emerald-600/30 border-emerald-400 text-emerald-100'
                          : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {isAr ? spec.nameAr : spec.nameEn}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="number"
              aria-label={isAr ? 'مبلغ الغسيل' : 'Laundering amount'}
              inputMode="numeric"
              min={0}
              value={launderInput}
              onChange={(e) => setLaunderInput(e.target.value)}
              className="flex-1 min-w-[110px] min-h-[42px] md:min-h-0 bg-zinc-950 border border-zinc-700 rounded-lg px-2.5 py-1.5 font-mono text-base md:text-xs text-zinc-100"
            />
            <button
              type="button"
              disabled={isCrisis || launderAmt <= 0 || launderAmt > state.dirtyCash}
              onClick={() => onLaunder(launderAmt)}
              className="min-h-[44px] md:min-h-[36px] bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] disabled:opacity-30 text-zinc-950 px-4 py-1.5 rounded-xl font-black cursor-pointer transition"
            >
              {isAr ? 'غسيل' : 'Launder'}
            </button>
            <button
              type="button"
              disabled={isCrisis || safeMaxLaunder <= 0}
              title={
                isAr
                  ? 'يغسل الحد الآمن المتبقي فورًا (0% شك مالي)'
                  : 'Instantly launders remaining safe allowance (0% Suspicion)'
              }
              onClick={() => onLaunder(safeMaxLaunder)}
              className="min-h-[42px] md:min-h-0 bg-emerald-600/20 hover:bg-emerald-600/40 disabled:opacity-30 text-emerald-300 border border-emerald-500/40 px-3 py-1.5 rounded-lg font-bold cursor-pointer"
            >
              {isAr ? 'الحد الآمن (فوري)' : 'Safe Max'}
            </button>
          </div>
          {launderAmt > safeRemaining && launderAmt <= state.dirtyCash && (() => {
            const prevTot = Math.max(0, state.launderedToday || 0);
            const nextTot = prevTot + launderAmt;
            const citySuspMult = CITY_MAP[state.cityId]?.traits?.launderSuspMult ?? 1.0;
            const computeCumSusp = (total: number) => {
              if (total <= effectiveDailyCap) return 0;
              const ratio = (total - effectiveDailyCap) / Math.max(1, effectiveDailyCap);
              return (
                (STREET_ACTION_CONSTANTS.launderExcessBaseSusp +
                  ratio * STREET_ACTION_CONSTANTS.launderExcessSlopeSusp) *
                citySuspMult *
                diff.suspicionMult
              );
            };
            const estSuspAdd = Math.max(1, Math.round(computeCumSusp(nextTot) - computeCumSusp(prevTot)));
            return (
              <div
                data-bank-excess-launder-warn="true"
                className="rounded-lg bg-amber-950/45 border border-amber-500/45 px-2.5 py-1.5 text-[10.5px] font-mono text-amber-200"
              >
                {isAr
                  ? `تحذير تجاوز السقف الآمن: هذه العملية سترفع الشك المالي بنحو +${estSuspAdd}% فورًا!`
                  : `Over Safe Cap Warning: This wash will add ~+${estSuspAdd}% Audit Suspicion immediately!`}
              </div>
            );
          })()}

          {/* v4.4.0 Live Safe Launder & Audit Suspicion Telemetry */}
          <div
            data-bank-safe-launder-status="true"
            className={`rounded-lg px-2.5 py-1.5 text-[10.5px] font-mono border flex flex-wrap items-center justify-between gap-1.5 ${
              state.suspicion >= diff.auditThreshold - 10
                ? 'bg-rose-950/45 border-rose-500/45 text-rose-200'
                : (state.frontMode || 'balanced') === 'skim'
                ? 'bg-amber-950/35 border-amber-500/35 text-amber-200'
                : 'bg-zinc-900/70 border-white/[0.06] text-zinc-300'
            }`}
          >
            <span>
              {isAr
                ? `متبقي غسيل آمن اليوم: $${safeRemaining.toLocaleString('en-US')}`
                : `Safe Left Today: $${safeRemaining.toLocaleString('en-US')}`}
            </span>
            <span>
              {isAr
                ? `الشك المالي: ${Math.round(state.suspicion)}% / عتبة التفتيش ${diff.auditThreshold}%`
                : `Suspicion: ${Math.round(state.suspicion)}% / Audit ${diff.auditThreshold}%`}
            </span>
          </div>

          {nextFront ? (
            <button
              type="button"
              data-tour="bank-upgrade-front"
              disabled={isCrisis || totalAllFunds < nextFront.cost}
              onClick={onUpgradeFront}
              className="w-full min-h-[44px] md:min-h-0 bg-zinc-800 hover:bg-zinc-700 disabled:opacity-35 border border-zinc-700 text-zinc-100 py-2 rounded-xl md:rounded-lg font-bold cursor-pointer flex items-center justify-between gap-2 px-3"
            >
              <span>
                {isAr
                  ? `ترقية إلى: ${nextFront.nameAr}`
                  : `Upgrade: ${nextFront.nameEn}`}
              </span>
              <span className="font-mono text-emerald-400">
                ${nextFront.cost.toLocaleString('en-US')}
              </span>
            </button>
          ) : (
            <div className="text-center text-emerald-400 font-bold py-1">
              {isAr ? 'أقصى مستوى واجهة شرعية' : 'Max Legal Front Reached'}
            </div>
          )}

          {state.frontLevel > 0 && (
            <div className="space-y-1">
              <button
                type="button"
                disabled={!frontDown.eligible}
                title={isAr ? frontDown.reasonAr : frontDown.reasonEn}
                onClick={() => {
                  if (confirmKey === 'down_front') {
                    setConfirmKey(null);
                    onDowngradeFront();
                  } else {
                    setConfirmKey('down_front');
                  }
                }}
                className={`w-full min-h-[38px] md:min-h-0 flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl md:rounded-lg border font-bold cursor-pointer transition disabled:opacity-35 disabled:cursor-not-allowed ${
                  confirmKey === 'down_front'
                    ? 'bg-amber-500 text-zinc-950 border-amber-400'
                    : 'bg-zinc-950 hover:bg-rose-950/40 text-zinc-300 hover:text-rose-200 border-zinc-800 hover:border-rose-500/40'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <ArrowDownCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {confirmKey === 'down_front'
                      ? isAr
                        ? `تأكيد بيع الواجهة إلى Lv.${frontDown.targetLevel + 1}؟`
                        : `Confirm Downgrade to Lv.${frontDown.targetLevel + 1}?`
                      : isAr
                      ? `بيع/تخفيض إلى Lv.${frontDown.targetLevel + 1} (55% نضيف)`
                      : `Downgrade to Lv.${frontDown.targetLevel + 1} (55% Clean)`}
                  </span>
                </span>
                <span className="font-mono text-emerald-400 shrink-0">
                  +${frontDown.refund.toLocaleString('en-US')}
                </span>
              </button>
              {!frontDown.eligible && frontDown.reasonEn && (
                <div className="text-[10px] text-amber-400/90 px-0.5 leading-snug">
                  {isAr ? frontDown.reasonAr : frontDown.reasonEn}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Logistics & Cargo Fleet */}
        <div className="bg-zinc-950/90 border border-white/[0.08] rounded-2xl p-4 space-y-3 shadow-[0_8px_28px_rgba(0,0,0,0.4)]">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-amber-400 flex items-center gap-1.5">
              <Truck className="w-4 h-4" />
              {isAr ? 'اللوجستيات وأسطول الشحن' : 'Logistics & Cargo Fleet'}
            </h3>
            <span className="font-mono text-zinc-400">
              Lv.{state.cargoLevel + 1}/{CARGO_UPGRADES.length}
            </span>
          </div>

          <div className="bg-zinc-950 border border-zinc-800 rounded-lg p-3 space-y-1">
            <div className="font-bold text-zinc-100">
              {isAr ? cargo.nameAr : cargo.nameEn}
            </div>
            <div className="text-[11px] font-mono text-zinc-400 flex flex-wrap gap-x-3 gap-y-1">
              <span>
                {isAr ? 'السعة:' : 'Cap:'} {cargo.capacity}w
              </span>
              <span>
                {isAr ? 'الجمارك:' : 'Customs:'} -
                {Math.round(cargo.customsReduction * 100)}%
              </span>
              <span>
                {isAr ? 'تشغيل:' : 'Upkeep:'} ${Math.round(cargo.dailyUpkeep * diff.upkeepMult).toLocaleString('en-US')}/d
              </span>
              <span className="text-sky-300">
                {isAr
                  ? `سقف الديلرز: ${getMaxRunners(state.cargoLevel)}`
                  : `Dealers Cap: ${getMaxRunners(state.cargoLevel)}`}
              </span>
              <span className={cargo.allowsHeavyWeaponTransit ? 'text-emerald-300' : 'text-zinc-500'}>
                {cargo.allowsHeavyWeaponTransit
                  ? isAr
                    ? 'سلاح ثقيل دولي: مفعّل'
                    : 'Heavy Transit: ON'
                  : isAr
                  ? 'سلاح ثقيل دولي: Lv.4/6+'
                  : 'Heavy Transit: Lv.4/6+'}
              </span>
            </div>
            {nextCargo && (() => {
              const nextRunnerRank = RUNNER_RANKS.find((r) => r.minCargoLevel === nextCargo.level);
              const unlocksHeavy = !cargo.allowsHeavyWeaponTransit && nextCargo.allowsHeavyWeaponTransit;
              return (
                <div
                  data-cargo-next-synergy="true"
                  className="pt-1 text-[10px] font-mono text-amber-300/90 border-t border-zinc-800/80"
                >
                  {isAr
                    ? `الترقية القادمة: +6 ديلرز (سقف ${getMaxRunners(nextCargo.level)})${
                        nextRunnerRank ? ` • تفتح رتبة ${nextRunnerRank.nameAr}` : ''
                      }${unlocksHeavy ? ' • تفتح نقل السلاح الثقيل دوليًا' : ''}`
                    : `Next Tier: +6 Dealers (Cap ${getMaxRunners(nextCargo.level)})${
                        nextRunnerRank ? ` • Unlocks ${nextRunnerRank.nameEn}` : ''
                      }${unlocksHeavy ? ' • Unlocks Intl Heavy Weapons' : ''}`}
                </div>
              );
            })()}
          </div>

          {nextCargo ? (
            <button
              type="button"
              disabled={isCrisis || totalAllFunds < nextCargo.cost}
              onClick={onUpgradeCargo}
              className="w-full min-h-[44px] md:min-h-0 bg-zinc-800 hover:bg-zinc-700 disabled:opacity-35 border border-zinc-700 text-zinc-100 py-2 rounded-xl md:rounded-lg font-bold cursor-pointer flex items-center justify-between gap-2 px-3"
            >
              <span>
                {isAr
                  ? `ترقية إلى: ${nextCargo.nameAr} (${nextCargo.capacity}w)`
                  : `Upgrade: ${nextCargo.nameEn} (${nextCargo.capacity}w)`}
              </span>
              <span className="font-mono text-amber-300">
                ${nextCargo.cost.toLocaleString('en-US')}
              </span>
            </button>
          ) : (
            <div className="text-center text-amber-400 font-bold py-1">
              {isAr ? 'أقصى مستوى شحن' : 'Max Cargo Fleet Reached'}
            </div>
          )}

          {state.cargoLevel > 0 && (
            <div className="space-y-1">
              <button
                type="button"
                disabled={!cargoDown.eligible}
                title={isAr ? cargoDown.reasonAr : cargoDown.reasonEn}
                onClick={() => {
                  if (confirmKey === 'down_cargo') {
                    setConfirmKey(null);
                    onDowngradeCargo();
                  } else {
                    setConfirmKey('down_cargo');
                  }
                }}
                className={`w-full min-h-[38px] md:min-h-0 flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl md:rounded-lg border font-bold cursor-pointer transition disabled:opacity-35 disabled:cursor-not-allowed ${
                  confirmKey === 'down_cargo'
                    ? 'bg-amber-500 text-zinc-950 border-amber-400'
                    : 'bg-zinc-950 hover:bg-rose-950/40 text-zinc-300 hover:text-rose-200 border-zinc-800 hover:border-rose-500/40'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <ArrowDownCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {confirmKey === 'down_cargo'
                      ? isAr
                        ? `تأكيد بيع الأسطول إلى Lv.${cargoDown.targetLevel + 1}؟`
                        : `Confirm Downgrade to Lv.${cargoDown.targetLevel + 1}?`
                      : isAr
                      ? `بيع/تخفيض إلى Lv.${cargoDown.targetLevel + 1} (55%)`
                      : `Downgrade to Lv.${cargoDown.targetLevel + 1} (55%)`}
                  </span>
                </span>
                <span className="font-mono text-emerald-400 shrink-0">
                  +${cargoDown.refund.toLocaleString('en-US')}
                </span>
              </button>
              {!cargoDown.eligible && cargoDown.reasonEn && (
                <div className="text-[10px] text-amber-400/90 px-0.5 leading-snug">
                  {isAr ? cargoDown.reasonAr : cargoDown.reasonEn}
                </div>
              )}
            </div>
          )}

          {/* Emergency Liquidity Section (Governed Loan Shark + Street Hustle) */}
          <div data-alert-focus="bank-emergency-loan" className="pt-2 border-t border-zinc-800 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
              <span className="text-zinc-400 font-semibold flex items-center gap-1">
                <Zap className="w-3.5 h-3.5 text-rose-400" />
                {isAr ? 'سيولة الطوارئ' : 'Emergency Liquidity'}
              </span>
              {loanStatus.allowed && (
                <span className="font-mono text-[10px] text-zinc-400">
                  {isAr ? 'سقف الدين:' : 'Cap:'} ${state.debt.toLocaleString('en-US')}/$
                  {loanStatus.maxDebt.toLocaleString('en-US')} • +
                  {Math.round(loanStatus.feeRate * 100)}%
                </span>
              )}
            </div>

            {loanStatus.collectorActive && (
              <div
                className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-[11px] font-mono border ${
                  loanStatus.collectorDaysLeft <= 3
                    ? 'bg-rose-950/60 border-rose-500/60 text-rose-200'
                    : 'bg-amber-950/35 border-amber-500/40 text-amber-200'
                }`}
              >
                <span>
                  {isAr
                    ? `مهلة محصّلي المرابي: باقي ${loanStatus.collectorDaysLeft} يوم`
                    : `Loan Shark Collectors due in ${loanStatus.collectorDaysLeft}d`}
                </span>
                <span className="text-[10px] opacity-80">
                  {isAr ? '(سدد $1K+ للتمديد)' : '(Pay $1K+ to extend)'}
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!loanStatus.eligible}
                onClick={onEmergencyLoan}
                title={isAr ? loanStatus.lockReasonAr : loanStatus.lockReasonEn}
                className="min-h-[42px] md:min-h-0 bg-rose-950/50 hover:bg-rose-900/60 disabled:opacity-30 border border-rose-500/40 text-rose-200 py-1.5 px-2 rounded-lg font-bold cursor-pointer"
              >
                {isAr
                  ? `قرض مرابي (+$${(loanStatus.loanAmount || 3000).toLocaleString('en-US')})`
                  : `Loan Shark (+$${(loanStatus.loanAmount || 3000).toLocaleString('en-US')})`}
              </button>
              <button
                type="button"
                disabled={!canStreetHustle}
                onClick={onStreetHustle}
                title={
                  isAr
                    ? 'متاحة فقط عندما يقل إجمالي سيولتك (الكاش + الجاري + الأوفشور) عن $500 بدون بضائع أو مصانع'
                    : 'Available only when total funds (Cash + Checking + Offshore) are under $500 with no cargo, stash stock, or facilities'
                }
                className="min-h-[42px] md:min-h-0 bg-amber-950/50 hover:bg-amber-900/60 disabled:opacity-30 border border-amber-500/40 text-amber-200 py-1.5 px-2 rounded-lg font-bold cursor-pointer"
              >
                {isAr ? 'شغلانة شارع (+$1,000)' : 'Street Hustle (+$1,000)'}
              </button>
            </div>

            {!loanStatus.eligible && loanStatus.lockReasonEn && (
              <div className="text-[10px] text-zinc-500 leading-snug">
                {isAr ? loanStatus.lockReasonAr : loanStatus.lockReasonEn}
              </div>
            )}
            {!diff.allowStreetHustle ? (
              <div className="text-[10px] text-zinc-500 leading-snug">
                {isAr
                  ? 'شغلانة الشارع: معطّلة في صعوبة Hard / Legendary.'
                  : 'Street Hustle: disabled on Hard & Legendary difficulties.'}
              </div>
            ) : !canStreetHustle && (
              <div className="text-[10px] text-zinc-500 leading-snug">
                {state.hustledToday
                  ? isAr
                    ? 'شغلانة الشارع: استُخدمت بالفعل اليوم (مرة واحدة يوميًا).'
                    : 'Street Hustle: already used today (once per day).'
                  : isAr
                  ? 'شغلانة الشارع: تتطلب أقل من $500 إجمالي سيولة (كاش + جاري + أوفشور) و0 بضائع/مصانع.'
                  : 'Street Hustle: requires under $500 total funds (Cash + Checking + Offshore) and zero cargo/facilities.'}
              </div>
            )}
          </div>
        </div>
      </div>
      )}

      {/* ================= PRIVATE BANKING ACCOUNTS (ULTRA-CLEAN + DEDICATED TRANSFER MODAL) ================= */}
      {showAccounts && (
      <div className="bg-zinc-950/90 border border-white/[0.08] rounded-2xl p-4 space-y-3 shadow-[0_8px_28px_rgba(0,0,0,0.4)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-sm text-sky-400 flex items-center gap-1.5">
              <Landmark className="w-4 h-4" />
              {isAr ? 'الحسابات المصرفية والأوفشور' : 'Private Banking & Offshore Accounts'}
            </h3>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              {isAr
                ? 'اضغط «تحويل» بجانب أي حساب لاختيار الوجهة ومعاينة العمولة (كاش نضيف ↔ جاري ↔ أوفشور).'
                : 'Tap Transfer on any account to choose destination & preview fees (Clean ↔ Checking ↔ Offshore).'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Account 1: Clean Cash */}
          <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3.5 flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 flex items-center justify-center shrink-0">
                  <Wallet className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-zinc-100">
                    {isAr ? 'الكاش النظيف' : 'Clean Cash'}
                  </div>
                  <div className="text-[10px] text-zinc-500">
                    {isAr ? 'إيداع للبنك 0%' : '0% bank deposit'}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-end justify-between gap-2 pt-1 border-t border-zinc-900">
              <div className="font-mono text-lg font-black text-emerald-400">
                ${state.cleanCash.toLocaleString('en-US')}
              </div>
              <button
                type="button"
                disabled={isCrisis || state.cleanCash <= 0}
                onClick={() => setTransferModalFrom('clean')}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 disabled:opacity-30 disabled:cursor-not-allowed text-emerald-300 border border-emerald-500/40 font-bold cursor-pointer shrink-0 transition"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                <span>{isAr ? 'تحويل' : 'Transfer'}</span>
              </button>
            </div>
          </div>

          {/* Account 2: Checking Account */}
          <div className="bg-zinc-950 border border-sky-500/30 rounded-xl p-3.5 flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-sky-500/15 border border-sky-500/35 text-sky-400 flex items-center justify-center shrink-0">
                  <Landmark className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-zinc-100">
                    {isAr ? 'الحساب الجاري' : 'Checking'}
                  </div>
                  <div className="text-[10px] text-zinc-500">
                    {isAr ? 'سحب 0% • بوابة الأوفشور' : '0% withdraw • Offshore hub'}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-end justify-between gap-2 pt-1 border-t border-zinc-900">
              <div className="font-mono text-lg font-black text-sky-300">
                ${state.bank.checking.toLocaleString('en-US')}
              </div>
              <button
                type="button"
                disabled={isCrisis || state.bank.checking <= 0}
                onClick={() => setTransferModalFrom('checking')}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-sky-600/20 hover:bg-sky-600/35 disabled:opacity-30 disabled:cursor-not-allowed text-sky-300 border border-sky-500/40 font-bold cursor-pointer shrink-0 transition"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                <span>{isAr ? 'تحويل' : 'Transfer'}</span>
              </button>
            </div>
          </div>

          {/* Account 3: Offshore Account */}
          <div data-tour="bank-offshore-card" className="bg-zinc-950 border border-teal-500/35 rounded-xl p-3.5 flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-teal-500/15 border border-teal-500/35 text-teal-300 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-teal-300 flex items-center gap-1.5">
                    <span>{isAr ? 'الأوفشور السري' : 'Offshore'}</span>
                    <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-teal-950/70 border border-teal-500/40 text-teal-200">
                      FBI-PROOF
                    </span>
                  </div>
                  <div className="text-[10px] text-zinc-500 font-mono">
                    {state.bank.offshoreUnlocked
                      ? isAr
                        ? `إيداع ${offshoreWirePct}% • سحب ${offshoreRepatPct}% • +0.2%/ش`
                        : `In ${offshoreWirePct}% • Out ${offshoreRepatPct}% • 0.2%/m`
                      : isAr
                      ? 'درع ضد تجميد الـ FBI'
                      : 'FBI freeze protection'}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-end justify-between gap-2 pt-1 border-t border-zinc-900">
              {!state.bank.offshoreUnlocked ? (
                <button
                  type="button"
                  disabled={isCrisis || bankInvestable < OFFSHORE_UNLOCK_COST}
                  onClick={onUnlockOffshore}
                  className="w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 disabled:opacity-30 disabled:cursor-not-allowed text-white font-bold cursor-pointer transition"
                >
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {isAr
                      ? `فتح الأوفشور ($${OFFSHORE_UNLOCK_COST.toLocaleString('en-US')} نظيف/جاري)`
                      : `Unlock ($${OFFSHORE_UNLOCK_COST.toLocaleString('en-US')} Clean/Checking)`}
                  </span>
                </button>
              ) : (
                <>
                  <div className="font-mono text-lg font-black text-teal-300">
                    ${state.bank.offshore.toLocaleString('en-US')}
                  </div>
                  <button
                    type="button"
                    disabled={isCrisis || state.bank.offshore <= 0}
                    onClick={() => setTransferModalFrom('offshore')}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-teal-600/20 hover:bg-teal-600/35 disabled:opacity-30 disabled:cursor-not-allowed text-teal-200 border border-teal-500/40 font-bold cursor-pointer shrink-0 transition"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    <span>{isAr ? 'تحويل' : 'Transfer'}</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
      )}

      {/* ================= CUSTOM BANK CREDIT LINE & YOUR LOAN SHARK DESK ================= */}
      {showCreditLending && (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Card A: Formal Custom Bank Credit Line */}
        <div
          data-tour="bank-credit-card"
          data-bank-credit-card="true"
          data-alert-focus="bank-credit-card"
          className="bg-zinc-950/90 border border-sky-500/25 rounded-2xl p-4 space-y-3 shadow-[0_8px_28px_rgba(0,0,0,0.4)]"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h3 className="font-bold text-sm text-sky-300 flex items-center gap-1.5">
                <Landmark className="w-4 h-4 shrink-0" />
                <span>{isAr ? 'خط الائتمان البنكي المخصّص' : 'Custom Bank Credit Line'}</span>
              </h3>
              <p className="text-[11px] text-zinc-400 mt-0.5 leading-snug">
                {isAr
                  ? 'اقترض كاشًا نظيفًا للحساب الجاري بضمان واجهتك الشرعية — حدّد المبلغ والمدة بنفسك.'
                  : 'Borrow clean Checking funds backed by your Legal Front — customize amount and repayment term.'}
              </p>
            </div>
            <div className="text-end font-mono text-[10px] shrink-0">
              <div className="text-zinc-400">
                {isAr ? 'الحد المتاح' : 'Available'}
              </div>
              <div className="text-sm font-black text-sky-300">
                ${creditPrev.availableCredit.toLocaleString('en-US')}
              </div>
            </div>
          </div>

          {bankLienAmount > 0 && (
            <div className="bg-rose-950/50 border border-rose-500/50 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] text-rose-200 space-y-0.5">
                <div className="font-black">
                  {isAr
                    ? `حجز بنكي نشط (تعثر): $${bankLienAmount.toLocaleString('en-US')}`
                    : `Active Bank Lien (Default): $${bankLienAmount.toLocaleString('en-US')}`}
                </div>
                <div className="text-[10px] opacity-85">
                  {isAr
                    ? 'يُمنع الاقتراض البنكي والتحويل للأوفشور حتى سداد الحجز.'
                    : 'New Bank Credit & Offshore wires above lien are blocked until cleared.'}
                </div>
              </div>
              {onRepayBankLien && (
                <button
                  type="button"
                  disabled={isCrisis || state.bank.checking + state.cleanCash <= 0}
                  onClick={() => onRepayBankLien(bankLienAmount)}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-35 text-white font-bold cursor-pointer"
                >
                  {isAr ? 'سداد الحجز الآن' : 'Clear Lien'}
                </button>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[10px] text-zinc-400">
                  {isAr ? 'مبلغ القرض ($)' : 'Loan Amount ($)'}
                </label>
                {creditPrev.availableCredit >= BANK_CREDIT_CONFIG.minLoanAmount && (
                  <button
                    type="button"
                    onClick={() => setCreditAmtInput(String(creditPrev.availableCredit))}
                    className="text-[9px] font-mono text-sky-400 hover:text-sky-300 cursor-pointer"
                  >
                    {isAr ? 'الحد الأقصى' : 'Max'}
                  </button>
                )}
              </div>
              <input
                type="number"
                inputMode="numeric"
                aria-label={isAr ? 'مبلغ القرض البنكي' : 'Bank credit loan amount'}
                min={BANK_CREDIT_CONFIG.minLoanAmount}
                max={Math.max(BANK_CREDIT_CONFIG.minLoanAmount, creditPrev.availableCredit)}
                value={creditAmtInput}
                onChange={(e) => setCreditAmtInput(e.target.value)}
                className="w-full min-h-[42px] md:min-h-[36px] bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1.5 font-mono text-base md:text-xs text-zinc-100"
              />
            </div>

            <div>
              <label className="block text-[10px] text-zinc-400 mb-1">
                {isAr
                  ? `المدة (${BANK_CREDIT_CONFIG.minTermDays}–${creditPrev.maxAllowedTerm} يوم)`
                  : `Term (${BANK_CREDIT_CONFIG.minTermDays}–${creditPrev.maxAllowedTerm}d)`}
              </label>
              <input
                type="number"
                inputMode="numeric"
                aria-label={isAr ? 'مدة القرض البنكي بالأيام' : 'Bank credit term in days'}
                min={BANK_CREDIT_CONFIG.minTermDays}
                max={Math.max(BANK_CREDIT_CONFIG.minTermDays, creditPrev.maxAllowedTerm)}
                value={creditTermInput}
                onChange={(e) => setCreditTermInput(e.target.value)}
                className="w-full min-h-[42px] md:min-h-[36px] bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1.5 font-mono text-base md:text-xs text-zinc-100"
              />
            </div>
          </div>

          <div className="bg-zinc-900/75 border border-zinc-800 rounded-xl p-2.5 grid grid-cols-3 gap-2 font-mono text-[10px]">
            <div>
              <span className="text-zinc-500 block font-sans">{isAr ? 'الفائدة/يوم' : 'Daily Rate'}</span>
              <strong className="text-amber-300">{(creditPrev.dailyRate * 100).toFixed(2)}%</strong>
            </div>
            <div>
              <span className="text-zinc-500 block font-sans">{isAr ? 'إجمالي متوقع' : 'Est. Repay'}</span>
              <strong className="text-zinc-100">${creditPrev.estTotalRepay.toLocaleString('en-US')}</strong>
            </div>
            <div>
              <span className="text-zinc-500 block font-sans">{isAr ? 'إجمالي المديونية' : 'Bank Owed'}</span>
              <strong className={totalBankCreditOwed > 0 ? 'text-rose-300' : 'text-emerald-400'}>
                ${totalBankCreditOwed.toLocaleString('en-US')}
              </strong>
            </div>
          </div>

          <button
            type="button"
            disabled={!creditPrev.eligible || !onTakeBankCredit}
            onClick={() => onTakeBankCredit?.(creditAmt, creditTerm)}
            className="w-full min-h-[42px] md:min-h-[38px] rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-35 text-white font-black px-3 py-2 cursor-pointer transition"
          >
            {creditPrev.eligible
              ? isAr
                ? `سحب قرض بنكي (+$${creditAmt.toLocaleString('en-US')} للجاري)`
                : `Draw Bank Credit (+$${creditAmt.toLocaleString('en-US')} to Checking)`
              : isAr
              ? creditPrev.lockReasonAr
              : creditPrev.lockReasonEn}
          </button>

          {activeCreditLoans.length > 0 && (
            <div className="space-y-2 pt-1">
              <div className="text-[10px] font-bold text-zinc-400">
                {isAr
                  ? `قروضك البنكية النشطة (${activeCreditLoans.length}/${BANK_CREDIT_CONFIG.maxActiveCreditLoans})`
                  : `Active Bank Credit Lines (${activeCreditLoans.length}/${BANK_CREDIT_CONFIG.maxActiveCreditLoans})`}
              </div>
              {activeCreditLoans.map((loan) => {
                const customPayRaw = repayCreditMap[loan.id] ?? String(loan.remainingBalance);
                const customPayAmt = Math.max(0, Math.floor(Number(customPayRaw) || 0));
                const canPayNow =
                  !isCrisis &&
                  Boolean(onRepayBankCredit) &&
                  customPayAmt > 0 &&
                  state.bank.checking + state.cleanCash > 0;
                return (
                  <div
                    key={loan.id}
                    className="bg-zinc-900 border border-zinc-800 rounded-xl p-2.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                      <span className="font-bold text-zinc-100">
                        ${loan.remainingBalance.toLocaleString('en-US')}{' '}
                        <span className="text-[10px] text-amber-300">
                          ({(loan.dailyRate * 100).toFixed(2)}%/d)
                        </span>
                      </span>
                      <span className="text-[10px] text-zinc-400">
                        {isAr ? `استحقاق ي${loan.dueDay} (من الجاري فقط)` : `Due D${loan.dueDay} (Checking ONLY)`}
                      </span>
                    </div>
                    <label
                      htmlFor={`credit-repay-${loan.id}`}
                      className="block text-[10px] text-zinc-400"
                    >
                      {isAr ? 'مبلغ السداد ($)' : 'Repayment Amount ($)'}
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        id={`credit-repay-${loan.id}`}
                        type="number"
                        inputMode="numeric"
                        aria-label={isAr ? 'مبلغ سداد القرض البنكي ($)' : 'Bank credit repayment amount ($)'}
                        min={1}
                        max={loan.remainingBalance}
                        value={customPayRaw}
                        onChange={(e) =>
                          setRepayCreditMap((m) => ({ ...m, [loan.id]: e.target.value }))
                        }
                        className="flex-1 min-w-0 min-h-[38px] md:min-h-[32px] bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-1 font-mono text-base md:text-xs text-zinc-100"
                      />
                      <button
                        type="button"
                        disabled={!canPayNow}
                        onClick={() => onRepayBankCredit?.(loan.id, customPayAmt)}
                        className="min-h-[38px] md:min-h-[32px] px-3 py-1 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/40 disabled:opacity-35 text-emerald-200 border border-emerald-500/40 font-bold cursor-pointer"
                      >
                        {isAr ? 'سداد' : 'Pay'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Card B: Your Loan Shark Desk (Issue Custom Loans & Collect Defaults) */}
        <div
          data-tour="bank-lending-desk"
          data-lending-desk="true"
          data-alert-focus="bank-lending-desk"
          className="bg-zinc-950/90 border border-amber-500/25 rounded-2xl p-4 space-y-3 shadow-[0_8px_28px_rgba(0,0,0,0.4)]"
        >
          <div className="space-y-1.5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h3 className="font-bold text-sm text-amber-300 flex items-center gap-1.5">
                  <Wallet className="w-4 h-4 shrink-0" />
                  <span>{isAr ? 'مكتبك للإقراض الإمبراطوري (أنت المرابي)' : 'Empire Loan Shark Desk (Underworld Lending)'}</span>
                </h3>
                <p className="text-[11px] text-zinc-400 mt-0.5 leading-snug">
                  {isAr
                    ? 'إقراض استراتيجي محكوم بسقف محفظة حسب الرتبة (حتى $50M للعقد و$150M للمحفظة • 7–90 يومًا) مع خيار وجهة السداد.'
                    : 'Rank-capped underworld lending (up to $50M/contract & $150M portfolio • 7–90d) with custom repayment routing.'}
                </p>
              </div>
              <span className="font-mono text-[10px] px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-amber-300 shrink-0 whitespace-nowrap">
                {lendPrev.activeCount}/{lendPrev.maxActive} {isAr ? 'عقود' : 'active'}
              </span>
            </div>
            <div className="flex items-center justify-between text-[10px] font-mono bg-zinc-900/60 border border-zinc-800/80 rounded-lg px-2.5 py-1 text-zinc-400">
              <span>{isAr ? 'سقف المحفظة النشطة لرتبتك:' : 'Rank Active Portfolio Cap:'}</span>
              <strong className="text-amber-200">
                ${lendPrev.activeExposure.toLocaleString('en-US')} / ${lendPrev.portfolioCap.toLocaleString('en-US')}
              </strong>
            </div>
          </div>

          {/* 4 Rank-Gated Borrower Tiers ($1K .. $50M) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {(['merchant', 'broker', 'crew', 'cartel'] as BorrowerTierId[]).map((tid) => {
              const tSpec = BORROWER_TIERS[tid];
              const active = lendTier === tid;
              const playerRank = state.reputation?.rank ?? 1;
              const rankLocked = playerRank < tSpec.minRank;
              const fmtCap = (v: number) =>
                v >= 1_000_000_000
                  ? `$${(v / 1_000_000_000).toFixed(0)}B`
                  : v >= 1_000_000
                  ? `$${(v / 1_000_000).toFixed(0)}M`
                  : `$${(v / 1_000).toFixed(0)}K`;
              return (
                <button
                  key={tid}
                  type="button"
                  data-lending-tier={tid}
                  onClick={() => {
                    setLendTier(tid);
                    const nextAmt = Math.min(
                      tSpec.maxAmount,
                      Math.max(tSpec.minAmount, Math.min(lendAmt, Math.max(tSpec.minAmount, lendPrev.availableFunds)))
                    );
                    setLendAmtInput(String(nextAmt));
                    const nextPrev = getPlayerLendingPreview(state, tid, nextAmt, lendTerm, lendRate, {
                      repaymentDest: lendRepaymentDest,
                      fundingSource: lendFundingSource,
                    });
                    if (lendRate > nextPrev.maxAcceptablePct) {
                      setLendRateInput(String(nextPrev.maxAcceptablePct));
                    }
                  }}
                  className={`min-h-[44px] p-2 rounded-xl border text-start cursor-pointer transition ${
                    active
                      ? tid === 'cartel'
                        ? 'bg-fuchsia-500/20 border-fuchsia-400/60 text-fuchsia-100'
                        : 'bg-amber-500/20 border-amber-400/60 text-amber-100'
                      : rankLocked
                      ? 'bg-zinc-900/40 border-zinc-800/70 text-zinc-500 opacity-65 hover:opacity-85'
                      : 'bg-zinc-900/70 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <div className="font-bold text-[11px] truncate flex items-center gap-1">
                    {rankLocked && <Lock className="w-2.5 h-2.5 shrink-0 opacity-75" />}
                    <span className="truncate">{isAr ? tSpec.nameAr : tSpec.nameEn}</span>
                  </div>
                  <div className="font-mono text-[9px] opacity-85 truncate">
                    R{tSpec.minRank}+ • {fmtCap(tSpec.minAmount)}–{fmtCap(tSpec.maxAmount)}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Funding Source & Repayment Destination Selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-2 space-y-1.5">
              <div className="text-[10px] font-bold text-zinc-400">
                {isAr ? 'مصدر التمويل:' : 'Fund Principal From:'}
              </div>
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  data-lending-source="local"
                  onClick={() => setLendFundingSource('local')}
                  className={`min-h-[34px] px-2 py-1 rounded-lg border text-[10px] font-bold cursor-pointer transition ${
                    lendFundingSource === 'local'
                      ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <div>{isAr ? 'كل السيولة المحلية' : 'Local Liquidity'}</div>
                  <div className="font-mono text-[9px] opacity-80">
                    ${totalAllFunds.toLocaleString('en-US')}
                  </div>
                </button>
                <button
                  type="button"
                  data-lending-source="offshore"
                  disabled={!state.bank.offshoreUnlocked}
                  onClick={() => setLendFundingSource('offshore')}
                  className={`min-h-[34px] px-2 py-1 rounded-lg border text-[10px] font-bold cursor-pointer transition disabled:opacity-35 ${
                    lendFundingSource === 'offshore'
                      ? 'bg-teal-500/20 border-teal-400/60 text-teal-200'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <div>{isAr ? 'خزنة الأوفشور' : 'Offshore Vault'}</div>
                  <div className="font-mono text-[9px] opacity-80">
                    {state.bank.offshoreUnlocked
                      ? `$${state.bank.offshore.toLocaleString('en-US')}`
                      : isAr
                      ? 'مغلق'
                      : 'Locked'}
                  </div>
                </button>
              </div>
            </div>

            <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-2 space-y-1.5">
              <div className="text-[10px] font-bold text-zinc-400">
                {isAr ? 'وجهة استرداد الفلوس عند السداد:' : 'Repayment Destination:'}
              </div>
              <div className="grid grid-cols-2 gap-1">
                {(
                  [
                    { id: 'dirty', ar: 'قذر', en: 'Dirty', cls: 'bg-rose-500/20 border-rose-400/60 text-rose-200' },
                    { id: 'clean', ar: 'نظيف', en: 'Clean', cls: 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200' },
                    { id: 'checking', ar: 'جاري', en: 'Bank', cls: 'bg-sky-500/20 border-sky-400/60 text-sky-200' },
                    { id: 'offshore', ar: 'أوفشور', en: 'Offshore', cls: 'bg-teal-500/20 border-teal-400/60 text-teal-200' },
                  ] as const
                ).map((d) => {
                  const locked = d.id === 'offshore' && !state.bank.offshoreUnlocked;
                  const active = lendRepaymentDest === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      data-lending-dest={d.id}
                      disabled={locked}
                      onClick={() => setLendRepaymentDest(d.id)}
                      className={`min-h-[34px] px-1.5 py-1 rounded-lg border text-[10px] font-bold cursor-pointer transition disabled:opacity-35 ${
                        active
                          ? d.cls
                          : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {isAr ? d.ar : d.en}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div>
              <label className="block text-[10px] text-zinc-400 mb-1">
                {isAr ? 'المبلغ ($)' : 'Principal ($)'}
              </label>
              <input
                type="number"
                inputMode="numeric"
                aria-label={isAr ? 'مبلغ الإقراض' : 'Lending principal'}
                min={lendPrev.tier.minAmount}
                max={lendPrev.tier.maxAmount}
                value={lendAmtInput}
                onChange={(e) => setLendAmtInput(e.target.value)}
                className="w-full min-h-[42px] md:min-h-[36px] bg-zinc-900 border border-zinc-700 rounded-lg px-2 py-1.5 font-mono text-base md:text-xs text-zinc-100"
              />
              <div className="flex items-center gap-1 mt-1 font-mono text-[9px]">
                {[0.1, 0.25, 0.5, 1.0].map((frac) => {
                  const maxAllowed = Math.min(
                    lendPrev.tier.maxAmount,
                    lendPrev.availableFunds,
                    lendPrev.availablePortfolio
                  );
                  const val = Math.max(
                    lendPrev.tier.minAmount,
                    Math.min(lendPrev.tier.maxAmount, Math.floor(maxAllowed * frac))
                  );
                  return (
                    <button
                      key={frac}
                      type="button"
                      disabled={lendPrev.availableFunds < lendPrev.tier.minAmount}
                      onClick={() => setLendAmtInput(String(val))}
                      className="flex-1 py-0.5 rounded bg-zinc-900 hover:bg-zinc-800 disabled:opacity-35 border border-zinc-700 text-amber-300 cursor-pointer"
                    >
                      {frac === 1 ? 'MAX' : `${Math.round(frac * 100)}%`}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-[10px] text-zinc-400 mb-1">
                {isAr
                  ? `المدة (${PLAYER_LENDING_CONFIG.minTermDays}–${PLAYER_LENDING_CONFIG.maxTermDays}ي)`
                  : `Term (${PLAYER_LENDING_CONFIG.minTermDays}–${PLAYER_LENDING_CONFIG.maxTermDays}d)`}
              </label>
              <input
                type="number"
                inputMode="numeric"
                aria-label={isAr ? 'مدة الإقراض بالأيام' : 'Lending term in days'}
                min={PLAYER_LENDING_CONFIG.minTermDays}
                max={PLAYER_LENDING_CONFIG.maxTermDays}
                value={lendTermInput}
                onChange={(e) => {
                  const raw = e.target.value;
                  setLendTermInput(raw);
                  const nextTerm = Math.max(0, Math.floor(Number(raw) || 0));
                  if (nextTerm >= PLAYER_LENDING_CONFIG.minTermDays) {
                    const nextPrev = getPlayerLendingPreview(state, lendTier, lendAmt, nextTerm, lendRate, {
                      repaymentDest: lendRepaymentDest,
                      fundingSource: lendFundingSource,
                    });
                    if (lendRate > nextPrev.maxAcceptablePct) {
                      setLendRateInput(String(nextPrev.maxAcceptablePct));
                    }
                  }
                }}
                className="w-full min-h-[42px] md:min-h-[36px] bg-zinc-900 border border-zinc-700 rounded-lg px-2 py-1.5 font-mono text-base md:text-xs text-zinc-100"
              />
              <div className="flex items-center gap-1 mt-1 font-mono text-[9px]">
                {[7, 30, 60, 90].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      setLendTermInput(String(d));
                      const nextPrev = getPlayerLendingPreview(state, lendTier, lendAmt, d, lendRate, {
                        repaymentDest: lendRepaymentDest,
                        fundingSource: lendFundingSource,
                      });
                      if (lendRate > nextPrev.maxAcceptablePct) {
                        setLendRateInput(String(nextPrev.maxAcceptablePct));
                      }
                    }}
                    className="flex-1 py-0.5 rounded bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 cursor-pointer"
                  >
                    {d}{isAr ? 'ي' : 'd'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[10px] text-zinc-400 mb-1">
                {isAr
                  ? `الفائدة (${PLAYER_LENDING_CONFIG.minInterestPct}%–${lendPrev.maxAcceptablePct}%)`
                  : `Rate (${PLAYER_LENDING_CONFIG.minInterestPct}%–${lendPrev.maxAcceptablePct}%)`}
              </label>
              <input
                type="number"
                inputMode="numeric"
                aria-label={isAr ? 'نسبة فائدة الإقراض' : 'Lending interest percentage'}
                min={PLAYER_LENDING_CONFIG.minInterestPct}
                max={lendPrev.maxAcceptablePct}
                value={lendRateInput}
                onChange={(e) => setLendRateInput(e.target.value)}
                className="w-full min-h-[42px] md:min-h-[36px] bg-zinc-900 border border-zinc-700 rounded-lg px-2 py-1.5 font-mono text-base md:text-xs text-zinc-100"
              />
              <div className="flex items-center gap-1 mt-1 font-mono text-[9px]">
                {[0.4, 0.7, 1.0].map((f) => {
                  const rVal = Math.max(
                    PLAYER_LENDING_CONFIG.minInterestPct,
                    Math.round(lendPrev.maxAcceptablePct * f)
                  );
                  return (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setLendRateInput(String(rVal))}
                      className="flex-1 py-0.5 rounded bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-emerald-300 cursor-pointer"
                    >
                      {rVal}%
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="bg-zinc-900/75 border border-zinc-800 rounded-xl p-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[10px]">
            <div>
              <span className="text-zinc-500 block font-sans">{isAr ? 'الصافي الواصل' : 'Net Return'}</span>
              <strong className="text-emerald-400">${lendPrev.netReturn.toLocaleString('en-US')}</strong>
            </div>
            <div>
              <span className="text-zinc-500 block font-sans">{isAr ? 'صافي الربح' : 'Net Profit'}</span>
              <strong className={lendPrev.expectedProfit >= 0 ? 'text-amber-300' : 'text-rose-400'}>
                {lendPrev.expectedProfit >= 0 ? '+' : '-'}$
                {Math.abs(lendPrev.expectedProfit).toLocaleString('en-US')}
              </strong>
            </div>
            <div>
              <span className="text-zinc-500 block font-sans">{isAr ? 'رسوم التوجيه' : 'Routing Fee'}</span>
              <strong className="text-sky-300">
                {lendPrev.routingFeePct}%{lendPrev.suspicionDelta > 0 ? ` (+${lendPrev.suspicionDelta}% Susp)` : ''}
              </strong>
            </div>
            <div>
              <span className="text-zinc-500 block font-sans">{isAr ? 'خطر التعثّر' : 'Default Risk'}</span>
              <strong
                className={
                  lendPrev.defaultRiskPct >= 35
                    ? 'text-rose-400'
                    : lendPrev.defaultRiskPct >= 20
                    ? 'text-amber-300'
                    : 'text-emerald-400'
                }
              >
                {lendPrev.defaultRiskPct}%
              </strong>
            </div>
          </div>

          <button
            type="button"
            disabled={!lendPrev.canIssue || !onIssuePlayerLoan}
            onClick={() =>
              onIssuePlayerLoan?.(lendTier, lendAmt, lendTerm, lendRate, {
                repaymentDest: lendRepaymentDest,
                fundingSource: lendFundingSource,
              })
            }
            className="w-full min-h-[42px] md:min-h-[38px] rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-35 text-zinc-950 font-black px-3 py-2 cursor-pointer transition"
          >
            {lendPrev.canIssue
              ? isAr
                ? `إصدار قرض ($${lendAmt.toLocaleString('en-US')} ← صافي $${lendPrev.netReturn.toLocaleString('en-US')})`
                : `Issue Loan ($${lendAmt.toLocaleString('en-US')} → Net $${lendPrev.netReturn.toLocaleString('en-US')})`
              : isAr
              ? lendPrev.lockReasonAr
              : lendPrev.lockReasonEn}
          </button>

          {activeLendingContracts.length > 0 && (
            <div className="space-y-2 pt-1">
              <div className="text-[10px] font-bold text-zinc-400">
                {isAr
                  ? `دفتر ديون عملائك (${activeLendingContracts.length})`
                  : `Active Borrower Ledger (${activeLendingContracts.length})`}
              </div>
              {activeLendingContracts.map((c) => {
                const isDef = c.status === 'defaulted';
                return (
                  <div
                    key={c.id}
                    className={`rounded-xl border p-2.5 space-y-2 ${
                      isDef
                        ? 'bg-rose-950/35 border-rose-500/50'
                        : 'bg-zinc-900 border-zinc-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-bold text-zinc-100 truncate flex items-center gap-1.5">
                        <span className="truncate">{isAr ? c.borrowerNameAr : c.borrowerNameEn}</span>
                        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-zinc-800 border border-zinc-700 text-zinc-300 shrink-0">
                          →{' '}
                          {c.repaymentDest === 'clean'
                            ? isAr ? 'نظيف' : 'Clean'
                            : c.repaymentDest === 'checking'
                            ? isAr ? 'جاري' : 'Bank'
                            : c.repaymentDest === 'offshore'
                            ? isAr ? 'أوفشور' : 'Offshore'
                            : isAr ? 'قذر' : 'Dirty'}
                        </span>
                        {isDef && (
                          <span className="text-[9px] font-mono bg-rose-600 text-white px-1.5 py-0.5 rounded shrink-0">
                            {isAr ? 'متعثّر!' : 'DEFAULTED'}
                          </span>
                        )}
                      </span>
                      <span className="font-mono text-emerald-300 shrink-0">
                        ${c.totalDue.toLocaleString('en-US')} •{' '}
                        {isAr ? `ي${c.dueDay}` : `D${c.dueDay}`}
                      </span>
                    </div>

                    {isDef && onResolveDefaultedLoan && (() => {
                      const canEnforce =
                        Math.max(computeLocalCombatUnits(state).localFighters, getAvailableEnforcers(state)) >= 1;
                      return (
                      <div className="grid grid-cols-3 gap-1.5">
                        <button
                          type="button"
                          disabled={isCrisis || isLayingLow(state) || !canEnforce}
                          title={
                            !canEnforce
                              ? isAr
                                ? 'يتطلب مقاتلًا متاحًا واحدًا على الأقل غير مخصّص لحماية مصنع.'
                                : 'Requires at least 1 unassigned fighter (not garrisoned at a site).'
                              : undefined
                          }
                          onClick={() => onResolveDefaultedLoan(c.id, 'enforce')}
                          className="min-h-[38px] md:min-h-[32px] px-2 py-1 rounded-lg bg-rose-600/30 hover:bg-rose-600/50 disabled:opacity-35 text-rose-100 border border-rose-500/45 font-bold text-[10px] cursor-pointer"
                        >
                          {isAr ? 'تحصيل بالقوة' : 'Enforce'}
                        </button>
                        <button
                          type="button"
                          disabled={
                            isCrisis ||
                            isLayingLow(state) ||
                            c.extensionsUsed >= PLAYER_LENDING_CONFIG.maxExtensionsPerLoan
                          }
                          onClick={() => onResolveDefaultedLoan(c.id, 'extend')}
                          className="min-h-[38px] md:min-h-[32px] px-2 py-1 rounded-lg bg-amber-600/25 hover:bg-amber-600/40 disabled:opacity-35 text-amber-100 border border-amber-500/40 font-bold text-[10px] cursor-pointer"
                        >
                          {isAr ? 'تمديد +12%' : 'Roll +12%'}
                        </button>
                        <button
                          type="button"
                          disabled={isCrisis || isLayingLow(state)}
                          onClick={() => onResolveDefaultedLoan(c.id, 'seize')}
                          className="min-h-[38px] md:min-h-[32px] px-2 py-1 rounded-lg bg-sky-600/25 hover:bg-sky-600/40 disabled:opacity-35 text-sky-100 border border-sky-500/40 font-bold text-[10px] cursor-pointer"
                        >
                          {isAr ? 'مصادرة ضمان' : 'Seize'}
                        </button>
                      </div>
                      );
                    })()}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
      )}

      {/* Dedicated Sleek Private Banking Transfer Modal */}
      {transferModalFrom !== null && (
        <BankTransferModal
          key={transferModalFrom}
          open
          initialFrom={transferModalFrom}
          state={state}
          lang={lang}
          onClose={() => setTransferModalFrom(null)}
          onDepositChecking={onDepositChecking}
          onWithdrawChecking={onWithdrawChecking}
          onDepositOffshore={onDepositOffshore}
          onWithdrawOffshore={onWithdrawOffshore}
        />
      )}
    </div>
  );
});

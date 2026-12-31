import {
  FRONT_UPGRADES,
  getMaxEnforcers,
  getMaxRunners,
  normalizeGangState,
} from '../data/upgrades';
import {
  clampAssetGarrisons,
  getAvailableCombatUnitsByRank,
  getAvailableEnforcers,
} from './assets';
import {
  CREDIT_SCORE_CONFIG,
  applyCreditScoreDelta,
  applyStreetDebtConsolidation,
  getCreditScoreProfile,
  getPlayerCreditScore,
  getUnpledgedOffshore,
} from './bankFinance2';
import { isLayingLow } from './heatOps';
import { LedgerEntryInput, recordLedger } from './ledger';
import { computeLocalCombatUnits, computeSyndicateThreatPower } from './localForce';
import {
  clamp,
  computeWeightedOffshoreInterestClock,
  formatUsd,
  getDifficultyConfig,
  isActionCrisisLocked,
  roundTo,
  safeNonNeg,
  safeNonNegInt,
} from './mathGuards';
import { getEffectiveDailyLaunderCap } from './worldEvents';
import { nextRand } from './prng';
import { awardReputation, normalizeReputationState } from './reputation';
import { adjustSyndicateDonTreasury, getDonLiquidCash, syncRivalsToSyndicateWorld } from './rivalSync';
import {
  BankCreditLoan,
  BankState,
  BorrowerTierId,
  DefaultLoanAction,
  FrontOperatingMode,
  GameState,
  LendingAccountId,
  LendingCollateralType,
  LendingEntityKind,
  LendingFundingSource,
  LendingStructure,
  PagerMessage,
  PlayerLoanContract,
} from './types';
import { getPlayerUnderworldAlignment, shiftUnderworldRep } from './underworld';
import { addWantedPoints, hasActiveMole, normalizeWantedState } from './wanted';

export {
  CREDIT_SCORE_CONFIG,
  borrowFromSyndicateDon,
  factorPlayerLoan,
  generateLendingDealBoard,
  getActiveLendingDeals,
  getCreditScoreProfile,
  getDealBoardRefreshStatus,
  getPawnBridgePreview,
  getPawnRedeemStatus,
  getPlayerCreditScore,
  getRefinanceLoanPreview,
  getSwissLombardPreview,
  getSyndicateCreditOptions,
  getTotalUnderworldBorrowingOwed,
  getUnpledgedOffshore,
  processDailyUnderworldBorrowingTick,
  recallPlayerLoanEarly,
  refinanceBankCreditLoan,
  refreshLendingDealBoard,
  repayPawnBridgeLoan,
  repaySyndicateLoan,
  reroutePlayerLoanPayout,
  takePawnBridgeLoan,
  takeSwissLombardLoan,
} from './bankFinance2';
export type {
  CreditRatingGrade,
  CreditScoreProfile,
  DealBoardRefreshStatus,
  PawnBridgePreview,
  PawnRedeemStatus,
  SwissLombardPreview,
  SyndicateLenderOption,
} from './bankFinance2';

export interface FrontModeSpec {
  id: FrontOperatingMode;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  launderCapMult: number;
  passiveIncomeMult: number;
  suspicionDecayMult: number;
  dailySuspicionAdd: number;
  launderFeeDiscount?: number;
}

export const FRONT_MODE_SPECS: Record<FrontOperatingMode, FrontModeSpec> = {
  legit: {
    id: 'legit',
    nameAr: 'تغطية شرعية',
    nameEn: 'Legit Cover',
    descAr: 'سقف غسيل -25% • دخل شرعي +15% • تبريد الشك 1.75×',
    descEn: '-25% launder cap • +15% legal passive • 1.75× Suspicion cooling',
    launderCapMult: 0.75,
    passiveIncomeMult: 1.15,
    suspicionDecayMult: 1.75,
    dailySuspicionAdd: 0,
    launderFeeDiscount: 0,
  },
  balanced: {
    id: 'balanced',
    nameAr: 'دفاتر متوازنة',
    nameEn: 'Balanced Books',
    descAr: 'الأداء القياسي المتوازن للواجهة بدون مخاطرة إضافية',
    descEn: 'Standard Legal Front cap, passive income & cooling',
    launderCapMult: 1.0,
    passiveIncomeMult: 1.0,
    suspicionDecayMult: 1.0,
    dailySuspicionAdd: 0,
    launderFeeDiscount: 0,
  },
  skim: {
    id: 'skim',
    nameAr: 'تضخيم عدواني',
    nameEn: 'Aggressive Skim',
    descAr: 'سقف غسيل +35% • خصم عمولة -2% • دخل -10% • +2.5% شك/يوم',
    descEn: '+35% launder cap • -2% launder fee • -10% passive • +2.5% Suspicion/d',
    launderCapMult: 1.35,
    passiveIncomeMult: 0.9,
    suspicionDecayMult: 0.65,
    dailySuspicionAdd: 2.5,
    launderFeeDiscount: 0.02,
  },
};

export const VALID_FRONT_MODES = new Set<string>(['legit', 'balanced', 'skim']);

export function getFrontModeModifiers(state: GameState): FrontModeSpec {
  const mode: FrontOperatingMode =
    state.frontMode && VALID_FRONT_MODES.has(state.frontMode) ? state.frontMode : 'balanced';
  return FRONT_MODE_SPECS[mode];
}

export function setFrontOperatingMode(state: GameState, mode: FrontOperatingMode): GameState {
  if (isActionCrisisLocked(state) || !VALID_FRONT_MODES.has(mode)) return state;
  if ((state.frontMode || 'balanced') === mode) return state;
  const spec = FRONT_MODE_SPECS[mode];
  const nextSeq = safeNonNegInt(state.logSeq) + 1;
  const entry: PagerMessage = {
    id: `log-${state.day}-${nextSeq}`,
    day: state.day,
    type: mode === 'skim' ? 'warn' : 'info',
    textAr: `تم تحويل سياسة الواجهة الشرعية إلى: ${spec.nameAr} (${spec.descAr}).`,
    textEn: `Switched Legal Front operating mode to: ${spec.nameEn} (${spec.descEn}).`,
  };
  return {
    ...state,
    frontMode: mode,
    logSeq: nextSeq,
    pagerLog: [entry, ...(state.pagerLog || [])].slice(0, 80),
  };
}

// ============================================================================
// CUSTOM FORMAL BANK CREDIT LINE (Clean Checking Financing backed by Legal Front)
// ============================================================================

export const BANK_CREDIT_CONFIG = {
  minLoanAmount: 2_000,
  minTermDays: 5,
  maxTermDays: 60,
  maxActiveCreditLoans: 3,
  maxSuspicionStandard: 45,
  maxSuspicionLegendary: 25,
  minFrontStandard: 1, // Lv.2 (Car Wash+)
  minFrontLegendary: 2, // Lv.3 (Nightclub+)
  frontLimitByLevel: [0, 30_000, 80_000, 180_000, 380_000, 900_000] as readonly number[],
  rankBonusPerLevel: 12_000,
  maxAssetBackingCap: 6_000_000,
  maxDynamicCreditCap: 15_000_000,
  legendaryLimitMult: 0.5,
  baseDailyRate: 0.0045,
  termRateSlope: 0.002,
  suspRateSlope: 0.004,
  frontRateDiscount: 0.0004,
  minDailyRate: 0.002,
  maxDailyRate: 0.011,
  defaultSuspicionJump: 28,
  defaultFbiWpBase: 85,
} as const;

export function getTotalBankCreditOwed(state: GameState): number {
  const loans = state.bank?.creditLoans || [];
  const activeSum = loans.reduce((s, l) => s + safeNonNeg(l.remainingBalance), 0);
  const lien = safeNonNeg(state.bank?.bankLienAmount);
  return Math.round(activeSum + lien);
}

/** Strictly front-backed working credit owed (excludes Swiss Lombard which is offshore-collateralized). */
export function getFrontBackedCreditOwed(state: GameState): number {
  const loans = (state.bank?.creditLoans || []).filter((l) => l.kind !== 'swiss_lombard');
  const activeSum = loans.reduce((s, l) => s + safeNonNeg(l.remainingBalance), 0);
  const lien = safeNonNeg(state.bank?.bankLienAmount);
  return Math.round(activeSum + lien);
}

export function getBankCreditLimit(state: GameState): number {
  const cfg = BANK_CREDIT_CONFIG;
  const frontIdx = clamp(safeNonNegInt(state.frontLevel), 0, FRONT_UPGRADES.length - 1);
  const minFront =
    state.difficulty === 'legendary' ? cfg.minFrontLegendary : cfg.minFrontStandard;
  if (frontIdx < minFront) return 0;
  const base = cfg.frontLimitByLevel[frontIdx] ?? 0;
  const rank = normalizeReputationState(state.reputation).rank;
  const rankBonus =
    Math.max(0, rank - 1) * cfg.rankBonusPerLevel +
    (rank >= 6 ? (rank - 5) * 140_000 : 0);
  const domesticAssetCapEx = (state.assets || []).reduce(
    (sum, a) => sum + safeNonNeg(a.investedCapEx),
    0
  );
  const assetBacking = Math.min(cfg.maxAssetBackingCap, Math.round(domesticAssetCapEx * 0.1));
  const scoreProfile = getCreditScoreProfile(getPlayerCreditScore(state));
  const raw = (base + rankBonus + assetBacking) * scoreProfile.limitMult;
  const mult = state.difficulty === 'legendary' ? cfg.legendaryLimitMult : 1.0;
  return Math.min(Math.round(cfg.maxDynamicCreditCap * mult), Math.round(raw * mult));
}

export interface BankCreditPreview {
  eligible: boolean;
  lockReasonAr: string;
  lockReasonEn: string;
  creditLimit: number;
  availableCredit: number;
  amount: number;
  termDays: number;
  maxAllowedTerm: number;
  dailyRate: number;
  estTotalInterest: number;
  estTotalRepay: number;
  maxSuspicionAllowed: number;
  creditScore: number;
}

export function getBankCreditPreview(
  state: GameState,
  requestedAmount: number,
  requestedTermDays: number
): BankCreditPreview {
  const cfg = BANK_CREDIT_CONFIG;
  const creditLimit = getBankCreditLimit(state);
  const frontLoans = (state.bank?.creditLoans || []).filter((l) => l.kind !== 'swiss_lombard');
  const activePrincipal = frontLoans.reduce((s, l) => s + safeNonNeg(l.remainingBalance), 0);
  const lien = safeNonNeg(state.bank?.bankLienAmount);
  const availableCredit = Math.max(0, creditLimit - activePrincipal - lien);

  const runRemainingDays =
    state.maxDays !== null ? Math.max(1, state.maxDays - state.day) : cfg.maxTermDays;
  const maxAllowedTerm = Math.min(cfg.maxTermDays, runRemainingDays);

  const amount = Math.max(0, Math.floor(Number.isFinite(requestedAmount) ? requestedAmount : 0));
  const termDays = Math.max(0, Math.floor(Number.isFinite(requestedTermDays) ? requestedTermDays : 0));

  const frontIdx = clamp(safeNonNegInt(state.frontLevel), 0, FRONT_UPGRADES.length - 1);
  const scoreProfile = getCreditScoreProfile(getPlayerCreditScore(state));
  const dailyRate = clamp(
    roundTo(
      cfg.baseDailyRate +
        (Math.min(cfg.maxTermDays, Math.max(cfg.minTermDays, termDays)) / cfg.maxTermDays) *
          cfg.termRateSlope +
        (safeNonNeg(state.suspicion) / 100) * cfg.suspRateSlope -
        frontIdx * cfg.frontRateDiscount +
        scoreProfile.dailyRateDelta,
      5
    ),
    cfg.minDailyRate,
    cfg.maxDailyRate
  );
  // B-01 Fix: Compound daily interest identically to processDailyBankCreditTick so preview matches real debit
  let compounded = amount;
  const effDays = Math.max(1, termDays);
  if (amount > 0) {
    for (let d = 0; d < effDays; d++) {
      compounded += Math.max(1, Math.round(compounded * dailyRate));
    }
  }
  const estTotalInterest = Math.max(0, compounded - amount);
  const estTotalRepay = amount + estTotalInterest;

  const minFront =
    state.difficulty === 'legendary' ? cfg.minFrontLegendary : cfg.minFrontStandard;
  const baseSuspCap =
    state.difficulty === 'legendary' ? cfg.maxSuspicionLegendary : cfg.maxSuspicionStandard;
  const moleSuspBonus = hasActiveMole(state, 'fbi')
    ? 15
    : hasActiveMole(state, 'customs_dea')
    ? 10
    : 0;
  const maxSusp = clamp(baseSuspCap + scoreProfile.suspToleranceBonus + moleSuspBonus, 20, 75);

  let lockReasonAr = '';
  let lockReasonEn = '';
  if (isActionCrisisLocked(state) || isLayingLow(state)) {
    lockReasonAr = 'الائتمان البنكي متوقف أثناء الأزمات أو الاختفاء.';
    lockReasonEn = 'Bank credit unavailable during crises or Go Dark.';
  } else if (lien > 0) {
    lockReasonAr = `لديك حجز بنكي متعثّر ($${formatUsd(lien)}) — سدّده أولاً.`;
    lockReasonEn = `Active Bank Lien ($${formatUsd(lien)}) — clear lien before borrowing.`;
  } else if (frontIdx < minFront) {
    lockReasonAr = `يتطلب واجهة شرعية Lv.${minFront + 1}+ لفتح خط ائتمان بنكي.`;
    lockReasonEn = `Requires Legal Front Lv.${minFront + 1}+ to unlock Bank Credit.`;
  } else if (safeNonNeg(state.suspicion) >= maxSusp) {
    lockReasonAr = `الشك المالي (${Math.round(state.suspicion)}%) مرتفع — يجب أن يقل عن ${maxSusp}%.`;
    lockReasonEn = `Audit Suspicion (${Math.round(state.suspicion)}%) too high — must be under ${maxSusp}%.`;
  } else if (frontLoans.length >= cfg.maxActiveCreditLoans) {
    lockReasonAr = `بلغت الحد الأقصى للقروض البنكية النشطة (${cfg.maxActiveCreditLoans}).`;
    lockReasonEn = `Max active bank credit lines reached (${cfg.maxActiveCreditLoans}).`;
  } else if (maxAllowedTerm < cfg.minTermDays) {
    lockReasonAr = `الأيام المتبقية في الجولة (${runRemainingDays}) أقل من الحد الأدنى لمدة القرض (${cfg.minTermDays} أيام).`;
    lockReasonEn = `Remaining run days (${runRemainingDays}) below minimum credit term (${cfg.minTermDays}d).`;
  } else if (amount < cfg.minLoanAmount) {
    lockReasonAr = `الحد الأدنى للقرض البنكي $${formatUsd(cfg.minLoanAmount)}.`;
    lockReasonEn = `Minimum Bank Credit loan is $${formatUsd(cfg.minLoanAmount)}.`;
  } else if (amount > availableCredit) {
    lockReasonAr = `المبلغ يتجاوز رصيدك الائتماني المتاح ($${formatUsd(availableCredit)}).`;
    lockReasonEn = `Amount exceeds available credit line ($${formatUsd(availableCredit)}).`;
  } else if (termDays < cfg.minTermDays || termDays > maxAllowedTerm) {
    lockReasonAr = `المدة يجب أن تكون بين ${cfg.minTermDays} و${maxAllowedTerm} يومًا.`;
    lockReasonEn = `Term must be between ${cfg.minTermDays} and ${maxAllowedTerm} days.`;
  }

  return {
    eligible: lockReasonEn === '',
    lockReasonAr,
    lockReasonEn,
    creditLimit,
    availableCredit,
    amount,
    termDays,
    maxAllowedTerm,
    dailyRate,
    estTotalInterest,
    estTotalRepay,
    maxSuspicionAllowed: maxSusp,
    creditScore: scoreProfile.score,
  };
}

export function takeBankCreditLoan(
  state: GameState,
  requestedAmount: number,
  requestedTermDays: number,
  opts?: { autoCleanFallback?: boolean }
): GameState {
  const prev = getBankCreditPreview(state, requestedAmount, requestedTermDays);
  if (!prev.eligible) return state;

  const r = nextRand(state.prngState);
  const loan: BankCreditLoan = {
    id: `bcred_${state.day}_${(r.nextState >>> 0) % 100_000}`,
    principal: prev.amount,
    remainingBalance: prev.amount,
    dailyRate: prev.dailyRate,
    termDays: prev.termDays,
    startDay: state.day,
    dueDay: state.day + prev.termDays,
    defaulted: false,
    kind: 'front_credit',
    autoCleanFallback: Boolean(opts?.autoCleanFallback),
    refinancedCount: 0,
  };

  const nextSeq = safeNonNegInt(state.logSeq) + 1;
  const logMsg: PagerMessage = {
    id: `log-${state.day}-${nextSeq}`,
    day: state.day,
    type: 'info',
    textAr: `حصلت على قرض بنكي رسمي بقيمة $${formatUsd(loan.principal)} (مدة ${loan.termDays}ي • فائدة ${(loan.dailyRate * 100).toFixed(2)}%/يوم) — أُودع في الجاري.`,
    textEn: `Drew Bank Credit Line of $${formatUsd(loan.principal)} (${loan.termDays}d @ ${(loan.dailyRate * 100).toFixed(2)}%/d) — credited to Checking.`,
  };

  const next: GameState = {
    ...state,
    prngState: r.nextState,
    logSeq: nextSeq,
    pagerLog: [logMsg, ...(state.pagerLog || [])].slice(0, 80),
    bank: {
      ...state.bank,
      checking: safeNonNeg(state.bank.checking) + loan.principal,
      creditLoans: [...(state.bank.creditLoans || []), loan],
    },
  };

  return recordLedger(
    next,
    {
      category: 'finance',
      kind: 'bank_credit_borrow',
      cityId: state.cityId,
      cashDelta: loan.principal,
      titleAr: `قرض بنكي مخصّص (+$${formatUsd(loan.principal)} للجاري)`,
      titleEn: `Bank Credit Line (+$${formatUsd(loan.principal)} to Checking)`,
      detailAr: `مدة ${loan.termDays} يومًا • فائدة يومية ${(loan.dailyRate * 100).toFixed(2)}% • استحقاق ي${loan.dueDay}`,
      detailEn: `${loan.termDays}d term • ${(loan.dailyRate * 100).toFixed(2)}%/d rate • Due D${loan.dueDay}`,
      severity: 'neutral',
    },
    { totalLoansBorrowed: loan.principal }
  );
}

export function consolidateStreetDebtWithBankCredit(
  state: GameState,
  requestedTermDays: number = 30
): GameState {
  const streetDebt = safeNonNeg(state.debt);
  if (streetDebt < BANK_CREDIT_CONFIG.minLoanAmount) return state;
  const probe = getBankCreditPreview(state, BANK_CREDIT_CONFIG.minLoanAmount, requestedTermDays);
  const amountToConsolidate = Math.min(streetDebt, probe.availableCredit);
  const prev = getBankCreditPreview(state, amountToConsolidate, requestedTermDays);
  if (!prev.eligible || prev.amount < BANK_CREDIT_CONFIG.minLoanAmount) return state;
  return applyStreetDebtConsolidation(state, prev.amount, prev.termDays, prev.dailyRate);
}

export function repayBankCreditLoan(
  state: GameState,
  loanId: string,
  requestedAmount: number
): GameState {
  if (isActionCrisisLocked(state)) return state;
  const loans = state.bank?.creditLoans || [];
  const target = loans.find((l) => l.id === loanId);
  if (!target) return state;

  const checking = safeNonNeg(state.bank.checking);
  const clean = safeNonNeg(state.cleanCash);
  const maxPayable = Math.min(safeNonNeg(target.remainingBalance), checking + clean);
  const pay = Math.floor(
    Math.min(maxPayable, Math.max(0, Number.isFinite(requestedAmount) ? requestedAmount : maxPayable))
  );
  if (pay <= 0) return state;

  const fromChecking = Math.min(checking, pay);
  const fromClean = pay - fromChecking;
  const prevBal = Math.max(1, safeNonNeg(target.remainingBalance));
  const newBal = Math.max(0, safeNonNeg(target.remainingBalance) - pay);

  // Release pledged offshore collateral proportionally (or 100% on full payoff) for Swiss Lombard loans
  let releasedPledge = 0;
  let updatedTargetPledge = safeNonNeg(target.pledgedOffshore);
  if (target.kind === 'swiss_lombard' && updatedTargetPledge > 0) {
    if (newBal <= 0) {
      releasedPledge = updatedTargetPledge;
      updatedTargetPledge = 0;
    } else {
      releasedPledge = Math.min(
        updatedTargetPledge,
        Math.floor(updatedTargetPledge * (pay / prevBal))
      );
      updatedTargetPledge = Math.max(0, updatedTargetPledge - releasedPledge);
    }
  }

  const nextLoans =
    newBal <= 0
      ? loans.filter((l) => l.id !== loanId)
      : loans.map((l) =>
          l.id === loanId
            ? {
                ...l,
                remainingBalance: newBal,
                ...(target.kind === 'swiss_lombard' ? { pledgedOffshore: updatedTargetPledge } : {}),
              }
            : l
        );

  let nextBank: BankState = {
    ...state.bank,
    checking: checking - fromChecking,
    offshorePledged: Math.max(0, safeNonNeg(state.bank.offshorePledged) - releasedPledge),
    creditLoans: nextLoans,
  };
  const earnedScoreBonus =
    newBal <= 0 &&
    state.day - safeNonNegInt(target.startDay) >= CREDIT_SCORE_CONFIG.minDaysForCreditScoreBonus;

  if (earnedScoreBonus) {
    nextBank = applyCreditScoreDelta(nextBank, CREDIT_SCORE_CONFIG.onTimePayoffGain, 'repaid');
  }

  const next: GameState = {
    ...state,
    cleanCash: clean - fromClean,
    bank: nextBank,
  };

  return recordLedger(
    next,
    {
      category: 'finance',
      kind: newBal <= 0 ? 'bank_credit_paid_off' : 'bank_credit_repay',
      cityId: state.cityId,
      cashDelta: -pay,
      titleAr:
        newBal <= 0
          ? `سداد كامل ${target.kind === 'swiss_lombard' ? 'قرض لومبارد' : 'قرض بنكي'} (-$${formatUsd(pay)})`
          : `سداد جزئي لـ ${target.kind === 'swiss_lombard' ? 'قرض لومبارد' : 'قرض بنكي'} (-$${formatUsd(pay)})`,
      titleEn:
        newBal <= 0
          ? `${target.kind === 'swiss_lombard' ? 'Swiss Lombard' : 'Bank Credit'} Paid Off (-$${formatUsd(pay)})`
          : `${target.kind === 'swiss_lombard' ? 'Swiss Lombard' : 'Bank Credit'} Payment (-$${formatUsd(pay)})`,
      detailAr:
        newBal <= 0
          ? `${earnedScoreBonus ? `تم إغلاق القرض بالكامل (+${CREDIT_SCORE_CONFIG.onTimePayoffGain} تصنيف ائتماني)` : `إغلاق مبكر (أقل من ${CREDIT_SCORE_CONFIG.minDaysForCreditScoreBonus} أيام • 0 نقاط ائتمان)`}${releasedPledge > 0 ? ` • تحرير $${formatUsd(releasedPledge)} أوفشور` : ''}`
          : `المتبقي على القرض: $${formatUsd(newBal)}`,
      detailEn:
        newBal <= 0
          ? `${earnedScoreBonus ? `Closed cleanly (+${CREDIT_SCORE_CONFIG.onTimePayoffGain} Credit Score)` : `Early payoff (<${CREDIT_SCORE_CONFIG.minDaysForCreditScoreBonus}d • no score farm)`}${releasedPledge > 0 ? ` • $${formatUsd(releasedPledge)} Offshore unlocked` : ''}`
          : `Remaining credit balance: $${formatUsd(newBal)}`,
      severity: 'positive',
    },
    { totalDebtPaid: pay }
  );
}

export function repayBankLien(state: GameState, requestedAmount: number): GameState {
  if (isActionCrisisLocked(state)) return state;
  const lien = safeNonNeg(state.bank?.bankLienAmount);
  if (lien <= 0) return state;
  const checking = safeNonNeg(state.bank.checking);
  const clean = safeNonNeg(state.cleanCash);
  const pay = Math.floor(
    Math.min(lien, checking + clean, Math.max(0, Number.isFinite(requestedAmount) ? requestedAmount : lien))
  );
  if (pay <= 0) return state;

  const fromChecking = Math.min(checking, pay);
  const fromClean = pay - fromChecking;
  const nextLien = Math.max(0, lien - pay);

  return recordLedger(
    {
      ...state,
      cleanCash: clean - fromClean,
      bank: {
        ...state.bank,
        checking: checking - fromChecking,
        bankLienAmount: nextLien,
      },
    },
    {
      category: 'finance',
      kind: 'bank_lien_repay',
      cityId: state.cityId,
      cashDelta: -pay,
      titleAr: nextLien <= 0 ? `رفع الحجز البنكي بالكامل (-$${formatUsd(pay)})` : `سداد جزء من الحجز البنكي (-$${formatUsd(pay)})`,
      titleEn: nextLien <= 0 ? `Bank Lien Cleared (-$${formatUsd(pay)})` : `Bank Lien Payment (-$${formatUsd(pay)})`,
      detailAr: nextLien <= 0 ? 'عادت صلاحية الاقتراض البنكي' : `حجز متبقٍ: $${formatUsd(nextLien)}`,
      detailEn: nextLien <= 0 ? 'Bank Credit Line restored' : `Remaining lien: $${formatUsd(nextLien)}`,
      severity: 'positive',
    },
    { totalDebtPaid: pay }
  );
}

export function processDailyBankCreditTick(
  state: GameState,
  actorId: string = 'player'
): {
  nextState: GameState;
  autoDebitedCash: number;
  bankDefaulted: boolean;
} {
  const loans = state.bank?.creditLoans || [];
  let checking = safeNonNeg(state.bank.checking);
  let cleanCash = safeNonNeg(state.cleanCash);
  let offshore = safeNonNeg(state.bank.offshore);
  let offshorePledged = safeNonNeg(state.bank.offshorePledged);
  let lien = safeNonNeg(state.bank?.bankLienAmount);
  let autoDebitedCash = 0;
  let bankDefaulted = false;
  let scoreDelta = 0;
  let repaidCount = 0;
  let defaultCount = 0;

  const logs: Array<{ type: PagerMessage['type']; ar: string; en: string }> = [];
  const ledgerEntries: LedgerEntryInput[] = [];

  // Auto-garnish Checking if a Bank Lien exists
  if (lien > 0 && checking > 0) {
    const garnish = Math.min(lien, checking);
    checking -= garnish;
    lien -= garnish;
    autoDebitedCash += garnish;
    logs.push({
      type: 'warn',
      ar: `اقتطع البنك $${formatUsd(garnish)} تلقائيًا من الحساب الجاري لسداد الحجز البنكي (المتبقي: $${formatUsd(lien)}).`,
      en: `Bank auto-garnished $${formatUsd(garnish)} from Checking toward your Bank Lien ($${formatUsd(lien)} remaining).`,
    });
    ledgerEntries.push({
      category: 'finance',
      kind: 'bank_lien_repay',
      cityId: state.cityId,
      cashDelta: -garnish,
      titleAr: `اقتطاع حجز بنكي ($${formatUsd(garnish)})`,
      titleEn: `Bank Lien Garnishment ($${formatUsd(garnish)})`,
      detailAr: `سداد تلقائي من الحساب الجاري • متبقي $${formatUsd(lien)}`,
      detailEn: `Auto-debited from Checking • $${formatUsd(lien)} remaining`,
      severity: 'warn',
    });
  }

  if (loans.length === 0 && autoDebitedCash === 0) {
    return { nextState: state, autoDebitedCash: 0, bankDefaulted: false };
  }

  const remainingLoans: BankCreditLoan[] = [];
  let nextSusp = safeNonNeg(state.suspicion);
  let wpAdd = 0;
  const diff = getDifficultyConfig(state.difficulty);

  for (const raw of loans) {
    const interest = Math.max(1, Math.round(safeNonNeg(raw.remainingBalance) * raw.dailyRate));
    const accrued = safeNonNeg(raw.remainingBalance) + interest;

    if (state.day >= raw.dueDay) {
      const debitCheck = Math.min(checking, accrued);
      checking -= debitCheck;
      autoDebitedCash += debitCheck;
      let remDue = accrued - debitCheck;
      let debitClean = 0;
      if (remDue > 0 && raw.autoCleanFallback && cleanCash > 0) {
        debitClean = Math.min(cleanCash, remDue);
        cleanCash -= debitClean;
        autoDebitedCash += debitClean;
        remDue -= debitClean;
      }
      const totalDebit = debitCheck + debitClean;
      const loanPledge = safeNonNeg(raw.pledgedOffshore);

      if (remDue <= 0) {
        if (raw.kind === 'swiss_lombard' && loanPledge > 0) {
          offshorePledged = Math.max(0, offshorePledged - loanPledge);
        }
        scoreDelta += CREDIT_SCORE_CONFIG.onTimePayoffGain;
        repaidCount += 1;
        logs.push({
          type: 'success',
          ar: `تم سداد ${raw.kind === 'swiss_lombard' ? 'قرض لومبارد السويسري' : 'قرضك البنكي'} تلقائيًا عند الاستحقاق ($${formatUsd(totalDebit)} • +${CREDIT_SCORE_CONFIG.onTimePayoffGain} تصنيف ائتماني).`,
          en: `${raw.kind === 'swiss_lombard' ? 'Swiss Lombard' : 'Bank Credit Line'} settled at maturity ($${formatUsd(totalDebit)} • +${CREDIT_SCORE_CONFIG.onTimePayoffGain} Credit Score).`,
        });
        ledgerEntries.push({
          category: 'finance',
          kind: 'bank_credit_paid_off',
          cityId: state.cityId,
          cashDelta: -totalDebit,
          titleAr: `تسوية ${raw.kind === 'swiss_lombard' ? 'لومبارد' : 'قرض بنكي'} عند الاستحقاق (-$${formatUsd(totalDebit)})`,
          titleEn: `${raw.kind === 'swiss_lombard' ? 'Swiss Lombard' : 'Bank Credit'} Settled (-$${formatUsd(totalDebit)})`,
          detailAr: 'تم السداد بالكامل عند الاستحقاق بدون تعثّر',
          detailEn: 'Settled cleanly at maturity',
          severity: 'positive',
        });
      } else if (raw.kind === 'swiss_lombard') {
        // Swiss Private Margin Liquidation: sells pledged offshore collateral (+5% fee) with 0% Suspicion & 0 FBI WP!
        const liqFee = Math.round(remDue * CREDIT_SCORE_CONFIG.lombardLiquidationFeeRate);
        const totalSeize = Math.min(offshore, remDue + liqFee);
        offshore = Math.max(0, offshore - totalSeize);
        offshorePledged = Math.max(0, offshorePledged - loanPledge);
        scoreDelta += CREDIT_SCORE_CONFIG.lombardLiquidationPenalty;
        defaultCount += 1;
        logs.push({
          type: 'warn',
          ar: `تصفية رهن لومبارد السويسري: صودِر $${formatUsd(totalSeize)} من الأوفشور المرهون (شامل +5% رسوم) لتغطية العجز — سرّية سويسرية تامة (0% شك، 0 FBI).`,
          en: `Swiss Lombard Margin Call: Liquidated $${formatUsd(totalSeize)} from pledged Offshore (+5% fee) — private settlement (0% Suspicion, 0 FBI WP).`,
        });
        ledgerEntries.push({
          category: 'finance',
          kind: 'swiss_lombard_liquidated',
          cityId: state.cityId,
          cashDelta: -(totalDebit + totalSeize),
          titleAr: `تصفية ضمان لومبارد السويسري (-$${formatUsd(totalSeize)})`,
          titleEn: `Swiss Lombard Collateral Liquidated (-$${formatUsd(totalSeize)})`,
          detailAr: 'تسوية سويسرية خاصة بدون بلاغ فيدرالي أو شك مالي',
          detailEn: 'Private Swiss liquidation with 0 FBI report & 0 Suspicion',
          severity: 'warn',
        });
      } else {
        bankDefaulted = true;
        lien += remDue;
        scoreDelta += CREDIT_SCORE_CONFIG.bankDefaultPenalty;
        defaultCount += 1;
        nextSusp = clamp(roundTo(nextSusp + BANK_CREDIT_CONFIG.defaultSuspicionJump, 1), 0, 100);
        wpAdd += Math.round(BANK_CREDIT_CONFIG.defaultFbiWpBase * diff.wantedGainMult);
        logs.push({
          type: 'danger',
          ar: `تعثّر قرض بنكي! فُرض حجز بنكي بمبلغ $${formatUsd(remDue)} وقفز الشك المالي +${BANK_CREDIT_CONFIG.defaultSuspicionJump}% مع بلاغ فيدرالي للـ FBI (${CREDIT_SCORE_CONFIG.bankDefaultPenalty} تصنيف ائتماني).`,
          en: `BANK CREDIT DEFAULT! A $${formatUsd(remDue)} Bank Lien was placed, Suspicion jumped +${BANK_CREDIT_CONFIG.defaultSuspicionJump}%, and the bank filed an FBI report (${CREDIT_SCORE_CONFIG.bankDefaultPenalty} Credit Score).`,
        });
        ledgerEntries.push({
          category: 'finance',
          kind: 'bank_credit_default',
          cityId: state.cityId,
          cashDelta: totalDebit > 0 ? -totalDebit : undefined,
          suspicionDelta: BANK_CREDIT_CONFIG.defaultSuspicionJump,
          titleAr: `تعثّر قرض بنكي وحجز ($${formatUsd(remDue)})`,
          titleEn: `Bank Credit Default & Lien ($${formatUsd(remDue)})`,
          detailAr: `سُحب $${formatUsd(totalDebit)} • حجز متبقٍ $${formatUsd(remDue)} • +${BANK_CREDIT_CONFIG.defaultSuspicionJump}% شك`,
          detailEn: `Debited $${formatUsd(totalDebit)} • Lien $${formatUsd(remDue)} • +${BANK_CREDIT_CONFIG.defaultSuspicionJump}% Suspicion`,
          severity: 'danger',
        });
      }
    } else {
      remainingLoans.push({ ...raw, remainingBalance: accrued });
    }
  }

  let nextBank = {
    ...state.bank,
    checking,
    offshore,
    offshorePledged: Math.min(offshore, offshorePledged),
    creditLoans: remainingLoans,
    bankLienAmount: lien,
  };
  if (scoreDelta !== 0 || repaidCount > 0 || defaultCount > 0) {
    const curHist = nextBank.creditHistory || { repaidOnTime: 0, defaults: 0 };
    const nextScore = Math.round(
      clamp(
        getPlayerCreditScore({ bank: nextBank }) + scoreDelta,
        CREDIT_SCORE_CONFIG.minScore,
        CREDIT_SCORE_CONFIG.maxScore
      )
    );
    nextBank = {
      ...nextBank,
      creditScore: nextScore,
      creditHistory: {
        repaidOnTime: curHist.repaidOnTime + repaidCount,
        defaults: curHist.defaults + defaultCount,
      },
    };
  }

  let next: GameState = {
    ...state,
    cleanCash,
    suspicion: nextSusp,
    bank: nextBank,
  };

  if (wpAdd > 0) {
    next = addWantedPoints(next, wpAdd, {
      identifyOnAdd: true,
      frontCoverApplies: false,
      actorId,
      agency: 'fbi',
    });
  }

  let seq = safeNonNegInt(next.logSeq);
  const nextLog = [...(next.pagerLog || [])];
  for (const lg of logs) {
    seq += 1;
    nextLog.unshift({
      id: `log-${next.day}-${seq}`,
      day: next.day,
      type: lg.type,
      textAr: lg.ar,
      textEn: lg.en,
    });
  }
  next = { ...next, logSeq: seq, pagerLog: nextLog.slice(0, 80) };

  for (const le of ledgerEntries) {
    next = recordLedger(next, le);
  }

  return { nextState: next, autoDebitedCash, bankDefaulted };
}

// ============================================================================
// YOUR LOAN SHARK DESK (Custom Underworld Lending: Amount, Term & Interest Rate)
// ============================================================================

export interface BorrowerTierSpec {
  id: BorrowerTierId;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  minRank: number;
  minAmount: number;
  maxAmount: number;
  maxDailyRate: number;
  baseDefaultPct: number;
  sampleNamesAr: readonly string[];
  sampleNamesEn: readonly string[];
}

export const BORROWER_TIERS: Record<BorrowerTierId, BorrowerTierSpec> = {
  merchant: {
    id: 'merchant',
    nameAr: 'تاجر محلي',
    nameEn: 'Local Merchant',
    descAr: 'رتبة R1+ • مخاطرة منخفضة • تمويل حتى $250K',
    descEn: 'Rank 1+ • Low risk • Financing up to $250K',
    minRank: 1,
    minAmount: 1_000,
    maxAmount: 250_000,
    maxDailyRate: 0.028,
    baseDefaultPct: 12,
    sampleNamesAr: ['أبو طارق للاستيراد', 'محل مجوهرات البرونكس', 'مخازن روسو الغذائية', 'ورشة سالفاتوري'],
    sampleNamesEn: ['Bronx Pawn & Gold', 'Russo Wholesale Foods', 'Salvatore Auto Shop', 'Eastside Electronics'],
  },
  broker: {
    id: 'broker',
    nameAr: 'سمسار ومستثمر',
    nameEn: 'Nightlife Broker',
    descAr: 'رتبة R3+ • مخاطرة متوسطة • تمويل حتى $2M',
    descEn: 'Rank 3+ • Medium risk • Deals up to $2M',
    minRank: 3,
    minAmount: 5_000,
    maxAmount: 2_000_000,
    maxDailyRate: 0.036,
    baseDefaultPct: 20,
    sampleNamesAr: ['نادي المخمل الليلي', 'سمسار رهانات مانهاتن', 'مُنظّم طاولات فيغاس', 'وسيط يخت ميامي'],
    sampleNamesEn: ['Velvet Room Promoter', 'Manhattan Sportsbook', 'High-Roller Fixer', 'Miami Marina Broker'],
  },
  crew: {
    id: 'crew',
    nameAr: 'عصابة صاعدة',
    nameEn: 'Syndicate Crew',
    descAr: 'رتبة R5+ • مخاطرة عالية • حتى $15M + ملفات ضغط',
    descEn: 'Rank 5+ • High risk • Up to $15M + Kompromat collateral',
    minRank: 5,
    minAmount: 15_000,
    maxAmount: 15_000_000,
    maxDailyRate: 0.045,
    baseDefaultPct: 28,
    sampleNamesAr: ['خلية أرصفة أنتويرب', 'عصابة أنفاق الحدود', 'ذئاب الشارع الشرقي', 'مجموعة الصقر الأسود'],
    sampleNamesEn: ['Dockside Runners Crew', 'Border Tunnel Syndicate', 'Eastside Wolves', 'Black Hawk Crew'],
  },
  cartel: {
    id: 'cartel',
    nameAr: 'كارتيل إقليمي',
    nameEn: 'Mega-Cartel',
    descAr: 'رتبة R7+ • تمويل ضخم حتى $50M • مخاطر FBI وملفات T3',
    descEn: 'Rank 7+ • Heavy financing up to $50M • High risk & FBI Kompromat',
    minRank: 7,
    minAmount: 100_000,
    maxAmount: 50_000_000,
    maxDailyRate: 0.055,
    baseDefaultPct: 36,
    sampleNamesAr: ['تحالف شحن المحيط الهادئ', 'كارتيل ميناء روتردام', 'اتحاد ذهب زيورخ السري', 'نقابة جبال الأنديز'],
    sampleNamesEn: ['Pacific Freight Syndicate', 'Rotterdam Port Cartel', 'Zurich Shadow Consortium', 'Andes Sovereign Cartel'],
  },
};

export const PLAYER_LENDING_CONFIG = {
  minTermDays: 7,
  maxTermDays: 90,
  minInterestPct: 1,
  maxInterestPct: 250,
  maxExtensionsPerLoan: 3,
  extensionFeeRatio: 0.5,
  extensionExtraDays: 7,
  extensionExtraRiskPct: 15,
  doubleDownFeeRatio: 1.0,
  doubleDownExtraDays: 10,
  doubleDownExtraRiskPct: 24,
  enforceHeatMin: 8,
  enforceHeatMax: 18,
  enforceInfamyDelta: -18,
  seizeCashRatio: 0.45,
  /** Rank-indexed global active principal exposure caps (R1..R10, hard ceiling $150M). */
  portfolioCapByRank: [
    250_000,
    500_000,
    2_500_000,
    6_000_000,
    20_000_000,
    45_000_000,
    100_000_000,
    150_000_000,
    150_000_000,
    150_000_000,
  ] as readonly number[],
} as const;

export function getMaxActivePlayerLoans(state: GameState): number {
  const rank = normalizeReputationState(state.reputation).rank;
  return Math.min(6, 2 + Math.floor(rank * 0.5));
}

export function getMaxLendingPortfolioCap(state: GameState): number {
  const rank = normalizeReputationState(state.reputation).rank;
  const idx = clamp(rank - 1, 0, PLAYER_LENDING_CONFIG.portfolioCapByRank.length - 1);
  return PLAYER_LENDING_CONFIG.portfolioCapByRank[idx] ?? 150_000_000;
}

export function getActiveLendingPortfolioExposure(state: GameState): number {
  const contracts = state.bank?.lendingContracts || [];
  return contracts.reduce((sum, c) => sum + safeNonNeg(c.principal), 0);
}

export interface LendingRoutingSpec {
  dest: LendingAccountId;
  feeRate: number;
  suspicionDelta: number;
  unlocked: boolean;
  labelAr: string;
  labelEn: string;
}

export function getLendingRoutingSpec(
  state: GameState,
  dest: LendingAccountId = 'dirty',
  fundingSource: LendingFundingSource = 'local'
): LendingRoutingSpec {
  const frontLvl = Math.max(0, safeNonNegInt(state.frontLevel));
  const diff = getDifficultyConfig(state.difficulty);

  if (dest === 'clean') {
    const feeRate = roundTo(Math.max(0.03, 0.08 - frontLvl * 0.01), 3);
    return {
      dest,
      feeRate,
      suspicionDelta: Math.round(4 * diff.suspicionMult),
      unlocked: true,
      labelAr: 'كاش نظيف',
      labelEn: 'Clean Cash',
    };
  }
  if (dest === 'checking') {
    const feeRate = roundTo(Math.max(0.02, 0.06 - frontLvl * 0.008), 3);
    return {
      dest,
      feeRate,
      suspicionDelta: Math.round(5 * diff.suspicionMult),
      unlocked: true,
      labelAr: 'الحساب الجاري',
      labelEn: 'Checking',
    };
  }
  if (dest === 'offshore') {
    const baseFee = frontLvl >= 4 ? 0.04 : frontLvl >= 2 ? 0.06 : 0.08;
    const feeRate = fundingSource === 'offshore' ? roundTo(baseFee * 0.5, 3) : baseFee;
    return {
      dest,
      feeRate,
      suspicionDelta: Math.round(2 * diff.suspicionMult),
      unlocked: Boolean(state.bank?.offshoreUnlocked),
      labelAr: 'الأوفشور',
      labelEn: 'Offshore',
    };
  }
  return {
    dest: 'dirty',
    feeRate: 0,
    suspicionDelta: 0,
    unlocked: true,
    labelAr: 'كاش قذر',
    labelEn: 'Dirty Cash',
  };
}

function getAvailableLendingFunds(state: GameState, fundingSource: LendingFundingSource): number {
  if (fundingSource === 'offshore') {
    return state.bank?.offshoreUnlocked ? getUnpledgedOffshore(state) : 0;
  }
  return (
    safeNonNeg(state.dirtyCash) +
    safeNonNeg(state.cleanCash) +
    safeNonNeg(state.bank?.checking)
  );
}

function deductLendingFunds(
  state: GameState,
  amount: number,
  fundingSource: LendingFundingSource
): {
  dirtyCash: number;
  cleanCash: number;
  checking: number;
  offshore: number;
} {
  let dirtyCash = safeNonNeg(state.dirtyCash);
  let cleanCash = safeNonNeg(state.cleanCash);
  let checking = safeNonNeg(state.bank?.checking);
  let offshore = safeNonNeg(state.bank?.offshore);

  if (fundingSource === 'offshore') {
    offshore = Math.max(0, offshore - amount);
    return { dirtyCash, cleanCash, checking, offshore };
  }

  let rem = safeNonNeg(amount);
  const d = Math.min(dirtyCash, rem);
  dirtyCash -= d;
  rem -= d;
  const c = Math.min(cleanCash, rem);
  cleanCash -= c;
  rem -= c;
  if (rem > 0) {
    checking = Math.max(0, checking - rem);
  }
  return { dirtyCash, cleanCash, checking, offshore };
}

function creditRepaymentDestination(
  state: GameState,
  grossAmount: number,
  dest: LendingAccountId,
  fundingSource: LendingFundingSource
): {
  nextDirtyCash: number;
  nextCleanCash: number;
  nextChecking: number;
  nextOffshore: number;
  nextLastOffshoreInterestDay: number | undefined;
  nextSuspicion: number;
  netCredited: number;
  routingFee: number;
  suspicionDelta: number;
  overflowToDirty: number;
  extraWp: number;
  effectiveDest: LendingAccountId;
  destLabelAr: string;
  destLabelEn: string;
} {
  const effectiveDest: LendingAccountId =
    dest === 'offshore' && !state.bank?.offshoreUnlocked ? 'checking' : dest;
  const spec = getLendingRoutingSpec(state, effectiveDest, fundingSource);
  const safeGross = Math.round(safeNonNeg(grossAmount));

  let nextDirtyCash = safeNonNeg(state.dirtyCash);
  let nextCleanCash = safeNonNeg(state.cleanCash);
  let nextChecking = safeNonNeg(state.bank?.checking);
  let nextOffshore = safeNonNeg(state.bank?.offshore);
  let nextLastOffshoreInterestDay = state.bank?.lastOffshoreInterestDay;
  let routingFee = 0;
  let netCredited = safeGross;
  let overflowToDirty = 0;
  let extraSusp = 0;
  let extraWp = 0;

  if (effectiveDest === 'dirty') {
    nextDirtyCash += safeGross;
  } else {
    // B-02 Fix: Use authoritative worldEvents safe launder cap & charge routing fee ONLY on washed portion (never on overflow!)
    const offshoreRoundTrip = fundingSource === 'offshore' && effectiveDest === 'offshore';
    const safeCap = Math.max(5_000, getEffectiveDailyLaunderCap(state));
    const hardWashCap = offshoreRoundTrip ? safeGross : Math.round(safeCap * 3);
    const grossWashable = Math.min(safeGross, hardWashCap);
    overflowToDirty = Math.max(0, safeGross - grossWashable);
    routingFee = Math.round(grossWashable * spec.feeRate);
    const routedCleanAmt = Math.max(0, grossWashable - routingFee);
    netCredited = routedCleanAmt + overflowToDirty;

    if (!offshoreRoundTrip && routedCleanAmt > safeCap) {
      const diff = getDifficultyConfig(state.difficulty);
      const excessRatio = (routedCleanAmt - safeCap) / Math.max(1, safeCap);
      extraSusp = clamp(Math.round(excessRatio * 14 * diff.suspicionMult), 2, 34);
      if (excessRatio >= 1.0) {
        extraWp = clamp(Math.round(excessRatio * 35 * diff.wantedGainMult), 15, 110);
      }
    }

    if (effectiveDest === 'clean') {
      nextCleanCash += routedCleanAmt;
    } else if (effectiveDest === 'checking') {
      nextChecking += routedCleanAmt;
    } else {
      nextLastOffshoreInterestDay = computeWeightedOffshoreInterestClock(
        nextOffshore,
        nextLastOffshoreInterestDay,
        routedCleanAmt,
        state.day
      );
      nextOffshore += routedCleanAmt;
    }
    if (overflowToDirty > 0) {
      nextDirtyCash += overflowToDirty;
    }
  }

  const totalSuspAdd = spec.suspicionDelta + extraSusp;
  const nextSuspicion = clamp(
    roundTo(safeNonNeg(state.suspicion) + totalSuspAdd, 1),
    0,
    100
  );

  return {
    nextDirtyCash,
    nextCleanCash,
    nextChecking,
    nextOffshore,
    nextLastOffshoreInterestDay,
    nextSuspicion,
    netCredited,
    routingFee,
    suspicionDelta: totalSuspAdd,
    overflowToDirty,
    extraWp,
    effectiveDest,
    destLabelAr: spec.labelAr,
    destLabelEn: spec.labelEn,
  };
}

export interface PlayerLendingPreview {
  canIssue: boolean;
  lockReasonAr: string;
  lockReasonEn: string;
  tier: BorrowerTierSpec;
  amount: number;
  termDays: number;
  interestPct: number;
  maxAcceptablePct: number;
  totalDue: number;
  netReturn: number;
  routingFee: number;
  routingFeePct: number;
  suspicionDelta: number;
  repaymentDest: LendingAccountId;
  fundingSource: LendingFundingSource;
  availableFunds: number;
  expectedProfit: number;
  defaultRiskPct: number;
  activeCount: number;
  maxActive: number;
  activeExposure: number;
  portfolioCap: number;
  availablePortfolio: number;
  safeWashCap: number;
  estOverflowToDirty: number;
  estExtraSuspicion: number;
  estExtraWp: number;
}

export interface PlayerLendingOptions {
  repaymentDest?: LendingAccountId;
  fundingSource?: LendingFundingSource;
  structure?: LendingStructure;
  collateralType?: LendingCollateralType;
  retainerFighters?: number;
  entityKind?: LendingEntityKind;
  entityId?: string;
  borrowerNameAr?: string;
  borrowerNameEn?: string;
  riskDelta?: number;
}

export function getPlayerLendingPreview(
  state: GameState,
  tierId: BorrowerTierId,
  requestedAmount: number,
  requestedTermDays: number,
  requestedInterestPct: number,
  opts?: PlayerLendingOptions
): PlayerLendingPreview {
  const tier = BORROWER_TIERS[tierId] || BORROWER_TIERS.merchant;
  const cfg = PLAYER_LENDING_CONFIG;
  const activeContracts = state.bank?.lendingContracts || [];
  const maxActive = getMaxActivePlayerLoans(state);
  const repaymentDest: LendingAccountId = opts?.repaymentDest || 'dirty';
  const fundingSource: LendingFundingSource = opts?.fundingSource === 'offshore' ? 'offshore' : 'local';
  const structure: LendingStructure = opts?.structure === 'weekly_vig' ? 'weekly_vig' : 'bullet';
  const collateralType: LendingCollateralType = opts?.collateralType || 'unsecured';
  const freeEnf = safeNonNegInt(getAvailableEnforcers(state));
  const retainerFighters =
    collateralType === 'enforcer_retainer'
      ? clamp(safeNonNegInt(opts?.retainerFighters, 1), 0, Math.min(5, freeEnf))
      : 0;

  const amount = Math.max(0, Math.floor(Number.isFinite(requestedAmount) ? requestedAmount : 0));
  const termDays = Math.max(0, Math.floor(Number.isFinite(requestedTermDays) ? requestedTermDays : 0));
  const interestPct = Math.max(
    0,
    Math.round(Number.isFinite(requestedInterestPct) ? requestedInterestPct : 0)
  );

  const rank = normalizeReputationState(state.reputation).rank;
  const activeExposure = getActiveLendingPortfolioExposure(state);
  const portfolioCap = getMaxLendingPortfolioCap(state);
  const availablePortfolio = Math.max(0, portfolioCap - activeExposure);

  const clampedTermForRate = clamp(termDays || cfg.minTermDays, cfg.minTermDays, cfg.maxTermDays);
  const collateralRateOffset =
    collateralType === 'cargo_precursors'
      ? -5
      : collateralType === 'kompromat'
      ? -3
      : 0;
  const uw = getPlayerUnderworldAlignment(state);
  // v6.0.1 Predatory Loan Shark Desk: Infamy & Enforcers let ruthless sharks push punitive rates up to 250%
  const intimidationBonus =
    (uw.isApexInfamy ? 45 : uw.side === 'infamy' ? uw.level * 8 : 0) +
    Math.min(30, freeEnf * 2);
  const maxAcceptablePct = clamp(
    Math.round(
      Math.pow(clampedTermForRate, 0.9) * tier.maxDailyRate * 100 +
        12 +
        intimidationBonus +
        collateralRateOffset
    ),
    cfg.minInterestPct,
    cfg.maxInterestPct
  );

  const greedExcess = Math.max(0, interestPct - Math.round(maxAcceptablePct * 0.45));
  const sizeRatio = clamp(amount / Math.max(1, tier.maxAmount), 0, 1);
  const sizeRisk = Math.round(Math.pow(sizeRatio, 0.45) * 14);
  const termRisk = Math.min(18, Math.round(Math.log2(1 + clampedTermForRate / 7) * 4.0));
  const enfDeterrence = Math.min(14, Math.round(freeEnf * 1.8));
  const infamyDeterrence = uw.isApexInfamy ? 4 : uw.side === 'infamy' ? Math.min(3, uw.level) : 0;
  const honorRiskBonus = uw.side === 'honor' ? Math.min(5, uw.level) : 0;
  const vigBonus = structure === 'weekly_vig' ? 6 : 0;
  const collateralRiskBonus =
    collateralType === 'cargo_precursors'
      ? 4
      : collateralType === 'enforcer_retainer'
      ? Math.min(16, retainerFighters * 3)
      : 0;
  const dealRiskDelta = typeof opts?.riskDelta === 'number' && Number.isFinite(opts.riskDelta) ? opts.riskDelta : 0;
  const defaultRiskPct = clamp(
    Math.round(
      tier.baseDefaultPct +
        greedExcess * 0.85 +
        sizeRisk +
        termRisk +
        dealRiskDelta -
        enfDeterrence -
        infamyDeterrence -
        honorRiskBonus -
        vigBonus -
        collateralRiskBonus
    ),
    6,
    82
  );

  const routing = getLendingRoutingSpec(state, repaymentDest, fundingSource);
  const totalDue = Math.round(amount * (1 + interestPct / 100));
  const simCredit = creditRepaymentDestination(state, totalDue, repaymentDest, fundingSource);
  const routingFee = simCredit.routingFee;
  const netReturn = simCredit.netCredited;
  const expectedProfit = netReturn - amount;
  const availableFunds = getAvailableLendingFunds(state, fundingSource);
  const bankOwed = getTotalBankCreditOwed(state);
  const safeWashCap = Math.max(5_000, getEffectiveDailyLaunderCap(state));
  const estOverflowToDirty = simCredit.overflowToDirty;
  const estExtraSuspicion = Math.max(0, simCredit.suspicionDelta - routing.suspicionDelta);
  const estExtraWp = simCredit.extraWp;

  let lockReasonAr = '';
  let lockReasonEn = '';
  if (isActionCrisisLocked(state) || isLayingLow(state)) {
    lockReasonAr = 'الإقراض متوقف أثناء الأزمات أو الاختفاء.';
    lockReasonEn = 'Lending unavailable during crises or Go Dark.';
  } else if (rank < tier.minRank) {
    lockReasonAr = `فئة «${tier.nameAr}» تتطلب الرتبة R${tier.minRank}+ (رتبتك الحالية R${rank}).`;
    lockReasonEn = `${tier.nameEn} tier requires Rank ${tier.minRank}+ (current: R${rank}).`;
  } else if (activeContracts.length >= maxActive) {
    lockReasonAr = `بلغت الحد الأقصى لعقود الإقراض النشطة (${maxActive}).`;
    lockReasonEn = `Active lending cap reached (${maxActive}).`;
  } else if (fundingSource === 'offshore' && !state.bank?.offshoreUnlocked) {
    lockReasonAr = 'افتح حساب الأوفشور أولاً للتمويل منه.';
    lockReasonEn = 'Unlock your Offshore Vault first to fund from it.';
  } else if (repaymentDest === 'offshore' && !state.bank?.offshoreUnlocked) {
    lockReasonAr = 'افتح حساب الأوفشور أولاً لاستقبال السداد فيه.';
    lockReasonEn = 'Unlock your Offshore Vault first to receive repayments there.';
  } else if (
    fundingSource === 'local' &&
    repaymentDest === 'offshore' &&
    bankOwed > 0 &&
    Math.max(0, availableFunds - bankOwed) < amount
  ) {
    lockReasonAr = `لا يمكن تمرير أموال قرض بنكي نشط ($${formatUsd(bankOwed)}) إلى الأوفشور عبر الإقراض.`;
    lockReasonEn = `Cannot tunnel borrowed Bank Credit ($${formatUsd(bankOwed)}) into Offshore via Lending.`;
  } else if (amount < tier.minAmount || amount > tier.maxAmount) {
    lockReasonAr = `نطاق القرض لهذه الفئة: $${formatUsd(tier.minAmount)} – $${formatUsd(tier.maxAmount)}.`;
    lockReasonEn = `Loan range for this tier: $${formatUsd(tier.minAmount)} – $${formatUsd(tier.maxAmount)}.`;
  } else if (amount > availablePortfolio) {
    lockReasonAr = `تجاوزت سقف محفظة الإقراض النشطة لرتبتك ($${formatUsd(portfolioCap)} • المتاح $${formatUsd(availablePortfolio)}).`;
    lockReasonEn = `Exceeds your Rank ${rank} active lending portfolio cap ($${formatUsd(portfolioCap)} • $${formatUsd(availablePortfolio)} left).`;
  } else if (amount > availableFunds) {
    lockReasonAr =
      fundingSource === 'offshore'
        ? `تحتاج $${formatUsd(amount)} في الأوفشور (المتاح $${formatUsd(availableFunds)}).`
        : `تحتاج $${formatUsd(amount)} سيولة (قذر + نظيف + جاري = $${formatUsd(availableFunds)}).`;
    lockReasonEn =
      fundingSource === 'offshore'
        ? `Need $${formatUsd(amount)} in Offshore (Available $${formatUsd(availableFunds)}).`
        : `Need $${formatUsd(amount)} liquid funds (Dirty + Clean + Checking = $${formatUsd(availableFunds)}).`;
  } else if (termDays < cfg.minTermDays || termDays > cfg.maxTermDays) {
    lockReasonAr = `المدة يجب أن تكون بين ${cfg.minTermDays} و${cfg.maxTermDays} يومًا.`;
    lockReasonEn = `Term must be between ${cfg.minTermDays} and ${cfg.maxTermDays} days.`;
  } else if (interestPct < cfg.minInterestPct || interestPct > maxAcceptablePct) {
    lockReasonAr = `الفائدة المقبولة لهذه المدة (${termDays}ي): ${cfg.minInterestPct}% – ${maxAcceptablePct}%.`;
    lockReasonEn = `Acceptable rate for ${termDays}d term: ${cfg.minInterestPct}% – ${maxAcceptablePct}%.`;
  }

  return {
    canIssue: lockReasonEn === '',
    lockReasonAr,
    lockReasonEn,
    tier,
    amount,
    termDays,
    interestPct,
    maxAcceptablePct,
    totalDue,
    netReturn,
    routingFee,
    routingFeePct: Math.round(routing.feeRate * 100),
    suspicionDelta: routing.suspicionDelta,
    repaymentDest,
    fundingSource,
    availableFunds,
    expectedProfit,
    defaultRiskPct,
    activeCount: activeContracts.length,
    maxActive,
    activeExposure,
    portfolioCap,
    availablePortfolio,
    safeWashCap,
    estOverflowToDirty,
    estExtraSuspicion,
    estExtraWp,
  };
}

export function issuePlayerLoan(
  state: GameState,
  tierId: BorrowerTierId,
  requestedAmount: number,
  requestedTermDays: number,
  requestedInterestPct: number,
  opts?: PlayerLendingOptions
): GameState {
  const prev = getPlayerLendingPreview(
    state,
    tierId,
    requestedAmount,
    requestedTermDays,
    requestedInterestPct,
    opts
  );
  if (!prev.canIssue) return state;

  const r = nextRand(state.prngState);
  const nameIdx = Math.floor(r.value * prev.tier.sampleNamesEn.length) % prev.tier.sampleNamesEn.length;
  const structure: LendingStructure = opts?.structure === 'weekly_vig' ? 'weekly_vig' : 'bullet';
  const collateralType: LendingCollateralType = opts?.collateralType || 'unsecured';
  const freeEnf = safeNonNegInt(getAvailableEnforcers(state));
  const retainerFighters =
    collateralType === 'enforcer_retainer'
      ? clamp(safeNonNegInt(opts?.retainerFighters, 1), 0, Math.min(5, freeEnf))
      : 0;
  const entityKind: LendingEntityKind = opts?.entityKind || 'street';
  const contract: PlayerLoanContract = {
    id: `plloan_${state.day}_${(r.nextState >>> 0) % 100_000}`,
    borrowerTier: prev.tier.id,
    borrowerNameAr: opts?.borrowerNameAr || prev.tier.sampleNamesAr[nameIdx],
    borrowerNameEn: opts?.borrowerNameEn || prev.tier.sampleNamesEn[nameIdx],
    principal: prev.amount,
    interestRate: prev.interestPct / 100,
    totalDue: prev.totalDue,
    termDays: prev.termDays,
    startDay: state.day,
    dueDay: state.day + prev.termDays,
    defaultRiskPct: prev.defaultRiskPct,
    status: 'active',
    extensionsUsed: 0,
    repaymentDest: prev.repaymentDest,
    fundingSource: prev.fundingSource,
    structure,
    collateralType,
    ...(retainerFighters > 0 ? { retainerFighters } : {}),
    entityKind,
    ...(opts?.entityId ? { entityId: opts.entityId } : {}),
    ...(structure === 'weekly_vig' ? { lastVigPaidDay: state.day } : {}),
  };

  const deducted = deductLendingFunds(state, contract.principal, prev.fundingSource);
  const routing = getLendingRoutingSpec(state, prev.repaymentDest, prev.fundingSource);

  let nextRivals = state.rivals;
  let nextSynWorld = state.syndicateWorld;
  if (entityKind === 'don' && opts?.entityId) {
    nextRivals = state.rivals.map((rv) =>
      rv.id === opts.entityId ? { ...rv, relation: Math.min(100, rv.relation + 12) } : rv
    );
    nextSynWorld = syncRivalsToSyndicateWorld(state.syndicateWorld, nextRivals);
    // v6.9.0 Grand Symmetry: Borrowing Don genuinely receives the loaned principal into liquid cash!
    const creditedDon = adjustSyndicateDonTreasury(nextRivals, nextSynWorld, opts.entityId, contract.principal, {
      affectNetWorth: false,
    });
    nextRivals = creditedDon.rivals;
    nextSynWorld = creditedDon.syndicateWorld;
  }

  let next: GameState = {
    ...state,
    prngState: r.nextState,
    dirtyCash: deducted.dirtyCash,
    cleanCash: deducted.cleanCash,
    rivals: nextRivals,
    syndicateWorld: nextSynWorld,
    bank: {
      ...state.bank,
      checking: deducted.checking,
      offshore: deducted.offshore,
      lendingContracts: [...(state.bank.lendingContracts || []), contract],
    },
  };

  if (prev.interestPct <= Math.max(10, Math.round(prev.maxAcceptablePct * 0.45))) {
    next = shiftUnderworldRep(
      next,
      8,
      `إقراض رحيم لـ ${contract.borrowerNameAr} (${prev.interestPct}%)`,
      `Fair-rate syndicate loan to ${contract.borrowerNameEn} (${prev.interestPct}%)`
    );
  } else if (prev.interestPct >= Math.max(25, Math.round(prev.maxAcceptablePct * 0.8))) {
    next = shiftUnderworldRep(
      next,
      -12,
      `إقراض بفائدة قاسية لـ ${contract.borrowerNameAr} (${prev.interestPct}%)`,
      `Predatory street loan to ${contract.borrowerNameEn} (${prev.interestPct}%)`
    );
  }

  const nextSeq = safeNonNegInt(next.logSeq) + 1;
  next = {
    ...next,
    logSeq: nextSeq,
    pagerLog: [
      {
        id: `log-${next.day}-${nextSeq}`,
        day: next.day,
        type: 'info' as const,
        textAr: `أقرضت ${contract.borrowerNameAr} مبلغ $${formatUsd(contract.principal)} لمدة ${contract.termDays}ي ← السداد إلى ${routing.labelAr} (صافي $${formatUsd(prev.netReturn)} • تعثّر ${contract.defaultRiskPct}%).`,
        textEn: `Issued $${formatUsd(contract.principal)} loan to ${contract.borrowerNameEn} (${contract.termDays}d) → Repays to ${routing.labelEn} (Net $${formatUsd(prev.netReturn)} • ${contract.defaultRiskPct}% default risk).`,
      },
      ...(next.pagerLog || []),
    ].slice(0, 80),
  };

  return recordLedger(next, {
    category: 'finance',
    kind: 'player_loan_issue',
    cityId: state.cityId,
    cashDelta: -contract.principal,
    titleAr: `إصدار قرض: ${contract.borrowerNameAr} (-$${formatUsd(contract.principal)})`,
    titleEn: `Issued Loan: ${contract.borrowerNameEn} (-$${formatUsd(contract.principal)})`,
    detailAr: `فائدة ${prev.interestPct}% لمدة ${contract.termDays}ي • السداد إلى ${routing.labelAr} (صافي $${formatUsd(prev.netReturn)})`,
    detailEn: `${prev.interestPct}% for ${contract.termDays}d • Repays to ${routing.labelEn} (Net $${formatUsd(prev.netReturn)})`,
    severity: 'neutral',
  });
}

export function processDailyPlayerLendingTick(
  state: GameState,
  actorId: string = 'player'
): {
  nextState: GameState;
  repaidCashTotal: number;
  repaidByDest: Record<LendingAccountId, number>;
} {
  const emptyByDest: Record<LendingAccountId, number> = { dirty: 0, clean: 0, checking: 0, offshore: 0 };
  const contracts = state.bank?.lendingContracts || [];
  if (contracts.length === 0) return { nextState: state, repaidCashTotal: 0, repaidByDest: emptyByDest };

  let rng = state.prngState;
  let cur: GameState = state;
  let repaidCashTotal = 0;
  const repaidByDest: Record<LendingAccountId, number> = { dirty: 0, clean: 0, checking: 0, offshore: 0 };
  let rpGain = 0;
  const remaining: PlayerLoanContract[] = [];
  const logs: Array<{ type: PagerMessage['type']; ar: string; en: string }> = [];
  const ledgerEntries: LedgerEntryInput[] = [];

  for (const c of contracts) {
    if (c.status === 'active' && cur.day >= c.dueDay) {
      const roll = nextRand(rng);
      rng = roll.nextState;
      // v6.9.0 Grand Symmetry: Borrowing Don defaults for real if genuinely insolvent; otherwise pays from real cash!
      const isDonBorrower = c.entityKind === 'don' && Boolean(c.entityId) && cur.rivals.some((rv) => rv.id === c.entityId);
      const donBorrowerCash = isDonBorrower ? getDonLiquidCash(cur.rivals, cur.syndicateWorld, c.entityId!) : Infinity;
      const insolventDon = isDonBorrower && donBorrowerCash < Math.round(c.totalDue * 0.25);
      const defaulted = insolventDon || roll.value * 100 < c.defaultRiskPct;
      if (!defaulted) {
        if (isDonBorrower && c.entityId) {
          const interestCost = Math.max(0, c.totalDue - c.principal);
          let nextRv = cur.rivals;
          let nextSw = cur.syndicateWorld;
          const pDeb = adjustSyndicateDonTreasury(nextRv, nextSw, c.entityId, -c.principal, {
            minFloor: 0,
            affectNetWorth: false,
          });
          nextRv = pDeb.rivals;
          nextSw = pDeb.syndicateWorld;
          if (interestCost > 0) {
            const iDeb = adjustSyndicateDonTreasury(nextRv, nextSw, c.entityId, -interestCost, {
              minFloor: 0,
              affectNetWorth: true,
            });
            nextRv = iDeb.rivals;
            nextSw = iDeb.syndicateWorld;
          }
          cur = { ...cur, rivals: nextRv, syndicateWorld: nextSw };
        }
        const dest: LendingAccountId = c.repaymentDest || 'dirty';
        const srcPool: LendingFundingSource = c.fundingSource || 'local';
        const credited = creditRepaymentDestination(cur, c.totalDue, dest, srcPool);
        cur = {
          ...cur,
          dirtyCash: credited.nextDirtyCash,
          cleanCash: credited.nextCleanCash,
          suspicion: credited.nextSuspicion,
          bank: {
            ...cur.bank,
            checking: credited.nextChecking,
            offshore: credited.nextOffshore,
            lastOffshoreInterestDay: credited.nextLastOffshoreInterestDay,
          },
        };
        if (credited.extraWp > 0) {
          cur = addWantedPoints(cur, credited.extraWp, {
            identifyOnAdd: false,
            frontCoverApplies: false,
            actorId,
            agency: 'fbi',
          });
        }
        repaidCashTotal += credited.netCredited;
        const routedCleanAmt = Math.max(0, credited.netCredited - credited.overflowToDirty);
        repaidByDest[credited.effectiveDest] += routedCleanAmt;
        if (credited.overflowToDirty > 0) {
          repaidByDest.dirty += credited.overflowToDirty;
        }
        const profit = credited.netCredited - c.principal;
        rpGain += Math.min(25, Math.max(4, Math.round(Math.max(0, profit) / 2_500)));
        const feeTagAr = credited.routingFee > 0 ? ` بعد رسوم $${formatUsd(credited.routingFee)}` : '';
        const feeTagEn = credited.routingFee > 0 ? ` after $${formatUsd(credited.routingFee)} fee` : '';
        logs.push({
          type: 'success',
          ar: `سدد ${c.borrowerNameAr} قرضه بالكامل إلى «${credited.destLabelAr}»! استلمت $${formatUsd(credited.netCredited)}${feeTagAr} (صافي ${profit >= 0 ? '+' : '-'}$${formatUsd(Math.abs(profit))}).`,
          en: `${c.borrowerNameEn} repaid in full to ${credited.destLabelEn}! Received $${formatUsd(credited.netCredited)}${feeTagEn} (${profit >= 0 ? '+' : '-'}$${formatUsd(Math.abs(profit))} net).`,
        });
        ledgerEntries.push({
          category: 'finance',
          kind: 'player_loan_repaid',
          cityId: cur.cityId,
          cashDelta: credited.netCredited,
          profit,
          titleAr: `تحصيل قرض (${credited.destLabelAr}): ${c.borrowerNameAr} (+$${formatUsd(credited.netCredited)})`,
          titleEn: `Loan Repaid (${credited.destLabelEn}): ${c.borrowerNameEn} (+$${formatUsd(credited.netCredited)})`,
          detailAr: `أصل $${formatUsd(c.principal)} • إجمالي $${formatUsd(c.totalDue)}${feeTagAr}`,
          detailEn: `Principal $${formatUsd(c.principal)} • Gross $${formatUsd(c.totalDue)}${feeTagEn}`,
          severity: 'positive',
        });
      } else {
        remaining.push({ ...c, status: 'defaulted' });
        logs.push({
          type: 'warn',
          ar: `تعثّر ${c.borrowerNameAr} عن سداد $${formatUsd(c.totalDue)}! افتح تبويب البنك لتحصيله بالقوة أو التمديد أو مصادرة الضمان.`,
          en: `${c.borrowerNameEn} DEFAULTED on $${formatUsd(c.totalDue)}! Open Bank → Loan Shark Desk to Enforce, Roll Over, or Seize Collateral.`,
        });
      }
    } else if (
      c.status === 'active' &&
      c.structure === 'weekly_vig' &&
      cur.day < c.dueDay &&
      cur.day - safeNonNegInt(c.lastVigPaidDay, c.startDay) >= 7
    ) {
      // Weekly Vig periodic interest installment (reduces remaining totalDue cleanly — zero free money!)
      const interestRem = Math.max(0, safeNonNeg(c.totalDue) - safeNonNeg(c.principal));
      const weeksLeft = Math.max(1, Math.ceil((c.dueDay - cur.day) / 7) + 1);
      const vigAmt = Math.min(interestRem, Math.max(50, Math.round(interestRem / weeksLeft)));
      if (vigAmt > 0) {
        let actualVigAmt = vigAmt;
        if (c.entityKind === 'don' && c.entityId && cur.rivals.some((rv) => rv.id === c.entityId)) {
          const vDeb = adjustSyndicateDonTreasury(cur.rivals, cur.syndicateWorld, c.entityId, -vigAmt, {
            minFloor: 0,
            affectNetWorth: true,
          });
          cur = { ...cur, rivals: vDeb.rivals, syndicateWorld: vDeb.syndicateWorld };
          actualVigAmt = Math.abs(vDeb.actualDelta);
        }
        if (actualVigAmt <= 0) {
          remaining.push({ ...c, lastVigPaidDay: cur.day });
          continue;
        }
        const dest: LendingAccountId = c.repaymentDest || 'dirty';
        const srcPool: LendingFundingSource = c.fundingSource || 'local';
        const vigCredited = creditRepaymentDestination(cur, actualVigAmt, dest, srcPool);
        cur = {
          ...cur,
          dirtyCash: vigCredited.nextDirtyCash,
          cleanCash: vigCredited.nextCleanCash,
          suspicion: vigCredited.nextSuspicion,
          bank: {
            ...cur.bank,
            checking: vigCredited.nextChecking,
            offshore: vigCredited.nextOffshore,
            lastOffshoreInterestDay: vigCredited.nextLastOffshoreInterestDay,
          },
        };
        if (vigCredited.extraWp > 0) {
          cur = addWantedPoints(cur, vigCredited.extraWp, {
            identifyOnAdd: false,
            frontCoverApplies: false,
            actorId,
            agency: 'fbi',
          });
        }
        repaidCashTotal += vigCredited.netCredited;
        const cleanVig = Math.max(0, vigCredited.netCredited - vigCredited.overflowToDirty);
        repaidByDest[vigCredited.effectiveDest] += cleanVig;
        if (vigCredited.overflowToDirty > 0) repaidByDest.dirty += vigCredited.overflowToDirty;
        logs.push({
          type: 'info',
          ar: `دفعة فائدة أسبوعية (Vig): استلمت +$${formatUsd(vigCredited.netCredited)} من ${c.borrowerNameAr}.`,
          en: `Weekly Vig collected: +$${formatUsd(vigCredited.netCredited)} interest payment from ${c.borrowerNameEn}.`,
        });
        ledgerEntries.push({
          category: 'finance',
          kind: 'player_loan_vig',
          cityId: cur.cityId,
          cashDelta: vigCredited.netCredited,
          profit: vigCredited.netCredited,
          titleAr: `فائدة أسبوعية (Vig): ${c.borrowerNameAr}`,
          titleEn: `Weekly Vig: ${c.borrowerNameEn}`,
          detailAr: `دفعة دورية إلى ${vigCredited.destLabelAr}`,
          detailEn: `Periodic vig routed to ${vigCredited.destLabelEn}`,
          severity: 'positive',
        });
        remaining.push({
          ...c,
          totalDue: Math.max(c.principal, c.totalDue - actualVigAmt),
          lastVigPaidDay: cur.day,
        });
      } else {
        remaining.push({ ...c, lastVigPaidDay: cur.day });
      }
    } else {
      remaining.push(c);
    }
  }

  let next: GameState = {
    ...cur,
    prngState: rng,
    bank: {
      ...cur.bank,
      lendingContracts: remaining,
    },
  };

  if (rpGain > 0) {
    next = awardReputation(
      next,
      rpGain,
      'تحصيل أرباح إقراض سري',
      'Collected underworld lending profits',
      { actorId }
    );
  }

  if (logs.length > 0) {
    let seq = safeNonNegInt(next.logSeq);
    const added: PagerMessage[] = logs.map((l) => {
      seq += 1;
      return { id: `log-${next.day}-${seq}`, day: next.day, type: l.type, textAr: l.ar, textEn: l.en };
    });
    next = { ...next, logSeq: seq, pagerLog: [...added, ...(next.pagerLog || [])].slice(0, 80) };
  }

  for (const entry of ledgerEntries) {
    next = recordLedger(next, entry, { totalBankYield: Math.max(0, entry.profit ?? 0) });
  }

  return { nextState: next, repaidCashTotal, repaidByDest };
}

export function resolveDefaultedLoan(
  state: GameState,
  loanId: string,
  action: DefaultLoanAction,
  actorId: string = 'player'
): GameState {
  if (isActionCrisisLocked(state) || isLayingLow(state)) return state;
  const contracts = state.bank?.lendingContracts || [];
  const loan = contracts.find((c) => c.id === loanId && c.status === 'defaulted');
  if (!loan) return state;

  const cfg = PLAYER_LENDING_CONFIG;
  const dest: LendingAccountId = loan.repaymentDest || 'dirty';
  const srcPool: LendingFundingSource = loan.fundingSource || 'local';

  if (action === 'write_off') {
    let next: GameState = {
      ...state,
      bank: {
        ...state.bank,
        lendingContracts: contracts.filter((c) => c.id !== loanId),
      },
    };
    next = shiftUnderworldRep(
      next,
      5,
      `شطب دين متعثر عن ${loan.borrowerNameAr} برحابة صدر`,
      `Wrote off defaulted debt of ${loan.borrowerNameEn} cleanly`
    );
    const nextSeq = safeNonNegInt(next.logSeq) + 1;
    next = {
      ...next,
      logSeq: nextSeq,
      pagerLog: [
        {
          id: `log-${next.day}-${nextSeq}`,
          day: next.day,
          type: 'info' as const,
          textAr: `شطبت عقد ${loan.borrowerNameAr} بهدوء (0 حرارة، 0 مطلوبية، +5 شرف).`,
          textEn: `Wrote off ${loan.borrowerNameEn}'s defaulted loan cleanly (0 Heat, 0 WP, +5 Honor).`,
        },
        ...(next.pagerLog || []),
      ].slice(0, 80),
    };
    return recordLedger(next, {
      category: 'finance',
      kind: 'player_loan_writeoff',
      cityId: state.cityId,
      profit: -loan.principal,
      titleAr: `شطب قرض متعثر: ${loan.borrowerNameAr}`,
      titleEn: `Loan Written Off: ${loan.borrowerNameEn}`,
      detailAr: 'إغلاق نظيف بلا حرارة أو مطلوبية (+5 شرف)',
      detailEn: 'Clean write-off with 0 Heat & 0 WP (+5 Honor)',
      severity: 'neutral',
    });
  }

  if (action === 'workout') {
    if (loan.extensionsUsed >= cfg.maxExtensionsPerLoan) return state;
    const upfrontGross = Math.max(100, Math.round(loan.principal * 0.25));
    const credited = creditRepaymentDestination(state, upfrontGross, dest, srcPool);
    const remPrincipal = Math.max(100, loan.principal - upfrontGross);
    const halvedInterest = Math.round(Math.max(0, loan.totalDue - loan.principal) * 0.5);
    const updated: PlayerLoanContract = {
      ...loan,
      principal: remPrincipal,
      totalDue: remPrincipal + halvedInterest,
      dueDay: state.day + 14,
      defaultRiskPct: clamp(loan.defaultRiskPct - 15, 6, 75),
      status: 'active',
      extensionsUsed: loan.extensionsUsed + 1,
    };
    let next: GameState = {
      ...state,
      dirtyCash: credited.nextDirtyCash,
      cleanCash: credited.nextCleanCash,
      suspicion: credited.nextSuspicion,
      bank: {
        ...state.bank,
        checking: credited.nextChecking,
        offshore: credited.nextOffshore,
        lastOffshoreInterestDay: credited.nextLastOffshoreInterestDay,
        lendingContracts: contracts.map((c) => (c.id === loanId ? updated : c)),
      },
    };
    if (credited.extraWp > 0) {
      next = addWantedPoints(next, credited.extraWp, {
        identifyOnAdd: false,
        frontCoverApplies: false,
        actorId,
        agency: 'fbi',
      });
    }
    next = shiftUnderworldRep(
      next,
      12,
      `تسوية عادلة لإنقاذ دين ${loan.borrowerNameAr}`,
      `Fair workout restructuring for ${loan.borrowerNameEn}`
    );
    const nextSeq = safeNonNegInt(next.logSeq) + 1;
    next = {
      ...next,
      logSeq: nextSeq,
      pagerLog: [
        {
          id: `log-${next.day}-${nextSeq}`,
          day: next.day,
          type: 'success' as const,
          textAr: `تسوية إنقاذ عادلة مع ${loan.borrowerNameAr}: استلمت +$${formatUsd(credited.netCredited)} مقدمًا وخُفض خطر التعثر -15% لمدة +14ي (+12 شرف).`,
          textEn: `Fair Workout with ${loan.borrowerNameEn}: Collected +$${formatUsd(credited.netCredited)} upfront, -15% default risk, +14d term (+12 Honor).`,
        },
        ...(next.pagerLog || []),
      ].slice(0, 80),
    };
    return recordLedger(next, {
      category: 'finance',
      kind: 'player_loan_workout',
      cityId: state.cityId,
      cashDelta: credited.netCredited,
      titleAr: `تسوية إنقاذ قرض: ${loan.borrowerNameAr} (+$${formatUsd(credited.netCredited)})`,
      titleEn: `Fair Loan Workout: ${loan.borrowerNameEn} (+$${formatUsd(credited.netCredited)})`,
      detailAr: 'دفعة 25% فورية • خصم الفائدة للنصف • -15% خطر تعثر • +12 شرف',
      detailEn: '25% upfront cash • Half interest • -15% default risk • +12 Honor',
      severity: 'positive',
    });
  }

  if (action === 'extend' || action === 'double_down') {
    if (loan.extensionsUsed >= cfg.maxExtensionsPerLoan) return state;
    const isDouble = action === 'double_down';
    const feeRatio = isDouble ? cfg.doubleDownFeeRatio : cfg.extensionFeeRatio;
    const extraDays = isDouble ? cfg.doubleDownExtraDays : cfg.extensionExtraDays;
    const extraRisk = isDouble ? cfg.doubleDownExtraRiskPct : cfg.extensionExtraRiskPct;
    const nextDue = Math.round(loan.totalDue * (1 + feeRatio));
    const updated: PlayerLoanContract = {
      ...loan,
      totalDue: nextDue,
      dueDay: state.day + extraDays,
      defaultRiskPct: clamp(loan.defaultRiskPct + extraRisk, 12, 92),
      status: 'active',
      extensionsUsed: loan.extensionsUsed + 1,
    };
    let next: GameState = {
      ...state,
      bank: {
        ...state.bank,
        lendingContracts: contracts.map((c) => (c.id === loanId ? updated : c)),
      },
    };
    next = shiftUnderworldRep(
      next,
      isDouble ? -16 : -8,
      isDouble
        ? `مضاعفة دين ${loan.borrowerNameAr} ×2 بلا رحمة`
        : `تمديد قاسٍ (+50%) على دين ${loan.borrowerNameAr}`,
      isDouble
        ? `Doubled ${loan.borrowerNameEn}'s defaulted debt (×2) ruthlessly`
        : `Rolled over ${loan.borrowerNameEn}'s debt with +50% shark vig`
    );
    const nextSeq = safeNonNegInt(next.logSeq) + 1;
    next = {
      ...next,
      logSeq: nextSeq,
      pagerLog: [
        {
          id: `log-${next.day}-${nextSeq}`,
          day: next.day,
          type: 'warn' as const,
          textAr: isDouble
            ? `فخ المرابي السفّاح: ضاعفت دين ${loan.borrowerNameAr} ×2 ليصل إلى $${formatUsd(nextDue)} (+${extraDays}ي • +${extraRisk}% خطر • -16 سمعة).`
            : `أعدت جدولة دين ${loan.borrowerNameAr} (+50% ← $${formatUsd(nextDue)}) لمدة ${extraDays} أيام إضافية (-8 سمعة).`,
          textEn: isDouble
            ? `Shark Debt Trap: Doubled ${loan.borrowerNameEn}'s debt ×2 to $${formatUsd(nextDue)} (+${extraDays}d • +${extraRisk}% risk • -16 Infamy).`
            : `Rolled over ${loan.borrowerNameEn}'s debt (+50% → $${formatUsd(nextDue)}) for ${extraDays} more days (-8 Infamy).`,
        },
        ...(next.pagerLog || []),
      ].slice(0, 80),
    };
    return recordLedger(next, {
      category: 'finance',
      kind: isDouble ? 'player_loan_double_down' : 'player_loan_rollover',
      cityId: state.cityId,
      titleAr: isDouble
        ? `مضاعفة دين ×2: ${loan.borrowerNameAr} (→ $${formatUsd(nextDue)})`
        : `تمديد قاسٍ +50%: ${loan.borrowerNameAr} (→ $${formatUsd(nextDue)})`,
      titleEn: isDouble
        ? `Doubled Debt ×2: ${loan.borrowerNameEn} (→ $${formatUsd(nextDue)})`
        : `Shark Rollover +50%: ${loan.borrowerNameEn} (→ $${formatUsd(nextDue)})`,
      detailAr: `الاستحقاق الجديد ي${updated.dueDay} • تمديد ${updated.extensionsUsed}/${cfg.maxExtensionsPerLoan}`,
      detailEn: `New due D${updated.dueDay} • Rollover ${updated.extensionsUsed}/${cfg.maxExtensionsPerLoan}`,
      severity: 'warn',
    });
  }

  if (action === 'enlist') {
    const normGang = normalizeGangState(state.gang);
    const isCombatTier = loan.borrowerTier === 'crew' || loan.borrowerTier === 'cartel';
    const maxCap = isCombatTier ? getMaxEnforcers(state.frontLevel) : getMaxRunners(state.cargoLevel);
    const currentCount = isCombatTier ? normGang.enforcers : normGang.runners;
    const freeSlots = Math.max(0, maxCap - currentCount);

    const desiredRecruits =
      loan.borrowerTier === 'cartel'
        ? 5
        : loan.borrowerTier === 'crew'
        ? 3
        : loan.borrowerTier === 'broker'
        ? 2
        : 1;
    const addedCount = Math.min(desiredRecruits, freeSlots);
    const overflowCount = Math.max(0, desiredRecruits - addedCount);
    const cashTribute =
      overflowCount > 0
        ? Math.max(1_000, Math.round(loan.principal * (0.15 + overflowCount * 0.06)))
        : Math.round(loan.principal * 0.12);

    const nextGang = {
      ...normGang,
      ...(isCombatTier
        ? {
            enforcers: normGang.enforcers + addedCount,
            combatUnits: {
              ...normGang.combatUnits,
              soldiers:
                normGang.combatUnits.soldiers +
                (loan.borrowerTier === 'cartel' ? Math.max(0, addedCount - 2) : addedCount),
              sicarios:
                normGang.combatUnits.sicarios +
                (loan.borrowerTier === 'cartel' ? Math.min(2, addedCount) : 0),
            },
          }
        : {
            runners: normGang.runners + addedCount,
            runnerUnits: {
              ...normGang.runnerUnits,
              mules:
                normGang.runnerUnits.mules +
                (loan.borrowerTier === 'broker' ? Math.max(0, addedCount - 1) : addedCount),
              couriers:
                normGang.runnerUnits.couriers +
                (loan.borrowerTier === 'broker' ? Math.min(1, addedCount) : 0),
            },
          }),
    };

    const credited = creditRepaymentDestination(state, cashTribute, dest, srcPool);
    let next: GameState = {
      ...state,
      dirtyCash: credited.nextDirtyCash,
      cleanCash: credited.nextCleanCash,
      suspicion: credited.nextSuspicion,
      gang: nextGang,
      bank: {
        ...state.bank,
        checking: credited.nextChecking,
        offshore: credited.nextOffshore,
        lastOffshoreInterestDay: credited.nextLastOffshoreInterestDay,
        lendingContracts: contracts.filter((c) => c.id !== loanId),
      },
    };
    if (credited.extraWp > 0) {
      next = addWantedPoints(next, credited.extraWp, {
        identifyOnAdd: false,
        frontCoverApplies: false,
        actorId,
        agency: 'fbi',
      });
    }
    next = shiftUnderworldRep(
      next,
      -14,
      `تجنيد قسري لمدين متعثر: ${loan.borrowerNameAr}`,
      `Forced debt bondage enlistment of ${loan.borrowerNameEn}`
    );
    next = awardReputation(
      next,
      12,
      `إخضاع وتجنيد ${loan.borrowerNameAr}`,
      `Subjugated & enlisted ${loan.borrowerNameEn}`,
      { actorId }
    );
    const unitLabelAr = isCombatTier ? 'مقاتل' : 'موزّع';
    const unitLabelEn = isCombatTier ? 'fighter(s)' : 'dealer(s)';
    const nextSeq = safeNonNegInt(next.logSeq) + 1;
    next = {
      ...next,
      logSeq: nextSeq,
      pagerLog: [
        {
          id: `log-${next.day}-${nextSeq}`,
          day: next.day,
          type: 'success' as const,
          textAr:
            addedCount > 0
              ? `تجنيد قسري للوفاء بالدين: أجبرت ${loan.borrowerNameAr} على العمل لك (+${addedCount} ${unitLabelAr} + $${formatUsd(credited.netCredited)} إتاوة • -14 سمعة).`
              : `سقف العصابة ممتلئ — حوّلت التجنيد القسري لـ ${loan.borrowerNameAr} إلى إتاوة نقدية +$${formatUsd(credited.netCredited)} (-14 سمعة).`,
          textEn:
            addedCount > 0
              ? `Debt Bondage: Forced ${loan.borrowerNameEn}'s crew into your ranks (+${addedCount} ${unitLabelEn} + $${formatUsd(credited.netCredited)} tribute • -14 Infamy).`
              : `Crew cap full — converted ${loan.borrowerNameEn}'s debt bondage into +$${formatUsd(credited.netCredited)} cash tribute (-14 Infamy).`,
        },
        ...(next.pagerLog || []),
      ].slice(0, 80),
    };
    return recordLedger(next, {
      category: 'finance',
      kind: 'player_loan_enlist',
      cityId: state.cityId,
      cashDelta: credited.netCredited,
      profit: credited.netCredited - loan.principal,
      titleAr: `تجنيد قسري للدين: ${loan.borrowerNameAr}`,
      titleEn: `Debt Bondage Enlistment: ${loan.borrowerNameEn}`,
      detailAr:
        addedCount > 0
          ? `+${addedCount} ${unitLabelAr} مجانًا + $${formatUsd(credited.netCredited)} إتاوة`
          : `إتاوة بديلة +$${formatUsd(credited.netCredited)} (سقف العصابة ممتلئ)`,
      detailEn:
        addedCount > 0
          ? `+${addedCount} free ${unitLabelEn} + $${formatUsd(credited.netCredited)} tribute`
          : `Fallback tribute +$${formatUsd(credited.netCredited)} (crew cap full)`,
      severity: 'positive',
    });
  }

  if (action === 'enforce') {
    const { localFighters } = computeLocalCombatUnits(state);
    const freeEnf = safeNonNegInt(getAvailableEnforcers(state));
    if (Math.max(localFighters, freeEnf) < 1) return state;

    const r = nextRand(state.prngState);
    const r2 = nextRand(r.nextState);
    const rKia = nextRand(r2.nextState);
    const diff = getDifficultyConfig(state.difficulty);
    const uw = getPlayerUnderworldAlignment(state);
    const threatPower = computeSyndicateThreatPower(state);
    const enfPowerBonus = Math.min(0.15, Math.max(localFighters, freeEnf) * 0.025);
    // Bank 2.0: Infamy 1..5 & armed firepower genuinely strengthen Enforce recovery & deter skip-town!
    const infamyRecoveryBonus = uw.side === 'infamy' ? uw.level * 0.05 : 0;
    const fpRecoveryBonus = uw.side === 'infamy' ? Math.min(0.15, threatPower / 1500) : 0;
    const skipDeterrence = enfPowerBonus * 0.5 + (uw.side === 'infamy' ? uw.level * 0.035 : 0);
    const skippedTown = r.value < Math.max(0.08, (loan.defaultRiskPct / 100) * 0.48 - skipDeterrence);
    const maxRecoveryRatio = 0.85 + infamyRecoveryBonus + fpRecoveryBonus;
    const baseRecoveryRatio = clamp(
      0.55 + enfPowerBonus + infamyRecoveryBonus * 0.6 + r2.value * 0.15,
      0.55,
      maxRecoveryRatio
    );
    const interestShare =
      !skippedTown && uw.side === 'infamy' && uw.level >= 2
        ? Math.round(
            Math.max(0, loan.totalDue - loan.principal) *
              (uw.level >= 5 ? 0.65 : uw.level >= 3 ? 0.45 : 0.25)
          )
        : 0;
    const recoveredGross = skippedTown
      ? Math.round(loan.principal * (0.2 + r2.value * 0.15))
      : Math.round(loan.principal * Math.min(1.0, baseRecoveryRatio)) + interestShare;
    const isHeavyTier = loan.borrowerTier === 'crew' || loan.borrowerTier === 'cartel';
    const heatGain = clamp(
      roundTo(
        (cfg.enforceHeatMin + (skippedTown ? 4 : 0) + (isHeavyTier ? 4 : 0)) * diff.heatGainMult,
        1
      ),
      cfg.enforceHeatMin,
      cfg.enforceHeatMax
    );
    const enforceWp = Math.round(
      ((loan.borrowerTier === 'cartel' ? 55 : loan.borrowerTier === 'crew' ? 35 : 18) +
        (skippedTown ? 10 : 0)) *
        diff.wantedGainMult
    );
    const credited = creditRepaymentDestination(state, recoveredGross, dest, srcPool);
    const profit = credited.netCredited - loan.principal;

    // Heavy-tier debt enforcement carries independent casualty risk (1 fighter KIA — deduct from un-garrisoned pool first)
    let nextGang = state.gang;
    let nextAssets = state.assets;
    let fighterKia = false;
    if (isHeavyTier && !skippedTown && rKia.value < (loan.borrowerTier === 'cartel' ? 0.35 : 0.2)) {
      const cu = state.gang.combatUnits || { soldiers: 0, sicarios: 0, militia: 0, specops: 0 };
      const availByRank = getAvailableCombatUnitsByRank(state);
      const order = ['soldiers', 'sicarios', 'militia', 'specops'] as const;
      const pickRank =
        order.find((k) => safeNonNegInt(availByRank[k]) > 0) ??
        order.find((k) => safeNonNegInt(cu[k]) > 0);
      if (pickRank) {
        nextGang = {
          ...state.gang,
          enforcers: Math.max(0, safeNonNegInt(state.gang.enforcers) - 1),
          combatUnits: { ...cu, [pickRank]: Math.max(0, safeNonNegInt(cu[pickRank]) - 1) },
        };
        nextAssets = clampAssetGarrisons(
          state.assets || [],
          nextGang.enforcers,
          nextGang.combatUnits
        );
        fighterKia = true;
      }
    }

    let next: GameState = {
      ...state,
      prngState: rKia.nextState,
      dirtyCash: credited.nextDirtyCash,
      cleanCash: credited.nextCleanCash,
      suspicion: credited.nextSuspicion,
      heat: clamp(roundTo(safeNonNeg(state.heat) + heatGain, 1), 0, 100),
      gang: nextGang,
      assets: nextAssets,
      bank: {
        ...state.bank,
        checking: credited.nextChecking,
        offshore: credited.nextOffshore,
        lastOffshoreInterestDay: credited.nextLastOffshoreInterestDay,
        lendingContracts: contracts.filter((c) => c.id !== loanId),
      },
    };
    const totalWpAdd = enforceWp + credited.extraWp;
    if (totalWpAdd > 0) {
      next = addWantedPoints(next, totalWpAdd, {
        identifyOnAdd: false,
        frontCoverApplies: false,
        actorId,
        agency: loan.borrowerTier === 'cartel' ? 'fbi' : 'local_pd',
      });
    }

    next = shiftUnderworldRep(
      next,
      cfg.enforceInfamyDelta,
      `تحصيل دين بالقوة من ${loan.borrowerNameAr}`,
      `Enforced defaulted debt on ${loan.borrowerNameEn}`
    );

    const nextSeq = safeNonNegInt(next.logSeq) + 1;
    next = {
      ...next,
      logSeq: nextSeq,
      pagerLog: [
        {
          id: `log-${next.day}-${nextSeq}`,
          day: next.day,
          type: skippedTown ? ('warn' as const) : ('success' as const),
          textAr: skippedTown
            ? `هرب ${loan.borrowerNameAr} قبل وصول رجالك! استرددت $${formatUsd(credited.netCredited)} إلى ${credited.destLabelAr} (+${heatGain}% Heat).`
            : `نجح مقاتلوك في تحصيل $${formatUsd(credited.netCredited)} بالقوة إلى ${credited.destLabelAr} من ${loan.borrowerNameAr} (+${heatGain}% Heat)${fighterKia ? ' — قُتل أحد مقاتليك في الاشتباك!' : ''}.`,
          textEn: skippedTown
            ? `${loan.borrowerNameEn} skipped town! Recovered $${formatUsd(credited.netCredited)} to ${credited.destLabelEn} (+${heatGain}% Heat).`
            : `Enforcers collected $${formatUsd(credited.netCredited)} by force to ${credited.destLabelEn} from ${loan.borrowerNameEn} (+${heatGain}% Heat)${fighterKia ? ' — 1 fighter KIA in the clash!' : ''}.`,
        },
        ...(next.pagerLog || []),
      ].slice(0, 80),
    };

    return recordLedger(
      next,
      {
        category: 'finance',
        kind: 'player_loan_enforce',
        cityId: state.cityId,
        cashDelta: credited.netCredited,
        profit,
        heatDelta: heatGain,
        titleAr: `تحصيل قسري (${credited.destLabelAr}): ${loan.borrowerNameAr} (+$${formatUsd(credited.netCredited)})`,
        titleEn: `Enforced Collection (${credited.destLabelEn}): ${loan.borrowerNameEn} (+$${formatUsd(credited.netCredited)})`,
        detailAr: skippedTown
          ? 'هروب جزئي للمقترض • استرداد محدود'
          : fighterKia
          ? 'تحصيل ميداني مباشر بالمقاتلين • خسارة 1 مقاتل'
          : 'تحصيل ميداني مباشر بالمقاتلين',
        detailEn: skippedTown
          ? 'Partial skip-town recovery'
          : fighterKia
          ? 'Direct enforcer collection • 1 fighter KIA'
          : 'Direct enforcer collection',
        severity: skippedTown || fighterKia ? 'warn' : 'positive',
      },
      fighterKia ? { totalFightersLost: 1 } : undefined
    );
  }

  // Action === 'seize'
  const salvageGross = Math.round(loan.principal * cfg.seizeCashRatio);
  const credited = creditRepaymentDestination(state, salvageGross, dest, srcPool);
  let next: GameState = {
    ...state,
    dirtyCash: credited.nextDirtyCash,
    cleanCash: credited.nextCleanCash,
    suspicion: credited.nextSuspicion,
    bank: {
      ...state.bank,
      checking: credited.nextChecking,
      offshore: credited.nextOffshore,
      lastOffshoreInterestDay: credited.nextLastOffshoreInterestDay,
      lendingContracts: contracts.filter((c) => c.id !== loanId),
    },
  };

  if (credited.extraWp > 0) {
    next = addWantedPoints(next, credited.extraWp, {
      identifyOnAdd: false,
      frontCoverApplies: false,
      actorId,
      agency: 'fbi',
    });
  }

  let extraSeizeAr = '';
  let extraSeizeEn = '';
  const clause = loan.collateralType || 'unsecured';

  // World-Linked Seizure Clauses (Rising Crew Vassalage / AI Don Vote / Precursors / Kompromat)
  if (loan.entityKind === 'rising_crew' && loan.entityId && next.syndicateWorld?.risingCrews?.[loan.entityId]) {
    const crew = next.syndicateWorld.risingCrews[loan.entityId];
    next = {
      ...next,
      syndicateWorld: {
        ...next.syndicateWorld,
        risingCrews: {
          ...next.syndicateWorld.risingCrews,
          [loan.entityId]: {
            ...crew,
            sponsorId: actorId,
            sponsorLoyalty: 70,
            tributeRate: 0.2,
          },
        },
      },
    };
    extraSeizeAr = ' + فرض التبعية القسرية (إتاوة 20%) على العصابة الصاعدة!';
    extraSeizeEn = ' + Forced Vassalage (20% Tribute) over Rising Crew!';
  } else if (loan.entityKind === 'don' && loan.entityId && next.rivals.some((r) => r.id === loan.entityId)) {
    const donHit = Math.round(loan.principal * 0.45);
    const nextRivals = next.rivals.map((r) =>
      r.id === loan.entityId
        ? {
            ...r,
            bribedForElection: true,
            netWorth: Math.max(25_000, safeNonNeg(r.netWorth) - donHit),
          }
        : r
    );
    const napExpires = state.day + 15;
    const prevNaps = (next.warfare?.nonAggressionPacts || []).filter(
      (n) =>
        !(
          (n.actorA === actorId && n.actorB === loan.entityId) ||
          (n.actorB === actorId && n.actorA === loan.entityId)
        )
    );
    next = {
      ...next,
      rivals: nextRivals,
      syndicateWorld: syncRivalsToSyndicateWorld(next.syndicateWorld, nextRivals),
      ...(next.warfare
        ? {
            warfare: {
              ...next.warfare,
              nonAggressionPacts: [
                ...prevNaps,
                { actorA: actorId, actorB: loan.entityId, expiresDay: napExpires },
              ],
            },
          }
        : {}),
    };
    extraSeizeAr = ' + مصادرة صوته بالمجلس + هدنة قسرية 15ي!';
    extraSeizeEn = ' + Locked Council Vote + 15d Forced Truce!';
  } else if (clause === 'cargo_precursors') {
    const drums = clamp(Math.round(loan.principal / 6_000), 3, 25);
    next = {
      ...next,
      precursors: safeNonNegInt(next.precursors) + drums,
    };
    extraSeizeAr = ` + ${drums} برميل سلائف كيميائية!`;
    extraSeizeEn = ` + ${drums} Chemical Precursor drums!`;
  }

  let gotKompromat = false;
  if (
    clause === 'kompromat' ||
    loan.borrowerTier === 'cartel' ||
    loan.borrowerTier === 'crew' ||
    loan.borrowerTier === 'broker'
  ) {
    const w = normalizeWantedState(next.wanted);
    if (w.leverageFiles.length < 12) {
      gotKompromat = true;
      const agency =
        loan.borrowerTier === 'cartel'
          ? 'fbi'
          : loan.borrowerTier === 'crew'
          ? 'customs_dea'
          : 'local_pd';
      const tierNum = loan.borrowerTier === 'cartel' ? 3 : loan.borrowerTier === 'crew' ? 2 : 1;
      next = {
        ...next,
        wanted: {
          ...w,
          leverageFiles: [
            {
              id: `lev_seize_${state.day}_${loan.id.slice(-4)}`,
              agency,
              tier: tierNum,
              acquiredDay: state.day,
              expiresDay: state.day + 40,
              labelAr: `ملف ضغط مصادَر من ${loan.borrowerNameAr}`,
              labelEn: `Seized Kompromat from ${loan.borrowerNameEn}`,
            },
            ...w.leverageFiles,
          ],
        },
      };
    }
  }

  next = awardReputation(
    next,
    18,
    `مصادرة ضمانات ${loan.borrowerNameAr}`,
    `Seized collateral from ${loan.borrowerNameEn}`,
    { actorId }
  );

  const nextSeq = safeNonNegInt(next.logSeq) + 1;
  next = {
    ...next,
    logSeq: nextSeq,
    pagerLog: [
      {
        id: `log-${next.day}-${nextSeq}`,
        day: next.day,
        type: 'info' as const,
        textAr: `صادرت ضمانات ${loan.borrowerNameAr}: +$${formatUsd(credited.netCredited)} إلى ${credited.destLabelAr}${extraSeizeAr}${gotKompromat ? ' + ملف Kompromat سري!' : ''}.`,
        textEn: `Seized ${loan.borrowerNameEn}'s collateral: +$${formatUsd(credited.netCredited)} to ${credited.destLabelEn}${extraSeizeEn}${gotKompromat ? ' + Kompromat dossier!' : ''}.`,
      },
      ...(next.pagerLog || []),
    ].slice(0, 80),
  };

  return recordLedger(next, {
    category: 'finance',
    kind: 'player_loan_seize',
    cityId: state.cityId,
    cashDelta: credited.netCredited,
    profit: credited.netCredited - loan.principal,
    titleAr: `مصادرة ضمان (${credited.destLabelAr}): ${loan.borrowerNameAr} (+$${formatUsd(credited.netCredited)})`,
    titleEn: `Seized Collateral (${credited.destLabelEn}): ${loan.borrowerNameEn} (+$${formatUsd(credited.netCredited)})`,
    detailAr: `${extraSeizeAr ? extraSeizeAr.slice(3) : gotKompromat ? 'استرداد 45% + ملف Kompromat' : 'استرداد 45% من أصل القرض'}`,
    detailEn: `${extraSeizeEn ? extraSeizeEn.slice(3) : gotKompromat ? '45% recovery + Kompromat vaulted' : '45% principal recovery'}`,
    severity: 'neutral',
  });
}

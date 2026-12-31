import { CITY_MAP } from '../data/cities';
import { COMMODITY_MAP } from '../data/commodities';
import {
  CARGO_UPGRADES,
  RUNNER_RANKS,
  RUNNER_TIERS,
  normalizeGangState,
} from '../data/upgrades';
import { isLayingLow } from './heatOps';
import { LedgerEntryInput, recordLedger } from './ledger';
import { onDebtRepaidLoanShark } from './loanShark';
import {
  clamp,
  formatUsd,
  isActionCrisisLocked,
  roundTo,
  safeNonNeg,
  safeNonNegInt,
} from './mathGuards';
import { nextRand } from './prng';
import { normalizeReputationState } from './reputation';
import { adjustSyndicateDonTreasury, getDonLiquidCash, hasBloodAllianceBetween, syncRivalsToSyndicateWorld } from './rivalSync';
import {
  BankCreditLoan,
  BankState,
  BorrowerTierId,
  GameState,
  LendingAccountId,
  LendingCollateralType,
  LendingDealOffer,
  PagerMessage,
  PawnBridgeLoan,
  SyndicateDebtLoan,
} from './types';
import { getPlayerUnderworldAlignment, shiftUnderworldRep } from './underworld';

// ============================================================================
// 1. DYNAMIC FORMAL CREDIT SCORE (300..850, Tiers D -> AAA)
// ============================================================================

export type CreditRatingGrade = 'AAA' | 'AA' | 'A' | 'BBB' | 'BB' | 'B' | 'D';

export interface CreditScoreProfile {
  score: number;
  grade: CreditRatingGrade;
  limitMult: number;
  dailyRateDelta: number;
  suspToleranceBonus: number;
  labelAr: string;
  labelEn: string;
}

export const CREDIT_SCORE_CONFIG = {
  defaultScore: 620,
  minScore: 300,
  maxScore: 850,
  onTimePayoffGain: 22,
  bankDefaultPenalty: -95,
  lombardLiquidationPenalty: -25,
  refinanceFeeRate: 0.03,
  refinanceExtraDays: 15,
  lombardMaxLtv: 0.7,
  lombardMinLoan: 5_000,
  lombardMaxLoan: 50_000_000,
  lombardMinTerm: 7,
  lombardMaxTerm: 60,
  lombardBaseDailyRate: 0.0014,
  lombardLiquidationFeeRate: 0.05,
  pawnMaxLtv: 0.45,
  pawnFeeRate: 0.1,
  pawnMinTerm: 7,
  pawnMaxTerm: 14,
  syndicateMinRel: 35,
  syndicateMinDonNw: 50_000,
  syndicateMaxLoan: 5_000_000,
  syndicateBloodAllyMaxLoan: 8_000_000,
  syndicateMinLoan: 10_000,
  syndicateMinTerm: 10,
  syndicateMaxTerm: 30,
  syndicateBaseDailyRate: 0.0055,
  syndicateDefaultRelDrop: 60,
  syndicateDefaultHonorDrop: -120,
  minDaysForCreditScoreBonus: 3,
  minDaysForSyndicateHonorBonus: 3,
  factorActiveRatio: 0.82,
  factorDefaultedRatio: 0.35,
  dealBoardRefreshInterval: 3,
  dealBoardEarlyRefreshFee: 1_500,
} as const;

export function getPlayerCreditScore(state: Pick<GameState, 'bank'>): number {
  const raw = state.bank?.creditScore;
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return CREDIT_SCORE_CONFIG.defaultScore;
  }
  return Math.round(clamp(raw, CREDIT_SCORE_CONFIG.minScore, CREDIT_SCORE_CONFIG.maxScore));
}

export function getCreditScoreProfile(scoreIn: number): CreditScoreProfile {
  const score = Math.round(clamp(scoreIn, CREDIT_SCORE_CONFIG.minScore, CREDIT_SCORE_CONFIG.maxScore));
  if (score >= 800) {
    return {
      score,
      grade: 'AAA',
      limitMult: 1.45,
      dailyRateDelta: -0.0015,
      suspToleranceBonus: 10,
      labelAr: 'ممتاز سيادي (AAA)',
      labelEn: 'Prime Sovereign (AAA)',
    };
  }
  if (score >= 740) {
    return {
      score,
      grade: 'AA',
      limitMult: 1.3,
      dailyRateDelta: -0.001,
      suspToleranceBonus: 6,
      labelAr: 'ائتمان ممتاز (AA)',
      labelEn: 'High Grade (AA)',
    };
  }
  if (score >= 680) {
    return {
      score,
      grade: 'A',
      limitMult: 1.15,
      dailyRateDelta: -0.0005,
      suspToleranceBonus: 3,
      labelAr: 'موثوق (A)',
      labelEn: 'Upper Medium (A)',
    };
  }
  if (score >= 600) {
    return {
      score,
      grade: 'BBB',
      limitMult: 1.0,
      dailyRateDelta: 0,
      suspToleranceBonus: 0,
      labelAr: 'قياسي (BBB)',
      labelEn: 'Standard (BBB)',
    };
  }
  if (score >= 520) {
    return {
      score,
      grade: 'BB',
      limitMult: 0.85,
      dailyRateDelta: 0.0007,
      suspToleranceBonus: -5,
      labelAr: 'حذر (BB)',
      labelEn: 'Sub-Prime (BB)',
    };
  }
  if (score >= 440) {
    return {
      score,
      grade: 'B',
      limitMult: 0.7,
      dailyRateDelta: 0.0014,
      suspToleranceBonus: -10,
      labelAr: 'مخاطرة عالية (B)',
      labelEn: 'High Risk (B)',
    };
  }
  return {
    score,
    grade: 'D',
    limitMult: 0.5,
    dailyRateDelta: 0.0022,
    suspToleranceBonus: -15,
    labelAr: 'متعثّر (D)',
    labelEn: 'Distressed (D)',
  };
}

export function applyCreditScoreDelta(
  bank: BankState,
  delta: number,
  outcome?: 'repaid' | 'default'
): BankState {
  const cur =
    typeof bank.creditScore === 'number' && Number.isFinite(bank.creditScore)
      ? bank.creditScore
      : CREDIT_SCORE_CONFIG.defaultScore;
  const nextScore = Math.round(
    clamp(cur + delta, CREDIT_SCORE_CONFIG.minScore, CREDIT_SCORE_CONFIG.maxScore)
  );
  const hist = bank.creditHistory || { repaidOnTime: 0, defaults: 0 };
  return {
    ...bank,
    creditScore: nextScore,
    creditHistory: {
      repaidOnTime: hist.repaidOnTime + (outcome === 'repaid' ? 1 : 0),
      defaults: hist.defaults + (outcome === 'default' ? 1 : 0),
    },
  };
}

export function getUnpledgedOffshore(state: Pick<GameState, 'bank'>): number {
  const bal = safeNonNeg(state.bank?.offshore);
  const pledged = safeNonNeg(state.bank?.offshorePledged);
  return Math.max(0, Math.round(bal - pledged));
}

export function getTotalUnderworldBorrowingOwed(state: Pick<GameState, 'bank'>): number {
  const syn = (state.bank?.syndicateLoans || []).reduce(
    (s, l) => s + safeNonNeg(l.remainingBalance),
    0
  );
  const pawn = state.bank?.pawnLoan ? safeNonNeg(state.bank.pawnLoan.totalDue) : 0;
  return Math.round(syn + pawn);
}

function appendBankLog(
  state: GameState,
  type: PagerMessage['type'],
  textAr: string,
  textEn: string
): GameState {
  const nextSeq = safeNonNegInt(state.logSeq) + 1;
  return {
    ...state,
    logSeq: nextSeq,
    pagerLog: [
      { id: `log-${state.day}-${nextSeq}`, day: state.day, type, textAr, textEn },
      ...(state.pagerLog || []),
    ].slice(0, 80),
  };
}

function compoundAmount(principal: number, dailyRate: number, termDays: number): number {
  let bal = Math.max(0, principal);
  const days = Math.max(1, Math.floor(termDays));
  if (bal <= 0) return 0;
  for (let i = 0; i < days; i++) {
    bal += Math.max(1, Math.round(bal * dailyRate));
  }
  return bal;
}

// ============================================================================
// 2. SWISS LOMBARD OFFSHORE CREDIT (Up to 70% LTV on Unpledged Offshore)
// ============================================================================

export interface SwissLombardPreview {
  eligible: boolean;
  lockReasonAr: string;
  lockReasonEn: string;
  unpledgedOffshore: number;
  maxLombardLoan: number;
  amount: number;
  termDays: number;
  maxAllowedTerm: number;
  requiredPledge: number;
  dailyRate: number;
  estTotalInterest: number;
  estTotalRepay: number;
}

export function getSwissLombardPreview(
  state: GameState,
  requestedAmount: number,
  requestedTermDays: number
): SwissLombardPreview {
  const cfg = CREDIT_SCORE_CONFIG;
  const unpledgedOffshore = getUnpledgedOffshore(state);
  const maxLombardLoan = state.bank?.offshoreUnlocked
    ? Math.min(cfg.lombardMaxLoan, Math.floor(unpledgedOffshore * cfg.lombardMaxLtv))
    : 0;

  const runRemaining =
    state.maxDays !== null ? Math.max(1, state.maxDays - state.day) : cfg.lombardMaxTerm;
  const maxAllowedTerm = Math.min(cfg.lombardMaxTerm, runRemaining);
  const amount = Math.max(0, Math.floor(Number.isFinite(requestedAmount) ? requestedAmount : 0));
  const termDays = Math.max(0, Math.floor(Number.isFinite(requestedTermDays) ? requestedTermDays : 0));
  const requiredPledge =
    amount > 0 ? Math.min(unpledgedOffshore, Math.ceil(amount / cfg.lombardMaxLtv)) : 0;

  const profile = getCreditScoreProfile(getPlayerCreditScore(state));
  const termSlope = (clamp(termDays || cfg.lombardMinTerm, cfg.lombardMinTerm, cfg.lombardMaxTerm) / cfg.lombardMaxTerm) * 0.0006;
  const dailyRate = clamp(
    roundTo(cfg.lombardBaseDailyRate + termSlope + profile.dailyRateDelta * 0.25, 5),
    0.0012,
    0.0022
  );
  const estTotalRepay = compoundAmount(amount, dailyRate, Math.max(1, termDays));
  const estTotalInterest = Math.max(0, estTotalRepay - amount);

  const activeLombardCount = (state.bank?.creditLoans || []).filter(
    (l) => l.kind === 'swiss_lombard'
  ).length;

  let lockReasonAr = '';
  let lockReasonEn = '';
  if (isActionCrisisLocked(state) || isLayingLow(state)) {
    lockReasonAr = 'قروض لومبارد متوقفة أثناء الأزمات أو الاختفاء.';
    lockReasonEn = 'Swiss Lombard unavailable during crises or Go Dark.';
  } else if (!state.bank?.offshoreUnlocked) {
    lockReasonAr = 'افتح حساب الأوفشور السويسري أولًا لتفعيل ائتمان لومبارد.';
    lockReasonEn = 'Unlock your Swiss Offshore Vault first to use Lombard Credit.';
  } else if (activeLombardCount >= 2) {
    lockReasonAr = 'الحد الأقصى لقروض لومبارد النشطة هو 2 في وقت واحد.';
    lockReasonEn = 'Maximum 2 active Swiss Lombard facilities at once.';
  } else if (maxAllowedTerm < cfg.lombardMinTerm) {
    lockReasonAr = `الأيام المتبقية (${runRemaining}) أقل من الحد الأدنى (${cfg.lombardMinTerm} أيام).`;
    lockReasonEn = `Remaining run days (${runRemaining}) below minimum Lombard term (${cfg.lombardMinTerm}d).`;
  } else if (amount < cfg.lombardMinLoan) {
    lockReasonAr = `الحد الأدنى لقرض لومبارد $${formatUsd(cfg.lombardMinLoan)}.`;
    lockReasonEn = `Minimum Swiss Lombard loan is $${formatUsd(cfg.lombardMinLoan)}.`;
  } else if (amount > maxLombardLoan) {
    lockReasonAr = `يتجاوز الحد المتاح (70% من الأوفشور الحر = $${formatUsd(maxLombardLoan)}).`;
    lockReasonEn = `Exceeds 70% LTV of unpledged Offshore ($${formatUsd(maxLombardLoan)}).`;
  } else if (termDays < cfg.lombardMinTerm || termDays > maxAllowedTerm) {
    lockReasonAr = `المدة يجب أن تكون بين ${cfg.lombardMinTerm} و${maxAllowedTerm} يومًا.`;
    lockReasonEn = `Term must be between ${cfg.lombardMinTerm} and ${maxAllowedTerm} days.`;
  }

  return {
    eligible: lockReasonEn === '',
    lockReasonAr,
    lockReasonEn,
    unpledgedOffshore,
    maxLombardLoan,
    amount,
    termDays,
    maxAllowedTerm,
    requiredPledge,
    dailyRate,
    estTotalInterest,
    estTotalRepay,
  };
}

export function takeSwissLombardLoan(
  state: GameState,
  requestedAmount: number,
  requestedTermDays: number
): GameState {
  const prev = getSwissLombardPreview(state, requestedAmount, requestedTermDays);
  if (!prev.eligible) return state;

  const r = nextRand(state.prngState);
  const loan: BankCreditLoan = {
    id: `lomb_${state.day}_${(r.nextState >>> 0) % 100_000}`,
    principal: prev.amount,
    remainingBalance: prev.amount,
    dailyRate: prev.dailyRate,
    termDays: prev.termDays,
    startDay: state.day,
    dueDay: state.day + prev.termDays,
    defaulted: false,
    kind: 'swiss_lombard',
    pledgedOffshore: prev.requiredPledge,
    autoCleanFallback: true,
    refinancedCount: 0,
  };

  let next: GameState = {
    ...state,
    prngState: r.nextState,
    bank: {
      ...state.bank,
      checking: safeNonNeg(state.bank.checking) + loan.principal,
      offshorePledged: safeNonNeg(state.bank.offshorePledged) + prev.requiredPledge,
      creditLoans: [...(state.bank.creditLoans || []), loan],
    },
  };
  next = appendBankLog(
    next,
    'success',
    `قرض لومبارد سويسري: +$${formatUsd(loan.principal)} في الجاري (فائدة ${(loan.dailyRate * 100).toFixed(2)}%/ي • رهن أوفشور $${formatUsd(prev.requiredPledge)} • 0% شك).`,
    `Swiss Lombard Facility: +$${formatUsd(loan.principal)} to Checking (${(loan.dailyRate * 100).toFixed(2)}%/d • $${formatUsd(prev.requiredPledge)} Offshore pledged • 0% Suspicion).`
  );
  return recordLedger(
    next,
    {
      category: 'finance',
      kind: 'swiss_lombard_borrow',
      cityId: state.cityId,
      cashDelta: loan.principal,
      titleAr: `قرض لومبارد سويسري (+$${formatUsd(loan.principal)})`,
      titleEn: `Swiss Lombard Credit (+$${formatUsd(loan.principal)})`,
      detailAr: `رهن $${formatUsd(prev.requiredPledge)} في الأوفشور • 0% رسوم تحويل و0% شك`,
      detailEn: `$${formatUsd(prev.requiredPledge)} Offshore collateral locked • 0% wire fee & 0% Suspicion`,
      severity: 'positive',
    },
    { totalLoansBorrowed: loan.principal }
  );
}

// ============================================================================
// 3. BANK CREDIT REFINANCE & STREET DEBT CONSOLIDATION
// ============================================================================

export function getRefinanceLoanPreview(
  state: GameState,
  loanId: string
): {
  eligible: boolean;
  fee: number;
  accruedInterest: number;
  totalUpfrontCost: number;
  newDueDay: number;
  lockReasonAr: string;
  lockReasonEn: string;
} {
  const loan = (state.bank?.creditLoans || []).find((l) => l.id === loanId);
  if (!loan) {
    return {
      eligible: false,
      fee: 0,
      accruedInterest: 0,
      totalUpfrontCost: 0,
      newDueDay: state.day,
      lockReasonAr: 'القرض غير موجود.',
      lockReasonEn: 'Loan not found.',
    };
  }
  const accruedInterest = Math.max(0, Math.round(safeNonNeg(loan.remainingBalance) - safeNonNeg(loan.principal)));
  const fee = Math.max(250, Math.round(safeNonNeg(loan.remainingBalance) * CREDIT_SCORE_CONFIG.refinanceFeeRate));
  const totalUpfrontCost = accruedInterest + fee;
  const newDueDay = loan.dueDay + CREDIT_SCORE_CONFIG.refinanceExtraDays;
  const availableClean = safeNonNeg(state.bank?.checking) + safeNonNeg(state.cleanCash);

  let lockReasonAr = '';
  let lockReasonEn = '';
  if (isActionCrisisLocked(state) || isLayingLow(state)) {
    lockReasonAr = 'مغلق أثناء الأزمات أو الاختفاء.';
    lockReasonEn = 'Unavailable during crises or Go Dark.';
  } else if ((loan.refinancedCount ?? 0) >= 1) {
    lockReasonAr = 'تمت إعادة جدولة هذا القرض مسبقًا (مرة واحدة كحد أقصى).';
    lockReasonEn = 'This loan has already been refinanced once (max 1).';
  } else if (state.maxDays !== null && newDueDay > state.maxDays) {
    lockReasonAr = 'التمديد يتجاوز تاريخ نهاية الجولة.';
    lockReasonEn = 'Extension exceeds campaign deadline.';
  } else if (availableClean < totalUpfrontCost) {
    lockReasonAr = `تحتاج $${formatUsd(totalUpfrontCost)} في الجاري/النظيف لدفع الفائدة والرسوم.`;
    lockReasonEn = `Need $${formatUsd(totalUpfrontCost)} in Checking/Clean to cover interest + 3% fee.`;
  }

  return {
    eligible: lockReasonEn === '',
    fee,
    accruedInterest,
    totalUpfrontCost,
    newDueDay,
    lockReasonAr,
    lockReasonEn,
  };
}

export function refinanceBankCreditLoan(state: GameState, loanId: string): GameState {
  const prev = getRefinanceLoanPreview(state, loanId);
  if (!prev.eligible) return state;

  const loans = state.bank?.creditLoans || [];
  const target = loans.find((l) => l.id === loanId);
  if (!target) return state;

  const checking = safeNonNeg(state.bank.checking);
  const clean = safeNonNeg(state.cleanCash);
  const fromChecking = Math.min(checking, prev.totalUpfrontCost);
  const fromClean = prev.totalUpfrontCost - fromChecking;
  const newBalance = Math.max(1, Math.round(safeNonNeg(target.remainingBalance) - prev.accruedInterest));

  const nextLoans = loans.map((l) =>
    l.id === loanId
      ? {
          ...l,
          remainingBalance: newBalance,
          dueDay: prev.newDueDay,
          termDays: l.termDays + CREDIT_SCORE_CONFIG.refinanceExtraDays,
          refinancedCount: (l.refinancedCount ?? 0) + 1,
        }
      : l
  );

  let next: GameState = {
    ...state,
    cleanCash: clean - fromClean,
    bank: {
      ...state.bank,
      checking: checking - fromChecking,
      creditLoans: nextLoans,
    },
  };
  next = appendBankLog(
    next,
    'info',
    `إعادة جدولة القرض البنكي: دفعت $${formatUsd(prev.totalUpfrontCost)} (فوائد + 3% رسوم) وتم تمديد الاستحقاق +${CREDIT_SCORE_CONFIG.refinanceExtraDays} يومًا حتى ي${prev.newDueDay}.`,
    `Refinanced Bank Credit: Paid $${formatUsd(prev.totalUpfrontCost)} (interest + 3% fee) to extend maturity +${CREDIT_SCORE_CONFIG.refinanceExtraDays}d to Day ${prev.newDueDay}.`
  );
  return recordLedger(
    next,
    {
      category: 'finance',
      kind: 'bank_credit_refinance',
      cityId: state.cityId,
      cashDelta: -prev.totalUpfrontCost,
      titleAr: `إعادة جدولة قرض بنكي (+${CREDIT_SCORE_CONFIG.refinanceExtraDays}ي)`,
      titleEn: `Refinanced Bank Credit (+${CREDIT_SCORE_CONFIG.refinanceExtraDays}d)`,
      detailAr: `دفع الفوائد والرسوم -$${formatUsd(prev.totalUpfrontCost)} • استحقاق جديد ي${prev.newDueDay}`,
      detailEn: `Paid interest + 3% fee (-$${formatUsd(prev.totalUpfrontCost)}) • New due Day ${prev.newDueDay}`,
      severity: 'neutral',
    },
    { totalDebtPaid: prev.accruedInterest }
  );
}

/**
 * Debt Consolidation: Pays down high-interest Street Debt using available Formal Bank Credit Line!
 * Passed `creditPreview` from `bankingOverhaul.ts` to keep modules acyclic.
 */
export function applyStreetDebtConsolidation(
  state: GameState,
  consolidateAmount: number,
  termDays: number,
  dailyRate: number
): GameState {
  const safeDebt = safeNonNeg(state.debt);
  const amt = Math.floor(Math.min(safeDebt, safeNonNeg(consolidateAmount)));
  if (amt < 1_000) return state;

  const r = nextRand(state.prngState);
  const loan: BankCreditLoan = {
    id: `bcons_${state.day}_${(r.nextState >>> 0) % 100_000}`,
    principal: amt,
    remainingBalance: amt,
    dailyRate,
    termDays,
    startDay: state.day,
    dueDay: state.day + termDays,
    defaulted: false,
    kind: 'front_credit',
    autoCleanFallback: true,
    refinancedCount: 0,
  };
  const nextDebt = Math.max(0, safeDebt - amt);
  const nextLoanShark = onDebtRepaidLoanShark(state, amt, nextDebt);

  let next: GameState = {
    ...state,
    prngState: r.nextState,
    debt: nextDebt,
    loanShark: nextLoanShark,
    bank: {
      ...state.bank,
      creditLoans: [...(state.bank.creditLoans || []), loan],
    },
  };
  next = appendBankLog(
    next,
    'success',
    `دمج الديون البنكي: تم سداد $${formatUsd(amt)} من دين الشارع عبر خط الائتمان البنكي (مدة ${termDays}ي • ${(dailyRate * 100).toFixed(2)}%/ي).`,
    `Debt Consolidation: Paid off $${formatUsd(amt)} Street Debt using a ${termDays}d Bank Credit Line (${(dailyRate * 100).toFixed(2)}%/d).`
  );
  return recordLedger(
    next,
    {
      category: 'finance',
      kind: 'bank_debt_consolidation',
      cityId: state.cityId,
      debtDelta: -amt,
      titleAr: `دمج دين الشارع في البنك ($${formatUsd(amt)})`,
      titleEn: `Consolidated Street Debt ($${formatUsd(amt)})`,
      detailAr: `تحويل دين الشارع لقرض بنكي أرخص لمدة ${termDays} يومًا`,
      detailEn: `Refinanced street debt into lower-cost ${termDays}d Bank Credit`,
      severity: 'positive',
    },
    { totalDebtPaid: amt, totalLoansBorrowed: amt }
  );
}

// ============================================================================
// 4. PAWN BRIDGE LOAN (Pledge Inventory Cargo for up to 45% LTV Dirty Cash)
// ============================================================================

export interface PawnBridgePreview {
  eligible: boolean;
  lockReasonAr: string;
  lockReasonEn: string;
  commodityId: string;
  qty: number;
  estimatedMarketValue: number;
  principal: number;
  totalDue: number;
  termDays: number;
}

export function getPawnBridgePreview(
  state: GameState,
  commodityId: string,
  requestedQty: number,
  requestedTermDays: number = 10
): PawnBridgePreview {
  const cfg = CREDIT_SCORE_CONFIG;
  const item = state.inventory?.[commodityId];
  const com = COMMODITY_MAP[commodityId];
  const ownedQty = safeNonNegInt(item?.qty);
  const qty = Math.min(ownedQty, Math.max(0, Math.floor(Number.isFinite(requestedQty) ? requestedQty : 0)));
  const unitVal = Math.max(
    1,
    safeNonNeg(state.prices?.[commodityId]?.price ?? com?.basePrice ?? item?.avgCost, 1)
  );
  const purity = safeNonNeg(item?.purity, 1) || 1;
  const estimatedMarketValue = Math.round(qty * unitVal * purity);
  const principal = Math.round(estimatedMarketValue * cfg.pawnMaxLtv);
  const termDays = clamp(
    Math.floor(Number.isFinite(requestedTermDays) ? requestedTermDays : 10),
    cfg.pawnMinTerm,
    cfg.pawnMaxTerm
  );
  const totalDue = Math.round(principal * (1 + cfg.pawnFeeRate));

  let lockReasonAr = '';
  let lockReasonEn = '';
  if (isActionCrisisLocked(state) || isLayingLow(state)) {
    lockReasonAr = 'رهن البضائع متوقف أثناء الأزمات أو الاختفاء.';
    lockReasonEn = 'Pawn bridge unavailable during crises or Go Dark.';
  } else if (state.bank?.pawnLoan) {
    lockReasonAr = 'لديك قرض رهن بضاعة نشط بالفعل — استرده أو انتظر استحقاقه أولاً.';
    lockReasonEn = 'You already have an active Pawn Bridge loan.';
  } else if (!com || !item || ownedQty <= 0 || qty <= 0) {
    lockReasonAr = 'اختر سلعة متوفرة في شنطتك لرهنها.';
    lockReasonEn = 'Select an inventory commodity to pledge.';
  } else if (principal < 500) {
    lockReasonAr = 'قيمة الرهن يجب أن تمنح $500 على الأقل.';
    lockReasonEn = 'Pledged cargo must yield at least $500 principal.';
  }

  return {
    eligible: lockReasonEn === '',
    lockReasonAr,
    lockReasonEn,
    commodityId,
    qty,
    estimatedMarketValue,
    principal,
    totalDue,
    termDays,
  };
}

export function takePawnBridgeLoan(
  state: GameState,
  commodityId: string,
  requestedQty: number,
  requestedTermDays: number = 10
): GameState {
  const prev = getPawnBridgePreview(state, commodityId, requestedQty, requestedTermDays);
  if (!prev.eligible) return state;

  const item = state.inventory[commodityId];
  const com = COMMODITY_MAP[commodityId];
  const nextInv = { ...state.inventory };
  const remQty = safeNonNegInt(item.qty) - prev.qty;
  if (remQty <= 0) delete nextInv[commodityId];
  else nextInv[commodityId] = { ...item, qty: remQty };

  const pawnLoan: PawnBridgeLoan = {
    id: `pawn_${state.day}_${commodityId}`,
    cityId: state.cityId,
    commodityId,
    pledgedQty: prev.qty,
    pledgedAvgCost: safeNonNeg(item.avgCost, com.basePrice),
    pledgedPurity: safeNonNeg(item.purity, 1) || 1,
    principal: prev.principal,
    totalDue: prev.totalDue,
    startDay: state.day,
    dueDay: state.day + prev.termDays,
  };

  let next: GameState = {
    ...state,
    dirtyCash: safeNonNeg(state.dirtyCash) + prev.principal,
    inventory: nextInv,
    bank: {
      ...state.bank,
      pawnLoan,
    },
  };
  next = appendBankLog(
    next,
    'info',
    `رهن بضاعة: رهنت ${prev.qty} ${com.nameAr} مقابل +$${formatUsd(prev.principal)} كاش قذر (استرداد $${formatUsd(prev.totalDue)} حتى ي${pawnLoan.dueDay}).`,
    `Pawn Bridge: Pledged ${prev.qty}x ${com.nameEn} for +$${formatUsd(prev.principal)} Dirty Cash (redeem for $${formatUsd(prev.totalDue)} by D${pawnLoan.dueDay}).`
  );
  return recordLedger(
    next,
    {
      category: 'finance',
      kind: 'pawn_loan_take',
      cityId: state.cityId,
      itemId: commodityId,
      qty: prev.qty,
      cashDelta: prev.principal,
      titleAr: `قرض رهن بضاعة (+$${formatUsd(prev.principal)})`,
      titleEn: `Pawn Bridge Loan (+$${formatUsd(prev.principal)})`,
      detailAr: `رهن ${prev.qty} ${com.nameAr} • الاسترداد $${formatUsd(prev.totalDue)} قبل ي${pawnLoan.dueDay}`,
      detailEn: `Pledged ${prev.qty}x ${com.nameEn} • Redeem $${formatUsd(prev.totalDue)} by D${pawnLoan.dueDay}`,
      severity: 'neutral',
    },
    { totalLoansBorrowed: prev.principal }
  );
}

function computeCargoWeightAndCap(state: GameState): { used: number; capacity: number } {
  let used = 0;
  for (const [id, item] of Object.entries(state.inventory || {})) {
    const q = safeNonNeg(item?.qty);
    const com = Object.hasOwn(COMMODITY_MAP, id) ? COMMODITY_MAP[id] : undefined;
    if (q > 0 && com) used += q * com.weight;
  }
  const baseCap = CARGO_UPGRADES[state.cargoLevel]?.capacity ?? 120;
  const norm = normalizeGangState(state.gang);
  const tierMult = RUNNER_TIERS[norm.runnerTier - 1]?.multiplier ?? 1.0;
  let rankCargo = 0;
  for (const r of RUNNER_RANKS) {
    rankCargo += safeNonNeg(norm.runnerUnits[r.id]) * r.cargoBonus;
  }
  return { used: roundTo(used, 2), capacity: baseCap + Math.round(rankCargo * tierMult) };
}

export interface PawnRedeemStatus {
  canRedeem: boolean;
  sameCity: boolean;
  hasCargoSpace: boolean;
  hasFunds: boolean;
  pledgedWeight: number;
  freeCargoWeight: number;
  cityNameAr: string;
  cityNameEn: string;
  lockReasonAr: string;
  lockReasonEn: string;
}

export function getPawnRedeemStatus(state: GameState): PawnRedeemStatus {
  const pawn = state.bank?.pawnLoan;
  if (!pawn) {
    return {
      canRedeem: false,
      sameCity: true,
      hasCargoSpace: true,
      hasFunds: false,
      pledgedWeight: 0,
      freeCargoWeight: 0,
      cityNameAr: '',
      cityNameEn: '',
      lockReasonAr: 'لا يوجد قرض رهن نشط.',
      lockReasonEn: 'No active Pawn Bridge loan.',
    };
  }
  const city = CITY_MAP[pawn.cityId];
  const cityNameAr = city?.nameAr || pawn.cityId;
  const cityNameEn = city?.nameEn || pawn.cityId;
  const com = COMMODITY_MAP[pawn.commodityId];
  const pledgedWeight = roundTo(safeNonNeg(pawn.pledgedQty) * (com?.weight ?? 1), 2);
  const { used, capacity } = computeCargoWeightAndCap(state);
  const freeCargoWeight = roundTo(Math.max(0, capacity - used), 2);
  const totalLiquid =
    safeNonNeg(state.dirtyCash) +
    safeNonNeg(state.cleanCash) +
    safeNonNeg(state.bank?.checking);

  const sameCity = state.cityId === pawn.cityId;
  const hasCargoSpace = used + pledgedWeight <= capacity + 0.001;
  const hasFunds = totalLiquid >= pawn.totalDue;

  let lockReasonAr = '';
  let lockReasonEn = '';
  if (isActionCrisisLocked(state)) {
    lockReasonAr = 'فك الرهن غير متاح أثناء الأزمات.';
    lockReasonEn = 'Cannot redeem during active crises.';
  } else if (!sameCity) {
    lockReasonAr = `البضاعة محجوزة في ${cityNameAr} — يجب السفر إليها لفك الرهن.`;
    lockReasonEn = `Cargo is vaulted in ${cityNameEn} — travel there to redeem.`;
  } else if (!hasCargoSpace) {
    lockReasonAr = `مساحة الشحن غير كافية: تحتاج ${pledgedWeight}w (المتاح ${freeCargoWeight}w).`;
    lockReasonEn = `Insufficient cargo space: need ${pledgedWeight}w (${freeCargoWeight}w free).`;
  } else if (!hasFunds) {
    lockReasonAr = `تحتاج $${formatUsd(pawn.totalDue)} سيولة لفك الرهن.`;
    lockReasonEn = `Need $${formatUsd(pawn.totalDue)} liquid cash to redeem.`;
  }

  return {
    canRedeem: lockReasonEn === '',
    sameCity,
    hasCargoSpace,
    hasFunds,
    pledgedWeight,
    freeCargoWeight,
    cityNameAr,
    cityNameEn,
    lockReasonAr,
    lockReasonEn,
  };
}

export function repayPawnBridgeLoan(state: GameState): GameState {
  if (isActionCrisisLocked(state)) return state;
  const pawn = state.bank?.pawnLoan;
  if (!pawn) return state;

  const redeemCheck = getPawnRedeemStatus(state);
  if (!redeemCheck.canRedeem) return state;

  let rem = pawn.totalDue;
  let dirtyCash = safeNonNeg(state.dirtyCash);
  let cleanCash = safeNonNeg(state.cleanCash);
  let checking = safeNonNeg(state.bank?.checking);
  const d = Math.min(dirtyCash, rem);
  dirtyCash -= d;
  rem -= d;
  const c = Math.min(cleanCash, rem);
  cleanCash -= c;
  rem -= c;
  if (rem > 0) checking = Math.max(0, checking - rem);

  // Return pledged goods cleanly into inventory (merged weighted avgCost & purity)
  const existing = state.inventory[pawn.commodityId];
  const prevQty = safeNonNegInt(existing?.qty);
  const newQty = prevQty + pawn.pledgedQty;
  const avgCost =
    newQty > 0
      ? Math.round(
          (prevQty * safeNonNeg(existing?.avgCost) + pawn.pledgedQty * pawn.pledgedAvgCost) / newQty
        )
      : pawn.pledgedAvgCost;
  const purity =
    newQty > 0
      ? roundTo(
          (prevQty * (existing?.purity ?? 1) + pawn.pledgedQty * pawn.pledgedPurity) / newQty,
          3
        )
      : pawn.pledgedPurity;

  const com = COMMODITY_MAP[pawn.commodityId];
  let next: GameState = {
    ...state,
    dirtyCash,
    cleanCash,
    inventory: {
      ...state.inventory,
      [pawn.commodityId]: { qty: newQty, avgCost, purity },
    },
    bank: {
      ...state.bank,
      checking,
      pawnLoan: null,
    },
  };
  next = appendBankLog(
    next,
    'success',
    `فككت رهن البضاعة (-$${formatUsd(pawn.totalDue)}) واستعدت ${pawn.pledgedQty} ${com?.nameAr || pawn.commodityId}.`,
    `Redeemed Pawn Loan (-$${formatUsd(pawn.totalDue)}) and recovered ${pawn.pledgedQty}x ${com?.nameEn || pawn.commodityId}.`
  );
  return recordLedger(
    next,
    {
      category: 'finance',
      kind: 'pawn_loan_repay',
      cityId: state.cityId,
      cashDelta: -pawn.totalDue,
      titleAr: `استرداد رهن البضاعة (-$${formatUsd(pawn.totalDue)})`,
      titleEn: `Redeemed Pawn Cargo (-$${formatUsd(pawn.totalDue)})`,
      detailAr: `استعادة ${pawn.pledgedQty} ${com?.nameAr || pawn.commodityId}`,
      detailEn: `Recovered ${pawn.pledgedQty}x ${com?.nameEn || pawn.commodityId}`,
      severity: 'positive',
    },
    { totalDebtPaid: pawn.totalDue }
  );
}

// ============================================================================
// 5. SYNDICATE / ALLIED DON CREDIT (Dirty Cash Borrowing When Banks Freeze)
// ============================================================================

export interface SyndicateLenderOption {
  donId: string;
  nameAr: string;
  nameEn: string;
  relation: number;
  isBloodAlly: boolean;
  maxLoan: number;
  dailyRate: number;
}

export function getSyndicateCreditOptions(
  state: GameState,
  actorId: string = 'player'
): SyndicateLenderOption[] {
  const cfg = CREDIT_SCORE_CONFIG;
  const uw = getPlayerUnderworldAlignment(state);
  const honorDiscount = uw.side === 'honor' ? uw.level * 0.0005 : 0;
  const existingDonIds = new Set((state.bank?.syndicateLoans || []).map((l) => l.lenderDonId));
  const options: SyndicateLenderOption[] = [];

  for (const rival of state.rivals || []) {
    if (existingDonIds.has(rival.id)) continue;
    const isBloodAlly = hasBloodAllianceBetween(state.warfare, actorId, rival.id);
    const hasTreaty = (state.warfare?.treaties || []).some(
      (t) =>
        t.expiresDay >= state.day &&
        (t.tier === 'trade' || t.tier === 'defensive' || t.tier === 'blood') &&
        ((t.actorA === actorId && t.actorB === rival.id) ||
          (t.actorB === actorId && t.actorA === rival.id))
    );
    const atWar = (state.warfare?.activeWars || []).some(
      (w) =>
        w.expiresDay >= state.day &&
        ((w.actorA === actorId && w.actorB === rival.id) ||
          (w.actorB === actorId && w.actorA === rival.id))
    );
    if (atWar) continue;
    if (!isBloodAlly && !hasTreaty && rival.relation < cfg.syndicateMinRel) continue;
    if (safeNonNeg(rival.netWorth) < cfg.syndicateMinDonNw) continue;

    const leverageRatio = isBloodAlly ? 0.4 : 0.25;
    const capCeiling = isBloodAlly ? cfg.syndicateBloodAllyMaxLoan : cfg.syndicateMaxLoan;
    const donLiquidCash = getDonLiquidCash(state.rivals, state.syndicateWorld, rival.id);
    const cashLiquidityCap = Math.floor((donLiquidCash * 0.75) / 1000) * 1000;
    const maxLoan = Math.min(
      capCeiling,
      cashLiquidityCap,
      Math.floor((safeNonNeg(rival.netWorth) * leverageRatio) / 1000) * 1000
    );
    if (maxLoan < cfg.syndicateMinLoan) continue;

    const dailyRate = clamp(
      roundTo(cfg.syndicateBaseDailyRate - honorDiscount - (isBloodAlly ? 0.0008 : 0), 5),
      0.0025,
      0.0065
    );
    options.push({
      donId: rival.id,
      nameAr: rival.nameAr,
      nameEn: rival.nameEn,
      relation: rival.relation,
      isBloodAlly,
      maxLoan,
      dailyRate,
    });
  }

  return options.sort((a, b) => b.maxLoan - a.maxLoan);
}

export function borrowFromSyndicateDon(
  state: GameState,
  donId: string,
  requestedAmount: number,
  requestedTermDays: number = 20,
  actorId: string = 'player'
): GameState {
  if (isActionCrisisLocked(state) || isLayingLow(state)) return state;
  if ((state.bank?.syndicateLoans || []).length >= 2) return state;

  const opt = getSyndicateCreditOptions(state, actorId).find((o) => o.donId === donId);
  if (!opt) return state;

  const cfg = CREDIT_SCORE_CONFIG;
  const amount = Math.floor(
    clamp(Number.isFinite(requestedAmount) ? requestedAmount : 0, 0, opt.maxLoan)
  );
  const termDays = clamp(
    Math.floor(Number.isFinite(requestedTermDays) ? requestedTermDays : 20),
    cfg.syndicateMinTerm,
    cfg.syndicateMaxTerm
  );
  if (amount < cfg.syndicateMinLoan) return state;

  const r = nextRand(state.prngState);
  const loan: SyndicateDebtLoan = {
    id: `synloan_${state.day}_${(r.nextState >>> 0) % 100_000}`,
    lenderDonId: opt.donId,
    lenderNameAr: opt.nameAr,
    lenderNameEn: opt.nameEn,
    principal: amount,
    remainingBalance: amount,
    dailyRate: opt.dailyRate,
    termDays,
    startDay: state.day,
    dueDay: state.day + termDays,
    defaulted: false,
  };

  // v6.9.0 Grand Symmetry: Syndicate loan principal is genuinely disbursed from the lender Don's liquid cash!
  const donDisbursed = adjustSyndicateDonTreasury(state.rivals, state.syndicateWorld, opt.donId, -amount, {
    minFloor: 0,
    affectNetWorth: false,
  });

  let next: GameState = {
    ...state,
    prngState: r.nextState,
    dirtyCash: safeNonNeg(state.dirtyCash) + amount,
    rivals: donDisbursed.rivals,
    syndicateWorld: donDisbursed.syndicateWorld,
    bank: {
      ...state.bank,
      syndicateLoans: [...(state.bank.syndicateLoans || []), loan],
    },
  };
  next = appendBankLog(
    next,
    'info',
    `قرض نقابي من ${opt.nameAr}: +$${formatUsd(amount)} كاش قذر لمدة ${termDays}ي (${(opt.dailyRate * 100).toFixed(2)}%/ي). التعثر يشعل حق ثأر!`,
    `Syndicate Credit from ${opt.nameEn}: +$${formatUsd(amount)} Dirty Cash for ${termDays}d (${(opt.dailyRate * 100).toFixed(2)}%/d). Default triggers Casus Belli!`
  );
  return recordLedger(
    next,
    {
      category: 'finance',
      kind: 'syndicate_credit_borrow',
      cityId: state.cityId,
      cashDelta: amount,
      titleAr: `قرض مافيا من ${opt.nameAr} (+$${formatUsd(amount)})`,
      titleEn: `Syndicate Loan from ${opt.nameEn} (+$${formatUsd(amount)})`,
      detailAr: `${termDays} يومًا • فائدة ${(opt.dailyRate * 100).toFixed(2)}%/ي • استحقاق ي${loan.dueDay}`,
      detailEn: `${termDays}d @ ${(opt.dailyRate * 100).toFixed(2)}%/d • Due D${loan.dueDay}`,
      severity: 'neutral',
    },
    { totalLoansBorrowed: amount }
  );
}

export function repaySyndicateLoan(
  state: GameState,
  loanId: string,
  requestedAmount?: number
): GameState {
  if (isActionCrisisLocked(state)) return state;
  const loans = state.bank?.syndicateLoans || [];
  const target = loans.find((l) => l.id === loanId);
  if (!target) return state;

  const dirty = safeNonNeg(state.dirtyCash);
  const clean = safeNonNeg(state.cleanCash);
  const checking = safeNonNeg(state.bank?.checking);
  const avail = dirty + clean + checking;
  const maxPay = Math.min(safeNonNeg(target.remainingBalance), avail);
  const pay = Math.floor(
    Math.min(maxPay, Math.max(0, Number.isFinite(requestedAmount) ? requestedAmount! : maxPay))
  );
  if (pay <= 0) return state;

  let rem = pay;
  const takeDirty = Math.min(dirty, rem);
  rem -= takeDirty;
  const takeClean = Math.min(clean, rem);
  rem -= takeClean;
  const takeCheck = Math.min(checking, rem);

  const newBal = Math.max(0, Math.round(safeNonNeg(target.remainingBalance) - pay));
  const nextLoans =
    newBal <= 0
      ? loans.filter((l) => l.id !== loanId)
      : loans.map((l) => (l.id === loanId ? { ...l, remainingBalance: newBal } : l));

  // v6.9.0 Grand Symmetry: Repayments flow back into the lender Don's real liquid cash (and interest increases Don NW!)
  const accruedInterestEst = Math.max(0, Math.round(safeNonNeg(target.remainingBalance) - safeNonNeg(target.principal)));
  const interestPortion = Math.min(pay, accruedInterestEst);
  const principalPortion = Math.max(0, pay - interestPortion);
  let nextRivalsRepay = state.rivals;
  let nextWorldRepay = state.syndicateWorld;
  if (principalPortion > 0) {
    const pRes = adjustSyndicateDonTreasury(nextRivalsRepay, nextWorldRepay, target.lenderDonId, principalPortion, {
      affectNetWorth: false,
    });
    nextRivalsRepay = pRes.rivals;
    nextWorldRepay = pRes.syndicateWorld;
  }
  if (interestPortion > 0) {
    const iRes = adjustSyndicateDonTreasury(nextRivalsRepay, nextWorldRepay, target.lenderDonId, interestPortion, {
      affectNetWorth: true,
    });
    nextRivalsRepay = iRes.rivals;
    nextWorldRepay = iRes.syndicateWorld;
  }

  let next: GameState = {
    ...state,
    dirtyCash: dirty - takeDirty,
    cleanCash: clean - takeClean,
    rivals: nextRivalsRepay,
    syndicateWorld: nextWorldRepay,
    bank: {
      ...state.bank,
      checking: checking - takeCheck,
      syndicateLoans: nextLoans,
    },
  };

  const earnedHonorBonus =
    newBal <= 0 &&
    state.day - safeNonNegInt(target.startDay) >= CREDIT_SCORE_CONFIG.minDaysForSyndicateHonorBonus;

  if (newBal <= 0) {
    if (earnedHonorBonus) {
      const nextRivals = next.rivals.map((r) =>
        r.id === target.lenderDonId ? { ...r, relation: Math.min(100, r.relation + 8) } : r
      );
      next = {
        ...next,
        rivals: nextRivals,
        syndicateWorld: syncRivalsToSyndicateWorld(next.syndicateWorld, nextRivals),
      };
      next = shiftUnderworldRep(
        next,
        20,
        `الوفاء الكامل بقرض ${target.lenderNameAr}`,
        `Honored Syndicate loan from ${target.lenderNameEn}`
      );
      next = appendBankLog(
        next,
        'success',
        `أوفيت بقرض ${target.lenderNameAr} بالكامل (-$${formatUsd(pay)} • +8 علاقة و+20 شرف).`,
        `Paid off Syndicate loan to ${target.lenderNameEn} (-$${formatUsd(pay)} • +8 Relation & +20 Honor).`
      );
    } else {
      next = appendBankLog(
        next,
        'info',
        `أغلقت قرض ${target.lenderNameAr} مبكرًا (-$${formatUsd(pay)}). السداد خلال أقل من ${CREDIT_SCORE_CONFIG.minDaysForSyndicateHonorBonus} أيام لا يمنح علاقة أو شرفًا.`,
        `Closed Syndicate loan to ${target.lenderNameEn} early (-$${formatUsd(pay)}). Payoffs under ${CREDIT_SCORE_CONFIG.minDaysForSyndicateHonorBonus}d grant no Relation/Honor bonus.`
      );
    }
  }

  return recordLedger(
    next,
    {
      category: 'finance',
      kind: newBal <= 0 ? 'syndicate_credit_paid_off' : 'syndicate_credit_repay',
      cityId: state.cityId,
      cashDelta: -pay,
      titleAr:
        newBal <= 0
          ? `سداد كامل قرض ${target.lenderNameAr} (-$${formatUsd(pay)})`
          : `دفعة قرض ${target.lenderNameAr} (-$${formatUsd(pay)})`,
      titleEn:
        newBal <= 0
          ? `Syndicate Loan Repaid: ${target.lenderNameEn} (-$${formatUsd(pay)})`
          : `Syndicate Loan Payment: ${target.lenderNameEn} (-$${formatUsd(pay)})`,
      detailAr:
        newBal <= 0
          ? earnedHonorBonus
            ? '+8 علاقة و+20 نقاط شرف'
            : 'إغلاق مبكر بلا مكافأة علاقة/شرف'
          : `المتبقي $${formatUsd(newBal)}`,
      detailEn:
        newBal <= 0
          ? earnedHonorBonus
            ? '+8 Relation & +20 Honor'
            : 'Early closure (no Relation/Honor farm)'
          : `$${formatUsd(newBal)} remaining`,
      severity: 'positive',
    },
    { totalDebtPaid: pay }
  );
}

/** Daily tick for Pawn Bridge Loans & Allied Don Syndicate Loans. */
export function processDailyUnderworldBorrowingTick(
  state: GameState,
  actorId: string = 'player'
): GameState {
  let cur = state;

  // 1) Pawn Bridge Loan forfeiture on maturity
  const pawn = cur.bank?.pawnLoan;
  if (pawn && cur.day >= pawn.dueDay) {
    const com = COMMODITY_MAP[pawn.commodityId];
    cur = { ...cur, bank: { ...cur.bank, pawnLoan: null } };
    cur = appendBankLog(
      cur,
      'warn',
      `انتهت مهلة قرض الرهن! احتفظ السمسار بـ ${pawn.pledgedQty} ${com?.nameAr || pawn.commodityId} لتصفية الدين (بدون حرارة أو محصّلين).`,
      `Pawn Bridge expired! Broker forfeited ${pawn.pledgedQty}x ${com?.nameEn || pawn.commodityId} to settle the loan cleanly (0 Heat).`
    );
    cur = recordLedger(cur, {
      category: 'finance',
      kind: 'pawn_loan_forfeit',
      cityId: cur.cityId,
      titleAr: `مصادرة بضاعة الرهن (${pawn.pledgedQty} ${com?.nameAr || pawn.commodityId})`,
      titleEn: `Pawn Collateral Forfeited (${pawn.pledgedQty}x ${com?.nameEn || pawn.commodityId})`,
      detailAr: 'تم إغلاق القرض بدون حرارة أو محصّلين',
      detailEn: 'Loan closed cleanly via collateral forfeiture',
      severity: 'warn',
    });
  }

  // 2) Syndicate Don Loans daily compounding & maturity default consequences
  const synLoans = cur.bank?.syndicateLoans || [];
  if (synLoans.length === 0) return cur;

  const surviving: SyndicateDebtLoan[] = [];
  const ledgerToAdd: LedgerEntryInput[] = [];
  const cfg = CREDIT_SCORE_CONFIG;

  for (const raw of synLoans) {
    const interest = Math.max(1, Math.round(safeNonNeg(raw.remainingBalance) * raw.dailyRate));
    const accrued = safeNonNeg(raw.remainingBalance) + interest;

    if (cur.day >= raw.dueDay) {
      // Auto-debit from Dirty Cash first if player has full funds on hand!
      const dirty = safeNonNeg(cur.dirtyCash);
      if (dirty >= accrued) {
        cur = { ...cur, dirtyCash: dirty - accrued };
        const nextRivals = cur.rivals.map((r) =>
          r.id === raw.lenderDonId ? { ...r, relation: Math.min(100, r.relation + 8) } : r
        );
        cur = {
          ...cur,
          rivals: nextRivals,
          syndicateWorld: syncRivalsToSyndicateWorld(cur.syndicateWorld, nextRivals),
        };
        cur = shiftUnderworldRep(
          cur,
          18,
          `سداد تلقائي لقرض ${raw.lenderNameAr}`,
          `Settled Syndicate loan with ${raw.lenderNameEn}`
        );
        cur = appendBankLog(
          cur,
          'success',
          `تمت تسوية قرض ${raw.lenderNameAr} تلقائيًا (-$${formatUsd(accrued)} من الكاش القذر • +8 علاقة).`,
          `Settled Syndicate loan with ${raw.lenderNameEn} automatically (-$${formatUsd(accrued)} Dirty Cash • +8 Relation).`
        );
        ledgerToAdd.push({
          category: 'finance',
          kind: 'syndicate_credit_paid_off',
          cityId: cur.cityId,
          cashDelta: -accrued,
          titleAr: `تسوية قرض مافيا: ${raw.lenderNameAr}`,
          titleEn: `Syndicate Loan Settled: ${raw.lenderNameEn}`,
          detailAr: `-$${formatUsd(accrued)} • +8 علاقة`,
          detailEn: `-$${formatUsd(accrued)} • +8 Relation`,
          severity: 'positive',
        });
      } else {
        // Default on a Mafia Don! -60 Relation, Casus Belli, -120 Honor, break treaties with them
        const nextRivals = cur.rivals.map((r) =>
          r.id === raw.lenderDonId
            ? { ...r, relation: Math.max(-100, r.relation - cfg.syndicateDefaultRelDrop) }
            : r
        );
        const isPair = (a: string, b: string) =>
          (a === actorId && b === raw.lenderDonId) || (a === raw.lenderDonId && b === actorId);
        const nextWarfare = cur.warfare
          ? {
              ...cur.warfare,
              bloodAlliances: (cur.warfare.bloodAlliances || []).filter((al) => !isPair(al.actorA, al.actorB)),
              treaties: (cur.warfare.treaties || []).filter((t) => !isPair(t.actorA, t.actorB)),
              grievances: [
                ...(cur.warfare.grievances || []),
                {
                  id: `cb-synloan-${raw.lenderDonId}-${actorId}-${cur.day}`,
                  victimId: raw.lenderDonId,
                  againstId: actorId,
                  reasonAr: `تعثّر عن سداد قرض مافيا ($${formatUsd(accrued)})`,
                  reasonEn: `Defaulted on $${formatUsd(accrued)} Syndicate loan`,
                  createdDay: cur.day,
                  expiresDay: cur.day + 20,
                  consumed: false,
                },
              ].slice(-40),
            }
          : cur.warfare;
        cur = {
          ...cur,
          rivals: nextRivals,
          syndicateWorld: syncRivalsToSyndicateWorld(cur.syndicateWorld, nextRivals),
          warfare: nextWarfare,
        };
        cur = shiftUnderworldRep(
          cur,
          cfg.syndicateDefaultHonorDrop,
          `خيانة وتعثر عن سداد قرض ${raw.lenderNameAr}`,
          `Defaulted on Syndicate loan from ${raw.lenderNameEn}`
        );
        cur = appendBankLog(
          cur,
          'danger',
          `تعثّر خطير في قرض ${raw.lenderNameAr} ($${formatUsd(accrued)})! -60 علاقة، -120 شرف، فُسخت المعاهدات، وحصل على حق ثأر (Casus Belli) ضدك!`,
          `SYNDICATE LOAN DEFAULT vs ${raw.lenderNameEn} ($${formatUsd(accrued)})! -60 Relation, -120 Honor, treaties severed & instant Casus Belli!`
        );
        ledgerToAdd.push({
          category: 'finance',
          kind: 'syndicate_credit_default',
          cityId: cur.cityId,
          titleAr: `تعثّر قرض مافيا: ${raw.lenderNameAr}`,
          titleEn: `Syndicate Loan Default: ${raw.lenderNameEn}`,
          detailAr: `-60 علاقة • -120 شرف • حق ثأر (Casus Belli)`,
          detailEn: `-60 Relation • -120 Honor • Casus Belli granted`,
          severity: 'danger',
        });
      }
    } else {
      surviving.push({ ...raw, remainingBalance: accrued });
    }
  }

  cur = {
    ...cur,
    bank: {
      ...cur.bank,
      syndicateLoans: surviving,
    },
  };
  for (const le of ledgerToAdd) {
    cur = recordLedger(cur, le);
  }
  return cur;
}

// ============================================================================
// 6. LENDING 2.0: LIVE INSPECTABLE DEAL BOARD (Rising Crews + AI Dons + Street)
// ============================================================================

const DEAL_TRAITS: ReadonlyArray<{
  ar: string;
  en: string;
  riskDelta: number;
  collateralHint: LendingCollateralType;
}> = [
  { ar: 'سيولة عالية ومستقرة (-6% خطر)', en: 'Steady Cashflow (-6% risk)', riskDelta: -6, collateralHint: 'unsecured' },
  { ar: 'يمتلك ملفات ضغط Kompromat', en: 'Holds Law Kompromat', riskDelta: 0, collateralHint: 'kompromat' },
  { ar: 'مورّد سلائف كيميائية (-4% خطر)', en: 'Precursor Supplier (-4% risk)', riskDelta: -4, collateralHint: 'cargo_precursors' },
  { ar: 'توسع محفوف بالمخاطر (+6% خطر)', en: 'Aggressive Expansion (+6% risk)', riskDelta: 6, collateralHint: 'enforcer_retainer' },
];

export function generateLendingDealBoard(state: GameState): LendingDealOffer[] {
  const rank = normalizeReputationState(state.reputation).rank;
  let rng = ((state.seed || 1337) ^ Math.imul(Math.floor(state.day / CREDIT_SCORE_CONFIG.dealBoardRefreshInterval) + 1, 0x9e3779b9)) >>> 0;
  const offers: LendingDealOffer[] = [];
  const expDay = state.day + CREDIT_SCORE_CONFIG.dealBoardRefreshInterval;

  // 1) Real Rising Crews from Syndicate World (Force Vassalage on default!)
  const risingCrews = Object.values(state.syndicateWorld?.risingCrews || {}).filter(
    (c) => !c.sponsorId || c.sponsorId === 'player'
  );
  if (risingCrews.length > 0 && rank >= 2) {
    const pick = nextRand(rng);
    rng = pick.nextState;
    const crew = risingCrews[Math.floor(pick.value * risingCrews.length)];
    const minAmt = Math.max(10_000, Math.round(safeNonNeg(crew.netWorth, 25_000) * 0.2 / 1000) * 1000);
    const maxAmt = clamp(Math.max(minAmt * 3, Math.round(safeNonNeg(crew.netWorth, 50_000) * 1.4 / 1000) * 1000), 25_000, 1_500_000);
    offers.push({
      id: `deal_crew_${crew.id}_${state.day}`,
      borrowerTier: rank >= 5 ? 'crew' : 'broker',
      entityKind: 'rising_crew',
      entityId: crew.id,
      borrowerNameAr: crew.nameAr,
      borrowerNameEn: crew.nameEn,
      traitAr: 'عصابة صاعدة حقيقية • مصادرة التعثر = فرض التبعية قسرًا!',
      traitEn: 'Live Rising Crew • Default Seize = Force Vassalage!',
      minAmount: Math.min(minAmt, maxAmt),
      maxAmount: maxAmt,
      recommendedRate: 30,
      recommendedTerm: 14,
      baseRiskDelta: -2,
      collateralHint: 'enforcer_retainer',
      expiresDay: expDay,
    });
  }

  // 2) Real War-Bleeding or Friendly AI Dons (War Loan -> Council Vote Seize!)
  const livingDons = (state.rivals || []).filter((r) => r.relation >= -30);
  if (livingDons.length > 0 && rank >= 5) {
    const warringIds = new Set<string>();
    for (const w of state.warfare?.activeWars || []) {
      if (w.expiresDay >= state.day) {
        warringIds.add(w.actorA);
        warringIds.add(w.actorB);
      }
    }
    const prioritized = [...livingDons].sort((a, b) => {
      const aw = warringIds.has(a.id) ? 1 : 0;
      const bw = warringIds.has(b.id) ? 1 : 0;
      return bw - aw || b.relation - a.relation;
    });
    const don = prioritized[0];
    const isWarring = warringIds.has(don.id);
    const maxAmt = clamp(Math.round(safeNonNeg(don.netWorth, 200_000) * 0.45 / 5000) * 5000, 100_000, 15_000_000);
    offers.push({
      id: `deal_don_${don.id}_${state.day}`,
      borrowerTier: rank >= 7 ? 'cartel' : 'crew',
      entityKind: 'don',
      entityId: don.id,
      borrowerNameAr: don.nameAr,
      borrowerNameEn: don.nameEn,
      traitAr: isWarring
        ? 'دون في حرب نشطة • الإقراض يرفع العلاقة +12 والتعثر يصادر صوته بالمجلس!'
        : 'دون مجلس • الإقراض يرفع العلاقة +12 والتعثر يصادر صوته بالمجلس!',
      traitEn: isWarring
        ? 'War-Bleeding Don • Lending adds +12 Rel; Default Seize locks Council Vote!'
        : 'Council Don • Lending adds +12 Rel; Default Seize locks Council Vote!',
      minAmount: Math.min(50_000, maxAmt),
      maxAmount: maxAmt,
      recommendedRate: isWarring ? 48 : 34,
      recommendedTerm: 21,
      baseRiskDelta: isWarring ? 6 : -4,
      collateralHint: 'kompromat',
      expiresDay: expDay,
    });
  }

  // 3) Trait-Tagged Street / Broker / Crew / Cartel Deals (always populate up to 5 offers total)
  const tiers: BorrowerTierId[] =
    rank >= 7
      ? ['merchant', 'broker', 'crew', 'cartel']
      : rank >= 5
      ? ['merchant', 'broker', 'crew']
      : rank >= 3
      ? ['merchant', 'broker']
      : ['merchant'];

  const STREET_NAMES: Record<BorrowerTierId, ReadonlyArray<{ ar: string; en: string }>> = {
    merchant: [
      { ar: 'مخازن روسو الغذائية', en: 'Russo Wholesale Foods' },
      { ar: 'مجوهرات البرونكس', en: 'Bronx Pawn & Gold' },
      { ar: 'ورشة سالفاتوري', en: 'Salvatore Auto Shop' },
    ],
    broker: [
      { ar: 'نادي المخمل الليلي', en: 'Velvet Room Promoter' },
      { ar: 'سمسار رهانات مانهاتن', en: 'Manhattan Sportsbook' },
      { ar: 'وسيط يخت ميامي', en: 'Miami Marina Broker' },
    ],
    crew: [
      { ar: 'خلية أرصفة أنتويرب', en: 'Antwerp Dockside Crew' },
      { ar: 'عصابة أنفاق الحدود', en: 'Border Tunnel Crew' },
    ],
    cartel: [
      { ar: 'اتحاد شحن روتردام', en: 'Rotterdam Freight Cartel' },
      { ar: 'تحالف جبال الأنديز', en: 'Andes Sovereign Cartel' },
    ],
  };

  let slot = 0;
  while (offers.length < 5 && slot < 8) {
    slot += 1;
    const rT = nextRand(rng);
    rng = rT.nextState;
    const rN = nextRand(rng);
    rng = rN.nextState;
    const rTr = nextRand(rng);
    rng = rTr.nextState;

    const tier = tiers[slot % tiers.length];
    const pool = STREET_NAMES[tier];
    const pickedName = pool[Math.floor(rN.value * pool.length) % pool.length];
    const trait = DEAL_TRAITS[Math.floor(rTr.value * DEAL_TRAITS.length) % DEAL_TRAITS.length];
    const capByTier: Record<BorrowerTierId, [number, number, number]> = {
      merchant: [2_000, 120_000, 24],
      broker: [10_000, 1_000_000, 35],
      crew: [25_000, 6_000_000, 45],
      cartel: [150_000, 25_000_000, 55],
    };
    const [minA, maxA, recRate] = capByTier[tier];
    offers.push({
      id: `deal_st_${tier}_${slot}_${state.day}`,
      borrowerTier: tier,
      entityKind: 'street',
      borrowerNameAr: pickedName.ar,
      borrowerNameEn: pickedName.en,
      traitAr: trait.ar,
      traitEn: trait.en,
      minAmount: minA,
      maxAmount: maxA,
      recommendedRate: recRate,
      recommendedTerm: tier === 'cartel' ? 30 : tier === 'crew' ? 21 : 14,
      baseRiskDelta: trait.riskDelta,
      collateralHint: trait.collateralHint,
      expiresDay: expDay,
    });
  }

  return offers;
}

export function getActiveLendingDeals(state: GameState): LendingDealOffer[] {
  const existing = state.bank?.lendingDeals;
  if (
    Array.isArray(existing) &&
    existing.length > 0 &&
    safeNonNegInt(state.bank?.lendingDealsRefreshedDay) + CREDIT_SCORE_CONFIG.dealBoardRefreshInterval > state.day
  ) {
    return existing;
  }
  return generateLendingDealBoard(state);
}

export interface DealBoardRefreshStatus {
  canRefresh: boolean;
  isFree: boolean;
  fee: number;
  refreshedToday: boolean;
  lockReasonAr: string;
  lockReasonEn: string;
}

export function getDealBoardRefreshStatus(state: GameState): DealBoardRefreshStatus {
  const lastDay = safeNonNegInt(state.bank?.lendingDealsRefreshedDay);
  const refreshedToday = lastDay > 0 && lastDay === state.day;
  const isFree =
    lastDay === 0 || state.day - lastDay >= CREDIT_SCORE_CONFIG.dealBoardRefreshInterval;
  const fee = isFree ? 0 : CREDIT_SCORE_CONFIG.dealBoardEarlyRefreshFee;
  const totalLiquid =
    safeNonNeg(state.dirtyCash) +
    safeNonNeg(state.cleanCash) +
    safeNonNeg(state.bank?.checking);

  let lockReasonAr = '';
  let lockReasonEn = '';
  if (isActionCrisisLocked(state)) {
    lockReasonAr = 'التحديث مغلق أثناء الأزمات.';
    lockReasonEn = 'Unavailable during crises.';
  } else if (refreshedToday) {
    lockReasonAr = 'تم تحديث لوحة الصفقات اليوم بالفعل — عد غدًا.';
    lockReasonEn = 'Deal board already refreshed today — check back tomorrow.';
  } else if (fee > 0 && totalLiquid < fee) {
    lockReasonAr = `تحتاج $${formatUsd(fee)} عمولة وسيط لتحديث اللوحة مبكرًا.`;
    lockReasonEn = `Need $${formatUsd(fee)} broker fee for an early refresh.`;
  }

  return {
    canRefresh: lockReasonEn === '',
    isFree,
    fee,
    refreshedToday,
    lockReasonAr,
    lockReasonEn,
  };
}

export function refreshLendingDealBoard(state: GameState): GameState {
  const status = getDealBoardRefreshStatus(state);
  if (!status.canRefresh) return state;

  let dirtyCash = safeNonNeg(state.dirtyCash);
  let cleanCash = safeNonNeg(state.cleanCash);
  let checking = safeNonNeg(state.bank?.checking);
  if (status.fee > 0) {
    let rem = status.fee;
    const d = Math.min(dirtyCash, rem);
    dirtyCash -= d;
    rem -= d;
    const c = Math.min(cleanCash, rem);
    cleanCash -= c;
    rem -= c;
    if (rem > 0) checking = Math.max(0, checking - rem);
  }

  const r = nextRand(state.prngState);
  const deals = generateLendingDealBoard({ ...state, seed: r.nextState });
  let next: GameState = {
    ...state,
    dirtyCash,
    cleanCash,
    prngState: r.nextState,
    bank: {
      ...state.bank,
      checking,
      lendingDeals: deals,
      lendingDealsRefreshedDay: state.day,
    },
  };
  if (status.fee > 0) {
    next = recordLedger(next, {
      category: 'finance',
      kind: 'lending_board_refresh',
      cityId: state.cityId,
      cashDelta: -status.fee,
      titleAr: `تحديث لوحة الإقراض (-$${formatUsd(status.fee)})`,
      titleEn: `Refreshed Lending Board (-$${formatUsd(status.fee)})`,
      detailAr: 'عمولة سمسار لجلب صفقات جديدة مبكرًا',
      detailEn: 'Broker fee to source fresh lending leads early',
      severity: 'neutral',
    });
  }
  return next;
}

// ============================================================================
// 7. ACTIVE CONTRACT MANAGEMENT (Early Recall, Debt Factoring, Reroute Payout)
// ============================================================================

export function factorPlayerLoan(state: GameState, loanId: string): GameState {
  if (isActionCrisisLocked(state) || isLayingLow(state)) return state;
  const contracts = state.bank?.lendingContracts || [];
  const loan = contracts.find((c) => c.id === loanId);
  if (!loan) return state;

  const ratio =
    loan.status === 'defaulted'
      ? CREDIT_SCORE_CONFIG.factorDefaultedRatio
      : CREDIT_SCORE_CONFIG.factorActiveRatio;
  const payout = Math.max(100, Math.round(safeNonNeg(loan.principal) * ratio));

  let next: GameState = {
    ...state,
    dirtyCash: safeNonNeg(state.dirtyCash) + payout,
    bank: {
      ...state.bank,
      lendingContracts: contracts.filter((c) => c.id !== loanId),
    },
  };
  next = appendBankLog(
    next,
    'info',
    `بيع الدين لوسيط تحصيل: بعت عقد ${loan.borrowerNameAr} مقابل +$${formatUsd(payout)} كاش قذر فوري (${Math.round(ratio * 100)}% من الأصل • 0 حرارة).`,
    `Factored Debt: Sold ${loan.borrowerNameEn}'s contract for +$${formatUsd(payout)} instant Dirty Cash (${Math.round(ratio * 100)}% of principal • 0 Heat).`
  );
  return recordLedger(next, {
    category: 'finance',
    kind: 'player_loan_factor',
    cityId: state.cityId,
    cashDelta: payout,
    profit: payout - loan.principal,
    titleAr: `بيع عقد دين: ${loan.borrowerNameAr} (+$${formatUsd(payout)})`,
    titleEn: `Factored Loan: ${loan.borrowerNameEn} (+$${formatUsd(payout)})`,
    detailAr: `سيولة فورية (${Math.round(ratio * 100)}% من الأصل) بلا حرارة أو مطلوبية`,
    detailEn: `Instant liquidity (${Math.round(ratio * 100)}% principal) with 0 Heat & 0 WP`,
    severity: 'neutral',
  });
}

export function recallPlayerLoanEarly(state: GameState, loanId: string): GameState {
  if (isActionCrisisLocked(state) || isLayingLow(state)) return state;
  const contracts = state.bank?.lendingContracts || [];
  const loan = contracts.find((c) => c.id === loanId && c.status === 'active');
  if (!loan) return state;

  const elapsed = Math.max(1, state.day - loan.startDay);
  const progress = clamp(elapsed / Math.max(1, loan.termDays), 0, 1);
  const r = nextRand(state.prngState);
  // Early recall increases distress risk by +12%
  const forcedDefault = r.value * 100 < clamp(loan.defaultRiskPct + 12, 10, 92);

  if (forcedDefault) {
    let next: GameState = {
      ...state,
      prngState: r.nextState,
      bank: {
        ...state.bank,
        lendingContracts: contracts.map((c) =>
          c.id === loanId ? { ...c, status: 'defaulted' as const, dueDay: state.day } : c
        ),
      },
    };
    next = appendBankLog(
      next,
      'warn',
      `استدعاء مبكر تعثّر! عجز ${loan.borrowerNameAr} عن السداد الفوري ودخل العقد حالة التعثّر للتحصيل أو التسوية.`,
      `Early Recall Triggered Default! ${loan.borrowerNameEn} couldn't settle early — contract moved to Defaulted for immediate action.`
    );
    return next;
  }

  const proratedInterest = Math.round(
    Math.max(0, loan.totalDue - loan.principal) * progress * 0.75
  );
  const recallPayout = Math.round(loan.principal * 0.92) + proratedInterest;
  let next: GameState = {
    ...state,
    prngState: r.nextState,
    dirtyCash: safeNonNeg(state.dirtyCash) + recallPayout,
    bank: {
      ...state.bank,
      lendingContracts: contracts.filter((c) => c.id !== loanId),
    },
  };
  next = appendBankLog(
    next,
    'success',
    `استدعاء مبكر ناجح: سدّد ${loan.borrowerNameAr} مبلغ +$${formatUsd(recallPayout)} كاش قذر فورًا وأُغلق العقد.`,
    `Early Recall Settled: ${loan.borrowerNameEn} paid +$${formatUsd(recallPayout)} Dirty Cash immediately and closed the contract.`
  );
  return recordLedger(next, {
    category: 'finance',
    kind: 'player_loan_recall',
    cityId: state.cityId,
    cashDelta: recallPayout,
    profit: recallPayout - loan.principal,
    titleAr: `استدعاء مبكر لقرض: ${loan.borrowerNameAr}`,
    titleEn: `Early Loan Recall: ${loan.borrowerNameEn}`,
    detailAr: `استلام +$${formatUsd(recallPayout)} كاش قذر فوري`,
    detailEn: `Settled immediately for +$${formatUsd(recallPayout)} Dirty Cash`,
    severity: 'positive',
  });
}

export function reroutePlayerLoanPayout(
  state: GameState,
  loanId: string,
  newDest: LendingAccountId,
  bankCreditOwed: number
): GameState {
  if (isActionCrisisLocked(state)) return state;
  const contracts = state.bank?.lendingContracts || [];
  const loan = contracts.find((c) => c.id === loanId && c.status === 'active');
  if (!loan) return state;
  if (loan.dueDay - state.day < 2) return state;
  if (newDest === 'offshore' && !state.bank?.offshoreUnlocked) return state;
  // B-03 Anti-Tunnel Guard preserved on reroute!
  if (newDest === 'offshore' && (loan.fundingSource || 'local') === 'local' && bankCreditOwed > 0) {
    return state;
  }
  if ((loan.repaymentDest || 'dirty') === newDest) return state;

  let next: GameState = {
    ...state,
    bank: {
      ...state.bank,
      lendingContracts: contracts.map((c) =>
        c.id === loanId ? { ...c, repaymentDest: newDest } : c
      ),
    },
  };
  next = appendBankLog(
    next,
    'info',
    `تم تغيير وجهة سداد قرض ${loan.borrowerNameAr} إلى «${newDest.toUpperCase()}».`,
    `Rerouted ${loan.borrowerNameEn}'s loan repayment destination to ${newDest.toUpperCase()}.`
  );
  return next;
}

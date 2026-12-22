import { BANK_CONSTANTS } from '../data/upgrades';
import { getTotalBankCreditOwed } from './bankingOverhaul';
import { isLayingLow } from './heatOps';
import { LedgerEntryInput, recordLedger } from './ledger';
import {
  clamp,
  computeWeightedOffshoreInterestClock,
  formatUsd,
  getDifficultyConfig,
  isActionCrisisLocked,
  roundTo,
  safeCappedFloor,
  safeNonNeg,
} from './mathGuards';
import { reconcileReputationRank } from './reputation';
import { GameState } from './types';
import {
  getEffectiveCityOffshoreFeeRate,
  getEffectiveOffshoreRepatriationRate,
} from './worldEvents';

export { computeWeightedOffshoreInterestClock };

/** Named banking policy constants — zero inline magic numbers across bank.ts. */
export const BANK_ENGINE_RULES = {
  offshoreTier2FrontLevel: 2,
  offshoreTier2FeeRate: 0.06,
  offshoreTier3FrontLevel: 4,
  offshoreTier3FeeRate: 0.04,
  highHeatWithdrawMinHeat: 80,
  highHeatWithdrawMaxSuspicion: 25,
  minOffshoreDeposit: 1_000,
  monthlyCycleDays: 30,
  offshoreSnipeDayOfCycle: 20,
  offshoreSafeWireBaseCap: 250_000,
  offshoreSafeWirePerFront: 150_000,
  offshoreWireMinSuspicion: 2,
  offshoreWireMaxSuspicion: 22,
  offshoreWireSuspicionScale: 6,
} as const;

export function getOffshoreWireFeeRate(frontLevel: number): number {
  const lvl = safeNonNeg(frontLevel);
  if (lvl >= BANK_ENGINE_RULES.offshoreTier3FrontLevel) return BANK_ENGINE_RULES.offshoreTier3FeeRate;
  if (lvl >= BANK_ENGINE_RULES.offshoreTier2FrontLevel) return BANK_ENGINE_RULES.offshoreTier2FeeRate;
  return BANK_CONSTANTS.offshoreDepositFee;
}

export function getOffshoreRepatriationFeeRate(): number {
  return BANK_CONSTANTS.offshoreWithdrawFee;
}

function spendCleanOrChecking(
  state: GameState,
  amount: number
): { cleanCash: number; checking: number } | null {
  if (!Number.isFinite(amount) || amount <= 0) return null;
  let cleanCash = safeNonNeg(state.cleanCash);
  let checking = safeNonNeg(state.bank.checking);
  if (cleanCash + checking < amount) return null;
  if (cleanCash >= amount) {
    cleanCash -= amount;
  } else {
    const rem = amount - cleanCash;
    cleanCash = 0;
    checking = Math.max(0, checking - rem);
  }
  return { cleanCash, checking };
}

export function depositChecking(state: GameState, amount: number): GameState {
  if (isActionCrisisLocked(state) || isLayingLow(state)) return state;
  const amt = safeCappedFloor(amount, state.cleanCash);
  if (amt <= 0) return state;

  const prevDeposited = safeNonNeg(state.bankDepositedToday);
  const nextDeposited = prevDeposited + amt;
  const threshold = BANK_CONSTANTS.ctrDepositThreshold;
  const crossedBrackets = Math.max(
    0,
    Math.floor(nextDeposited / threshold) - Math.floor(prevDeposited / threshold)
  );
  const diffSuspMult = getDifficultyConfig(state.difficulty).suspicionMult;
  const ctrBump =
    crossedBrackets > 0
      ? Math.max(1, Math.round(crossedBrackets * BANK_CONSTANTS.ctrSuspicionBump * diffSuspMult))
      : 0;

  return recordLedger(
    {
      ...state,
      cleanCash: safeNonNeg(state.cleanCash) - amt,
      bankDepositedToday: nextDeposited,
      suspicion: clamp(safeNonNeg(state.suspicion) + ctrBump, 0, 100),
      bank: { ...state.bank, checking: safeNonNeg(state.bank.checking) + amt },
    },
    {
      category: 'finance',
      kind: 'bank_deposit',
      cityId: state.cityId,
      titleAr: `إيداع في الحساب الجاري ($${formatUsd(amt)})`,
      titleEn: `Deposited $${formatUsd(amt)} into Checking`,
      detailAr:
        ctrBump > 0
          ? `إيداع نقدي ضخم ($25K+) أثار تقرير CTR (+${ctrBump}% شك مالي)`
          : 'تحويل داخلي 0% عمولة من الكاش النظيف إلى الجاري',
      detailEn:
        ctrBump > 0
          ? `Large cash deposit ($25K+) triggered CTR report (+${ctrBump}% Suspicion)`
          : '0% fee transfer from Clean Cash to Checking',
      cashDelta: 0,
      severity: ctrBump > 0 ? 'warn' : 'neutral',
    }
  );
}

export function withdrawChecking(state: GameState, amount: number): GameState {
  if (isActionCrisisLocked(state) || isLayingLow(state)) return state;
  const amt = safeCappedFloor(amount, state.bank.checking);
  if (amt <= 0) return state;

  const prevWithdrawn = safeNonNeg(state.bankWithdrawnToday);
  const nextWithdrawn = prevWithdrawn + amt;
  const bracket = BANK_CONSTANTS.highHeatWithdrawThreshold;
  const crossed = Math.max(
    0,
    Math.floor(nextWithdrawn / bracket) - Math.floor(prevWithdrawn / bracket)
  );
  const diffSuspMult = getDifficultyConfig(state.difficulty).suspicionMult;
  const suspicionBump =
    safeNonNeg(state.heat) >= BANK_ENGINE_RULES.highHeatWithdrawMinHeat && crossed > 0
      ? clamp(
          Math.max(1, Math.round(crossed * BANK_CONSTANTS.highHeatWithdrawSuspicion * diffSuspMult)),
          1,
          BANK_ENGINE_RULES.highHeatWithdrawMaxSuspicion
        )
      : 0;

  return recordLedger(
    {
      ...state,
      cleanCash: safeNonNeg(state.cleanCash) + amt,
      bankWithdrawnToday: nextWithdrawn,
      suspicion: clamp(safeNonNeg(state.suspicion) + suspicionBump, 0, 100),
      bank: { ...state.bank, checking: safeNonNeg(state.bank.checking) - amt },
    },
    {
      category: 'finance',
      kind: 'bank_withdraw',
      cityId: state.cityId,
      titleAr: `سحب من الحساب الجاري ($${formatUsd(amt)})`,
      titleEn: `Withdrew $${formatUsd(amt)} from Checking`,
      detailAr: suspicionBump > 0 ? `سحب كبير أثناء حرارة عالية (+${suspicionBump}% شك)` : 'سحب إلى الكاش النظيف',
      detailEn: suspicionBump > 0 ? `Large high-Heat withdrawal (+${suspicionBump}% Suspicion)` : 'Withdrawn to Clean Cash',
      cashDelta: 0,
      severity: suspicionBump > 0 ? 'warn' : 'neutral',
    }
  );
}

export function unlockOffshore(state: GameState): GameState {
  if (isActionCrisisLocked(state) || state.bank.offshoreUnlocked) return state;
  const paid = spendCleanOrChecking(state, BANK_CONSTANTS.offshoreUnlockCost);
  if (!paid) return state;

  return recordLedger(
    {
      ...state,
      cleanCash: paid.cleanCash,
      bank: { ...state.bank, checking: paid.checking, offshoreUnlocked: true },
    },
    {
      category: 'finance',
      kind: 'unlock_offshore',
      cityId: state.cityId,
      titleAr: `فتح حساب الأوفشور السري ($${formatUsd(BANK_CONSTANTS.offshoreUnlockCost)})`,
      titleEn: `Unlocked Offshore Account ($${formatUsd(BANK_CONSTANTS.offshoreUnlockCost)})`,
      detailAr: 'درع محصّن 100% ضد تجميد الـ FBI',
      detailEn: '100% FBI-proof survival shield unlocked',
      cashDelta: -BANK_CONSTANTS.offshoreUnlockCost,
      severity: 'positive',
    }
  );
}

export function depositOffshore(
  state: GameState,
  amount: number,
  actorId: string = 'player'
): GameState {
  if (isActionCrisisLocked(state) || !state.bank.offshoreUnlocked) return state;
  // Anti-exploit guard: Cannot wire borrowed Bank Credit funds into Offshore sanctuary
  const bankOwed = getTotalBankCreditOwed(state);
  const transferableChecking = Math.max(0, safeNonNeg(state.bank.checking) - bankOwed);
  const amt = safeCappedFloor(amount, transferableChecking);
  if (amt < BANK_ENGINE_RULES.minOffshoreDeposit) return state;

  const feeRate = getEffectiveCityOffshoreFeeRate(state);
  const fee = Math.round(amt * feeRate);
  const net = amt - fee;
  const feePct = Math.round(feeRate * 100);
  const nextInterestClock = computeWeightedOffshoreInterestClock(
    state.bank.offshore,
    state.bank.lastOffshoreInterestDay,
    net,
    state.day
  );

  const logged = recordLedger(
    {
      ...state,
      bank: {
        ...state.bank,
        checking: safeNonNeg(state.bank.checking) - amt,
        offshore: safeNonNeg(state.bank.offshore) + net,
        lastOffshoreInterestDay: nextInterestClock,
      },
    },
    {
      category: 'finance',
      kind: 'offshore_deposit',
      cityId: state.cityId,
      titleAr: `حوالة للأوفشور (+$${formatUsd(net)})`,
      titleEn: `Offshore Wire (+$${formatUsd(net)})`,
      detailAr: `من الحساب الجاري ($${formatUsd(amt)}) • رسوم هيكلة ${feePct}%: -$${formatUsd(fee)}`,
      detailEn: `From Checking ($${formatUsd(amt)}) • ${feePct}% shell wire fee: -$${formatUsd(fee)}`,
      cashDelta: -fee,
      severity: 'neutral',
    },
    { totalLaunderFees: fee }
  );
  return reconcileReputationRank(logged, actorId);
}

/** v5.2.0 Dynamic Offshore Safe Repatriation Allowance: scales with Front tier AND 15% of Offshore balance. */
export function getEffectiveOffshoreSafeWireCap(state: GameState): number {
  const baseByFront =
    BANK_ENGINE_RULES.offshoreSafeWireBaseCap +
    safeNonNeg(state.frontLevel) * BANK_ENGINE_RULES.offshoreSafeWirePerFront;
  const startOfDayOffshore =
    safeNonNeg(state.bank?.offshore) + safeNonNeg(state.offshoreWithdrawnToday);
  const vaultShare = Math.round((startOfDayOffshore * 0.15) / 1_000) * 1_000;
  return Math.max(baseByFront, vaultShare);
}

export function withdrawOffshore(state: GameState, amount: number): GameState {
  if (isActionCrisisLocked(state) || !state.bank.offshoreUnlocked) return state;
  const pledged = safeNonNeg(state.bank.offshorePledged);
  const freeOffshore = Math.max(0, safeNonNeg(state.bank.offshore) - pledged);
  const amt = safeCappedFloor(amount, freeOffshore);
  if (amt <= 0) return state;

  const feeRate = getEffectiveOffshoreRepatriationRate(state);
  const fee = feeRate > 0 ? Math.max(1, Math.ceil(amt * feeRate)) : 0;
  const net = amt - fee;
  if (net <= 0) return state;
  const feePct = Math.round(feeRate * 100);

  const safeWireCap = getEffectiveOffshoreSafeWireCap(state);
  const prevOffOut = safeNonNeg(state.offshoreWithdrawnToday);
  const nextOffOut = prevOffOut + amt;
  const newExcess = Math.max(
    0,
    Math.max(0, nextOffOut - safeWireCap) - Math.max(0, prevOffOut - safeWireCap)
  );
  const diffSuspMult = getDifficultyConfig(state.difficulty).suspicionMult;
  const wireSuspGain =
    newExcess > 0
      ? clamp(
          roundTo(
            (newExcess / safeWireCap) * BANK_ENGINE_RULES.offshoreWireSuspicionScale * diffSuspMult,
            1
          ),
          BANK_ENGINE_RULES.offshoreWireMinSuspicion,
          BANK_ENGINE_RULES.offshoreWireMaxSuspicion
        )
      : 0;

  return recordLedger(
    {
      ...state,
      offshoreWithdrawnToday: nextOffOut,
      suspicion:
        wireSuspGain > 0
          ? clamp(roundTo(safeNonNeg(state.suspicion) + wireSuspGain, 1), 0, 100)
          : state.suspicion,
      bank: {
        ...state.bank,
        checking: safeNonNeg(state.bank.checking) + net,
        offshore: safeNonNeg(state.bank.offshore) - amt,
      },
    },
    {
      category: 'finance',
      kind: 'offshore_withdraw',
      cityId: state.cityId,
      titleAr: `إعادة توطين من الأوفشور (+$${formatUsd(net)} للجاري)`,
      titleEn: `Offshore Repatriation (+$${formatUsd(net)} to Checking)`,
      detailAr:
        fee > 0
          ? `إجمالي مسحوب $${formatUsd(amt)} • رسوم إعادة توطين ${feePct}%: -$${formatUsd(fee)}`
          : `إجمالي مسحوب $${formatUsd(amt)} • رسوم إعادة توطين 0% ($0)`,
      detailEn:
        fee > 0
          ? `Gross $${formatUsd(amt)} • ${feePct}% repatriation fee: -$${formatUsd(fee)}`
          : `Gross $${formatUsd(amt)} • 0% repatriation fee ($0)`,
      cashDelta: fee > 0 ? -fee : undefined,
      severity: 'neutral',
    },
    fee > 0 ? { totalLaunderFees: fee } : undefined
  );
}

type BankLog = { type: 'success' | 'warn'; ar: string; en: string };

/** Pure settlement helper: Offshore Monthly Interest (every 30 days, tiered & capped at $500K/mo). */
function settleOffshoreMonthlyInterest(
  bank: GameState['bank'],
  day: number,
  cityId: string
): {
  offshore: number;
  lastOffshoreInterestDay: number;
  yieldEarned: number;
  logs: BankLog[];
  ledgerEntries: LedgerEntryInput[];
} {
  let offshore = safeNonNeg(bank.offshore);
  let lastOffshoreInterestDay = safeNonNeg(bank.lastOffshoreInterestDay);
  let yieldEarned = 0;
  const logs: BankLog[] = [];
  const ledgerEntries: LedgerEntryInput[] = [];

  const cycle = BANK_ENGINE_RULES.monthlyCycleDays;
  if (bank.offshoreUnlocked && offshore > 0 && day - lastOffshoreInterestDay >= cycle) {
    const monthsDue = Math.floor((day - lastOffshoreInterestDay) / cycle);
    for (let m = 0; m < monthsDue; m++) {
      const tier1Bal = Math.min(offshore, 50_000_000);
      const tier2Bal = Math.max(0, Math.min(offshore - 50_000_000, 200_000_000));
      const tier3Bal = Math.max(0, offshore - 250_000_000);
      const rawInterest = Math.round(
        tier1Bal * BANK_CONSTANTS.offshoreMonthlyRate +
          tier2Bal * (BANK_CONSTANTS.offshoreMonthlyRate * 0.4) +
          tier3Bal * (BANK_CONSTANTS.offshoreMonthlyRate * 0.1)
      );
      const interest = Math.min(500_000, rawInterest);
      if (interest > 0) {
        offshore += interest;
        yieldEarned += interest;
      }
    }
    lastOffshoreInterestDay += monthsDue * cycle;

    if (yieldEarned > 0) {
      logs.push({
        type: 'success',
        ar: `أرباح حساب الأوفشور الشهرية: +$${formatUsd(yieldEarned)}.`,
        en: `Monthly Offshore account interest: +$${formatUsd(yieldEarned)}.`,
      });
      ledgerEntries.push({
        category: 'finance',
        kind: 'offshore_interest',
        cityId,
        cashDelta: yieldEarned,
        profit: yieldEarned,
        titleAr: `فائدة الأوفشور الشهرية (+$${formatUsd(yieldEarned)})`,
        titleEn: `Offshore Monthly Interest (+$${formatUsd(yieldEarned)})`,
        detailAr:
          monthsDue > 1
            ? `تسوية ${monthsDue} أشهر • الرصيد الجديد $${formatUsd(offshore)}`
            : `الرصيد الجديد في الأوفشور $${formatUsd(offshore)}`,
        detailEn:
          monthsDue > 1
            ? `${monthsDue} cycles settled • New Offshore balance $${formatUsd(offshore)}`
            : `New Offshore balance $${formatUsd(offshore)}`,
        severity: 'positive',
      });
    }
  }

  return { offshore, lastOffshoreInterestDay, yieldEarned, logs, ledgerEntries };
}

export function processDailyBankTick(state: GameState): {
  nextBank: GameState['bank'];
  cleanCashAdded: number;
  bankYieldEarned: number;
  bondDefaultLoss: number;
  nextPrng: number;
  logs: BankLog[];
  ledgerEntries: LedgerEntryInput[];
} {
  const offRes = settleOffshoreMonthlyInterest(state.bank, state.day, state.cityId);

  return {
    nextBank: {
      ...state.bank,
      checking: safeNonNeg(state.bank.checking),
      offshore: offRes.offshore,
      lastOffshoreInterestDay: offRes.lastOffshoreInterestDay,
      cds: [],
      bonds: [],
    },
    cleanCashAdded: 0,
    bankYieldEarned: offRes.yieldEarned,
    bondDefaultLoss: 0,
    nextPrng: state.prngState,
    logs: offRes.logs,
    ledgerEntries: offRes.ledgerEntries,
  };
}

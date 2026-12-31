import { describe, expect, it } from 'vitest';
import { getGangBonusCost } from '../../data/upgrades';
import { GAME_UPDATES, LATEST_GAME_UPDATE } from '../../data/updates';
import { processDailyBankTick } from '../bank';
import {
  BORROWER_TIERS,
  PLAYER_LENDING_CONFIG,
  getMaxLendingPortfolioCap,
  getPlayerLendingPreview,
  issuePlayerLoan,
  processDailyPlayerLendingTick,
  resolveDefaultedLoan,
} from '../bankingOverhaul';
import { computeOperationalAlerts } from '../alerts';
import { computeEmpireAnalytics } from '../ledgerAnalytics';
import { analyzeEmpireStrategy } from '../ledgerAdvisor';
import { createDefaultProfile, evaluateLiveProfileProgress } from '../../utils/profileManager';
import { activateGoDark } from '../heatOps';
import { advanceDays, buyCommodity, createInitialState, sellCommodity } from '../turnProcessor';
import { GameState } from '../types';
import { continueAfterVictory } from '../victory';
import { executeDirectThreat } from '../wanted';
import { hydrateSavedState } from '../../utils/saveManager';

describe('v3.2.0 — Deep Economic Rebalance, Late-Game Anti-Exploit & 30-Point QA Seal', () => {
  it('1. Anti-Exploit Lending 3.0: blocks 1-day loans, rank-gates tiers, caps portfolio at $150M & enforces principal-only Enforce', () => {
    const base = createInitialState('endless', 32001, 'legendary');
    expect(getPlayerLendingPreview({ ...base, dirtyCash: 500_000 }, 'cartel', 100_000, 30, 20).canIssue).toBe(false);
    expect(getPlayerLendingPreview({ ...base, dirtyCash: 100_000 }, 'merchant', 10_000, 1, 10).canIssue).toBe(false);
    expect(BORROWER_TIERS.cartel.maxAmount).toBe(50_000_000);
    expect(PLAYER_LENDING_CONFIG.minTermDays).toBe(7);

    const kingpin: GameState = {
      ...base,
      dirtyCash: 300_000_000,
      frontLevel: 5,
      reputation: { ...base.reputation!, rank: 8, rp: 6000 },
      gang: {
        ...base.gang,
        enforcers: 10,
        combatUnits: { soldiers: 0, sicarios: 0, militia: 0, specops: 10 },
      },
    };
    expect(getMaxLendingPortfolioCap(kingpin)).toBe(150_000_000);

    let s = kingpin;
    for (let i = 0; i < 3; i++) {
      s = issuePlayerLoan(s, 'cartel', 50_000_000, 30, 30, { fundingSource: 'local', repaymentDest: 'dirty' });
    }
    expect(s.bank.lendingContracts?.length).toBe(3);
    expect(getPlayerLendingPreview(s, 'cartel', 50_000_000, 30, 30).canIssue).toBe(false);

    const c0 = s.bank.lendingContracts![0];
    const defaulted: GameState = {
      ...s,
      bank: { ...s.bank, lendingContracts: [{ ...c0, status: 'defaulted' }] },
    };
    const cashBefore = defaulted.dirtyCash;
    const enforced = resolveDefaultedLoan(defaulted, c0.id, 'enforce', 'player');
    const recovered = enforced.dirtyCash - cashBefore;
    expect(recovered).toBeGreaterThan(0);
    expect(recovered).toBeLessThanOrEqual(Math.round(c0.principal * 0.85));
    expect(enforced.wanted!.points).toBeGreaterThan(0);
  });

  it('2. Anti-Free-Laundering, Offshore $500K/mo Yield Cap & Capped Crew Loyalty Bonus', () => {
    const base = createInitialState('endless', 32002, 'legendary');
    const richOffshore: GameState = {
      ...base,
      day: 31,
      bank: { ...base.bank, offshoreUnlocked: true, offshore: 800_000_000_000, lastOffshoreInterestDay: 1 },
    };
    const bTick = processDailyBankTick(richOffshore);
    expect(bTick.bankYieldEarned).toBeLessThanOrEqual(500_000);

    const bonusCost = getGangBonusCost(
      { ...base.gang, runners: 33, enforcers: 34, runnerUnits: { mules: 0, couriers: 0, lieutenants: 0, capos: 33 }, combatUnits: { soldiers: 0, sicarios: 0, militia: 0, specops: 34 } },
      3_284_000_000_000
    );
    expect(bonusCost).toBeLessThan(1_000_000);

    const launderAttempt: GameState = {
      ...base,
      day: 35,
      dirtyCash: 0,
      cleanCash: 0,
      frontLevel: 1,
      bank: {
        ...base.bank,
        lendingContracts: [
          {
            id: 'test-wash-1',
            borrowerTier: 'cartel',
            borrowerNameAr: 'كارتيل',
            borrowerNameEn: 'Cartel',
            principal: 10_000_000,
            interestRate: 0.3,
            totalDue: 13_000_000,
            termDays: 30,
            startDay: 5,
            dueDay: 35,
            defaultRiskPct: 0,
            status: 'active',
            extensionsUsed: 0,
            repaymentDest: 'clean',
            fundingSource: 'local',
          },
        ],
      },
    };
    const repTick = processDailyPlayerLendingTick(launderAttempt, 'player');
    expect(repTick.nextState.cleanCash).toBeLessThan(100_000);
    expect(repTick.nextState.dirtyCash).toBeGreaterThan(10_000_000);
    expect(repTick.nextState.suspicion).toBeGreaterThan(15);
  });

  it('3. Seals QA-03 (Ghost cap), BL-06 (Endless rate), BL-19 (Cartel War clock expiry), BL-20 (Rewind persistence) & BL-24 (Travel deadline)', () => {
    const ghostBase = createInitialState('90d', 32003, 'legendary');
    const armedGhost: GameState = {
      ...ghostBase,
      gang: { ...ghostBase.gang, enforcers: 1, combatUnits: { soldiers: 1, sicarios: 0, militia: 0, specops: 0 } },
    };
    let foundFail = false;
    for (let seed = 1; seed <= 40; seed++) {
      const res = executeDirectThreat({ ...armedGhost, prngState: seed * 12345 }, 'customs_dea');
      if (res.wanted!.points > 0) {
        expect(res.wanted!.identified).toBe(false);
        expect(res.wanted!.timesArrested).toBe(0);
        expect(res.wanted!.points).toBeLessThanOrEqual(299);
        foundFail = true;
        break;
      }
    }
    expect(foundFail).toBe(true);

    const easy30Win: GameState = {
      ...createInitialState('30d', 32004, 'easy'),
      day: 30,
      gameOver: true,
      victory: true,
    };
    expect(easy30Win.debtInterestRate).toBeCloseTo(0.0192, 4);
    const endlessCont = continueAfterVictory(easy30Win);
    expect(endlessCont.durationMode).toBe('endless');
    expect(endlessCont.debtInterestRate).toBeCloseTo(0.006, 4);

    const domEnd: GameState = {
      ...createInitialState('30d', 32005, 'easy', 'domination'),
      day: 29,
      dirtyCash: 50_000,
    };
    const afterClock = advanceDays(domEnd, 1);
    expect(afterClock.gameOver).toBe(true);
    expect(afterClock.victory).toBe(false);

    const hydrated = hydrateSavedState({ ...domEnd, rewindEverUsed: true });
    expect(hydrated.rewindEverUsed).toBe(true);

    const nearEnd: GameState = {
      ...createInitialState('30d', 32006, 'easy'),
      day: 29,
      dirtyCash: 50_000,
    };
    const blockedTrip = advanceDays(nearEnd, 3, 'tokyo');
    expect(blockedTrip.cityId).toBe(nearEnd.cityId);
    expect(blockedTrip.dirtyCash).toBe(50_000);
    expect(blockedTrip.day).toBe(29);
  });

  it('4. Seals QA-05/BL-18 (Legendary Go Dark scaled Journal), BL-17 (0% Heat calm factor), BL-08 (break-even sales), BL-02 (Checking stash alert) & BL-27 (sole LATEST badge)', () => {
    const leg = createInitialState('90d', 32007, 'legendary');
    const prep: GameState = {
      ...leg,
      dirtyCash: 50_000,
      heat: 26,
      gang: { ...leg.gang, hasSafeHouse: true },
    };
    const dark = activateGoDark(prep);
    expect(dark.heat).toBe(12);
    const nextDay = advanceDays(dark, 1);
    const snap = nextDay.ledger!.dailySnapshots![0];
    expect(snap.heatDelta).toBeCloseTo(-9.2, 1);
    expect(snap.heatFactors.find((f) => f.code === 'cool_godark')?.val).toBe(-7.2);

    const zeroHeat = advanceDays({ ...leg, dirtyCash: 20_000, heat: 0 }, 1);
    const zSnap = zeroHeat.ledger!.dailySnapshots![0];
    expect(zSnap.heatFactors.some((f) => f.code === 'cool_base')).toBe(false);
    expect(zSnap.heatFactors.some((f) => f.code === 'heat_zero_calm')).toBe(true);

    const tradeBase = createInitialState('90d', 32008, 'easy');
    const bought = buyCommodity(tradeBase, 'weed', 5);
    const sold = sellCommodity(bought, 'weed', 5);
    const analytics = computeEmpireAnalytics(sold);
    expect(analytics.breakEvenSalesCount).toBe(1);
    const dossier = analyzeEmpireStrategy(sold, analytics, 'player');
    const profPillar = dossier.pillars.find((p) => p.id === 'profitability');
    expect(profPillar?.noteEn).not.toBe('No closed sales yet');

    // BL-16: All-Time Peak NW never drops after a quiet day's upkeep
    const baseProf = createDefaultProfile();
    const d1State = createInitialState('90d', 32010, 'easy'); // D1 NW = $3,500
    const d2Quiet = advanceDays(d1State, 1); // Quiet day lowers NW below $3,500
    const evalD1 = evaluateLiveProfileProgress(baseProf, d1State, {
      sandboxUsed: false,
      rewindUsed: false,
      academyCompletedCount: 0,
    });
    const evalD2FromStaleBase = evaluateLiveProfileProgress(baseProf, d2Quiet, {
      sandboxUsed: false,
      rewindUsed: false,
      academyCompletedCount: 0,
    });
    expect(evalD2FromStaleBase.career.peakNetWorth).toBeGreaterThanOrEqual(evalD1.career.peakNetWorth);

    const withStashAndChecking: GameState = {
      ...createInitialState('90d', 32009, 'easy'),
      day: 5,
      dirtyCash: 500,
      cleanCash: 0,
      bank: { ...createInitialState('90d', 32009, 'easy').bank, checking: 50_000 },
      stashHouses: {
        bronx: { cityId: 'bronx', level: 3, capacity: 1400, dailyUpkeep: 820, items: {}, maxHeatPause: 55, ownerId: 'player' },
      },
    };
    const alerts = computeOperationalAlerts(withStashAndChecking, 'player');
    expect(alerts.some((a) => a.id === 'cash_runway_critical')).toBe(false);

    expect(LATEST_GAME_UPDATE.version).toBe('v6.10.1');
    expect(GAME_UPDATES.filter((u) => u.badgeEn === 'LATEST').length).toBe(1);
  });
});

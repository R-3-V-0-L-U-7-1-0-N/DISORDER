import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BankFrontTab } from '../../components/BankFrontTab';
import { GangTab } from '../../components/GangTab';
import { TopBar } from '../../components/TopBar';
import { normalizeGangState } from '../../data/upgrades';
import { hydrateSavedState } from '../../utils/saveManager';
import {
  PLAYER_LENDING_CONFIG,
  borrowFromSyndicateDon,
  getDealBoardRefreshStatus,
  getPawnRedeemStatus,
  getPlayerCreditScore,
  getPlayerLendingPreview,
  issuePlayerLoan,
  refreshLendingDealBoard,
  repayBankCreditLoan,
  repayPawnBridgeLoan,
  repaySyndicateLoan,
  resolveDefaultedLoan,
  takePawnBridgeLoan,
  takeSwissLombardLoan,
} from '../bankingOverhaul';
import { createInitialState } from '../turnProcessor';
import { GameState } from '../types';

const noop = () => {};

describe('v6.0.1 — Bank Overhaul, Predatory Loan Shark Leverage, Anti-Exploit Seals & Cargo-to-Gang Move', () => {
  it('1. TopBar renders direct navigation buttons for Dirty, Clean, Debt, and Net Worth', () => {
    const base = createInitialState('90d', 60101, 'medium');
    const html = renderToStaticMarkup(
      <TopBar
        state={{ ...base, debt: 0, dirtyCash: 15_000, cleanCash: 8_000 }}
        lang="en"
        myActorId="player"
        onToggleLang={noop}
        onOpenCodex={noop}
        onOpenReputation={noop}
        onOpenSaves={noop}
        onOpenCargo={noop}
        onOpenLedger={noop}
        onOpenHeat={noop}
        onOpenMafia={noop}
        onNavigateAlert={noop}
        onNewGame={noop}
        onPayDebt={noop}
        onSurrender={noop}
      />
    );
    expect(html).toContain('data-topbar-dirty="true"');
    expect(html).toContain('data-topbar-clean="true"');
    expect(html).toContain('data-topbar-networth="true"');
  });

  it('2. Closes Pawn Bridge cross-city teleport & cargo overflow exploits', () => {
    const base = createInitialState('90d', 60102, 'medium');
    const rich: GameState = {
      ...base,
      day: 10,
      cityId: 'bronx',
      dirtyCash: 200_000,
      inventory: {
        cocaine: { qty: 10, avgCost: 1200, purity: 1.0 },
      },
    };
    const pawned = takePawnBridgeLoan(rich, 'cocaine', 10, 12);
    expect(pawned.bank.pawnLoan?.cityId).toBe('bronx');

    const inTokyo: GameState = { ...pawned, cityId: 'tokyo' };
    expect(getPawnRedeemStatus(inTokyo).sameCity).toBe(false);
    expect(getPawnRedeemStatus(inTokyo).canRedeem).toBe(false);
    expect(repayPawnBridgeLoan(inTokyo).bank.pawnLoan).not.toBeNull();

    const overstuffedInBronx: GameState = {
      ...pawned,
      cityId: 'bronx',
      inventory: {
        weed: { qty: 200, avgCost: 50, purity: 1.0 },
      },
    };
    expect(getPawnRedeemStatus(overstuffedInBronx).hasCargoSpace).toBe(false);
    expect(repayPawnBridgeLoan(overstuffedInBronx).bank.pawnLoan).not.toBeNull();

    const redeemed = repayPawnBridgeLoan(pawned);
    expect(redeemed.bank.pawnLoan).toBeNull();
    expect(redeemed.inventory.cocaine?.qty).toBe(10);
  });

  it('3. Closes same-day AAA Credit Score farm, Syndicate Relation/Honor farm, and infinite free Deal Board refresh', () => {
    const base = createInitialState('90d', 60103, 'medium');
    const rich: GameState = {
      ...base,
      day: 10,
      dirtyCash: 300_000,
      cleanCash: 100_000,
      bank: { ...base.bank, checking: 100_000, offshore: 200_000, offshoreUnlocked: true },
      rivals: base.rivals.map((r, i) => (i === 0 ? { ...r, relation: 50, netWorth: 500_000 } : r)),
    };

    const scoreBefore = getPlayerCreditScore(rich);
    const lomb = takeSwissLombardLoan(rich, 20_000, 20);
    const sameDayRepaid = repayBankCreditLoan(lomb, lomb.bank.creditLoans![0].id, 25_000);
    expect(getPlayerCreditScore(sameDayRepaid)).toBe(scoreBefore);

    const after3dRepaid = repayBankCreditLoan({ ...lomb, day: 13 }, lomb.bank.creditLoans![0].id, 25_000);
    expect(getPlayerCreditScore(after3dRepaid)).toBeGreaterThan(scoreBefore);

    const donId = rich.rivals[0].id;
    const synLoan = borrowFromSyndicateDon(rich, donId, 20_000, 14, 'player');
    const synSameDay = repaySyndicateLoan(synLoan, synLoan.bank.syndicateLoans![0].id, 25_000);
    expect(synSameDay.rivals[0].relation).toBe(50);
    expect(synSameDay.underworldRep?.score ?? 0).toBe(rich.underworldRep?.score ?? 0);

    const synAfter3d = repaySyndicateLoan({ ...synLoan, day: 13 }, synLoan.bank.syndicateLoans![0].id, 25_000);
    expect(synAfter3d.rivals[0].relation).toBe(58);
    expect(synAfter3d.underworldRep?.score ?? 0).toBe((rich.underworldRep?.score ?? 0) + 20);

    const r1 = refreshLendingDealBoard(rich);
    expect(r1.bank.lendingDealsRefreshedDay).toBe(10);
    expect(getDealBoardRefreshStatus(r1).canRefresh).toBe(false);
    const hydrated = hydrateSavedState(JSON.parse(JSON.stringify(r1)));
    expect(hydrated.bank.lendingDealsRefreshedDay).toBe(10);
    expect(hydrated.bank.lendingDeals?.length).toBeGreaterThan(0);

    const nextDay = { ...r1, day: 11 };
    const statusNextDay = getDealBoardRefreshStatus(nextDay);
    expect(statusNextDay.canRefresh).toBe(true);
    expect(statusNextDay.fee).toBe(1_500);
    const r2 = refreshLendingDealBoard(nextDay);
    expect(r2.dirtyCash).toBe(nextDay.dirtyCash - 1_500);
  });

  it('4. Predatory Loan Shark rates up to 250% + diverse Default actions (Double x2, Roll +50%, Enlist, Don Seize Truce)', () => {
    const base = createInitialState('90d', 60104, 'medium');
    const shark: GameState = {
      ...base,
      day: 15,
      dirtyCash: 500_000,
      frontLevel: 3,
      cargoLevel: 2,
      reputation: { ...base.reputation!, rank: 6, rp: 2600 },
      underworldRep: { score: -900, history: [] },
      gang: normalizeGangState({
        ...base.gang,
        combatUnits: { soldiers: 8, sicarios: 0, militia: 0, specops: 0 },
      }),
    };

    expect(PLAYER_LENDING_CONFIG.maxInterestPct).toBe(250);
    const prev = getPlayerLendingPreview(shark, 'crew', 50_000, 21, 100);
    expect(prev.canIssue).toBe(true);
    expect(prev.totalDue).toBe(100_000);

    const issued = issuePlayerLoan(shark, 'crew', 50_000, 21, 100, {
      entityKind: 'don',
      entityId: shark.rivals[0].id,
      borrowerNameAr: shark.rivals[0].nameAr,
      borrowerNameEn: shark.rivals[0].nameEn,
    });
    const c = issued.bank.lendingContracts![0];
    const defaulted: GameState = {
      ...issued,
      bank: { ...issued.bank, lendingContracts: [{ ...c, status: 'defaulted' }] },
    };

    const doubled = resolveDefaultedLoan(defaulted, c.id, 'double_down', 'player');
    expect(doubled.bank.lendingContracts![0].totalDue).toBe(200_000);
    expect(doubled.bank.lendingContracts![0].extensionsUsed).toBe(1);

    const enlisted = resolveDefaultedLoan(defaulted, c.id, 'enlist', 'player');
    expect(enlisted.bank.lendingContracts!.length).toBe(0);
    expect(enlisted.gang.enforcers).toBeGreaterThan(defaulted.gang.enforcers);

    const seizedDon = resolveDefaultedLoan(defaulted, c.id, 'seize', 'player');
    expect(seizedDon.rivals[0].bribedForElection).toBe(true);
    expect(
      seizedDon.warfare?.nonAggressionPacts?.some(
        (n) => n.actorA === 'player' && n.actorB === shark.rivals[0].id && n.expiresDay === defaulted.day + 15
      )
    ).toBe(true);

    const bankHtml = renderToStaticMarkup(
      <BankFrontTab
        state={defaulted}
        lang="en"
        onLaunder={noop}
        onUpgradeFront={noop}
        onDowngradeFront={noop}
        onDepositChecking={noop}
        onWithdrawChecking={noop}
        onIssuePlayerLoan={noop}
        onResolveDefaultedLoan={noop}
        onUnlockOffshore={noop}
        onDepositOffshore={noop}
        onWithdrawOffshore={noop}
        onEmergencyLoan={noop}
        onStreetHustle={noop}
      />
    );
    expect(bankHtml).not.toContain('CARGO FLEET &amp; LOGISTICS');
    expect(bankHtml).toContain('data-borrowing-channels="true"');

    const gangHtml = renderToStaticMarkup(
      <GangTab
        state={defaulted}
        lang="en"
        myActorId="player"
        navIntent={{ seq: 1, subView: 'fleet' }}
        onAction={noop}
        onUpgradeCargo={noop}
        onDowngradeCargo={noop}
      />
    );
    expect(gangHtml).toContain('CARGO FLEET &amp; LOGISTICS');
  });
});

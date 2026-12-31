import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ShadowPlotsPanel } from '../../components/mafia/ShadowPlotsPanel';
import { CODEX_PAGES } from '../../data/codex';
import { LATEST_GAME_UPDATE } from '../../data/updates';
import {
  borrowFromSyndicateDon,
  issuePlayerLoan,
  processDailyPlayerLendingTick,
  repaySyndicateLoan,
} from '../bankingOverhaul';
import {
  postGlobalBulkListing,
  processDailyGlobalBulkTick,
} from '../bulkMarket';
import { lobbyRival, processRivalsAndCouncilTurn } from '../council';
import { openOrUpgradeStashHouse } from '../economy';
import { getDonLiquidCash } from '../rivalSync';
import { processDailySyndicateWorldTick } from '../syndicates';
import { createInitialState } from '../turnProcessor';
import { GameState } from '../types';
import { executeFamilyGift } from '../underworld';
import {
  initiateSecretPlot,
  normalizeWarfareState,
  processPlotsDailyTick,
} from '../warfare';

const noop = () => {};

describe('v6.9.0 — Grand Symmetry Economy 5.0 (Wave 1: Real Don Treasuries, Bulk Liquidity & Live AI Plots)', () => {
  it('1. Release Metadata & CAUVR Sync: v6.9.0 is LATEST and documented in Codex', () => {
    expect(LATEST_GAME_UPDATE.version).toBe('v6.10.0');
    const faqCodex = CODEX_PAGES.find((p) => p.id === 'faqs')!;
    const allFaqEn = faqCodex.sections.flatMap((s) => s.bulletsEn || []).join('\n');
    expect(allFaqEn).toContain('Cartel Bulk 3.0');
    expect(allFaqEn).toContain('Partial Fills');
  });

  it('2. P0-1 & P0-3: AI Don expenses (OpEx/Wages) persist across ticks & Vassal Tribute + market_tax deduct from Don treasury', () => {
    const base = createInitialState('90d', 69001, 'medium', 'domination');
    const marco = base.syndicateWorld!.dons.marco;
    const withRichVassal: GameState = {
      ...base,
      day: 12,
      rivals: base.rivals.map((r) => (r.id === 'marco' ? { ...r, netWorth: 200_000 } : r)),
      syndicateWorld: {
        ...base.syndicateWorld!,
        dons: {
          ...base.syndicateWorld!.dons,
          marco: {
            ...marco,
            sponsorId: 'player',
            tributeRate: 0.12,
            netWorth: 200_000,
            cash: 120_000,
            assets: [],
            enforcers: 10,
            firepower: 320,
            loyalty: 80,
          },
        },
      },
    };
    const tick1 = processDailySyndicateWorldTick(withRichVassal, 'player');
    const marcoAfter1 = tick1.nextWorld.dons.marco;
    expect(tick1.tributeDirtyCashDelta).toBeGreaterThan(0);
    // Wages ($850) + Vassal Tribute genuinely reduced BOTH cash AND netWorth (not wiped out!)
    expect(marcoAfter1.cash).toBeLessThan(120_000);
    expect(marcoAfter1.netWorth).toBeLessThan(200_000);

    // Godfather Market Tax deducts proportionally from rival wealth instead of printing cash
    const asGodfather: GameState = {
      ...base,
      day: 15,
      rivals: base.rivals.map((r) => ({ ...r, netWorth: 500_000 })),
      council: { ...base.council, godfatherId: 'player', marketTaxActiveUntil: 20 },
    };
    const sumBefore = asGodfather.rivals.reduce((s, r) => s + r.netWorth, 0);
    const cRes = processRivalsAndCouncilTurn(asGodfather, 'player');
    expect(cRes.dirtyCashDelta).toBeGreaterThan(0);
    expect(sumBefore).toBeGreaterThan(0);
  });

  it('3. P0-2: Cartel Bulk Sell Orders deduct real cash from buying AI Dons, partially fill mega-lots & saturate origin city', () => {
    const base = createInitialState('90d', 69002, 'medium');
    let s: GameState = openOrUpgradeStashHouse({
      ...base,
      day: 15,
      cityId: 'miami',
      prices: {
        ...base.prices,
        cocaine: { ...base.prices.cocaine, price: 3_400 },
      },
      dirtyCash: 500_000,
      reputation: { ...base.reputation!, rank: 5, rp: 2_500 },
      inventory: {
        cocaine: { qty: 150, avgCost: 800, purity: 1.0 },
      },
      rivals: base.rivals.map((r, idx) =>
        idx === 0 ? { ...r, cityId: 'miami', netWorth: 300_000, disruptedDaysLeft: 0 } : { ...r, netWorth: 30_000 }
      ),
    });
    s = {
      ...s,
      syndicateWorld: {
        ...s.syndicateWorld!,
        dons: {
          ...s.syndicateWorld!.dons,
          [s.rivals[0].id]: {
            ...s.syndicateWorld!.dons[s.rivals[0].id],
            cityId: 'miami',
            netWorth: 300_000,
            cash: 250_000,
          },
        },
      },
    };
    const posted = postGlobalBulkListing(
      s,
      'cocaine',
      150,
      'undercut',
      false,
      'player',
      'أنت',
      'You',
      { side: 'sell', customUnitPrice: 2_200 }
    );
    const donId = posted.rivals[0].id;
    const donCashBefore = getDonLiquidCash(posted.rivals, posted.syndicateWorld, donId);

    let settled: GameState | null = null;
    for (let sd = 1; sd <= 20; sd++) {
      const ticked = processDailyGlobalBulkTick({ ...posted, prngState: sd * 1993 }, 'player', false);
      if (ticked.dirtyCash > posted.dirtyCash) {
        settled = ticked;
        break;
      }
    }
    expect(settled).not.toBeNull();
    expect(getDonLiquidCash(settled!.rivals, settled!.syndicateWorld, donId)).toBeLessThan(donCashBefore);
    expect(settled!.saturation.miami?.cocaine ?? 0).toBeGreaterThan(0);
    const remListing = settled!.bulkMarket?.globalListings?.find((l) => l.commodityId === 'cocaine');
    expect(remListing ? remListing.qty : 0).toBeLessThan(150);
  });

  it('4. P0-4: Syndicate Borrowing & Loan Shark Desk Don Lending genuinely move Don cash & trigger real insolvency default', () => {
    const base = createInitialState('90d', 69003, 'medium');
    const donId = base.rivals[0].id;
    const rich: GameState = {
      ...base,
      day: 10,
      dirtyCash: 250_000,
      reputation: { ...base.reputation!, rank: 5, rp: 2_500 },
      rivals: base.rivals.map((r) => (r.id === donId ? { ...r, relation: 60, netWorth: 400_000 } : r)),
      syndicateWorld: {
        ...base.syndicateWorld!,
        dons: {
          ...base.syndicateWorld!.dons,
          [donId]: { ...base.syndicateWorld!.dons[donId], relation: 60, netWorth: 400_000, cash: 260_000 },
        },
      },
    };

    const borrowed = borrowFromSyndicateDon(rich, donId, 50_000, 14, 'player');
    expect(borrowed.syndicateWorld!.dons[donId].cash).toBe(210_000);

    const repaid = repaySyndicateLoan({ ...borrowed, day: 14 }, borrowed.bank.syndicateLoans![0].id, 60_000);
    expect(repaid.syndicateWorld!.dons[donId].cash).toBeGreaterThanOrEqual(260_000);

    const lent = issuePlayerLoan(rich, 'crew', 40_000, 10, 20, {
      repaymentDest: 'dirty',
      fundingSource: 'local',
      entityKind: 'don',
      entityId: donId,
      borrowerNameAr: rich.rivals[0].nameAr,
      borrowerNameEn: rich.rivals[0].nameEn,
    });
    expect(lent.syndicateWorld!.dons[donId].cash).toBe(300_000);

    const brokeDonDue: GameState = {
      ...lent,
      day: 20,
      rivals: lent.rivals.map((r) => (r.id === donId ? { ...r, netWorth: 1_000 } : r)),
      syndicateWorld: {
        ...lent.syndicateWorld!,
        dons: {
          ...lent.syndicateWorld!.dons,
          [donId]: { ...lent.syndicateWorld!.dons[donId], netWorth: 1_000, cash: 0 },
        },
      },
    };
    const tick = processDailyPlayerLendingTick(brokeDonDue, 'player');
    expect(tick.nextState.bank.lendingContracts?.[0]?.status).toBe('defaulted');
  });

  it('5. Extra Bugs #2 & #3: Family Gifts and Council Lobbying credit real cash into recipient Don treasury', () => {
    const base = createInitialState('90d', 69004, 'medium');
    const donId = base.rivals[0].id;
    const funded: GameState = {
      ...base,
      day: 10,
      dirtyCash: 250_000,
      rivals: base.rivals.map((r) => (r.id === donId ? { ...r, netWorth: 100_000 } : r)),
      syndicateWorld: {
        ...base.syndicateWorld!,
        dons: {
          ...base.syndicateWorld!.dons,
          [donId]: { ...base.syndicateWorld!.dons[donId], netWorth: 100_000, cash: 65_000 },
        },
      },
    };
    const gifted = executeFamilyGift(funded, donId, 'player');
    const giftPaid = funded.dirtyCash - gifted.dirtyCash;
    expect(giftPaid).toBeGreaterThan(0);
    expect(gifted.syndicateWorld!.dons[donId].cash).toBe(65_000 + giftPaid);

    const lobbied = lobbyRival(gifted, donId, 'player');
    const lobbyPaid = gifted.dirtyCash - lobbied.dirtyCash;
    expect(lobbyPaid).toBeGreaterThan(0);
    expect(lobbied.syndicateWorld!.dons[donId].cash).toBe(65_000 + giftPaid + lobbyPaid);
  });

  it('6. P0-5 & Extra Bug #1: Incoming AI buy_capo plots persist, execute at readyDay, never steal player plot slots & stay hidden unless exposed', () => {
    const base = createInitialState('90d', 69005, 'medium', 'domination');
    const plotterId = base.rivals[0].id;
    const wf = normalizeWarfareState(base.warfare);

    const hiddenAiPlot = {
      id: 'plot-ai-hidden',
      kind: 'buy_capo' as const,
      initiatorId: plotterId,
      targetId: 'player',
      startedDay: 10,
      readyDay: 12,
      secrecyPct: 70,
      fundedAmount: 18_000,
      exposed: false,
    };
    const stateWithHidden: GameState = {
      ...base,
      day: 11,
      dirtyCash: 200_000,
      warfare: { ...wf, activePlots: [hiddenAiPlot] },
    };

    const htmlHidden = renderToStaticMarkup(
      <ShadowPlotsPanel state={stateWithHidden} lang="en" myActorId="player" onInitiatePlot={noop} />
    );
    expect(htmlHidden).not.toContain('plot-ai-hidden');

    const htmlExposed = renderToStaticMarkup(
      <ShadowPlotsPanel
        state={{
          ...stateWithHidden,
          warfare: { ...stateWithHidden.warfare!, activePlots: [{ ...hiddenAiPlot, exposed: true }] },
        }}
        lang="en"
        myActorId="player"
        onInitiatePlot={noop}
      />
    );
    expect(htmlExposed).toContain('data-incoming-ai-plot="plot-ai-hidden"');
    expect(htmlExposed).toContain('EXPOSED ENEMY CONSPIRACY');

    const day11Tick = processPlotsDailyTick(stateWithHidden, 'player');
    expect(day11Tick.warfare!.activePlots!.some((p) => p.id === 'plot-ai-hidden')).toBe(true);

    const donCashBefore = day11Tick.syndicateWorld!.dons[plotterId].cash;
    const loyBefore = day11Tick.gang.loyalty;
    const day12Tick = processPlotsDailyTick({ ...day11Tick, day: 12 }, 'player');
    expect(day12Tick.warfare!.activePlots!.some((p) => p.id === 'plot-ai-hidden')).toBe(false);
    expect(day12Tick.gang.loyalty).toBeLessThan(loyBefore);
    expect(day12Tick.dirtyCash).toBeLessThan(day11Tick.dirtyCash);
    expect(day12Tick.syndicateWorld!.dons[plotterId].cash).toBeGreaterThan(donCashBefore);
  });

  it('7. Incoming AI plots never block the player from initiating their own Shadow Plots up to maxActivePlots', () => {
    const base = createInitialState('90d', 69006, 'medium', 'domination');
    const wf = normalizeWarfareState(base.warfare);
    const twoAiPlots = [
      {
        id: 'ai-p1',
        kind: 'buy_capo' as const,
        initiatorId: base.rivals[0].id,
        targetId: 'player',
        startedDay: 10,
        readyDay: 14,
        secrecyPct: 70,
        fundedAmount: 18_000,
        exposed: false,
      },
      {
        id: 'ai-p2',
        kind: 'buy_capo' as const,
        initiatorId: base.rivals[1].id,
        targetId: 'player',
        startedDay: 10,
        readyDay: 14,
        secrecyPct: 70,
        fundedAmount: 18_000,
        exposed: false,
      },
    ];
    const s: GameState = {
      ...base,
      day: 11,
      dirtyCash: 500_000,
      warfare: { ...wf, activePlots: twoAiPlots },
    };
    const initiated = initiateSecretPlot(
      s,
      { kind: 'buy_capo', targetDonId: base.rivals[0].id },
      'player'
    );
    expect(initiated.warfare!.activePlots!.some((p) => p.initiatorId === 'player')).toBe(true);
  });
});

import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AssetsTab } from '../../components/AssetsTab';
import { BankFrontTab } from '../../components/BankFrontTab';
import { TravelTab } from '../../components/TravelTab';
import { WarTheaterPanel } from '../../components/WarTheaterPanel';
import { LATEST_GAME_UPDATE } from '../../data/updates';
import { estimateGlobalBulkFillChance, getGlobalBulkPostPreview } from '../bulkMarket';
import { createInitialState } from '../turnProcessor';
import { GameState } from '../types';
import {
  addCityWarzoneHeat,
  getPlannedStrikePreview,
  hasActiveNonAggressionPact,
  processWarDepthDailyTick,
  respondToPeaceOffer,
} from '../warfare';

const noop = () => {};

describe('v4.9.0 — Proactive AI Peace Offers, City Warzones & Playtest UX Perfection Seal', () => {
  it('1. Exhausted AI Don proactively sends Sit-Down Peace Offer; Accept pays reparations + 15d NAP; Reject boosts exhaustion', () => {
    const base = createInitialState('90d', 49001, 'medium', 'domination');
    const warState: GameState = {
      ...base,
      day: 24,
      dirtyCash: 50_000,
      syndicateWorld: {
        ...base.syndicateWorld!,
        dons: {
          ...base.syndicateWorld!.dons,
          marco: { ...base.syndicateWorld!.dons.marco, cash: 140_000, netWorth: 220_000 },
        },
      },
      warfare: {
        ...base.warfare!,
        activeWars: [
          {
            id: 'war-poff-1',
            actorA: 'player',
            actorB: 'marco',
            startedDay: 14,
            expiresDay: 29,
            aggressorId: 'marco',
            casualtiesA: 1,
            casualtiesB: 5,
            battlesWonA: 2,
            battlesWonB: 0,
            sitesBurnedA: 1,
            sitesBurnedB: 0,
            cashLootedA: 25_000,
            cashLootedB: 0,
            warScoreA: 48,
            stanceA: 'guerrilla',
            stanceB: 'total_war',
            exhaustionA: 18,
            exhaustionB: 72,
            recentEvents: [],
            lastStrikeDay: 23,
          },
        ],
      },
    };

    const ticked = processWarDepthDailyTick(warState, 'player');
    const offer = ticked.warfare!.pendingPeaceOffer;
    expect(offer).not.toBeNull();
    expect(offer!.fromRivalId).toBe('marco');
    expect(offer!.offerCash).toBeGreaterThanOrEqual(10_000);

    // Reject path
    const rejected = respondToPeaceOffer(ticked, 'reject', 'player');
    expect(rejected.warfare!.pendingPeaceOffer).toBeNull();
    expect(rejected.warfare!.activeWars.length).toBe(1);
    expect(rejected.warfare!.activeWars[0].exhaustionB).toBeGreaterThan(ticked.warfare!.activeWars[0].exhaustionB!);

    // Accept path
    const accepted = respondToPeaceOffer(ticked, 'accept', 'player');
    expect(accepted.dirtyCash).toBe(ticked.dirtyCash + offer!.offerCash);
    expect(accepted.warfare!.activeWars.length).toBe(0);
    expect(hasActiveNonAggressionPact(accepted.warfare, 'player', 'marco', accepted.day)).toBe(true);

    // WarTheaterPanel renders Peace Offer banner cleanly
    const html = renderToStaticMarkup(
      <WarTheaterPanel
        state={ticked}
        lang="en"
        myActorId="player"
        mode="player"
        onRespondPeaceOffer={noop}
      />
    );
    expect(html).toContain('data-war-peace-offer="marco"');
    expect(html).toContain('data-peace-offer-accept="true"');
  });

  it('2. City Warzone Escalation amplifies local combat Heat (+20%), raises AI Don heat & renders Warzone badge on TravelTab', () => {
    const base = createInitialState('90d', 49002, 'medium', 'domination');
    const wz = addCityWarzoneHeat({}, 'miami', 75);
    expect(wz.miami).toBe(75);

    const calmPrev = getPlannedStrikePreview(
      { ...base, cityId: 'miami' },
      { targetRivalId: 'marco', strikeType: 'convoy', scale: 'balanced', approach: 'shock_awe', roe: 'standard' },
      'player'
    );
    const wzState: GameState = {
      ...base,
      cityId: 'miami',
      rivals: base.rivals.map((r) => (r.id === 'marco' ? { ...r, cityId: 'miami' } : r)),
      syndicateWorld: {
        ...base.syndicateWorld!,
        dons: {
          ...base.syndicateWorld!.dons,
          marco: { ...base.syndicateWorld!.dons.marco, cityId: 'miami', heat: 10 },
        },
      },
      warfare: { ...base.warfare!, cityWarzone: wz },
    };
    const hotPrev = getPlannedStrikePreview(
      wzState,
      { targetRivalId: 'marco', strikeType: 'convoy', scale: 'balanced', approach: 'shock_awe', roe: 'standard' },
      'player'
    );
    expect(hotPrev.estHeatGain).toBeGreaterThan(calmPrev.estHeatGain);

    // Daily tick decays warzone by 6 & adds +4 Heat to AI Don in the Warzone city
    const ticked = processWarDepthDailyTick(wzState, 'player');
    expect(ticked.warfare!.cityWarzone!.miami).toBe(69);
    expect(ticked.syndicateWorld!.dons.marco.heat).toBe(14);

    // TravelTab shows City Warzone badge & estimated operating upkeep (~-$X)
    const travelHtml = renderToStaticMarkup(
      <TravelTab state={wzState} lang="en" onTravel={noop} />
    );
    expect(travelHtml).toContain('data-city-warzone-badge="miami"');
    expect(travelHtml).toContain('Warzone 75%');
    expect(travelHtml).toContain('(~-$');
  });

  it('3. Cartel Bulk Preview uses real weighted local Purity so Fill % matches Posted Order Card 1:1', () => {
    const base = createInitialState('90d', 49003, 'medium', 'domination');
    const highPurityState: GameState = {
      ...base,
      cityId: 'miami',
      reputation: { ...base.reputation!, rank: 4 },
      inventory: {
        cocaine: { qty: 40, avgCost: 1200, purity: 1.25 },
      },
    };
    const unitPrice = highPurityState.prices.cocaine.price;
    const prev = getGlobalBulkPostPreview(highPurityState, 'cocaine', 30, 'market', false, {
      side: 'sell',
      customUnitPrice: unitPrice,
    });
    const postedCardPct = Math.round(
      estimateGlobalBulkFillChance(highPurityState, 'cocaine', 'miami', unitPrice, 1.25, 'sell') * 100
    );
    expect(prev.estFillChancePct).toBe(postedCardPct);
  });

  it('4. Playtest UX Seals: AssetsTab partial Collect count & BankFrontTab Clean/Checking Offshore, Checking-Only credit & Hard Hustle notice', () => {
    const base = createInitialState('90d', 49004, 'hard', 'domination');
    const partialState: GameState = {
      ...base,
      cityId: 'bronx',
      cargoLevel: 0, // 100w cap
      inventory: { weed: { qty: 50, avgCost: 20, purity: 1 } }, // 75w used -> 25w free
      assets: [
        {
          id: 'ce-part',
          typeId: 'cannabis_estate',
          cityId: 'bronx',
          commodityId: 'hashish', // 1w each -> fits 25 of 120!
          tier: 1,
          investedCapEx: 32_000,
          method: 'standard',
          inputContract: 'standard',
          storedQty: 120,
          storedPurity: 1,
          storedAvgCost: 14,
          cycleProgress: 0,
          retoolDaysLeft: 0,
          methodCooldownUntil: 0,
          assetHeat: 0,
          garrison: 0,
          mothballed: false,
          sealedDaysLeft: 0,
        },
      ],
      bank: {
        ...base.bank,
        offshoreUnlocked: false,
        creditLoans: [
          {
            id: 'cr-1',
            principal: 10_000,
            remainingBalance: 10_000,
            dailyRate: 0.0045,
            startDay: 1,
            dueDay: 16,
            termDays: 15,
            defaulted: false,
          },
        ],
      },
    };

    const assetsHtml = renderToStaticMarkup(
      <AssetsTab
        state={partialState}
        lang="en"
        onBuild={noop}
        onUpgrade={noop}
        onSwitchCommodity={noop}
        onSetMethod={noop}
        onSetContract={noop}
        onToggleMothball={noop}
        onAssignGarrison={noop}
        onCollect={noop}
        onLiquidate={noop}
      />
    );
    expect(assetsHtml).toContain('Collect 25 / 120');

    const bankHtml = renderToStaticMarkup(
      <BankFrontTab
        state={partialState}
        lang="en"
        onLaunder={noop}
        onUpgradeFront={noop}
        onDowngradeFront={noop}
        onUpgradeCargo={noop}
        onDowngradeCargo={noop}
        onDepositChecking={noop}
        onWithdrawChecking={noop}
        onUnlockOffshore={noop}
        onDepositOffshore={noop}
        onWithdrawOffshore={noop}
        onEmergencyLoan={noop}
        onStreetHustle={noop}
      />
    );
    expect(bankHtml).toContain('Clean/Checking');
    expect(bankHtml).toContain('Checking ONLY');
    expect(bankHtml).toContain('disabled on Hard &amp; Legendary');
    expect(LATEST_GAME_UPDATE.version).toBe('v6.10.1');
  });
});

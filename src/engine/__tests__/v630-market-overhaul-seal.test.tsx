import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CargoModal } from '../../components/CargoModal';
import { MarketTab } from '../../components/MarketTab';
import { CODEX_PAGES } from '../../data/codex';
import { LATEST_GAME_UPDATE } from '../../data/updates';
import { normalizeGangState } from '../../data/upgrades';
import { estimateConvoyEscortFp, getBulkTenderPreview, refreshBulkTenders } from '../bulkMarket';
import { openOrUpgradeStashHouse, processLivingEconomyTick } from '../economy';
import { getBrokerTaxBreakdown } from '../market';
import { createInitialState, cutProductBatch } from '../turnProcessor';
import { GameState } from '../types';

const noop = () => {};

describe('v6.3.0 — Market & Economy 4.0 (Unified Purity %, Cut Batch, Stash Bust Risk, Bulk Sync & AI Parity)', () => {
  it('1. Cut Product Batch expands high-purity stock +30% to 70% street grade with Honor & Heat cost, preserving book cost', () => {
    const base = createInitialState('90d', 63001, 'medium');
    const pureState: GameState = {
      ...base,
      cargoLevel: 2,
      heat: 10,
      inventory: {
        cocaine: { qty: 10, avgCost: 1300, purity: 1.38 },
      },
    };
    const cut = cutProductBatch(pureState, 'cocaine');
    expect(cut.inventory.cocaine.qty).toBe(13);
    expect(cut.inventory.cocaine.purity).toBe(1.0);
    expect(cut.inventory.cocaine.avgCost).toBe(1000);
    expect(cut.heat).toBe(12);
    expect(cut.underworldRep!.score).toBe(-35);

    expect(cutProductBatch(cut, 'cocaine')).toBe(cut);
  });

  it('2. Broker Tax Breakdown exposes exact factors & Cartel Bulk syncs with Gang Loyalty, Armorer & Fleet Postures', () => {
    const base = createInitialState('90d', 63002, 'medium', 'domination');
    const hotArmed: GameState = {
      ...base,
      heat: 70,
      gang: normalizeGangState({
        ...base.gang,
        loyalty: 95,
        hasArmorer: true,
        combatUnits: { soldiers: 4, sicarios: 0, militia: 0, specops: 0 },
        arsenal: {
          ...normalizeGangState(base.gang).arsenal,
          rifle_ak: { qty: 4, ammo: 20, condition: 8 },
        },
      }),
    };
    const brk = getBrokerTaxBreakdown(hotArmed, 'player');
    expect(brk.total).toBeGreaterThan(0);
    expect(brk.heatTax).toBeGreaterThan(0);

    const fpHigh = estimateConvoyEscortFp(hotArmed);
    const fpLow = estimateConvoyEscortFp({
      ...hotArmed,
      gang: normalizeGangState({ ...hotArmed.gang, loyalty: 15, hasArmorer: false }),
    });
    expect(fpHigh).toBeGreaterThan(fpLow);

    const withTenders = refreshBulkTenders({ ...hotArmed, cityId: 'rotterdam' }, true);
    const tender = withTenders.bulkMarket!.tenders[0];
    const riskStealth = getBulkTenderPreview({ ...withTenders, fleetMode: 'stealth' }, tender, false).effectiveRiskPct;
    const riskOverload = getBulkTenderPreview({ ...withTenders, fleetMode: 'overload' }, tender, false).effectiveRiskPct;
    expect(riskStealth).toBeLessThan(riskOverload);
  });

  it('3. Packed Stash House under extreme Heat faces real Stash Busts & sealed AI Dons cannot post phantom wholesale lots', () => {
    const base = createInitialState('90d', 63003, 'medium', 'domination');
    let s = openOrUpgradeStashHouse({ ...base, cityId: 'tokyo', dirtyCash: 300_000, heat: 90 });
    const tokyoCap = s.stashHouses!.tokyo.capacity;
    const packedQty = Math.ceil(tokyoCap * 0.8);
    s = {
      ...s,
      stashHouses: {
        ...s.stashHouses!,
        tokyo: {
          ...s.stashHouses!.tokyo,
          items: { cocaine: { qty: packedQty, avgCost: 1000, purity: 1.0, dripEnabled: false } },
        },
      },
    };

    let bustTriggered = false;
    for (let day = 1; day <= 35; day++) {
      const tick = processLivingEconomyTick({ ...s, day }, 'player', false, false);
      if (tick.stashBustWpDelta > 0) {
        expect(tick.stashHouses.tokyo.items.cocaine.qty).toBeLessThan(packedQty);
        expect(tick.heatDelta).toBeGreaterThanOrEqual(6);
        bustTriggered = true;
        break;
      }
    }
    expect(bustTriggered).toBe(true);

    const allSealedDons = Object.fromEntries(
      Object.entries(base.syndicateWorld!.dons).map(([id, d]) => [
        id,
        { ...d, assets: d.assets.map((a) => ({ ...a, sealedDaysLeft: 10 })) },
      ])
    );
    const sealedWorldState: GameState = {
      ...base,
      wholesaleListings: [],
      syndicateWorld: { ...base.syndicateWorld!, dons: allSealedDons },
    };
    const aiTick = processLivingEconomyTick(sealedWorldState, 'player', true, false);
    expect(aiTick.wholesaleListings.length).toBe(0);
  });

  it('4. Unified Purity % UI renders cleanly in MarketTab & CargoModal + v6.3.0 Docs Sync', () => {
    const base = createInitialState('90d', 63004, 'medium');
    const state: GameState = {
      ...base,
      heat: 60,
      inventory: {
        cocaine: { qty: 10, avgCost: 1000, purity: 1.38 },
      },
    };
    const mktHtml = renderToStaticMarkup(
      <MarketTab
        state={state}
        lang="en"
        myActorId="player"
        onBuy={noop}
        onSell={noop}
        onCutProduct={noop}
      />
    );
    expect(mktHtml).toContain('(99%)');
    expect(mktHtml).not.toContain('(1.38x)');
    expect(mktHtml).toContain('data-market-broker-breakdown="true"');
    expect(mktHtml).toContain('data-market-cut-desktop="cocaine"');

    const cargoHtml = renderToStaticMarkup(
      <CargoModal
        open
        state={state}
        lang="en"
        onClose={noop}
        onSell={noop}
        onDepositStash={noop}
        onDumpCargo={noop}
      />
    );
    expect(cargoHtml).toContain('99%');
    expect(cargoHtml).not.toContain('1.38x');

    expect(LATEST_GAME_UPDATE.version).toBe('v6.10.1');
    const mktCodex = CODEX_PAGES.find((p) => p.id === 'market')!;
    expect(mktCodex.sections[3].bodyEn).toContain('99% Lab-Pure');
  });
});

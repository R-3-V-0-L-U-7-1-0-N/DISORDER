import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { TravelTab } from '../../components/TravelTab';
import { CITY_MAP, getRouteGeoBand, getRouteTravelMetrics } from '../../data/cities';
import { CODEX_PAGES } from '../../data/codex';
import { LATEST_GAME_UPDATE } from '../../data/updates';
import { hydrateSavedState } from '../../utils/saveManager';
import { refreshBulkTenders } from '../bulkMarket';
import { processRivalsAndCouncilTurn } from '../council';
import {
  applySupplyDepletion,
  decaySupplyDepletion,
  generateCityPrices,
} from '../market';
import {
  buildWorldMarketContext,
  computeGlobalPhysicalSupply,
  processDailyMonopolyTick,
} from '../monopoly';
import { processDailySyndicateWorldTick } from '../syndicates';
import { buyCommodity, createInitialState } from '../turnProcessor';
import { GameState } from '../types';

const noop = () => {};

describe('v6.10.0 — Living World Trade 5.0 & Grand Symmetry Wave 2 Seal', () => {
  it('1. CAUVR Sync: v6.10.0 is LATEST and documented in Codex FAQs', () => {
    expect(LATEST_GAME_UPDATE.version).toBe('v6.10.1');
    const faq = CODEX_PAGES.find((p) => p.id === 'faqs')!;
    const textEn = faq.sections.flatMap((s) => s.bulletsEn || []).join('\n');
    expect(textEn).toContain('Living World Trade 5.0');
    expect(textEn).toContain('Supply Depletion');
  });

  it('2. 6-Region Geographic Travel Matrix fixes London->Rotterdam (1d) vs London->Miami (2d) vs London->Tokyo (3d) & preserves local parity', () => {
    expect(getRouteGeoBand('london', 'rotterdam')).toBe('regional');
    expect(getRouteGeoBand('london', 'miami')).toBe('adjacent');
    expect(getRouteGeoBand('london', 'tokyo')).toBe('long_haul');

    const lonToRot = getRouteTravelMetrics('london', 'rotterdam');
    const lonToMia = getRouteTravelMetrics('london', 'miami');
    const lonToTok = getRouteTravelMetrics('london', 'tokyo');
    expect(lonToRot.travelDays).toBe(1);
    expect(lonToMia.travelDays).toBe(2);
    expect(lonToTok.travelDays).toBe(3);
    expect(lonToRot.travelCost).toBeLessThan(CITY_MAP.rotterdam.travelCost);
    expect(lonToTok.travelCost).toBeGreaterThan(CITY_MAP.tokyo.travelCost);

    expect(getRouteTravelMetrics('bronx', 'marseille').travelDays).toBe(CITY_MAP.marseille.travelDays);
    expect(getRouteTravelMetrics('tokyo', 'bronx').travelCost).toBe(0);
  });

  it('3. Persistent Supply Depletion drains shelves on buy, lifts scarcity price, refills ~20%/day & hydrates cleanly', () => {
    const base = createInitialState('90d', 610001, 'medium');
    const rich: GameState = { ...base, dirtyCash: 200_000, cargoLevel: 3 };
    const stockBefore = rich.prices.weed.stock;
    expect(stockBefore).toBeGreaterThan(10);

    const bought = buyCommodity(rich, 'weed', Math.min(stockBefore, 20), 'player');
    const dep = bought.supplyDepletion?.bronx?.weed ?? 0;
    expect(dep).toBeGreaterThan(0);

    const freshPrices = generateCityPrices('bronx', {}, null, 610002, 'medium', false, {}, [], undefined, 1, {
      supplyDepletion: {},
    }).prices;
    const depletedPrices = generateCityPrices('bronx', {}, null, 610002, 'medium', false, {}, [], undefined, 1, {
      supplyDepletion: { bronx: { weed: 0.75 } },
    }).prices;
    expect(depletedPrices.weed.stock).toBeLessThan(freshPrices.weed.stock);
    expect(depletedPrices.weed.price).toBeGreaterThan(freshPrices.weed.price);

    const after2d = decaySupplyDepletion(applySupplyDepletion({}, 'medellin', 'cocaine', 30, 30), 2);
    expect(after2d.medellin?.cocaine ?? 0).toBeLessThan(0.5);

    const hydrated = hydrateSavedState(JSON.parse(JSON.stringify(bought)));
    expect(hydrated.supplyDepletion?.bronx?.weed).toBeCloseTo(dep, 3);
  });

  it('4. Directed Trade Circuits give all 6 Luxury hubs non-reciprocal export goods & TravelTab renders live intel badges', () => {
    for (const id of ['miami', 'london', 'vegas', 'dubai', 'sydney', 'tokyo']) {
      const exports = Object.values(CITY_MAP[id].specialties).filter((m) => m <= 0.75);
      expect(exports.length).toBeGreaterThanOrEqual(1);
    }

    const base = createInitialState('90d', 610003, 'medium');
    const withSignals: GameState = {
      ...base,
      cityId: 'london',
      inventory: {},
      supplyDepletion: { medellin: { cocaine: 0.65 } },
      saturation: { miami: { cocaine: 0.45 } },
      thirst: { dubai: { captagon: 55 } },
    };
    const html = renderToStaticMarkup(
      <TravelTab state={withSignals} lang="en" myActorId="player" onTravel={noop} />
    );
    expect(html).toContain('data-travel-stock-signal="medellin"');
    expect(html).toContain('data-travel-sat-signal="miami"');
    expect(html).toContain('data-travel-thirst-signal="dubai"');

    const tenders = refreshBulkTenders({ ...base, day: 10 }, true).bulkMarket!.tenders;
    expect(tenders.length).toBe(6);
    expect(tenders[0].expiresDay).toBe(17);
  });

  it('5. Regionalized 75% Market Makers weight same-region facilities stronger & idle/disrupted AI market shares decay symmetrically', () => {
    const base = createInitialState('90d', 610004, 'medium', 'domination');
    const marcoId = base.rivals[0].id;
    const medellinOnlyCocaine: GameState = {
      ...base,
      assets: [],
      syndicateWorld: {
        ...base.syndicateWorld!,
        risingCrews: {},
        dons: {
          ...base.syndicateWorld!.dons,
          [marcoId]: {
            ...base.syndicateWorld!.dons[marcoId],
            disruptedDaysLeft: 4,
            assets: [
              {
                id: 'site-med-coke',
                typeId: 'cocaine_refinery',
                cityId: 'medellin',
                commodityId: 'cocaine',
                tier: 2,
                method: 'standard',
                methodCooldownUntil: 1,
                inputContract: 'standard',
                retoolDaysLeft: 0,
                cycleProgress: 0,
                storedQty: 0,
                storedAvgCost: 600,
                storedPurity: 1.12,
                assetHeat: 15,
                garrison: 2,
                investedCapEx: 120_000,
                sealedDaysLeft: 0,
                mothballed: false,
                ownerId: marcoId,
              },
            ],
          },
          [base.rivals[1].id]: {
            ...base.syndicateWorld!.dons[base.rivals[1].id],
            disruptedDaysLeft: 0,
            assets: [
              {
                id: 'site-tok-coke',
                typeId: 'cocaine_refinery',
                cityId: 'tokyo',
                commodityId: 'cocaine',
                tier: 2,
                method: 'standard',
                methodCooldownUntil: 1,
                inputContract: 'standard',
                retoolDaysLeft: 0,
                cycleProgress: 0,
                storedQty: 0,
                storedAvgCost: 600,
                storedPurity: 1.12,
                assetHeat: 15,
                garrison: 2,
                investedCapEx: 120_000,
                sealedDaysLeft: 0,
                mothballed: false,
                ownerId: base.rivals[1].id,
              },
            ],
          },
        },
      },
    };
    const supplyInMed = computeGlobalPhysicalSupply(medellinOnlyCocaine, 'medellin');
    const supplyInTok = computeGlobalPhysicalSupply(medellinOnlyCocaine, 'tokyo');
    expect(supplyInMed.cocaine.supplyIndex).toBeLessThan(supplyInTok.cocaine.supplyIndex);
    expect(buildWorldMarketContext(medellinOnlyCocaine, 'medellin').supplyDepletion).toBeUndefined();

    const beforeSh = base.marketControl!.local_docks.captagon.shares[marcoId];
    const disruptedForMon: GameState = {
      ...base,
      rivals: base.rivals.map((r) => (r.id === marcoId ? { ...r, disruptedDaysLeft: 3 } : r)),
    };
    const monTick = processDailyMonopolyTick(disruptedForMon, 'player');
    expect(monTick.nextMarketControl.local_docks.captagon.shares[marcoId]).toBeLessThan(beforeSh);
  });

  it('6. AI Don multi-day transit, 4-Agency Law Symmetry (customs_dea/interpol) & Rising Crew OpEx/Heat run cleanly', () => {
    const base = createInitialState('90d', 610005, 'medium', 'domination');
    const inTransitState: GameState = {
      ...base,
      day: 12,
      rivals: base.rivals.map((r, i) =>
        i === 0 ? { ...r, cityId: 'london', inTransitDaysLeft: 2, inTransitDestCityId: 'tokyo' } : r
      ),
    };
    const res1 = processRivalsAndCouncilTurn(inTransitState, 'player');
    expect(res1.nextRivals[0].cityId).toBe('london');
    expect(res1.nextRivals[0].inTransitDaysLeft).toBe(1);

    const res2 = processRivalsAndCouncilTurn({ ...inTransitState, rivals: res1.nextRivals }, 'player');
    expect(res2.nextRivals[0].cityId).toBe('tokyo');
    expect(res2.nextRivals[0].inTransitDaysLeft).toBe(0);

    const hotIntlDon: GameState = {
      ...base,
      day: 15,
      rivals: base.rivals.map((r) => (r.id === 'marco' ? { ...r, cityId: 'miami' } : r)),
      syndicateWorld: {
        ...base.syndicateWorld!,
        dons: {
          ...base.syndicateWorld!.dons,
          marco: {
            ...base.syndicateWorld!.dons.marco,
            cityId: 'miami',
            heat: 78,
            wantedPoints: 700,
            agencyCases: { local_pd: 10, fbi: 10, customs_dea: 10, interpol: 10 },
          },
        },
      },
    };
    const synRes = processDailySyndicateWorldTick(hotIntlDon, 'player');
    expect(synRes.nextWorld.dons.marco.agencyCases!.customs_dea).toBeGreaterThan(10);
    expect(synRes.nextWorld.dons.marco.agencyCases!.interpol).toBeGreaterThan(10);
  });
});

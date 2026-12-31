import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { TravelTab } from '../../components/TravelTab';
import { LATEST_GAME_UPDATE } from '../../data/updates';
import { normalizeGangState } from '../../data/upgrades';
import { buildAsset } from '../assets';
import { openOrUpgradeStashHouse } from '../economy';
import { doesCustomsBribeApply } from '../market';
import { advanceDays, createInitialState } from '../turnProcessor';
import { GameState } from '../types';
import { activatePortGreenlane, normalizeWantedState } from '../wanted';
import { signDiplomaticTreaty } from '../warfare';
import { estimateCargoPayoutInCity } from '../worldEvents';

const noop = () => {};

describe('v6.3.1 — Travel & Global Atlas Seal (Biometric No-Fly Parity, Accurate Payouts & Footprint Intelligence)', () => {
  it('1. 5★ Biometric Red Notice & Interpol Indictment allow Customs Bribe bypass even with Fake Passport & empty cargo', () => {
    const base = createInitialState('90d', 63101, 'medium');
    const redNoticeWithPassport: GameState = {
      ...base,
      day: 12,
      cityId: 'bronx',
      dirtyCash: 300_000,
      inventory: {},
      gang: normalizeGangState({ ...base.gang, hasFakePassport: true }),
      wanted: {
        ...normalizeWantedState(base.wanted),
        points: 2100, // 5★ Biometric Red Notice
        identified: true,
      },
    };

    // Fake Passport alone cannot clear 5★ Red Notice, so Customs Bribe MUST apply even with empty cargo!
    expect(doesCustomsBribeApply(redNoticeWithPassport, 'medellin')).toBe(true);
    const blockedNoBribe = advanceDays(redNoticeWithPassport, 2, 'medellin', false);
    expect(blockedNoBribe.cityId).toBe('bronx');

    // Paying Customs Bribe clears the border cleanly!
    const bribedFlight = advanceDays(redNoticeWithPassport, 2, 'medellin', true);
    expect(bribedFlight.cityId).toBe('medellin');

    // Interpol Indictment (>=95%) consumes 1 Clean Identity charge on cross-border flight
    const interpolIndicted: GameState = {
      ...base,
      day: 12,
      cityId: 'bronx',
      dirtyCash: 200_000,
      wanted: {
        ...normalizeWantedState(base.wanted),
        agencyCases: { local_pd: 0, customs_dea: 0, fbi: 0, interpol: 96 },
        cleanIdentityCharges: 2,
      },
    };
    const clearedWithId = advanceDays(interpolIndicted, 2, 'medellin', false);
    expect(clearedWithId.cityId).toBe('medellin');
    expect(clearedWithId.wanted!.cleanIdentityCharges).toBe(1);

    // TravelTab UI honestly shows BIOMETRIC RED NOTICE even when Fake Passport is owned!
    const html = renderToStaticMarkup(
      <TravelTab state={redNoticeWithPassport} lang="en" myActorId="player" onTravel={noop} />
    );
    expect(html).toContain('data-travel-nofly-pill="true"');
    expect(html).toContain('BIOMETRIC RED NOTICE');
  });

  it('2. Destination Cargo Payout Preview reflects Trade Pact (-20% Broker Tax) & TravelTab renders full city intel badges', () => {
    const base = createInitialState('90d', 63102, 'medium', 'domination');
    const marcoCity = base.syndicateWorld!.dons.marco.homeCityId;
    const hotCargoState: GameState = {
      ...base,
      day: 15,
      cityId: 'bronx',
      frontLevel: 3,
      heat: 85,
      dirtyCash: 500_000,
      fleetMode: 'stealth',
      inventory: { cocaine: { qty: 10, avgCost: 1000, purity: 1.0 } },
      rivals: base.rivals.map((r) => (r.id === 'marco' ? { ...r, relation: 55 } : r)),
      syndicateWorld: {
        ...base.syndicateWorld!,
        dons: {
          ...base.syndicateWorld!.dons,
          marco: { ...base.syndicateWorld!.dons.marco, relation: 55 },
        },
      },
      wanted: {
        ...normalizeWantedState(base.wanted),
        cleanIdentityCharges: 3,
        compromisedOfficials: [
          { agency: 'customs_dea', untilDay: 30, strength: 0.3, exposure: 10, savesCount: 0 },
        ],
      },
    };

    const payoutNoPact = estimateCargoPayoutInCity(hotCargoState, marcoCity, 0);
    const withPact = signDiplomaticTreaty(hotCargoState, 'marco', 'trade', 'player');
    const payoutWithPact = estimateCargoPayoutInCity(withPact, marcoCity, 0);
    expect(payoutWithPact.estRevenue).toBeGreaterThan(payoutNoPact.estRevenue);

    let richMap = openOrUpgradeStashHouse({ ...withPact, cityId: 'chefchaouen' });
    richMap = buildAsset(richMap, 'cannabis_estate', 'chefchaouen', 'player');
    richMap = activatePortGreenlane(richMap);
    richMap = { ...richMap, cityId: 'bronx' };

    const html = renderToStaticMarkup(
      <TravelTab state={richMap} lang="en" myActorId="player" onTravel={noop} />
    );
    expect(html).toContain('data-travel-clean-id-badge="true"');
    expect(html).toContain('data-travel-fleet-badge="stealth"');
    expect(html).toContain('data-travel-filter-footprint="true"');
    expect(html).toContain('data-travel-sort-bar="true"');
    expect(html).toContain('data-travel-city-stash="chefchaouen"');
    expect(html).toContain('data-travel-city-assets="chefchaouen"');
    expect(html).toContain('data-travel-city-greenlane="chefchaouen"');
    expect(html).toContain(`data-travel-city-tradepact="${marcoCity}"`);
    expect(LATEST_GAME_UPDATE.version).toBe('v6.10.0');
  });
});

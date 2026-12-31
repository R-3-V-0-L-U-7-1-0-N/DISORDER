import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AssetsTab } from '../../components/AssetsTab';
import { ASSET_BLUEPRINT_MAP, formatPurityLabel, getPurityPercentage } from '../../data/assets';
import { CODEX_PAGES } from '../../data/codex';
import { LATEST_GAME_UPDATE } from '../../data/updates';
import { normalizeGangState } from '../../data/upgrades';
import { hasPremiumAutomation } from '../../utils/cloudProfileService';
import { hydrateSavedState } from '../../utils/saveManager';
import {
  buildAsset,
  computeGarrisonDefenseScore,
  getAssetLiquidationBreakdown,
  getAssetScrubStingRisk,
  liquidateAsset,
  processDailyAssetsTick,
  scrubAssetSiteHeat,
  setAssetAutoDispatch,
  transferAssetOutputToStash,
} from '../assets';
import { openOrUpgradeStashHouse } from '../economy';
import { processDailySyndicateWorldTick } from '../syndicates';
import { advanceDays, createInitialState } from '../turnProcessor';
import { GameState } from '../types';
import { normalizeWantedState } from '../wanted';

const noop = () => {};

describe('v6.2.0 — Assets 4.0 Real Purity %, Premium Auto-Logistics, Fire-Sale, Site Scrub & AI Parity', () => {
  it('1. Realistic Purity % mapping (70%–99%) & Chemical No-Precursor Purity Penalty (-0.10x)', () => {
    expect(getPurityPercentage(1.0)).toBe(70);
    expect(getPurityPercentage(1.25)).toBe(89);
    expect(getPurityPercentage(1.38)).toBe(99);
    expect(formatPurityLabel(1.38, 'en')).toContain('99% Pure (+38%)');
    expect(formatPurityLabel(1.25, 'ar')).toContain('89%');

    const base = createInitialState('90d', 62001, 'medium');
    let s: GameState = {
      ...base,
      frontLevel: 4,
      dirtyCash: 800_000,
      cityId: 'prague',
      precursors: 0,
    };
    s = buildAsset(s, 'synthetic_lab', 'prague', 'player');
    const bp = ASSET_BLUEPRINT_MAP.synthetic_lab;
    const readyToCook: GameState = {
      ...s,
      assets: [{ ...s.assets[0], tier: 3, cycleProgress: bp.cycleDays - 1 }],
    };
    const withoutPrec = processDailyAssetsTick({ ...readyToCook, precursors: 0 });
    const withPrec = processDailyAssetsTick({ ...readyToCook, precursors: 20 });
    expect(withoutPrec.nextAssets[0].storedPurity).toBeLessThan(withPrec.nextAssets[0].storedPurity);
    expect(withoutPrec.nextAssets[0].storedPurity).toBeCloseTo(1.15, 2);
    expect(withPrec.nextAssets[0].storedPurity).toBeCloseTo(1.25, 2);
  });

  it('2. Manual Transfer-to-Stash works for all; Auto-Stash & Auto-Cargo strictly require Cloud Premium', () => {
    expect(hasPremiumAutomation([])).toBe(false);
    expect(hasPremiumAutomation(['bl_premium_pass'])).toBe(true);
    expect(hasPremiumAutomation(['bl_admin_pass'])).toBe(true);

    const base = createInitialState('90d', 62002, 'medium');
    let s: GameState = {
      ...base,
      frontLevel: 3,
      dirtyCash: 500_000,
      cityId: 'chefchaouen',
    };
    s = openOrUpgradeStashHouse(s);
    s = buildAsset(s, 'cannabis_estate', 'chefchaouen', 'player');
    const assetId = s.assets[0].id;
    const stocked: GameState = {
      ...s,
      assets: [{ ...s.assets[0], storedQty: 20, storedAvgCost: 15, storedPurity: 1.12 }],
    };

    // Free player can transfer manually to same-city Stash House
    const transferred = transferAssetOutputToStash(stocked, assetId);
    expect(transferred.assets[0].storedQty).toBe(0);
    expect(transferred.stashHouses!.chefchaouen.items.hashish.qty).toBe(20);

    // Non-premium cannot enable autoDispatch
    expect(setAssetAutoDispatch(stocked, assetId, 'stash', false)).toBe(stocked);
    expect(setAssetAutoDispatch(stocked, assetId, 'cargo', false)).toBe(stocked);

    // Cloud Premium unlocks Auto-Stash and executes automatically on End Day!
    const withAuto = setAssetAutoDispatch(stocked, assetId, 'stash', true);
    expect(withAuto.assets[0].autoDispatch).toBe('stash');
    const hydrated = hydrateSavedState(JSON.parse(JSON.stringify(withAuto)));
    expect(hydrated.assets[0].autoDispatch).toBe('stash');

    const nextDay = advanceDays(withAuto, 1);
    expect(nextDay.stashHouses!.chefchaouen.items.hashish?.qty ?? 0).toBeGreaterThanOrEqual(20);
  });

  it('3. Fire-Sale Liquidation penalizes hot sites (>=65% Heat) & Scrub Site cools -25% with DEA Mole shield', () => {
    const base = createInitialState('90d', 62003, 'medium');
    let s: GameState = { ...base, frontLevel: 2, dirtyCash: 300_000, cityId: 'chefchaouen' };
    s = buildAsset(s, 'cannabis_estate', 'chefchaouen', 'player');
    const a = s.assets[0];

    const calmBreak = getAssetLiquidationBreakdown({ ...a, assetHeat: 30 });
    const hotBreak = getAssetLiquidationBreakdown({ ...a, assetHeat: 75 });
    expect(calmBreak.isFireSale).toBe(false);
    expect(hotBreak.isFireSale).toBe(true);
    expect(hotBreak.capExRefund).toBeLessThan(calmBreak.capExRefund);
    expect(hotBreak.heatGain).toBe(6);

    const hotState: GameState = { ...s, heat: 20, assets: [{ ...a, assetHeat: 75 }] };
    const fireSold = liquidateAsset(hotState, a.id);
    expect(fireSold.heat).toBe(26);
    expect(fireSold.dirtyCash).toBe(hotState.dirtyCash + hotBreak.totalRefund);

    // Scrub Site with active DEA Mole -> 0% sting risk, cools -25% Heat!
    const withDeaMole: GameState = {
      ...hotState,
      wanted: {
        ...normalizeWantedState(hotState.wanted),
        compromisedOfficials: [{ agency: 'customs_dea', untilDay: 30, strength: 0.3, exposure: 10, savesCount: 0 }],
      },
    };
    expect(getAssetScrubStingRisk(withDeaMole, withDeaMole.assets[0])).toBe(0);
    const scrubbed = scrubAssetSiteHeat(withDeaMole, a.id);
    expect(scrubbed.assets[0].assetHeat).toBe(50);
  });

  it('4. Gang 4.0 Garrison Morale, AI Don Facility OpEx/Heat Parity & AssetsTab UI + v6.2.0 Docs Sync', () => {
    const base = createInitialState('90d', 62004, 'medium', 'domination');
    let s: GameState = {
      ...base,
      frontLevel: 2,
      dirtyCash: 300_000,
      cityId: 'chefchaouen',
      gang: normalizeGangState({
        ...base.gang,
        loyalty: 95,
        combatUnits: { soldiers: 4, sicarios: 0, militia: 0, specops: 0 },
      }),
    };
    s = buildAsset(s, 'cannabis_estate', 'chefchaouen', 'player');
    const guarded = { ...s.assets[0], garrison: 3, garrisonUnits: { soldiers: 3, sicarios: 0, militia: 0, specops: 0 } };
    const highMoraleDef = computeGarrisonDefenseScore(guarded, s).defenseScore;
    const lowMoraleDef = computeGarrisonDefenseScore(guarded, { ...s, gang: { ...s.gang, loyalty: 15 } }).defenseScore;
    expect(highMoraleDef).toBeGreaterThan(lowMoraleDef);

    // AI Don facilities pay real daily OpEx & accumulate real assetHeat
    const aiTick = processDailySyndicateWorldTick(base, 'player');
    const marcoBefore = base.syndicateWorld!.dons.marco.assets[0].assetHeat ?? 0;
    const marcoAfter = aiTick.nextWorld.dons.marco.assets[0].assetHeat ?? 0;
    expect(marcoAfter).toBeGreaterThan(marcoBefore);

    const html = renderToStaticMarkup(
      <AssetsTab
        state={s}
        lang="en"
        myActorId="player"
        hasPremiumAutomation={true}
        onBuild={noop}
        onUpgrade={noop}
        onSwitchCommodity={noop}
        onSetMethod={noop}
        onSetContract={noop}
        onToggleMothball={noop}
        onAssignGarrison={noop}
        onCollect={noop}
        onLiquidate={noop}
        onTransferToStash={noop}
        onSetAutoDispatch={noop}
        onScrubSite={noop}
      />
    );
    expect(html).toContain('70% Pure');
    expect(html).toContain('Auto-Stash');
    expect(html).toContain('Auto-Cargo');
    expect(html).toContain('PREMIUM ✓');
    expect(html).toContain('data-asset-scrub-btn=');

    expect(LATEST_GAME_UPDATE.version).toBe('v6.10.1');
    const assetsCodex = CODEX_PAGES.find((p) => p.id === 'assets')!;
    expect(assetsCodex.sections[1].bodyEn).toContain('99% Lab-Pure');
  });
});

import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { GangTab } from '../../components/GangTab';
import { CODEX_PAGES } from '../../data/codex';
import { LATEST_GAME_UPDATE } from '../../data/updates';
import { getGangDailyWages, getLoyaltyCombatMultiplier, normalizeGangState } from '../../data/upgrades';
import { TUTORIAL_CHAPTER_MAP } from '../../tutorial/curriculum';
import { hydrateSavedState } from '../../utils/saveManager';
import { computeCombatDeployment } from '../combat';
import { applyFirefightAttrition, initiateLegalCase } from '../combatCore';
import { calculateCustomsRisk, getCargoCapacity } from '../market';
import { processDailySyndicateWorldTick } from '../syndicates';
import { createInitialState, gangAction } from '../turnProcessor';
import { GameState, RaidEncounter } from '../types';
import { getEffectiveAmmoRestockCost, getEffectiveWeaponMaintainCost, getUnderworldWeaponBuyHeat } from '../worldEvents';

const noop = () => {};

describe('v6.1.0 — Gang 4.0 Morale, Armorer/Medic, Fleet Modes, Burnable Gear, Realistic Arms Heat & AI Symmetry', () => {
  it('1. Loyalty Morale scales active Firepower & Armorer/Medic provide real combat & economic buffs', () => {
    const base = createInitialState('90d', 61001, 'medium', 'domination');
    const armedBase: GameState = {
      ...base,
      dirtyCash: 300_000,
      frontLevel: 3,
      gang: normalizeGangState({
        ...base.gang,
        loyalty: 80,
        armoryLevel: 3,
        combatUnits: { soldiers: 6, sicarios: 0, militia: 0, specops: 0 },
        arsenal: {
          ...normalizeGangState(base.gang).arsenal,
          rifle_ak: { qty: 6, ammo: 30, condition: 80 },
        },
      }),
    };

    expect(getLoyaltyCombatMultiplier(90)).toBe(1.1);
    expect(getLoyaltyCombatMultiplier(80)).toBe(1.0);
    expect(getLoyaltyCombatMultiplier(30)).toBe(0.88);
    expect(getLoyaltyCombatMultiplier(15)).toBe(0.75);

    const fpMid = computeCombatDeployment(armedBase).totalFirepower;
    const fpHigh = computeCombatDeployment({ ...armedBase, gang: { ...armedBase.gang, loyalty: 95 } }).totalFirepower;
    const fpLow = computeCombatDeployment({ ...armedBase, gang: { ...armedBase.gang, loyalty: 15 } }).totalFirepower;
    expect(fpHigh).toBeGreaterThan(fpMid);
    expect(fpLow).toBeLessThan(fpMid);

    let s = gangAction(armedBase, 'hire_armorer');
    expect(s.gang.hasArmorer).toBe(true);
    s = gangAction(s, 'hire_medic');
    expect(s.gang.hasMedic).toBe(true);
    expect(getGangDailyWages(s.gang)).toBeGreaterThan(getGangDailyWages(armedBase.gang));

    expect(getEffectiveAmmoRestockCost('rifle_ak', 1, 'bronx', 0, true)).toBeLessThan(
      getEffectiveAmmoRestockCost('rifle_ak', 1, 'bronx', 0, false)
    );
    expect(getEffectiveWeaponMaintainCost('rifle_ak', { qty: 4, ammo: 10, condition: 50 }, 1, 'bronx', true)).toBeLessThan(
      getEffectiveWeaponMaintainCost('rifle_ak', { qty: 4, ammo: 10, condition: 50 }, 1, 'bronx', false)
    );
    const jammedWithout = computeCombatDeployment({
      ...armedBase,
      gang: normalizeGangState({
        ...armedBase.gang,
        arsenal: { ...normalizeGangState(armedBase.gang).arsenal, rifle_ak: { qty: 2, ammo: 10, condition: 8 } },
      }),
    });
    const tunedWithArmorer = computeCombatDeployment({
      ...s,
      gang: normalizeGangState({
        ...s.gang,
        arsenal: { ...normalizeGangState(s.gang).arsenal, rifle_ak: { qty: 2, ammo: 10, condition: 8 } },
      }),
    });
    expect(jammedWithout.jammedWeapons).toBe(2);
    expect(tunedWithArmorer.jammedWeapons).toBe(0);

    const mockRaid: RaidEncounter = {
      agency: 'fbi',
      severity: 5,
      requiredFirepower: 9999,
      escapeChance: 20,
      firefightChance: 5,
      bailCost: 15_000,
      bribeCost: 50_000,
      bribeChance: 10,
      reasonAr: 'FBI',
      reasonEn: 'FBI',
    };
    const attrNoSpec = applyFirefightAttrition(armedBase, mockRaid, false, 777);
    const attrWithSpec = applyFirefightAttrition(s, mockRaid, false, 777);
    expect(attrWithSpec.nextGang.loyalty).toBeGreaterThan(attrNoSpec.nextGang.loyalty);
    expect(attrWithSpec.nextGang.arsenal!.rifle_ak.condition).toBeGreaterThanOrEqual(
      attrNoSpec.nextGang.arsenal!.rifle_ak.condition
    );
  });

  it('2. Fleet Operating Modes (Stealth / Balanced / Overload) modify capacity & customs and persist cleanly', () => {
    const base = createInitialState('90d', 61002, 'medium');
    const funded: GameState = {
      ...base,
      cargoLevel: 2,
      inventory: { cocaine: { qty: 10, avgCost: 1000, purity: 1 } },
    };
    const balCap = getCargoCapacity(funded);
    const balRisk = calculateCustomsRisk(funded, 'medellin', false);

    const stealth = gangAction(funded, 'set_fleet_mode:stealth');
    expect(stealth.fleetMode).toBe('stealth');
    expect(getCargoCapacity(stealth)).toBeLessThan(balCap);
    expect(calculateCustomsRisk(stealth, 'medellin', false)).toBeLessThan(balRisk);

    const overload = gangAction(funded, 'set_fleet_mode:overload');
    expect(overload.fleetMode).toBe('overload');
    expect(getCargoCapacity(overload)).toBeGreaterThan(balCap);
    expect(calculateCustomsRisk(overload, 'medellin', false)).toBeGreaterThan(balRisk);

    const hydrated = hydrateSavedState(JSON.parse(JSON.stringify(overload)));
    expect(hydrated.fleetMode).toBe('overload');
  });

  it('3. Realistic City Arms Heat (Tokyo heavy arms != 0%) & Burnable Fake Passport on FBI arrest', () => {
    expect(getUnderworldWeaponBuyHeat('rpg_7', 'tokyo', 4)).toBe(4.5);
    expect(getUnderworldWeaponBuyHeat('pistol_9mm', 'tokyo', 0)).toBe(1.0);
    expect(getUnderworldWeaponBuyHeat('rpg_7', 'marseille', 3)).toBe(3.0);

    const base = createInitialState('90d', 61003, 'medium');
    const withPassport: GameState = {
      ...base,
      gang: normalizeGangState({ ...base.gang, hasFakePassport: true }),
    };
    const arrested = initiateLegalCase(withPassport, withPassport.prngState, 'fbi', 'FBI', 'FBI', 'player');
    expect(arrested.nextState.gang.hasFakePassport).toBe(false);
    expect(arrested.en).toContain('BURNED');
  });

  it('4. Symmetric AI Don daily gang wages & desertion + GangTab UI + Codex/Academy/Updates v6.1.0 sync', () => {
    const base = createInitialState('90d', 61004, 'medium', 'domination');
    const marco = base.syndicateWorld!.dons.marco;
    const brokeDonState: GameState = {
      ...base,
      day: 15,
      rivals: base.rivals.map((r) => (r.id === 'marco' ? { ...r, netWorth: 500 } : r)),
      syndicateWorld: {
        ...base.syndicateWorld!,
        dons: {
          ...base.syndicateWorld!.dons,
          marco: { ...marco, assets: [], cash: 0, netWorth: 500, enforcers: 5, firepower: 150, loyalty: 20 },
        },
      },
    };
    const tick = processDailySyndicateWorldTick(brokeDonState, 'player');
    expect(tick.nextWorld.dons.marco.enforcers).toBe(4);
    expect(tick.nextWorld.dons.marco.firepower).toBe(128);

    const specHtml = renderToStaticMarkup(
      <GangTab
        state={base}
        lang="en"
        myActorId="player"
        navIntent={{ seq: 1, subView: 'specialists' }}
        onAction={noop}
      />
    );
    expect(specHtml).toContain('data-gang-specialist="armorer"');
    expect(specHtml).toContain('data-gang-specialist="medic"');
    expect(specHtml).toContain('Burnable');

    const fleetHtml = renderToStaticMarkup(
      <GangTab
        state={base}
        lang="en"
        myActorId="player"
        navIntent={{ seq: 2, subView: 'fleet' }}
        onAction={noop}
        onUpgradeCargo={noop}
      />
    );
    expect(fleetHtml).toContain('data-fleet-mode-bar="true"');
    expect(LATEST_GAME_UPDATE.version).toBe('v6.10.0');
    const gangCodex = CODEX_PAGES.find((p) => p.id === 'gang')!;
    expect(gangCodex.sections[0].bulletsEn?.some((b) => b.includes('Cartel Armorer'))).toBe(true);
    expect(TUTORIAL_CHAPTER_MAP.sovereign.steps[7].bodyEn).toContain('Gang 4.0');
  });
});

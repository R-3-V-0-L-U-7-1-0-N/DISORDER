import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CouncilTab } from '../../components/CouncilTab';
import { MafiaAmbushModal } from '../../components/MafiaAmbushModal';
import { WarDecisionModal } from '../../components/WarDecisionModal';
import { LATEST_GAME_UPDATE } from '../../data/updates';
import { normalizeGangState } from '../../data/upgrades';
import { createInitialState } from '../turnProcessor';
import { GameState, RivalUltimatum } from '../types';
import {
  executePlannedStrike,
  getPlannedStrikePreview,
  getUltimatumResponsePreview,
  hasActiveNonAggressionPact,
  isAtWar,
  respondToUltimatum,
} from '../warfare';

const noop = () => {};

function makeV540State(seed: number): GameState {
  const base = createInitialState('90d', seed, 'medium', 'domination');
  const norm = normalizeGangState(base.gang);
  const gang = normalizeGangState({
    ...norm,
    loyalty: 85,
    combatUnits: { soldiers: 10, sicarios: 8, militia: 4, specops: 2 },
    arsenal: {
      ...norm.arsenal,
      rifle_ak: { qty: 14, ammo: 140, condition: 100 },
      rpg_7: { qty: 2, ammo: 10, condition: 100 },
    },
  });
  return {
    ...base,
    day: 25,
    dirtyCash: 2_000_000,
    cleanCash: 1_000_000,
    cargoLevel: 4,
    frontLevel: 3,
    gang,
  };
}

describe('v5.4.0 — Unified Warfare UX, Smash vs Burn Rebalance & Smart AI Ultimatums 2.0', () => {
  it('1. Smash & Grab vs Loot & Burn Rebalance: Smash gives +10% FP & higher loot (90% physical cargo + 16% cash), Burn destroys T2+ with RPG-7', () => {
    const base = makeV540State(54001);
    const marco = base.syndicateWorld!.dons.marco;
    const site = marco.assets[0];
    const richSiteState: GameState = {
      ...base,
      cityId: site.cityId,
      syndicateWorld: {
        ...base.syndicateWorld!,
        dons: {
          ...base.syndicateWorld!.dons,
          marco: {
            ...marco,
            firepower: 60,
            cash: 600_000,
            netWorth: 1_000_000,
            assets: [{ ...site, tier: 2, garrison: 1, storedQty: 20, sealedDaysLeft: 0 }],
          },
        },
      },
    };

    const smashPrev = getPlannedStrikePreview(
      richSiteState,
      { targetRivalId: 'marco', strikeType: 'smash_grab', facilityId: site.id, scale: 'all_in', approach: 'surgical', roe: 'standard' },
      'player'
    );
    expect(smashPrev.smashBonusPct).toBe(10);

    let smashed: GameState | null = null;
    for (let sd = 54100; sd < 54120; sd++) {
      const res = executePlannedStrike(
        { ...richSiteState, prngState: sd },
        { targetRivalId: 'marco', strikeType: 'smash_grab', facilityId: site.id, scale: 'all_in', approach: 'surgical', roe: 'standard' },
        'player'
      );
      if ((res.inventory[site.commodityId]?.qty ?? 0) > (richSiteState.inventory[site.commodityId]?.qty ?? 0)) {
        smashed = res;
        break;
      }
    }
    expect(smashed).not.toBeNull();
    expect(smashed!.syndicateWorld!.dons.marco.assets.length).toBe(1);
    expect(smashed!.syndicateWorld!.dons.marco.assets[0].sealedDaysLeft).toBe(0);

    const rpgBefore = richSiteState.gang.arsenal!.rpg_7.ammo;
    let burned: GameState | null = null;
    for (let sd = 54200; sd < 54220; sd++) {
      const res = executePlannedStrike(
        { ...richSiteState, prngState: sd },
        { targetRivalId: 'marco', strikeType: 'loot_burn', facilityId: site.id, scale: 'all_in', approach: 'surgical', roe: 'standard' },
        'player'
      );
      if (res.syndicateWorld!.dons.marco.assets.length === 0) {
        burned = res;
        break;
      }
    }
    expect(burned).not.toBeNull();
    expect(burned!.gang.arsenal!.rpg_7.ammo).toBeLessThan(rpgBefore);
    expect(smashed!.dirtyCash).toBeGreaterThan(burned!.dirtyCash);
  });

  it('2. Smart AI Ultimatum 2.0: Accept grants guaranteed 12d NAP + relation; Counter-Offer & Call Bluff work rationally', () => {
    const base = makeV540State(54002);
    const marco = base.syndicateWorld!.dons.marco;
    const ult: RivalUltimatum = {
      id: 'ult-smart-1',
      fromRivalId: 'marco',
      fromNameAr: marco.nameAr,
      fromNameEn: marco.nameEn,
      cityId: marco.homeCityId,
      demandCash: 40_000,
      demandKind: 'cash_tribute',
      issuedDay: base.day,
      deadlineDay: base.day + 2,
      reasonAr: 'إتاوة',
      reasonEn: 'Tribute demand',
    };
    const ultState: GameState = {
      ...base,
      syndicateWorld: {
        ...base.syndicateWorld!,
        dons: { ...base.syndicateWorld!.dons, marco: { ...marco, firepower: 100, archetype: 'ghost' } },
      },
      warfare: { ...base.warfare!, pendingUltimatum: ult },
    };

    const prev = getUltimatumResponsePreview(ultState, 'player')!;
    expect(prev.counterOfferCash).toBe(20_000);
    expect(prev.napDaysOnPeace).toBe(12);
    expect(prev.bluffBackdownChancePct).toBeGreaterThanOrEqual(60);

    const paid = respondToUltimatum(ultState, 'pay', 'player');
    expect(paid.warfare!.pendingUltimatum).toBeNull();
    expect(hasActiveNonAggressionPact(paid.warfare, 'player', 'marco', paid.day)).toBe(true);
    expect(paid.syndicateWorld!.dons.marco.cash).toBe(marco.cash + 40_000);

    let counterWon = false;
    for (let sd = 54300; sd < 54325; sd++) {
      const res = respondToUltimatum({ ...ultState, prngState: sd }, 'counter_offer', 'player');
      if (res.warfare!.pendingUltimatum === null && !isAtWar(res.warfare, 'player', 'marco', res.day)) {
        counterWon = true;
        expect(res.dirtyCash).toBe(ultState.dirtyCash - 20_000);
        expect(hasActiveNonAggressionPact(res.warfare, 'player', 'marco', res.day)).toBe(true);
        break;
      }
    }
    expect(counterWon).toBe(true);

    let bluffWon = false;
    for (let sd = 54400; sd < 54425; sd++) {
      const res = respondToUltimatum({ ...ultState, prngState: sd }, 'call_bluff', 'player');
      if (res.warfare!.pendingUltimatum === null && !isAtWar(res.warfare, 'player', 'marco', res.day)) {
        bluffWon = true;
        expect(res.reputation!.rp).toBeGreaterThan(ultState.reputation!.rp);
        expect(hasActiveNonAggressionPact(res.warfare, 'player', 'marco', res.day)).toBe(true);
        break;
      }
    }
    expect(bluffWon).toBe(true);
  });

  it('3. Diverse Non-Cash Ultimatum (Vassal Release) settles cleanly without draining cash', () => {
    const base = makeV540State(54003);
    const marco = base.syndicateWorld!.dons.marco;
    const crewId = Object.keys(base.syndicateWorld!.risingCrews)[0];
    const crew = base.syndicateWorld!.risingCrews[crewId];
    const vassalUltState: GameState = {
      ...base,
      syndicateWorld: {
        ...base.syndicateWorld!,
        risingCrews: {
          ...base.syndicateWorld!.risingCrews,
          [crewId]: { ...crew, sponsorId: 'player' },
        },
      },
      warfare: {
        ...base.warfare!,
        pendingUltimatum: {
          id: 'ult-vassal-1',
          fromRivalId: 'marco',
          fromNameAr: marco.nameAr,
          fromNameEn: marco.nameEn,
          cityId: marco.homeCityId,
          demandCash: 0,
          demandKind: 'vassal_release',
          demandVassalId: crewId,
          demandVassalNameAr: crew.nameAr,
          demandVassalNameEn: crew.nameEn,
          issuedDay: base.day,
          deadlineDay: base.day + 2,
          reasonAr: 'فك رعاية',
          reasonEn: 'Release vassal',
        },
      },
    };
    const res = respondToUltimatum(vassalUltState, 'pay', 'player');
    expect(res.dirtyCash).toBe(vassalUltState.dirtyCash);
    expect(res.syndicateWorld!.risingCrews[crewId].sponsorId).toBeNull();
    expect(hasActiveNonAggressionPact(res.warfare, 'player', 'marco', res.day)).toBe(true);
  });

  it('4. UI: Decluttered CouncilTab hides duplicate Smash/Burn/Convoy/Hit buttons; MafiaAmbushModal shows all 4 Ultimatum choices', () => {
    const base = makeV540State(54004);
    const marco = base.syndicateWorld!.dons.marco;

    const councilHtml = renderToStaticMarkup(
      <CouncilTab
        state={{ ...base, cityId: marco.cityId }}
        lang="en"
        onLobby={noop}
        onDecree={noop}
        onSabotage={noop}
        onRaidFacility={noop}
        onExecutePlannedStrike={noop}
        onInterceptConvoy={noop}
        onFieldAssassination={noop}
      />
    );
    expect(councilHtml).toContain('data-war-strike-planner="marco"');
    expect(councilHtml).not.toContain('Smash &amp; Grab');
    expect(councilHtml).not.toContain('data-war-intercept-convoy="marco"');
    expect(councilHtml).not.toContain('data-war-field-assassination="marco"');

    const modalHtml = renderToStaticMarkup(
      <WarDecisionModal
        open
        mode="strike"
        targetRivalId="marco"
        initialStrikeType="smash_grab"
        state={{ ...base, cityId: marco.assets[0].cityId }}
        lang="en"
        onClose={noop}
        onExecutePlannedStrike={noop}
      />
    );
    expect(modalHtml).toContain('90% of site cargo');

    const ultHtml = renderToStaticMarkup(
      <MafiaAmbushModal
        state={{
          ...base,
          warfare: {
            ...base.warfare!,
            pendingUltimatum: {
              id: 'ult-ui-4',
              fromRivalId: 'marco',
              fromNameAr: marco.nameAr,
              fromNameEn: marco.nameEn,
              cityId: marco.homeCityId,
              demandCash: 35_000,
              demandKind: 'cash_tribute',
              issuedDay: base.day,
              deadlineDay: base.day + 2,
              reasonAr: 'إتاوة',
              reasonEn: 'Tribute',
            },
          },
        }}
        lang="en"
        onChoice={noop}
        onRespondUltimatum={noop}
      />
    );
    expect(ultHtml).toContain('data-ultimatum-choice="pay"');
    expect(ultHtml).toContain('data-ultimatum-choice="counter_offer"');
    expect(ultHtml).toContain('data-ultimatum-choice="call_bluff"');
    expect(ultHtml).toContain('data-ultimatum-choice="defy"');
    expect(LATEST_GAME_UPDATE.version).toBe('v6.10.0');
  });
});

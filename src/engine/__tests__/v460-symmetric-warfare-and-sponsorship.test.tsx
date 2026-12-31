import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CouncilTab } from '../../components/CouncilTab';
import { WarTheaterPanel } from '../../components/WarTheaterPanel';
import { SPONSORSHIP_CONFIG } from '../../data/syndicates';
import { LATEST_GAME_UPDATE } from '../../data/updates';
import { normalizeGangState } from '../../data/upgrades';
import { poachRivalVassal, processDailySyndicateWorldTick, sponsorRisingCrew } from '../syndicates';
import { createInitialState } from '../turnProcessor';
import { GameState } from '../types';
import {
  demandWarReparations,
  executeFieldAssassination,
  getFieldAssassinationPreview,
  getSendUltimatumPreview,
  getTurfAmbushPreview,
  getWarReparationsAmount,
  hasValidCasusBelli,
  interceptDonConvoy,
  isAtWar,
  orderVassalProxyStrike,
  recordWarClash,
  sendWarUltimatumToDon,
  springTurfAmbushOnDon,
} from '../warfare';

const noop = () => {};

function makeArmedDomination(seed: number): GameState {
  const base = createInitialState('90d', seed, 'medium', 'domination');
  const norm = normalizeGangState(base.gang);
  const gang = normalizeGangState({
    ...norm,
    combatUnits: { soldiers: 8, sicarios: 6, militia: 4, specops: 2 },
    arsenal: {
      ...norm.arsenal,
      rifle_ak: { qty: 12, ammo: 120, condition: 100 },
      pistol_9mm: { qty: 8, ammo: 80, condition: 100 },
    },
  });
  return {
    ...base,
    day: 20,
    dirtyCash: 350_000,
    cargoLevel: 3,
    frontLevel: 3,
    gang,
  };
}

describe('v4.6.0 — Symmetric Parity Phase 1: Full Player-vs-AI Warfare & Vassal Patronage Equality', () => {
  it('1. Mutual War Ultimatum: Weak Don folds & pays tribute; Strong Don defies into Blood Feud + gains Casus Belli', () => {
    const dom = makeArmedDomination(46001);
    const marco = dom.syndicateWorld!.dons.marco;

    // A) Weak Don folds and pays tribute
    const weakMarcoState: GameState = {
      ...dom,
      rivals: dom.rivals.map((r) => (r.id === 'marco' ? { ...r, netWorth: 200_000 } : r)),
      syndicateWorld: {
        ...dom.syndicateWorld!,
        dons: {
          ...dom.syndicateWorld!.dons,
          marco: { ...marco, firepower: 100, cash: 120_000, netWorth: 200_000 },
        },
      },
    };
    const prevFold = getSendUltimatumPreview(weakMarcoState, 'marco', 'player');
    expect(prevFold.eligible).toBe(true);
    const folded = sendWarUltimatumToDon(weakMarcoState, 'marco', 'player');
    expect(folded.dirtyCash).toBeGreaterThan(weakMarcoState.dirtyCash);
    expect(isAtWar(folded.warfare, 'player', 'marco', folded.day)).toBe(false);
    expect(folded.warfare!.ultimatumCooldownUntil).toBe(weakMarcoState.day + 10);

    // B) Strong Don defies into open Blood Feud and receives valid Casus Belli against player!
    const strongMarcoState: GameState = {
      ...dom,
      rivals: dom.rivals.map((r) => (r.id === 'marco' ? { ...r, netWorth: 300_000 } : r)),
      syndicateWorld: {
        ...dom.syndicateWorld!,
        dons: {
          ...dom.syndicateWorld!.dons,
          marco: { ...marco, firepower: 2_500, cash: 200_000, netWorth: 300_000 },
        },
      },
    };
    const defied = sendWarUltimatumToDon(strongMarcoState, 'marco', 'player');
    expect(isAtWar(defied.warfare, 'player', 'marco', defied.day)).toBe(true);
    expect(hasValidCasusBelli(defied.warfare, 'marco', 'player', defied.day)).toBe(true);
  });

  it('2. Mutual Turf Ambush, Convoy Interception, Field Assassination & Dominant War Reparations work symmetrically', () => {
    const dom = makeArmedDomination(46002);
    const marco = dom.syndicateWorld!.dons.marco;
    const warBase: GameState = {
      ...dom,
      cityId: marco.cityId,
      rivals: dom.rivals.map((r) => (r.id === 'marco' ? { ...r, netWorth: 250_000 } : r)),
      syndicateWorld: {
        ...dom.syndicateWorld!,
        dons: {
          ...dom.syndicateWorld!.dons,
          marco: { ...marco, firepower: 140, cash: 180_000, netWorth: 250_000 },
        },
      },
      warfare: {
        ...dom.warfare!,
        activeWars: [
          {
            id: 'war-sym-1',
            actorA: 'player',
            actorB: 'marco',
            startedDay: 18,
            expiresDay: 33,
            aggressorId: 'marco',
            casualtiesA: 0,
            casualtiesB: 0,
            battlesWonA: 0,
            battlesWonB: 0,
            sitesBurnedA: 0,
            sitesBurnedB: 0,
            cashLootedA: 0,
            cashLootedB: 0,
            warScoreA: 0,
            recentEvents: [],
            lastStrikeDay: 18,
          },
        ],
      },
    };

    // Turf Ambush records clash in War Theater & applies cooldown
    const ambPrev = getTurfAmbushPreview(warBase, 'marco', 'player');
    expect(ambPrev.eligible).toBe(true);
    const afterAmbush = springTurfAmbushOnDon(warBase, 'marco', 'player');
    expect(afterAmbush.warfare!.activeWars[0].recentEvents?.length).toBe(1);
    expect(afterAmbush.warfare!.raidCooldownUntil).toBe(warBase.day + 2);

    // Convoy Interception runs cleanly on fresh cooldown
    const afterConvoy = interceptDonConvoy(warBase, 'marco', 'player');
    expect(afterConvoy.warfare!.raidCooldownUntil).toBe(warBase.day + 2);
    expect(afterConvoy.warfare!.activeWars[0].recentEvents?.length).toBe(1);

    // Field Assassination preview scales fairly with Don's active sites (compare below the 85% cap!)
    const fortifiedBase: GameState = {
      ...warBase,
      syndicateWorld: {
        ...warBase.syndicateWorld!,
        dons: {
          ...warBase.syndicateWorld!.dons,
          marco: {
            ...warBase.syndicateWorld!.dons.marco,
            firepower: 900,
            assets: [
              { ...marco.assets[0], id: 'f1', garrison: 3, sealedDaysLeft: 0 },
              { ...marco.assets[0], id: 'f2', garrison: 3, sealedDaysLeft: 0 },
              { ...marco.assets[0], id: 'f3', garrison: 3, sealedDaysLeft: 0 },
            ],
          },
        },
      },
    };
    const hitPrevWithSite = getFieldAssassinationPreview(fortifiedBase, 'marco', 'player');
    expect(hitPrevWithSite.eligible).toBe(true);
    const noSiteFortified: GameState = {
      ...fortifiedBase,
      syndicateWorld: {
        ...fortifiedBase.syndicateWorld!,
        dons: {
          ...fortifiedBase.syndicateWorld!.dons,
          marco: { ...fortifiedBase.syndicateWorld!.dons.marco, assets: [] },
        },
      },
    };
    const hitPrevNoSite = getFieldAssassinationPreview(noSiteFortified, 'marco', 'player');
    expect(hitPrevWithSite.enemyFp).toBeGreaterThan(hitPrevNoSite.enemyFp);
    expect(hitPrevNoSite.winOddsPct).toBeGreaterThan(hitPrevWithSite.winOddsPct);

    const noSiteState: GameState = {
      ...warBase,
      syndicateWorld: {
        ...warBase.syndicateWorld!,
        dons: { ...warBase.syndicateWorld!.dons, marco: { ...warBase.syndicateWorld!.dons.marco, assets: [] } },
      },
    };

    // Execute Field Assassination across seeds until a win confirms permanent elimination
    let killed = false;
    for (let sd = 46100; sd < 46130; sd++) {
      const attempt = executeFieldAssassination({ ...noSiteState, prngState: sd }, 'marco', 'player');
      if (!attempt.syndicateWorld!.dons.marco) {
        killed = true;
        expect(attempt.syndicateWorld!.fallenSyndicates.some((f) => f.id === 'marco')).toBe(true);
        break;
      }
    }
    expect(killed).toBe(true);

    // Dominant War Reparations pays player Dirty Cash & archives war as 'reparations'
    const domWars = recordWarClash(warBase.warfare!.activeWars, {
      day: 20,
      kind: 'burn',
      attackerId: 'player',
      defenderId: 'marco',
      winnerId: 'player',
      cityId: marco.cityId,
      casualtiesAttacker: 0,
      casualtiesDefender: 4,
      cashLooted: 40_000,
      siteBurned: true,
      summaryAr: 'حرق مصنع',
      summaryEn: 'Burned site',
    });
    const domWarState: GameState = { ...warBase, warfare: { ...warBase.warfare!, activeWars: domWars } };
    const repAmt = getWarReparationsAmount(domWarState, 'marco', 'player');
    expect(repAmt).toBeGreaterThanOrEqual(12_000);
    const afterRep = demandWarReparations(domWarState, 'marco', 'player');
    expect(afterRep.dirtyCash).toBe(domWarState.dirtyCash + repAmt);
    expect(afterRep.warfare!.activeWars.length).toBe(0);
    expect(afterRep.warfare!.warHistory?.[0].outcome).toBe('reparations');
  });

  it('3. Symmetric Sponsorship: AI Dons pay $35K & obey maxActiveVassals=2, Poach Vassal flips AI vassals, & Proxy Strike deals 0 Heat to player', () => {
    const dom = makeArmedDomination(46003);
    const crewIds = Object.keys(dom.syndicateWorld!.risingCrews);
    const c0 = crewIds[0];
    const c1 = crewIds[1];

    // Sponsor crew #0 as player -> Order Proxy Strike against Marco (0 Heat/WP added to player!)
    const sponsored = sponsorRisingCrew(dom, c0, 'player');
    const heatBefore = sponsored.heat;
    const wpBefore = sponsored.wanted?.points ?? 0;
    const afterProxy = orderVassalProxyStrike(sponsored, c0, 'marco', 'player');
    expect(afterProxy.heat).toBe(heatBefore);
    expect(afterProxy.wanted?.points ?? 0).toBe(wpBefore);
    expect(afterProxy.syndicateWorld!.dons.marco.firepower).toBeLessThan(sponsored.syndicateWorld!.dons.marco.firepower);
    expect(afterProxy.syndicateWorld!.risingCrews[c0].sponsorLoyalty).toBe(
      SPONSORSHIP_CONFIG.initialLoyalty - SPONSORSHIP_CONFIG.proxyStrikeLoyaltyDrop
    );

    // Put crew #1 under AI Don Marco with 60% loyalty -> Poach drops loyalty to 30% (<=35) -> breaks free!
    const aiVassalState: GameState = {
      ...dom,
      syndicateWorld: {
        ...dom.syndicateWorld!,
        risingCrews: {
          ...dom.syndicateWorld!.risingCrews,
          [c1]: {
            ...dom.syndicateWorld!.risingCrews[c1],
            sponsorId: 'marco',
            sponsorLoyalty: 60,
            ambition: 30,
          },
        },
      },
    };
    const poached = poachRivalVassal(aiVassalState, c1, 'player');
    expect(poached.syndicateWorld!.risingCrews[c1].sponsorId).toBeNull();
    expect(poached.dirtyCash).toBe(aiVassalState.dirtyCash - SPONSORSHIP_CONFIG.poachCost);

    // Verify AI Don pays real $35,000 when sponsoring & never exceeds maxActiveVassals=2
    const richAiState: GameState = {
      ...dom,
      difficulty: 'legendary',
      day: 25,
      rivals: dom.rivals.map((r) => (r.id === 'marco' ? { ...r, netWorth: 400_000 } : { ...r, netWorth: 50_000 })),
      syndicateWorld: {
        ...dom.syndicateWorld!,
        dons: Object.fromEntries(
          Object.entries(dom.syndicateWorld!.dons).map(([id, d]) => [
            id,
            id === 'marco'
              ? { ...d, cash: 260_000, netWorth: 400_000, disruptedDaysLeft: 0 }
              : { ...d, cash: 20_000, netWorth: 50_000 },
          ])
        ),
      },
    };
    let aiSponsored = false;
    for (let sd = 1; sd <= 40; sd++) {
      const tick = processDailySyndicateWorldTick({ ...richAiState, prngState: sd }, 'player');
      const marcosCrews = Object.values(tick.nextWorld.risingCrews).filter((rc) => rc.sponsorId === 'marco');
      expect(marcosCrews.length).toBeLessThanOrEqual(SPONSORSHIP_CONFIG.maxActiveVassals);
      if (marcosCrews.length > 0) {
        aiSponsored = true;
        expect(tick.nextWorld.dons.marco.netWorth).toBeLessThan(400_000);
        break;
      }
    }
    expect(aiSponsored).toBe(true);
  });

  it('4. UI renders Symmetric War Ops, Dominant Reparations CTA, AI Patron badge + Poach button, $80K NW gate, & Vassal Proxy Strike', () => {
    const dom = makeArmedDomination(46004);
    const crewIds = Object.keys(dom.syndicateWorld!.risingCrews);
    const c0 = crewIds[0];
    const c1 = crewIds[1];
    const marco = dom.syndicateWorld!.dons.marco;

    const uiState: GameState = {
      ...dom,
      cityId: marco.cityId,
      syndicateWorld: {
        ...dom.syndicateWorld!,
        risingCrews: {
          ...dom.syndicateWorld!.risingCrews,
          [c0]: { ...dom.syndicateWorld!.risingCrews[c0], sponsorId: 'player', sponsorLoyalty: 75, ambition: 20 },
          [c1]: { ...dom.syndicateWorld!.risingCrews[c1], sponsorId: 'marco', sponsorLoyalty: 70, ambition: 25 },
        },
      },
      warfare: {
        ...dom.warfare!,
        activeWars: [
          {
            id: 'war-ui-1',
            actorA: 'player',
            actorB: 'marco',
            startedDay: 18,
            expiresDay: 33,
            aggressorId: 'marco',
            casualtiesA: 0,
            casualtiesB: 4,
            battlesWonA: 2,
            battlesWonB: 0,
            sitesBurnedA: 1,
            sitesBurnedB: 0,
            cashLootedA: 30_000,
            cashLootedB: 0,
            warScoreA: 65,
            recentEvents: [],
            lastStrikeDay: 19,
          },
        ],
      },
    };

    const councilHtml = renderToStaticMarkup(
      <CouncilTab
        state={uiState}
        lang="en"
        myActorId="player"
        onLobby={noop}
        onDecree={noop}
        onSponsorCrew={noop}
        onRaidFacility={noop}
        onNegotiateTruce={noop}
        onSendUltimatum={noop}
        onSpringTurfAmbush={noop}
        onFieldAssassination={noop}
        onInterceptConvoy={noop}
        onDemandReparations={noop}
        onPoachVassal={noop}
        onOrderProxyStrike={noop}
      />
    );
    expect(councilHtml).toContain('data-war-turf-ambush="marco"');
    expect(councilHtml).toContain('data-war-field-assassination="marco"');
    expect(councilHtml).toContain('data-war-intercept-convoy="marco"');
    expect(councilHtml).toContain('data-warfare-reparations="marco"');
    expect(councilHtml).toContain('data-crew-ai-patron="marco"');
    expect(councilHtml).toContain(`data-crew-poach-btn="${c1}"`);
    expect(councilHtml).toContain(`data-vassal-proxy-btn="${c0}"`);

    const theaterHtml = renderToStaticMarkup(
      <WarTheaterPanel
        state={uiState}
        lang="en"
        myActorId="player"
        mode="player"
        totalWithChecking={350_000}
        onNegotiateTruce={noop}
        onDemandReparations={noop}
      />
    );
    expect(theaterHtml).toContain('data-war-theater-reparations="marco"');

    // Low Net Worth player sees explicit "$80K Net Worth" lock on independent Rising Crew Sponsor button
    const lowNwBase = createInitialState('90d', 46005, 'medium', 'domination');
    const lowNwHtml = renderToStaticMarkup(
      <CouncilTab
        state={{ ...lowNwBase, dirtyCash: 40_000, debt: 0 }}
        lang="en"
        myActorId="player"
        onLobby={noop}
        onDecree={noop}
        onSponsorCrew={noop}
      />
    );
    expect(lowNwHtml).toContain('Needs $80K Net Worth');
    expect(LATEST_GAME_UPDATE.version).toBe('v6.10.1');
  });
});

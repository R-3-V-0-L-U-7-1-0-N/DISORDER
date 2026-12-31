import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CouncilTab } from '../../components/CouncilTab';
import { WarTheaterPanel } from '../../components/WarTheaterPanel';
import { BUTTON_HELP_CATALOG, buildInspectSnapshot } from '../../data/buttonHelpCatalog';
import { LATEST_GAME_UPDATE } from '../../data/updates';
import { normalizeGangState } from '../../data/upgrades';
import { getInciteCoupCost } from '../council';
import { createInitialState } from '../turnProcessor';
import { GameState } from '../types';
import {
  applyDiplomaticRippleOnHostility,
  areBloodAllies,
  callAllyToArms,
  createMafiaAmbushEncounter,
  executeFieldAssassination,
  forgeBloodAlliance,
  getAssassinationCost,
  getBloodAlliancePreview,
  getCartelMoleCost,
  getCommonEnemies,
  getDonIntelProfile,
  getDonReconCost,
  getFieldAssassinationPreview,
  getJointWarPactCost,
  getPoliceLeakCost,
  isAtWar,
  processDailyWarfareTick,
  resolveMafiaAmbushChoice,
  respondToCallToArms,
  runDonRecon,
} from '../warfare';

const noop = () => {};

function makeArmedState(seed: number): GameState {
  const base = createInitialState('90d', seed, 'medium', 'domination');
  const norm = normalizeGangState(base.gang);
  return {
    ...base,
    day: 25,
    cityId: 'bronx',
    dirtyCash: 2_000_000,
    gang: normalizeGangState({
      ...norm,
      combatUnits: { soldiers: 8, sicarios: 6, militia: 4, specops: 3 },
      arsenal: {
        ...norm.arsenal,
        rifle_ak: { qty: 14, ammo: 140, condition: 100 },
        sniper_50: { qty: 2, ammo: 20, condition: 100 },
      },
    }),
  };
}

describe('v5.1.0 — Ratio Economics, Symmetric Remote Assassinations, Blood Alliances & Hold-to-Inspect', () => {
  it('1. Ratio-Based Economics scale proportionally with Net Worth (ZERO artificial flat late-game caps)', () => {
    const base = makeArmedState(51001);
    const smallDon = { id: 'd_small', netWorth: 50_000 };
    const megaDon = { id: 'd_mega', netWorth: 10_000_000 };

    expect(getDonReconCost(smallDon)).toBe(6_000);
    expect(getDonReconCost(megaDon)).toBe(200_000);

    expect(getCartelMoleCost(smallDon)).toBe(18_000);
    expect(getCartelMoleCost(megaDon)).toBe(600_000);

    expect(getPoliceLeakCost(megaDon)).toBe(300_000);
    expect(getJointWarPactCost(megaDon)).toBe(600_000);

    const directMega = getAssassinationCost(base, megaDon, 'direct', 'player');
    const remoteMega = getAssassinationCost(base, megaDon, 'remote', 'player');
    expect(directMega).toBeGreaterThan(400_000);
    expect(remoteMega).toBeGreaterThan(directMega * 1.5);

    const richGfState: GameState = {
      ...base,
      council: { ...base.council, godfatherId: 'carlo' },
      rivals: base.rivals.map((r) => (r.id === 'carlo' ? { ...r, netWorth: 4_000_000 } : r)),
    };
    expect(getInciteCoupCost(richGfState)).toBe(200_000);
  });

  it('2. Remote Hit Contract works across cities with Intel Lv.2+, Sniper +18% & Counter-Hit (+12% after surviving AI hit); AI assassination obeys escalation & real cost', () => {
    const base = makeArmedState(51002);
    const remoteState: GameState = {
      ...base,
      cityId: 'bronx',
      rivals: base.rivals.map((r) => (r.id === 'marco' ? { ...r, cityId: 'tokyo', relation: -40, netWorth: 300_000 } : r)),
      syndicateWorld: {
        ...base.syndicateWorld!,
        dons: {
          ...base.syndicateWorld!.dons,
          marco: {
            ...base.syndicateWorld!.dons.marco,
            cityId: 'tokyo',
            relation: -40,
            cash: 150_000,
            netWorth: 300_000,
          },
        },
      },
    };

    const lockedPrev = getFieldAssassinationPreview(remoteState, 'marco', 'player', 'auto');
    expect(lockedPrev.assassinationMode).toBe('remote');
    expect(lockedPrev.eligible).toBe(false);

    const reconned = runDonRecon(remoteState, 'marco');
    const openPrev = getFieldAssassinationPreview(reconned, 'marco', 'player', 'auto');
    expect(openPrev.assassinationMode).toBe('remote');
    expect(openPrev.eligible).toBe(true);
    expect(openPrev.isPreemptive).toBe(true);

    let killed = false;
    for (let sd = 51100; sd < 51130; sd++) {
      const res = executeFieldAssassination({ ...reconned, prngState: sd }, 'marco', 'player', 'remote');
      if (res.syndicateWorld!.fallenSyndicates.some((f) => f.id === 'marco')) {
        killed = true;
        expect(res.warfare!.assassinationCooldownUntil).toBe(reconned.day + 5);
        break;
      }
    }
    expect(killed).toBe(true);

    const ambush = createMafiaAmbushEncounter({
      state: remoteState,
      attacker: remoteState.syndicateWorld!.dons.marco,
      kind: 'assassination_hit',
      inHostileTurf: false,
      reasonAr: 'اغتيال',
      reasonEn: 'Assassination hit',
    });
    const survived = resolveMafiaAmbushChoice(
      { ...remoteState, activeMafiaAmbush: { ...ambush, fightWinChance: 100 } },
      'fight',
      'player'
    ).nextState;
    expect(survived.warfare!.counterHitUntil?.marco).toBe(remoteState.day + 5);
    const counterPrev = getFieldAssassinationPreview(survived, 'marco', 'player', 'auto');
    expect(counterPrev.isCounterHit).toBe(true);
    expect(counterPrev.eligible).toBe(true);

    const earlyWar: GameState = {
      ...base,
      day: 12,
      assets: [],
      gang: normalizeGangState({ ...base.gang, combatUnits: { soldiers: 1, sicarios: 0, militia: 0, specops: 0 } }),
      rivals: base.rivals.map((r) => (r.id === 'marco' ? { ...r, cityId: 'tokyo', relation: -45 } : r)),
      syndicateWorld: {
        ...base.syndicateWorld!,
        dons: {
          ...base.syndicateWorld!.dons,
          marco: { ...base.syndicateWorld!.dons.marco, cityId: 'tokyo', relation: -45, firepower: 500, cash: 200_000 },
        },
      },
      warfare: {
        ...base.warfare!,
        activeWars: [
          {
            id: 'war-early-1',
            actorA: 'player',
            actorB: 'marco',
            startedDay: 11,
            expiresDay: 26,
            aggressorId: 'marco',
            casualtiesA: 0,
            casualtiesB: 0,
            lastStrikeDay: 1,
          },
        ],
      },
    };
    for (let sd = 1; sd <= 25; sd++) {
      const t = processDailyWarfareTick({ ...earlyWar, prngState: sd }, 'player');
      if (t.activeMafiaAmbush) {
        expect(t.activeMafiaAmbush.kind).not.toBe('assassination_hit');
      }
    }
  });

  it('3. Blood Alliances, Enemy-of-My-Enemy (-50% cost & rel boost), Ally Backlash & Interactive Call to Arms work end-to-end', () => {
    const base = makeArmedState(51003);
    const dipState: GameState = {
      ...base,
      rivals: base.rivals.map((r) =>
        r.id === 'marco'
          ? { ...r, relation: -60, netWorth: 200_000 }
          : r.id === 'viktor'
          ? { ...r, relation: 28, netWorth: 200_000 }
          : r
      ),
      syndicateWorld: {
        ...base.syndicateWorld!,
        dons: {
          ...base.syndicateWorld!.dons,
          marco: { ...base.syndicateWorld!.dons.marco, relation: -60, netWorth: 200_000 },
          viktor: { ...base.syndicateWorld!.dons.viktor, relation: 28, netWorth: 200_000 },
        },
      },
      warfare: {
        ...base.warfare!,
        donRelations: {
          marco: { viktor: -50 },
          viktor: { marco: -50 },
        },
        activeWars: [
          {
            id: 'war-eome-1',
            actorA: 'player',
            actorB: 'marco',
            startedDay: 20,
            expiresDay: 35,
            aggressorId: 'player',
            casualtiesA: 0,
            casualtiesB: 0,
            lastStrikeDay: 20,
          },
        ],
      },
    };

    const common = getCommonEnemies(dipState, 'viktor', 'player');
    expect(common.some((d) => d.id === 'marco')).toBe(true);
    const allyPrev = getBloodAlliancePreview(dipState, 'viktor', 'player');
    expect(allyPrev.eligible).toBe(true);
    expect(allyPrev.commonEnemyDiscount).toBe(true);

    const allied = forgeBloodAlliance(dipState, 'viktor', 'player');
    expect(areBloodAllies(allied.warfare, 'player', 'viktor')).toBe(true);
    expect(getDonIntelProfile(allied, 'viktor', 'player').level).toBe(3);

    const called = callAllyToArms(allied, 'viktor', 'marco', 'player');
    expect(isAtWar(called.warfare, 'viktor', 'marco', called.day)).toBe(true);

    const withAiAlliance: GameState = {
      ...dipState,
      warfare: {
        ...dipState.warfare!,
        bloodAlliances: [{ id: 'ally-mc', actorA: 'marco', actorB: 'carlo', formedDay: 10 }],
      },
    };
    const rippled = applyDiplomaticRippleOnHostility(withAiAlliance, 'marco', 'player', 'heavy');
    expect(rippled.syndicateWorld!.dons.viktor.relation).toBeGreaterThan(28);
    expect(rippled.syndicateWorld!.dons.carlo.relation).toBeLessThan(withAiAlliance.syndicateWorld!.dons.carlo.relation);

    const ctaState: GameState = {
      ...allied,
      warfare: {
        ...allied.warfare!,
        pendingCallToArms: {
          id: 'cta-test-1',
          allyId: 'viktor',
          allyNameAr: 'نقولا',
          allyNameEn: 'Nikolai',
          targetEnemyId: 'carlo',
          targetNameAr: 'كارلو',
          targetNameEn: 'Carlo',
          issuedDay: 25,
          expiresDay: 28,
        },
      },
    };
    const honored = respondToCallToArms(ctaState, 'accept', 'player');
    expect(isAtWar(honored.warfare, 'player', 'carlo', honored.day)).toBe(true);
    expect(honored.warfare!.pendingCallToArms).toBeNull();

    const abandoned = respondToCallToArms(ctaState, 'decline', 'player');
    expect(areBloodAllies(abandoned.warfare, 'player', 'viktor')).toBe(false);
    expect(abandoned.warfare!.oathbreakerUntilDay).toBe(ctaState.day + 20);
  });

  it('4. Hold-to-Inspect Catalog & UI (CouncilTab Blood Alliances/Remote Hit + WarTheaterPanel Call to Arms) render cleanly', () => {
    const base = makeArmedState(51004);
    expect(Object.keys(BUTTON_HELP_CATALOG).length).toBeGreaterThanOrEqual(20);

    const mockDisabledBtn = {
      getAttribute: (k: string) =>
        k === 'title' ? 'Requires Intel Lv.2+ to lock target' : null,
      hasAttribute: (k: string) => k === 'data-war-field-assassination' || k === 'disabled',
      textContent: 'Remote Hit (55%)',
    } as unknown as HTMLElement;
    const snap = buildInspectSnapshot(mockDisabledBtn, 'en');
    expect(snap).not.toBeNull();
    expect(snap!.title).toContain('Assassination');
    expect(snap!.isDisabled).toBe(true);
    expect(snap!.lockReason).toContain('Intel Lv.2+');

    const uiState: GameState = {
      ...base,
      warfare: {
        ...base.warfare!,
        bloodAlliances: [{ id: 'ally-pv', actorA: 'player', actorB: 'viktor', formedDay: 15 }],
        pendingCallToArms: {
          id: 'cta-ui-1',
          allyId: 'viktor',
          allyNameAr: 'نقولا',
          allyNameEn: 'Nikolai',
          targetEnemyId: 'carlo',
          targetNameAr: 'كارلو',
          targetNameEn: 'Carlo',
          issuedDay: 25,
          expiresDay: 28,
        },
      },
    };
    const councilHtml = renderToStaticMarkup(
      <CouncilTab
        state={uiState}
        lang="en"
        myActorId="player"
        onLobby={noop}
        onDecree={noop}
        onFieldAssassination={noop}
        onForgeBloodAlliance={noop}
        onBreakBloodAlliance={noop}
        onCallAllyToArms={noop}
        onRespondCallToArms={noop}
      />
    );
    expect(councilHtml).toContain('data-don-blood-ally="viktor"');
    expect(councilHtml).toContain('data-war-blood-alliance="marco"');
    expect(councilHtml).toContain('data-war-field-assassination="marco"');
    expect(councilHtml).toContain('data-war-call-to-arms="viktor"');

    const theaterHtml = renderToStaticMarkup(
      <WarTheaterPanel
        state={uiState}
        lang="en"
        myActorId="player"
        mode="player"
        onRespondCallToArms={noop}
      />
    );
    expect(theaterHtml).toContain('data-cta-accept="true"');
    expect(theaterHtml).toContain('data-cta-decline="true"');
    expect(LATEST_GAME_UPDATE.version).toBe('v6.10.1');
  });
});

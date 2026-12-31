import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CouncilTab } from '../../components/CouncilTab';
import { WarDecisionModal } from '../../components/WarDecisionModal';
import { WarTheaterPanel } from '../../components/WarTheaterPanel';
import { LATEST_GAME_UPDATE } from '../../data/updates';
import { normalizeGangState } from '../../data/upgrades';
import { pickStrategicMarketMove } from '../donStrategyAI';
import { createInitialState } from '../turnProcessor';
import { GameState } from '../types';
import {
  executeCustomUltimatum,
  executePeaceTreaty,
  executePlannedStrike,
  getCustomUltimatumPreview,
  getDonIntelProfile,
  getPeaceTreatyPreview,
  getPlannedStrikePreview,
  hasActiveNonAggressionPact,
  isAtWar,
  plantCartelMole,
  processWarDepthDailyTick,
  runDonRecon,
  setWarStance,
} from '../warfare';

const noop = () => {};

function makeWarDepthState(seed: number): GameState {
  const base = createInitialState('90d', seed, 'medium', 'domination');
  const norm = normalizeGangState(base.gang);
  const gang = normalizeGangState({
    ...norm,
    combatUnits: { soldiers: 8, sicarios: 6, militia: 4, specops: 2 },
    arsenal: {
      ...norm.arsenal,
      rifle_ak: { qty: 14, ammo: 140, condition: 100 },
      pistol_9mm: { qty: 6, ammo: 60, condition: 100 },
    },
  });
  return {
    ...base,
    day: 25,
    dirtyCash: 400_000,
    cargoLevel: 3,
    frontLevel: 3,
    gang,
  };
}

describe('v4.7.0 — War Depth 2.0: Relation-Driven Fog of War, Custom Ultimatum, Strike Planner & Sit-Down Treaties', () => {
  it('1. Relation-Driven Fog of War: Friendly (+25) gives Lv.3 full intel, Hostile (-40) triggers Lv.0 Fog lifted by Recon & Cartel Mole, and blocks remote omniscient sniping', () => {
    const base = makeWarDepthState(47001);
    const marco = base.syndicateWorld!.dons.marco;

    const friendlyState: GameState = {
      ...base,
      rivals: base.rivals.map((r) => (r.id === 'marco' ? { ...r, relation: 25 } : r)),
      syndicateWorld: {
        ...base.syndicateWorld!,
        dons: { ...base.syndicateWorld!.dons, marco: { ...marco, relation: 25 } },
      },
    };
    const friendlyIntel = getDonIntelProfile(friendlyState, 'marco', 'player');
    expect(friendlyIntel.level).toBe(1);
    expect(friendlyIntel.source).toBe('friendly');
    expect(friendlyIntel.exactCashVisible).toBe(false);

    const hostileState: GameState = {
      ...base,
      rivals: base.rivals.map((r) => (r.id === 'marco' ? { ...r, relation: -40 } : r)),
      syndicateWorld: {
        ...base.syndicateWorld!,
        dons: { ...base.syndicateWorld!.dons, marco: { ...marco, relation: -40 } },
      },
    };
    const fogIntel = getDonIntelProfile(hostileState, 'marco', 'player');
    expect(fogIntel.level).toBe(0);
    expect(fogIntel.source).toBe('fog');
    expect(fogIntel.exactFpVisible).toBe(false);
    expect(fogIntel.fpDisplay).toContain('?');

    const reconned = runDonRecon(hostileState, 'marco');
    const reconIntel = getDonIntelProfile(reconned, 'marco', 'player');
    expect(reconIntel.level).toBe(2);
    expect(reconIntel.defenseDebuffPct).toBe(8);
    expect(reconIntel.exactFpVisible).toBe(true);

    const moled = plantCartelMole(reconned, 'marco', 'player');
    const moleIntel = getDonIntelProfile(moled, 'marco', 'player');
    expect(moleIntel.level).toBe(3);
    expect(moleIntel.defenseDebuffPct).toBe(18);
    expect(moleIntel.moleCodenameEn).toBeTruthy();
    expect(moleIntel.vulnerabilityEn).toBeTruthy();

    const remoteRival = { ...base.rivals[0], cityId: 'tokyo', homeCityId: 'tokyo', relation: -75, netWorth: 500_000 };
    const remoteMove = pickStrategicMarketMove({
      rival: remoteRival,
      state: { ...base, difficulty: 'legendary', cityId: 'medellin', inventory: { cocaine: { qty: 50, avgCost: 1200, purity: 1 } } },
      rivalNw: 500_000,
      r1: 0.1,
      r2: 0.05,
      r3: 0.5,
      saturation: {},
      thirst: {},
    });
    expect(remoteMove.isTargetedSnipe).toBe(false);
  });

  it('2. Custom War Ultimatum Builder fulfills exact player-selected clauses (Cash + Vote + Turf + Indemnity + Vassal Release)', () => {
    const base = makeWarDepthState(47002);
    const marco = base.syndicateWorld!.dons.marco;
    const crewId = Object.keys(base.syndicateWorld!.risingCrews)[0];

    const weakMarco: GameState = {
      ...base,
      rivals: base.rivals.map((r) => (r.id === 'marco' ? { ...r, netWorth: 240_000 } : r)),
      syndicateWorld: {
        ...base.syndicateWorld!,
        dons: {
          ...base.syndicateWorld!.dons,
          marco: { ...marco, firepower: 90, cash: 180_000, netWorth: 240_000, relation: 0 },
        },
        risingCrews: {
          ...base.syndicateWorld!.risingCrews,
          [crewId]: { ...base.syndicateWorld!.risingCrews[crewId], sponsorId: 'marco' },
        },
      },
    };

    const payload = {
      targetRivalId: 'marco',
      demandCash: 12_000,
      demandTurfShare: true,
      demandCouncilVote: true,
      demandIndemnity: true,
      demandReleaseVassalId: crewId,
    };
    const prev = getCustomUltimatumPreview(weakMarco, payload, 'player');
    expect(prev.eligible).toBe(true);
    expect(prev.acceptChancePct).toBeGreaterThanOrEqual(75);

    const res = executeCustomUltimatum(weakMarco, payload, 'player');
    expect(res.dirtyCash).toBe(weakMarco.dirtyCash + 12_000);
    expect(res.rivals.find((r) => r.id === 'marco')?.bribedForElection).toBe(true);
    expect(res.syndicateWorld!.risingCrews[crewId].sponsorId).toBeNull();
    expect((res.warfare!.indemnities || []).length).toBe(1);

    const afterDay = processWarDepthDailyTick({ ...res, day: res.day + 1 }, 'player');
    expect(afterDay.dirtyCash).toBe(res.dirtyCash + 4_000);
  });

  it('3. Tactical Strike Planner: Inside Job cuts fortress defense -35%, Abort-on-1st-KIA caps KIA at 1, and False Flag ignites AI-vs-AI war', () => {
    const base = makeWarDepthState(47003);
    const marco = base.syndicateWorld!.dons.marco;
    const otherDonId = Object.keys(base.syndicateWorld!.dons).find((id) => id !== 'marco')!;
    const site = marco.assets[0];

    const fortified: GameState = {
      ...base,
      cityId: site.cityId,
      syndicateWorld: {
        ...base.syndicateWorld!,
        dons: {
          ...base.syndicateWorld!.dons,
          marco: {
            ...marco,
            firepower: 600,
            assets: [{ ...site, tier: 3, garrison: 4, sealedDaysLeft: 0 }],
          },
        },
      },
    };

    const surgPrev = getPlannedStrikePreview(
      fortified,
      { targetRivalId: 'marco', strikeType: 'loot_burn', facilityId: site.id, scale: 'balanced', approach: 'surgical', roe: 'abort_first_kia' },
      'player'
    );
    const insidePrev = getPlannedStrikePreview(
      fortified,
      { targetRivalId: 'marco', strikeType: 'loot_burn', facilityId: site.id, scale: 'balanced', approach: 'inside_job', roe: 'standard' },
      'player'
    );
    expect(insidePrev.effectiveEnemyFp).toBeLessThan(surgPrev.effectiveEnemyFp);
    expect(insidePrev.winOddsPct).toBeGreaterThan(surgPrev.winOddsPct);
    expect(surgPrev.maxPlayerKia).toBeLessThanOrEqual(1);

    const reconned = runDonRecon(fortified, 'marco');
    let sparkedAiWar = false;
    for (let sd = 47100; sd < 47120; sd++) {
      const ff = executePlannedStrike(
        { ...reconned, prngState: sd },
        {
          targetRivalId: 'marco',
          strikeType: 'smash_grab',
          facilityId: site.id,
          scale: 'balanced',
          approach: 'false_flag',
          roe: 'standard',
          frameRivalId: otherDonId,
        },
        'player'
      );
      if (isAtWar(ff.warfare, 'marco', otherDonId, ff.day)) {
        sparkedAiWar = true;
        expect(isAtWar(ff.warfare, 'player', 'marco', ff.day)).toBe(false);
        break;
      }
    }
    expect(sparkedAiWar).toBe(true);
  });

  it('4. War Stance, Sit-Down Peace Treaty (Indemnity + Non-Aggression Pact) & WarDecisionModal UI render cleanly', () => {
    const base = makeWarDepthState(47004);
    const marco = base.syndicateWorld!.dons.marco;
    const warState: GameState = {
      ...base,
      syndicateWorld: {
        ...base.syndicateWorld!,
        dons: {
          ...base.syndicateWorld!.dons,
          marco: { ...marco, cash: 180_000, netWorth: 250_000, relation: -60 },
        },
      },
      warfare: {
        ...base.warfare!,
        activeWars: [
          {
            id: 'war-depth-1',
            actorA: 'player',
            actorB: 'marco',
            startedDay: 18,
            expiresDay: 33,
            aggressorId: 'marco',
            casualtiesA: 1,
            casualtiesB: 5,
            battlesWonA: 3,
            battlesWonB: 0,
            sitesBurnedA: 1,
            sitesBurnedB: 0,
            cashLootedA: 40_000,
            cashLootedB: 0,
            warScoreA: 65,
            stanceA: 'guerrilla',
            stanceB: 'total_war',
            exhaustionA: 15,
            exhaustionB: 72,
            recentEvents: [],
            lastStrikeDay: 24,
          },
        ],
      },
    };

    const switched = setWarStance(warState, 'war-depth-1', 'total_war', 'player');
    expect(switched.warfare!.activeWars[0].stanceA).toBe('total_war');

    const treatyPayload = {
      targetRivalId: 'marco',
      cashTransfer: 30_000,
      dailyIndemnity: 5_000,
      demandCouncilVote: true,
      nonAggressionDays: 15,
    };
    const tPrev = getPeaceTreatyPreview(switched, treatyPayload, 'player');
    expect(tPrev.eligible).toBe(true);
    expect(tPrev.willAccept).toBe(true);

    const afterTreaty = executePeaceTreaty(switched, treatyPayload, 'player');
    expect(afterTreaty.dirtyCash).toBe(switched.dirtyCash + 30_000);
    expect(afterTreaty.warfare!.activeWars.length).toBe(0);
    expect(hasActiveNonAggressionPact(afterTreaty.warfare, 'player', 'marco', afterTreaty.day)).toBe(true);
    expect((afterTreaty.warfare!.indemnities || []).length).toBe(1);

    const theaterHtml = renderToStaticMarkup(
      <WarTheaterPanel
        state={switched}
        lang="en"
        myActorId="player"
        mode="player"
        onSetWarStance={noop}
        onOpenPeaceTreaty={noop}
      />
    );
    expect(theaterHtml).toContain('data-war-exhaustion-bar="war-depth-1"');
    expect(theaterHtml).toContain('data-war-theater-sitdown="marco"');

    const councilHtml = renderToStaticMarkup(
      <CouncilTab
        state={switched}
        lang="en"
        myActorId="player"
        onLobby={noop}
        onDecree={noop}
        onRunDonRecon={noop}
        onPlantCartelMole={noop}
        onSendCustomUltimatum={noop}
        onExecutePlannedStrike={noop}
        onSetWarStance={noop}
        onExecutePeaceTreaty={noop}
      />
    );
    expect(councilHtml).toContain('data-don-intel-level="0"');
    expect(councilHtml).toContain('data-don-recon-btn="marco"');
    expect(councilHtml).toContain('data-don-mole-btn="marco"');
    expect(councilHtml).toContain('data-war-strike-planner="marco"');

    const ultModalHtml = renderToStaticMarkup(
      <WarDecisionModal open mode="ultimatum" targetRivalId="marco" state={base} lang="en" onClose={noop} onSendCustomUltimatum={noop} />
    );
    expect(ultModalHtml).toContain('data-war-decision-modal="ultimatum"');
    expect(ultModalHtml).toContain('data-ult-clause="turf"');

    const strikeModalHtml = renderToStaticMarkup(
      <WarDecisionModal open mode="strike" targetRivalId="marco" state={switched} lang="en" onClose={noop} onExecutePlannedStrike={noop} />
    );
    expect(strikeModalHtml).toContain('data-war-decision-modal="strike"');
    expect(strikeModalHtml).toContain('data-strike-approach="false_flag"');

    const treatyModalHtml = renderToStaticMarkup(
      <WarDecisionModal open mode="treaty" targetRivalId="marco" state={switched} lang="en" onClose={noop} onExecutePeaceTreaty={noop} />
    );
    expect(treatyModalHtml).toContain('data-war-decision-modal="treaty"');
    expect(treatyModalHtml).toContain('data-treaty-verdict="accept"');

    expect(LATEST_GAME_UPDATE.version).toBe('v6.10.1');
  });
});

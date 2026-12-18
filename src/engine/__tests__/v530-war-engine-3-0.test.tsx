import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CouncilTab } from '../../components/CouncilTab';
import { MafiaAmbushModal } from '../../components/MafiaAmbushModal';
import { WarDecisionModal } from '../../components/WarDecisionModal';
import { CODEX_PAGES } from '../../data/codex';
import { LATEST_GAME_UPDATE } from '../../data/updates';
import { normalizeGangState } from '../../data/upgrades';
import { createInitialState } from '../turnProcessor';
import { GameState } from '../types';
import {
  createMafiaAmbushEncounter,
  executePlannedStrike,
  forgeBloodAlliance,
  getPlannedStrikePreview,
  getWarExhaustionCombatMult,
  isAtWar,
  processWarDepthDailyTick,
  runDonRecon,
} from '../warfare';

const noop = () => {};

function makeWar3State(seed: number): GameState {
  const base = createInitialState('90d', seed, 'medium', 'domination');
  const norm = normalizeGangState(base.gang);
  const gang = normalizeGangState({
    ...norm,
    loyalty: 85,
    combatUnits: { soldiers: 8, sicarios: 6, militia: 4, specops: 2 },
    arsenal: {
      ...norm.arsenal,
      rifle_ak: { qty: 12, ammo: 120, condition: 100 },
      sniper_50: { qty: 2, ammo: 20, condition: 100 },
      rpg_7: { qty: 2, ammo: 10, condition: 100 },
    },
  });
  return {
    ...base,
    day: 25,
    dirtyCash: 2_500_000,
    cleanCash: 1_000_000,
    cargoLevel: 3,
    frontLevel: 3,
    gang,
  };
}

describe('v5.3.0 — War Engine 3.0: Decision-First Warfare, False Flag Assassinations, Exhaustion & Overwatch', () => {
  it('1. Unified Strike Planner applies .50 Cal (+18%), RPG-7 (+35%), Counter-Hit (+12%), Exhaustion (-10%/-22%) & Blood Ally Guard', () => {
    const base = makeWar3State(53001);
    const marco = base.syndicateWorld!.dons.marco;
    const site = marco.assets[0];

    const counterState: GameState = {
      ...base,
      cityId: marco.cityId,
      warfare: {
        ...base.warfare!,
        counterHitUntil: { marco: base.day + 4 },
      },
    };
    const hitPrev = getPlannedStrikePreview(
      counterState,
      { targetRivalId: 'marco', strikeType: 'field_assassination', scale: 'balanced', approach: 'surgical', roe: 'standard' },
      'player'
    );
    expect(hitPrev.eligible).toBe(true);
    expect(hitPrev.sniperBonusPct).toBe(18);
    expect(hitPrev.isCounterHit).toBe(true);
    expect(hitPrev.assassinationMode).toBe('direct');

    const burnPrev = getPlannedStrikePreview(
      { ...base, cityId: site.cityId },
      { targetRivalId: 'marco', strikeType: 'loot_burn', facilityId: site.id, scale: 'balanced', approach: 'shock_awe', roe: 'standard' },
      'player'
    );
    expect(burnPrev.rpgBonusPct).toBe(35);

    expect(getWarExhaustionCombatMult(30)).toBe(1.0);
    expect(getWarExhaustionCombatMult(60)).toBe(0.9);
    expect(getWarExhaustionCombatMult(85)).toBe(0.78);

    const exhaustedEnemy: GameState = {
      ...base,
      cityId: marco.cityId,
      warfare: {
        ...base.warfare!,
        activeWars: [
          {
            id: 'w-exh',
            actorA: 'player',
            actorB: 'marco',
            startedDay: 15,
            expiresDay: 40,
            aggressorId: 'player',
            casualtiesA: 0,
            casualtiesB: 4,
            warScoreA: 30,
            stanceA: 'guerrilla',
            stanceB: 'total_war',
            exhaustionA: 15,
            exhaustionB: 85,
          },
        ],
      },
    };
    const exhPrev = getPlannedStrikePreview(
      exhaustedEnemy,
      { targetRivalId: 'marco', strikeType: 'convoy', scale: 'balanced', approach: 'surgical', roe: 'standard' },
      'player'
    );
    expect(exhPrev.enemyExhaustionPenaltyPct).toBe(22);

    const friendlyMarco: GameState = {
      ...base,
      rivals: base.rivals.map((r) => (r.id === 'marco' ? { ...r, relation: 60 } : r)),
      syndicateWorld: {
        ...base.syndicateWorld!,
        dons: { ...base.syndicateWorld!.dons, marco: { ...marco, relation: 60 } },
      },
    };
    const allied = forgeBloodAlliance(friendlyMarco, 'marco', 'player');
    const allyStrikePrev = getPlannedStrikePreview(
      { ...allied, cityId: marco.cityId },
      { targetRivalId: 'marco', strikeType: 'field_assassination', scale: 'balanced', approach: 'surgical', roe: 'standard' },
      'player'
    );
    expect(allyStrikePrev.eligible).toBe(false);
    expect(allyStrikePrev.lockReasonEn).toContain('Blood Ally');
  });

  it('2. False Flag Assassination eliminates target, frames a 3rd Don to spark AI-vs-AI retaliation, & sets 5d cooldown with elastic spoils', () => {
    const base = makeWar3State(53002);
    const marco = base.syndicateWorld!.dons.marco;
    const otherDons = Object.keys(base.syndicateWorld!.dons).filter((id) => id !== 'marco');
    const framedId = otherDons[0];
    const richWeakMarco: GameState = runDonRecon(
      {
        ...base,
        cityId: marco.cityId,
        rivals: base.rivals.map((r) => (r.id === 'marco' ? { ...r, netWorth: 10_000_000 } : r)),
        syndicateWorld: {
          ...base.syndicateWorld!,
          dons: {
            ...base.syndicateWorld!.dons,
            marco: { ...marco, firepower: 50, cash: 4_000_000, netWorth: 10_000_000, assets: [] },
          },
        },
      },
      'marco'
    );

    let ffKilled = false;
    for (let sd = 53100; sd < 53130; sd++) {
      const res = executePlannedStrike(
        { ...richWeakMarco, prngState: sd },
        {
          targetRivalId: 'marco',
          strikeType: 'field_assassination',
          scale: 'all_in',
          approach: 'false_flag',
          roe: 'standard',
          frameRivalId: framedId,
        },
        'player'
      );
      if (!res.syndicateWorld!.dons.marco && !isAtWar(res.warfare, 'player', framedId, res.day)) {
        ffKilled = true;
        expect(res.dirtyCash).toBeGreaterThan(richWeakMarco.dirtyCash + 500_000);
        expect(res.warfare!.assassinationCooldownUntil).toBeGreaterThan(res.day);
        expect(res.warfare!.activeWars.some((w) => w.actorA === framedId || w.actorB === framedId)).toBe(true);
        break;
      }
    }
    expect(ffKilled).toBe(true);
  });

  it('3. Symmetric Elastic Blockade drains player & AI (zero $6K cap), Severe Exhaustion erodes Loyalty/FP, & Blood Ally Overwatch boosts Ambush Defense/Escape', () => {
    const base = makeWar3State(53003);
    const marco = base.syndicateWorld!.dons.marco;
    const otherId = Object.keys(base.syndicateWorld!.dons).find((id) => id !== 'marco')!;
    const otherDon = base.syndicateWorld!.dons[otherId];

    const blockadeWar: GameState = {
      ...base,
      dirtyCash: 4_000_000,
      syndicateWorld: {
        ...base.syndicateWorld!,
        dons: {
          ...base.syndicateWorld!.dons,
          marco: { ...marco, cash: 5_000_000, netWorth: 8_000_000, firepower: 220 },
        },
      },
      warfare: {
        ...base.warfare!,
        activeWars: [
          {
            id: 'w-blk',
            actorA: 'player',
            actorB: 'marco',
            startedDay: 10,
            expiresDay: 40,
            aggressorId: 'player',
            casualtiesA: 2,
            casualtiesB: 8,
            warScoreA: 40,
            stanceA: 'blockade',
            stanceB: 'blockade',
            exhaustionA: 82,
            exhaustionB: 82,
          },
        ],
      },
    };
    const ticked = processWarDepthDailyTick(blockadeWar, 'player');
    expect(blockadeWar.dirtyCash - ticked.dirtyCash).toBeGreaterThan(50_000);
    expect(5_000_000 - ticked.syndicateWorld!.dons.marco.cash).toBeGreaterThan(50_000);
    expect(ticked.gang.loyalty).toBe(blockadeWar.gang.loyalty - 3);
    expect(ticked.syndicateWorld!.dons.marco.firepower).toBe(216);
    expect(ticked.warfare!.pendingPeaceOffer?.offerCash).toBeGreaterThan(500_000);

    const allyStateBase: GameState = {
      ...base,
      cityId: otherDon.homeCityId,
      rivals: base.rivals.map((r) => (r.id === otherId ? { ...r, relation: 60 } : r)),
      syndicateWorld: {
        ...base.syndicateWorld!,
        dons: {
          ...base.syndicateWorld!.dons,
          [otherId]: { ...otherDon, relation: 60, cityId: otherDon.homeCityId },
        },
      },
    };
    const withAlly = forgeBloodAlliance(allyStateBase, otherId, 'player');
    const ambWithAlly = createMafiaAmbushEncounter({
      state: withAlly,
      attacker: withAlly.syndicateWorld!.dons.marco,
      kind: 'hit_squad',
      inHostileTurf: false,
      reasonAr: 'كمين',
      reasonEn: 'Ambush',
    });
    const ambNoAlly = createMafiaAmbushEncounter({
      state: allyStateBase,
      attacker: allyStateBase.syndicateWorld!.dons.marco,
      kind: 'hit_squad',
      inHostileTurf: false,
      reasonAr: 'كمين',
      reasonEn: 'Ambush',
    });
    expect(ambWithAlly.allySupportNameEn).toBe(otherDon.nameEn);
    expect(ambWithAlly.escapeChance).toBeGreaterThan(ambNoAlly.escapeChance);
  });

  it('4. UI & Docs: WarDecisionModal Modifiers Strip, MafiaAmbushModal Overwatch Badge, CouncilTab & Codex/Updates v5.3.0', () => {
    const base = makeWar3State(53004);
    const marco = base.syndicateWorld!.dons.marco;
    const modalHtml = renderToStaticMarkup(
      <WarDecisionModal
        open
        mode="strike"
        targetRivalId="marco"
        initialStrikeType="field_assassination"
        state={{ ...base, cityId: marco.cityId }}
        lang="en"
        onClose={noop}
        onExecutePlannedStrike={noop}
      />
    );
    expect(modalHtml).toContain('data-strike-modifiers-strip="true"');
    expect(modalHtml).toContain('.50 Cal Sniper (+18% FP)');

    const ambushHtml = renderToStaticMarkup(
      <MafiaAmbushModal
        state={{
          ...base,
          activeMafiaAmbush: {
            ...createMafiaAmbushEncounter({
              state: base,
              attacker: marco,
              kind: 'hit_squad',
              inHostileTurf: false,
              reasonAr: 'كمين',
              reasonEn: 'Ambush',
            }),
            allySupportNameAr: 'فيكتور',
            allySupportNameEn: 'Viktor',
            defenderStance: 'guerrilla',
          },
        }}
        lang="en"
        onChoice={noop}
      />
    );
    expect(ambushHtml).toContain('data-ambush-ally-support="true"');
    expect(ambushHtml).toContain('Guerrilla Stance');

    const councilHtml = renderToStaticMarkup(
      <CouncilTab
        state={{ ...base, cityId: marco.cityId }}
        lang="en"
        onLobby={noop}
        onDecree={noop}
        onExecutePlannedStrike={noop}
        onFieldAssassination={noop}
      />
    );
    expect(councilHtml).toContain('data-war-field-assassination="marco"');
    expect(LATEST_GAME_UPDATE.version).toBe('v5.3.2');
    const councilCodex = CODEX_PAGES.find((p) => p.id === 'council')!;
    expect((councilCodex.sections[0].bulletsEn ?? []).some((b) => b.includes('War Engine 3.0'))).toBe(true);
  });
});

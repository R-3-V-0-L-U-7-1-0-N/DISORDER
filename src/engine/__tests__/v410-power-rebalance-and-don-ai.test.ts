import { describe, expect, it } from 'vitest';
import { LATEST_GAME_UPDATE } from '../../data/updates';
import { normalizeGangState } from '../../data/upgrades';
import { createRaidEncounter, resolveRaidChoice, resolveTrialChoice } from '../combat';
import { initiateLegalCase } from '../combatCore';
import { castElectionVote, getEffectiveGodfatherDecreeCost, processRivalsAndCouncilTurn } from '../council';
import {
  computeDonTargetFirepower,
  evaluateAiGodfatherDecreeChoice,
  getDonAiProfile,
  pickStrategicMarketMove,
  selectCoalitionChampion,
} from '../donStrategyAI';
import { getEffectiveLobbyCost } from '../reputation';
import { processDailySyndicateWorldTick } from '../syndicates';
import { createInitialState } from '../turnProcessor';
import { GameState } from '../types';
import { getMoleDifficultyMult, recordMoleIntercept } from '../wanted';
import { getStrongholdStrikePreview } from '../warfare';

describe('v4.1.0 — Grand Mafia/Law Power Rebalance & Strategic Don Utility AI', () => {
  it('1. Law Late-Game Parity: Joint Federal Task Force scales FBI raids vs SpecOps armies & scales Trials/Moles by difficulty', () => {
    const baseEasy = createInitialState('90d', 41001, 'easy');
    const baseLeg = createInitialState('90d', 41001, 'legendary');

    const heavyArmy = normalizeGangState({
      ...normalizeGangState(baseLeg.gang),
      enforcerTier: 4,
      armoryLevel: 5,
      ammoDepotLevel: 5,
      combatUnits: { soldiers: 0, sicarios: 0, militia: 4, specops: 14 },
      arsenal: {
        ...normalizeGangState(baseLeg.gang).arsenal,
        rpg_7: { qty: 18, ammo: 180, condition: 100 },
      },
    });

    const lateEasy: GameState = {
      ...baseEasy,
      frontLevel: 5,
      cargoLevel: 5,
      dirtyCash: 25_000_000,
      heat: 92,
      gang: heavyArmy,
    };
    const lateLeg: GameState = {
      ...baseLeg,
      frontLevel: 5,
      cargoLevel: 5,
      dirtyCash: 25_000_000,
      heat: 92,
      gang: heavyArmy,
      wanted: { ...baseLeg.wanted!, identified: true, points: 1400 },
    };

    const raidEasy = createRaidEncounter(lateEasy, 'fbi', 'ar', 'en');
    const raidLeg = createRaidEncounter(lateLeg, 'fbi', 'ar', 'en');
    // Legendary Joint Federal Task Force dramatically exceeds old 2,751 FP ceiling against SpecOps+RPG armies
    expect(raidLeg.requiredFirepower).toBeGreaterThan(5_000);
    expect(raidLeg.requiredFirepower).toBeGreaterThan(raidEasy.requiredFirepower * 2);
    expect(raidLeg.bribeCost).toBeGreaterThan(raidEasy.bribeCost);

    // Trials scale cleanly across Easy -> Legendary
    const trialEasy = initiateLegalCase(lateEasy, 12345, 'fbi', 'ar', 'en').nextState.activeTrial!;
    const trialLeg = initiateLegalCase(lateLeg, 12345, 'fbi', 'ar', 'en').nextState.activeTrial!;
    expect(trialLeg.caseStrength).toBeGreaterThan(trialEasy.caseStrength);
    expect(trialLeg.acquittalChance).toBeLessThan(trialEasy.acquittalChance);
    expect(trialLeg.bailCost).toBeGreaterThan(60_000); // Dynamic rich bail breaks flat $60K ceiling
    expect(trialLeg.bailCost).toBeGreaterThan(trialEasy.bailCost);

    // Mole exposure scales strictly across difficulties
    expect(getMoleDifficultyMult('easy')).toBeLessThan(getMoleDifficultyMult('medium'));
    expect(getMoleDifficultyMult('hard')).toBeGreaterThan(getMoleDifficultyMult('medium'));
    expect(getMoleDifficultyMult('legendary')).toBeGreaterThan(getMoleDifficultyMult('hard'));

    const withMoleLeg: GameState = {
      ...baseLeg,
      wanted: {
        ...baseLeg.wanted!,
        compromisedOfficials: [
          {
            agency: 'fbi',
            untilDay: 30,
            strength: 0.45,
            recruitedDay: 1,
            exposure: 12,
            savesCount: 0,
            favorCooldownUntil: 1,
            lastReportDay: 0,
          },
        ],
      },
    };
    const afterIntercept = recordMoleIntercept(withMoleLeg, 'fbi', 'raid', 'ar', 'en');
    expect(afterIntercept.wanted!.compromisedOfficials[0].exposure).toBe(12 + 24);
  });

  it('2. Hard/Legendary Ghost Cap Breakthrough & Diplomatic Betrayal Memory on Federal Flip', () => {
    const leg = createInitialState('90d', 41002, 'legendary');
    const armedLeg: GameState = {
      ...leg,
      dirtyCash: 100_000,
      heat: 60,
      wanted: { ...leg.wanted!, identified: false, points: 220 },
      gang: normalizeGangState({
        ...normalizeGangState(leg.gang),
        combatUnits: { soldiers: 6, sicarios: 0, militia: 0, specops: 0 },
        arsenal: {
          ...normalizeGangState(leg.gang).arsenal,
          pistol_9mm: { qty: 6, ammo: 60, condition: 100 },
        },
      }),
    };
    const policeRaid = { ...createRaidEncounter(armedLeg, 'police', 'ar', 'en'), firefightChance: 100 };
    const won = resolveRaidChoice({ ...armedLeg, activeRaid: policeRaid }, 'firefight').nextState;
    expect(won.wanted?.identified).toBe(true);

    // Flipping on a Don sets betrayedByPlayer & raises future lobby costs sharply
    const trialLeg = initiateLegalCase(armedLeg, 777, 'fbi', 'ar', 'en').nextState;
    const marcoId = trialLeg.rivals[0].id;
    const costBefore = getEffectiveLobbyCost(trialLeg.rivals[0].netWorth, trialLeg, 'player');
    const flipped = resolveTrialChoice(trialLeg, 'flip', marcoId, 'player', true).nextState;
    const marcoAfter = flipped.rivals.find((r) => r.id === marcoId)!;
    expect(marcoAfter.betrayedByPlayer).toBe(true);
    const costAfter = getEffectiveLobbyCost(trialLeg.rivals[0].netWorth, flipped, 'player', {
      betrayedByPlayer: marcoAfter.betrayedByPlayer,
      relation: marcoAfter.relation,
    });
    expect(costAfter).toBeGreaterThan(costBefore * 2);
  });

  it('3. Strategic Don Utility AI: Targeted Sniping, Elastic Arms Race, Multi-Site Expansion & Coalition Elections', () => {
    expect(getDonAiProfile('legendary').tier).toBe('ruthless');
    expect(getDonAiProfile('hard').tier).toBe('tactical');
    expect(getDonAiProfile('medium').tier).toBe('competitive');
    expect(getDonAiProfile('easy').tier).toBe('reactive');

    // Elastic Catch-Up keeps Legendary Dons competitive against heavily armed players
    const easyTarget = computeDonTargetFirepower(1_000_000, 12_000, 60, 'easy', 'enforcer');
    const legTarget = computeDonTargetFirepower(1_000_000, 12_000, 60, 'legendary', 'enforcer');
    expect(legTarget).toBeGreaterThan(easyTarget * 2);

    // Targeted Snipe triggers against hostile player's top cargo in player's city
    const leg = createInitialState('90d', 41003, 'legendary', 'domination');
    const hostileRival = { ...leg.rivals[0], relation: -60, netWorth: 500_000 };
    const loadedState: GameState = {
      ...leg,
      cityId: 'bronx',
      inventory: { cocaine: { qty: 40, avgCost: 1200, purity: 1 } },
    };
    const move = pickStrategicMarketMove({
      rival: hostileRival,
      state: loadedState,
      rivalNw: 500_000,
      r1: 0.2,
      r2: 0.1,
      r3: 0.5,
      saturation: {},
      thirst: {},
    });
    expect(move.isTargetedSnipe).toBe(true);
    expect(move.cityId).toBe('bronx');
    expect(move.commodityId).toBe('cocaine');
    expect(move.isDumping).toBe(true);

    // Organic Don Multi-Facility Expansion after Day 14 when wealthy
    const richDonState: GameState = {
      ...leg,
      day: 30,
      rivals: leg.rivals.map((r, i) => (i === 0 ? { ...r, netWorth: 600_000, relation: -45 } : r)),
      syndicateWorld: {
        ...leg.syndicateWorld!,
        dons: {
          ...leg.syndicateWorld!.dons,
          [leg.rivals[0].id]: {
            ...leg.syndicateWorld!.dons[leg.rivals[0].id],
            netWorth: 600_000,
            cash: 400_000,
            relation: -45,
          },
        },
      },
    };
    const synTick = processDailySyndicateWorldTick(richDonState, 'player');
    const expandedDon = synTick.nextWorld.dons[leg.rivals[0].id];
    expect(expandedDon.assets.length).toBeGreaterThanOrEqual(2);
    expect(expandedDon.aiStrategyTag).toBeDefined();

    // Multi-Decree AI Godfather picks Pax Mafiosa when outgunned at war, FBI tipoff when player is hot
    const paxChoice = evaluateAiGodfatherDecreeChoice({
      state: loadedState,
      gfRival: hostileRival,
      gfActor: { ...leg.syndicateWorld!.dons[leg.rivals[0].id], firepower: 400 },
      playerFp: 2000,
      playerUnderworldScore: 0,
      isDomination: true,
      isAtWarWithGf: true,
      playerAlreadySanctioned: false,
      paxAlreadyActive: false,
    });
    expect(paxChoice.kind).toBe('pax_mafiosa');

    const tipChoice = evaluateAiGodfatherDecreeChoice({
      state: { ...loadedState, heat: 65 },
      gfRival: { ...hostileRival, relation: -75 },
      gfActor: { ...leg.syndicateWorld!.dons[leg.rivals[0].id], firepower: 2000 },
      playerFp: 1000,
      playerUnderworldScore: 0,
      isDomination: false,
      isAtWarWithGf: false,
      playerAlreadySanctioned: false,
      paxAlreadyActive: false,
    });
    expect(tipChoice.kind).toBe('fbi_tipoff_player');

    // Coalition Champion unites hostile votes in Elections
    const champ = selectCoalitionChampion([
      { id: 'player', isHuman: true, score: 200 },
      { id: 'd1', isHuman: false, score: 80 },
      { id: 'd2', isHuman: false, score: 140 },
    ]);
    expect(champ).toBe('d2');

    const elecState: GameState = {
      ...leg,
      day: 30,
      rivals: leg.rivals.map((r) => ({ ...r, relation: -60, bribedForElection: false })),
      council: { ...leg.council, electionPending: true },
    };
    const afterVote = castElectionVote(elecState, 'player');
    expect(afterVote.council.electionPending).toBe(false);
    expect(afterVote.council.godfatherId).not.toBe('player');
  });

  it('4. Dynamic Godfather Decree Costs, Stronghold Proportional Fail Risk & v4.1.0 Release Metadata', () => {
    const medSmall = createInitialState('90d', 41004, 'medium');
    expect(getEffectiveGodfatherDecreeCost(medSmall, 'bribe_precinct')).toBe(8_000);
    expect(getEffectiveGodfatherDecreeCost(medSmall, 'fbi_tipoff')).toBe(10_000);

    const legRich: GameState = {
      ...createInitialState('90d', 41004, 'legendary', 'domination'),
      dirtyCash: 10_000_000,
      gang: normalizeGangState({
        ...normalizeGangState(medSmall.gang),
        combatUnits: { soldiers: 12, sicarios: 0, militia: 0, specops: 0 },
      }),
    };
    expect(getEffectiveGodfatherDecreeCost(legRich, 'bribe_precinct')).toBeGreaterThan(80_000);

    const prev = getStrongholdStrikePreview(legRich, legRich.rivals[0].id)!;
    expect(prev.failLossMax).toBeGreaterThan(2);

    // Deterministic council turn still returns wpDelta & sanctionPlayerUntilDay cleanly
    const turnA = processRivalsAndCouncilTurn(legRich, 'player');
    const turnB = processRivalsAndCouncilTurn(legRich, 'player');
    expect(turnA).toEqual(turnB);
    expect(Number.isFinite(turnA.wpDelta)).toBe(true);

    expect(LATEST_GAME_UPDATE.version).toBe('v6.10.0');
  });
});

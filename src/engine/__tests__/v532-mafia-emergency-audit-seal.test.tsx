import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CouncilTab } from '../../components/CouncilTab';
import { ElectionModal } from '../../components/ElectionModal';
import { LATEST_GAME_UPDATE } from '../../data/updates';
import { normalizeGangState } from '../../data/upgrades';
import { hydrateSavedState } from '../../utils/saveManager';
import { computeOperationalAlerts } from '../alerts';
import {
  castElectionVote,
  getEffectiveGodfatherDecreeCost,
  getEstimatedMarketTaxDailyTribute,
  getInciteCoupCost,
  issueExpandedCouncilDecree,
  issueGodfatherDecree,
  lobbyRival,
} from '../council';
import { sabotageRivalSupply } from '../economy';
import { isRivalAutoSupportingPlayer } from '../rivalSync';
import { createInitialState } from '../turnProcessor';
import { GameState } from '../types';
import { executeFamilyGift, getFamilyExtortPayout } from '../underworld';
import {
  createMafiaAmbushEncounter,
  executeAnonymousPoliceLeak,
  forgeBloodAlliance,
  getConvoyInterceptPreview,
  getCustomUltimatumPreview,
  getSendUltimatumPreview,
  orderVassalProxyStrike,
  raidRivalFacility,
} from '../warfare';

const noop = () => {};

function makeMafiaSealState(seed: number): GameState {
  const base = createInitialState('90d', seed, 'medium', 'domination');
  const norm = normalizeGangState(base.gang);
  const gang = normalizeGangState({
    ...norm,
    combatUnits: { soldiers: 8, sicarios: 6, militia: 4, specops: 2 },
    arsenal: { ...norm.arsenal, rifle_ak: { qty: 12, ammo: 120, condition: 100 } },
  });
  return {
    ...base,
    day: 25,
    dirtyCash: 3_000_000,
    cleanCash: 1_000_000,
    frontLevel: 3,
    cargoLevel: 3,
    bank: { ...base.bank, checking: 2_000_000 },
    gang,
  };
}

describe('v5.3.2 — Mafia & Warfare Emergency Integrity Seal (All 12 Audit Fixes)', () => {
  it('1. Zero Split-Brain Desync: Family Gift, Sabotage, Lobby & Decrees atomically sync state.rivals <-> syndicateWorld.dons', () => {
    const base = makeMafiaSealState(53201);
    const marcoId = 'marco';

    const gifted = executeFamilyGift(base, marcoId);
    const rGift = gifted.rivals.find((r) => r.id === marcoId)!;
    expect(gifted.syndicateWorld!.dons[marcoId].relation).toBe(rGift.relation);

    const sab = sabotageRivalSupply(base, marcoId, 'player');
    const rSab = sab.rivals.find((r) => r.id === marcoId)!;
    expect(rSab.disruptedDaysLeft).toBeGreaterThan(0);
    expect(sab.syndicateWorld!.dons[marcoId].disruptedDaysLeft).toBe(rSab.disruptedDaysLeft);
    expect(sab.syndicateWorld!.dons[marcoId].relation).toBe(rSab.relation);

    const checkingOnly: GameState = { ...base, dirtyCash: 0, cleanCash: 0, bank: { ...base.bank, checking: 1_500_000 } };
    const lobbied = lobbyRival(checkingOnly, marcoId, 'player');
    expect(lobbied.rivals.find((r) => r.id === marcoId)!.bribedForElection).toBe(true);
    expect(lobbied.syndicateWorld!.dons[marcoId].bribedForElection).toBe(true);
    expect(lobbied.bank.checking).toBeLessThan(1_500_000);
  });

  it('2. Single-Source-of-Truth Election Votes: Blood Allies & Vassal Dons auto-support player; betrayed Dons do NOT', () => {
    const base = makeMafiaSealState(53202);
    const [d0, d1, d2] = base.rivals.map((r) => r.id);

    const preAlly: GameState = {
      ...base,
      rivals: base.rivals.map((r) =>
        r.id === d0
          ? { ...r, relation: 60 }
          : r.id === d1
          ? { ...r, relation: 20 }
          : r.id === d2
          ? { ...r, relation: 70, betrayedByPlayer: true }
          : { ...r, relation: -40 }
      ),
      syndicateWorld: {
        ...base.syndicateWorld!,
        dons: {
          ...base.syndicateWorld!.dons,
          [d0]: { ...base.syndicateWorld!.dons[d0], relation: 60 },
          [d1]: { ...base.syndicateWorld!.dons[d1], relation: 20, sponsorId: 'player' },
          [d2]: { ...base.syndicateWorld!.dons[d2], relation: 70, betrayedByPlayer: true },
        },
      },
    };
    const allied = forgeBloodAlliance(preAlly, d0, 'player');
    const electionState: GameState = {
      ...allied,
      rivals: allied.rivals.map((r) => (r.id === d0 ? { ...r, relation: 30 } : r)),
      council: { ...allied.council, electionPending: true },
    };

    expect(isRivalAutoSupportingPlayer(electionState, electionState.rivals.find((r) => r.id === d0)!)).toBe(true);
    expect(isRivalAutoSupportingPlayer(electionState, electionState.rivals.find((r) => r.id === d1)!)).toBe(true);
    expect(isRivalAutoSupportingPlayer(electionState, electionState.rivals.find((r) => r.id === d2)!)).toBe(false);

    const emHtml = renderToStaticMarkup(
      <ElectionModal state={electionState} lang="en" onVote={noop} />
    );
    expect(emHtml).toContain('Your secured votes: 3.');

    const afterVote = castElectionVote(electionState, 'player');
    expect(afterVote.council.electionPending).toBe(false);
  });

  it('3. Universal Blood Ally Protection blocks ALL hostile operations against an active Blood Ally', () => {
    const base = makeMafiaSealState(53203);
    const marco = base.syndicateWorld!.dons.marco;
    const site = marco.assets[0];
    const ready: GameState = {
      ...base,
      cityId: site.cityId,
      council: { ...base.council, godfatherId: 'player', decreeCooldownUntil: 1 },
      rivals: base.rivals.map((r) => (r.id === 'marco' ? { ...r, relation: 65 } : r)),
      syndicateWorld: {
        ...base.syndicateWorld!,
        dons: { ...base.syndicateWorld!.dons, marco: { ...marco, relation: 65 } },
      },
    };
    const allied = forgeBloodAlliance(ready, 'marco', 'player');

    expect(raidRivalFacility(allied, 'marco', site.id, 'smash_grab', 'player')).toBe(allied);
    expect(getSendUltimatumPreview(allied, 'marco', 'player').eligible).toBe(false);
    expect(getCustomUltimatumPreview(allied, { targetRivalId: 'marco', demandCash: 10_000, demandTurfShare: false, demandCouncilVote: false, demandIndemnity: false }, 'player').eligible).toBe(false);
    expect(getConvoyInterceptPreview(allied, 'marco', 'player').eligible).toBe(false);
    expect(executeAnonymousPoliceLeak(allied, 'marco', 'player')).toBe(allied);
    expect(sabotageRivalSupply(allied, 'marco', 'player')).toBe(allied);
    expect(issueGodfatherDecree(allied, 'fbi_tipoff', 'marco', 'player')).toBe(allied);
    expect(issueExpandedCouncilDecree(allied, 'council_sanction', { targetRivalId: 'marco' }, 'player')).toBe(allied);

    const crewId = Object.keys(allied.syndicateWorld!.risingCrews)[0];
    const withVassal: GameState = {
      ...allied,
      syndicateWorld: {
        ...allied.syndicateWorld!,
        risingCrews: {
          ...allied.syndicateWorld!.risingCrews,
          [crewId]: { ...allied.syndicateWorld!.risingCrews[crewId], sponsorId: 'player' },
        },
      },
    };
    expect(orderVassalProxyStrike(withVassal, crewId, 'marco', 'player')).toBe(withVassal);
  });

  it('4. Save Hydration preserves Ambush Telemetry, Elastic Extort/FBI Tip-Off/Market Tax/Coup Alerts stay 100% synced', () => {
    const base = makeMafiaSealState(53204);
    const marco = base.syndicateWorld!.dons.marco;

    const enc = {
      ...createMafiaAmbushEncounter({
        state: base,
        attacker: marco,
        kind: 'hit_squad',
        inHostileTurf: false,
        reasonAr: 'كمين',
        reasonEn: 'Ambush',
      }),
      aiApproach: 'shock_awe' as const,
      moleCountered: true,
      allySupportNameAr: 'فيكتور',
      allySupportNameEn: 'Viktor',
      attackerStance: 'total_war' as const,
      defenderStance: 'guerrilla' as const,
      attackerExhaustionPenaltyPct: 22,
      defenderExhaustionPenaltyPct: 10,
    };
    const hydrated = hydrateSavedState({ ...base, activeMafiaAmbush: enc });
    expect(hydrated.activeMafiaAmbush?.aiApproach).toBe('shock_awe');
    expect(hydrated.activeMafiaAmbush?.moleCountered).toBe(true);
    expect(hydrated.activeMafiaAmbush?.allySupportNameEn).toBe('Viktor');
    expect(hydrated.activeMafiaAmbush?.defenderStance).toBe('guerrilla');
    expect(hydrated.activeMafiaAmbush?.attackerExhaustionPenaltyPct).toBe(22);

    expect(getFamilyExtortPayout(10_000_000)).toBeGreaterThan(300_000);

    const megaState: GameState = {
      ...base,
      dirtyCash: 200_000,
      cleanCash: 0,
      bank: { ...base.bank, checking: 0 },
      council: { ...base.council, godfatherId: 'marco', godfatherNameAr: marco.nameAr, godfatherNameEn: marco.nameEn, legitimacy: 30 },
      rivals: base.rivals.map((r) => (r.id === 'marco' ? { ...r, netWorth: 10_000_000 } : r)),
    };
    const coupCost = getInciteCoupCost(megaState);
    expect(coupCost).toBeGreaterThan(200_000);
    const alerts = computeOperationalAlerts(megaState, 'player');
    const coupAlert = alerts.find((a) => a.id === 'ai_godfather_coup_window');
    expect(coupAlert?.detailEn).toContain(coupCost.toLocaleString('en-US'));

    const gfState: GameState = { ...megaState, council: { ...megaState.council, godfatherId: 'player' } };
    const fbiPrice = getEffectiveGodfatherDecreeCost(gfState, 'fbi_tipoff', 'player', 'marco');
    const estTax = getEstimatedMarketTaxDailyTribute(gfState);
    const ctHtml = renderToStaticMarkup(
      <CouncilTab state={gfState} lang="en" onLobby={noop} onDecree={noop} />
    );
    expect(ctHtml).toContain(`FBI Tip-Off Strike ($${fbiPrice.toLocaleString('en-US')})`);
    expect(ctHtml).toContain(`~$${estTax.toLocaleString('en-US')}/d`);
    expect(LATEST_GAME_UPDATE.version).toBe('v6.10.1');
  });
});

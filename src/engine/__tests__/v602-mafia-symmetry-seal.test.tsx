import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ElectionModal } from '../../components/ElectionModal';
import { ShadowPlotsPanel } from '../../components/mafia/ShadowPlotsPanel';
import { normalizeGangState } from '../../data/upgrades';
import { hydrateSavedState } from '../../utils/saveManager';
import { createInitialState } from '../turnProcessor';
import { GameState } from '../types';
import { executeFamilyExtort, getFamilyExtortPreview } from '../underworld';
import {
  getDefensiveOverwatchBonus,
  getTradePactModifiers,
  hasActiveBloodVendetta,
} from '../treatyQueries';
import {
  breakDiplomaticTreaty,
  executeSecretPlot,
  getDonIntelProfile,
  getOathbreakerPenalties,
  getPerceivedActorProfile,
  initiateSecretPlot,
  normalizeWarfareState,
  processPlotsDailyTick,
  signDiplomaticTreaty,
} from '../warfare';

const noop = () => {};

describe('v6.0.2 — Mafia 4.1 Grand Symmetry, Fog of War, Coercion 2.0 & Bug Seals', () => {
  it('1. Symmetric Fog of War hides Don wealth from Player & Player Offshore/hidden cash from AI', () => {
    const base = createInitialState('90d', 60201, 'medium', 'domination');
    const hiddenWealth: GameState = {
      ...base,
      frontLevel: 0,
      dirtyCash: 10_000_000,
      bank: { ...base.bank, offshoreUnlocked: true, offshore: 50_000_000 },
      rivals: base.rivals.map((r) => (r.id === 'marco' ? { ...r, relation: 35, netWorth: 900_000 } : r)),
    };

    const friendlyIntel = getDonIntelProfile(hiddenWealth, 'marco', 'player');
    expect(friendlyIntel.level).toBe(1);
    expect(friendlyIntel.exactCashVisible).toBe(false);
    expect(friendlyIntel.cashDisplay).not.toContain('900,000');

    const aiViewOfPlayer = getPerceivedActorProfile(hiddenWealth, 'marco', 'player');
    expect(aiViewOfPlayer.level).toBeLessThan(3);
    expect(aiViewOfPlayer.perceivedNetWorth).toBeLessThan(500_000);

    const electionHtml = renderToStaticMarkup(
      <ElectionModal
        state={{ ...hiddenWealth, council: { ...hiddenWealth.council, electionPending: true } }}
        lang="en"
        onVote={noop}
      />
    );
    expect(electionHtml).not.toContain('900,000');
  });

  it('2. Non-guaranteed relative Extort yields full_fold, partial_pay, or violent backfire', () => {
    const base = createInitialState('90d', 60202, 'medium', 'domination');
    const weakPlayer: GameState = {
      ...base,
      day: 12,
      gang: normalizeGangState({
        ...base.gang,
        combatUnits: { soldiers: 2, sicarios: 0, militia: 0, specops: 0 },
      }),
      rivals: base.rivals.map((r) => (r.id === 'marco' ? { ...r, netWorth: 400_000 } : r)),
    };
    const prevLight = getFamilyExtortPreview(weakPlayer, 'marco', 'light');
    const prevHumil = getFamilyExtortPreview(weakPlayer, 'marco', 'humiliate');
    expect(prevLight.fullFoldOddsPct).toBeGreaterThan(prevHumil.fullFoldOddsPct);
    expect(prevHumil.requestedCash).toBeGreaterThan(prevLight.requestedCash);

    const outcomes = new Set<number>();
    for (let seed = 1; seed <= 40; seed++) {
      const res = executeFamilyExtort({ ...weakPlayer, prngState: seed * 997 }, 'marco', 'player', 'humiliate');
      outcomes.add(res.dirtyCash - weakPlayer.dirtyCash);
    }
    expect(outcomes.has(0)).toBe(true);
    expect(outcomes.size).toBeGreaterThanOrEqual(2);
  });

  it('3. Ignored Vassal Mutiny breaks vassalage & turns hostile; subvert_vassal & council_coup guard work', () => {
    const base = createInitialState('90d', 60203, 'medium', 'domination');
    const crewId = Object.keys(base.syndicateWorld!.risingCrews)[0];
    const withMutiny: GameState = {
      ...base,
      day: 20,
      dirtyCash: 300_000,
      syndicateWorld: {
        ...base.syndicateWorld!,
        risingCrews: {
          ...base.syndicateWorld!.risingCrews,
          [crewId]: {
            ...base.syndicateWorld!.risingCrews[crewId],
            sponsorId: 'player',
            sponsorLoyalty: 15,
            tributeRate: 0.12,
          },
        },
      },
      warfare: {
        ...normalizeWarfareState(base.warfare),
        pendingVassalMutiny: {
          vassalId: crewId,
          vassalNameAr: 'تابع',
          vassalNameEn: 'Rebel',
          issuedDay: 15,
          buyoutCost: 15_000,
        },
      },
    };
    const expired = processPlotsDailyTick(withMutiny, 'player');
    expect(expired.warfare?.pendingVassalMutiny).toBeNull();
    expect(expired.syndicateWorld!.risingCrews[crewId].sponsorId).toBeUndefined();
    expect(expired.syndicateWorld!.risingCrews[crewId].tributeRate).toBe(0);

    const coupState: GameState = {
      ...withMutiny,
      council: { ...withMutiny.council, godfatherId: 'viktor' },
      warfare: {
        ...normalizeWarfareState(withMutiny.warfare),
        activePlots: [
          {
            id: 'coup-stale',
            kind: 'council_coup',
            initiatorId: 'player',
            targetId: 'marco',
            startedDay: 18,
            readyDay: 20,
            secrecyPct: 75,
            fundedAmount: 40_000,
          },
        ],
      },
    };
    const aborted = executeSecretPlot(coupState, 'coup-stale', 'player');
    expect(aborted.dirtyCash).toBe(coupState.dirtyCash + 20_000);
    expect(aborted.council.electionPending).toBe(false);

    const plotHtml = renderToStaticMarkup(
      <ShadowPlotsPanel
        state={withMutiny}
        lang="en"
        myActorId="player"
        onInitiatePlot={noop}
      />
    );
    expect(plotHtml).toContain('data-plot-kind-btn="subvert_vassal"');
    const subverted = initiateSecretPlot(withMutiny, { kind: 'subvert_vassal', targetDonId: 'marco' }, 'player');
    expect(subverted.warfare!.activePlots!.some((p) => p.kind === 'subvert_vassal')).toBe(true);
  });

  it('4. Symmetric Oathbreaker per actor, Defensive Overwatch, Trade Pact SSoT, Blood Vendetta & persistence', () => {
    const base = createInitialState('90d', 60204, 'medium', 'domination');
    const allyReady: GameState = {
      ...base,
      day: 15,
      dirtyCash: 400_000,
      rivals: base.rivals.map((r) => (r.id === 'marco' ? { ...r, relation: 60 } : r)),
      syndicateWorld: {
        ...base.syndicateWorld!,
        dons: {
          ...base.syndicateWorld!.dons,
          marco: { ...base.syndicateWorld!.dons.marco, relation: 60 },
        },
      },
    };
    const signed = signDiplomaticTreaty(allyReady, 'marco', 'defensive', 'player');
    const marcoCity = signed.syndicateWorld!.dons.marco.homeCityId;
    expect(getDefensiveOverwatchBonus(signed, marcoCity, 'player')).toBe(0.15);
    expect(getTradePactModifiers(signed, marcoCity, undefined, 'player').customsRiskMult).toBe(0.85);

    const brokenByMarco = breakDiplomaticTreaty(signed, 'player', 'marco');
    expect(getOathbreakerPenalties(brokenByMarco.warfare, brokenByMarco.day, 'marco').isActive).toBe(true);
    expect(getOathbreakerPenalties(brokenByMarco.warfare, brokenByMarco.day, 'player').isActive).toBe(false);

    const withVendetta: GameState = {
      ...brokenByMarco,
      warfare: {
        ...normalizeWarfareState(brokenByMarco.warfare),
        bloodVendettas: [
          { actorA: 'player', actorB: 'marco', expiresDay: 40, reasonAr: 'ثأر', reasonEn: 'Vendetta' },
        ],
      },
    };
    expect(hasActiveBloodVendetta(withVendetta.warfare, 'player', 'marco', 20)).toBe(true);

    const hydrated = hydrateSavedState(JSON.parse(JSON.stringify(withVendetta)));
    expect(hydrated.warfare?.oathbreakerByActor?.marco).toBeGreaterThan(15);
  });
});

import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CouncilTab } from '../../components/CouncilTab';
import { CODEX_PAGES } from '../../data/codex';
import { GAME_UPDATES, LATEST_GAME_UPDATE } from '../../data/updates';
import { TUTORIAL_CHAPTER_MAP } from '../../tutorial/curriculum';
import { INCITE_COUP_CONFIG, inciteCommissionCoup, processRivalsAndCouncilTurn } from '../council';
import { processDailyMonopolyTick } from '../monopoly';
import { processDailySyndicateWorldTick } from '../syndicates';
import { createInitialState } from '../turnProcessor';
import { GameState } from '../types';
import {
  SYMMETRIC_POLITICS_CONFIG,
  executeAnonymousPoliceLeak,
  hasValidCasusBelli,
  isAtWar,
  proposeJointWarPact,
} from '../warfare';

const noop = () => {};

describe('v4.8.0 — Grand Symmetry Seal: Political, Economic, Industrial & Law Enforcement Parity', () => {
  it('1. AI Godfather Coup Symmetry: AI Godfather loses legitimacy & faces Emergency Snap Election, and player can Incite Coup ($15K)', () => {
    const base = createInitialState('90d', 48001, 'hard', 'domination');
    const aiGfState: GameState = {
      ...base,
      day: 25,
      dirtyCash: 80_000,
      council: {
        ...base.council,
        godfatherId: 'carlo',
        godfatherNameAr: 'كارلو',
        godfatherNameEn: 'Carlo',
        legitimacy: 36,
        electionPending: false,
      },
    };

    // Incite Commission Coup drops AI Godfather legitimacy 36 -> 18 (<= 20% threshold) -> triggers Snap Election!
    const afterCoup = inciteCommissionCoup(aiGfState, 'player');
    expect(afterCoup.dirtyCash).toBe(aiGfState.dirtyCash - INCITE_COUP_CONFIG.cost);
    expect(afterCoup.council.electionPending).toBe(true);

    // Passive AI Godfather Coup check in processRivalsAndCouncilTurn when legitimacy <= 20%
    const collapsedAiGf: GameState = {
      ...aiGfState,
      council: { ...aiGfState.council, legitimacy: 18 },
    };
    const turn = processRivalsAndCouncilTurn(collapsedAiGf, 'player');
    expect(turn.nextCouncil.electionPending).toBe(true);
    expect(turn.logs.some((l) => l.en.includes('COMMISSION COUP vs AI GODFATHER'))).toBe(true);
  });

  it('2. Symmetric Shadow Warfare (Anonymous Police Leak) & Coalition Warfare (Joint War Pact)', () => {
    const base = createInitialState('90d', 48002, 'medium', 'domination');
    const funded: GameState = {
      ...base,
      day: 20,
      dirtyCash: 100_000,
      rivals: base.rivals.map((r) => (r.id === 'viktor' ? { ...r, relation: 40 } : r)),
      syndicateWorld: {
        ...base.syndicateWorld!,
        dons: {
          ...base.syndicateWorld!.dons,
          viktor: { ...base.syndicateWorld!.dons.viktor, relation: 40 },
        },
      },
    };

    // Anonymous Police Leak raises Don's real Heat (+25%) & WP (+120), penalizes player standing, & grants Don Casus Belli
    const leaked = executeAnonymousPoliceLeak(funded, 'marco', 'player');
    expect(leaked.dirtyCash).toBe(funded.dirtyCash - SYMMETRIC_POLITICS_CONFIG.policeLeakCost);
    expect(leaked.syndicateWorld!.dons.marco.heat).toBeGreaterThanOrEqual(25);
    expect(leaked.syndicateWorld!.dons.marco.wantedPoints).toBeGreaterThanOrEqual(120);
    expect(hasValidCasusBelli(leaked.warfare, 'marco', 'player', leaked.day)).toBe(true);

    // Joint War Pact brings friendly Don Viktor into an open war front against Marco!
    const pacted = proposeJointWarPact(leaked, 'viktor', 'marco', 'player');
    expect(pacted.dirtyCash).toBe(leaked.dirtyCash - SYMMETRIC_POLITICS_CONFIG.jointWarPactCost);
    expect(isAtWar(pacted.warfare, 'viktor', 'marco', pacted.day)).toBe(true);
  });

  it('3. Real AI Industrial CapEx, Don Heat/FBI Raids & Paid Monopoly Counter-Dumping', () => {
    const base = createInitialState('90d', 48003, 'legendary', 'domination');
    const marco = base.syndicateWorld!.dons.marco;

    // A) AI Don pays REAL cash CapEx when building facility #2 (cash actually decreases!)
    const richDonState: GameState = {
      ...base,
      day: 30,
      rivals: base.rivals.map((r) => (r.id === 'marco' ? { ...r, netWorth: 600_000 } : r)),
      syndicateWorld: {
        ...base.syndicateWorld!,
        dons: {
          ...base.syndicateWorld!.dons,
          marco: { ...marco, cash: 400_000, netWorth: 600_000, heat: 0, wantedPoints: 0 },
        },
      },
    };
    const expandedTick = processDailySyndicateWorldTick(richDonState, 'player');
    const expMarco = expandedTick.nextWorld.dons.marco;
    expect(expMarco.assets.length).toBeGreaterThanOrEqual(2);
    expect(expMarco.cash).toBeLessThan(390_000); // Paid real CapEx!

    // B) Hot AI Don (heat >= 85%) suffers genuine Federal Raid seizing cash & sealing site!
    const hotDonState: GameState = {
      ...base,
      day: 30,
      rivals: base.rivals.map((r) => (r.id === 'marco' ? { ...r, netWorth: 250_000 } : r)),
      syndicateWorld: {
        ...base.syndicateWorld!,
        dons: {
          ...base.syndicateWorld!.dons,
          marco: { ...marco, cash: 160_000, netWorth: 250_000, heat: 90, wantedPoints: 0, disruptedDaysLeft: 0 },
        },
      },
    };
    let raided = false;
    for (let sd = 1; sd <= 40; sd++) {
      const t = processDailySyndicateWorldTick({ ...hotDonState, prngState: sd }, 'player');
      if ((t.nextWorld.dons.marco.wantedPoints ?? 0) >= 120) {
        raided = true;
        expect(t.nextWorld.dons.marco.cash).toBeLessThan(160_000);
        expect(t.nextWorld.dons.marco.assets.some((a) => a.sealedDaysLeft > 0)).toBe(true);
        break;
      }
    }
    expect(raided).toBe(true);

    // C) Monopoly Counter-Dumping charges $3,500 subsidy & refuses broke Dons (< $8K NW)
    const squeezeState: GameState = {
      ...base,
      cityCartelPolicies: { local_docks: 'squeeze' },
      rivals: base.rivals.map((r) => (r.id === 'marco' ? { ...r, relation: -60, netWorth: 40_000 } : r)),
      marketControl: {
        local_docks: {
          captagon: { shares: { player: 85, marco: 15 }, controllerId: 'player' },
        },
      },
    };
    const monTick = processDailyMonopolyTick(squeezeState, 'player');
    expect(monTick.counterDumpCosts.marco).toBe(3_500);

    const brokeDonSqueeze: GameState = {
      ...squeezeState,
      rivals: squeezeState.rivals.map((r) => (r.id === 'marco' ? { ...r, netWorth: 3_000 } : r)),
    };
    const brokeTick = processDailyMonopolyTick(brokeDonSqueeze, 'player');
    expect(brokeTick.counterDumpCosts.marco).toBeUndefined();
  });

  it('4. CouncilTab UI renders Incite Coup CTA, Don Heat telemetry (at Intel Lv.2+), Police Leak & Joint War Pact', () => {
    const base = createInitialState('90d', 48004, 'medium', 'domination');
    const uiState: GameState = {
      ...base,
      day: 22,
      dirtyCash: 100_000,
      rivals: base.rivals.map((r) =>
        r.id === 'viktor' ? { ...r, relation: 35 } : r.id === 'marco' ? { ...r, relation: 25 } : r
      ),
      council: { ...base.council, godfatherId: 'carlo', legitimacy: 48, electionPending: false },
      syndicateWorld: {
        ...base.syndicateWorld!,
        dons: {
          ...base.syndicateWorld!.dons,
          marco: { ...base.syndicateWorld!.dons.marco, relation: 25, heat: 72, wantedPoints: 180 },
          viktor: { ...base.syndicateWorld!.dons.viktor, relation: 35 },
        },
      },
      warfare: {
        ...base.warfare!,
        donIntel: {
          marco: { donId: 'marco', reconUntilDay: 30, moleUntilDay: 0 },
        },
        activeWars: [
          {
            id: 'war-ui-pact',
            actorA: 'player',
            actorB: 'carlo',
            startedDay: 18,
            expiresDay: 33,
            aggressorId: 'carlo',
            casualtiesA: 0,
            casualtiesB: 0,
            lastStrikeDay: 18,
          },
        ],
      },
    };

    const html = renderToStaticMarkup(
      <CouncilTab
        state={uiState}
        lang="en"
        myActorId="player"
        onLobby={noop}
        onDecree={noop}
        onInciteCoup={noop}
        onAnonymousPoliceLeak={noop}
        onProposeJointWarPact={noop}
      />
    );
    expect(html).toContain('data-council-incite-coup="true"');
    expect(html).toContain('data-don-heat-display="marco"');
    expect(html).toContain('72%');
    expect(html).toContain('data-war-police-leak="marco"');
    expect(html).toContain('data-war-joint-pact="viktor"');
    expect(LATEST_GAME_UPDATE.version).toBe('v6.10.0');
    // Verify Codex Ch.12, Codex Ch.16 FAQs, Academy Ch.5 & Updates are 100% synced with v4.6–v4.8
    const ch12 = CODEX_PAGES.find((p) => p.id === 'council')!;
    expect(ch12.sections.some((s) => s.headingEn.includes('Grand Symmetry'))).toBe(true);
    const ch16 = CODEX_PAGES.find((p) => p.id === 'faqs')!;
    expect((ch16.sections[1].bulletsEn ?? []).some((b) => b.includes('Fog of War'))).toBe(true);
    expect(TUTORIAL_CHAPTER_MAP.sovereign.steps.length).toBe(8);
    expect(TUTORIAL_CHAPTER_MAP.sovereign.steps[5].titleEn).toContain('Strike Planner');
    expect(TUTORIAL_CHAPTER_MAP.sovereign.steps[5].bodyEn).toContain('Plan Strike...');
    expect(GAME_UPDATES.find((u) => u.version === 'v4.8.0')!.highlights.some((h) => h.en.includes('Codex & Academy'))).toBe(true);
  });
});

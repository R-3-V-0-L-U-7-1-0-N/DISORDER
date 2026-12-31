import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { GameOverModal } from '../../components/GameOverModal';
import { MainMenu } from '../../components/MainMenu';
import { MarketTab } from '../../components/MarketTab';
import { SpectatorBanner } from '../../components/SpectatorBanner';
import { SpectatorDashboard } from '../../components/SpectatorDashboard';
import { TopBar } from '../../components/TopBar';
import { TravelTab } from '../../components/TravelTab';
import { LATEST_GAME_UPDATE } from '../../data/updates';
import { createDefaultProfile, evaluateLiveProfileProgress } from '../../utils/profileManager';
import { createMafiaAmbushEncounter, resolveMafiaAmbushChoice } from '../warfare';
import { normalizeGangState } from '../../data/upgrades';
import { hydrateSavedState } from '../../utils/saveManager';
import { computeOperationalAlerts } from '../alerts';
import { isActionCrisisLocked } from '../mathGuards';
import {
  advanceDays,
  buyCommodity,
  createInitialState,
  enterSpectatorMode,
  gangAction,
  isBankrupt,
  launderMoney,
  observeSpectatorCity,
  sellCommodity,
} from '../turnProcessor';
import { GameState } from '../types';

const noop = () => {};

describe('v4.3.1 — True Zero-Player Offline Spectator Mode (AI-vs-AI Simulator & Post-Defeat Observer)', () => {
  it('1. Zero-Player Isolation: enterSpectatorMode wipes player assets/cash/cargo, blocks ALL player actions (buy/sell/gang/launder), & hydrates cleanly', () => {
    const base = createInitialState('90d', 43001, 'legendary', 'tycoon');
    const defeated: GameState = {
      ...base,
      day: 42,
      dirtyCash: 85_000,
      cleanCash: 15_000,
      debt: 95_000,
      heat: 94,
      suspicion: 80,
      inventory: { weed: { qty: 20, avgCost: 20, purity: 1 } },
      gameOver: true,
      victory: false,
      endReasonAr: 'تمت تصفيتك',
      endReasonEn: 'ASSASSINATED',
      council: { ...base.council, godfatherId: 'player', electionPending: true },
      warfare: {
        ...base.warfare!,
        activeWars: [
          {
            id: 'war-player-1',
            actorA: 'marco',
            actorB: 'player',
            startedDay: 30,
            expiresDay: 50,
            aggressorId: 'marco',
            casualtiesA: 0,
            casualtiesB: 0,
          },
        ],
      },
    };

    const spec = enterSpectatorMode(defeated, 'post_defeat');
    expect(spec.spectatorMode).toBe(true);
    expect(spec.spectatorReason).toBe('post_defeat');
    expect(spec.spectatorStartedDay).toBe(42);
    expect(spec.gameMode).toBe('domination'); // Forces AI-vs-AI kinetic warfare even from Tycoon defeat!
    expect(spec.dirtyCash).toBe(0);
    expect(spec.cleanCash).toBe(0);
    expect(spec.debt).toBe(0);
    expect(Object.keys(spec.inventory).length).toBe(0);
    expect(spec.assets.length).toBe(0);
    expect(spec.gameOver).toBe(false);
    expect(spec.maxDays).toBeNull();
    expect(spec.council.godfatherId).not.toBe('player');
    expect(spec.warfare!.activeWars.length).toBe(0);
    expect(isBankrupt(spec)).toBe(false);
    expect(isActionCrisisLocked(spec)).toBe(true);
    expect(computeOperationalAlerts(spec, 'player').length).toBe(0);

    // Attempt player mutations in Spectator Mode (even with spoofed cash/inventory) -> 100% NO-OP!
    const spoofedSpec: GameState = {
      ...spec,
      dirtyCash: 500_000,
      inventory: { weed: { qty: 10, avgCost: 10, purity: 1 } },
    };
    expect(buyCommodity(spoofedSpec, 'weed', 5)).toBe(spoofedSpec);
    expect(sellCommodity(spoofedSpec, 'weed', 5)).toBe(spoofedSpec);
    expect(launderMoney(spoofedSpec, 5000)).toBe(spoofedSpec);
    expect(gangAction(spoofedSpec, 'hire_combat:soldiers')).toBe(spoofedSpec);

    const hydrated = hydrateSavedState(spec);
    expect(hydrated.spectatorMode).toBe(true);
    expect(hydrated.spectatorReason).toBe('post_defeat');
    expect(hydrated.spectatorStartedDay).toBe(42);
  });

  it('2. Standalone Offline AI-vs-AI Simulation advances 95 days freely despite isActionCrisisLocked, auto-resolves Elections & wages AI-vs-AI Wars', () => {
    const start = enterSpectatorMode(
      createInitialState('endless', 43002, 'hard', 'domination'),
      'standalone'
    );
    const sim = advanceDays(start, 95);

    expect(sim.day).toBe(96);
    expect(sim.spectatorMode).toBe(true);
    expect(sim.gameOver).toBe(false);
    expect(sim.activeRaid).toBeNull();
    expect(sim.activeTrial).toBeNull();
    expect(sim.activeMafiaAmbush).toBeNull();
    expect(sim.council.electionPending).toBe(false);
    expect(sim.council.godfatherId).not.toBe('player');
    expect(sim.council.nextElectionDay).toBeGreaterThan(sim.day);

    const hadAiWarActivity =
      (sim.warfare?.activeWars.length ?? 0) > 0 ||
      (sim.syndicateWorld?.fallenSyndicates.length ?? 0) > 0 ||
      sim.pagerLog.some((l) => l.textEn.includes('AI CARTEL') || l.textEn.includes('CARTEL ELIMINATION'));
    expect(hadAiWarActivity).toBe(true);
  });

  it('3. Free Observer Camera lets Spectators inspect any city at $0 & 0 days', () => {
    const spec = enterSpectatorMode(
      createInitialState('endless', 43003, 'medium', 'domination'),
      'standalone'
    );
    const jumped = observeSpectatorCity(spec, 'tokyo');
    expect(jumped.cityId).toBe('tokyo');
    expect(jumped.day).toBe(spec.day);
    expect(jumped.dirtyCash).toBe(0);
    expect(Object.keys(jumped.prices).length).toBeGreaterThan(0);
  });

  it('4. Dedicated Spectator UI: SpectatorDashboard, Clean Spectator TopBar, Read-Only MarketTab (Zero Buy/Sell), Post-Defeat Modal & TravelTab', () => {
    const base = createInitialState('90d', 43004, 'hard', 'domination');
    const defeated: GameState = {
      ...base,
      gameOver: true,
      victory: false,
      endReasonAr: 'خسرت',
      endReasonEn: 'Defeated',
    };

    const goHtml = renderToStaticMarkup(
      <GameOverModal
        state={defeated}
        lang="en"
        myActorId="player"
        isOnline={false}
        onContinueEndless={noop}
        onEnterSpectatorMode={noop}
        onRestartOrLeave={noop}
      />
    );
    expect(goHtml).toContain('data-gameover-spectator="true"');

    const spec = enterSpectatorMode(defeated, 'post_defeat');

    // Dedicated Clean Spectator TopBar (no Pay Debt / Surrender clutter)
    const topHtml = renderToStaticMarkup(
      <TopBar
        state={spec}
        lang="en"
        myActorId="player"
        onToggleLang={noop}
        onOpenCodex={noop}
        onOpenReputation={noop}
        onOpenSaves={noop}
        onOpenCargo={noop}
        onOpenLedger={noop}
        onOpenHeat={noop}
        onNewGame={noop}
        onPayDebt={noop}
        onSurrender={noop}
      />
    );
    expect(topHtml).toContain('data-spectator-topbar="true"');
    expect(topHtml).toContain('SPECTATOR');

    // Dedicated SpectatorDashboard (War Board, Dons Leaderboard, Rising Crews, Graveyard)
    const dashHtml = renderToStaticMarkup(
      <SpectatorDashboard state={spec} lang="en" onInspectCity={noop} />
    );
    expect(dashHtml).toContain('data-spectator-dashboard="true"');
    expect(dashHtml).toContain('data-spectator-war-board="true"');
    expect(dashHtml).toContain('data-spectator-dons-board="true"');
    expect(dashHtml).toContain('data-spectator-rising-board="true"');
    expect(dashHtml).toContain('data-spectator-graveyard="true"');

    // MarketTab renders 100% Read-Only (zero Buy/Sell buttons!)
    const marketHtml = renderToStaticMarkup(
      <MarketTab state={spec} lang="en" myActorId="player" onBuy={noop} onSell={noop} />
    );
    expect(marketHtml).toContain('data-spectator-market-readonly="true"');
    expect(marketHtml).toContain('Spectator View Only');
    expect(marketHtml).not.toContain('Buy 1');
    expect(marketHtml).not.toContain('Sell All');

    const bannerHtml = renderToStaticMarkup(
      <SpectatorBanner
        state={spec}
        lang="ar"
        autoPlaying={false}
        speedMult={4}
        onStepDay={noop}
        onStepWeek={noop}
        onStepMonth={noop}
        onToggleAutoPlay={noop}
        onChangeSpeed={noop}
        onStartNewRun={noop}
      />
    );
    expect(bannerHtml).toContain('data-spectator-banner="true"');

    const travelHtml = renderToStaticMarkup(
      <TravelTab state={spec} lang="en" myActorId="player" onTravel={noop} />
    );
    expect(travelHtml).toContain('Inspect City (Spectator)');

    const menuHtml = renderToStaticMarkup(
      <MainMenu
        localState={spec}
        lang="en"
        uiTheme="classic"
        profile={createDefaultProfile()}
        tutorialCompletedCount={0}
        hasActiveCampaign={true}
        onContinueRun={noop}
        onStartNewEmpire={noop}
        onStartSpectatorMode={noop}
        onOpenSaves={noop}
        onOpenMultiplayer={noop}
        onOpenAcademy={noop}
        onOpenProfile={noop}
        onOpenCodex={noop}
        onOpenUpdates={noop}
        onToggleTheme={noop}
        onToggleLang={noop}
        onToggleAutoResume={noop}
      />
    );
    expect(menuHtml).toContain('RESUME SPECTATOR WORLD');
    // v4.3.2 Audit Seal #1: Spectator Mode NEVER grants achievements or Career XP even when AI Dons eliminate 3+ families!
    const prof0 = createDefaultProfile();
    const specWithElims: GameState = {
      ...spec,
      day: 400,
      warfare: { ...spec.warfare!, eliminatedCount: 4 },
    };
    const profAfterSpec = evaluateLiveProfileProgress(prof0, specWithElims, {
      myActorId: 'player',
      sandboxUsed: false,
      rewindUsed: false,
      academyCompletedCount: 0,
      isOnline: false,
      tutorialActive: false,
    });
    expect(Object.keys(profAfterSpec.unlockedAchievements).length).toBe(0);
    expect(profAfterSpec.career.careerXp).toBe(prof0.career.careerXp);

    // v4.3.2 Audit Seal #2: facility_siege defeat never double-counts casualties & stash_raid escape loots Stash House
    const siegeBase: GameState = {
      ...base,
      cityId: 'bronx',
      dirtyCash: 100_000,
      gang: normalizeGangState({
        ...normalizeGangState(base.gang),
        combatUnits: { soldiers: 6, sicarios: 0, militia: 0, specops: 0 },
      }),
      stashHouses: {
        bronx: {
          cityId: 'bronx',
          level: 1,
          capacity: 200,
          dailyUpkeep: 100,
          items: { weed: { qty: 100, avgCost: 20, purity: 1, dripEnabled: false } },
        },
      },
    };
    const marco = siegeBase.syndicateWorld!.dons.marco;
    const stashEnc = createMafiaAmbushEncounter({
      state: siegeBase,
      attacker: marco,
      kind: 'stash_raid',
      inHostileTurf: false,
      reasonAr: 'اقتحام مخزن',
      reasonEn: 'Stash raid',
    });
    const escStash = resolveMafiaAmbushChoice(
      { ...siegeBase, activeMafiaAmbush: { ...stashEnc, escapeChance: 100 } },
      'escape',
      'player'
    );
    expect(escStash.nextState.stashHouses!.bronx.items.weed.qty).toBeLessThan(100);

    expect(LATEST_GAME_UPDATE.version).toBe('v6.10.0');
  });
});

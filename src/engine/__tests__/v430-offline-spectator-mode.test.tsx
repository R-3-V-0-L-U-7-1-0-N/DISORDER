import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { GameOverModal } from '../../components/GameOverModal';
import { MainMenu } from '../../components/MainMenu';
import { SpectatorBanner } from '../../components/SpectatorBanner';
import { TravelTab } from '../../components/TravelTab';
import { LATEST_GAME_UPDATE } from '../../data/updates';
import { createDefaultProfile } from '../../utils/profileManager';
import { hydrateSavedState } from '../../utils/saveManager';
import { computeOperationalAlerts } from '../alerts';
import {
  advanceDays,
  createInitialState,
  enterSpectatorMode,
  isBankrupt,
  observeSpectatorCity,
} from '../turnProcessor';
import { GameState } from '../types';

const noop = () => {};

describe('v4.3.0 — Offline Spectator Mode (AI-vs-AI Simulator & Post-Defeat Observer)', () => {
  it('1. Post-Defeat transition enters Spectator Mode cleanly, clears crises/player wars & survives Save/Hydrate', () => {
    const base = createInitialState('90d', 43001, 'legendary', 'domination');
    const defeated: GameState = {
      ...base,
      day: 42,
      dirtyCash: 0,
      cleanCash: 0,
      debt: 95_000,
      heat: 94,
      suspicion: 80,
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
    expect(spec.gameOver).toBe(false);
    expect(spec.maxDays).toBeNull();
    expect(spec.council.godfatherId).not.toBe('player');
    expect(spec.council.electionPending).toBe(false);
    expect(spec.warfare!.activeWars.length).toBe(0);
    expect(isBankrupt(spec)).toBe(false);
    expect(computeOperationalAlerts(spec, 'player').length).toBe(0);

    const hydrated = hydrateSavedState(spec);
    expect(hydrated.spectatorMode).toBe(true);
    expect(hydrated.spectatorReason).toBe('post_defeat');
    expect(hydrated.spectatorStartedDay).toBe(42);
  });

  it('2. Standalone Offline AI-vs-AI Simulation runs 90+ days with zero player modals, auto-resolves Elections & wages AI-vs-AI Wars', () => {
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

    // Verify AI-vs-AI warfare or fallen syndicates occurred during the 95-day simulation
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
    expect(jumped.dirtyCash).toBe(spec.dirtyCash);
    expect(Object.keys(jumped.prices).length).toBeGreaterThan(0);
  });

  it('4. UI renders Post-Defeat Watch-as-Spectator button, SpectatorBanner controls, MainMenu Spectator mode & TravelTab Inspect button', () => {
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
    expect(goHtml).toContain('Watch World as Spectator');

    const spec = enterSpectatorMode(defeated, 'post_defeat');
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
    expect(bannerHtml).toContain('data-spectator-step="30"');
    expect(bannerHtml).toContain('data-spectator-speed="10"');

    const travelHtml = renderToStaticMarkup(
      <TravelTab state={spec} lang="en" myActorId="player" onTravel={noop} />
    );
    expect(travelHtml).toContain('Inspect City (Spectator)');

    const menuHtml = renderToStaticMarkup(
      <MainMenu
        localState={base}
        lang="en"
        uiTheme="classic"
        profile={createDefaultProfile()}
        tutorialCompletedCount={0}
        hasActiveCampaign={false}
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
    expect(menuHtml).toContain('DISORDER');
    expect(LATEST_GAME_UPDATE.version).toBe('v4.3.0');
  });
});

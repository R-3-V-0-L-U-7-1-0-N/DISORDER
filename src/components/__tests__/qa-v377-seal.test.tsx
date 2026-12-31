import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ONLINE_MULTIPLAYER_ENABLED } from '../../App';
import { GAME_UPDATES, LATEST_GAME_UPDATE } from '../../data/updates';
import { processRivalsAndCouncilTurn } from '../../engine/council';
import {
  depositCargoToStash,
  estimateStashUnitPrice,
  getStashMarketPrice,
  openOrUpgradeStashHouse,
  peakDumpStash,
} from '../../engine/economy';
import { createInitialState } from '../../engine/turnProcessor';
import { GameState } from '../../engine/types';
import {
  createMasterPreset,
  createOperatorPreset,
  createSovereignV2Preset,
} from '../../tutorial/presets';
import { createDefaultProfile, evaluateLiveProfileProgress } from '../../utils/profileManager';
import { CouncilTab } from '../CouncilTab';
import { MarketTab } from '../MarketTab';
import { TopBar } from '../TopBar';

const noop = () => {};

describe('v3.7.7 — Exploratory QA Seal, Symmetric Mobile Grid HUD & Unified Online Lock', () => {
  it('1. Isolates Boss Profile & Achievements completely during Academy lessons while still awarding Academy Graduate at 5/5', () => {
    const base = createDefaultProfile(1_700_000_000_000);
    const ch2 = createOperatorPreset();
    const ch4 = createMasterPreset();

    const evalCh2 = evaluateLiveProfileProgress(base, ch2, {
      sandboxUsed: false,
      rewindUsed: false,
      academyCompletedCount: 1,
      tutorialActive: true,
    });
    expect(Object.keys(evalCh2.unlockedAchievements).length).toBe(0);
    expect(evalCh2.career.peakNetWorth).toBe(0);
    expect(evalCh2.career.highestRank).toBe(1);

    const evalCh4 = evaluateLiveProfileProgress(base, ch4, {
      sandboxUsed: false,
      rewindUsed: false,
      academyCompletedCount: 4,
      tutorialActive: true,
    });
    expect(Object.keys(evalCh4.unlockedAchievements).length).toBe(0);
    expect(evalCh4.career.peakNetWorth).toBe(0);
    expect(evalCh4.career.highestRank).toBe(1);
    expect(evalCh4.career.longestDaysSurvived).toBe(base.career.longestDaysSurvived);

    // Completing all 5 chapters still grants Academy Graduate (+200 XP) without leaking training board stats
    const evalGrad = evaluateLiveProfileProgress(base, ch4, {
      sandboxUsed: false,
      rewindUsed: false,
      academyCompletedCount: 5,
      tutorialActive: true,
    });
    expect(Object.keys(evalGrad.unlockedAchievements)).toEqual(['academy_graduate']);
    expect(evalGrad.career.peakNetWorth).toBe(0);
  });

  it('2. Local Stash Market Price & Net Payout match live Street crash price 1:1 with peakDumpStash execution', () => {
    const base = createInitialState('90d', 37701, 'easy');
    const funded: GameState = {
      ...base,
      cityId: 'bronx',
      dirtyCash: 20_000,
      heat: 13,
      prices: {
        ...base.prices,
        weed: { ...base.prices.weed, price: 12, demand: 75 },
      },
      inventory: {
        weed: { qty: 56, avgCost: 20, purity: 1.0 },
      },
    };
    const stashed = depositCargoToStash(openOrUpgradeStashHouse(funded), 'weed', 56);
    expect(getStashMarketPrice(stashed, 'bronx', 'weed')).toBe(12);
    const previewUnit = estimateStashUnitPrice(stashed, 'bronx', 'weed', 1.0, 'player');
    expect(previewUnit).toBe(12);

    const afterDump = peakDumpStash(stashed, 'weed', 'player');
    expect(afterDump.dirtyCash - stashed.dirtyCash).toBe(56 * previewUnit);

    const html = renderToStaticMarkup(
      <MarketTab
        state={stashed}
        lang="en"
        myActorId="player"
        navIntent={{ seq: 1, subView: 'stash' }}
        onBuy={noop}
        onSell={noop}
        onPeakDump={noop}
      />
    );
    expect(html).toContain('Market: $12');
    expect(html).toContain('Net Payout: $12');
  });

  it('3. Disrupted Sabotage upkeep genuinely reduces rival netWorth below $12,000 and matches displayed burn text', () => {
    const base = createInitialState('endless', 37702, 'easy', 'domination');
    const sabotaged: GameState = {
      ...base,
      rivals: base.rivals.map((r) =>
        r.id === 'raven'
          ? { ...r, netWorth: 7_773, disruptedDaysLeft: 4 }
          : r.id === 'marco'
          ? { ...r, netWorth: 11_856, disruptedDaysLeft: 4 }
          : r
      ),
    };
    const res = processRivalsAndCouncilTurn(sabotaged, 'player');
    const emilio = res.nextRivals.find((r) => r.id === 'raven')!;
    const vito = res.nextRivals.find((r) => r.id === 'marco')!;

    expect(emilio.netWorth).toBe(7_773 - 450);
    expect(emilio.lastActionEn).toContain('-$450');
    expect(vito.netWorth).toBe(11_856 - 450);
    expect(vito.lastActionEn).toContain('-$450');
  });

  it('4. Renders balanced CSS Grid Mobile TopBar (zero flex-wrap orphan tactical rows), exposes council-petition tour anchor, disables Online globally & bumps v3.7.7', () => {
    expect(ONLINE_MULTIPLAYER_ENABLED).toBe(false);

    const state = createInitialState('90d', 37703, 'legendary');
    const topHtml = renderToStaticMarkup(
      <TopBar
        state={state}
        lang="en"
        myActorId="player"
        characterName="Valeriyo"
        rewindTargetDay={1}
        rewindDepth={1}
        onOpenProfile={noop}
        onOpenLaw={noop}
        onOpenMafia={noop}
        onOpenMultiplayer={noop}
        onRewindDay={noop}
        onToggleTheme={noop}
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
    expect(topHtml).toContain('data-mobile-tactical-grid="true"');
    expect(topHtml).toContain('data-mobile-quick-grid="true"');
    expect(topHtml).toContain('data-mobile-row1-unified="true"');
    expect(topHtml).toContain('data-mobile-difficulty-pill="true"');
    expect(topHtml).toContain('>Legendary<');
    expect(topHtml).not.toContain('>LEG<');
    expect(topHtml).toContain('grid grid-cols-3');

    const sov = createSovereignV2Preset();
    const councilHtml = renderToStaticMarkup(
      <CouncilTab
        state={sov}
        lang="en"
        myActorId="player"
        navIntent={{ seq: 1, subView: 'rising' }}
        onLobby={noop}
        onDecree={noop}
        onVotePetition={noop}
      />
    );
    expect(councilHtml).toContain('data-tour="council-petition"');
    expect(councilHtml).toContain('Approve Seat');

    expect(LATEST_GAME_UPDATE.version).toBe('v6.10.0');
    expect(GAME_UPDATES.filter((u) => u.badgeEn === 'LATEST').length).toBe(1);
  });
});

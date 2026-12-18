import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { WarTheaterPanel } from '../../components/WarTheaterPanel';
import { processRivalsAndCouncilTurn } from '../council';
import { withDonTitleAr, withDonTitleEn } from '../mathGuards';
import { processDailySyndicateWorldTick } from '../syndicates';
import { createInitialState } from '../turnProcessor';
import { GameState } from '../types';
import { processDailyWarfareTick } from '../warfare';

describe('Endless Spectator QA Bugfix Seal (BUG-1, BUG-2, BUG-3 & Double-Don Title)', () => {
  it('BUG-1: Restored Don facility immediately clears stale "Zero active facilities" bankruptcy warning on both syndicateWorld and rivals', () => {
    const base = createInitialState('endless', 71001, 'medium', 'domination');
    const mendoza = base.syndicateWorld!.dons.salem;
    const staleWarnEn = 'Zero active facilities — bleeding -$1,500/day toward bankruptcy.';
    const staleWarnAr = 'بلا منشآت نشطة — ينزف -$1,500 يوميًا نحو الإفلاس.';

    const unsealingState: GameState = {
      ...base,
      day: 40,
      rivals: base.rivals.map((r) =>
        r.id === 'salem'
          ? { ...r, disruptedDaysLeft: 0, lastActionAr: staleWarnAr, lastActionEn: staleWarnEn }
          : r
      ),
      syndicateWorld: {
        ...base.syndicateWorld!,
        dons: {
          ...base.syndicateWorld!.dons,
          salem: {
            ...mendoza,
            disruptedDaysLeft: 0,
            lastActionAr: staleWarnAr,
            lastActionEn: staleWarnEn,
            assets: mendoza.assets.map((a) => ({ ...a, sealedDaysLeft: 1 })),
          },
        },
      },
    };

    // Today sealedDaysLeft decrements 1 -> 0 (ACTIVE) -> stale warning MUST be cleared immediately!
    const synTick = processDailySyndicateWorldTick(unsealingState, 'player');
    const restoredDon = synTick.nextWorld.dons.salem;
    const restoredRival = synTick.nextRivals.find((r) => r.id === 'salem')!;
    expect(restoredDon.assets.filter((a) => a.sealedDaysLeft <= 0).length).toBeGreaterThanOrEqual(1);
    expect(restoredDon.lastActionEn).not.toContain('Zero active facilities');
    expect(restoredRival.lastActionEn).not.toContain('Zero active facilities');

    // Passive turn in councilRivals also clears any legacy stale warning when active facilities exist!
    const activeWithStaleWarning: GameState = {
      ...unsealingState,
      prngState: 99991,
      syndicateWorld: {
        ...unsealingState.syndicateWorld!,
        dons: {
          ...unsealingState.syndicateWorld!.dons,
          salem: {
            ...mendoza,
            disruptedDaysLeft: 0,
            assets: mendoza.assets.map((a) => ({ ...a, sealedDaysLeft: 0 })),
          },
        },
      },
    };
    const councilRes = processRivalsAndCouncilTurn(activeWithStaleWarning, 'player');
    const salemAfter = councilRes.nextRivals.find((r) => r.id === 'salem')!;
    expect(salemAfter.lastActionEn).not.toContain('Zero active facilities');
  });

  it('BUG-2: WarTheaterPanel war timer counts down monotonically (3d -> 2d -> 1d -> removed) with zero repeated 1d', () => {
    const base = createInitialState('endless', 71002, 'easy', 'domination');
    const war = {
      id: 'war-timer-1',
      actorA: 'marco',
      actorB: 'viktor',
      startedDay: 221,
      expiresDay: 236,
      aggressorId: 'marco',
      casualtiesA: 0,
      casualtiesB: 0,
      lastStrikeDay: 221,
    };
    const makeDayState = (day: number): GameState => ({
      ...base,
      day,
      spectatorMode: true,
      warfare: { ...base.warfare!, activeWars: [war] },
    });

    const htmlD234 = renderToStaticMarkup(<WarTheaterPanel state={makeDayState(234)} lang="en" mode="spectator" />);
    const htmlD235 = renderToStaticMarkup(<WarTheaterPanel state={makeDayState(235)} lang="en" mode="spectator" />);
    const htmlD236 = renderToStaticMarkup(<WarTheaterPanel state={makeDayState(236)} lang="en" mode="spectator" />);
    const htmlD237 = renderToStaticMarkup(<WarTheaterPanel state={makeDayState(237)} lang="en" mode="spectator" />);

    expect(htmlD234).toContain('3d');
    expect(htmlD235).toContain('2d');
    expect(htmlD236).toContain('1d');
    expect(htmlD237).not.toContain('data-war-theater-card="war-timer-1"');
  });

  it('BUG-3: AI-vs-AI raid & Federal Raid always sync lastActionEn duration with live disruptedDaysLeft badge', () => {
    const base = createInitialState('endless', 71003, 'medium', 'domination');
    const warBase: GameState = {
      ...base,
      day: 104,
      spectatorMode: true,
      rivals: base.rivals.map((r) =>
        r.id === 'viktor'
          ? {
              ...r,
              disruptedDaysLeft: 0,
              lastActionEn: 'Just restored supply convoys.',
              lastActionAr: 'أعاد تشغيل خطوط إمداده للتو.',
            }
          : r
      ),
      syndicateWorld: {
        ...base.syndicateWorld!,
        dons: {
          ...base.syndicateWorld!.dons,
          marco: { ...base.syndicateWorld!.dons.marco, firepower: 1_500, disruptedDaysLeft: 0 },
          viktor: {
            ...base.syndicateWorld!.dons.viktor,
            firepower: 40,
            disruptedDaysLeft: 0,
            lastActionEn: 'Just restored supply convoys.',
            lastActionAr: 'أعاد تشغيل خطوط إمداده للتو.',
          },
        },
      },
      warfare: {
        ...base.warfare!,
        activeWars: [
          {
            id: 'war-sync-1',
            actorA: 'marco',
            actorB: 'viktor',
            startedDay: 100,
            expiresDay: 115,
            aggressorId: 'marco',
            casualtiesA: 0,
            casualtiesB: 0,
            lastStrikeDay: 100,
          },
        ],
      },
    };

    let observedSyncedRaid = false;
    for (let sd = 1; sd <= 60; sd++) {
      const ticked = processDailyWarfareTick({ ...warBase, prngState: sd }, 'player');
      const vDon = ticked.syndicateWorld!.dons.viktor;
      const vRival = ticked.rivals.find((r) => r.id === 'viktor');
      if (vDon && vDon.disruptedDaysLeft === 3) {
        observedSyncedRaid = true;
        expect(vDon.lastActionEn).toContain('(3d left)');
        expect(vDon.lastActionEn).not.toContain('Just restored');
        expect(vRival?.lastActionEn).toContain('(3d left)');
        break;
      }
    }
    expect(observedSyncedRaid).toBe(true);
  });

  it('Double-Don Title Guard: never duplicates "Don" / "الدون" for Don Salvatore Morelli while prefixing other names cleanly', () => {
    expect(withDonTitleEn('Don Salvatore Morelli ("Il Vecchio")')).toBe(
      'Don Salvatore Morelli ("Il Vecchio")'
    );
    expect(withDonTitleEn('Vito Castellano ("The Dockmaster")')).toBe(
      'Don Vito Castellano ("The Dockmaster")'
    );
    expect(withDonTitleAr('الدون سالفاتوري موريلّي')).toBe('الدون سالفاتوري موريلّي');
    expect(withDonTitleAr('فيتو كاستيلّانو')).toBe('الدون فيتو كاستيلّانو');
  });
});

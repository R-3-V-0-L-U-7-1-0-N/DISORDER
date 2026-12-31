import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LATEST_GAME_UPDATE } from '../../data/updates';
import { normalizeGangState } from '../../data/upgrades';
import { activateGoDark } from '../../engine/heatOps';
import { createMafiaAmbushEncounter, resolveMafiaAmbushChoice } from '../../engine/mafiaAmbush';
import { withDonTitleAr, withDonTitleEn } from '../../engine/mathGuards';
import { advanceDays, createInitialState } from '../../engine/turnProcessor';
import { GameState } from '../../engine/types';
import { createDefaultProfile } from '../../utils/profileManager';
import { MainMenu } from '../MainMenu';

const noop = () => {};

describe('v6.10.1 — Post-QA Polish, Compact MainMenu Header & Go Dark Manhunt Floor', () => {
  it('1. CAUVR Sync: LATEST_GAME_UPDATE.version is v6.10.1', () => {
    expect(LATEST_GAME_UPDATE.version).toBe('v6.10.1');
  });

  it('2. MainMenu renders compact REVOLUTION GAMES studio pill & non-wrapping version badge with clean spacing', () => {
    const state = createInitialState('90d', 610100, 'medium');
    const profile = createDefaultProfile();
    const html = renderToStaticMarkup(
      <MainMenu
        localState={state}
        lang="en"
        uiTheme="classic"
        profile={profile}
        tutorialCompletedCount={0}
        hasActiveCampaign={true}
        onContinueRun={noop}
        onStartNewEmpire={noop}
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
    expect(html).toContain('data-menu-studio-badge="true"');
    expect(html).toContain('data-studio-logo="true"');
    expect(html).toContain('/logo-revolution-games.webp');
    expect(html).toContain('data-menu-version-badge="true"');
    expect(html).toContain('min-[410px]:text-[10.5px]');
    expect(html).toContain('v6.10.1');
  });

  it('3. Zero duplicate "Don Don" / "الدون الدون" titles in lethal assassination gameover messages', () => {
    expect(withDonTitleEn('Don Salvatore Morelli')).toBe('Don Salvatore Morelli');
    expect(withDonTitleAr('الدون سلفاتوري موريلي')).toBe('الدون سلفاتوري موريلي');

    const base = createInitialState('90d', 610101, 'medium', 'domination');
    const don = {
      ...base.syndicateWorld!.dons.marco,
      nameEn: 'Don Salvatore Morelli ("Il Vecchio")',
      nameAr: 'الدون سلفاتوري موريلي («العجوز»)',
      firepower: 900,
    };
    const ambush = createMafiaAmbushEncounter({
      state: base,
      attacker: don,
      kind: 'assassination_hit',
      inHostileTurf: true,
      reasonAr: 'كمين',
      reasonEn: 'Ambush',
    });
    const unarmed: GameState = {
      ...base,
      activeMafiaAmbush: ambush,
      gang: normalizeGangState({
        ...base.gang,
        enforcers: 0,
        combatUnits: { soldiers: 0, sicarios: 0, militia: 0, specops: 0 },
      }),
    };
    const dead = resolveMafiaAmbushChoice(unarmed, 'fight', 'player').nextState;
    expect(dead.gameOver).toBe(true);
    expect(dead.endReasonEn).toContain('Don Salvatore Morelli');
    expect(dead.endReasonEn).not.toContain('Don Don');
    expect(dead.endReasonAr).toContain('الدون سلفاتوري موريلي');
    expect(dead.endReasonAr).not.toContain('الدون الدون');
  });

  it('4. EXPLOIT_GODARK_FBI_DODGE Seal: 95%+ Heat Go Dark on Easy still faces real federal manhunt raids', () => {
    const base = createInitialState('90d', 610102, 'easy');
    const hotBase: GameState = {
      ...base,
      day: 25,
      dirtyCash: 100_000,
      heat: 100,
      gang: normalizeGangState({ ...base.gang, hasSafeHouse: true }),
    };
    const hiding = activateGoDark(hotBase, 'player');
    expect(hiding.heat).toBe(86); // Immediate -14% Go Dark drop
    let fbiTriggered = false;
    for (let sd = 1; sd <= 40; sd++) {
      const next = advanceDays({ ...hiding, prngState: sd * 7919 }, 1);
      if (next.activeRaid?.agency === 'fbi') {
        fbiTriggered = true;
        break;
      }
    }
    expect(fbiTriggered).toBe(true);
  });
});

import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BankFrontTab } from '../../components/BankFrontTab';
import { GangTab } from '../../components/GangTab';
import { TopBar } from '../../components/TopBar';
import { LATEST_GAME_UPDATE } from '../../data/updates';
import { FRONT_UPGRADES, normalizeGangState } from '../../data/upgrades';
import { createInitialState, executeGangBulkAction } from '../turnProcessor';
import { GameState } from '../types';

const noop = () => {};

describe('v4.4.0 — Mobile TopBar Polish, Monotonic Front Customs, Gang Bulk Ops & Bank/Cargo Refine', () => {
  it('1. Mobile TopBar keeps Legendary unclipped in Row 1 and omits redundant TopBar WAR button (already shown via notifications)', () => {
    const base = createInitialState('90d', 44001, 'legendary', 'domination');
    const warState: GameState = {
      ...base,
      day: 25,
      warfare: {
        ...base.warfare!,
        activeWars: [
          {
            id: 'war-hud-1',
            actorA: 'marco',
            actorB: 'player',
            startedDay: 20,
            expiresDay: 35,
            aggressorId: 'marco',
            casualtiesA: 0,
            casualtiesB: 0,
          },
        ],
      },
    };

    const html = renderToStaticMarkup(
      <TopBar
        state={warState}
        lang="en"
        myActorId="player"
        onToggleLang={noop}
        onOpenCodex={noop}
        onOpenReputation={noop}
        onOpenSaves={noop}
        onOpenCargo={noop}
        onOpenLedger={noop}
        onOpenHeat={noop}
        onOpenMafia={noop}
        onNewGame={noop}
        onPayDebt={noop}
        onSurrender={noop}
      />
    );

    expect(html).toContain('data-mobile-difficulty-pill="true"');
    expect(html).toContain('>Legendary<');
    expect(html).not.toContain('data-topbar-war-pill=');
    expect(html).not.toContain('ACTIVE CARTEL WAR');
  });

  it('2. FRONT_UPGRADES customsReduction is strictly increasing from Lv.0 (0%) through Lv.5 (35%)', () => {
    for (let i = 1; i < FRONT_UPGRADES.length; i++) {
      expect(FRONT_UPGRADES[i].customsReduction).toBeGreaterThan(FRONT_UPGRADES[i - 1].customsReduction);
    }
    expect(FRONT_UPGRADES[0].customsReduction).toBe(0);
    expect(FRONT_UPGRADES[4].customsReduction).toBe(0.28);
    expect(FRONT_UPGRADES[5].customsReduction).toBe(0.35);
  });

  it('3. executeGangBulkAction atomically hires Fighters/Dealers and buys Weapons respecting caps & funds', () => {
    const base = createInitialState('90d', 44002, 'medium');
    const rich: GameState = {
      ...base,
      frontLevel: 2, // maxEnforcers = 16
      cargoLevel: 2, // maxRunners = 16
      dirtyCash: 250_000,
    };

    const hiredCombat = executeGangBulkAction(rich, 'hire_combat:soldiers', 5);
    expect(normalizeGangState(hiredCombat.gang).combatUnits.soldiers).toBe(5);
    expect(hiredCombat.dirtyCash).toBeLessThan(rich.dirtyCash);

    const hiredRunners = executeGangBulkAction(hiredCombat, 'hire_runner_rank:mules', 50);
    // Clamps cleanly at maxRunners (16) with zero overflow!
    expect(normalizeGangState(hiredRunners.gang).runners).toBe(16);
    expect(hiredRunners.dirtyCash).toBeGreaterThanOrEqual(0);

    const boughtGuns = executeGangBulkAction(hiredRunners, 'buy_weapon:pistol_9mm', 5);
    expect(normalizeGangState(boughtGuns.gang).arsenal.pistol_9mm.qty).toBe(5);
  });

  it('4. BankFrontTab renders 4-way sub-tabs, Safe Launder status & Cargo synergy; GangTab renders Bulk Qty & Readiness strip', () => {
    const base = createInitialState('90d', 44003, 'medium');
    const funded: GameState = {
      ...base,
      frontLevel: 1,
      cargoLevel: 2,
      dirtyCash: 100_000,
      gang: normalizeGangState({
        ...normalizeGangState(base.gang),
        combatUnits: { soldiers: 3, sicarios: 0, militia: 0, specops: 0 },
      }),
    };

    const bankHtml = renderToStaticMarkup(
      <BankFrontTab
        state={funded}
        lang="en"
        onLaunder={noop}
        onUpgradeFront={noop}
        onDowngradeFront={noop}
        onUpgradeCargo={noop}
        onDowngradeCargo={noop}
        onDepositChecking={noop}
        onWithdrawChecking={noop}
        onUnlockOffshore={noop}
        onDepositOffshore={noop}
        onWithdrawOffshore={noop}
        onEmergencyLoan={noop}
        onStreetHustle={noop}
      />
    );
    expect(bankHtml).toContain('data-bank-subtabs="true"');
    expect(bankHtml).toContain('data-bank-subtab="front_cargo"');
    expect(bankHtml).toContain('data-bank-subtab="accounts"');
    expect(bankHtml).toContain('data-bank-subtab="credit_lending"');
    expect(bankHtml).toContain('data-bank-safe-launder-status="true"');

    const gangHtml = renderToStaticMarkup(
      <GangTab
        state={funded}
        lang="en"
        myActorId="player"
        onAction={noop}
        onBulkAction={noop}
        onUpgradeCargo={noop}
        onDowngradeCargo={noop}
        onOpenBank={noop}
      />
    );
    expect(gangHtml).toContain('data-gang-readiness-strip="true"');
    expect(gangHtml).toContain('data-gang-bulk-qty="true"');
    expect(gangHtml).toContain('3 unarmed fighter(s)');

    const gangFleetHtml = renderToStaticMarkup(
      <GangTab
        state={funded}
        lang="en"
        myActorId="player"
        navIntent={{ seq: 1, subView: 'fleet' }}
        onAction={noop}
        onBulkAction={noop}
        onUpgradeCargo={noop}
        onDowngradeCargo={noop}
        onOpenBank={noop}
      />
    );
    expect(gangFleetHtml).toContain('data-gang-fleet-panel="true"');
    expect(gangFleetHtml).toContain('data-cargo-next-synergy="true"');
    expect(gangFleetHtml).toContain('Dealers Cap: 16');

    expect(LATEST_GAME_UPDATE.version).toBe('v6.10.0');
  });
});

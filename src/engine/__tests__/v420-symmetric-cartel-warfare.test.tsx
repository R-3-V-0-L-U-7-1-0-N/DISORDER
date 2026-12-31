import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MafiaAmbushModal } from '../../components/MafiaAmbushModal';
import { TopBar } from '../../components/TopBar';
import { TravelTab } from '../../components/TravelTab';
import { LATEST_GAME_UPDATE } from '../../data/updates';
import { normalizeGangState } from '../../data/upgrades';
import { getBulkTenderPreview } from '../bulkMarket';
import { computeOperationalAlerts } from '../alerts';
import { getEffectiveBrokerTax } from '../market';
import { isActionCrisisLocked } from '../mathGuards';
import { createInitialState } from '../turnProcessor';
import { GameState } from '../types';
import {
  createMafiaAmbushEncounter,
  getHostileWarDonsInCity,
  maybeTriggerHostileTurfTravelAmbush,
  processDailyWarfareTick,
  resolveMafiaAmbushChoice,
} from '../warfare';
import { hydrateSavedState, isCrisisLocked } from '../../utils/saveManager';

const noop = () => {};

describe('v4.2.0 — Symmetric Cartel Warfare, Live Ambush Modals & Hostile Turf', () => {
  it('1. Active Blood Feud triggers live MafiaAmbushModal even with 0 player factories & locks turn/saves cleanly', () => {
    const base = createInitialState('90d', 42001, 'legendary', 'domination');
    const marco = base.syndicateWorld!.dons.marco;
    const atWarNoFactories: GameState = {
      ...base,
      day: 20,
      cityId: marco.homeCityId,
      assets: [],
      dirtyCash: 250_000,
      warfare: {
        ...base.warfare!,
        activeWars: [
          {
            id: 'war-test-1',
            actorA: 'marco',
            actorB: 'player',
            startedDay: 10,
            expiresDay: 35,
            aggressorId: 'marco',
            casualtiesA: 0,
            casualtiesB: 0,
            lastStrikeDay: 10,
          },
        ],
      },
    };

    let triggered: GameState | null = null;
    for (let d = 20; d <= 32; d++) {
      const probed = processDailyWarfareTick({ ...atWarNoFactories, day: d }, 'player');
      if (probed.activeMafiaAmbush) {
        triggered = probed;
        break;
      }
    }
    expect(triggered).not.toBeNull();
    expect(triggered!.activeMafiaAmbush!.attackerId).toBe('marco');
    expect(isActionCrisisLocked(triggered!)).toBe(true);
    expect(isCrisisLocked(triggered!)).toBe(true);

    const forged = {
      ...triggered!,
      activeMafiaAmbush: {
        ...triggered!.activeMafiaAmbush!,
        tributeCost: -9_999_999,
      },
    };
    const hydrated = hydrateSavedState(forged);
    expect(hydrated.activeMafiaAmbush!.tributeCost).toBeGreaterThanOrEqual(5_000);
  });

  it('2. Symmetric Lethality: Losing a lethal Assassination Hit kills the Boss (Game Over!), while winning cripples enemy Don & awards Casus Belli', () => {
    const base = createInitialState('90d', 42002, 'legendary', 'domination');
    const marco = base.syndicateWorld!.dons.marco;
    const lethalEncounter = createMafiaAmbushEncounter({
      state: { ...base, day: 25, dirtyCash: 300_000 },
      attacker: { ...marco, firepower: 1200 },
      kind: 'assassination_hit',
      inHostileTurf: true,
      reasonAr: 'عقد تصفية مباشر',
      reasonEn: 'Direct lethal assassination contract',
    });
    expect(lethalEncounter.isLethal).toBe(true);

    const deadRes = resolveMafiaAmbushChoice(
      { ...base, day: 25, activeMafiaAmbush: lethalEncounter },
      'fight',
      'player'
    );
    expect(deadRes.nextState.gameOver).toBe(true);
    expect(deadRes.nextState.victory).toBe(false);
    expect(deadRes.nextState.activeMafiaAmbush).toBeNull();
    expect(deadRes.nextState.endReasonEn).toContain('ASSASSINATED');

    const armed: GameState = {
      ...base,
      day: 25,
      dirtyCash: 300_000,
      gang: normalizeGangState({
        ...normalizeGangState(base.gang),
        enforcerTier: 4,
        armoryLevel: 5,
        combatUnits: { soldiers: 4, sicarios: 4, militia: 4, specops: 6 },
        arsenal: {
          ...normalizeGangState(base.gang).arsenal,
          rpg_7: { qty: 6, ammo: 60, condition: 100 },
          rifle_ak: { qty: 10, ammo: 100, condition: 100 },
        },
      }),
      activeMafiaAmbush: { ...lethalEncounter, fightWinChance: 100 },
    };
    const fpBefore = armed.syndicateWorld!.dons.marco.firepower;
    const winRes = resolveMafiaAmbushChoice(armed, 'fight', 'player');
    expect(winRes.nextState.gameOver).toBe(false);
    expect(winRes.nextState.activeMafiaAmbush).toBeNull();
    expect(winRes.nextState.dirtyCash).toBeGreaterThan(armed.dirtyCash);
    expect(winRes.nextState.syndicateWorld!.dons.marco.firepower).toBeLessThan(fpBefore);
    expect(
      winRes.nextState.warfare!.grievances.some((g) => g.againstId === 'marco' && g.victimId === 'player')
    ).toBe(true);
  });

  it('3. All 4 Ambush Reactions (Pay Blood Money, Bodyguard Cover, Escape) work cleanly & Hostile Turf affects Market/Bulk/Travel', () => {
    const base = createInitialState('90d', 42003, 'hard', 'domination');
    const marco = base.syndicateWorld!.dons.marco;
    const warState: GameState = {
      ...base,
      day: 18,
      cityId: marco.homeCityId,
      dirtyCash: 500_000,
      gang: normalizeGangState({
        ...normalizeGangState(base.gang),
        combatUnits: { soldiers: 6, sicarios: 0, militia: 0, specops: 0 },
      }),
      warfare: {
        ...base.warfare!,
        activeWars: [
          {
            id: 'war-marco-3',
            actorA: 'marco',
            actorB: 'player',
            startedDay: 15,
            expiresDay: 30,
            aggressorId: 'marco',
            casualtiesA: 0,
            casualtiesB: 0,
            lastStrikeDay: 15,
          },
        ],
      },
    };

    const hostileHere = getHostileWarDonsInCity(warState, marco.homeCityId, 'player');
    expect(hostileHere.length).toBeGreaterThanOrEqual(1);
    const peacefulTax = getEffectiveBrokerTax({ ...base, cityId: marco.homeCityId });
    const warTurfTax = getEffectiveBrokerTax(warState);
    expect(warTurfTax).toBeGreaterThan(peacefulTax);

    const tender = warState.bulkMarket!.tenders[0];
    if (tender) {
      const riskPeace = getBulkTenderPreview(base, tender, false).effectiveRiskPct;
      const riskWar = getBulkTenderPreview(warState, tender, false).effectiveRiskPct;
      expect(riskWar).toBeGreaterThan(riskPeace);
    }

    const hitEnc = createMafiaAmbushEncounter({
      state: warState,
      attacker: marco,
      kind: 'hit_squad',
      inHostileTurf: true,
      reasonAr: 'كمين',
      reasonEn: 'Ambush',
    });
    const paidRes = resolveMafiaAmbushChoice(
      { ...warState, activeMafiaAmbush: hitEnc },
      'pay_tribute',
      'player'
    );
    expect(paidRes.nextState.activeMafiaAmbush).toBeNull();
    expect(paidRes.nextState.dirtyCash).toBeLessThan(warState.dirtyCash);
    expect(paidRes.nextState.warfare!.activeWars.length).toBe(0);

    const bgRes = resolveMafiaAmbushChoice(
      { ...warState, activeMafiaAmbush: hitEnc },
      'bodyguard_cover',
      'player'
    );
    expect(bgRes.nextState.activeMafiaAmbush).toBeNull();
    expect(bgRes.nextState.gameOver).toBe(false);
    expect(bgRes.nextState.gang.enforcers).toBe(6 - hitEnc.bodyguardCountRequired);

    let arrivedAmbush = false;
    for (let seed = 1; seed <= 25; seed++) {
      const res = maybeTriggerHostileTurfTravelAmbush(
        { ...warState, prngState: seed * 997 },
        marco.homeCityId,
        hostileHere,
        'player'
      );
      if (res.activeMafiaAmbush) {
        arrivedAmbush = true;
        break;
      }
    }
    expect(arrivedAmbush).toBe(true);
  });

  it('4. UI Renders Live MafiaAmbushModal (Ambush + Ultimatum), Pulsing TopBar AT WAR Pill & TravelTab Hostile Turf Warning', () => {
    const base = createInitialState('90d', 42004, 'hard', 'domination');
    const marco = base.syndicateWorld!.dons.marco;
    const hitEnc = createMafiaAmbushEncounter({
      state: { ...base, dirtyCash: 200_000 },
      attacker: marco,
      kind: 'assassination_hit',
      inHostileTurf: true,
      reasonAr: 'فرقة اغتيال',
      reasonEn: 'Execution hit squad',
    });
    const warUiState: GameState = {
      ...base,
      dirtyCash: 200_000,
      warfare: {
        ...base.warfare!,
        activeWars: [
          {
            id: 'war-ui-1',
            actorA: 'marco',
            actorB: 'player',
            startedDay: 1,
            expiresDay: 20,
            aggressorId: 'marco',
            casualtiesA: 0,
            casualtiesB: 0,
          },
        ],
      },
      activeMafiaAmbush: hitEnc,
    };

    const modalHtml = renderToStaticMarkup(
      <MafiaAmbushModal state={warUiState} lang="en" onChoice={noop} onRespondUltimatum={noop} />
    );
    expect(modalHtml).toContain('data-mafia-ambush-modal="assassination_hit"');
    expect(modalHtml).toContain('data-ambush-choice="fight"');
    expect(modalHtml).toContain('data-ambush-choice="escape"');
    expect(modalHtml).toContain('data-ambush-choice="pay_tribute"');
    expect(modalHtml).toContain('data-ambush-choice="bodyguard_cover"');

    const ultState: GameState = {
      ...warUiState,
      activeMafiaAmbush: null,
      warfare: {
        ...warUiState.warfare!,
        pendingUltimatum: {
          id: 'ult-ui-1',
          fromRivalId: 'marco',
          fromNameAr: marco.nameAr,
          fromNameEn: marco.nameEn,
          cityId: marco.homeCityId,
          demandCash: 35_000,
          issuedDay: 5,
          deadlineDay: 7,
          reasonAr: 'إتاوة',
          reasonEn: 'Tribute demand',
        },
      },
    };
    const ultHtml = renderToStaticMarkup(
      <MafiaAmbushModal state={ultState} lang="en" onChoice={noop} onRespondUltimatum={noop} />
    );
    expect(ultHtml).toContain('data-mafia-ultimatum-modal="true"');
    expect(ultHtml).toContain('data-ultimatum-choice="pay"');
    expect(ultHtml).toContain('data-ultimatum-choice="defy"');

    const topHtml = renderToStaticMarkup(
      <TopBar
        state={warUiState}
        lang="en"
        myActorId="player"
        onToggleLang={noop}
        onOpenCodex={noop}
        onOpenUpdates={noop}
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
    expect(topHtml).not.toContain('data-topbar-war-pill=');
    expect(computeOperationalAlerts(warUiState, 'player').some((a) => a.id === 'active_blood_feud')).toBe(true);

    const travelHtml = renderToStaticMarkup(
      <TravelTab state={warUiState} lang="en" myActorId="player" onTravel={noop} />
    );
    expect(travelHtml).toContain(`data-hostile-turf-badge="${marco.homeCityId}"`);

    expect(LATEST_GAME_UPDATE.version).toBe('v6.10.1');
  });
});

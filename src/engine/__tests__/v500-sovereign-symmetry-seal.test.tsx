import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MafiaAmbushModal } from '../../components/MafiaAmbushModal';
import { WarTheaterPanel } from '../../components/WarTheaterPanel';
import { CODEX_PAGES } from '../../data/codex';
import { LATEST_GAME_UPDATE } from '../../data/updates';
import { computeOperationalAlerts } from '../alerts';
import { applySandboxAction } from '../sandbox';
import { createInitialState } from '../turnProcessor';
import { GameState } from '../types';
import { createMafiaAmbushEncounter, plantCartelMole } from '../warfare';

const noop = () => {};

describe('v5.0.0 — Sovereign Symmetry Milestone: AI Ambush Tactics, Cartel Mole Counter-Ambush, Alerts & Sandbox 5.0', () => {
  it('1. Attacking AI Dons pick archetype Tactical Approaches & planted Cartel Mole counters ambushes (-25% Enemy FP & +15% Escape)', () => {
    const base = createInitialState('90d', 50001, 'medium', 'domination');
    const funded: GameState = { ...base, day: 20, dirtyCash: 80_000 };
    const enforcerDon = { ...funded.syndicateWorld!.dons.marco, archetype: 'enforcer' as const, firepower: 400 };
    const ghostDon = { ...funded.syndicateWorld!.dons.viktor, archetype: 'ghost' as const, firepower: 400 };

    const encShock = createMafiaAmbushEncounter({
      state: funded,
      attacker: enforcerDon,
      kind: 'hit_squad',
      inHostileTurf: false,
      reasonAr: 'كمين',
      reasonEn: 'Ambush',
    });
    expect(encShock.aiApproach).toBe('shock_awe');
    expect(encShock.moleCountered).toBeUndefined();

    const encSurg = createMafiaAmbushEncounter({
      state: funded,
      attacker: ghostDon,
      kind: 'hit_squad',
      inHostileTurf: false,
      reasonAr: 'كمين',
      reasonEn: 'Ambush',
    });
    expect(encSurg.aiApproach).toBe('surgical');
    expect(encSurg.enemyFirepower).toBeLessThan(encShock.enemyFirepower);

    // Plant Cartel Mole inside Marco -> incoming ambush is Mole-Countered (-25% enemy FP & higher escape!)
    const withMole = plantCartelMole(funded, 'marco', 'player');
    const encCountered = createMafiaAmbushEncounter({
      state: withMole,
      attacker: enforcerDon,
      kind: 'hit_squad',
      inHostileTurf: false,
      reasonAr: 'كمين',
      reasonEn: 'Ambush',
    });
    expect(encCountered.moleCountered).toBe(true);
    expect(encCountered.enemyFirepower).toBeLessThan(encShock.enemyFirepower);
    expect(encCountered.escapeChance).toBeGreaterThan(encShock.escapeChance);

    // MafiaAmbushModal renders both AI Tactic & Cartel Mole Early Warning badges
    const modalHtml = renderToStaticMarkup(
      <MafiaAmbushModal state={{ ...withMole, activeMafiaAmbush: encCountered }} lang="en" onChoice={noop} />
    );
    expect(modalHtml).toContain('data-ambush-ai-approach="shock_awe"');
    expect(modalHtml).toContain('data-ambush-mole-countered="true"');
  });

  it('2. Operational Alerts surface AI Godfather Coup Window, AI Peace Offer & local City Warzone (>=65%)', () => {
    const base = createInitialState('90d', 50002, 'medium', 'domination');
    const alertState: GameState = {
      ...base,
      day: 25,
      cityId: 'miami',
      council: {
        ...base.council,
        godfatherId: 'carlo',
        godfatherNameAr: 'كارلو',
        godfatherNameEn: 'Carlo',
        legitimacy: 32,
        electionPending: false,
      },
      warfare: {
        ...base.warfare!,
        cityWarzone: { miami: 78 },
        pendingPeaceOffer: {
          id: 'poff-al-1',
          fromRivalId: 'marco',
          fromNameAr: 'فيتو',
          fromNameEn: 'Vito',
          offerCash: 30_000,
          nonAggressionDays: 15,
          issuedDay: 25,
          expiresDay: 28,
          reasonAr: 'إرهاق',
          reasonEn: 'Exhausted',
        },
      },
    };
    const alerts = computeOperationalAlerts(alertState, 'player');
    expect(alerts.some((a) => a.id === 'ai_godfather_coup_window')).toBe(true);
    expect(alerts.some((a) => a.id === 'war_peace_offer_poff-al-1')).toBe(true);
    expect(alerts.some((a) => a.id === 'city_warzone_miami')).toBe(true);
  });

  it('3. WarTheaterPanel renders Live Active Treaties Strip (Indemnities, NAPs & Warzones) even between active wars', () => {
    const base = createInitialState('90d', 50003, 'medium', 'domination');
    const treatyState: GameState = {
      ...base,
      day: 20,
      warfare: {
        ...base.warfare!,
        activeWars: [],
        indemnities: [
          { id: 'ind-1', payerId: 'marco', receiverId: 'player', dailyAmount: 5_000, expiresDay: 28 },
        ],
        nonAggressionPacts: [
          { actorA: 'player', actorB: 'marco', expiresDay: 35 },
        ],
        cityWarzone: { miami: 72 },
      },
    };
    const html = renderToStaticMarkup(
      <WarTheaterPanel state={treatyState} lang="en" myActorId="player" mode="player" />
    );
    expect(html).toContain('data-war-treaties-strip="true"');
    expect(html).toContain('data-active-indemnity="marco"');
    expect(html).toContain('data-active-nap="marco"');
    expect(html).toContain('data-war-theater-warzone="miami"');
  });

  it('4. Sandbox Lab 5.0 actions (Reveal All Intel, Spawn Peace Offer, Spike City Warzone, Clear All War CDs) & v5.0.0 Codex/Updates seal', () => {
    const base = createInitialState('90d', 50004, 'medium', 'domination');
    const s1 = applySandboxAction(base, { kind: 'reveal_all_don_intel' });
    expect(Object.keys(s1.warfare!.donIntel || {}).length).toBeGreaterThanOrEqual(7);

    const s2 = applySandboxAction(s1, { kind: 'spawn_ai_peace_offer' });
    expect(s2.warfare!.pendingPeaceOffer?.offerCash).toBe(35_000);

    const s3 = applySandboxAction(s2, { kind: 'spike_city_warzone' });
    expect(s3.warfare!.cityWarzone?.[s3.cityId]).toBe(80);
    expect(s3.syndicateWorld!.dons.marco.heat).toBe(75);

    const s4 = applySandboxAction(
      { ...s3, warfare: { ...s3.warfare!, raidCooldownUntil: 99, ultimatumCooldownUntil: 99, proxyStrikeCooldownUntil: 99 } },
      { kind: 'clear_warfare_cooldowns' }
    );
    expect(s4.warfare!.raidCooldownUntil).toBe(1);
    expect(s4.warfare!.ultimatumCooldownUntil).toBe(1);
    expect(s4.warfare!.proxyStrikeCooldownUntil).toBe(1);

    const ch12 = CODEX_PAGES.find((p) => p.id === 'council')!;
    expect(ch12.sections[4].bulletsEn?.some((b) => b.includes('Counter-Ambush'))).toBe(true);
    expect(LATEST_GAME_UPDATE.version).toBe('v6.10.1');
  });
});

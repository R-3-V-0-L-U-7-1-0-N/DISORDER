import { describe, expect, it } from 'vitest';
import {
  BUTTON_HELP_CATALOG,
  InspectableElement,
  buildInspectSnapshot,
  resolveButtonHelpEntry,
} from '../../data/buttonHelpCatalog';
import { CODEX_PAGES } from '../../data/codex';
import { LATEST_GAME_UPDATE } from '../../data/updates';
import { TUTORIAL_CHAPTER_MAP } from '../../tutorial/curriculum';
import { getEffectiveOffshoreSafeWireCap } from '../bank';
import { getBulkConvoyEscortFee, getBulkManualRefreshFee } from '../bulkMarket';
import { createRaidEncounter } from '../combat';
import { getEffectiveExpandedDecreeCost, getEffectiveGodfatherDecreeCost } from '../council';
import { getRivalSabotageCost } from '../economy';
import {
  computeElasticProgressiveValue,
  computeElasticWealthCost,
  getLawPressureMultiplier,
  getRegimeInstabilityMultiplier,
} from '../elasticEconomics';
import { getGoDarkDailyUpkeep, getHeatOpsStatus } from '../heatOps';
import { getPoachVassalCost, getSponsorCrewCost } from '../syndicates';
import { createInitialState } from '../turnProcessor';
import { GameState } from '../types';
import { getBloodStatementCost, getFamilyGiftCost, getUnderworldTributeCost } from '../underworld';
import { getGatherIntelCost, getLawPerkCost, getMoleCoverTracksCost } from '../wanted';
import {
  createMafiaAmbushEncounter,
  getProxyStrikeCost,
  getWarReparationsAmount,
  getWarTruceCost,
} from '../warfare';

function mockBtn(label: string, attrs: Record<string, string | boolean> = {}): InspectableElement {
  return {
    textContent: label,
    disabled: Boolean(attrs.disabled),
    getAttribute: (k: string) => (typeof attrs[k] === 'string' ? (attrs[k] as string) : null),
    hasAttribute: (k: string) => k in attrs && attrs[k] !== false,
  };
}

describe('v5.2.0 — Elastic Contextual Economics & 100% Universal Hold-to-Inspect Coverage', () => {
  it('1. Elastic Progressive Engine scales smoothly across early, mid ($5M), ultra ($50M+) & billionaire tiers without flat ceilings', () => {
    const cSmall = computeElasticWealthCost(100_000, { floor: 10_000, graceThreshold: 300_000, baseRate: 0.02 });
    const cMid = computeElasticWealthCost(2_000_000, { floor: 10_000, graceThreshold: 300_000, baseRate: 0.02 });
    const cHigh = computeElasticWealthCost(20_000_000, { floor: 10_000, graceThreshold: 300_000, baseRate: 0.02 });
    const cBillion = computeElasticWealthCost(120_000_000, { floor: 10_000, graceThreshold: 300_000, baseRate: 0.02 });

    expect(cSmall).toBe(10_000);
    expect(cMid).toBeGreaterThan(cSmall);
    expect(cHigh).toBeGreaterThan(cMid * 4);
    expect(cBillion).toBeGreaterThan(cHigh * 3);
    expect(cBillion / 120_000_000).toBeLessThan(cMid / 2_000_000);

    const prog = computeElasticProgressiveValue(100_000_000, 0.05, { floor: 5_000 });
    expect(prog).toBeGreaterThan(3_000_000);

    expect(getLawPressureMultiplier(1, 20)).toBe(1);
    expect(getLawPressureMultiplier(5, 85)).toBeGreaterThan(1.4);
    expect(getRegimeInstabilityMultiplier(90)).toBe(0.9);
    expect(getRegimeInstabilityMultiplier(25)).toBe(1.35);
  });

  it('2. Core systems remove low flat caps for wealthy empires while preserving crisp early-game floors', () => {
    const starter = createInitialState('90d', 52001, 'medium', 'domination');
    const rich: GameState = {
      ...starter,
      day: 45,
      dirtyCash: 40_000_000,
      cleanCash: 30_000_000,
      heat: 82,
      frontLevel: 4,
      bank: { ...starter.bank, checking: 20_000_000, offshore: 50_000_000, offshoreUnlocked: true },
      wanted: { ...starter.wanted!, points: 2_100, identified: true },
      council: { ...starter.council, godfatherId: 'player', legitimacy: 32 },
      rivals: starter.rivals.map((r, i) =>
        i === 0 ? { ...r, netWorth: 15_000_000 } : r
      ),
      syndicateWorld: {
        ...starter.syndicateWorld!,
        dons: {
          ...starter.syndicateWorld!.dons,
          [starter.rivals[0].id]: {
            ...starter.syndicateWorld!.dons[starter.rivals[0].id],
            cash: 8_000_000,
            netWorth: 15_000_000,
          },
        },
      },
    };
    const megaRival = rich.rivals[0];
    const megaDon = rich.syndicateWorld!.dons[megaRival.id];

    expect(getEffectiveExpandedDecreeCost(rich, 'market_embargo', 'player')).toBeGreaterThan(500_000);
    expect(getEffectiveGodfatherDecreeCost(rich, 'bribe_precinct', 'player')).toBeGreaterThan(300_000);

    expect(getRivalSabotageCost(rich, megaRival)).toBeGreaterThan(500_000);
    expect(getSponsorCrewCost(rich, { netWorth: 200_000 })).toBeGreaterThan(500_000);
    expect(getPoachVassalCost(rich, { sponsorId: megaRival.id })).toBeGreaterThan(250_000);
    expect(getProxyStrikeCost(megaDon)).toBeGreaterThan(200_000);
    expect(getWarTruceCost(rich, megaRival.id, 'player')).toBeGreaterThan(500_000);

    const domWarRich: GameState = {
      ...rich,
      warfare: {
        ...rich.warfare!,
        activeWars: [
          {
            id: 'w-rep',
            actorA: 'player',
            actorB: megaRival.id,
            startedDay: 30,
            expiresDay: 55,
            aggressorId: 'player',
            casualtiesA: 0,
            casualtiesB: 8,
            warScoreA: 65,
            lastStrikeDay: 44,
          },
        ],
      },
    };
    expect(getWarReparationsAmount(domWarRich, megaRival.id, 'player')).toBeGreaterThan(500_000);

    const ambush = createMafiaAmbushEncounter({
      state: rich,
      attacker: megaDon,
      kind: 'assassination_hit',
      inHostileTurf: false,
      reasonAr: 'اغتيال',
      reasonEn: 'Hit',
    });
    expect(ambush.tributeCost).toBeGreaterThan(1_000_000);

    expect(getGatherIntelCost(rich, 'fbi')).toBeGreaterThan(1_000_000);
    expect(getLawPerkCost(rich, 'fixer')).toBeGreaterThan(1_000_000);
    expect(getMoleCoverTracksCost(rich, 'fbi')).toBeGreaterThan(1_000_000);
    expect(getHeatOpsStatus(rich, 'player').dossierCost).toBeGreaterThan(1_000_000);
    expect(getGoDarkDailyUpkeep(rich, 'player')).toBeGreaterThan(100_000);
    expect(getUnderworldTributeCost(rich)).toBeGreaterThan(1_000_000);
    expect(getBloodStatementCost(rich)).toBeGreaterThan(500_000);
    expect(getFamilyGiftCost(megaRival.netWorth)).toBeGreaterThan(250_000);

    const raid = createRaidEncounter(rich, 'fbi', 'مداهمة فيدرالية', 'Federal Raid', 'player');
    expect(raid.bribeCost).toBeGreaterThan(1_500_000);
    expect(getBulkConvoyEscortFee(5_000_000, 1, false)).toBeGreaterThan(90_000);
    expect(getBulkManualRefreshFee(rich)).toBeGreaterThan(200_000);
    expect(getEffectiveOffshoreSafeWireCap(rich)).toBeGreaterThanOrEqual(7_500_000);
  });

  it('3. Universal Hold-to-Inspect resolves rich bilingual help for buttons across EVERY pillar', () => {
    expect(Object.keys(BUTTON_HELP_CATALOG).length).toBeGreaterThanOrEqual(55);

    const sampleButtons: Array<[string, Record<string, string | boolean>, string]> = [
      ['+10', {}, 'market_buy'],
      ['Sell All (25)', {}, 'market_sell'],
      ['Hoard into Local Stash (15)', {}, 'market_hoard'],
      ['Collect 25 / 120', {}, 'assets_collect'],
      ['Loyalty Bonus +20% ($8,500)', {}, 'gang_bonus'],
      ['Safe Max', {}, 'bank_launder'],
      ['Unlock ($50,000 Clean/Checking)', { 'data-tour': 'bank-offshore-card' }, 'bank_offshore'],
      ['Burn Dossier Now (-$18,000)', { 'data-tour': 'heat-dossier-btn' }, 'heat_burn_dossier'],
      ['Gather Kompromat ($15,000)', {}, 'law_gather_intel'],
      ['Remote Hit (62% • $42K)', { 'data-war-field-assassination': 'marco', disabled: true, title: 'Requires Intel Lv.2+' }, 'war_assassination'],
      ['Blood Ally ($12K)', { 'data-war-blood-alliance': 'viktor' }, 'war_blood_alliance'],
      ['Sabotage ($28,000)', {}, 'council_diplomacy'],
      ['5. Market Embargo ($24,000)', {}, 'council_decree'],
      ['+1 Day', {}, 'topbar_end_day'],
    ];

    for (const [label, attrs, expectedId] of sampleButtons) {
      const entry = resolveButtonHelpEntry(mockBtn(label, attrs));
      expect(entry?.id).toBe(expectedId);
    }

    const lockedSnap = buildInspectSnapshot(
      mockBtn('Remote Hit', { 'data-war-field-assassination': 'marco', disabled: true, title: 'يتطلب الاستطلاع Lv.2+' }),
      'ar'
    );
    expect(lockedSnap?.isDisabled).toBe(true);
    expect(lockedSnap?.lockReason).toBe('يتطلب الاستطلاع Lv.2+');
  });

  it('4. Documentation Sync: Updates (v5.2.0), Codex Ch.1 & Academy Beginner/Sovereign chapters', () => {
    expect(LATEST_GAME_UPDATE.version).toBe('v6.10.1');
    const ch1 = CODEX_PAGES.find((p) => p.id === 'overview')!;
    expect((ch1.sections[0].bulletsEn ?? []).some((b) => b.includes('Elastic Contextual Economics'))).toBe(true);
    expect((ch1.sections[0].bulletsEn ?? []).some((b) => b.includes('Universal Hold-to-Inspect'))).toBe(true);
    expect(TUTORIAL_CHAPTER_MAP.beginner.subtitleEn).toContain('press & hold');
    expect(TUTORIAL_CHAPTER_MAP.sovereign.steps[7].bodyEn).toContain('Elastic Contextual Economics');
  });
});

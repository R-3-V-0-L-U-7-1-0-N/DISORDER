import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENT_CATEGORIES,
  ACHIEVEMENT_MAP,
  PROFILE_ACHIEVEMENTS,
} from '../../data/profileCatalog';
import { GAME_UPDATES, LATEST_GAME_UPDATE } from '../../data/updates';
import { createInitialState } from '../../engine/turnProcessor';
import { GameState } from '../../engine/types';
import {
  createDefaultProfile,
  evaluateLiveProfileProgress,
  getAchievementProgress,
} from '../../utils/profileManager';
import { AchievementToast } from '../AchievementToast';
import { ProfileModal } from '../ProfileModal';

const noop = () => {};

describe('v3.7.0 — 100-Achievement Empire System, Rarity Tiers, 10 Secrets & Toast Queue', () => {
  it('1. Defines exactly 100 unique achievements across 8 categories, 4 rarities, 10 secrets, preserving all 18 legacy IDs', () => {
    expect(PROFILE_ACHIEVEMENTS.length).toBe(140);
    expect(new Set(PROFILE_ACHIEVEMENTS.map((a) => a.id)).size).toBe(140);
    expect(new Set(PROFILE_ACHIEVEMENTS.map((a) => a.platformKey)).size).toBe(140);
    expect(ACHIEVEMENT_CATEGORIES.length).toBe(9); // all + 8 categories

    const secrets = PROFILE_ACHIEVEMENTS.filter((a) => a.secret);
    expect(secrets.length).toBe(14);

    const legacy18 = [
      'debt_free',
      'first_million',
      'billionaire_don',
      'industrial_baron',
      'clean_launderer',
      'ghost_operator',
      'offshore_shield',
      'godfather_chair',
      'cartel_boss_rank',
      'academy_graduate',
      'campaign_victor',
      'pure_ironman_seal',
      'cartel_war_victor',
      'city_monopolist',
      'bulk_magnate',
      'fbi_mole_master',
      'apex_alignment',
      'shadow_sovereign_r10',
    ];
    for (const id of legacy18) {
      expect(ACHIEVEMENT_MAP[id]).toBeDefined();
    }
  });

  it('2. Evaluates multi-axis achievements (Economy, Market, Industry, Gang, Mafia, Law, Mastery & Secret) in a single O(N) pass', () => {
    const base = createDefaultProfile(1_700_000_000_000);
    const init = createInitialState('90d', 37001, 'legendary', 'domination');
    const richState: GameState = {
      ...init,
      day: 55,
      dirtyCash: 300_000,
      cleanCash: 6_000_000,
      debt: 0,
      frontLevel: 5,
      cargoLevel: 5,
      precursors: 30,
      victoryGoal: 'monopoly_king',
      bank: {
        ...init.bank,
        checking: 1_000_000,
        offshore: 12_000_000,
        offshoreUnlocked: true,
        lendingContracts: [
          {
            id: 'l1',
            borrowerTier: 'cartel',
            borrowerNameAr: 'عميل',
            borrowerNameEn: 'Client',
            principal: 200_000,
            interestRate: 0.2,
            totalDue: 240_000,
            termDays: 10,
            startDay: 45,
            dueDay: 55,
            defaultRiskPct: 10,
            status: 'active',
            extensionsUsed: 0,
          },
        ],
      },
      gang: {
        ...init.gang,
        runners: 2,
        enforcers: 2,
        runnerTier: 4,
        enforcerTier: 4,
        loyalty: 100,
        hasDriver: true,
        hasLawyer: true,
        hasSafeHouse: true,
        hasFakePassport: true,
        hasEscapeVehicle: true,
        armoryLevel: 5,
        ammoDepotLevel: 5,
        arsenal: {
          ...init.gang.arsenal!,
          sniper_50: { qty: 2, ammo: 10, condition: 100 },
          rpg_7: { qty: 1, ammo: 4, condition: 100 },
        },
      },
      assets: [
        {
          id: 'a1',
          typeId: 'cocaine_refinery',
          cityId: 'medellin',
          commodityId: 'cocaine',
          tier: 4,
          method: 'shell_cover',
          methodCooldownUntil: 0,
          inputContract: 'shell_import',
          cycleProgress: 0,
          retoolDaysLeft: 0,
          storedQty: 10,
          storedAvgCost: 100,
          storedPurity: 98,
          assetHeat: 5,
          garrison: 0,
          mothballed: false,
          sealedDaysLeft: 0,
          investedCapEx: 250_000,
        },
      ],
      thirst: { bronx: { cocaine: 85 } },
      bulkMarket: { ...init.bulkMarket!, completedCount: 16 },
      wanted: {
        ...init.wanted!,
        identified: false,
        timesArrested: 0,
        calmStreakDays: 18,
        hasWiretapNetwork: true,
        hasMediaFixer: true,
        hasIronNerve: true,
        compromisedOfficials: [
          { agency: 'fbi', untilDay: 70, strength: 0.4 },
          { agency: 'interpol', untilDay: 70, strength: 0.4 },
        ],
      },
      underworldRep: { ...init.underworldRep!, score: 1500 },
      reputation: { ...init.reputation!, rank: 10, rp: 15000 },
      ledger: {
        ...init.ledger!,
        stats: {
          ...init.ledger!.stats,
          totalRealizedProfit: 6_000_000,
          totalTradeRevenue: 30_000_000,
          totalPassiveIncome: 1_200_000,
          totalBankYield: 150_000,
          totalLaunderFees: 0,
          totalLoansBorrowed: 0,
          firefightsWon: 12,
          firefightsLost: 0,
        },
      },
      gameOver: true,
      victory: true,
    };

    const evaluated = evaluateLiveProfileProgress(base, richState, {
      sandboxUsed: false,
      rewindUsed: false,
      academyCompletedCount: 5,
    });

    // Spot-check every axis including secrets!
    expect(evaluated.unlockedAchievements.shadow_banker).toBeDefined();
    expect(evaluated.unlockedAchievements.lending_syndicate).toBeDefined();
    expect(evaluated.unlockedAchievements.drought_architect).toBeDefined();
    expect(evaluated.unlockedAchievements.maritime_armada).toBeDefined();
    expect(evaluated.unlockedAchievements.tier4_apex_lab).toBeDefined();
    expect(evaluated.unlockedAchievements.pure_chemist).toBeDefined();
    expect(evaluated.unlockedAchievements.flawless_commander).toBeDefined();
    expect(evaluated.unlockedAchievements.inner_circle).toBeDefined();
    expect(evaluated.unlockedAchievements.heavy_ordnance).toBeDefined();
    expect(evaluated.unlockedAchievements.zurich_citadel).toBeDefined();
    expect(evaluated.unlockedAchievements.intel_trinity).toBeDefined();
    expect(evaluated.unlockedAchievements.legendary_ironman).toBeDefined();
    expect(evaluated.unlockedAchievements.speedrun_don).toBeDefined();
    expect(evaluated.unlockedAchievements.goal_specialist).toBeDefined();
    expect(evaluated.unlockedAchievements.secret_untouchable_apex).toBeDefined();
    expect(evaluated.unlockedAchievements.secret_no_loan_shark).toBeDefined();
    expect(evaluated.unlockedAchievements.secret_pure_dirty).toBeDefined();
    expect(evaluated.unlockedAchievements.secret_lone_wolf).toBeDefined();
    expect(evaluated.unlockedAchievements.secret_ghost_victory).toBeDefined();

    // Locked secret achievements never leak progress bars
    expect(getAchievementProgress('secret_world_traveler', init, 0)).toBeNull();
    // Standard numeric achievements return accurate progress
    expect(getAchievementProgress('precursor_dealer', { ...init, precursors: 10 }, 0)?.pct).toBe(40);
  });

  it('3. Renders 100-Achievement Browser with Rarity pills, 8 Categories, Search, Spoiler-Protected Secrets & Queued Toast', () => {
    const profile = { ...createDefaultProfile(), characterName: 'El Patron' };
    const htmlAr = renderToStaticMarkup(
      <ProfileModal
        open={true}
        lang="ar"
        profile={profile}
        initialTab="achievements"
        onClose={noop}
        onUpdateProfile={noop}
        onDeleteLocalProfile={noop}
      />
    );
    expect(htmlAr).toContain('data-achievements-overview="true"');
    expect(htmlAr).toContain('data-rarity-filters="true"');
    expect(htmlAr).toContain('data-achievement-categories="true"');
    expect(htmlAr).toContain('data-achievement-search="true"');
    expect(htmlAr).toContain('0 / 140');
    expect(htmlAr).toContain('إنجاز سرّي ???');
    expect(htmlAr).not.toContain('زيارة 12 مدينة عالمية');

    const toastHtml = renderToStaticMarkup(
      <AchievementToast
        achievement={ACHIEVEMENT_MAP.legendary_ironman}
        queueRemaining={3}
        lang="en"
        onOpenAchievements={noop}
        onDismiss={noop}
      />
    );
    expect(toastHtml).toContain('MYTHIC');
    expect(toastHtml).toContain('+3 more unlocked');

    expect(LATEST_GAME_UPDATE.version).toBe('v6.10.0');
    expect(GAME_UPDATES.filter((u) => u.badgeEn === 'LATEST').length).toBe(1);
  });
});

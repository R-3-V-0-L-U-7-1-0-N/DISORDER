import { beforeEach, describe, expect, it } from 'vitest';
import {
  BADGE_MAP,
  PROFILE_ACHIEVEMENTS,
  isBadgeUnlocked,
} from '../../data/profileCatalog';
import { getCosmeticStorePrice } from '../../data/storeCatalog';
import { advanceDays, createInitialState } from '../../engine/turnProcessor';
import { GameState } from '../../engine/types';
import {
  cloudWalletRowToState,
  mergeCloudWithLocalProfile,
} from '../cloudProfileService';
import { advanceMultiDaysWithHistory } from '../dayRewind';
import { showRewardedAdPlacement } from '../monetizationBridge';
import {
  createDefaultProfile,
  evaluateLiveProfileProgress,
  exportProfileJson,
  importProfileJson,
} from '../profileManager';
import {
  MAX_EXPANDED_MANUAL_SLOTS,
  isCrisisLocked,
  loadFromManualSlot,
  readManualSlots,
  saveToManualSlot,
} from '../saveManager';
import {
  consumeDoubleRunToken,
  consumeSecondChanceToken,
  consumeUsernameRenameToken,
  createDefaultWallet,
  getMaxManualSaveSlots,
  mergeWalletStates,
  normalizeWalletState,
} from '../walletManager';

function installMemoryStorage() {
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
}

describe('Waves 1–4 Regression Seal — Security, Store, Crisis Locks, Achievements & Cloud Wallet', () => {
  beforeEach(() => {
    installMemoryStorage();
  });

  it('1. Wave 1: Rewarded ads fail closed when native SDK is absent and DEV simulation is disabled', async () => {
    const res = await showRewardedAdPlacement('daily_diamond_vault', {
      allowDevSimulation: false,
    });
    expect(res.ok).toBe(false);
    expect(res.rewarded).toBe(false);
  });

  it('2. Wave 1: importProfileJson strips forged wallet balances, cosmetic SKUs & paid entitlements', () => {
    const base = createDefaultProfile();
    const forged = {
      ...base,
      entitlements: ['bl_admin_pass', 'disorder_founder_pack'],
      wallet: {
        ...createDefaultWallet(),
        coins: 999_999,
        diamonds: 999_999,
        rewindTickets: 500,
        purchasedCosmeticSkus: ['bl_banner_eclipse_diamond', 'bl_frame_eclipse_diamond'],
      },
      preferences: {
        ...base.preferences,
        wallet: {
          ...createDefaultWallet(),
          coins: 999_999,
          diamonds: 999_999,
          purchasedCosmeticSkus: ['bl_banner_eclipse_diamond'],
        },
      },
    };

    const imported = importProfileJson(exportProfileJson(forged));
    expect(imported).not.toBeNull();
    expect(imported!.entitlements).toEqual([]);
    const importedWallet = normalizeWalletState(
      imported!.wallet ?? imported!.preferences?.wallet
    );
    expect(importedWallet.diamonds).toBe(0);
    expect(importedWallet.coins).toBe(150);
    expect(importedWallet.purchasedCosmeticSkus).toEqual([]);
  });

  it('3. Wave 1: cloud_automator_badge SKU is isolated from bl_premium_pass & $1B badge requires black_billionaire', () => {
    const automator = BADGE_MAP.cloud_automator_badge;
    expect(automator).toBeDefined();
    expect(automator.skuId).toBe('bl_badge_cloud_automator');
    expect(getCosmeticStorePrice(automator)).toBeNull();
    expect(isBadgeUnlocked(automator, {}, ['bl_premium_pass'])).toBe(true);
    expect(isBadgeUnlocked(automator, {}, [])).toBe(false);

    const billionBadge = BADGE_MAP.billionaire_club;
    expect(billionBadge).toBeDefined();
    expect(billionBadge.requiredAchievementId).toBe('black_billionaire');
  });

  it('4. Wave 1: Store consumables (save slots 5..10, secondChance, doubleRun, renameToken) work end-to-end', () => {
    const baseState = createInitialState('90d', 77101, 'medium');

    // Dynamic manual save slots expand cleanly from 5 up to 10
    const expandedWallet = { ...createDefaultWallet(), extraSaveSlots: 5 };
    expect(getMaxManualSaveSlots(expandedWallet)).toBe(MAX_EXPANDED_MANUAL_SLOTS);
    expect(readManualSlots(10)).toHaveLength(10);

    const saveRes = saveToManualSlot(8, baseState, 'Slot Nine Test', false, 10);
    expect(saveRes.ok).toBe(true);
    const loadRes = loadFromManualSlot(8, 10);
    expect(loadRes.ok).toBe(true);
    expect(loadRes.envelope?.meta.label).toBe('Slot Nine Test');

    // Atomic token consumers decrement and fail cleanly at 0
    const wWithTokens = {
      ...createDefaultWallet(),
      secondChanceTokens: 1,
      doubleRunTokens: 1,
      usernameRenameTokens: 1,
    };
    const sc1 = consumeSecondChanceToken(wWithTokens);
    expect(sc1.ok).toBe(true);
    expect(sc1.wallet.secondChanceTokens).toBe(0);
    expect(consumeSecondChanceToken(sc1.wallet).ok).toBe(false);

    const rn1 = consumeUsernameRenameToken(wWithTokens);
    expect(rn1.ok).toBe(true);
    expect(rn1.wallet.usernameRenameTokens).toBe(0);
    expect(consumeUsernameRenameToken(rn1.wallet).ok).toBe(false);

    const dr1 = consumeDoubleRunToken(wWithTokens);
    expect(dr1.ok).toBe(true);
    expect(dr1.wallet.doubleRunTokens).toBe(0);

    // evaluateLiveProfileProgress consumes doubleRunTokens on gameOver and doubles run XP & Coins
    const wonState: GameState = {
      ...baseState,
      day: 30,
      gameOver: true,
      victory: true,
    };
    const pNoToken = evaluateLiveProfileProgress(createDefaultProfile(), wonState, {
      sandboxUsed: false,
      rewindUsed: true,
      academyCompletedCount: 0,
    });
    const baseWithDouble = createDefaultProfile();
    baseWithDouble.wallet = { ...createDefaultWallet(), doubleRunTokens: 1 };
    baseWithDouble.preferences = { ...baseWithDouble.preferences, wallet: baseWithDouble.wallet };

    const pWithDouble = evaluateLiveProfileProgress(baseWithDouble, wonState, {
      sandboxUsed: false,
      rewindUsed: true,
      academyCompletedCount: 0,
    });
    expect(pWithDouble.wallet!.doubleRunTokens).toBe(0);
    expect(pWithDouble.career.careerXp).toBeGreaterThan(pNoToken.career.careerXp);
    expect(pWithDouble.wallet!.coins).toBeGreaterThan(pNoToken.wallet!.coins);
  });

  it('5. Wave 2: pendingUltimatum locks manual saves (isCrisisLocked) and stops multi-day fast-forward', () => {
    const base = createInitialState('90d', 77102, 'medium', 'domination');
    const withUlt: GameState = {
      ...base,
      day: 12,
      warfare: {
        ...base.warfare!,
        pendingUltimatum: {
          id: 'ult-test-1',
          fromRivalId: base.rivals[0].id,
          fromNameAr: base.rivals[0].nameAr,
          fromNameEn: base.rivals[0].nameEn,
          cityId: base.cityId,
          demandCash: 25_000,
          issuedDay: 12,
          deadlineDay: 14,
          reasonAr: 'إنذار تجريبي',
          reasonEn: 'Test ultimatum',
        },
      },
    };

    expect(isCrisisLocked(withUlt)).toBe(true);
    const stepRes = advanceMultiDaysWithHistory(withUlt, 7, (s) => advanceDays(s, 1));
    expect(stepRes.nextState.day).toBe(12);
    expect(stepRes.capturedDays).toHaveLength(0);
  });

  it('6. Wave 3: stash_bust_survivor requires an actual stash_bust & sovereign_collector_75 triggers via Academy', () => {
    const base = createInitialState('90d', 77103, 'medium');
    const hotStashState: GameState = {
      ...base,
      day: 15,
      heat: 85,
      stashHouses: {
        bronx: {
          cityId: 'bronx',
          level: 1,
          capacity: 350,
          dailyUpkeep: 160,
          items: {},
          ownerId: 'player',
        },
      },
    };

    const noBustProfile = evaluateLiveProfileProgress(createDefaultProfile(), hotStashState, {
      sandboxUsed: false,
      rewindUsed: false,
      academyCompletedCount: 0,
    });
    expect(noBustProfile.unlockedAchievements.stash_bust_survivor).toBeUndefined();

    const actualBustState: GameState = {
      ...hotStashState,
      ledger: {
        ...hotStashState.ledger!,
        entries: [
          {
            id: 'bust-1',
            day: 15,
            category: 'gang',
            kind: 'stash_bust',
            cityId: 'bronx',
            titleAr: 'كبسة مخزن',
            titleEn: 'Stash Bust',
          },
        ],
      },
    };
    const bustProfile = evaluateLiveProfileProgress(createDefaultProfile(), actualBustState, {
      sandboxUsed: false,
      rewindUsed: false,
      academyCompletedCount: 0,
    });
    expect(bustProfile.unlockedAchievements.stash_bust_survivor).toBeDefined();

    // Pre-populate 74 achievements (excluding academy_graduate & sovereign_collector_75)
    const almost75 = createDefaultProfile();
    const seedIds = PROFILE_ACHIEVEMENTS.map((a) => a.id)
      .filter((id) => id !== 'academy_graduate' && id !== 'sovereign_collector_75')
      .slice(0, 74);
    for (const id of seedIds) {
      almost75.unlockedAchievements[id] = { unlockedAt: Date.now(), runDay: 1 };
    }
    const afterAcademy = evaluateLiveProfileProgress(almost75, base, {
      sandboxUsed: false,
      rewindUsed: false,
      academyCompletedCount: 5,
      isOnline: true,
    });
    expect(afterAcademy.unlockedAchievements.academy_graduate).toBeDefined();
    expect(afterAcademy.unlockedAchievements.sovereign_collector_75).toBeDefined();
  });

  it('7. Wave 4: cloudWalletRowToState & mergeCloudWithLocalProfile enforce server wallet authority and bannerId sync', () => {
    const local = createDefaultProfile();
    local.syncVersion = 1;
    local.bannerId = 'velvet_obsidian';
    local.wallet = {
      ...createDefaultWallet(),
      coins: 999_999,
      diamonds: 999_999,
      purchasedCosmeticSkus: ['bl_banner_eclipse_diamond'],
    };

    const serverWalletRow = {
      coins: 320,
      diamonds: 45,
      rewind_tickets: 3,
      ad_skip_tickets: 1,
      second_chance_tokens: 2,
      double_run_tokens: 1,
      username_rename_tokens: 1,
      extra_save_slots: 2,
      purchased_cosmetic_skus: ['bl_banner_tokyo_cyber'],
      streak_day: 4,
      last_streak_date: '2026-12-25',
      daily_date_key: '2026-12-25',
      free_coins_ads_watched: 2,
      diamond_ads_watched: 1,
      diamond_contract_claimed: true,
    };

    const parsed = cloudWalletRowToState(serverWalletRow);
    expect(parsed).not.toBeNull();
    expect(parsed!.diamonds).toBe(45);
    expect(parsed!.extraSaveSlots).toBe(2);
    expect(parsed!.usernameRenameTokens).toBe(1);

    const merged = mergeCloudWithLocalProfile(
      local,
      {
        id: 'uid-test-1',
        username: 'el_patron_99',
        sync_version: 5,
        preferences: {
          autoResumeLastRun: true,
          bannerId: 'tokyo_cyber_rain',
        },
      },
      ['bl_banner_tokyo_cyber'],
      'username',
      serverWalletRow
    );

    // Server user_wallets overrides tampered local balances & SKUs
    expect(merged.wallet!.diamonds).toBe(45);
    expect(merged.wallet!.coins).toBe(320);
    expect(merged.wallet!.purchasedCosmeticSkus).toEqual(['bl_banner_tokyo_cyber']);
    // Top-level bannerId syncs cleanly from cloud preferences.bannerId
    expect(merged.bannerId).toBe('tokyo_cyber_rain');

    // Also verify mergeWalletStates with cloudAuthoritative ignores local inflation
    const authMerged = mergeWalletStates(
      local.wallet,
      parsed!,
      false,
      Date.now(),
      { cloudAuthoritative: true }
    );
    expect(authMerged.diamonds).toBe(45);
    expect(authMerged.purchasedCosmeticSkus).toEqual(['bl_banner_tokyo_cyber']);
  });
});

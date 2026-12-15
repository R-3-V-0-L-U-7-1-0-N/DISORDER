import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  ADMIN_PASS_SKU,
  BADGE_MAP,
  MAX_EQUIPPED_BADGES,
  PROFILE_AVATARS,
  PROFILE_BADGES,
  PROFILE_FRAMES,
  PROFILE_TITLES,
  hasAdminAccess,
  isBadgeUnlocked,
  isCosmeticUnlocked,
} from '../../data/profileCatalog';
import { GAME_UPDATES, LATEST_GAME_UPDATE } from '../../data/updates';
import { createInitialState } from '../../engine/turnProcessor';
import {
  hasPremiumUsernameChange,
  mergeCloudWithLocalProfile,
} from '../../utils/cloudProfileService';
import {
  createDefaultProfile,
  exportProfileJson,
  formatBossCardText,
  hydrateProfile,
  importProfileJson,
} from '../../utils/profileManager';
import { GameOverModal } from '../GameOverModal';
import { MainMenu } from '../MainMenu';
import { ProfileModal } from '../ProfileModal';

const noop = () => {};

describe('v3.8.0 — Profile Badges System (12 Badges) & Server-Authoritative ADMIN Pass', () => {
  it('1. Defines 12 unique badges across Official, Earned & Premium tiers and unlocks all cosmetics/badges via bl_admin_pass', () => {
    expect(PROFILE_BADGES.length).toBe(12);
    expect(new Set(PROFILE_BADGES.map((b) => b.id)).size).toBe(12);
    expect(PROFILE_BADGES.filter((b) => b.tier === 'official').length).toBe(5);
    expect(PROFILE_BADGES.filter((b) => b.tier === 'earned').length).toBe(5);
    expect(PROFILE_BADGES.filter((b) => b.tier === 'premium').length).toBe(2);

    const adminEnts = [ADMIN_PASS_SKU];
    expect(hasAdminAccess(adminEnts)).toBe(true);
    expect(hasAdminAccess([])).toBe(false);
    expect(hasPremiumUsernameChange(adminEnts)).toBe(true);

    // ADMIN unlocks EVERY avatar, title, frame, and badge (official, earned & premium)
    for (const av of PROFILE_AVATARS) {
      expect(isCosmeticUnlocked(av, {}, adminEnts)).toBe(true);
    }
    for (const ti of PROFILE_TITLES) {
      expect(isCosmeticUnlocked(ti, {}, adminEnts)).toBe(true);
    }
    for (const fr of PROFILE_FRAMES) {
      expect(isCosmeticUnlocked(fr, {}, adminEnts)).toBe(true);
    }
    for (const bd of PROFILE_BADGES) {
      expect(isBadgeUnlocked(bd, {}, adminEnts)).toBe(true);
    }

    // Normal player without entitlements/achievements cannot unlock official, earned, or premium badges
    expect(isBadgeUnlocked(BADGE_MAP.admin, {}, [])).toBe(false);
    expect(isBadgeUnlocked(BADGE_MAP.pure_ironman, {}, [])).toBe(false);
    expect(isBadgeUnlocked(BADGE_MAP.vip_patron, {}, [])).toBe(false);
    // Unlocking the linked achievement grants the earned badge cleanly
    expect(isBadgeUnlocked(BADGE_MAP.pure_ironman, { pure_ironman_seal: { unlockedAt: 1, runDay: 90 } }, [])).toBe(true);
  });

  it('2. Security Seal: strips forged bl_admin_pass & official/premium badges from JSON imports, while auto-pinning ADMIN on verified cloud sync', () => {
    const adminProfile = hydrateProfile({
      ...createDefaultProfile(),
      accountMode: 'linked',
      authProvider: 'email',
      username: 'revolution',
      characterName: 'Revolution',
      avatarId: 'blood_emperor',
      frameId: 'godfather_gold',
      titleId: 'crimson_sovereign',
      entitlements: [ADMIN_PASS_SKU],
      badgeIds: ['admin', 'founder', 'vip_patron', 'bug_hunter'],
    });
    expect(adminProfile.avatarId).toBe('blood_emperor');
    expect(adminProfile.frameId).toBe('godfather_gold');
    expect(adminProfile.titleId).toBe('crimson_sovereign');
    // Strictly capped at MAX_EQUIPPED_BADGES (3)
    expect(adminProfile.badgeIds).toEqual(['admin', 'founder', 'vip_patron']);
    expect(adminProfile.badgeIds.length).toBe(MAX_EQUIPPED_BADGES);
    expect(formatBossCardText(adminProfile, 'en')).toContain('ADMIN');

    // Unsigned JSON import must strip bl_admin_pass & drop unverified admin/premium badges & cosmetics!
    const imported = importProfileJson(exportProfileJson(adminProfile));
    expect(imported).not.toBeNull();
    expect(imported!.entitlements).toEqual([]);
    expect(imported!.badgeIds).toEqual([]);
    expect(imported!.avatarId).toBe('noir_fedora');
    expect(imported!.frameId).toBe('obsidian_matte');

    // Verified cloud sync with bl_admin_pass auto-equips the ADMIN badge on first login
    const merged = mergeCloudWithLocalProfile(
      createDefaultProfile(),
      { id: 'admin-uuid', username: 'revolution', sync_version: 2 },
      [ADMIN_PASS_SKU],
      'username'
    );
    expect(hasAdminAccess(merged.entitlements)).toBe(true);
    expect(merged.badgeIds).toContain('admin');
  });

  it('3. Renders ADMIN badge & Profile Badges across ProfileModal (Identity/Account), MainMenu & GameOverModal in EN & AR', () => {
    const adminProfile = hydrateProfile({
      ...createDefaultProfile(),
      accountMode: 'linked',
      authProvider: 'email',
      username: 'revolution',
      characterName: 'Revolution',
      entitlements: [ADMIN_PASS_SKU],
      badgeIds: ['admin', 'founder'],
    });
    const state = {
      ...createInitialState('90d', 38001, 'legendary'),
      gameOver: true,
      victory: true,
    };

    const idHtml = renderToStaticMarkup(
      <ProfileModal
        open={true}
        lang="en"
        profile={adminProfile}
        initialTab="identity"
        onClose={noop}
        onUpdateProfile={noop}
        onDeleteLocalProfile={noop}
      />
    );
    expect(idHtml).toContain('data-admin-access-pill="true"');
    expect(idHtml).toContain('data-profile-badges="true"');
    expect(idHtml).toContain('data-profile-badge="admin"');
    expect(idHtml).toContain('data-badge-tier-filters="true"');
    expect(idHtml).toContain('data-badge-option="admin"');
    expect(idHtml).toContain('ADMIN');
    expect(idHtml).not.toContain('OWNER');

    const accHtml = renderToStaticMarkup(
      <ProfileModal
        open={true}
        lang="en"
        profile={adminProfile}
        initialTab="account"
        onClose={noop}
        onUpdateProfile={noop}
        onDeleteLocalProfile={noop}
      />
    );
    expect(accHtml).toContain('ADMIN • UNLIMITED');

    const menuHtml = renderToStaticMarkup(
      <MainMenu
        localState={state}
        lang="en"
        uiTheme="classic"
        profile={adminProfile}
        tutorialCompletedCount={5}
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
    expect(menuHtml).toContain('data-profile-badge="admin"');

    const goHtml = renderToStaticMarkup(
      <GameOverModal
        state={state}
        lang="ar"
        myActorId="player"
        isOnline={false}
        profile={adminProfile}
        pureIronman={true}
        onContinueEndless={noop}
        onRestartOrLeave={noop}
        onReturnToMainMenu={noop}
      />
    );
    expect(goHtml).toContain('data-profile-badge="admin"');
    expect(goHtml).toContain('إدارة');

    expect(LATEST_GAME_UPDATE.version).toBe('v3.8.0');
    expect(GAME_UPDATES.filter((u) => u.badgeEn === 'LATEST').length).toBe(1);
  });
});

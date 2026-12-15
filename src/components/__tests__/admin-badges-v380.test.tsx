import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  ADMIN_PASS_SKU,
  BADGE_MAP,
  MAX_EQUIPPED_BADGES,
  PROFILE_AVATARS,
  PROFILE_BADGES,
  PROFILE_FRAMES,
  PROFILE_NAME_STYLES,
  PROFILE_TITLES,
  hasAdminAccess,
  isBadgeUnlocked,
  isCosmeticUnlocked,
  isNameStyleUnlocked,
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
import { ProfileAvatar } from '../ProfileAvatar';
import { ProfileModal } from '../ProfileModal';

const noop = () => {};

describe('v3.8.1 — Outer-Only Avatar Glow, 12 Premium Name Styles, 24 Lore Badges & ADMIN Pass', () => {
  it('1. Defines 24 lore-accurate badges (1 Official ADMIN, 20 Earned, 3 Premium) & 12 Premium Name Styles unlocked via bl_admin_pass', () => {
    expect(PROFILE_BADGES.length).toBe(24);
    expect(new Set(PROFILE_BADGES.map((b) => b.id)).size).toBe(24);
    expect(PROFILE_BADGES.filter((b) => b.tier === 'official').length).toBe(1);
    expect(PROFILE_BADGES.filter((b) => b.tier === 'earned').length).toBe(20);
    expect(PROFILE_BADGES.filter((b) => b.tier === 'premium').length).toBe(3);
    expect(BADGE_MAP.bug_hunter).toBeUndefined();

    expect(PROFILE_NAME_STYLES.length).toBe(13); // 1 default + 12 artistic Premium
    expect(PROFILE_NAME_STYLES.filter((s) => s.tier === 'premium').length).toBe(12);

    const adminEnts = [ADMIN_PASS_SKU];
    expect(hasAdminAccess(adminEnts)).toBe(true);
    expect(hasAdminAccess([])).toBe(false);
    expect(hasPremiumUsernameChange(adminEnts)).toBe(true);

    for (const av of PROFILE_AVATARS) expect(isCosmeticUnlocked(av, {}, adminEnts)).toBe(true);
    for (const ti of PROFILE_TITLES) expect(isCosmeticUnlocked(ti, {}, adminEnts)).toBe(true);
    for (const fr of PROFILE_FRAMES) expect(isCosmeticUnlocked(fr, {}, adminEnts)).toBe(true);
    for (const bd of PROFILE_BADGES) expect(isBadgeUnlocked(bd, {}, adminEnts)).toBe(true);
    for (const ns of PROFILE_NAME_STYLES) expect(isNameStyleUnlocked(ns, adminEnts)).toBe(true);

    // Normal player cannot unlock premium name styles or locked badges without entitlements/achievements
    expect(isNameStyleUnlocked(PROFILE_NAME_STYLES[1], [])).toBe(false);
    expect(isBadgeUnlocked(BADGE_MAP.admin, {}, [])).toBe(false);
    expect(isBadgeUnlocked(BADGE_MAP.pure_ironman, {}, [])).toBe(false);
    expect(isBadgeUnlocked(BADGE_MAP.vip_patron, {}, [])).toBe(false);
    expect(
      isBadgeUnlocked(BADGE_MAP.pure_ironman, { pure_ironman_seal: { unlockedAt: 1, runDay: 90 } }, [])
    ).toBe(true);
  });

  it('2. Security Seal: strips forged bl_admin_pass, premium name styles & badges from JSON imports, while auto-pinning ADMIN on verified cloud sync', () => {
    const adminProfile = hydrateProfile({
      ...createDefaultProfile(),
      accountMode: 'linked',
      authProvider: 'email',
      username: 'revolution',
      characterName: 'Revolution',
      avatarId: 'blood_emperor',
      frameId: 'godfather_gold',
      titleId: 'crimson_sovereign',
      nameStyleId: 'liquid_gold',
      entitlements: [ADMIN_PASS_SKU],
      badgeIds: ['admin', 'godfather_seal', 'vip_patron', 'pure_ironman'],
    });
    expect(adminProfile.nameStyleId).toBe('liquid_gold');
    expect(adminProfile.badgeIds).toEqual(['admin', 'godfather_seal', 'vip_patron']);
    expect(adminProfile.badgeIds.length).toBe(MAX_EQUIPPED_BADGES);
    expect(formatBossCardText(adminProfile, 'en')).toContain('ADMIN');

    // Unsigned JSON import strips bl_admin_pass & reverts locked nameStyleId/badges/cosmetics
    const imported = importProfileJson(exportProfileJson(adminProfile));
    expect(imported).not.toBeNull();
    expect(imported!.entitlements).toEqual([]);
    expect(imported!.badgeIds).toEqual([]);
    expect(imported!.nameStyleId).toBe('classic_noir');
    expect(imported!.avatarId).toBe('noir_fedora');

    const merged = mergeCloudWithLocalProfile(
      createDefaultProfile(),
      { id: 'admin-uuid', username: 'revolution', sync_version: 2 },
      [ADMIN_PASS_SKU],
      'username'
    );
    expect(hasAdminAccess(merged.entitlements)).toBe(true);
    expect(merged.badgeIds).toContain('admin');
  });

  it('3. Renders outer-only avatar halo (z-0 behind portrait), StyledCharacterName & 24-Badge Gallery across ProfileModal, MainMenu & GameOverModal', () => {
    const avatarHtml = renderToStaticMarkup(
      <ProfileAvatar avatarId="noir_fedora" frameId="godfather_gold" size="lg" />
    );
    expect(avatarHtml).toContain('data-frame-outer-glow="true"');
    expect(avatarHtml).toContain('bl-frame-shimmer');
    expect(avatarHtml).not.toContain('drop-shadow(0 0 6px');

    const adminProfile = hydrateProfile({
      ...createDefaultProfile(),
      accountMode: 'linked',
      authProvider: 'email',
      username: 'revolution',
      characterName: 'Revolution',
      nameStyleId: 'crimson_bloodline',
      entitlements: [ADMIN_PASS_SKU],
      badgeIds: ['admin', 'godfather_seal'],
    });
    const state = {
      ...createInitialState('90d', 38101, 'legendary'),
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
    expect(idHtml).toContain('data-name-styles-gallery="true"');
    expect(idHtml).toContain('data-character-name-style="crimson_bloodline"');
    expect(idHtml).toContain('data-badge-option="godfather_seal"');
    expect(idHtml).not.toContain('OWNER');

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
    expect(menuHtml).toContain('data-character-name-style="crimson_bloodline"');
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
    expect(goHtml).toContain('data-character-name-style="crimson_bloodline"');
    expect(goHtml).toContain('إدارة');

    expect(LATEST_GAME_UPDATE.version).toBe('v3.8.1');
    expect(GAME_UPDATES.filter((u) => u.badgeEn === 'LATEST').length).toBe(1);
  });
});

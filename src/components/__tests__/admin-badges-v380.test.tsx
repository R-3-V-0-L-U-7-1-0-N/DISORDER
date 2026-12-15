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

describe('v3.8.2 — True Outer-Only LED Neon Frames, 12 Bespoke Premium Name Fonts & 24 Lore Badges', () => {
  it('1. Defines 24 lore badges & 12 distinct bespoke Premium font families (not mere color swaps) unlocked via bl_admin_pass', () => {
    expect(PROFILE_BADGES.length).toBe(24);
    expect(new Set(PROFILE_BADGES.map((b) => b.id)).size).toBe(24);
    expect(PROFILE_BADGES.filter((b) => b.tier === 'official').length).toBe(1);
    expect(PROFILE_BADGES.filter((b) => b.tier === 'earned').length).toBe(20);
    expect(PROFILE_BADGES.filter((b) => b.tier === 'premium').length).toBe(3);
    expect(BADGE_MAP.bug_hunter).toBeUndefined();

    // 1 default + 12 distinct Premium font architectures (every Premium style has its own unique fontFamily!)
    expect(PROFILE_NAME_STYLES.length).toBe(13);
    expect(PROFILE_NAME_STYLES.filter((s) => s.tier === 'premium').length).toBe(12);
    const uniqueFonts = new Set(PROFILE_NAME_STYLES.map((s) => s.fontFamily));
    expect(uniqueFonts.size).toBe(13);

    const adminEnts = [ADMIN_PASS_SKU];
    expect(hasAdminAccess(adminEnts)).toBe(true);
    expect(hasAdminAccess([])).toBe(false);
    expect(hasPremiumUsernameChange(adminEnts)).toBe(true);

    for (const av of PROFILE_AVATARS) expect(isCosmeticUnlocked(av, {}, adminEnts)).toBe(true);
    for (const ti of PROFILE_TITLES) expect(isCosmeticUnlocked(ti, {}, adminEnts)).toBe(true);
    for (const fr of PROFILE_FRAMES) expect(isCosmeticUnlocked(fr, {}, adminEnts)).toBe(true);
    for (const bd of PROFILE_BADGES) expect(isBadgeUnlocked(bd, {}, adminEnts)).toBe(true);
    for (const ns of PROFILE_NAME_STYLES) expect(isNameStyleUnlocked(ns, adminEnts)).toBe(true);

    expect(isNameStyleUnlocked(PROFILE_NAME_STYLES[1], [])).toBe(false);
    expect(isBadgeUnlocked(BADGE_MAP.admin, {}, [])).toBe(false);
    expect(isBadgeUnlocked(BADGE_MAP.pure_ironman, {}, [])).toBe(false);
    expect(
      isBadgeUnlocked(BADGE_MAP.pure_ironman, { pure_ironman_seal: { unlockedAt: 1, runDay: 90 } }, [])
    ).toBe(true);
  });

  it('2. Security Seal: strips forged bl_admin_pass & maps legacy v3.8.1 nameStyleId aliases cleanly', () => {
    const adminProfile = hydrateProfile({
      ...createDefaultProfile(),
      accountMode: 'linked',
      authProvider: 'email',
      username: 'revolution',
      characterName: 'Revolution',
      avatarId: 'blood_emperor',
      frameId: 'godfather_gold',
      titleId: 'crimson_sovereign',
      nameStyleId: 'godfather_gothic',
      entitlements: [ADMIN_PASS_SKU],
      badgeIds: ['admin', 'godfather_seal', 'vip_patron', 'pure_ironman'],
    });
    expect(adminProfile.nameStyleId).toBe('godfather_gothic');
    expect(adminProfile.badgeIds).toEqual(['admin', 'godfather_seal', 'vip_patron']);
    expect(adminProfile.badgeIds.length).toBe(MAX_EQUIPPED_BADGES);
    expect(formatBossCardText(adminProfile, 'en')).toContain('ADMIN');

    // Legacy alias migrates seamlessly for authorized users
    const migrated = hydrateProfile({
      ...adminProfile,
      nameStyleId: 'liquid_gold',
    });
    expect(migrated.nameStyleId).toBe('imperial_roman');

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

  it('3. Renders rear z-0 outer-only LED neon frame silhouette (zero invalid rgba suffix & zero foreground inward shadow) + bespoke font typography across Profile, Menu & Game Over', () => {
    const avatarHtml = renderToStaticMarkup(
      <ProfileAvatar avatarId="noir_fedora" frameId="godfather_gold" size="lg" />
    );
    expect(avatarHtml).toContain('data-frame-outer-neon="godfather_gold"');
    expect(avatarHtml).toContain('bl-frame-shimmer');
    expect(avatarHtml).toContain('--bl-frame-glow:rgba(245,185,66,0.45)');
    expect(avatarHtml).not.toContain('rgba(245,185,66,0.45)66');

    // Static glow frame (no animation) gets valid outer drop-shadow on z-0 layer
    const staticGlowHtml = renderToStaticMarkup(
      <ProfileAvatar avatarId="noir_fedora" frameId="cartel_chains" size="md" />
    );
    expect(staticGlowHtml).toContain('data-frame-outer-neon="cartel_chains"');
    expect(staticGlowHtml).toContain('drop-shadow(0 0 7px rgba(244,63,94,0.42))');

    const adminProfile = hydrateProfile({
      ...createDefaultProfile(),
      accountMode: 'linked',
      authProvider: 'email',
      username: 'revolution',
      characterName: 'Revolution',
      nameStyleId: 'godfather_gothic',
      entitlements: [ADMIN_PASS_SKU],
      badgeIds: ['admin', 'godfather_seal'],
    });
    const state = {
      ...createInitialState('90d', 38201, 'legendary'),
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
    expect(idHtml).toContain('data-character-name-style="godfather_gothic"');
    expect(idHtml).toContain('UnifrakturMaguntia');
    expect(idHtml).toContain('Blackletter Gothic');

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
    expect(menuHtml).toContain('data-character-name-style="godfather_gothic"');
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
    expect(goHtml).toContain('data-character-name-style="godfather_gothic"');
    expect(goHtml).toContain('إدارة');

    expect(LATEST_GAME_UPDATE.version).toBe('v3.8.2');
    expect(GAME_UPDATES.filter((u) => u.badgeEn === 'LATEST').length).toBe(1);
  });
});

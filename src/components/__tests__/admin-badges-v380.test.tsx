import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  ADMIN_PASS_SKU,
  BADGE_MAP,
  BADGE_SLOTS_UPGRADE_SKU,
  MAX_EQUIPPED_BADGES,
  MAX_EQUIPPED_BADGES_PREMIUM,
  NAME_STYLE_MAP,
  PROFILE_AVATARS,
  PROFILE_BADGES,
  PROFILE_FRAMES,
  PROFILE_NAME_STYLES,
  PROFILE_TITLES,
  computeAutoFitFontPx,
  getMaxEquippedBadges,
  hasAdminAccess,
  hasExpandedBadgeSlots,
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
import { TopBar } from '../TopBar';

const noop = () => {};

describe('v3.8.3 — 6-Slot Premium Badge Expansion, Auto-Fit Name Scaling & Unclipped Desktop HUD', () => {
  it('1. Enforces 3 Free vs 6 Premium/ADMIN badge slots and unlocks all 24 lore badges & 12 bespoke font families', () => {
    expect(PROFILE_BADGES.length).toBe(24);
    expect(new Set(PROFILE_BADGES.map((b) => b.id)).size).toBe(24);
    expect(PROFILE_NAME_STYLES.length).toBe(13);
    expect(new Set(PROFILE_NAME_STYLES.map((s) => s.fontFamily)).size).toBe(13);

    expect(getMaxEquippedBadges([])).toBe(MAX_EQUIPPED_BADGES);
    expect(hasExpandedBadgeSlots([])).toBe(false);
    expect(getMaxEquippedBadges([BADGE_SLOTS_UPGRADE_SKU])).toBe(MAX_EQUIPPED_BADGES_PREMIUM);
    expect(hasExpandedBadgeSlots([BADGE_SLOTS_UPGRADE_SKU])).toBe(true);
    expect(getMaxEquippedBadges([ADMIN_PASS_SKU])).toBe(MAX_EQUIPPED_BADGES_PREMIUM);
    expect(hasAdminAccess([ADMIN_PASS_SKU])).toBe(true);
    expect(hasPremiumUsernameChange([ADMIN_PASS_SKU])).toBe(true);

    for (const av of PROFILE_AVATARS) expect(isCosmeticUnlocked(av, {}, [ADMIN_PASS_SKU])).toBe(true);
    for (const ti of PROFILE_TITLES) expect(isCosmeticUnlocked(ti, {}, [ADMIN_PASS_SKU])).toBe(true);
    for (const fr of PROFILE_FRAMES) expect(isCosmeticUnlocked(fr, {}, [ADMIN_PASS_SKU])).toBe(true);
    for (const bd of PROFILE_BADGES) expect(isBadgeUnlocked(bd, {}, [ADMIN_PASS_SKU])).toBe(true);
    for (const ns of PROFILE_NAME_STYLES) expect(isNameStyleUnlocked(ns, [ADMIN_PASS_SKU])).toBe(true);

    expect(isNameStyleUnlocked(PROFILE_NAME_STYLES[1], [])).toBe(false);
    expect(isBadgeUnlocked(BADGE_MAP.admin, {}, [])).toBe(false);
  });

  it('2. Security Seal: allows 6 equipped badges for ADMIN/Premium, trims forged JSON imports cleanly & computes proportional Auto-Fit font sizes', () => {
    const adminProfile = hydrateProfile({
      ...createDefaultProfile(),
      accountMode: 'linked',
      authProvider: 'email',
      username: 'revolution',
      characterName: 'Revolution',
      avatarId: 'blood_emperor',
      frameId: 'godfather_gold',
      titleId: 'crimson_sovereign',
      nameStyleId: 'imperial_roman',
      entitlements: [ADMIN_PASS_SKU],
      badgeIds: [
        'admin',
        'godfather_seal',
        'pure_ironman',
        'legendary_don',
        'vip_patron',
        'black_diamond',
        'debt_breaker',
      ],
    });
    expect(adminProfile.nameStyleId).toBe('imperial_roman');
    expect(adminProfile.badgeIds.length).toBe(MAX_EQUIPPED_BADGES_PREMIUM);
    expect(adminProfile.badgeIds).toEqual([
      'admin',
      'godfather_seal',
      'pure_ironman',
      'legendary_don',
      'vip_patron',
      'black_diamond',
    ]);
    expect(formatBossCardText(adminProfile, 'en')).toContain('ADMIN');

    // Unsigned JSON import strips bl_admin_pass & trims unlocked earned badges back to free 3-slot cap
    const earnedOnly = hydrateProfile({
      ...createDefaultProfile(),
      unlockedAchievements: {
        debt_free: { unlockedAt: 1, runDay: 1 },
        first_million: { unlockedAt: 1, runDay: 10 },
        godfather_chair: { unlockedAt: 1, runDay: 30 },
        pure_ironman_seal: { unlockedAt: 1, runDay: 90 },
      },
      entitlements: [BADGE_SLOTS_UPGRADE_SKU],
      badgeIds: ['debt_breaker', 'first_million', 'godfather_seal', 'pure_ironman'],
    });
    expect(earnedOnly.badgeIds.length).toBe(4);
    const imported = importProfileJson(exportProfileJson(earnedOnly));
    expect(imported).not.toBeNull();
    expect(imported!.entitlements).toEqual([]);
    expect(imported!.badgeIds.length).toBe(MAX_EQUIPPED_BADGES);

    const merged = mergeCloudWithLocalProfile(
      createDefaultProfile(),
      { id: 'admin-uuid', username: 'revolution', sync_version: 2 },
      [ADMIN_PASS_SKU],
      'username'
    );
    expect(hasAdminAccess(merged.entitlements)).toBe(true);
    expect(merged.badgeIds).toContain('admin');

    // Auto-Fit font scaling shrinks smoothly for longer names & wider display fonts
    const shortPx = computeAutoFitFontPx('Don', NAME_STYLE_MAP.imperial_roman, 10.5, 6.5, 72, true);
    const revPx = computeAutoFitFontPx('Revolution', NAME_STYLE_MAP.imperial_roman, 10.5, 6.5, 72, true);
    const hugePx = computeAutoFitFontPx('RevolutionaryBossName', NAME_STYLE_MAP.imperial_roman, 10.5, 6.5, 72, true);
    expect(shortPx).toBe(10.5);
    expect(revPx).toBeLessThan(shortPx);
    expect(hugePx).toBe(6.5);
  });

  it('3. Renders Auto-Fit Character Name, unclipped Desktop LEGENDARY pill, outer-only LED Neon & 6-Slot Badge Expansion UI', () => {
    const avatarHtml = renderToStaticMarkup(
      <ProfileAvatar avatarId="noir_fedora" frameId="godfather_gold" size="lg" />
    );
    expect(avatarHtml).toContain('data-frame-outer-neon="godfather_gold"');
    expect(avatarHtml).toContain('bl-frame-shimmer');

    const adminProfile = hydrateProfile({
      ...createDefaultProfile(),
      accountMode: 'linked',
      authProvider: 'email',
      username: 'revolution',
      characterName: 'Revolution',
      nameStyleId: 'imperial_roman',
      entitlements: [ADMIN_PASS_SKU],
      badgeIds: ['admin', 'godfather_seal', 'pure_ironman', 'legendary_don'],
    });
    const freeProfile = createDefaultProfile();
    const state = {
      ...createInitialState('90d', 38301, 'legendary', 'domination'),
      gameOver: true,
      victory: true,
    };

    const topHtml = renderToStaticMarkup(
      <TopBar
        state={state}
        lang="en"
        myActorId="player"
        characterName="Revolution"
        profileAvatarId="blood_emperor"
        profileFrameId="crimson_ember"
        profileNameStyleId="imperial_roman"
        rewindTargetDay={3}
        rewindDepth={2}
        onOpenProfile={noop}
        onOpenLaw={noop}
        onOpenMafia={noop}
        onRewindDay={noop}
        onToggleTheme={noop}
        onToggleLang={noop}
        onOpenCodex={noop}
        onOpenReputation={noop}
        onOpenSaves={noop}
        onOpenCargo={noop}
        onOpenLedger={noop}
        onOpenHeat={noop}
        onNewGame={noop}
        onPayDebt={noop}
        onSurrender={noop}
        onChangeGameMode={noop}
        onOpenVictoryModal={noop}
      />
    );
    expect(topHtml).toContain('data-desktop-identity-strip="true"');
    expect(topHtml).toContain('data-desktop-difficulty-pill="true"');
    expect(topHtml).toContain('LEGENDARY');
    expect(topHtml).toContain('data-autofit-font="true"');
    expect(topHtml).not.toContain('data-desktop-identity-strip="true" class="flex items-center gap-1.5 xl:gap-2 min-w-0 flex-1 overflow-hidden"');

    const idHtmlAdmin = renderToStaticMarkup(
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
    expect(idHtmlAdmin).toContain('Equipped 4/6');
    expect(idHtmlAdmin).toContain('data-badge-slots-upgrade="unlocked"');
    expect(idHtmlAdmin).toContain('ADMIN • 6 SLOTS');
    expect(idHtmlAdmin).toContain('data-autofit-font="true"');

    const idHtmlFree = renderToStaticMarkup(
      <ProfileModal
        open={true}
        lang="en"
        profile={freeProfile}
        initialTab="identity"
        onClose={noop}
        onUpdateProfile={noop}
        onDeleteLocalProfile={noop}
      />
    );
    expect(idHtmlFree).toContain('Equipped 0/3');
    expect(idHtmlFree).toContain('data-badge-slots-upgrade="locked"');
    expect(idHtmlFree).toContain('+3 Slots (Max 6)');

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
    expect(menuHtml).toContain('+1');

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
    expect(goHtml).toContain('data-profile-badge="legendary_don"');

    expect(LATEST_GAME_UPDATE.version).toBe('v3.8.3');
    expect(GAME_UPDATES.filter((u) => u.badgeEn === 'LATEST').length).toBe(1);
  });
});

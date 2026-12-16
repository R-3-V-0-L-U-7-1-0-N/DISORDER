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
  computeUnifiedNameFontPx,
  getAchievementCosmeticRewards,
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

describe('v3.9.0 — 24 AAA Character Nameplates (Free/Earned/Premium), 6-Slot Badges & Full-Label Desktop TopBar', () => {
  it('1. Defines 24 unique AAA Nameplates (4 Free, 10 Earned, 10 Premium) & 24 Lore Badges with strict tier gating & ADMIN bypass', () => {
    expect(PROFILE_BADGES.length).toBe(24);
    expect(new Set(PROFILE_BADGES.map((b) => b.id)).size).toBe(24);

    expect(PROFILE_NAME_STYLES.length).toBe(24);
    expect(new Set(PROFILE_NAME_STYLES.map((s) => s.id)).size).toBe(24);
    expect(PROFILE_NAME_STYLES.filter((s) => s.tier === 'free').length).toBe(4);
    expect(PROFILE_NAME_STYLES.filter((s) => s.tier === 'earned').length).toBe(10);
    expect(PROFILE_NAME_STYLES.filter((s) => s.tier === 'premium').length).toBe(10);

    // Every earned nameplate surfaces as a reward in getAchievementCosmeticRewards
    expect(
      getAchievementCosmeticRewards('pure_ironman_seal').some((r) => r.kind === 'nameplate')
    ).toBe(true);
    expect(
      getAchievementCosmeticRewards('fbi_mole_master').some((r) => r.kind === 'nameplate')
    ).toBe(true);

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
    for (const ns of PROFILE_NAME_STYLES) {
      expect(isNameStyleUnlocked(ns, {}, [ADMIN_PASS_SKU])).toBe(true);
    }

    // Free unlocks for everyone; Earned requires achievement; Premium requires SKU
    expect(isNameStyleUnlocked(NAME_STYLE_MAP.urban_stencil, {}, [])).toBe(true);
    expect(isNameStyleUnlocked(NAME_STYLE_MAP.ballistic_titanium, {}, [])).toBe(false);
    expect(
      isNameStyleUnlocked(
        NAME_STYLE_MAP.ballistic_titanium,
        { pure_ironman_seal: { unlockedAt: 1, runDay: 90 } },
        []
      )
    ).toBe(true);
    expect(isNameStyleUnlocked(NAME_STYLE_MAP.antique_gold_wax, {}, [])).toBe(false);
    expect(isNameStyleUnlocked(NAME_STYLE_MAP.antique_gold_wax, {}, ['bl_name_antique_gold_wax'])).toBe(true);
    expect(isBadgeUnlocked(BADGE_MAP.admin, {}, [])).toBe(false);
  });

  it('2. Security Seal: migrates legacy nameStyleId aliases, caps 6/3 badge slots & scales Auto-Fit font cleanly', () => {
    const adminProfile = hydrateProfile({
      ...createDefaultProfile(),
      accountMode: 'linked',
      authProvider: 'email',
      username: 'revolution',
      characterName: 'Revolution',
      avatarId: 'blood_emperor',
      frameId: 'godfather_gold',
      titleId: 'crimson_sovereign',
      nameStyleId: 'imperial_roman', // legacy v3.8.2 alias -> antique_gold_wax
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
    expect(adminProfile.nameStyleId).toBe('antique_gold_wax');
    expect(adminProfile.badgeIds.length).toBe(MAX_EQUIPPED_BADGES_PREMIUM);
    expect(formatBossCardText(adminProfile, 'en')).toContain('ADMIN');

    // Unsigned JSON import strips bl_admin_pass & trims earned badges back to free 3-slot cap
    const earnedOnly = hydrateProfile({
      ...createDefaultProfile(),
      unlockedAchievements: {
        debt_free: { unlockedAt: 1, runDay: 1 },
        first_million: { unlockedAt: 1, runDay: 10 },
        godfather_chair: { unlockedAt: 1, runDay: 30 },
        pure_ironman_seal: { unlockedAt: 1, runDay: 90 },
      },
      nameStyleId: 'ballistic_titanium',
      entitlements: [BADGE_SLOTS_UPGRADE_SKU],
      badgeIds: ['debt_breaker', 'first_million', 'godfather_seal', 'pure_ironman'],
    });
    expect(earnedOnly.nameStyleId).toBe('ballistic_titanium');
    expect(earnedOnly.badgeIds.length).toBe(4);
    const imported = importProfileJson(exportProfileJson(earnedOnly));
    expect(imported).not.toBeNull();
    expect(imported!.entitlements).toEqual([]);
    expect(imported!.badgeIds.length).toBe(MAX_EQUIPPED_BADGES);
    expect(imported!.nameStyleId).toBe('ballistic_titanium'); // Earned nameplate preserved!

    const merged = mergeCloudWithLocalProfile(
      createDefaultProfile(),
      { id: 'admin-uuid', username: 'revolution', sync_version: 2 },
      [ADMIN_PASS_SKU],
      'username'
    );
    expect(hasAdminAccess(merged.entitlements)).toBe(true);
    expect(merged.badgeIds).toContain('admin');

    const shortPx = computeAutoFitFontPx('Don', NAME_STYLE_MAP.antique_gold_wax, 10.5, 6.5, 72, true);
    const revPx = computeAutoFitFontPx('Revolution', NAME_STYLE_MAP.antique_gold_wax, 10.5, 6.5, 72, true);
    const hugePx = computeAutoFitFontPx('RevolutionaryBossName', NAME_STYLE_MAP.antique_gold_wax, 10.5, 6.5, 72, true);
    expect(shortPx).toBe(10.5);
    expect(revPx).toBeLessThan(shortPx);
    expect(hugePx).toBe(6.5);

    // v4.0.2: All 24 Character Name Styles define strict optical scaleEm (<= 1.0) & zero boxed ornaments
    const bannedBoxOrnaments = new Set([
      'stencil_reticle',
      'deco_brackets',
      'imperial_rules',
      'hud_chevrons',
    ]);
    for (const ns of PROFILE_NAME_STYLES) {
      expect(ns.scaleEm).toBeDefined();
      expect(ns.scaleEm!).toBeGreaterThanOrEqual(0.75);
      expect(ns.scaleEm!).toBeLessThanOrEqual(1.0);
      expect(bannedBoxOrnaments.has(ns.ornament || 'none')).toBe(false);
    }
    const unifiedGalleryPx = computeUnifiedNameFontPx('Revolution', PROFILE_NAME_STYLES, 13, 9, 192);
    expect(unifiedGalleryPx).toBeGreaterThanOrEqual(9);
    expect(unifiedGalleryPx).toBeLessThanOrEqual(13);
    const unifiedLongPx = computeUnifiedNameFontPx(
      'RevolutionaryGodfather',
      PROFILE_NAME_STYLES,
      13,
      9,
      192
    );
    expect(unifiedLongPx).toBeLessThanOrEqual(unifiedGalleryPx);
  });

  it('3. Renders AAA Nameplate plaques, tier filters & full-label balanced Desktop TopBar (Saves/Academy/Codex/Classic always visible alongside LEGENDARY)', () => {
    const avatarHtml = renderToStaticMarkup(
      <ProfileAvatar avatarId="noir_fedora" frameId="godfather_gold" size="lg" />
    );
    expect(avatarHtml).toContain('data-frame-outer-neon="godfather_gold"');

    const adminProfile = hydrateProfile({
      ...createDefaultProfile(),
      accountMode: 'linked',
      authProvider: 'email',
      username: 'revolution',
      characterName: 'Revolution',
      nameStyleId: 'shattered_glass_chrome',
      entitlements: [ADMIN_PASS_SKU],
      badgeIds: ['admin', 'godfather_seal', 'pure_ironman', 'legendary_don'],
    });
    const freeProfile = createDefaultProfile();
    const state = {
      ...createInitialState('90d', 39001, 'legendary', 'domination'),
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
        profileNameStyleId="shattered_glass_chrome"
        rewindTargetDay={3}
        rewindDepth={2}
        onOpenProfile={noop}
        onOpenLaw={noop}
        onOpenMafia={noop}
        onRewindDay={noop}
        onOpenTutorial={noop}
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
    expect(topHtml).toContain('data-game-logo="desktop-hud"');
    expect(topHtml).toContain('DISORDER');
    expect(topHtml).not.toContain('BLACK LEDGER');
    // Mobile portrait card now renders 3D frame + outer LED neon (size="sm" instead of flat xs!)
    expect(topHtml).toContain('data-hud-profile-card="mobile"');
    expect(topHtml).toContain('data-frame-outer-neon="crimson_ember"');
    expect(topHtml).toContain('data-desktop-identity-strip="true"');
    expect(topHtml).toContain('data-desktop-difficulty-pill="true"');
    expect(topHtml).toContain('LEGENDARY');
    expect(topHtml).toContain('data-autofit-font="true"');
    // Verify ALL desktop button text labels are unconditionally visible (no hidden xl:inline / 2xl:inline hiding Saves/Academy/Codex/Classic!)
    expect(topHtml).toContain('data-desktop-btn="saves"');
    expect(topHtml).toContain('data-desktop-btn="academy"');
    expect(topHtml).toContain('data-desktop-btn="codex"');
    expect(topHtml).not.toContain('hidden xl:inline">Saves');
    expect(topHtml).not.toContain('hidden xl:inline">Academy');
    expect(topHtml).not.toContain('hidden 2xl:inline">Codex');
    expect(topHtml).not.toContain('hidden xl:inline">Classic');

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
    expect(idHtmlAdmin).toContain('data-character-name-texture="bl-tx-shattered-glass"');
    expect(idHtmlAdmin).toContain('data-unified-scale=');
    expect(idHtmlAdmin).toContain('data-unboxed-name="true"');
    // ProfileModal header uses live framed ProfileAvatar instead of generic yellow stickman
    expect(idHtmlAdmin).toContain('data-profile-avatar="blood_emperor"');
    expect(idHtmlAdmin).toContain('bl-tx-base bl-tx-shattered-glass');
    expect(idHtmlAdmin).not.toContain('data-character-nameplate=');
    expect(idHtmlAdmin).toContain('data-name-style-tier-filters="true"');
    expect(idHtmlAdmin).toContain('data-name-style-option="sniper_thermal"');
    expect(idHtmlAdmin).toContain('data-name-style-option="zurich_banknote"');
    expect(idHtmlAdmin).toContain('Equipped 4/6');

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
    expect(idHtmlFree).toContain('Pure Ironman Certified');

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
    expect(menuHtml).toContain('data-game-logo="main-menu"');
    expect(menuHtml).toContain('DISORDER');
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
    expect(goHtml).toContain('data-game-logo="gameover"');
    expect(goHtml).toContain('data-character-name-texture="bl-tx-shattered-glass"');
    expect(goHtml).not.toContain('data-character-nameplate=');
    expect(goHtml).toContain('data-profile-badge="legendary_don"');

    expect(LATEST_GAME_UPDATE.version).toBe('v4.2.0');
    expect(GAME_UPDATES.filter((u) => u.badgeEn === 'LATEST').length).toBe(1);
  });
});

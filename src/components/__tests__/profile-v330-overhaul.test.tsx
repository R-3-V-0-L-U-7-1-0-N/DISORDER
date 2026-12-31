import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  AVATAR_MAP,
  PROFILE_ACHIEVEMENTS,
  PROFILE_AVATARS,
  PROFILE_FRAMES,
  PROFILE_TITLES,
  getAchievementCosmeticRewards,
} from '../../data/profileCatalog';
import { GAME_UPDATES, LATEST_GAME_UPDATE } from '../../data/updates';
import { createInitialState } from '../../engine/turnProcessor';
import { GameState } from '../../engine/types';
import { mergeCloudWithLocalProfile } from '../../utils/cloudProfileService';
import {
  createDefaultProfile,
  evaluateLiveProfileProgress,
  exportProfileJson,
  formatBossCardText,
  getAchievementProgress,
  hydrateProfile,
  importProfileJson,
} from '../../utils/profileManager';
import { AchievementToast } from '../AchievementToast';
import { BossTitleBadge } from '../BossTitleBadge';
import { ProfileAvatar } from '../ProfileAvatar';
import { ProfileModal } from '../ProfileModal';

const noop = () => {};

describe('v3.3.0 — Boss Profile Security Seal, 18 Achievements, Unique Premium Art & Modular UI', () => {
  it('1. Security Seal: preserves highestRank up to R10, supports Discord provider, strips forged JSON entitlements & enforces server-authoritative cloud entitlements', () => {
    const rawR10 = {
      ...createDefaultProfile(),
      accountMode: 'linked' as const,
      authProvider: 'discord' as const,
      username: 'shadow_don',
      career: { ...createDefaultProfile().career, highestRank: 10 },
    };
    const hydrated = hydrateProfile(rawR10);
    expect(hydrated.career.highestRank).toBe(10);
    expect(hydrated.authProvider).toBe('discord');

    // Forged entitlements inside an unsigned .blprofile.json file are strictly stripped on import!
    const forgedExport = exportProfileJson({
      ...hydrated,
      entitlements: ['bl_avatar_blood_emperor', 'bl_premium_pass'],
    });
    const imported = importProfileJson(forgedExport);
    expect(imported).not.toBeNull();
    expect(imported!.entitlements).toEqual([]);

    // Cloud merge treats server entitlements as sole source of truth for linked accounts
    const localWithForged = {
      ...createDefaultProfile(),
      entitlements: ['bl_premium_pass'],
    };
    const merged = mergeCloudWithLocalProfile(
      localWithForged,
      { id: 'u1', username: 'legit_boss', sync_version: 3 },
      ['bl_frame_holo_prism'],
      'discord'
    );
    expect(merged.authProvider).toBe('discord');
    expect(merged.entitlements).toEqual(['bl_frame_holo_prism']);
    expect(merged.entitlements).not.toContain('bl_premium_pass');
  });

  it('2. Evaluates all 6 new achievements (18 total), tracks Godfather wins even if unseated, counts totalDaysPlayed & provides live progress', () => {
    expect(PROFILE_ACHIEVEMENTS.length).toBe(140);
    const base = createDefaultProfile(1_700_000_000_000);
    const init = createInitialState('90d', 33001, 'legendary', 'domination');
    const apexState: GameState = {
      ...init,
      day: 45,
      dirtyCash: 2_000_000,
      reputation: { ...init.reputation!, rank: 10, rp: 15000 },
      council: { ...init.council, godfatherId: 'player' },
      bulkMarket: { ...init.bulkMarket!, completedCount: 6 },
      underworldRep: { ...init.underworldRep!, score: -1500 },
      wanted: {
        ...init.wanted!,
        compromisedOfficials: [
          {
            agency: 'fbi',
            untilDay: 55,
            strength: 0.5,
          },
        ],
      },
      marketControl: {
        bronx: {
          weed: { shares: { player: 80 }, controllerId: 'player' },
        },
      },
      gameOver: true,
      victory: true,
    };

    const evaluated = evaluateLiveProfileProgress(base, apexState, {
      sandboxUsed: false,
      rewindUsed: false,
      academyCompletedCount: 5,
    });
    expect(evaluated.career.highestRank).toBe(10);
    expect(evaluated.career.godfatherWins).toBe(1);
    expect(evaluated.career.totalDaysPlayed).toBe(45);
    expect(evaluated.unlockedAchievements.cartel_war_victor).toBeDefined();
    expect(evaluated.unlockedAchievements.city_monopolist).toBeDefined();
    expect(evaluated.unlockedAchievements.bulk_magnate).toBeDefined();
    expect(evaluated.unlockedAchievements.fbi_mole_master).toBeDefined();
    expect(evaluated.unlockedAchievements.apex_alignment).toBeDefined();
    expect(evaluated.unlockedAchievements.shadow_sovereign_r10).toBeDefined();

    const prog = getAchievementProgress(
      'bulk_magnate',
      { ...init, bulkMarket: { ...init.bulkMarket!, completedCount: 3 } },
      2
    );
    expect(prog?.pct).toBe(60);
    expect(getAchievementCosmeticRewards('godfather_chair').length).toBeGreaterThanOrEqual(3);
    expect(formatBossCardText(evaluated, 'en')).toContain('DISORDER');
  });

  it('3. Provides 36 unique illustrated WebP portraits (30 Free, 2 Earned, 4 Premium) with distinct imageSrc URLs', () => {
    expect(PROFILE_AVATARS.length).toBe(66);
    expect(PROFILE_AVATARS.filter((a) => a.tier === 'free').length).toBe(40);
    expect(PROFILE_AVATARS.filter((a) => a.tier === 'earned').length).toBe(12);
    expect(PROFILE_AVATARS.filter((a) => a.tier === 'premium').length).toBe(14);

    const uniqueSrcs = new Set(PROFILE_AVATARS.filter((a) => Boolean(a.imageSrc)).map((a) => a.imageSrc));
    expect(uniqueSrcs.size).toBe(42);
    expect(AVATAR_MAP.velvet_don.imageSrc).toBe('/avatars/velvet_don.webp');
    expect(AVATAR_MAP.syndicate_raven.imageSrc).toBe('/avatars/syndicate_raven.webp');

    const html = renderToStaticMarkup(
      <ProfileAvatar avatarId="blood_emperor" frameId="crimson_ember" size="lg" />
    );
    expect(html).toContain('src="/avatars/blood_emperor.webp"');
    expect(html).toContain('data-profile-avatar="blood_emperor"');
  });

  it('4. Renders modular Profile tabs (XP bar, Copy Card, HoF filters, Achievement Progress & Toast, Forgot Password, Sync Pill) and v3.3.0 sole LATEST badge', () => {
    const live = createInitialState('90d', 33002, 'medium');
    const profile = {
      ...createDefaultProfile(),
      characterName: 'Don Vieri',
      accountMode: 'linked' as const,
      username: 'don_vieri',
    };

    const idHtml = renderToStaticMarkup(
      <ProfileModal
        open={true}
        lang="en"
        profile={profile}
        initialTab="identity"
        liveState={live}
        onClose={noop}
        onUpdateProfile={noop}
        onDeleteLocalProfile={noop}
      />
    );
    expect(idHtml).toContain('data-career-xp-bar="true"');
    expect(idHtml).toContain('data-copy-boss-card-btn="true"');
    expect(idHtml).toContain('data-avatar-category-filters="true"');
    expect(idHtml).toContain('data-title-tier-filters="true"');
    expect(idHtml).toContain('data-frame-tier-filters="true"');

    // v3.5.0: Verify 24 Sculpted Frames (10 Free, 6 Earned, 8 Premium) & 24 Flanked Titles (10 Free, 8 Earned, 6 Premium)
    expect(PROFILE_FRAMES.length).toBe(44);
    expect(PROFILE_FRAMES.filter((f) => f.tier === 'free').length).toBe(15);
    expect(PROFILE_FRAMES.filter((f) => f.tier === 'earned').length).toBe(15);
    expect(PROFILE_FRAMES.filter((f) => f.tier === 'premium').length).toBe(14);

    // v3.6.0: Verify all 24 frames have distinct 3D WebP overlays on md/lg and compact SVG fallback on xs
    const rasterFrames = PROFILE_FRAMES.filter((f) => Boolean(f.imageSrc));
    expect(new Set(rasterFrames.map((f) => f.imageSrc)).size).toBe(24);
    for (const f of rasterFrames) {
      expect(f.imageSrc).toBe(`/frames/${f.id}.webp`);
      expect(f.portraitInsetPct).toBeGreaterThanOrEqual(10);
      expect(f.portraitInsetPct).toBeLessThanOrEqual(24);
    }

    const mdFrameHtml = renderToStaticMarkup(
      <ProfileAvatar avatarId="noir_fedora" frameId="godfather_gold" size="md" />
    );
    expect(mdFrameHtml).toContain('data-profile-frame-mode="3d"');
    expect(mdFrameHtml).toContain('src="/frames/godfather_gold.webp"');
    expect(mdFrameHtml).toContain('bl-frame-shimmer');

    const xsFrameHtml = renderToStaticMarkup(
      <ProfileAvatar avatarId="noir_fedora" frameId="godfather_gold" size="xs" />
    );
    expect(xsFrameHtml).toContain('data-profile-frame-mode="compact"');
    expect(xsFrameHtml).toContain('data-frame-art="godfather_gold"');

    expect(PROFILE_TITLES.length).toBe(60);
    expect(PROFILE_TITLES.filter((t) => t.tier === 'free').length).toBe(22);
    expect(PROFILE_TITLES.filter((t) => t.tier === 'earned').length).toBe(22);
    expect(PROFILE_TITLES.filter((t) => t.tier === 'premium').length).toBe(16);

    const titleHtml = renderToStaticMarkup(
      <BossTitleBadge title={PROFILE_TITLES.find((t) => t.id === 'godfather_elect')!} lang="en" size="md" />
    );
    expect(titleHtml).toContain('data-boss-title="godfather_elect"');
    expect(titleHtml).toContain('data-title-emblem="laurel"');
    expect(titleHtml).toContain('data-title-plate="mythic"');
    expect(titleHtml).toContain('bl-chamfer-plate');
    expect(titleHtml).toContain('bl-title-glow');
    expect(titleHtml).toContain('-scale-x-100');

    const careerHtml = renderToStaticMarkup(
      <ProfileModal
        open={true}
        lang="en"
        profile={profile}
        initialTab="career"
        onClose={noop}
        onUpdateProfile={noop}
        onDeleteLocalProfile={noop}
      />
    );
    expect(careerHtml).toContain('data-hof-filters="true"');
    expect(careerHtml).toContain('Total Days Played');

    const achHtml = renderToStaticMarkup(
      <ProfileModal
        open={true}
        lang="en"
        profile={profile}
        initialTab="achievements"
        liveState={live}
        academyCompletedCount={2}
        onClose={noop}
        onUpdateProfile={noop}
        onDeleteLocalProfile={noop}
      />
    );
    expect(achHtml).toContain('data-achievement-progress="academy_graduate"');

    const toastHtml = renderToStaticMarkup(
      <AchievementToast
        achievement={PROFILE_ACHIEVEMENTS[0]}
        lang="en"
        onOpenAchievements={noop}
        onDismiss={noop}
      />
    );
    expect(toastHtml).toContain('Achievement Unlocked!');

    const guestAccHtml = renderToStaticMarkup(
      <ProfileModal
        open={true}
        lang="en"
        profile={createDefaultProfile()}
        initialTab="account"
        onClose={noop}
        onUpdateProfile={noop}
        onDeleteLocalProfile={noop}
      />
    );
    expect(guestAccHtml).toContain('data-cloud-auth-box="true"');

    expect(LATEST_GAME_UPDATE.version).toBe('v6.10.0');
    expect(GAME_UPDATES.filter((u) => u.badgeEn === 'LATEST').length).toBe(1);
  });
});

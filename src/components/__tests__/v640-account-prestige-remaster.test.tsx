import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  ADMIN_PASS_SKU,
  BANNER_MAP,
  PROFILE_ACHIEVEMENTS,
  PROFILE_BADGES,
  PROFILE_BANNERS,
  PROFILE_FRAMES,
  PROFILE_NAME_STYLES,
  PROFILE_TITLES,
  getAchievementCosmeticRewards,
} from '../../data/profileCatalog';
import { LATEST_GAME_UPDATE } from '../../data/updates';
import { normalizeGangState } from '../../data/upgrades';
import { createInitialState } from '../../engine/turnProcessor';
import { GameState } from '../../engine/types';
import {
  createDefaultProfile,
  evaluateLiveProfileProgress,
  hydrateProfile,
  sanitizeBossMotto,
} from '../../utils/profileManager';
import { ProfileAccountTab } from '../profile/ProfileAccountTab';
import { ProfileAchievementsTab } from '../profile/ProfileAchievementsTab';
import { ProfileCareerTab } from '../profile/ProfileCareerTab';
import { ProfileIdentityTab } from '../profile/ProfileIdentityTab';
import { ProfileAvatar } from '../ProfileAvatar';
import { StyledCharacterName } from '../StyledCharacterName';

const noop = () => {};

describe('v6.4.0 — Account, 140 Achievements, Wardrobe Studio, 16 Banners & 48 Uniform Name Styles Remaster', () => {
  it('1. Catalog integrity: 140 Achievements, 48 Uniform Name Styles, 16 Banners, 36 Titles, 36 Badges & 30 Frames', () => {
    expect(PROFILE_ACHIEVEMENTS.length).toBe(140);
    expect(new Set(PROFILE_ACHIEVEMENTS.map((a) => a.id)).size).toBe(140);
    expect(new Set(PROFILE_ACHIEVEMENTS.map((a) => a.platformKey)).size).toBe(140);

    expect(PROFILE_BANNERS.length).toBe(16);
    expect(new Set(PROFILE_BANNERS.map((b) => b.id)).size).toBe(16);
    expect(BANNER_MAP.zurich_gold_vault.requiredAchievementId).toBe('swiss_lombard_lord');

    expect(PROFILE_TITLES.length).toBe(36);
    expect(PROFILE_BADGES.length).toBe(36);
    expect(PROFILE_FRAMES.length).toBe(30);

    expect(PROFILE_NAME_STYLES.length).toBe(48);
    expect(new Set(PROFILE_NAME_STYLES.map((s) => s.id)).size).toBe(48);
    for (const ns of PROFILE_NAME_STYLES) {
      expect(ns.scaleEm).toBe(1.0);
    }

    expect(getAchievementCosmeticRewards('red_wedding_host').some((r) => r.kind === 'banner')).toBe(true);
  });

  it('2. New v6.0-v6.3.1 achievements evaluate accurately & Banner/Motto persist through profile hydration', () => {
    const base = createInitialState('90d', 64001, 'medium', 'domination');
    const richState: GameState = {
      ...base,
      day: 25,
      dirtyCash: 2_000_000,
      cargoLevel: 4,
      fleetMode: 'stealth',
      gang: normalizeGangState({
        ...base.gang,
        loyalty: 95,
        hasDriver: true,
        hasLawyer: true,
        hasArmorer: true,
        hasMedic: true,
        combatUnits: { soldiers: 10, sicarios: 0, militia: 0, specops: 0 },
      }),
      bank: {
        ...base.bank,
        creditScore: 825,
        offshorePledged: 150_000,
        creditLoans: [
          {
            id: 'lomb-1',
            kind: 'swiss_lombard',
            principal: 100_000,
            remainingBalance: 105_000,
            dailyRate: 0.004,
            termDays: 20,
            startDay: 20,
            dueDay: 40,
            defaulted: false,
            pledgedOffshore: 150_000,
          },
        ],
      },
      ledger: {
        seq: 5,
        entries: [
          { id: 'l1', day: 21, category: 'trade', kind: 'cut_product', titleAr: 'cut', titleEn: 'cut', detailAr: '', detailEn: '', severity: 'warn' },
          { id: 'l2', day: 22, category: 'empire', kind: 'asset_scrub', titleAr: 'scrub', titleEn: 'scrub', detailAr: '', detailEn: '', severity: 'positive' },
          { id: 'l3', day: 23, category: 'empire', kind: 'law_counter_sweep', titleAr: 'sweep', titleEn: 'sweep', detailAr: '', detailEn: '', severity: 'positive' },
          { id: 'l4', day: 24, category: 'empire', kind: 'trial_kompromat_blackmail', titleAr: 'trial', titleEn: 'trial', detailAr: '', detailEn: '', severity: 'positive' },
        ],
        dailySnapshots: [],
        stats: base.ledger!.stats,
      },
    };

    const evaluated = evaluateLiveProfileProgress(createDefaultProfile(), richState, {
      sandboxUsed: false,
      rewindUsed: false,
      academyCompletedCount: 0,
    });
    expect(evaluated.unlockedAchievements.swiss_lombard_lord).toBeDefined();
    expect(evaluated.unlockedAchievements.aaa_credit_king).toBeDefined();
    expect(evaluated.unlockedAchievements.full_specialist_cabinet).toBeDefined();
    expect(evaluated.unlockedAchievements.iron_morale_surge).toBeDefined();
    expect(evaluated.unlockedAchievements.fleet_posture_master).toBeDefined();
    expect(evaluated.unlockedAchievements.street_cutter).toBeDefined();
    expect(evaluated.unlockedAchievements.site_scrubber).toBeDefined();
    expect(evaluated.unlockedAchievements.wiretap_sweeper).toBeDefined();
    expect(evaluated.unlockedAchievements.courtroom_blackmailer).toBeDefined();

    expect(sanitizeBossMotto('  <script>Rule The Night</script>  ')).toBe('scriptRule The Nightscript');
    const saved = hydrateProfile({
      ...evaluated,
      bannerId: 'zurich_gold_vault',
      motto: 'No Mercy In Zurich',
    });
    expect(saved.bannerId).toBe('zurich_gold_vault');
    expect(saved.motto).toBe('No Mercy In Zurich');
    expect(saved.preferences.bannerId).toBe('zurich_gold_vault');
    expect(saved.preferences.motto).toBe('No Mercy In Zurich');
  });

  it('3. Uniform Character Name rendering, Vector SVG Frames & Remastered Wardrobe/Career/Account/Achievements UI', () => {
    const adminProfile = hydrateProfile({
      ...createDefaultProfile(),
      characterName: 'Don Vittorio',
      motto: 'Silence Is Gold',
      bannerId: 'tokyo_cyber_rain',
      nameStyleId: 'sovereign_aurora_mythic',
      frameId: 'sovereign_aurora_crown',
      entitlements: [ADMIN_PASS_SKU],
    });

    const nameHtml1 = renderToStaticMarkup(
      <StyledCharacterName name="Don Vittorio" styleId="classic_noir" autoFit maxFontPx={14} minFontPx={10} autoFitWidthPx={200} />
    );
    const nameHtml2 = renderToStaticMarkup(
      <StyledCharacterName name="Don Vittorio" styleId="sovereign_aurora_mythic" autoFit maxFontPx={14} minFontPx={10} autoFitWidthPx={200} />
    );
    expect(nameHtml1).toContain('data-unified-scale="1"');
    expect(nameHtml2).toContain('data-unified-scale="1"');
    expect(nameHtml2).toContain('bl-tx-sovereign-aurora');

    const svgFrameHtml = renderToStaticMarkup(
      <ProfileAvatar avatarId="noir_fedora" frameId="sovereign_aurora_crown" size="lg" />
    );
    expect(svgFrameHtml).toContain('data-frame-art="sovereign_aurora_crown"');
    expect(svgFrameHtml).not.toContain('src=""');

    const idHtml = renderToStaticMarkup(
      <ProfileIdentityTab
        lang="en"
        profile={adminProfile}
        charNameInput="Don Vittorio"
        onCharNameInputChange={noop}
        onUpdateProfile={noop}
      />
    );
    expect(idHtml).toContain('data-boss-card-banner="tokyo_cyber_rain"');
    expect(idHtml).toContain('data-boss-card-motto="true"');
    expect(idHtml).toContain('Silence Is Gold');
    expect(idHtml).toContain('data-wardrobe-studio-bar="true"');
    expect(idHtml).toContain('data-shuffle-look-btn="true"');
    expect(idHtml).toContain('data-banners-gallery="true"');
    expect(idHtml).toContain('data-uniform-name-stage="true"');

    const achHtml = renderToStaticMarkup(
      <ProfileAchievementsTab lang="en" profile={adminProfile} academyCompletedCount={0} />
    );
    expect(achHtml).toContain('0 / 140');
    expect(achHtml).toContain('data-ach-reward-only="true"');

    const careerHtml = renderToStaticMarkup(
      <ProfileCareerTab lang="en" profile={adminProfile} />
    );
    expect(careerHtml).toContain('data-career-collection-mastery="true"');

    const accHtml = renderToStaticMarkup(
      <ProfileAccountTab
        lang="en"
        profile={adminProfile}
        onUpdateProfile={noop}
        onSyncCharNameAfterImport={noop}
        onOpenDeleteModal={noop}
        accountNotice=""
        accountNoticeTone="info"
        onSetAccountNotice={noop}
      />
    );
    expect(accHtml).toContain('data-account-premium-perks="true"');
    expect(accHtml).toContain('Auto-Stash');
    expect(LATEST_GAME_UPDATE.version).toBe('v6.5.0');
  });
});

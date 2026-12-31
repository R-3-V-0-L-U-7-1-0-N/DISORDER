import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  ADMIN_PASS_SKU,
  PROFILE_AVATARS,
  PROFILE_BADGES,
  PROFILE_BANNERS,
  PROFILE_FRAMES,
  PROFILE_NAME_STYLES,
  PROFILE_TITLES,
} from '../../data/profileCatalog';
import { LATEST_GAME_UPDATE } from '../../data/updates';
import { normalizeGangState } from '../../data/upgrades';
import { computeOperationalAlerts } from '../../engine/alerts';
import { computeCombatDeployment } from '../../engine/combat';
import { openOrUpgradeStashHouse } from '../../engine/economy';
import {
  applyMedicCasualtyReduction,
  computeActiveLocalFirepower,
  computeSyndicateThreatPower,
  computeTotalSyndicateFirepower,
  getEffectiveJamCutoff,
} from '../../engine/localForce';
import { createInitialState, cutProductBatch } from '../../engine/turnProcessor';
import { GameState } from '../../engine/types';
import { normalizeWantedState } from '../../engine/wanted';
import { applyKineticAmmoWear } from '../../engine/warfareCore';
import { createDefaultProfile, evaluateLiveProfileProgress, hydrateProfile } from '../../utils/profileManager';
import { hydrateSavedState } from '../../utils/saveManager';
import { ProfileAccountTab } from '../profile/ProfileAccountTab';
import { ProfileIdentityTab } from '../profile/ProfileIdentityTab';
import { ProfileAvatar } from '../ProfileAvatar';

const noop = () => {};

describe('v6.6.0 — Deep Forensic Audit Seal (13 Bugs/Exploits Closed) & Final Account Remaster (264 Accessories)', () => {
  it('1. Deep Audit Seal: Armorer wear/anti-jam + Medic KIA reduction + Loyalty Morale + Trial Save-Scum & Cut Batch exploits closed', () => {
    const base = createInitialState('90d', 66001, 'medium');
    const armedBase: GameState = {
      ...base,
      day: 12,
      cityId: 'tokyo',
      dirtyCash: 300_000,
      heat: 82,
      gang: normalizeGangState({
        ...base.gang,
        loyalty: 95,
        hasArmorer: true,
        hasMedic: true,
        combatUnits: { soldiers: 6, sicarios: 0, militia: 0, specops: 0 },
        arsenal: {
          ...normalizeGangState(base.gang).arsenal,
          pistol_9mm: { qty: 6, ammo: 30, condition: 8 },
        },
      }),
      wanted: {
        ...normalizeWantedState(base.wanted),
        activeWiretaps: { fbi: { plantedDay: 10, detected: true } },
        agencyCases: { local_pd: 10, customs_dea: 20, fbi: 78, interpol: 10 },
      },
    };

    expect(getEffectiveJamCutoff(armedBase.gang)).toBe(4);
    expect(getEffectiveJamCutoff({ ...armedBase.gang, hasArmorer: false })).toBe(10);
    expect(applyMedicCasualtyReduction(6, true)).toBe(3);
    expect(applyMedicCasualtyReduction(6, false)).toBe(6);

    const freshGunBase: GameState = {
      ...armedBase,
      gang: normalizeGangState({
        ...armedBase.gang,
        arsenal: { ...normalizeGangState(armedBase.gang).arsenal, pistol_9mm: { qty: 6, ammo: 30, condition: 100 } },
      }),
    };
    const dep = computeCombatDeployment(freshGunBase);
    const wornWithArmorer = applyKineticAmmoWear(freshGunBase.gang, dep, { ammoFraction: 0.5, conditionWear: 10 });
    const wornNoArmorer = applyKineticAmmoWear(
      normalizeGangState({ ...freshGunBase.gang, hasArmorer: false }),
      dep,
      { ammoFraction: 0.5, conditionWear: 10 }
    );
    expect(wornWithArmorer.arsenal!.pistol_9mm.condition).toBe(93);
    expect(wornNoArmorer.arsenal!.pistol_9mm.condition).toBe(90);

    expect(computeActiveLocalFirepower(armedBase)).toBeGreaterThan(
      computeActiveLocalFirepower({ ...armedBase, gang: normalizeGangState({ ...armedBase.gang, loyalty: 15, hasArmorer: false }) })
    );
    expect(computeTotalSyndicateFirepower(armedBase)).toBeGreaterThan(
      computeTotalSyndicateFirepower({ ...armedBase, gang: normalizeGangState({ ...armedBase.gang, loyalty: 15 }) })
    );
    expect(computeSyndicateThreatPower(armedBase)).toBeGreaterThan(
      computeSyndicateThreatPower({ ...armedBase, gang: normalizeGangState({ ...armedBase.gang, loyalty: 15 }) })
    );

    const microCutState: GameState = {
      ...base,
      cargoLevel: 2,
      inventory: { cocaine: { qty: 2, avgCost: 1300, purity: 1.38 } },
    };
    expect(cutProductBatch(microCutState, 'cocaine')).toBe(microCutState);

    const trialState: GameState = {
      ...base,
      activeTrial: {
        agency: 'fbi',
        caseStrength: 60,
        bailCost: 50_000,
        pleaFine: 80_000,
        defenseLegalFee: 25_000,
        acquittalChance: 40,
        defenseWinChance: 40,
        seizedCargoValue: 0,
        seizedDirtyCash: 0,
        reasonAr: 'قضية',
        reasonEn: 'Case',
        kompromatUsed: true,
        witnessIntimidated: true,
        fallGuyDeployed: true,
      },
    };
    const hydrated = hydrateSavedState(trialState);
    expect(hydrated.activeTrial?.witnessIntimidated).toBe(true);
    expect(hydrated.activeTrial?.fallGuyDeployed).toBe(true);
    expect(hydrated.activeTrial?.kompromatUsed).toBe(true);

    let withStash = openOrUpgradeStashHouse(armedBase);
    const cap = withStash.stashHouses!.tokyo.capacity;
    withStash = {
      ...withStash,
      stashHouses: {
        ...withStash.stashHouses!,
        tokyo: {
          ...withStash.stashHouses!.tokyo,
          items: { cocaine: { qty: Math.ceil(cap * 0.75), avgCost: 1000, purity: 1, dripEnabled: false } },
        },
      },
    };
    const alertIds = new Set(computeOperationalAlerts(withStash, 'player').map((a) => a.id));
    expect(alertIds.has('weapons_jammed')).toBe(false);
    expect(alertIds.has('law_wiretap_detected')).toBe(true);
    expect(alertIds.has('law_agency_case_high')).toBe(true);
    expect(alertIds.has('stash_bust_danger')).toBe(true);
  });

  it('2. Deep Audit Seal: Real engine ledger kinds unlock all v6.4 achievements accurately', () => {
    const base = createInitialState('90d', 66002, 'medium', 'domination');
    const stateWithRealKinds: GameState = {
      ...base,
      day: 20,
      ledger: {
        seq: 7,
        entries: [
          { id: 'e1', day: 15, category: 'finance', kind: 'swiss_lombard_borrow', titleAr: '', titleEn: '', detailAr: '', detailEn: '', severity: 'neutral' },
          { id: 'e2', day: 16, category: 'finance', kind: 'player_loan_enlist', titleAr: '', titleEn: '', detailAr: '', detailEn: '', severity: 'neutral' },
          { id: 'e3', day: 17, category: 'gang', kind: 'war_red_wedding', titleAr: '', titleEn: '', detailAr: '', detailEn: '', severity: 'danger' },
          { id: 'e4', day: 18, category: 'empire', kind: 'war_blood_penance', titleAr: '', titleEn: '', detailAr: '', detailEn: '', severity: 'neutral' },
          { id: 'e5', day: 19, category: 'gang', kind: 'mafia_family_extort', titleAr: '', titleEn: '', detailAr: '', detailEn: '', severity: 'positive' },
          { id: 'e6', day: 20, category: 'trade', kind: 'stash_bust', titleAr: '', titleEn: '', detailAr: '', detailEn: '', severity: 'danger' },
        ],
        dailySnapshots: [],
        stats: base.ledger!.stats,
      },
    };
    const ev = evaluateLiveProfileProgress(createDefaultProfile(), stateWithRealKinds, {
      sandboxUsed: false,
      rewindUsed: false,
      academyCompletedCount: 0,
    });
    expect(ev.unlockedAchievements.swiss_lombard_lord).toBeDefined();
    expect(ev.unlockedAchievements.debt_enlist_recruiter).toBeDefined();
    expect(ev.unlockedAchievements.red_wedding_host).toBeDefined();
    expect(ev.unlockedAchievements.oathbreaker_penance).toBeDefined();
    expect(ev.unlockedAchievements.humiliate_extortion).toBeDefined();
    expect(ev.unlockedAchievements.stash_bust_survivor).toBeDefined();
  });

  it('3. Account Final Remaster: Zero Motto UI, 264 Total Accessories (24/48/36/48/60/48) & Vector Crests render cleanly', () => {
    expect(PROFILE_BANNERS.length).toBe(32);
    expect(PROFILE_AVATARS.length).toBe(66);
    expect(PROFILE_FRAMES.length).toBe(44);
    expect(PROFILE_TITLES.length).toBe(60);
    expect(PROFILE_NAME_STYLES.length).toBe(72);
    expect(PROFILE_BADGES.length).toBe(60);

    const totalAccessories =
      PROFILE_BANNERS.length +
      PROFILE_AVATARS.length +
      PROFILE_FRAMES.length +
      PROFILE_TITLES.length +
      PROFILE_NAME_STYLES.length +
      PROFILE_BADGES.length;
    expect(totalAccessories).toBe(334);

    for (const ns of PROFILE_NAME_STYLES) {
      expect(ns.scaleEm).toBe(1.0);
    }

    const crestHtml = renderToStaticMarkup(
      <ProfileAvatar avatarId="crest_disorder_apex" frameId="disorder_mythic_halo" size="lg" />
    );
    expect(crestHtml).toContain('data-avatar-crest="crest_disorder_apex"');
    expect(crestHtml).toContain('data-frame-art="disorder_mythic_halo"');
    expect(crestHtml).not.toContain('src=""');

    const adminProfile = hydrateProfile({
      ...createDefaultProfile(),
      characterName: 'Don Aurelio',
      bannerId: 'velvet_eclipse_royal',
      avatarId: 'crest_disorder_apex',
      frameId: 'disorder_mythic_halo',
      nameStyleId: 'diamond_crown_prism_style',
      entitlements: [ADMIN_PASS_SKU],
    });

    const idHtml = renderToStaticMarkup(
      <ProfileIdentityTab
        lang="en"
        profile={adminProfile}
        charNameInput="Don Aurelio"
        onCharNameInputChange={noop}
        onUpdateProfile={noop}
      />
    );
    expect(idHtml).not.toContain('data-profile-motto-input');
    expect(idHtml).not.toContain('data-boss-card-motto');
    expect(idHtml).toContain('Banners (32)');
    expect(idHtml).toContain('Portraits (66)');
    expect(idHtml).toContain('Frames (44)');
    expect(idHtml).toContain('Titles (60)');
    expect(idHtml).toContain('Name Styles (72)');
    expect(idHtml).toContain('Badges (60)');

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
    expect(accHtml).toContain('data-account-overview-card="true"');
    expect(accHtml).toContain('334/334');
    expect(LATEST_GAME_UPDATE.version).toBe('v6.10.1');
  });
});

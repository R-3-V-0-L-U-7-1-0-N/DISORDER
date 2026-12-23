import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ADMIN_PASS_SKU } from '../../data/profileCatalog';
import { LATEST_GAME_UPDATE } from '../../data/updates';
import { normalizeGangState } from '../../data/upgrades';
import { buildAsset } from '../../engine/assets';
import { openOrUpgradeStashHouse } from '../../engine/economy';
import { analyzeEmpireStrategy } from '../../engine/ledgerAdvisor';
import { computeEmpireAnalytics } from '../../engine/ledgerAnalytics';
import { createInitialState } from '../../engine/turnProcessor';
import { GameState } from '../../engine/types';
import { normalizeWantedState } from '../../engine/wanted';
import { createDefaultProfile, hydrateProfile } from '../../utils/profileManager';
import { GameOverModal } from '../GameOverModal';
import { LedgerModal } from '../LedgerModal';
import { MainMenu } from '../MainMenu';
import { TopBar } from '../TopBar';

const noop = () => {};

describe('v6.5.0 — Global Boss Banner HUD, Audit Ledger 4.0 CFO Radar & Dual-Theme Polish', () => {
  it('1. Audit Ledger 4.0: Overload Fleet upkeep parity in Burn Rate & 6 live v6.1-v6.4 CFO Diagnostic findings', () => {
    const base = createInitialState('90d', 65001, 'medium');
    const balState: GameState = { ...base, cargoLevel: 4, fleetMode: 'balanced' };
    const overState: GameState = { ...base, cargoLevel: 4, fleetMode: 'overload' };
    const balBurn = computeEmpireAnalytics(balState, 'player').burn;
    const overBurn = computeEmpireAnalytics(overState, 'player').burn;
    expect(overBurn.cargoUpkeep).toBeGreaterThan(balBurn.cargoUpkeep);

    // Trigger critical v6.5 CFO signals: low loyalty (<25%), packed stash under >=70% Heat, hot site >=65%, active wiretap & AAA score
    let s: GameState = {
      ...base,
      day: 18,
      cityId: 'chefchaouen',
      frontLevel: 3,
      dirtyCash: 400_000,
      heat: 78,
      gang: normalizeGangState({
        ...base.gang,
        loyalty: 18,
        combatUnits: { soldiers: 5, sicarios: 0, militia: 0, specops: 0 },
      }),
      bank: { ...base.bank, creditScore: 830 },
      wanted: {
        ...normalizeWantedState(base.wanted),
        activeWiretaps: { fbi: { plantedDay: 14, detected: true } },
        agencyCases: { local_pd: 20, customs_dea: 30, fbi: 82, interpol: 15 },
      },
    };
    s = buildAsset(s, 'cannabis_estate', 'chefchaouen', 'player');
    s = { ...s, assets: [{ ...s.assets[0], assetHeat: 74 }] };
    s = openOrUpgradeStashHouse(s);
    const cap = s.stashHouses!.chefchaouen.capacity;
    s = {
      ...s,
      stashHouses: {
        ...s.stashHouses!,
        chefchaouen: {
          ...s.stashHouses!.chefchaouen,
          items: { cocaine: { qty: Math.ceil(cap * 0.75), avgCost: 1000, purity: 1, dripEnabled: false } },
        },
      },
    };

    const analytics = computeEmpireAnalytics(s, 'player');
    const report = analyzeEmpireStrategy(s, analytics, 'player');
    const ids = new Set(report.findings.map((f) => f.id));
    expect(ids.has('morale_desertion_risk')).toBe(true);
    expect(ids.has('stash_bust_exposure')).toBe(true);
    expect(ids.has('hot_site_firesale')).toBe(true);
    expect(ids.has('law_wiretap_or_case_critical')).toBe(true);
    expect(ids.has('aaa_credit_strength')).toBe(true);

    const ledgerHtml = renderToStaticMarkup(
      <LedgerModal open state={s} lang="en" myActorId="player" onClose={noop} />
    );
    expect(ledgerHtml).toContain('data-ledger-ops-strip="true"');
    expect(ledgerHtml).toContain('830 (AAA)');
    expect(ledgerHtml).toContain('TAPPED!');
  });

  it('2. Equipped Boss Banner & Syndicate Motto render across MainMenu, Mobile/Desktop TopBar & GameOverModal + v6.5.0 release sync', () => {
    const base = createInitialState('90d', 65002, 'medium');
    const bossProfile = hydrateProfile({
      ...createDefaultProfile(),
      characterName: 'Don Aurelio',
      bannerId: 'tokyo_cyber_rain',
      motto: 'Fortune Favors The Ruthless',
      nameStyleId: 'sovereign_aurora_mythic',
      entitlements: [ADMIN_PASS_SKU],
    });

    const menuHtml = renderToStaticMarkup(
      <MainMenu
        localState={base}
        lang="en"
        uiTheme="velvet"
        profile={bossProfile}
        tutorialCompletedCount={0}
        hasActiveCampaign={false}
        onContinueRun={noop}
        onStartNewEmpire={noop}
        onStartSpectatorMode={noop}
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
    expect(menuHtml).toContain('data-menu-profile-banner="tokyo_cyber_rain"');
    expect(menuHtml).toContain('data-menu-profile-motto="true"');
    expect(menuHtml).toContain('Fortune Favors The Ruthless');

    const topHtml = renderToStaticMarkup(
      <TopBar
        state={base}
        lang="en"
        characterName={bossProfile.characterName}
        profileAvatarId={bossProfile.avatarId}
        profileFrameId={bossProfile.frameId}
        profileNameStyleId={bossProfile.nameStyleId}
        profileBannerId={bossProfile.bannerId}
        profileMotto={bossProfile.motto}
        onOpenProfile={noop}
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
      />
    );
    expect(topHtml).toContain('data-hud-banner="tokyo_cyber_rain"');
    expect(topHtml).toContain('Fortune Favors The Ruthless');

    const goHtml = renderToStaticMarkup(
      <GameOverModal
        state={{ ...base, gameOver: true, victory: true, endReasonAr: 'فوز', endReasonEn: 'Victory' }}
        lang="en"
        myActorId="player"
        isOnline={false}
        profile={bossProfile}
        pureIronman={true}
        onContinueEndless={noop}
        onRestartOrLeave={noop}
        onReturnToMainMenu={noop}
      />
    );
    expect(goHtml).toContain('data-gameover-banner="tokyo_cyber_rain"');
    expect(goHtml).toContain('data-gameover-motto="true"');
    expect(goHtml).toContain('Fortune Favors The Ruthless');
    expect(LATEST_GAME_UPDATE.version).toBe('v6.5.0');
  });
});

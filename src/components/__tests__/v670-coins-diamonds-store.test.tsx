import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  ADMIN_PASS_SKU,
  PROFILE_BANNERS,
  PROFILE_NAME_STYLES,
  isCosmeticUnlocked,
} from '../../data/profileCatalog';
import {
  DIAMOND_PACK_OFFERS,
  PERMANENT_IAP_OFFERS,
  STORE_SKUS,
  getCosmeticStorePrice,
} from '../../data/storeCatalog';
import { createInitialState } from '../../engine/turnProcessor';
import { canShowForcedAds, purchasePlaySku } from '../../utils/monetizationBridge';
import { createDefaultProfile, hydrateProfile } from '../../utils/profileManager';
import {
  activateCosmeticTrial24h,
  applyVerifiedPlayPurchase,
  buyConsumableWithCurrency,
  buyCosmeticWithWallet,
  claimDailyDiamondAd,
  claimDailyDiamondContract,
  claimDailyFreeCoinsAd,
  claimDailyLoginStreak,
  consumeAdSkipTicket,
  consumeRewindTicket,
  createDefaultWallet,
  exchangeDiamondsToCoins,
  getEffectiveCosmeticSkus,
  grantConsumableFromAd,
  hasActiveRunAutoLogistics,
  hasRemoveAdsAccess,
  hasSandboxLabAccess,
} from '../../utils/walletManager';
import { MainMenu } from '../MainMenu';
import { TopBar } from '../TopBar';
import { StoreModal } from '../StoreModal';

const noop = () => {};

describe('Coins & Diamonds Economy + Google Play Store Hub (Remove Ads $4.99, Sandbox $9.99, 10 Diamonds/Day Cap)', () => {
  it('1. Pricing & Permanent SKUs match exact Play Store spec (Remove Ads $4.99, Sandbox $9.99, Founder $14.99, 6 calibrated Diamond packs)', () => {
    const removeAds = PERMANENT_IAP_OFFERS.find((o) => o.skuId === STORE_SKUS.removeAds);
    const sandbox = PERMANENT_IAP_OFFERS.find((o) => o.skuId === STORE_SKUS.sandboxPro);
    const founder = PERMANENT_IAP_OFFERS.find((o) => o.skuId === STORE_SKUS.founderPack);
    expect(removeAds?.priceUsd).toBe('$4.99');
    expect(sandbox?.priceUsd).toBe('$9.99');
    expect(founder?.priceUsd).toBe('$14.99');
    expect(founder?.bonusDiamonds).toBe(150);

    expect(DIAMOND_PACK_OFFERS.map((p) => [p.diamonds, p.priceUsd])).toEqual([
      [50, '$0.99'],
      [160, '$2.99'],
      [280, '$4.99'],
      [600, '$9.99'],
      [1250, '$19.99'],
      [3300, '$49.99'],
    ]);

    const mythicStyle = PROFILE_NAME_STYLES.find((s) => s.id === 'diamond_crown_prism_style')!;
    const mythicPrice = getCosmeticStorePrice(mythicStyle)!;
    expect(mythicPrice.diamondsCost).toBe(400);
    expect(mythicPrice.coinsCost).toBeUndefined();
  });

  it('2. Strict 10 Diamonds/Day free cap, 7-Day Login Streak & 1-way Diamonds -> Coins exchange', () => {
    const day1Ms = Date.UTC(2026, 11, 23, 12, 0, 0);
    let w = createDefaultWallet(day1Ms);
    expect(w.coins).toBe(150);
    expect(w.diamonds).toBe(0);
    expect(w.rewindTickets).toBe(2);

    const ad1 = claimDailyDiamondAd(w, day1Ms);
    expect(ad1.ok).toBe(true);
    expect(ad1.wallet.diamonds).toBe(5);
    const ad2 = claimDailyDiamondAd(ad1.wallet, day1Ms);
    expect(ad2.ok).toBe(false);
    expect(ad2.wallet.diamonds).toBe(5);

    expect(claimDailyDiamondContract(ad1.wallet, false, day1Ms).ok).toBe(false);
    const c1 = claimDailyDiamondContract(ad1.wallet, true, day1Ms);
    expect(c1.ok).toBe(true);
    expect(c1.wallet.diamonds).toBe(10);
    expect(claimDailyDiamondContract(c1.wallet, true, day1Ms).ok).toBe(false);

    w = c1.wallet;
    for (let i = 0; i < 5; i++) {
      const r = claimDailyFreeCoinsAd(w, day1Ms);
      expect(r.ok).toBe(true);
      w = r.wallet;
    }
    expect(claimDailyFreeCoinsAd(w, day1Ms).ok).toBe(false);
    expect(w.coins).toBe(150 + 600);

    const s1 = claimDailyLoginStreak(w, day1Ms);
    expect(s1.ok).toBe(true);
    expect(s1.wallet.streakDay).toBe(1);
    expect(s1.wallet.coins).toBe(810);
    expect(claimDailyLoginStreak(s1.wallet, day1Ms).ok).toBe(false);

    const funded = { ...s1.wallet, diamonds: 100 };
    const ex = exchangeDiamondsToCoins(funded, 'ex_25', day1Ms);
    expect(ex.ok).toBe(true);
    expect(ex.wallet.diamonds).toBe(75);
    expect(ex.wallet.coins).toBe(810 + 600);
  });

  it('3. Sandbox Pro & Remove Ads gating, Repeatable Consumables, Cosmetic Purchase + 24h Trial & Hydration', async () => {
    const nowMs = Date.UTC(2026, 11, 23, 14, 0, 0);
    expect(hasSandboxLabAccess([])).toBe(false);
    expect(hasRemoveAdsAccess([])).toBe(false);
    expect(canShowForcedAds([])).toBe(true);
    expect(hasSandboxLabAccess([ADMIN_PASS_SKU])).toBe(true);

    const blocked = await purchasePlaySku(STORE_SKUS.sandboxPro, { allowDevSimulation: false });
    expect(blocked.ok).toBe(false);
    expect(blocked.code).toBe('android_play_required');

    const founderRes = applyVerifiedPlayPurchase([], createDefaultWallet(nowMs), STORE_SKUS.founderPack, nowMs);
    expect(hasRemoveAdsAccess(founderRes.entitlements)).toBe(true);
    expect(hasSandboxLabAccess(founderRes.entitlements)).toBe(true);
    expect(canShowForcedAds(founderRes.entitlements)).toBe(false);
    expect(founderRes.wallet.diamonds).toBe(150);

    const buySkip = buyConsumableWithCurrency(founderRes.wallet, 'ad_skip_5', 'coins', { nowMs });
    expect(buySkip.ok).toBe(false);
    const buySkipDia = buyConsumableWithCurrency(founderRes.wallet, 'ad_skip_5', 'diamonds', { nowMs });
    expect(buySkipDia.ok).toBe(true);
    expect(buySkipDia.wallet.adSkipTickets).toBe(5);
    expect(consumeAdSkipTicket(buySkipDia.wallet, nowMs).wallet.adSkipTickets).toBe(4);

    const spentRw = consumeRewindTicket(buySkipDia.wallet, false, nowMs);
    expect(spentRw.ok).toBe(true);
    expect(spentRw.wallet.rewindTickets).toBe(1);

    const autoAd = grantConsumableFromAd(spentRw.wallet, 'auto_logistics_run', {
      runSeed: 9991,
      currentDay: 5,
      nowMs,
    });
    expect(hasActiveRunAutoLogistics([], autoAd.wallet, 9991, 15)).toBe(true);
    expect(hasActiveRunAutoLogistics([], autoAd.wallet, 9991, 16)).toBe(false);
    expect(hasActiveRunAutoLogistics([], autoAd.wallet, 7777, 6)).toBe(false);

    const premBanner = PROFILE_BANNERS.find((b) => b.tier === 'premium' && b.skuId)!;
    const trialRes = activateCosmeticTrial24h(autoAd.wallet, premBanner.skuId!, nowMs);
    const trialSkus = getEffectiveCosmeticSkus([], trialRes.wallet, nowMs);
    expect(isCosmeticUnlocked(premBanner, {}, [], trialSkus)).toBe(true);

    const richWallet = { ...trialRes.wallet, diamonds: 500 };
    const buyCos = buyCosmeticWithWallet(richWallet, premBanner.skuId!, getCosmeticStorePrice(premBanner)!, 'diamonds', nowMs);
    expect(buyCos.ok).toBe(true);
    const hydrated = hydrateProfile({
      ...createDefaultProfile(),
      bannerId: premBanner.id,
      wallet: buyCos.wallet,
    });
    expect(hydrated.bannerId).toBe(premBanner.id);
    expect(hydrated.wallet?.purchasedCosmeticSkus).toContain(premBanner.skuId!);
  });

  it('4. StoreModal & MainMenu wallet strip render cleanly in EN & AR across all 4 Store tabs', () => {
    const profile = createDefaultProfile();
    for (const tab of ['daily', 'vip', 'consumables', 'cosmetics'] as const) {
      const htmlEn = renderToStaticMarkup(
        <StoreModal open lang="en" profile={profile} initialTab={tab} onClose={noop} onUpdateProfile={noop} />
      );
      const htmlAr = renderToStaticMarkup(
        <StoreModal open lang="ar" profile={profile} initialTab={tab} onClose={noop} onUpdateProfile={noop} />
      );
      expect(htmlEn).toContain(`data-store-panel="${tab}"`);
      expect(htmlAr).toContain('dir="rtl"');
      expect(htmlAr).toContain(`data-store-panel="${tab}"`);
    }

    const base = createInitialState('90d', 67001, 'medium');
    const menuHtml = renderToStaticMarkup(
      <MainMenu
        localState={base}
        lang="en"
        uiTheme="classic"
        profile={profile}
        tutorialCompletedCount={0}
        hasActiveCampaign={false}
        onContinueRun={noop}
        onStartNewEmpire={noop}
        onOpenSaves={noop}
        onOpenMultiplayer={noop}
        onOpenAcademy={noop}
        onOpenProfile={noop}
        onOpenCodex={noop}
        onOpenUpdates={noop}
        onOpenStore={noop}
        onToggleTheme={noop}
        onToggleLang={noop}
        onToggleAutoResume={noop}
      />
    );
    expect(menuHtml).not.toContain('data-menu-store-btn="true"');

    const topHtml = renderToStaticMarkup(
      <TopBar
        state={base}
        lang="en"
        characterName="Revolution"
        walletCoins={1200}
        walletDiamonds={250}
        onOpenProfile={noop}
        onOpenStore={noop}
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
    expect(topHtml).toContain('data-hud-wallet-row="mobile"');
    expect(topHtml).toContain('data-hud-wallet-row="desktop"');
    expect(topHtml).toContain('data-hud-wallet-diamonds="mobile"');
    expect(topHtml).toContain('data-hud-wallet-coins="mobile"');
    expect(topHtml).toContain('data-hud-wallet-diamonds="desktop"');
    expect(topHtml).toContain('data-hud-wallet-coins="desktop"');
    expect(topHtml).toContain('250');
    expect(topHtml).toContain('1,200');
  });
});

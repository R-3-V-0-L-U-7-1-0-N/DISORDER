import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LEGAL_DOCUMENTS, LEGAL_META } from '../../data/legal';
import { createInitialState } from '../../engine/turnProcessor';
import { createDefaultProfile } from '../../utils/profileManager';
import { LegalModal } from '../LegalModal';
import { MainMenu } from '../MainMenu';
import { ProfileAccountTab } from '../profile/ProfileAccountTab';
import { TopBar } from '../TopBar';

const noop = () => {};

describe('Legal & About Hub (Privacy Policy, Terms, About, 18+ Disclaimer & Google Play Public Pages)', () => {
  it('1. LEGAL_META & all 4 bilingual documents cover Revolution Games, email, Ads, IAP, Supabase & Account Deletion', () => {
    expect(LEGAL_META.studioName).toBe('Revolution Games');
    expect(LEGAL_META.contactEmail).toBe('disorder.admin@gmail.com');
    expect(LEGAL_META.ageRating).toBe('18+');
    expect(LEGAL_DOCUMENTS.map((d) => d.id)).toEqual(['about', 'privacy', 'terms', 'disclaimer']);

    const fullEn = LEGAL_DOCUMENTS.map((d) =>
      d.sections.map((s) => [...s.paragraphsEn, ...(s.bulletsEn ?? [])].join(' ')).join(' ')
    ).join(' ');
    const fullAr = LEGAL_DOCUMENTS.map((d) =>
      d.sections.map((s) => [...s.paragraphsAr, ...(s.bulletsAr ?? [])].join(' ')).join(' ')
    ).join(' ');

    for (const token of ['Revolution Games', 'disorder.admin@gmail.com', 'AdMob', 'Google Play Billing', 'Supabase', 'Zero Pay-to-Win', 'Arab Republic of Egypt']) {
      expect(fullEn).toContain(token);
    }
    for (const token of ['Revolution Games', 'disorder.admin@gmail.com', 'AdMob', 'Google Play', 'Supabase', 'جمهورية مصر العربية']) {
      expect(fullAr).toContain(token);
    }
  });

  it('2. LegalModal, MainMenu, TopBar & ProfileAccountTab render Legal & About controls cleanly in AR & EN', () => {
    for (const tab of ['about', 'privacy', 'terms', 'disclaimer'] as const) {
      const htmlEn = renderToStaticMarkup(<LegalModal open lang="en" initialTab={tab} onClose={noop} />);
      const htmlAr = renderToStaticMarkup(<LegalModal open lang="ar" initialTab={tab} onClose={noop} />);
      expect(htmlEn).toContain(`data-legal-panel="${tab}"`);
      expect(htmlEn).toContain('disorder.admin@gmail.com');
      expect(htmlAr).toContain('dir="rtl"');
      expect(htmlAr).toContain(`data-legal-panel="${tab}"`);
    }

    const base = createInitialState('90d', 66101, 'medium');
    const profile = createDefaultProfile();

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
        onOpenLegal={noop}
        onToggleTheme={noop}
        onToggleLang={noop}
        onToggleAutoResume={noop}
      />
    );
    expect(menuHtml).toContain('data-menu-legal-btn="about"');
    expect(menuHtml).toContain('data-menu-legal-btn="privacy"');
    expect(menuHtml).toContain('data-menu-legal-btn="terms"');
    expect(menuHtml).toContain('data-menu-legal-btn="disclaimer"');

    const accHtml = renderToStaticMarkup(
      <ProfileAccountTab
        lang="en"
        profile={profile}
        onUpdateProfile={noop}
        onSyncCharNameAfterImport={noop}
        onOpenDeleteModal={noop}
        accountNotice=""
        accountNoticeTone="info"
        onSetAccountNotice={noop}
      />
    );
    expect(accHtml).toContain('data-account-legal-strip="true"');
    expect(accHtml).toContain('/privacy.html');
    expect(accHtml).toContain('/terms.html');
    expect(accHtml).toContain('/delete-account.html');

    const topHtml = renderToStaticMarkup(
      <TopBar
        state={base}
        lang="en"
        onToggleLang={noop}
        onOpenCodex={noop}
        onOpenLegal={noop}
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
    expect(topHtml).toContain('DISORDER');
  });

  it('3. Public standalone legal paths match Google Play / OAuth requirements with zero Web-play URL leak', () => {
    expect(LEGAL_META.privacyPath).toBe('/privacy.html');
    expect(LEGAL_META.termsPath).toBe('/terms.html');
    expect(LEGAL_META.aboutPath).toBe('/about.html');
    expect(LEGAL_META.deleteAccountPath).toBe('/delete-account.html');
    expect(JSON.stringify(LEGAL_META)).not.toContain('vercel.app');
    expect(JSON.stringify(LEGAL_DOCUMENTS)).not.toContain('vercel.app');

    for (const doc of LEGAL_DOCUMENTS) {
      expect(doc.publicPath.startsWith('/')).toBe(true);
      const modalHtml = renderToStaticMarkup(<LegalModal open lang="en" initialTab={doc.id} onClose={noop} />);
      expect(modalHtml).toContain(`href="${doc.publicPath}"`);
      expect(modalHtml).toContain('href="/delete-account.html"');
      expect(modalHtml).toContain(`mailto:${LEGAL_META.contactEmail}`);
    }
  });
});

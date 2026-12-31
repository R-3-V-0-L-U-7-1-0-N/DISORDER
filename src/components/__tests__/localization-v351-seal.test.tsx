import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AVATAR_MAP, TITLE_MAP } from '../../data/profileCatalog';
import { GAME_UPDATES, LATEST_GAME_UPDATE } from '../../data/updates';
import { createDefaultProfile } from '../../utils/profileManager';
import { CodexModal } from '../CodexModal';
import { ProfileModal } from '../ProfileModal';
import { ThemeToggle } from '../ui/ThemeToggle';

const noop = () => {};

describe('v3.5.1 — Full Language & Localization Audit Seal', () => {
  it('1. Localizes Arabic Profile tabs, Codex headers, and ThemeToggle with zero leaked English UI strings', () => {
    const profile = { ...createDefaultProfile(), characterName: 'الدون' };

    const achHtmlAr = renderToStaticMarkup(
      <ProfileModal
        open={true}
        lang="ar"
        profile={profile}
        initialTab="achievements"
        onClose={noop}
        onUpdateProfile={noop}
        onDeleteLocalProfile={noop}
      />
    );
    expect(achHtmlAr).toContain('جاهز لـ Steam وPlay Games');
    expect(achHtmlAr).not.toContain('Steam &amp; Play Games Ready');
    expect(achHtmlAr).toContain('اسحب العنوان لتحريك النافذة');

    const accHtmlAr = renderToStaticMarkup(
      <ProfileModal
        open={true}
        lang="ar"
        profile={profile}
        initialTab="account"
        onClose={noop}
        onUpdateProfile={noop}
        onDeleteLocalProfile={noop}
      />
    );
    expect(accHtmlAr).toContain('بدون بريد إلكتروني');
    expect(accHtmlAr).not.toContain('بدون إيميل');

    const codexAr = renderToStaticMarkup(<CodexModal open={true} lang="ar" onClose={noop} />);
    expect(codexAr).toContain('اسحب العنوان لتحريك النافذة');
    expect(codexAr).toContain('aria-label="إغلاق"');
    expect(codexAr).not.toContain('Legit / Balanced / Skim');

    const themeAr = renderToStaticMarkup(<ThemeToggle lang="ar" />);
    expect(themeAr).toContain('مافيا نوير');
    expect(themeAr).not.toContain('مافيا نوار');
  });

  it('2. Disambiguates overlapping avatar & title display names cleanly while preserving authentic Made Man title', () => {
    expect(AVATAR_MAP.noir_fedora.nameAr).toBe('وسيط النوير');
    expect(TITLE_MAP.shadow_broker.labelAr).toBe('سمسار الظل');
    expect(AVATAR_MAP.noir_fedora.nameAr).not.toBe(TITLE_MAP.shadow_broker.labelAr);

    expect(AVATAR_MAP.crimson_ledger.nameAr).toBe('السجل القرمزي');
    expect(AVATAR_MAP.crimson_ledger.nameEn).toBe('Crimson Ledger');
    expect(TITLE_MAP.velvet_accountant.labelEn).toBe('Night Accountant');

    expect(AVATAR_MAP.rain_fixer.nameEn).toBe('Rain Fixer');
    expect(TITLE_MAP.midnight_fixer.labelEn).toBe('Midnight Fixer');
    expect(TITLE_MAP.made_man.labelEn).toBe('Made Man');

    expect(LATEST_GAME_UPDATE.version).toBe('v6.10.1');
    expect(GAME_UPDATES.filter((u) => u.badgeEn === 'LATEST').length).toBe(1);
  });
});

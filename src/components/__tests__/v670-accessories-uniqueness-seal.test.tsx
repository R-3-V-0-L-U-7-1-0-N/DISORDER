import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  PROFILE_AVATARS,
  PROFILE_BADGES,
  PROFILE_BANNERS,
  PROFILE_FRAMES,
  PROFILE_NAME_STYLES,
  PROFILE_TITLES,
} from '../../data/profileCatalog';
import { BannerBackdrop } from '../BannerBackdrop';
import { PrestigeFrameOverlay } from '../PrestigeFrameOverlay';
import { ProfileAvatar } from '../ProfileAvatar';

function normalizeSvgIds(markup: string): string {
  return markup
    .replace(/blf-[ma]-[a-zA-Z0-9_-]+/g, 'BLF_ID')
    .replace(/crest-(?:g|bg|gl|rm)-[a-zA-Z0-9_-]+/g, 'CREST_ID')
    .replace(/data-frame-art="[^"]+"/g, 'data-frame="X"')
    .replace(/data-avatar-crest="[^"]+"/g, 'data-crest="X"')
    .replace(/\s+/g, ' ')
    .trim();
}

describe('v6.7.0 — 334 Accessories Luxury Art & Uniqueness Seal (Zero Clones / Zero Duplicates)', () => {
  it('1. All 32 Banners use 32 unique faded/blurred WebP artworks and unique CSS classes', () => {
    expect(PROFILE_BANNERS.length).toBe(32);

    const uniqueBgClasses = new Set(PROFILE_BANNERS.map((b) => b.bgClass));
    const uniqueImageSrcs = new Set(PROFILE_BANNERS.map((b) => b.imageSrc));
    expect(uniqueBgClasses.size).toBe(32);
    expect(uniqueImageSrcs.size).toBe(32);

    for (const banner of PROFILE_BANNERS) {
      expect(banner.bgClass).toBe(`bl-banner-bg-${banner.id}`);
      expect(banner.imageSrc).toBe(`/banners/${banner.id}.webp`);
      const html = renderToStaticMarkup(<BannerBackdrop bannerId={banner.id} variant="card" />);
      expect(html).toContain(`data-banner-backdrop="${banner.id}"`);
      expect(html).toContain(`data-banner-art="${banner.id}"`);
      expect(html).toContain(`src="/banners/${banner.id}.webp"`);
      expect(html).toContain('blur-[1px]');
    }
  });

  it('2. All 44 Frames have distinct bespoke 3D-beveled SVG overlays (zero fallback clones)', () => {
    expect(PROFILE_FRAMES.length).toBe(44);

    const uniqueFrameGeometries = new Set<string>();
    for (const frame of PROFILE_FRAMES) {
      const html = renderToStaticMarkup(<PrestigeFrameOverlay frame={frame} compact={false} />);
      expect(html).toContain(`data-frame-art="${frame.id}"`);
      uniqueFrameGeometries.add(normalizeSvgIds(html));
    }
    expect(uniqueFrameGeometries.size).toBe(44);
  });

  it('3. All 334 Accessories have zero duplicate English or Arabic labels/names and unique avatar visuals', () => {
    expect(PROFILE_AVATARS.length).toBe(66);
    expect(PROFILE_TITLES.length).toBe(60);
    expect(PROFILE_NAME_STYLES.length).toBe(72);
    expect(PROFILE_BADGES.length).toBe(60);

    const webpAvatars = PROFILE_AVATARS.filter((a) => Boolean(a.imageSrc));
    const crestAvatars = PROFILE_AVATARS.filter((a) => !a.imageSrc);
    expect(new Set(webpAvatars.map((a) => a.imageSrc)).size).toBe(42);
    expect(crestAvatars.length).toBe(24);

    const uniqueCrests = new Set<string>();
    for (const crest of crestAvatars) {
      const html = renderToStaticMarkup(
        <ProfileAvatar avatarId={crest.id} frameId="obsidian_matte" size="xs" />
      );
      expect(html).toContain(`data-avatar-crest="${crest.id}"`);
      uniqueCrests.add(normalizeSvgIds(html));
    }
    expect(uniqueCrests.size).toBe(24);

    expect(new Set(PROFILE_BANNERS.map((x) => x.nameEn)).size).toBe(32);
    expect(new Set(PROFILE_BANNERS.map((x) => x.nameAr)).size).toBe(32);
    expect(new Set(PROFILE_AVATARS.map((x) => x.nameEn)).size).toBe(66);
    expect(new Set(PROFILE_AVATARS.map((x) => x.nameAr)).size).toBe(66);
    expect(new Set(PROFILE_FRAMES.map((x) => x.nameEn)).size).toBe(44);
    expect(new Set(PROFILE_FRAMES.map((x) => x.nameAr)).size).toBe(44);
    expect(new Set(PROFILE_TITLES.map((x) => x.labelEn)).size).toBe(60);
    expect(new Set(PROFILE_TITLES.map((x) => x.labelAr)).size).toBe(60);
    expect(new Set(PROFILE_NAME_STYLES.map((x) => x.nameEn)).size).toBe(72);
    expect(new Set(PROFILE_NAME_STYLES.map((x) => x.nameAr)).size).toBe(72);
    expect(new Set(PROFILE_NAME_STYLES.map((x) => x.textureClass)).size).toBe(72);
    expect(new Set(PROFILE_BADGES.map((x) => x.labelEn)).size).toBe(60);
    expect(new Set(PROFILE_BADGES.map((x) => x.labelAr)).size).toBe(60);
  });
});

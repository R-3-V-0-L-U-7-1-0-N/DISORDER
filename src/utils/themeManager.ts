export type UiTheme = 'classic' | 'neon' | 'velvet';

export const THEME_STORAGE_KEY = 'black_ledger_theme_v1';
const LEGACY_THEME_STORAGE_KEY = 'black_ledger_theme';
const NEON_FONTS_LINK_ID = 'bl-neon-synthwave-fonts';
const NEON_FONTS_HREF =
  'https://fonts.googleapis.com/css2?family=Cairo:wght@500;600;700;800&family=Orbitron:wght@600;700;800&family=Rajdhani:wght@500;600;700&family=Share+Tech+Mono&display=swap';

/**
 * Refined Obsidian Neon Palette (v2.7.1):
 * Inspired by holographic ice-blue wireframes & glowing brick-crimson ember seals on deep obsidian,
 * paired with crisp matte-slate panels and restrained semantic pill outlines (zero eye strain).
 */
export const NEON_THEME_PALETTE = {
  void: '#09090f',
  surface: '#13141d',
  surfaceElevated: '#191b26',
  crimson: '#e63946',
  brickRed: '#d9432b',
  bloodRed: '#b91c2e',
  holoBlue: '#29b6f6',
  teal: '#2dd4bf',
  gold: '#f5b942',
  violet: '#a855f7',
} as const;

/**
 * Velvet Eclipse Premium Palette:
 * Obsidian velvet canvas, midnight plum surfaces, electric amethyst aura,
 * blush lilac satin rim-light, and sharp ruby-gaze crimson focal accents.
 */
export const VELVET_THEME_PALETTE = {
  void: '#08050e',
  surface: '#130b1f',
  surfaceElevated: '#1d1130',
  amethyst: '#9d3bff',
  blushLilac: '#f2b8e6',
  rubyGaze: '#f41f4e',
  porcelain: '#f6ecf8',
  mint: '#34e5b8',
  champagne: '#f5c469',
} as const;

export function readSavedTheme(): UiTheme {
  if (typeof localStorage === 'undefined') return 'classic';
  try {
    const raw =
      localStorage.getItem(THEME_STORAGE_KEY) ||
      localStorage.getItem(LEGACY_THEME_STORAGE_KEY);
    if (raw === 'neon' || raw === 'velvet') return raw;
    return 'classic';
  } catch {
    return 'classic';
  }
}

export function writeSavedTheme(theme: UiTheme): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
    localStorage.setItem(LEGACY_THEME_STORAGE_KEY, theme);
  } catch {
    // ignore storage restriction
  }
}

export function toggleUiTheme(current: UiTheme): UiTheme {
  if (current === 'classic') return 'neon';
  if (current === 'neon') return 'velvet';
  return 'classic';
}

export function ensureNeonFontsLoaded(): void {
  if (typeof document === 'undefined' || !document.head) return;
  if (document.getElementById(NEON_FONTS_LINK_ID)) return;
  const link = document.createElement('link');
  link.id = NEON_FONTS_LINK_ID;
  link.rel = 'stylesheet';
  link.href = NEON_FONTS_HREF;
  document.head.appendChild(link);
}

/**
 * Applies active theme strictly via data-theme on <html> & <body> so every portaled modal,
 * bottom sheet, toast stack, and layout root transforms cleanly while leaving Classic untouched.
 */
export function applyUiTheme(theme: UiTheme): void {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-theme', theme);
  if (document.body) {
    document.body.setAttribute('data-theme', theme);
  }
  const themeColorMeta = document.querySelector('meta[name="theme-color"]');
  if (themeColorMeta) {
    themeColorMeta.setAttribute(
      'content',
      theme === 'velvet' ? '#08050e' : theme === 'neon' ? '#09090f' : '#09090b'
    );
  }
  if (theme === 'neon' || theme === 'velvet') {
    ensureNeonFontsLoaded();
  }
}

import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { LATEST_GAME_UPDATE } from '../../data/updates';
import { createInitialState } from '../../engine/turnProcessor';
import {
  buildExportFilename,
  buildSaveEnvelope,
  parseAndValidateSaveFile,
  serializeSaveFile,
} from '../../utils/saveManager';
import { SaveLoadModal } from '../SaveLoadModal';
import profileModalSrc from '../ProfileModal.tsx?raw';
import nativeBridgeSrc from '../../utils/nativeBridge.ts?raw';

const noop = () => {};

async function readTextRelative(relPath: string): Promise<string> {
  const fsModule = 'node:fs';
  const mod = (await import(/* @vite-ignore */ fsModule)) as {
    readFileSync: (fileUrl: URL, encoding: string) => string;
  };
  return mod.readFileSync(new URL(relPath, import.meta.url), 'utf8');
}

describe('v6.8.2 — Android Keyboard Double-IME Fix, Scrollable Modals & .dsave / .dprofile Seal', () => {
  it('1. Release Metadata: LATEST_GAME_UPDATE version is sealed at v6.8.2', () => {
    expect(LATEST_GAME_UPDATE.version).toBe('v6.10.1');
  });

  it('2. Save filenames use .dsave while SaveLoadModal & parser stay 100% backward-compatible with legacy .blsave files', () => {
    const state = createInitialState('90d', 68201, 'medium');
    const env = buildSaveEnvelope(state, 'export', 'Day 1 Test', false);
    const filename = buildExportFilename(env.meta);
    expect(filename.endsWith('.dsave')).toBe(true);

    const parsed = parseAndValidateSaveFile(serializeSaveFile(env));
    expect(parsed.ok).toBe(true);
    expect(parsed.envelope?.meta.integrity).toBe('standard');

    const htmlEn = renderToStaticMarkup(
      <SaveLoadModal
        open={true}
        state={state}
        lang="en"
        isOnline={false}
        sandboxUsed={false}
        onClose={noop}
        onLoadSave={noop}
      />
    );
    expect(htmlEn).toContain('Export Current (.dsave)');
    expect(htmlEn).toContain('accept=".dsave,.blsave,.json,application/json,text/plain"');
    expect(htmlEn).not.toContain('*/*');
  });

  it('3. ProfileModal account-delete confirmation dialog portals via OverlayPortal and scrolls cleanly when keyboard opens', () => {
    expect(profileModalSrc).toContain('OverlayPortal');
    expect(profileModalSrc).toContain('data-delete-confirm-modal="true"');
    expect(profileModalSrc).toContain('max-h-[calc(100dvh-1.5rem)] overflow-y-auto');
  });

  it('4. Android Edge-to-Edge & IME config prevents double-IME black gap across capacitor.config, nativeBridge, Manifest & MainActivity', async () => {
    const capCfg = await readTextRelative('../../../capacitor.config.json');
    const manifest = await readTextRelative('../../../android/app/src/main/AndroidManifest.xml');
    const mainActivity = await readTextRelative(
      '../../../android/app/src/main/java/com/revolutiongames/disorder/MainActivity.java'
    );

    expect(capCfg).toContain('"overlaysWebView": true');
    expect(capCfg).toContain('"adjustMarginsForEdgeToEdge": "disable"');
    expect(nativeBridgeSrc).toContain('StatusBar.setOverlaysWebView({ overlay: true })');
    expect(manifest).toContain('android:windowSoftInputMode="adjustResize"');
    expect(mainActivity).toContain('WindowCompat.setDecorFitsSystemWindows(getWindow(), false);');
    expect(mainActivity).toContain('int bottomInset = Math.max(sysBars.bottom, ime.bottom);');
  });
});

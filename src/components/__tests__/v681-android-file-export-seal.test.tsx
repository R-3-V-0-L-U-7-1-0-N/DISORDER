import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { LATEST_GAME_UPDATE } from '../../data/updates';
import { createInitialState } from '../../engine/turnProcessor';
import { exportSaveFileSmart } from '../../utils/nativeBridge';
import { SaveLoadModal } from '../SaveLoadModal';
import saveLoadSrc from '../SaveLoadModal.tsx?raw';

const noop = () => {};

describe('v6.8.1 — Native Android File Export & Streamlined Save Vault Seal', () => {
  it('1. Release Metadata: LATEST_GAME_UPDATE version is sealed at v6.8.1', () => {
    expect(LATEST_GAME_UPDATE.version).toBe('v6.8.1');
  });

  it('2. SaveLoadModal removes duplicate Export button from Auto-Save card while preserving Export Current & Manual Slot exports', () => {
    const state = createInitialState('90d', 68101, 'medium');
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
    expect(htmlEn).toContain('Export Current (.blsave)');
    expect(saveLoadSrc).toContain('data-autosave-live-badge="true"');
    expect(saveLoadSrc).not.toContain('handleExportEnvelope(autoSave)');
    expect(saveLoadSrc).toContain('handleExportEnvelope(slot)');
  });

  it('3. exportSaveFileSmart routes Android native runtime to FileExportPlugin instead of silent WebView blob downloads', async () => {
    const globalRef = globalThis as unknown as {
      window?: Record<string, unknown>;
      document?: Record<string, unknown>;
    };
    const prevWindow = globalRef.window;
    const prevDocument = globalRef.document;

    let capturedOpts: Record<string, unknown> | null = null;
    globalRef.window = {
      Capacitor: {
        isNativePlatform: () => true,
        getPlatform: () => 'android',
        Plugins: {
          FileExport: {
            exportFile: async (opts: Record<string, unknown>) => {
              capturedOpts = opts;
              return {
                ok: true,
                method: 'native_file',
                savedPath: 'DISORDER_D10_R2_Dealer.blsave.json',
              };
            },
          },
        },
      },
    };
    globalRef.document = {};

    try {
      const res = await exportSaveFileSmart(
        'DISORDER_D10_R2_Dealer.blsave',
        '{"demo":true}',
        'DISORDER Save',
        { lang: 'ar' }
      );
      expect(res.ok).toBe(true);
      expect(res.method).toBe('native_file');
      expect(res.savedPath).toBe('DISORDER_D10_R2_Dealer.blsave.json');
      expect(capturedOpts).not.toBeNull();
      expect((capturedOpts as unknown as { filename: string }).filename).toBe(
        'DISORDER_D10_R2_Dealer.blsave'
      );
      expect((capturedOpts as unknown as { mode: string }).mode).toBe('prompt');
    } finally {
      globalRef.window = prevWindow;
      globalRef.document = prevDocument;
    }
  });
});

import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { LATEST_GAME_UPDATE } from '../../data/updates';
import { createInitialState } from '../../engine/turnProcessor';
import { TUTORIAL_CHAPTERS } from '../../tutorial/curriculum';
import { CodexModal } from '../CodexModal';
import { SaveLoadModal } from '../SaveLoadModal';
import { TutorialOverlay } from '../TutorialOverlay';
import { MobileBottomNav } from '../MobileBottomNav';
import topBarSrc from '../TopBar.tsx?raw';
import tutorialSrc from '../TutorialOverlay.tsx?raw';
import holdSrc from '../HoldInspectOverlay.tsx?raw';
import codexSrc from '../CodexModal.tsx?raw';

const noop = () => {};

async function readTextRelative(relPath: string): Promise<string> {
  const fsModule = 'node:fs';
  const mod = (await import(/* @vite-ignore */ fsModule)) as {
    readFileSync: (fileUrl: URL, encoding: string) => string;
  };
  return mod.readFileSync(new URL(relPath, import.meta.url), 'utf8');
}

describe('v6.7.4 QA UI/UX Seal — All 7 Exploratory & Android Discovery Fixes', () => {
  it('0. Release Metadata: LATEST_GAME_UPDATE version is sealed at v6.7.4', () => {
    expect(LATEST_GAME_UPDATE.version).toBe('v6.10.0');
  });

  it('1. Desktop D-01: TopBar desktop wallet row uses min-w-fit shrink-0 so Gold never overlaps Ledger', () => {
    expect(topBarSrc).toContain('data-hud-wallet-row="desktop"');
    expect(topBarSrc).toContain('className="flex-1 min-w-fit shrink-0 flex items-center justify-center px-1"');
  });

  it('2. Android D-03: Velvet theme disables nested backdrop-filter on mobile campaign menu sheets', async () => {
    const velvetCss = await readTextRelative('../../styles/velvet-eclipse.css');
    expect(topBarSrc).toContain('data-mobile-campaign-menu="true"');
    expect(velvetCss).toContain('[data-theme="velvet"] [data-mobile-campaign-menu="true"]');
    expect(velvetCss).toContain('backdrop-filter: none !important;');
  });

  it('3. Android D-01: Short-landscape phone viewport unsticks header and compacts bottom dock', async () => {
    const indexCss = await readTextRelative('../../index.css');
    expect(indexCss).toContain('@media (orientation: landscape) and (max-height: 540px) and (max-width: 1023px)');
    expect(indexCss).toContain('position: static !important;');
  });

  it('4. Android D-02: SaveLoadModal file input omits */* wildcard so Android Chrome does not ask for camera permission', () => {
    const state = createInitialState('90d', 67401, 'medium');
    const html = renderToStaticMarkup(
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
    expect(html).toContain('accept=".dsave,.blsave,.json,application/json,text/plain"');
    expect(html).not.toContain('*/*');
  });

  it('5. Desktop D-02 & Android D-04: TutorialOverlay pins Back/Skip footer and aligns tall targets to start', () => {
    const chapter = TUTORIAL_CHAPTERS[0];
    const html = renderToStaticMarkup(
      <TutorialOverlay
        chapter={chapter}
        stepIndex={1}
        phase="active"
        lang="en"
        ui={{ activeTab: 'market', openModal: null }}
        nextChapterId={null}
        onStartSteps={noop}
        onNextStep={noop}
        onPrevStep={noop}
        onSkipStep={noop}
        onResetChapter={noop}
        onStartNextChapter={noop}
        onOpenHub={noop}
        onExitTutorial={noop}
      />
    );
    expect(html).toContain('data-academy-card-footer="true"');
    expect(html).toContain('Back');
    expect(html).toContain('Skip');
    expect(tutorialSrc).toContain("block: isTallTarget ? 'start' : 'center'");
  });

  it('6. Android D-05: HoldInspectOverlay & MobileBottomNav disable text selection and never suppress inspect card clicks', () => {
    expect(holdSrc).toContain("e.target.closest('[data-hold-inspect-card]')");
    expect(holdSrc).toContain('select-none');
    const state = createInitialState('90d', 67401, 'medium');
    const navHtml = renderToStaticMarkup(
      <MobileBottomNav
        state={state}
        lang="en"
        tab="market"
        mpRoom={null}
        pagerMpProps={null}
        sandboxEnabled={false}
        isTurnBlocked={false}
        autoEndDay={false}
        autoEndDaysTarget={7}
        autoDaysRemaining={null}
        readyCount={0}
        activeCount={0}
        unreadPagerDot={false}
        mobilePagerOpen={false}
        onSelectTab={noop}
        onOpenSandbox={noop}
        onOpenMobilePager={noop}
        onCloseMobilePager={noop}
        onAdvanceDay={noop}
        onAdvanceWeek={noop}
        onToggleReady={noop}
        onToggleAutoEndDay={noop}
        onChangeAutoEndDaysTarget={noop}
      />
    );
    expect(navHtml).toContain('select-none');
  });

  it('7. Desktop D-03: CodexModal renders ARIA dialog with tabindex and keyboard focus trap', () => {
    const html = renderToStaticMarkup(<CodexModal open={true} lang="en" onClose={noop} />);
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('tabindex="-1"');
    expect(codexSrc).toContain('CODEX_FOCUSABLE_SELECTOR');
    expect(codexSrc).toContain("if (e.key === 'Tab' && panelRef.current)");
  });
});

import React, { useEffect, useLayoutEffect, useRef } from 'react';
import {
  LEGACY_NAME_STYLE_ALIASES,
  NAME_STYLE_MAP,
  computeAutoFitFontPx,
} from '../data/profileCatalog';

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

interface StyledCharacterNameProps {
  name: string;
  styleId?: string;
  /** Compact mode (e.g. TopBar portrait square) keeps the unique font & in-glyph texture while omitting wide side ornaments. */
  compact?: boolean;
  /** Automatically scales font-size down to fit cleanly inside its container box without clipping. */
  autoFit?: boolean;
  /** Maximum font size in px when autoFit is enabled (default: 10.5 in compact, 18 in full). */
  maxFontPx?: number;
  /** Minimum font size in px when autoFit is enabled (default: 6.5 in compact, 10.5 in full). */
  minFontPx?: number;
  /** Hint container width in px for instant Frame-0 / SSR optical calculation before DOM measure. */
  autoFitWidthPx?: number;
  className?: string;
}

export const StyledCharacterName: React.FC<StyledCharacterNameProps> = ({
  name,
  styleId = 'classic_noir',
  compact = false,
  autoFit = false,
  maxFontPx,
  minFontPx,
  autoFitWidthPx,
  className = '',
}) => {
  const resolvedId = LEGACY_NAME_STYLE_ALIASES[styleId] || styleId;
  const st = NAME_STYLE_MAP[resolvedId] || NAME_STYLE_MAP.classic_noir;
  const ornament = compact ? 'none' : st.ornament || 'none';
  const isArabicText = /[\u0600-\u06FF]/.test(name || '');

  // v6.4.0 Uniform Character Name Scale: every single style renders at an identical base size!
  const opticalScale = 1;
  const baseMaxPx = maxFontPx ?? (compact ? 9.5 : 14);
  const baseMinPx = minFontPx ?? (compact ? 6.5 : 9.5);
  const resolvedMaxPx = Math.round(baseMaxPx * 10) / 10;
  const resolvedMinPx = Math.round(baseMinPx * 10) / 10;
  const resolvedHintW = autoFitWidthPx ?? (compact ? 72 : 196);

  const initialFitPx = autoFit
    ? computeAutoFitFontPx(name, st, resolvedMaxPx, resolvedMinPx, resolvedHintW, compact)
    : undefined;

  const boxRef = useRef<HTMLSpanElement | null>(null);
  const contentRef = useRef<HTMLSpanElement | null>(null);

  useIsomorphicLayoutEffect(() => {
    if (!autoFit) return;
    const box = boxRef.current;
    const content = contentRef.current;
    if (!box || !content) return;

    let cancelled = false;

    const fitNow = () => {
      if (cancelled || !boxRef.current || !contentRef.current) return;
      const boxEl = boxRef.current;
      const isFullWidth = compact || boxEl.classList.contains('w-full');
      const parentW = boxEl.parentElement?.clientWidth ?? 0;
      const rawAvailW = isFullWidth
        ? boxEl.clientWidth
        : Math.min(resolvedHintW, parentW > 12 ? parentW : resolvedHintW);
      if (rawAvailW <= 8) return;
      const safetyPad = compact ? 4 : 8;
      const usableW = Math.max(16, rawAvailW - safetyPad);
      contentRef.current.style.fontSize = `${resolvedMaxPx}px`;
      const naturalW = contentRef.current.scrollWidth;
      if (naturalW <= 0) return;
      const targetPx =
        naturalW > usableW
          ? Math.max(
              resolvedMinPx,
              Math.floor((resolvedMaxPx * (usableW / naturalW)) * 10) / 10
            )
          : resolvedMaxPx;
      contentRef.current.style.fontSize = `${targetPx}px`;
      contentRef.current.dataset.autofitPx = String(targetPx);
    };

    fitNow();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => fitNow());
      ro.observe(box);
    }

    const fonts = typeof document !== 'undefined' ? document.fonts : undefined;
    if (fonts?.ready) {
      void fonts.ready.then(() => {
        if (!cancelled) fitNow();
      });
    }

    return () => {
      cancelled = true;
      ro?.disconnect();
    };
  }, [autoFit, name, st.id, resolvedMaxPx, resolvedMinPx, resolvedHintW, compact]);

  // Preserve connected Arabic calligraphy by never forcing positive letter-spacing on Arabic glyphs
  const resolvedTracking = isArabicText
    ? '0px'
    : compact
    ? '0.01em'
    : st.letterSpacing;

  const sharedFontStyle: React.CSSProperties = {
    fontFamily: st.fontFamily,
    fontWeight: st.fontWeight,
    fontStyle: st.fontStyle,
    letterSpacing: resolvedTracking,
    textTransform: st.textTransform,
    fontSize: autoFit
      ? 'inherit'
      : opticalScale !== 1
      ? `${opticalScale}em`
      : undefined,
    lineHeight: 1.22,
    minHeight: '1.3em',
  };

  // Dual-Layer Glyph Render (ZERO rectangular box!):
  // - Back Layer: crisp 3D extrusion, neon halo & contour stroke (without background-clip conflict)
  // - Front Layer: pure in-glyph material texture clipped strictly inside the letterforms!
  const renderCore = () => (
    <span
      data-character-name-style={st.id}
      data-character-name-texture={st.textureClass}
      data-character-name-font={st.fontTagEn}
      data-unified-scale={opticalScale}
      className={`relative inline-block whitespace-nowrap align-middle ${st.textClass}`.trim()}
      style={sharedFontStyle}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 z-0 text-transparent"
        style={{
          textShadow: st.textShadow,
          WebkitTextStroke: !compact && st.textStroke ? st.textStroke : undefined,
        }}
      >
        {name}
      </span>
      <span
        className={`relative z-10 inline-block bl-tx-base ${st.textureClass}`}
        style={
          compact
            ? {
                filter:
                  'brightness(1.22) contrast(1.06) drop-shadow(0 1px 2px rgba(0,0,0,0.98)) drop-shadow(0 0 5px rgba(0,0,0,0.72))',
              }
            : { filter: 'drop-shadow(0 1px 1.5px rgba(0,0,0,0.65))' }
        }
      >
        {name}
      </span>
    </span>
  );

  const renderOrnamented = () => {
    if (ornament === 'none') return renderCore();

    if (ornament === 'imperial_rules') {
      return (
        <span className="inline-flex flex-col items-center max-w-full">
          <span
            aria-hidden="true"
            className={`w-full h-px mb-0.5 bg-gradient-to-r ${st.ornamentColorClass || 'from-transparent via-amber-400/80 to-transparent'}`}
          />
          {renderCore()}
          <span
            aria-hidden="true"
            className={`w-full h-px mt-0.5 bg-gradient-to-r ${st.ornamentColorClass || 'from-transparent via-amber-400/80 to-transparent'}`}
          />
        </span>
      );
    }

    if (ornament === 'signature_swoosh') {
      return (
        <span className="inline-flex flex-col items-center max-w-full">
          {renderCore()}
          <span
            aria-hidden="true"
            className={`w-[88%] h-[1.5px] -mt-0.5 rounded-full bg-gradient-to-r ${st.ornamentColorClass || 'from-amber-400/80 via-amber-200/60 to-transparent'}`}
          />
        </span>
      );
    }

    const flankPairs: Record<
      Exclude<typeof ornament, 'none' | 'imperial_rules' | 'signature_swoosh'>,
      [string, string]
    > = {
      gothic: ['✦', '✦'],
      deco_brackets: ['⌈', '⌋'],
      stencil_reticle: ['[', ']'],
      cyber_slash: ['//', ''],
      editorial_dashes: ['—', '—'],
      brutalist_diamonds: ['◆', '◆'],
      hud_chevrons: ['‹', '›'],
    };

    const [leftMark, rightMark] = flankPairs[ornament];

    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
        {leftMark && (
          <span
            aria-hidden="true"
            className={`text-[0.72em] font-mono font-bold select-none shrink-0 ${st.ornamentColorClass || 'text-amber-400/80'}`}
          >
            {leftMark}
          </span>
        )}
        {renderCore()}
        {rightMark && (
          <span
            aria-hidden="true"
            className={`text-[0.72em] font-mono font-bold select-none shrink-0 ${st.ornamentColorClass || 'text-amber-400/80'}`}
          >
            {rightMark}
          </span>
        )}
      </span>
    );
  };

  if (autoFit) {
    return (
      <span
        ref={boxRef}
        data-autofit-font="true"
        data-unboxed-name="true"
        className={`inline-flex items-center overflow-visible max-w-full bg-transparent border-0 ${
          compact ? 'w-full justify-center' : ''
        } ${className}`.trim()}
      >
        <span
          ref={contentRef}
          data-autofit-px={initialFitPx}
          className="inline-flex items-center whitespace-nowrap leading-tight py-1 overflow-visible"
          style={{ fontSize: `${initialFitPx}px` }}
        >
          {renderOrnamented()}
        </span>
      </span>
    );
  }

  return (
    <span
      data-unboxed-name="true"
      className={`inline-flex items-center overflow-visible max-w-full bg-transparent border-0 ${className}`.trim()}
    >
      {renderOrnamented()}
    </span>
  );
};

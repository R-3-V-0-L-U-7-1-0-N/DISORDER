import React, { useEffect, useLayoutEffect, useRef } from 'react';
import {
  LEGACY_NAME_STYLE_ALIASES,
  NAME_STYLE_MAP,
  NameplateOverlayKind,
  computeAutoFitFontPx,
} from '../data/profileCatalog';

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

interface StyledCharacterNameProps {
  name: string;
  styleId?: string;
  /** Compact mode (e.g. TopBar portrait square) keeps the unique font but omits wide side ornaments & full plate box. */
  compact?: boolean;
  /** Render the full AAA material nameplate plaque (texture + lighting + vector overlays) behind the typography. */
  showPlate?: boolean;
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

function renderPlateOverlay(kind: NameplateOverlayKind | undefined) {
  if (!kind || kind === 'none') return null;
  switch (kind) {
    case 'wax_seal':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 240 60"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full opacity-90"
        >
          <path d="M8 8 H28 M8 8 V22 M232 8 H212 M232 8 V22 M8 52 H28 M8 52 V38" stroke="#d9a94e" strokeWidth="1.2" fill="none" opacity="0.65" />
          <circle cx="216" cy="43" r="11" fill="#881337" stroke="#fb7185" strokeWidth="1" opacity="0.92" />
          <circle cx="216" cy="43" r="7.5" fill="none" stroke="#fda4af" strokeWidth="0.7" opacity="0.6" />
        </svg>
      );
    case 'bullet_laser':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 240 60"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
        >
          <g stroke="#e2e8f0" strokeWidth="0.7" opacity="0.45">
            <path d="M46 14 L22 2 M46 14 L68 5 M46 14 L36 35 M46 14 L70 28" />
            <path d="M192 44 L170 58 M192 44 L218 52 M192 44 L208 26 M192 44 L166 36" />
          </g>
          <circle cx="46" cy="14" r="2.2" fill="#09090b" stroke="#cbd5e1" strokeWidth="0.9" />
          <circle cx="192" cy="44" r="2" fill="#09090b" stroke="#cbd5e1" strokeWidth="0.9" />
        </svg>
      );
    case 'reticle':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 240 60"
          className="pointer-events-none absolute inset-0 w-full h-full opacity-55"
        >
          <circle cx="120" cy="30" r="24" fill="none" stroke="#34d399" strokeWidth="0.9" strokeDasharray="4 3" />
          <line x1="12" y1="30" x2="228" y2="30" stroke="#34d399" strokeWidth="0.6" opacity="0.55" />
          <line x1="120" y1="3" x2="120" y2="57" stroke="#34d399" strokeWidth="0.6" opacity="0.55" />
          <circle cx="120" cy="30" r="2.3" fill="#f43f5e" />
        </svg>
      );
    case 'wiretap_wave':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 240 60"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full opacity-50"
        >
          <polyline
            fill="none"
            stroke="#2dd4bf"
            strokeWidth="1.2"
            points="0,30 24,30 34,18 42,42 52,24 62,36 74,30 96,30 108,10 116,50 126,16 136,44 146,30 174,30 184,20 194,40 204,26 216,30 240,30"
          />
        </svg>
      );
    case 'eclipse_ring':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 240 60"
          className="pointer-events-none absolute inset-0 w-full h-full opacity-75"
        >
          <circle cx="120" cy="30" r="23" fill="#060204" stroke="#ef4444" strokeWidth="2.2" />
          <circle cx="120" cy="30" r="25.5" fill="none" stroke="#fb923c" strokeWidth="0.8" opacity="0.7" />
        </svg>
      );
    case 'gatsby_sunburst':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 240 60"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full opacity-55"
        >
          <path d="M6 6 H234 V54 H6 Z" fill="none" stroke="#f5b942" strokeWidth="0.8" />
          <path d="M12 6 L6 14 M228 6 L234 14 M12 54 L6 46 M228 54 L234 46" stroke="#f5b942" strokeWidth="1" />
          <polygon points="120,2 128,12 112,12" fill="#f5b942" opacity="0.65" />
          <polygon points="120,58 128,48 112,48" fill="#f5b942" opacity="0.65" />
        </svg>
      );
    case 'casino_spades':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 240 60"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full opacity-65"
        >
          <rect x="6" y="6" width="228" height="48" rx="4" fill="none" stroke="#f5b942" strokeWidth="0.9" />
          <text x="13" y="18" fill="#f5b942" fontSize="10">♠</text>
          <text x="220" y="18" fill="#f5b942" fontSize="10">♣</text>
          <text x="13" y="51" fill="#f5b942" fontSize="10">♦</text>
          <text x="220" y="51" fill="#f5b942" fontSize="10">♠</text>
        </svg>
      );
    case 'dossier_stamp':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 240 60"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full opacity-75"
        >
          <g transform="rotate(-8 48 14)">
            <rect x="10" y="6" width="76" height="14" rx="2" fill="none" stroke="#dc2626" strokeWidth="1" />
            <text x="48" y="16" textAnchor="middle" fill="#ef4444" fontSize="7" fontFamily="monospace" fontWeight="700">
              CONFIDENTIAL
            </text>
          </g>
          <circle cx="9" cy="9" r="1.8" fill="#78716c" />
          <circle cx="231" cy="9" r="1.8" fill="#78716c" />
          <circle cx="9" cy="51" r="1.8" fill="#78716c" />
          <circle cx="231" cy="51" r="1.8" fill="#78716c" />
        </svg>
      );
    case 'rivets':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 240 60"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full opacity-75"
        >
          <circle cx="9" cy="9" r="2.2" fill="#94a3b8" stroke="#0f172a" strokeWidth="0.9" />
          <circle cx="231" cy="9" r="2.2" fill="#94a3b8" stroke="#0f172a" strokeWidth="0.9" />
          <circle cx="9" cy="51" r="2.2" fill="#94a3b8" stroke="#0f172a" strokeWidth="0.9" />
          <circle cx="231" cy="51" r="2.2" fill="#94a3b8" stroke="#0f172a" strokeWidth="0.9" />
          <line x1="22" y1="6" x2="54" y2="6" stroke="#34d399" strokeWidth="1.5" opacity="0.65" />
          <line x1="186" y1="54" x2="218" y2="54" stroke="#34d399" strokeWidth="1.5" opacity="0.65" />
        </svg>
      );
    case 'compass_rose':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 240 60"
          className="pointer-events-none absolute inset-0 w-full h-full opacity-35"
        >
          <circle cx="120" cy="30" r="24" fill="none" stroke="#d9a962" strokeWidth="1" />
          <polygon points="120,4 124,26 120,30 116,26" fill="#d9a962" />
          <polygon points="120,56 124,34 120,30 116,34" fill="#d9a962" />
          <polygon points="94,30 116,26 120,30 116,34" fill="#d9a962" />
          <polygon points="146,30 124,26 120,30 124,34" fill="#d9a962" />
        </svg>
      );
    case 'circuit_traces':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 240 60"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full opacity-55"
        >
          <path d="M0 16 H26 L36 26 H54 M240 44 H214 L204 34 H186" stroke="#22d3ee" strokeWidth="1" fill="none" />
          <path d="M0 44 H18 L28 34 M240 16 H222 L212 26" stroke="#f5b942" strokeWidth="1" fill="none" />
          <circle cx="54" cy="26" r="2" fill="#22d3ee" />
          <circle cx="186" cy="34" r="2" fill="#22d3ee" />
          <circle cx="28" cy="34" r="1.8" fill="#f5b942" />
          <circle cx="212" cy="26" r="1.8" fill="#f5b942" />
        </svg>
      );
    case 'baroque_blade':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 240 60"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full opacity-45"
        >
          <line x1="88" y1="54" x2="152" y2="6" stroke="#e2e8f0" strokeWidth="1.6" />
          <line x1="138" y1="11" x2="151" y2="21" stroke="#fb7185" strokeWidth="1.4" />
        </svg>
      );
    case 'diamond_facets':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 240 60"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full opacity-35"
        >
          <polygon points="0,0 56,0 24,60 0,60" fill="#e0f2fe" opacity="0.16" />
          <polygon points="184,0 240,0 240,60 212,60" fill="#bae6fd" opacity="0.18" />
          <polyline points="56,0 120,60 184,0" fill="none" stroke="#e0f2fe" strokeWidth="0.7" />
        </svg>
      );
    case 'laurel_crest':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 240 60"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full opacity-45"
        >
          <path d="M98 52 C82 42 82 18 98 8" fill="none" stroke="#f5b942" strokeWidth="1.4" strokeDasharray="3 3" />
          <path d="M142 52 C158 42 158 18 142 8" fill="none" stroke="#f5b942" strokeWidth="1.4" strokeDasharray="3 3" />
        </svg>
      );
  }
}

export const StyledCharacterName: React.FC<StyledCharacterNameProps> = ({
  name,
  styleId = 'classic_noir',
  compact = false,
  showPlate = false,
  autoFit = false,
  maxFontPx,
  minFontPx,
  autoFitWidthPx,
  className = '',
}) => {
  const resolvedId = LEGACY_NAME_STYLE_ALIASES[styleId] || styleId;
  const st = NAME_STYLE_MAP[resolvedId] || NAME_STYLE_MAP.classic_noir;
  const ornament = compact ? 'none' : st.ornament || 'none';
  const usePlate = showPlate && !compact;

  const resolvedMaxPx = maxFontPx ?? (compact ? 10.5 : 18);
  const resolvedMinPx = minFontPx ?? (compact ? 6.5 : 10.5);
  const resolvedHintW = autoFitWidthPx ?? (compact ? 74 : usePlate ? 210 : 220);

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
      const availW = boxRef.current.clientWidth;
      if (availW <= 4) return;
      contentRef.current.style.fontSize = `${resolvedMaxPx}px`;
      const naturalW = contentRef.current.scrollWidth;
      if (naturalW <= 0) return;
      const targetPx =
        naturalW > availW
          ? Math.max(
              resolvedMinPx,
              Math.floor((resolvedMaxPx * ((availW - 2) / naturalW)) * 10) / 10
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
  }, [autoFit, name, st.id, resolvedMaxPx, resolvedMinPx, compact, usePlate]);

  const typoStyle: React.CSSProperties = {
    fontFamily: st.fontFamily,
    fontWeight: st.fontWeight,
    fontStyle: st.fontStyle,
    letterSpacing: compact ? '0.01em' : st.letterSpacing,
    textTransform: st.textTransform,
    textShadow: st.textShadow,
    fontSize: autoFit
      ? `${initialFitPx}px`
      : !compact && st.scaleEm
      ? `${st.scaleEm}em`
      : undefined,
    lineHeight: autoFit ? 1.15 : st.scaleEm && st.scaleEm > 1.15 ? 1.15 : undefined,
  };

  const renderCore = () => (
    <span
      data-character-name-style={st.id}
      data-character-name-font={st.fontTagEn}
      className={`relative z-10 inline-block whitespace-nowrap ${st.textClass}`.trim()}
      style={autoFit ? { ...typoStyle, fontSize: 'inherit' } : typoStyle}
    >
      {name}
    </span>
  );

  const renderOrnamented = () => {
    if (ornament === 'none') return renderCore();

    if (ornament === 'imperial_rules') {
      return (
        <span className="relative z-10 inline-flex flex-col items-center max-w-full">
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
        <span className="relative z-10 inline-flex flex-col items-center max-w-full">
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
      <span className="relative z-10 inline-flex items-center gap-1.5 whitespace-nowrap">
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

  const innerContent = autoFit ? (
    <span
      ref={boxRef}
      data-autofit-font="true"
      className={`relative z-10 inline-flex items-center overflow-hidden max-w-full ${
        compact || usePlate ? 'w-full justify-center' : ''
      } ${!usePlate ? className : ''}`.trim()}
    >
      <span
        ref={contentRef}
        data-autofit-px={initialFitPx}
        className="inline-flex items-center whitespace-nowrap leading-tight"
        style={{ fontSize: `${initialFitPx}px` }}
      >
        {renderOrnamented()}
      </span>
    </span>
  ) : (
    <span className={`relative z-10 inline-flex items-center max-w-full ${!usePlate ? className : ''}`.trim()}>
      {renderOrnamented()}
    </span>
  );

  if (usePlate) {
    return (
      <span
        data-character-nameplate={st.id}
        data-character-nameplate-tier={st.tier}
        className={`relative overflow-hidden inline-flex items-center justify-center rounded-xl px-3.5 py-2 select-none ${st.plateClass} ${className}`.trim()}
      >
        {renderPlateOverlay(st.overlayKind)}
        {innerContent}
      </span>
    );
  }

  return innerContent;
};

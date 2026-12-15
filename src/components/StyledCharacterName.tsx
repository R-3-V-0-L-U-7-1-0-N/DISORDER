import React from 'react';
import { LEGACY_NAME_STYLE_ALIASES, NAME_STYLE_MAP } from '../data/profileCatalog';

interface StyledCharacterNameProps {
  name: string;
  styleId?: string;
  /** Compact mode (e.g. tiny TopBar portrait square) keeps the unique font but omits wide side ornaments. */
  compact?: boolean;
  className?: string;
}

export const StyledCharacterName: React.FC<StyledCharacterNameProps> = ({
  name,
  styleId = 'classic_noir',
  compact = false,
  className = '',
}) => {
  const resolvedId = LEGACY_NAME_STYLE_ALIASES[styleId] || styleId;
  const st = NAME_STYLE_MAP[resolvedId] || NAME_STYLE_MAP.classic_noir;
  const ornament = compact ? 'none' : st.ornament || 'none';

  const typoStyle: React.CSSProperties = {
    fontFamily: st.fontFamily,
    fontWeight: st.fontWeight,
    fontStyle: st.fontStyle,
    letterSpacing: compact ? undefined : st.letterSpacing,
    textTransform: st.textTransform,
    textShadow: st.textShadow,
    fontSize: !compact && st.scaleEm ? `${st.scaleEm}em` : undefined,
    lineHeight: st.scaleEm && st.scaleEm > 1.15 ? 1.15 : undefined,
  };

  const coreText = (
    <span
      data-character-name-style={st.id}
      data-character-name-font={st.fontTagEn}
      className={`inline-block ${st.textClass} ${compact ? className : ''}`.trim()}
      style={typoStyle}
    >
      {name}
    </span>
  );

  if (ornament === 'none') {
    return (
      <span className={`inline-flex items-center max-w-full ${compact ? '' : className}`.trim()}>
        {coreText}
      </span>
    );
  }

  if (ornament === 'imperial_rules') {
    return (
      <span className={`inline-flex flex-col items-start max-w-full ${className}`.trim()}>
        <span
          aria-hidden="true"
          className={`w-full h-px mb-0.5 bg-gradient-to-r ${st.ornamentColorClass || 'from-transparent via-amber-400/80 to-transparent'}`}
        />
        {coreText}
        <span
          aria-hidden="true"
          className={`w-full h-px mt-0.5 bg-gradient-to-r ${st.ornamentColorClass || 'from-transparent via-amber-400/80 to-transparent'}`}
        />
      </span>
    );
  }

  if (ornament === 'signature_swoosh') {
    return (
      <span className={`inline-flex flex-col items-start max-w-full ${className}`.trim()}>
        {coreText}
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
    <span className={`inline-flex items-center gap-1.5 max-w-full ${className}`.trim()}>
      {leftMark && (
        <span
          aria-hidden="true"
          className={`text-[0.72em] font-mono font-bold select-none shrink-0 ${st.ornamentColorClass || 'text-amber-400/80'}`}
        >
          {leftMark}
        </span>
      )}
      {coreText}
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

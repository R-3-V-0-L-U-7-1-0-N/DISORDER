import React from 'react';
import { NAME_STYLE_MAP } from '../data/profileCatalog';

interface StyledCharacterNameProps {
  name: string;
  styleId?: string;
  className?: string;
}

export const StyledCharacterName: React.FC<StyledCharacterNameProps> = ({
  name,
  styleId = 'classic_noir',
  className = '',
}) => {
  const style = NAME_STYLE_MAP[styleId] || NAME_STYLE_MAP.classic_noir;
  return (
    <span
      data-character-name-style={style.id}
      className={`inline-block ${style.textClass} ${className}`.trim()}
      style={style.glowShadow ? { filter: `drop-shadow(${style.glowShadow})` } : undefined}
    >
      {name}
    </span>
  );
};

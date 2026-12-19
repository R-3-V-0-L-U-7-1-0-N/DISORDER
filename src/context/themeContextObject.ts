import { createContext } from 'react';
import { GameTheme } from './themeUtils';

export interface ThemeContextValue {
  theme: GameTheme;
  isClassic: boolean;
  isNeon: boolean;
  isVelvet: boolean;
  setTheme: (next: GameTheme) => void;
  toggleTheme: () => void;
}

export const DEFAULT_FALLBACK_THEME: ThemeContextValue = {
  theme: 'classic',
  isClassic: true,
  isNeon: false,
  isVelvet: false,
  setTheme: () => {},
  toggleTheme: () => {},
};

export const ThemeContext = createContext<ThemeContextValue>(DEFAULT_FALLBACK_THEME);

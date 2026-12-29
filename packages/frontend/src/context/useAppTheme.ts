import { useContext } from 'react';
import { ThemeContext, type ThemeContextValue } from './theme-context-base';

export function useAppTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useAppTheme must be used inside AppThemeProvider');
  }
  return ctx;
}

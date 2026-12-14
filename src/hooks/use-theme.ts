import { createContext, createElement, useContext, type PropsWithChildren } from 'react';

import { Colors, type ThemePalette } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useThemePalette } from '@/hooks/use-theme-palette';

const SwiftFuelThemeContext = createContext<ThemePalette>(Colors.light);

export function SwiftFuelThemeProvider({ children }: PropsWithChildren) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const palette = useThemePalette(scheme);

  return createElement(SwiftFuelThemeContext.Provider, { value: palette }, children);
}

export function useTheme() {
  return useContext(SwiftFuelThemeContext);
}

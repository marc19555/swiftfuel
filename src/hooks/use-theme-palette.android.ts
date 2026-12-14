import { getMaterialColors, isDynamicColorAvailable } from '@expo/ui/jetpack-compose';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { Colors, type ThemePalette, type ThemeScheme } from '@/constants/theme';

function readPalette(scheme: ThemeScheme): ThemePalette {
  const colors = getMaterialColors({ scheme });

  return {
    text: colors.onSurface,
    textSecondary: colors.onSurfaceVariant,
    background: colors.background,
    surface: colors.surface,
    backgroundElement: colors.surfaceContainerHigh,
    backgroundSelected: colors.secondaryContainer,
    outline: colors.outline,
    outlineVariant: colors.outlineVariant,
    primary: colors.primary,
    onPrimary: colors.onPrimary,
    primaryContainer: colors.primaryContainer,
    onPrimaryContainer: colors.onPrimaryContainer,
    secondaryContainer: colors.secondaryContainer,
    onSecondaryContainer: colors.onSecondaryContainer,
    tertiaryContainer: colors.tertiaryContainer,
    onTertiaryContainer: colors.onTertiaryContainer,
    error: colors.error,
    onError: colors.onError,
    errorContainer: colors.errorContainer,
    onErrorContainer: colors.onErrorContainer,
  };
}

function readPalettes(): Record<ThemeScheme, ThemePalette> {
  if (!isDynamicColorAvailable) return Colors;

  return {
    light: readPalette('light'),
    dark: readPalette('dark'),
  };
}

export function useThemePalette(scheme: ThemeScheme): ThemePalette {
  const [palettes, setPalettes] = useState(readPalettes);

  useEffect(() => {
    if (!isDynamicColorAvailable) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setPalettes(readPalettes());
    });

    return () => subscription.remove();
  }, []);

  return palettes[scheme];
}

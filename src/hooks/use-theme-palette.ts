import { Colors, type ThemePalette, type ThemeScheme } from '@/constants/theme';

export function useThemePalette(scheme: ThemeScheme): ThemePalette {
  return Colors[scheme];
}

/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://unistyl.es/), etc.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#181D19',
    textSecondary: '#46524A',
    background: '#F6FBF6',
    surface: '#FFFFFF',
    backgroundElement: '#E8F0E9',
    backgroundSelected: '#D9EDE0',
    outline: '#68756B',
    outlineVariant: '#C4D0C6',
    primary: '#23644A',
    onPrimary: '#FFFFFF',
    primaryContainer: '#B5F0D0',
    onPrimaryContainer: '#093726',
    secondaryContainer: '#D9EDE0',
    onSecondaryContainer: '#253E31',
    tertiaryContainer: '#F7E5BC',
    onTertiaryContainer: '#523F16',
    error: '#BA1A1A',
    onError: '#FFFFFF',
    errorContainer: '#FFDAD6',
    onErrorContainer: '#410002',
  },
  dark: {
    text: '#E4EBE5',
    textSecondary: '#B9C9BE',
    background: '#000000',
    surface: '#171D19',
    backgroundElement: '#252E28',
    backgroundSelected: '#344B3E',
    outline: '#8C9C91',
    outlineVariant: '#414E45',
    primary: '#99D4B5',
    onPrimary: '#073826',
    primaryContainer: '#1C503C',
    onPrimaryContainer: '#B6F0D0',
    secondaryContainer: '#344B3E',
    onSecondaryContainer: '#D4E8DA',
    tertiaryContainer: '#554623',
    onTertiaryContainer: '#F4E1AD',
    error: '#FFB4AB',
    onError: '#690005',
    errorContainer: '#93000A',
    onErrorContainer: '#FFDAD6',
  },
} as const;

export type ThemeScheme = keyof typeof Colors;
export type ThemeColor = keyof typeof Colors.light;
export type ThemePalette = Record<ThemeColor, string>;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;

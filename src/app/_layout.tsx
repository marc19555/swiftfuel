import { useEffect } from 'react';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import NetInfo from '@react-native-community/netinfo';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { SwiftFuelThemeProvider, useTheme } from '@/hooks/use-theme';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      retry: 2,
    },
  },
});

function ThemedNavigation() {
  const palette = useTheme();
  const dark = useColorScheme() === 'dark';
  const baseTheme = dark ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...baseTheme,
    colors: {
      ...baseTheme.colors,
      primary: palette.primary,
      background: palette.background,
      card: palette.surface,
      text: palette.text,
      border: palette.outlineVariant,
      notification: palette.error,
    },
  };

  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="ajouter-plein"
          options={{ presentation: 'modal', title: 'Ajouter un plein' }}
        />
        <Stack.Screen name="plein/[id]" options={{ title: 'Détail du plein' }} />
      </Stack>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  useEffect(() => {
    return NetInfo.addEventListener((state) => {
      const isOnline = Boolean(state.isConnected && state.isInternetReachable !== false);
      onlineManager.setOnline(isOnline);
    });
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <SwiftFuelThemeProvider>
        <ThemedNavigation />
      </SwiftFuelThemeProvider>
    </QueryClientProvider>
  );
}
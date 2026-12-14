import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '@/hooks/use-theme';

export default function TabLayout() {
  const theme = useTheme();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: theme.primary,
        tabBarInactiveTintColor: theme.textSecondary,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Consommation',
          tabBarIcon: ({ focused, size }) => (
            <Ionicons name="speedometer-outline" size={size} color={focused ? theme.primary : theme.textSecondary} />
          ),
        }}
      />
      <Tabs.Screen
        name="stations"
        options={{
          title: 'Stations E85',
          tabBarIcon: ({ focused, size }) => (
            <Ionicons name="location-outline" size={size} color={focused ? theme.primary : theme.textSecondary} />
          ),
        }}
      />
    </Tabs>
  );
}
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { AppFonts } from '../components/AppFonts';
import { useTheme } from '../theme';

export default function RootLayout() {
  const { colors } = useTheme();

  return (
    <AppFonts>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bgCanvas },
        }}
      />
    </AppFonts>
  );
}

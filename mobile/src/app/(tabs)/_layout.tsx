import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';

import { fontFamily } from '../../components/AppFonts';
import { colors } from '../../theme';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.inkPrimary,
        tabBarInactiveTintColor: colors.inkMuted,
        // Item ativo ganha um "quadrado arredondado" atrás, como na referência
        tabBarActiveBackgroundColor: colors.bgSubtle,
        tabBarStyle: {
          backgroundColor: colors.bgCard,
          borderTopColor: colors.borderSubtle,
          height: 66,
          paddingTop: 6,
          paddingBottom: 6,
        },
        tabBarItemStyle: {
          borderRadius: 14,
          marginHorizontal: 8,
        },
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '600',
          letterSpacing: 0.8,
          textTransform: 'uppercase',
          fontFamily: fontFamily.sans.semibold,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => <Ionicons name="home-outline" size={size} color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="bills"
        options={{
          title: 'Contas',
          tabBarIcon: ({ color, size }) => <Ionicons name="receipt-outline" size={size} color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="bank"
        options={{
          title: 'Banco',
          tabBarIcon: ({ color, size }) => <Ionicons name="business-outline" size={size} color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="sources"
        options={{
          title: 'Fontes',
          tabBarIcon: ({ color, size }) => <Ionicons name="wallet-outline" size={size} color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="recurring"
        options={{
          title: 'Fixas',
          tabBarIcon: ({ color, size }) => <Ionicons name="repeat-outline" size={size} color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="integration"
        options={{
          title: 'Integração',
          tabBarIcon: ({ color, size }) => <Ionicons name="extension-puzzle-outline" size={size} color={color as string} />,
        }}
      />
    </Tabs>
  );
}

import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { InstrumentSerif_400Regular } from '@expo-google-fonts/instrument-serif';
import { JetBrainsMono_600SemiBold } from '@expo-google-fonts/jetbrains-mono';
import { useFonts } from 'expo-font';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors } from '../theme/tokens';

/** Nomes das famílias registradas — use em `fontFamily` de estilos de texto. */
export const fontFamily = {
  sans: {
    regular: 'PlusJakartaSans_400Regular',
    medium: 'PlusJakartaSans_500Medium',
    semibold: 'PlusJakartaSans_600SemiBold',
    bold: 'PlusJakartaSans_700Bold',
  },
  mono: 'JetBrainsMono_600SemiBold',
  serif: 'InstrumentSerif_400Regular',
} as const;

/**
 * Carrega as fontes do app antes de renderizar `children`.
 * Enquanto carrega, exibe uma tela vazia com o fundo do canvas.
 */
export function AppFonts({ children }: { children: ReactNode }) {
  const [loaded, error] = useFonts({
    [fontFamily.sans.regular]: PlusJakartaSans_400Regular,
    [fontFamily.sans.medium]: PlusJakartaSans_500Medium,
    [fontFamily.sans.semibold]: PlusJakartaSans_600SemiBold,
    [fontFamily.sans.bold]: PlusJakartaSans_700Bold,
    [fontFamily.mono]: JetBrainsMono_600SemiBold,
    [fontFamily.serif]: InstrumentSerif_400Regular,
  });

  if (error) {
    console.warn('AppFonts: falha ao carregar fontes:', error);
  }

  if (!loaded) {
    return <View style={styles.splash} />;
  }

  return <>{children}</>;
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: colors.bgCanvas,
  },
});

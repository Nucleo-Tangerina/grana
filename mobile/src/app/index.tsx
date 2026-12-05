import { StyleSheet, Text, View } from 'react-native';

import { fontFamily } from '../components/AppFonts';
import { useTheme } from '../theme';

export default function WelcomeScreen() {
  const { colors, typography, radius, spacing } = useTheme();

  return (
    <View style={[styles.screen, { backgroundColor: colors.bgCanvas }]}>
      <View style={styles.content}>
        <Text
          style={[
            typography.hero,
            styles.title,
            { color: colors.inkPrimary, fontFamily: fontFamily.serif },
          ]}
        >
          Grana
        </Text>

        <Text style={[typography.body, styles.subtitle, { color: colors.inkSecondary }]}>
          Seus custos mensais, organizados. Sem planilha, sem surpresa no fim do mês.
        </Text>

        <View
          style={[
            styles.button,
            {
              borderColor: colors.borderStrong,
              borderRadius: radius.pill,
              marginTop: spacing.xl,
            },
          ]}
        >
          <Text style={[typography.eyebrow, { color: colors.inkPrimary }]}>Começar</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  content: {
    alignItems: 'center',
    gap: 24,
  },
  // O tamanho "grande" do serif sobrepõe o `fontSize` do token hero.
  title: {
    fontSize: 64,
    lineHeight: 64,
  },
  subtitle: {
    textAlign: 'center',
    maxWidth: 280,
  },
  button: {
    borderWidth: 1.5,
    paddingHorizontal: 24,
    paddingVertical: 16,
    backgroundColor: '#FFFFFF',
  },
});

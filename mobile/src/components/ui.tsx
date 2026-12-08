import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text as RNText,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { fontFamily } from './AppFonts';
import { colors, radius, spacing } from '../theme';
import { monthLabel, shiftMonth } from '../lib/format';

// ---------------------------------------------------------------------------
// Txt — tipografia única do app (variantes do protocolo Origin)
// ---------------------------------------------------------------------------

type Variant = 'hero' | 'eyebrow' | 'title' | 'body' | 'value' | 'tab';

const variantStyles: Record<Variant, TextStyle> = {
  hero: { fontSize: 36, fontWeight: '700', letterSpacing: -1, fontVariant: ['tabular-nums'], fontFamily: fontFamily.sans.bold },
  eyebrow: { fontSize: 11, fontWeight: '600', letterSpacing: 1.4, textTransform: 'uppercase', fontFamily: fontFamily.sans.semibold },
  title: { fontSize: 15, fontWeight: '500', fontFamily: fontFamily.sans.medium },
  body: { fontSize: 13, fontWeight: '400', fontFamily: fontFamily.sans.regular },
  value: { fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'], fontFamily: fontFamily.mono },
  tab: { fontSize: 10, fontWeight: '600', letterSpacing: 0.8, textTransform: 'uppercase', fontFamily: fontFamily.sans.semibold },
};

interface TxtProps extends TextProps {
  variant?: Variant;
  color?: string;
}

export function Txt({ variant = 'body', color, style, children, ...rest }: TxtProps) {
  return (
    <RNText {...rest} style={[variantStyles[variant], { color: color ?? colors.inkPrimary }, style]}>
      {children}
    </RNText>
  );
}

// ---------------------------------------------------------------------------
// Estrutura
// ---------------------------------------------------------------------------

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <Txt variant="eyebrow" color={colors.inkMuted} style={styles.sectionLabel}>{children}</Txt>;
}

export function EmptyState({ text }: { text: string }) {
  return (
    <View style={styles.emptyState}>
      <Txt color={colors.inkMuted} style={{ textAlign: 'center' }}>{text}</Txt>
    </View>
  );
}

export function MonthSelector({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  return (
    <View style={styles.monthRow}>
      <Pressable onPress={() => onChange(shiftMonth(month, -1))} hitSlop={16}>
        <Ionicons name="chevron-back" size={20} color={colors.inkSecondary} />
      </Pressable>
      <Txt variant="eyebrow">{monthLabel(month, 'upper')}</Txt>
      <Pressable onPress={() => onChange(shiftMonth(month, 1))} hitSlop={16}>
        <Ionicons name="chevron-forward" size={20} color={colors.inkSecondary} />
      </Pressable>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Controles
// ---------------------------------------------------------------------------

export function Chip({ label, selected, onPress, dotColor, logoUri }: {
  label: string;
  selected?: boolean;
  onPress: () => void;
  dotColor?: string;
  logoUri?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      {logoUri ? (
        <Image source={{ uri: logoUri }} style={styles.chipLogo} />
      ) : dotColor ? (
        <View style={[styles.chipDot, { backgroundColor: dotColor }]} />
      ) : null}
      <Txt variant="body" style={{ fontSize: 12 }} color={selected ? colors.inkPrimary : colors.inkSecondary}>
        {label}
      </Txt>
    </Pressable>
  );
}

export function PrimaryButton({ label, onPress, loading, disabled }: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={[styles.primaryButton, (disabled || loading) && { opacity: 0.5 }]}
    >
      {loading
        ? <ActivityIndicator color="#FFFFFF" />
        : <Txt variant="title" color="#FFFFFF" style={{ fontWeight: '600' }}>{label}</Txt>}
    </Pressable>
  );
}

export function LabeledInput({ label, style, ...rest }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: spacing.xs }}>
      <SectionLabel>{label}</SectionLabel>
      <TextInput
        placeholderTextColor={colors.inkMuted}
        style={[styles.input, style]}
        {...rest}
      />
    </View>
  );
}

export function FAB({ onPress, icon = 'add' }: { onPress: () => void; icon?: keyof typeof Ionicons.glyphMap }) {
  return (
    <Pressable onPress={onPress} style={styles.fab}>
      <Ionicons name={icon} size={28} color="#FFFFFF" />
    </Pressable>
  );
}

export function LoadingScreen() {
  return (
    <View style={styles.loadingScreen}>
      <ActivityIndicator color={colors.inkSecondary} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.bgCard,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: spacing.lg,
  },
  sectionLabel: {
    marginBottom: spacing.xs,
  },
  emptyState: {
    paddingVertical: spacing.xl,
    alignItems: 'center',
  },
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.bgCard,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipSelected: {
    borderColor: colors.borderStrong,
    backgroundColor: colors.bgSubtle,
  },
  chipDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  chipLogo: {
    width: 16,
    height: 16,
    borderRadius: 3,
  },
  primaryButton: {
    backgroundColor: colors.inkPrimary,
    borderRadius: radius.pill,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: fontFamily.sans.regular,
    color: colors.inkPrimary,
  },
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: 96,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.inkPrimary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  loadingScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bgCanvas,
  },
});

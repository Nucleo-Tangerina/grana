import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { LabeledInput, SectionLabel, Txt } from './ui';
import { colors, radius, spacing } from '../theme';
import { dateInputToISO, isoToDateInput, maskDateInput } from '../lib/format';

function isoToDate(iso: string | null): Date {
  if (!iso) return new Date();
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function dateToISO(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

interface Props {
  label?: string;
  /** ISO "YYYY-MM-DD" ou null */
  value: string | null;
  onChange: (iso: string | null) => void;
}

/**
 * Vencimento com o seletor de data nativo (roleta do iOS / calendário do
 * Android). No preview web, cai pro input mascado DD/MM/AAAA.
 */
export function DateField({ label = 'Vencimento (opcional)', value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [webText, setWebText] = useState(value ? isoToDateInput(value) : '');
  const [lastValue, setLastValue] = useState(value);

  // Sincroniza o texto do input web quando o valor muda de fora (ex.: ao
  // carregar uma conta pra editar) — padrão "adjust state during render",
  // sem efeito colateral de useEffect.
  if (lastValue !== value) {
    setLastValue(value);
    setWebText(value ? isoToDateInput(value) : '');
  }

  if (Platform.OS === 'web') {
    return (
      <LabeledInput
        label={label}
        value={webText}
        onChangeText={(text) => {
          const masked = maskDateInput(text);
          setWebText(masked);
          const iso = dateInputToISO(masked);
          if (iso !== 'invalid') onChange(iso);
        }}
        keyboardType="numeric"
        placeholder="DD/MM/AAAA"
      />
    );
  }

  const openPicker = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: isoToDate(value),
        mode: 'date',
        onValueChange: (_, date) => {
          if (date) onChange(dateToISO(date));
        },
      });
      return;
    }
    setOpen((current) => !current);
  };

  return (
    <View style={{ gap: spacing.xs }}>
      <SectionLabel>{label}</SectionLabel>
      <View style={styles.nativeRow}>
        <Pressable style={styles.dateButton} onPress={openPicker}>
          <Ionicons name="calendar-outline" size={18} color={colors.inkSecondary} />
          <Txt variant="title" color={value ? colors.inkPrimary : colors.inkMuted}>
            {value ? isoToDateInput(value) : 'Escolher data'}
          </Txt>
        </Pressable>
        {value ? (
          <Pressable
            onPress={() => {
              onChange(null);
              setOpen(false);
            }}
            hitSlop={10}
          >
            <Ionicons name="close-circle" size={20} color={colors.inkMuted} />
          </Pressable>
        ) : null}
      </View>

      {open && Platform.OS === 'ios' ? (
        <View style={styles.pickerBox}>
          <DateTimePicker
            value={isoToDate(value)}
            mode="date"
            display="spinner"
            themeVariant="light"
            onValueChange={(_, date) => {
              if (date) onChange(dateToISO(date));
            }}
            onDismiss={() => setOpen(false)}
          />
          <Pressable onPress={() => setOpen(false)} style={styles.doneButton}>
            <Txt variant="title" style={{ fontWeight: '600' }}>OK</Txt>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  nativeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  dateButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
  },
  pickerBox: {
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  doneButton: {
    alignItems: 'center',
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
});

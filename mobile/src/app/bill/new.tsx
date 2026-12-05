import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  ApiError,
  request,
  type Bill,
  type BillKind,
  type IncomeSource,
} from '../../api/client';
import { Chip, LabeledInput, LoadingScreen, PrimaryButton, SectionLabel, Txt } from '../../components/ui';
import { DateField } from '../../components/DateField';
import { useApiQuery } from '../../hooks/useApiQuery';
import {
  brlToDecimal,
  currentMonthKey,
  decimalToMask,
  maskBRLInput,
} from '../../lib/format';
import { colors, spacing } from '../../theme';

const KINDS: { value: BillKind; label: string }[] = [
  { value: 'pix', label: 'Pix' },
  { value: 'boleto', label: 'Boleto' },
  { value: 'dinheiro', label: 'Dinheiro' },
  { value: 'outro', label: 'Outro' },
];

export default function BillFormScreen() {
  const { id, month } = useLocalSearchParams<{ id?: string; month?: string }>();
  const editing = Boolean(id);
  const sourcesQ = useApiQuery<IncomeSource[]>('/sources/');

  const [loaded, setLoaded] = useState(!editing);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [dueISO, setDueISO] = useState<string | null>(null);
  const [sourceId, setSourceId] = useState<number | null>(null);
  const [kind, setKind] = useState<BillKind>('outro');
  const [person, setPerson] = useState('');
  const [pixKey, setPixKey] = useState('');
  const [digitableLine, setDigitableLine] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  useEffect(() => {
    if (!id) return;
    request<Bill>(`/bills/${id}/`)
      .then((bill) => {
        setTitle(bill.title);
        setAmount(decimalToMask(bill.amount));
        setDueISO(bill.due_date);
        setSourceId(bill.source);
        setKind(bill.kind);
        setPerson(bill.person ?? '');
        setPixKey(bill.pix_key ?? '');
        setDigitableLine(bill.digitable_line ?? '');
        setLoaded(true);
      })
      .catch((e) => setError(e instanceof ApiError ? e.message : 'Falha ao carregar a conta.'));
  }, [id]);

  const save = async () => {
    if (!title.trim()) {
      setError('Dê um nome pra conta.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload: Record<string, unknown> = {
        title: title.trim(),
        amount: brlToDecimal(amount),
        due_date: dueISO,
        source: sourceId,
        kind,
        person: person.trim() || null,
        pix_key: kind === 'pix' ? pixKey.trim() || null : null,
        digitable_line: kind === 'boleto' ? digitableLine.replace(/\D/g, '') || null : null,
      };
      // Sem vencimento, a conta entra no mês que estava aberto na tela
      if (!editing && !dueISO) payload.ref_month = `${month ?? currentMonthKey()}-01`;

      if (editing) {
        await request(`/bills/${id}/`, { method: 'PATCH', body: JSON.stringify(payload) });
      } else {
        await request('/bills/', { method: 'POST', body: JSON.stringify(payload) });
      }
      router.back();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Falha ao salvar.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    setSaving(true);
    try {
      await request(`/bills/${id}/`, { method: 'DELETE' });
      router.back();
    } finally {
      setSaving(false);
    }
  };

  if (!loaded) return <LoadingScreen />;

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Txt variant="title" style={styles.title}>{editing ? 'Editar conta' : 'Nova conta'}</Txt>
            <Pressable onPress={() => router.back()} hitSlop={12}>
              <Ionicons name="close" size={24} color={colors.inkSecondary} />
            </Pressable>
          </View>

          <LabeledInput
            label="Nome"
            value={title}
            onChangeText={setTitle}
            placeholder="Ex.: Aluguel, Goretti, SICOOB"
          />
          <LabeledInput
            label="Valor (opcional)"
            value={amount}
            onChangeText={(text) => setAmount(maskBRLInput(text))}
            keyboardType="numeric"
            placeholder="R$ 0,00"
          />
          <DateField value={dueISO} onChange={setDueISO} />

          <View>
            <SectionLabel>Paga com qual fonte?</SectionLabel>
            <View style={styles.chipsRow}>
              {(sourcesQ.data ?? []).map((source) => (
                <Chip
                  key={source.id}
                  label={source.name}
                  dotColor={source.color}
                  selected={sourceId === source.id}
                  onPress={() => setSourceId(sourceId === source.id ? null : source.id)}
                />
              ))}
            </View>
          </View>

          <View>
            <SectionLabel>Tipo</SectionLabel>
            <View style={styles.chipsRow}>
              {KINDS.map((option) => (
                <Chip
                  key={option.value}
                  label={option.label}
                  selected={kind === option.value}
                  onPress={() => setKind(option.value)}
                />
              ))}
            </View>
          </View>

          {kind === 'pix' || kind === 'dinheiro' ? (
            <LabeledInput
              label="Pessoa (quem vai receber)"
              value={person}
              onChangeText={setPerson}
              placeholder="Ex.: Goretti"
            />
          ) : null}

          {kind === 'pix' ? (
            <LabeledInput
              label="Código Pix copia-e-cola (opcional)"
              value={pixKey}
              onChangeText={setPixKey}
              multiline
              numberOfLines={3}
              placeholder="Cole aqui o código Pix"
              style={{ height: 84, textAlignVertical: 'top' }}
            />
          ) : null}

          {kind === 'boleto' ? (
            <LabeledInput
              label="Linha digitável (opcional)"
              value={digitableLine}
              onChangeText={setDigitableLine}
              keyboardType="numeric"
              placeholder="Só números"
            />
          ) : null}

          {error ? <Txt color={colors.danger}>{error}</Txt> : null}

          <PrimaryButton label={editing ? 'Salvar alterações' : 'Criar conta'} onPress={() => void save()} loading={saving} />

          {editing ? (
            confirmingDelete ? (
              <View style={styles.deleteConfirm}>
                <Txt color={colors.danger} style={{ textAlign: 'center' }}>Excluir &quot;{title}&quot; de vez?</Txt>
                <View style={styles.deleteRow}>
                  <Chip label="Excluir de vez" onPress={() => void remove()} />
                  <Chip label="Cancelar" onPress={() => setConfirmingDelete(false)} />
                </View>
              </View>
            ) : (
              <Pressable onPress={() => setConfirmingDelete(true)}>
                <Txt color={colors.danger} style={{ textAlign: 'center' }}>Excluir conta</Txt>
              </Pressable>
            )
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgCanvas },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: 60 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { fontSize: 22, fontWeight: '700' },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  deleteConfirm: { gap: spacing.md },
  deleteRow: { flexDirection: 'row', gap: spacing.sm, justifyContent: 'center' },
});

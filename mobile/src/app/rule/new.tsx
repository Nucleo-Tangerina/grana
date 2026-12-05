import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, request, type BillKind, type IncomeSource, type RecurringRule } from '../../api/client';
import { Chip, LabeledInput, LoadingScreen, PrimaryButton, SectionLabel, Txt } from '../../components/ui';
import { useApiQuery } from '../../hooks/useApiQuery';
import { brlToDecimal, decimalToMask, maskBRLInput } from '../../lib/format';
import { colors, spacing } from '../../theme';

const KINDS: { value: BillKind; label: string }[] = [
  { value: 'pix', label: 'Pix' },
  { value: 'boleto', label: 'Boleto' },
  { value: 'dinheiro', label: 'Dinheiro' },
  { value: 'outro', label: 'Outro' },
];

export default function RuleFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editing = Boolean(id);
  const sourcesQ = useApiQuery<IncomeSource[]>('/sources/');

  const [loaded, setLoaded] = useState(!editing);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDay, setDueDay] = useState('');
  const [sourceId, setSourceId] = useState<number | null>(null);
  const [kind, setKind] = useState<BillKind>('outro');
  const [person, setPerson] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  useEffect(() => {
    if (!id) return;
    request<RecurringRule>(`/recurring-rules/${id}/`)
      .then((rule) => {
        setTitle(rule.title);
        setAmount(decimalToMask(rule.amount));
        setDueDay(rule.due_day ? String(rule.due_day) : '');
        setSourceId(rule.source);
        setKind(rule.kind);
        setPerson(rule.person ?? '');
        setLoaded(true);
      })
      .catch((e) => setError(e instanceof ApiError ? e.message : 'Falha ao carregar a regra.'));
  }, [id]);

  const save = async () => {
    if (!title.trim()) {
      setError('Dê um nome pra conta fixa.');
      return;
    }
    const dayNumber = dueDay ? Number(dueDay) : null;
    if (dayNumber !== null && (dayNumber < 1 || dayNumber > 31)) {
      setError('O dia precisa ser entre 1 e 31.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = {
        title: title.trim(),
        amount: brlToDecimal(amount),
        due_day: dayNumber,
        source: sourceId,
        kind,
        person: person.trim() || null,
      };
      if (editing) {
        await request(`/recurring-rules/${id}/`, { method: 'PATCH', body: JSON.stringify(payload) });
      } else {
        await request('/recurring-rules/', { method: 'POST', body: JSON.stringify(payload) });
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
      // Contas já geradas por esta regra continuam existindo (o vínculo só é desfeito).
      await request(`/recurring-rules/${id}/`, { method: 'DELETE' });
      router.back();
    } finally {
      setSaving(false);
    }
  };

  if (!loaded) return <LoadingScreen />;

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Txt variant="title" style={styles.title}>{editing ? 'Editar conta fixa' : 'Nova conta fixa'}</Txt>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Ionicons name="close" size={24} color={colors.inkSecondary} />
          </Pressable>
        </View>

        <LabeledInput label="Nome" value={title} onChangeText={setTitle} placeholder="Ex.: Aluguel" />
        <LabeledInput
          label="Valor (deixe vazio se muda todo mês)"
          value={amount}
          onChangeText={(text) => setAmount(maskBRLInput(text))}
          keyboardType="numeric"
          placeholder="R$ 0,00"
        />
        <LabeledInput
          label="Dia do vencimento (opcional)"
          value={dueDay}
          onChangeText={(text) => setDueDay(text.replace(/\D/g, '').slice(0, 2))}
          keyboardType="numeric"
          placeholder="Ex.: 10"
        />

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
          <LabeledInput label="Pessoa (opcional)" value={person} onChangeText={setPerson} placeholder="Ex.: Bazinho" />
        ) : null}

        {error ? <Txt color={colors.danger}>{error}</Txt> : null}

        <PrimaryButton label={editing ? 'Salvar alterações' : 'Criar conta fixa'} onPress={() => void save()} loading={saving} />

        {editing ? (
          confirmingDelete ? (
            <View style={styles.deleteConfirm}>
              <Txt color={colors.danger} style={{ textAlign: 'center' }}>
                Excluir a regra &quot;{title}&quot;? Contas já geradas continuam no histórico.
              </Txt>
              <View style={styles.deleteRow}>
                <Chip label="Excluir de vez" onPress={() => void remove()} />
                <Chip label="Cancelar" onPress={() => setConfirmingDelete(false)} />
              </View>
            </View>
          ) : (
            <Pressable onPress={() => setConfirmingDelete(true)}>
              <Txt color={colors.danger} style={{ textAlign: 'center' }}>Excluir conta fixa</Txt>
            </Pressable>
          )
        ) : null}
      </ScrollView>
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

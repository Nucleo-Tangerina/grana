import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { request, type Income, type IncomeSource } from '../../api/client';
import { SourceAvatar } from '../../components/SourceAvatar';
import { Card, Chip, EmptyState, LabeledInput, MonthSelector, PrimaryButton, Txt } from '../../components/ui';
import { useApiQuery } from '../../hooks/useApiQuery';
import {
  brlToDecimal,
  currentMonthKey,
  decimalToMask,
  formatBRL,
  isoDayMonth,
  maskBRLInput,
  monthLabel,
  shiftMonth,
  todayISO,
} from '../../lib/format';
import { colors, spacing } from '../../theme';

export default function SourcesScreen() {
  const [month, setMonth] = useState(currentMonthKey());
  const sourcesQ = useApiQuery<IncomeSource[]>('/sources/');
  const incomesQ = useApiQuery<Income[]>(`/incomes/?month=${month}`);
  const [editingSourceId, setEditingSourceId] = useState<number | null>(null);
  const [amountText, setAmountText] = useState('');
  const [saving, setSaving] = useState(false);
  const [copyMsg, setCopyMsg] = useState<string | null>(null);
  const [copying, setCopying] = useState(false);

  const incomeOf = (sourceId: number) => (incomesQ.data ?? []).find((i) => i.source === sourceId);

  const startEdit = (sourceId: number) => {
    const income = incomeOf(sourceId);
    setEditingSourceId(sourceId);
    setAmountText(income ? decimalToMask(income.expected_amount) : '');
  };

  const saveExpected = async (sourceId: number) => {
    const amount = brlToDecimal(amountText);
    if (!amount) return;
    setSaving(true);
    try {
      const income = incomeOf(sourceId);
      if (income) {
        await request(`/incomes/${income.id}/`, {
          method: 'PATCH',
          body: JSON.stringify({ expected_amount: amount }),
        });
      } else {
        await request('/incomes/', {
          method: 'POST',
          body: JSON.stringify({ source: sourceId, ref_month: `${month}-01`, expected_amount: amount }),
        });
      }
      setEditingSourceId(null);
    } finally {
      setSaving(false);
      void incomesQ.refetch();
    }
  };

  const toggleReceived = async (sourceId: number) => {
    const income = incomeOf(sourceId);
    if (!income) return;
    const markingReceived = !income.received_at;
    await request(`/incomes/${income.id}/`, {
      method: 'PATCH',
      body: JSON.stringify({
        received_at: markingReceived ? todayISO() : null,
        received_amount: markingReceived ? income.expected_amount : null,
      }),
    });
    void incomesQ.refetch();
  };

  /** Copia os valores previstos do mês anterior (sem marcar como recebido). */
  const copyPreviousMonth = async () => {
    setCopying(true);
    setCopyMsg(null);
    try {
      const prevMonth = shiftMonth(month, -1);
      const prevIncomes = await request<Income[]>(`/incomes/?month=${prevMonth}`);
      if (prevIncomes.length === 0) {
        setCopyMsg(`Nenhum previsto em ${monthLabel(prevMonth)} para copiar.`);
        return;
      }
      for (const income of prevIncomes) {
        await request('/incomes/', {
          method: 'POST',
          body: JSON.stringify({
            source: income.source,
            ref_month: `${month}-01`,
            expected_amount: income.expected_amount,
          }),
        });
      }
      setCopyMsg(`${prevIncomes.length} previstos copiados de ${monthLabel(prevMonth)}. ✅`);
      void incomesQ.refetch();
    } finally {
      setCopying(false);
    }
  };

  const sources = sourcesQ.data ?? [];
  const hasIncomes = (incomesQ.data ?? []).length > 0;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={sourcesQ.refreshing || incomesQ.refreshing}
            onRefresh={() => {
              void sourcesQ.refetch();
              void incomesQ.refetch();
            }}
            tintColor={colors.inkSecondary}
          />
        }
      >
        <View style={styles.header}>
          <Txt variant="title" style={styles.screenTitle}>Fontes de renda</Txt>
          <Chip label="+ Nova fonte" onPress={() => router.push('/source/new')} />
        </View>
        <View style={styles.monthRow}>
          <MonthSelector month={month} onChange={setMonth} />
        </View>

        {/* Sem previstos no mês? Oferece copiar do mês anterior */}
        {!hasIncomes && sources.length > 0 ? (
          <View style={{ gap: spacing.sm }}>
            <Chip
              label={copying ? 'Copiando...' : `Copiar previstos de ${monthLabel(shiftMonth(month, -1))}`}
              onPress={() => void copyPreviousMonth()}
            />
            <Txt color={colors.inkMuted} style={{ fontSize: 12 }}>
              Cada fonte tem um previsto por mês — o 13º, por exemplo, só entra em
              novembro e dezembro.
            </Txt>
          </View>
        ) : null}
        {copyMsg ? <Txt color={colors.inkSecondary}>{copyMsg}</Txt> : null}

        {sources.length === 0 ? (
          <EmptyState text="Cadastre sua primeira fonte de renda: Salário, Freelance, 13º..." />
        ) : (
          sources.map((source) => {
            const income = incomeOf(source.id);
            const received = Boolean(income?.received_at);
            return (
              <Card key={source.id} style={{ gap: spacing.md }}>
                <View style={styles.sourceHeader}>
                  <SourceAvatar name={source.name} color={source.color} logoUrl={source.logo_url} size={30} />
                  <Txt variant="title" style={{ flex: 1 }}>{source.name}</Txt>
                  <Txt color={received ? colors.positive : colors.inkMuted} style={{ fontSize: 12 }}>
                    {received ? `Recebido ${isoDayMonth(income?.received_at ?? null)}` : 'Previsto'}
                  </Txt>
                  <Pressable onPress={() => router.push(`/source/new?id=${source.id}`)} hitSlop={10}>
                    <Ionicons name="create-outline" size={20} color={colors.inkSecondary} />
                  </Pressable>
                </View>

                <View>
                  <Txt color={colors.inkSecondary} style={{ fontSize: 12 }}>Previsto no mês</Txt>
                  <Txt variant="value" style={{ fontSize: 20 }}>
                    {income ? formatBRL(income.expected_amount) : '—'}
                  </Txt>
                </View>

                {editingSourceId === source.id ? (
                  <View style={{ gap: spacing.sm }}>
                    <LabeledInput
                      label="Valor previsto"
                      value={amountText}
                      onChangeText={(text) => setAmountText(maskBRLInput(text))}
                      keyboardType="numeric"
                      placeholder="R$ 0,00"
                    />
                    <PrimaryButton label="Salvar previsto" onPress={() => void saveExpected(source.id)} loading={saving} />
                    <Chip label="Cancelar" onPress={() => setEditingSourceId(null)} />
                  </View>
                ) : (
                  <View style={styles.actionsRow}>
                    <Chip
                      label={income ? 'Editar previsto' : 'Definir previsto'}
                      onPress={() => startEdit(source.id)}
                    />
                    <Chip
                      label={received ? 'Desfazer recebimento' : 'Marcar recebido'}
                      onPress={() => void toggleReceived(source.id)}
                    />
                  </View>
                )}
              </Card>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgCanvas },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: 120 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  screenTitle: { fontSize: 22, fontWeight: '700' },
  monthRow: { alignItems: 'center' },
  sourceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  dot: { width: 12, height: 12, borderRadius: 6 },
  actionsRow: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
});

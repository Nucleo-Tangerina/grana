import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { request, type Bill, type IncomeSource, type MonthSummary } from '../../api/client';
import { BillRow } from '../../components/BillRow';
import { Card, Chip, EmptyState, FAB, MonthSelector, SectionLabel, Txt } from '../../components/ui';
import { useApiQuery } from '../../hooks/useApiQuery';
import { byDueDate } from '../../lib/bills';
import { currentMonthKey, formatBRL, todayISO } from '../../lib/format';
import { cancelBillReminder } from '../../lib/notifications';
import { colors, spacing } from '../../theme';

type StatusFilter = 'todas' | 'pendente' | 'pago';

export default function BillsScreen() {
  const [month, setMonth] = useState(currentMonthKey());
  const [status, setStatus] = useState<StatusFilter>('todas');
  const [sourceId, setSourceId] = useState<number | null>(null);
  const billsQ = useApiQuery<Bill[]>(`/bills/?month=${month}`);
  const sourcesQ = useApiQuery<IncomeSource[]>('/sources/');
  const summaryQ = useApiQuery<MonthSummary>(`/month-summary/?month=${month}`);

  const filtered = (billsQ.data ?? []).filter(
    (b) => (status === 'todas' || b.status === status) && (sourceId === null || b.source === sourceId),
  );
  const pending = filtered.filter((b) => b.status === 'pendente').sort(byDueDate);
  const paid = filtered.filter((b) => b.status === 'pago');

  const togglePaid = async (bill: Bill) => {
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const newStatus = bill.status === 'pago' ? 'pendente' : 'pago';
    // Otimista: a linha muda na hora; o servidor confirma em seguida
    billsQ.mutate(
      (prev) =>
        prev?.map((b) =>
          b.id === bill.id ? { ...b, status: newStatus, paid_at: newStatus === 'pago' ? todayISO() : null } : b,
        ) ?? prev,
    );
    void cancelBillReminder(bill.id);
    try {
      await request(`/bills/${bill.id}/pay/`, { method: 'POST' });
    } finally {
      void billsQ.refetch();
    }
  };

  const openBill = (bill: Bill) => router.push(`/bill/new?id=${bill.id}`);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.header}>
        <Txt variant="title" style={styles.screenTitle}>Contas</Txt>
        <MonthSelector month={month} onChange={setMonth} />
      </View>

      {/* Filtros em pills */}
      <View style={styles.filtersRow}>
        {(['todas', 'pendente', 'pago'] as const).map((option) => (
          <Chip
            key={option}
            label={option === 'todas' ? 'Todas' : option === 'pendente' ? 'Pendentes' : 'Pagas'}
            selected={status === option}
            onPress={() => setStatus(option)}
          />
        ))}
      </View>
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sourcesRow}>
          <Chip label="Todas as fontes" selected={sourceId === null} onPress={() => setSourceId(null)} />
          {(sourcesQ.data ?? []).map((source) => (
            <Chip
              key={source.id}
              label={source.name}
              dotColor={source.color}
              selected={sourceId === source.id}
              onPress={() => setSourceId(sourceId === source.id ? null : source.id)}
            />
          ))}
        </ScrollView>
      </View>

      {/* Resumo: quanto já foi pago no mês x quanto falta */}
      {summaryQ.data && Number(summaryQ.data.totals.committed) > 0 ? (
        <Card style={styles.monthBanner}>
          <View style={{ flex: 1 }}>
            <Txt color={colors.inkSecondary} style={{ fontSize: 12 }}>Pago no mês</Txt>
            <Txt variant="value" color={colors.positive}>{formatBRL(summaryQ.data.totals.paid)}</Txt>
          </View>
          <View style={{ flex: 1 }}>
            <Txt color={colors.inkSecondary} style={{ fontSize: 12 }}>Faltam</Txt>
            <Txt variant="value">{formatBRL(summaryQ.data.totals.unpaid)}</Txt>
          </View>
          <View style={styles.bannerTrack}>
            <View style={[styles.bannerFill, { flex: (summaryQ.data.totals.paid_pct || 0) / 100 }]} />
            <View style={{ flex: 1 - (summaryQ.data.totals.paid_pct || 0) / 100 }} />
          </View>
        </Card>
      ) : null}

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={billsQ.refreshing} onRefresh={() => void billsQ.refetch()} tintColor={colors.inkSecondary} />
        }
      >
        <View>
          <SectionLabel>{`Pendentes · ${pending.length}`}</SectionLabel>
          <Card style={styles.listCard}>
            {pending.length === 0 ? (
              <EmptyState text="Nada pendente por aqui. 🎉" />
            ) : (
              pending.map((bill) => (
                <BillRow key={bill.id} bill={bill} onTogglePaid={togglePaid} onPress={openBill} />
              ))
            )}
          </Card>
        </View>

        <View>
          <SectionLabel>{`Pagas · ${paid.length}`}</SectionLabel>
          <Card style={styles.listCard}>
            {paid.length === 0 ? (
              <EmptyState text="Nenhuma conta paga ainda neste filtro." />
            ) : (
              paid.map((bill) => (
                <BillRow key={bill.id} bill={bill} onTogglePaid={togglePaid} onPress={openBill} />
              ))
            )}
          </Card>
        </View>
      </ScrollView>

      <FAB onPress={() => router.push({ pathname: '/bill/new', params: { month } })} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgCanvas },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
  screenTitle: { fontSize: 22, fontWeight: '700' },
  filtersRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.sm,
  },
  sourcesRow: {
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: 140 },
  listCard: { paddingVertical: 2, paddingHorizontal: spacing.md },
  monthBanner: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
  },
  bannerTrack: {
    flexDirection: 'row',
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.bgSubtle,
    overflow: 'hidden',
    width: '100%',
    marginTop: spacing.xs,
  },
  bannerFill: {
    height: 4,
    backgroundColor: colors.accentSage,
  },
});

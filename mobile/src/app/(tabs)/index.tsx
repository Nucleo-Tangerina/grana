import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Alert,
  Image,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { request, type Bill, type MonthSummary, type MonthSummarySource, type Profile } from '../../api/client';
import { BillRow } from '../../components/BillRow';
import { ProgressRing } from '../../components/ProgressRing';
import { SourceAvatar } from '../../components/SourceAvatar';
import { Card, EmptyState, MonthSelector, SectionLabel, Txt } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useApiQuery } from '../../hooks/useApiQuery';
import { byDueDate } from '../../lib/bills';
import { currentMonthKey, formatBRL, todayISO } from '../../lib/format';
import { applyPayDelta } from '../../lib/summary';
import { cancelBillReminder, rescheduleBillReminders, setupNotifications } from '../../lib/notifications';
import { colors, radius, spacing } from '../../theme';

export default function HomeScreen() {
  const { signOut } = useAuth();
  const [month, setMonth] = useState(currentMonthKey());
  const summary = useApiQuery<MonthSummary>(`/month-summary/?month=${month}`);
  const pending = useApiQuery<Bill[]>(`/bills/?month=${month}&status=pendente`);
  const profileQ = useApiQuery<Profile>('/profile/');

  const totals = summary.data?.totals;
  const bills = (pending.data ?? []).slice().sort(byDueDate);
  const pct = (totals?.paid_pct ?? 0) / 100;

  const refresh = () => {
    void summary.refetch();
    void pending.refetch();
  };

  // Notificações: configura uma vez e reagenda sempre que as contas mudam
  useEffect(() => {
    void setupNotifications();
  }, []);

  useEffect(() => {
    if (pending.data) void rescheduleBillReminders(pending.data);
  }, [pending.data]);

  const togglePaid = async (bill: Bill) => {
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const newStatus = bill.status === 'pago' ? 'pendente' : 'pago';
    // Otimista: deduz/devolve o valor na hora na fonte e nos totais
    pending.mutate(
      (prev) =>
        prev?.map((b) =>
          b.id === bill.id ? { ...b, status: newStatus, paid_at: newStatus === 'pago' ? todayISO() : null } : b,
        ) ?? prev,
    );
    summary.mutate((prev) => applyPayDelta(prev, bill, newStatus));
    void cancelBillReminder(bill.id);
    try {
      await request(`/bills/${bill.id}/pay/`, { method: 'POST' });
    } finally {
      refresh();
    }
  };

  const confirmLogout = () => {
    if (Platform.OS === 'web') {
      void signOut();
      return;
    }
    Alert.alert('Sair do Grana?', 'Você vai precisar logar de novo.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Sair', style: 'destructive', onPress: () => void signOut() },
    ]);
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={summary.refreshing || pending.refreshing}
            onRefresh={refresh}
            tintColor={colors.inkSecondary}
          />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <Pressable onPress={() => router.push('/profile')} hitSlop={8}>
            {profileQ.data?.avatar_url ? (
              <Image source={{ uri: profileQ.data.avatar_url }} style={styles.avatarImage} />
            ) : (
              <View style={styles.avatar}>
                <Txt style={{ fontWeight: '600' }}>{initialsOf(profileQ.data)}</Txt>
              </View>
            )}
          </Pressable>
          <MonthSelector month={month} onChange={setMonth} />
          <Pressable onPress={confirmLogout} hitSlop={12}>
            <Ionicons name="log-out-outline" size={22} color={colors.inkSecondary} />
          </Pressable>
        </View>

        {/* Banner sage: progresso do mês */}
        <View style={styles.sageBanner}>
          <ProgressRing progress={pct} size={62}>
            <Txt color={colors.accentSageText} style={{ fontWeight: '700' }}>
              {Math.round(pct * 100)}%
            </Txt>
          </ProgressRing>
          <View style={{ flex: 1 }}>
            <Txt variant="title" color={colors.accentSageText} style={{ fontWeight: '700' }}>
              {totals ? `${formatBRL(totals.paid)} pagos` : 'Carregando...'}
            </Txt>
            <Txt color={colors.accentSageText}>
              {totals ? `de ${formatBRL(totals.committed)} · faltam ${formatBRL(totals.unpaid)}` : ' '}
            </Txt>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.accentSageText} />
        </View>

        {/* Card hero: quanto sobrou */}
        <Card>
          <View style={styles.heroRow}>
            <View>
              <SectionLabel>Sobrou no mês</SectionLabel>
              <Txt variant="hero">{totals ? formatBRL(totals.remaining_after_paid) : '—'}</Txt>
            </View>
            <Pressable
              style={styles.plusButton}
              onPress={() => router.push({ pathname: '/bill/new', params: { month } })}
            >
              <Ionicons name="add" size={26} color="#FFFFFF" />
            </Pressable>
          </View>
          <View style={styles.heroColumns}>
            <View>
              <Txt color={colors.inkSecondary}>A receber</Txt>
              <Txt variant="value">{totals ? formatBRL(totals.expected) : '—'}</Txt>
            </View>
            <View>
              <Txt color={colors.inkSecondary}>A pagar</Txt>
              <Txt variant="value">{totals ? formatBRL(totals.committed) : '—'}</Txt>
            </View>
          </View>
        </Card>

        {/* Por fonte de renda */}
        <View>
          <SectionLabel>Por fonte de renda</SectionLabel>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.md }}>
            {(summary.data?.sources ?? []).map((source) => (
              <SourceMiniCard key={source.id} source={source} />
            ))}
          </ScrollView>
        </View>

        {/* Contas pendentes */}
        <View>
          <SectionLabel>Contas pendentes</SectionLabel>
          <Card style={styles.listCard}>
            {bills.length === 0 ? (
              <EmptyState text="Nenhuma conta pendente neste mês. 🎉" />
            ) : (
              bills.slice(0, 6).map((bill) => (
                <BillRow
                  key={bill.id}
                  bill={bill}
                  onTogglePaid={togglePaid}
                  onPress={(b) => router.push(`/bill/new?id=${b.id}`)}
                />
              ))
            )}
          </Card>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function initialsOf(profile: Profile | null): string {
  if (!profile) return '...';
  const base = profile.first_name.trim() || profile.username;
  const parts = base.split(/\s+/).filter(Boolean);
  return parts.slice(0, 2).map((p) => p[0].toUpperCase()).join('') || '??';
}

function SourceMiniCard({ source }: { source: MonthSummarySource }) {
  const expected = Number(source.expected);
  const committed = Number(source.committed);
  const pctCommitted = expected > 0 ? Math.min(1, committed / expected) : 0;
  const remaining = Number(source.remaining_after_paid);

  return (
    <Card style={styles.sourceCard}>
      <View style={styles.sourceHeader}>
        <SourceAvatar name={source.name} color={source.color} logoUrl={source.logo_url} size={26} />
        <Txt variant="title" numberOfLines={1} style={{ flex: 1 }}>{source.name}</Txt>
      </View>
      <Txt variant="value" color={remaining < 0 ? colors.danger : colors.inkPrimary} style={{ fontSize: 18 }}>
        {formatBRL(source.remaining_after_paid)}
      </Txt>
      <Txt color={colors.inkSecondary}>de {formatBRL(source.expected)}</Txt>
      <View style={styles.sourceTrack}>
        <View style={[styles.sourceFill, { backgroundColor: source.color, flex: pctCommitted }]} />
        <View style={{ flex: 1 - pctCommitted }} />
      </View>
      <Txt color={colors.inkMuted} style={{ fontSize: 11 }}>
        {formatBRL(source.committed)} comprometidos
      </Txt>
    </Card>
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
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.bgSubtle,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImage: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  sageBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.accentSage,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  plusButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.inkPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroColumns: {
    flexDirection: 'row',
    gap: spacing.xl,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    paddingTop: spacing.md,
  },
  listCard: {
    paddingVertical: 2,
    paddingHorizontal: spacing.md,
  },
  sourceCard: {
    width: 168,
    gap: spacing.xs,
    padding: spacing.md,
  },
  sourceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  sourceDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  sourceTrack: {
    flexDirection: 'row',
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.bgSubtle,
    overflow: 'hidden',
    marginTop: spacing.xs,
  },
  sourceFill: {
    height: 4,
  },
});

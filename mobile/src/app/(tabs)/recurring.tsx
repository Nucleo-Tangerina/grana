import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, request, type RecurringRule } from '../../api/client';
import { Card, EmptyState, FAB, PrimaryButton, SectionLabel, Txt } from '../../components/ui';
import { useApiQuery } from '../../hooks/useApiQuery';
import { currentMonthKey, formatBRL, monthLabel } from '../../lib/format';
import { colors, spacing } from '../../theme';

export default function RecurringScreen() {
  const rulesQ = useApiQuery<RecurringRule[]>('/recurring-rules/');
  const [generating, setGenerating] = useState(false);
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const month = currentMonthKey();

  const generate = async () => {
    setGenerating(true);
    setResultMsg(null);
    try {
      const res = await request<{ created: number; month: string }>('/recurring-rules/generate/', {
        method: 'POST',
        body: JSON.stringify({ month }),
      });
      setResultMsg(
        res.created === 0
          ? 'As contas fixas deste mês já existiam — nada duplicado. ✅'
          : `${res.created} conta(s) criada(s) em ${monthLabel(month)}. ✅`,
      );
    } catch (e) {
      setResultMsg(e instanceof ApiError ? e.message : 'Falha ao gerar as contas.');
    } finally {
      setGenerating(false);
    }
  };

  const toggleActive = async (rule: RecurringRule) => {
    await request(`/recurring-rules/${rule.id}/`, {
      method: 'PATCH',
      body: JSON.stringify({ is_active: !rule.is_active }),
    });
    void rulesQ.refetch();
  };

  const rules = rulesQ.data ?? [];

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={rulesQ.refreshing} onRefresh={() => void rulesQ.refetch()} tintColor={colors.inkSecondary} />
        }
      >
        <Txt variant="title" style={styles.screenTitle}>Contas fixas</Txt>
        <Txt color={colors.inkSecondary}>
          Aluguel, luz, internet... as regras abaixo viram contas do mês com um toque.
          Rodar duas vezes não duplica nada.
        </Txt>

        <PrimaryButton label={`Gerar contas de ${monthLabel(month)}`} onPress={() => void generate()} loading={generating} />
        {resultMsg ? <Txt color={colors.inkSecondary}>{resultMsg}</Txt> : null}

        <View>
          <SectionLabel>Regras</SectionLabel>
          {rules.length === 0 ? (
            <EmptyState text="Nenhuma conta fixa ainda. Toque no + para criar a primeira." />
          ) : (
            <Card style={styles.listCard}>
              {rules.map((rule) => (
                <View key={rule.id} style={styles.ruleRow}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Txt variant="title" color={rule.is_active ? colors.inkPrimary : colors.inkMuted}>
                      {rule.title}
                    </Txt>
                    <Txt color={colors.inkSecondary}>
                      {[
                        formatBRL(rule.amount),
                        rule.due_day ? `dia ${rule.due_day}` : 'sem dia fixo',
                        rule.source_name,
                      ].filter(Boolean).join(' · ')}
                    </Txt>
                  </View>
                  <Pressable onPress={() => router.push(`/rule/new?id=${rule.id}`)} hitSlop={10}>
                    <Ionicons name="create-outline" size={20} color={colors.inkSecondary} />
                  </Pressable>
                  <Switch
                    value={rule.is_active}
                    onValueChange={() => void toggleActive(rule)}
                    trackColor={{ true: colors.accentSage, false: colors.borderSubtle }}
                    thumbColor={colors.bgCard}
                  />
                </View>
              ))}
            </Card>
          )}
        </View>
      </ScrollView>

      <FAB onPress={() => router.push('/rule/new')} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgCanvas },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: 140 },
  screenTitle: { fontSize: 22, fontWeight: '700' },
  listCard: { paddingVertical: 2, paddingHorizontal: spacing.md },
  ruleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
});

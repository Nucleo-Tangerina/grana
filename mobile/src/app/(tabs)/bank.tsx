import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Linking, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { BankAccount, BankStatus, BankTransaction } from '../../api/client';
import { Card, Chip, EmptyState, SectionLabel, Txt } from '../../components/ui';
import { useApiQuery } from '../../hooks/useApiQuery';
import { formatBRL, isoDayMonth } from '../../lib/format';
import { colors, spacing } from '../../theme';

const SUBTYPE_LABELS: Record<string, string> = {
  CHECKING: 'Conta corrente',
  SAVINGS: 'Poupança',
  CREDIT_CARD: 'Cartão de crédito',
};

export default function BankScreen() {
  const statusQ = useApiQuery<BankStatus>('/bank/status/');
  const accountsQ = useApiQuery<BankAccount[]>('/bank/accounts/');
  const transactionsQ = useApiQuery<BankTransaction[]>('/bank/transactions/');
  const [showAll, setShowAll] = useState(false);

  const refresh = () => {
    void statusQ.refetch();
    void accountsQ.refetch();
    void transactionsQ.refetch();
  };

  const configured = statusQ.data?.configured === true;
  const accounts = Array.isArray(accountsQ.data) ? accountsQ.data : [];
  const transactions = Array.isArray(transactionsQ.data) ? transactionsQ.data : [];

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={statusQ.refreshing || accountsQ.refreshing} onRefresh={refresh} tintColor={colors.inkSecondary} />}
      >
        <View style={styles.header}>
          <Txt variant="title" style={styles.screenTitle}>Meu banco</Txt>
          <Ionicons name="business-outline" size={24} color={colors.inkSecondary} />
        </View>

        {!statusQ.data ? null : !configured ? (
          <SetupCard />
        ) : (
          <>
            {statusQ.data.item_status && statusQ.data.item_status !== 'UPDATED' ? (
              <Card style={{ backgroundColor: colors.bgSubtle }}>
                <Txt color={colors.warning}>
                  Conexão: {statusQ.data.item_status}. Se parou de ler dados, renove a
                  autorização no Dashboard da Pluggy (Demo → Connect Account → MeuPluggy).
                </Txt>
              </Card>
            ) : null}

            <View>
              <SectionLabel>Contas e saldos</SectionLabel>
              {accounts.length === 0 ? (
                <EmptyState text="Nenhuma conta encontrada nessa conexão." />
              ) : (
                accounts.map((account) => (
                  <Card key={account.id} style={styles.accountCard}>
                    <View style={{ flex: 1 }}>
                      <Txt variant="title">{account.name}</Txt>
                      <Txt color={colors.inkSecondary}>
                        {SUBTYPE_LABELS[account.subtype ?? ''] ?? account.subtype ?? account.type}
                      </Txt>
                    </View>
                    <Txt variant="value" style={{ fontSize: 18 }}>
                      {account.balance !== null ? formatBRL(account.balance) : '—'}
                    </Txt>
                  </Card>
                ))
              )}
            </View>

            <View>
              <SectionLabel>Últimas transações</SectionLabel>
              <Card style={styles.listCard}>
                {transactions.length === 0 ? (
                  <EmptyState text="Sem transações recentes." />
                ) : (
                  transactions.slice(0, showAll ? transactions.length : 15).map((tx) => {
                    const signed = tx.type === 'DEBIT' ? -Math.abs(tx.amount) : Math.abs(tx.amount);
                    return (
                      <View key={tx.id} style={styles.txRow}>
                        <View style={{ flex: 1, gap: 2 }}>
                          <Txt variant="title" numberOfLines={2}>{tx.description}</Txt>
                          <Txt color={colors.inkSecondary}>{isoDayMonth(tx.date.slice(0, 10))}</Txt>
                        </View>
                        <Txt variant="value" color={signed > 0 ? colors.positive : colors.inkPrimary}>
                          {signed > 0 ? `+${formatBRL(signed)}` : formatBRL(signed)}
                        </Txt>
                      </View>
                    );
                  })
                )}
              </Card>
              {transactions.length > 15 ? (
                <Pressable onPress={() => setShowAll((v) => !v)}>
                  <Txt color={colors.inkSecondary} style={{ textAlign: 'center', marginTop: spacing.sm }}>
                    {showAll ? 'Mostrar menos' : `Ver todas (${transactions.length})`}
                  </Txt>
                </Pressable>
              ) : null}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function SetupCard() {
  const steps = [
    '1. Baixe o Meu Pluggy e conecte seus bancos (é grátis).',
    '2. No Dashboard da Pluggy, adicione o conector MeuPluggy (Demo → Connect Account).',
    '3. Copie o itemId e o Client ID / Client Secret.',
    '4. Coloque as três variáveis no .env do backend e reinicie o Docker.',
  ];
  return (
    <Card style={{ gap: spacing.md }}>
      <Txt variant="title" style={{ fontSize: 17 }}>Conecte seu banco — grátis, só leitura 🔓</Txt>
      {steps.map((step) => (
        <Txt key={step} color={colors.inkSecondary}>{step}</Txt>
      ))}
      <View style={styles.setupButtons}>
        <Chip label="Abrir Meu Pluggy" onPress={() => void Linking.openURL('https://meu.pluggy.ai')} />
        <Chip label="Abrir Dashboard" onPress={() => void Linking.openURL('https://dashboard.pluggy.ai')} />
      </View>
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
  screenTitle: { fontSize: 22, fontWeight: '700' },
  accountCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  listCard: { paddingVertical: 2, paddingHorizontal: spacing.md },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  setupButtons: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
});

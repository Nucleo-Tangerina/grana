import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { Bill } from '../api/client';
import { formatBRL, isoDayMonth } from './format';

const isWeb = Platform.OS === 'web';

/** Handler (mostra notificação mesmo com o app aberto) + permissão do iOS. */
export async function setupNotifications(): Promise<void> {
  if (isWeb) return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
  await Notifications.requestPermissionsAsync();
}

function reminderDate(bill: Bill): Date | null {
  if (!bill.due_date) return null;
  const [year, month, day] = bill.due_date.split('-').map(Number);
  // 2 dias antes do vencimento, às 09:00 — só se ainda estiver no futuro
  const date = new Date(year, month - 1, day - 2, 9, 0, 0);
  return date.getTime() > Date.now() ? date : null;
}

/** Agenda o lembrete de uma conta (idempotente pelo identificador bill-{id}). */
export async function scheduleBillReminder(bill: Bill): Promise<void> {
  if (isWeb || bill.status === 'pago') return;
  const date = reminderDate(bill);
  if (!date) return;
  await Notifications.scheduleNotificationAsync({
    identifier: `bill-${bill.id}`,
    content: {
      title: 'Conta vencendo em 2 dias',
      body: `${bill.title} vence ${isoDayMonth(bill.due_date)}${bill.amount ? ` · ${formatBRL(bill.amount)}` : ''}`,
      data: { billId: bill.id },
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
  });
}

/** Cancela o lembrete de uma conta (ex.: quando ela é paga ou perde a data). */
export async function cancelBillReminder(billId: number): Promise<void> {
  if (isWeb) return;
  await Notifications.cancelScheduledNotificationAsync(`bill-${billId}`);
}

/** Reagenda todos os lembretes das contas pendentes com vencimento. */
export async function rescheduleBillReminders(bills: Bill[]): Promise<void> {
  if (isWeb) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const bill of bills) {
    await scheduleBillReminder(bill);
  }
}

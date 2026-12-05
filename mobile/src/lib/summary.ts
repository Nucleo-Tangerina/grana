import type { Bill, MonthSummary } from '../api/client';

/**
 * Atualização otimista do resumo ao marcar/desmarcar uma conta como paga:
 * deduz (ou devolve) o valor no "pago" da fonte e nos totais, na hora,
 * sem esperar a resposta da API — que depois confirma os números.
 */
export function applyPayDelta(
  summary: MonthSummary | null,
  bill: Bill,
  newStatus: 'pago' | 'pendente',
): MonthSummary | null {
  if (!summary) return summary;

  const delta = Number(bill.amount ?? 0) * (newStatus === 'pago' ? 1 : -1);
  const plus = (n: string) => (Number(n) + delta).toFixed(2);
  const minus = (n: string) => (Number(n) - delta).toFixed(2);

  const sources = summary.sources.map((source) =>
    source.id === bill.source
      ? { ...source, paid: plus(source.paid), remaining_after_paid: minus(source.remaining_after_paid) }
      : source,
  );

  const paidTotal = plus(summary.totals.paid);
  const committed = Number(summary.totals.committed);

  return {
    ...summary,
    sources,
    totals: {
      ...summary.totals,
      paid: paidTotal,
      unpaid: minus(summary.totals.unpaid),
      remaining_after_paid: minus(summary.totals.remaining_after_paid),
      paid_pct: committed > 0 ? Math.round((Number(paidTotal) / committed) * 1000) / 10 : 0,
    },
  };
}

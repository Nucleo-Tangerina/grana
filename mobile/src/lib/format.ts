/**
 * Formatação BR de dinheiro e datas — sem Intl (o Hermes não garante pt-BR
 * em todos os ambientes, então tudo aqui é feito na mão).
 */

// ---------------------------------------------------------------------------
// Dinheiro
// ---------------------------------------------------------------------------

/** "1234.56" (ou number) → "R$ 1.234,56". Null/vazio → "—". */
export function formatBRL(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—';
  const num = typeof value === 'string' ? Number(value) : value;
  if (Number.isNaN(num)) return '—';
  const negative = num < 0;
  const [int, cents] = Math.abs(num).toFixed(2).split('.');
  const withDots = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${negative ? '-' : ''}R$ ${withDots},${cents}`;
}

/** Máscara de digitação: guarda só os dígitos e mostra como R$ (centavos). */
export function maskBRLInput(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, 12);
  if (!digits) return '';
  return formatBRL(parseInt(digits, 10) / 100);
}

/** "R$ 1.234,56" → "1234.56" (string pronta pra API). Vazio → null. */
export function brlToDecimal(masked: string): string | null {
  const digits = masked.replace(/\D/g, '');
  if (!digits) return null;
  return (parseInt(digits, 10) / 100).toFixed(2);
}

/** Valor da API ("1234.56") → texto de input mascarado ("R$ 1.234,56"). */
export function decimalToMask(value: string | null): string {
  if (!value) return '';
  return formatBRL(Math.round(Number(value) * 100) / 100);
}

// ---------------------------------------------------------------------------
// Datas
// ---------------------------------------------------------------------------

const MONTHS = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];

/** Chave do mês atual no formato "YYYY-MM". */
export function currentMonthKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** "2026-11" → "Novembro 2026" (ou "NOVEMBRO 2026" com style 'upper'). */
export function monthLabel(key: string, style: 'title' | 'upper' = 'title'): string {
  const [year, month] = key.split('-').map(Number);
  const label = `${MONTHS[month - 1]} ${year}`;
  return style === 'upper'
    ? label.toUpperCase()
    : label.charAt(0).toUpperCase() + label.slice(1);
}

/** Anda N meses a partir de uma chave "YYYY-MM". */
export function shiftMonth(key: string, delta: number): string {
  const [year, month] = key.split('-').map(Number);
  const date = new Date(year, month - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

/** "2026-11-10" → "10/11". */
export function isoDayMonth(iso: string | null): string {
  if (!iso) return '';
  const [, month, day] = iso.split('-');
  return `${day}/${month}`;
}

/** "2026-11-10" → "10/11/2026". */
export function isoToDateInput(iso: string | null): string {
  if (!iso) return '';
  const [year, month, day] = iso.split('-');
  return `${day}/${month}/${year}`;
}

/** Máscara de digitação DD/MM/AAAA. */
export function maskDateInput(text: string): string {
  const d = text.replace(/\D/g, '').slice(0, 8);
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4, 8)].filter(Boolean).join('/');
}

/** "10/11/2026" → "2026-11-10". Vazio → null. Inválida → 'invalid'. */
export function dateInputToISO(masked: string): string | null | 'invalid' {
  if (!masked) return null;
  const match = masked.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return 'invalid';
  const [, dd, mm, yyyy] = match;
  const day = Number(dd);
  const month = Number(mm);
  const year = Number(yyyy);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    month < 1 || month > 12 || day < 1 || day > 31 ||
    date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day
  ) {
    return 'invalid';
  }
  return `${yyyy}-${mm}-${dd}`;
}

/** Data de hoje em ISO ("2026-12-05"), pra marcar recebimentos/pagamentos. */
export function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

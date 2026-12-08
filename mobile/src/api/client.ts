import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const AUTH_KEY = 'grana.auth';

// expo-secure-store é nativo (iOS/Android). No modo web (preview no navegador)
// usamos localStorage com o mesmo formato de chave/valor.
type WebStorage = { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void };
const webLocalStorage = (globalThis as unknown as { localStorage?: WebStorage }).localStorage;

async function storageGet(): Promise<string | null> {
  if (Platform.OS === 'web') return webLocalStorage?.getItem(AUTH_KEY) ?? null;
  return SecureStore.getItemAsync(AUTH_KEY);
}

async function storageSet(value: string): Promise<void> {
  if (Platform.OS === 'web') {
    webLocalStorage?.setItem(AUTH_KEY, value);
    return;
  }
  await SecureStore.setItemAsync(AUTH_KEY, value);
}

async function storageClear(): Promise<void> {
  if (Platform.OS === 'web') {
    webLocalStorage?.removeItem(AUTH_KEY);
    return;
  }
  await SecureStore.deleteItemAsync(AUTH_KEY);
}

/** URL base da API do backend Django (definida em `.env`). */
const baseURL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000/api';

// ---------------------------------------------------------------------------
// Tipos do backend
// ---------------------------------------------------------------------------

export interface AuthTokens {
  access: string;
  refresh: string;
}

export interface IncomeSource {
  id: number;
  name: string;
  color: string;
  logo: string | null;
  logo_url: string | null;
  day_of_month: number | null;
  is_active: boolean;
}

export interface Income {
  id: number;
  source: number;
  source_name: string;
  ref_month: string;
  expected_amount: string;
  received_amount: string | null;
  received_at: string | null;
}

export type BillKind = 'pix' | 'boleto' | 'dinheiro' | 'outro';
export type BillStatus = 'pendente' | 'pago';

export interface Bill {
  id: number;
  title: string;
  amount: string | null;
  due_date: string | null;
  status: BillStatus;
  paid_at: string | null;
  source: number | null;
  source_name: string | null;
  kind: BillKind;
  kind_display: string;
  pix_key: string | null;
  digitable_line: string | null;
  person: string | null;
  notes: string;
  ref_month: string;
  recurring_rule: number | null;
}

export interface RecurringRule {
  id: number;
  title: string;
  amount: string | null;
  due_day: number | null;
  source: number | null;
  source_name: string | null;
  kind: BillKind;
  kind_display: string;
  person: string | null;
  pix_key: string | null;
  is_active: boolean;
}

// ---------------------------------------------------------------------------
// Open Finance (MeuPluggy — só leitura)
// ---------------------------------------------------------------------------

export interface BankAccount {
  id: string;
  name: string;
  type: string;
  subtype: string | null;
  balance: number | null;
  currency: string | null;
}

export interface BankTransaction {
  id: string;
  date: string;
  description: string;
  amount: number;
  type: 'DEBIT' | 'CREDIT' | string;
  category: string | null;
  account_id: string;
}

export interface BankStatus {
  configured: boolean;
  item_status?: string;
  consent_expires_at?: string | null;
  error?: unknown;
  detail?: string;
}

// ---------------------------------------------------------------------------
// Integração do provedor de OCR (Groq / OpenCode Go)
// ---------------------------------------------------------------------------

export interface LlmSettings {
  provider: 'groq' | 'opencode-go' | string;
  model: string;
  base_url: string;
  has_key: boolean;
  key_last4: string;
  updated_at: string;
}

export interface LlmTestResult {
  ok: boolean;
  detail: string;
  models?: string[];
}

// ---------------------------------------------------------------------------
// Resumo do mês (/month-summary/)
// ---------------------------------------------------------------------------

export interface MonthSummarySource {
  id: number;
  name: string;
  color: string;
  logo_url: string | null;
  expected: string;
  received: string;
  committed: string;
  paid: string;
  remaining_after_committed: string;
  remaining_after_paid: string;
  committed_pct: number;
}

export interface MonthSummary {
  month: string;
  sources: MonthSummarySource[];
  totals: {
    expected: string;
    committed: string;
    paid: string;
    unpaid: string;
    paid_pct: number;
    remaining_after_paid: string;
  };
}

// ---------------------------------------------------------------------------
// Erros
// ---------------------------------------------------------------------------

/** Erro de API; `message` vem do campo `detail` da resposta, quando existe. */
export class ApiError extends Error {
  readonly status: number;
  readonly data: unknown;

  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

// ---------------------------------------------------------------------------
// Autenticação
// ---------------------------------------------------------------------------

/** Lê os tokens JWT guardados no secure-store (ou `null` se não houver). */
export async function getAuth(): Promise<AuthTokens | null> {
  try {
    const raw = await storageGet();
    return raw ? (JSON.parse(raw) as AuthTokens) : null;
  } catch {
    return null;
  }
}

/** Autentica no backend e guarda `{ access, refresh }` no secure-store. */
export async function login(username: string, password: string): Promise<AuthTokens> {
  const tokens = await request<AuthTokens>('/auth/token/', {
    method: 'POST',
    auth: false,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  await storageSet(JSON.stringify(tokens));
  return tokens;
}

/** Limpa a sessão guardada. */
export async function logout(): Promise<void> {
  await storageClear();
}

// ---------------------------------------------------------------------------
// HTTP
// ---------------------------------------------------------------------------

type RequestOptions = RequestInit & {
  /** Envia o header `Authorization: Bearer <access>` (padrão: `true`). */
  auth?: boolean;
};

async function toApiError(response: Response): Promise<ApiError> {
  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    // resposta sem corpo JSON
  }

  let message = `Requisição falhou (HTTP ${response.status})`;
  if (data && typeof data === 'object' && 'detail' in data) {
    const detail = (data as Record<string, unknown>).detail;
    if (typeof detail === 'string') {
      message = detail;
    }
  }

  return new ApiError(message, response.status, data);
}

/**
 * Wrapper de `fetch` para a API do Grana.
 *
 * - injeta `Authorization: Bearer <access>` quando há sessão guardada
 *   (a menos que `options.auth` seja `false`);
 * - aceita caminhos relativos (`'/bills/'`), resolvidos sobre `baseURL`;
 * - em caso de falha, lança `ApiError` com a `detail` da resposta.
 */
export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { auth = true, ...init } = options;

  const headers = new Headers(init.headers);
  if (init.body != null && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (auth) {
    const tokens = await getAuth();
    if (tokens?.access) {
      headers.set('Authorization', `Bearer ${tokens.access}`);
    }
  }

  const response = await fetch(`${baseURL}${path}`, { ...init, headers });

  if (!response.ok) {
    throw await toApiError(response);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

/** Faz upload da logo de uma fonte (multipart) a partir de um asset do expo-image-picker. */
export async function uploadSourceLogo(
  id: number,
  asset: { uri: string; name?: string; type?: string },
): Promise<IncomeSource> {
  const form = new FormData();
  if (Platform.OS === 'web') {
    const blob = await (await fetch(asset.uri)).blob();
    form.append('logo', blob, asset.name ?? 'logo.png');
  } else {
    form.append('logo', {
      uri: asset.uri,
      name: asset.name ?? 'logo.png',
      type: asset.type ?? 'image/png',
    } as unknown as Blob);
  }
  return request<IncomeSource>(`/sources/${id}/`, { method: 'PATCH', body: form });
}

// ---------------------------------------------------------------------------
// Perfil
// ---------------------------------------------------------------------------

export interface Profile {
  username: string;
  email: string;
  first_name: string;
  avatar: string | null;
  avatar_url: string | null;
}

/** Upload da foto de perfil (campo "avatar", multipart). */
export async function uploadAvatar(asset: { uri: string; name?: string; type?: string }): Promise<Profile> {
  const form = new FormData();
  if (Platform.OS === 'web') {
    const blob = await (await fetch(asset.uri)).blob();
    form.append('avatar', blob, asset.name ?? 'avatar.png');
  } else {
    form.append('avatar', {
      uri: asset.uri,
      name: asset.name ?? 'avatar.png',
      type: asset.type ?? 'image/png',
    } as unknown as Blob);
  }
  return request<Profile>('/profile/', { method: 'PATCH', body: form });
}

// ---------------------------------------------------------------------------
// OCR de boleto (foto → dados extraídos pelo Gemini no backend)
// ---------------------------------------------------------------------------

export interface BoletoOcrResult {
  beneficiary: string | null;
  amount: string | null;
  due_date: string | null;
  digitable_line: string | null;
}

/** Envia a foto de um boleto pra /ocr/boleto/ e devolve os campos extraídos. */
export async function ocrBoleto(asset: { uri: string; name?: string; type?: string }): Promise<BoletoOcrResult> {
  const form = new FormData();
  if (Platform.OS === 'web') {
    const blob = await (await fetch(asset.uri)).blob();
    form.append('image', blob, asset.name ?? 'boleto.jpg');
  } else {
    form.append('image', {
      uri: asset.uri,
      name: asset.name ?? 'boleto.jpg',
      type: asset.type ?? 'image/jpeg',
    } as unknown as Blob);
  }
  return request<BoletoOcrResult>('/ocr/boleto/', { method: 'POST', body: form });
}

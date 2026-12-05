import * as SecureStore from 'expo-secure-store';

const AUTH_KEY = 'grana.auth';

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
  kind: BillKind;
  person: string | null;
  pix_key: string | null;
  is_active: boolean;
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
    const raw = await SecureStore.getItemAsync(AUTH_KEY);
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
  await SecureStore.setItemAsync(AUTH_KEY, JSON.stringify(tokens));
  return tokens;
}

/** Limpa a sessão guardada. */
export async function logout(): Promise<void> {
  await SecureStore.deleteItemAsync(AUTH_KEY);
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
  if (init.body != null && !headers.has('Content-Type')) {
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

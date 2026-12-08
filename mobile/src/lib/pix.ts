/**
 * Parser de Pix copia-e-cola (EMV BR Code) — 100% offline, sem bibliotecas.
 * O código é uma sequência de campos TLV (Tag-Length-Value).
 *
 * Ex.: 000201 010211 26580014br.gov.bcb.pix0136... 52040000 5303986 5406123.45 ...
 */

export interface PixData {
  /** "123.45" ou null (código sem valor definido) */
  amount: string | null;
  merchantName: string | null;
  merchantCity: string | null;
  pixKey: string | null;
  txid: string | null;
  /** true = QR dinâmico (cobrança única), false = estático (reutilizável) */
  dynamic: boolean;
  /** se o checksum CRC16 do código confere */
  crcValid: boolean;
  raw: string;
}

/** Lê campos TLV: 2 dígitos de tag + 2 de tamanho + valor. */
function readTlv(payload: string): Map<string, string> {
  const fields = new Map<string, string>();
  let i = 0;
  while (i + 4 <= payload.length) {
    const tag = payload.slice(i, i + 2);
    const length = Number(payload.slice(i + 2, i + 4));
    if (Number.isNaN(length) || length < 0) break;
    fields.set(tag, payload.slice(i + 4, i + 4 + length));
    i += 4 + length;
  }
  return fields;
}

/** CRC16-CCITT (0xFFFF), polinômio 0x1021 — os 4 últimos caracteres do Pix. */
export function crc16(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/** Todo Pix copia-e-cola começa com "000201". */
export function looksLikePix(text: string): boolean {
  return text.trim().startsWith('000201');
}

/** Extrai os dados úteis do código. Retorna null se não parecer um Pix. */
export function parsePix(rawInput: string): PixData | null {
  // Só normaliza quebras de linha/tab — NUNCA espaços: nomes do recebedor
  // e da cidade podem conter espaços legítimos ("JOSE DA SILVA").
  const raw = rawInput.trim().replace(/[\r\n\t]/g, '');
  if (!looksLikePix(raw) || raw.length < 10) return null;

  const fields = readTlv(raw);

  // Chave Pix: dentro do template 26 ou 27, subcampo 01 (00 = br.gov.bcb.pix)
  let pixKey: string | null = null;
  for (const tag of ['26', '27']) {
    const template = fields.get(tag);
    if (!template) continue;
    const sub = readTlv(template);
    if (sub.get('00') === 'br.gov.bcb.pix') {
      pixKey = sub.get('01') ?? null;
      break;
    }
  }

  // Txid: template 62 (additional data), subcampo 05
  const additional = fields.get('62');
  const txid = additional ? readTlv(additional).get('05') ?? null : null;

  // CRC: últimos 4 caracteres do código, calculado sobre todo o resto
  const expectedCrc = raw.slice(-4);
  const crcValid = crc16(raw.slice(0, -4)) === expectedCrc.toUpperCase();

  return {
    amount: fields.get('54') ?? null,
    merchantName: fields.get('59') ?? null,
    merchantCity: fields.get('60') ?? null,
    pixKey,
    txid,
    dynamic: fields.get('01') === '12',
    crcValid,
    raw,
  };
}

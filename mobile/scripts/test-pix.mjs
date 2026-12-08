// Validação do parser de Pix (Node 24 roda .ts nativo):
//   node scripts/test-pix.mjs
import assert from 'node:assert/strict';
import { crc16, looksLikePix, parsePix } from '../src/lib/pix.ts';

// Helper pra montar códigos com os comprimentos SEMPRE corretos
const tlv = (tag, value) => `${tag}${String(value.length).padStart(2, '0')}${value}`;

const merchant26 = tlv('00', 'br.gov.bcb.pix') + tlv('01', '123e4567-e89b-12d3-a456-426614174000');

// Estático, com valor definido
const CLASSIC =
  '000201' + '010211' +
  tlv('26', merchant26) +
  '52040000' + '5303986' +
  tlv('54', '123.45') +
  '5802BR' +
  tlv('59', 'JOSE DA SILVA') +
  tlv('60', 'BRASILIA') +
  tlv('62', tlv('05', '***')) +
  '6304ABCD';

const data = parsePix(CLASSIC);
assert.ok(data, 'deveria parsear o exemplo clássico');
assert.equal(data.amount, '123.45');
assert.equal(data.merchantName, 'JOSE DA SILVA');
assert.equal(data.merchantCity, 'BRASILIA');
assert.equal(data.pixKey, '123e4567-e89b-12d3-a456-426614174000');
assert.equal(data.txid, '***');
assert.equal(data.dynamic, false);
assert.equal(data.crcValid, false, 'CRC ABCD deveria ser inválido');
assert.ok(looksLikePix(CLASSIC));

// Dinâmico, sem valor, com CRC calculado de verdade
const payloadSemCrc =
  '000201' + '010212' +
  tlv('26', merchant26) +
  '52040000' + '5303986' +
  '5802BR' +
  tlv('59', 'NOME DO TITULAR') +
  tlv('60', 'Sao Paulo') +
  tlv('62', tlv('05', '***')) +
  '6304';
const comCrcValido = payloadSemCrc + crc16(payloadSemCrc);
const valido = parsePix(comCrcValido);
assert.equal(valido.crcValid, true, 'CRC calculado deveria ser válido');
assert.equal(valido.dynamic, true, '01=12 deveria ser dinâmico');
assert.equal(valido.amount, null, 'sem campo 54, amount deveria ser null');
assert.equal(valido.merchantName, 'NOME DO TITULAR');
assert.equal(valido.merchantCity, 'Sao Paulo');
assert.equal(valido.pixKey, '123e4567-e89b-12d3-a456-426614174000');

assert.equal(parsePix('texto qualquer'), null);
assert.equal(parsePix('000201'), null, 'código curto demais deveria retornar null');

console.log('✅ parser de Pix: todos os testes passaram');

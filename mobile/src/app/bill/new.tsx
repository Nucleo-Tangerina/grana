import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  ApiError,
  request,
  ocrBoleto,
  type Bill,
  type BillKind,
  type IncomeSource,
} from '../../api/client';
import { Card, Chip, LabeledInput, LoadingScreen, PrimaryButton, SectionLabel, Txt } from '../../components/ui';
import { DateField } from '../../components/DateField';
import { useApiQuery } from '../../hooks/useApiQuery';
import { looksLikePix, parsePix, type PixData } from '../../lib/pix';
import { cancelBillReminder, scheduleBillReminder } from '../../lib/notifications';
import {
  brlToDecimal,
  currentMonthKey,
  decimalToMask,
  formatBRL,
  maskBRLInput,
} from '../../lib/format';
import { colors, spacing } from '../../theme';

const KINDS: { value: BillKind; label: string }[] = [
  { value: 'pix', label: 'Pix' },
  { value: 'boleto', label: 'Boleto' },
  { value: 'dinheiro', label: 'Dinheiro' },
  { value: 'outro', label: 'Outro' },
];

export default function BillFormScreen() {
  const { id, month } = useLocalSearchParams<{ id?: string; month?: string }>();
  const editing = Boolean(id);
  const sourcesQ = useApiQuery<IncomeSource[]>('/sources/');

  const [loaded, setLoaded] = useState(!editing);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [dueISO, setDueISO] = useState<string | null>(null);
  const [sourceId, setSourceId] = useState<number | null>(null);
  const [kind, setKind] = useState<BillKind>('outro');
  const [person, setPerson] = useState('');
  const [pixKey, setPixKey] = useState('');
  const [digitableLine, setDigitableLine] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [pixData, setPixData] = useState<PixData | null>(null);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrMsg, setOcrMsg] = useState<string | null>(null);
  const [billStatus, setBillStatus] = useState<'pago' | 'pendente'>('pendente');

  useEffect(() => {
    if (!id) return;
    request<Bill>(`/bills/${id}/`)
      .then((bill) => {
        setTitle(bill.title);
        setAmount(decimalToMask(bill.amount));
        setDueISO(bill.due_date);
        setSourceId(bill.source);
        setKind(bill.kind);
        setPerson(bill.person ?? '');
        setPixKey(bill.pix_key ?? '');
        setDigitableLine(bill.digitable_line ?? '');
        setBillStatus(bill.status);
        setLoaded(true);
      })
      .catch((e) => setError(e instanceof ApiError ? e.message : 'Falha ao carregar a conta.'));
  }, [id]);

  /** Colar o código Pix: analisa na hora e preenche valor/recebedor sozinho. */
  const handlePixCodeChange = (text: string) => {
    setPixKey(text);
    if (!looksLikePix(text)) {
      setPixData(null);
      return;
    }
    const data = parsePix(text);
    setPixData(data);
    if (data) {
      if (data.amount && !brlToDecimal(amount)) setAmount(decimalToMask(data.amount));
      if (data.merchantName && !person.trim()) setPerson(data.merchantName);
    }
  };

  /** OCR do boleto: tira/escolhe a foto, o backend extrai e a gente preenche. */
  const pickBoletoPhoto = async (source: 'camera' | 'library') => {
    setOcrLoading(true);
    setOcrMsg(null);
    setError(null);
    try {
      let result;
      if (source === 'camera') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          setError('Permita acesso à câmera para fotografar o boleto.');
          return;
        }
        result = await ImagePicker.launchCameraAsync({ quality: 0.85 });
      } else {
        result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85 });
      }
      if (result.canceled || result.assets.length === 0) return;
      const asset = result.assets[0];
      const data = await ocrBoleto({ uri: asset.uri, type: asset.mimeType ?? 'image/jpeg' });
      if (data.amount) setAmount(decimalToMask(data.amount));
      if (data.due_date) setDueISO(data.due_date);
      if (data.digitable_line) setDigitableLine(data.digitable_line);
      if (data.beneficiary && !person.trim()) setPerson(data.beneficiary);
      if (data.beneficiary && !title.trim()) setTitle(data.beneficiary);
      setOcrMsg('Dados lidos! Confira antes de salvar. ✅');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Falha no OCR do boleto.');
    } finally {
      setOcrLoading(false);
    }
  };

  const save = async () => {
    if (!title.trim()) {
      setError('Dê um nome pra conta.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload: Record<string, unknown> = {
        title: title.trim(),
        amount: brlToDecimal(amount),
        due_date: dueISO,
        source: sourceId,
        kind,
        person: person.trim() || null,
        pix_key: kind === 'pix' ? pixKey.trim() || null : null,
        digitable_line: kind === 'boleto' ? digitableLine.replace(/\D/g, '') || null : null,
      };
      // Sem vencimento, a conta entra no mês que estava aberto na tela
      if (!editing && !dueISO) payload.ref_month = `${month ?? currentMonthKey()}-01`;

      if (editing) {
        await request(`/bills/${id}/`, { method: 'PATCH', body: JSON.stringify(payload) });
      } else {
        const created = await request<Bill>('/bills/', { method: 'POST', body: JSON.stringify(payload) });
        // Se tem vencimento, já agenda o lembrete local no iPhone
        void scheduleBillReminder(created);
      }
      if (editing && dueISO) {
        void request<Bill>(`/bills/${id}/`).then((bill) => {
          void cancelBillReminder(bill.id);
          void scheduleBillReminder(bill);
        });
      }
      router.back();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Falha ao salvar.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    setSaving(true);
    try {
      await request(`/bills/${id}/`, { method: 'DELETE' });
      router.back();
    } finally {
      setSaving(false);
    }
  };

  const togglePaid = async () => {
    const updated = await request<Bill>(`/bills/${id}/pay/`, { method: 'POST' });
    setBillStatus(updated.status);
    router.back();
  };

  if (!loaded) return <LoadingScreen />;

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Txt variant="title" style={styles.title}>{editing ? 'Editar conta' : 'Nova conta'}</Txt>
            <Pressable onPress={() => router.back()} hitSlop={12}>
              <Ionicons name="close" size={24} color={colors.inkSecondary} />
            </Pressable>
          </View>

          <LabeledInput
            label="Nome"
            value={title}
            onChangeText={setTitle}
            placeholder="Ex.: Aluguel, Goretti, SICOOB"
          />
          <LabeledInput
            label="Valor (opcional)"
            value={amount}
            onChangeText={(text) => setAmount(maskBRLInput(text))}
            keyboardType="numeric"
            placeholder="R$ 0,00"
          />
          <DateField value={dueISO} onChange={setDueISO} />

          <View>
            <SectionLabel>Paga com qual fonte?</SectionLabel>
            <View style={styles.chipsRow}>
              {(sourcesQ.data ?? []).map((source) => (
                <Chip
                  key={source.id}
                  label={source.name}
                  dotColor={source.color}
                  selected={sourceId === source.id}
                  onPress={() => setSourceId(sourceId === source.id ? null : source.id)}
                />
              ))}
            </View>
          </View>

          <View>
            <SectionLabel>Tipo</SectionLabel>
            <View style={styles.chipsRow}>
              {KINDS.map((option) => (
                <Chip
                  key={option.value}
                  label={option.label}
                  selected={kind === option.value}
                  onPress={() => setKind(option.value)}
                />
              ))}
            </View>
          </View>

          {kind === 'pix' || kind === 'dinheiro' ? (
            <LabeledInput
              label="Pessoa (quem vai receber)"
              value={person}
              onChangeText={setPerson}
              placeholder="Ex.: Goretti"
            />
          ) : null}

          {kind === 'pix' ? (
            <>
              <LabeledInput
                label="Código Pix copia-e-cola (cole aqui)"
                value={pixKey}
                onChangeText={handlePixCodeChange}
                multiline
                numberOfLines={3}
                placeholder="Cole o código Pix — valor e recebedor preenchem sozinhos"
                style={{ height: 84, textAlignVertical: 'top' }}
              />
              {pixData ? (
                <Card style={{ gap: 4, backgroundColor: pixData.crcValid ? colors.bgSubtle : '#FFF3DC' }}>
                  <Txt variant="title">{pixData.merchantName ?? 'Recebedor não identificado'}</Txt>
                  {pixData.pixKey ? <Txt color={colors.inkSecondary}>Chave: {pixData.pixKey}</Txt> : null}
                  {pixData.amount ? <Txt color={colors.inkSecondary}>Valor: {formatBRL(pixData.amount)}</Txt> : null}
                  {pixData.merchantCity ? <Txt color={colors.inkSecondary}>Cidade: {pixData.merchantCity}</Txt> : null}
                  {!pixData.crcValid ? (
                    <Txt color={colors.warning}>Checksum não confere — confira se o código foi copiado inteiro.</Txt>
                  ) : null}
                </Card>
              ) : null}
            </>
          ) : null}

          {kind === 'boleto' ? (
            <>
              <View style={styles.ocrButtonsRow}>
                {Platform.OS !== 'web' ? (
                  <Chip label={ocrLoading ? 'Lendo...' : 'Fotografar boleto'} onPress={() => void pickBoletoPhoto('camera')} />
                ) : null}
                <Chip label="Escolher foto do boleto" onPress={() => void pickBoletoPhoto('library')} />
              </View>
              {ocrMsg ? <Txt color={colors.positive}>{ocrMsg}</Txt> : null}
              <LabeledInput
                label="Linha digitável (opcional)"
                value={digitableLine}
                onChangeText={setDigitableLine}
                keyboardType="numeric"
                placeholder="Só números"
              />
            </>
          ) : null}

          {error ? <Txt color={colors.danger}>{error}</Txt> : null}

          <PrimaryButton label={editing ? 'Salvar alterações' : 'Criar conta'} onPress={() => void save()} loading={saving} />

          {editing ? (
            <Chip
              label={billStatus === 'pago' ? 'Voltar para pendente' : 'Marcar como pago ✅'}
              onPress={() => void togglePaid()}
            />
          ) : null}

          {editing ? (
            confirmingDelete ? (
              <View style={styles.deleteConfirm}>
                <Txt color={colors.danger} style={{ textAlign: 'center' }}>Excluir &quot;{title}&quot; de vez?</Txt>
                <View style={styles.deleteRow}>
                  <Chip label="Excluir de vez" onPress={() => void remove()} />
                  <Chip label="Cancelar" onPress={() => setConfirmingDelete(false)} />
                </View>
              </View>
            ) : (
              <Pressable onPress={() => setConfirmingDelete(true)}>
                <Txt color={colors.danger} style={{ textAlign: 'center' }}>Excluir conta</Txt>
              </Pressable>
            )
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgCanvas },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: 60 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { fontSize: 22, fontWeight: '700' },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  ocrButtonsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  deleteConfirm: { gap: spacing.md },
  deleteRow: { flexDirection: 'row', gap: spacing.sm, justifyContent: 'center' },
});

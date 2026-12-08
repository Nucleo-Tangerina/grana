import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, request, type LlmSettings, type LlmTestResult } from '../../api/client';
import { modelLogo, providerLogo } from '../../lib/llmLogos';
import { Card, Chip, LabeledInput, PrimaryButton, SectionLabel, Txt } from '../../components/ui';
import { useApiQuery } from '../../hooks/useApiQuery';
import { colors, spacing } from '../../theme';

const PROVIDERS = {
  'opencode-go': {
    label: 'OpenCode Go',
    baseUrl: 'https://opencode.ai/inference/go/openai/v1/chat/completions',
    model: 'hy4-flash',
    suggestions: ['hy4-flash', 'deepseek-v4.1-flash', 'subq-savant-1.4-free'],
  },
  groq: {
    label: 'Groq',
    baseUrl: 'https://api.groq.com/openai/v1/chat/completions',
    model: 'meta-llama/llama-4-scout-17b-16e-instruct',
    suggestions: ['meta-llama/llama-4-scout-17b-16e-instruct', 'meta-llama/llama-4-maverick-17b-128e-instruct'],
  },
} as const;

type ProviderKey = keyof typeof PROVIDERS;

export default function IntegrationScreen() {
  const settingsQ = useApiQuery<LlmSettings>('/integrations/llm/');
  const [provider, setProvider] = useState<ProviderKey>('opencode-go');
  const [apiKey, setApiKey] = useState('');
  const [model, setModel] = useState<string>(PROVIDERS['opencode-go'].model);
  const [baseUrl, setBaseUrl] = useState<string>(PROVIDERS['opencode-go'].baseUrl);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<LlmTestResult | null>(null);

  // Sincroniza o form quando a configuração chega do backend — padrão
  // "adjust state during render", sem useEffect.
  const [lastData, setLastData] = useState<LlmSettings | null>(null);
  if (settingsQ.data && settingsQ.data !== lastData) {
    setLastData(settingsQ.data);
    const data = settingsQ.data;
    if (data.provider in PROVIDERS) {
      const key = data.provider as ProviderKey;
      setProvider(key);
      setModel(data.model || PROVIDERS[key].model);
      setBaseUrl(data.base_url || PROVIDERS[key].baseUrl);
    }
  }

  const selectProvider = (key: ProviderKey) => {
    setProvider(key);
    setModel(PROVIDERS[key].model);
    setBaseUrl(PROVIDERS[key].baseUrl);
    setTestResult(null);
  };

  const save = async () => {
    setSaving(true);
    setSaveMsg(null);
    setTestResult(null);
    try {
      await request('/integrations/llm/', {
        method: 'POST',
        body: JSON.stringify({
          provider,
          api_key: apiKey,
          model: model.trim(),
          base_url: baseUrl.trim(),
        }),
      });
      setSaveMsg('Configuração salva. ✅');
      setApiKey('');
      void settingsQ.refetch();
    } catch (e) {
      setSaveMsg(e instanceof ApiError ? e.message : 'Falha ao salvar.');
    } finally {
      setSaving(false);
    }
  };

  const testConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const result = await request<LlmTestResult>('/integrations/llm/test/', { method: 'POST' });
      setTestResult(result);
    } catch (e) {
      setTestResult({ ok: false, detail: e instanceof ApiError ? e.message : 'Falha no teste.' });
    } finally {
      setTesting(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Txt variant="title" style={styles.screenTitle}>Integração</Txt>
          <Ionicons name="extension-puzzle-outline" size={24} color={colors.inkSecondary} />
        </View>

        <Txt color={colors.inkSecondary}>
          Provedor de visão usado no OCR dos boletos. A chave fica salva só no
          servidor Django — nunca no app.
        </Txt>

        <Card style={{ gap: spacing.md }}>
          <View>
            <SectionLabel>Provedor</SectionLabel>
            <View style={styles.chipsRow}>
              {(Object.keys(PROVIDERS) as ProviderKey[]).map((key) => (
                <Chip
                  key={key}
                  label={PROVIDERS[key].label}
                  logoUri={providerLogo(key)}
                  selected={provider === key}
                  onPress={() => selectProvider(key)}
                />
              ))}
            </View>
          </View>

          <LabeledInput
            label="Chave de API"
            value={apiKey}
            onChangeText={setApiKey}
            placeholder={settingsQ.data?.has_key ? `Salva terminada em ${settingsQ.data.key_last4} — cole uma nova pra trocar` : 'Cole sua chave aqui'}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
          />

          <LabeledInput
            label="Modelo (visão)"
            value={model}
            onChangeText={setModel}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <View style={styles.chipsRow}>
            {PROVIDERS[provider].suggestions.map((suggestion) => (
              <Chip key={suggestion} label={suggestion} logoUri={modelLogo(suggestion)} selected={model === suggestion} onPress={() => setModel(suggestion)} />
            ))}
          </View>
          {provider === 'opencode-go' && model.toLowerCase().includes('deepseek') ? (
            <Txt color={colors.warning} style={{ fontSize: 12 }}>
              Dica: DeepSeek na Go exige a região Global ligada no console
              (Privacidade › Regiões). Sem isso a chamada retorna 400.
            </Txt>
          ) : null}

          <LabeledInput
            label="Endpoint"
            value={baseUrl}
            onChangeText={setBaseUrl}
            autoCapitalize="none"
            autoCorrect={false}
          />

          <PrimaryButton label="Salvar configuração" onPress={() => void save()} loading={saving} />
          {saveMsg ? <Txt color={colors.inkSecondary}>{saveMsg}</Txt> : null}
        </Card>

        <Card style={{ gap: spacing.md }}>
          <SectionLabel>Teste</SectionLabel>
          <Txt color={colors.inkSecondary}>
            Faz uma chamada mínima no provedor pra confirmar que a chave funciona.
          </Txt>
          <PrimaryButton label={testing ? 'Testando...' : 'Testar conexão'} onPress={() => void testConnection()} loading={testing} />
          {testResult ? (
            <Txt color={testResult.ok ? colors.positive : colors.danger}>{testResult.detail}</Txt>
          ) : null}
          {testResult?.ok && testResult.models && testResult.models.length > 0 ? (
            <View style={styles.chipsRow}>
              {testResult.models.map((id) => (
                <Chip key={id} label={id} logoUri={modelLogo(id)} selected={model === id} onPress={() => setModel(id)} />
              ))}
            </View>
          ) : null}
        </Card>
      </ScrollView>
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
  screenTitle: { fontSize: 22, fontWeight: '700' },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});

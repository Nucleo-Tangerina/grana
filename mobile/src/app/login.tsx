import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError } from '../api/client';
import { fontFamily } from '../components/AppFonts';
import { LabeledInput, PrimaryButton, Txt } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { colors, spacing } from '../theme';

export default function LoginScreen() {
  const { signIn } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!username.trim() || !password) {
      setError('Preencha usuário e senha.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await signIn(username.trim(), password);
    } catch (e) {
      setError(
        e instanceof ApiError
          ? 'Usuário ou senha inválidos.'
          : 'Não consegui falar com a API. Confere o endereço e se o Docker está de pé.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <View style={styles.content}>
          <Txt style={styles.logo}>Grana</Txt>
          <Txt color={colors.inkSecondary} style={styles.subtitle}>
            Seus custos mensais, organizados. Sem planilha.
          </Txt>
          <View style={styles.form}>
            <LabeledInput
              label="Usuário"
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="martins"
            />
            <LabeledInput
              label="Senha"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="••••••••"
              onSubmitEditing={submit}
            />
            {error ? <Txt color={colors.danger}>{error}</Txt> : null}
            <PrimaryButton label="Entrar" onPress={submit} loading={loading} />
            <Txt color={colors.inkMuted} style={styles.hint}>
              O mesmo usuário e senha do admin do Django.
            </Txt>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgCanvas },
  flex: { flex: 1 },
  content: { flex: 1, justifyContent: 'center', paddingHorizontal: spacing.xl, gap: spacing.lg },
  logo: { fontFamily: fontFamily.serif, fontSize: 56, textAlign: 'center', color: colors.inkPrimary },
  subtitle: { textAlign: 'center' },
  form: { gap: spacing.md, marginTop: spacing.lg },
  hint: { textAlign: 'center', fontSize: 12 },
});

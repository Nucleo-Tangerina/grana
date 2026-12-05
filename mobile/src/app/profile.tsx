import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, request, uploadAvatar, type Profile } from '../api/client';
import { Chip, LabeledInput, PrimaryButton, SectionLabel, Txt } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useApiQuery } from '../hooks/useApiQuery';
import { colors, spacing } from '../theme';

function initialsOf(profile: Profile | null): string {
  if (!profile) return '...';
  const base = profile.first_name.trim() || profile.username;
  const parts = base.split(/\s+/).filter(Boolean);
  return parts.slice(0, 2).map((p) => p[0].toUpperCase()).join('') || '??';
}

export default function ProfileScreen() {
  const { signOut } = useAuth();
  const profileQ = useApiQuery<Profile>('/profile/');

  const [firstName, setFirstName] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const profile = profileQ.data;

  const pickAvatar = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });
    if (!result.canceled && result.assets.length > 0) {
      const asset = result.assets[0];
      try {
        await uploadAvatar({
          uri: asset.uri,
          name: asset.fileName ?? 'avatar.png',
          type: asset.mimeType ?? 'image/png',
        });
        void profileQ.refetch();
      } catch (e) {
        setProfileMsg(e instanceof ApiError ? e.message : 'Falha ao enviar a foto.');
      }
    }
  };

  const saveProfile = async () => {
    setSavingProfile(true);
    setProfileMsg(null);
    try {
      await request('/profile/', {
        method: 'PATCH',
        body: JSON.stringify({
          first_name: firstName ?? profile?.first_name ?? '',
          email: email ?? profile?.email ?? '',
        }),
      });
      setProfileMsg('Perfil atualizado. ✅');
      void profileQ.refetch();
    } catch (e) {
      setProfileMsg(e instanceof ApiError ? e.message : 'Falha ao salvar.');
    } finally {
      setSavingProfile(false);
    }
  };

  const changePassword = async () => {
    setPasswordError(null);
    setPasswordMsg(null);
    if (newPassword !== confirmPassword) {
      setPasswordError('A confirmação não confere com a nova senha.');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('A nova senha precisa ter pelo menos 8 caracteres.');
      return;
    }
    setSavingPassword(true);
    try {
      await request('/profile/change-password/', {
        method: 'POST',
        body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
      });
      setPasswordMsg('Senha alterada com sucesso. ✅');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (e) {
      setPasswordError(e instanceof ApiError ? e.message : 'Falha ao trocar a senha.');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Txt variant="title" style={styles.title}>Meu perfil</Txt>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Ionicons name="close" size={24} color={colors.inkSecondary} />
          </Pressable>
        </View>

        {/* Avatar */}
        <View style={styles.avatarSection}>
          <Pressable onPress={() => void pickAvatar()} style={styles.avatarButton}>
            {profile?.avatar_url ? (
              <Image source={{ uri: profile.avatar_url }} style={styles.avatarImage} />
            ) : (
              <View style={styles.avatarFallback}>
                <Txt variant="title" style={{ fontSize: 28 }}>{initialsOf(profile)}</Txt>
              </View>
            )}
            <View style={styles.cameraBadge}>
              <Ionicons name="camera" size={14} color="#FFFFFF" />
            </View>
          </Pressable>
          <View style={{ gap: spacing.xs }}>
            <Txt variant="title" style={{ fontSize: 18 }}>{profile?.first_name || profile?.username}</Txt>
            <Chip label="Trocar foto" onPress={() => void pickAvatar()} />
          </View>
        </View>
        {profileMsg ? <Txt color={colors.inkSecondary}>{profileMsg}</Txt> : null}

        {/* Dados */}
        <View style={{ gap: spacing.md }}>
          <LabeledInput
            label="Nome"
            value={firstName ?? profile?.first_name ?? ''}
            onChangeText={setFirstName}
            placeholder="Seu nome"
          />
          <LabeledInput
            label="Email"
            value={email ?? profile?.email ?? ''}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="voce@exemplo.com"
          />
          <PrimaryButton label="Salvar dados" onPress={() => void saveProfile()} loading={savingProfile} />
        </View>

        {/* Troca de senha */}
        <View style={{ gap: spacing.md }}>
          <SectionLabel>Alterar senha</SectionLabel>
          <LabeledInput label="Senha atual" value={currentPassword} onChangeText={setCurrentPassword} secureTextEntry />
          <LabeledInput label="Nova senha" value={newPassword} onChangeText={setNewPassword} secureTextEntry />
          <LabeledInput label="Confirmar nova senha" value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry />
          {passwordError ? <Txt color={colors.danger}>{passwordError}</Txt> : null}
          {passwordMsg ? <Txt color={colors.positive}>{passwordMsg}</Txt> : null}
          <PrimaryButton label="Trocar senha" onPress={() => void changePassword()} loading={savingPassword} />
        </View>

        <Pressable onPress={() => void signOut()} style={styles.logoutButton}>
          <Ionicons name="log-out-outline" size={20} color={colors.danger} />
          <Txt variant="title" color={colors.danger}>Sair do app</Txt>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgCanvas },
  content: { padding: spacing.lg, gap: spacing.xl, paddingBottom: 60 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { fontSize: 22, fontWeight: '700' },
  avatarSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  avatarButton: {
    width: 88,
    height: 88,
    borderRadius: 44,
  },
  avatarImage: {
    width: 88,
    height: 88,
    borderRadius: 44,
  },
  avatarFallback: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.bgSubtle,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.inkPrimary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.bgCanvas,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
});

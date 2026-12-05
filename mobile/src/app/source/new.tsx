import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, request, uploadSourceLogo, type IncomeSource } from '../../api/client';
import { findSourceLogo } from '../../lib/sourceLogos';
import { Chip, LabeledInput, LoadingScreen, PrimaryButton, SectionLabel, Txt } from '../../components/ui';
import { colors, radius, spacing } from '../../theme';

const PALETTE = ['#2B44C7', '#1B7A43', '#B25E09', '#6D28D9', '#BE123C', '#0E1015'];

interface PickedAsset {
  uri: string;
  name: string;
  type: string;
}

export default function SourceFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editing = Boolean(id);

  const [loaded, setLoaded] = useState(!editing);
  const [name, setName] = useState('');
  const [color, setColor] = useState(PALETTE[0]);
  const [day, setDay] = useState('');
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [pickedAsset, setPickedAsset] = useState<PickedAsset | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  useEffect(() => {
    if (!id) return;
    request<IncomeSource>(`/sources/${id}/`)
      .then((source) => {
        setName(source.name);
        setColor(source.color);
        setDay(source.day_of_month ? String(source.day_of_month) : '');
        setLogoPreview(source.logo_url ?? findSourceLogo(source.name)?.logoUri ?? null);
        setLoaded(true);
      })
      .catch((e) => setError(e instanceof ApiError ? e.message : 'Falha ao carregar a fonte.'));
  }, [id]);

  const pickLogo = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });
    if (!result.canceled && result.assets.length > 0) {
      const asset = result.assets[0];
      setPickedAsset({
        uri: asset.uri,
        name: asset.fileName ?? 'logo.png',
        type: asset.mimeType ?? 'image/png',
      });
      setLogoPreview(asset.uri);
    }
  };

  const save = async () => {
    if (!name.trim()) {
      setError('Dê um nome pra fonte.');
      return;
    }
    const dayNumber = day ? Number(day) : null;
    if (dayNumber !== null && (dayNumber < 1 || dayNumber > 31)) {
      setError('O dia precisa ser entre 1 e 31.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = { name: name.trim(), color, day_of_month: dayNumber };
      let sourceId = id ? Number(id) : null;

      if (editing) {
        await request(`/sources/${id}/`, { method: 'PATCH', body: JSON.stringify(payload) });
      } else {
        const created = await request<IncomeSource>('/sources/', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        sourceId = created.id;
      }

      // Se escolheu uma imagem nova, sobe ela logo depois de salvar os campos
      if (pickedAsset && sourceId) {
        await uploadSourceLogo(sourceId, pickedAsset);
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
      await request(`/sources/${id}/`, { method: 'DELETE' });
      router.back();
    } finally {
      setSaving(false);
    }
  };

  if (!loaded) return <LoadingScreen />;

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Txt variant="title" style={styles.title}>{editing ? 'Editar fonte' : 'Nova fonte de renda'}</Txt>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Ionicons name="close" size={24} color={colors.inkSecondary} />
          </Pressable>
        </View>

        {/* Logo da fonte: quadradinho com lápis — toque pra escolher/trocar */}
        <View style={styles.logoRow}>
          <Pressable onPress={() => void pickLogo()} style={styles.logoButton}>
            {logoPreview ? (
              <Image source={{ uri: logoPreview }} style={styles.logoImage} resizeMode="contain" />
            ) : (
              <Ionicons name="image-outline" size={30} color={colors.inkMuted} />
            )}
            <View style={styles.editBadge}>
              <Ionicons name="create" size={14} color="#FFFFFF" />
            </View>
          </Pressable>
          <Txt color={colors.inkMuted} style={styles.logoHint}>
            Toque no quadrado para escolher ou trocar a logo da fonte.
          </Txt>
        </View>

        <LabeledInput
          label="Nome"
          value={name}
          onChangeText={setName}
          placeholder="Ex.: Salário, Teia de Saberes, Estágio"
        />
        <LabeledInput
          label="Dia que costuma cair (opcional)"
          value={day}
          onChangeText={(text) => setDay(text.replace(/\D/g, '').slice(0, 2))}
          keyboardType="numeric"
          placeholder="Ex.: 5"
        />

        <View>
          <SectionLabel>Cor</SectionLabel>
          <View style={styles.paletteRow}>
            {PALETTE.map((option) => (
              <Pressable
                key={option}
                onPress={() => setColor(option)}
                style={[styles.swatch, { backgroundColor: option }, color === option && styles.swatchSelected]}
              />
            ))}
          </View>
        </View>

        {error ? <Txt color={colors.danger}>{error}</Txt> : null}

        <PrimaryButton label={editing ? 'Salvar alterações' : 'Criar fonte'} onPress={() => void save()} loading={saving} />

        {editing ? (
          confirmingDelete ? (
            <View style={styles.deleteConfirm}>
              <Txt color={colors.danger} style={{ textAlign: 'center' }}>
                Excluir &quot;{name}&quot;? Os recebimentos dela são apagados junto; as contas ficam sem fonte.
              </Txt>
              <View style={styles.deleteRow}>
                <Chip label="Excluir de vez" onPress={() => void remove()} />
                <Chip label="Cancelar" onPress={() => setConfirmingDelete(false)} />
              </View>
            </View>
          ) : (
            <Pressable onPress={() => setConfirmingDelete(true)}>
              <Txt color={colors.danger} style={{ textAlign: 'center' }}>Excluir fonte</Txt>
            </Pressable>
          )
        ) : null}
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
  title: { fontSize: 22, fontWeight: '700' },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  logoButton: {
    width: 72,
    height: 72,
    borderRadius: radius.lg,
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  logoImage: {
    width: 56,
    height: 56,
  },
  editBadge: {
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
  logoHint: {
    flex: 1,
    fontSize: 12,
  },
  swatch: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  swatchSelected: {
    borderColor: colors.inkPrimary,
    transform: [{ scale: 1.1 }],
  },
  paletteRow: { flexDirection: 'row', gap: spacing.md },
  deleteConfirm: { gap: spacing.md },
  deleteRow: { flexDirection: 'row', gap: spacing.sm, justifyContent: 'center' },
});

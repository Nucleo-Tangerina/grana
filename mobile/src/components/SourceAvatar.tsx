import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { findSourceLogo } from '../lib/sourceLogos';
import { radius } from '../theme';

interface Props {
  /** nome da fonte (ex.: "Salário") — usado pra achar a logo */
  name: string;
  /** cor da fonte (fallback: bolinha colorida) */
  color: string;
  /** logo enviada pelo usuário (tem prioridade sobre o registro padrão) */
  logoUrl?: string | null;
  size?: number;
}

/** Avatar da fonte de renda: upload do usuário > logo padrão > ícone/bolinha. */
export function SourceAvatar({ name, color, logoUrl, size = 26 }: Props) {
  const logo = findSourceLogo(name);
  const [failed, setFailed] = useState(false);
  const uri = logoUrl ?? logo?.logoUri;

  if (uri && !failed) {
    return (
      <Image
        source={{ uri }}
        style={{ width: size, height: size, borderRadius: radius.sm }}
        resizeMode="contain"
        onError={() => setFailed(true)}
      />
    );
  }

  if (logo?.icon) {
    return (
      <View style={[styles.iconBox, { backgroundColor: logo.bg, width: size, height: size }]}>
        <Ionicons name={logo.icon} size={size * 0.62} color={logo.fg ?? color} />
      </View>
    );
  }

  return <View style={{ width: size * 0.45, height: size * 0.45, borderRadius: size, backgroundColor: color }} />;
}

const styles = StyleSheet.create({
  iconBox: {
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { Txt } from './ui';
import type { Bill, BillKind } from '../api/client';
import { findBrand, type Brand } from '../lib/brands';
import { colors, radius, spacing } from '../theme';
import { formatBRL, isoDayMonth } from '../lib/format';

const KIND_ICONS: Record<BillKind, keyof typeof Ionicons.glyphMap> = {
  pix: 'flash-outline',
  boleto: 'barcode-outline',
  dinheiro: 'cash-outline',
  outro: 'document-outline',
};

function BrandIcon({ brand, kind }: { brand: Brand | null; kind: BillKind }) {
  const [imageFailed, setImageFailed] = useState(false);

  if (brand?.logo) {
    return <Image source={brand.logo} style={styles.brandLogo} resizeMode="contain" />;
  }
  if (brand?.logoUri && !imageFailed) {
    return (
      <Image
        source={{ uri: brand.logoUri }}
        style={styles.brandLogo}
        resizeMode="contain"
        onError={() => setImageFailed(true)}
      />
    );
  }
  if (brand?.icon) {
    return <Ionicons name={brand.icon} size={17} color={brand.fg ?? colors.inkSecondary} />;
  }
  if (brand?.text) {
    return <Txt style={styles.brandText} color={brand.fg}>{brand.text}</Txt>;
  }
  return <Ionicons name={KIND_ICONS[kind]} size={17} color={colors.inkSecondary} />;
}

interface Props {
  bill: Bill;
  /** toque no ícone da esquerda: alterna pago/pendente (ação do dia a dia) */
  onTogglePaid: (bill: Bill) => void;
  /** toque na linha: abrir detalhes/edição */
  onPress?: (bill: Bill) => void;
}

export function BillRow({ bill, onTogglePaid, onPress }: Props) {
  const paid = bill.status === 'pago';
  const brand = findBrand(bill.title);
  const subtitle = paid
    ? `Pago ${isoDayMonth(bill.paid_at)}${bill.source_name ? ` · ${bill.source_name}` : ''}`
    : [
        bill.source_name,
        bill.due_date ? `vence ${isoDayMonth(bill.due_date)}` : 'sem vencimento',
      ].filter(Boolean).join(' · ');

  return (
    <View style={styles.row}>
      <Pressable onPress={() => onTogglePaid(bill)} hitSlop={10}>
        <View style={[styles.kindIcon, brand && { backgroundColor: brand.bg }]}>
          <BrandIcon brand={brand} kind={bill.kind} />
          {paid ? (
            <View style={styles.paidBadge}>
              <Ionicons name="checkmark" size={10} color="#FFFFFF" />
            </View>
          ) : null}
        </View>
      </Pressable>

      <Pressable style={styles.rowBody} onPress={() => onPress?.(bill)}>
        <Txt variant="title" color={paid ? colors.inkMuted : colors.inkPrimary} numberOfLines={1}>
          {bill.title}
        </Txt>
        <Txt color={colors.inkSecondary} numberOfLines={1}>{subtitle}</Txt>
      </Pressable>

      <View style={styles.rowRight}>
        <Txt variant="value" color={paid ? colors.inkMuted : colors.inkPrimary}>
          {formatBRL(bill.amount)}
        </Txt>
        {onPress ? <Ionicons name="chevron-forward" size={14} color={colors.inkMuted} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  kindIcon: {
    width: 30,
    height: 30,
    borderRadius: radius.sm,
    backgroundColor: colors.bgSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandLogo: {
    width: 22,
    height: 22,
    borderRadius: 4,
  },
  brandText: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  paidBadge: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: colors.positive,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.bgCard,
  },
  rowBody: {
    flex: 1,
    gap: 2,
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
});

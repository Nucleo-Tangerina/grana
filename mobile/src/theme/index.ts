import type { TextStyle } from 'react-native';

import { colors, radius, spacing, typography } from './tokens';

export * from './tokens';

/**
 * Tipografia do tema, tipada como estilos de texto do React Native.
 *
 * Os literais em `tokens.ts` são ampliados pelo TypeScript para `string`,
 * então este tipo afina os tokens para uso direto em `style` de `<Text>`.
 */
export interface Typography {
  hero: TextStyle;
  eyebrow: TextStyle;
  title: TextStyle;
  body: TextStyle;
  value: TextStyle;
  tab: TextStyle;
}

const themedTypography = typography as unknown as Typography;

export interface Theme {
  colors: typeof colors;
  typography: Typography;
  spacing: typeof spacing;
  radius: typeof radius;
}

/**
 * Hook do tema. O tema é estático (não há dark mode por enquanto),
 * então apenas devolve os tokens já resolvidos.
 */
export function useTheme(): Theme {
  return {
    colors,
    typography: themedTypography,
    spacing,
    radius,
  };
}

import type { Ionicons } from '@expo/vector-icons';

/**
 * Logos das FONTES DE RENDA, reconhecidas pelo nome da fonte.
 * Salário → brasão da Prefeitura de Muriaé, Teia → logo da Teia de Saberes,
 * Pinguinho → mascote da gota (ícone até o arquivo oficial chegar).
 */
export interface SourceLogo {
  logoUri?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  bg: string;
  fg?: string;
}

const favicon = (domain: string) => `https://www.google.com/s2/favicons?domain=${domain}&sz=128`;

const SOURCE_LOGOS: (SourceLogo & { keys: string[] })[] = [
  { keys: ['salario', 'prefeitura', 'muriae'], logoUri: favicon('muriae.mg.gov.br'), bg: '#E8EDFF' },
  { keys: ['teia'], logoUri: favicon('teiadesaberes.com.br'), bg: '#E7F6EC' },
  { keys: ['pinguinho'], icon: 'water', bg: '#FFF3DC', fg: '#B25E09' },
];

function normalize(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

export function findSourceLogo(name: string): SourceLogo | null {
  const normalized = normalize(name);
  for (const logo of SOURCE_LOGOS) {
    if (logo.keys.some((key) => normalized.includes(key))) return logo;
  }
  return null;
}

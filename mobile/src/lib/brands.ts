import type { Ionicons } from '@expo/vector-icons';
import type { ImageSource } from 'react-native';

/**
 * Marcas reconhecidas pelo título da conta — cada conta ganha a logo da
 * empresa (ou um ícone/selo) na lista. As imagens podem vir do favicon oficial
 * do site da empresa (logoUri) ou de um arquivo local em assets/brands (logo).
 *
 * Pra adicionar uma marca nova, é só incluir um objeto com as palavras-chave.
 */
export interface Brand {
  name: string;
  /** palavras-chave em minúsculas/sem acento presentes no título da conta */
  keys: string[];
  /** imagem local (require de assets/brands) — tem prioridade sobre logoUri */
  logo?: ImageSource;
  /** URL da logo (favicon oficial da empresa) */
  logoUri?: string;
  /** ícone Ionicons alternativo (quando não faz sentido ter logo) */
  icon?: keyof typeof Ionicons.glyphMap;
  /** selo de texto (ex.: "DAS") */
  text?: string;
  bg: string;
  fg?: string;
}

const favicon = (domain: string) => `https://www.google.com/s2/favicons?domain=${domain}&sz=128`;

const BRANDS: Brand[] = [
  { name: 'TIM', keys: ['celular', 'tim'], logoUri: favicon('tim.com.br'), bg: '#E8EDFF' },
  { name: 'Giga Mais', keys: ['internet', 'giga'], logo: require('../../assets/brands/gigamais.png'), icon: 'wifi', bg: '#E8EDFF', fg: '#2B44C7' },
  { name: 'Energisa', keys: ['luz', 'energisa'], logoUri: favicon('energisa.com.br'), bg: '#FFF3DC' },
  { name: 'MEI', keys: ['mei', 'das'], logo: require('../../assets/brands/mei.jpg'), text: 'DAS', bg: '#E8EDFF', fg: '#2B44C7' },
  { name: 'Aluguel', keys: ['aluguel'], icon: 'home', bg: '#EFEFEA', fg: '#0E1015' },
  { name: 'Porto Seguro', keys: ['seguro', 'porto'], logoUri: favicon('portoseguro.com.br'), bg: '#E8EDFF' },
  { name: 'SulAmérica', keys: ['sulamerica'], logoUri: favicon('sulamerica.com.br'), bg: '#E7F6EC' },
  { name: 'Magalu', keys: ['geladeira', 'magalu', 'magazine'], logoUri: favicon('magazineluiza.com.br'), bg: '#E8F4FF' },
  { name: 'Prefeitura de Muriaé', keys: ['iptu', 'prefeitura'], logoUri: favicon('muriae.mg.gov.br'), bg: '#E8EDFF' },
  { name: 'BH Supermercados', keys: ['mercado', 'bh super', 'supermercado'], logo: require('../../assets/brands/bh.png'), icon: 'cart', bg: '#E7F6EC', fg: '#1B7A43' },
  { name: 'Aluguel', keys: ['aluguel'], icon: 'home', bg: '#EFEFEA', fg: '#0E1015' },
  { name: 'Porto Seguro', keys: ['seguro', 'porto'], logoUri: favicon('portoseguro.com.br'), bg: '#E8EDFF' },
  { name: 'SulAmérica', keys: ['sulamerica'], logoUri: favicon('sulamerica.com.br'), bg: '#E7F6EC' },
];

function normalize(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/** Acha a marca pelo título da conta ("Luz" → Energisa, "Celular" → TIM...). */
export function findBrand(title: string): Brand | null {
  const normalized = normalize(title);
  for (const brand of BRANDS) {
    if (brand.keys.some((key) => normalized.includes(key))) return brand;
  }
  return null;
}

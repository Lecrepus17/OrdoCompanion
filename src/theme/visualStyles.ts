import { BaseThemeId, ThemeColors, ThemeDefinition } from './themes';
import { resolveVisualStyleFonts, VisualStyleFontSet } from './typography';

export type VisualStyleId =
  | 'dossie'
  | 'cris_glass'
  | 'arquivos_secretos'
  | 'grimorio_oculto'
  | 'foco_tatico'
  | 'neo_brutal'
  | 'crt_terminal'
  | 'suico_industrial'
  | 'hud_tatico'
  | 'caderno_campo'
  | 'art_deco'
  | 'e_ink'
  | 'soft_craft'
  | 'classico';

export const VISUAL_STYLE_ORDER: VisualStyleId[] = [
  'cris_glass',
  'dossie',
  'arquivos_secretos',
  'grimorio_oculto',
  'foco_tatico',
  'neo_brutal',
  'crt_terminal',
  'suico_industrial',
  'hud_tatico',
  'caderno_campo',
  'art_deco',
  'e_ink',
  'soft_craft',
  'classico',
];

export const DEFAULT_VISUAL_STYLE_ID: VisualStyleId = 'cris_glass';

export interface VisualStyleDefinition {
  id: VisualStyleId;
  name: string;
  shortName: string;
  subtitle: string;
  badge: string;
  description: string;
  icon: string;
  previewSwatches: string[];
}

export interface VisualStyleRadii {
  card: number;
  cardCompact: number;
  button: number;
  badge: number;
  input: number;
  chip: number;
  modal: number;
  tabBar: number;
}

export interface VisualStyleSurfaces {
  /** Cor de texto/ícone de alto contraste sobre fundos `colors.primary` */
  onPrimary: string;
  /** Fundo translúcido de card principal permitindo respirar o gradiente */
  cardBg: string;
  /** Fundo translúcido de card elevado/bloco interno */
  cardElevatedBg: string;
  /** Fundo do header de navegação */
  headerBg: string;
  /** Fundo da barra inferior */
  tabBarBg: string;
  /** Faixa sólida de tinta estilo Livro Base / Ficha Oficial */
  inkBarBg: string;
  inkBarText: string;
  /** Bloco papel pardo/kraft estilo Arquivos Secretos */
  kraftBg: string;
  kraftText: string;
  kraftBorder: string;
  /** Borda forte para divisores e colchetes */
  borderStrong: string;
  /** Valor CSS de backdrop-filter (usado exclusivamente na Web em cris_glass) */
  webBackdropBlur?: string;
}

export interface VisualStyleGradient {
  baseStart: string;
  baseEnd: string;
  topOrbColor: string;
  topOrbOpacity: number;
  topOrbAlign: 'left' | 'right';
  bottomOrbColor: string;
  bottomOrbOpacity: number;
  webCssBackground: string;
  showPaperGrain: boolean;
  bgPattern?: 'none' | 'grain' | 'scanlines' | 'grid';
}

export interface VisualStyleFlags {
  useInkSectionBars: boolean;
  useSolidElementSeals: boolean;
  useFloatingTabBar: boolean;
  useClassifiedStamps: boolean;
  useBracketVitals: boolean;
  usePentagramAttributes: boolean;
}

export interface VisualStyleTokens {
  id: VisualStyleId;
  definition: VisualStyleDefinition;
  radii: VisualStyleRadii;
  surfaces: VisualStyleSurfaces;
  gradient: VisualStyleGradient;
  fonts: VisualStyleFontSet;
  flags: VisualStyleFlags;
}

export const VISUAL_STYLE_DEFINITIONS: Record<VisualStyleId, VisualStyleDefinition> = {
  dossie: {
    id: 'dossie',
    name: 'Dossiê & Livro Base',
    shortName: 'Dossiê & Livro',
    subtitle: 'Editorial fiel aos livros oficiais',
    badge: 'Livro Base',
    description:
      'Faixas pretas rasgadas, selos retos sólidos, colchetes [ ] nos vitais, pentagrama de atributos e papel envelhecido no modo claro.',
    icon: 'book-outline',
    previewSwatches: ['#0B0B0C', '#141312', '#8F161D', '#EAE4D7'],
  },
  cris_glass: {
    id: 'cris_glass',
    name: 'Tático C.R.I.S.',
    shortName: 'Tático C.R.I.S.',
    subtitle: 'Terminal translúcido + vidro fumê',
    badge: 'Vidro Fumê',
    description:
      'Inspirado no sistema C.R.I.S.: cards em vidro fumê, cantos suaves, pills arredondadas e barra inferior flutuante em cápsula.',
    icon: 'scan-outline',
    previewSwatches: ['#07080C', '#14161D', '#38BDF8', '#E6ECF2'],
  },
  arquivos_secretos: {
    id: 'arquivos_secretos',
    name: 'Arquivos Secretos',
    shortName: 'Arq. Secretos',
    subtitle: 'Noir investigativo & papel kraft',
    badge: 'Noir & Kraft',
    description:
      'Cantos vivos 0px, fundo noir de alto contraste, carimbos confidenciais, tags entre colchetes [ ] e blocos em papel kraft.',
    icon: 'folder-open-outline',
    previewSwatches: ['#050506', '#111011', '#9B111E', '#D8C6A8'],
  },
  grimorio_oculto: {
    id: 'grimorio_oculto',
    name: 'Grimório Ocultista',
    shortName: 'Grimório',
    subtitle: 'Moldura ritualística & fonte Girassol',
    badge: 'Ritualístico',
    description:
      'Inspirado na contracapa do Livro Base: molduras marcadas, títulos em Girassol, corpo serifado, aura intensa e pentagrama ativo.',
    icon: 'sparkles-outline',
    previewSwatches: ['#09060E', '#140F1C', '#C9A24B', '#EFE5D5'],
  },
  foco_tatico: {
    id: 'foco_tatico',
    name: 'Foco & Mestre',
    shortName: 'Foco Tático',
    subtitle: 'Compacto & zero distração em combate',
    badge: 'Compacto',
    description:
      'Pensado para mestres e mesas rápidas: cards enxutos, atributos em grade direta, números em monospace e gradiente discreto.',
    icon: 'grid-outline',
    previewSwatches: ['#0A0C0E', '#14171A', '#10B981', '#E8ECEE'],
  },
  neo_brutal: {
    id: 'neo_brutal',
    name: 'Neo-Brutalismo',
    shortName: 'Neo-Brutal',
    subtitle: 'Bordas grossas & sombra sólida',
    badge: 'Editorial',
    description:
      'Inspirado em Persona 5 e pôsteres suíços: bordas de 2.5px, sombra deslocada sem desfoque e tipografia marcante.',
    icon: 'square-outline',
    previewSwatches: ['#090A0F', '#181A24', '#DC2626', '#F8FAFC'],
  },
  crt_terminal: {
    id: 'crt_terminal',
    name: 'Terminal CRT',
    shortName: 'CRT Retro',
    subtitle: 'Cyberdeck monoespaçado & scanlines',
    badge: 'Cyberdeck',
    description:
      'Estética Alien: Isolation / Pip-Boy: 100% monoespaçado, bordas tracejadas, prefixos [ SYS // ] e scanlines sutis.',
    icon: 'terminal-outline',
    previewSwatches: ['#030806', '#09120F', '#10B981', '#EBFDF5'],
  },
  suico_industrial: {
    id: 'suico_industrial',
    name: 'Industrial Suíço',
    shortName: 'Suíço Ind.',
    subtitle: 'Minimalismo tipo Nothing OS',
    badge: 'Instrumento',
    description:
      'Design industrial limpo inspirado em Teenage Engineering: divisores finos, muito respiro e acento cirúrgico.',
    icon: 'ellipse-outline',
    previewSwatches: ['#090A0D', '#13151A', '#E11D48', '#F4F4F5'],
  },
  hud_tatico: {
    id: 'hud_tatico',
    name: 'HUD Tático',
    shortName: 'HUD Militar',
    subtitle: 'Telemetria militar & cantos retos',
    badge: 'Sci-Fi HUD',
    description:
      'Inspirado em Metal Gear Solid e Death Stranding: cantoneiras marcadas, labels SEC // e tipografia condensada.',
    icon: 'locate-outline',
    previewSwatches: ['#05080C', '#0F151C', '#0EA5E9', '#E2E8F0'],
  },
  caderno_campo: {
    id: 'caderno_campo',
    name: 'Caderno de Campo',
    shortName: 'Caderno',
    subtitle: 'Papelaria milimetrada & pautas',
    badge: 'Moleskine',
    description:
      'Grade milimetrada sutil no fundo, fichas de papel destacadas, serif editorial e estilo diário analógico.',
    icon: 'journal-outline',
    previewSwatches: ['#100E0A', '#1B1711', '#D97706', '#EFE7D1'],
  },
  art_deco: {
    id: 'art_deco',
    name: 'Art Déco Anos 20',
    shortName: 'Art Déco',
    subtitle: 'Simetria dourada & mistério clássico',
    badge: 'Anos 20',
    description:
      'Inspirado em BioShock e Call of Cthulhu: filetes duplos simétricos, títulos em Cinzel e elegância sombria.',
    icon: 'diamond-outline',
    previewSwatches: ['#09060E', '#140F1C', '#C9A24B', '#F5EEDB'],
  },
  e_ink: {
    id: 'e_ink',
    name: 'E-Ink Leitura',
    shortName: 'E-Ink Puro',
    subtitle: 'OLED absoluto & contraste extremo',
    badge: 'Acessível',
    description:
      'Inspirado em Kindle e reMarkable: preto absoluto no escuro, papel fosco no claro e bordas nítidas de 1.5px.',
    icon: 'contrast-outline',
    previewSwatches: ['#000000', '#0B0B0C', '#FFFFFF', '#FAF9F5'],
  },
  soft_craft: {
    id: 'soft_craft',
    name: 'Soft Craft',
    shortName: 'Soft Craft',
    subtitle: 'Camadas foscas & luz superior sutil',
    badge: 'Premium',
    description:
      'Inspirado em Linear e Craft Docs: cantos macios, borda iluminada sutil e barra flutuante sem peso de GPU.',
    icon: 'layers',
    previewSwatches: ['#07080C', '#141720', '#6366F1', '#EEF2F7'],
  },
  classico: {
    id: 'classico',
    name: 'Clássico',
    shortName: 'Clássico',
    subtitle: 'Visual original + fundo gradiente',
    badge: 'Original + Grad.',
    description:
      'Mantém integralmente as cores, fontes do sistema e cantos arredondados originais do app, agora com o fundo em gradiente atmosférico.',
    icon: 'layers-outline',
    previewSwatches: ['#090A0F', '#12151E', '#DC2626', '#F1F5F9'],
  },
};

export function getAvailableVisualStyles(): VisualStyleDefinition[] {
  return VISUAL_STYLE_ORDER.map((id) => VISUAL_STYLE_DEFINITIONS[id]);
}

export function normalizeVisualStyleId(raw?: string | null): VisualStyleId {
  if (!raw || typeof raw !== 'string') return DEFAULT_VISUAL_STYLE_ID;
  const trimmed = raw.trim().toLowerCase();
  if (trimmed === 'dossie' || trimmed === 'livro' || trimmed === 'livro_base' || trimmed === 'editorial') {
    return 'dossie';
  }
  if (trimmed === 'cris_glass' || trimmed === 'cris' || trimmed === 'glass' || trimmed === 'vidro') {
    return 'cris_glass';
  }
  if (trimmed === 'arquivos_secretos' || trimmed === 'arquivos' || trimmed === 'noir' || trimmed === 'secretos') {
    return 'arquivos_secretos';
  }
  if (trimmed === 'grimorio_oculto' || trimmed === 'grimorio' || trimmed === 'ritualistico' || trimmed === 'oculto') {
    return 'grimorio_oculto';
  }
  if (trimmed === 'foco_tatico' || trimmed === 'foco' || trimmed === 'compacto' || trimmed === 'mestre') {
    return 'foco_tatico';
  }
  if (trimmed === 'neo_brutal' || trimmed === 'neobrutal' || trimmed === 'brutal') {
    return 'neo_brutal';
  }
  if (trimmed === 'crt_terminal' || trimmed === 'crt' || trimmed === 'cyberdeck') {
    return 'crt_terminal';
  }
  if (trimmed === 'suico_industrial' || trimmed === 'suico' || trimmed === 'industrial' || trimmed === 'nothing') {
    return 'suico_industrial';
  }
  if (trimmed === 'hud_tatico' || trimmed === 'hud' || trimmed === 'militar') {
    return 'hud_tatico';
  }
  if (trimmed === 'caderno_campo' || trimmed === 'caderno' || trimmed === 'moleskine') {
    return 'caderno_campo';
  }
  if (trimmed === 'art_deco' || trimmed === 'artdeco' || trimmed === 'deco') {
    return 'art_deco';
  }
  if (trimmed === 'e_ink' || trimmed === 'eink' || trimmed === 'kindle') {
    return 'e_ink';
  }
  if (trimmed === 'soft_craft' || trimmed === 'soft' || trimmed === 'craft' || trimmed === 'linear') {
    return 'soft_craft';
  }
  if (trimmed === 'classico' || trimmed === 'classic' || trimmed === 'atual' || trimmed === 'original') {
    return 'classico';
  }
  return DEFAULT_VISUAL_STYLE_ID;
}

export function getContrastingTextColor(bgHex: string): '#09090B' | '#FFFFFF' {
  const clean = String(bgHex || '').replace('#', '').trim();
  if (clean.length !== 6) return '#FFFFFF';
  const toLinear = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return '#FFFFFF';
  const lum = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return lum > 0.42 ? '#09090B' : '#FFFFFF';
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(18, 18, 20, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return `rgba(18, 18, 20, ${alpha})`;
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Formata cor RGBA sem espaços internos para compatibilidade total entre
 * CSS Web, parser JS do React Native e parser C++ CSSBackgroundImage.h no Android/iOS.
 */
function hexToRgbaCss(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const a = Number(Math.max(0, Math.min(1, alpha)).toFixed(3));
  if (clean.length !== 6) return `rgba(18,18,20,${a})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return `rgba(18,18,20,${a})`;
  }
  return `rgba(${r},${g},${b},${a})`;
}

function resolveElementBaseKey(baseTheme: ThemeDefinition): BaseThemeId {
  if (baseTheme.baseId) return baseTheme.baseId;
  const id = String(baseTheme.id || '').toLowerCase();
  if (id.startsWith('sangue')) return 'sangue';
  if (id.startsWith('morte')) return 'morte';
  if (id.startsWith('conhecimento')) return 'conhecimento';
  if (id.startsWith('energia') || id === 'purple') return 'energia';
  if (id.startsWith('medo')) return 'medo';
  if (id.startsWith('sobrevivente') || id.startsWith('horror')) return 'sobrevivente';
  if (id.startsWith('cris') || id.startsWith('terminal')) return 'cris';
  if (id.startsWith('tenebris')) return 'tenebris';
  if (id.startsWith('santo')) return 'santo_berco';
  return 'padrao';
}

interface HexOverrides {
  background: string;
  surface: string;
  surfaceElevated: string;
  surfaceHighlight: string;
  border: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  primary: string;
  primarySoft: string;
  accent: string;
}

// Todas as variantes claras abaixo foram calibradas para manter contraste WCAG 2.1 AA >= 4.5:1
// contra background, surface e #FFFFFF (botões primários com texto branco).
const DOSSIE_DARK: Record<BaseThemeId, HexOverrides> = {
  padrao: {
    background: '#0B0B0C',
    surface: '#141312',
    surfaceElevated: '#1C1A18',
    surfaceHighlight: '#272320',
    border: '#322D28',
    text: '#F2ECE1',
    textSecondary: '#C8BEB0',
    textMuted: '#91877A',
    primary: '#C8232C',
    primarySoft: 'rgba(200, 35, 44, 0.18)',
    accent: '#D4A33A',
  },
  sangue: {
    background: '#110507',
    surface: '#1B090C',
    surfaceElevated: '#260D12',
    surfaceHighlight: '#351319',
    border: '#4E1C25',
    text: '#F8ECEE',
    textSecondary: '#E7B4BC',
    textMuted: '#AA7880',
    primary: '#E11D48',
    primarySoft: 'rgba(225, 29, 72, 0.22)',
    accent: '#FB7185',
  },
  morte: {
    background: '#09090A',
    surface: '#121213',
    surfaceElevated: '#1B1B1D',
    surfaceHighlight: '#262629',
    border: '#37373B',
    text: '#F1F0EC',
    textSecondary: '#B7B5AE',
    textMuted: '#86837C',
    primary: '#D4D4D8',
    primarySoft: 'rgba(212, 212, 216, 0.18)',
    accent: '#E4E4E7',
  },
  conhecimento: {
    background: '#0E0B05',
    surface: '#17130A',
    surfaceElevated: '#221C0F',
    surfaceHighlight: '#302715',
    border: '#46391F',
    text: '#F7F0DE',
    textSecondary: '#E8CC7D',
    textMuted: '#A89668',
    primary: '#EAB308',
    primarySoft: 'rgba(234, 179, 8, 0.20)',
    accent: '#FACC15',
  },
  energia: {
    background: '#100922',
    surface: '#1A1136',
    surfaceElevated: '#26194D',
    surfaceHighlight: '#352369',
    border: '#4E3591',
    text: '#F2EEFA',
    textSecondary: '#C8B8EC',
    textMuted: '#9280B5',
    primary: '#A855F7',
    primarySoft: 'rgba(168, 85, 247, 0.22)',
    accent: '#EC4899',
  },
  medo: {
    background: '#050A12',
    surface: '#0B1320',
    surfaceElevated: '#121D30',
    surfaceHighlight: '#1B2B45',
    border: '#273D61',
    text: '#EDF4FA',
    textSecondary: '#9FD0EE',
    textMuted: '#7896B3',
    primary: '#0EA5E9',
    primarySoft: 'rgba(14, 165, 233, 0.20)',
    accent: '#38BDF8',
  },
  sobrevivente: {
    background: '#0A0C0E',
    surface: '#121518',
    surfaceElevated: '#1A1F24',
    surfaceHighlight: '#242B32',
    border: '#333C45',
    text: '#ECEEF0',
    textSecondary: '#B6C0CA',
    textMuted: '#838F9C',
    primary: '#B83227',
    primarySoft: 'rgba(184, 50, 39, 0.20)',
    accent: '#94A3B8',
  },
  cris: {
    background: '#060B09',
    surface: '#0C1612',
    surfaceElevated: '#12221C',
    surfaceHighlight: '#1A3028',
    border: '#25473B',
    text: '#EAFBF4',
    textSecondary: '#90E0BE',
    textMuted: '#6AA189',
    primary: '#10B981',
    primarySoft: 'rgba(16, 185, 129, 0.20)',
    accent: '#34D399',
  },
  tenebris: {
    background: '#09060E',
    surface: '#120D1B',
    surfaceElevated: '#1C1429',
    surfaceHighlight: '#271D3A',
    border: '#3D2E59',
    text: '#F4F0FA',
    textSecondary: '#D6C399',
    textMuted: '#9889AD',
    primary: '#C9A24B',
    primarySoft: 'rgba(201, 162, 75, 0.20)',
    accent: '#A78BFA',
  },
  santo_berco: {
    background: '#0F0A06',
    surface: '#1A120C',
    surfaceElevated: '#261B12',
    surfaceHighlight: '#362619',
    border: '#4F3925',
    text: '#F6EDE1',
    textSecondary: '#DEC4A2',
    textMuted: '#AA9070',
    primary: '#D97706',
    primarySoft: 'rgba(217, 119, 6, 0.22)',
    accent: '#F59E0B',
  },
};

const DOSSIE_LIGHT: Record<BaseThemeId, HexOverrides> = {
  padrao: {
    background: '#EAE4D7',
    surface: '#F6F2E8',
    surfaceElevated: '#EEE8DA',
    surfaceHighlight: '#DFD7C5',
    border: '#B9AF9B',
    text: '#161412',
    textSecondary: '#38322A',
    textMuted: '#544B40',
    primary: '#8F161D',
    primarySoft: 'rgba(143, 22, 29, 0.11)',
    accent: '#7C4A03',
  },
  sangue: {
    background: '#F2E5E7',
    surface: '#FBF5F6',
    surfaceElevated: '#F4EAEB',
    surfaceHighlight: '#E9D6DA',
    border: '#C9A8AF',
    text: '#220B0F',
    textSecondary: '#52222B',
    textMuted: '#6D3A43',
    primary: '#9B111E',
    primarySoft: 'rgba(155, 17, 30, 0.12)',
    accent: '#7F1D1D',
  },
  morte: {
    background: '#E6E6E3',
    surface: '#F4F4F1',
    surfaceElevated: '#ECECE8',
    surfaceHighlight: '#DCDBD6',
    border: '#B4B3AC',
    text: '#141413',
    textSecondary: '#353532',
    textMuted: '#4F4E4A',
    primary: '#27272A',
    primarySoft: 'rgba(39, 39, 42, 0.12)',
    accent: '#3F3F46',
  },
  conhecimento: {
    background: '#EFE7D1',
    surface: '#FAF6EA',
    surfaceElevated: '#F2ECDA',
    surfaceHighlight: '#E5DBBC',
    border: '#C6B68B',
    text: '#1D1607',
    textSecondary: '#473612',
    textMuted: '#5E491B',
    primary: '#7C4A03',
    primarySoft: 'rgba(124, 74, 3, 0.12)',
    accent: '#92400E',
  },
  energia: {
    background: '#ECE6F4',
    surface: '#F7F4FB',
    surfaceElevated: '#EFEAF6',
    surfaceHighlight: '#E0D6EE',
    border: '#B9A9CF',
    text: '#1A102B',
    textSecondary: '#412867',
    textMuted: '#553B7D',
    primary: '#5B21B6',
    primarySoft: 'rgba(91, 33, 182, 0.12)',
    accent: '#7E22CE',
  },
  medo: {
    background: '#E3ECF2',
    surface: '#F3F8FB',
    surfaceElevated: '#E8F0F5',
    surfaceHighlight: '#D6E4ED',
    border: '#A7BFCF',
    text: '#0C1B2A',
    textSecondary: '#203F5C',
    textMuted: '#365675',
    primary: '#075985',
    primarySoft: 'rgba(7, 89, 133, 0.12)',
    accent: '#0E7490',
  },
  sobrevivente: {
    background: '#E5E8EA',
    surface: '#F4F6F7',
    surfaceElevated: '#EAEEEF',
    surfaceHighlight: '#D6DCE0',
    border: '#AEB9C1',
    text: '#13171B',
    textSecondary: '#343F48',
    textMuted: '#4B5763',
    primary: '#8E241C',
    primarySoft: 'rgba(142, 36, 28, 0.12)',
    accent: '#475569',
  },
  cris: {
    background: '#E4EFE9',
    surface: '#F3F9F6',
    surfaceElevated: '#E9F3EE',
    surfaceHighlight: '#D4E6DC',
    border: '#A4C7B5',
    text: '#091B14',
    textSecondary: '#1C4232',
    textMuted: '#2E5947',
    primary: '#047857',
    primarySoft: 'rgba(4, 120, 87, 0.12)',
    accent: '#065F46',
  },
  tenebris: {
    background: '#EAE5F0',
    surface: '#F7F4FA',
    surfaceElevated: '#EFEBF5',
    surfaceHighlight: '#DFD7EA',
    border: '#B9ABC9',
    text: '#181124',
    textSecondary: '#3E2E57',
    textMuted: '#53416F',
    primary: '#6D4C0A',
    primarySoft: 'rgba(109, 76, 10, 0.12)',
    accent: '#5B21B6',
  },
  santo_berco: {
    background: '#EDE2D0',
    surface: '#F8F2E6',
    surfaceElevated: '#F1E8D8',
    surfaceHighlight: '#E2D2B8',
    border: '#C1AB8A',
    text: '#1F150B',
    textSecondary: '#4A331C',
    textMuted: '#5E442A',
    primary: '#854D0E',
    primarySoft: 'rgba(133, 77, 14, 0.12)',
    accent: '#92400E',
  },
};

const CRIS_DARK: Record<BaseThemeId, HexOverrides> = {
  padrao: {
    background: '#07080C',
    surface: '#12151D',
    surfaceElevated: '#1A1F2B',
    surfaceHighlight: '#242B3A',
    border: '#2D3548',
    text: '#F2F5F9',
    textSecondary: '#BCC6D6',
    textMuted: '#8894A8',
    primary: '#E0242E',
    primarySoft: 'rgba(224, 36, 46, 0.18)',
    accent: '#38BDF8',
  },
  sangue: {
    background: '#0D0407',
    surface: '#19080E',
    surfaceElevated: '#250D15',
    surfaceHighlight: '#33131E',
    border: '#4D1F2E',
    text: '#FDF2F4',
    textSecondary: '#F4B6C2',
    textMuted: '#AE7D87',
    primary: '#F43F5E',
    primarySoft: 'rgba(244, 63, 94, 0.22)',
    accent: '#FB7185',
  },
  morte: {
    background: '#070709',
    surface: '#111216',
    surfaceElevated: '#1A1B21',
    surfaceHighlight: '#252730',
    border: '#353845',
    text: '#F4F4F6',
    textSecondary: '#B2B5C0',
    textMuted: '#808491',
    primary: '#D4D4D8',
    primarySoft: 'rgba(212, 212, 216, 0.18)',
    accent: '#E4E4E7',
  },
  conhecimento: {
    background: '#0B0904',
    surface: '#151109',
    surfaceElevated: '#201A0E',
    surfaceHighlight: '#2D2514',
    border: '#45381E',
    text: '#FCF8EC',
    textSecondary: '#EDD07F',
    textMuted: '#A89668',
    primary: '#F59E0B',
    primarySoft: 'rgba(245, 158, 11, 0.22)',
    accent: '#FBBF24',
  },
  energia: {
    background: '#0F0824',
    surface: '#19103B',
    surfaceElevated: '#251854',
    surfaceHighlight: '#352375',
    border: '#5239A3',
    text: '#F5F2FF',
    textSecondary: '#C8BAFA',
    textMuted: '#9282BA',
    primary: '#A855F7',
    primarySoft: 'rgba(168, 85, 247, 0.22)',
    accent: '#22D3EE',
  },
  medo: {
    background: '#040812',
    surface: '#0A1224',
    surfaceElevated: '#111D36',
    surfaceHighlight: '#1A2C4F',
    border: '#284273',
    text: '#EFF8FF',
    textSecondary: '#98D4FA',
    textMuted: '#7297BA',
    primary: '#0EA5E9',
    primarySoft: 'rgba(14, 165, 233, 0.22)',
    accent: '#38BDF8',
  },
  sobrevivente: {
    background: '#080A0D',
    surface: '#111519',
    surfaceElevated: '#1A2026',
    surfaceHighlight: '#242C34',
    border: '#34404C',
    text: '#EEF1F4',
    textSecondary: '#B2BEC9',
    textMuted: '#808E9B',
    primary: '#C93A2E',
    primarySoft: 'rgba(201, 58, 46, 0.20)',
    accent: '#94A3B8',
  },
  cris: {
    background: '#040A08',
    surface: '#0A1511',
    surfaceElevated: '#10211B',
    surfaceHighlight: '#172F27',
    border: '#244A3D',
    text: '#EBFDF5',
    textSecondary: '#8CE2BE',
    textMuted: '#639E86',
    primary: '#10B981',
    primarySoft: 'rgba(16, 185, 129, 0.22)',
    accent: '#34D399',
  },
  tenebris: {
    background: '#08050D',
    surface: '#120C1C',
    surfaceElevated: '#1B132A',
    surfaceHighlight: '#261B3B',
    border: '#3B2C59',
    text: '#F5F1FA',
    textSecondary: '#D6C296',
    textMuted: '#9687AD',
    primary: '#D4AC50',
    primarySoft: 'rgba(212, 172, 80, 0.20)',
    accent: '#A78BFA',
  },
  santo_berco: {
    background: '#0D0905',
    surface: '#18110B',
    surfaceElevated: '#241911',
    surfaceHighlight: '#332418',
    border: '#4A3623',
    text: '#F8F0E5',
    textSecondary: '#E0C6A4',
    textMuted: '#A88E6E',
    primary: '#F59E0B',
    primarySoft: 'rgba(245, 158, 11, 0.22)',
    accent: '#FBBF24',
  },
};

const CRIS_LIGHT: Record<BaseThemeId, HexOverrides> = {
  padrao: {
    background: '#E6ECF2',
    surface: '#F9FBFD',
    surfaceElevated: '#EEF3F7',
    surfaceHighlight: '#DCE5ED',
    border: '#BAC8D6',
    text: '#0E1726',
    textSecondary: '#2F4056',
    textMuted: '#4A5B70',
    primary: '#B91C1C',
    primarySoft: 'rgba(185, 28, 28, 0.11)',
    accent: '#0369A1',
  },
  sangue: {
    background: '#F4E8EC',
    surface: '#FCF8F9',
    surfaceElevated: '#F5ECEF',
    surfaceHighlight: '#EBD9DF',
    border: '#CCAAB5',
    text: '#240A12',
    textSecondary: '#582233',
    textMuted: '#6E394A',
    primary: '#9F1239',
    primarySoft: 'rgba(159, 18, 57, 0.12)',
    accent: '#BE123C',
  },
  morte: {
    background: '#E7E9EE',
    surface: '#F8F9FB',
    surfaceElevated: '#EEF0F4',
    surfaceHighlight: '#DDE0E7',
    border: '#B8BDC9',
    text: '#14171F',
    textSecondary: '#363B48',
    textMuted: '#4E5463',
    primary: '#27272A',
    primarySoft: 'rgba(39, 39, 42, 0.12)',
    accent: '#3F3F46',
  },
  conhecimento: {
    background: '#F2ECDD',
    surface: '#FCF9F1',
    surfaceElevated: '#F4EFE1',
    surfaceHighlight: '#E7DEC6',
    border: '#C9BC96',
    text: '#1F1808',
    textSecondary: '#4B3A15',
    textMuted: '#604B1D',
    primary: '#854D0E',
    primarySoft: 'rgba(133, 77, 14, 0.12)',
    accent: '#A16207',
  },
  energia: {
    background: '#ECE8F7',
    surface: '#F9F7FD',
    surfaceElevated: '#F0ECF9',
    surfaceHighlight: '#E2D9F2',
    border: '#BCB0D8',
    text: '#191030',
    textSecondary: '#3F2A6B',
    textMuted: '#533D80',
    primary: '#6D28D9',
    primarySoft: 'rgba(109, 40, 217, 0.12)',
    accent: '#0E7490',
  },
  medo: {
    background: '#E2EEF7',
    surface: '#F5FAFD',
    surfaceElevated: '#E8F2F9',
    surfaceHighlight: '#D6E6F2',
    border: '#A8C4DA',
    text: '#091A2B',
    textSecondary: '#1C3F5E',
    textMuted: '#33587A',
    primary: '#0369A1',
    primarySoft: 'rgba(3, 105, 161, 0.12)',
    accent: '#0E7490',
  },
  sobrevivente: {
    background: '#E7ECEF',
    surface: '#F7F9FA',
    surfaceElevated: '#EDF1F4',
    surfaceHighlight: '#DAE1E6',
    border: '#B3BFC8',
    text: '#11161B',
    textSecondary: '#323E48',
    textMuted: '#4A5763',
    primary: '#8E241C',
    primarySoft: 'rgba(142, 36, 28, 0.12)',
    accent: '#475569',
  },
  cris: {
    background: '#E5F2EB',
    surface: '#F6FBF8',
    surfaceElevated: '#EBF6F0',
    surfaceHighlight: '#D4EADF',
    border: '#A5CBB8',
    text: '#081C15',
    textSecondary: '#1B4332',
    textMuted: '#2D5A47',
    primary: '#047857',
    primarySoft: 'rgba(4, 120, 87, 0.12)',
    accent: '#065F46',
  },
  tenebris: {
    background: '#ECE8F3',
    surface: '#F9F7FC',
    surfaceElevated: '#F1EDF7',
    surfaceHighlight: '#E2D9ED',
    border: '#BEB0D1',
    text: '#160F24',
    textSecondary: '#3B2B57',
    textMuted: '#513F6E',
    primary: '#6D4C0A',
    primarySoft: 'rgba(109, 76, 10, 0.12)',
    accent: '#5B21B6',
  },
  santo_berco: {
    background: '#EFE5D6',
    surface: '#FBF6EC',
    surfaceElevated: '#F4ECDE',
    surfaceHighlight: '#E6D7C0',
    border: '#C6B090',
    text: '#1E140A',
    textSecondary: '#49321B',
    textMuted: '#5E442A',
    primary: '#854D0E',
    primarySoft: 'rgba(133, 77, 14, 0.12)',
    accent: '#92400E',
  },
};

const ARQUIVOS_DARK: Record<BaseThemeId, HexOverrides> = {
  padrao: {
    background: '#050506',
    surface: '#111011',
    surfaceElevated: '#1A1718',
    surfaceHighlight: '#262122',
    border: '#3A2A2C',
    text: '#F4EDE0',
    textSecondary: '#C8BCAE',
    textMuted: '#948678',
    primary: '#C81E2B',
    primarySoft: 'rgba(200, 30, 43, 0.22)',
    accent: '#D8C6A8',
  },
  sangue: {
    background: '#080203',
    surface: '#140608',
    surfaceElevated: '#200A0D',
    surfaceHighlight: '#2E0F14',
    border: '#4F1B23',
    text: '#F8ECEC',
    textSecondary: '#E3B0B6',
    textMuted: '#AB787F',
    primary: '#DC2626',
    primarySoft: 'rgba(220, 38, 38, 0.24)',
    accent: '#D8C6A8',
  },
  morte: {
    background: '#050506',
    surface: '#0E0E10',
    surfaceElevated: '#17171A',
    surfaceHighlight: '#232327',
    border: '#393940',
    text: '#F2F0EC',
    textSecondary: '#B8B5AE',
    textMuted: '#88857D',
    primary: '#D4D4D8',
    primarySoft: 'rgba(212, 212, 216, 0.20)',
    accent: '#D8C6A8',
  },
  conhecimento: {
    background: '#070502',
    surface: '#120E06',
    surfaceElevated: '#1C160A',
    surfaceHighlight: '#28200F',
    border: '#47391E',
    text: '#F7F0DE',
    textSecondary: '#E5CB82',
    textMuted: '#A79568',
    primary: '#EAB308',
    primarySoft: 'rgba(234, 179, 8, 0.22)',
    accent: '#D8C6A8',
  },
  energia: {
    background: '#0C061C',
    surface: '#160D30',
    surfaceElevated: '#221547',
    surfaceHighlight: '#301E63',
    border: '#4B328E',
    text: '#F3EEFA',
    textSecondary: '#C8B5EA',
    textMuted: '#927FB3',
    primary: '#A855F7',
    primarySoft: 'rgba(168, 85, 247, 0.24)',
    accent: '#D8C6A8',
  },
  medo: {
    background: '#02060D',
    surface: '#08101E',
    surfaceElevated: '#0F1A2F',
    surfaceHighlight: '#172745',
    border: '#263F6E',
    text: '#EDF5FC',
    textSecondary: '#9FD0EE',
    textMuted: '#7896B5',
    primary: '#0EA5E9',
    primarySoft: 'rgba(14, 165, 233, 0.22)',
    accent: '#D8C6A8',
  },
  sobrevivente: {
    background: '#050607',
    surface: '#0F1113',
    surfaceElevated: '#171A1E',
    surfaceHighlight: '#21262B',
    border: '#353C42',
    text: '#ECEEF0',
    textSecondary: '#B2BBC4',
    textMuted: '#828C96',
    primary: '#B83227',
    primarySoft: 'rgba(184, 50, 39, 0.22)',
    accent: '#D8C6A8',
  },
  cris: {
    background: '#030806',
    surface: '#09120F',
    surfaceElevated: '#0F1D18',
    surfaceHighlight: '#162922',
    border: '#244237',
    text: '#EBFDF5',
    textSecondary: '#8CE2BE',
    textMuted: '#639E86',
    primary: '#10B981',
    primarySoft: 'rgba(16, 185, 129, 0.22)',
    accent: '#D8C6A8',
  },
  tenebris: {
    background: '#060309',
    surface: '#0F0A17',
    surfaceElevated: '#181024',
    surfaceHighlight: '#221833',
    border: '#3A2B52',
    text: '#F4F0FA',
    textSecondary: '#D4C29A',
    textMuted: '#9283A8',
    primary: '#C9A24B',
    primarySoft: 'rgba(201, 162, 75, 0.22)',
    accent: '#D8C6A8',
  },
  santo_berco: {
    background: '#0A0604',
    surface: '#140E09',
    surfaceElevated: '#1E150E',
    surfaceHighlight: '#2B1E14',
    border: '#473321',
    text: '#F7EFE4',
    textSecondary: '#DEC4A2',
    textMuted: '#A88E6E',
    primary: '#D97706',
    primarySoft: 'rgba(217, 119, 6, 0.24)',
    accent: '#D8C6A8',
  },
};

const ARQUIVOS_LIGHT: Record<BaseThemeId, HexOverrides> = {
  padrao: {
    background: '#E2D7C1',
    surface: '#EFE6D5',
    surfaceElevated: '#E6DCC8',
    surfaceHighlight: '#D6C8AE',
    border: '#9C8A6D',
    text: '#171411',
    textSecondary: '#393127',
    textMuted: '#534738',
    primary: '#8F161D',
    primarySoft: 'rgba(143, 22, 29, 0.13)',
    accent: '#57422A',
  },
  sangue: {
    background: '#EBD9D6',
    surface: '#F6EBE8',
    surfaceElevated: '#EDDFDC',
    surfaceHighlight: '#DFC9C4',
    border: '#AC8C86',
    text: '#210C0B',
    textSecondary: '#4E2421',
    textMuted: '#653734',
    primary: '#991B1B',
    primarySoft: 'rgba(153, 27, 27, 0.13)',
    accent: '#6B2121',
  },
  morte: {
    background: '#DEDBD4',
    surface: '#ECEAE3',
    surfaceElevated: '#E3E0D8',
    surfaceHighlight: '#D3CFC5',
    border: '#9A968B',
    text: '#151412',
    textSecondary: '#36342F',
    textMuted: '#4E4B44',
    primary: '#27272A',
    primarySoft: 'rgba(39, 39, 42, 0.13)',
    accent: '#3F3F46',
  },
  conhecimento: {
    background: '#E7DBC0',
    surface: '#F4ECDA',
    surfaceElevated: '#EBE2CD',
    surfaceHighlight: '#DCD0B2',
    border: '#A8976F',
    text: '#1C1507',
    textSecondary: '#443413',
    textMuted: '#59451C',
    primary: '#78350F',
    primarySoft: 'rgba(120, 53, 15, 0.13)',
    accent: '#92400E',
  },
  energia: {
    background: '#E5DCEB',
    surface: '#F2ECF6',
    surfaceElevated: '#EAE2EF',
    surfaceHighlight: '#D8CCE1',
    border: '#A391B0',
    text: '#180E22',
    textSecondary: '#3D2752',
    textMuted: '#52396A',
    primary: '#581C87',
    primarySoft: 'rgba(88, 28, 135, 0.13)',
    accent: '#6B21A8',
  },
  medo: {
    background: '#D9E2E8',
    surface: '#EBF1F5',
    surfaceElevated: '#E1E9EE',
    surfaceHighlight: '#CEDAE2',
    border: '#8EA2B0',
    text: '#0C1824',
    textSecondary: '#223A52',
    textMuted: '#37506A',
    primary: '#0C4A6E',
    primarySoft: 'rgba(12, 74, 110, 0.13)',
    accent: '#075985',
  },
  sobrevivente: {
    background: '#DCDFD9',
    surface: '#EBEDE8',
    surfaceElevated: '#E2E5DF',
    surfaceHighlight: '#CFD4CC',
    border: '#939B90',
    text: '#141714',
    textSecondary: '#353C35',
    textMuted: '#4B544B',
    primary: '#8E241C',
    primarySoft: 'rgba(142, 36, 28, 0.13)',
    accent: '#475569',
  },
  cris: {
    background: '#D7E5DD',
    surface: '#E9F2ED',
    surfaceElevated: '#DFECE5',
    surfaceHighlight: '#CBE0D4',
    border: '#8EAFA0',
    text: '#091A13',
    textSecondary: '#1C3F30',
    textMuted: '#2F5746',
    primary: '#065F46',
    primarySoft: 'rgba(6, 95, 70, 0.13)',
    accent: '#064E3B',
  },
  tenebris: {
    background: '#E0DAE8',
    surface: '#EFEBF4',
    surfaceElevated: '#E6E0EE',
    surfaceHighlight: '#D5CCE1',
    border: '#9D8FB0',
    text: '#160F22',
    textSecondary: '#3C2D52',
    textMuted: '#514169',
    primary: '#6D4C0A',
    primarySoft: 'rgba(109, 76, 10, 0.13)',
    accent: '#5B21B6',
  },
  santo_berco: {
    background: '#E6D9C3',
    surface: '#F4ECDD',
    surfaceElevated: '#ECE2CF',
    surfaceHighlight: '#DCCBB0',
    border: '#A89474',
    text: '#1E140A',
    textSecondary: '#47311B',
    textMuted: '#5C4228',
    primary: '#854D0E',
    primarySoft: 'rgba(133, 77, 14, 0.13)',
    accent: '#92400E',
  },
};

/**
 * Aplica a paleta de superfície correspondente ao estilo visual escolhido,
 * preservando sempre cores hex `#RRGGBB` nos tokens base e contraste WCAG AA.
 */
export function resolveStyledThemeColors(
  baseTheme: ThemeDefinition,
  styleId: VisualStyleId
): ThemeColors {
  if (
    styleId === 'classico' ||
    styleId === 'foco_tatico' ||
    styleId === 'neo_brutal' ||
    styleId === 'suico_industrial'
  ) {
    return baseTheme.colors;
  }

  const isDark = baseTheme.isDark;

  if (styleId === 'e_ink') {
    return {
      ...baseTheme.colors,
      background: isDark ? '#000000' : '#FAF9F5',
      surface: isDark ? '#0B0B0C' : '#FFFFFF',
      surfaceElevated: isDark ? '#141416' : '#F0EFE9',
      surfaceHighlight: isDark ? '#1F1F22' : '#E3E1D9',
      border: isDark ? '#3A3A3E' : '#2A2A2A',
      text: isDark ? '#FFFFFF' : '#0A0A0A',
      textSecondary: isDark ? '#D4D4D8' : '#262626',
      textMuted: isDark ? '#A1A1AA' : '#4A4A4A',
      elements: {
        ...baseTheme.colors.elements,
      },
    };
  }

  const baseKey = resolveElementBaseKey(baseTheme);

  const map =
    styleId === 'dossie' ||
    styleId === 'grimorio_oculto' ||
    styleId === 'caderno_campo' ||
    styleId === 'art_deco'
      ? isDark
        ? DOSSIE_DARK
        : DOSSIE_LIGHT
      : styleId === 'cris_glass' || styleId === 'soft_craft'
      ? isDark
        ? CRIS_DARK
        : CRIS_LIGHT
      : isDark
      ? ARQUIVOS_DARK
      : CRIS_LIGHT;

  const ov = map[baseKey] || map.padrao;

  return {
    ...baseTheme.colors,
    ...ov,
    elements: {
      ...baseTheme.colors.elements,
    },
  };
}

function buildAtmosphericGradient(
  baseKey: BaseThemeId,
  styledColors: ThemeColors,
  styleId: VisualStyleId,
  isDark: boolean
): VisualStyleGradient {
  const glowHexByElement: Record<BaseThemeId, string> = {
    padrao: isDark ? '#C8232C' : '#8F161D',
    sangue: isDark ? '#E11D48' : '#9B111E',
    morte: isDark ? '#A1A1AA' : '#3F3F46',
    conhecimento: isDark ? '#EAB308' : '#A16207',
    energia: isDark ? '#A855F7' : '#6B21A8',
    medo: isDark ? '#38BDF8' : '#0369A1',
    sobrevivente: isDark ? '#B83227' : '#8E241C',
    cris: isDark ? '#10B981' : '#047857',
    tenebris: isDark ? '#C9A24B' : '#6D4C0A',
    santo_berco: isDark ? '#D97706' : '#854D0E',
  };

  const secondaryHexByElement: Record<BaseThemeId, string> = {
    padrao: isDark ? '#38BDF8' : '#786244',
    sangue: isDark ? '#FB7185' : '#7F1D1D',
    morte: isDark ? '#71717A' : '#52525B',
    conhecimento: isDark ? '#D97706' : '#7C4A03',
    energia: isDark ? '#7C3AED' : '#4C1D95',
    medo: isDark ? '#0284C7' : '#0E7490',
    sobrevivente: isDark ? '#64748B' : '#475569',
    cris: isDark ? '#34D399' : '#065F46',
    tenebris: isDark ? '#7C3AED' : '#5B21B6',
    santo_berco: isDark ? '#B45309' : '#92400E',
  };

  const topOrbColor = glowHexByElement[baseKey];
  const bottomOrbColor = secondaryHexByElement[baseKey];
  const baseStart = styledColors.surfaceElevated;
  const baseEnd = styledColors.background;

  const topOrbAlign: 'left' | 'right' =
    styleId === 'arquivos_secretos' || styleId === 'grimorio_oculto' ? 'right' : 'left';
  const topOrbOpacity =
    styleId === 'cris_glass' || styleId === 'grimorio_oculto'
      ? isDark
        ? 0.36
        : 0.14
      : styleId === 'arquivos_secretos'
      ? isDark
        ? 0.30
        : 0.13
      : styleId === 'foco_tatico'
      ? isDark
        ? 0.18
        : 0.07
      : styleId === 'dossie'
      ? isDark
        ? 0.28
        : 0.12
      : isDark
      ? 0.30
      : 0.12;

  const bottomOrbOpacity =
    styleId === 'cris_glass' || styleId === 'grimorio_oculto'
      ? isDark
        ? 0.22
        : 0.10
      : styleId === 'foco_tatico'
      ? isDark
        ? 0.10
        : 0.04
      : isDark
      ? 0.18
      : 0.08;

  const topPos = topOrbAlign === 'right' ? '86% 10%' : '14% 8%';
  const botPos = topOrbAlign === 'right' ? '12% 88%' : '88% 84%';

  const topMidOpacity = Number((topOrbOpacity * 0.42).toFixed(3));
  const botMidOpacity = Number((bottomOrbOpacity * 0.42).toFixed(3));

  const webCssBackground = [
    `radial-gradient(circle at ${topPos}, ${hexToRgbaCss(topOrbColor, topOrbOpacity)} 0%, ${hexToRgbaCss(topOrbColor, topMidOpacity)} 30%, ${hexToRgbaCss(topOrbColor, 0)} 60%)`,
    `radial-gradient(circle at ${botPos}, ${hexToRgbaCss(bottomOrbColor, bottomOrbOpacity)} 0%, ${hexToRgbaCss(bottomOrbColor, botMidOpacity)} 32%, ${hexToRgbaCss(bottomOrbColor, 0)} 62%)`,
    `linear-gradient(180deg, ${baseStart} 0%, ${baseEnd} 100%)`,
  ].join(', ');

  const bgPattern: 'none' | 'grain' | 'scanlines' | 'grid' =
    styleId === 'crt_terminal'
      ? 'scanlines'
      : styleId === 'caderno_campo'
      ? 'grid'
      : styleId === 'dossie' ||
        styleId === 'arquivos_secretos' ||
        styleId === 'grimorio_oculto' ||
        styleId === 'art_deco'
      ? 'grain'
      : 'none';

  return {
    baseStart,
    baseEnd,
    topOrbColor,
    topOrbOpacity,
    topOrbAlign,
    bottomOrbColor,
    bottomOrbOpacity,
    webCssBackground,
    showPaperGrain: bgPattern === 'grain',
    bgPattern,
  };
}

export function resolveVisualStyleTokens(
  baseTheme: ThemeDefinition,
  styledColors: ThemeColors,
  styleId: VisualStyleId,
  fontsLoaded: boolean
): VisualStyleTokens {
  const isDark = baseTheme.isDark;
  const baseKey = resolveElementBaseKey(baseTheme);
  const definition = VISUAL_STYLE_DEFINITIONS[styleId] || VISUAL_STYLE_DEFINITIONS.dossie;
  const fonts = resolveVisualStyleFonts(styleId, fontsLoaded);
  const gradient = buildAtmosphericGradient(baseKey, styledColors, styleId, isDark);
  const onPrimary = getContrastingTextColor(styledColors.primary);

  if (styleId === 'dossie') {
    return {
      id: styleId,
      definition,
      fonts,
      gradient,
      radii: {
        card: 3,
        cardCompact: 2,
        button: 3,
        badge: 0,
        input: 3,
        chip: 2,
        modal: 6,
        tabBar: 0,
      },
      surfaces: {
        onPrimary,
        cardBg: hexToRgba(styledColors.surface, isDark ? 0.88 : 0.90),
        cardElevatedBg: hexToRgba(styledColors.surfaceElevated, isDark ? 0.92 : 0.94),
        headerBg: hexToRgba(styledColors.background, isDark ? 0.94 : 0.94),
        tabBarBg: styledColors.surface,
        inkBarBg: isDark ? '#E8E1D3' : '#141210',
        inkBarText: isDark ? '#11100E' : '#F6F2E8',
        kraftBg: '#D8C6A8',
        kraftText: '#1F1812',
        kraftBorder: '#8A7455',
        borderStrong: isDark ? styledColors.border : '#2E2922',
      },
      flags: {
        useInkSectionBars: true,
        useSolidElementSeals: true,
        useFloatingTabBar: false,
        useClassifiedStamps: false,
        useBracketVitals: true,
        usePentagramAttributes: true,
      },
    };
  }

  if (styleId === 'cris_glass') {
    return {
      id: styleId,
      definition,
      fonts,
      gradient,
      radii: {
        card: 18,
        cardCompact: 14,
        button: 12,
        badge: 999,
        input: 16,
        chip: 999,
        modal: 24,
        tabBar: 24,
      },
      surfaces: {
        onPrimary,
        cardBg: hexToRgba(styledColors.surface, isDark ? 0.66 : 0.72),
        cardElevatedBg: hexToRgba(styledColors.surfaceElevated, isDark ? 0.68 : 0.76),
        headerBg: hexToRgba(styledColors.surface, isDark ? 0.72 : 0.76),
        tabBarBg: hexToRgba(styledColors.surface, isDark ? 0.78 : 0.84),
        inkBarBg: hexToRgba(styledColors.surfaceHighlight, isDark ? 0.72 : 0.82),
        inkBarText: styledColors.text,
        kraftBg: hexToRgba(styledColors.surfaceElevated, isDark ? 0.72 : 0.80),
        kraftText: styledColors.text,
        kraftBorder: styledColors.border,
        borderStrong: hexToRgba(isDark ? '#FFFFFF' : '#0F172A', isDark ? 0.24 : 0.20),
        webBackdropBlur: 'blur(18px) saturate(145%)',
      },
      flags: {
        useInkSectionBars: false,
        useSolidElementSeals: false,
        useFloatingTabBar: true,
        useClassifiedStamps: false,
        useBracketVitals: false,
        usePentagramAttributes: true,
      },
    };
  }

  if (styleId === 'arquivos_secretos') {
    return {
      id: styleId,
      definition,
      fonts,
      gradient,
      radii: {
        card: 0,
        cardCompact: 0,
        button: 0,
        badge: 0,
        input: 0,
        chip: 0,
        modal: 2,
        tabBar: 0,
      },
      surfaces: {
        onPrimary,
        cardBg: hexToRgba(styledColors.surface, isDark ? 0.88 : 0.90),
        cardElevatedBg: hexToRgba(styledColors.surfaceElevated, isDark ? 0.92 : 0.94),
        headerBg: isDark ? styledColors.surface : '#1A1714',
        tabBarBg: isDark ? styledColors.surface : '#1A1714',
        inkBarBg: isDark ? '#1A1715' : '#161413',
        inkBarText: '#F4EDE0',
        kraftBg: '#D8C6A8',
        kraftText: '#1F1812',
        kraftBorder: '#8A7455',
        borderStrong: styledColors.primary,
      },
      flags: {
        useInkSectionBars: true,
        useSolidElementSeals: true,
        useFloatingTabBar: false,
        useClassifiedStamps: true,
        useBracketVitals: false,
        usePentagramAttributes: true,
      },
    };
  }

  if (styleId === 'grimorio_oculto') {
    return {
      id: styleId,
      definition,
      fonts,
      gradient,
      radii: {
        card: 8,
        cardCompact: 6,
        button: 6,
        badge: 4,
        input: 6,
        chip: 6,
        modal: 12,
        tabBar: 0,
      },
      surfaces: {
        onPrimary,
        cardBg: hexToRgba(styledColors.surface, isDark ? 0.86 : 0.90),
        cardElevatedBg: hexToRgba(styledColors.surfaceElevated, isDark ? 0.90 : 0.94),
        headerBg: hexToRgba(styledColors.background, isDark ? 0.94 : 0.94),
        tabBarBg: styledColors.surface,
        inkBarBg: isDark ? '#1A141E' : '#241B14',
        inkBarText: isDark ? '#F5ECDC' : '#F8F2E6',
        kraftBg: '#D8C6A8',
        kraftText: '#1F1812',
        kraftBorder: '#8A7455',
        borderStrong: styledColors.primary,
      },
      flags: {
        useInkSectionBars: true,
        useSolidElementSeals: true,
        useFloatingTabBar: false,
        useClassifiedStamps: false,
        useBracketVitals: false,
        usePentagramAttributes: true,
      },
    };
  }

  if (styleId === 'foco_tatico') {
    return {
      id: styleId,
      definition,
      fonts,
      gradient,
      radii: {
        card: 6,
        cardCompact: 4,
        button: 6,
        badge: 4,
        input: 6,
        chip: 6,
        modal: 8,
        tabBar: 0,
      },
      surfaces: {
        onPrimary,
        cardBg: hexToRgba(styledColors.surface, isDark ? 0.94 : 0.96),
        cardElevatedBg: hexToRgba(styledColors.surfaceElevated, isDark ? 0.96 : 0.98),
        headerBg: styledColors.surface,
        tabBarBg: styledColors.surface,
        inkBarBg: styledColors.surfaceElevated,
        inkBarText: styledColors.text,
        kraftBg: styledColors.surfaceElevated,
        kraftText: styledColors.text,
        kraftBorder: styledColors.border,
        borderStrong: styledColors.border,
      },
      flags: {
        useInkSectionBars: false,
        useSolidElementSeals: false,
        useFloatingTabBar: false,
        useClassifiedStamps: false,
        useBracketVitals: false,
        usePentagramAttributes: false,
      },
    };
  }

  if (styleId === 'neo_brutal') {
    return {
      id: styleId,
      definition,
      fonts,
      gradient,
      radii: { card: 4, cardCompact: 3, button: 4, badge: 2, input: 4, chip: 4, modal: 6, tabBar: 0 },
      surfaces: {
        onPrimary,
        cardBg: styledColors.surface,
        cardElevatedBg: styledColors.surfaceElevated,
        headerBg: styledColors.surface,
        tabBarBg: styledColors.surface,
        inkBarBg: styledColors.primary,
        inkBarText: onPrimary,
        kraftBg: styledColors.surfaceHighlight,
        kraftText: styledColors.text,
        kraftBorder: isDark ? styledColors.primary : '#0F172A',
        borderStrong: isDark ? styledColors.primary : '#0F172A',
      },
      flags: {
        useInkSectionBars: true,
        useSolidElementSeals: true,
        useFloatingTabBar: false,
        useClassifiedStamps: false,
        useBracketVitals: false,
        usePentagramAttributes: true,
      },
    };
  }

  if (styleId === 'crt_terminal') {
    return {
      id: styleId,
      definition,
      fonts,
      gradient,
      radii: { card: 0, cardCompact: 0, button: 0, badge: 0, input: 0, chip: 0, modal: 0, tabBar: 0 },
      surfaces: {
        onPrimary,
        cardBg: hexToRgba(styledColors.surface, isDark ? 0.86 : 0.92),
        cardElevatedBg: hexToRgba(styledColors.surfaceElevated, isDark ? 0.92 : 0.95),
        headerBg: styledColors.surface,
        tabBarBg: styledColors.surface,
        inkBarBg: styledColors.surfaceElevated,
        inkBarText: styledColors.primary,
        kraftBg: styledColors.surfaceElevated,
        kraftText: styledColors.text,
        kraftBorder: styledColors.primary,
        borderStrong: styledColors.primary,
      },
      flags: {
        useInkSectionBars: true,
        useSolidElementSeals: false,
        useFloatingTabBar: false,
        useClassifiedStamps: false,
        useBracketVitals: true,
        usePentagramAttributes: false,
      },
    };
  }

  if (styleId === 'suico_industrial') {
    return {
      id: styleId,
      definition,
      fonts,
      gradient,
      radii: { card: 10, cardCompact: 8, button: 999, badge: 999, input: 8, chip: 999, modal: 16, tabBar: 0 },
      surfaces: {
        onPrimary,
        cardBg: hexToRgba(styledColors.surface, isDark ? 0.92 : 0.96),
        cardElevatedBg: hexToRgba(styledColors.surfaceElevated, isDark ? 0.94 : 0.97),
        headerBg: styledColors.surface,
        tabBarBg: styledColors.surface,
        inkBarBg: styledColors.surfaceElevated,
        inkBarText: styledColors.text,
        kraftBg: styledColors.surfaceElevated,
        kraftText: styledColors.text,
        kraftBorder: styledColors.border,
        borderStrong: styledColors.text,
      },
      flags: {
        useInkSectionBars: false,
        useSolidElementSeals: false,
        useFloatingTabBar: false,
        useClassifiedStamps: false,
        useBracketVitals: false,
        usePentagramAttributes: false,
      },
    };
  }

  if (styleId === 'hud_tatico') {
    return {
      id: styleId,
      definition,
      fonts,
      gradient,
      radii: { card: 2, cardCompact: 2, button: 2, badge: 0, input: 2, chip: 2, modal: 4, tabBar: 0 },
      surfaces: {
        onPrimary,
        cardBg: hexToRgba(styledColors.surface, isDark ? 0.84 : 0.92),
        cardElevatedBg: hexToRgba(styledColors.surfaceElevated, isDark ? 0.88 : 0.94),
        headerBg: hexToRgba(styledColors.background, isDark ? 0.94 : 0.94),
        tabBarBg: styledColors.surface,
        inkBarBg: styledColors.surfaceElevated,
        inkBarText: styledColors.text,
        kraftBg: styledColors.surfaceElevated,
        kraftText: styledColors.text,
        kraftBorder: styledColors.primary,
        borderStrong: styledColors.primary,
      },
      flags: {
        useInkSectionBars: true,
        useSolidElementSeals: true,
        useFloatingTabBar: false,
        useClassifiedStamps: false,
        useBracketVitals: true,
        usePentagramAttributes: true,
      },
    };
  }

  if (styleId === 'caderno_campo') {
    return {
      id: styleId,
      definition,
      fonts,
      gradient,
      radii: { card: 4, cardCompact: 3, button: 4, badge: 2, input: 4, chip: 4, modal: 8, tabBar: 0 },
      surfaces: {
        onPrimary,
        cardBg: hexToRgba(styledColors.surface, isDark ? 0.90 : 0.94),
        cardElevatedBg: hexToRgba(styledColors.surfaceElevated, isDark ? 0.94 : 0.96),
        headerBg: hexToRgba(styledColors.background, isDark ? 0.95 : 0.95),
        tabBarBg: styledColors.surface,
        inkBarBg: isDark ? '#241F18' : '#2E271E',
        inkBarText: '#F5EDE0',
        kraftBg: '#D8C6A8',
        kraftText: '#1F1812',
        kraftBorder: '#8A7455',
        borderStrong: isDark ? styledColors.border : '#4A4032',
      },
      flags: {
        useInkSectionBars: false,
        useSolidElementSeals: false,
        useFloatingTabBar: false,
        useClassifiedStamps: false,
        useBracketVitals: true,
        usePentagramAttributes: true,
      },
    };
  }

  if (styleId === 'art_deco') {
    return {
      id: styleId,
      definition,
      fonts,
      gradient,
      radii: { card: 2, cardCompact: 2, button: 2, badge: 0, input: 2, chip: 2, modal: 4, tabBar: 0 },
      surfaces: {
        onPrimary,
        cardBg: hexToRgba(styledColors.surface, isDark ? 0.88 : 0.92),
        cardElevatedBg: hexToRgba(styledColors.surfaceElevated, isDark ? 0.92 : 0.95),
        headerBg: hexToRgba(styledColors.background, isDark ? 0.94 : 0.94),
        tabBarBg: styledColors.surface,
        inkBarBg: isDark ? '#1C1720' : '#211A14',
        inkBarText: isDark ? '#F5ECDC' : '#F8F2E6',
        kraftBg: '#D8C6A8',
        kraftText: '#1F1812',
        kraftBorder: styledColors.primary,
        borderStrong: styledColors.primary,
      },
      flags: {
        useInkSectionBars: true,
        useSolidElementSeals: true,
        useFloatingTabBar: false,
        useClassifiedStamps: false,
        useBracketVitals: false,
        usePentagramAttributes: true,
      },
    };
  }

  if (styleId === 'e_ink') {
    return {
      id: styleId,
      definition,
      fonts,
      gradient,
      radii: { card: 2, cardCompact: 2, button: 2, badge: 2, input: 2, chip: 2, modal: 4, tabBar: 0 },
      surfaces: {
        onPrimary,
        cardBg: styledColors.surface,
        cardElevatedBg: styledColors.surfaceElevated,
        headerBg: styledColors.surface,
        tabBarBg: styledColors.surface,
        inkBarBg: isDark ? '#FFFFFF' : '#0A0A0A',
        inkBarText: isDark ? '#000000' : '#FFFFFF',
        kraftBg: styledColors.surfaceElevated,
        kraftText: styledColors.text,
        kraftBorder: styledColors.text,
        borderStrong: styledColors.text,
      },
      flags: {
        useInkSectionBars: true,
        useSolidElementSeals: false,
        useFloatingTabBar: false,
        useClassifiedStamps: false,
        useBracketVitals: false,
        usePentagramAttributes: false,
      },
    };
  }

  if (styleId === 'soft_craft') {
    return {
      id: styleId,
      definition,
      fonts,
      gradient,
      radii: { card: 20, cardCompact: 14, button: 12, badge: 999, input: 14, chip: 999, modal: 24, tabBar: 24 },
      surfaces: {
        onPrimary,
        cardBg: hexToRgba(styledColors.surface, isDark ? 0.90 : 0.96),
        cardElevatedBg: hexToRgba(styledColors.surfaceElevated, isDark ? 0.92 : 0.97),
        headerBg: hexToRgba(styledColors.surface, isDark ? 0.90 : 0.95),
        tabBarBg: hexToRgba(styledColors.surface, isDark ? 0.92 : 0.96),
        inkBarBg: styledColors.surfaceHighlight,
        inkBarText: styledColors.text,
        kraftBg: styledColors.surfaceElevated,
        kraftText: styledColors.text,
        kraftBorder: styledColors.border,
        borderStrong: hexToRgba(isDark ? '#FFFFFF' : '#0F172A', isDark ? 0.16 : 0.14),
      },
      flags: {
        useInkSectionBars: false,
        useSolidElementSeals: false,
        useFloatingTabBar: true,
        useClassifiedStamps: false,
        useBracketVitals: false,
        usePentagramAttributes: true,
      },
    };
  }

  // classico (Original + Fundo Gradiente)
  return {
    id: 'classico',
    definition,
    fonts,
    gradient,
    radii: {
      card: 14,
      cardCompact: 12,
      button: 10,
      badge: 6,
      input: 12,
      chip: 20,
      modal: 20,
      tabBar: 0,
    },
    surfaces: {
      onPrimary,
      cardBg: hexToRgba(styledColors.surface, isDark ? 0.90 : 0.94),
      cardElevatedBg: hexToRgba(styledColors.surfaceElevated, isDark ? 0.94 : 0.96),
      headerBg: styledColors.surface,
      tabBarBg: styledColors.surface,
      inkBarBg: styledColors.surfaceElevated,
      inkBarText: styledColors.text,
      kraftBg: styledColors.surfaceElevated,
      kraftText: styledColors.text,
      kraftBorder: styledColors.border,
      borderStrong: styledColors.border,
    },
    flags: {
      useInkSectionBars: false,
      useSolidElementSeals: false,
      useFloatingTabBar: false,
      useClassifiedStamps: false,
      useBracketVitals: false,
      usePentagramAttributes: false,
    },
  };
}

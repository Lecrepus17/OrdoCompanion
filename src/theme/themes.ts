export type BaseThemeId =
  | 'padrao'
  | 'sangue'
  | 'morte'
  | 'conhecimento'
  | 'energia'
  | 'medo';

export type ThemeColorMode = 'dark' | 'light';

export type ThemeId =
  | 'dark'
  | 'light'
  | 'sangue'
  | 'sangue_light'
  | 'morte'
  | 'morte_light'
  | 'conhecimento'
  | 'conhecimento_light'
  | 'energia'
  | 'energia_light'
  | 'medo'
  | 'medo_light'
  | (string & {});

export const BASE_THEME_ORDER: BaseThemeId[] = [
  'padrao',
  'sangue',
  'morte',
  'conhecimento',
  'energia',
  'medo',
];

export interface ElementColors {
  bg: string;
  border: string;
  text: string;
  icon: string;
}

export interface ThemeColors {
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
  success: string;
  warning: string;
  danger: string;

  elements: {
    Sangue: ElementColors;
    Morte: ElementColors;
    Conhecimento: ElementColors;
    Energia: ElementColors;
    Medo: ElementColors;
    Variável: ElementColors;
    Nenhum: ElementColors;
  };
}

export interface ThemeDefinition {
  id: ThemeId;
  baseId?: BaseThemeId;
  colorMode?: ThemeColorMode;
  name: string;
  subtitle: string;
  description: string;
  isDark: boolean;
  statusBarStyle: 'light' | 'dark';
  badgeColor: string;
  previewColors: string[];
  colors: ThemeColors;
}

const LIGHT_ELEMENTS_PALETTE: ThemeColors['elements'] = {
  Sangue: {
    bg: 'rgba(225, 29, 72, 0.12)',
    border: '#E11D48',
    text: '#9F1239',
    icon: 'water',
  },
  Morte: {
    bg: 'rgba(100, 116, 139, 0.14)',
    border: '#64748B',
    text: '#1E293B',
    icon: 'skull',
  },
  Conhecimento: {
    bg: 'rgba(217, 119, 6, 0.14)',
    border: '#B45309',
    text: '#78350F',
    icon: 'eye',
  },
  Energia: {
    bg: 'rgba(147, 51, 234, 0.14)',
    border: '#7C3AED',
    text: '#5B21B6',
    icon: 'flash',
  },
  Medo: {
    bg: 'rgba(2, 132, 199, 0.14)',
    border: '#0369A1',
    text: '#075985',
    icon: 'flame',
  },
  Variável: {
    bg: 'rgba(16, 185, 129, 0.14)',
    border: '#047857',
    text: '#065F46',
    icon: 'sparkles',
  },
  Nenhum: {
    bg: 'rgba(148, 163, 184, 0.16)',
    border: '#64748B',
    text: '#334155',
    icon: 'document-text',
  },
};

// 1. TEMA PADRÃO (ORDO REALITAS) — ESCURO
export const darkTheme: ThemeDefinition = {
  id: 'dark',
  baseId: 'padrao',
  colorMode: 'dark',
  name: 'Padrão (Ordem)',
  subtitle: 'Escuridão Paranormal',
  description: 'Tema clássico escuro do Ordem Paranormal com detalhes carmesins e alto contraste tático.',
  isDark: true,
  statusBarStyle: 'light',
  badgeColor: '#DC2626',
  previewColors: ['#090A0F', '#12151E', '#DC2626', '#F3F4F6'],
  colors: {
    background: '#090A0F',
    surface: '#12151E',
    surfaceElevated: '#1A1E2B',
    surfaceHighlight: '#23293A',
    border: '#262C3F',
    text: '#F3F4F6',
    textSecondary: '#9CA3AF',
    textMuted: '#6B7280',
    primary: '#DC2626',
    primarySoft: 'rgba(220, 38, 38, 0.16)',
    accent: '#A855F7',
    success: '#10B981',
    warning: '#F59E0B',
    danger: '#EF4444',
    elements: {
      Sangue: {
        bg: 'rgba(225, 29, 72, 0.18)',
        border: '#E11D48',
        text: '#FDA4AF',
        icon: 'water',
      },
      Morte: {
        bg: 'rgba(113, 113, 122, 0.24)',
        border: '#A1A1AA',
        text: '#E4E4E7',
        icon: 'skull',
      },
      Conhecimento: {
        bg: 'rgba(245, 158, 11, 0.18)',
        border: '#F59E0B',
        text: '#FDE68A',
        icon: 'eye',
      },
      Energia: {
        bg: 'rgba(168, 85, 247, 0.20)',
        border: '#A855F7',
        text: '#E9D5FF',
        icon: 'flash',
      },
      Medo: {
        bg: 'rgba(56, 189, 248, 0.18)',
        border: '#38BDF8',
        text: '#BAE6FD',
        icon: 'flame',
      },
      Variável: {
        bg: 'rgba(16, 185, 129, 0.16)',
        border: '#10B981',
        text: '#A7F3D0',
        icon: 'sparkles',
      },
      Nenhum: {
        bg: 'rgba(75, 85, 99, 0.20)',
        border: '#4B5563',
        text: '#D1D5DB',
        icon: 'document-text',
      },
    },
  },
};

// 2. TEMA SANGUE (SENTIMENTO, DOR & CARNIFICINA) — ESCURO
export const sangueTheme: ThemeDefinition = {
  id: 'sangue',
  baseId: 'sangue',
  colorMode: 'dark',
  name: 'Sangue (Sentimento)',
  subtitle: 'Dor, Paixão & Carnificina',
  description: 'Atmosfera carmesim profunda e visceral inspirada nas entidades e no fluxo incessante de Sangue.',
  isDark: true,
  statusBarStyle: 'light',
  badgeColor: '#E11D48',
  previewColors: ['#120407', '#1E070C', '#E11D48', '#FFF1F2'],
  colors: {
    background: '#120407',
    surface: '#1E070C',
    surfaceElevated: '#2C0B12',
    surfaceHighlight: '#3E101A',
    border: '#571625',
    text: '#FFF1F2',
    textSecondary: '#FDA4AF',
    textMuted: '#A16F77',
    primary: '#E11D48',
    primarySoft: 'rgba(225, 29, 72, 0.22)',
    accent: '#FB7185',
    success: '#10B981',
    warning: '#F59E0B',
    danger: '#EF4444',
    elements: {
      Sangue: {
        bg: 'rgba(225, 29, 72, 0.28)',
        border: '#F43F5E',
        text: '#FFE4E6',
        icon: 'water',
      },
      Morte: {
        bg: 'rgba(113, 113, 122, 0.22)',
        border: '#A1A1AA',
        text: '#E4E4E7',
        icon: 'skull',
      },
      Conhecimento: {
        bg: 'rgba(245, 158, 11, 0.20)',
        border: '#F59E0B',
        text: '#FDE68A',
        icon: 'eye',
      },
      Energia: {
        bg: 'rgba(168, 85, 247, 0.20)',
        border: '#A855F7',
        text: '#E9D5FF',
        icon: 'flash',
      },
      Medo: {
        bg: 'rgba(56, 189, 248, 0.20)',
        border: '#38BDF8',
        text: '#BAE6FD',
        icon: 'flame',
      },
      Variável: {
        bg: 'rgba(16, 185, 129, 0.18)',
        border: '#10B981',
        text: '#A7F3D0',
        icon: 'sparkles',
      },
      Nenhum: {
        bg: 'rgba(120, 50, 60, 0.20)',
        border: '#73202E',
        text: '#FECDD3',
        icon: 'document-text',
      },
    },
  },
};

// 3. TEMA MORTE (LODO, TEMPO & ESPIRAL) — ESCURO
export const morteTheme: ThemeDefinition = {
  id: 'morte',
  baseId: 'morte',
  colorMode: 'dark',
  name: 'Morte (Lodo & Tempo)',
  subtitle: 'Espiral, Cinzas & Entropia',
  description: 'Estética monocromática espectral inspirada no lodo negro, na passagem do tempo e na decomposição.',
  isDark: true,
  statusBarStyle: 'light',
  badgeColor: '#A1A1AA',
  previewColors: ['#09090B', '#121216', '#A1A1AA', '#F4F4F5'],
  colors: {
    background: '#09090B',
    surface: '#121216',
    surfaceElevated: '#1A1A20',
    surfaceHighlight: '#262630',
    border: '#383846',
    text: '#F4F4F5',
    textSecondary: '#A1A1AA',
    textMuted: '#71717A',
    primary: '#D4D4D8',
    primarySoft: 'rgba(212, 212, 216, 0.18)',
    accent: '#E4E4E7',
    success: '#10B981',
    warning: '#F59E0B',
    danger: '#EF4444',
    elements: {
      Sangue: {
        bg: 'rgba(225, 29, 72, 0.20)',
        border: '#E11D48',
        text: '#FDA4AF',
        icon: 'water',
      },
      Morte: {
        bg: 'rgba(161, 161, 170, 0.26)',
        border: '#E4E4E7',
        text: '#FFFFFF',
        icon: 'skull',
      },
      Conhecimento: {
        bg: 'rgba(245, 158, 11, 0.20)',
        border: '#F59E0B',
        text: '#FDE68A',
        icon: 'eye',
      },
      Energia: {
        bg: 'rgba(168, 85, 247, 0.20)',
        border: '#A855F7',
        text: '#E9D5FF',
        icon: 'flash',
      },
      Medo: {
        bg: 'rgba(56, 189, 248, 0.20)',
        border: '#38BDF8',
        text: '#BAE6FD',
        icon: 'flame',
      },
      Variável: {
        bg: 'rgba(16, 185, 129, 0.18)',
        border: '#10B981',
        text: '#A7F3D0',
        icon: 'sparkles',
      },
      Nenhum: {
        bg: 'rgba(63, 63, 70, 0.25)',
        border: '#52525B',
        text: '#D4D4D8',
        icon: 'document-text',
      },
    },
  },
};

// 4. TEMA CONHECIMENTO (SIGILOS, RAZÃO & MENTE) — ESCURO
export const conhecimentoTheme: ThemeDefinition = {
  id: 'conhecimento',
  baseId: 'conhecimento',
  colorMode: 'dark',
  name: 'Conhecimento (Sigilos)',
  subtitle: 'Razão, Dourado & Símbolos',
  description: 'Visual místico com tons dourados, pergaminho antigo e sigilos esotéricos sobre superfície de ônix.',
  isDark: true,
  statusBarStyle: 'light',
  badgeColor: '#F59E0B',
  previewColors: ['#0D0B05', '#17130A', '#F59E0B', '#FEFCE8'],
  colors: {
    background: '#0D0B05',
    surface: '#17130A',
    surfaceElevated: '#231D10',
    surfaceHighlight: '#332A17',
    border: '#4A3D22',
    text: '#FEFCE8',
    textSecondary: '#FDE047',
    textMuted: '#A3966B',
    primary: '#F59E0B',
    primarySoft: 'rgba(245, 158, 11, 0.22)',
    accent: '#FBBF24',
    success: '#10B981',
    warning: '#F59E0B',
    danger: '#EF4444',
    elements: {
      Sangue: {
        bg: 'rgba(225, 29, 72, 0.20)',
        border: '#E11D48',
        text: '#FDA4AF',
        icon: 'water',
      },
      Morte: {
        bg: 'rgba(113, 113, 122, 0.22)',
        border: '#A1A1AA',
        text: '#E4E4E7',
        icon: 'skull',
      },
      Conhecimento: {
        bg: 'rgba(245, 158, 11, 0.28)',
        border: '#FBBF24',
        text: '#FEF9C3',
        icon: 'eye',
      },
      Energia: {
        bg: 'rgba(168, 85, 247, 0.20)',
        border: '#A855F7',
        text: '#E9D5FF',
        icon: 'flash',
      },
      Medo: {
        bg: 'rgba(56, 189, 248, 0.20)',
        border: '#38BDF8',
        text: '#BAE6FD',
        icon: 'flame',
      },
      Variável: {
        bg: 'rgba(16, 185, 129, 0.18)',
        border: '#10B981',
        text: '#A7F3D0',
        icon: 'sparkles',
      },
      Nenhum: {
        bg: 'rgba(115, 85, 25, 0.22)',
        border: '#694F16',
        text: '#FEF08A',
        icon: 'document-text',
      },
    },
  },
};

// 5. TEMA ENERGIA (CAOS & VIBRAÇÃO) — ESCURO
export const energiaTheme: ThemeDefinition = {
  id: 'energia',
  baseId: 'energia',
  colorMode: 'dark',
  name: 'Energia (Caos & Vibração)',
  subtitle: 'Caos & Vibração Paranormal',
  description: 'Atmosfera com tons violetas profundos, brilho neon de ametista e acentos do elemento Energia.',
  isDark: true,
  statusBarStyle: 'light',
  badgeColor: '#A855F7',
  previewColors: ['#0C0819', '#16102D', '#A855F7', '#F5F3FF'],
  colors: {
    background: '#0C0819',
    surface: '#16102D',
    surfaceElevated: '#211842',
    surfaceHighlight: '#2F235E',
    border: '#3D2F75',
    text: '#F5F3FF',
    textSecondary: '#C4B5FD',
    textMuted: '#8B7CB2',
    primary: '#A855F7',
    primarySoft: 'rgba(168, 85, 247, 0.22)',
    accent: '#EC4899',
    success: '#10B981',
    warning: '#F59E0B',
    danger: '#F43F5E',
    elements: {
      Sangue: {
        bg: 'rgba(244, 63, 94, 0.22)',
        border: '#F43F5E',
        text: '#FECDD3',
        icon: 'water',
      },
      Morte: {
        bg: 'rgba(148, 163, 184, 0.22)',
        border: '#94A3B8',
        text: '#F1F5F9',
        icon: 'skull',
      },
      Conhecimento: {
        bg: 'rgba(245, 158, 11, 0.22)',
        border: '#FBBF24',
        text: '#FEF3C7',
        icon: 'eye',
      },
      Energia: {
        bg: 'rgba(192, 132, 252, 0.28)',
        border: '#C084FC',
        text: '#FAF5FF',
        icon: 'flash',
      },
      Medo: {
        bg: 'rgba(56, 189, 248, 0.22)',
        border: '#38BDF8',
        text: '#BAE6FD',
        icon: 'flame',
      },
      Variável: {
        bg: 'rgba(16, 185, 129, 0.20)',
        border: '#34D399',
        text: '#D1FAE5',
        icon: 'sparkles',
      },
      Nenhum: {
        bg: 'rgba(139, 92, 246, 0.20)',
        border: '#8B5CF6',
        text: '#DDD6FE',
        icon: 'document-text',
      },
    },
  },
};

// 6. TEMA MEDO (ABISMO, NÉVOA & O DESCONHECIDO) — ESCURO
export const medoTheme: ThemeDefinition = {
  id: 'medo',
  baseId: 'medo',
  colorMode: 'dark',
  name: 'Medo (O Desconhecido)',
  subtitle: 'Abismo, Névoa & Infinito',
  description: 'Imersão abissal com tons de azul marinho profundo, ciano etéreo e o enigma do Medo insondável.',
  isDark: true,
  statusBarStyle: 'light',
  badgeColor: '#0284C7',
  previewColors: ['#040914', '#091326', '#0284C7', '#F0F9FF'],
  colors: {
    background: '#040914',
    surface: '#091326',
    surfaceElevated: '#0F1E3A',
    surfaceHighlight: '#172C54',
    border: '#23427D',
    text: '#F0F9FF',
    textSecondary: '#7DD3FC',
    textMuted: '#7091B5',
    primary: '#0284C7',
    primarySoft: 'rgba(2, 132, 199, 0.22)',
    accent: '#38BDF8',
    success: '#10B981',
    warning: '#F59E0B',
    danger: '#EF4444',
    elements: {
      Sangue: {
        bg: 'rgba(225, 29, 72, 0.20)',
        border: '#E11D48',
        text: '#FDA4AF',
        icon: 'water',
      },
      Morte: {
        bg: 'rgba(113, 113, 122, 0.22)',
        border: '#A1A1AA',
        text: '#E4E4E7',
        icon: 'skull',
      },
      Conhecimento: {
        bg: 'rgba(245, 158, 11, 0.20)',
        border: '#F59E0B',
        text: '#FDE68A',
        icon: 'eye',
      },
      Energia: {
        bg: 'rgba(168, 85, 247, 0.20)',
        border: '#A855F7',
        text: '#E9D5FF',
        icon: 'flash',
      },
      Medo: {
        bg: 'rgba(56, 189, 248, 0.28)',
        border: '#38BDF8',
        text: '#E0F2FE',
        icon: 'flame',
      },
      Variável: {
        bg: 'rgba(16, 185, 129, 0.18)',
        border: '#10B981',
        text: '#A7F3D0',
        icon: 'sparkles',
      },
      Nenhum: {
        bg: 'rgba(14, 50, 95, 0.22)',
        border: '#1B4E8C',
        text: '#BAE6FD',
        icon: 'document-text',
      },
    },
  },
};

// 7. TEMA PADRÃO (DOSSIÊ CLÍNICO / ARQUIVO DA ORDEM) — CLARO
export const lightTheme: ThemeDefinition = {
  id: 'light',
  baseId: 'padrao',
  colorMode: 'light',
  name: 'Padrão (Dossiê)',
  subtitle: 'Relatório & Arquivo Clínico',
  description: 'Design claro de alta legibilidade, inspirado nos relatórios impressos, fichas e dossiês dos investigadores.',
  isDark: false,
  statusBarStyle: 'dark',
  badgeColor: '#C81E1E',
  previewColors: ['#F1F5F9', '#FFFFFF', '#C81E1E', '#0F172A'],
  colors: {
    background: '#F1F5F9',
    surface: '#FFFFFF',
    surfaceElevated: '#F8FAFC',
    surfaceHighlight: '#E2E8F0',
    border: '#CBD5E1',
    text: '#0F172A',
    textSecondary: '#334155',
    textMuted: '#526074',
    primary: '#C81E1E',
    primarySoft: 'rgba(200, 30, 30, 0.10)',
    accent: '#6D28D9',
    success: '#047857',
    warning: '#B45309',
    danger: '#B91C1C',
    elements: { ...LIGHT_ELEMENTS_PALETTE },
  },
};

// 8. TEMA SANGUE — CLARO
export const sangueLightTheme: ThemeDefinition = {
  id: 'sangue_light',
  baseId: 'sangue',
  colorMode: 'light',
  name: 'Sangue (Sentimento)',
  subtitle: 'Pergaminho Carmesim & Paixão',
  description: 'Variante clara de Sangue com contraste calibrado em tons rosados, carmesim intenso e papel clínico.',
  isDark: false,
  statusBarStyle: 'dark',
  badgeColor: '#BE123C',
  previewColors: ['#FDF2F4', '#FFFFFF', '#BE123C', '#2A0A10'],
  colors: {
    background: '#FDF2F4',
    surface: '#FFFFFF',
    surfaceElevated: '#FFF7F8',
    surfaceHighlight: '#FCE4E8',
    border: '#EAB8C2',
    text: '#2A0A10',
    textSecondary: '#6B2130',
    textMuted: '#7D3B49',
    primary: '#BE123C',
    primarySoft: 'rgba(190, 18, 60, 0.11)',
    accent: '#9F1239',
    success: '#047857',
    warning: '#B45309',
    danger: '#B91C1C',
    elements: { ...LIGHT_ELEMENTS_PALETTE },
  },
};

// 9. TEMA MORTE — CLARO
export const morteLightTheme: ThemeDefinition = {
  id: 'morte_light',
  baseId: 'morte',
  colorMode: 'light',
  name: 'Morte (Lodo & Tempo)',
  subtitle: 'Cinzas, Papel & Espiral',
  description: 'Variante clara monocromática espectral com contraste elevado em grafite, cinzas e papel envelhecido.',
  isDark: false,
  statusBarStyle: 'dark',
  badgeColor: '#3F3F46',
  previewColors: ['#F4F4F5', '#FFFFFF', '#3F3F46', '#18181B'],
  colors: {
    background: '#F4F4F5',
    surface: '#FFFFFF',
    surfaceElevated: '#FAFAFA',
    surfaceHighlight: '#E4E4E7',
    border: '#C8C8D0',
    text: '#18181B',
    textSecondary: '#3F3F46',
    textMuted: '#52525B',
    primary: '#3F3F46',
    primarySoft: 'rgba(63, 63, 70, 0.12)',
    accent: '#27272A',
    success: '#047857',
    warning: '#B45309',
    danger: '#B91C1C',
    elements: { ...LIGHT_ELEMENTS_PALETTE },
  },
};

// 10. TEMA CONHECIMENTO — CLARO
export const conhecimentoLightTheme: ThemeDefinition = {
  id: 'conhecimento_light',
  baseId: 'conhecimento',
  colorMode: 'light',
  name: 'Conhecimento (Sigilos)',
  subtitle: 'Pergaminho Dourado & Razão',
  description: 'Variante clara inspirada em pergaminhos antigos, tinta âmbar profunda e sigilos legíveis sob luz natural.',
  isDark: false,
  statusBarStyle: 'dark',
  badgeColor: '#9A5B04',
  previewColors: ['#FCF8EC', '#FFFFFF', '#9A5B04', '#231A06'],
  colors: {
    background: '#FCF8EC',
    surface: '#FFFFFF',
    surfaceElevated: '#FEFDF7',
    surfaceHighlight: '#F6ECCB',
    border: '#DEC98A',
    text: '#231A06',
    textSecondary: '#574214',
    textMuted: '#6E5620',
    primary: '#9A5B04',
    primarySoft: 'rgba(154, 91, 4, 0.12)',
    accent: '#B45309',
    success: '#047857',
    warning: '#A16207',
    danger: '#B91C1C',
    elements: { ...LIGHT_ELEMENTS_PALETTE },
  },
};

// 11. TEMA ENERGIA — CLARO
export const energiaLightTheme: ThemeDefinition = {
  id: 'energia_light',
  baseId: 'energia',
  colorMode: 'light',
  name: 'Energia (Caos & Vibração)',
  subtitle: 'Prisma Violeta & Estática',
  description: 'Variante clara vibrante com fundo lilás suave e violeta de alto contraste para leitura nítida.',
  isDark: false,
  statusBarStyle: 'dark',
  badgeColor: '#7C3AED',
  previewColors: ['#F5F3FF', '#FFFFFF', '#7C3AED', '#1E1038'],
  colors: {
    background: '#F5F3FF',
    surface: '#FFFFFF',
    surfaceElevated: '#FAF8FF',
    surfaceHighlight: '#EAE2FF',
    border: '#CFC0F7',
    text: '#1E1038',
    textSecondary: '#4C2A85',
    textMuted: '#5F458C',
    primary: '#7C3AED',
    primarySoft: 'rgba(124, 58, 237, 0.12)',
    accent: '#A21CAF',
    success: '#047857',
    warning: '#B45309',
    danger: '#BE123C',
    elements: { ...LIGHT_ELEMENTS_PALETTE },
  },
};

// 12. TEMA MEDO — CLARO
export const medoLightTheme: ThemeDefinition = {
  id: 'medo_light',
  baseId: 'medo',
  colorMode: 'light',
  name: 'Medo (O Desconhecido)',
  subtitle: 'Névoa Clara & Abismo',
  description: 'Variante clara gélida com névoa azulada, azul-petróleo intenso e legibilidade cristalina.',
  isDark: false,
  statusBarStyle: 'dark',
  badgeColor: '#0369A1',
  previewColors: ['#F0F7FC', '#FFFFFF', '#0369A1', '#0B1D33'],
  colors: {
    background: '#F0F7FC',
    surface: '#FFFFFF',
    surfaceElevated: '#F7FBFE',
    surfaceHighlight: '#DDECF7',
    border: '#B7D3E8',
    text: '#0B1D33',
    textSecondary: '#1E4366',
    textMuted: '#3B5F80',
    primary: '#0369A1',
    primarySoft: 'rgba(3, 105, 161, 0.12)',
    accent: '#0E7490',
    success: '#047857',
    warning: '#B45309',
    danger: '#B91C1C',
    elements: { ...LIGHT_ELEMENTS_PALETTE },
  },
};

/**
 * Registro de temas disponíveis no aplicativo.
 */
export const THEMES: Record<string, ThemeDefinition> = {
  dark: darkTheme,
  sangue: sangueTheme,
  morte: morteTheme,
  conhecimento: conhecimentoTheme,
  energia: energiaTheme,
  medo: medoTheme,
  light: lightTheme,
  sangue_light: sangueLightTheme,
  morte_light: morteLightTheme,
  conhecimento_light: conhecimentoLightTheme,
  energia_light: energiaLightTheme,
  medo_light: medoLightTheme,
};

export const DEFAULT_THEME_ID: ThemeId = 'dark';

const BASE_THEME_ALIAS_MAP: Record<string, BaseThemeId> = {
  padrao: 'padrao',
  dark: 'padrao',
  light: 'padrao',
  ordem_padrao: 'padrao',
  sangue: 'sangue',
  morte: 'morte',
  conhecimento: 'conhecimento',
  energia: 'energia',
  purple: 'energia',
  medo: 'medo',
};

/**
 * Compõe o ThemeId canônico a partir de um tema base e do modo de cor (Escuro/Claro).
 * Preserva os IDs legados 'dark' e 'light' para o tema Padrão.
 */
export function composeThemeId(baseId: BaseThemeId, colorMode: ThemeColorMode): ThemeId {
  if (baseId === 'padrao') {
    return colorMode === 'light' ? 'light' : 'dark';
  }
  return colorMode === 'light' ? `${baseId}_light` : baseId;
}

/**
 * Resolve o tema base e o modo de cor a partir de qualquer ThemeId (legado, composto ou variante).
 */
export function resolveBaseThemeAndMode(id?: string): {
  baseThemeId: BaseThemeId;
  colorMode: ThemeColorMode;
} {
  if (!id || typeof id !== 'string') {
    return { baseThemeId: 'padrao', colorMode: 'dark' };
  }

  const trimmed = id.trim().toLowerCase();
  const registered = THEMES[id] || THEMES[trimmed];
  if (registered) {
    if (registered.baseId && registered.colorMode) {
      return { baseThemeId: registered.baseId, colorMode: registered.colorMode };
    }
    return {
      baseThemeId: BASE_THEME_ALIAS_MAP[registered.id] || 'padrao',
      colorMode: registered.isDark ? 'dark' : 'light',
    };
  }

  if (trimmed.includes(':')) {
    const [rawBase, rawMode] = trimmed.split(':');
    const baseThemeId = BASE_THEME_ALIAS_MAP[rawBase] || 'padrao';
    const colorMode: ThemeColorMode = rawMode === 'light' ? 'light' : 'dark';
    return { baseThemeId, colorMode };
  }

  if (trimmed.endsWith('_light')) {
    const rawBase = trimmed.slice(0, -'_light'.length);
    const baseThemeId = BASE_THEME_ALIAS_MAP[rawBase] || 'padrao';
    return { baseThemeId, colorMode: 'light' };
  }

  if (trimmed.endsWith('_dark')) {
    const rawBase = trimmed.slice(0, -'_dark'.length);
    const baseThemeId = BASE_THEME_ALIAS_MAP[rawBase] || 'padrao';
    return { baseThemeId, colorMode: 'dark' };
  }

  return {
    baseThemeId: BASE_THEME_ALIAS_MAP[trimmed] || 'padrao',
    colorMode: trimmed === 'light' ? 'light' : 'dark',
  };
}

export function getThemeVariant(baseId: BaseThemeId, colorMode: ThemeColorMode): ThemeDefinition {
  const composedId = composeThemeId(baseId, colorMode);
  return THEMES[composedId] || THEMES[DEFAULT_THEME_ID] || darkTheme;
}

export function getThemesByMode(colorMode: ThemeColorMode): ThemeDefinition[] {
  return BASE_THEME_ORDER.map((baseId) => getThemeVariant(baseId, colorMode));
}

export function getTheme(id?: string): ThemeDefinition {
  if (id && THEMES[id]) {
    return THEMES[id];
  }
  if (id && typeof id === 'string') {
    const trimmed = id.trim().toLowerCase();
    if (THEMES[trimmed]) {
      return THEMES[trimmed];
    }
    if (trimmed.includes(':') || trimmed.endsWith('_light') || trimmed.endsWith('_dark') || BASE_THEME_ALIAS_MAP[trimmed]) {
      const { baseThemeId, colorMode } = resolveBaseThemeAndMode(trimmed);
      return getThemeVariant(baseThemeId, colorMode);
    }
  }
  return THEMES[DEFAULT_THEME_ID] || darkTheme;
}

export function registerTheme(theme: ThemeDefinition): void {
  THEMES[theme.id] = theme;
}

export function getAvailableThemes(): ThemeDefinition[] {
  return Object.values(THEMES);
}

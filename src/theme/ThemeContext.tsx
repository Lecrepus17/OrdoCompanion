import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as NavigationBar from 'expo-navigation-bar';
import * as SystemUI from 'expo-system-ui';
import { Platform } from 'react-native';
import {
  BaseThemeId,
  composeThemeId,
  DEFAULT_THEME_ID,
  getAvailableThemes,
  getTheme,
  resolveBaseThemeAndMode,
  ThemeColorMode,
  ThemeColors,
  ThemeDefinition,
  ThemeId,
} from './themes';
import { COLORS } from './colors';
import {
  DEFAULT_VISUAL_STYLE_ID,
  getAvailableVisualStyles,
  normalizeVisualStyleId,
  resolveStyledThemeColors,
  resolveVisualStyleTokens,
  VisualStyleDefinition,
  VisualStyleId,
  VisualStyleTokens,
} from './visualStyles';
import { useOrdoFonts } from './typography';

export const THEME_STORAGE_KEY = '@guia_ordem_theme_id';
export const VISUAL_STYLE_STORAGE_KEY = '@guia_ordem_visual_style_id';

export interface ThemeContextValue {
  theme: ThemeDefinition;
  themeId: ThemeId;
  baseThemeId: BaseThemeId;
  colorMode: ThemeColorMode;
  visualStyleId: VisualStyleId;
  visualStyle: VisualStyleTokens;
  fontsLoaded: boolean;
  colors: ThemeColors;
  isDark: boolean;
  setThemeId: (id: ThemeId) => Promise<void>;
  setBaseThemeId: (baseId: BaseThemeId) => Promise<void>;
  setColorMode: (mode: ThemeColorMode) => Promise<void>;
  toggleColorMode: () => Promise<void>;
  setVisualStyleId: (styleId: VisualStyleId) => Promise<void>;
  availableThemes: ThemeDefinition[];
  availableVisualStyles: VisualStyleDefinition[];
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

function syncLegacyColorsObject(nextColors: ThemeColors): void {
  Object.assign(COLORS, nextColors);
  if (COLORS.elements && nextColors.elements) {
    Object.assign(COLORS.elements, nextColors.elements);
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeId, setThemeIdState] = useState<ThemeId>(DEFAULT_THEME_ID);
  const [visualStyleId, setVisualStyleIdState] = useState<VisualStyleId>(DEFAULT_VISUAL_STYLE_ID);
  const fontsLoaded = useOrdoFonts();

  // Carrega tema e estilo visual salvos do AsyncStorage na inicialização
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [savedThemeId, savedStyleId] = await Promise.all([
          AsyncStorage.getItem(THEME_STORAGE_KEY),
          AsyncStorage.getItem(VISUAL_STYLE_STORAGE_KEY),
        ]);
        if (!mounted) return;

        const resolvedTheme = savedThemeId ? getTheme(savedThemeId) : getTheme(DEFAULT_THEME_ID);
        const resolvedStyle = savedStyleId
          ? normalizeVisualStyleId(savedStyleId)
          : DEFAULT_VISUAL_STYLE_ID;

        if (savedThemeId) {
          setThemeIdState(resolvedTheme.id);
        }
        if (savedStyleId) {
          setVisualStyleIdState(resolvedStyle);
        }

        const styled = resolveStyledThemeColors(resolvedTheme, resolvedStyle);
        syncLegacyColorsObject(styled);
      } catch (err) {
        console.warn('Erro ao carregar tema do storage:', err);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const rawTheme = useMemo(() => getTheme(themeId), [themeId]);
  const colors = useMemo(
    () => resolveStyledThemeColors(rawTheme, visualStyleId),
    [rawTheme, visualStyleId]
  );
  const theme = useMemo<ThemeDefinition>(
    () => ({
      ...rawTheme,
      colors,
    }),
    [rawTheme, colors]
  );
  const isDark = theme.isDark;
  const { baseThemeId, colorMode } = useMemo(
    () => resolveBaseThemeAndMode(theme.id),
    [theme.id]
  );

  const visualStyle = useMemo(
    () => resolveVisualStyleTokens(rawTheme, colors, visualStyleId, fontsLoaded),
    [rawTheme, colors, visualStyleId, fontsLoaded]
  );

  // Mantém COLORS legado sincronizado sempre que colors mudar
  useEffect(() => {
    syncLegacyColorsObject(colors);
  }, [colors]);

  // Sincroniza barra de navegação e cor de fundo raiz no Android nativo
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    try {
      NavigationBar.setStyle(isDark ? 'light' : 'dark');
    } catch {}
    try {
      void SystemUI.setBackgroundColorAsync(colors.background);
    } catch {}
  }, [colors.background, isDark]);

  // Sincroniza <meta name="theme-color"> e color-scheme na Web / PWA
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    try {
      let meta = document.querySelector('meta[name="theme-color"]') as HTMLMetaElement | null;
      if (!meta && document.head) {
        meta = document.createElement('meta');
        meta.name = 'theme-color';
        document.head.appendChild(meta);
      }
      if (meta) {
        meta.setAttribute('content', colors.background);
      }
      let colorSchemeMeta = document.querySelector('meta[name="color-scheme"]') as HTMLMetaElement | null;
      if (!colorSchemeMeta && document.head) {
        colorSchemeMeta = document.createElement('meta');
        colorSchemeMeta.name = 'color-scheme';
        document.head.appendChild(colorSchemeMeta);
      }
      if (colorSchemeMeta) {
        colorSchemeMeta.setAttribute('content', isDark ? 'dark' : 'light');
      }
      if (document.documentElement?.style) {
        document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
      }
      if (document.body?.style) {
        document.body.style.backgroundColor = colors.background;
      }
    } catch {}
  }, [colors.background, isDark]);

  const setThemeId = useCallback(
    async (id: ThemeId) => {
      const nextRawTheme = getTheme(id);
      setThemeIdState(nextRawTheme.id);
      const nextColors = resolveStyledThemeColors(nextRawTheme, visualStyleId);
      syncLegacyColorsObject(nextColors);
      try {
        await AsyncStorage.setItem(THEME_STORAGE_KEY, nextRawTheme.id);
      } catch (err) {
        console.warn('Erro ao salvar tema:', err);
      }
    },
    [visualStyleId]
  );

  const setBaseThemeId = useCallback(
    async (nextBaseId: BaseThemeId) => {
      const targetId = composeThemeId(nextBaseId, colorMode);
      await setThemeId(targetId);
    },
    [colorMode, setThemeId]
  );

  const setColorMode = useCallback(
    async (nextMode: ThemeColorMode) => {
      const targetId = composeThemeId(baseThemeId, nextMode);
      await setThemeId(targetId);
    },
    [baseThemeId, setThemeId]
  );

  const toggleColorMode = useCallback(async () => {
    await setColorMode(colorMode === 'dark' ? 'light' : 'dark');
  }, [colorMode, setColorMode]);

  const setVisualStyleId = useCallback(
    async (nextStyleId: VisualStyleId) => {
      const normalized = normalizeVisualStyleId(nextStyleId);
      setVisualStyleIdState(normalized);
      const nextColors = resolveStyledThemeColors(rawTheme, normalized);
      syncLegacyColorsObject(nextColors);
      try {
        await AsyncStorage.setItem(VISUAL_STYLE_STORAGE_KEY, normalized);
      } catch (err) {
        console.warn('Erro ao salvar estilo visual:', err);
      }
    },
    [rawTheme]
  );

  const availableThemes = useMemo(() => getAvailableThemes(), []);
  const availableVisualStyles = useMemo(() => getAvailableVisualStyles(), []);

  const contextValue = useMemo<ThemeContextValue>(
    () => ({
      theme,
      themeId: theme.id,
      baseThemeId,
      colorMode,
      visualStyleId,
      visualStyle,
      fontsLoaded,
      colors,
      isDark,
      setThemeId,
      setBaseThemeId,
      setColorMode,
      toggleColorMode,
      setVisualStyleId,
      availableThemes,
      availableVisualStyles,
    }),
    [
      theme,
      baseThemeId,
      colorMode,
      visualStyleId,
      visualStyle,
      fontsLoaded,
      colors,
      isDark,
      setThemeId,
      setBaseThemeId,
      setColorMode,
      toggleColorMode,
      setVisualStyleId,
      availableThemes,
      availableVisualStyles,
    ]
  );

  return (
    <ThemeContext.Provider value={contextValue}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme deve ser utilizado dentro de um ThemeProvider');
  }
  return ctx;
}

// Cache global por chave composta `${base}:${mode}:${style}:${fonts}` e fábrica de estilo
const stylesCache = new Map<string, WeakMap<Function, any>>();

/**
 * Hook para criar e memoizar estilos reativos ao tema e ao estilo visual ativo.
 * Retrocompatível com fábricas `(colors)` e `(colors, isDark)`.
 */
export function useThemedStyles<T extends Record<string, any>>(
  styleFactory: (colors: ThemeColors, isDark: boolean, visualStyle: VisualStyleTokens) => T
): T {
  const {
    colors,
    isDark,
    theme,
    themeId,
    baseThemeId,
    colorMode,
    visualStyleId,
    visualStyle,
    fontsLoaded,
  } = useTheme();
  const basePart = theme.baseId ? `${baseThemeId}:${colorMode}` : String(themeId);
  const cacheKey = `${basePart}:${visualStyleId}:${fontsLoaded ? '1' : '0'}`;

  return useMemo(() => {
    let themeCache = stylesCache.get(cacheKey);
    if (!themeCache) {
      themeCache = new WeakMap();
      stylesCache.set(cacheKey, themeCache);
    }

    let cachedStyles = themeCache.get(styleFactory);
    if (!cachedStyles) {
      cachedStyles = styleFactory(colors, isDark, visualStyle);
      themeCache.set(styleFactory, cachedStyles);
    }
    return cachedStyles as T;
  }, [colors, isDark, visualStyle, cacheKey, styleFactory]);
}

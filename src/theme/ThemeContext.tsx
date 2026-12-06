import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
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

const THEME_STORAGE_KEY = '@guia_ordem_theme_id';

export interface ThemeContextValue {
  theme: ThemeDefinition;
  themeId: ThemeId;
  baseThemeId: BaseThemeId;
  colorMode: ThemeColorMode;
  colors: ThemeColors;
  isDark: boolean;
  setThemeId: (id: ThemeId) => Promise<void>;
  setBaseThemeId: (baseId: BaseThemeId) => Promise<void>;
  setColorMode: (mode: ThemeColorMode) => Promise<void>;
  toggleColorMode: () => Promise<void>;
  availableThemes: ThemeDefinition[];
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeId, setThemeIdState] = useState<ThemeId>(DEFAULT_THEME_ID);

  // Carrega tema salvo do AsyncStorage na inicialização
  useEffect(() => {
    (async () => {
      try {
        const savedId = await AsyncStorage.getItem(THEME_STORAGE_KEY);
        if (savedId) {
          const themeDef = getTheme(savedId);
          setThemeIdState(themeDef.id);
          // Sincroniza o objeto mutável COLORS legado
          Object.assign(COLORS, themeDef.colors);
          if (COLORS.elements) {
            Object.assign(COLORS.elements, themeDef.colors.elements);
          }
        }
      } catch (err) {
        console.warn('Erro ao carregar tema do storage:', err);
      }
    })();
  }, []);

  const theme = useMemo(() => getTheme(themeId), [themeId]);
  const colors = theme.colors;
  const isDark = theme.isDark;
  const { baseThemeId, colorMode } = useMemo(
    () => resolveBaseThemeAndMode(theme.id),
    [theme.id]
  );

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
        meta.setAttribute('content', theme.colors.background);
      }
      if (document.documentElement?.style) {
        document.documentElement.style.colorScheme = theme.isDark ? 'dark' : 'light';
      }
    } catch {}
  }, [theme]);

  const setThemeId = useCallback(async (id: ThemeId) => {
    const nextTheme = getTheme(id);
    setThemeIdState(nextTheme.id);
    // Sincroniza o objeto COLORS imediatamente
    Object.assign(COLORS, nextTheme.colors);
    if (COLORS.elements) {
      Object.assign(COLORS.elements, nextTheme.colors.elements);
    }
    try {
      await AsyncStorage.setItem(THEME_STORAGE_KEY, nextTheme.id);
    } catch (err) {
      console.warn('Erro ao salvar tema:', err);
    }
  }, []);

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

  const availableThemes = useMemo(() => getAvailableThemes(), []);

  const contextValue = useMemo<ThemeContextValue>(
    () => ({
      theme,
      themeId: theme.id,
      baseThemeId,
      colorMode,
      colors,
      isDark,
      setThemeId,
      setBaseThemeId,
      setColorMode,
      toggleColorMode,
      availableThemes,
    }),
    [
      theme,
      baseThemeId,
      colorMode,
      colors,
      isDark,
      setThemeId,
      setBaseThemeId,
      setColorMode,
      toggleColorMode,
      availableThemes,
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

// Cache global por chave composta `${base}:${mode}` (ou custom themeId) e fábrica de estilo
const stylesCache = new Map<string, WeakMap<Function, any>>();

/**
 * Hook para criar e memoizar estilos reativos ao tema ativo.
 * Compartilha instâncias idênticas entre múltiplos componentes da tela.
 */
export function useThemedStyles<T extends Record<string, any>>(
  styleFactory: (colors: ThemeColors, isDark: boolean) => T
): T {
  const { colors, isDark, theme, themeId, baseThemeId, colorMode } = useTheme();
  const cacheKey = theme.baseId ? `${baseThemeId}:${colorMode}` : String(themeId);

  return useMemo(() => {
    let themeCache = stylesCache.get(cacheKey);
    if (!themeCache) {
      themeCache = new WeakMap();
      stylesCache.set(cacheKey, themeCache);
    }

    let cachedStyles = themeCache.get(styleFactory);
    if (!cachedStyles) {
      cachedStyles = styleFactory(colors, isDark);
      themeCache.set(styleFactory, cachedStyles);
    }
    return cachedStyles as T;
  }, [colors, isDark, cacheKey, styleFactory]);
}

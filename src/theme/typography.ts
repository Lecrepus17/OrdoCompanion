import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

export interface VisualStyleFontSet {
  /** Fonte display para títulos de seção, cabeçalhos e nomes de entidade */
  display?: string;
  /** Fonte para corpo de texto / leitura longa */
  serif?: string;
  /** Fonte bold para ênfase editorial */
  serifBold?: string;
  /** Fonte monoespaçada / máquina de escrever para dossiês, metadados e páginas */
  mono?: string;
  /** Fonte UI / controles */
  sans?: string;
}

export const ORDO_FONT_NAMES = {
  display: 'OrdoDisplay',
  title: 'OrdoTitle',
  serif: 'OrdoSerif',
  mono: 'OrdoMono',
  hud: 'OrdoHud',
  noir: 'OrdoNoir',
} as const;

let fontsLoadedCache = false;
let fontsLoadPromise: Promise<boolean> | null = null;

function getFontSources(): Record<string, number> {
  return {
    [ORDO_FONT_NAMES.display]: require('../../assets/fonts/Girassol-Regular.ttf'),
    [ORDO_FONT_NAMES.title]: require('../../assets/fonts/Cinzel-Bold.ttf'),
    [ORDO_FONT_NAMES.serif]: require('../../assets/fonts/CrimsonPro-Regular.ttf'),
    [ORDO_FONT_NAMES.mono]: require('../../assets/fonts/SpecialElite-Regular.ttf'),
    [ORDO_FONT_NAMES.hud]: require('../../assets/fonts/SpaceGrotesk-Bold.ttf'),
    [ORDO_FONT_NAMES.noir]: require('../../assets/fonts/Oswald-Bold.ttf'),
  };
}

/**
 * Carrega as fontes offline-first do Ordo Companion de forma assíncrona e resiliente.
 * Nunca bloqueia a renderização inicial nem quebra caso algum módulo não esteja disponível.
 */
export async function loadOrdoFontsAsync(): Promise<boolean> {
  if (fontsLoadedCache) return true;
  if (fontsLoadPromise) return fontsLoadPromise;

  fontsLoadPromise = (async () => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const ExpoFont = require('expo-font');
      if (!ExpoFont || typeof ExpoFont.loadAsync !== 'function') {
        return false;
      }
      await ExpoFont.loadAsync(getFontSources());
      fontsLoadedCache = true;
      return true;
    } catch {
      fontsLoadPromise = null;
      return false;
    }
  })();

  return fontsLoadPromise;
}

/**
 * Hook não bloqueante que retorna `true` assim que as fontes customizadas são carregadas.
 */
export function useOrdoFonts(): boolean {
  const [loaded, setLoaded] = useState<boolean>(fontsLoadedCache);

  useEffect(() => {
    if (fontsLoadedCache) {
      setLoaded(true);
      return;
    }
    let mounted = true;
    loadOrdoFontsAsync()
      .then((ok) => {
        if (mounted && ok) {
          setLoaded(true);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  return loaded;
}

const FALLBACK_SERIF = Platform.select({
  ios: 'Georgia',
  android: 'serif',
  web: 'Georgia, "Palatino Linotype", "Book Antiqua", Palatino, serif',
  default: 'serif',
});

const FALLBACK_MONO = Platform.select({
  ios: 'Courier New',
  android: 'monospace',
  web: '"Courier New", Courier, monospace',
  default: 'monospace',
});

/**
 * Resolve o conjunto tipográfico adequado para cada estilo visual.
 * - `'classico'`: mantém sempre a fonte nativa do sistema (`undefined`).
 * - Demais estilos: usam as fontes OFL embutidas quando carregadas, com fallback seguro por plataforma.
 */
export function resolveVisualStyleFonts(
  styleId:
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
    | 'classico',
  fontsLoaded: boolean
): VisualStyleFontSet {
  if (styleId === 'classico') {
    return {
      display: undefined,
      serif: undefined,
      serifBold: undefined,
      mono: undefined,
      sans: undefined,
    };
  }

  if (styleId === 'foco_tatico') {
    return {
      display: undefined,
      serif: undefined,
      serifBold: undefined,
      mono: fontsLoaded ? ORDO_FONT_NAMES.mono : FALLBACK_MONO,
      sans: undefined,
    };
  }

  if (styleId === 'crt_terminal') {
    const monoFont = fontsLoaded ? ORDO_FONT_NAMES.mono : FALLBACK_MONO;
    return {
      display: monoFont,
      serif: monoFont,
      serifBold: monoFont,
      mono: monoFont,
      sans: undefined,
    };
  }

  if (styleId === 'neo_brutal' || styleId === 'suico_industrial' || styleId === 'soft_craft') {
    return {
      display: fontsLoaded ? ORDO_FONT_NAMES.hud : undefined,
      serif: undefined,
      serifBold: undefined,
      mono: fontsLoaded ? ORDO_FONT_NAMES.mono : FALLBACK_MONO,
      sans: undefined,
    };
  }

  if (styleId === 'hud_tatico') {
    return {
      display: fontsLoaded ? ORDO_FONT_NAMES.noir : undefined,
      serif: undefined,
      serifBold: undefined,
      mono: fontsLoaded ? ORDO_FONT_NAMES.mono : FALLBACK_MONO,
      sans: undefined,
    };
  }

  if (styleId === 'caderno_campo' || styleId === 'art_deco') {
    return {
      display: fontsLoaded ? ORDO_FONT_NAMES.title : FALLBACK_SERIF,
      serif: fontsLoaded ? ORDO_FONT_NAMES.serif : FALLBACK_SERIF,
      serifBold: fontsLoaded ? ORDO_FONT_NAMES.serif : FALLBACK_SERIF,
      mono: fontsLoaded ? ORDO_FONT_NAMES.mono : FALLBACK_MONO,
      sans: undefined,
    };
  }

  if (styleId === 'e_ink') {
    const serifFont = fontsLoaded ? ORDO_FONT_NAMES.serif : FALLBACK_SERIF;
    return {
      display: serifFont,
      serif: serifFont,
      serifBold: serifFont,
      mono: fontsLoaded ? ORDO_FONT_NAMES.mono : FALLBACK_MONO,
      sans: undefined,
    };
  }

  if (styleId === 'grimorio_oculto') {
    return {
      display: fontsLoaded ? ORDO_FONT_NAMES.display : FALLBACK_SERIF,
      serif: fontsLoaded ? ORDO_FONT_NAMES.serif : FALLBACK_SERIF,
      serifBold: fontsLoaded ? ORDO_FONT_NAMES.serif : FALLBACK_SERIF,
      mono: fontsLoaded ? ORDO_FONT_NAMES.mono : FALLBACK_MONO,
      sans: undefined,
    };
  }

  if (styleId === 'dossie') {
    return {
      display: fontsLoaded ? ORDO_FONT_NAMES.title : FALLBACK_SERIF,
      serif: fontsLoaded ? ORDO_FONT_NAMES.serif : FALLBACK_SERIF,
      serifBold: fontsLoaded ? ORDO_FONT_NAMES.serif : FALLBACK_SERIF,
      mono: fontsLoaded ? ORDO_FONT_NAMES.mono : FALLBACK_MONO,
      sans: undefined,
    };
  }

  if (styleId === 'cris_glass') {
    return {
      display: fontsLoaded ? ORDO_FONT_NAMES.hud : undefined,
      serif: undefined,
      serifBold: undefined,
      mono: fontsLoaded ? ORDO_FONT_NAMES.mono : FALLBACK_MONO,
      sans: undefined,
    };
  }

  // arquivos_secretos
  return {
    display: fontsLoaded ? ORDO_FONT_NAMES.noir : FALLBACK_SERIF,
    serif: fontsLoaded ? ORDO_FONT_NAMES.mono : FALLBACK_MONO,
    serifBold: fontsLoaded ? ORDO_FONT_NAMES.noir : FALLBACK_SERIF,
    mono: fontsLoaded ? ORDO_FONT_NAMES.mono : FALLBACK_MONO,
    sans: undefined,
  };
}

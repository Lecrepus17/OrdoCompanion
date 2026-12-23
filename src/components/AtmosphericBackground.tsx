import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useTheme } from '../theme';

const PAPER_GRAIN_SVG_URI =
  'url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%27160%27 height=%27160%27%3E%3Cfilter id=%27n%27%3E%3CfeTurbulence type=%27fractalNoise%27 baseFrequency=%270.78%27 numOctaves=%273%27 stitchTiles=%27stitch%27/%3E%3C/filter%3E%3Crect width=%27100%25%27 height=%27100%25%27 filter=%27url(%23n)%27/%3E%3C/svg%3E")';

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(200, 35, 44, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return `rgba(200, 35, 44, ${alpha})`;
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Fundo atmosférico em gradiente reativo ao elemento e ao estilo visual ativo.
 * - Web/PC: CSS radial-gradient + linear-gradient (+ grão sutil em Dossiê / Arquivos Secretos).
 * - Android/iOS (Hermes): gradiente linear experimental_backgroundImage + orbes concêntricos leves a 60 FPS.
 */
export const AtmosphericBackground = React.memo(function AtmosphericBackground() {
  const { colors, isDark, visualStyle } = useTheme();
  const g = visualStyle.gradient;

  if (Platform.OS === 'web') {
    const webStyle: any = {
      backgroundColor: colors.background,
      backgroundImage: g.webCssBackground,
    };

    const pattern = g.bgPattern || (g.showPaperGrain ? 'grain' : 'none');

    const overlayStyle: any =
      pattern === 'grain'
        ? {
            backgroundImage: PAPER_GRAIN_SVG_URI,
            opacity: isDark ? 0.045 : 0.07,
            mixBlendMode: isDark ? 'overlay' : 'multiply',
          }
        : pattern === 'scanlines'
        ? {
            backgroundImage: isDark
              ? 'repeating-linear-gradient(0deg, rgba(255,255,255,0.025) 0px, rgba(255,255,255,0.025) 1px, transparent 1px, transparent 4px)'
              : 'repeating-linear-gradient(0deg, rgba(0,0,0,0.03) 0px, rgba(0,0,0,0.03) 1px, transparent 1px, transparent 4px)',
          }
        : pattern === 'grid'
        ? {
            backgroundImage: isDark
              ? 'linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px)'
              : 'linear-gradient(rgba(60,48,32,0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(60,48,32,0.07) 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }
        : null;

    return (
      <View
        pointerEvents="none"
        testID="atmospheric-background"
        style={[StyleSheet.absoluteFill, webStyle]}
      >
        {overlayStyle ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, overlayStyle]} /> : null}
      </View>
    );
  }

  // Android / iOS nativo: gradiente linear + orbes concêntricos suaves sem custo de blur/GPU
  const nativeGradientStyle: any = {
    backgroundColor: g.baseEnd,
    experimental_backgroundImage: `linear-gradient(180deg, ${g.baseStart} 0%, ${g.baseEnd} 70%)`,
  };

  const isTopRight = g.topOrbAlign === 'right';

  return (
    <View
      pointerEvents="none"
      testID="atmospheric-background"
      style={[StyleSheet.absoluteFill, nativeGradientStyle, styles.nativeClip]}
    >
      {/* Orbe Superior — 3 camadas concêntricas leves simulando radial-gradient suave */}
      <View
        style={[
          styles.orbOuter,
          isTopRight ? styles.posTopRight : styles.posTopLeft,
          { backgroundColor: hexToRgba(g.topOrbColor, g.topOrbOpacity * 0.28) },
        ]}
      />
      <View
        style={[
          styles.orbMid,
          isTopRight ? styles.posTopRightMid : styles.posTopLeftMid,
          { backgroundColor: hexToRgba(g.topOrbColor, g.topOrbOpacity * 0.42) },
        ]}
      />
      <View
        style={[
          styles.orbCore,
          isTopRight ? styles.posTopRightCore : styles.posTopLeftCore,
          { backgroundColor: hexToRgba(g.topOrbColor, g.topOrbOpacity * 0.45) },
        ]}
      />

      {/* Orbe Inferior — contrapeso atmosférico */}
      <View
        style={[
          styles.orbBottomOuter,
          isTopRight ? styles.posBottomLeft : styles.posBottomRight,
          { backgroundColor: hexToRgba(g.bottomOrbColor, g.bottomOrbOpacity * 0.35) },
        ]}
      />
      <View
        style={[
          styles.orbBottomCore,
          isTopRight ? styles.posBottomLeftCore : styles.posBottomRightCore,
          { backgroundColor: hexToRgba(g.bottomOrbColor, g.bottomOrbOpacity * 0.5) },
        ]}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  nativeClip: {
    overflow: 'hidden',
  },
  orbOuter: {
    position: 'absolute',
    width: 440,
    height: 440,
    borderRadius: 9999,
  },
  orbMid: {
    position: 'absolute',
    width: 280,
    height: 280,
    borderRadius: 9999,
  },
  orbCore: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 9999,
  },
  posTopLeft: { top: -180, left: -160 },
  posTopLeftMid: { top: -100, left: -80 },
  posTopLeftCore: { top: -35, left: -15 },
  posTopRight: { top: -180, right: -160 },
  posTopRightMid: { top: -100, right: -80 },
  posTopRightCore: { top: -35, right: -15 },
  orbBottomOuter: {
    position: 'absolute',
    width: 420,
    height: 420,
    borderRadius: 9999,
  },
  orbBottomCore: {
    position: 'absolute',
    width: 210,
    height: 210,
    borderRadius: 9999,
  },
  posBottomRight: { bottom: -170, right: -150 },
  posBottomRightCore: { bottom: -65, right: -45 },
  posBottomLeft: { bottom: -170, left: -150 },
  posBottomLeftCore: { bottom: -65, left: -45 },
});

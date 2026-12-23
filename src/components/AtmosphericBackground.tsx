import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useTheme } from '../theme';

const PAPER_GRAIN_SVG_URI =
  'url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%27160%27 height=%27160%27%3E%3Cfilter id=%27n%27%3E%3CfeTurbulence type=%27fractalNoise%27 baseFrequency=%270.78%27 numOctaves=%273%27 stitchTiles=%27stitch%27/%3E%3C/filter%3E%3Crect width=%27100%25%27 height=%27100%25%27 filter=%27url(%23n)%27/%3E%3C/svg%3E")';

/**
 * Fundo atmosférico em gradiente reativo ao elemento e ao estilo visual ativo.
 * - Web/PC: CSS radial-gradient + linear-gradient (+ padrões grain / scanlines / grid).
 * - Android/iOS (RN 0.88+ New Arch): shaders nativos `backgroundImage` (`RadialGradient` + `LinearGradient`)
 *   suaves por hardware, sem Views circulares sobrepostas.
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

  // Android / iOS nativo (RN 0.88+): shaders reais via backgroundImage (RadialGradient + LinearGradient)
  const nativeGradientStyle: any = {
    backgroundColor: g.baseEnd,
    backgroundImage: g.webCssBackground,
  };

  return (
    <View
      pointerEvents="none"
      testID="atmospheric-background"
      style={[StyleSheet.absoluteFill, nativeGradientStyle]}
    />
  );
});

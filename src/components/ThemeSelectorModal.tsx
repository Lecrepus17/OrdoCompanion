import React, { useEffect, useMemo } from 'react';
import {
  BackHandler,
  Image,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  getThemeVariant,
  getThemesByMode,
  resolveStyledThemeColors,
  resolveVisualStyleTokens,
  ThemeColors,
  ThemeDefinition,
  useTheme,
  useThemedStyles,
  VisualStyleDefinition,
  VisualStyleId,
  VisualStyleTokens,
} from '../theme';
import { useApp } from '../context/AppContext';
import { useWebEscapeClose } from '../utils/webKeyboardShortcuts';
import { resolveElementSymbolUri } from '../utils/officialRitualSymbols';

const ELEMENTAL_THEME_IDS = new Set([
  'sangue',
  'morte',
  'conhecimento',
  'energia',
  'medo',
]);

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

interface StyleMiniPreviewProps {
  styleId: VisualStyleId;
  previewColors: ThemeColors;
  previewTokens: VisualStyleTokens;
  isDark: boolean;
}

const StyleMiniPreview: React.FC<StyleMiniPreviewProps> = React.memo(
  ({ styleId, previewColors, previewTokens, isDark }) => {
    const outerRadius = Math.min(previewTokens.radii.card, 10);
    const headerRadius = Math.min(previewTokens.radii.button, 5);
    const miniCardRadius = Math.min(previewTokens.radii.cardCompact, 6);
    const isSharp = outerRadius <= 3;

    const isInkHeader =
      styleId === 'dossie' || styleId === 'arquivos_secretos' || styleId === 'e_ink';
    const isPrimaryHeader = styleId === 'neo_brutal';
    const isLeftAccentCard =
      styleId === 'dossie' || styleId === 'arquivos_secretos' || styleId === 'hud_tatico';

    const headerBg = isPrimaryHeader
      ? previewColors.primary
      : isInkHeader
      ? previewTokens.surfaces.inkBarBg
      : previewTokens.surfaces.cardElevatedBg;

    const headerDotColor = isPrimaryHeader
      ? previewTokens.surfaces.onPrimary
      : previewColors.primary;

    const headerBarColor = isPrimaryHeader
      ? hexToRgba(previewTokens.surfaces.onPrimary, 0.85)
      : isInkHeader
      ? hexToRgba(previewTokens.surfaces.inkBarText, 0.78)
      : hexToRgba(previewColors.textSecondary, 0.65);

    const outerBorderStyle =
      styleId === 'neo_brutal'
        ? {
            borderWidth: 2,
            borderBottomWidth: 3.5,
            borderRightWidth: 3.5,
            borderColor: previewColors.primary,
          }
        : styleId === 'crt_terminal'
        ? {
            borderWidth: 1,
            borderStyle: 'dashed' as const,
            borderColor: hexToRgba(previewColors.primary, 0.72),
          }
        : styleId === 'e_ink'
        ? {
            borderWidth: 1.5,
            borderColor: previewColors.text,
          }
        : styleId === 'art_deco' || styleId === 'grimorio_oculto'
        ? {
            borderWidth: 1,
            borderColor: hexToRgba(previewColors.primary, 0.65),
          }
        : styleId === 'cris_glass' || styleId === 'soft_craft'
        ? {
            borderWidth: 1,
            borderColor: previewTokens.surfaces.borderStrong,
            borderTopColor: isDark ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.85)',
          }
        : {
            borderWidth: 1,
            borderColor: previewColors.border,
          };

    const cardBorderStyle =
      styleId === 'crt_terminal' ? ('dashed' as const) : ('solid' as const);
    const cardBorderWidth =
      styleId === 'neo_brutal' || styleId === 'e_ink' ? 1.5 : 1;

    return (
      <View
        testID={`visual-style-preview-${styleId}`}
        style={[
          miniPreviewStyles.frame,
          {
            backgroundColor: previewColors.background,
            borderRadius: outerRadius,
          },
          outerBorderStyle,
        ]}
      >
        {/* Texturas puras RN (100% compatíveis com Android Hermes + Web) */}
        {styleId === 'crt_terminal' && (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            {[10, 20, 30, 40, 50].map((top) => (
              <View
                key={top}
                style={[
                  miniPreviewStyles.scanline,
                  {
                    top,
                    backgroundColor: hexToRgba(previewColors.primary, isDark ? 0.16 : 0.14),
                  },
                ]}
              />
            ))}
          </View>
        )}

        {styleId === 'caderno_campo' && (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            {[16, 31, 46].map((top) => (
              <View
                key={`h-${top}`}
                style={[
                  miniPreviewStyles.gridH,
                  {
                    top,
                    backgroundColor: hexToRgba(previewColors.border, isDark ? 0.25 : 0.4),
                  },
                ]}
              />
            ))}
            {['18%', '36%', '54%', '72%', '90%'].map((left) => (
              <View
                key={`v-${left}`}
                style={[
                  miniPreviewStyles.gridV,
                  {
                    left: left as any,
                    backgroundColor: hexToRgba(previewColors.border, isDark ? 0.25 : 0.4),
                  },
                ]}
              />
            ))}
          </View>
        )}

        {styleId === 'hud_tatico' && (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <View style={[miniPreviewStyles.bracketTL, { borderColor: previewColors.primary }]} />
            <View style={[miniPreviewStyles.bracketTR, { borderColor: previewColors.primary }]} />
            <View style={[miniPreviewStyles.bracketBL, { borderColor: previewColors.primary }]} />
            <View style={[miniPreviewStyles.bracketBR, { borderColor: previewColors.primary }]} />
          </View>
        )}

        {(styleId === 'art_deco' || styleId === 'grimorio_oculto') && (
          <View
            pointerEvents="none"
            style={[
              miniPreviewStyles.innerInsetFrame,
              {
                borderColor: hexToRgba(previewColors.primary, 0.4),
                borderRadius: Math.max(outerRadius - 2, 0),
              },
            ]}
          />
        )}

        {/* Mini Header Bar */}
        <View
          style={[
            miniPreviewStyles.headerBar,
            {
              backgroundColor: headerBg,
              borderRadius: headerRadius,
            },
          ]}
        >
          <View
            style={[
              miniPreviewStyles.headerDot,
              {
                backgroundColor: headerDotColor,
                borderRadius: isSharp ? 1 : 99,
              },
            ]}
          />
          <View
            style={[
              miniPreviewStyles.headerLine,
              {
                backgroundColor: headerBarColor,
                borderRadius: isSharp ? 0 : 99,
              },
            ]}
          />
        </View>

        {/* Mini Row de Cards */}
        <View style={miniPreviewStyles.cardsRow}>
          <View
            style={[
              miniPreviewStyles.miniCard,
              {
                backgroundColor: hexToRgba(previewColors.primary, isDark ? 0.18 : 0.14),
                borderColor: hexToRgba(previewColors.primary, isDark ? 0.6 : 0.48),
                borderRadius: miniCardRadius,
                borderWidth: cardBorderWidth,
                borderStyle: cardBorderStyle,
                borderLeftWidth: isLeftAccentCard ? 2.5 : cardBorderWidth,
              },
            ]}
          />
          <View
            style={[
              miniPreviewStyles.miniCard,
              {
                backgroundColor: hexToRgba(previewColors.accent, isDark ? 0.16 : 0.13),
                borderColor: hexToRgba(previewColors.accent, isDark ? 0.52 : 0.42),
                borderRadius: miniCardRadius,
                borderWidth: cardBorderWidth,
                borderStyle: cardBorderStyle,
                borderLeftWidth: isLeftAccentCard ? 2.5 : cardBorderWidth,
              },
            ]}
          />
          {styleId === 'foco_tatico' && (
            <View
              style={[
                miniPreviewStyles.miniCard,
                {
                  backgroundColor: hexToRgba(previewColors.textMuted, isDark ? 0.18 : 0.14),
                  borderColor: hexToRgba(previewColors.border, 0.9),
                  borderRadius: miniCardRadius,
                  borderWidth: 1,
                },
              ]}
            />
          )}
        </View>

        {/* Mini Bottom Bar */}
        {previewTokens.flags.useFloatingTabBar ? (
          <View
            style={[
              miniPreviewStyles.floatingBottomPill,
              {
                backgroundColor: hexToRgba(previewColors.primary, 0.22),
                borderColor: hexToRgba(previewColors.primary, 0.55),
              },
            ]}
          />
        ) : (
          <View
            style={[
              miniPreviewStyles.bottomBarLine,
              {
                height: styleId === 'neo_brutal' ? 2.5 : 1.5,
                backgroundColor:
                  styleId === 'neo_brutal'
                    ? previewColors.primary
                    : hexToRgba(previewColors.border, 0.85),
              },
            ]}
          />
        )}
      </View>
    );
  }
);

const miniPreviewStyles = StyleSheet.create({
  frame: {
    height: 62,
    width: '100%',
    padding: 6,
    gap: 5,
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  scanline: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
  },
  gridH: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
  },
  gridV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1,
  },
  bracketTL: {
    position: 'absolute',
    top: 2,
    left: 2,
    width: 6,
    height: 6,
    borderTopWidth: 1.5,
    borderLeftWidth: 1.5,
  },
  bracketTR: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 6,
    height: 6,
    borderTopWidth: 1.5,
    borderRightWidth: 1.5,
  },
  bracketBL: {
    position: 'absolute',
    bottom: 2,
    left: 2,
    width: 6,
    height: 6,
    borderBottomWidth: 1.5,
    borderLeftWidth: 1.5,
  },
  bracketBR: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 6,
    height: 6,
    borderBottomWidth: 1.5,
    borderRightWidth: 1.5,
  },
  innerInsetFrame: {
    position: 'absolute',
    top: 2.5,
    bottom: 2.5,
    left: 2.5,
    right: 2.5,
    borderWidth: 0.75,
  },
  headerBar: {
    height: 11,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 5,
    gap: 4,
  },
  headerDot: {
    width: 4.5,
    height: 4.5,
  },
  headerLine: {
    height: 3.5,
    width: '42%',
  },
  cardsRow: {
    flexDirection: 'row',
    gap: 5,
    flex: 1,
  },
  miniCard: {
    flex: 1,
  },
  floatingBottomPill: {
    width: '64%',
    height: 4,
    borderRadius: 99,
    alignSelf: 'center',
    borderWidth: 0.75,
  },
  bottomBarLine: {
    width: '100%',
  },
});

interface ThemeSelectorModalProps {
  visible: boolean;
  onClose: () => void;
}

export const ThemeSelectorModal: React.FC<ThemeSelectorModalProps> = ({ visible, onClose }) => {
  const {
    themeId,
    baseThemeId,
    colorMode,
    visualStyleId,
    visualStyle,
    availableVisualStyles,
    setBaseThemeId,
    setColorMode,
    setVisualStyleId,
    colors,
    isDark,
  } = useTheme();
  const { openManual } = useApp();
  const insets = useSafeAreaInsets();
  const styles = useThemedStyles(createStyles);

  useWebEscapeClose(visible, onClose);

  // Intercepta botão físico de retorno no Android
  useEffect(() => {
    if (Platform.OS === 'web' || typeof document !== 'undefined' || !visible) return;
    const onBackPress = () => {
      onClose();
      return true;
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => sub.remove();
  }, [visible, onClose]);

  const displayedThemes = useMemo(() => getThemesByMode(colorMode), [colorMode]);

  const stylePreviewMap = useMemo(() => {
    const activeBaseTheme = getThemeVariant(baseThemeId, colorMode);
    const map = {} as Record<
      VisualStyleId,
      { colors: ThemeColors; tokens: VisualStyleTokens }
    >;
    for (const styleDef of availableVisualStyles) {
      const previewColors = resolveStyledThemeColors(activeBaseTheme, styleDef.id);
      const previewTokens = resolveVisualStyleTokens(
        activeBaseTheme,
        previewColors,
        styleDef.id,
        true
      );
      map[styleDef.id] = { colors: previewColors, tokens: previewTokens };
    }
    return map;
  }, [availableVisualStyles, baseThemeId, colorMode]);

  if (!visible) return null;

  const getThemeIcon = (baseOrId: string) => {
    switch (baseOrId) {
      case 'padrao':
        return colorMode === 'light' ? 'sunny' : 'moon';
      case 'dark':
        return 'moon';
      case 'light':
        return 'sunny';
      case 'sangue':
        return 'water';
      case 'morte':
        return 'skull';
      case 'conhecimento':
        return 'eye';
      case 'energia':
      case 'purple':
        return 'flash';
      case 'medo':
        return 'flame';
      case 'sobrevivente':
        return 'rainy';
      case 'cris':
        return 'terminal';
      case 'tenebris':
        return 'planet';
      case 'santo_berco':
        return 'hourglass';
      default:
        return 'color-palette';
    }
  };

  const activeSegmentTextColor =
    isDark && colors.primary.toUpperCase() === '#D4D4D8' ? '#09090B' : '#FFFFFF';

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={[styles.overlay, { paddingTop: Math.max(insets.top, 14), paddingBottom: Math.max(insets.bottom, 14) }]}>
          <TouchableWithoutFeedback>
            <View style={styles.container}>
              {/* Cabeçalho */}
              <View style={styles.header}>
                <View style={styles.headerTitleWrap}>
                  <View style={styles.iconBadge}>
                    <Ionicons name="color-palette" size={20} color={colors.primary} />
                  </View>
                  <View style={{ flexShrink: 1 }}>
                    <Text style={styles.title}>Aparência & Temas</Text>
                    <Text style={styles.subtitle}>Escolha o estilo visual, elemento e modo Escuro ou Claro</Text>
                  </View>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <TouchableOpacity
                    onPress={() => {
                      onClose();
                      openManual('themes');
                    }}
                    style={styles.closeBtn}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    accessibilityRole="button"
                    accessibilityLabel="Manual dos Temas"
                  >
                    <Ionicons name="help-circle-outline" size={20} color={colors.primary} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={onClose}
                    style={styles.closeBtn}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    accessibilityRole="button"
                    accessibilityLabel="Fechar seletor de temas"
                  >
                    <Ionicons name="close" size={22} color={colors.textSecondary} />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Seletor Segmentado: Modo Escuro / Claro (fixo no topo) */}
              <View testID="theme-mode-switcher" style={styles.modeSwitcher}>
                <TouchableOpacity
                  testID="theme-mode-dark"
                  onPress={() => setColorMode('dark')}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityState={{ selected: colorMode === 'dark' }}
                  accessibilityLabel="Modo Escuro"
                  style={[
                    styles.modeSwitcherBtn,
                    colorMode === 'dark' && {
                      backgroundColor: colors.primary,
                      borderColor: colors.primary,
                    },
                  ]}
                >
                  <Ionicons
                    name="moon"
                    size={15}
                    color={colorMode === 'dark' ? activeSegmentTextColor : colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.modeSwitcherText,
                      { color: colorMode === 'dark' ? activeSegmentTextColor : colors.textSecondary },
                    ]}
                  >
                    Escuro
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  testID="theme-mode-light"
                  onPress={() => setColorMode('light')}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityState={{ selected: colorMode === 'light' }}
                  accessibilityLabel="Modo Claro"
                  style={[
                    styles.modeSwitcherBtn,
                    colorMode === 'light' && {
                      backgroundColor: colors.primary,
                      borderColor: colors.primary,
                    },
                  ]}
                >
                  <Ionicons
                    name="sunny"
                    size={15}
                    color={colorMode === 'light' ? activeSegmentTextColor : colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.modeSwitcherText,
                      { color: colorMode === 'light' ? activeSegmentTextColor : colors.textSecondary },
                    ]}
                  >
                    Claro
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Área rolável com ambas as grades padronizadas em 2 colunas */}
              <ScrollView contentContainerStyle={styles.scrollList} showsVerticalScrollIndicator={false}>
                {/* Seletor de Cor do Tema (grade 2 colunas) */}
                <View style={styles.styleSection} testID="theme-color-grid">
                  <Text style={styles.sectionLabel}>
                    Cor do Tema ({displayedThemes.length})
                  </Text>
                  <View style={styles.styleGrid}>
                    {displayedThemes.map((item: ThemeDefinition) => {
                      const isSelected = item.id === themeId || item.baseId === baseThemeId;
                      const baseKey = item.baseId || item.id;
                      const itemIcon = getThemeIcon(baseKey);
                      const elemSymbolUri = ELEMENTAL_THEME_IDS.has(baseKey)
                        ? resolveElementSymbolUri(baseKey, item.isDark ? 'onDark' : 'onLight')
                        : undefined;
                      const checkColor = item.id === 'morte' ? '#09090B' : '#FFFFFF';

                      return (
                        <TouchableOpacity
                          key={item.id}
                          testID={`theme-option-${item.id}`}
                          style={[
                            styles.styleCard,
                            isSelected && {
                              borderColor: item.colors.primary,
                              borderWidth: 1.5,
                              backgroundColor: colors.surfaceHighlight,
                            },
                          ]}
                          activeOpacity={0.82}
                          onPress={() => {
                            if (item.baseId) {
                              setBaseThemeId(item.baseId);
                            }
                          }}
                          accessibilityRole="button"
                          accessibilityState={{ selected: isSelected }}
                          accessibilityLabel={`Tema ${item.name} (${item.isDark ? 'Escuro' : 'Claro'})`}
                        >
                          <View style={styles.styleCardTop}>
                            <View style={styles.themeCardMiniLeft}>
                              <View
                                style={[
                                  styles.themeIconBoxMini,
                                  {
                                    backgroundColor: item.colors.primarySoft,
                                    borderColor: item.colors.primary,
                                  },
                                ]}
                              >
                                {elemSymbolUri ? (
                                  <Image
                                    source={{ uri: elemSymbolUri }}
                                    style={{ width: 16, height: 16 }}
                                    resizeMode="contain"
                                    testID={`theme-element-symbol-${baseKey}`}
                                  />
                                ) : (
                                  <Ionicons name={itemIcon as any} size={13} color={item.colors.primary} />
                                )}
                              </View>
                              <View style={styles.swatchesMini}>
                                {item.previewColors.map((hex, idx) => (
                                  <View
                                    key={idx}
                                    style={[
                                      styles.swatchDotMini,
                                      { backgroundColor: hex, borderColor: colors.border },
                                    ]}
                                  />
                                ))}
                              </View>
                            </View>

                            <View
                              style={[
                                styles.radioCircleMini,
                                isSelected && {
                                  borderColor: item.colors.primary,
                                  backgroundColor: item.colors.primary,
                                },
                              ]}
                            >
                              {isSelected && <Ionicons name="checkmark" size={11} color={checkColor} />}
                            </View>
                          </View>

                          <Text style={styles.styleCardTitle} numberOfLines={1}>
                            {item.name}
                          </Text>
                          <Text style={styles.styleCardSub} numberOfLines={1}>
                            {item.subtitle}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                {/* Seletor de Estilo da Interface (mesma grade 2 colunas com prévia) */}
                <View style={styles.styleSection} testID="visual-style-switcher">
                  <View style={styles.sectionHeaderRow}>
                    <Text style={styles.sectionLabelInline}>
                      Estilo da Interface ({availableVisualStyles.length})
                    </Text>
                    <Text style={styles.sectionComboHint}>
                      {availableVisualStyles.length * displayedThemes.length * 2} combinações
                    </Text>
                  </View>
                  <View style={styles.styleGrid}>
                    {availableVisualStyles.map((styleDef: VisualStyleDefinition) => {
                      const isActive = styleDef.id === visualStyleId;
                      const previewEntry = stylePreviewMap[styleDef.id];
                      return (
                        <TouchableOpacity
                          key={styleDef.id}
                          testID={`visual-style-option-${styleDef.id}`}
                          activeOpacity={0.82}
                          onPress={() => setVisualStyleId(styleDef.id)}
                          accessibilityRole="button"
                          accessibilityState={{ selected: isActive }}
                          accessibilityLabel={`Estilo visual ${styleDef.name}`}
                          style={[
                            styles.styleCard,
                            isActive && {
                              borderColor: colors.primary,
                              backgroundColor: colors.primarySoft,
                              borderWidth: 1.5,
                            },
                          ]}
                        >
                          {previewEntry && (
                            <StyleMiniPreview
                              styleId={styleDef.id}
                              previewColors={previewEntry.colors}
                              previewTokens={previewEntry.tokens}
                              isDark={colorMode === 'dark'}
                            />
                          )}

                          <View style={styles.styleCardMetaRow}>
                            <View style={styles.styleCardMetaLeft}>
                              <Ionicons
                                name={styleDef.icon as any}
                                size={13}
                                color={isActive ? colors.primary : colors.textSecondary}
                              />
                              <View
                                style={[
                                  styles.styleBadge,
                                  {
                                    borderColor: isActive ? colors.primary : colors.border,
                                    backgroundColor: isActive ? colors.surface : colors.surfaceElevated,
                                  },
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.styleBadgeText,
                                    { color: isActive ? colors.primary : colors.textMuted },
                                  ]}
                                  numberOfLines={1}
                                >
                                  {styleDef.badge}
                                </Text>
                              </View>
                            </View>

                            {isActive && (
                              <View
                                testID={`visual-style-active-badge-${styleDef.id}`}
                                style={[
                                  styles.styleActivePill,
                                  { backgroundColor: colors.primary },
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.styleActivePillText,
                                    { color: visualStyle.surfaces.onPrimary },
                                  ]}
                                >
                                  Ativo
                                </Text>
                              </View>
                            )}
                          </View>

                          <Text
                            style={[
                              styles.styleCardPreviewTitle,
                              { color: isActive ? colors.primary : colors.text },
                            ]}
                            numberOfLines={1}
                          >
                            {styleDef.shortName}
                          </Text>
                          <Text style={styles.styleCardPreviewSub} numberOfLines={2}>
                            {styleDef.subtitle}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                <View style={styles.footerNote}>
                  <Ionicons name="sparkles-outline" size={15} color={colors.textMuted} />
                  <Text style={styles.footerNoteText}>
                    Todos os {availableVisualStyles.length} estilos visuais e os {displayedThemes.length} temas (Escuro/Claro) possuem fundo em gradiente atmosférico e são salvos automaticamente.
                  </Text>
                </View>
              </ScrollView>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

const createStyles = (colors: ThemeColors, isDark: boolean, visualStyle: VisualStyleTokens) => {
  const isGlass = visualStyle.id === 'cris_glass';
  return StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.72)',
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 14,
      paddingVertical: 18,
    },
    container: {
      width: '100%',
      maxWidth: 540,
      maxHeight: '90%',
      backgroundColor: isGlass ? visualStyle.surfaces.cardBg : colors.surface,
      borderRadius: visualStyle.radii.modal,
      borderWidth: 1,
      borderColor: visualStyle.surfaces.borderStrong,
      ...(isGlass
        ? {
            borderTopColor: isDark ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.75)',
          }
        : {}),
      ...(Platform.OS === 'web' && visualStyle.surfaces.webBackdropBlur
        ? ({ backdropFilter: visualStyle.surfaces.webBackdropBlur } as any)
        : {}),
      padding: 16,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.4,
      shadowRadius: 20,
      elevation: 20,
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      paddingBottom: 10,
    },
    headerTitleWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      flex: 1,
      minWidth: 0,
    },
    iconBadge: {
      width: 38,
      height: 38,
      borderRadius: visualStyle.radii.button,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: {
      fontSize: 18,
      fontWeight: '800',
      color: colors.text,
      fontFamily: visualStyle.fonts.display,
    },
    subtitle: {
      fontSize: 11.5,
      color: colors.textSecondary,
      marginTop: 2,
    },
    closeBtn: {
      padding: 6,
      borderRadius: visualStyle.radii.button,
      backgroundColor: colors.surfaceElevated,
    },
    styleSection: {
      marginBottom: 10,
    },
    sectionLabel: {
      fontSize: 11,
      fontWeight: '800',
      color: colors.textMuted,
      textTransform: 'uppercase',
      letterSpacing: 0.7,
      marginBottom: 6,
      fontFamily: visualStyle.fonts.mono,
    },
    sectionHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
      marginBottom: 6,
    },
    sectionLabelInline: {
      fontSize: 11,
      fontWeight: '800',
      color: colors.textMuted,
      textTransform: 'uppercase',
      letterSpacing: 0.7,
      fontFamily: visualStyle.fonts.mono,
    },
    sectionComboHint: {
      fontSize: 10.5,
      fontWeight: '600',
      color: colors.textSecondary,
      fontFamily: visualStyle.fonts.mono,
    },
    styleGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    styleCard: {
      width: '48.6%',
      flexGrow: 1,
      padding: 9,
      borderRadius: visualStyle.radii.cardCompact,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 5,
    },
    styleCardTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 4,
      marginBottom: 2,
    },
    styleCardMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 4,
    },
    styleCardMetaLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      flexShrink: 1,
      minWidth: 0,
    },
    styleActivePill: {
      paddingHorizontal: 6,
      paddingVertical: 1.5,
      borderRadius: 999,
      flexShrink: 0,
    },
    styleActivePillText: {
      fontSize: 9.5,
      fontWeight: '900',
      letterSpacing: 0.2,
    },
    styleCardPreviewTitle: {
      fontSize: 13,
      fontWeight: '800',
      fontFamily: visualStyle.fonts.display,
    },
    styleCardPreviewSub: {
      fontSize: 10.5,
      color: colors.textSecondary,
      lineHeight: 13.5,
    },
    styleBadge: {
      paddingHorizontal: 5,
      paddingVertical: 1,
      borderRadius: visualStyle.radii.badge,
      borderWidth: 1,
      flexShrink: 1,
    },
    styleBadgeText: {
      fontSize: 9,
      fontWeight: '800',
    },
    styleCardTitle: {
      fontSize: 12.5,
      fontWeight: '800',
      color: colors.text,
      fontFamily: visualStyle.fonts.display,
    },
    styleCardSub: {
      fontSize: 10,
      color: colors.textSecondary,
    },
    themeCardMiniLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      flex: 1,
      minWidth: 0,
    },
    themeIconBoxMini: {
      width: 24,
      height: 24,
      borderRadius: Math.min(visualStyle.radii.button, 6),
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    swatchesMini: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      flexShrink: 1,
    },
    swatchDotMini: {
      width: 10,
      height: 10,
      borderRadius: 5,
      borderWidth: 1,
    },
    radioCircleMini: {
      width: 16,
      height: 16,
      borderRadius: 8,
      borderWidth: 1.5,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    modeSwitcher: {
      flexDirection: 'row',
      gap: 8,
      padding: 4,
      borderRadius: visualStyle.radii.button,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 10,
    },
    modeSwitcherBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 8,
      borderRadius: Math.max(visualStyle.radii.button - 2, 0),
      borderWidth: 1,
      borderColor: 'transparent',
    },
    modeSwitcherText: {
      fontSize: 13,
      fontWeight: '800',
    },
    scrollList: {
      paddingBottom: 8,
      gap: 10,
    },
    themeCard: {
      backgroundColor: colors.surfaceElevated,
      borderRadius: visualStyle.radii.card,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 13,
      gap: 7,
    },
    cardTopRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    cardInfoLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      flex: 1,
    },
    themeIconBox: {
      width: 36,
      height: 36,
      borderRadius: visualStyle.radii.button,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    textWrap: {
      flex: 1,
    },
    nameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      flexWrap: 'wrap',
    },
    themeName: {
      fontSize: 15,
      fontWeight: '800',
      color: colors.text,
      fontFamily: visualStyle.fonts.display,
    },
    modeBadge: {
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: visualStyle.radii.badge,
    },
    modeBadgeText: {
      fontSize: 10,
      fontWeight: '700',
    },
    themeSubtitle: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 1,
    },
    radioCircle: {
      width: 22,
      height: 22,
      borderRadius: 11,
      borderWidth: 2,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    themeDescription: {
      fontSize: 12,
      lineHeight: 17,
      color: colors.textSecondary,
    },
    paletteRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      marginTop: 2,
    },
    paletteLabel: {
      fontSize: 11,
      color: colors.textMuted,
      fontWeight: '600',
    },
    swatches: {
      flexDirection: 'row',
      gap: 6,
    },
    swatchCircle: {
      width: 18,
      height: 18,
      borderRadius: 9,
      borderWidth: 1.5,
    },
    activeTag: {
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: visualStyle.radii.badge,
      borderWidth: 1,
    },
    activeTagText: {
      fontSize: 10,
      fontWeight: '900',
      letterSpacing: 0.5,
    },
    footerNote: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: colors.surfaceHighlight,
      borderRadius: visualStyle.radii.cardCompact,
      padding: 10,
      marginTop: 6,
    },
    footerNoteText: {
      fontSize: 11,
      color: colors.textMuted,
      flex: 1,
      lineHeight: 15,
    },
  });
};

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
  getThemesByMode,
  ThemeColors,
  ThemeDefinition,
  useTheme,
  useThemedStyles,
  VisualStyleDefinition,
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

                {/* Seletor de Estilo da Interface (mesma grade 2 colunas) */}
                <View style={styles.styleSection} testID="visual-style-switcher">
                  <Text style={styles.sectionLabel}>
                    Estilo da Interface ({availableVisualStyles.length})
                  </Text>
                  <View style={styles.styleGrid}>
                    {availableVisualStyles.map((styleDef: VisualStyleDefinition) => {
                      const isActive = styleDef.id === visualStyleId;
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
                          <View style={styles.styleCardTop}>
                            <Ionicons
                              name={styleDef.icon as any}
                              size={15}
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
                          <Text
                            style={[
                              styles.styleCardTitle,
                              isActive && { color: colors.text },
                            ]}
                            numberOfLines={1}
                          >
                            {styleDef.shortName}
                          </Text>
                          <Text style={styles.styleCardSub} numberOfLines={1}>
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
      padding: 18,
    },
    container: {
      width: '100%',
      maxWidth: 500,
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
      padding: 18,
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
    styleGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    styleCard: {
      width: '48.6%',
      flexGrow: 1,
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: visualStyle.radii.cardCompact,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 2,
    },
    styleCardTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 4,
      marginBottom: 2,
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

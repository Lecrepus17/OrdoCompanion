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
import { getThemesByMode, ThemeColors, ThemeDefinition, useTheme, useThemedStyles } from '../theme';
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
  const { themeId, baseThemeId, colorMode, setBaseThemeId, setColorMode, colors, isDark } = useTheme();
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
                    <Text style={styles.subtitle}>Escolha o elemento e o modo Escuro ou Claro</Text>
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

              {/* Seletor Segmentado: Modo Escuro / Claro */}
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

              {/* Lista de Temas */}
              <ScrollView contentContainerStyle={styles.scrollList} showsVerticalScrollIndicator={false}>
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
                        styles.themeCard,
                        isSelected && {
                          borderColor: item.colors.primary,
                          borderWidth: 2,
                          backgroundColor: colors.surfaceHighlight,
                        },
                      ]}
                      activeOpacity={0.8}
                      onPress={() => {
                        if (item.baseId) {
                          setBaseThemeId(item.baseId);
                        }
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      accessibilityLabel={`Tema ${item.name} (${item.isDark ? 'Escuro' : 'Claro'})`}
                    >
                      <View style={styles.cardTopRow}>
                        <View style={styles.cardInfoLeft}>
                          <View
                            style={[
                              styles.themeIconBox,
                              {
                                backgroundColor: item.colors.primarySoft,
                                borderColor: item.colors.primary,
                              },
                            ]}
                          >
                            {elemSymbolUri ? (
                              <Image
                                source={{ uri: elemSymbolUri }}
                                style={{ width: 22, height: 22 }}
                                resizeMode="contain"
                                testID={`theme-element-symbol-${baseKey}`}
                              />
                            ) : (
                              <Ionicons name={itemIcon as any} size={18} color={item.colors.primary} />
                            )}
                          </View>
                          <View style={styles.textWrap}>
                            <View style={styles.nameRow}>
                              <Text style={styles.themeName}>{item.name}</Text>
                              <View
                                style={[
                                  styles.modeBadge,
                                  {
                                    backgroundColor: item.isDark
                                      ? 'rgba(0,0,0,0.4)'
                                      : item.colors.primarySoft,
                                  },
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.modeBadgeText,
                                    { color: item.isDark ? '#E4E4E7' : item.colors.primary },
                                  ]}
                                >
                                  {item.isDark ? 'Escuro' : 'Claro'}
                                </Text>
                              </View>
                            </View>
                            <Text style={styles.themeSubtitle}>{item.subtitle}</Text>
                          </View>
                        </View>

                        {/* Indicador de Seleção */}
                        <View
                          style={[
                            styles.radioCircle,
                            isSelected && {
                              borderColor: item.colors.primary,
                              backgroundColor: item.colors.primary,
                            },
                          ]}
                        >
                          {isSelected && <Ionicons name="checkmark" size={14} color={checkColor} />}
                        </View>
                      </View>

                      <Text style={styles.themeDescription}>{item.description}</Text>

                      {/* Amostras da Paleta (Color Swatches) */}
                      <View style={styles.paletteRow}>
                        <Text style={styles.paletteLabel}>Paleta:</Text>
                        <View style={styles.swatches}>
                          {item.previewColors.map((hex, idx) => (
                            <View
                              key={idx}
                              style={[
                                styles.swatchCircle,
                                { backgroundColor: hex, borderColor: colors.border },
                              ]}
                            />
                          ))}
                        </View>
                        {isSelected && (
                          <View
                            style={[
                              styles.activeTag,
                              { backgroundColor: item.colors.primarySoft, borderColor: item.colors.primary },
                            ]}
                          >
                            <Text style={[styles.activeTagText, { color: item.colors.primary }]}>
                              TEMA ATIVO
                            </Text>
                          </View>
                        )}
                      </View>
                    </TouchableOpacity>
                  );
                })}

                <View style={styles.footerNote}>
                  <Ionicons name="sparkles-outline" size={15} color={colors.textMuted} />
                  <Text style={styles.footerNoteText}>
                    Todos os 6 temas possuem variantes Escuro e Claro salvas automaticamente nas preferências do dispositivo.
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

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.7)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: 18,
    },
    container: {
      width: '100%',
      maxWidth: 480,
      maxHeight: '85%',
      backgroundColor: colors.surface,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 20,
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
      paddingBottom: 12,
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
      borderRadius: 12,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: {
      fontSize: 18,
      fontWeight: '800',
      color: colors.text,
    },
    subtitle: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 2,
    },
    closeBtn: {
      padding: 6,
      borderRadius: 8,
      backgroundColor: colors.surfaceElevated,
    },
    modeSwitcher: {
      flexDirection: 'row',
      gap: 8,
      padding: 4,
      borderRadius: 12,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 12,
    },
    modeSwitcherBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 8,
      borderRadius: 9,
      borderWidth: 1,
      borderColor: 'transparent',
    },
    modeSwitcherText: {
      fontSize: 13,
      fontWeight: '800',
    },
    scrollList: {
      paddingBottom: 8,
      gap: 12,
    },
    themeCard: {
      backgroundColor: colors.surfaceElevated,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
      gap: 8,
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
      borderRadius: 10,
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
    },
    modeBadge: {
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: 6,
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
      borderRadius: 6,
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
      borderRadius: 10,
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

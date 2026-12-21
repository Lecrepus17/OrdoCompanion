import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  FlatList,
  Image,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemeColors, useTheme, useThemedStyles } from '../theme';
import { showAlert } from '../utils/alert';
import { useWebEscapeClose } from '../utils/webKeyboardShortcuts';
import {
  listOfficialRitualSymbols,
  normalizeRitualSymbolKey,
  OfficialSymbolCatalogItem,
  OfficialSymbolSection,
  resolveOfficialRitualSymbol,
} from '../utils/officialRitualSymbols';
import { pickRitualSymbolImage } from '../utils/ritualSymbolImage';
import { HorizontalScrollView } from './HorizontalScrollView';

export interface RitualSymbolPickerModalProps {
  visible: boolean;
  onClose: () => void;
  currentValue?: string;
  ritualName?: string;
  ritualElement?: string;
  onSelectSymbol: (value: string | undefined) => void;
}

const SECTION_TABS: Array<{ id: OfficialSymbolSection; label: string }> = [
  { id: 'rituals', label: 'Rituais' },
  { id: 'elements', label: 'Elementos & Geral' },
  { id: 'invocations', label: 'Invocações' },
];

export const RitualSymbolPickerModal: React.FC<RitualSymbolPickerModalProps> = ({
  visible,
  onClose,
  currentValue,
  ritualName,
  ritualElement,
  onSelectSymbol,
}) => {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();

  const [activeTab, setActiveTab] = useState<OfficialSymbolSection>('rituals');
  const [searchQuery, setSearchQuery] = useState('');
  const [uploading, setUploading] = useState(false);

  useWebEscapeClose(visible, onClose);

  useEffect(() => {
    if (Platform.OS !== 'android' || !visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [visible, onClose]);

  useEffect(() => {
    if (visible) {
      setSearchQuery('');
    }
  }, [visible]);

  const ritualItems = useMemo(() => listOfficialRitualSymbols('rituals'), []);
  const elementItems = useMemo(() => listOfficialRitualSymbols('elements'), []);
  const invocationItems = useMemo(() => listOfficialRitualSymbols('invocations'), []);

  const countsByTab: Record<OfficialSymbolSection, number> = {
    rituals: ritualItems.length,
    elements: elementItems.length,
    invocations: invocationItems.length,
  };

  const activeItems = useMemo(() => {
    const source =
      activeTab === 'rituals'
        ? ritualItems
        : activeTab === 'elements'
        ? elementItems
        : invocationItems;
    const q = normalizeRitualSymbolKey(searchQuery);
    if (!q) return source;
    return source.filter((item) =>
      normalizeRitualSymbolKey(`${item.label} ${item.key}`).includes(q)
    );
  }, [activeTab, ritualItems, elementItems, invocationItems, searchQuery]);

  const autoPreview = useMemo(
    () =>
      resolveOfficialRitualSymbol(
        { name: ritualName, element: ritualElement },
        isDark ? 'onDark' : 'onLight'
      ),
    [ritualName, ritualElement, isDark]
  );

  const numColumns = windowWidth >= 760 ? 5 : windowWidth >= 480 ? 4 : 3;
  const isCompactLandscape = windowWidth > windowHeight && windowHeight < 500;

  if (!visible) return null;

  const handleUploadFromDevice = async () => {
    try {
      setUploading(true);
      const res = await pickRitualSymbolImage();
      if (res.cancelled) return;
      if (!res.ok || !res.dataUri) {
        showAlert(
          'Símbolo do Ritual',
          res.reason || 'Não foi possível carregar a imagem selecionada.'
        );
        return;
      }
      onSelectSymbol(res.dataUri);
      onClose();
    } finally {
      setUploading(false);
    }
  };

  const handleResetAuto = () => {
    onSelectSymbol(undefined);
    onClose();
  };

  const renderTile = ({ item }: { item: OfficialSymbolCatalogItem }) => {
    const isSelected = currentValue === item.ref;
    const thumbUri = isDark ? item.onDark : item.onLight;

    return (
      <TouchableOpacity
        style={[
          styles.symbolTile,
          isSelected && {
            borderColor: colors.primary,
            backgroundColor: colors.primarySoft,
          },
        ]}
        onPress={() => {
          onSelectSymbol(item.ref);
          onClose();
        }}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel={`Selecionar símbolo ${item.label}`}
        testID={`symbol-picker-item-${item.section}-${item.key}`}
      >
        <View style={styles.symbolThumbBox}>
          <Image
            source={{ uri: thumbUri }}
            style={styles.symbolThumbImg}
            resizeMode="contain"
          />
        </View>
        <Text
          style={[
            styles.symbolTileLabel,
            isSelected && { color: colors.primary },
          ]}
          numberOfLines={2}
        >
          {item.label}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View
        style={[
          styles.overlay,
          {
            paddingTop: Math.max(insets.top, Platform.OS === 'android' ? 20 : 12),
            paddingBottom: Math.max(insets.bottom, 12),
          },
        ]}
      >
        <View
          style={[
            styles.modalBox,
            {
              maxWidth: windowWidth >= 760 ? 740 : 540,
              height: isCompactLandscape ? '96%' : '88%',
            },
          ]}
          testID="ritual-symbol-picker-modal"
        >
          {/* Cabeçalho */}
          <View style={styles.header}>
            <View style={{ flex: 1, marginRight: 10 }}>
              <View style={styles.headerTitleRow}>
                <Ionicons name="shapes-outline" size={19} color={colors.primary} />
                <Text style={styles.headerTitle} numberOfLines={1}>
                  Galeria de Símbolos
                </Text>
              </View>
              <Text style={styles.headerSub} numberOfLines={1}>
                {ritualName
                  ? `Escolha um símbolo oficial para "${ritualName}" ou envie uma imagem`
                  : 'Símbolos oficiais de Ordem Paranormal ou upload do aparelho'}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              accessibilityRole="button"
              accessibilityLabel="Fechar galeria de símbolos"
              testID="symbol-picker-close-btn"
            >
              <Ionicons name="close" size={20} color={colors.text} />
            </TouchableOpacity>
          </View>

          {/* Ações Rápidas: Upload do Aparelho e Voltar ao Automático */}
          <View style={styles.actionsBar}>
            <TouchableOpacity
              style={styles.uploadBtn}
              onPress={handleUploadFromDevice}
              disabled={uploading}
              testID="symbol-picker-upload-btn"
            >
              {uploading ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <>
                  <Ionicons name="cloud-upload-outline" size={15} color="#FFF" />
                  <Text style={styles.uploadBtnText}>Enviar do Aparelho</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.resetBtn,
                !currentValue && {
                  borderColor: colors.primary,
                  backgroundColor: colors.primarySoft,
                },
              ]}
              onPress={handleResetAuto}
              testID="symbol-picker-reset-auto-btn"
            >
              {autoPreview.uri ? (
                <Image
                  source={{ uri: autoPreview.uri }}
                  style={styles.resetAutoMiniIcon}
                  resizeMode="contain"
                />
              ) : (
                <Ionicons
                  name="sparkles-outline"
                  size={14}
                  color={!currentValue ? colors.primary : colors.textSecondary}
                />
              )}
              <Text
                style={[
                  styles.resetBtnText,
                  !currentValue && { color: colors.primary },
                ]}
              >
                Usar Automático
              </Text>
            </TouchableOpacity>
          </View>

          {/* Busca + Abas */}
          <View style={styles.controlsWrap}>
            <View style={styles.searchWrap}>
              <Ionicons name="search-outline" size={15} color={colors.textMuted} />
              <TextInput
                style={styles.searchInput}
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Buscar símbolo (ex.: Cinerária, Sangue, Pacto)..."
                placeholderTextColor={colors.textMuted}
                testID="symbol-picker-search-input"
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Ionicons name="close-circle" size={16} color={colors.textMuted} />
                </TouchableOpacity>
              )}
            </View>

            <HorizontalScrollView compact indicatorPaddingHorizontal={12}
              contentContainerStyle={styles.tabsRow}
            >
              {SECTION_TABS.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <TouchableOpacity
                    key={tab.id}
                    style={[styles.tabPill, isActive && styles.tabPillActive]}
                    onPress={() => setActiveTab(tab.id)}
                    testID={`symbol-picker-tab-${tab.id}`}
                  >
                    <Text
                      style={[
                        styles.tabPillText,
                        isActive && styles.tabPillTextActive,
                      ]}
                    >
                      {tab.label} ({countsByTab[tab.id]})
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </HorizontalScrollView>
          </View>

          {/* Grade de Símbolos */}
          <FlatList
            key={`cols-${numColumns}`}
            data={activeItems}
            keyExtractor={(item) => item.ref}
            numColumns={numColumns}
            renderItem={renderTile}
            initialNumToRender={70}
            maxToRenderPerBatch={70}
            windowSize={21}
            contentContainerStyle={styles.gridContent}
            columnWrapperStyle={styles.gridRow}
            ListEmptyComponent={
              <View style={styles.emptyBox}>
                <Ionicons name="search" size={24} color={colors.textMuted} />
                <Text style={styles.emptyText}>
                  Nenhum símbolo encontrado nesta aba para "{searchQuery}".
                </Text>
              </View>
            }
          />
        </View>
      </View>
    </Modal>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.8)',
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 10,
    },
    modalBox: {
      width: '100%',
      backgroundColor: colors.surface,
      borderRadius: 16,
      borderWidth: 1.5,
      borderColor: colors.border,
      overflow: 'hidden',
      flexDirection: 'column',
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 14,
      paddingVertical: 11,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    headerTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },
    headerTitle: {
      color: colors.text,
      fontSize: 16,
      fontWeight: '800',
      flexShrink: 1,
    },
    headerSub: {
      color: colors.textSecondary,
      fontSize: 11.5,
      marginTop: 2,
    },
    closeBtn: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: colors.surfaceElevated,
      alignItems: 'center',
      justifyContent: 'center',
    },
    actionsBar: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      paddingHorizontal: 12,
      paddingVertical: 9,
      backgroundColor: colors.surfaceElevated,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    uploadBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 9,
      backgroundColor: colors.primary,
    },
    uploadBtnText: {
      color: '#FFFFFF',
      fontSize: 12,
      fontWeight: '800',
    },
    resetBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 11,
      paddingVertical: 7,
      borderRadius: 9,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    resetAutoMiniIcon: {
      width: 16,
      height: 16,
    },
    resetBtnText: {
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: '700',
    },
    controlsWrap: {
      paddingHorizontal: 12,
      paddingTop: 9,
      paddingBottom: 6,
      gap: 8,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    searchWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      paddingHorizontal: 10,
      height: 36,
    },
    searchInput: {
      flex: 1,
      color: colors.text,
      fontSize: 13,
      paddingVertical: 0,
    },
    tabsRow: {
      gap: 7,
      paddingBottom: 2,
    },
    tabPill: {
      paddingHorizontal: 11,
      paddingVertical: 5,
      borderRadius: 14,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    tabPillActive: {
      backgroundColor: colors.primarySoft,
      borderColor: colors.primary,
    },
    tabPillText: {
      color: colors.textSecondary,
      fontSize: 11.5,
      fontWeight: '700',
    },
    tabPillTextActive: {
      color: colors.primary,
      fontWeight: '800',
    },
    gridContent: {
      padding: 12,
      gap: 8,
    },
    gridRow: {
      gap: 8,
    },
    symbolTile: {
      flex: 1,
      minWidth: 0,
      alignItems: 'center',
      padding: 8,
      borderRadius: 10,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1.5,
      borderColor: colors.border,
      gap: 6,
    },
    symbolThumbBox: {
      width: 56,
      height: 56,
      borderRadius: 8,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 4,
    },
    symbolThumbImg: {
      width: '100%',
      height: '100%',
    },
    symbolTileLabel: {
      color: colors.text,
      fontSize: 10.5,
      fontWeight: '700',
      textAlign: 'center',
      lineHeight: 13,
    },
    emptyBox: {
      paddingVertical: 32,
      alignItems: 'center',
      gap: 8,
    },
    emptyText: {
      color: colors.textMuted,
      fontSize: 12.5,
      textAlign: 'center',
    },
  });

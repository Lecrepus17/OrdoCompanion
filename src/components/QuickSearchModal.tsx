import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BackHandler,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../context/AppContext';
import { ThemeColors, useTheme, useThemedStyles } from '../theme';
import { QuickSearchResultItem, searchGlobalQuickItems } from '../utils/quickSearch';
import { useWebEscapeClose } from '../utils/webKeyboardShortcuts';

export interface QuickSearchModalProps {
  visible: boolean;
  onClose: () => void;
}

export const QuickSearchModal: React.FC<QuickSearchModalProps> = ({
  visible,
  onClose,
}) => {
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useThemedStyles(createStyles);

  const {
    entities,
    characters,
    campaigns,
    setActiveCampaignId,
    openEntityPreview,
    openRecordPreview,
  } = useApp();

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<any>(null);

  useWebEscapeClose(visible, onClose);

  useEffect(() => {
    if (visible) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [visible]);

  useEffect(() => {
    if (Platform.OS === 'web' || typeof document !== 'undefined' || !visible) return;
    const onBackPress = () => {
      onClose();
      return true;
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => sub.remove();
  }, [visible, onClose]);

  const results = useMemo(
    () =>
      searchGlobalQuickItems({
        query,
        entities,
        characters,
        campaigns,
      }),
    [query, entities, characters, campaigns]
  );

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  const handleSelectItem = (item: QuickSearchResultItem) => {
    onClose();
    if (item.kind === 'entity' && item.entityId) {
      openEntityPreview(item.entityId);
      return;
    }
    if (item.kind === 'character' && item.characterId) {
      const found = characters.find((c) => c.id === item.characterId);
      if (item.route) {
        router.navigate(item.route as any);
      }
      if (found) {
        openRecordPreview({ target: { kind: 'character', character: found } });
      }
      return;
    }
    if (item.kind === 'campaign' && item.campaignId) {
      setActiveCampaignId(item.campaignId);
    }
    if (item.route) {
      router.navigate(item.route as any);
    }
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View
        style={[
          styles.overlay,
          {
            paddingTop: Math.max(insets.top + 20, 48),
            paddingBottom: Math.max(insets.bottom, 16),
          },
        ]}
      >
        <View style={styles.container} testID="quick-search-modal">
          <View style={styles.searchBar}>
            <Ionicons name="search" size={18} color={colors.primary} />
            <TextInput
              ref={inputRef}
              style={styles.input}
              placeholder="Busca rápida: abas, agentes, campanhas, rituais, armas..."
              placeholderTextColor={colors.textMuted}
              value={query}
              onChangeText={setQuery}
              testID="quick-search-input"
              onKeyPress={(e: any) => {
                const key = e?.nativeEvent?.key;
                if (key === 'ArrowDown' && results.length > 0) {
                  setSelectedIndex((i) => (i + 1) % results.length);
                } else if (key === 'ArrowUp' && results.length > 0) {
                  setSelectedIndex((i) => (i - 1 + results.length) % results.length);
                } else if (key === 'Enter' && results[selectedIndex]) {
                  handleSelectItem(results[selectedIndex]);
                }
              }}
            />
            {Platform.OS === 'web' && (
              <View style={styles.kbdBadge}>
                <Text style={styles.kbdText}>ESC</Text>
              </View>
            )}
            <TouchableOpacity
              onPress={onClose}
              testID="quick-search-close-btn"
              accessibilityRole="button"
              accessibilityLabel="Fechar busca rápida"
            >
              <Ionicons name="close" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.listScroll} contentContainerStyle={styles.listContent}>
            {results.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyText}>Nenhum resultado encontrado para "{query}".</Text>
              </View>
            ) : (
              results.map((item, idx) => {
                const active = idx === selectedIndex;
                return (
                  <TouchableOpacity
                    key={item.id}
                    style={[styles.resultRow, active && styles.resultRowActive]}
                    onPress={() => handleSelectItem(item)}
                    testID={`quick-search-item-${item.id}`}
                  >
                    <View style={styles.resultIcon}>
                      <Ionicons name={item.icon as any} size={17} color={colors.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.resultTitle} numberOfLines={1}>
                        {item.title}
                      </Text>
                      <Text style={styles.resultSub} numberOfLines={1}>
                        {item.subtitle}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.78)',
      alignItems: 'center',
      paddingHorizontal: 14,
    },
    container: {
      width: '100%',
      maxWidth: 640,
      maxHeight: '78%',
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 14,
      overflow: 'hidden',
    },
    searchBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 14,
      paddingVertical: 11,
      backgroundColor: colors.surfaceElevated,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    input: {
      flex: 1,
      color: colors.text,
      fontSize: 14,
      paddingVertical: 3,
    },
    kbdBadge: {
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 5,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
    },
    kbdText: {
      color: colors.textMuted,
      fontSize: 10,
      fontWeight: '800',
    },
    listScroll: {
      maxHeight: 460,
    },
    listContent: {
      padding: 8,
      gap: 4,
    },
    resultRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 10,
      paddingVertical: 9,
      borderRadius: 9,
      borderWidth: 1,
      borderColor: 'transparent',
    },
    resultRowActive: {
      backgroundColor: colors.primarySoft,
      borderColor: colors.primary,
    },
    resultIcon: {
      width: 32,
      height: 32,
      borderRadius: 8,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    resultTitle: {
      color: colors.text,
      fontSize: 14,
      fontWeight: '700',
    },
    resultSub: {
      color: colors.textMuted,
      fontSize: 12,
      marginTop: 1,
    },
    emptyBox: {
      padding: 24,
      alignItems: 'center',
    },
    emptyText: {
      color: colors.textMuted,
      fontSize: 13,
      textAlign: 'center',
    },
  });
}

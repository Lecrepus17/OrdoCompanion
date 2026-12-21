import React, { useEffect, useMemo, useState } from 'react';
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemeColors, useTheme, useThemedStyles } from '../theme';
import {
  getConditionDef,
  summarizeActiveConditions,
  TACTICAL_CONDITIONS,
  TacticalConditionCategory,
  toggleOrEscalateCondition,
} from '../utils/conditionsEffects';
import { HorizontalScrollView } from './HorizontalScrollView';

export interface ConditionsModalProps {
  visible: boolean;
  activeConditionIds: string[];
  onChangeConditions: (nextIds: string[]) => void;
  onClose: () => void;
}

const CATEGORY_FILTERS: Array<{ id: 'all' | TacticalConditionCategory; label: string }> = [
  { id: 'all', label: 'Todas' },
  { id: 'medo', label: 'Medo' },
  { id: 'fadiga', label: 'Fadiga' },
  { id: 'mental', label: 'Mental' },
  { id: 'paralisia', label: 'Paralisia' },
  { id: 'sentidos', label: 'Sentidos' },
  { id: 'fisica', label: 'Física' },
];

function normalizeSearch(s?: string): string {
  return (s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export const ConditionsModal: React.FC<ConditionsModalProps> = ({
  visible,
  activeConditionIds,
  onChangeConditions,
  onClose,
}) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useThemedStyles(createStyles);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'all' | TacticalConditionCategory>('all');

  useEffect(() => {
    if (!visible) return;
    setSearch('');
    setCategory('all');
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    if (Platform.OS !== 'web' && typeof document === 'undefined') {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        onClose();
        return true;
      });
      return () => sub.remove();
    }
  }, [visible, onClose]);

  const summary = useMemo(
    () => summarizeActiveConditions(activeConditionIds),
    [activeConditionIds]
  );

  const filteredConditions = useMemo(() => {
    const q = normalizeSearch(search);
    return TACTICAL_CONDITIONS.filter((c) => {
      if (category !== 'all' && c.category !== category) return false;
      if (!q) return true;
      return (
        normalizeSearch(c.name).includes(q) ||
        normalizeSearch(c.shortEffect).includes(q) ||
        normalizeSearch(c.description).includes(q)
      );
    });
  }, [search, category]);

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
            paddingTop: Math.max(insets.top + 8, 16),
            paddingBottom: Math.max(insets.bottom + 8, 16),
          },
        ]}
        testID="conditions-modal"
      >
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={onClose}
        />

        <View style={styles.card}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.headerTag}>CONDIÇÕES TÁTICAS (LB p. 320–321)</Text>
              <Text style={styles.title}>
                Seletor de Condições ({summary.directIds.length} ativa{summary.directIds.length === 1 ? '' : 's'})
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="Fechar seletor de condições"
              testID="conditions-close-btn"
            >
              <Ionicons name="close" size={22} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <View style={styles.searchBarWrap}>
            <View style={styles.searchInputRow}>
              <Ionicons name="search" size={16} color={colors.textMuted} />
              <TextInput
                style={styles.searchInput}
                placeholder="Buscar condição (ex.: Abalado, Caído, Lento...)"
                placeholderTextColor={colors.textMuted}
                value={search}
                onChangeText={setSearch}
                testID="conditions-search-input"
              />
              {search.length > 0 ? (
                <TouchableOpacity onPress={() => setSearch('')}>
                  <Ionicons name="close-circle" size={16} color={colors.textMuted} />
                </TouchableOpacity>
              ) : null}
            </View>

            <HorizontalScrollView
              contentContainerStyle={styles.catChipsRow}
            >
              {CATEGORY_FILTERS.map((cat) => {
                const active = category === cat.id;
                return (
                  <TouchableOpacity
                    key={cat.id}
                    style={[styles.catChip, active && styles.catChipActive]}
                    onPress={() => setCategory(cat.id)}
                    testID={`conditions-cat-${cat.id}`}
                  >
                    <Text style={[styles.catChipText, active && styles.catChipTextActive]}>
                      {cat.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </HorizontalScrollView>
          </View>

          {summary.summaryTags.length > 0 ? (
            <View style={styles.impactBanner} testID="conditions-impact-summary">
              <Text style={styles.impactTitle}>Impacto Mecânico Consolidado:</Text>
              <Text style={styles.impactTags}>{summary.summaryTags.join(' • ')}</Text>
            </View>
          ) : null}

          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={true}
          >
            {filteredConditions.map((cond) => {
              const isDirectActive = summary.directIds.includes(cond.id);
              const isImpliedOnly = !isDirectActive && summary.effectiveIds.includes(cond.id);
              const escalatesTarget = cond.escalatesTo ? getConditionDef(cond.escalatesTo) : undefined;

              return (
                <View
                  key={cond.id}
                  style={[
                    styles.condRow,
                    isDirectActive && styles.condRowActive,
                    isImpliedOnly && styles.condRowImplied,
                  ]}
                >
                  <TouchableOpacity
                    style={styles.condMainTap}
                    onPress={() =>
                      onChangeConditions(toggleOrEscalateCondition(activeConditionIds, cond.id, 'toggle'))
                    }
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: isDirectActive || isImpliedOnly }}
                    testID={`condition-toggle-${cond.id}`}
                  >
                    <Ionicons
                      name={
                        isDirectActive
                          ? 'checkbox'
                          : isImpliedOnly
                          ? 'checkmark-circle-outline'
                          : 'square-outline'
                      }
                      size={21}
                      color={
                        isDirectActive
                          ? colors.danger
                          : isImpliedOnly
                          ? colors.warning
                          : colors.textSecondary
                      }
                    />
                    <View style={{ flex: 1, gap: 2 }}>
                      <View style={styles.condTitleRow}>
                        <Text style={styles.condName}>{cond.name}</Text>
                        <View style={styles.effectBadge}>
                          <Text style={styles.effectBadgeText}>{cond.shortEffect}</Text>
                        </View>
                        {isImpliedOnly ? (
                          <Text style={styles.impliedTag}>(automática)</Text>
                        ) : null}
                      </View>
                      <Text style={styles.condDesc}>{cond.description}</Text>
                    </View>
                  </TouchableOpacity>

                  {isDirectActive && escalatesTarget ? (
                    <TouchableOpacity
                      style={styles.escalateBtn}
                      onPress={() =>
                        onChangeConditions(
                          toggleOrEscalateCondition(activeConditionIds, cond.id, 'escalate')
                        )
                      }
                      testID={`condition-escalate-${cond.id}`}
                    >
                      <Text style={styles.escalateBtnText}>→ {escalatesTarget.name}</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              );
            })}
          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity
              style={[styles.footerBtn, styles.clearBtn]}
              onPress={() => onChangeConditions([])}
              disabled={summary.directIds.length === 0}
              testID="conditions-clear-all-btn"
            >
              <Text
                style={[
                  styles.clearBtnText,
                  summary.directIds.length === 0 && { opacity: 0.45 },
                ]}
              >
                Limpar Todas
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.footerBtn, styles.doneBtn]}
              onPress={onClose}
              testID="conditions-done-btn"
            >
              <Ionicons name="checkmark" size={16} color="#FFF" />
              <Text style={styles.doneBtnText}>Concluir</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.72)',
      justifyContent: 'center',
      padding: 14,
    },
    card: {
      width: '100%',
      maxWidth: 560,
      maxHeight: '92%',
      alignSelf: 'center',
      backgroundColor: colors.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: 'hidden',
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      backgroundColor: colors.surfaceElevated,
      gap: 10,
    },
    headerTag: {
      color: colors.danger,
      fontSize: 10,
      fontWeight: '900',
      letterSpacing: 0.6,
    },
    title: {
      color: colors.text,
      fontSize: 16,
      fontWeight: '800',
      marginTop: 2,
    },
    closeBtn: {
      padding: 4,
    },
    searchBarWrap: {
      paddingHorizontal: 14,
      paddingTop: 10,
      paddingBottom: 8,
      gap: 8,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    searchInputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      paddingHorizontal: 10,
      paddingVertical: 7,
    },
    searchInput: {
      flex: 1,
      color: colors.text,
      fontSize: 13,
      paddingVertical: 0,
    },
    catChipsRow: {
      gap: 6,
      paddingVertical: 2,
    },
    catChip: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceElevated,
    },
    catChipActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primarySoft,
    },
    catChipText: {
      color: colors.textSecondary,
      fontSize: 11,
      fontWeight: '700',
    },
    catChipTextActive: {
      color: colors.primary,
      fontWeight: '800',
    },
    impactBanner: {
      backgroundColor: 'rgba(239, 68, 68, 0.1)',
      borderBottomWidth: 1,
      borderBottomColor: 'rgba(239, 68, 68, 0.35)',
      paddingHorizontal: 14,
      paddingVertical: 8,
      gap: 2,
    },
    impactTitle: {
      color: colors.danger,
      fontSize: 11,
      fontWeight: '900',
    },
    impactTags: {
      color: colors.text,
      fontSize: 12,
      fontWeight: '700',
    },
    body: {
      flexShrink: 1,
    },
    bodyContent: {
      padding: 12,
      gap: 8,
    },
    condRow: {
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceElevated,
      padding: 10,
      gap: 8,
    },
    condRowActive: {
      borderColor: colors.danger,
      backgroundColor: 'rgba(239, 68, 68, 0.08)',
    },
    condRowImplied: {
      borderColor: colors.warning,
      backgroundColor: 'rgba(245, 158, 11, 0.08)',
    },
    condMainTap: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
    },
    condTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 6,
    },
    condName: {
      color: colors.text,
      fontSize: 14,
      fontWeight: '800',
    },
    effectBadge: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 6,
      paddingHorizontal: 6,
      paddingVertical: 2,
    },
    effectBadgeText: {
      color: colors.textSecondary,
      fontSize: 10,
      fontWeight: '700',
    },
    impliedTag: {
      color: colors.warning,
      fontSize: 10,
      fontWeight: '800',
    },
    condDesc: {
      color: colors.textSecondary,
      fontSize: 11,
      lineHeight: 15,
    },
    escalateBtn: {
      alignSelf: 'flex-start',
      marginLeft: 31,
      backgroundColor: 'rgba(239, 68, 68, 0.16)',
      borderWidth: 1,
      borderColor: colors.danger,
      borderRadius: 6,
      paddingHorizontal: 8,
      paddingVertical: 4,
    },
    escalateBtnText: {
      color: colors.danger,
      fontSize: 11,
      fontWeight: '800',
    },
    footer: {
      flexDirection: 'row',
      gap: 10,
      padding: 12,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      backgroundColor: colors.surfaceElevated,
    },
    footerBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      minHeight: 42,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
    },
    clearBtn: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    clearBtnText: {
      color: colors.danger,
      fontSize: 13,
      fontWeight: '700',
    },
    doneBtn: {
      backgroundColor: colors.primary,
    },
    doneBtnText: {
      color: '#FFF',
      fontSize: 13,
      fontWeight: '800',
    },
  });

export default ConditionsModal;

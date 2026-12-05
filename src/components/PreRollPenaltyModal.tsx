import React, { useEffect, useMemo, useState } from 'react';
import {
  BackHandler,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemeColors, useTheme, useThemedStyles } from '../theme';
import {
  applySelectedPenalties,
  formatOrdemRollFormula,
  RollPenaltyOption,
} from '../utils/rollPenalties';

export interface PreRollPenaltyModalProps {
  visible: boolean;
  rollTitle: string;
  baseDice: number;
  baseBonus: number;
  penalties: RollPenaltyOption[];
  exemptions?: string[];
  onConfirm: (activePenalties: RollPenaltyOption[]) => void;
  onCancel: () => void;
}

export const PreRollPenaltyModal: React.FC<PreRollPenaltyModalProps> = ({
  visible,
  rollTitle,
  baseDice,
  baseBonus,
  penalties,
  exemptions,
  onConfirm,
  onCancel,
}) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useThemedStyles(createStyles);
  const [enabledMap, setEnabledMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!visible) return;
    const next: Record<string, boolean> = {};
    for (const p of penalties) {
      next[p.id] = p.defaultChecked;
    }
    setEnabledMap(next);
  }, [visible, penalties, rollTitle]);

  useEffect(() => {
    if (!visible) return;
    if (Platform.OS !== 'web' && typeof document === 'undefined') {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        onCancel();
        return true;
      });
      return () => sub.remove();
    }
  }, [visible, onCancel]);

  const activePenalties = useMemo(
    () => penalties.filter((p) => enabledMap[p.id] ?? p.defaultChecked),
    [penalties, enabledMap]
  );

  const baseFormula = useMemo(
    () => formatOrdemRollFormula(baseDice, baseBonus),
    [baseDice, baseBonus]
  );

  const preview = useMemo(
    () => applySelectedPenalties(baseDice, baseBonus, activePenalties),
    [baseDice, baseBonus, activePenalties]
  );

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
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
        testID="pre-roll-penalty-modal"
      >
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={onCancel}
        />

        <View style={styles.card}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.headerTag}>PENALIDADES APLICÁVEIS</Text>
              <Text style={styles.title} numberOfLines={2}>
                {rollTitle}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onCancel}
              style={styles.closeBtn}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              testID="pre-roll-penalty-close"
              accessibilityLabel="Fechar modal de penalidades"
            >
              <Ionicons name="close" size={22} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={true}
          >
            <Text style={styles.helperText}>
              Desmarque caso o uso ou circunstância não sofra a penalidade nesta rolagem:
            </Text>

            <View style={styles.togglesList}>
              {penalties.map((p) => {
                const isChecked = enabledMap[p.id] ?? p.defaultChecked;
                const badgeText =
                  p.diceDelta !== 0
                    ? `${p.diceDelta}d20`
                    : `${p.bonusDelta}`;
                return (
                  <TouchableOpacity
                    key={p.id}
                    style={[styles.toggleRow, isChecked && styles.toggleRowActive]}
                    onPress={() =>
                      setEnabledMap((prev) => ({
                        ...prev,
                        [p.id]: !(prev[p.id] ?? p.defaultChecked),
                      }))
                    }
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: isChecked }}
                    testID={`penalty-toggle-${p.id}`}
                  >
                    <Ionicons
                      name={isChecked ? 'checkbox' : 'square-outline'}
                      size={22}
                      color={isChecked ? colors.danger : colors.textSecondary}
                    />
                    <View style={styles.toggleInfo}>
                      <View style={styles.toggleTitleRow}>
                        <Text style={styles.toggleLabel}>{p.label}</Text>
                        <View
                          style={[
                            styles.deltaBadge,
                            !isChecked && styles.deltaBadgeInactive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.deltaBadgeText,
                              !isChecked && styles.deltaBadgeTextInactive,
                            ]}
                          >
                            {badgeText}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.toggleDesc}>{p.description}</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            {exemptions && exemptions.length > 0 ? (
              <View style={styles.exemptionBox} testID="pre-roll-penalty-exemptions">
                <Ionicons name="shield-checkmark-outline" size={16} color={colors.success} />
                <Text style={styles.exemptionText}>
                  Isenções ativas: {exemptions.join(' • ')}
                </Text>
              </View>
            ) : null}

            <View style={styles.previewBox} testID="pre-roll-penalty-preview">
              <View style={styles.previewRow}>
                <Text style={styles.previewLabel}>Fórmula Base:</Text>
                <Text style={styles.previewBaseVal}>{baseFormula}</Text>
              </View>
              <View style={styles.previewRow}>
                <Text style={styles.previewLabel}>Rolagem Final:</Text>
                <Text
                  style={[
                    styles.previewFinalVal,
                    activePenalties.length > 0
                      ? { color: colors.danger }
                      : { color: colors.success },
                  ]}
                  testID="pre-roll-penalty-final-formula"
                >
                  {preview.formulaPreview}
                </Text>
              </View>
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity
              style={[styles.footerBtn, styles.cancelBtn]}
              onPress={onCancel}
              testID="pre-roll-penalty-cancel"
            >
              <Text style={styles.cancelBtnText}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.footerBtn, styles.confirmBtn]}
              onPress={() => onConfirm(activePenalties)}
              testID="pre-roll-penalty-confirm"
            >
              <Ionicons name="dice" size={16} color="#FFF" />
              <Text style={styles.confirmBtnText}>Rolar Dados</Text>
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
      padding: 16,
    },
    card: {
      width: '100%',
      maxWidth: 480,
      maxHeight: '90%',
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
      paddingVertical: 14,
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
    body: {
      maxHeight: 420,
    },
    bodyContent: {
      padding: 16,
      gap: 12,
    },
    helperText: {
      color: colors.textSecondary,
      fontSize: 12,
      lineHeight: 17,
    },
    togglesList: {
      gap: 8,
    },
    toggleRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
      padding: 12,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceElevated,
    },
    toggleRowActive: {
      borderColor: colors.danger,
      backgroundColor: 'rgba(239, 68, 68, 0.08)',
    },
    toggleInfo: {
      flex: 1,
      gap: 3,
    },
    toggleTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: 6,
    },
    toggleLabel: {
      color: colors.text,
      fontSize: 14,
      fontWeight: '800',
    },
    deltaBadge: {
      backgroundColor: 'rgba(239, 68, 68, 0.16)',
      borderWidth: 1,
      borderColor: colors.danger,
      borderRadius: 6,
      paddingHorizontal: 7,
      paddingVertical: 2,
    },
    deltaBadgeInactive: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
    },
    deltaBadgeText: {
      color: colors.danger,
      fontSize: 11,
      fontWeight: '900',
    },
    deltaBadgeTextInactive: {
      color: colors.textMuted,
      textDecorationLine: 'line-through',
    },
    toggleDesc: {
      color: colors.textSecondary,
      fontSize: 12,
      lineHeight: 16,
    },
    exemptionBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      padding: 10,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.success,
      backgroundColor: 'rgba(34, 197, 94, 0.08)',
    },
    exemptionText: {
      flex: 1,
      color: colors.text,
      fontSize: 12,
      fontWeight: '600',
    },
    previewBox: {
      backgroundColor: colors.surfaceElevated,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 12,
      gap: 6,
    },
    previewRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: 6,
    },
    previewLabel: {
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: '700',
    },
    previewBaseVal: {
      color: colors.text,
      fontSize: 13,
      fontWeight: '700',
    },
    previewFinalVal: {
      fontSize: 15,
      fontWeight: '900',
    },
    footer: {
      flexDirection: 'row',
      gap: 10,
      padding: 14,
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
    cancelBtn: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    cancelBtnText: {
      color: colors.textSecondary,
      fontSize: 13,
      fontWeight: '700',
    },
    confirmBtn: {
      backgroundColor: colors.primary,
    },
    confirmBtnText: {
      color: '#FFF',
      fontSize: 13,
      fontWeight: '800',
    },
  });

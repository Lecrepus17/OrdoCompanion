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
import { CharacterSheet, CompendiumEntity, CustomWeapon } from '../types/compendium';
import {
  applyRecalculateSelection,
  buildRecalculatePreview,
  RecalcBreakdownTone,
  RecalcStatKey,
} from '../utils/recalculateStats';
import { getSurvivorStage } from '../utils/progression';

export interface RecalculateStatsModalProps {
  visible: boolean;
  character: CharacterSheet | null;
  getEntityById?: (id: string) => CompendiumEntity | undefined;
  customWeapons?: CustomWeapon[];
  onClose: () => void;
  onApply: (patch: Partial<CharacterSheet>) => void | Promise<void>;
}

export default function RecalculateStatsModal({
  visible,
  character,
  getEntityById,
  customWeapons,
  onClose,
  onApply,
}: RecalculateStatsModalProps) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useThemedStyles(createStyles);

  const [transcendedOverride, setTranscendedOverride] = useState<number | undefined>(undefined);
  const [selectedKeys, setSelectedKeys] = useState<RecalcStatKey[]>([]);
  const [syncCurrentToMax, setSyncCurrentToMax] = useState(true);

  const preview = useMemo(() => {
    if (!character) return null;
    return buildRecalculatePreview(character, {
      getEntityById,
      customWeapons,
      transcendedCountOverride: transcendedOverride,
    });
  }, [character, getEntityById, customWeapons, transcendedOverride]);

  useEffect(() => {
    if (!visible || !character) return;
    setTranscendedOverride(undefined);
    setSyncCurrentToMax(true);
    const initialPreview = buildRecalculatePreview(character, {
      getEntityById,
      customWeapons,
    });
    setSelectedKeys(
      initialPreview.items.filter((it) => it.defaultSelected).map((it) => it.key)
    );
  }, [visible, character?.id]);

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

  if (!visible || !character || !preview) return null;

  const selectedSet = new Set<RecalcStatKey>(selectedKeys);
  const allKeys = preview.items.map((it) => it.key);
  const divergentKeys = preview.items.filter((it) => it.hasDifference).map((it) => it.key);

  const toggleKey = (key: RecalcStatKey) => {
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleApply = async () => {
    if (selectedKeys.length === 0) return;
    const patch = applyRecalculateSelection(character, preview, selectedKeys, {
      syncCurrentToMax,
    });
    await onApply(patch);
  };

  const getToneColor = (tone?: RecalcBreakdownTone): string => {
    switch (tone) {
      case 'positive':
        return isDark ? '#34D399' : '#047857';
      case 'negative':
        return isDark ? '#FCA5A5' : '#B91C1C';
      case 'paranormal':
        return isDark ? '#C084FC' : '#7E22CE';
      case 'info':
        return isDark ? '#7DD3FC' : '#0369A1';
      default:
        return colors.text;
    }
  };

  const attrs = character.attributes || { AGI: 1, FOR: 1, INT: 1, PRE: 1, VIG: 1 };
  const subtitle = preview.isSurvivor
    ? `${character.name} • Sobrevivente (${getSurvivorStage(character)}º Estágio)`
    : `${character.name} • ${preview.className} • NEX ${character.nex}%`;

  const formatDeltaBadge = (delta: number, key: RecalcStatKey): string => {
    if (key === 'skills') {
      return delta > 0 ? `${delta} pend.` : 'Alinhado';
    }
    if (key === 'rank') {
      return 'Sugestão';
    }
    if (delta === 0) return 'Alinhado';
    return delta > 0 ? `+${delta}` : `${delta}`;
  };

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
        testID="recalculate-stats-modal"
      >
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={onClose}
        />

        <View style={styles.card}>
          {/* Header fixo */}
          <View style={styles.header}>
            <View style={styles.headerIconBox}>
              <Ionicons name="calculator-outline" size={20} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title} numberOfLines={1}>
                Recalcular Status da Ficha
              </Text>
              <Text style={styles.subtitle} numberOfLines={1}>
                {subtitle}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="Fechar popup de recálculo"
              testID="recalc-close-btn"
            >
              <Ionicons name="close" size={22} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            showsVerticalScrollIndicator
          >
            {/* Resumo de contexto */}
            <View style={styles.contextCard}>
              <View style={styles.contextHeaderRow}>
                <Text style={styles.contextTitle}>Base do Cálculo</Text>
                <View
                  style={[
                    styles.statusSummaryBadge,
                    preview.divergentCount > 0
                      ? styles.statusSummaryBadgeWarn
                      : styles.statusSummaryBadgeOk,
                  ]}
                >
                  <Ionicons
                    name={
                      preview.divergentCount > 0
                        ? 'alert-circle-outline'
                        : 'checkmark-circle-outline'
                    }
                    size={13}
                    color={
                      preview.divergentCount > 0
                        ? isDark
                          ? '#FBBF24'
                          : '#B45309'
                        : isDark
                        ? '#34D399'
                        : '#047857'
                    }
                  />
                  <Text
                    style={[
                      styles.statusSummaryBadgeText,
                      {
                        color:
                          preview.divergentCount > 0
                            ? isDark
                              ? '#FBBF24'
                              : '#B45309'
                            : isDark
                            ? '#34D399'
                            : '#047857',
                      },
                    ]}
                  >
                    {preview.divergentCount > 0
                      ? `${preview.divergentCount} valor(es) divergente(s)`
                      : 'Todos alinhados'}
                  </Text>
                </View>
              </View>

              <Text style={styles.contextMeta}>
                AGI {attrs.AGI} • FOR {attrs.FOR} • INT {attrs.INT} • PRE {attrs.PRE} • VIG {attrs.VIG}
              </Text>
              <Text style={styles.contextMeta}>
                Origem: <Text style={styles.contextStrong}>{preview.originName}</Text> • Trilha:{' '}
                <Text style={styles.contextStrong}>{preview.trackName}</Text>
                {character.affinity && character.affinity !== 'Nenhum'
                  ? ` • Afinidade: ${character.affinity}`
                  : ''}
              </Text>
              <Text style={styles.contextHint}>
                Confira abaixo como cada valor foi calculado e marque apenas os que deseja atualizar.
              </Text>
            </View>

            {/* Controles rápidos de seleção */}
            <View style={styles.quickSelectRow}>
              <TouchableOpacity
                style={styles.quickSelectBtn}
                onPress={() => setSelectedKeys(allKeys)}
                testID="recalc-select-all"
              >
                <Ionicons name="checkmark-done-outline" size={14} color={colors.primary} />
                <Text style={styles.quickSelectBtnText}>Selecionar Todos</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.quickSelectBtn}
                onPress={() => setSelectedKeys(divergentKeys)}
                testID="recalc-select-diff"
              >
                <Ionicons name="git-compare-outline" size={14} color={colors.accent} />
                <Text style={styles.quickSelectBtnText}>Apenas Divergentes</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.quickSelectBtn}
                onPress={() => setSelectedKeys([])}
                testID="recalc-select-none"
              >
                <Ionicons name="square-outline" size={14} color={colors.textSecondary} />
                <Text style={styles.quickSelectBtnText}>Desmarcar</Text>
              </TouchableOpacity>
            </View>

            {/* Lista de cards por atributo */}
            {preview.items.map((item) => {
              const isSelected = selectedSet.has(item.key);
              const deltaText = formatDeltaBadge(item.delta, item.key);
              const isDeltaPositive = item.key !== 'skills' && item.key !== 'rank' && item.delta > 0;
              const isDeltaNegative = item.key !== 'skills' && item.key !== 'rank' && item.delta < 0;

              return (
                <View
                  key={item.key}
                  style={[
                    styles.itemCard,
                    isSelected && { borderColor: item.accentColor },
                  ]}
                  testID={`recalc-item-${item.key}`}
                >
                  <TouchableOpacity
                    style={styles.itemHeader}
                    onPress={() => toggleKey(item.key)}
                    activeOpacity={0.75}
                    testID={`recalc-toggle-${item.key}`}
                  >
                    <Ionicons
                      name={isSelected ? 'checkbox' : 'square-outline'}
                      size={22}
                      color={isSelected ? item.accentColor : colors.textSecondary}
                    />
                    <View style={styles.itemTitleWrap}>
                      <View style={styles.itemTitleLine}>
                        <Ionicons
                          name={item.icon as keyof typeof Ionicons.glyphMap}
                          size={15}
                          color={item.accentColor}
                        />
                        <Text style={styles.itemTitle}>{item.title}</Text>
                      </View>
                      <Text style={styles.itemComparison}>
                        Na ficha: <Text style={styles.compMuted}>{item.currentLabel}</Text> ➔
                        Calculado:{' '}
                        <Text style={[styles.compCalc, { color: item.accentColor }]}>
                          {item.calculatedLabel}
                        </Text>
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.deltaPill,
                        isDeltaPositive && styles.deltaPillPos,
                        isDeltaNegative && styles.deltaPillNeg,
                        !item.hasDifference && styles.deltaPillOk,
                      ]}
                    >
                      <Text
                        style={[
                          styles.deltaPillText,
                          isDeltaPositive && { color: isDark ? '#34D399' : '#047857' },
                          isDeltaNegative && { color: isDark ? '#FCA5A5' : '#B91C1C' },
                          !item.hasDifference && { color: colors.textMuted },
                        ]}
                      >
                        {deltaText}
                      </Text>
                    </View>
                  </TouchableOpacity>

                  {/* Detalhamento da fórmula */}
                  <View style={styles.breakdownBox}>
                    <Text style={styles.breakdownHeader}>Como foi calculado:</Text>
                    {item.breakdownLines.map((line, idx) => (
                      <View key={`${item.key}-line-${idx}`} style={styles.breakdownRow}>
                        <View style={styles.breakdownLabelCol}>
                          <View style={styles.breakdownLabelLine}>
                            {line.tone === 'paranormal' && (
                              <Ionicons
                                name="eye"
                                size={12}
                                color={isDark ? '#C084FC' : '#7E22CE'}
                              />
                            )}
                            <Text
                              style={[
                                styles.breakdownLabel,
                                line.tone === 'paranormal' && {
                                  color: isDark ? '#C084FC' : '#7E22CE',
                                  fontWeight: '700',
                                },
                              ]}
                            >
                              {line.label}
                            </Text>
                          </View>
                          {line.detail ? (
                            <Text style={styles.breakdownDetail}>{line.detail}</Text>
                          ) : null}
                        </View>
                        <Text
                          style={[
                            styles.breakdownValue,
                            { color: getToneColor(line.tone) },
                          ]}
                        >
                          {line.valueText}
                        </Text>
                      </View>
                    ))}

                    {item.summaryNote ? (
                      <Text style={styles.summaryNote}>{item.summaryNote}</Text>
                    ) : null}
                  </View>

                  {/* Painel interativo de Transcendências dentro do card SAN */}
                  {item.key === 'san' && !preview.isSurvivor && (
                    <View style={styles.transcendBox} testID="recalc-transcend-panel">
                      <View style={styles.transcendHeaderRow}>
                        <View style={{ flex: 1 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                            <Ionicons
                              name="eye"
                              size={14}
                              color={isDark ? '#C084FC' : '#7E22CE'}
                            />
                            <Text style={styles.transcendTitle}>
                              Transcendências (sem ganho de SAN)
                            </Text>
                          </View>
                          <Text style={styles.transcendHint}>
                            Salvo na ficha: {preview.transcendence.savedTranscendedCount}× •
                            Detectado:{' '}
                            {preview.transcendence.recommendedTranscendedCount}×
                            {preview.transcendence.maxTranscendedCount >= 0
                              ? ` (máx. ${preview.transcendence.maxTranscendedCount})`
                              : ''}
                          </Text>
                        </View>

                        <View style={styles.stepper}>
                          <TouchableOpacity
                            style={styles.stepperBtn}
                            onPress={() =>
                              setTranscendedOverride(
                                Math.max(0, preview.effectiveTranscendedCount - 1)
                              )
                            }
                            disabled={preview.effectiveTranscendedCount <= 0}
                            testID="recalc-transcend-dec"
                          >
                            <Ionicons
                              name="remove"
                              size={16}
                              color={
                                preview.effectiveTranscendedCount <= 0
                                  ? colors.textMuted
                                  : colors.text
                              }
                            />
                          </TouchableOpacity>
                          <Text style={styles.stepperVal} testID="recalc-transcend-value">
                            {preview.effectiveTranscendedCount}
                          </Text>
                          <TouchableOpacity
                            style={styles.stepperBtn}
                            onPress={() =>
                              setTranscendedOverride(
                                Math.min(
                                  preview.transcendence.maxTranscendedCount,
                                  preview.effectiveTranscendedCount + 1
                                )
                              )
                            }
                            disabled={
                              preview.effectiveTranscendedCount >=
                              preview.transcendence.maxTranscendedCount
                            }
                            testID="recalc-transcend-inc"
                          >
                            <Ionicons
                              name="add"
                              size={16}
                              color={
                                preview.effectiveTranscendedCount >=
                                preview.transcendence.maxTranscendedCount
                                  ? colors.textMuted
                                  : colors.text
                              }
                            />
                          </TouchableOpacity>
                        </View>
                      </View>

                      {preview.transcendence.hasDiscrepancy && transcendedOverride === undefined && (
                        <View style={styles.discrepancyBanner}>
                          <Ionicons
                            name="warning-outline"
                            size={14}
                            color={isDark ? '#C084FC' : '#7E22CE'}
                          />
                          <Text style={styles.discrepancyText}>
                            Diferença detectada entre os poderes paranormais da ficha e o contador
                            salvo. Ajuste manualmente com −/+ se algum poder foi obtido fora de um
                            avanço de NEX.
                          </Text>
                        </View>
                      )}
                    </View>
                  )}
                </View>
              );
            })}

            {/* Opção para restaurar valores atuais */}
            <TouchableOpacity
              style={styles.syncCurrentRow}
              onPress={() => setSyncCurrentToMax((prev) => !prev)}
              testID="recalc-sync-current-toggle"
            >
              <Ionicons
                name={syncCurrentToMax ? 'checkbox' : 'square-outline'}
                size={20}
                color={colors.primary}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.syncCurrentTitle}>
                  Restaurar também os valores atuais (PV/PE/SAN/PD) para o novo máximo
                </Text>
                <Text style={styles.syncCurrentDesc}>
                  Se desmarcado, mantém o desgaste atual e apenas limita caso ultrapasse o novo
                  máximo.
                </Text>
              </View>
            </TouchableOpacity>
          </ScrollView>

          {/* Footer fixo */}
          <View style={styles.footer}>
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={onClose}
              testID="recalc-cancel-btn"
            >
              <Text style={styles.cancelBtnText}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.applyBtn,
                selectedKeys.length === 0 && styles.applyBtnDisabled,
              ]}
              onPress={handleApply}
              disabled={selectedKeys.length === 0}
              testID="recalc-apply-btn"
            >
              <Ionicons name="checkmark-circle-outline" size={18} color="#FFF" />
              <Text style={styles.applyBtnText}>
                Aplicar Selecionados ({selectedKeys.length})
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.72)',
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 12,
    },
    card: {
      width: '100%',
      maxWidth: 620,
      maxHeight: '92%',
      backgroundColor: colors.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: 'hidden',
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      backgroundColor: colors.surfaceElevated,
    },
    headerIconBox: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: colors.primary,
    },
    title: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.text,
    },
    subtitle: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 1,
    },
    closeBtn: {
      padding: 4,
    },
    body: {
      flexShrink: 1,
    },
    bodyContent: {
      padding: 14,
      gap: 12,
    },
    contextCard: {
      backgroundColor: colors.surfaceElevated,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 12,
      gap: 4,
    },
    contextHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: 6,
    },
    contextTitle: {
      fontSize: 12,
      fontWeight: '800',
      color: colors.text,
      textTransform: 'uppercase',
      letterSpacing: 0.4,
    },
    statusSummaryBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 999,
      borderWidth: 1,
    },
    statusSummaryBadgeWarn: {
      backgroundColor: 'rgba(245, 158, 11, 0.14)',
      borderColor: 'rgba(245, 158, 11, 0.45)',
    },
    statusSummaryBadgeOk: {
      backgroundColor: 'rgba(16, 185, 129, 0.14)',
      borderColor: 'rgba(16, 185, 129, 0.4)',
    },
    statusSummaryBadgeText: {
      fontSize: 11,
      fontWeight: '700',
    },
    contextMeta: {
      fontSize: 12,
      color: colors.textSecondary,
      lineHeight: 17,
    },
    contextStrong: {
      color: colors.text,
      fontWeight: '700',
    },
    contextHint: {
      fontSize: 11,
      color: colors.textMuted,
      marginTop: 2,
    },
    quickSelectRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    quickSelectBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceElevated,
    },
    quickSelectBtnText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.text,
    },
    itemCard: {
      backgroundColor: colors.surfaceElevated,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 12,
      gap: 8,
    },
    itemHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    itemTitleWrap: {
      flex: 1,
      gap: 2,
    },
    itemTitleLine: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    itemTitle: {
      fontSize: 14,
      fontWeight: '800',
      color: colors.text,
      flexShrink: 1,
    },
    itemComparison: {
      fontSize: 12,
      color: colors.textSecondary,
    },
    compMuted: {
      fontWeight: '700',
      color: colors.text,
    },
    compCalc: {
      fontWeight: '900',
    },
    deltaPill: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    deltaPillPos: {
      borderColor: 'rgba(16, 185, 129, 0.5)',
      backgroundColor: 'rgba(16, 185, 129, 0.14)',
    },
    deltaPillNeg: {
      borderColor: 'rgba(239, 68, 68, 0.5)',
      backgroundColor: 'rgba(239, 68, 68, 0.14)',
    },
    deltaPillOk: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
    },
    deltaPillText: {
      fontSize: 11,
      fontWeight: '800',
      color: colors.text,
    },
    breakdownBox: {
      backgroundColor: colors.surface,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 10,
      gap: 6,
    },
    breakdownHeader: {
      fontSize: 11,
      fontWeight: '800',
      color: colors.textSecondary,
      textTransform: 'uppercase',
      letterSpacing: 0.3,
    },
    breakdownRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: 8,
    },
    breakdownLabelCol: {
      flex: 1,
    },
    breakdownLabelLine: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    breakdownLabel: {
      fontSize: 12,
      color: colors.text,
      flexShrink: 1,
    },
    breakdownDetail: {
      fontSize: 11,
      color: colors.textMuted,
      marginTop: 1,
      lineHeight: 15,
    },
    breakdownValue: {
      fontSize: 12,
      fontWeight: '800',
    },
    summaryNote: {
      fontSize: 11,
      color: colors.textSecondary,
      fontStyle: 'italic',
      marginTop: 2,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingTop: 6,
    },
    transcendBox: {
      backgroundColor: 'rgba(139, 92, 246, 0.1)',
      borderRadius: 8,
      borderWidth: 1,
      borderColor: 'rgba(139, 92, 246, 0.4)',
      padding: 10,
      gap: 8,
    },
    transcendHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      flexWrap: 'wrap',
    },
    transcendTitle: {
      fontSize: 12,
      fontWeight: '800',
      color: colors.text,
    },
    transcendHint: {
      fontSize: 11,
      color: colors.textSecondary,
      marginTop: 2,
    },
    stepper: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.surface,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: 'rgba(139, 92, 246, 0.45)',
      paddingHorizontal: 4,
      paddingVertical: 2,
    },
    stepperBtn: {
      padding: 4,
    },
    stepperVal: {
      minWidth: 22,
      textAlign: 'center',
      fontSize: 13,
      fontWeight: '900',
      color: colors.text,
    },
    discrepancyBanner: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 6,
    },
    discrepancyText: {
      flex: 1,
      fontSize: 11,
      color: colors.textSecondary,
      lineHeight: 15,
    },
    syncCurrentRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: colors.surfaceElevated,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 12,
    },
    syncCurrentTitle: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.text,
    },
    syncCurrentDesc: {
      fontSize: 11,
      color: colors.textSecondary,
      marginTop: 2,
      lineHeight: 15,
    },
    footer: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      backgroundColor: colors.surfaceElevated,
    },
    cancelBtn: {
      paddingVertical: 10,
      paddingHorizontal: 14,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.border,
    },
    cancelBtnText: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    applyBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.primary,
      paddingVertical: 10,
      paddingHorizontal: 16,
      borderRadius: 8,
    },
    applyBtnDisabled: {
      opacity: 0.45,
    },
    applyBtnText: {
      fontSize: 13,
      fontWeight: '800',
      color: '#FFF',
    },
  });

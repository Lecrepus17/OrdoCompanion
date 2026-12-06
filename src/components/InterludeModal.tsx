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
import { CharacterSheet, CompendiumEntity } from '../types/compendium';
import { ResolvedCharacterEffectiveStats } from '../utils/characterEffectiveStats';
import {
  calculateInterludeOutcome,
  detectInterludeModifiers,
  getInterludeRecoveryBase,
  INTERLUDE_ACTIONS,
  INTERLUDE_MEALS,
  InterludeActionType,
  InterludeCalculationResult,
  InterludeMealType,
  REST_COMFORT_OPTIONS,
  RestComfortLevel,
} from '../utils/interlude';

export interface InterludeModalProps {
  visible: boolean;
  character: CharacterSheet | null;
  effectiveStats?: ResolvedCharacterEffectiveStats | null;
  getEntityById?: (id: string) => CompendiumEntity | undefined;
  onClose: () => void;
  onApply: (result: InterludeCalculationResult) => void | Promise<void>;
}

export const InterludeModal: React.FC<InterludeModalProps> = ({
  visible,
  character,
  effectiveStats,
  getEntityById,
  onClose,
  onApply,
}) => {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useThemedStyles(createStyles);

  const [actions, setActions] = useState<InterludeActionType[]>(['dormir', 'relaxar']);
  const [comfort, setComfort] = useState<RestComfortLevel>('normal');
  const [meals, setMeals] = useState<InterludeMealType[]>(['nutritivo']);
  const [relaxParticipants, setRelaxParticipants] = useState<number>(1);
  const [useTurnoInvertidoFreeSleep, setUseTurnoInvertidoFreeSleep] = useState(false);
  const [useTreinamentoFreeExercise, setUseTreinamentoFreeExercise] = useState(false);
  const [dedoDecepadoHaunted, setDedoDecepadoHaunted] = useState(false);
  const [dedoRollValue, setDedoRollValue] = useState<number | null>(null);
  const [clearTransientConditions, setClearTransientConditions] = useState(true);
  const [resetSceneTrackers, setResetSceneTrackers] = useState(true);
  const [maintenanceNote, setMaintenanceNote] = useState('');
  const [reviewCaseNote, setReviewCaseNote] = useState('');

  const modifiers = useMemo(() => {
    if (!character) return null;
    return detectInterludeModifiers(character, getEntityById);
  }, [character, getEntityById]);

  const baseInfo = useMemo(() => {
    if (!character) return null;
    return getInterludeRecoveryBase(character, getEntityById);
  }, [character, getEntityById]);

  useEffect(() => {
    if (!visible) return;
    setActions(['dormir', 'relaxar']);
    setComfort('normal');
    setMeals(['nutritivo']);
    setRelaxParticipants(1);
    setUseTurnoInvertidoFreeSleep(false);
    setUseTreinamentoFreeExercise(Boolean(modifiers?.hasTreinamentoMilitarizado));
    setDedoDecepadoHaunted(false);
    setDedoRollValue(null);
    setClearTransientConditions(true);
    setResetSceneTrackers(true);
    setMaintenanceNote('');
    setReviewCaseNote('');
  }, [visible, character?.id, modifiers?.hasTreinamentoMilitarizado]);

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

  const calculation = useMemo(() => {
    if (!character) return null;
    return calculateInterludeOutcome(
      character,
      {
        actions,
        comfort,
        meals,
        relaxParticipants,
        useTurnoInvertidoFreeSleep,
        useTreinamentoFreeExercise,
        dedoDecepadoHaunted,
        clearTransientConditions,
        resetSceneTrackers,
        maintenanceNote,
        reviewCaseNote,
      },
      { getEntityById, effectiveStats }
    );
  }, [
    character,
    actions,
    comfort,
    meals,
    relaxParticipants,
    useTurnoInvertidoFreeSleep,
    useTreinamentoFreeExercise,
    dedoDecepadoHaunted,
    clearTransientConditions,
    resetSceneTrackers,
    maintenanceNote,
    reviewCaseNote,
    getEntityById,
    effectiveStats,
  ]);

  if (!visible || !character || !calculation || !modifiers || !baseInfo) return null;

  const isPdMode = Boolean(character.useDeterminationPoints);
  const maxMeals = modifiers.hasChef ? 2 : 1;

  const handleToggleSingleAction = (actionId: InterludeActionType) => {
    const count = actions.filter((a) => a === actionId).length;
    if (count > 0) {
      setActions((prev) => prev.filter((a) => a !== actionId));
      return;
    }
    const isFreeSleep = actionId === 'dormir' && modifiers.hasTurnoInvertido && useTurnoInvertidoFreeSleep;
    if (!isFreeSleep && calculation.actionsUsed >= calculation.maxActions) {
      return;
    }
    setActions((prev) => [...prev, actionId]);
  };

  const handleStepRepeatableAction = (actionId: InterludeActionType, delta: 1 | -1) => {
    if (delta < 0) {
      setActions((prev) => {
        const idx = prev.lastIndexOf(actionId);
        if (idx === -1) return prev;
        return [...prev.slice(0, idx), ...prev.slice(idx + 1)];
      });
      return;
    }
    const isFreeEx =
      actionId === 'exercitar' &&
      modifiers.hasTreinamentoMilitarizado &&
      useTreinamentoFreeExercise &&
      !actions.includes('exercitar');
    if (!isFreeEx && calculation.actionsUsed >= calculation.maxActions) {
      return;
    }
    setActions((prev) => [...prev, actionId]);
  };

  const handleSelectMeal = (mealId: InterludeMealType) => {
    if (maxMeals === 1) {
      setMeals([mealId]);
      return;
    }
    // Com Chef (Ingrediente Secreto): permite 2 benefícios (inclusive o mesmo prato 2x!)
    setMeals((prev) => {
      if (prev.length >= 2) {
        return [prev[1], mealId];
      }
      return [...prev, mealId];
    });
  };

  const canApply = !calculation.isOverActionLimit && (calculation.actionsUsed > 0 || calculation.hasSleepAction || calculation.exerciseCount > 0 || clearTransientConditions || resetSceneTrackers);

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
        testID="interlude-modal"
      >
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={onClose}
        />

        <View style={styles.card}>
          {/* Header */}
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <View style={styles.headerTagRow}>
                <Text style={styles.headerTag}>CENA DE INTERLÚDIO</Text>
                {isPdMode ? (
                  <View style={styles.pdBadge}>
                    <Text style={styles.pdBadgeText}>Modo PD (SH)</Text>
                  </View>
                ) : null}
              </View>
              <Text style={styles.title} numberOfLines={1}>
                {character.name}
              </Text>
              <Text style={styles.subtitle}>{baseInfo.label}</Text>
            </View>
            <View style={styles.actionsCounterPill} testID="interlude-actions-counter">
              <Text
                style={[
                  styles.actionsCounterText,
                  calculation.isOverActionLimit && { color: colors.danger },
                ]}
              >
                {calculation.actionsUsed} / {calculation.maxActions} ações
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="Fechar assistente de interlúdio"
              testID="interlude-close-btn"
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
            {/* Modificadores detectados na ficha */}
            {modifiers.modifierLabels.length > 0 ? (
              <View style={styles.modifiersBox} testID="interlude-modifiers-box">
                <Text style={styles.sectionLabel}>Modificadores da Ficha Detectados</Text>
                <View style={styles.chipsWrap}>
                  {modifiers.modifierLabels.map((lbl) => (
                    <View key={lbl} style={styles.modifierChip}>
                      <Ionicons name="sparkles" size={11} color={colors.primary} />
                      <Text style={styles.modifierChipText}>{lbl}</Text>
                    </View>
                  ))}
                </View>

                {modifiers.hasTurnoInvertido ? (
                  <TouchableOpacity
                    style={[
                      styles.inlineToggle,
                      useTurnoInvertidoFreeSleep && styles.inlineToggleActive,
                    ]}
                    onPress={() => setUseTurnoInvertidoFreeSleep((v) => !v)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: useTurnoInvertidoFreeSleep }}
                    testID="interlude-toggle-turno-invertido"
                  >
                    <Ionicons
                      name={useTurnoInvertidoFreeSleep ? 'checkbox' : 'square-outline'}
                      size={18}
                      color={useTurnoInvertidoFreeSleep ? colors.primary : colors.textSecondary}
                    />
                    <Text style={styles.inlineToggleText}>
                      Usar Turno Invertido (Dormir sem gastar ação — 1×/missão)
                    </Text>
                  </TouchableOpacity>
                ) : null}

                {modifiers.hasTreinamentoMilitarizado ? (
                  <TouchableOpacity
                    style={[
                      styles.inlineToggle,
                      useTreinamentoFreeExercise && styles.inlineToggleActive,
                    ]}
                    onPress={() => setUseTreinamentoFreeExercise((v) => !v)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: useTreinamentoFreeExercise }}
                    testID="interlude-toggle-treinamento-militarizado"
                  >
                    <Ionicons
                      name={useTreinamentoFreeExercise ? 'checkbox' : 'square-outline'}
                      size={18}
                      color={useTreinamentoFreeExercise ? colors.primary : colors.textSecondary}
                    />
                    <Text style={styles.inlineToggleText}>
                      Treinamento Militarizado (1× Exercitar-se grátis com +1d8)
                    </Text>
                  </TouchableOpacity>
                ) : null}

                {modifiers.hasDedoDecepado ? (
                  <View style={styles.dedoBox}>
                    <View style={styles.dedoHeaderRow}>
                      <Text style={styles.dedoTitle}>
                        Dedo Decepado (1d4 ao Dormir/Relaxar)
                      </Text>
                      <TouchableOpacity
                        style={styles.dedoRollBtn}
                        onPress={() => {
                          const r = Math.floor(Math.random() * 4) + 1;
                          setDedoRollValue(r);
                          setDedoDecepadoHaunted(r === 1);
                        }}
                        testID="interlude-roll-dedo-btn"
                      >
                        <Ionicons name="dice" size={13} color="#FFF" />
                        <Text style={styles.dedoRollBtnText}>
                          {dedoRollValue !== null ? `1d4 = ${dedoRollValue}` : 'Rolar 1d4'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                    <TouchableOpacity
                      style={[styles.inlineToggle, dedoDecepadoHaunted && styles.inlineToggleDanger]}
                      onPress={() => setDedoDecepadoHaunted((v) => !v)}
                      testID="interlude-toggle-dedo-haunted"
                    >
                      <Ionicons
                        name={dedoDecepadoHaunted ? 'checkbox' : 'square-outline'}
                        size={18}
                        color={dedoDecepadoHaunted ? colors.danger : colors.textSecondary}
                      />
                      <Text style={styles.inlineToggleText}>
                        Assombrado (tirou 1 no 1d4 — não recupera PV/PE/SAN/PD)
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : null}
              </View>
            ) : null}

            {/* Condição de Descanso */}
            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionLabel}>Condição de Descanso</Text>
                {comfort === 'precario' && modifiers.upgradesPrecariousToNormal ? (
                  <Text style={styles.upgradeHint}>Precário → Normal (Explorador/Mateiro)</Text>
                ) : null}
              </View>
              <View style={styles.comfortGrid}>
                {REST_COMFORT_OPTIONS.map((opt) => {
                  const selected = comfort === opt.id;
                  return (
                    <TouchableOpacity
                      key={opt.id}
                      style={[styles.comfortCard, selected && styles.comfortCardActive]}
                      onPress={() => setComfort(opt.id)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      testID={`interlude-comfort-${opt.id}`}
                    >
                      <Text style={[styles.comfortTitle, selected && { color: colors.primary }]}>
                        {opt.label}
                      </Text>
                      <Text style={styles.comfortDesc}>{opt.desc}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Ações de Interlúdio */}
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionLabel}>
                Ações de Interlúdio (até 2 por cena)
              </Text>
              <View style={styles.actionsList}>
                {INTERLUDE_ACTIONS.map((act) => {
                  const count = actions.filter((a) => a === act.id).length;
                  const isActive =
                    count > 0 ||
                    (act.id === 'dormir' &&
                      modifiers.hasTurnoInvertido &&
                      useTurnoInvertidoFreeSleep) ||
                    (act.id === 'exercitar' &&
                      modifiers.hasTreinamentoMilitarizado &&
                      useTreinamentoFreeExercise);

                  const isDisabledToAdd =
                    !isActive && calculation.actionsUsed >= calculation.maxActions;

                  return (
                    <View
                      key={act.id}
                      style={[
                        styles.actionRow,
                        isActive && styles.actionRowActive,
                        isDisabledToAdd && styles.actionRowDisabled,
                      ]}
                    >
                      <TouchableOpacity
                        style={styles.actionMainTap}
                        onPress={() =>
                          act.repeatable
                            ? count === 0
                              ? handleStepRepeatableAction(act.id, 1)
                              : handleStepRepeatableAction(act.id, -1)
                            : handleToggleSingleAction(act.id)
                        }
                        disabled={isDisabledToAdd}
                        testID={`interlude-action-${act.id}`}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: isActive }}
                      >
                        <Ionicons
                          name={act.icon as any}
                          size={19}
                          color={isActive ? colors.primary : colors.textSecondary}
                        />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.actionTitle}>{act.label}</Text>
                          <Text style={styles.actionDesc}>{act.shortDesc}</Text>
                        </View>
                      </TouchableOpacity>

                      {act.repeatable ? (
                        <View style={styles.repControls}>
                          <TouchableOpacity
                            style={styles.repBtn}
                            onPress={() => handleStepRepeatableAction(act.id, -1)}
                            disabled={count <= 0}
                            testID={`interlude-action-${act.id}-dec`}
                          >
                            <Text style={styles.repBtnText}>-</Text>
                          </TouchableOpacity>
                          <Text style={styles.repCount}>{count}×</Text>
                          <TouchableOpacity
                            style={styles.repBtn}
                            onPress={() => handleStepRepeatableAction(act.id, 1)}
                            disabled={
                              calculation.actionsUsed >= calculation.maxActions &&
                              !(
                                act.id === 'exercitar' &&
                                modifiers.hasTreinamentoMilitarizado &&
                                useTreinamentoFreeExercise &&
                                count === 0
                              )
                            }
                            testID={`interlude-action-${act.id}-inc`}
                          >
                            <Text style={styles.repBtnText}>+</Text>
                          </TouchableOpacity>
                        </View>
                      ) : (
                        <Ionicons
                          name={isActive ? 'checkmark-circle' : 'ellipse-outline'}
                          size={20}
                          color={isActive ? colors.primary : colors.textMuted}
                        />
                      )}
                    </View>
                  );
                })}
              </View>
            </View>

            {/* Sub-opção: Alimentar-se */}
            {calculation.hasMealAction ? (
              <View style={styles.subOptionCard} testID="interlude-meals-panel">
                <Text style={styles.sectionLabel}>
                  Prato Escolhido ({meals.length}/{maxMeals}{' '}
                  {modifiers.hasChef ? '• Chef: 2 pratos' : 'prato'})
                </Text>
                <View style={styles.mealsGrid}>
                  {INTERLUDE_MEALS.map((meal) => {
                    const selectedCount = meals.filter((m) => m === meal.id).length;
                    const active = selectedCount > 0;
                    return (
                      <TouchableOpacity
                        key={meal.id}
                        style={[styles.mealCard, active && styles.mealCardActive]}
                        onPress={() => handleSelectMeal(meal.id)}
                        testID={`interlude-meal-${meal.id}`}
                      >
                        <View style={styles.mealHeader}>
                          <Text style={[styles.mealTitle, active && { color: colors.primary }]}>
                            {meal.label}
                          </Text>
                          {selectedCount > 1 ? (
                            <View style={styles.mealCountBadge}>
                              <Text style={styles.mealCountBadgeText}>{selectedCount}×</Text>
                            </View>
                          ) : null}
                        </View>
                        <Text style={styles.mealEffect}>
                          {isPdMode ? meal.pdEffect : meal.standardEffect}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {/* Sub-opção: Relaxar */}
            {calculation.hasRelaxAction ? (
              <View style={styles.subOptionCard} testID="interlude-relax-panel">
                <View style={styles.relaxRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.sectionLabel}>Aliados Relaxando Juntos</Text>
                    <Text style={styles.actionDesc}>
                      Cada participante na ação adiciona +1 {isPdMode ? 'PD' : 'SAN'} para todos.
                    </Text>
                  </View>
                  <View style={styles.repControls}>
                    <TouchableOpacity
                      style={styles.repBtn}
                      onPress={() => setRelaxParticipants((p) => Math.max(1, p - 1))}
                      testID="interlude-relax-dec"
                    >
                      <Text style={styles.repBtnText}>-</Text>
                    </TouchableOpacity>
                    <Text style={styles.repCount} testID="interlude-relax-count">
                      {relaxParticipants}
                    </Text>
                    <TouchableOpacity
                      style={styles.repBtn}
                      onPress={() => setRelaxParticipants((p) => Math.min(8, p + 1))}
                      testID="interlude-relax-inc"
                    >
                      <Text style={styles.repBtnText}>+</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ) : null}

            {/* Sub-opção: Manutenção / Revisar Caso */}
            {calculation.maintenanceCount > 0 ? (
              <View style={styles.subOptionCard}>
                <Text style={styles.sectionLabel}>Manutenção (Item reparado / fabricado)</Text>
                <TextInput
                  style={styles.noteInput}
                  placeholder="Ex.: Colete Tático consertado ou 1 pacote de munição"
                  placeholderTextColor={colors.textMuted}
                  value={maintenanceNote}
                  onChangeText={setMaintenanceNote}
                />
              </View>
            ) : null}

            {calculation.reviewCaseCount > 0 ? (
              <View style={styles.subOptionCard}>
                <Text style={styles.sectionLabel}>
                  Revisar Caso{' '}
                  {calculation.reviewCaseBonus > 0
                    ? `(+${calculation.reviewCaseBonus} no teste)`
                    : ''}
                </Text>
                <TextInput
                  style={styles.noteInput}
                  placeholder="Ex.: Revisou fotos do galpão com Percepção"
                  placeholderTextColor={colors.textMuted}
                  value={reviewCaseNote}
                  onChangeText={setReviewCaseNote}
                />
              </View>
            ) : null}

            {/* Opções de fechamento de cena */}
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionLabel}>Encerramento de Cena</Text>
              <TouchableOpacity
                style={[styles.inlineToggle, clearTransientConditions && styles.inlineToggleActive]}
                onPress={() => setClearTransientConditions((v) => !v)}
                testID="interlude-clear-conditions"
              >
                <Ionicons
                  name={clearTransientConditions ? 'checkbox' : 'square-outline'}
                  size={18}
                  color={clearTransientConditions ? colors.primary : colors.textSecondary}
                />
                <Text style={styles.inlineToggleText}>
                  Limpar condições passageiras e contadores 0/3 (Morrendo/Enlouquecendo)
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.inlineToggle, resetSceneTrackers && styles.inlineToggleActive]}
                onPress={() => setResetSceneTrackers((v) => !v)}
                testID="interlude-reset-ammo"
              >
                <Ionicons
                  name={resetSceneTrackers ? 'checkbox' : 'square-outline'}
                  size={18}
                  color={resetSceneTrackers ? colors.primary : colors.textSecondary}
                />
                <Text style={styles.inlineToggleText}>
                  Resetar status de munição por cena das armas
                </Text>
              </TouchableOpacity>
            </View>

            {/* Prévia de recuperação */}
            <View
              style={[
                styles.previewBox,
                {
                  borderColor: isDark ? 'rgba(16, 185, 129, 0.45)' : '#10B981',
                  backgroundColor: isDark ? 'rgba(16, 185, 129, 0.1)' : '#ECFDF5',
                },
              ]}
              testID="interlude-preview-box"
            >
              <Text style={styles.previewTitle}>Prévia de Recuperação</Text>
              {calculation.summaryLines.length === 0 ? (
                <Text style={styles.previewEmpty}>
                  Selecione até 2 ações de interlúdio para calcular a recuperação.
                </Text>
              ) : (
                calculation.summaryLines.map((line, i) => (
                  <Text key={i} style={styles.previewLine}>
                    • {line}
                  </Text>
                ))
              )}
              {calculation.warnings.map((w, i) => (
                <Text key={`w_${i}`} style={styles.warningLine}>
                  ⚠️ {w}
                </Text>
              ))}
            </View>
          </ScrollView>

          {/* Footer */}
          <View style={styles.footer}>
            <TouchableOpacity
              style={[styles.footerBtn, styles.cancelBtn]}
              onPress={onClose}
              testID="interlude-cancel-btn"
            >
              <Text style={styles.cancelBtnText}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.footerBtn, styles.confirmBtn, !canApply && styles.confirmBtnDisabled]}
              disabled={!canApply}
              onPress={() => {
                onApply(calculation);
                onClose();
              }}
              testID="interlude-apply-btn"
            >
              <Ionicons name="checkmark-done" size={16} color="#FFF" />
              <Text style={styles.confirmBtnText}>Aplicar Interlúdio</Text>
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
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      backgroundColor: colors.surfaceElevated,
      gap: 10,
    },
    headerTagRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      flexWrap: 'wrap',
    },
    headerTag: {
      color: colors.primary,
      fontSize: 10,
      fontWeight: '900',
      letterSpacing: 0.6,
    },
    pdBadge: {
      backgroundColor: 'rgba(168, 85, 247, 0.16)',
      borderWidth: 1,
      borderColor: '#A855F7',
      borderRadius: 5,
      paddingHorizontal: 6,
      paddingVertical: 1,
    },
    pdBadgeText: {
      color: '#A855F7',
      fontSize: 10,
      fontWeight: '800',
    },
    title: {
      color: colors.text,
      fontSize: 16,
      fontWeight: '800',
      marginTop: 2,
    },
    subtitle: {
      color: colors.textSecondary,
      fontSize: 11,
      fontWeight: '600',
    },
    actionsCounterPill: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 8,
      paddingHorizontal: 8,
      paddingVertical: 4,
    },
    actionsCounterText: {
      color: colors.text,
      fontSize: 12,
      fontWeight: '800',
    },
    closeBtn: {
      padding: 4,
    },
    body: {
      flexShrink: 1,
    },
    bodyContent: {
      padding: 14,
      gap: 14,
    },
    sectionBlock: {
      gap: 8,
    },
    sectionHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: 6,
    },
    sectionLabel: {
      color: colors.text,
      fontSize: 12,
      fontWeight: '800',
      textTransform: 'uppercase',
      letterSpacing: 0.4,
    },
    upgradeHint: {
      color: colors.success,
      fontSize: 11,
      fontWeight: '700',
    },
    modifiersBox: {
      backgroundColor: colors.surfaceElevated,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 10,
      gap: 8,
    },
    chipsWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
    },
    modifierChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.primarySoft,
      borderRadius: 6,
      paddingHorizontal: 8,
      paddingVertical: 4,
    },
    modifierChipText: {
      color: colors.text,
      fontSize: 11,
      fontWeight: '700',
    },
    inlineToggle: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      padding: 8,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    inlineToggleActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primarySoft,
    },
    inlineToggleDanger: {
      borderColor: colors.danger,
      backgroundColor: 'rgba(239, 68, 68, 0.1)',
    },
    inlineToggleText: {
      flex: 1,
      color: colors.text,
      fontSize: 12,
      fontWeight: '600',
    },
    dedoBox: {
      gap: 6,
      paddingTop: 4,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    dedoHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    dedoTitle: {
      color: colors.textSecondary,
      fontSize: 11,
      fontWeight: '700',
      flex: 1,
    },
    dedoRollBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.primary,
      borderRadius: 6,
      paddingHorizontal: 8,
      paddingVertical: 5,
    },
    dedoRollBtnText: {
      color: '#FFF',
      fontSize: 11,
      fontWeight: '800',
    },
    comfortGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    comfortCard: {
      flexGrow: 1,
      minWidth: '45%',
      padding: 10,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceElevated,
      gap: 2,
    },
    comfortCardActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primarySoft,
    },
    comfortTitle: {
      color: colors.text,
      fontSize: 13,
      fontWeight: '800',
    },
    comfortDesc: {
      color: colors.textSecondary,
      fontSize: 11,
    },
    actionsList: {
      gap: 8,
    },
    actionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: 10,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceElevated,
      gap: 8,
    },
    actionRowActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primarySoft,
    },
    actionRowDisabled: {
      opacity: 0.52,
    },
    actionMainTap: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    actionTitle: {
      color: colors.text,
      fontSize: 13,
      fontWeight: '800',
    },
    actionDesc: {
      color: colors.textSecondary,
      fontSize: 11,
      lineHeight: 15,
    },
    repControls: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    repBtn: {
      width: 28,
      height: 28,
      borderRadius: 7,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    repBtnText: {
      color: colors.text,
      fontSize: 15,
      fontWeight: '800',
    },
    repCount: {
      color: colors.text,
      fontSize: 13,
      fontWeight: '800',
      minWidth: 22,
      textAlign: 'center',
    },
    subOptionCard: {
      backgroundColor: colors.surfaceElevated,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 10,
      gap: 8,
    },
    mealsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    mealCard: {
      flexGrow: 1,
      minWidth: '46%',
      padding: 9,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      gap: 3,
    },
    mealCardActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primarySoft,
    },
    mealHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 4,
    },
    mealTitle: {
      color: colors.text,
      fontSize: 12,
      fontWeight: '800',
    },
    mealCountBadge: {
      backgroundColor: colors.primary,
      borderRadius: 5,
      paddingHorizontal: 5,
      paddingVertical: 1,
    },
    mealCountBadgeText: {
      color: '#FFF',
      fontSize: 10,
      fontWeight: '800',
    },
    mealEffect: {
      color: colors.textSecondary,
      fontSize: 11,
      lineHeight: 14,
    },
    relaxRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    noteInput: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 8,
      paddingHorizontal: 10,
      paddingVertical: 8,
      color: colors.text,
      fontSize: 12,
    },
    previewBox: {
      borderRadius: 10,
      borderWidth: 1,
      padding: 12,
      gap: 4,
    },
    previewTitle: {
      color: colors.text,
      fontSize: 12,
      fontWeight: '900',
      textTransform: 'uppercase',
      letterSpacing: 0.4,
      marginBottom: 2,
    },
    previewEmpty: {
      color: colors.textSecondary,
      fontSize: 12,
    },
    previewLine: {
      color: colors.text,
      fontSize: 12,
      fontWeight: '700',
      lineHeight: 17,
    },
    warningLine: {
      color: colors.danger,
      fontSize: 11,
      fontWeight: '700',
      marginTop: 2,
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
    confirmBtnDisabled: {
      opacity: 0.5,
    },
    confirmBtnText: {
      color: '#FFF',
      fontSize: 13,
      fontWeight: '800',
    },
  });

export default InterludeModal;

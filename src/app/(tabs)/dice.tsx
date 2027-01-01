import React, { useEffect, useState } from 'react';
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
import { useApp } from '../../context/AppContext';
import { ThemeColors, useTheme, useThemedStyles, VisualStyleTokens } from '../../theme';
import { AtmosphericBackground } from '../../components/AtmosphericBackground';
import { TrainingDegree } from '../../types/compendium';
import { confirmAction, showAlert } from '../../utils/alert';
import { useWebEscapeClose } from '../../utils/webKeyboardShortcuts';
import {
  DEFAULT_QUICK_FORMULAS,
  loadQuickFormulas,
  addCustomFormula,
  removeCustomFormula,
} from '../../utils/dice';

const ATTRIBUTE_VALUES = [-1, 0, 1, 2, 3, 4, 5, 6];
const TRAINING_DEGREES: Array<{ label: string; value: TrainingDegree }> = [
  { label: 'Destreinado (+0)', value: 0 },
  { label: 'Treinado (+5)', value: 5 },
  { label: 'Veterano (+10)', value: 10 },
  { label: 'Expert (+15)', value: 15 },
];

export default function DiceScreen() {
  const { rollSkillTest, rollFormula, rollHistory, clearRollHistory } = useApp();
  const { colors, visualStyle } = useTheme();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 10);
  const styles = useThemedStyles(createStyles);

  const [attrDice, setAttrDice] = useState<number>(2);
  const [training, setTraining] = useState<TrainingDegree>(5);
  const [otherBonus, setOtherBonus] = useState<number>(0);
  const [critThreat, setCritThreat] = useState<number>(20);
  const [customFormula, setCustomFormula] = useState<string>('4d6+4');

  const [quickFormulas, setQuickFormulas] = useState<string[]>(DEFAULT_QUICK_FORMULAS);
  const [showAddFormulaModal, setShowAddFormulaModal] = useState<boolean>(false);
  const [newFormulaInput, setNewFormulaInput] = useState<string>('');

  useEffect(() => {
    loadQuickFormulas().then(setQuickFormulas);
  }, []);

  useWebEscapeClose(showAddFormulaModal, () => setShowAddFormulaModal(false));

  useEffect(() => {
    if (!showAddFormulaModal || Platform.OS === 'web') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setShowAddFormulaModal(false);
      return true;
    });
    return () => sub.remove();
  }, [showAddFormulaModal]);

  const handleAddFormula = async () => {
    const trimmed = newFormulaInput.trim();
    if (!trimmed) return;
    const res = await addCustomFormula(trimmed);
    if (!res.success) {
      showAlert('Fórmula Inválida', res.error || 'Verifique o formato da fórmula.');
      return;
    }
    setQuickFormulas(res.formulas);
    setNewFormulaInput('');
    setShowAddFormulaModal(false);
  };

  const handleRemoveFormula = (formula: string) => {
    if (DEFAULT_QUICK_FORMULAS.includes(formula)) {
      showAlert('Fórmula Padrão', 'Fórmulas padrão do sistema não podem ser removidas.');
      return;
    }
    confirmAction({
      title: 'Remover Atalho de Dado',
      message: `Deseja remover a fórmula personalizada "${formula}" dos seus atalhos?`,
      confirmText: 'Remover',
      destructive: true,
      onConfirm: async () => {
        const updated = await removeCustomFormula(formula);
        setQuickFormulas(updated);
      },
    });
  };

  const totalBonus = training + otherBonus;

  return (
    <View style={styles.container}>
      <AtmosphericBackground />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={[styles.content, { paddingBottom: 90 + bottomInset }]}>
      {/* Card 1: Teste de Perícia (Sistema Ordem Paranormal) */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Ionicons name="shield-checkmark" size={20} color={colors.primary} />
          <Text style={styles.cardTitle}>Teste de Perícia (d20 Ordem)</Text>
        </View>

        <Text style={styles.subLabel}>
          Atributo (Dados d20) — 0 rola 2d20 e escolhe o pior; 1+ escolhe o melhor:
        </Text>
        <View style={styles.rowWrap}>
          {ATTRIBUTE_VALUES.map((val) => {
            const active = attrDice === val;
            return (
              <TouchableOpacity
                key={val}
                style={[styles.numPill, active && styles.numPillActive]}
                onPress={() => setAttrDice(val)}
              >
                <Text style={[styles.numPillText, active && styles.numPillTextActive]}>
                  {val <= 0 ? `${val} (${2 + Math.abs(val)}d20 pior)` : `${val}d20`}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={styles.subLabel}>Grau de Treinamento:</Text>
        <View style={styles.rowWrap}>
          {TRAINING_DEGREES.map((deg) => {
            const active = training === deg.value;
            return (
              <TouchableOpacity
                key={deg.value}
                style={[styles.numPill, active && styles.numPillActive]}
                onPress={() => setTraining(deg.value)}
              >
                <Text style={[styles.numPillText, active && styles.numPillTextActive]}>
                  {deg.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.bonusRow}>
          <Text style={styles.subLabel}>Outros Modificadores / Bônus circunstanciais:</Text>
          <View style={styles.stepper}>
            {[-5, -2, -1, 1, 2, 5].map((delta) => (
              <TouchableOpacity
                key={delta}
                style={styles.stepBtn}
                onPress={() => setOtherBonus((b) => b + delta)}
                hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
              >
                <Text style={styles.stepBtnText}>{delta > 0 ? `+${delta}` : delta}</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity style={styles.stepBtn} onPress={() => setOtherBonus(0)} hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}>
              <Text style={[styles.stepBtnText, { color: colors.primary }]}>Zerar</Text>
            </TouchableOpacity>
            <Text style={styles.bonusValue}>
              Total Bônus: {totalBonus >= 0 ? `+${totalBonus}` : totalBonus}
            </Text>
          </View>
        </View>

        <Text style={styles.subLabel}>Margem de Ameaça (Acerto Crítico):</Text>
        <View style={styles.rowWrap}>
          {[20, 19, 18, 17, 16, 15].map((threat) => {
            const active = critThreat === threat;
            return (
              <TouchableOpacity
                key={threat}
                style={[styles.numPill, active && styles.numPillActive]}
                onPress={() => setCritThreat(threat)}
              >
                <Text style={[styles.numPillText, active && styles.numPillTextActive]}>
                  {threat === 20 ? '20 (Padrão)' : `${threat}+`}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <TouchableOpacity
          style={styles.rollMainBtn}
          onPress={() =>
            rollSkillTest(
              attrDice,
              totalBonus,
              `Teste (${attrDice}d20 ${totalBonus >= 0 ? '+' : ''}${totalBonus}${critThreat < 20 ? ` • Crít: ${critThreat}` : ''})`,
              critThreat
            )
          }
        >
          <Ionicons name="dice" size={20} color="#FFF" />
          <Text style={styles.rollMainBtnText} numberOfLines={1} adjustsFontSizeToFit>
            Rolar Teste ({attrDice}d20 {totalBonus >= 0 ? '+' : ''}{totalBonus}{critThreat < 20 ? ` • ${critThreat}+` : ''})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Card 2: Rolador Livre de Fórmulas */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Ionicons name="calculator" size={20} color={colors.accent} />
          <Text style={styles.cardTitle}>Rolador Livre de Fórmulas (Dano / Cura / Efeito)</Text>
        </View>

        <View style={styles.formulaInputRow}>
          <TextInput
            style={styles.formulaInput}
            value={customFormula}
            onChangeText={setCustomFormula}
            placeholder="Ex: 4d6+10, 2d8+1d6, 8d6"
            placeholderTextColor={colors.textMuted}
          />
          <TouchableOpacity
            style={styles.formulaRollBtn}
            onPress={() => rollFormula(customFormula, `Fórmula (${customFormula})`)}
          >
            <Text style={styles.formulaRollBtnText}>Rolar</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.rowWrap}>
          {quickFormulas.map((qf) => {
            const isCustom = !DEFAULT_QUICK_FORMULAS.includes(qf);
            return (
              <TouchableOpacity
                key={qf}
                style={[
                  styles.quickDieBtn,
                  isCustom && { borderColor: colors.primary, backgroundColor: colors.primarySoft },
                ]}
                onPress={() => rollFormula(qf, `Dados (${qf})`)}
                onLongPress={() => isCustom && handleRemoveFormula(qf)}
                accessibilityLabel={isCustom ? `Fórmula customizada ${qf}. Toque longo para remover.` : `Dados ${qf}`}
              >
                <Ionicons
                  name={isCustom ? 'flash-outline' : 'dice-outline'}
                  size={14}
                  color={isCustom ? colors.primary : colors.accent}
                />
                <Text
                  style={[
                    styles.quickDieText,
                    isCustom && { color: colors.primary, fontWeight: '800' },
                  ]}
                >
                  {qf}
                </Text>
                {isCustom && (
                  <TouchableOpacity
                    onPress={() => handleRemoveFormula(qf)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons name="close-circle" size={13} color={colors.danger} />
                  </TouchableOpacity>
                )}
              </TouchableOpacity>
            );
          })}

          <TouchableOpacity
            style={[
              styles.quickDieBtn,
              { borderStyle: 'dashed', borderColor: colors.primary, backgroundColor: 'transparent' },
            ]}
            onPress={() => setShowAddFormulaModal(true)}
            accessibilityLabel="Criar novo atalho de dado"
          >
            <Ionicons name="add-circle-outline" size={15} color={colors.primary} />
            <Text style={[styles.quickDieText, { color: colors.primary, fontWeight: '800' }]}>
              + Novo Dado
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Histórico de Rolagens */}
      <View style={styles.card}>
        <View style={styles.historyHeader}>
          <Text style={styles.cardTitle}>Histórico da Sessão ({rollHistory.length})</Text>
          {rollHistory.length > 0 && (
            <TouchableOpacity onPress={clearRollHistory}>
              <Text style={styles.clearText}>Limpar</Text>
            </TouchableOpacity>
          )}
        </View>

        {rollHistory.length === 0 ? (
          <Text style={styles.emptyHistory}>Nenhuma rolagem feita ainda.</Text>
        ) : (
          rollHistory.map((item) => (
            <View key={item.id} style={styles.historyRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.historyLabel}>
                  {item.label} <Text style={styles.historyTime}>• {item.timestamp}</Text>
                </Text>
                <Text style={styles.historyDetail}>
                  {item.formulaText} → [{item.diceResults.join(', ')}]
                  {item.chosenDie !== undefined ? ` (Dado: ${item.chosenDie})` : ''}
                </Text>
                {item.appliedPenalties && item.appliedPenalties.length > 0 ? (
                  <View style={styles.historyPenaltiesRow}>
                    {item.appliedPenalties.map((penTag, idx) => (
                      <View key={`${penTag}_${idx}`} style={styles.historyPenaltyChip}>
                        <Text style={styles.historyPenaltyChipText}>{penTag}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>
              <View
                style={[
                  styles.historyTotalBox,
                  item.isCritical && { borderColor: colors.success },
                  item.isFumble && { borderColor: colors.danger },
                ]}
              >
                <Text style={styles.historyTotalText}>{item.total}</Text>
              </View>
            </View>
          ))
        )}
      </View>

      <Modal
        visible={showAddFormulaModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAddFormulaModal(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', alignItems: 'center', padding: 20 }}>
          <View style={{ width: '100%', maxWidth: 400, backgroundColor: colors.surfaceElevated, borderRadius: 12, padding: 20, borderWidth: 1, borderColor: colors.border }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>Adicionar Novo Dado</Text>
              <TouchableOpacity onPress={() => setShowAddFormulaModal(false)}>
                <Ionicons name="close" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 14 }}>
              Digite uma fórmula de dados para salvar como atalho rápido no rolador livre (ex: 2d20+5, 3d6+2, 1d100):
            </Text>
            <TextInput
              style={{
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 8,
                paddingHorizontal: 12,
                paddingVertical: 10,
                color: colors.text,
                fontSize: 16,
                fontWeight: '700',
                marginBottom: 16,
              }}
              value={newFormulaInput}
              onChangeText={setNewFormulaInput}
              placeholder="Ex: 2d8+1d6+4"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
              <TouchableOpacity
                style={{ paddingVertical: 8, paddingHorizontal: 14, borderRadius: 6 }}
                onPress={() => setShowAddFormulaModal(false)}
              >
                <Text style={{ color: colors.textSecondary, fontWeight: '600' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{ backgroundColor: colors.primary, paddingVertical: 8, paddingHorizontal: 16, borderRadius: 6 }}
                onPress={handleAddFormula}
              >
                <Text style={{ color: visualStyle.surfaces.onPrimary, fontWeight: '800' }}>Salvar Dado</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
      </ScrollView>
    </View>
  );
}

const createStyles = (colors: ThemeColors, isDark: boolean, visualStyle: VisualStyleTokens) => {
  const isGlass = visualStyle.id === 'cris_glass';
  const glassCardExtras: any = {
    ...(isGlass
      ? { borderTopColor: isDark ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.72)' }
      : {}),
    ...(Platform.OS === 'web' && visualStyle.surfaces.webBackdropBlur
      ? { backdropFilter: visualStyle.surfaces.webBackdropBlur }
      : {}),
  };
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    content: {
      padding: 14,
      paddingBottom: 100,
      gap: 14,
    },
    card: {
      backgroundColor: visualStyle.surfaces.cardBg,
      borderRadius: visualStyle.radii.card,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      gap: 12,
      ...glassCardExtras,
    },
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    cardTitle: {
      color: colors.text,
      fontSize: 16,
      fontWeight: '800',
      fontFamily: visualStyle.fonts.display,
    },
    subLabel: {
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: '700',
    },
    rowWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    numPill: {
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      paddingHorizontal: 11,
      paddingVertical: 8,
    },
    numPillActive: {
      backgroundColor: colors.primarySoft,
      borderColor: colors.primary,
    },
    numPillText: {
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: '700',
    },
    numPillTextActive: {
      color: colors.primary,
      fontWeight: '800',
    },
    bonusRow: {
      gap: 8,
    },
    stepper: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      flexWrap: 'wrap',
    },
    stepBtn: {
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 8,
      paddingHorizontal: 11,
      paddingVertical: 8,
      minHeight: 34,
      justifyContent: 'center',
      alignItems: 'center',
    },
    stepBtnText: {
      color: colors.text,
      fontWeight: '800',
      fontSize: 12,
    },
    bonusValue: {
      color: colors.text,
      fontSize: 16,
      fontWeight: '900',
      minWidth: 36,
      textAlign: 'center',
    },
    rollMainBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: colors.primary,
      paddingVertical: 14,
      borderRadius: visualStyle.radii.button,
      marginTop: 4,
    },
    rollMainBtnText: {
      color: visualStyle.surfaces.onPrimary,
      fontSize: 15,
      fontWeight: '900',
    },
    formulaInputRow: {
      flexDirection: 'row',
      gap: 8,
    },
    formulaInput: {
      flex: 1,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: visualStyle.radii.input,
      paddingHorizontal: 12,
      color: colors.text,
      fontSize: 15,
      fontWeight: '700',
      height: 44,
    },
    formulaRollBtn: {
      backgroundColor: colors.accent,
      paddingHorizontal: 18,
      borderRadius: visualStyle.radii.button,
      alignItems: 'center',
      justifyContent: 'center',
    },
    formulaRollBtnText: {
      color: '#FFF',
      fontWeight: '800',
      fontSize: 14,
    },
    quickDieBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.accent,
      borderRadius: 9,
      paddingHorizontal: 10,
      paddingVertical: 7,
    },
    quickDieText: {
      color: colors.text,
      fontSize: 12,
      fontWeight: '700',
    },
    historyHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    clearText: {
      color: colors.primary,
      fontSize: 12,
      fontWeight: '700',
    },
    emptyHistory: {
      color: colors.textMuted,
      fontSize: 13,
    },
    historyRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingTop: 10,
    },
    historyLabel: {
      color: colors.text,
      fontWeight: '700',
      fontSize: 13,
    },
    historyTime: {
      color: colors.textMuted,
      fontWeight: '400',
      fontSize: 11,
    },
    historyDetail: {
      color: colors.textSecondary,
      fontSize: 12,
      marginTop: 2,
    },
    historyPenaltiesRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 4,
      marginTop: 4,
    },
    historyPenaltyChip: {
      backgroundColor: 'rgba(239, 68, 68, 0.14)',
      borderWidth: 1,
      borderColor: colors.danger,
      borderRadius: 6,
      paddingHorizontal: 6,
      paddingVertical: 2,
    },
    historyPenaltyChipText: {
      color: colors.danger,
      fontSize: 10,
      fontWeight: '800',
    },
    historyTotalBox: {
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      minWidth: 44,
      height: 38,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 8,
    },
    historyTotalText: {
      color: colors.text,
      fontSize: 17,
      fontWeight: '900',
    },
  });
};

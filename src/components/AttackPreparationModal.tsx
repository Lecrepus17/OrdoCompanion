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
  AgentDamageProfile,
  CharacterAttack,
  CharacterSheet,
  CompendiumEntity,
  CustomWeapon,
  ParanormalElement,
  ResolvedAttackDamage,
  SituationalDamageToggles,
} from '../types/compendium';
import { summarizeActiveConditions } from '../utils/conditionsEffects';
import { getAtaqueEspecialBonus, resolveAgentAttackDamage } from '../utils/damageModifiers';
import { calculateCharacterVitals } from '../utils/progression';
import { hasWeaponCompensador } from '../utils/weapons';

export interface AttackPreparationModalProps {
  visible: boolean;
  attack: CharacterAttack | null;
  character: CharacterSheet | null;
  customWeapon?: CustomWeapon;
  profile: AgentDamageProfile;
  versatileMode?: 0 | 1;
  getEntityById?: (id: string) => CompendiumEntity | undefined;
  onClose: () => void;
  onConfirmRoll: (params: {
    mode: 'attack' | 'damage' | 'crit';
    resolved: ResolvedAttackDamage;
    toggles: SituationalDamageToggles;
  }) => void;
}

const AMALDI_ELEMENTS: ParanormalElement[] = ['Sangue', 'Morte', 'Conhecimento', 'Energia'];

export const AttackPreparationModal: React.FC<AttackPreparationModalProps> = ({
  visible,
  attack,
  character,
  customWeapon,
  profile,
  versatileMode,
  getEntityById,
  onClose,
  onConfirmRoll,
}) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useThemedStyles(createStyles);

  const [toggles, setToggles] = useState<SituationalDamageToggles>({});

  useEffect(() => {
    if (visible) {
      setToggles(versatileMode === 1 ? { versatileMode: 1 } : {});
    }
  }, [visible, attack?.id, versatileMode]);

  // Intercepta botão físico de retorno no Android APK
  useEffect(() => {
    if (!visible) return;
    if (Platform.OS !== 'web' && typeof document === 'undefined') {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        onClose();
        return true;
      });
      return () => sub.remove();
    }
    return undefined;
  }, [visible, onClose]);

  const resolved = useMemo<ResolvedAttackDamage | null>(() => {
    if (!attack || !character) return null;
    return resolveAgentAttackDamage({
      attack,
      character,
      customWeapon,
      toggles,
      profile,
      getEntityById,
    });
  }, [attack, character, customWeapon, toggles, profile, getEntityById]);

  const passiveResolved = useMemo<ResolvedAttackDamage | null>(() => {
    if (!attack || !character) return null;
    return resolveAgentAttackDamage({
      attack,
      character,
      customWeapon,
      toggles: toggles.versatileMode === 1 ? { versatileMode: 1 } : {},
      profile,
      getEntityById,
    });
  }, [attack, character, customWeapon, profile, toggles.versatileMode, getEntityById]);

  if (!visible || !attack || !character || !resolved || !passiveResolved) {
    return null;
  }

  const peRound = Math.max(
    character.peRound || 0,
    calculateCharacterVitals(character).peRound
  );
  const effortLabel = character.useDeterminationPoints ? 'PD' : 'PE';
  const peCurrent = character.useDeterminationPoints
    ? (character.pdCurrent ?? 0) + (character.pdTemp ?? 0)
    : (character.peCurrent ?? 0) + (character.peTemp ?? 0);
  const peBlocked =
    resolved.totalPeCost > 0 && (resolved.peCostExceedsLimit || resolved.peCostExceedsCurrent);

  const isFirearmOrAuto =
    customWeapon?.weaponType === 'Fogo' ||
    (attack.special || '').toLowerCase().includes('automátic') ||
    (attack.special || '').toLowerCase().includes('balístico') ||
    (attack.name || '').toLowerCase().includes('submetralhadora') ||
    (attack.name || '').toLowerCase().includes('fuzil') ||
    (attack.name || '').toLowerCase().includes('metralhadora');
  const hasCompensador = hasWeaponCompensador(attack, customWeapon);
  const weaponModTextNorm = [
    ...(customWeapon?.modifications || []),
    attack.special || '',
    customWeapon?.specialRules || '',
  ]
    .join(' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  const hasEnergetica = weaponModTextNorm.includes('energetica') || weaponModTextNorm.includes('energetic');
  const hasEmpuxo = weaponModTextNorm.includes('empuxo');
  const hasAntielemento = weaponModTextNorm.includes('antielemento');
  const hasErosiva = weaponModTextNorm.includes('erosiva');

  const rawWeaponDmgExpr = customWeapon?.baseDamage || attack.damage || '';
  const versatileParts = rawWeaponDmgExpr.includes('/')
    ? rawWeaponDmgExpr
        .split('/')
        .map((p) => p.trim())
        .filter(Boolean)
    : [];
  const isDoubleBarrel =
    (attack.name || '').toLowerCase().includes('cano duplo') ||
    (attack.name || '').toLowerCase().includes('espingarda');

  const specialPeOptions = [0, 2, 3, 4, 5];
  const currentSpecialPe = toggles.ataqueEspecialPeSpent || 0;
  const currentAlloc = toggles.ataqueEspecialAllocation || 'damage';
  const condSummary = summarizeActiveConditions(character.activeConditions);
  const isGrabbed = condSummary.effectiveIds.includes('agarrado');
  const activeConditionAlerts: string[] = [];
  if (condSummary.peCostDelta > 0) {
    activeConditionAlerts.push(
      `Alquebrado: +${condSummary.peCostDelta} ${effortLabel} por uso de habilidade/ritual ou ataque com gasto de ${effortLabel}.`
    );
  }
  if (isGrabbed) {
    activeConditionAlerts.push(
      'Agarrado: penalidade em ataques (-2) e só pode atacar com armas leves.'
    );
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View
        style={[
          styles.overlay,
          {
            paddingTop: Math.max(insets.top + 8, 20),
            paddingBottom: Math.max(insets.bottom + 8, 20),
          },
        ]}
        testID="attack-preparation-modal"
      >
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} />

        <View style={styles.card}>
          {/* HEADER */}
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.headerTag}>PREPARAÇÃO DE GOLPE TÁTICO</Text>
              <Text style={styles.title} numberOfLines={1}>
                {attack.name}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              testID="prep-btn-close"
              accessibilityLabel="Fechar preparação de golpe"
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
            {activeConditionAlerts.length > 0 && (
              <View
                style={{
                  backgroundColor: 'rgba(245, 158, 11, 0.14)',
                  borderWidth: 1,
                  borderColor: colors.warning,
                  borderRadius: 10,
                  padding: 10,
                  marginBottom: 10,
                  gap: 4,
                }}
                testID="prep-active-conditions-warning"
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Ionicons name="warning-outline" size={16} color={colors.warning} />
                  <Text style={{ fontSize: 11, fontWeight: '800', color: colors.warning, letterSpacing: 0.4 }}>
                    AVISOS DE CONDIÇÕES ATIVAS
                  </Text>
                </View>
                {activeConditionAlerts.map((msg, i) => (
                  <Text key={i} style={{ fontSize: 12, color: colors.text, lineHeight: 17 }}>
                    • {msg}
                  </Text>
                ))}
              </View>
            )}

            {/* SEÇÃO 1: BÔNUS PERMANENTES DO AGENTE */}
            <View style={styles.sectionBox}>
              <Text style={styles.sectionHeader}>1. BÔNUS PERMANENTES DO AGENTE</Text>
              {passiveResolved.breakdown.map((comp, idx) => (
                <View key={`${comp.source}_${idx}`} style={styles.breakdownRow}>
                  <Text style={styles.breakdownSource}>{comp.source}</Text>
                  <Text
                    style={[
                      styles.breakdownExpr,
                      comp.multipliesOnCrit && styles.breakdownMultTag,
                    ]}
                  >
                    {comp.expression}
                    {comp.multipliesOnCrit ? ' (×crít)' : ''}
                  </Text>
                </View>
              ))}
              <View style={styles.subtotalRow}>
                <Text style={styles.subtotalLabel}>Subtotal Passivo</Text>
                <Text style={styles.subtotalValue}>{passiveResolved.displayDamage}</Text>
              </View>
            </View>

            {/* SEÇÃO 2: MODIFICADORES SITUACIONAIS & GASTO DE PE */}
            <View style={styles.sectionBox}>
              <Text style={styles.sectionHeader}>2. MODIFICADORES SITUACIONAIS & GASTO DE {effortLabel}</Text>

              {/* Modo Versátil / Duplo */}
              {versatileParts.length >= 2 && (
                <View style={styles.subGroup}>
                  <Text style={styles.subGroupTitle}>Modo de Ataque (Versátil)</Text>
                  <View style={styles.chipsRow}>
                    {([0, 1] as const).map((modeIdx) => {
                      const active = (toggles.versatileMode ?? 0) === modeIdx;
                      const partLabel =
                        modeIdx === 0
                          ? isDoubleBarrel
                            ? `1 Cano (${versatileParts[0]})`
                            : `1 Mão (${versatileParts[0]})`
                          : isDoubleBarrel
                          ? `Ambos os Canos (${versatileParts[1]})`
                          : `2 Mãos (${versatileParts[1]})`;
                      return (
                        <TouchableOpacity
                          key={modeIdx}
                          style={[styles.chipBtn, active && styles.chipBtnActive]}
                          onPress={() =>
                            setToggles((prev) => ({
                              ...prev,
                              versatileMode: modeIdx,
                            }))
                          }
                          testID={`prep-versatile-mode-${modeIdx}`}
                        >
                          <Text style={[styles.chipText, active && styles.chipTextActive]}>
                            {partLabel}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              )}

              {/* Ataque Especial (Combatente) */}
              {profile.ataqueEspecialMaxPe > 0 && (
                <View style={styles.subGroup}>
                  <View style={styles.subGroupHeaderRow}>
                    <Text style={styles.subGroupTitle}>
                      Ataque Especial (Máx {profile.ataqueEspecialMaxPe} {effortLabel} / +{getAtaqueEspecialBonus(profile.ataqueEspecialMaxPe)})
                    </Text>
                    {profile.hasExDuraoDiscount && (
                      <View style={styles.exDuraoBadge} testID="prep-ex-durao-badge">
                        <Text style={styles.exDuraoBadgeText}>-1 {effortLabel} (ex-Durão)</Text>
                      </View>
                    )}
                  </View>
                  <View style={styles.chipsRow}>
                    {specialPeOptions.map((pe) => {
                      const disabled = pe > 0 && pe > profile.ataqueEspecialMaxPe;
                      const active = currentSpecialPe === pe;
                      const rawBonus = pe > 0 ? getAtaqueEspecialBonus(pe) : 0;
                      const displayPe =
                        pe === 0 ? 0 : profile.hasExDuraoDiscount ? Math.max(1, pe - 1) : pe;
                      const label = pe === 0 ? `0 ${effortLabel}` : `${displayPe} ${effortLabel} (+${rawBonus})`;
                      return (
                        <TouchableOpacity
                          key={pe}
                          disabled={disabled}
                          style={[
                            styles.chipBtn,
                            active && styles.chipBtnActive,
                            disabled && styles.chipBtnDisabled,
                          ]}
                          onPress={() =>
                            setToggles((prev) => ({
                              ...prev,
                              ataqueEspecialPeSpent: pe,
                            }))
                          }
                          testID={`prep-ataque-especial-pe-${pe}`}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              active && styles.chipTextActive,
                              disabled && styles.chipTextDisabled,
                            ]}
                          >
                            {label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {currentSpecialPe >= 2 && (
                    <View style={styles.allocRow}>
                      <Text style={styles.allocLabel}>Alocar em:</Text>
                      {(['damage', 'attack', 'split'] as const).map((alloc) => {
                        const active = currentAlloc === alloc;
                        const label =
                          alloc === 'damage' ? 'Dano' : alloc === 'attack' ? 'Ataque' : 'Dividir';
                        return (
                          <TouchableOpacity
                            key={alloc}
                            style={[styles.allocBtn, active && styles.allocBtnActive]}
                            onPress={() =>
                              setToggles((prev) => ({
                                ...prev,
                                ataqueEspecialAllocation: alloc,
                              }))
                            }
                            testID={`prep-alloc-${alloc}`}
                          >
                            <Text style={[styles.allocBtnText, active && styles.allocBtnTextActive]}>
                              {label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}
                </View>
              )}

              {/* Ataque Furtivo / Assassinar (Infiltrador) */}
              {Boolean(profile.ataqueFurtivoDice) && (
                <View style={styles.togglesList}>
                  <TouchableOpacity
                    style={[styles.toggleRow, toggles.ataqueFurtivoActive && styles.toggleRowActive]}
                    onPress={() =>
                      setToggles((prev) => ({
                        ...prev,
                        ataqueFurtivoActive: !prev.ataqueFurtivoActive,
                        assassinatoFurtivoD8Active: !prev.ataqueFurtivoActive
                          ? prev.assassinatoFurtivoD8Active
                          : false,
                        assassinarActive: !prev.ataqueFurtivoActive ? prev.assassinarActive : false,
                      }))
                    }
                    testID="prep-toggle-furtivo"
                  >
                    <Ionicons
                      name={toggles.ataqueFurtivoActive ? 'checkbox' : 'square-outline'}
                      size={20}
                      color={toggles.ataqueFurtivoActive ? colors.primary : colors.textSecondary}
                    />
                    <Text style={styles.toggleText}>
                      Ataque Furtivo (+{profile.ataqueFurtivoDice} • 1 {effortLabel})
                    </Text>
                  </TouchableOpacity>

                  {profile.hasAssassinatoFurtivo && toggles.ataqueFurtivoActive && (
                    <TouchableOpacity
                      style={[
                        styles.toggleRow,
                        toggles.assassinatoFurtivoD8Active && styles.toggleRowActive,
                      ]}
                      onPress={() =>
                        setToggles((prev) => ({
                          ...prev,
                          assassinatoFurtivoD8Active: !prev.assassinatoFurtivoD8Active,
                        }))
                      }
                      testID="prep-toggle-assassinato-furtivo-d8"
                    >
                      <Ionicons
                        name={toggles.assassinatoFurtivoD8Active ? 'checkbox' : 'square-outline'}
                        size={20}
                        color={
                          toggles.assassinatoFurtivoD8Active ? colors.primary : colors.textSecondary
                        }
                      />
                      <Text style={styles.toggleText}>
                        Assassinato Furtivo — Converter para d8 (+2 {effortLabel})
                      </Text>
                    </TouchableOpacity>
                  )}

                  {profile.hasInfiltradorAssassinar && toggles.ataqueFurtivoActive && (
                    <TouchableOpacity
                      style={[styles.toggleRow, toggles.assassinarActive && styles.toggleRowActive]}
                      onPress={() =>
                        setToggles((prev) => ({
                          ...prev,
                          assassinarActive: !prev.assassinarActive,
                        }))
                      }
                      testID="prep-toggle-assassinar"
                    >
                      <Ionicons
                        name={toggles.assassinarActive ? 'checkbox' : 'square-outline'}
                        size={20}
                        color={toggles.assassinarActive ? colors.primary : colors.textSecondary}
                      />
                      <Text style={styles.toggleText}>Assassinar (Dobra Furtivo • +3 {effortLabel})</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}

              {/* Destruidor (Aniquilador NEX 40%) */}
              {profile.hasAniquiladorDestruidor && (
                <TouchableOpacity
                  style={[styles.toggleRow, toggles.destruidorActive && styles.toggleRowActive]}
                  onPress={() =>
                    setToggles((prev) => ({
                      ...prev,
                      destruidorActive: !prev.destruidorActive,
                    }))
                  }
                  testID="prep-toggle-destruidor"
                >
                  <Ionicons
                    name={toggles.destruidorActive ? 'checkbox' : 'square-outline'}
                    size={20}
                    color={toggles.destruidorActive ? colors.primary : colors.textSecondary}
                  />
                  <Text style={styles.toggleText}>Destruidor (+1 Multiplicador Crítico • 2 {effortLabel})</Text>
                </TouchableOpacity>
              )}

              {/* Rajada (Armas Automáticas / Fogo) */}
              {isFirearmOrAuto && (
                <TouchableOpacity
                  style={[styles.toggleRow, toggles.rajadaActive && styles.toggleRowActive]}
                  onPress={() =>
                    setToggles((prev) => ({
                      ...prev,
                      rajadaActive: !prev.rajadaActive,
                    }))
                  }
                  testID="prep-toggle-rajada"
                >
                  <Ionicons
                    name={toggles.rajadaActive ? 'checkbox' : 'square-outline'}
                    size={20}
                    color={toggles.rajadaActive ? colors.primary : colors.textSecondary}
                  />
                  <Text style={styles.toggleText}>
                    {profile.hasChuvaDeBalas
                      ? hasCompensador
                        ? 'Rajada (+3 dados • Chuva de Balas • Compensador anula -1d20)'
                        : 'Rajada (-1d20 no ataque, +3 dados • Chuva de Balas)'
                      : hasCompensador
                      ? 'Rajada (+1 dado de dano • Compensador anula -1d20)'
                      : 'Rajada (-1d20 no ataque, +1 dado de dano)'}
                  </Text>
                </TouchableOpacity>
              )}

              {/* Atirador de Elite: Disparo Letal (40%) e Atirar para Matar (99%) */}
              {profile.hasAtiradorDisparoLetal && (
                <TouchableOpacity
                  style={[styles.toggleRow, toggles.disparoLetalActive && styles.toggleRowActive]}
                  onPress={() =>
                    setToggles((prev) => ({
                      ...prev,
                      disparoLetalActive: !prev.disparoLetalActive,
                    }))
                  }
                  testID="prep-toggle-disparo-letal"
                >
                  <Ionicons
                    name={toggles.disparoLetalActive ? 'checkbox' : 'square-outline'}
                    size={20}
                    color={toggles.disparoLetalActive ? colors.primary : colors.textSecondary}
                  />
                  <Text style={styles.toggleText}>
                    Disparo Letal (2 {effortLabel} • +2 margem)
                  </Text>
                </TouchableOpacity>
              )}

              {profile.hasAtiradorAtirarParaMatar && (
                <TouchableOpacity
                  style={[styles.toggleRow, toggles.atirarParaMatarActive && styles.toggleRowActive]}
                  onPress={() =>
                    setToggles((prev) => ({
                      ...prev,
                      atirarParaMatarActive: !prev.atirarParaMatarActive,
                    }))
                  }
                  testID="prep-toggle-atirar-para-matar"
                >
                  <Ionicons
                    name={toggles.atirarParaMatarActive ? 'checkbox' : 'square-outline'}
                    size={20}
                    color={toggles.atirarParaMatarActive ? colors.primary : colors.textSecondary}
                  />
                  <Text style={styles.toggleText}>
                    Atirar para Matar (dano máximo no crítico)
                  </Text>
                </TouchableOpacity>
              )}

              {/* Buffs de Rituais na Arma */}
              <View style={styles.subGroup}>
                <Text style={styles.subGroupTitle}>Buffs de Rituais Ativos</Text>

                {/* Amaldiçoar Arma */}
                <View style={styles.chipsRow}>
                  <TouchableOpacity
                    style={[
                      styles.chipBtn,
                      !toggles.amaldicoarArmaBuff && styles.chipBtnActive,
                    ]}
                    onPress={() =>
                      setToggles((prev) => ({ ...prev, amaldicoarArmaBuff: undefined }))
                    }
                    testID="prep-buff-amaldicoar-none"
                  >
                    <Text
                      style={[
                        styles.chipText,
                        !toggles.amaldicoarArmaBuff && styles.chipTextActive,
                      ]}
                    >
                      Sem Amaldiçoar
                    </Text>
                  </TouchableOpacity>

                  {AMALDI_ELEMENTS.map((elem) => {
                    const active = toggles.amaldicoarArmaBuff?.element === elem;
                    return (
                      <TouchableOpacity
                        key={elem}
                        style={[styles.chipBtn, active && styles.chipBtnActive]}
                        onPress={() =>
                          setToggles((prev) => ({
                            ...prev,
                            amaldicoarArmaBuff: {
                              element: elem,
                              tier: prev.amaldicoarArmaBuff?.tier || 'padrao',
                            },
                          }))
                        }
                        testID={`prep-buff-amaldicoar-${elem}`}
                      >
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>
                          {elem}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {toggles.amaldicoarArmaBuff && (
                  <View style={styles.allocRow}>
                    {(['padrao', 'discente', 'verdadeiro'] as const).map((tier) => {
                      const active = toggles.amaldicoarArmaBuff?.tier === tier;
                      const dice = tier === 'verdadeiro' ? '+4d6' : tier === 'discente' ? '+2d6' : '+1d6';
                      const label =
                        tier === 'verdadeiro'
                          ? `Verdadeiro (${dice})`
                          : tier === 'discente'
                          ? `Discente (${dice})`
                          : `Padrão (${dice})`;
                      return (
                        <TouchableOpacity
                          key={tier}
                          style={[styles.allocBtn, active && styles.allocBtnActive]}
                          onPress={() =>
                            setToggles((prev) => ({
                              ...prev,
                              amaldicoarArmaBuff: prev.amaldicoarArmaBuff
                                ? { ...prev.amaldicoarArmaBuff, tier }
                                : undefined,
                            }))
                          }
                          testID={`prep-buff-amaldicoar-tier-${tier}`}
                        >
                          <Text style={[styles.allocBtnText, active && styles.allocBtnTextActive]}>
                            {label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}

                {/* Ódio Incontrolável */}
                <TouchableOpacity
                  style={[styles.toggleRow, toggles.odioIncontrolavelBuff && styles.toggleRowActive]}
                  onPress={() =>
                    setToggles((prev) => {
                      if (!prev.odioIncontrolavelBuff) {
                        return { ...prev, odioIncontrolavelBuff: { tier: 'padrao' } };
                      }
                      if (prev.odioIncontrolavelBuff.tier === 'padrao') {
                        return { ...prev, odioIncontrolavelBuff: { tier: 'verdadeiro' } };
                      }
                      return { ...prev, odioIncontrolavelBuff: undefined };
                    })
                  }
                  testID="prep-buff-odio"
                >
                  <Ionicons
                    name={toggles.odioIncontrolavelBuff ? 'checkbox' : 'square-outline'}
                    size={20}
                    color={toggles.odioIncontrolavelBuff ? colors.primary : colors.textSecondary}
                  />
                  <Text style={styles.toggleText}>
                    Ódio Incontrolável{' '}
                    {toggles.odioIncontrolavelBuff
                      ? toggles.odioIncontrolavelBuff.tier === 'verdadeiro'
                        ? '(Verdadeiro +5)'
                        : '(Padrão +2)'
                      : '(+2 ou +5 CC)'}
                  </Text>
                </TouchableOpacity>

                {/* Maldição: Energética (2 PE -> +5 ataque, dano Energia e ignora RD) */}
                {hasEnergetica && (
                  <TouchableOpacity
                    style={[styles.toggleRow, toggles.energeticaActive && styles.toggleRowActive]}
                    onPress={() =>
                      setToggles((prev) => ({
                        ...prev,
                        energeticaActive: !prev.energeticaActive,
                      }))
                    }
                    testID="prep-toggle-energetica"
                  >
                    <Ionicons
                      name={toggles.energeticaActive ? 'checkbox' : 'square-outline'}
                      size={20}
                      color={toggles.energeticaActive ? colors.primary : colors.textSecondary}
                    />
                    <Text style={styles.toggleText}>
                      Energética (2 {effortLabel} • +5 ataque, dano Energia, ignora RD)
                    </Text>
                  </TouchableOpacity>
                )}

                {/* Maldição: Empuxo (+1 passo / arremesso) */}
                {hasEmpuxo && (
                  <TouchableOpacity
                    style={[styles.toggleRow, toggles.empuxoActive && styles.toggleRowActive]}
                    onPress={() =>
                      setToggles((prev) => ({
                        ...prev,
                        empuxoActive: !prev.empuxoActive,
                      }))
                    }
                    testID="prep-toggle-empuxo"
                  >
                    <Ionicons
                      name={toggles.empuxoActive ? 'checkbox' : 'square-outline'}
                      size={20}
                      color={toggles.empuxoActive ? colors.primary : colors.textSecondary}
                    />
                    <Text style={styles.toggleText}>Empuxo (+1 passo / arremesso)</Text>
                  </TouchableOpacity>
                )}

                {/* Maldição: Antielemento (+4d8 / 2 PE) */}
                {hasAntielemento && (
                  <TouchableOpacity
                    style={[styles.toggleRow, toggles.antielementoActive && styles.toggleRowActive]}
                    onPress={() =>
                      setToggles((prev) => ({
                        ...prev,
                        antielementoActive: !prev.antielementoActive,
                      }))
                    }
                    testID="prep-toggle-antielemento"
                  >
                    <Ionicons
                      name={toggles.antielementoActive ? 'checkbox' : 'square-outline'}
                      size={20}
                      color={toggles.antielementoActive ? colors.primary : colors.textSecondary}
                    />
                    <Text style={styles.toggleText}>
                      Antielemento (+4d8 / 2 {effortLabel})
                    </Text>
                  </TouchableOpacity>
                )}

                {/* Maldição: Erosiva (+2d4 Morte / 2 PE) */}
                {hasErosiva && (
                  <TouchableOpacity
                    style={[styles.toggleRow, toggles.erosivaActive && styles.toggleRowActive]}
                    onPress={() =>
                      setToggles((prev) => ({
                        ...prev,
                        erosivaActive: !prev.erosivaActive,
                      }))
                    }
                    testID="prep-toggle-erosiva"
                  >
                    <Ionicons
                      name={toggles.erosivaActive ? 'checkbox' : 'square-outline'}
                      size={20}
                      color={toggles.erosivaActive ? colors.primary : colors.textSecondary}
                    />
                    <Text style={styles.toggleText}>
                      Erosiva (+2d4 Morte / 2 {effortLabel})
                    </Text>
                  </TouchableOpacity>
                )}

                {/* Chamas do Caos */}
                <TouchableOpacity
                  style={[styles.toggleRow, toggles.chamasDoCaosBuff && styles.toggleRowActive]}
                  onPress={() =>
                    setToggles((prev) => ({
                      ...prev,
                      chamasDoCaosBuff: !prev.chamasDoCaosBuff,
                    }))
                  }
                  testID="prep-buff-chamas"
                >
                  <Ionicons
                    name={toggles.chamasDoCaosBuff ? 'checkbox' : 'square-outline'}
                    size={20}
                    color={toggles.chamasDoCaosBuff ? colors.primary : colors.textSecondary}
                  />
                  <Text style={styles.toggleText}>Chamas do Caos — Chamejar (+1d6 Fogo)</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* SEÇÃO 3: PAINEL DE PROJEÇÃO EM TEMPO REAL */}
            <View style={[styles.sectionBox, styles.projectionBox]}>
              <Text style={styles.sectionHeader}>3. PROJEÇÃO EM TEMPO REAL</Text>
              <View style={styles.peSummaryRow}>
                <Text style={styles.peSummaryText}>
                  Custo de {effortLabel}: <Text style={styles.peHighlight}>{resolved.totalPeCost} {effortLabel}</Text>
                </Text>
                <Text style={styles.peSummaryText}>
                  Limite/Turno: {peRound} {effortLabel} • Atual: {peCurrent} {effortLabel}
                </Text>
              </View>

              {resolved.peCostExceedsLimit && (
                <View style={styles.warningBanner}>
                  <Ionicons name="warning" size={15} color="#EF4444" />
                  <Text style={styles.warningText} testID="prep-pe-limit-warning">
                    Excede o Limite de {effortLabel} por Turno (máx {peRound})
                  </Text>
                </View>
              )}

              {resolved.peCostExceedsCurrent && (
                <View style={styles.warningBanner}>
                  <Ionicons name="alert-circle" size={15} color="#F59E0B" />
                  <Text style={styles.warningText} testID="prep-pe-current-warning">
                    {effortLabel} Insuficiente (atual: {peCurrent})
                  </Text>
                </View>
              )}

              <View style={styles.projStatRow}>
                <Text style={styles.projLabel}>Dano Normal Projetado:</Text>
                <Text style={styles.projValue} testID="prep-projected-normal">
                  {resolved.displayDamage}
                </Text>
              </View>

              <View style={styles.projStatRow}>
                <Text style={styles.projLabel}>Dano Crítico ({resolved.formattedCritical}):</Text>
                <Text style={[styles.projValue, { color: '#EF4444' }]} testID="prep-projected-crit">
                  {resolved.criticalFormula}
                  {resolved.isMaxCritDamage ? ' (Dano Máximo)' : ''}
                </Text>
              </View>

              {Boolean(resolved.attackBonusFromToggles) && (
                <View style={styles.projStatRow}>
                  <Text style={styles.projLabel}>Bônus de Ataque ({effortLabel}):</Text>
                  <Text style={[styles.projValue, { color: colors.success }]}>
                    +{resolved.attackBonusFromToggles}
                  </Text>
                </View>
              )}

              {toggles.rajadaActive && (
                <View style={styles.projStatRow}>
                  <Text style={styles.projLabel}>Rajada (Ataque):</Text>
                  <Text
                    style={[
                      styles.projValue,
                      { color: hasCompensador ? colors.success : '#EF4444' },
                    ]}
                    testID="prep-projected-rajada"
                  >
                    {hasCompensador ? 'Sem penalidade (Compensador)' : '-1d20'}
                  </Text>
                </View>
              )}
            </View>
          </ScrollView>

          {/* FOOTER */}
          <View style={styles.footer}>
            <TouchableOpacity
              style={[styles.footerBtn, styles.attackBtn, peBlocked && styles.footerBtnDisabled]}
              disabled={peBlocked}
              onPress={() => onConfirmRoll({ mode: 'attack', resolved, toggles })}
              testID="prep-btn-roll-attack"
            >
              <Ionicons name="dice" size={15} color="#FFF" />
              <Text style={styles.footerBtnText} numberOfLines={1} adjustsFontSizeToFit>
                Ataque
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.footerBtn, styles.damageBtn, peBlocked && styles.footerBtnDisabled]}
              disabled={peBlocked}
              onPress={() => onConfirmRoll({ mode: 'damage', resolved, toggles })}
              testID="prep-btn-roll-damage"
            >
              <Ionicons name="flash" size={15} color="#FFF" />
              <Text style={styles.footerBtnText} numberOfLines={1} adjustsFontSizeToFit>
                {resolved.totalPeCost > 0
                  ? `Dano (-${resolved.totalPeCost} ${effortLabel})`
                  : 'Rolar Dano'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.footerBtn, styles.critBtn, peBlocked && styles.footerBtnDisabled]}
              disabled={peBlocked}
              onPress={() => onConfirmRoll({ mode: 'crit', resolved, toggles })}
              testID="prep-btn-roll-crit"
            >
              <Ionicons name="flame" size={15} color="#FFF" />
              <Text style={styles.footerBtnText} numberOfLines={1} adjustsFontSizeToFit>
                Crítico
              </Text>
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
      backgroundColor: 'rgba(0, 0, 0, 0.78)',
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 12,
      paddingVertical: 20,
    },
    card: {
      width: '100%',
      maxWidth: 600,
      maxHeight: '90%',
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
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      backgroundColor: colors.surfaceElevated,
      gap: 10,
    },
    headerTag: {
      fontSize: 10,
      fontWeight: '800',
      color: colors.primary,
      letterSpacing: 0.8,
    },
    title: {
      fontSize: 17,
      fontWeight: '800',
      color: colors.text,
      marginTop: 2,
    },
    closeBtn: {
      minWidth: 44,
      minHeight: 44,
      justifyContent: 'center',
      alignItems: 'center',
    },
    body: {
      flexGrow: 0,
    },
    bodyContent: {
      padding: 14,
      gap: 12,
    },
    sectionBox: {
      backgroundColor: colors.surfaceElevated,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 12,
      gap: 8,
    },
    projectionBox: {
      borderColor: colors.primary,
    },
    sectionHeader: {
      fontSize: 11,
      fontWeight: '800',
      color: colors.textSecondary,
      letterSpacing: 0.6,
    },
    breakdownRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 8,
    },
    breakdownSource: {
      fontSize: 13,
      color: colors.textSecondary,
      flex: 1,
    },
    breakdownExpr: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.text,
    },
    breakdownMultTag: {
      color: colors.warning,
    },
    subtotalRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingTop: 8,
      marginTop: 4,
    },
    subtotalLabel: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    subtotalValue: {
      fontSize: 14,
      fontWeight: '800',
      color: colors.text,
    },
    subGroup: {
      gap: 8,
      marginTop: 4,
    },
    subGroupHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 6,
    },
    subGroupTitle: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.text,
    },
    exDuraoBadge: {
      backgroundColor: colors.primarySoft,
      borderWidth: 1,
      borderColor: colors.primary,
      borderRadius: 6,
      paddingHorizontal: 7,
      paddingVertical: 2,
    },
    exDuraoBadgeText: {
      fontSize: 11,
      fontWeight: '800',
      color: colors.primary,
    },
    chipsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
    },
    chipBtn: {
      minHeight: 44,
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      justifyContent: 'center',
      alignItems: 'center',
    },
    chipBtnActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primarySoft,
    },
    chipBtnDisabled: {
      opacity: 0.4,
    },
    chipText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    chipTextActive: {
      color: colors.text,
    },
    chipTextDisabled: {
      color: colors.textMuted,
    },
    allocRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: 6,
    },
    allocLabel: {
      fontSize: 12,
      color: colors.textSecondary,
      fontWeight: '600',
    },
    allocBtn: {
      minHeight: 36,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      justifyContent: 'center',
    },
    allocBtnActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primarySoft,
    },
    allocBtnText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    allocBtnTextActive: {
      color: colors.text,
    },
    togglesList: {
      gap: 6,
    },
    toggleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      minHeight: 44,
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    toggleRowActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primarySoft,
    },
    toggleText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.text,
      flex: 1,
    },
    peSummaryRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: 6,
    },
    peSummaryText: {
      fontSize: 12,
      color: colors.textSecondary,
      fontWeight: '600',
    },
    peHighlight: {
      color: colors.warning,
      fontWeight: '800',
    },
    warningBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: 'rgba(239, 68, 68, 0.14)',
      borderWidth: 1,
      borderColor: 'rgba(239, 68, 68, 0.4)',
      borderRadius: 8,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    warningText: {
      fontSize: 12,
      fontWeight: '700',
      color: '#EF4444',
      flex: 1,
    },
    projStatRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 8,
    },
    projLabel: {
      fontSize: 13,
      color: colors.textSecondary,
      fontWeight: '600',
    },
    projValue: {
      fontSize: 15,
      fontWeight: '800',
      color: colors.text,
    },
    footer: {
      flexDirection: 'row',
      gap: 8,
      padding: 12,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      backgroundColor: colors.surfaceElevated,
    },
    footerBtn: {
      flex: 1,
      minHeight: 44,
      borderRadius: 10,
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 6,
    },
    footerBtnDisabled: {
      opacity: 0.45,
    },
    attackBtn: {
      backgroundColor: '#374151',
    },
    damageBtn: {
      backgroundColor: colors.primary,
    },
    critBtn: {
      backgroundColor: '#991B1B',
    },
    footerBtnText: {
      fontSize: 13,
      fontWeight: '800',
      color: '#FFFFFF',
    },
  });

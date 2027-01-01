import React, { useEffect, useMemo, useState } from 'react';
import {
  BackHandler,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  CampaignAgentLink,
  ChaseRole,
  ChaseSceneState,
  HorrorSceneMode,
  HorrorSceneState,
  StealthSceneState,
} from '../types/compendium';
import { ThemeColors, useTheme, useThemedStyles } from '../theme';
import { confirmAction, showAlert } from '../utils/alert';
import {
  advanceHorrorRound,
  applyChaseOutcome,
  applyStealthAction,
  applyStealthEventToScene,
  createChaseScene,
  createStealthScene,
  getChaseAdvantage,
  getChaseStatusLabel,
  getDistractDt,
  getEffectiveChaseDt,
  getStealthGroupVisibility,
  rollChaseEvent,
  rollStealthEvent,
  toggleChaseObstacle,
} from '../utils/horrorScenes';
import { useWebEscapeClose } from '../utils/webKeyboardShortcuts';

export interface HorrorSceneTrackerModalProps {
  visible: boolean;
  onClose: () => void;
  scene?: HorrorSceneState;
  campaignAgents?: CampaignAgentLink[];
  onSaveScene: (nextScene: HorrorSceneState | undefined) => Promise<void> | void;
  onMirrorToVtt?: (scene: HorrorSceneState | null) => Promise<void> | void;
  isVttConnected?: boolean;
}

export const HorrorSceneTrackerModal: React.FC<HorrorSceneTrackerModalProps> = ({
  visible,
  onClose,
  scene,
  campaignAgents = [],
  onSaveScene,
  onMirrorToVtt,
  isVttConnected = false,
}) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useThemedStyles(createStyles);

  const [selectedMode, setSelectedMode] = useState<HorrorSceneMode>(scene?.mode || 'chase');
  const [titleInput, setTitleInput] = useState(scene?.title || '');
  const [chaseRole, setChaseRole] = useState<ChaseRole>('prey');
  const [chaseTargetPreset, setChaseTargetPreset] = useState<'short' | 'std' | 'long'>('std');
  const [chaseDt, setChaseDt] = useState<number>(20);
  const [chaseSkillMode, setChaseSkillMode] = useState<'foot' | 'vehicle' | 'mount'>('foot');
  const [algozInput, setAlgozInput] = useState('Criatura / Algoz');
  const [useGroupVis, setUseGroupVis] = useState(true);
  const [newParticipantName, setNewParticipantName] = useState('');

  useWebEscapeClose(visible, onClose);

  useEffect(() => {
    setSelectedMode(scene?.mode || 'chase');
    setTitleInput(scene?.title || '');
  }, [scene?.id, scene?.mode, scene?.title, visible]);

  useEffect(() => {
    if (Platform.OS === 'web' || typeof document !== 'undefined' || !visible) return;
    const onBackPress = () => {
      onClose();
      return true;
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => sub.remove();
  }, [visible, onClose]);

  const agentNames = useMemo(
    () => campaignAgents.map((a) => a.characterSheet.name).filter(Boolean),
    [campaignAgents]
  );

  if (!visible) return null;

  const handleStartScene = async () => {
    if (selectedMode === 'chase') {
      const targetMap = {
        short: { targetSuccesses: 2, maxFailures: 2 },
        std: { targetSuccesses: 3, maxFailures: 3 },
        long: { targetSuccesses: 5, maxFailures: 3 },
      };
      const cfg = targetMap[chaseTargetPreset];
      const next = createChaseScene({
        title: titleInput.trim() || 'Cena de Perseguição',
        role: chaseRole,
        targetSuccesses: cfg.targetSuccesses,
        maxFailures: cfg.maxFailures,
        baseDt: chaseDt,
        skillMode: chaseSkillMode,
        participantNames: agentNames,
      });
      await onSaveScene(next);
    } else {
      const next = createStealthScene({
        title: titleInput.trim() || 'Cena de Furtividade',
        algozName: algozInput.trim() || 'Algoz',
        useGroupVisibility: useGroupVis,
        participantNames: agentNames,
      });
      await onSaveScene(next);
    }
  };

  const handleAddParticipant = async () => {
    const clean = newParticipantName.trim();
    if (!clean || !scene) return;
    if (scene.mode === 'chase') {
      const next: ChaseSceneState = {
        ...scene,
        participants: [
          ...scene.participants,
          {
            id: `chase_p_${Date.now()}`,
            name: clean,
            role: scene.role,
            successes: 0,
            failures: 0,
            extraEffortCount: 0,
            status: 'active',
          },
        ],
        updatedAt: new Date().toISOString(),
      };
      await onSaveScene(next);
    } else {
      const next: StealthSceneState = {
        ...scene,
        participants: [
          ...scene.participants,
          {
            id: `stealth_p_${Date.now()}`,
            name: clean,
            visibility: 0,
            isExposed: false,
          },
        ],
        updatedAt: new Date().toISOString(),
      };
      await onSaveScene(next);
    }
    setNewParticipantName('');
  };

  const handleImportCampaignAgents = async () => {
    if (!scene || agentNames.length === 0) return;
    const existing = new Set(scene.participants.map((p) => p.name.toLowerCase()));
    const toAdd = agentNames.filter((n) => !existing.has(n.toLowerCase()));
    if (toAdd.length === 0) {
      showAlert('Agentes da Campanha', 'Todos os agentes vinculados já estão na cena.');
      return;
    }
    if (scene.mode === 'chase') {
      const next: ChaseSceneState = {
        ...scene,
        participants: [
          ...scene.participants,
          ...toAdd.map((name, idx) => ({
            id: `chase_ag_${Date.now()}_${idx}`,
            name,
            role: scene.role,
            successes: 0,
            failures: 0,
            extraEffortCount: 0,
            status: 'active' as const,
          })),
        ],
        updatedAt: new Date().toISOString(),
      };
      await onSaveScene(next);
    } else {
      const next: StealthSceneState = {
        ...scene,
        participants: [
          ...scene.participants,
          ...toAdd.map((name, idx) => ({
            id: `stealth_ag_${Date.now()}_${idx}`,
            name,
            visibility: 0,
            isExposed: false,
          })),
        ],
        updatedAt: new Date().toISOString(),
      };
      await onSaveScene(next);
    }
  };

  const handleClearScene = () => {
    confirmAction({
      title: 'Encerrar Cena',
      message: 'Deseja remover todos os dados e participantes da cena atual?',
      confirmText: 'Encerrar',
      destructive: true,
      onConfirm: async () => {
        await onSaveScene(undefined);
        if (isVttConnected && onMirrorToVtt) {
          await onMirrorToVtt(null);
        }
      },
    });
  };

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
            paddingTop: Math.max(insets.top, 12),
            paddingBottom: Math.max(insets.bottom, 12),
          },
        ]}
      >
        <View style={styles.container} testID="horror-scene-tracker-modal">
          <View style={styles.header}>
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="footsteps-outline" size={20} color="#EF4444" />
              <View style={{ flex: 1 }}>
                <Text style={styles.headerTitle} numberOfLines={1}>
                  Sobrevivendo ao Horror • Rastreador de Cena
                </Text>
                <Text style={styles.headerSub} numberOfLines={1}>
                  Perseguição (pp. 91–92) & Furtividade / Visibilidade (pp. 93–94)
                </Text>
              </View>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              testID="horror-tracker-close-btn"
              accessibilityRole="button"
              accessibilityLabel="Fechar rastreador de cena de horror"
            >
              <Ionicons name="close" size={22} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            {!scene ? (
              <View style={styles.setupCard} testID="horror-setup-panel">
                <Text style={styles.sectionTitle}>Iniciar Nova Cena de Horror</Text>

                <View style={styles.segmentRow}>
                  <TouchableOpacity
                    style={[
                      styles.segmentBtn,
                      selectedMode === 'chase' && styles.segmentBtnActive,
                    ]}
                    onPress={() => setSelectedMode('chase')}
                    testID="horror-mode-chase-btn"
                  >
                    <Ionicons
                      name="flash-outline"
                      size={16}
                      color={selectedMode === 'chase' ? '#FFF' : colors.textSecondary}
                    />
                    <Text
                      style={[
                        styles.segmentText,
                        selectedMode === 'chase' && styles.segmentTextActive,
                      ]}
                    >
                      Perseguição
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.segmentBtn,
                      selectedMode === 'stealth' && styles.segmentBtnActive,
                    ]}
                    onPress={() => setSelectedMode('stealth')}
                    testID="horror-mode-stealth-btn"
                  >
                    <Ionicons
                      name="eye-off-outline"
                      size={16}
                      color={selectedMode === 'stealth' ? '#FFF' : colors.textSecondary}
                    />
                    <Text
                      style={[
                        styles.segmentText,
                        selectedMode === 'stealth' && styles.segmentTextActive,
                      ]}
                    >
                      Furtividade (Visibilidade)
                    </Text>
                  </TouchableOpacity>
                </View>

                <Text style={styles.fieldLabel}>Título da Cena</Text>
                <TextInput
                  style={styles.input}
                  placeholder={
                    selectedMode === 'chase'
                      ? 'Ex: Fuga pelos Becos de Carpazinha'
                      : 'Ex: Infiltração no Covil dos Escriptas'
                  }
                  placeholderTextColor={colors.textMuted}
                  value={titleInput}
                  onChangeText={setTitleInput}
                  testID="horror-title-input"
                />

                {selectedMode === 'chase' ? (
                  <>
                    <Text style={styles.fieldLabel}>Papel dos Agentes</Text>
                    <View style={styles.pillsRow}>
                      {(
                        [
                          { id: 'prey', label: 'Presas (Fugindo)' },
                          { id: 'hunter', label: 'Caçadores (Perseguindo)' },
                        ] as const
                      ).map((r) => (
                        <TouchableOpacity
                          key={r.id}
                          style={[styles.pill, chaseRole === r.id && styles.pillActive]}
                          onPress={() => setChaseRole(r.id)}
                        >
                          <Text
                            style={[styles.pillText, chaseRole === r.id && styles.pillTextActive]}
                          >
                            {r.label}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>

                    <Text style={styles.fieldLabel}>Duração da Perseguição (SH p. 92)</Text>
                    <View style={styles.pillsRow}>
                      {(
                        [
                          { id: 'short', label: 'Curta (2/2)' },
                          { id: 'std', label: 'Padrão (3/3)' },
                          { id: 'long', label: 'Longa (5/3)' },
                        ] as const
                      ).map((p) => (
                        <TouchableOpacity
                          key={p.id}
                          style={[styles.pill, chaseTargetPreset === p.id && styles.pillActive]}
                          onPress={() => setChaseTargetPreset(p.id)}
                        >
                          <Text
                            style={[
                              styles.pillText,
                              chaseTargetPreset === p.id && styles.pillTextActive,
                            ]}
                          >
                            {p.label}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>

                    <Text style={styles.fieldLabel}>DT Base & Modalidade</Text>
                    <View style={styles.pillsRow}>
                      {[15, 20, 25].map((dtVal) => (
                        <TouchableOpacity
                          key={dtVal}
                          style={[styles.pill, chaseDt === dtVal && styles.pillActive]}
                          onPress={() => setChaseDt(dtVal)}
                        >
                          <Text style={[styles.pillText, chaseDt === dtVal && styles.pillTextActive]}>
                            DT {dtVal}
                          </Text>
                        </TouchableOpacity>
                      ))}
                      {(
                        [
                          { id: 'foot', label: 'A pé (Atletismo)' },
                          { id: 'vehicle', label: 'Veículo (Pilotagem)' },
                          { id: 'mount', label: 'Montaria (Adestr.)' },
                        ] as const
                      ).map((m) => (
                        <TouchableOpacity
                          key={m.id}
                          style={[styles.pill, chaseSkillMode === m.id && styles.pillActive]}
                          onPress={() => setChaseSkillMode(m.id)}
                        >
                          <Text
                            style={[
                              styles.pillText,
                              chaseSkillMode === m.id && styles.pillTextActive,
                            ]}
                          >
                            {m.label}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </>
                ) : (
                  <>
                    <Text style={styles.fieldLabel}>Nome do Algoz / Ameaça</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="Ex: Degolificada / Guardas Cultistas"
                      placeholderTextColor={colors.textMuted}
                      value={algozInput}
                      onChangeText={setAlgozInput}
                      testID="horror-algoz-input"
                    />

                    <View style={styles.switchRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.switchTitle}>Visibilidade do Grupo (≥ 5)</Text>
                        <Text style={styles.switchSub}>
                          Regra opcional (SH p. 93): se a soma atingir 5+, todos com Visibilidade ≥ 1 são descobertos.
                        </Text>
                      </View>
                      <Switch
                        value={useGroupVis}
                        onValueChange={setUseGroupVis}
                        trackColor={{ false: colors.border, true: colors.primary }}
                      />
                    </View>
                  </>
                )}

                <Text style={styles.fieldHint}>
                  {agentNames.length > 0
                    ? `${agentNames.length} agente(s) da campanha serão carregados automaticamente.`
                    : 'Você poderá adicionar agentes ou NPCs na próxima tela.'}
                </Text>

                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={handleStartScene}
                  testID="horror-start-scene-btn"
                >
                  <Ionicons name="play" size={16} color="#FFF" />
                  <Text style={styles.primaryBtnText}>Iniciar Rastreador da Cena</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                {/* Cabeçalho da Cena Ativa */}
                <View style={styles.activeBanner} testID="horror-active-scene-banner">
                  <View style={{ flex: 1 }}>
                    <Text style={styles.activeTitle}>{scene.title}</Text>
                    {scene.mode === 'chase' ? (
                      <Text style={styles.activeMeta}>
                        Rodada {scene.round} • {scene.role === 'prey' ? 'Presas' : 'Caçadores'} • Meta {scene.targetSuccesses}/{scene.maxFailures} • DT Efetiva {getEffectiveChaseDt(scene)}
                        {scene.obstacleCreatedThisRound ? ' (-5 Obstáculo)' : ''}
                      </Text>
                    ) : (
                      <Text style={styles.activeMeta}>
                        Rodada {scene.round} • Algoz: {scene.algozName} • Visib. Grupo: {getStealthGroupVisibility(scene)}
                        {scene.useGroupVisibility ? `/${scene.groupThreshold}` : ' (Individual ≥ 3)'}
                      </Text>
                    )}
                  </View>

                  <View style={styles.bannerActions}>
                    {isVttConnected && onMirrorToVtt && (
                      <TouchableOpacity
                        style={styles.vttBtn}
                        onPress={() => onMirrorToVtt(scene)}
                        testID="horror-mirror-vtt-btn"
                      >
                        <Ionicons name="radio" size={14} color="#FFF" />
                        <Text style={styles.vttBtnText}>Espelhar VTT</Text>
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity
                      style={styles.roundBtn}
                      onPress={() => onSaveScene(advanceHorrorRound(scene))}
                      testID="horror-next-round-btn"
                    >
                      <Ionicons name="play-skip-forward" size={14} color="#FFF" />
                      <Text style={styles.roundBtnText}>+ Rodada</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Controles Globais da Cena (Eventos & Ações de Rodada) */}
                <View style={styles.toolsRow}>
                  {scene.mode === 'chase' ? (
                    <>
                      <TouchableOpacity
                        style={[
                          styles.toolChip,
                          scene.obstacleCreatedThisRound && styles.toolChipActive,
                        ]}
                        onPress={() => onSaveScene(toggleChaseObstacle(scene))}
                        testID="horror-chase-obstacle-btn"
                      >
                        <Ionicons
                          name="construct-outline"
                          size={14}
                          color={scene.obstacleCreatedThisRound ? '#FFF' : colors.text}
                        />
                        <Text
                          style={[
                            styles.toolChipText,
                            scene.obstacleCreatedThisRound && { color: '#FFF' },
                          ]}
                        >
                          Criar Obstáculo (-5 DT)
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.toolChip}
                        onPress={() => {
                          const ev = rollChaseEvent();
                          onSaveScene({
                            ...scene,
                            lastEvent: ev,
                            updatedAt: new Date().toISOString(),
                          });
                        }}
                        testID="horror-roll-chase-event-btn"
                      >
                        <Ionicons name="dice-outline" size={14} color="#F59E0B" />
                        <Text style={styles.toolChipText}>Rolar Evento (Tab. 2.3)</Text>
                      </TouchableOpacity>
                    </>
                  ) : (
                    <TouchableOpacity
                      style={styles.toolChip}
                      onPress={() => {
                        const ev = rollStealthEvent(scene);
                        const next = applyStealthEventToScene(scene, ev);
                        onSaveScene(next);
                      }}
                      testID="horror-roll-stealth-event-btn"
                    >
                      <Ionicons name="dice-outline" size={14} color="#A855F7" />
                      <Text style={styles.toolChipText}>Rolar Evento (Tab. 2.4)</Text>
                    </TouchableOpacity>
                  )}

                  {agentNames.length > 0 && (
                    <TouchableOpacity style={styles.toolChip} onPress={handleImportCampaignAgents}>
                      <Ionicons name="people-outline" size={14} color={colors.primary} />
                      <Text style={styles.toolChipText}>Importar Agentes</Text>
                    </TouchableOpacity>
                  )}
                </View>

                {/* Último Evento Rolado */}
                {scene.lastEvent && (
                  <View style={styles.eventCard} testID="horror-last-event-card">
                    <Text style={styles.eventTitle}>
                      🎲 d20 = {scene.lastEvent.roll} • {scene.lastEvent.title}
                      {'test' in scene.lastEvent && scene.lastEvent.test
                        ? ` (${scene.lastEvent.test})`
                        : ''}
                    </Text>
                    <Text style={styles.eventEffect}>{scene.lastEvent.effect}</Text>
                  </View>
                )}

                {/* Adicionar Participante Manual */}
                <View style={styles.addParticipantRow}>
                  <TextInput
                    style={[styles.input, { flex: 1, marginBottom: 0 }]}
                    placeholder="Adicionar agente ou NPC na cena..."
                    placeholderTextColor={colors.textMuted}
                    value={newParticipantName}
                    onChangeText={setNewParticipantName}
                    testID="horror-add-participant-input"
                  />
                  <TouchableOpacity
                    style={styles.addSmallBtn}
                    onPress={handleAddParticipant}
                    testID="horror-add-participant-btn"
                  >
                    <Ionicons name="add" size={18} color="#FFF" />
                  </TouchableOpacity>
                </View>

                {/* Lista de Participantes */}
                {scene.participants.length === 0 ? (
                  <View style={styles.emptyBox}>
                    <Text style={styles.emptyText}>
                      Adicione agentes ou importados da campanha para rastrear a cena.
                    </Text>
                  </View>
                ) : scene.mode === 'chase' ? (
                  scene.participants.map((p) => {
                    const adv = getChaseAdvantage(p);
                    const statusLabel = getChaseStatusLabel(scene.role, p.status);
                    return (
                      <View
                        key={p.id}
                        style={styles.participantCard}
                        testID={`chase-participant-${p.id}`}
                      >
                        <View style={styles.participantHeader}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.participantName}>{p.name}</Text>
                            <Text style={styles.participantSub}>
                              Sucessos: {p.successes}/{scene.targetSuccesses} • Falhas: {p.failures}/{scene.maxFailures} • Distância: {adv >= 0 ? `+${adv}` : adv}
                              {p.extraEffortCount > 0 ? ` • Esforço Extra: ${p.extraEffortCount}×` : ''}
                            </Text>
                          </View>
                          <View
                            style={[
                              styles.statusPill,
                              p.status === 'won' && { backgroundColor: '#10B981' },
                              p.status === 'lost' && { backgroundColor: '#EF4444' },
                            ]}
                          >
                            <Text style={styles.statusPillText}>{statusLabel}</Text>
                          </View>
                        </View>

                        {/* Trilha Visual de Sucessos & Falhas */}
                        <View style={styles.trackWrap}>
                          <Text style={styles.trackLabel}>Sucessos:</Text>
                          <View style={styles.dotsTrack}>
                            {Array.from({ length: scene.targetSuccesses }).map((_, i) => (
                              <View
                                key={`s_${i}`}
                                style={[
                                  styles.trackBox,
                                  i < p.successes && { backgroundColor: '#10B981', borderColor: '#10B981' },
                                ]}
                              />
                            ))}
                          </View>
                          <Text style={[styles.trackLabel, { marginLeft: 8 }]}>Falhas:</Text>
                          <View style={styles.dotsTrack}>
                            {Array.from({ length: scene.maxFailures }).map((_, i) => (
                              <View
                                key={`f_${i}`}
                                style={[
                                  styles.trackBox,
                                  i < p.failures && { backgroundColor: '#EF4444', borderColor: '#EF4444' },
                                ]}
                              />
                            ))}
                          </View>
                        </View>

                        {/* Botões Rápidos de Perseguição */}
                        <View style={styles.actionsGrid}>
                          <TouchableOpacity
                            style={[styles.actBtn, { borderColor: '#10B981' }]}
                            onPress={() => onSaveScene(applyChaseOutcome(scene, p.id, 'success').scene)}
                          >
                            <Text style={[styles.actBtnText, { color: '#10B981' }]}>+1 Sucesso</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={[styles.actBtn, { borderColor: '#EF4444' }]}
                            onPress={() => onSaveScene(applyChaseOutcome(scene, p.id, 'failure').scene)}
                          >
                            <Text style={[styles.actBtnText, { color: '#EF4444' }]}>+1 Falha</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={styles.actBtn}
                            onPress={() =>
                              onSaveScene(applyChaseOutcome(scene, p.id, 'cut_shortcut_success').scene)
                            }
                          >
                            <Text style={styles.actBtnText}>Atalho (+2)</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={[styles.actBtn, { borderColor: '#F59E0B' }]}
                            onPress={() => {
                              const res = applyChaseOutcome(scene, p.id, 'cut_shortcut_fail');
                              if (res.warning) showAlert('Atalho', res.warning);
                              else onSaveScene(res.scene);
                            }}
                          >
                            <Text style={[styles.actBtnText, { color: '#F59E0B' }]}>Atalho Falha</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={styles.actBtn}
                            onPress={() => {
                              const res = applyChaseOutcome(scene, p.id, 'extra_effort');
                              onSaveScene(res.scene);
                              if (res.extraEffortDamageDice) {
                                showAlert(
                                  'Esforço Extra (SH p. 91)',
                                  `${p.name} recebe +1d20 no teste e sofre ${res.extraEffortDamageDice}.`
                                );
                              }
                            }}
                          >
                            <Text style={styles.actBtnText}>Esforço Extra</Text>
                          </TouchableOpacity>
                          {scene.role === 'prey' && (
                            <>
                              <TouchableOpacity
                                style={styles.actBtn}
                                onPress={() => {
                                  const res = applyChaseOutcome(scene, p.id, 'evade_success');
                                  if (res.warning) showAlert('Despistar', res.warning);
                                  else onSaveScene(res.scene);
                                }}
                              >
                                <Text style={styles.actBtnText}>Despistar (+2)</Text>
                              </TouchableOpacity>
                              <TouchableOpacity
                                style={[styles.actBtn, { borderColor: '#EF4444' }]}
                                onPress={() => {
                                  const res = applyChaseOutcome(scene, p.id, 'evade_fail');
                                  if (res.warning) showAlert('Despistar', res.warning);
                                  else onSaveScene(res.scene);
                                }}
                              >
                                <Text style={[styles.actBtnText, { color: '#EF4444' }]}>Despistar Falha</Text>
                              </TouchableOpacity>
                              <TouchableOpacity
                                style={[styles.actBtn, { borderColor: '#F59E0B' }]}
                                onPress={() => {
                                  const res = applyChaseOutcome(scene, p.id, 'sacrifice');
                                  if (res.warning) showAlert('Sacrifício', res.warning);
                                  else onSaveScene(res.scene);
                                }}
                              >
                                <Text style={[styles.actBtnText, { color: '#F59E0B' }]}>Sacrifício</Text>
                              </TouchableOpacity>
                            </>
                          )}
                          <TouchableOpacity
                            style={styles.actBtn}
                            onPress={() =>
                              onSaveScene(applyChaseOutcome(scene, p.id, 'adjust_success', -1).scene)
                            }
                          >
                            <Text style={styles.actBtnText}>-1 Suc</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={styles.actBtn}
                            onPress={() =>
                              onSaveScene(applyChaseOutcome(scene, p.id, 'adjust_failure', -1).scene)
                            }
                          >
                            <Text style={styles.actBtnText}>-1 Fal</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    );
                  })
                ) : (
                  scene.participants.map((p) => (
                    <View
                      key={p.id}
                      style={[
                        styles.participantCard,
                        p.isExposed && { borderColor: '#EF4444', borderWidth: 1.5 },
                      ]}
                      testID={`stealth-participant-${p.id}`}
                    >
                      <View style={styles.participantHeader}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.participantName}>{p.name}</Text>
                          <Text style={styles.participantSub}>
                            Visibilidade: {p.visibility} / {scene.individualThreshold} • Distrair atual: DT {getDistractDt(scene)}
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.statusPill,
                            { backgroundColor: p.isExposed ? '#EF4444' : '#10B981' },
                          ]}
                        >
                          <Text style={styles.statusPillText}>
                            {p.isExposed ? 'EXPOSTO!' : 'Oculto'}
                          </Text>
                        </View>
                      </View>

                      {/* Marcadores Visuais de Visibilidade */}
                      <View style={styles.trackWrap}>
                        <Text style={styles.trackLabel}>Visibilidade:</Text>
                        <View style={styles.dotsTrack}>
                          {[1, 2, 3].map((step) => (
                            <View
                              key={step}
                              style={[
                                styles.trackBox,
                                p.visibility >= step && {
                                  backgroundColor: p.isExposed ? '#EF4444' : '#F59E0B',
                                  borderColor: p.isExposed ? '#EF4444' : '#F59E0B',
                                },
                              ]}
                            />
                          ))}
                          {p.visibility > 3 && (
                            <Text style={styles.extraVisText}>+{p.visibility - 3}</Text>
                          )}
                        </View>
                      </View>

                      {/* Ações Canônicas de Furtividade */}
                      <View style={styles.actionsGrid}>
                        <TouchableOpacity
                          style={styles.actBtn}
                          onPress={() => onSaveScene(applyStealthAction(scene, p.id, 'discrete').scene)}
                        >
                          <Text style={styles.actBtnText}>Discreta (+0)</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.actBtn}
                          onPress={() => onSaveScene(applyStealthAction(scene, p.id, 'common').scene)}
                        >
                          <Text style={styles.actBtnText}>Comum (+1)</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.actBtn, { borderColor: '#F59E0B' }]}
                          onPress={() => onSaveScene(applyStealthAction(scene, p.id, 'flashy').scene)}
                        >
                          <Text style={[styles.actBtnText, { color: '#F59E0B' }]}>Chamativa (+2)</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.actBtn, { borderColor: '#10B981' }]}
                          onPress={() =>
                            onSaveScene(applyStealthAction(scene, p.id, 'hide_success').scene)
                          }
                        >
                          <Text style={[styles.actBtnText, { color: '#10B981' }]}>Esconder (-1)</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.actBtn}
                          onPress={() => {
                            const res = applyStealthAction(scene, p.id, 'distract_success');
                            if (res.warning) showAlert('Distrair (SH p. 94)', res.warning);
                            else onSaveScene(res.scene);
                          }}
                        >
                          <Text style={styles.actBtnText}>
                            Distrair DT {getDistractDt(scene)}
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.actBtn, { borderColor: '#F59E0B' }]}
                          onPress={() => {
                            const res = applyStealthAction(scene, p.id, 'distract_fail');
                            if (res.warning) showAlert('Distrair (SH p. 94)', res.warning);
                            else onSaveScene(res.scene);
                          }}
                        >
                          <Text style={[styles.actBtnText, { color: '#F59E0B' }]}>Distrair Falha</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.actBtn, { borderColor: '#EF4444' }]}
                          onPress={() =>
                            onSaveScene(applyStealthAction(scene, p.id, 'draw_attention').scene)
                          }
                        >
                          <Text style={[styles.actBtnText, { color: '#EF4444' }]}>Chamar Atenção</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.actBtn}
                          onPress={() =>
                            onSaveScene(applyStealthAction(scene, p.id, 'delta_minus').scene)
                          }
                        >
                          <Text style={styles.actBtnText}>-1</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.actBtn}
                          onPress={() =>
                            onSaveScene(applyStealthAction(scene, p.id, 'delta_plus').scene)
                          }
                        >
                          <Text style={styles.actBtnText}>+1</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))
                )}

                <TouchableOpacity
                  style={styles.endSceneBtn}
                  onPress={handleClearScene}
                  testID="horror-clear-scene-btn"
                >
                  <Ionicons name="trash-outline" size={16} color="#EF4444" />
                  <Text style={styles.endSceneBtnText}>Encerrar & Limpar Cena</Text>
                </TouchableOpacity>
              </>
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
      backgroundColor: 'rgba(0, 0, 0, 0.8)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: 12,
    },
    container: {
      width: '100%',
      maxWidth: 760,
      maxHeight: '92%',
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 16,
      overflow: 'hidden',
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 12,
      backgroundColor: colors.surfaceElevated,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    headerTitle: {
      color: colors.text,
      fontSize: 15,
      fontWeight: '800',
    },
    headerSub: {
      color: colors.textMuted,
      fontSize: 11.5,
      marginTop: 1,
    },
    closeBtn: {
      padding: 4,
    },
    body: {
      padding: 14,
      gap: 12,
    },
    setupCard: {
      backgroundColor: colors.surfaceElevated,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 12,
      padding: 14,
      gap: 10,
    },
    sectionTitle: {
      color: colors.text,
      fontSize: 15,
      fontWeight: '800',
    },
    segmentRow: {
      flexDirection: 'row',
      gap: 8,
    },
    segmentBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 10,
      borderRadius: 9,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
    },
    segmentBtnActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    segmentText: {
      color: colors.textSecondary,
      fontSize: 13,
      fontWeight: '700',
    },
    segmentTextActive: {
      color: '#FFFFFF',
    },
    fieldLabel: {
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: '700',
    },
    fieldHint: {
      color: colors.textMuted,
      fontSize: 12,
      fontStyle: 'italic',
    },
    input: {
      backgroundColor: colors.background,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 8,
      paddingHorizontal: 10,
      paddingVertical: 8,
      color: colors.text,
      fontSize: 13,
    },
    pillsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
    },
    pill: {
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
    },
    pillActive: {
      backgroundColor: colors.primarySoft,
      borderColor: colors.primary,
    },
    pillText: {
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: '700',
    },
    pillTextActive: {
      color: colors.primary,
    },
    switchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 4,
    },
    switchTitle: {
      color: colors.text,
      fontSize: 13,
      fontWeight: '700',
    },
    switchSub: {
      color: colors.textMuted,
      fontSize: 11.5,
      marginTop: 2,
    },
    primaryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: colors.primary,
      paddingVertical: 11,
      borderRadius: 9,
      marginTop: 4,
    },
    primaryBtnText: {
      color: '#FFFFFF',
      fontSize: 14,
      fontWeight: '800',
    },
    activeBanner: {
      backgroundColor: colors.surfaceElevated,
      borderColor: colors.primary,
      borderWidth: 1,
      borderRadius: 12,
      padding: 12,
      gap: 10,
    },
    activeTitle: {
      color: colors.text,
      fontSize: 16,
      fontWeight: '900',
    },
    activeMeta: {
      color: colors.textSecondary,
      fontSize: 12,
      marginTop: 2,
    },
    bannerActions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    vttBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: '#10B981',
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: 8,
    },
    vttBtnText: {
      color: '#FFF',
      fontSize: 12,
      fontWeight: '800',
    },
    roundBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: colors.primary,
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: 8,
    },
    roundBtnText: {
      color: '#FFF',
      fontSize: 12,
      fontWeight: '800',
    },
    toolsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    toolChip: {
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
    toolChipActive: {
      backgroundColor: '#10B981',
      borderColor: '#10B981',
    },
    toolChipText: {
      color: colors.text,
      fontSize: 12,
      fontWeight: '700',
    },
    eventCard: {
      backgroundColor: colors.surfaceElevated,
      borderColor: '#F59E0B',
      borderWidth: 1,
      borderRadius: 10,
      padding: 10,
      gap: 4,
    },
    eventTitle: {
      color: colors.text,
      fontSize: 13,
      fontWeight: '800',
    },
    eventEffect: {
      color: colors.textSecondary,
      fontSize: 12,
    },
    addParticipantRow: {
      flexDirection: 'row',
      gap: 8,
      alignItems: 'center',
    },
    addSmallBtn: {
      backgroundColor: colors.primary,
      borderRadius: 8,
      width: 38,
      height: 38,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emptyBox: {
      padding: 18,
      borderRadius: 10,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: colors.border,
      alignItems: 'center',
    },
    emptyText: {
      color: colors.textMuted,
      fontSize: 12.5,
      textAlign: 'center',
    },
    participantCard: {
      backgroundColor: colors.surfaceElevated,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 11,
      padding: 12,
      gap: 8,
    },
    participantHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    participantName: {
      color: colors.text,
      fontSize: 14,
      fontWeight: '800',
    },
    participantSub: {
      color: colors.textSecondary,
      fontSize: 11.5,
      marginTop: 2,
    },
    statusPill: {
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: 6,
      backgroundColor: colors.primary,
    },
    statusPillText: {
      color: '#FFFFFF',
      fontSize: 11,
      fontWeight: '800',
    },
    trackWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 6,
    },
    trackLabel: {
      color: colors.textMuted,
      fontSize: 11,
      fontWeight: '700',
    },
    dotsTrack: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    trackBox: {
      width: 16,
      height: 16,
      borderRadius: 4,
      borderWidth: 1.5,
      borderColor: colors.border,
      backgroundColor: colors.background,
    },
    extraVisText: {
      color: '#EF4444',
      fontSize: 11,
      fontWeight: '900',
      marginLeft: 2,
    },
    actionsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
    },
    actBtn: {
      paddingHorizontal: 9,
      paddingVertical: 6,
      borderRadius: 7,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
    },
    actBtnText: {
      color: colors.text,
      fontSize: 11.5,
      fontWeight: '700',
    },
    endSceneBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 10,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: '#EF4444',
      marginTop: 4,
    },
    endSceneBtnText: {
      color: '#EF4444',
      fontSize: 13,
      fontWeight: '800',
    },
  });
}

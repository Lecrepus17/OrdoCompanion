import React, { useEffect, useMemo, useState } from 'react';
import {
  BackHandler,
  FlatList,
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
import { useApp } from '../../context/AppContext';
import { ThemeColors, useTheme, useThemedStyles, VisualStyleTokens } from '../../theme';
import { AtmosphericBackground } from '../../components/AtmosphericBackground';
import { HorrorSceneState, InvestigationBoardState } from '../../types/compendium';
import {
  canUserSeeHandout,
  canUserSeeRoll,
  TableHandout,
  TableHandoutCategory,
  TableInitiativeItem,
  TableParticipant,
  TableRollEvent,
} from '../../types/virtualTable';
import { DEFAULT_LONG_PRESS_DELAY } from '../../types/recordPreview';
import { confirmAction, showAlert } from '../../utils/alert';
import { copyToClipboard } from '../../utils/clipboard';
import { useWebEscapeClose } from '../../utils/webKeyboardShortcuts';
import { TableExportModal } from '../../components/virtualTable/TableExportModal';
import { AgentAvatar } from '../../components/AgentAvatar';
import { MasterScreenModal } from '../../components/MasterScreenModal';
import { HorrorSceneTrackerModal } from '../../components/HorrorSceneTrackerModal';
import { InvestigationBoardModal } from '../../components/InvestigationBoardModal';
import { TensionAndSoundModal } from '../../components/TensionAndSoundModal';
import {
  getChaseStatusLabel,
  getEffectiveChaseDt,
  getStealthGroupVisibility,
} from '../../utils/horrorScenes';
import {
  getNodeConnections,
  INVESTIGATION_NODE_TYPE_META,
} from '../../utils/investigationBoard';
import {
  formatTensionSeconds,
  getTensionPhase,
  resolveLiveTensionRemainingSeconds,
} from '../../utils/tensionAudio';
import { HorizontalScrollView } from '../../components/HorizontalScrollView';

type TableTab = 'party' | 'combat' | 'rolls' | 'scenes';

export default function TableScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 10);
  const styles = useThemedStyles(createStyles);

  const {
    virtualTable,
    tableStatus,
    tableConnectionMode,
    tableFallbackNotice,
    tableStatusError,
    tableParticipant,
    tableRecentRolls,
    createVirtualTable,
    joinVirtualTable,
    leaveVirtualTable,
    rollTableInitiative,
    advanceTableTurn,
    clearTableCombat,
    updateTableCombatEntry,
    removeTableCombatEntry,
    toggleTableCombatEntryHidden,
    broadcastTableScene,
    clearTableScene,
    toggleTableSceneClue,
    broadcastTableHandout,
    broadcastTableHorrorScene,
    broadcastTableInvestigationBoard,
    broadcastTableTensionTimer,
    setTableRoomLocked,
    kickTableParticipant,
    updateAgentInTable,
    addMonsterToTableInitiative,
    saveTableConfig,
    tableConfig,
    characters,
    campaigns,
    activeCampaign,
    upsertCampaign,
    rollSkillTest,
    rollFormula,
    userProfile,
    openRecordPreview,
  } = useApp();

  const [activeTab, setActiveTab] = useState<TableTab>('party');

  // Formulário de Entrada como Jogador
  const [joinRoomInput, setJoinRoomInput] = useState('');
  const [joinPinInput, setJoinPinInput] = useState('');
  const [selectedCharId, setSelectedCharId] = useState<string | null>(
    characters.length > 0 ? characters[0].id : null
  );

  // Formulário de Criação como Mestre
  const [createTitleInput, setCreateTitleInput] = useState('');
  const [createPinInput, setCreatePinInput] = useState('');
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(
    activeCampaign ? activeCampaign.id : null
  );

  // Modal de Configurações de Conexão (Supabase)
  const [configModalVisible, setConfigModalVisible] = useState(false);
  const [supabaseUrlInput, setSupabaseUrlInput] = useState(tableConfig.supabaseUrl || '');
  const [supabaseKeyInput, setSupabaseKeyInput] = useState(tableConfig.supabaseAnonKey || '');

  // Rolador Rápido & Rolagens Secretas / Sussurro
  const [customFormulaInput, setCustomFormulaInput] = useState('1d20');
  const [secretRollMode, setSecretRollMode] = useState(false);
  const [whisperTargetUserId, setWhisperTargetUserId] = useState<string>('master_only');
  const [onlySecretRollsFilter, setOnlySecretRollsFilter] = useState(false);

  // Troca de Agente em Sala Conectada (SOL-MEL-004)
  const [switchAgentModalVisible, setSwitchAgentModalVisible] = useState(false);

  // Envio Rápido de Handouts / Pistas (Mestre)
  const [handoutCategory, setHandoutCategory] = useState<TableHandoutCategory>('pista');
  const [handoutTitle, setHandoutTitle] = useState('');
  const [handoutContent, setHandoutContent] = useState('');
  const [handoutTargetUserId, setHandoutTargetUserId] = useState<string>('all');

  // Modal de Adicionar Monstro ao Combate (Mestre)
  const [addMonsterModalVisible, setAddMonsterModalVisible] = useState(false);
  const [customMonsterName, setCustomMonsterName] = useState('');
  const [customMonsterInit, setCustomMonsterInit] = useState('12');
  const [customMonsterPV, setCustomMonsterPV] = useState('40');
  const [customMonsterHidden, setCustomMonsterHidden] = useState(false);

  // Menu "Ferramentas do Mestre" no VTT (SOL-MEL-006)
  const [masterToolsModalVisible, setMasterToolsModalVisible] = useState(false);
  const [vttMasterScreenVisible, setVttMasterScreenVisible] = useState(false);
  const [vttTensionModalVisible, setVttTensionModalVisible] = useState(false);
  const [vttHorrorModalVisible, setVttHorrorModalVisible] = useState(false);
  const [vttBoardModalVisible, setVttBoardModalVisible] = useState(false);
  const [sessionHorrorScene, setSessionHorrorScene] = useState<HorrorSceneState | undefined>(undefined);
  const [sessionBoard, setSessionBoard] = useState<InvestigationBoardState | undefined>(undefined);

  // Modal de Exportação de Histórico de Sessão (Mestre)
  const [exportModalVisible, setExportModalVisible] = useState(false);

  useWebEscapeClose(switchAgentModalVisible, () => setSwitchAgentModalVisible(false));
  useWebEscapeClose(masterToolsModalVisible, () => setMasterToolsModalVisible(false));
  useWebEscapeClose(addMonsterModalVisible, () => setAddMonsterModalVisible(false));
  useWebEscapeClose(configModalVisible, () => setConfigModalVisible(false));

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const anyModalOpen =
      switchAgentModalVisible ||
      masterToolsModalVisible ||
      addMonsterModalVisible ||
      configModalVisible;
    if (!anyModalOpen) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (switchAgentModalVisible) {
        setSwitchAgentModalVisible(false);
        return true;
      }
      if (masterToolsModalVisible) {
        setMasterToolsModalVisible(false);
        return true;
      }
      if (addMonsterModalVisible) {
        setAddMonsterModalVisible(false);
        return true;
      }
      if (configModalVisible) {
        setConfigModalVisible(false);
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [switchAgentModalVisible, masterToolsModalVisible, addMonsterModalVisible, configModalVisible]);

  // Relógio local para contagem regressiva ao vivo do Timer de Tensão espelhado
  const [timerNowMs, setTimerNowMs] = useState<number>(() => Date.now());
  const mirroredTimerRunning = Boolean(
    virtualTable?.tensionTimer?.isRunning && virtualTable?.tensionTimer?.endsAtIso
  );

  useEffect(() => {
    setTimerNowMs(Date.now());
    if (!mirroredTimerRunning) return;
    const id = setInterval(() => {
      setTimerNowMs(Date.now());
    }, 1000);
    return () => clearInterval(id);
  }, [mirroredTimerRunning, virtualTable?.tensionTimer]);

  const isConnected = tableStatus === 'connected' && virtualTable !== null;
  const isMaster = tableParticipant?.role === 'master';

  // Participantes formatados
  const participantsList = useMemo(() => {
    if (!virtualTable?.participants) return [];
    return Object.values(virtualTable.participants);
  }, [virtualTable?.participants]);

  // Campanha vinculada à mesa (ou ativa) para envio rápido de cenas/pistas
  const linkedCampaign = useMemo(() => {
    if (virtualTable?.campaignId) {
      return campaigns.find((c) => c.id === virtualTable.campaignId) || activeCampaign;
    }
    return activeCampaign;
  }, [campaigns, activeCampaign, virtualTable?.campaignId]);

  // Handouts visíveis para o participante atual
  const visibleHandouts = useMemo(() => {
    const list = virtualTable?.handouts || [];
    return list.filter((h) =>
      canUserSeeHandout(h, tableParticipant?.userId, virtualTable?.masterId)
    );
  }, [virtualTable?.handouts, tableParticipant?.userId, virtualTable?.masterId]);

  // Rolagens filtradas
  const displayedRolls = useMemo(() => {
    if (!onlySecretRollsFilter) return tableRecentRolls;
    return tableRecentRolls.filter((r) => Boolean(r.isSecret || r.whisperToUserId));
  }, [tableRecentRolls, onlySecretRollsFilter]);

  // Combatentes visíveis (Mestre vê todos, jogadores não veem `isHidden`)
  const allCombatEntries = virtualTable?.combat.entries || [];
  const activeTurnEntry = allCombatEntries[virtualTable?.combat.currentTurnIndex || 0];
  const activeTurnEntryId = activeTurnEntry?.id;
  const isCurrentTurnHiddenForPlayer = Boolean(
    !isMaster && virtualTable?.combat.isActive && activeTurnEntry?.isHidden
  );
  const visibleCombatEntries = useMemo(
    () => allCombatEntries.filter((e) => isMaster || !e.isHidden),
    [allCombatEntries, isMaster]
  );

  // Destinatário de sussurro selecionado pelo Mestre (ou automático ao Mestre para jogadores)
  const selectedWhisperTarget = useMemo(() => {
    if (!secretRollMode) return undefined;
    if (!isMaster) {
      return virtualTable?.masterId
        ? { userId: virtualTable.masterId, userName: virtualTable.masterName || 'Mestre' }
        : undefined;
    }
    if (whisperTargetUserId === 'master_only') return undefined;
    const p = participantsList.find((item) => item.userId === whisperTargetUserId);
    if (!p) return undefined;
    return {
      userId: p.userId,
      userName: p.agent?.name || p.userName,
    };
  }, [secretRollMode, isMaster, whisperTargetUserId, participantsList, virtualTable?.masterId, virtualTable?.masterName]);

  const effectiveHorrorScene = linkedCampaign?.horrorScene || sessionHorrorScene;
  const effectiveInvestigationBoard = linkedCampaign?.investigationBoard || sessionBoard;

  // Handlers de Conexão
  const handleJoinTable = async () => {
    if (!joinRoomInput.trim()) {
      showAlert('Atenção', 'Informe o código da mesa (ex: ORD-A7K9M2P4).');
      return;
    }

    const res = await joinVirtualTable({
      roomId: joinRoomInput.trim().toUpperCase(),
      characterId: selectedCharId || undefined,
      pin: joinPinInput.trim() || undefined,
    });

    if (!res.success) {
      showAlert('Erro ao Conectar', res.error || 'Não foi possível entrar na mesa informada.');
    }
  };

  const handleCreateTable = async () => {
    const title = createTitleInput.trim() || (activeCampaign ? activeCampaign.title : 'Missão Ordo');
    const res = await createVirtualTable({
      title,
      campaignId: selectedCampaignId || undefined,
      pin: createPinInput.trim() || undefined,
    });

    if (!res.success) {
      showAlert('Erro ao Criar Mesa', res.error || 'Não foi possível iniciar a mesa virtual.');
    }
  };

  const handleCopyRoomCode = async () => {
    if (!virtualTable?.roomId) return;
    const ok = await copyToClipboard(virtualTable.roomId, `Código da Mesa ${virtualTable.roomId}`);
    if (ok) {
      showAlert('Código Copiado', `Código "${virtualTable.roomId}" pronto para compartilhar.`);
    }
  };

  const handleSendHandout = async () => {
    if (!handoutTitle.trim() && !handoutContent.trim()) {
      showAlert('Atenção', 'Informe um título ou conteúdo para enviar o handout/pista.');
      return;
    }
    const targetParticipant =
      handoutTargetUserId !== 'all'
        ? participantsList.find((p) => p.userId === handoutTargetUserId)
        : undefined;

    await broadcastTableHandout({
      title: handoutTitle.trim() || 'Pista da Investigação',
      content: handoutContent.trim() || handoutTitle.trim(),
      category: handoutCategory,
      targetUserId: targetParticipant?.userId,
      targetUserName: targetParticipant
        ? targetParticipant.agent?.name || targetParticipant.userName
        : undefined,
      sceneTitle: virtualTable?.activeScene?.title,
    });

    setHandoutTitle('');
    setHandoutContent('');
    setHandoutTargetUserId('all');
  };

  const handleKickParticipant = (participant: TableParticipant) => {
    const displayName = participant.agent?.name || participant.userName;
    confirmAction({
      title: 'Expulsar Participante?',
      message: `Remover "${displayName}" desta sessão? Ele não poderá retornar com o mesmo ID nesta sala.`,
      confirmText: 'Expulsar',
      destructive: true,
      onConfirm: async () => {
        await kickTableParticipant(
          participant.userId,
          'Você foi removido desta mesa pelo Mestre.'
        );
      },
    });
  };

  const handleStartDemoTable = async () => {
    // Inicia mesa de demonstração com simulação local
    const res = await createVirtualTable({
      title: 'Operação Demonstração (VTT)',
      useLocalSim: true,
    });

    if (res.success) {
      // Adiciona ameaça de teste ao combate
      await addMonsterToTableInitiative({
        id: 'mon_demo_1',
        name: 'Zumbi de Sangue',
        initiative: 14,
        pvCurrent: 35,
        pvMax: 35,
      });
      // Adiciona cena de teste
      await broadcastTableScene({
        id: 'scene_demo_1',
        title: 'Cena 1: A Mansão Abandonada',
        summary: 'Os agentes chegam aos portões da propriedade sob forte neblina e chuva torrencial.',
        details: 'Marcas de sangue seco cobrem os degraus de entrada. Um cheiro ferroso impregna o ar.',
        clues: [
          { id: 'clue_1', text: 'Símbolo de Sangue esculpido na maçaneta de carvalho.', isFound: true },
          { id: 'clue_2', text: 'Diário rasgado com registros de experimentos paranormais.', isFound: false },
        ],
        broadcastedAt: new Date().toISOString(),
      });
    }
  };

  const handleRollPlayerInitiative = async () => {
    if (!tableParticipant?.agent) {
      // Se não tem agente associado, rola 1d20 puro
      const roll = rollSkillTest(1, 0, 'Iniciativa');
      await rollTableInitiative(roll.total, tableParticipant?.userName || 'Agente');
      return;
    }

    // Busca o personagem original ou snapshot
    const char = characters.find((c) => c.id === tableParticipant.agent?.id);
    const agi = typeof char?.attributes?.AGI === 'number' ? char.attributes.AGI : 1;
    const initEntry = char?.skills?.['Iniciativa'] || { degree: 0, bonus: 0 };
    const bonus = (initEntry.degree || 0) + (initEntry.bonus || 0);

    const roll = rollSkillTest(agi, bonus, `Iniciativa: ${char?.name || 'Agente'}`);
    await rollTableInitiative(roll.total, char?.name || tableParticipant.agent.name);
  };

  const handleAddCustomMonsterToCombat = async () => {
    if (!customMonsterName.trim()) {
      showAlert('Atenção', 'Informe o nome da criatura ou monstro.');
      return;
    }
    const initNum = parseInt(customMonsterInit, 10) || 10;
    const pvNum = parseInt(customMonsterPV, 10) || 30;

    await addMonsterToTableInitiative({
      id: `mon_${Date.now()}`,
      name: customMonsterName.trim(),
      initiative: initNum,
      pvCurrent: pvNum,
      pvMax: pvNum,
      isHidden: customMonsterHidden,
    });

    setCustomMonsterName('');
    setCustomMonsterHidden(false);
    setAddMonsterModalVisible(false);
  };

  const handleSaveConfig = async () => {
    await saveTableConfig({
      supabaseUrl: supabaseUrlInput.trim(),
      supabaseAnonKey: supabaseKeyInput.trim(),
    });
    setConfigModalVisible(false);
    showAlert('Sucesso', 'Configurações de conexão salvas.');
  };

  return (
    <View style={styles.container}>
      <AtmosphericBackground />
      {/* Top Header da Mesa */}
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons
                name={isConnected ? 'radio' : 'radio-outline'}
                size={20}
                color={isConnected ? '#10B981' : colors.textMuted}
              />
              <Text style={styles.headerTitle}>
                {isConnected ? virtualTable?.title || 'Mesa Ativa' : 'Mesa Virtual da Ordem'}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
              <Text style={styles.headerSubtitle}>
                {isConnected
                  ? `Código: ${virtualTable?.roomId} • ${participantsList.length} conectado(s)`
                  : 'Sincronização em tempo real de rolagens, iniciativa e fichas'}
              </Text>
              {isConnected && virtualTable?.roomId && (
                <TouchableOpacity
                  style={styles.copyCodeBadge}
                  onPress={handleCopyRoomCode}
                  accessibilityRole="button"
                  accessibilityLabel="Copiar código da sala"
                  testID="vtt-copy-code-btn"
                >
                  <Ionicons name="copy-outline" size={12} color={colors.primary} />
                  <Text style={styles.copyCodeText}>Copiar</Text>
                </TouchableOpacity>
              )}
              {isConnected && virtualTable?.isLocked && (
                <View style={styles.securityHeaderBadge} testID="vtt-locked-badge">
                  <Ionicons name="lock-closed" size={10} color="#EF4444" />
                  <Text style={[styles.securityHeaderBadgeText, { color: '#EF4444' }]}>
                    Travada
                  </Text>
                </View>
              )}
              {isConnected && virtualTable?.hasPin && (
                <View
                  style={[
                    styles.securityHeaderBadge,
                    { borderColor: '#F59E0B', backgroundColor: 'rgba(245,158,11,0.12)' },
                  ]}
                  testID="vtt-pin-badge"
                >
                  <Ionicons name="key-outline" size={10} color="#F59E0B" />
                  <Text style={[styles.securityHeaderBadgeText, { color: '#F59E0B' }]}>
                    PIN
                  </Text>
                </View>
              )}
              {isConnected && tableConnectionMode !== 'disconnected' && (
                <View
                  style={[
                    styles.securityHeaderBadge,
                    tableConnectionMode === 'realtime'
                      ? { borderColor: '#10B981', backgroundColor: 'rgba(16,185,129,0.12)' }
                      : { borderColor: '#F59E0B', backgroundColor: 'rgba(245,158,11,0.12)' },
                  ]}
                  testID="vtt-connection-mode-badge"
                >
                  <Ionicons
                    name={tableConnectionMode === 'realtime' ? 'cloud-done-outline' : 'laptop-outline'}
                    size={10}
                    color={tableConnectionMode === 'realtime' ? '#10B981' : '#F59E0B'}
                  />
                  <Text
                    style={[
                      styles.securityHeaderBadgeText,
                      { color: tableConnectionMode === 'realtime' ? '#10B981' : '#F59E0B' },
                    ]}
                  >
                    {tableConnectionMode === 'realtime' ? 'Online (Realtime)' : 'Simulação Local'}
                  </Text>
                </View>
              )}
            </View>
          </View>

          {/* Botões do Topo */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {isConnected && isMaster && (
              <TouchableOpacity
                style={[styles.iconBtn, { borderColor: '#F59E0B' }]}
                onPress={() => setMasterToolsModalVisible(true)}
                accessibilityRole="button"
                accessibilityLabel="Ferramentas do Mestre"
                testID="vtt-master-tools-btn"
              >
                <Ionicons name="briefcase-outline" size={18} color="#F59E0B" />
              </TouchableOpacity>
            )}

            {isConnected && isMaster && (
              <TouchableOpacity
                style={[styles.iconBtn, { borderColor: '#F59E0B' }]}
                onPress={() => setExportModalVisible(true)}
                accessibilityLabel="Exportar Histórico de Sessão"
                testID="table-export-session-btn"
              >
                <Ionicons name="share-social-outline" size={18} color="#F59E0B" />
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.iconBtn}
              onPress={() => setConfigModalVisible(true)}
              accessibilityLabel="Configurações da Conexão"
            >
              <Ionicons name="settings-outline" size={18} color={colors.textSecondary} />
            </TouchableOpacity>

            {isConnected && (
              <TouchableOpacity
                style={[styles.leaveBtn]}
                onPress={() => {
                  confirmAction({
                    title: 'Desconectar da Mesa',
                    message: 'Deseja sair da mesa virtual atual?',
                    confirmText: 'Sair',
                    destructive: true,
                    onConfirm: () => {
                      void leaveVirtualTable();
                    },
                  });
                }}
                accessibilityRole="button"
                accessibilityLabel="Desconectar da Mesa Virtual"
              >
                <Ionicons name="exit-outline" size={16} color="#EF4444" />
                <Text style={styles.leaveBtnText}>Sair</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Status de Conexão / Erro */}
        {tableStatus === 'connecting' && (
          <View style={styles.connectingBanner}>
            <Ionicons name="sync-outline" size={14} color="#3B82F6" />
            <Text style={styles.connectingText}>Conectando à mesa virtual...</Text>
          </View>
        )}
        {tableStatus === 'error' && tableStatusError && (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle-outline" size={14} color="#EF4444" />
            <Text style={styles.errorText}>{tableStatusError}</Text>
          </View>
        )}
        {isConnected && tableFallbackNotice && (
          <View style={styles.fallbackNoticeBanner} testID="vtt-fallback-notice-banner">
            <Ionicons name="warning-outline" size={14} color="#F59E0B" />
            <Text style={styles.fallbackNoticeText}>{tableFallbackNotice}</Text>
          </View>
        )}
      </View>

      {/* CONTEÚDO PRINCIPAL: DESCONECTADO vs CONECTADO */}
      {!isConnected ? (
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 60 + bottomInset }]}>
          {/* Card: Entrar como Jogador */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Ionicons name="log-in-outline" size={20} color={colors.primary} />
              <Text style={styles.cardTitle}>Entrar em uma Mesa (Jogador)</Text>
            </View>
            <Text style={styles.cardDesc}>
              Insira o código de sala (6 a 8 caracteres) fornecido pelo Mestre para sincronizar sua ficha e rolagens com a equipe.
            </Text>

            <Text style={styles.inputLabel}>Código da Sala:</Text>
            <TextInput
              style={styles.textInput}
              placeholder="Ex: ORD-A7K9M2P4"
              placeholderTextColor={colors.textMuted}
              value={joinRoomInput}
              onChangeText={(t) => setJoinRoomInput(t.toUpperCase())}
              autoCapitalize="characters"
              maxLength={16}
              testID="vtt-join-room-input"
            />

            <Text style={styles.inputLabel}>PIN da Sala (se exigido pelo Mestre):</Text>
            <TextInput
              style={styles.textInput}
              placeholder="Opcional (ex: 4321)"
              placeholderTextColor={colors.textMuted}
              value={joinPinInput}
              onChangeText={setJoinPinInput}
              secureTextEntry
              maxLength={12}
              testID="vtt-join-pin-input"
            />

            <Text style={styles.inputLabel}>Selecione seu Agente:</Text>
            {characters.length === 0 ? (
              <Text style={{ color: colors.textMuted, fontSize: 13, marginBottom: 12 }}>
                Nenhuma ficha criada. Crie um agente na aba "Agentes" para usá-lo na mesa.
              </Text>
            ) : (
              <HorizontalScrollView containerStyle={{ marginBottom: 14 }}>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {characters.map((char) => {
                    const isSelected = selectedCharId === char.id;
                    return (
                      <TouchableOpacity
                        key={char.id}
                        style={[styles.charSelectPill, isSelected && styles.charSelectPillActive]}
                        onPress={() => setSelectedCharId(char.id)}
                        delayLongPress={DEFAULT_LONG_PRESS_DELAY}
                        onLongPress={() =>
                          openRecordPreview({
                            target: { kind: 'character', character: char },
                            primaryAction: {
                              label: isSelected ? 'Agente Selecionado' : 'Selecionar Agente',
                              icon: 'checkmark-circle-outline',
                              onPress: () => setSelectedCharId(char.id),
                            },
                          })
                        }
                        testID={`table-char-pill-${char.id}`}
                      >
                        <Ionicons
                          name="person"
                          size={14}
                          color={isSelected ? '#FFF' : colors.primary}
                        />
                        <View>
                          <Text
                            style={[
                              styles.charSelectName,
                              isSelected && { color: '#FFF', fontWeight: '800' },
                            ]}
                          >
                            {char.name}
                          </Text>
                          <Text
                            style={[
                              styles.charSelectSub,
                              isSelected && { color: 'rgba(255,255,255,0.8)' },
                            ]}
                          >
                            NEX {char.nex}% • {char.classId || 'Agente'}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </HorizontalScrollView>
            )}

            <TouchableOpacity style={styles.primaryBtn} onPress={handleJoinTable}>
              <Ionicons name="enter-outline" size={18} color="#FFF" />
              <Text style={styles.primaryBtnText}>Conectar à Mesa</Text>
            </TouchableOpacity>
          </View>

          {/* Card: Criar Mesa como Mestre */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Ionicons name="skull-outline" size={20} color="#F59E0B" />
              <Text style={styles.cardTitle}>Abrir Nova Mesa (Mestre)</Text>
            </View>
            <Text style={styles.cardDesc}>
              Crie uma sessão para comandar sua campanha, transmitindo iniciativa, monstros e cenas para todos os seus jogadores.
            </Text>

            <Text style={styles.inputLabel}>Título da Missão ou Sessão:</Text>
            <TextInput
              style={styles.textInput}
              placeholder="Ex: Operação Espreitador das Sombras"
              placeholderTextColor={colors.textMuted}
              value={createTitleInput}
              onChangeText={setCreateTitleInput}
              testID="vtt-create-title-input"
            />

            <Text style={styles.inputLabel}>PIN de Acesso (Opcional):</Text>
            <TextInput
              style={styles.textInput}
              placeholder="Deixe vazio para sala aberta sem PIN"
              placeholderTextColor={colors.textMuted}
              value={createPinInput}
              onChangeText={setCreatePinInput}
              secureTextEntry
              maxLength={12}
              testID="vtt-create-pin-input"
            />

            {campaigns.length > 0 && (
              <>
                <Text style={styles.inputLabel}>Vincular Campanha (Opcional):</Text>
                <HorizontalScrollView containerStyle={{ marginBottom: 14 }}>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {campaigns.map((camp) => {
                      const isSel = selectedCampaignId === camp.id;
                      return (
                        <TouchableOpacity
                          key={camp.id}
                          style={[styles.charSelectPill, isSel && styles.charSelectPillActive]}
                          onPress={() => setSelectedCampaignId(isSel ? null : camp.id)}
                        >
                          <Ionicons
                            name="book"
                            size={14}
                            color={isSel ? '#FFF' : '#F59E0B'}
                          />
                          <Text style={[styles.charSelectName, isSel && { color: '#FFF' }]}>
                            {camp.title}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </HorizontalScrollView>
              </>
            )}

            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: '#F59E0B' }]}
              onPress={handleCreateTable}
            >
              <Ionicons name="radio" size={18} color="#FFF" />
              <Text style={styles.primaryBtnText}>Iniciar Mesa da Ordem</Text>
            </TouchableOpacity>
          </View>

          {/* Card: Demonstração e Testes Rápidos */}
          <View style={[styles.card, { borderColor: colors.primary, borderStyle: 'dashed' }]}>
            <View style={styles.cardHeader}>
              <Ionicons name="flash-outline" size={20} color={colors.primary} />
              <Text style={styles.cardTitle}>Testar Modo Demonstração</Text>
            </View>
            <Text style={styles.cardDesc}>
              Quer experimentar o feed de dados, a iniciativa e o controle de cenas sem precisar de outro aparelho agora? Inicie uma sessão de teste com dados de exemplo.
            </Text>
            <TouchableOpacity
              style={[styles.outlineBtn, { borderColor: colors.primary }]}
              onPress={handleStartDemoTable}
            >
              <Ionicons name="play-outline" size={18} color={colors.primary} />
              <Text style={[styles.outlineBtnText, { color: colors.primary }]}>
                Iniciar Mesa de Demonstração
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      ) : (
        /* VISÃO DA MESA CONECTADA */
        <View style={{ flex: 1 }}>
          {/* Sub-Abas da Mesa */}
          <View style={styles.tabBarContainer}>
            <HorizontalScrollView indicatorPaddingHorizontal={14} contentContainerStyle={styles.tabBar}>
              <TouchableOpacity
                style={[styles.tabItem, activeTab === 'party' && styles.tabItemActive]}
                onPress={() => setActiveTab('party')}
                hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
              >
                <Ionicons
                  name="people"
                  size={16}
                  color={activeTab === 'party' ? colors.primary : colors.textMuted}
                />
                <Text
                  style={[styles.tabItemText, activeTab === 'party' && styles.tabItemTextActive]}
                  numberOfLines={1}
                >
                  Equipe ({participantsList.length})
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.tabItem, activeTab === 'combat' && styles.tabItemActive]}
                onPress={() => setActiveTab('combat')}
                hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
              >
                <Ionicons
                  name="shield"
                  size={16}
                  color={activeTab === 'combat' ? '#EF4444' : colors.textMuted}
                />
                <Text
                  style={[styles.tabItemText, activeTab === 'combat' && styles.tabItemTextActive]}
                  numberOfLines={1}
                >
                  Combate
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.tabItem, activeTab === 'rolls' && styles.tabItemActive]}
                onPress={() => setActiveTab('rolls')}
                hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
              >
                <Ionicons
                  name="dice"
                  size={16}
                  color={activeTab === 'rolls' ? '#F59E0B' : colors.textMuted}
                />
                <Text
                  style={[styles.tabItemText, activeTab === 'rolls' && styles.tabItemTextActive]}
                  numberOfLines={1}
                >
                  Rolagens ({tableRecentRolls.length})
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.tabItem, activeTab === 'scenes' && styles.tabItemActive]}
                onPress={() => setActiveTab('scenes')}
                hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
              >
                <Ionicons
                  name="document-text"
                  size={16}
                  color={activeTab === 'scenes' ? '#8B5CF6' : colors.textMuted}
                />
                <Text
                  style={[styles.tabItemText, activeTab === 'scenes' && styles.tabItemTextActive]}
                  numberOfLines={1}
                >
                  Cena & Pistas
                </Text>
              </TouchableOpacity>
            </HorizontalScrollView>
          </View>

          {/* SUB-ABA 1: EQUIPE (PARTY OVERVIEW) */}
          {activeTab === 'party' && (
            <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 60 + bottomInset }]}>
              {isMaster && (
                <View style={styles.masterSecurityCard} testID="vtt-master-security-card">
                  <View style={{ flex: 1 }}>
                    <Text style={styles.masterSecurityTitle}>Segurança da Sala</Text>
                    <Text style={styles.masterSecuritySub}>
                      {virtualTable?.isLocked
                        ? 'Sala travada: novos participantes não conseguem ingressar.'
                        : 'Sala aberta: jogadores com o código (e PIN, se ativo) podem entrar.'}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={[
                      styles.securityLockBtn,
                      virtualTable?.isLocked && styles.securityLockBtnActive,
                    ]}
                    onPress={() => setTableRoomLocked(!virtualTable?.isLocked)}
                    accessibilityRole="button"
                    accessibilityLabel={
                      virtualTable?.isLocked ? 'Destravar Sala' : 'Travar Sala'
                    }
                    testID="vtt-toggle-lock-btn"
                  >
                    <Ionicons
                      name={virtualTable?.isLocked ? 'lock-open-outline' : 'lock-closed-outline'}
                      size={15}
                      color="#FFF"
                    />
                    <Text style={styles.securityLockBtnText}>
                      {virtualTable?.isLocked ? 'Destravar Sala' : 'Travar Sala'}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>Visão Geral dos Agentes</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <TouchableOpacity
                    style={styles.switchAgentBtn}
                    onPress={() => setSwitchAgentModalVisible(true)}
                    accessibilityRole="button"
                    accessibilityLabel="Trocar agente na mesa"
                    testID="vtt-switch-agent-btn"
                  >
                    <Ionicons name="swap-horizontal-outline" size={13} color={colors.primary} />
                    <Text style={styles.switchAgentBtnText}>
                      {tableParticipant?.agent ? 'Trocar Agente' : 'Vincular Agente'}
                    </Text>
                  </TouchableOpacity>
                  <Text style={styles.sectionBadge}>
                    {participantsList.filter((p) => p.isOnline).length} online
                  </Text>
                </View>
              </View>

              {participantsList.length === 0 ? (
                <Text style={{ color: colors.textMuted, textAlign: 'center', marginTop: 20 }}>
                  Nenhum agente conectado no momento.
                </Text>
              ) : (
                participantsList.map((participant) => {
                  const ag = participant.agent;
                  const fullChar = ag ? characters.find((c) => c.id === ag.id) : undefined;
                  const openParticipantPreview = () => {
                    if (fullChar) {
                      openRecordPreview({
                        target: { kind: 'character', character: fullChar },
                      });
                    } else if (ag) {
                      openRecordPreview({
                        target: {
                          kind: 'generic',
                          title: ag.name,
                          categoryLabel: 'Agente na Mesa',
                          subtitle: `Jogador: ${participant.userName} • ${ag.classTitle} (NEX ${ag.nex}%)`,
                          stats: [
                            { label: 'PV', value: `${ag.pvCurrent}/${ag.pvMax}` },
                            ...(ag.useDeterminationPoints
                              ? [{ label: 'PD', value: `${ag.pdCurrent ?? 0}/${ag.pdMax ?? 1}` }]
                              : [
                                  { label: 'PE', value: `${ag.peCurrent}/${ag.peMax}` },
                                  { label: 'SAN', value: `${ag.sanCurrent}/${ag.sanMax}` },
                                ]),
                            { label: 'DEF', value: String(ag.defense), highlight: true },
                          ],
                          description:
                            ag.conditions && ag.conditions.length > 0
                              ? `Condições ativas: ${ag.conditions.join(', ')}`
                              : 'Sem condições ativas no momento.',
                        },
                      });
                    } else {
                      openRecordPreview({
                        target: {
                          kind: 'generic',
                          title: participant.userName,
                          categoryLabel: participant.role === 'master' ? 'Mestre da Sessão' : 'Participante',
                          subtitle: participant.isOnline ? 'Online' : 'Offline',
                          description:
                            participant.role === 'master'
                              ? 'Comanda a sessão, cenas, pistas e trilha de iniciativa.'
                              : 'Conectado à mesa virtual sem ficha vinculada.',
                        },
                      });
                    }
                  };
                  return (
                    <TouchableOpacity
                      key={participant.userId}
                      style={styles.agentCard}
                      activeOpacity={0.9}
                      delayLongPress={DEFAULT_LONG_PRESS_DELAY}
                      onLongPress={openParticipantPreview}
                      testID={`table-participant-${participant.userId}`}
                    >
                      <View style={styles.agentCardHeader}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                          <View style={styles.avatarCircle}>
                            {(fullChar?.avatarUri ||
                              (ag && virtualTable?.participantAvatars?.[ag.id]) ||
                              virtualTable?.participantAvatars?.[participant.userId]) ? (
                              <AgentAvatar
                                uri={
                                  fullChar?.avatarUri ||
                                  (ag && virtualTable?.participantAvatars?.[ag.id]) ||
                                  virtualTable?.participantAvatars?.[participant.userId]
                                }
                                name={ag ? ag.name : participant.userName}
                                size={40}
                                borderColor={participant.role === 'master' ? '#F59E0B' : colors.primary}
                                testID={`table-participant-avatar-${participant.userId}`}
                              />
                            ) : (
                              <Ionicons
                                name={participant.role === 'master' ? 'skull' : 'person'}
                                size={20}
                                color={participant.role === 'master' ? '#F59E0B' : colors.primary}
                              />
                            )}
                            <View
                              style={[
                                styles.onlineDot,
                                { backgroundColor: participant.isOnline ? '#10B981' : '#6B7280' },
                              ]}
                            />
                          </View>
                          <View>
                            <Text style={styles.agentName}>
                              {ag ? ag.name : participant.userName}
                            </Text>
                            <Text style={styles.agentPlayerSub}>
                              Jogador: {participant.userName} •{' '}
                              {ag ? `${ag.classTitle} (NEX ${ag.nex}%)` : participant.role}
                            </Text>
                          </View>
                        </View>

                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          {ag && (
                            <View style={styles.defenseBadge}>
                              <Text style={styles.defenseLabel}>DEF</Text>
                              <Text style={styles.defenseValue}>{ag.defense}</Text>
                            </View>
                          )}
                          <TouchableOpacity
                            onPress={openParticipantPreview}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            accessibilityLabel={`Mais detalhes sobre ${ag ? ag.name : participant.userName}`}
                          >
                            <Ionicons name="information-circle-outline" size={18} color={colors.textMuted} />
                          </TouchableOpacity>
                          {isMaster && participant.userId !== tableParticipant?.userId && (
                            <TouchableOpacity
                              style={styles.kickIconBtn}
                              onPress={() => handleKickParticipant(participant)}
                              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                              accessibilityRole="button"
                              accessibilityLabel={`Expulsar ${ag ? ag.name : participant.userName}`}
                              testID={`vtt-kick-btn-${participant.userId}`}
                            >
                              <Ionicons name="person-remove-outline" size={15} color="#EF4444" />
                            </TouchableOpacity>
                          )}
                        </View>
                      </View>

                      {ag ? (
                        <>
                          {/* Barras de Recursos Vitais */}
                          <View style={styles.barsContainer}>
                            {/* PV */}
                            <View style={styles.barRow}>
                              <Text style={[styles.barLabel, { color: '#EF4444' }]}>PV</Text>
                              <View style={styles.barTrack}>
                                <View
                                  style={[
                                    styles.barFill,
                                    {
                                      backgroundColor: '#EF4444',
                                      width: `${Math.min(100, Math.max(0, (ag.pvCurrent / Math.max(1, ag.pvMax || 1)) * 100))}%`,
                                    },
                                  ]}
                                />
                              </View>
                              <Text style={styles.barNum}>
                                {ag.pvCurrent}/{ag.pvMax}
                              </Text>
                            </View>

                            {ag.useDeterminationPoints ? (
                              <View style={styles.barRow}>
                                <Text style={[styles.barLabel, { color: '#A855F7' }]}>PD</Text>
                                <View style={styles.barTrack}>
                                  <View
                                    style={[
                                      styles.barFill,
                                      {
                                        backgroundColor: '#A855F7',
                                        width: `${Math.min(
                                          100,
                                          Math.max(0, ((ag.pdCurrent ?? 0) / Math.max(1, ag.pdMax ?? 1)) * 100)
                                        )}%`,
                                      },
                                    ]}
                                  />
                                </View>
                                <Text style={styles.barNum}>
                                  {ag.pdCurrent ?? 0}/{ag.pdMax ?? 1}
                                </Text>
                              </View>
                            ) : (
                              <>
                                {/* PE */}
                                <View style={styles.barRow}>
                                  <Text style={[styles.barLabel, { color: '#F59E0B' }]}>PE</Text>
                                  <View style={styles.barTrack}>
                                    <View
                                      style={[
                                        styles.barFill,
                                        {
                                          backgroundColor: '#F59E0B',
                                          width: `${Math.min(100, Math.max(0, (ag.peCurrent / Math.max(1, ag.peMax || 1)) * 100))}%`,
                                        },
                                      ]}
                                    />
                                  </View>
                                  <Text style={styles.barNum}>
                                    {ag.peCurrent}/{ag.peMax}
                                  </Text>
                                </View>

                                {/* SAN */}
                                <View style={styles.barRow}>
                                  <Text style={[styles.barLabel, { color: '#38BDF8' }]}>SAN</Text>
                                  <View style={styles.barTrack}>
                                    <View
                                      style={[
                                        styles.barFill,
                                        {
                                          backgroundColor: '#38BDF8',
                                          width: `${Math.min(100, Math.max(0, (ag.sanCurrent / Math.max(1, ag.sanMax || 1)) * 100))}%`,
                                        },
                                      ]}
                                    />
                                  </View>
                                  <Text style={styles.barNum}>
                                    {ag.sanCurrent}/{ag.sanMax}
                                  </Text>
                                </View>
                              </>
                            )}
                          </View>

                          {/* Condições Ativas */}
                          {ag.conditions && ag.conditions.length > 0 && (
                            <View style={styles.conditionsRow}>
                              {ag.conditions.map((cond, i) => (
                                <View key={i} style={styles.conditionTag}>
                                  <Text style={styles.conditionText}>{cond}</Text>
                                </View>
                              ))}
                            </View>
                          )}
                        </>
                      ) : (
                        <View style={{ marginTop: 8 }}>
                          <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                            {participant.role === 'master'
                              ? '👑 Mestre da Sessão (Controle Geral)'
                              : 'Conectado sem ficha vinculada'}
                          </Text>
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
          )}

          {/* SUB-ABA 2: COMBATE & INICIATIVA */}
          {activeTab === 'combat' && (
            <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 60 + bottomInset }]}>
              {/* Barra de Ação de Combate */}
              <View style={styles.combatActionCard}>
                <View style={styles.combatHeaderRow}>
                  <View>
                    <Text style={styles.combatTitle}>
                      {virtualTable?.combat.isActive
                        ? `Rodada ${virtualTable.combat.round || 1}`
                        : 'Combate Inativo'}
                    </Text>
                    <Text style={styles.combatSubtitle}>
                      {virtualTable?.combat.entries.length || 0} combatente(s) na trilha
                    </Text>
                  </View>

                  <TouchableOpacity
                    style={styles.rollInitBtn}
                    onPress={handleRollPlayerInitiative}
                  >
                    <Ionicons name="dice" size={16} color="#FFF" />
                    <Text style={styles.rollInitBtnText}>Rolar Minha Iniciativa</Text>
                  </TouchableOpacity>
                </View>

                {/* Controles do Mestre */}
                {isMaster && (
                  <View style={styles.masterCombatControls}>
                    <TouchableOpacity
                      style={styles.turnBtn}
                      onPress={advanceTableTurn}
                    >
                      <Ionicons name="play-forward" size={16} color="#FFF" />
                      <Text style={styles.turnBtnText}>Próximo Turno</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.turnBtn, { backgroundColor: '#374151' }]}
                      onPress={() => setAddMonsterModalVisible(true)}
                    >
                      <Ionicons name="add" size={16} color="#FFF" />
                      <Text style={styles.turnBtnText}>+ Ameaça</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.turnBtn, { backgroundColor: '#EF4444' }]}
                      onPress={() =>
                        confirmAction({
                          title: 'Limpar Combate da Mesa',
                          message: 'Deseja remover todos os combatentes e encerrar a rodada atual?',
                          confirmText: 'Limpar',
                          destructive: true,
                          onConfirm: () => {
                            void clearTableCombat();
                          },
                        })
                      }
                    >
                      <Ionicons name="trash-outline" size={16} color="#FFF" />
                      <Text style={styles.turnBtnText}>Limpar</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>

              {/* Trilha de Iniciativa */}
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>Ordem de Iniciativa</Text>
                <Text style={styles.combatSubtitle}>
                  {visibleCombatEntries.length} visível(is)
                </Text>
              </View>

              {isCurrentTurnHiddenForPlayer && (
                <View
                  testID="vtt-hidden-turn-banner"
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                    paddingHorizontal: 10,
                    paddingVertical: 8,
                    marginBottom: 8,
                    borderRadius: 8,
                    borderWidth: 1,
                    borderColor: '#F59E0B',
                    backgroundColor: 'rgba(245, 158, 11, 0.12)',
                  }}
                >
                  <Ionicons name="eye-off-outline" size={16} color="#F59E0B" />
                  <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700', flex: 1 }}>
                    Turno atual em andamento (oculto pelo Mestre).
                  </Text>
                </View>
              )}

              {visibleCombatEntries.length === 0 ? (
                <View style={styles.emptyInitContainer}>
                  <Ionicons name="hourglass-outline" size={32} color={colors.textMuted} />
                  <Text style={styles.emptyInitText}>
                    Ninguém rolou iniciativa ainda. Clique em "Rolar Minha Iniciativa" para entrar na rodada!
                  </Text>
                </View>
              ) : (
                visibleCombatEntries.map((entry, index) => {
                  const isCurrentTurn = entry.id === activeTurnEntryId;
                  const isMonster = entry.type === 'monster';
                  const openInitPreview = () =>
                    openRecordPreview({
                      target: {
                        kind: 'generic',
                        title: entry.name,
                        categoryLabel: isMonster ? 'Ameaça em Combate' : 'Agente em Combate',
                        subtitle: `Posição #${index + 1} • Iniciativa ${entry.initiative}`,
                        badgeText: isCurrentTurn ? 'TURNO ATUAL' : undefined,
                        stats: [
                          { label: 'INIT', value: String(entry.initiative), highlight: true },
                          ...(entry.pvMax !== undefined
                            ? [{ label: 'PV', value: `${entry.pvCurrent ?? entry.pvMax}/${entry.pvMax}` }]
                            : []),
                        ],
                        description: isMonster
                          ? 'Ameaça presente na trilha de iniciativa atual.'
                          : 'Agente participante na trilha de iniciativa atual.',
                      },
                    });

                  return (
                    <TouchableOpacity
                      key={entry.id || index}
                      style={[
                        styles.initCard,
                        isCurrentTurn && styles.initCardActive,
                        isMonster && styles.initCardMonster,
                        entry.isHidden && styles.initCardHidden,
                      ]}
                      activeOpacity={0.9}
                      delayLongPress={DEFAULT_LONG_PRESS_DELAY}
                      onLongPress={openInitPreview}
                      testID={`table-init-${entry.id || index}`}
                    >
                      <View style={styles.initOrderBadge}>
                        <Text style={styles.initOrderNum}>#{index + 1}</Text>
                      </View>

                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <Ionicons
                            name={isMonster ? 'skull' : 'person'}
                            size={16}
                            color={isMonster ? '#EF4444' : colors.primary}
                          />
                          <Text style={styles.initName}>{entry.name}</Text>
                          {isCurrentTurn && (
                            <View style={styles.activeTurnTag}>
                              <Text style={styles.activeTurnText}>TURNO ATUAL</Text>
                            </View>
                          )}
                          {isMaster && entry.isHidden && (
                            <View style={styles.hiddenCombatTag} testID={`vtt-combat-hidden-badge-${entry.id}`}>
                              <Text style={styles.hiddenCombatTagText}>OCULTO</Text>
                            </View>
                          )}
                        </View>

                        {entry.pvMax !== undefined && (
                          <Text style={styles.initPVSub} testID={`vtt-combat-pv-text-${entry.id}`}>
                            PV: {entry.pvCurrent ?? entry.pvMax}/{entry.pvMax}
                          </Text>
                        )}

                        {isMaster && (
                          <View style={styles.combatMasterRow}>
                            {entry.pvMax !== undefined && (
                              <>
                                {([-5, -1, 1, 5] as const).map((delta) => (
                                  <TouchableOpacity
                                    key={delta}
                                    style={[
                                      styles.combatMiniBtn,
                                      delta < 0 ? styles.combatMiniBtnDmg : styles.combatMiniBtnHeal,
                                    ]}
                                    onPress={() =>
                                      updateTableCombatEntry(entry.id, {
                                        pvCurrent: Math.max(0, (entry.pvCurrent ?? entry.pvMax ?? 0) + delta),
                                      })
                                    }
                                    testID={`vtt-combat-pv-${delta < 0 ? `minus${Math.abs(delta)}` : `plus${delta}`}-${entry.id}`}
                                  >
                                    <Text style={styles.combatMiniBtnText}>
                                      {delta > 0 ? `+${delta}` : String(delta)}
                                    </Text>
                                  </TouchableOpacity>
                                ))}
                              </>
                            )}
                            <TouchableOpacity
                              style={styles.combatMiniBtn}
                              onPress={() => toggleTableCombatEntryHidden(entry.id)}
                              accessibilityRole="button"
                              accessibilityLabel={entry.isHidden ? `Revelar ${entry.name}` : `Ocultar ${entry.name}`}
                              testID={`vtt-combat-toggle-hidden-${entry.id}`}
                            >
                              <Ionicons
                                name={entry.isHidden ? 'eye-outline' : 'eye-off-outline'}
                                size={13}
                                color={entry.isHidden ? '#F59E0B' : colors.textSecondary}
                              />
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={[styles.combatMiniBtn, styles.combatMiniBtnDanger]}
                              onPress={() => removeTableCombatEntry(entry.id)}
                              accessibilityRole="button"
                              accessibilityLabel={`Remover ${entry.name}`}
                              testID={`vtt-combat-remove-${entry.id}`}
                            >
                              <Ionicons name="trash-outline" size={13} color="#EF4444" />
                            </TouchableOpacity>
                          </View>
                        )}
                      </View>

                      <View style={styles.initScoreBadge}>
                        <Text style={styles.initScoreLabel}>INIT</Text>
                        <Text style={styles.initScoreVal}>{entry.initiative}</Text>
                      </View>
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
          )}

          {/* SUB-ABA 3: ROLAGENS (FEED ESTILO ROLL20) */}
          {activeTab === 'rolls' && (
            <View style={{ flex: 1 }}>
              {/* Filtro Rápido de Rolagens */}
              <View style={styles.rollsFilterBar}>
                <TouchableOpacity
                  style={[
                    styles.rollsFilterChip,
                    !onlySecretRollsFilter && styles.rollsFilterChipActive,
                  ]}
                  onPress={() => setOnlySecretRollsFilter(false)}
                >
                  <Text
                    style={[
                      styles.rollsFilterText,
                      !onlySecretRollsFilter && styles.rollsFilterTextActive,
                    ]}
                  >
                    Todas ({tableRecentRolls.length})
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.rollsFilterChip,
                    onlySecretRollsFilter && styles.rollsFilterChipActive,
                  ]}
                  onPress={() => setOnlySecretRollsFilter(true)}
                  testID="vtt-filter-secret-rolls"
                >
                  <Ionicons
                    name="eye-off-outline"
                    size={13}
                    color={onlySecretRollsFilter ? '#FFF' : '#A855F7'}
                  />
                  <Text
                    style={[
                      styles.rollsFilterText,
                      onlySecretRollsFilter && styles.rollsFilterTextActive,
                    ]}
                  >
                    Secretas / Sussurros
                  </Text>
                </TouchableOpacity>
              </View>

              <FlatList
                data={displayedRolls}
                keyExtractor={(item) => item.id}
                contentContainerStyle={[styles.content, { paddingBottom: 148 + bottomInset }]}
                inverted={false}
                renderItem={({ item }) => {
                  const canSee = canUserSeeRoll(
                    item,
                    tableParticipant?.userId,
                    virtualTable?.masterId
                  );
                  const isSecret = Boolean(item.isSecret || item.whisperToUserId);

                  if (!canSee) {
                    return (
                      <View
                        style={[styles.rollCard, styles.rollCardSecretRedacted]}
                        testID={`vtt-roll-redacted-${item.id}`}
                      >
                        <View style={styles.rollCardHeader}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <Ionicons name="lock-closed" size={14} color="#A855F7" />
                            <Text style={styles.rollSender}>
                              {item.characterName || item.senderName}
                            </Text>
                          </View>
                          <Text style={styles.rollTime}>{item.timestamp}</Text>
                        </View>
                        <Text style={styles.redactedRollText}>
                          🔒 Rolagem Secreta — visível apenas para o remetente e o Mestre.
                        </Text>
                      </View>
                    );
                  }

                  const isCrit = item.isCritical;
                  const isFumble = item.isFumble;

                  return (
                    <View
                      style={[
                        styles.rollCard,
                        isSecret && styles.rollCardSecretVisible,
                        isCrit && styles.rollCardCrit,
                        isFumble && styles.rollCardFumble,
                      ]}
                    >
                      <View style={styles.rollCardHeader}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <Ionicons
                            name={isSecret ? 'eye-off-outline' : 'dice-outline'}
                            size={15}
                            color={
                              isSecret
                                ? '#A855F7'
                                : isCrit
                                ? '#F59E0B'
                                : isFumble
                                ? '#EF4444'
                                : colors.primary
                            }
                          />
                          <Text style={styles.rollSender}>
                            {item.characterName || item.senderName}
                          </Text>
                          {isSecret && (
                            <View style={styles.secretBadge}>
                              <Text style={styles.secretBadgeText}>
                                {item.whisperToName
                                  ? `SUSSURRO ➔ ${item.whisperToName.toUpperCase()}`
                                  : 'SECRETA (MESTRE)'}
                              </Text>
                            </View>
                          )}
                        </View>
                        <Text style={styles.rollTime}>{item.timestamp}</Text>
                      </View>

                      <Text style={styles.rollLabel}>{item.label}</Text>

                      <View style={styles.rollBodyRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.rollFormula}>Fórmula: {item.formula}</Text>
                          <Text style={styles.rollDiceList}>
                            Dados: [{item.diceResults.join(', ')}]
                            {item.chosenDie !== undefined ? ` • Escolhido: ${item.chosenDie}` : ''}
                            {item.bonus !== 0 ? ` • Bônus: ${item.bonus > 0 ? `+${item.bonus}` : item.bonus}` : ''}
                          </Text>
                        </View>

                        <View style={styles.rollTotalBox}>
                          <Text style={[styles.rollTotalNum, isCrit && { color: '#F59E0B' }, isFumble && { color: '#EF4444' }]}>
                            {item.total}
                          </Text>
                          {isCrit && <Text style={styles.critBadge}>CRÍTICO!</Text>}
                          {isFumble && <Text style={styles.fumbleBadge}>DESASTRE!</Text>}
                        </View>
                      </View>
                    </View>
                  );
                }}
                ListEmptyComponent={
                  <View style={styles.emptyInitContainer}>
                    <Ionicons name="dice-outline" size={32} color={colors.textMuted} />
                    <Text style={styles.emptyInitText}>
                      {onlySecretRollsFilter
                        ? 'Nenhuma rolagem secreta ou sussurro registrado ainda.'
                        : 'Nenhuma rolagem registrada ainda nesta sessão.'}
                    </Text>
                  </View>
                }
              />

              {/* Barra Inferior de Rolagem Rápida & Sussurro ao Mestre */}
              <View style={[styles.quickRollBar, { bottom: bottomInset }]}>
                <TouchableOpacity
                  style={[
                    styles.secretModeBar,
                    secretRollMode && styles.secretModeBarActive,
                  ]}
                  onPress={() => setSecretRollMode((prev) => !prev)}
                  accessibilityRole="button"
                  accessibilityLabel={
                    isMaster
                      ? 'Alternar Rolagem Secreta do Mestre'
                      : 'Alternar Sussurro ao Mestre'
                  }
                  testID="vtt-secret-roll-toggle"
                >
                  <Ionicons
                    name={secretRollMode ? 'eye-off' : 'eye-outline'}
                    size={14}
                    color={secretRollMode ? '#FFF' : '#A855F7'}
                  />
                  <Text
                    style={[
                      styles.secretModeText,
                      secretRollMode && { color: '#FFF' },
                    ]}
                  >
                    {isMaster
                      ? secretRollMode
                        ? selectedWhisperTarget
                          ? `Sussurro ATIVO ➔ ${selectedWhisperTarget.userName}`
                          : 'Modo Secreto ATIVO (Só o Mestre vê)'
                        : 'Rolagem Secreta (Só Mestre)'
                      : secretRollMode
                      ? 'Sussurro ATIVO (Só você e o Mestre veem)'
                      : 'Sussurrar ao Mestre'}
                  </Text>
                </TouchableOpacity>

                {secretRollMode && isMaster && (
                  <HorizontalScrollView compact testID="vtt-whisper-target-bar">
                    <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                      <TouchableOpacity
                        style={[
                          styles.handoutTargetPill,
                          whisperTargetUserId === 'master_only' && styles.handoutTargetPillActive,
                        ]}
                        onPress={() => setWhisperTargetUserId('master_only')}
                        testID="vtt-whisper-target-master"
                      >
                        <Text
                          style={[
                            styles.handoutTargetText,
                            whisperTargetUserId === 'master_only' && { color: '#FFF' },
                          ]}
                        >
                          Só Mestre
                        </Text>
                      </TouchableOpacity>
                      {participantsList
                        .filter((p) => p.userId !== tableParticipant?.userId)
                        .map((p) => {
                          const isSel = whisperTargetUserId === p.userId;
                          return (
                            <TouchableOpacity
                              key={p.userId}
                              style={[
                                styles.handoutTargetPill,
                                isSel && styles.handoutTargetPillActive,
                              ]}
                              onPress={() => setWhisperTargetUserId(p.userId)}
                              testID={`vtt-whisper-target-${p.userId}`}
                            >
                              <Text
                                style={[
                                  styles.handoutTargetText,
                                  isSel && { color: '#FFF' },
                                ]}
                              >
                                {p.agent?.name || p.userName}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                    </View>
                  </HorizontalScrollView>
                )}

                <View style={styles.quickDiceRow}>
                  {['1d20', '1d4', '1d6', '1d8', '1d10', '1d12', '1d100'].map((die) => (
                    <TouchableOpacity
                      key={die}
                      style={styles.quickDieBtn}
                      onPress={() =>
                        rollFormula(die, `Rolagem rápida de ${die}`, undefined, {
                          isSecret: secretRollMode,
                          whisperToUserId: selectedWhisperTarget?.userId,
                          whisperToName: selectedWhisperTarget?.userName,
                        })
                      }
                    >
                      <Text style={styles.quickDieText}>{die}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <View style={styles.customFormulaRow}>
                  <TextInput
                    style={styles.customFormulaInput}
                    placeholder="Fórmula livre (ex: 2d10+4)"
                    placeholderTextColor={colors.textMuted}
                    value={customFormulaInput}
                    onChangeText={setCustomFormulaInput}
                  />
                  <TouchableOpacity
                    style={[
                      styles.sendRollBtn,
                      secretRollMode && { backgroundColor: '#7C3AED' },
                    ]}
                    onPress={() => {
                      if (customFormulaInput.trim()) {
                        rollFormula(
                          customFormulaInput.trim(),
                          `Fórmula: ${customFormulaInput}`,
                          undefined,
                          {
                            isSecret: secretRollMode,
                            whisperToUserId: selectedWhisperTarget?.userId,
                            whisperToName: selectedWhisperTarget?.userName,
                          }
                        );
                      }
                    }}
                    testID="vtt-send-roll-btn"
                  >
                    <Ionicons name={secretRollMode ? 'eye-off' : 'send'} size={14} color="#FFF" />
                    <Text style={styles.sendRollText}>
                      {secretRollMode ? 'Sussurrar' : 'Rolar'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}

          {/* SUB-ABA 4: CENAS & PISTAS */}
          {activeTab === 'scenes' && (
            <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 60 + bottomInset }]}>
              {/* Painel Rápido do Mestre para Enviar Handouts / Pistas */}
              {isMaster && (
                <View style={styles.card} testID="vtt-quick-handout-box">
                  <View style={styles.cardHeader}>
                    <Ionicons name="document-attach-outline" size={18} color="#8B5CF6" />
                    <Text style={styles.cardTitle}>Envio Rápido de Handout / Pista</Text>
                  </View>

                  <View style={styles.handoutCategoryRow}>
                    {(
                      [
                        { id: 'pista', label: 'Pista' },
                        { id: 'documento', label: 'Documento' },
                        { id: 'bilhete', label: 'Bilhete' },
                      ] as const
                    ).map((cat) => {
                      const active = handoutCategory === cat.id;
                      return (
                        <TouchableOpacity
                          key={cat.id}
                          style={[
                            styles.handoutCategoryPill,
                            active && styles.handoutCategoryPillActive,
                          ]}
                          onPress={() => setHandoutCategory(cat.id)}
                        >
                          <Text
                            style={[
                              styles.handoutCategoryText,
                              active && styles.handoutCategoryTextActive,
                            ]}
                          >
                            {cat.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <Text style={styles.inputLabel}>Destinatário:</Text>
                  <HorizontalScrollView compact containerStyle={{ marginBottom: 10 }}>
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      <TouchableOpacity
                        style={[
                          styles.handoutTargetPill,
                          handoutTargetUserId === 'all' && styles.handoutTargetPillActive,
                        ]}
                        onPress={() => setHandoutTargetUserId('all')}
                      >
                        <Text
                          style={[
                            styles.handoutTargetText,
                            handoutTargetUserId === 'all' && { color: '#FFF' },
                          ]}
                        >
                          Todos na Mesa
                        </Text>
                      </TouchableOpacity>
                      {participantsList
                        .filter((p) => p.userId !== tableParticipant?.userId)
                        .map((p) => {
                          const isSel = handoutTargetUserId === p.userId;
                          return (
                            <TouchableOpacity
                              key={p.userId}
                              style={[
                                styles.handoutTargetPill,
                                isSel && styles.handoutTargetPillActive,
                              ]}
                              onPress={() => setHandoutTargetUserId(p.userId)}
                            >
                              <Text
                                style={[
                                  styles.handoutTargetText,
                                  isSel && { color: '#FFF' },
                                ]}
                              >
                                {p.agent?.name || p.userName}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                    </View>
                  </HorizontalScrollView>

                  <TextInput
                    style={styles.textInput}
                    placeholder="Título do handout (ex: Bilhete Ensanguentado)"
                    placeholderTextColor={colors.textMuted}
                    value={handoutTitle}
                    onChangeText={setHandoutTitle}
                    testID="vtt-handout-title-input"
                  />

                  <TextInput
                    style={[styles.textInput, { minHeight: 62, textAlignVertical: 'top' }]}
                    multiline
                    placeholder="Texto da pista, documento ou evidência investigativa..."
                    placeholderTextColor={colors.textMuted}
                    value={handoutContent}
                    onChangeText={setHandoutContent}
                    testID="vtt-handout-content-input"
                  />

                  <TouchableOpacity
                    style={[styles.primaryBtn, { backgroundColor: '#8B5CF6' }]}
                    onPress={handleSendHandout}
                    testID="vtt-send-handout-btn"
                  >
                    <Ionicons name="paper-plane-outline" size={16} color="#FFF" />
                    <Text style={styles.primaryBtnText}>Enviar Handout</Text>
                  </TouchableOpacity>

                  {linkedCampaign && linkedCampaign.stories?.length > 0 && (
                    <View style={styles.campaignQuickShareBox}>
                      <Text style={styles.campaignQuickShareTitle}>
                        Atalho da Campanha ({linkedCampaign.title}):
                      </Text>
                      <HorizontalScrollView compact>
                        <View style={{ flexDirection: 'row', gap: 6 }}>
                          {linkedCampaign.stories.map((sc) => (
                            <TouchableOpacity
                              key={sc.id}
                              style={styles.campaignSceneChip}
                              onPress={() =>
                                broadcastTableScene({
                                  id: sc.id,
                                  title: sc.title,
                                  summary: sc.summary,
                                  details: sc.details,
                                  clues: sc.clues,
                                  broadcastedAt: new Date().toISOString(),
                                })
                              }
                            >
                              <Ionicons name="radio-outline" size={12} color={colors.primary} />
                              <Text style={styles.campaignSceneChipText}>
                                Transmitir: {sc.title}
                              </Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                      </HorizontalScrollView>
                    </View>
                  )}
                </View>
              )}

              {/* Timer de Tensão Espelhado pelo Mestre */}
              {virtualTable?.tensionTimer && (() => {
                const timer = virtualTable.tensionTimer;
                const liveRemaining = resolveLiveTensionRemainingSeconds(timer, timerNowMs);
                const livePhase = getTensionPhase(liveRemaining, timer.totalSeconds);
                const isCriticalOrExpired = livePhase === 'critical' || livePhase === 'expired';
                const statusLabel =
                  liveRemaining <= 0
                    ? 'TEMPO ESGOTADO'
                    : timer.isRunning
                    ? 'EM CURSO'
                    : 'PAUSADO';
                return (
                  <View
                    style={[
                      styles.sceneCard,
                      {
                        borderColor: isCriticalOrExpired ? '#EF4444' : '#F59E0B',
                      },
                    ]}
                    testID="vtt-mirrored-tension-timer"
                  >
                    <View style={styles.sceneHeader}>
                      <Ionicons
                        name="timer-outline"
                        size={20}
                        color={isCriticalOrExpired ? '#EF4444' : '#F59E0B'}
                      />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.sceneTitle}>{timer.label}</Text>
                        <Text
                          style={{
                            fontSize: 10.5,
                            fontWeight: '800',
                            letterSpacing: 0.6,
                            color: isCriticalOrExpired ? '#EF4444' : colors.textMuted,
                            marginTop: 1,
                          }}
                          testID="vtt-mirrored-tension-status"
                        >
                          {statusLabel}
                        </Text>
                      </View>
                      <Text
                        style={{
                          marginLeft: 'auto',
                          fontSize: 20,
                          fontWeight: '900',
                          color: isCriticalOrExpired ? '#EF4444' : '#F59E0B',
                        }}
                        testID="vtt-mirrored-tension-clock"
                      >
                        {formatTensionSeconds(liveRemaining)}
                      </Text>
                    </View>
                  </View>
                );
              })()}

              {/* Rastreador de Cena de Horror (Perseguição / Furtividade) Espelhado */}
              {virtualTable?.horrorScene && (
                <View style={styles.sceneCard} testID="vtt-mirrored-horror-scene">
                  <View style={styles.sceneHeader}>
                    <Ionicons name="footsteps-outline" size={20} color="#EF4444" />
                    <Text style={styles.sceneTitle}>{virtualTable.horrorScene.title}</Text>
                  </View>
                  {virtualTable.horrorScene.mode === 'chase' ? (
                    <>
                      <Text style={styles.sceneSummary}>
                        Perseguição • Rodada {virtualTable.horrorScene.round} • Meta{' '}
                        {virtualTable.horrorScene.targetSuccesses}/
                        {virtualTable.horrorScene.maxFailures} • DT{' '}
                        {getEffectiveChaseDt(virtualTable.horrorScene)}
                      </Text>
                      {virtualTable.horrorScene.participants.map((p) => (
                        <View
                          key={p.id}
                          style={{
                            flexDirection: 'row',
                            justifyContent: 'space-between',
                            paddingVertical: 4,
                            borderTopWidth: 1,
                            borderTopColor: colors.border,
                          }}
                        >
                          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>
                            {p.name}
                          </Text>
                          <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                            {p.successes}S / {p.failures}F •{' '}
                            {getChaseStatusLabel(
                              virtualTable.horrorScene!.mode === 'chase'
                                ? virtualTable.horrorScene!.role
                                : 'prey',
                              p.status
                            )}
                          </Text>
                        </View>
                      ))}
                    </>
                  ) : (
                    <>
                      <Text style={styles.sceneSummary}>
                        Furtividade • Rodada {virtualTable.horrorScene.round} • Algoz:{' '}
                        {virtualTable.horrorScene.algozName} • Visib. Grupo:{' '}
                        {getStealthGroupVisibility(virtualTable.horrorScene)}
                      </Text>
                      {virtualTable.horrorScene.participants.map((p) => (
                        <View
                          key={p.id}
                          style={{
                            flexDirection: 'row',
                            justifyContent: 'space-between',
                            paddingVertical: 4,
                            borderTopWidth: 1,
                            borderTopColor: colors.border,
                          }}
                        >
                          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>
                            {p.name}
                          </Text>
                          <Text
                            style={{
                              color: p.isExposed ? '#EF4444' : '#10B981',
                              fontWeight: '800',
                              fontSize: 12,
                            }}
                          >
                            Visib. {p.visibility} • {p.isExposed ? 'EXPOSTO!' : 'Oculto'}
                          </Text>
                        </View>
                      ))}
                    </>
                  )}
                </View>
              )}

              {/* Mural de Investigação Espelhado (somente itens visíveis aos jogadores) */}
              {virtualTable?.investigationBoard &&
                virtualTable.investigationBoard.nodes.length > 0 && (
                  <View style={styles.sceneCard} testID="vtt-mirrored-investigation-board">
                    <View style={styles.sceneHeader}>
                      <Ionicons name="git-network-outline" size={20} color="#F59E0B" />
                      <Text style={styles.sceneTitle}>
                        Mural de Investigação ({virtualTable.investigationBoard.nodes.length})
                      </Text>
                    </View>
                    {virtualTable.investigationBoard.nodes.map((node) => {
                      const meta = INVESTIGATION_NODE_TYPE_META[node.type];
                      const conns = getNodeConnections(virtualTable.investigationBoard!, node.id);
                      return (
                        <View
                          key={node.id}
                          style={{
                            paddingVertical: 6,
                            borderTopWidth: 1,
                            borderTopColor: colors.border,
                            gap: 2,
                          }}
                        >
                          <Text style={{ color: meta.color, fontSize: 11, fontWeight: '800' }}>
                            {meta.label.toUpperCase()}
                          </Text>
                          <Text style={{ color: colors.text, fontSize: 13, fontWeight: '700' }}>
                            {node.title}
                          </Text>
                          {conns.length > 0 && (
                            <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>
                              Vínculos:{' '}
                              {conns
                                .map((c) => `${c.edge.label ? `${c.edge.label} → ` : ''}${c.otherNode.title}`)
                                .join(' • ')}
                            </Text>
                          )}
                        </View>
                      );
                    })}
                  </View>
                )}

              {virtualTable?.activeScene ? (
                <View style={styles.sceneCard}>
                  <View style={styles.sceneHeader}>
                    <Ionicons name="eye" size={20} color="#8B5CF6" />
                    <Text style={[styles.sceneTitle, { flex: 1 }]}>{virtualTable.activeScene.title}</Text>
                    {isMaster && (
                      <TouchableOpacity
                        style={styles.clearSceneBtn}
                        onPress={() => clearTableScene()}
                        accessibilityRole="button"
                        accessibilityLabel="Limpar Cena Ativa"
                        testID="vtt-clear-scene-btn"
                      >
                        <Ionicons name="close-circle-outline" size={14} color="#EF4444" />
                        <Text style={styles.clearSceneBtnText}>Limpar Cena</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                  <Text style={styles.sceneSummary}>{virtualTable.activeScene.summary}</Text>
                  {virtualTable.activeScene.details && (
                    <Text style={styles.sceneDetails}>{virtualTable.activeScene.details}</Text>
                  )}

                  {virtualTable.activeScene.clues && virtualTable.activeScene.clues.length > 0 && (
                    <View style={styles.cluesContainer}>
                      <Text style={styles.cluesTitle}>Pistas da Cena:</Text>
                      {virtualTable.activeScene.clues.map((clue) => (
                        <View key={clue.id} style={styles.clueRow}>
                          <Ionicons
                            name={clue.isFound ? 'checkmark-circle' : 'help-circle-outline'}
                            size={16}
                            color={clue.isFound ? '#10B981' : colors.textMuted}
                          />
                          <Text
                            style={[
                              styles.clueText,
                              !clue.isFound && { color: colors.textMuted, fontStyle: 'italic' },
                            ]}
                          >
                            {isMaster || clue.isFound ? clue.text : 'Pista oculta...'}
                          </Text>
                          {isMaster && !clue.isFound && (
                            <View style={styles.hiddenCombatTag}>
                              <Text style={styles.hiddenCombatTagText}>OCULTA</Text>
                            </View>
                          )}
                          {isMaster && (
                            <TouchableOpacity
                              style={styles.clueToggleBtn}
                              onPress={() => toggleTableSceneClue(clue.id)}
                              testID={`vtt-toggle-clue-${clue.id}`}
                            >
                              <Text style={styles.clueToggleBtnText}>
                                {clue.isFound ? 'Ocultar' : 'Revelar'}
                              </Text>
                            </TouchableOpacity>
                          )}
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              ) : (
                <View style={styles.emptyInitContainer}>
                  <Ionicons name="image-outline" size={32} color={colors.textMuted} />
                  <Text style={styles.emptyInitText}>
                    O Mestre ainda não transmitiu nenhuma cena nesta sessão.
                  </Text>
                </View>
              )}

              {/* Lista de Handouts & Pistas Enviadas */}
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>Handouts & Pistas da Sessão</Text>
                <Text style={styles.sectionBadge}>{visibleHandouts.length} recebidos</Text>
              </View>

              {visibleHandouts.length === 0 ? (
                <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                  Nenhum handout ou pista rápida foi enviado até o momento.
                </Text>
              ) : (
                visibleHandouts.map((h: TableHandout) => (
                  <TouchableOpacity
                    key={h.id}
                    style={styles.handoutCard}
                    activeOpacity={0.9}
                    onPress={() =>
                      openRecordPreview({
                        target: {
                          kind: 'generic',
                          title: h.title,
                          categoryLabel: `Handout (${h.category.toUpperCase()})`,
                          subtitle: h.targetUserName
                            ? `Enviado para ${h.targetUserName}`
                            : 'Enviado para toda a equipe',
                          description: h.content,
                        },
                      })
                    }
                    testID={`vtt-handout-item-${h.id}`}
                  >
                    <View style={styles.handoutHeader}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                        <Ionicons name="document-text-outline" size={16} color="#8B5CF6" />
                        <Text style={styles.handoutTitle}>{h.title}</Text>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <View style={styles.handoutCatBadge}>
                          <Text style={styles.handoutCatBadgeText}>
                            {h.category.toUpperCase()}
                          </Text>
                        </View>
                        {h.targetUserId && (
                          <View style={styles.handoutPrivateBadge}>
                            <Text style={styles.handoutPrivateBadgeText}>
                              🔒 PRIVADO
                            </Text>
                          </View>
                        )}
                      </View>
                    </View>
                    <Text style={styles.handoutContent}>{h.content}</Text>
                    <Text style={styles.handoutMeta}>
                      Por {h.senderName}
                      {h.targetUserName ? ` • Destino: ${h.targetUserName}` : ' • Todos'}
                    </Text>
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>
          )}
        </View>
      )}

      {/* Modal de Configuração de Conexão Supabase */}
      <Modal
        visible={configModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setConfigModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Configurações de Conexão</Text>
              <TouchableOpacity
                onPress={() => setConfigModalVisible(false)}
                accessibilityRole="button"
                accessibilityLabel="Fechar configurações de conexão"
              >
                <Ionicons name="close" size={22} color={colors.text} />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalDesc}>
              A Mesa Virtual pode operar em modo local/demonstração ou conectar-se ao Supabase Realtime para sincronização inter-dispositivos (Android, iOS e Web).
            </Text>

            <Text style={styles.inputLabel}>Supabase Project URL:</Text>
            <TextInput
              style={styles.textInput}
              placeholder="https://xyz.supabase.co"
              placeholderTextColor={colors.textMuted}
              value={supabaseUrlInput}
              onChangeText={setSupabaseUrlInput}
              autoCapitalize="none"
            />

            <Text style={styles.inputLabel}>Supabase Anon Key:</Text>
            <TextInput
              style={styles.textInput}
              placeholder="eyJhbGciOiJIUzI1NiIsIn..."
              placeholderTextColor={colors.textMuted}
              value={supabaseKeyInput}
              onChangeText={setSupabaseKeyInput}
              autoCapitalize="none"
              secureTextEntry
            />

            <View style={styles.modalBtnRow}>
              <TouchableOpacity
                style={[styles.outlineBtn, { flex: 1 }]}
                onPress={() => setConfigModalVisible(false)}
                accessibilityRole="button"
                accessibilityLabel="Cancelar configurações de conexão"
              >
                <Text style={styles.outlineBtnText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryBtn, { flex: 1 }]}
                onPress={handleSaveConfig}
                accessibilityRole="button"
                accessibilityLabel="Salvar configurações de conexão"
              >
                <Text style={styles.primaryBtnText}>Salvar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal de Adicionar Monstro ao Combate */}
      <Modal
        visible={addMonsterModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAddMonsterModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Adicionar Ameaça ao Combate</Text>
              <TouchableOpacity
                onPress={() => setAddMonsterModalVisible(false)}
                accessibilityRole="button"
                accessibilityLabel="Fechar adicionar ameaça"
              >
                <Ionicons name="close" size={22} color={colors.text} />
              </TouchableOpacity>
            </View>

            <Text style={styles.inputLabel}>Nome do Monstro / NPC:</Text>
            <TextInput
              style={styles.textInput}
              placeholder="Ex: Degolificada, Sukurita, Zumbi"
              placeholderTextColor={colors.textMuted}
              value={customMonsterName}
              onChangeText={setCustomMonsterName}
            />

            <View style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>Iniciativa:</Text>
                <TextInput
                  style={styles.textInput}
                  keyboardType="numeric"
                  value={customMonsterInit}
                  onChangeText={setCustomMonsterInit}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>Pontos de Vida (PV):</Text>
                <TextInput
                  style={styles.textInput}
                  keyboardType="numeric"
                  value={customMonsterPV}
                  onChangeText={setCustomMonsterPV}
                />
              </View>
            </View>

            <View style={styles.hiddenToggleRow}>
              <Text style={styles.inputLabel}>Iniciar oculta dos jogadores</Text>
              <Switch
                value={customMonsterHidden}
                onValueChange={setCustomMonsterHidden}
                trackColor={{ false: colors.border, true: '#F59E0B' }}
                thumbColor="#FFF"
                testID="vtt-add-monster-hidden-toggle"
              />
            </View>

            {linkedCampaign && linkedCampaign.monsters?.length > 0 && (
              <View style={styles.campaignQuickShareBox}>
                <Text style={styles.campaignQuickShareTitle}>
                  Importar da Campanha ({linkedCampaign.title}):
                </Text>
                <HorizontalScrollView compact>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    {linkedCampaign.monsters.map((m) => (
                      <TouchableOpacity
                        key={m.id}
                        style={styles.campaignSceneChip}
                        onPress={async () => {
                          await addMonsterToTableInitiative({
                            id: m.id,
                            name: m.name,
                            initiative: parseInt(customMonsterInit, 10) || 10,
                            pvCurrent: m.pvCurrent,
                            pvMax: m.pvMax,
                            isHidden: customMonsterHidden,
                          });
                          setAddMonsterModalVisible(false);
                        }}
                        testID={`vtt-import-campaign-monster-${m.id}`}
                      >
                        <Ionicons name="skull-outline" size={12} color="#EF4444" />
                        <Text style={styles.campaignSceneChipText}>
                          {m.name} (PV {m.pvCurrent}/{m.pvMax})
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </HorizontalScrollView>
              </View>
            )}

            <View style={styles.modalBtnRow}>
              <TouchableOpacity
                style={[styles.outlineBtn, { flex: 1 }]}
                onPress={() => setAddMonsterModalVisible(false)}
                accessibilityRole="button"
                accessibilityLabel="Cancelar adição de ameaça"
              >
                <Text style={styles.outlineBtnText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryBtn, { flex: 1, backgroundColor: '#EF4444' }]}
                onPress={handleAddCustomMonsterToCombat}
                accessibilityRole="button"
                accessibilityLabel="Adicionar ameaça ao combate"
              >
                <Text style={styles.primaryBtnText}>Adicionar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal de Trocar Agente na Sala Conectada (SOL-MEL-004) */}
      <Modal
        visible={switchAgentModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setSwitchAgentModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent} testID="vtt-switch-agent-modal">
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Trocar Agente na Mesa</Text>
              <TouchableOpacity
                onPress={() => setSwitchAgentModalVisible(false)}
                accessibilityRole="button"
                accessibilityLabel="Fechar troca de agente"
                testID="vtt-switch-agent-close"
              >
                <Ionicons name="close" size={22} color={colors.text} />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalDesc}>
              Escolha qual ficha representar na sala atual ou entre em modo Espectador sem sair da mesa.
            </Text>

            <ScrollView style={{ maxHeight: 320 }} contentContainerStyle={{ gap: 8 }}>
              <TouchableOpacity
                style={[
                  styles.switchAgentOption,
                  !tableParticipant?.agent && styles.switchAgentOptionActive,
                ]}
                onPress={async () => {
                  await updateAgentInTable(null);
                  setSwitchAgentModalVisible(false);
                }}
                testID="vtt-switch-agent-none"
              >
                <Ionicons name="eye-outline" size={18} color={!tableParticipant?.agent ? '#FFF' : colors.textSecondary} />
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      styles.switchAgentOptionTitle,
                      !tableParticipant?.agent && { color: '#FFF' },
                    ]}
                  >
                    Sem Ficha (Espectador)
                  </Text>
                  <Text
                    style={[
                      styles.switchAgentOptionSub,
                      !tableParticipant?.agent && { color: 'rgba(255,255,255,0.8)' },
                    ]}
                  >
                    Acompanha a mesa sem ficha de agente vinculada
                  </Text>
                </View>
              </TouchableOpacity>

              {characters.map((char) => {
                const isSelected = tableParticipant?.agent?.id === char.id;
                return (
                  <TouchableOpacity
                    key={char.id}
                    style={[
                      styles.switchAgentOption,
                      isSelected && styles.switchAgentOptionActive,
                    ]}
                    onPress={async () => {
                      await updateAgentInTable(char);
                      setSwitchAgentModalVisible(false);
                    }}
                    testID={`vtt-switch-agent-option-${char.id}`}
                  >
                    <Ionicons
                      name="person"
                      size={18}
                      color={isSelected ? '#FFF' : colors.primary}
                    />
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.switchAgentOptionTitle,
                          isSelected && { color: '#FFF' },
                        ]}
                      >
                        {char.name}
                      </Text>
                      <Text
                        style={[
                          styles.switchAgentOptionSub,
                          isSelected && { color: 'rgba(255,255,255,0.85)' },
                        ]}
                      >
                        {char.classId || 'Agente'} • NEX {char.nex}% • PV {char.pvCurrent}/{char.pvMax}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modal: Menu "Ferramentas do Mestre" (SOL-MEL-006) */}
      <Modal
        visible={masterToolsModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setMasterToolsModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent} testID="vtt-master-tools-modal">
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Ferramentas do Mestre</Text>
              <TouchableOpacity
                onPress={() => setMasterToolsModalVisible(false)}
                accessibilityRole="button"
                accessibilityLabel="Fechar ferramentas do mestre"
                testID="vtt-master-tools-close"
              >
                <Ionicons name="close" size={22} color={colors.text} />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalDesc}>
              Atalhos rápidos para comandar a sessão sem sair da Mesa Virtual.
            </Text>

            <View style={{ gap: 8 }}>
              <TouchableOpacity
                style={styles.masterToolItem}
                onPress={() => {
                  setMasterToolsModalVisible(false);
                  setVttMasterScreenVisible(true);
                }}
                testID="vtt-tool-master-screen"
              >
                <Ionicons name="shield-half-outline" size={20} color="#F59E0B" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.masterToolTitle}>Escudo do Mestre (Offline)</Text>
                  <Text style={styles.masterToolSub}>Tabelas rápidas de regras, condições, manobras e CDs</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.masterToolItem}
                onPress={() => {
                  setMasterToolsModalVisible(false);
                  setVttTensionModalVisible(true);
                }}
                testID="vtt-tool-tension-sound"
              >
                <Ionicons name="timer-outline" size={20} color="#EF4444" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.masterToolTitle}>Timer de Tensão & Mesa de Som</Text>
                  <Text style={styles.masterToolSub}>Contagem regressiva espelhada na mesa e efeitos sonoros</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.masterToolItem}
                onPress={() => {
                  setMasterToolsModalVisible(false);
                  setVttHorrorModalVisible(true);
                }}
                testID="vtt-tool-horror-scene"
              >
                <Ionicons name="footsteps-outline" size={20} color="#A855F7" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.masterToolTitle}>Cena de Horror (SH)</Text>
                  <Text style={styles.masterToolSub}>Perseguição ou Furtividade espelhadas aos jogadores</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.masterToolItem}
                onPress={() => {
                  setMasterToolsModalVisible(false);
                  setVttBoardModalVisible(true);
                }}
                testID="vtt-tool-investigation-board"
              >
                <Ionicons name="git-network-outline" size={20} color="#38BDF8" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.masterToolTitle}>Mural de Investigação</Text>
                  <Text style={styles.masterToolSub}>Pistas conectadas e espelhamento seguro (sem segredos)</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.masterToolItem}
                onPress={() => {
                  setMasterToolsModalVisible(false);
                  setActiveTab('combat');
                  setAddMonsterModalVisible(true);
                }}
                testID="vtt-tool-import-threats"
              >
                <Ionicons name="skull-outline" size={20} color="#EF4444" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.masterToolTitle}>Importar Ameaça ao Combate</Text>
                  <Text style={styles.masterToolSub}>
                    {linkedCampaign
                      ? `Campanha: ${linkedCampaign.title} (${linkedCampaign.monsters?.length || 0} ameaças)`
                      : 'Adicionar criatura rápida ou importar de campanha'}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modais Auxiliares do Mestre acessíveis pela Mesa Virtual */}
      <MasterScreenModal
        visible={vttMasterScreenVisible}
        onClose={() => setVttMasterScreenVisible(false)}
      />

      <TensionAndSoundModal
        visible={vttTensionModalVisible}
        onClose={() => setVttTensionModalVisible(false)}
        isVttConnected={isConnected}
        onMirrorTimerToVtt={async (timer) => {
          await broadcastTableTensionTimer(timer);
        }}
      />

      <HorrorSceneTrackerModal
        visible={vttHorrorModalVisible}
        onClose={() => setVttHorrorModalVisible(false)}
        scene={effectiveHorrorScene}
        campaignAgents={linkedCampaign?.agents || []}
        isVttConnected={isConnected}
        onSaveScene={async (nextScene) => {
          setSessionHorrorScene(nextScene);
          if (linkedCampaign) {
            await upsertCampaign({
              ...linkedCampaign,
              horrorScene: nextScene,
              updatedAt: new Date().toISOString(),
            });
          }
        }}
        onMirrorToVtt={async (sceneToMirror) => {
          await broadcastTableHorrorScene(sceneToMirror);
        }}
      />

      <InvestigationBoardModal
        visible={vttBoardModalVisible}
        onClose={() => setVttBoardModalVisible(false)}
        board={effectiveInvestigationBoard}
        campaignScenes={linkedCampaign?.stories || []}
        isVttConnected={isConnected}
        onSaveBoard={async (nextBoard) => {
          setSessionBoard(nextBoard);
          if (linkedCampaign) {
            await upsertCampaign({
              ...linkedCampaign,
              investigationBoard: nextBoard,
              updatedAt: new Date().toISOString(),
            });
          }
        }}
        onMirrorToVtt={async (boardForPlayers) => {
          await broadcastTableInvestigationBoard(boardForPlayers);
        }}
      />

      {/* Modal de Exportação do Histórico de Sessão */}
      <TableExportModal
        visible={exportModalVisible}
        onClose={() => setExportModalVisible(false)}
        virtualTable={virtualTable}
        tableRecentRolls={tableRecentRolls}
        campaignTitle={linkedCampaign?.title ?? (activeCampaign ? activeCampaign.title : undefined)}
      />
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
    header: {
      backgroundColor: visualStyle.surfaces.headerBg,
      paddingHorizontal: 16,
      paddingTop: 12,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      ...(Platform.OS === 'web' && visualStyle.surfaces.webBackdropBlur
        ? ({ backdropFilter: visualStyle.surfaces.webBackdropBlur } as any)
        : {}),
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    headerTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.text,
      fontFamily: visualStyle.fonts.display,
    },
    headerSubtitle: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 2,
    },
    iconBtn: {
      width: 34,
      height: 34,
      borderRadius: 8,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    leaveBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 8,
      backgroundColor: 'rgba(239, 68, 68, 0.12)',
      borderWidth: 1,
      borderColor: '#EF4444',
    },
    leaveBtnText: {
      color: '#EF4444',
      fontSize: 12,
      fontWeight: '700',
    },
    connectingBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 8,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 6,
      backgroundColor: 'rgba(59, 130, 246, 0.15)',
    },
    connectingText: {
      color: '#3B82F6',
      fontSize: 11,
      fontWeight: '600',
    },
    errorBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 8,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 6,
      backgroundColor: 'rgba(239, 68, 68, 0.15)',
    },
    errorText: {
      color: '#EF4444',
      fontSize: 11,
      fontWeight: '600',
    },
    content: {
      padding: 16,
      gap: 16,
    },
    card: {
      backgroundColor: visualStyle.surfaces.cardBg,
      borderRadius: visualStyle.radii.card,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      ...glassCardExtras,
    },
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginBottom: 6,
    },
    cardTitle: {
      fontSize: 15,
      fontWeight: '800',
      color: colors.text,
      fontFamily: visualStyle.fonts.display,
    },
    cardDesc: {
      fontSize: 12,
      color: colors.textSecondary,
      marginBottom: 14,
      lineHeight: 18,
    },
    inputLabel: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.textSecondary,
      marginBottom: 6,
    },
    textInput: {
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: visualStyle.radii.input,
      paddingHorizontal: 12,
      paddingVertical: 8,
      color: colors.text,
      fontSize: 14,
      marginBottom: 12,
    },
    charSelectPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 8,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    charSelectPillActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    charSelectName: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.text,
    },
    charSelectSub: {
      fontSize: 11,
      color: colors.textMuted,
    },
    primaryBtn: {
      backgroundColor: colors.primary,
      borderRadius: visualStyle.radii.button,
      paddingVertical: 10,
      paddingHorizontal: 16,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    primaryBtnText: {
      color: visualStyle.surfaces.onPrimary,
      fontWeight: '800',
      fontSize: 13,
    },
    outlineBtn: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: visualStyle.radii.button,
      paddingVertical: 10,
      paddingHorizontal: 16,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    outlineBtnText: {
      color: colors.text,
      fontWeight: '700',
      fontSize: 13,
    },
    tabBarContainer: {
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    tabBar: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 8,
      gap: 6,
    },
    tabItem: {
      paddingVertical: 10,
      paddingHorizontal: 12,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
      borderBottomWidth: 2,
      borderBottomColor: 'transparent',
    },
    tabItemActive: {
      borderBottomColor: colors.primary,
    },
    tabItemText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.textMuted,
    },
    tabItemTextActive: {
      color: colors.text,
    },
    sectionHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    sectionTitle: {
      fontSize: 14,
      fontWeight: '800',
      color: colors.text,
    },
    sectionBadge: {
      fontSize: 11,
      fontWeight: '700',
      color: '#10B981',
      backgroundColor: 'rgba(16, 185, 129, 0.12)',
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 10,
    },
    agentCard: {
      backgroundColor: colors.surface,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 12,
    },
    agentCardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    avatarCircle: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: colors.surfaceElevated,
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
    },
    onlineDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      position: 'absolute',
      bottom: 0,
      right: 0,
      borderWidth: 1.5,
      borderColor: colors.surface,
    },
    agentName: {
      fontSize: 14,
      fontWeight: '800',
      color: colors.text,
    },
    agentPlayerSub: {
      fontSize: 11,
      color: colors.textSecondary,
      marginTop: 1,
    },
    defenseBadge: {
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 6,
      paddingHorizontal: 8,
      paddingVertical: 4,
      alignItems: 'center',
    },
    defenseLabel: {
      fontSize: 9,
      fontWeight: '800',
      color: colors.textMuted,
    },
    defenseValue: {
      fontSize: 14,
      fontWeight: '800',
      color: colors.primary,
    },
    barsContainer: {
      marginTop: 10,
      gap: 6,
    },
    barRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    barLabel: {
      fontSize: 11,
      fontWeight: '800',
      width: 30,
    },
    barTrack: {
      flex: 1,
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.surfaceElevated,
      overflow: 'hidden',
    },
    barFill: {
      height: '100%',
      borderRadius: 4,
    },
    barNum: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.textSecondary,
      width: 50,
      textAlign: 'right',
    },
    conditionsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
      marginTop: 8,
    },
    conditionTag: {
      backgroundColor: 'rgba(239, 68, 68, 0.12)',
      borderWidth: 1,
      borderColor: '#EF4444',
      borderRadius: 4,
      paddingHorizontal: 6,
      paddingVertical: 2,
    },
    conditionText: {
      fontSize: 10,
      fontWeight: '700',
      color: '#EF4444',
    },
    combatActionCard: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
      gap: 12,
    },
    combatHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    combatTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.text,
    },
    combatSubtitle: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 2,
    },
    rollInitBtn: {
      backgroundColor: colors.primary,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 8,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    rollInitBtnText: {
      color: '#FFF',
      fontSize: 12,
      fontWeight: '800',
    },
    masterCombatControls: {
      flexDirection: 'row',
      gap: 8,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingTop: 10,
    },
    turnBtn: {
      flex: 1,
      backgroundColor: '#10B981',
      paddingVertical: 8,
      borderRadius: 6,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
    },
    turnBtnText: {
      color: '#FFF',
      fontWeight: '800',
      fontSize: 12,
    },
    emptyInitContainer: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 32,
      gap: 10,
    },
    emptyInitText: {
      color: colors.textMuted,
      fontSize: 13,
      textAlign: 'center',
      maxWidth: 260,
      lineHeight: 18,
    },
    initCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 10,
      gap: 10,
    },
    initCardActive: {
      borderColor: '#10B981',
      borderWidth: 2,
      backgroundColor: 'rgba(16, 185, 129, 0.05)',
    },
    initCardMonster: {
      borderColor: 'rgba(239, 68, 68, 0.4)',
    },
    initOrderBadge: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: colors.surfaceElevated,
      alignItems: 'center',
      justifyContent: 'center',
    },
    initOrderNum: {
      fontSize: 11,
      fontWeight: '800',
      color: colors.textSecondary,
    },
    initName: {
      fontSize: 13,
      fontWeight: '800',
      color: colors.text,
    },
    activeTurnTag: {
      backgroundColor: '#10B981',
      borderRadius: 4,
      paddingHorizontal: 6,
      paddingVertical: 1,
    },
    activeTurnText: {
      color: '#FFF',
      fontSize: 9,
      fontWeight: '800',
    },
    initPVSub: {
      fontSize: 11,
      color: colors.textSecondary,
      marginTop: 2,
    },
    initScoreBadge: {
      alignItems: 'center',
      backgroundColor: colors.surfaceElevated,
      borderRadius: 6,
      paddingHorizontal: 8,
      paddingVertical: 4,
    },
    initScoreLabel: {
      fontSize: 8,
      fontWeight: '800',
      color: colors.textMuted,
    },
    initScoreVal: {
      fontSize: 15,
      fontWeight: '800',
      color: colors.text,
    },
    rollCard: {
      backgroundColor: colors.surface,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 12,
      gap: 4,
    },
    rollCardCrit: {
      borderColor: '#F59E0B',
      backgroundColor: 'rgba(245, 158, 11, 0.06)',
    },
    rollCardFumble: {
      borderColor: '#EF4444',
      backgroundColor: 'rgba(239, 68, 68, 0.06)',
    },
    rollCardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    rollSender: {
      fontSize: 13,
      fontWeight: '800',
      color: colors.text,
    },
    rollTime: {
      fontSize: 10,
      color: colors.textMuted,
    },
    rollLabel: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    rollBodyRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 4,
    },
    rollFormula: {
      fontSize: 11,
      color: colors.textMuted,
    },
    rollDiceList: {
      fontSize: 11,
      color: colors.textSecondary,
      marginTop: 2,
    },
    rollTotalBox: {
      alignItems: 'center',
      justifyContent: 'center',
      minWidth: 48,
    },
    rollTotalNum: {
      fontSize: 22,
      fontWeight: '900',
      color: colors.text,
    },
    critBadge: {
      fontSize: 9,
      fontWeight: '900',
      color: '#F59E0B',
    },
    fumbleBadge: {
      fontSize: 9,
      fontWeight: '900',
      color: '#EF4444',
    },
    quickRollBar: {
      position: 'absolute',
      left: 0,
      right: 0,
      backgroundColor: colors.surface,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      padding: 8,
      gap: 6,
    },
    quickDiceRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: 4,
    },
    quickDieBtn: {
      flex: 1,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 6,
      paddingVertical: 5,
      alignItems: 'center',
    },
    quickDieText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    customFormulaRow: {
      flexDirection: 'row',
      gap: 6,
    },
    customFormulaInput: {
      flex: 1,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 6,
      paddingHorizontal: 10,
      paddingVertical: 4,
      fontSize: 12,
      color: colors.text,
    },
    sendRollBtn: {
      backgroundColor: colors.primary,
      borderRadius: 6,
      paddingHorizontal: 12,
      paddingVertical: 6,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    sendRollText: {
      color: '#FFF',
      fontWeight: '800',
      fontSize: 12,
    },
    sceneCard: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      gap: 10,
    },
    sceneHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    sceneTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.text,
    },
    sceneSummary: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.textSecondary,
      lineHeight: 18,
    },
    sceneDetails: {
      fontSize: 13,
      color: colors.textMuted,
      lineHeight: 20,
    },
    cluesContainer: {
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingTop: 10,
      gap: 8,
    },
    cluesTitle: {
      fontSize: 12,
      fontWeight: '800',
      color: colors.textSecondary,
    },
    clueRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    clueText: {
      fontSize: 12,
      color: colors.text,
      flex: 1,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.75)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: 16,
    },
    modalContent: {
      width: '100%',
      maxWidth: 440,
      backgroundColor: colors.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 18,
    },
    modalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 10,
    },
    modalTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.text,
    },
    modalDesc: {
      fontSize: 12,
      color: colors.textSecondary,
      marginBottom: 14,
      lineHeight: 18,
    },
    modalBtnRow: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 10,
    },
    copyCodeBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 6,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    copyCodeText: {
      fontSize: 10,
      fontWeight: '700',
      color: colors.primary,
    },
    securityHeaderBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: '#EF4444',
      backgroundColor: 'rgba(239,68,68,0.12)',
    },
    securityHeaderBadgeText: {
      fontSize: 10,
      fontWeight: '800',
    },
    masterSecurityCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
      backgroundColor: colors.surface,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 12,
      flexWrap: 'wrap',
    },
    masterSecurityTitle: {
      fontSize: 13,
      fontWeight: '800',
      color: colors.text,
    },
    masterSecuritySub: {
      fontSize: 11,
      color: colors.textSecondary,
      marginTop: 2,
    },
    securityLockBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: '#374151',
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: 8,
    },
    securityLockBtnActive: {
      backgroundColor: '#DC2626',
    },
    securityLockBtnText: {
      fontSize: 11,
      fontWeight: '800',
      color: '#FFF',
    },
    kickIconBtn: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: 'rgba(239,68,68,0.12)',
      borderWidth: 1,
      borderColor: 'rgba(239,68,68,0.4)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    rollsFilterBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 16,
      paddingTop: 10,
      paddingBottom: 4,
    },
    rollsFilterChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 16,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    rollsFilterChipActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    rollsFilterText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    rollsFilterTextActive: {
      color: '#FFF',
    },
    rollCardSecretVisible: {
      borderColor: '#A855F7',
      backgroundColor: 'rgba(168, 85, 247, 0.06)',
    },
    rollCardSecretRedacted: {
      borderColor: '#A855F7',
      borderStyle: 'dashed',
      backgroundColor: 'rgba(168, 85, 247, 0.04)',
    },
    redactedRollText: {
      fontSize: 12,
      color: '#A855F7',
      fontStyle: 'italic',
      marginTop: 4,
    },
    secretBadge: {
      backgroundColor: 'rgba(168, 85, 247, 0.16)',
      borderWidth: 1,
      borderColor: '#A855F7',
      borderRadius: 4,
      paddingHorizontal: 5,
      paddingVertical: 1,
    },
    secretBadgeText: {
      fontSize: 9,
      fontWeight: '900',
      color: '#A855F7',
    },
    secretModeBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 5,
      paddingHorizontal: 10,
      borderRadius: 6,
      backgroundColor: 'rgba(168, 85, 247, 0.12)',
      borderWidth: 1,
      borderColor: '#A855F7',
    },
    secretModeBarActive: {
      backgroundColor: '#7C3AED',
      borderColor: '#7C3AED',
    },
    secretModeText: {
      fontSize: 11,
      fontWeight: '800',
      color: '#A855F7',
    },
    handoutCategoryRow: {
      flexDirection: 'row',
      gap: 6,
      marginBottom: 10,
    },
    handoutCategoryPill: {
      flex: 1,
      alignItems: 'center',
      paddingVertical: 6,
      borderRadius: 8,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    handoutCategoryPillActive: {
      backgroundColor: '#8B5CF6',
      borderColor: '#8B5CF6',
    },
    handoutCategoryText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    handoutCategoryTextActive: {
      color: '#FFF',
      fontWeight: '800',
    },
    handoutTargetPill: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 14,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    handoutTargetPillActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    handoutTargetText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    campaignQuickShareBox: {
      marginTop: 12,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      gap: 6,
    },
    campaignQuickShareTitle: {
      fontSize: 11,
      fontWeight: '800',
      color: colors.textSecondary,
    },
    campaignSceneChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 8,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    campaignSceneChipText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.text,
    },
    handoutCard: {
      backgroundColor: colors.surface,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      borderLeftWidth: 3,
      borderLeftColor: '#8B5CF6',
      padding: 12,
      gap: 6,
    },
    handoutHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    handoutTitle: {
      fontSize: 14,
      fontWeight: '800',
      color: colors.text,
      flexShrink: 1,
    },
    handoutCatBadge: {
      backgroundColor: 'rgba(139, 92, 246, 0.14)',
      borderRadius: 4,
      paddingHorizontal: 6,
      paddingVertical: 2,
    },
    handoutCatBadgeText: {
      fontSize: 9,
      fontWeight: '800',
      color: '#8B5CF6',
    },
    handoutPrivateBadge: {
      backgroundColor: 'rgba(245, 158, 11, 0.15)',
      borderRadius: 4,
      paddingHorizontal: 6,
      paddingVertical: 2,
    },
    handoutPrivateBadgeText: {
      fontSize: 9,
      fontWeight: '800',
      color: '#F59E0B',
    },
    handoutContent: {
      fontSize: 13,
      color: colors.text,
      lineHeight: 19,
    },
    handoutMeta: {
      fontSize: 10,
      color: colors.textMuted,
    },
    fallbackNoticeBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 8,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 6,
      backgroundColor: 'rgba(245, 158, 11, 0.14)',
      borderWidth: 1,
      borderColor: 'rgba(245, 158, 11, 0.45)',
    },
    fallbackNoticeText: {
      flex: 1,
      color: '#F59E0B',
      fontSize: 11,
      fontWeight: '600',
    },
    switchAgentBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.primary,
    },
    switchAgentBtnText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.primary,
    },
    switchAgentOption: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      padding: 12,
      borderRadius: 10,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    switchAgentOptionActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    switchAgentOptionTitle: {
      fontSize: 13,
      fontWeight: '800',
      color: colors.text,
    },
    switchAgentOptionSub: {
      fontSize: 11,
      color: colors.textSecondary,
      marginTop: 2,
    },
    initCardHidden: {
      borderStyle: 'dashed',
      borderColor: '#F59E0B',
      opacity: 0.92,
    },
    hiddenCombatTag: {
      backgroundColor: 'rgba(245, 158, 11, 0.18)',
      borderWidth: 1,
      borderColor: '#F59E0B',
      borderRadius: 4,
      paddingHorizontal: 5,
      paddingVertical: 1,
    },
    hiddenCombatTagText: {
      fontSize: 9,
      fontWeight: '800',
      color: '#F59E0B',
    },
    combatMasterRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 5,
      marginTop: 6,
    },
    combatMiniBtn: {
      paddingHorizontal: 7,
      paddingVertical: 4,
      borderRadius: 6,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    combatMiniBtnDmg: {
      borderColor: 'rgba(239, 68, 68, 0.5)',
      backgroundColor: 'rgba(239, 68, 68, 0.12)',
    },
    combatMiniBtnHeal: {
      borderColor: 'rgba(16, 185, 129, 0.5)',
      backgroundColor: 'rgba(16, 185, 129, 0.12)',
    },
    combatMiniBtnDanger: {
      borderColor: 'rgba(239, 68, 68, 0.5)',
      backgroundColor: 'rgba(239, 68, 68, 0.12)',
    },
    combatMiniBtnText: {
      fontSize: 11,
      fontWeight: '800',
      color: colors.text,
    },
    clearSceneBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 6,
      backgroundColor: 'rgba(239, 68, 68, 0.12)',
      borderWidth: 1,
      borderColor: 'rgba(239, 68, 68, 0.4)',
    },
    clearSceneBtnText: {
      fontSize: 11,
      fontWeight: '700',
      color: '#EF4444',
    },
    clueToggleBtn: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    clueToggleBtnText: {
      fontSize: 10,
      fontWeight: '700',
      color: colors.primary,
    },
    hiddenToggleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 8,
    },
    masterToolItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      padding: 12,
      borderRadius: 10,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    masterToolTitle: {
      fontSize: 13,
      fontWeight: '800',
      color: colors.text,
    },
    masterToolSub: {
      fontSize: 11,
      color: colors.textSecondary,
      marginTop: 2,
    },
  });
};

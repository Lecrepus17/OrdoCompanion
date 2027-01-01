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
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  CampaignStoryScene,
  InvestigationBoardState,
  InvestigationNode,
  InvestigationNodeType,
} from '../types/compendium';
import { ThemeColors, useTheme, useThemedStyles } from '../theme';
import { showAlert } from '../utils/alert';
import {
  addBoardEdge,
  addBoardNode,
  createEmptyInvestigationBoard,
  filterBoardForPlayers,
  getNodeConnections,
  importSceneCluesToBoard,
  INVESTIGATION_NODE_TYPE_META,
  INVESTIGATION_STATUS_META,
  moveBoardNode,
  removeBoardEdge,
  removeBoardNode,
  updateBoardNode,
} from '../utils/investigationBoard';
import { useWebEscapeClose } from '../utils/webKeyboardShortcuts';

export interface InvestigationBoardModalProps {
  visible: boolean;
  onClose: () => void;
  board?: InvestigationBoardState;
  campaignScenes?: CampaignStoryScene[];
  onSaveBoard: (nextBoard: InvestigationBoardState) => Promise<void> | void;
  onMirrorToVtt?: (boardForPlayers: InvestigationBoardState) => Promise<void> | void;
  isVttConnected?: boolean;
}

const BOARD_CANVAS_HEIGHT = 400;

export const InvestigationBoardModal: React.FC<InvestigationBoardModalProps> = ({
  visible,
  onClose,
  board,
  campaignScenes = [],
  onSaveBoard,
  onMirrorToVtt,
  isVttConnected = false,
}) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const styles = useThemedStyles(createStyles);

  const isWideViewport = width >= 768;
  const currentBoard = board || createEmptyInvestigationBoard();

  const [viewMode, setViewMode] = useState<'canvas' | 'list'>(isWideViewport ? 'canvas' : 'list');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [nodeFormOpen, setNodeFormOpen] = useState(false);
  const [newNodeType, setNewNodeType] = useState<InvestigationNodeType>('clue');
  const [newNodeTitle, setNewNodeTitle] = useState('');
  const [newNodeNotes, setNewNodeNotes] = useState('');
  const [newNodeHidden, setNewNodeHidden] = useState(false);

  const [connectModeFromId, setConnectModeFromId] = useState<string | null>(null);
  const [edgeLabelInput, setEdgeLabelInput] = useState('');
  const [canvasWidth, setCanvasWidth] = useState(640);

  useEffect(() => {
    if (!isWideViewport && viewMode === 'canvas') {
      setViewMode('list');
    }
  }, [isWideViewport, viewMode]);

  useWebEscapeClose(visible, onClose);

  useEffect(() => {
    if (Platform.OS === 'web' || typeof document !== 'undefined' || !visible) return;
    const onBackPress = () => {
      onClose();
      return true;
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => sub.remove();
  }, [visible, onClose]);

  const selectedNode = useMemo(
    () => currentBoard.nodes.find((n) => n.id === selectedNodeId) || null,
    [currentBoard.nodes, selectedNodeId]
  );

  if (!visible) return null;

  const effectiveViewMode = isWideViewport ? viewMode : 'list';

  const handleCreateNode = async () => {
    if (!newNodeTitle.trim()) {
      showAlert('Atenção', 'Informe o título do cartão de investigação.');
      return;
    }
    const res = addBoardNode(currentBoard, {
      type: newNodeType,
      title: newNodeTitle,
      notes: newNodeNotes,
      isHiddenFromPlayers: newNodeHidden,
    });
    await onSaveBoard(res.board);
    setSelectedNodeId(res.node.id);
    setNewNodeTitle('');
    setNewNodeNotes('');
    setNewNodeHidden(false);
    setNodeFormOpen(false);
  };

  const handleImportClues = async () => {
    const res = importSceneCluesToBoard(currentBoard, campaignScenes);
    if (res.importedCount === 0) {
      showAlert('Mural de Pistas', 'Nenhuma pista nova encontrada nas cenas da campanha.');
      return;
    }
    await onSaveBoard(res.board);
    showAlert('Pistas Importadas', `${res.importedCount} pista(s) adicionada(s) ao mural.`);
  };

  const handleConnectTarget = async (targetId: string) => {
    if (!connectModeFromId) return;
    const res = addBoardEdge(currentBoard, {
      fromNodeId: connectModeFromId,
      toNodeId: targetId,
      label: edgeLabelInput.trim() || undefined,
    });
    if (!res.added) {
      showAlert('Conexão', res.reason || 'Não foi possível criar vínculo.');
      return;
    }
    await onSaveBoard(res.board);
    setConnectModeFromId(null);
    setEdgeLabelInput('');
  };

  const handleMirrorVtt = async () => {
    if (!onMirrorToVtt) return;
    const filtered = filterBoardForPlayers(currentBoard);
    await onMirrorToVtt(filtered);
    showAlert(
      'Mural Espelhado no VTT',
      `Enviado aos jogadores com ${filtered.nodes.length} cartão(ões) visível(is) e ${filtered.edges.length} vínculo(s).`
    );
  };

  const renderNodeCardDetails = (node: InvestigationNode) => {
    const meta = INVESTIGATION_NODE_TYPE_META[node.type];
    const connections = getNodeConnections(currentBoard, node.id);

    return (
      <View
        key={node.id}
        style={[
          styles.nodeListCard,
          selectedNodeId === node.id && { borderColor: meta.color, borderWidth: 1.5 },
        ]}
        testID={`inv-list-node-${node.id}`}
      >
        <View style={styles.nodeCardHeader}>
          <View style={[styles.typeBadge, { borderColor: meta.color, backgroundColor: `${meta.color}20` }]}>
            <Ionicons name={meta.icon as any} size={12} color={meta.color} />
            <Text style={[styles.typeBadgeText, { color: meta.color }]}>{meta.label}</Text>
          </View>

          <View style={styles.nodeHeaderActions}>
            <TouchableOpacity
              onPress={() =>
                onSaveBoard(
                  updateBoardNode(currentBoard, node.id, {
                    isHiddenFromPlayers: !node.isHiddenFromPlayers,
                  })
                )
              }
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              accessibilityLabel={
                node.isHiddenFromPlayers ? 'Revelar cartão aos jogadores' : 'Ocultar cartão dos jogadores'
              }
              testID={`inv-toggle-hidden-${node.id}`}
            >
              <Ionicons
                name={node.isHiddenFromPlayers ? 'eye-off' : 'eye'}
                size={16}
                color={node.isHiddenFromPlayers ? '#F59E0B' : colors.textMuted}
              />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                setConnectModeFromId(node.id);
                setSelectedNodeId(node.id);
              }}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              testID={`inv-connect-start-${node.id}`}
            >
              <Ionicons name="git-network-outline" size={16} color={colors.primary} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                if (selectedNodeId === node.id) setSelectedNodeId(null);
                if (connectModeFromId === node.id) setConnectModeFromId(null);
                void onSaveBoard(removeBoardNode(currentBoard, node.id));
              }}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              testID={`inv-remove-node-${node.id}`}
            >
              <Ionicons name="trash-outline" size={16} color="#EF4444" />
            </TouchableOpacity>
          </View>
        </View>

        <Text style={styles.nodeTitle}>
          {node.title}
          {node.isHiddenFromPlayers ? ' (Secreto)' : ''}
        </Text>
        {node.notes ? <Text style={styles.nodeNotes}>{node.notes}</Text> : null}

        {/* Status Rápido */}
        <View style={styles.statusRow}>
          {(['open', 'confirmed', 'debunked'] as const).map((st) => {
            const stMeta = INVESTIGATION_STATUS_META[st];
            const active = (node.status || 'open') === st;
            return (
              <TouchableOpacity
                key={st}
                style={[
                  styles.statusChip,
                  active && { borderColor: stMeta.color, backgroundColor: `${stMeta.color}22` },
                ]}
                onPress={() => onSaveBoard(updateBoardNode(currentBoard, node.id, { status: st }))}
              >
                <Text
                  style={[
                    styles.statusChipText,
                    active && { color: stMeta.color },
                  ]}
                >
                  {stMeta.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Vínculos Conectados */}
        {connections.length > 0 && (
          <View style={styles.edgesWrap}>
            {connections.map(({ edge, otherNode }) => (
              <View key={edge.id} style={styles.edgePill}>
                <Ionicons name="link" size={12} color={colors.primary} />
                <Text style={styles.edgePillText} numberOfLines={1}>
                  {edge.label ? `${edge.label}: ` : ''}
                  {otherNode.title}
                </Text>
                <TouchableOpacity
                  onPress={() => onSaveBoard(removeBoardEdge(currentBoard, edge.id))}
                >
                  <Ionicons name="close-circle" size={14} color={colors.textMuted} />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}
      </View>
    );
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
        <View style={styles.container} testID="investigation-board-modal">
          <View style={styles.header}>
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="git-network-outline" size={20} color="#F59E0B" />
              <View style={{ flex: 1 }}>
                <Text style={styles.headerTitle} numberOfLines={1}>
                  Mural Visual de Investigação
                </Text>
                <Text style={styles.headerSub} numberOfLines={1}>
                  {currentBoard.nodes.length} nós • {currentBoard.edges.length} vínculos (
                  {effectiveViewMode === 'canvas' ? 'Quadro Visual' : 'Lista Conectada'})
                </Text>
              </View>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              testID="investigation-board-close-btn"
              accessibilityRole="button"
              accessibilityLabel="Fechar mural de investigação"
            >
              <Ionicons name="close" size={22} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            {/* Barra de Ferramentas */}
            <View style={styles.toolbar}>
              <TouchableOpacity
                style={[styles.toolBtn, { backgroundColor: colors.primary, borderColor: colors.primary }]}
                onPress={() => setNodeFormOpen((v) => !v)}
                testID="inv-open-new-node-btn"
              >
                <Ionicons name={nodeFormOpen ? 'close' : 'add'} size={15} color="#FFF" />
                <Text style={[styles.toolBtnText, { color: '#FFF' }]}>
                  {nodeFormOpen ? 'Cancelar' : 'Novo Cartão'}
                </Text>
              </TouchableOpacity>

              {campaignScenes.length > 0 && (
                <TouchableOpacity
                  style={styles.toolBtn}
                  onPress={handleImportClues}
                  testID="inv-import-clues-btn"
                >
                  <Ionicons name="download-outline" size={14} color={colors.text} />
                  <Text style={styles.toolBtnText}>Importar Pistas</Text>
                </TouchableOpacity>
              )}

              {isWideViewport && (
                <TouchableOpacity
                  style={styles.toolBtn}
                  onPress={() => setViewMode((m) => (m === 'canvas' ? 'list' : 'canvas'))}
                  testID="inv-toggle-view-mode-btn"
                >
                  <Ionicons
                    name={effectiveViewMode === 'canvas' ? 'list' : 'grid-outline'}
                    size={14}
                    color={colors.primary}
                  />
                  <Text style={styles.toolBtnText}>
                    {effectiveViewMode === 'canvas' ? 'Ver Lista' : 'Ver Quadro'}
                  </Text>
                </TouchableOpacity>
              )}

              {isVttConnected && onMirrorToVtt && (
                <TouchableOpacity
                  style={[styles.toolBtn, { backgroundColor: '#10B981', borderColor: '#10B981' }]}
                  onPress={handleMirrorVtt}
                  testID="inv-mirror-vtt-btn"
                >
                  <Ionicons name="radio" size={14} color="#FFF" />
                  <Text style={[styles.toolBtnText, { color: '#FFF' }]}>Espelhar VTT</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Modo Conectar Vínculo */}
            {connectModeFromId && (
              <View style={styles.connectBanner} testID="inv-connect-banner">
                <Text style={styles.connectBannerText}>
                  Conectando a partir de:{' '}
                  {currentBoard.nodes.find((n) => n.id === connectModeFromId)?.title || 'Nó'}
                </Text>
                <TextInput
                  style={[styles.input, { marginVertical: 6 }]}
                  placeholder="Rótulo do vínculo (opcional, ex: Visto em, Cúmplice)"
                  placeholderTextColor={colors.textMuted}
                  value={edgeLabelInput}
                  onChangeText={setEdgeLabelInput}
                />
                <View style={styles.pillsRow}>
                  {currentBoard.nodes
                    .filter((n) => n.id !== connectModeFromId)
                    .map((target) => (
                      <TouchableOpacity
                        key={target.id}
                        style={styles.connectTargetChip}
                        onPress={() => handleConnectTarget(target.id)}
                      >
                        <Text style={styles.connectTargetText}>➔ {target.title}</Text>
                      </TouchableOpacity>
                    ))}
                  <TouchableOpacity
                    style={[styles.connectTargetChip, { borderColor: '#EF4444' }]}
                    onPress={() => {
                      setConnectModeFromId(null);
                      setEdgeLabelInput('');
                    }}
                  >
                    <Text style={[styles.connectTargetText, { color: '#EF4444' }]}>Cancelar</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* Formulário Novo Nó */}
            {nodeFormOpen && (
              <View style={styles.formCard} testID="inv-new-node-form">
                <Text style={styles.fieldLabel}>Tipo de Elemento</Text>
                <View style={styles.pillsRow}>
                  {(Object.keys(INVESTIGATION_NODE_TYPE_META) as InvestigationNodeType[]).map((t) => {
                    const m = INVESTIGATION_NODE_TYPE_META[t];
                    const active = newNodeType === t;
                    return (
                      <TouchableOpacity
                        key={t}
                        style={[
                          styles.pill,
                          active && { borderColor: m.color, backgroundColor: `${m.color}22` },
                        ]}
                        onPress={() => setNewNodeType(t)}
                      >
                        <Text style={[styles.pillText, active && { color: m.color }]}>
                          {m.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text style={[styles.fieldLabel, { marginTop: 8 }]}>Título</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ex: Diário Rasgado, Sr. Veríssimo, Mansão..."
                  placeholderTextColor={colors.textMuted}
                  value={newNodeTitle}
                  onChangeText={setNewNodeTitle}
                  testID="inv-node-title-input"
                />

                <Text style={[styles.fieldLabel, { marginTop: 8 }]}>Anotações</Text>
                <TextInput
                  style={[styles.input, { minHeight: 60 }]}
                  multiline
                  placeholder="Detalhes, suspeitas ou referência..."
                  placeholderTextColor={colors.textMuted}
                  value={newNodeNotes}
                  onChangeText={setNewNodeNotes}
                />

                <View style={styles.switchRow}>
                  <Text style={styles.switchLabel}>Ocultar dos jogadores ao espelhar no VTT</Text>
                  <Switch
                    value={newNodeHidden}
                    onValueChange={setNewNodeHidden}
                    trackColor={{ false: colors.border, true: '#F59E0B' }}
                  />
                </View>

                <TouchableOpacity
                  style={styles.saveNodeBtn}
                  onPress={handleCreateNode}
                  testID="inv-save-node-btn"
                >
                  <Ionicons name="checkmark" size={16} color="#FFF" />
                  <Text style={styles.saveNodeBtnText}>Adicionar ao Mural</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Conteúdo Adaptativo: Quadro Visual (Tablet/PC >=768px) ou Lista Conectada (360px+) */}
            {currentBoard.nodes.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="git-network-outline" size={32} color={colors.textMuted} />
                <Text style={styles.emptyText}>
                  Nenhum cartão no mural ainda. Crie pistas, suspeitos e locais para mapear os vínculos da investigação.
                </Text>
              </View>
            ) : effectiveViewMode === 'canvas' ? (
              <View style={{ gap: 10 }} testID="inv-visual-canvas-view">
                <View
                  style={styles.canvasArea}
                  onLayout={(e) => {
                    const w = e?.nativeEvent?.layout?.width;
                    if (w && w > 100) setCanvasWidth(w);
                  }}
                >
                  {/* Linhas de Vínculo puras em React Native */}
                  {currentBoard.edges.map((edge) => {
                    const from = currentBoard.nodes.find((n) => n.id === edge.fromNodeId);
                    const to = currentBoard.nodes.find((n) => n.id === edge.toNodeId);
                    if (!from || !to) return null;
                    const x1 = (from.x / 100) * canvasWidth;
                    const y1 = (from.y / 100) * BOARD_CANVAS_HEIGHT;
                    const x2 = (to.x / 100) * canvasWidth;
                    const y2 = (to.y / 100) * BOARD_CANVAS_HEIGHT;
                    const dx = x2 - x1;
                    const dy = y2 - y1;
                    const len = Math.sqrt(dx * dx + dy * dy);
                    const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
                    const midX = (x1 + x2) / 2;
                    const midY = (y1 + y2) / 2;

                    return (
                      <React.Fragment key={edge.id}>
                        <View
                          pointerEvents="none"
                          style={[
                            styles.edgeLine,
                            {
                              left: midX - len / 2,
                              top: midY,
                              width: len,
                              transform: [{ rotate: `${angle}deg` }],
                            },
                          ]}
                        />
                        {edge.label ? (
                          <View
                            pointerEvents="none"
                            style={[
                              styles.edgeLabelFloat,
                              { left: Math.max(4, midX - 42), top: Math.max(4, midY - 11) },
                            ]}
                          >
                            <Text style={styles.edgeLabelFloatText} numberOfLines={1}>
                              {edge.label}
                            </Text>
                          </View>
                        ) : null}
                      </React.Fragment>
                    );
                  })}

                  {/* Nós Posicionados */}
                  {currentBoard.nodes.map((node) => {
                    const meta = INVESTIGATION_NODE_TYPE_META[node.type];
                    const selected = selectedNodeId === node.id;
                    return (
                      <TouchableOpacity
                        key={node.id}
                        style={[
                          styles.canvasNode,
                          {
                            left: `${Math.min(82, Math.max(2, node.x - 10))}%`,
                            top: `${Math.min(82, Math.max(2, node.y - 8))}%`,
                            borderColor: selected ? meta.color : colors.border,
                            borderWidth: selected ? 2 : 1,
                          },
                        ]}
                        onPress={() => setSelectedNodeId(node.id)}
                        testID={`inv-canvas-node-${node.id}`}
                      >
                        <Text style={[styles.canvasNodeType, { color: meta.color }]}>
                          {meta.label}
                          {node.isHiddenFromPlayers ? ' • 🔒' : ''}
                        </Text>
                        <Text style={styles.canvasNodeTitle} numberOfLines={2}>
                          {node.title}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {selectedNode && (
                  <View style={{ gap: 8 }}>
                    <View style={styles.moveControlsRow}>
                      <Text style={styles.moveLabel}>Mover "{selectedNode.title}":</Text>
                      {[
                        { label: '⬅', dx: -10, dy: 0 },
                        { label: '➡', dx: 10, dy: 0 },
                        { label: '⬆', dx: 0, dy: -10 },
                        { label: '⬇', dx: 0, dy: 10 },
                      ].map((mv) => (
                        <TouchableOpacity
                          key={mv.label}
                          style={styles.moveBtn}
                          onPress={() =>
                            onSaveBoard(
                              moveBoardNode(
                                currentBoard,
                                selectedNode.id,
                                selectedNode.x + mv.dx,
                                selectedNode.y + mv.dy
                              )
                            )
                          }
                        >
                          <Text style={styles.moveBtnText}>{mv.label}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                    {renderNodeCardDetails(selectedNode)}
                  </View>
                )}
              </View>
            ) : (
              <View style={{ gap: 10 }} testID="inv-connected-list-view">
                {currentBoard.nodes.map((node) => renderNodeCardDetails(node))}
              </View>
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
      maxWidth: 900,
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
    closeBtn: { padding: 4 },
    body: {
      padding: 14,
      gap: 12,
    },
    toolbar: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    toolBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 11,
      paddingVertical: 8,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceElevated,
    },
    toolBtnText: {
      color: colors.text,
      fontSize: 12,
      fontWeight: '700',
    },
    connectBanner: {
      backgroundColor: colors.surfaceElevated,
      borderColor: colors.primary,
      borderWidth: 1,
      borderRadius: 10,
      padding: 10,
    },
    connectBannerText: {
      color: colors.text,
      fontSize: 12.5,
      fontWeight: '800',
    },
    connectTargetChip: {
      paddingHorizontal: 9,
      paddingVertical: 5,
      borderRadius: 7,
      borderWidth: 1,
      borderColor: colors.primary,
      backgroundColor: colors.background,
    },
    connectTargetText: {
      color: colors.primary,
      fontSize: 12,
      fontWeight: '700',
    },
    formCard: {
      backgroundColor: colors.surfaceElevated,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 11,
      padding: 12,
    },
    fieldLabel: {
      color: colors.textSecondary,
      fontSize: 11.5,
      fontWeight: '700',
      marginBottom: 4,
    },
    pillsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
    },
    pill: {
      paddingHorizontal: 9,
      paddingVertical: 5,
      borderRadius: 7,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
    },
    pillText: {
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: '700',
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
    switchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 8,
    },
    switchLabel: {
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: '600',
      flex: 1,
    },
    saveNodeBtn: {
      marginTop: 10,
      backgroundColor: '#10B981',
      borderRadius: 8,
      paddingVertical: 10,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
    },
    saveNodeBtnText: {
      color: '#FFFFFF',
      fontSize: 13,
      fontWeight: '800',
    },
    emptyBox: {
      padding: 22,
      borderRadius: 10,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: colors.border,
      alignItems: 'center',
      gap: 8,
    },
    emptyText: {
      color: colors.textMuted,
      fontSize: 12.5,
      textAlign: 'center',
      lineHeight: 18,
    },
    canvasArea: {
      height: BOARD_CANVAS_HEIGHT,
      backgroundColor: colors.background,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 12,
      position: 'relative',
      overflow: 'hidden',
    },
    edgeLine: {
      position: 'absolute',
      height: 2,
      backgroundColor: colors.primary,
      opacity: 0.55,
    },
    edgeLabelFloat: {
      position: 'absolute',
      backgroundColor: colors.surfaceElevated,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 4,
      paddingHorizontal: 5,
      paddingVertical: 1,
      maxWidth: 90,
    },
    edgeLabelFloatText: {
      color: colors.textSecondary,
      fontSize: 10,
      fontWeight: '700',
    },
    canvasNode: {
      position: 'absolute',
      width: 148,
      backgroundColor: colors.surfaceElevated,
      borderRadius: 9,
      padding: 8,
      shadowColor: '#000',
      shadowOpacity: 0.25,
      shadowRadius: 4,
      elevation: 3,
    },
    canvasNodeType: {
      fontSize: 10,
      fontWeight: '800',
      marginBottom: 2,
    },
    canvasNodeTitle: {
      color: colors.text,
      fontSize: 12.5,
      fontWeight: '800',
    },
    moveControlsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      flexWrap: 'wrap',
    },
    moveLabel: {
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: '700',
    },
    moveBtn: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 6,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    moveBtnText: {
      color: colors.text,
      fontSize: 12,
      fontWeight: '800',
    },
    nodeListCard: {
      backgroundColor: colors.surfaceElevated,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 11,
      padding: 12,
      gap: 6,
    },
    nodeCardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    typeBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
      borderWidth: 1,
    },
    typeBadgeText: {
      fontSize: 11,
      fontWeight: '800',
    },
    nodeHeaderActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    nodeTitle: {
      color: colors.text,
      fontSize: 14,
      fontWeight: '800',
    },
    nodeNotes: {
      color: colors.textSecondary,
      fontSize: 12.5,
      lineHeight: 17,
    },
    statusRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
      marginTop: 2,
    },
    statusChip: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
    },
    statusChipText: {
      color: colors.textMuted,
      fontSize: 11,
      fontWeight: '700',
    },
    edgesWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
      marginTop: 4,
    },
    edgePill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 6,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      maxWidth: '100%',
    },
    edgePillText: {
      color: colors.text,
      fontSize: 11.5,
      fontWeight: '600',
      flexShrink: 1,
    },
  });
}

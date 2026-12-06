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
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemeColors, useTheme, useThemedStyles } from '../theme';
import {
  AiConversationThread,
  MAX_CONVERSATIONS,
  MAX_MESSAGES_PER_CONVERSATION,
  RELIC_PERSONAS,
} from '../types/ai';
import { MAX_CONVERSATION_TITLE_LENGTH } from '../utils/aiConversations';
import { confirmAction } from '../utils/alert';

interface AiConversationsModalProps {
  visible: boolean;
  conversations: AiConversationThread[];
  activeConversationId: string;
  onSelectConversation: (id: string) => void;
  onCreateConversation: () => void;
  onRenameConversation: (id: string, newTitle: string) => void;
  onDeleteConversation: (id: string) => void;
  onClose: () => void;
}

export const AiConversationsModal: React.FC<AiConversationsModalProps> = ({
  visible,
  conversations,
  activeConversationId,
  onSelectConversation,
  onCreateConversation,
  onRenameConversation,
  onDeleteConversation,
  onClose,
}) => {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useThemedStyles(createStyles);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  // Intercepta botão físico de retorno no Android
  useEffect(() => {
    if (Platform.OS === 'web' || typeof document !== 'undefined' || !visible) return;
    const onBackPress = () => {
      if (editingId) {
        setEditingId(null);
        setEditingTitle('');
        return true;
      }
      onClose();
      return true;
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => sub.remove();
  }, [visible, editingId, onClose]);

  useEffect(() => {
    if (!visible) {
      setEditingId(null);
      setEditingTitle('');
    }
  }, [visible]);

  if (!visible) return null;

  const isLimitReached = conversations.length >= MAX_CONVERSATIONS;
  const primaryContrastText = isDark && colors.primary.toUpperCase() === '#D4D4D8' ? '#09090B' : '#FFFFFF';

  const handleStartRename = (conv: AiConversationThread) => {
    setEditingId(conv.id);
    setEditingTitle(conv.title);
  };

  const handleSaveRename = (id: string) => {
    const trimmed = editingTitle.trim();
    if (trimmed) {
      onRenameConversation(id, trimmed);
    }
    setEditingId(null);
    setEditingTitle('');
  };

  const handleCancelRename = () => {
    setEditingId(null);
    setEditingTitle('');
  };

  const handleRequestDelete = (conv: AiConversationThread) => {
    confirmAction({
      title: 'Excluir conversa',
      message: `Deseja excluir "${conv.title}"? Essa ação remove todas as mensagens desta conversa.`,
      confirmText: 'Excluir',
      cancelText: 'Cancelar',
      destructive: true,
      onConfirm: () => {
        if (editingId === conv.id) {
          handleCancelRename();
        }
        onDeleteConversation(conv.id);
      },
    });
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableWithoutFeedback onPress={onClose}>
        <View
          style={[
            styles.overlay,
            {
              paddingTop: Math.max(insets.top, 14),
              paddingBottom: Math.max(insets.bottom, 14),
            },
          ]}
        >
          <TouchableWithoutFeedback>
            <View style={styles.container} testID="ai-conversations-modal">
              {/* Cabeçalho */}
              <View style={styles.header}>
                <View style={styles.headerLeft}>
                  <View style={styles.iconBadge}>
                    <Ionicons name="chatbubbles" size={19} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <View style={styles.titleRow}>
                      <Text style={styles.title} numberOfLines={1}>
                        Conversas do G.L.I.T.C.H.
                      </Text>
                      <View
                        testID="conversations-count-badge"
                        style={[
                          styles.countBadge,
                          {
                            backgroundColor: isLimitReached
                              ? 'rgba(245, 158, 11, 0.16)'
                              : colors.primarySoft,
                            borderColor: isLimitReached ? colors.warning : colors.primary,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.countBadgeText,
                            { color: isLimitReached ? colors.warning : colors.primary },
                          ]}
                        >
                          {conversations.length}/{MAX_CONVERSATIONS}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.subtitle} numberOfLines={1}>
                      Até {MAX_CONVERSATIONS} conversas locais • {MAX_MESSAGES_PER_CONVERSATION} msgs/conversa
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  testID="conversations-modal-close-btn"
                  onPress={onClose}
                  style={styles.closeBtn}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityRole="button"
                  accessibilityLabel="Fechar conversas"
                >
                  <Ionicons name="close" size={22} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>

              {/* Botão Nova Conversa + Alerta de Limite */}
              <TouchableOpacity
                testID="create-conversation-btn"
                onPress={() => {
                  if (isLimitReached) return;
                  onCreateConversation();
                  onClose();
                }}
                disabled={isLimitReached}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Criar nova conversa"
                accessibilityState={{ disabled: isLimitReached }}
                style={[
                  styles.newConversationBtn,
                  {
                    backgroundColor: isLimitReached ? colors.surfaceElevated : colors.primary,
                    borderColor: isLimitReached ? colors.border : colors.primary,
                    opacity: isLimitReached ? 0.6 : 1,
                  },
                ]}
              >
                <Ionicons
                  name="add-circle-outline"
                  size={18}
                  color={isLimitReached ? colors.textMuted : primaryContrastText}
                />
                <Text
                  style={[
                    styles.newConversationBtnText,
                    { color: isLimitReached ? colors.textMuted : primaryContrastText },
                  ]}
                >
                  + Nova Conversa
                </Text>
              </TouchableOpacity>

              {isLimitReached && (
                <View testID="conversations-limit-banner" style={styles.limitBanner}>
                  <Ionicons name="alert-circle-outline" size={15} color={colors.warning} />
                  <Text style={styles.limitBannerText}>
                    Limite de {MAX_CONVERSATIONS} conversas atingido. Exclua uma conversa para criar outra.
                  </Text>
                </View>
              )}

              {/* Lista de Conversas */}
              <ScrollView
                style={styles.listScroll}
                contentContainerStyle={styles.listContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                {conversations.map((conv) => {
                  const isActive = conv.id === activeConversationId;
                  const isEditing = editingId === conv.id;
                  const lastMsg = conv.messages[conv.messages.length - 1];
                  const personaMeta = conv.relicPersona ? RELIC_PERSONAS[conv.relicPersona] : null;
                  const isAtMessageLimit = conv.messages.length >= MAX_MESSAGES_PER_CONVERSATION;

                  return (
                    <View
                      key={conv.id}
                      testID={`conversation-item-${conv.id}`}
                      style={[
                        styles.threadCard,
                        isActive && {
                          borderColor: colors.primary,
                          borderWidth: 1.5,
                          backgroundColor: colors.surfaceHighlight,
                        },
                      ]}
                    >
                      {isEditing ? (
                        <View style={styles.editRow}>
                          <TextInput
                            testID={`rename-conversation-input-${conv.id}`}
                            value={editingTitle}
                            onChangeText={setEditingTitle}
                            maxLength={MAX_CONVERSATION_TITLE_LENGTH}
                            placeholder="Nome da conversa..."
                            placeholderTextColor={colors.textMuted}
                            autoFocus
                            onSubmitEditing={() => handleSaveRename(conv.id)}
                            style={styles.renameInput}
                          />
                          <TouchableOpacity
                            testID={`save-rename-btn-${conv.id}`}
                            onPress={() => handleSaveRename(conv.id)}
                            style={[styles.inlineActionBtn, { backgroundColor: colors.primary }]}
                            accessibilityRole="button"
                            accessibilityLabel="Salvar nome da conversa"
                          >
                            <Ionicons name="checkmark" size={16} color={primaryContrastText} />
                          </TouchableOpacity>
                          <TouchableOpacity
                            testID={`cancel-rename-btn-${conv.id}`}
                            onPress={handleCancelRename}
                            style={[styles.inlineActionBtn, { backgroundColor: colors.surface }]}
                            accessibilityRole="button"
                            accessibilityLabel="Cancelar renomeação"
                          >
                            <Ionicons name="close" size={16} color={colors.textSecondary} />
                          </TouchableOpacity>
                        </View>
                      ) : (
                        <View style={styles.cardRow}>
                          <TouchableOpacity
                            style={styles.cardMainTouch}
                            activeOpacity={0.75}
                            onPress={() => {
                              onSelectConversation(conv.id);
                              onClose();
                            }}
                            accessibilityRole="button"
                            accessibilityState={{ selected: isActive }}
                            accessibilityLabel={`Selecionar conversa ${conv.title}`}
                          >
                            <View style={styles.cardTitleLine}>
                              {personaMeta && (
                                <Text style={{ fontSize: 13 }}>{personaMeta.emoji}</Text>
                              )}
                              <Text style={styles.threadTitle} numberOfLines={1}>
                                {conv.title}
                              </Text>
                              {isActive && (
                                <View style={styles.activeBadge}>
                                  <Text style={styles.activeBadgeText}>ATIVA</Text>
                                </View>
                              )}
                            </View>

                            <Text style={styles.threadPreview} numberOfLines={1}>
                              {lastMsg
                                ? lastMsg.content.replace(/\s+/g, ' ').trim()
                                : 'Sem mensagens ainda'}
                            </Text>

                            <View style={styles.threadMetaRow}>
                              <Text
                                style={[
                                  styles.threadMetaText,
                                  isAtMessageLimit && { color: colors.warning, fontWeight: '700' },
                                ]}
                              >
                                {conv.messages.length}/{MAX_MESSAGES_PER_CONVERSATION} msgs
                              </Text>
                            </View>
                          </TouchableOpacity>

                          <View style={styles.cardActions}>
                            <TouchableOpacity
                              testID={`rename-conversation-btn-${conv.id}`}
                              onPress={() => handleStartRename(conv)}
                              style={styles.iconActionBtn}
                              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                              accessibilityRole="button"
                              accessibilityLabel={`Renomear conversa ${conv.title}`}
                            >
                              <Ionicons name="pencil-outline" size={16} color={colors.textSecondary} />
                            </TouchableOpacity>
                            <TouchableOpacity
                              testID={`delete-conversation-btn-${conv.id}`}
                              onPress={() => handleRequestDelete(conv)}
                              style={styles.iconActionBtn}
                              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                              accessibilityRole="button"
                              accessibilityLabel={`Excluir conversa ${conv.title}`}
                            >
                              <Ionicons name="trash-outline" size={16} color={colors.danger} />
                            </TouchableOpacity>
                          </View>
                        </View>
                      )}
                    </View>
                  );
                })}
              </ScrollView>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.72)',
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 16,
    },
    container: {
      width: '100%',
      maxWidth: 480,
      maxHeight: '86%',
      backgroundColor: colors.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.35,
      shadowRadius: 18,
      elevation: 18,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    headerLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      flex: 1,
      minWidth: 0,
    },
    iconBadge: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      flexWrap: 'wrap',
    },
    title: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.text,
      flexShrink: 1,
    },
    countBadge: {
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: 6,
      borderWidth: 1,
    },
    countBadgeText: {
      fontSize: 11,
      fontWeight: '800',
    },
    subtitle: {
      fontSize: 11,
      color: colors.textSecondary,
      marginTop: 2,
    },
    closeBtn: {
      padding: 6,
      borderRadius: 8,
      backgroundColor: colors.surfaceElevated,
    },
    newConversationBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingVertical: 10,
      paddingHorizontal: 14,
      borderRadius: 10,
      borderWidth: 1,
      marginTop: 12,
    },
    newConversationBtnText: {
      fontSize: 13.5,
      fontWeight: '800',
    },
    limitBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: 'rgba(245, 158, 11, 0.14)',
      borderColor: colors.warning,
      borderWidth: 1,
      borderRadius: 10,
      paddingHorizontal: 10,
      paddingVertical: 8,
      marginTop: 8,
    },
    limitBannerText: {
      flex: 1,
      fontSize: 11.5,
      fontWeight: '600',
      color: colors.text,
      lineHeight: 16,
    },
    listScroll: {
      marginTop: 12,
    },
    listContent: {
      gap: 8,
      paddingBottom: 6,
    },
    threadCard: {
      backgroundColor: colors.surfaceElevated,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 11,
    },
    cardRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    cardMainTouch: {
      flex: 1,
      minWidth: 0,
      gap: 3,
    },
    cardTitleLine: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    threadTitle: {
      fontSize: 13.5,
      fontWeight: '800',
      color: colors.text,
      flexShrink: 1,
    },
    activeBadge: {
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: 5,
      backgroundColor: colors.primarySoft,
      borderWidth: 1,
      borderColor: colors.primary,
    },
    activeBadgeText: {
      fontSize: 9.5,
      fontWeight: '900',
      color: colors.primary,
    },
    threadPreview: {
      fontSize: 11.5,
      color: colors.textSecondary,
    },
    threadMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 2,
    },
    threadMetaText: {
      fontSize: 10.5,
      color: colors.textMuted,
      fontWeight: '600',
    },
    cardActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    iconActionBtn: {
      width: 30,
      height: 30,
      borderRadius: 8,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    editRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    renameInput: {
      flex: 1,
      minWidth: 0,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.primary,
      borderRadius: 8,
      paddingHorizontal: 10,
      paddingVertical: 6,
      fontSize: 13,
      color: colors.text,
    },
    inlineActionBtn: {
      width: 32,
      height: 32,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });

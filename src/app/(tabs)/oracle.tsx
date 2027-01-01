import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

import { useApp } from '../../context/AppContext';
import { confirmAction } from '../../utils/alert';
import { useTheme } from '../../theme';
import { AtmosphericBackground } from '../../components/AtmosphericBackground';
import {
  AI_STORAGE_KEYS,
  AiConfig,
  AiConversationsStore,
  AiMessage,
  ConcreteRelicPersona,
  DEFAULT_AI_CONFIG,
  isRoleplayCapablePersona,
  MAX_CONVERSATIONS,
  MAX_MESSAGES_PER_CONVERSATION,
  ParanormalRelic,
  RELIC_PERSONAS,
  ROLEPLAY_PERSONA_IDS,
} from '../../types/ai';
import {
  addConversation,
  clearConversationMessages,
  deleteConversation,
  normalizeConversationsStore,
  renameConversation,
  shouldShowScrollToBottomButton,
  updateConversationMessages,
} from '../../utils/aiConversations';
import { sendAiChatMessage, getEffectiveApiKey, validateKey } from '../../services/ai/AiClient';
import { GlitchVoiceService } from '../../services/ai/GlitchVoiceService';
import { AiChatMessageItem } from '../../components/AiChatMessageItem';
import { AiConfigModal } from '../../components/AiConfigModal';
import { AiConversationsModal } from '../../components/AiConversationsModal';
import { PdfViewerModal, PdfViewerMode } from '../../components/PdfViewerModal';
import { isPdfServerConfigured } from '../../utils/pdfUrl';
import { BookInfo } from '../../types/compendium';
import { showAlert } from '../../utils/alert';
import {
  SECURE_STORAGE_KEYS,
  deleteSecureItem,
  getSecureItem,
  setSecureItem,
} from '../../utils/secureStorage';
import { HorizontalScrollView } from '../../components/HorizontalScrollView';

const QUICK_PROMPTS = [
  'Como funciona teste de atributo e penalidade?',
  'Como forjar uma arma de crítico 18/x3 na Armaria?',
  'Quais são as regras de Sanidade e Loucura?',
  'O que faz o ritual Descarnar e quanto custa?',
  'Como sincronizar minhas fichas com o Google Drive?',
  'Como subir de nível (NEX) na ficha do agente?',
];

const ALL_PERSONA_OPTIONS: ParanormalRelic[] = [
  'none',
  'arbitro_regras',
  'co_mestre',
  'build_advisor',
  'verissimo',
  'cervero',
  'kian',
  'anfitriao',
  'magistrada',
  'deus_da_morte',
  'diabo',
  'random',
];

const ORACLE_CATEGORY_TABS: Array<{ id: 'all' | 'specialist' | 'canon' | 'relics'; label: string; emoji: string }> = [
  { id: 'all', label: 'Todos', emoji: '✨' },
  { id: 'specialist', label: 'Táticos', emoji: '🛡️' },
  { id: 'canon', label: 'Ordem', emoji: '👥' },
  { id: 'relics', label: 'Relíquias', emoji: '🌀' },
];

export default function OracleScreen() {
  const { colors, isDark, visualStyle } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const {
    characters,
    books,
    rollFormula,
    setFilters,
  } = useApp();

  const [config, setConfig] = useState<AiConfig>(DEFAULT_AI_CONFIG);
  const [conversationsStore, setConversationsStore] = useState<AiConversationsStore>(
    () => normalizeConversationsStore(null).store
  );
  const [inputText, setInputText] = useState('');
  const [pendingConvIds, setPendingConvIds] = useState<Record<string, number>>({});
  const threadVersionRef = useRef<Record<string, number>>({});
  const isLoading = Boolean(pendingConvIds[conversationsStore.activeConversationId]);
  const [isListening, setIsListening] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);

  // Seleção de Agente Ativo para Contexto da conversa
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const [personaTab, setPersonaTab] = useState<'all' | 'specialist' | 'canon' | 'relics'>('all');

  // Modais
  const [configModalVisible, setConfigModalVisible] = useState(false);
  const [conversationsModalVisible, setConversationsModalVisible] = useState(false);
  const [readerModalVisible, setReaderModalVisible] = useState(false);
  const [selectedBook, setSelectedBook] = useState<BookInfo | null>(null);
  const [selectedPageNumber, setSelectedPageNumber] = useState(1);

  const flatListRef = useRef<FlatList>(null);
  const inputRef = useRef<any>(null);
  const isMountedRef = useRef(true);
  const isStartingListeningRef = useRef(false);
  const voiceNoticeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const conversationsStoreRef = useRef<AiConversationsStore>(conversationsStore);
  const isNearBottomRef = useRef(true);
  const suppressScrollUntilRef = useRef(0);

  const activeConversation = useMemo(() => {
    return (
      conversationsStore.conversations.find(
        (c) => c.id === conversationsStore.activeConversationId
      ) || conversationsStore.conversations[0]
    );
  }, [conversationsStore]);

  const messages = activeConversation?.messages || [];

  const activeRelic = config.relicPersona || (config.anfitriaoMode ? 'anfitriao' : 'none');
  const effectiveApiKey = getEffectiveApiKey(config);
  const isMissingKey =
    config.provider === 'offline' || config.provider === 'ollama'
      ? false
      : config.provider === 'gemini'
      ? !validateKey(effectiveApiKey)
      : !effectiveApiKey;
  const currentRelicMeta = RELIC_PERSONAS[activeRelic] || RELIC_PERSONAS.none;

  const activeAgent = useMemo(() => {
    if (!selectedAgentId) return null;
    return characters.find((c) => c.id === selectedAgentId) || null;
  }, [characters, selectedAgentId]);

  // Carrega configurações e histórico de chat salvos
  useEffect(() => {
    isMountedRef.current = true;
    (async () => {
      try {
        const [storedConfig, storedVaultKey, storedSessionKey] = await Promise.all([
          AsyncStorage.getItem(AI_STORAGE_KEYS.CONFIG),
          getSecureItem(SECURE_STORAGE_KEYS.AI_API_KEY, 'vault'),
          getSecureItem(SECURE_STORAGE_KEYS.AI_API_KEY, 'session'),
        ]);
        const storedApiKey = storedVaultKey || storedSessionKey;
        if (storedConfig && isMountedRef.current) {
          const parsed = JSON.parse(storedConfig);
          const legacyApiKey = typeof parsed.apiKey === 'string' ? parsed.apiKey.trim() : '';

          // Migra chave de API legada ou de sessionStorage para o cofre seguro AES-GCM ('vault')
          if (legacyApiKey) {
            if (!storedApiKey) {
              await setSecureItem(SECURE_STORAGE_KEYS.AI_API_KEY, legacyApiKey, 'vault');
            }
            const { apiKey: _removed, ...cleanParsed } = parsed;
            await AsyncStorage.setItem(AI_STORAGE_KEYS.CONFIG, JSON.stringify(cleanParsed));
          } else if (!storedVaultKey && storedSessionKey) {
            await setSecureItem(SECURE_STORAGE_KEYS.AI_API_KEY, storedSessionKey, 'vault');
          }

          // Migra automaticamente modelos descontinuados
          if (parsed.model === 'gemini-2.5-flash' || parsed.model === 'gemini-1.5-flash') {
            parsed.model = 'gemini-flash-lite-latest';
          }
          if (parsed.anfitriaoMode && !parsed.relicPersona) {
            parsed.relicPersona = 'anfitriao';
          } else if (!parsed.relicPersona) {
            parsed.relicPersona = 'none';
          }
          const effectiveKey = storedApiKey || legacyApiKey || '';
          setConfig({ ...DEFAULT_AI_CONFIG, ...parsed, apiKey: effectiveKey });
        } else if (storedApiKey && isMountedRef.current) {
          setConfig((prev) => ({ ...prev, apiKey: storedApiKey }));
        }
        const [storedConversationsRaw, storedHistory] = await Promise.all([
          AsyncStorage.getItem(AI_STORAGE_KEYS.CONVERSATIONS),
          AsyncStorage.getItem(AI_STORAGE_KEYS.CHAT_HISTORY),
        ]);
        if (isMountedRef.current) {
          let parsedStore: unknown = null;
          let parsedLegacy: AiMessage[] | null = null;
          if (storedConversationsRaw) {
            try {
              parsedStore = JSON.parse(storedConversationsRaw);
            } catch {}
          }
          if (storedHistory) {
            try {
              parsedLegacy = JSON.parse(storedHistory);
            } catch {}
          }
          const { store: normalizedStore, migratedFromLegacy } = normalizeConversationsStore(
            parsedStore,
            parsedLegacy
          );
          conversationsStoreRef.current = normalizedStore;
          setConversationsStore(normalizedStore);

          if (migratedFromLegacy) {
            await AsyncStorage.setItem(
              AI_STORAGE_KEYS.CONVERSATIONS,
              JSON.stringify(normalizedStore)
            );
            await AsyncStorage.removeItem(AI_STORAGE_KEYS.CHAT_HISTORY);
          }
        }
      } catch (err) {
        console.warn('Erro ao carregar dados do G.L.I.T.C.H.:', err);
      }
    })();

    return () => {
      isMountedRef.current = false;
      if (voiceNoticeTimeoutRef.current) {
        clearTimeout(voiceNoticeTimeoutRef.current);
        voiceNoticeTimeoutRef.current = null;
      }
      GlitchVoiceService.abortListening();
      GlitchVoiceService.stopSpeaking();
    };
  }, []);

  const saveConfig = async (newConfig: AiConfig) => {
    if (!isMountedRef.current) return;
    setConfig(newConfig);
    try {
      const { apiKey, ...nonSecretConfig } = newConfig;
      await AsyncStorage.setItem(AI_STORAGE_KEYS.CONFIG, JSON.stringify(nonSecretConfig));
      const trimmedKey = typeof apiKey === 'string' ? apiKey.trim() : '';
      if (trimmedKey) {
        await setSecureItem(SECURE_STORAGE_KEYS.AI_API_KEY, trimmedKey, 'vault');
      } else {
        await deleteSecureItem(SECURE_STORAGE_KEYS.AI_API_KEY);
      }
    } catch (err) {
      console.warn('Erro ao salvar config da IA:', err);
    }
  };

  const persistConversationsStore = useCallback(async (nextStore: AiConversationsStore) => {
    conversationsStoreRef.current = nextStore;
    if (isMountedRef.current) {
      setConversationsStore(nextStore);
    }
    try {
      await AsyncStorage.setItem(AI_STORAGE_KEYS.CONVERSATIONS, JSON.stringify(nextStore));
    } catch (err) {
      console.warn('Erro ao salvar conversas da IA:', err);
    }
  }, []);

  const selectRelicPersona = (persona: ParanormalRelic) => {
    const clearSecondary =
      !isRoleplayCapablePersona(persona) || config.secondaryRelicPersona === persona;
    const updated: AiConfig = {
      ...config,
      relicPersona: persona,
      anfitriaoMode: persona === 'anfitriao',
      ...(clearSecondary ? { secondaryRelicPersona: null } : {}),
    };
    saveConfig(updated);
  };

  const handleSelectConversation = useCallback(
    (id: string) => {
      if (conversationsStoreRef.current.activeConversationId === id) return;
      const nextStore: AiConversationsStore = {
        ...conversationsStoreRef.current,
        activeConversationId: id,
      };
      isNearBottomRef.current = true;
      setShowScrollToBottom(false);
      void persistConversationsStore(nextStore);
    },
    [persistConversationsStore]
  );

  const handleCreateConversation = useCallback(() => {
    const result = addConversation(conversationsStoreRef.current, {
      relicPersona: activeRelic,
      agentId: selectedAgentId,
    });
    if (result.limitReached) {
      setConversationsModalVisible(true);
      return;
    }
    isNearBottomRef.current = true;
    setShowScrollToBottom(false);
    void persistConversationsStore(result.store);
  }, [activeRelic, selectedAgentId, persistConversationsStore]);

  const handleRenameConversation = useCallback(
    (id: string, newTitle: string) => {
      const nextStore = renameConversation(conversationsStoreRef.current, id, newTitle);
      void persistConversationsStore(nextStore);
    },
    [persistConversationsStore]
  );

  const handleDeleteConversation = useCallback(
    (id: string) => {
      const nextStore = deleteConversation(conversationsStoreRef.current, id);
      isNearBottomRef.current = true;
      setShowScrollToBottom(false);
      void persistConversationsStore(nextStore);
    },
    [persistConversationsStore]
  );

  const clearChatHistory = () => {
    if (!isMountedRef.current || !activeConversation) return;
    confirmAction({
      title: 'Limpar Histórico',
      message: 'Deseja apagar todas as mensagens desta conversa? Esta ação não pode ser desfeita.',
      confirmText: 'Limpar',
      destructive: true,
      onConfirm: async () => {
        if (!isMountedRef.current) return;
        const convId = activeConversation.id;
        threadVersionRef.current[convId] = (threadVersionRef.current[convId] || 0) + 1;
        const nextStore = clearConversationMessages(
          conversationsStoreRef.current,
          convId
        );
        isNearBottomRef.current = true;
        setShowScrollToBottom(false);
        await persistConversationsStore(nextStore);
      },
    });
  };

  // Envio de Mensagem
  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend ?? inputText).trim();
    const targetConvId =
      conversationsStoreRef.current.activeConversationId || activeConversation?.id || 'conv_default_1';
    if (!text || pendingConvIds[targetConvId]) return;

    setInputText('');

    const reqVersion = (threadVersionRef.current[targetConvId] || 0) + 1;
    threadVersionRef.current[targetConvId] = reqVersion;

    const currentThread =
      conversationsStoreRef.current.conversations.find((c) => c.id === targetConvId) ||
      conversationsStoreRef.current.conversations[0];
    const historyBeforeSend = currentThread?.messages || [];

    const userMessage: AiMessage = {
      id: `msg_user_${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    };

    const withUserMessages = [...historyBeforeSend, userMessage];
    const storeWithUser = updateConversationMessages(
      conversationsStoreRef.current,
      targetConvId,
      withUserMessages,
      { relicPersona: activeRelic, agentId: selectedAgentId }
    );
    isNearBottomRef.current = true;
    setShowScrollToBottom(false);
    await persistConversationsStore(storeWithUser);
    setPendingConvIds((prev) => ({ ...prev, [targetConvId]: reqVersion }));

    try {
      const response = await sendAiChatMessage({
        query: text,
        config,
        chatHistory: historyBeforeSend,
        activeAgent,
      });

      if (!isMountedRef.current) return;
      // Descarta resposta obsoleta caso a conversa tenha sido limpa ou excluída durante a chamada
      const latestThread =
        conversationsStoreRef.current.conversations.find((c) => c.id === targetConvId);
      if (!latestThread || threadVersionRef.current[targetConvId] !== reqVersion) {
        return;
      }
      const storeWithReply = updateConversationMessages(
        conversationsStoreRef.current,
        targetConvId,
        [...latestThread.messages, response]
      );
      await persistConversationsStore(storeWithReply);
      if (
        config.voiceEnabled &&
        config.voiceAutoRead &&
        conversationsStoreRef.current.activeConversationId === targetConvId
      ) {
        handleToggleSpeak(response.content, response.id);
      }
    } catch (err: any) {
      if (!isMountedRef.current) return;
      const latestThread =
        conversationsStoreRef.current.conversations.find((c) => c.id === targetConvId);
      if (!latestThread || threadVersionRef.current[targetConvId] !== reqVersion) {
        return;
      }
      const errorMsg: AiMessage = {
        id: `msg_err_${Date.now()}`,
        role: 'assistant',
        content: `❌ Ocorreu um erro ao consultar: ${err.message || 'Falha de comunicação.'}`,
        timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
        isError: true,
      };
      const storeWithError = updateConversationMessages(
        conversationsStoreRef.current,
        targetConvId,
        [...latestThread.messages, errorMsg]
      );
      await persistConversationsStore(storeWithError);
    } finally {
      if (isMountedRef.current) {
        setPendingConvIds((prev) => {
          const next = { ...prev };
          if (next[targetConvId] === reqVersion) {
            delete next[targetConvId];
          }
          return next;
        });
        if (conversationsStoreRef.current.activeConversationId === targetConvId) {
          setTimeout(() => {
            if (isMountedRef.current && isNearBottomRef.current) {
              flatListRef.current?.scrollToEnd({ animated: true });
            }
          }, 100);
        }
      }
    }
  };

  const showVoiceNotice = (msg: string) => {
    if (!isMountedRef.current) return;
    setVoiceNotice(msg);
    if (voiceNoticeTimeoutRef.current) {
      clearTimeout(voiceNoticeTimeoutRef.current);
    }
    voiceNoticeTimeoutRef.current = setTimeout(() => {
      if (isMountedRef.current) setVoiceNotice(null);
    }, 4500);
  };

  // Manipuladores de Comando e Resposta por Voz (STT & TTS)
  const handleToggleVoiceInput = async () => {
    if (isListening) {
      GlitchVoiceService.stopListening();
      setIsListening(false);
      return;
    }

    if (isStartingListeningRef.current) {
      return;
    }

    if (!GlitchVoiceService.isSttSupported()) {
      showVoiceNotice(
        'Reconhecimento de voz direto indisponível neste dispositivo. Dica: use o botão de microfone do teclado virtual para ditar.'
      );
      inputRef.current?.focus();
      return;
    }

    GlitchVoiceService.stopSpeaking();
    setSpeakingMessageId(null);
    setVoiceNotice(null);
    isStartingListeningRef.current = true;

    const baseInput = inputText.trim();

    try {
      const started = await GlitchVoiceService.startListeningAsync(
        {
          onStart: () => {
            if (isMountedRef.current) setIsListening(true);
          },
          onResult: (transcript) => {
            if (isMountedRef.current) {
              setInputText(baseInput ? `${baseInput} ${transcript}` : transcript);
            }
          },
          onError: (errMsg) => {
            if (isMountedRef.current) {
              setIsListening(false);
              showVoiceNotice(errMsg);
            }
          },
          onEnd: () => {
            if (isMountedRef.current) setIsListening(false);
          },
        },
        {
          lang: config.voiceLanguage || 'pt-BR',
          interimResults: true,
        }
      );

      if (isMountedRef.current) {
        setIsListening(started);
      }
    } finally {
      isStartingListeningRef.current = false;
    }
  };

  const handleToggleSpeak = async (content: string, messageId: string) => {
    if (speakingMessageId === messageId) {
      GlitchVoiceService.stopSpeaking();
      setSpeakingMessageId(null);
      return;
    }

    if (!GlitchVoiceService.isTtsSupported()) {
      showVoiceNotice('Sintetizador de voz não suportado neste dispositivo.');
      return;
    }

    GlitchVoiceService.stopSpeaking();
    setSpeakingMessageId(messageId);

    await GlitchVoiceService.speak(content, {
      militaryTone: config.voiceMilitaryTone ?? true,
      lang: config.voiceLanguage || 'pt-BR',
      pitch: config.voicePitch,
      rate: config.voiceRate,
      onEnd: () => {
        if (isMountedRef.current) setSpeakingMessageId(null);
      },
      onError: (err: any) => {
        if (isMountedRef.current) {
          setSpeakingMessageId(null);
          showVoiceNotice(err?.message || 'Falha ao reproduzir áudio.');
        }
      },
    });
  };

  const handleStopSpeaking = () => {
    GlitchVoiceService.stopSpeaking();
    setSpeakingMessageId(null);
  };

  // Manipuladores de Ações Clicáveis
  const handleOpenBook = useCallback(
    (bookId: string, pageNumber: number) => {
      const cleanId = (bookId || '').trim().toLowerCase();
      const targetBook =
        books.find((b) => {
          const bId = (b.id || '').toLowerCase();
          const bTitle = (b.title || '').toLowerCase();
          return bId === cleanId || bId.includes(cleanId) || cleanId.includes(bId) || bTitle.includes(cleanId);
        }) || null;
      if (targetBook) {
        setSelectedBook(targetBook);
        setSelectedPageNumber(pageNumber);
        setReaderModalVisible(true);
      } else {
        showAlert(
          'PDF não disponibilizado',
          'Este livro ainda não foi enviado para o leitor. Acesse a aba Livros > Disponibilizar PDF para liberar a leitura das páginas.'
        );
      }
    },
    [books]
  );

  const handleOpenEntity = useCallback(
    (entityName: string) => {
      // Ajusta o filtro do compêndio para exibir a entidade encontrada e navega para lá
      setFilters((prev) => ({
        ...prev,
        query: entityName,
        category: 'all',
        bookId: 'all',
      }));
      router.navigate('/');
    },
    [router, setFilters]
  );

  const handleRollDice = useCallback(
    (formula: string) => {
      rollFormula(formula, `G.L.I.T.C.H.: ${formula}`);
    },
    [rollFormula]
  );

  const handleNavigateTab = useCallback(
    (tabName: string) => {
      const target = tabName === 'compendio' || tabName === 'index' ? '/' : `/(tabs)/${tabName}`;
      router.navigate(target as any);
    },
    [router]
  );

  const canUseRoleplay = isRoleplayCapablePersona(activeRelic);
  const isRoleplayActive = Boolean(config.roleplayMode && canUseRoleplay);
  const isShortResponses = Boolean(config.shortResponses);
  const secondaryRelic: ConcreteRelicPersona | null =
    isRoleplayActive &&
    config.secondaryRelicPersona &&
    isRoleplayCapablePersona(config.secondaryRelicPersona) &&
    config.secondaryRelicPersona !== activeRelic
      ? config.secondaryRelicPersona
      : null;
  const secondaryRelicMeta = secondaryRelic ? RELIC_PERSONAS[secondaryRelic] : null;

  const toggleRoleplayMode = () => {
    const nextRoleplay = !config.roleplayMode;
    saveConfig({
      ...config,
      roleplayMode: nextRoleplay,
      ...(!nextRoleplay ? { secondaryRelicPersona: null } : {}),
    });
  };

  const toggleShortResponses = () => {
    saveConfig({
      ...config,
      shortResponses: !config.shortResponses,
    });
  };

  const selectSecondaryPersona = (persona: ConcreteRelicPersona | null) => {
    saveConfig({
      ...config,
      secondaryRelicPersona: persona,
    });
  };

  const inputPlaceholder = secondaryRelicMeta
    ? `Cena com ${currentRelicMeta.name} e ${secondaryRelicMeta.name}...`
    : (isRoleplayActive && currentRelicMeta.roleplayPlaceholder) ||
      currentRelicMeta.placeholder ||
      'Pergunte sobre regras, livros ou o aplicativo...';
  const typingText = secondaryRelicMeta
    ? `${currentRelicMeta.name} e ${secondaryRelicMeta.name} em diálogo...`
    : isRoleplayActive
    ? `${currentRelicMeta.name} entrando na cena...`
    : currentRelicMeta.typingText || 'G.L.I.T.C.H. analisando compêndio e manuais...';
  const welcomeContent = {
    emoji: currentRelicMeta.emoji || '🔮',
    title: currentRelicMeta.welcomeTitle || currentRelicMeta.name,
    subtitle:
      (isRoleplayActive && currentRelicMeta.roleplayWelcomeSubtitle) ||
      currentRelicMeta.welcomeSubtitle ||
      currentRelicMeta.description,
  };
  const activeQuickPrompts =
    (isRoleplayActive && currentRelicMeta.roleplayQuickPrompts) ||
    currentRelicMeta.quickPrompts ||
    QUICK_PROMPTS;

  const bottomInset = Math.max(insets.bottom, 12);
  const activeColor = activeRelic === 'none' ? colors.primary : currentRelicMeta.color;
  const primaryContrastText =
    isDark && colors.primary.toUpperCase() === '#D4D4D8' ? '#09090B' : '#FFFFFF';
  const scrollBtnContrastText =
    activeRelic === 'none'
      ? primaryContrastText
      : activeRelic === 'deus_da_morte' || activeRelic === 'magistrada'
      ? '#09090B'
      : '#FFFFFF';

  const handleMessagesScroll = useCallback((event: any) => {
    if (!isMountedRef.current) return;
    if (Date.now() < suppressScrollUntilRef.current) return;
    const ne = event?.nativeEvent;
    const contentHeight = ne?.contentSize?.height ?? 0;
    const layoutHeight = ne?.layoutMeasurement?.height ?? 0;
    const offsetY = ne?.contentOffset?.y ?? 0;
    const shouldShow = shouldShowScrollToBottomButton(contentHeight, layoutHeight, offsetY);
    isNearBottomRef.current = !shouldShow;
    setShowScrollToBottom(shouldShow);
  }, []);

  const handleScrollToBottom = useCallback(() => {
    if (!isMountedRef.current) return;
    suppressScrollUntilRef.current = Date.now() + 450;
    isNearBottomRef.current = true;
    setShowScrollToBottom(false);
    flatListRef.current?.scrollToEnd({ animated: true });
  }, []);

  const threadsCount = conversationsStore.conversations.length;
  const isThreadLimitReached = threadsCount >= MAX_CONVERSATIONS;
  const isMsgLimitReached = messages.length >= MAX_MESSAGES_PER_CONVERSATION;

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 88 : 0}
    >
      <AtmosphericBackground />
      {/* CABEÇALHO TEMÁTICO */}
      <View
        style={[
          styles.header,
          {
            backgroundColor: visualStyle.surfaces.headerBg,
            borderBottomColor: colors.border,
            ...(Platform.OS === 'web' && visualStyle.surfaces.webBackdropBlur
              ? ({ backdropFilter: visualStyle.surfaces.webBackdropBlur } as any)
              : {}),
          },
        ]}
      >
        <View style={styles.headerTop}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={{ fontSize: 16 }}>{currentRelicMeta.emoji}</Text>
              <Text
                style={[
                  styles.headerTitle,
                  {
                    color: activeRelic === 'none' ? colors.text : activeColor,
                    fontFamily: visualStyle.fonts.display,
                  },
                ]}
                numberOfLines={1}
              >
                {activeRelic === 'none' ? 'G.L.I.T.C.H.' : currentRelicMeta.name}
              </Text>
              <View
                style={[
                  styles.headerElementBadge,
                  {
                    backgroundColor: activeRelic === 'none' ? colors.primarySoft : currentRelicMeta.accentBg,
                    borderColor: activeColor,
                  },
                ]}
              >
                <Text style={[styles.headerElementBadgeText, { color: activeColor }]}>
                  {currentRelicMeta.element}
                </Text>
              </View>
            </View>
            <Text style={[styles.headerSubtitle, { color: colors.textMuted }]} numberOfLines={1}>
              {currentRelicMeta.tagline}
            </Text>
          </View>

          {/* Botões do Topo */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {/* Limpar Chat */}
            {messages.length > 0 && (
              <TouchableOpacity
                onPress={clearChatHistory}
                style={[styles.headerIconBtn, { backgroundColor: colors.surfaceElevated }]}
                accessibilityLabel="Limpar histórico"
              >
                <Ionicons name="trash-outline" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            )}

            {/* Status do Provedor & Configurações (unificados) */}
            <TouchableOpacity
              onPress={() => setConfigModalVisible(true)}
              style={[
                styles.providerBadge,
                {
                  backgroundColor: isMissingKey
                    ? 'rgba(239, 68, 68, 0.15)'
                    : colors.surfaceElevated,
                  borderColor: isMissingKey ? '#EF4444' : colors.border,
                },
              ]}
              accessibilityLabel="Configurações de IA"
              testID="oracle-config-button"
            >
              <Ionicons
                name={
                  config.provider === 'offline'
                    ? 'cloud-offline-outline'
                    : config.provider === 'gemini'
                    ? 'logo-google'
                    : 'flash-outline'
                }
                size={12}
                color={isMissingKey ? '#EF4444' : colors.primary}
              />
              <Text
                style={[
                  styles.providerBadgeText,
                  { color: isMissingKey ? '#EF4444' : colors.textSecondary },
                ]}
              >
                {config.provider === 'gemini'
                  ? 'Gemini'
                  : config.provider === 'groq'
                  ? 'Groq'
                  : config.provider === 'ollama'
                  ? 'Ollama'
                  : config.provider === 'openrouter'
                  ? 'OpenRouter'
                  : 'Offline'}
              </Text>
              <Ionicons
                name="settings-outline"
                size={13}
                color={isMissingKey ? '#EF4444' : colors.primary}
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* BARRA COMPACTA DA CONVERSA ATIVA (MULTI-CONVERSAS) */}
        <View
          testID="oracle-active-thread-bar"
          style={[
            styles.threadBar,
            { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
          ]}
        >
          <TouchableOpacity
            testID="oracle-conversations-button"
            onPress={() => setConversationsModalVisible(true)}
            activeOpacity={0.75}
            style={styles.threadSelectorBtn}
            accessibilityRole="button"
            accessibilityLabel="Gerenciar conversas"
          >
            <Ionicons name="chatbubbles-outline" size={14} color={colors.primary} />
            <Text style={[styles.threadTitleText, { color: colors.text }]} numberOfLines={1}>
              {activeConversation?.title || 'Nova Conversa'}
            </Text>
            <View
              style={[
                styles.threadCountPill,
                {
                  backgroundColor: isThreadLimitReached
                    ? 'rgba(245, 158, 11, 0.16)'
                    : colors.primarySoft,
                  borderColor: isThreadLimitReached ? colors.warning : colors.primary,
                },
              ]}
            >
              <Text
                style={[
                  styles.threadCountText,
                  { color: isThreadLimitReached ? colors.warning : colors.primary },
                ]}
              >
                {threadsCount}/{MAX_CONVERSATIONS}
              </Text>
            </View>
            <Text
              style={[
                styles.threadMsgCountText,
                { color: isMsgLimitReached ? colors.warning : colors.textMuted },
              ]}
            >
              {messages.length}/{MAX_MESSAGES_PER_CONVERSATION}
            </Text>
            <Ionicons name="chevron-down" size={13} color={colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity
            testID="oracle-new-conversation-btn"
            onPress={handleCreateConversation}
            activeOpacity={0.75}
            style={[
              styles.newThreadQuickBtn,
              {
                backgroundColor: isThreadLimitReached ? colors.surface : colors.primary,
                borderColor: isThreadLimitReached ? colors.border : colors.primary,
                opacity: isThreadLimitReached ? 0.65 : 1,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel={
              isThreadLimitReached
                ? 'Limite de conversas atingido, abrir gerenciador'
                : 'Nova conversa'
            }
          >
            <Ionicons
              name={isThreadLimitReached ? 'list-outline' : 'add'}
              size={15}
              color={isThreadLimitReached ? colors.textMuted : primaryContrastText}
            />
          </TouchableOpacity>
        </View>

        {/* ABAS DE CATEGORIA DE PERSONAS */}
        <View style={{ paddingHorizontal: 16, paddingTop: 6, paddingBottom: 2 }}>
          <HorizontalScrollView contentContainerStyle={{ gap: 6 }}>
            {ORACLE_CATEGORY_TABS.map((tab) => {
              const isTabActive = personaTab === tab.id;
              return (
                <TouchableOpacity
                  key={tab.id}
                  onPress={() => setPersonaTab(tab.id)}
                  style={[
                    styles.personaFilterPill,
                    {
                      backgroundColor: isTabActive ? colors.primary : colors.surfaceElevated,
                      borderColor: isTabActive ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text style={{ fontSize: 11 }}>{tab.emoji}</Text>
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: isTabActive ? '800' : '600',
                      color: isTabActive ? '#FFFFFF' : colors.textSecondary,
                    }}
                  >
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
            <TouchableOpacity
              testID="short-responses-toggle"
              onPress={toggleShortResponses}
              activeOpacity={0.8}
              accessibilityRole="switch"
              accessibilityState={{ checked: isShortResponses }}
              accessibilityLabel="Alternar respostas curtas"
              style={[
                styles.personaFilterPill,
                {
                  backgroundColor: isShortResponses ? 'rgba(245, 158, 11, 0.16)' : colors.surfaceElevated,
                  borderColor: isShortResponses ? '#F59E0B' : colors.border,
                },
              ]}
            >
              <Text style={{ fontSize: 11 }}>⚡</Text>
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: isShortResponses ? '800' : '600',
                  color: isShortResponses ? '#F59E0B' : colors.textSecondary,
                }}
              >
                Curtas
              </Text>
            </TouchableOpacity>
          </HorizontalScrollView>
        </View>

        {/* SELETOR RÁPIDO DE PERSONA / AGENTE */}
        <View style={styles.relicSelectorRow}>
          <HorizontalScrollView indicatorPaddingHorizontal={14}
            contentContainerStyle={styles.relicScrollContent}
          >
            {ALL_PERSONA_OPTIONS
              .filter((opt) => {
                if (personaTab === 'all') return true;
                const meta = RELIC_PERSONAS[opt];
                return meta?.category === personaTab;
              })
              .map((opt) => {
              const meta = RELIC_PERSONAS[opt];
              const isSelected = activeRelic === opt;
              const itemColor = opt === 'none' ? colors.primary : meta.color;

              return (
                <TouchableOpacity
                  key={opt}
                  onPress={() => selectRelicPersona(opt)}
                  activeOpacity={0.8}
                  style={[
                    styles.relicChip,
                    {
                      backgroundColor: isSelected ? meta.accentBg : colors.surfaceElevated,
                      borderColor: isSelected ? itemColor : colors.border,
                      borderWidth: isSelected ? 1.5 : 1,
                    },
                  ]}
                  accessibilityLabel={`Selecionar ${meta.name}`}
                >
                  <Text style={{ fontSize: 13 }}>{meta.emoji}</Text>
                  <Text
                    style={[
                      styles.relicChipText,
                      {
                        color: isSelected ? itemColor : colors.textSecondary,
                        fontWeight: isSelected ? '800' : '600',
                      },
                    ]}
                  >
                    {meta.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </HorizontalScrollView>
        </View>

        {/* Alternador: Compromisso com a Realidade (Regras) vs Roleplay Livre */}
        {canUseRoleplay && (
          <View style={styles.roleplayBarRow}>
            <TouchableOpacity
              testID="roleplay-mode-toggle"
              onPress={toggleRoleplayMode}
              activeOpacity={0.8}
              style={[
                styles.roleplayTogglePill,
                {
                  backgroundColor: isRoleplayActive ? currentRelicMeta.accentBg : colors.surfaceElevated,
                  borderColor: isRoleplayActive ? activeColor : colors.border,
                },
              ]}
              accessibilityLabel="Alternar modo roleplay livre ou foco em regras"
              accessibilityRole="switch"
              accessibilityState={{ checked: isRoleplayActive }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, minWidth: 0 }}>
                <Text style={{ fontSize: 13 }}>{isRoleplayActive ? '🎭' : '⚖️'}</Text>
                <Text
                  style={[
                    styles.roleplayToggleTitle,
                    { color: isRoleplayActive ? activeColor : colors.textSecondary },
                  ]}
                  numberOfLines={1}
                >
                  {isRoleplayActive
                    ? 'Roleplay Livre Ativo (Interpretação)'
                    : 'Compromisso com a Realidade: Regras'}
                </Text>
              </View>
              <View
                style={[
                  styles.roleplayToggleAction,
                  {
                    backgroundColor: isRoleplayActive ? activeColor : colors.primarySoft,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.roleplayToggleActionText,
                    { color: isRoleplayActive ? '#FFFFFF' : colors.primary },
                  ]}
                >
                  {isRoleplayActive ? 'Usar Regras' : 'Ativar Roleplay'}
                </Text>
              </View>
            </TouchableOpacity>
          </View>
        )}

        {/* Seletor opcional de 2ª Persona para diálogo curto (visível apenas em Roleplay Livre) */}
        {isRoleplayActive && (
          <View style={styles.secondaryPersonaRow} testID="secondary-persona-selector">
            <Text style={[styles.secondaryPersonaLabel, { color: colors.textMuted }]}>2ª:</Text>
            <HorizontalScrollView
              contentContainerStyle={{ gap: 6, alignItems: 'center' }}
            >
              <TouchableOpacity
                testID="secondary-persona-none"
                onPress={() => selectSecondaryPersona(null)}
                activeOpacity={0.8}
                style={[
                  styles.secondaryPersonaChip,
                  {
                    backgroundColor: !secondaryRelic ? colors.primarySoft : colors.surfaceElevated,
                    borderColor: !secondaryRelic ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  style={{
                    fontSize: 10.5,
                    fontWeight: !secondaryRelic ? '800' : '600',
                    color: !secondaryRelic ? colors.primary : colors.textSecondary,
                  }}
                >
                  Solo
                </Text>
              </TouchableOpacity>

              {ROLEPLAY_PERSONA_IDS.filter((opt) => opt !== activeRelic).map((opt) => {
                const meta = RELIC_PERSONAS[opt];
                const isSecSelected = secondaryRelic === opt;
                return (
                  <TouchableOpacity
                    key={opt}
                    testID={`secondary-persona-${opt}`}
                    onPress={() => selectSecondaryPersona(isSecSelected ? null : opt)}
                    activeOpacity={0.8}
                    style={[
                      styles.secondaryPersonaChip,
                      {
                        backgroundColor: isSecSelected ? meta.accentBg : colors.surfaceElevated,
                        borderColor: isSecSelected ? meta.color : colors.border,
                      },
                    ]}
                    accessibilityLabel={`Selecionar ${meta.name} como segunda persona`}
                  >
                    <Text style={{ fontSize: 11 }}>{meta.emoji}</Text>
                    <Text
                      style={{
                        fontSize: 10.5,
                        fontWeight: isSecSelected ? '800' : '600',
                        color: isSecSelected ? meta.color : colors.textSecondary,
                      }}
                    >
                      {meta.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </HorizontalScrollView>
          </View>
        )}

        {/* Seletor de Agente Ativo para Contexto (se houver agentes cadastrados) */}
        {characters.length > 0 && (
          <View style={styles.agentSelectorRow}>
            <Text style={[styles.agentSelectorLabel, { color: colors.textMuted }]}>Ficha:</Text>
            <HorizontalScrollView
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
              style={{ flex: 1 }}
            >
              <TouchableOpacity
                onPress={() => setSelectedAgentId(null)}
                style={[
                  styles.agentChip,
                  {
                    backgroundColor: selectedAgentId === null ? colors.primary : colors.surfaceElevated,
                    borderColor: selectedAgentId === null ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '700',
                    color: selectedAgentId === null ? '#FFFFFF' : colors.textSecondary,
                  }}
                >
                  Geral
                </Text>
              </TouchableOpacity>

              {characters.map((agent) => (
                <TouchableOpacity
                  key={agent.id}
                  onPress={() => setSelectedAgentId(agent.id)}
                  style={[
                    styles.agentChip,
                    {
                      backgroundColor: selectedAgentId === agent.id ? colors.primary : colors.surfaceElevated,
                      borderColor: selectedAgentId === agent.id ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: '700',
                      color: selectedAgentId === agent.id ? '#FFFFFF' : colors.textSecondary,
                    }}
                    numberOfLines={1}
                  >
                    {agent.name || agent.player || 'Agente'}
                  </Text>
                </TouchableOpacity>
              ))}
            </HorizontalScrollView>
          </View>
        )}
      </View>

      {/* LISTA DE MENSAGENS */}
      {messages.length === 0 ? (
        <ScrollView
          style={styles.emptyScroll}
          contentContainerStyle={styles.emptyContainer}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View
            style={[
              styles.welcomeCard,
              {
                backgroundColor: activeRelic === 'none' ? visualStyle.surfaces.cardBg : currentRelicMeta.accentBg,
                borderColor: activeRelic === 'none' ? colors.border : currentRelicMeta.color,
                borderRadius: visualStyle.radii.card,
                ...(activeRelic === 'none' && visualStyle.id === 'cris_glass'
                  ? { borderTopColor: isDark ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.72)' }
                  : {}),
                ...(Platform.OS === 'web' && visualStyle.surfaces.webBackdropBlur
                  ? ({ backdropFilter: visualStyle.surfaces.webBackdropBlur } as any)
                  : {}),
              },
            ]}
          >
            <Text style={{ fontSize: 32, alignSelf: 'center', marginBottom: 8 }}>
              {welcomeContent.emoji}
            </Text>
            <Text
              style={[
                styles.welcomeTitle,
                {
                  color: activeRelic === 'none' ? colors.primary : activeColor,
                  fontFamily: visualStyle.fonts.display,
                },
              ]}
            >
              {welcomeContent.title}
            </Text>
            <Text style={[styles.welcomeSubtitle, { color: colors.textSecondary }]}>
              {welcomeContent.subtitle}
            </Text>

            {/* Aviso caso não tenha chave */}
            {isMissingKey && (
              <TouchableOpacity
                onPress={() => setConfigModalVisible(true)}
                style={styles.keyNotice}
              >
                <Ionicons name="information-circle" size={16} color="#3B82F6" />
                <Text style={{ color: '#3B82F6', fontSize: 11.5, fontWeight: '700', flex: 1 }}>
                  Dica: Toque aqui para adicionar sua chave 100% gratuita do Google Gemini em 30 segundos!
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Sugestões Rápidas */}
          <Text style={[styles.quickPromptHeader, { color: colors.textMuted }]}>
            Sugestões para começar:
          </Text>
          <View style={styles.quickPromptsWrap}>
            {activeQuickPrompts.map((prompt, index) => (
              <TouchableOpacity
                key={index}
                onPress={() => handleSendMessage(prompt)}
                style={[
                  styles.quickPromptBtn,
                  {
                    backgroundColor: visualStyle.surfaces.cardBg,
                    borderColor: colors.border,
                    borderRadius: visualStyle.radii.button,
                    ...(Platform.OS === 'web' && visualStyle.surfaces.webBackdropBlur
                      ? ({ backdropFilter: visualStyle.surfaces.webBackdropBlur } as any)
                      : {}),
                  },
                ]}
              >
                <Ionicons name="help-circle-outline" size={14} color={activeColor} />
                <Text style={[styles.quickPromptText, { color: colors.text }]}>{prompt}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      ) : (
        <View style={{ flex: 1, position: 'relative' }}>
          <FlatList
            testID="oracle-messages-list"
            ref={flatListRef}
            data={messages}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <AiChatMessageItem
                message={item}
                activeRelic={activeRelic}
                isAnfitriaoActive={activeRelic === 'anfitriao'}
                onOpenBook={handleOpenBook}
                onOpenEntity={handleOpenEntity}
                onRollDice={handleRollDice}
                onNavigateTab={handleNavigateTab}
                onSpeak={handleToggleSpeak}
                isSpeakingThis={speakingMessageId === item.id}
              />
            )}
            contentContainerStyle={{ paddingVertical: 12, paddingBottom: 24 }}
            scrollEventThrottle={16}
            onScroll={handleMessagesScroll}
            onContentSizeChange={() => {
              if (isNearBottomRef.current) {
                flatListRef.current?.scrollToEnd({ animated: false });
              }
            }}
            ListFooterComponent={
              isLoading ? (
                <View style={styles.typingRow}>
                  <View
                    style={[
                      styles.typingAvatar,
                      {
                        backgroundColor: activeRelic === 'none' ? colors.primarySoft : currentRelicMeta.accentBg,
                        borderColor: activeColor,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 15 }}>{currentRelicMeta.emoji}</Text>
                  </View>
                  <View
                    style={[
                      styles.typingBubble,
                      {
                        backgroundColor: colors.surface,
                        borderColor: activeRelic === 'none' ? colors.border : activeColor,
                      },
                    ]}
                  >
                    <ActivityIndicator
                      size="small"
                      color={activeColor}
                    />
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '700',
                        color: activeColor,
                      }}
                    >
                      {typingText}
                    </Text>
                  </View>
                </View>
              ) : undefined
            }
          />
          {showScrollToBottom && (
            <TouchableOpacity
              testID="oracle-scroll-to-bottom-btn"
              onPress={handleScrollToBottom}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Ir para o fim da conversa"
              style={[
                styles.scrollToBottomBtn,
                {
                  backgroundColor: activeColor,
                  borderColor: colors.border,
                },
              ]}
            >
              <Ionicons name="arrow-down" size={14} color={scrollBtnContrastText} />
              <Text style={[styles.scrollToBottomText, { color: scrollBtnContrastText }]}>
                Ir para o fim
              </Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* INDICADOR SE O CHAT ESTIVER VAZIO E ENVIANDO PRIMEIRO PROMPT */}
      {messages.length === 0 && isLoading && (
        <View style={styles.typingRow}>
          <View
            style={[
              styles.typingAvatar,
              {
                backgroundColor: activeRelic === 'none' ? colors.primarySoft : currentRelicMeta.accentBg,
                borderColor: activeColor,
              },
            ]}
          >
            <Text style={{ fontSize: 15 }}>{currentRelicMeta.emoji}</Text>
          </View>
          <View
            style={[
              styles.typingBubble,
              {
                backgroundColor: colors.surface,
                borderColor: activeRelic === 'none' ? colors.border : activeColor,
              },
            ]}
          >
            <ActivityIndicator
              size="small"
              color={activeColor}
            />
            <Text
              style={{
                fontSize: 12,
                fontWeight: '700',
                color: activeColor,
              }}
            >
              {typingText}
            </Text>
          </View>
        </View>
      )}

      {/* STATUS / AVISOS DE VOZ (STT & TTS) */}
      {isListening && (
        <View style={[styles.voiceStatusBanner, { backgroundColor: '#DC2626', borderTopColor: '#B91C1C' }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
            <Ionicons name="radio" size={14} color="#FFFFFF" />
            <Text style={{ color: '#FFFFFF', fontSize: 11.5, fontWeight: '700' }} numberOfLines={1}>
              🎙️ Ouvindo comando de voz... (toque no microfone para parar)
            </Text>
          </View>
        </View>
      )}

      {speakingMessageId && (
        <View style={[styles.voiceStatusBanner, { backgroundColor: '#312E81', borderTopColor: '#4338CA' }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
            <Ionicons name="volume-high" size={14} color="#A5B4FC" />
            <Text style={{ color: '#FFFFFF', fontSize: 11.5, fontWeight: '700' }} numberOfLines={1}>
              🔊 G.L.I.T.C.H. transmitindo resposta em áudio...
            </Text>
          </View>
          <TouchableOpacity onPress={handleStopSpeaking} style={styles.voiceBannerAction}>
            <Text style={{ color: '#A5B4FC', fontSize: 11, fontWeight: '800' }}>Parar</Text>
          </TouchableOpacity>
        </View>
      )}

      {voiceNotice && (
        <View style={[styles.voiceStatusBanner, { backgroundColor: '#78350F', borderTopColor: '#D97706' }]}>
          <Ionicons name="warning" size={14} color="#FDE68A" />
          <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '600', flex: 1 }}>{voiceNotice}</Text>
        </View>
      )}

      {/* BARRA DE ENTRADA DE MENSAGEM */}
      <View
        style={[
          styles.inputContainer,
          {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            paddingBottom: bottomInset,
          },
        ]}
      >
        <TextInput
          ref={inputRef}
          style={[
            styles.textInput,
            {
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.border,
              color: colors.text,
            },
          ]}
          placeholder={isListening ? 'Ouvindo comando de voz...' : inputPlaceholder}
          placeholderTextColor={colors.textMuted}
          value={inputText}
          onChangeText={setInputText}
          onKeyPress={(e: any) => {
            if (Platform.OS === 'web' && e.nativeEvent?.key === 'Enter' && !e.nativeEvent?.shiftKey) {
              e.preventDefault?.();
              handleSendMessage();
            }
          }}
          multiline
          maxLength={1000}
        />

        {/* Botão de Microfone (Speech-to-Text) */}
        <TouchableOpacity
          testID="voice-mic-button"
          onPress={handleToggleVoiceInput}
          style={[
            styles.micBtn,
            {
              backgroundColor: isListening ? '#DC2626' : colors.surfaceElevated,
              borderColor: isListening ? '#B91C1C' : colors.border,
            },
          ]}
          accessibilityLabel={isListening ? 'Parar gravação de voz' : 'Comando de voz'}
        >
          <Ionicons
            name={isListening ? 'radio-button-on' : 'mic'}
            size={18}
            color={isListening ? '#FFFFFF' : (config.voiceEnabled ? activeColor : colors.textMuted)}
          />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => handleSendMessage()}
          disabled={!inputText.trim() || isLoading}
          style={[
            styles.sendBtn,
            {
              backgroundColor:
                !inputText.trim() || isLoading
                  ? colors.surfaceElevated
                  : activeColor,
            },
          ]}
        >
          <Ionicons
            name="send"
            size={18}
            color={!inputText.trim() || isLoading ? colors.textMuted : '#FFFFFF'}
          />
        </TouchableOpacity>
      </View>

      {/* MODAL DE CONVERSAS */}
      <AiConversationsModal
        visible={conversationsModalVisible}
        conversations={conversationsStore.conversations}
        activeConversationId={conversationsStore.activeConversationId}
        onSelectConversation={handleSelectConversation}
        onCreateConversation={handleCreateConversation}
        onRenameConversation={handleRenameConversation}
        onDeleteConversation={handleDeleteConversation}
        onClose={() => setConversationsModalVisible(false)}
      />

      {/* MODAL DE CONFIGURAÇÃO */}
      <AiConfigModal
        visible={configModalVisible}
        config={config}
        onSave={saveConfig}
        onClose={() => setConfigModalVisible(false)}
      />

      {/* VISUALIZADOR DE PDF INTEGRADO */}
      <PdfViewerModal
        visible={readerModalVisible}
        book={selectedBook}
        initialPage={selectedPageNumber}
        initialMode={isPdfServerConfigured() ? 'pdf_scroll' : 'text'}
        onClose={() => setReaderModalVisible(false)}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 8,
    borderBottomWidth: 1,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: {
    fontSize: 15.5,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  headerSubtitle: {
    fontSize: 10.5,
    marginTop: 1,
  },
  headerElementBadge: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
    borderWidth: 1,
  },
  headerElementBadgeText: {
    fontSize: 9,
    fontWeight: '800',
  },
  headerIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  providerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  providerBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  threadBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 7,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 9,
    borderWidth: 1,
  },
  threadSelectorBtn: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  threadTitleText: {
    fontSize: 11.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  threadCountPill: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 5,
    borderWidth: 1,
  },
  threadCountText: {
    fontSize: 9.5,
    fontWeight: '800',
  },
  threadMsgCountText: {
    fontSize: 9.5,
    fontWeight: '700',
  },
  newThreadQuickBtn: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollToBottomBtn: {
    position: 'absolute',
    right: 14,
    bottom: 14,
    zIndex: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.28,
    shadowRadius: 6,
    elevation: 6,
  },
  scrollToBottomText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  personaFilterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  relicSelectorRow: {
    marginTop: 8,
  },
  relicScrollContent: {
    gap: 6,
    paddingVertical: 2,
  },
  relicChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },
  relicChipText: {
    fontSize: 11,
  },
  roleplayBarRow: {
    marginTop: 6,
  },
  roleplayTogglePill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  roleplayToggleTitle: {
    fontSize: 11,
    fontWeight: '700',
    flex: 1,
  },
  roleplayToggleAction: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  roleplayToggleActionText: {
    fontSize: 10,
    fontWeight: '800',
  },
  secondaryPersonaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 5,
  },
  secondaryPersonaLabel: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  secondaryPersonaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  agentSelectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
    flexWrap: 'wrap',
  },
  agentSelectorLabel: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  agentChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  emptyScroll: {
    flex: 1,
  },
  emptyContainer: {
    flexGrow: 1,
    padding: 16,
    paddingBottom: 28,
    justifyContent: 'flex-start',
  },
  welcomeCard: {
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 16,
    marginBottom: 16,
  },
  welcomeTitle: {
    fontSize: 14.5,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  welcomeSubtitle: {
    fontSize: 12,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
  keyNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    padding: 10,
    borderRadius: 8,
    marginTop: 12,
  },
  quickPromptHeader: {
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  quickPromptsWrap: {
    flexDirection: 'column',
    gap: 6,
  },
  quickPromptBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
  },
  quickPromptText: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  typingRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingHorizontal: 12,
    marginVertical: 6,
  },
  typingAvatar: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    marginTop: 2,
  },
  typingBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderTopLeftRadius: 4,
    borderWidth: 1.5,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 8,
    borderTopWidth: 1,
  },
  textInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    maxHeight: 100,
    minHeight: 40,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  voiceStatusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderTopWidth: 1,
    gap: 8,
  },
  voiceBannerAction: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
});

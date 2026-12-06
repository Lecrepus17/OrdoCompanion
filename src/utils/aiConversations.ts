import {
  AiConversationThread,
  AiConversationsStore,
  AiMessage,
  MAX_CONVERSATIONS,
  MAX_MESSAGES_PER_CONVERSATION,
  ParanormalRelic,
} from '../types/ai';

export const DEFAULT_CONVERSATION_TITLE = 'Nova Conversa';
export const SCROLL_TO_BOTTOM_THRESHOLD_PX = 120;
export const MAX_CONVERSATION_TITLE_LENGTH = 60;
const AUTO_TITLE_MAX_LENGTH = 44;

function generateConversationId(): string {
  return `conv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Mantém no máximo as últimas MAX_MESSAGES_PER_CONVERSATION (100) mensagens.
 */
export function clampConversationMessages(messages: AiMessage[]): AiMessage[] {
  if (!Array.isArray(messages)) return [];
  if (messages.length <= MAX_MESSAGES_PER_CONVERSATION) {
    return messages;
  }
  return messages.slice(messages.length - MAX_MESSAGES_PER_CONVERSATION);
}

/**
 * Deriva um título curto e legível a partir do texto inicial do usuário.
 */
export function deriveConversationTitle(
  text: string,
  fallback: string = DEFAULT_CONVERSATION_TITLE
): string {
  const normalized = (text || '').replace(/\s+/g, ' ').trim();
  if (!normalized) return fallback;
  if (normalized.length <= AUTO_TITLE_MAX_LENGTH) return normalized;
  return `${normalized.slice(0, AUTO_TITLE_MAX_LENGTH - 1).trimEnd()}…`;
}

export interface CreateConversationOptions {
  id?: string;
  title?: string;
  messages?: AiMessage[];
  relicPersona?: ParanormalRelic;
  agentId?: string | null;
  now?: string;
}

/**
 * Cria uma nova thread de conversa com valores padrão normalizados.
 */
export function createConversationThread(
  options: CreateConversationOptions = {}
): AiConversationThread {
  const now = options.now || new Date().toISOString();
  const rawTitle = (options.title || '').trim().slice(0, MAX_CONVERSATION_TITLE_LENGTH);
  return {
    id: options.id || generateConversationId(),
    title: rawTitle || DEFAULT_CONVERSATION_TITLE,
    messages: clampConversationMessages(options.messages || []),
    createdAt: now,
    updatedAt: now,
    relicPersona: options.relicPersona,
    agentId: options.agentId ?? null,
  };
}

function normalizeSingleThread(raw: any, index: number): AiConversationThread | null {
  if (!raw || typeof raw !== 'object') return null;
  const now = new Date().toISOString();
  const id =
    typeof raw.id === 'string' && raw.id.trim().length > 0
      ? raw.id.trim()
      : `conv_restored_${index}_${Date.now()}`;
  const messages = Array.isArray(raw.messages)
    ? clampConversationMessages(raw.messages.filter((m: any) => m && typeof m === 'object' && typeof m.content === 'string'))
    : [];
  const rawTitle = typeof raw.title === 'string' ? raw.title.trim().slice(0, MAX_CONVERSATION_TITLE_LENGTH) : '';
  const firstUserMsg = messages.find((m) => m.role === 'user');
  const title = rawTitle || (firstUserMsg ? deriveConversationTitle(firstUserMsg.content) : DEFAULT_CONVERSATION_TITLE);

  return {
    id,
    title,
    messages,
    createdAt: typeof raw.createdAt === 'string' && raw.createdAt ? raw.createdAt : now,
    updatedAt: typeof raw.updatedAt === 'string' && raw.updatedAt ? raw.updatedAt : now,
    relicPersona: typeof raw.relicPersona === 'string' ? (raw.relicPersona as ParanormalRelic) : undefined,
    agentId: typeof raw.agentId === 'string' ? raw.agentId : raw.agentId === null ? null : undefined,
  };
}

/**
 * Normaliza o armazenamento multi-conversas, migrando histórico legado v1 quando aplicável.
 */
export function normalizeConversationsStore(
  rawStore: unknown,
  legacyHistory?: AiMessage[] | null
): { store: AiConversationsStore; migratedFromLegacy: boolean } {
  if (rawStore && typeof rawStore === 'object') {
    const candidate = rawStore as Partial<AiConversationsStore>;
    if (Array.isArray(candidate.conversations) && candidate.conversations.length > 0) {
      const normalizedThreads = candidate.conversations
        .map((t, idx) => normalizeSingleThread(t, idx))
        .filter((t): t is AiConversationThread => Boolean(t))
        .slice(0, MAX_CONVERSATIONS);

      if (normalizedThreads.length > 0) {
        const hasActive =
          typeof candidate.activeConversationId === 'string' &&
          normalizedThreads.some((t) => t.id === candidate.activeConversationId);

        return {
          store: {
            activeConversationId: hasActive
              ? (candidate.activeConversationId as string)
              : normalizedThreads[0].id,
            conversations: normalizedThreads,
          },
          migratedFromLegacy: false,
        };
      }
    }
  }

  const validLegacyMessages = Array.isArray(legacyHistory)
    ? clampConversationMessages(
        legacyHistory.filter((m) => m && typeof m === 'object' && typeof m.content === 'string')
      )
    : [];

  if (validLegacyMessages.length > 0) {
    const firstUserMsg = validLegacyMessages.find((m) => m.role === 'user');
    const migratedThread = createConversationThread({
      id: 'conv_legacy_migrated',
      title: firstUserMsg ? deriveConversationTitle(firstUserMsg.content) : 'Histórico Migrado',
      messages: validLegacyMessages,
    });
    return {
      store: {
        activeConversationId: migratedThread.id,
        conversations: [migratedThread],
      },
      migratedFromLegacy: true,
    };
  }

  const defaultThread = createConversationThread({
    id: 'conv_default_1',
    title: DEFAULT_CONVERSATION_TITLE,
    messages: [],
  });

  return {
    store: {
      activeConversationId: defaultThread.id,
      conversations: [defaultThread],
    },
    migratedFromLegacy: false,
  };
}

export function canCreateConversation(conversations: AiConversationThread[]): boolean {
  return Array.isArray(conversations) && conversations.length < MAX_CONVERSATIONS;
}

export function addConversation(
  store: AiConversationsStore,
  options: CreateConversationOptions = {}
): { store: AiConversationsStore; created: AiConversationThread | null; limitReached: boolean } {
  if (!canCreateConversation(store.conversations)) {
    return { store, created: null, limitReached: true };
  }
  const created = createConversationThread(options);
  return {
    store: {
      activeConversationId: created.id,
      conversations: [created, ...store.conversations],
    },
    created,
    limitReached: false,
  };
}

export function renameConversation(
  store: AiConversationsStore,
  id: string,
  newTitle: string
): AiConversationsStore {
  const cleaned = (newTitle || '').trim().slice(0, MAX_CONVERSATION_TITLE_LENGTH);
  if (!cleaned) return store;
  const now = new Date().toISOString();
  return {
    ...store,
    conversations: store.conversations.map((conv) =>
      conv.id === id ? { ...conv, title: cleaned, updatedAt: now } : conv
    ),
  };
}

export function deleteConversation(
  store: AiConversationsStore,
  id: string
): AiConversationsStore {
  const remaining = store.conversations.filter((conv) => conv.id !== id);
  if (remaining.length === 0) {
    const fallbackThread = createConversationThread({
      title: DEFAULT_CONVERSATION_TITLE,
      messages: [],
    });
    return {
      activeConversationId: fallbackThread.id,
      conversations: [fallbackThread],
    };
  }

  const nextActiveId =
    store.activeConversationId === id || !remaining.some((c) => c.id === store.activeConversationId)
      ? remaining[0].id
      : store.activeConversationId;

  return {
    activeConversationId: nextActiveId,
    conversations: remaining,
  };
}

export function updateConversationMessages(
  store: AiConversationsStore,
  id: string,
  messages: AiMessage[],
  extra?: { relicPersona?: ParanormalRelic; agentId?: string | null }
): AiConversationsStore {
  const clamped = clampConversationMessages(messages);
  const now = new Date().toISOString();
  const firstUserMsg = clamped.find((m) => m.role === 'user');

  return {
    ...store,
    conversations: store.conversations.map((conv) => {
      if (conv.id !== id) return conv;
      const hasDefaultTitle = !conv.title || conv.title.trim() === DEFAULT_CONVERSATION_TITLE;
      const nextTitle =
        hasDefaultTitle && firstUserMsg
          ? deriveConversationTitle(firstUserMsg.content)
          : conv.title;

      return {
        ...conv,
        title: nextTitle,
        messages: clamped,
        updatedAt: now,
        ...(extra?.relicPersona !== undefined ? { relicPersona: extra.relicPersona } : {}),
        ...(extra?.agentId !== undefined ? { agentId: extra.agentId } : {}),
      };
    }),
  };
}

export function clearConversationMessages(
  store: AiConversationsStore,
  id: string
): AiConversationsStore {
  const now = new Date().toISOString();
  return {
    ...store,
    conversations: store.conversations.map((conv) =>
      conv.id === id ? { ...conv, messages: [], updatedAt: now } : conv
    ),
  };
}

/**
 * Determina se o botão flutuante "Ir para o fim" deve ficar visível com base nas métricas de scroll.
 */
export function shouldShowScrollToBottomButton(
  contentHeight: number,
  layoutHeight: number,
  offsetY: number,
  threshold: number = SCROLL_TO_BOTTOM_THRESHOLD_PX
): boolean {
  if (contentHeight <= 0 || layoutHeight <= 0) return false;
  const distanceFromBottom = contentHeight - (offsetY + layoutHeight);
  return distanceFromBottom > threshold;
}

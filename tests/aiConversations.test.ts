import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  AiMessage,
  MAX_CONVERSATIONS,
  MAX_MESSAGES_PER_CONVERSATION,
} from '../src/types/ai';
import {
  addConversation,
  canCreateConversation,
  clampConversationMessages,
  clearConversationMessages,
  createConversationThread,
  DEFAULT_CONVERSATION_TITLE,
  deleteConversation,
  deriveConversationTitle,
  normalizeConversationsStore,
  renameConversation,
  SCROLL_TO_BOTTOM_THRESHOLD_PX,
  shouldShowScrollToBottomButton,
  updateConversationMessages,
} from '../src/utils/aiConversations';

function makeMsg(index: number, role: 'user' | 'assistant' = 'user'): AiMessage {
  return {
    id: `msg_${index}`,
    role,
    content: `Mensagem de teste ${index}`,
    timestamp: '12:00',
  };
}

describe('Motor de Múltiplas Conversas G.L.I.T.C.H. (aiConversations.ts)', () => {
  it('deve inicializar com uma conversa padrão quando storage e legado estão vazios', () => {
    const { store, migratedFromLegacy } = normalizeConversationsStore(null, null);
    assert.equal(migratedFromLegacy, false);
    assert.equal(store.conversations.length, 1);
    assert.equal(store.activeConversationId, store.conversations[0].id);
    assert.equal(store.conversations[0].title, DEFAULT_CONVERSATION_TITLE);
    assert.deepEqual(store.conversations[0].messages, []);
  });

  it('deve migrar histórico legado v1 gerando título a partir da primeira mensagem do usuário', () => {
    const legacy: AiMessage[] = [
      { id: '1', role: 'user', content: 'Como funciona o ritual Descarnar em combate?', timestamp: '10:00' },
      { id: '2', role: 'assistant', content: 'Causa dano de Sangue contínuo.', timestamp: '10:01' },
    ];

    const { store, migratedFromLegacy } = normalizeConversationsStore(null, legacy);
    assert.equal(migratedFromLegacy, true);
    assert.equal(store.conversations.length, 1);
    assert.equal(store.conversations[0].id, 'conv_legacy_migrated');
    assert.equal(store.conversations[0].messages.length, 2);
    assert.match(store.conversations[0].title, /Como funciona o ritual Descarnar/i);
  });

  it('deve respeitar o teto máximo de 100 mensagens por conversa e 8 conversas', () => {
    const tooManyMessages = Array.from({ length: 130 }, (_, i) => makeMsg(i + 1));
    const clamped = clampConversationMessages(tooManyMessages);
    assert.equal(clamped.length, MAX_MESSAGES_PER_CONVERSATION);
    assert.equal(clamped[0].id, 'msg_31');
    assert.equal(clamped[99].id, 'msg_130');

    const tenThreads = Array.from({ length: 10 }, (_, i) =>
      createConversationThread({ id: `c_${i + 1}`, title: `Conversa ${i + 1}`, messages: tooManyMessages })
    );
    const { store } = normalizeConversationsStore({
      activeConversationId: 'c_2',
      conversations: tenThreads,
    });
    assert.equal(store.conversations.length, MAX_CONVERSATIONS);
    assert.equal(store.activeConversationId, 'c_2');
    assert.equal(store.conversations[0].messages.length, MAX_MESSAGES_PER_CONVERSATION);
  });

  it('deve criar, renomear, atualizar mensagens, limpar e excluir conversas corretamente', () => {
    let { store } = normalizeConversationsStore(null);
    assert.equal(canCreateConversation(store.conversations), true);

    const added = addConversation(store, { title: 'Investigação Mansão' });
    assert.equal(added.limitReached, false);
    assert.ok(added.created);
    store = added.store;
    assert.equal(store.conversations.length, 2);
    assert.equal(store.activeConversationId, added.created!.id);

    // Renomear
    store = renameConversation(store, added.created!.id, '   Operação Mansão Endiabrada   ');
    assert.equal(
      store.conversations.find((c) => c.id === added.created!.id)?.title,
      'Operação Mansão Endiabrada'
    );

    // Auto-título na thread padrão ao enviar primeira mensagem do usuário
    const defaultId = store.conversations[1].id;
    store = updateConversationMessages(store, defaultId, [
      { id: 'u1', role: 'user', content: 'Quais as regras de Sanidade e Loucura?', timestamp: '14:00' },
    ]);
    assert.equal(
      store.conversations.find((c) => c.id === defaultId)?.title,
      'Quais as regras de Sanidade e Loucura?'
    );

    // Limpar apenas a conversa ativa não apaga as outras
    store = updateConversationMessages(store, added.created!.id, [makeMsg(1)]);
    store = clearConversationMessages(store, added.created!.id);
    assert.equal(store.conversations.find((c) => c.id === added.created!.id)?.messages.length, 0);
    assert.equal(store.conversations.find((c) => c.id === defaultId)?.messages.length, 1);

    // Excluir conversa ativa redireciona para outra existente
    store = deleteConversation(store, added.created!.id);
    assert.equal(store.conversations.length, 1);
    assert.equal(store.activeConversationId, defaultId);

    // Excluir a última conversa cria uma nova vazia
    store = deleteConversation(store, defaultId);
    assert.equal(store.conversations.length, 1);
    assert.equal(store.conversations[0].title, DEFAULT_CONVERSATION_TITLE);
    assert.equal(store.conversations[0].messages.length, 0);
  });

  it('deve bloquear criação quando atingir o limite de 8 conversas', () => {
    let { store } = normalizeConversationsStore(null);
    for (let i = 1; i < MAX_CONVERSATIONS; i++) {
      const res = addConversation(store, { title: `Thread ${i + 1}` });
      assert.equal(res.limitReached, false);
      store = res.store;
    }

    assert.equal(store.conversations.length, MAX_CONVERSATIONS);
    assert.equal(canCreateConversation(store.conversations), false);

    const blocked = addConversation(store, { title: 'Thread 9' });
    assert.equal(blocked.limitReached, true);
    assert.equal(blocked.created, null);
    assert.equal(blocked.store.conversations.length, MAX_CONVERSATIONS);
  });

  it('deriveConversationTitle deve truncar textos longos com reticências', () => {
    const longText = 'Explique detalhadamente como calcular o dano crítico de uma Katana com maldição Sanguinária';
    const derived = deriveConversationTitle(longText);
    assert.ok(derived.length <= 44);
    assert.ok(derived.endsWith('…'));
  });

  it('shouldShowScrollToBottomButton deve respeitar o limiar de distância do fim', () => {
    assert.equal(shouldShowScrollToBottomButton(0, 500, 0), false);
    assert.equal(shouldShowScrollToBottomButton(2000, 500, 1450), false);
    assert.equal(
      shouldShowScrollToBottomButton(2000, 500, 2000 - 500 - SCROLL_TO_BOTTOM_THRESHOLD_PX),
      false
    );
    assert.equal(
      shouldShowScrollToBottomButton(2000, 500, 2000 - 500 - SCROLL_TO_BOTTOM_THRESHOLD_PX - 1),
      true
    );
  });
});

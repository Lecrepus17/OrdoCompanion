import './setup';
import test, { describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import React, { act } from 'react';
import OracleScreen from '../src/app/(tabs)/oracle';
import { AiChatMessageItem } from '../src/components/AiChatMessageItem';
import { AiConfigModal } from '../src/components/AiConfigModal';
import { AI_STORAGE_KEYS, DEFAULT_AI_CONFIG } from '../src/types/ai';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  renderWithProviders,
  cleanup,
  fireClick,
  changeInputText,
} from './frontendTestUtils';
import { resetMockStorage, setMobilePlatform, setMockWindowConfirm } from './setup';

describe('Frontend - Tela do Oráculo G.L.I.T.C.H. (oracle.tsx)', () => {
  beforeEach(async () => {
    await cleanup();
  });

  afterEach(async () => {
    await cleanup();
  });

  test('deve renderizar o cabeçalho do G.L.I.T.C.H., seletor de Relíquias e prompts rápidos na Web', async () => {
    const { getByText, queryByText, getByPlaceholder } = await renderWithProviders(
      <OracleScreen />,
      { mobile: false }
    );

    // Título do assistente
    assert.ok(getByText('G.L.I.T.C.H.'));
    // Chips de seleção rápida de Relíquias
    assert.ok(queryByText('Anfitrião'));
    assert.ok(queryByText('Magistrada'));
    assert.ok(queryByText('Deus da Morte'));
    assert.ok(queryByText('Diabo'));
    assert.ok(queryByText('Aleatório'));
    // Input de mensagem
    assert.ok(getByPlaceholder(/Pergunte sobre regras, livros ou o aplicativo/i));
  });

  test('deve renderizar perfeitamente no ambiente Celular (Android e iOS) com teclado adaptado', async () => {
    const { getByText, queryByText } = await renderWithProviders(<OracleScreen />, {
      mobile: 'ios',
    });

    assert.ok(getByText('G.L.I.T.C.H.'));
    assert.ok(queryByText('Anfitrião'));
    assert.ok(queryByText('Magistrada'));
  });

  test('deve alternar a persona de Relíquia ao clicar nos chips seletores', async () => {
    const { getByText, queryByText } = await renderWithProviders(<OracleScreen />);

    // Clica no chip do Anfitrião
    const anfitriaoChip = getByText('Anfitrião');
    assert.ok(anfitriaoChip);
    await fireClick(anfitriaoChip);

    // Deve atualizar o título do cabeçalho para O Anfitrião e exibir Energia
    assert.ok(queryByText(/O Anfitrião/i));
    assert.ok(queryByText(/Energia/i));

    // Agora clica no chip da Magistrada
    const magistradaChip = getByText('Magistrada');
    assert.ok(magistradaChip);
    await fireClick(magistradaChip);

    // Deve atualizar para A Magistrada e Conhecimento
    assert.ok(queryByText(/A Magistrada/i));
    assert.ok(queryByText(/Conhecimento/i));
  });

  test('deve abrir o modal de configurações de IA ao clicar no ícone de configurações', async () => {
    const { container, queryByText } = await renderWithProviders(<OracleScreen />);

    const settingsIcon = container.querySelector('[data-testid="settings-outline"]');
    assert.ok(settingsIcon);
    const settingsBtn = settingsIcon.closest('div[role="button"]') || settingsIcon.parentElement;
    if (settingsBtn) {
      await fireClick(settingsBtn);
      assert.ok(queryByText(/Configuração do G\.L\.I\.T\.C\.H\.|100% Gratuito/i));
    }
  });

  test('deve permitir enviar mensagem através dos atalhos rápidos e exibir resposta', async () => {
    const { getByText, queryByText, container } = await renderWithProviders(<OracleScreen />);

    // Clica em um prompt rápido sugerido
    const promptBtn = getByText(/Como funciona teste de atributo e penalidade/i);
    assert.ok(promptBtn);
    await fireClick(promptBtn);

    // A mensagem do usuário deve entrar no chat
    assert.ok(queryByText(/Como funciona teste de atributo e penalidade/i));
  });

  test('deve indicar Chave Padrão do Sistema Ativa no modal sem exibir o valor da chave', async () => {
    const origKey = process.env.EXPO_PUBLIC_DEFAULT_GEMINI_API_KEY;
    try {
      process.env.EXPO_PUBLIC_DEFAULT_GEMINI_API_KEY = 'AIzaSyChaveSecretaDoDesenvolvedor';
      const { container, queryByText } = await renderWithProviders(<OracleScreen />);

      const settingsIcon = container.querySelector('[data-testid="settings-outline"]');
      const settingsBtn = settingsIcon?.closest('div[role="button"]') || settingsIcon?.parentElement;
      if (settingsBtn) {
        await fireClick(settingsBtn);
        assert.ok(queryByText(/Chave Padrão do Sistema Ativa/i));
        // A chave secreta bruta NUNCA deve ser exibida no valor visível de nenhum input
        const leakedInput = container.querySelector('input[value="AIzaSyChaveSecretaDoDesenvolvedor"]');
        assert.equal(leakedInput, null);
      }
    } finally {
      process.env.EXPO_PUBLIC_DEFAULT_GEMINI_API_KEY = origKey;
    }
  });

  test('AiChatMessageItem deve renderizar fontes e ações minimizadas por padrão e expandir ao clicar', async () => {
    const mockMessage: any = {
      id: 'msg_1',
      role: 'assistant',
      content: 'Aqui está a explicação sobre o ritual de Cicatrização.',
      timestamp: '18:30',
      relicPersona: 'anfitriao',
      citations: [
        {
          bookId: 'livro_base',
          bookTitle: 'Livro Base',
          pageNumber: 120,
          section: 'Rituais',
        },
      ],
      suggestedActions: [
        {
          type: 'roll_dice',
          label: 'Rolar 3d8+3',
          payload: { formula: '3d8+3' },
        },
      ],
    };

    let openedBook = '';
    let openedPage = 0;
    let rolledFormula = '';

    const { getByText, queryByText } = await renderWithProviders(
      <AiChatMessageItem
        message={mockMessage}
        onOpenBook={(b, p) => {
          openedBook = b;
          openedPage = p;
        }}
        onOpenEntity={() => {}}
        onRollDice={(f) => {
          rolledFormula = f;
        }}
        onNavigateTab={() => {}}
      />
    );

    // Por padrão, deve estar minimizado: exibe o botão "Exibir" e o resumo
    assert.ok(queryByText(/1 Fonte • 1 Ação Rápida/i));
    const expandBtn = getByText('Exibir');
    assert.ok(expandBtn);

    // O card de leitura detalhado e a ação ainda não devem estar visíveis
    assert.equal(queryByText(/Página 120 • Rituais/i), null);
    assert.equal(queryByText(/Rolar 3d8\+3/i), null);

    // Ao clicar em "Exibir", deve expandir
    await fireClick(expandBtn);

    // Agora o card do livro e o botão de rolagem devem estar visíveis
    assert.ok(queryByText(/Página 120 • Rituais/i));
    assert.ok(queryByText(/Rolar 3d8\+3/i));
    assert.ok(queryByText('Ocultar'));

    // Ao clicar no botão de rolagem, deve disparar a ação
    const rollBtn = getByText(/Rolar 3d8\+3/i);
    await fireClick(rollBtn);
    assert.equal(rolledFormula, '3d8+3');

    // Ao clicar em "Ocultar", deve recolher novamente
    const hideBtn = getByText('Ocultar');
    await fireClick(hideBtn);
    assert.equal(queryByText(/Página 120 • Rituais/i), null);
    assert.ok(queryByText('Exibir'));
  });

  test('AiChatMessageItem deve renderizar fórmulas de dano limpas sem código LaTeX ou tags coladas na tela', async () => {
    const mockMessage: any = {
      id: 'msg_math_1',
      role: 'assistant',
      content: `Cálculo de Dano Crítico (x3):
$$(\\text{Dano Base Modificado: } 3d8 + 2) \\times 3$$
$$\\text{Dano Final Brutal: } 9d8+6$$ [Aba: dice]`,
      timestamp: '18:35',
      relicPersona: 'diabo',
    };

    const { queryByText } = await renderWithProviders(
      <AiChatMessageItem
        message={mockMessage}
        onOpenBook={() => {}}
        onOpenEntity={() => {}}
        onRollDice={() => {}}
        onNavigateTab={() => {}}
      />
    );

    // O texto deve estar legível
    assert.ok(queryByText(/Dano Base Modificado: 3d8 \+ 2/i));
    assert.ok(queryByText(/Dano Final Brutal: 9d8\+6/i));

    // NUNCA deve conter código cru de LaTeX nem Rolador de Dados colado
    assert.equal(queryByText(/\$\$/), null);
    assert.equal(queryByText(/\\text/), null);
    assert.equal(queryByText(/9d8\+6 Rolador de Dados/), null);
  });

  test('OracleScreen deve permitir alternar entre Deus da Morte, Diabo e Aleatório', async () => {
    const { getByText, queryByText } = await renderWithProviders(<OracleScreen />);

    // Clica no chip do Deus da Morte
    const morteChip = getByText('Deus da Morte');
    assert.ok(morteChip);
    await fireClick(morteChip);
    assert.ok(queryByText(/O Deus da Morte/i));
    assert.ok(queryByText(/Morte/i));

    // Clica no chip do Diabo
    const diaboChip = getByText('Diabo');
    assert.ok(diaboChip);
    await fireClick(diaboChip);
    assert.ok(queryByText(/O Diabo/i));
    assert.ok(queryByText(/Sangue/i));

    // Clica no chip do Aleatório
    const aleatorioChip = getByText('Aleatório');
    assert.ok(aleatorioChip);
    await fireClick(aleatorioChip);
    assert.ok(queryByText(/Aleatório/i));
  });

  test('OracleScreen deve permitir alternar para Árbitro Rápido, Senhor Veríssimo e Co-Mestre atualizando prompts rápidos', async () => {
    const { getByText, queryByText, container } = await renderWithProviders(<OracleScreen />);

    // Clica no chip do Árbitro Rápido
    const arbitroChip = getByText('Árbitro Rápido');
    assert.ok(arbitroChip);
    await fireClick(arbitroChip);
    assert.ok(queryByText(/Árbitro Rápido/i));
    assert.ok(queryByText(/Juiz de Mesa/i));

    // Clica no chip do Senhor Veríssimo
    const verissimoChip = getByText('Senhor Veríssimo');
    assert.ok(verissimoChip);
    await fireClick(verissimoChip); 
    assert.ok(queryByText(/Senhor Veríssimo/i));
    assert.ok(queryByText(/Que a Realidade Não Se Curve!/i));

    // Clica no chip do Co-Mestre
    const coMestreChip = getByText('Co-Mestre');
    assert.ok(coMestreChip);
    await fireClick(coMestreChip);
    assert.ok(queryByText(/Co-Mestre/i));
    assert.ok(queryByText(/Suporte ao Narrador/i));
  });

  test('AiConfigModal deve renderizar controles de voz (STT, TTS, leitura automática e filtro militar)', async () => {
    let savedConfig: any = null;

    const { getByText, queryByText } = await renderWithProviders(
      <AiConfigModal
        visible={true}
        config={{
          ...DEFAULT_AI_CONFIG,
          voiceEnabled: true,
          voiceAutoRead: true,
          voiceMilitaryTone: true,
        }}
        onSave={(cfg) => {
          savedConfig = cfg;
        }}
        onClose={() => {}}
      />
    );

    // Seção de Comandos e Respostas por Voz
    assert.ok(queryByText(/Comandos e Respostas por Voz/i));
    assert.ok(queryByText(/Ativar Comando e Resposta por Voz/i));

    // Opções quando a voz está ativada
    assert.ok(queryByText(/Leitura Automática de Respostas \(TTS\)/i));
    assert.ok(queryByText(/Filtro de Tom & Estática Militar/i));
    assert.ok(queryByText(/Ouvir Prévia de Voz/i));

    // Clica em Salvar Configurações
    const saveBtn = getByText('Salvar Configurações');
    assert.ok(saveBtn);
    await fireClick(saveBtn);

    assert.ok(savedConfig);
    assert.equal(savedConfig.voiceEnabled, true);
    assert.equal(savedConfig.voiceAutoRead, true);
    assert.equal(savedConfig.voiceMilitaryTone, true);
  });

  test('OracleScreen deve renderizar o botão de microfone na barra de mensagem', async () => {
    const { container } = await renderWithProviders(<OracleScreen />);

    const micBtn = container.querySelector('[data-testid="voice-mic-button"]');
    assert.ok(micBtn, 'Botão de microfone deve estar presente na barra de mensagens');
  });

  test('OracleScreen deve ativar microfone nativo no Android e preencher o texto ditado', async () => {
    const origNative = (globalThis as any).ExpoSpeechRecognitionModule;
    const listeners = new Map<string, Set<(ev: any) => void>>();
    let emitDictationResult: (() => void) | null = null;

    (globalThis as any).ExpoSpeechRecognitionModule = {
      isRecognitionAvailable: () => true,
      requestPermissionsAsync: async () => ({ granted: true, status: 'granted' }),
      addListener: (eventName: string, handler: (ev: any) => void) => {
        if (!listeners.has(eventName)) listeners.set(eventName, new Set());
        listeners.get(eventName)!.add(handler);
        return {
          remove: () => {
            listeners.get(eventName)?.delete(handler);
          },
        };
      },
      start: () => {
        listeners.get('start')?.forEach((fn) => fn(null));
        emitDictationResult = () => {
          listeners.get('result')?.forEach((fn) =>
            fn({ isFinal: true, results: [{ transcript: 'Como conjurar Cicatrização?' }] })
          );
          listeners.get('end')?.forEach((fn) => fn(null));
        };
      },
      stop: () => {
        listeners.get('end')?.forEach((fn) => fn(null));
      },
      abort: () => {},
    };

    try {
      const { container, queryByText } = await renderWithProviders(<OracleScreen />, {
        mobile: 'android',
      });

      const micBtn = container.querySelector('[data-testid="voice-mic-button"]');
      assert.ok(micBtn, 'Botão de microfone deve existir no Android');

      await fireClick(micBtn!);

      assert.ok(emitDictationResult, 'Reconhecimento de voz nativo deve ter sido iniciado');
      assert.ok(queryByText(/Ouvindo comando de voz/i));

      await act(async () => {
        emitDictationResult?.();
      });

      const textarea = container.querySelector('textarea, input') as HTMLTextAreaElement | HTMLInputElement | null;
      assert.ok(textarea, 'Campo de texto deve existir');
      assert.equal(textarea!.value, 'Como conjurar Cicatrização?');
    } finally {
      (globalThis as any).ExpoSpeechRecognitionModule = origNative;
      setMobilePlatform('web');
    }
  });

  test('AiChatMessageItem deve renderizar o botão de Ouvir/Parar voz e acionar onSpeak', async () => {
    let spokenContent = '';
    let spokenId = '';

    const mockMessage: any = {
      id: 'msg_voice_test',
      role: 'assistant',
      content: 'Instrução tática do G.L.I.T.C.H.',
      timestamp: '19:00',
    };

    const { getByText, queryByText } = await renderWithProviders(
      <AiChatMessageItem
        message={mockMessage}
        onOpenBook={() => {}}
        onOpenEntity={() => {}}
        onRollDice={() => {}}
        onNavigateTab={() => {}}
        onSpeak={(content, id) => {
          spokenContent = content;
          spokenId = id;
        }}
        isSpeakingThis={false}
      />
    );

    const ouvirBtn = getByText('Ouvir');
    assert.ok(ouvirBtn);
    await fireClick(ouvirBtn);

    assert.equal(spokenContent, 'Instrução tática do G.L.I.T.C.H.');
    assert.equal(spokenId, 'msg_voice_test');
  });

  test('OracleScreen deve ocultar roleplay-mode-toggle no G.L.I.T.C.H. padrão e exibir ao selecionar Relíquia ou Personagem com padrão desativado', async () => {
    const { getByText, queryByText, queryByTestId } = await renderWithProviders(<OracleScreen />);

    // No G.L.I.T.C.H. padrão (especialista), o botão de roleplay livre não aparece
    assert.equal(queryByTestId('roleplay-mode-toggle'), null);

    // Seleciona Deus da Morte (Relíquia)
    const morteChip = getByText('Deus da Morte');
    await fireClick(morteChip);

    // Deve exibir o alternador com Compromisso com a Realidade (desativado por padrão)
    const toggleBtn = queryByTestId('roleplay-mode-toggle');
    assert.ok(toggleBtn, 'Botão roleplay-mode-toggle deve aparecer para Relíquias');
    assert.ok(queryByText(/Compromisso com a Realidade: Regras/i));
    assert.ok(queryByText(/Como funciona o envelhecimento e distorção temporal/i));

    // Ativa o Modo Roleplay Livre clicando no alternador
    await fireClick(toggleBtn!);

    assert.ok(queryByText(/Roleplay Livre Ativo \(Interpretação\)/i));
    assert.ok(queryByText(/tomar um café e conversar sobre a vida/i));

    // Desativa novamente voltando ao foco em regras
    await fireClick(queryByTestId('roleplay-mode-toggle')!);
    assert.ok(queryByText(/Compromisso com a Realidade: Regras/i));
  });

  test('AiConfigModal deve renderizar e persistir a opção Modo Roleplay Livre apenas para personas roleplay (desativado por padrão)', async () => {
    let savedConfig: any = null;

    const { getByText, queryByText, getByTestId, queryByTestId } = await renderWithProviders(
      <AiConfigModal
        visible={true}
        config={{ ...DEFAULT_AI_CONFIG }}
        onSave={(cfg) => {
          savedConfig = cfg;
        }}
        onClose={() => {}}
      />
    );

    // Na persona padrão (especialista), o switch de roleplay não aparece
    assert.equal(queryByTestId('config-roleplay-mode-switch'), null);

    // Seleciona uma persona capaz de roleplay dentro do modal (O Anfitrião)
    await fireClick(getByText('O Anfitrião'));

    assert.ok(queryByText(/Modo Roleplay Livre \(Desativar Compromisso com Regras\)/i));
    assert.ok(queryByText(/Desativado \(Padrão\): a IA segue o livro de regras/i));

    const switchEl = getByTestId('config-roleplay-mode-switch');
    const checkbox = (switchEl.tagName === 'INPUT' ? switchEl : switchEl.querySelector('input[type="checkbox"]')) as HTMLInputElement | null;
    assert.ok(checkbox, 'Switch deve renderizar input checkbox na web');
    await act(async () => {
      checkbox!.click();
    });

    assert.ok(queryByText(/Ativado: ao interpretar Personagens ou Relíquias/i));

    const saveBtn = getByText('Salvar Configurações');
    await fireClick(saveBtn);

    assert.ok(savedConfig);
    assert.equal(savedConfig.relicPersona, 'anfitriao');
    assert.equal(savedConfig.roleplayMode, true);
  });

  test('OracleScreen deve migrar histórico legado CHAT_HISTORY para multi-conversas ao montar', async () => {
    await AsyncStorage.setItem(
      AI_STORAGE_KEYS.CHAT_HISTORY,
      JSON.stringify([
        {
          id: 'legacy_u1',
          role: 'user',
          content: 'Pergunta legada sobre Ocultista',
          timestamp: '11:10',
        },
        {
          id: 'legacy_a1',
          role: 'assistant',
          content: 'Resposta legada preservada.',
          timestamp: '11:11',
        },
      ])
    );

    const { queryByText, getByTestId } = await renderWithProviders(<OracleScreen />);

    assert.ok(queryByText(/Pergunta legada sobre Ocultista/i));
    assert.ok(queryByText(/Resposta legada preservada\./i));
    assert.ok(getByTestId('oracle-active-thread-bar'));

    // Deve ter migrado para CONVERSATIONS e removido CHAT_HISTORY legado
    assert.equal(await AsyncStorage.getItem(AI_STORAGE_KEYS.CHAT_HISTORY), null);
    const migratedRaw = await AsyncStorage.getItem(AI_STORAGE_KEYS.CONVERSATIONS);
    assert.ok(migratedRaw);
    const parsed = JSON.parse(migratedRaw!);
    assert.equal(parsed.conversations.length, 1);
    assert.equal(parsed.conversations[0].messages.length, 2);
  });

  test('OracleScreen deve criar, trocar e renomear conversas no modal preservando históricos isolados', async () => {
    const { getByTestId, queryByText, getByText } = await renderWithProviders(<OracleScreen />);

    // Envia prompt na conversa inicial
    const firstPrompt = getByText(/Como funciona teste de atributo e penalidade/i);
    await fireClick(firstPrompt);
    assert.ok(queryByText(/Como funciona teste de atributo e penalidade/i));

    // Cria nova conversa via botão rápido
    await fireClick(getByTestId('oracle-new-conversation-btn'));
    // Nova conversa começa vazia (exibe card de boas-vindas e sugestões)
    assert.ok(queryByText(/Sugestões para começar:/i));

    // Abre modal de conversas
    await fireClick(getByTestId('oracle-conversations-button'));
    assert.ok(getByTestId('ai-conversations-modal'));
    assert.equal(getByTestId('conversations-count-badge').textContent, '2/8');

    // Renomeia a conversa atual
    const renameBtns = Array.from(document.querySelectorAll('[data-testid^="rename-conversation-btn-"]'));
    assert.ok(renameBtns.length >= 2);
    const firstRenameBtn = renameBtns[0] as HTMLElement;
    const convId = firstRenameBtn.getAttribute('data-testid')!.replace('rename-conversation-btn-', '');
    await fireClick(firstRenameBtn);

    const renameInput = getByTestId(`rename-conversation-input-${convId}`) as HTMLInputElement;
    await changeInputText(renameInput, 'Missão Santo Berço');
    await fireClick(getByTestId(`save-rename-btn-${convId}`));
    assert.ok(queryByText('Missão Santo Berço'));

    // Troca de volta para a conversa inicial (segunda da lista) e confirma isolamento
    const secondItem = renameBtns[1].closest('[data-testid^="conversation-item-"]');
    const switchBtn = secondItem?.querySelector('[role="button"]') as HTMLElement | null;
    if (switchBtn) {
      await fireClick(switchBtn);
      assert.ok(queryByText(/Como funciona teste de atributo e penalidade/i));
    }
  });

  test('OracleScreen deve bloquear criação ao atingir 8/8 conversas e liberar após exclusão', async () => {
    setMockWindowConfirm(true);
    await AsyncStorage.setItem(
      AI_STORAGE_KEYS.CONVERSATIONS,
      JSON.stringify({
        activeConversationId: 'conv_1',
        conversations: Array.from({ length: 8 }, (_, idx) => ({
          id: `conv_${idx + 1}`,
          title: `Investigação ${idx + 1}`,
          createdAt: '2026-12-06T10:00:00.000Z',
          updatedAt: '2026-12-06T10:05:00.000Z',
          messages: [],
        })),
      })
    );

    const { getByTestId, queryByTestId } = await renderWithProviders(<OracleScreen />);

    await fireClick(getByTestId('oracle-conversations-button'));
    assert.equal(getByTestId('conversations-count-badge').textContent, '8/8');
    assert.ok(getByTestId('conversations-limit-banner'));

    // Exclui uma conversa para liberar espaço (7/8)
    await fireClick(getByTestId('delete-conversation-btn-conv_8'));
    assert.equal(getByTestId('conversations-count-badge').textContent, '7/8');
    assert.equal(queryByTestId('conversations-limit-banner'), null);

    await fireClick(getByTestId('conversations-modal-close-btn'));
  });

  test('OracleScreen deve exibir botão flutuante "Ir para o fim" ao rolar para cima e ocultá-lo ao clicar', async () => {
    await AsyncStorage.setItem(
      AI_STORAGE_KEYS.CONVERSATIONS,
      JSON.stringify({
        activeConversationId: 'conv_scroll_test',
        conversations: [
          {
            id: 'conv_scroll_test',
            title: 'Conversa Longa',
            createdAt: '2026-12-06T10:00:00.000Z',
            updatedAt: '2026-12-06T10:05:00.000Z',
            messages: [
              { id: 'm_1', role: 'user', content: 'Primeira mensagem do histórico.', timestamp: '10:00' },
              { id: 'm_2', role: 'assistant', content: 'Resposta do G.L.I.T.C.H. no histórico.', timestamp: '10:01' },
            ],
          },
        ],
      })
    );

    const { getByTestId, queryByTestId } = await renderWithProviders(<OracleScreen />);

    // Inicialmente oculto
    assert.equal(Boolean(queryByTestId('oracle-scroll-to-bottom-btn')), false);

    // Simula rolagem para cima na lista de mensagens (scrollHeight=2000, offsetHeight=500, scrollTop=100)
    const listEl = getByTestId('oracle-messages-list') as any;
    Object.defineProperty(listEl, 'scrollHeight', { value: 2000, configurable: true });
    Object.defineProperty(listEl, 'offsetHeight', { value: 500, configurable: true });
    Object.defineProperty(listEl, 'clientHeight', { value: 500, configurable: true });
    Object.defineProperty(listEl, 'scrollTop', { value: 100, writable: true, configurable: true });

    await act(async () => {
      listEl.dispatchEvent(new Event('scroll', { bubbles: true }));
    });

    const scrollBtn = queryByTestId('oracle-scroll-to-bottom-btn');
    assert.ok(scrollBtn, 'Botão "Ir para o fim" deve aparecer ao rolar para cima');

    // Ao clicar, deve ocultar o botão novamente
    await fireClick(scrollBtn!);
    assert.equal(Boolean(queryByTestId('oracle-scroll-to-bottom-btn')), false);
  });

  test('SOL-MEL-001: OracleScreen exibe toggle Respostas Curtas, oculta 2ª persona fora do Roleplay Livre e exibe diálogo estruturado em modo offline', async () => {
    await AsyncStorage.setItem(
      AI_STORAGE_KEYS.CONFIG,
      JSON.stringify({
        ...DEFAULT_AI_CONFIG,
        provider: 'offline',
        relicPersona: 'anfitriao',
        roleplayMode: false,
        shortResponses: false,
      })
    );

    const { getByTestId, queryByTestId } = await renderWithProviders(<OracleScreen />);

    // Toggle "Curtas" sempre acessível na barra superior sem quebrar layout
    const shortToggle = getByTestId('short-responses-toggle');
    assert.ok(shortToggle.textContent?.includes('Curtas'));
    await fireClick(shortToggle);
    const savedAfterShort = JSON.parse(
      (await AsyncStorage.getItem(AI_STORAGE_KEYS.CONFIG)) || '{}'
    );
    assert.equal(savedAfterShort.shortResponses, true);

    // Seletor de 2ª persona fica oculto enquanto Roleplay Livre está desligado
    assert.equal(queryByTestId('secondary-persona-selector'), null);

    // Ativa Roleplay Livre -> revela seletor de 2ª persona
    await fireClick(getByTestId('roleplay-mode-toggle'));
    assert.ok(getByTestId('secondary-persona-selector'));

    // Seleciona A Magistrada como 2ª persona
    await fireClick(getByTestId('secondary-persona-magistrada'));
    const savedAfterSecondary = JSON.parse(
      (await AsyncStorage.getItem(AI_STORAGE_KEYS.CONFIG)) || '{}'
    );
    assert.equal(savedAfterSecondary.secondaryRelicPersona, 'magistrada');

    // Renderiza AiChatMessageItem com diálogo estruturado entre 2 personas
    const dualRender = await renderWithProviders(
      <AiChatMessageItem
        message={{
          id: 'msg_dual_ui_1',
          role: 'assistant',
          content: '**⚡ O Anfitrião:** Que chatice!\n\n**👁️ A Magistrada:** Ordem é necessária.',
          timestamp: '14:00',
          relicPersona: 'anfitriao',
          secondaryRelicPersona: 'magistrada',
          dialogueTurns: [
            { speakerPersona: 'anfitriao', speakerName: 'O Anfitrião', content: 'Que chatice!' },
            { speakerPersona: 'magistrada', speakerName: 'A Magistrada', content: 'Ordem é necessária.' },
          ],
        }}
        onOpenBook={() => {}}
        onOpenEntity={() => {}}
        onRollDice={() => {}}
        onNavigateTab={() => {}}
      />
    );

    assert.ok(dualRender.getByTestId('dialogue-turns-container'));
    assert.ok(dualRender.getByTestId('dialogue-turn-0'));
    assert.ok(dualRender.getByTestId('dialogue-turn-1'));
    assert.ok(dualRender.getByText(/DIÁLOGO/i));
  });
});

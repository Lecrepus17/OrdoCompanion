import './setup';
import test, { describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  extractKeywords,
  retrieveAiKnowledge,
  resolveRelicPersona,
} from '../src/services/ai/AiKnowledgeRetrieval';
import {
  cleanInternalTags,
  cleanLatex,
  DEFAULT_RESPONSE_MAX_TOKENS,
  getEffectiveApiKey,
  hasDefaultApiKey,
  isUsingDefaultApiKey,
  mapBookTitleToId,
  parseCitationsAndActions,
  parseDualPersonaDialogue,
  resolveEffectiveMaxTokens,
  sendAiChatMessage,
  SHORT_RESPONSE_MAX_TOKENS,
  testAiConnection,
} from '../src/services/ai/AiClient';
import { generateOfflineResponse } from '../src/services/ai/AiOfflineEngine';
import { DEFAULT_AI_CONFIG, isRoleplayCapablePersona, RELIC_PERSONAS } from '../src/types/ai';
import { CharacterSheet } from '../src/types/compendium';

describe('G.L.I.T.C.H. - Extração de Palavras-Chave e RAG (AiKnowledgeRetrieval.ts)', () => {
  test('extractKeywords deve filtrar stopwords e pontuação mantendo termos essenciais', () => {
    const keywords = extractKeywords('Como funciona o ritual de cicatrização no combate?');
    assert.ok(keywords.includes('ritual'));
    assert.ok(keywords.includes('cicatrizacao'));
    assert.ok(keywords.includes('combate'));
    assert.ok(!keywords.includes('como'));
    assert.ok(!keywords.includes('de'));
    assert.ok(!keywords.includes('no'));
  });

  test('extractKeywords deve preservar siglas essenciais de Ordem Paranormal (pv, pe, dt, vd, rd)', () => {
    const keywords = extractKeywords('Como calcular a DT do ritual com meu PE e PV?');
    assert.ok(keywords.includes('dt'));
    assert.ok(keywords.includes('pe'));
    assert.ok(keywords.includes('pv'));
    assert.ok(keywords.includes('ritual'));
    assert.ok(!keywords.includes('com'));
    assert.ok(!keywords.includes('meu'));
  });

  test('retrieveAiKnowledge deve recuperar dados do manual quando perguntado sobre o app', () => {
    const knowledge = retrieveAiKnowledge('como rolar dados no aplicativo?', DEFAULT_AI_CONFIG);
    assert.ok(knowledge.systemPrompt.includes('VOCÊ É G.L.I.T.C.H.'));
    assert.ok(knowledge.matchedManualSections.length > 0);
    assert.equal(knowledge.resolvedPersona, 'none');
  });

  test('retrieveAiKnowledge deve ativar O Anfitrião (Energia)', () => {
    const config = { ...DEFAULT_AI_CONFIG, relicPersona: 'anfitriao' as const };
    const knowledge = retrieveAiKnowledge('o que é sanidade?', config);
    assert.ok(knowledge.systemPrompt.includes('VOCÊ É O ANFITRIÃO!'));
    assert.ok(knowledge.systemPrompt.includes('Relíquia de Energia'));
    assert.ok(knowledge.systemPrompt.includes('REGRA ABSOLUTA DE OURO DO ANFITRIÃO'));
    assert.equal(knowledge.resolvedPersona, 'anfitriao');
  });

  test('retrieveAiKnowledge deve ativar A Magistrada (Conhecimento)', () => {
    const config = { ...DEFAULT_AI_CONFIG, relicPersona: 'magistrada' as const };
    const knowledge = retrieveAiKnowledge('quais são os rituais de primeiro círculo?', config);
    assert.ok(knowledge.systemPrompt.includes('VOCÊ É A MAGISTRADA!'));
    assert.ok(knowledge.systemPrompt.includes('Máscara do Desespero'));
    assert.ok(knowledge.systemPrompt.includes('REGRA ABSOLUTA DE OURO DA MAGISTRADA'));
    assert.equal(knowledge.resolvedPersona, 'magistrada');
  });

  test('retrieveAiKnowledge deve ativar O Deus da Morte (Morte)', () => {
    const config = { ...DEFAULT_AI_CONFIG, relicPersona: 'deus_da_morte' as const };
    const knowledge = retrieveAiKnowledge('como funciona a morte no sistema?', config);
    assert.ok(knowledge.systemPrompt.includes('VOCÊ É O DEUS DA MORTE!'));
    assert.ok(knowledge.systemPrompt.includes('Coração de Lodo'));
    assert.ok(knowledge.systemPrompt.includes('REGRA ABSOLUTA DE OURO DO DEUS DA MORTE'));
    assert.equal(knowledge.resolvedPersona, 'deus_da_morte');
  });

  test('retrieveAiKnowledge deve ativar O Diabo (Sangue)', () => {
    const config = { ...DEFAULT_AI_CONFIG, relicPersona: 'diabo' as const };
    const knowledge = retrieveAiKnowledge('como funciona ataque especial?', config);
    assert.ok(knowledge.systemPrompt.includes('VOCÊ É O DIABO!'));
    assert.ok(knowledge.systemPrompt.includes('Trono de Sangue'));
    assert.ok(knowledge.systemPrompt.includes('REGRA ABSOLUTA DE OURO DO DIABO'));
    assert.equal(knowledge.resolvedPersona, 'diabo');
  });

  test('resolveRelicPersona com random deve sortear uma das 4 relíquias', () => {
    const config = { ...DEFAULT_AI_CONFIG, relicPersona: 'random' as const };
    const resolved = resolveRelicPersona(config);
    assert.ok(['anfitriao', 'magistrada', 'deus_da_morte', 'diabo'].includes(resolved));
  });

  test('retrieveAiKnowledge deve injetar ficha do agente quando fornecida', () => {
    const mockAgent: CharacterSheet = {
      id: 'agent-123',
      name: 'Arthur Cervero',
      player: 'Guerreiro de Energia',
      classId: 'Combatente',
      trackId: 'Aniquilador',
      originId: 'Mercenário',
      rank: 'Operador',
      affinity: 'Energia',
      nex: 35,
      defenseBonus: 22,
      attributes: { AGI: 3, FOR: 4, INT: 1, PRE: 2, VIG: 3 },
      pvCurrent: 55,
      pvMax: 55,
      sanCurrent: 30,
      sanMax: 30,
      peCurrent: 18,
      peMax: 18,
      skills: {
        Luta: { degree: 10, bonus: 10 },
        Pontaria: { degree: 5, bonus: 5 },
      },
      entityIds: [],
      notes: '',
      updatedAt: '2026-01-01',
    };

    const knowledge = retrieveAiKnowledge('qual o meu bônus de ataque?', DEFAULT_AI_CONFIG, mockAgent);
    assert.ok(knowledge.systemPrompt.includes('Arthur Cervero'));
    assert.ok(knowledge.systemPrompt.includes('Combatente'));
    assert.ok(knowledge.systemPrompt.includes('NEX: 35%'));
    assert.ok(knowledge.systemPrompt.includes('Luta (+20)'));
  });

  test('retrieveAiKnowledge deve incluir instruções personalizadas quando configuradas', () => {
    const customConfig = {
      ...DEFAULT_AI_CONFIG,
      customInstructions: 'Responda sempre em rimas macabras.',
    };
    const knowledge = retrieveAiKnowledge('o que é o paranormal?', customConfig);
    assert.ok(knowledge.systemPrompt.includes('INSTRUÇÕES ADICIONAIS DO USUÁRIO:'));
    assert.ok(knowledge.systemPrompt.includes('Responda sempre em rimas macabras.'));
  });

  test('RELIC_PERSONAS deve definir cores canônicas: Anfitrião roxo e Deus da Morte cinza', () => {
    // O Anfitrião (Energia) é roxo elétrico
    assert.equal(RELIC_PERSONAS.anfitriao.color, '#A855F7');
    assert.equal(RELIC_PERSONAS.anfitriao.element, 'Energia');

    // O Deus da Morte (Morte) é cinza/lodo
    assert.equal(RELIC_PERSONAS.deus_da_morte.color, '#94A3B8');
    assert.equal(RELIC_PERSONAS.deus_da_morte.element, 'Morte');

    // O Diabo (Sangue) é vermelho
    assert.equal(RELIC_PERSONAS.diabo.color, '#DC2626');
    assert.equal(RELIC_PERSONAS.diabo.element, 'Sangue');

    // A Magistrada (Conhecimento) é dourado
    assert.equal(RELIC_PERSONAS.magistrada.color, '#EAB308');
    assert.equal(RELIC_PERSONAS.magistrada.element, 'Conhecimento');

    // G.L.I.T.C.H. (none) deve ser formal, amigável e membro da Ordem
    assert.equal(RELIC_PERSONAS.none.element, 'Ordo Realitas');
    assert.ok(RELIC_PERSONAS.none.description.includes('Ordem'));
    assert.ok(RELIC_PERSONAS.none.description.includes('formal'));
    assert.ok(RELIC_PERSONAS.none.description.includes('acolhedora') || RELIC_PERSONAS.none.description.includes('cortês'));
  });

  test('retrieveAiKnowledge deve conter a Diretriz Suprema de Veracidade Canônica e Proibição Total de Alucinação', () => {
    const knowledge = retrieveAiKnowledge('qual o custo do ritual de cicatrização?', DEFAULT_AI_CONFIG);
    assert.ok(knowledge.systemPrompt.includes('DIRETRIZ SUPREMA DE VERACIDADE CANÔNICA (PROIBIÇÃO TOTAL DE ALUCINAÇÃO)'));
    assert.ok(knowledge.systemPrompt.includes('NUNCA GERE INFORMAÇÕES FALSAS EM HIPÓTESE NENHUMA!'));
    assert.ok(knowledge.systemPrompt.includes('Rituais só vão até o 4º Círculo'));
    assert.ok(knowledge.systemPrompt.includes('[CRIAÇÃO CASEIRA / HOMEBREW]'));
    assert.ok(knowledge.systemPrompt.includes('REGRA ABSOLUTA DE PROTOCOLO DO G.L.I.T.C.H.'));
    assert.ok(knowledge.systemPrompt.includes('Que a Realidade não se curve!'));
  });

  test('DEFAULT_AI_CONFIG deve manter roleplayMode desativado (false) por padrão e preservar compromisso com regras', () => {
    assert.equal(DEFAULT_AI_CONFIG.roleplayMode, false);
    const knowledgeDefault = retrieveAiKnowledge('vamos tomar um café diante do lodo?', {
      ...DEFAULT_AI_CONFIG,
      relicPersona: 'deus_da_morte',
    });
    assert.equal(knowledgeDefault.roleplayModeActive, false);
    assert.ok(knowledgeDefault.systemPrompt.includes('DIRETRIZ SUPREMA DE VERACIDADE CANÔNICA'));
    assert.ok(knowledgeDefault.systemPrompt.includes('REGRA ABSOLUTA DE OURO DO DEUS DA MORTE'));
  });

  test('isRoleplayCapablePersona deve habilitar roleplay apenas para Personas Canônicas e Relíquias', () => {
    assert.equal(isRoleplayCapablePersona('none'), false);
    assert.equal(isRoleplayCapablePersona('arbitro_regras'), false);
    assert.equal(isRoleplayCapablePersona('co_mestre'), false);
    assert.equal(isRoleplayCapablePersona('build_advisor'), false);

    assert.equal(isRoleplayCapablePersona('verissimo'), true);
    assert.equal(isRoleplayCapablePersona('cervero'), true);
    assert.equal(isRoleplayCapablePersona('kian'), true);
    assert.equal(isRoleplayCapablePersona('anfitriao'), true);
    assert.equal(isRoleplayCapablePersona('magistrada'), true);
    assert.equal(isRoleplayCapablePersona('deus_da_morte'), true);
    assert.equal(isRoleplayCapablePersona('diabo'), true);
    assert.equal(isRoleplayCapablePersona('random'), true);
  });

  test('retrieveAiKnowledge com roleplayMode=true deve ativar Modo Roleplay Livre e base expandida para Relíquias e Personagens', () => {
    const relicKnowledge = retrieveAiKnowledge('Se eu tomar um café com você, como reage?', {
      ...DEFAULT_AI_CONFIG,
      relicPersona: 'deus_da_morte',
      roleplayMode: true,
    });
    assert.equal(relicKnowledge.roleplayModeActive, true);
    assert.ok(relicKnowledge.systemPrompt.includes('MODO ROLEPLAY LIVRE — CONTEMPLAÇÃO NA ESPIRAL'));
    assert.ok(relicKnowledge.systemPrompt.includes('DIRETRIZ DE MODO ROLEPLAY LIVRE'));
    assert.ok(!relicKnowledge.systemPrompt.includes('DIRETRIZ SUPREMA DE VERACIDADE CANÔNICA'));
    assert.ok(relicKnowledge.systemPrompt.includes('BASE DE LORE E RELAÇÕES DO DEUS DA MORTE'));
    assert.equal(relicKnowledge.citations.length, 0);

    const canonKnowledge = retrieveAiKnowledge('como aguenta a liderança?', {
      ...DEFAULT_AI_CONFIG,
      relicPersona: 'verissimo',
      roleplayMode: true,
    });
    assert.equal(canonKnowledge.roleplayModeActive, true);
    assert.ok(canonKnowledge.systemPrompt.includes('MODO ROLEPLAY LIVRE — CONVERSA NA SALA DE COMANDO'));
    assert.ok(canonKnowledge.systemPrompt.includes('Suvaco Seco'));

    // Especialista continua no modo de regras mesmo se roleplayMode=true estiver marcado na config
    const specialistKnowledge = retrieveAiKnowledge('como funciona agarrar?', {
      ...DEFAULT_AI_CONFIG,
      relicPersona: 'arbitro_regras',
      roleplayMode: true,
    });
    assert.equal(specialistKnowledge.roleplayModeActive, false);
    assert.ok(specialistKnowledge.systemPrompt.includes('DIRETRIZ SUPREMA DE VERACIDADE CANÔNICA'));
  });
});

describe('G.L.I.T.C.H. - Parser de Citações e Ações (AiClient.ts)', () => {
  test('mapBookTitleToId deve mapear nomes de livros para IDs canônicos', () => {
    assert.equal(mapBookTitleToId('Livro Base'), 'livro_base');
    assert.equal(mapBookTitleToId('Sobrevivendo ao Horror'), 'sobrevivendo_ao_horror');
    assert.equal(mapBookTitleToId('Arquivos Secretos #01'), 'arquivos_secretos_01');
    assert.equal(mapBookTitleToId('Arquivos Secretos 03'), 'arquivos_secretos_03');
  });

  test('parseCitationsAndActions deve extrair citações de páginas de livros em botões clicáveis', () => {
    const text = 'De acordo com o [Livro Base, Pág. 84], o dano de queda é letal. Veja também [Sobrevivendo ao Horror, Pág. 12].';
    const { citations, actions } = parseCitationsAndActions(text);

    assert.equal(citations.length, 2);
    assert.equal(citations[0].bookId, 'livro_base');
    assert.equal(citations[0].pageNumber, 84);

    const openBookActions = actions.filter((a) => a.type === 'open_book');
    assert.equal(openBookActions.length, 2);
    assert.equal(openBookActions[0].payload.bookId, 'livro_base');
    assert.equal(openBookActions[0].payload.pageNumber, 84);
  });

  test('parseCitationsAndActions deve extrair entidades, rolagens e abas', () => {
    const text = 'Use o ritual [Entidade: Cicatrização] e depois faça [Rolar: 3d20+5]. Para forjar, vá em [Aba: weapons].';
    const { actions } = parseCitationsAndActions(text);

    const entityAction = actions.find((a) => a.type === 'open_entity');
    assert.ok(entityAction);
    assert.equal(entityAction?.payload.entityId, 'Cicatrização');

    const diceAction = actions.find((a) => a.type === 'roll_dice');
    assert.ok(diceAction);
    assert.equal(diceAction?.payload.formula, '3d20+5');

    const tabAction = actions.find((a) => a.type === 'navigate_tab');
    assert.ok(tabAction);
    assert.equal(tabAction?.payload.tabName, 'weapons');
  });

  test('testAiConnection deve validar modo offline imediatamente com sucesso', async () => {
    const res = await testAiConnection({ ...DEFAULT_AI_CONFIG, provider: 'offline' });
    assert.equal(res.success, true);
    assert.ok(res.message.includes('Modo Offline'));
  });

  test('testAiConnection deve falhar se não houver chave para gemini', async () => {
    const origEnv = process.env.EXPO_PUBLIC_DEFAULT_GEMINI_API_KEY;
    try {
      delete process.env.EXPO_PUBLIC_DEFAULT_GEMINI_API_KEY;
      const res = await testAiConnection({ ...DEFAULT_AI_CONFIG, provider: 'gemini', apiKey: '' });
      assert.equal(res.success, false);
      assert.ok(res.message.includes('Insira a chave'));
    } finally {
      process.env.EXPO_PUBLIC_DEFAULT_GEMINI_API_KEY = origEnv;
    }
  });

  test('getEffectiveApiKey deve priorizar a chave informada pelo usuário', () => {
    const origEnv = process.env.EXPO_PUBLIC_DEFAULT_GEMINI_API_KEY;
    try {
      process.env.EXPO_PUBLIC_DEFAULT_GEMINI_API_KEY = 'chave-padrao-sistema-123';
      const config = { ...DEFAULT_AI_CONFIG, provider: 'gemini' as const, apiKey: 'chave-pessoal-usuario-456' };
      assert.equal(getEffectiveApiKey(config), 'chave-pessoal-usuario-456');
      assert.equal(isUsingDefaultApiKey(config), false);
    } finally {
      process.env.EXPO_PUBLIC_DEFAULT_GEMINI_API_KEY = origEnv;
    }
  });

  test('getEffectiveApiKey deve recorrer à chave padrão do sistema se o usuário deixar em branco', () => {
    const origEnv = process.env.EXPO_PUBLIC_DEFAULT_GEMINI_API_KEY;
    try {
      process.env.EXPO_PUBLIC_DEFAULT_GEMINI_API_KEY = 'chave-padrao-sistema-123';
      const config = { ...DEFAULT_AI_CONFIG, provider: 'gemini' as const, apiKey: '' };
      assert.equal(getEffectiveApiKey(config), 'chave-padrao-sistema-123');
      assert.equal(hasDefaultApiKey('gemini'), true);
      assert.equal(isUsingDefaultApiKey(config), true);
    } finally {
      process.env.EXPO_PUBLIC_DEFAULT_GEMINI_API_KEY = origEnv;
    }
  });

  test('getEffectiveApiKey deve retornar vazio caso não haja chave pessoal nem chave padrão', () => {
    const origEnv = process.env.EXPO_PUBLIC_DEFAULT_GEMINI_API_KEY;
    try {
      delete process.env.EXPO_PUBLIC_DEFAULT_GEMINI_API_KEY;
      const config = { ...DEFAULT_AI_CONFIG, provider: 'gemini' as const, apiKey: '' };
      assert.equal(getEffectiveApiKey(config), '');
      assert.equal(hasDefaultApiKey('gemini'), false);
      assert.equal(isUsingDefaultApiKey(config), false);
    } finally {
      process.env.EXPO_PUBLIC_DEFAULT_GEMINI_API_KEY = origEnv;
    }
  });

  test('cleanLatex deve converter equações LaTeX em texto limpo e legível', () => {
    const raw = '$$(\\text{Dano Base Modificado: } 3d8 + 2) \\times 3$$';
    const cleaned = cleanLatex(raw);
    assert.equal(cleaned, '(Dano Base Modificado: 3d8 + 2) × 3');
  });

  test('cleanInternalTags deve remover LaTeX e tags de abas coladas no final de cálculos', () => {
    const raw = `Cálculo de Dano Crítico (x3):
    $$(\\text{Dano Base Modificado: } 3d8 + 2) \\times 3$$
    $$\\text{Dano Final Brutal: } 9d8+6$$ [Aba: dice]`;

    const cleaned = cleanInternalTags(raw);

    assert.ok(!cleaned.includes('$$'));
    assert.ok(!cleaned.includes('\\text'));
    assert.ok(!cleaned.includes('\\times'));
    assert.ok(!cleaned.includes('[Aba: dice]'));
    assert.ok(cleaned.includes('(Dano Base Modificado: 3d8 + 2) × 3'));
    assert.ok(cleaned.includes('Dano Final Brutal: 9d8+6'));
    // Não deve conter 'Rolador de Dados' solto/colado na fórmula
    assert.ok(!cleaned.includes('9d8+6 Rolador de Dados'));
  });

  test('cleanInternalTags deve higienizar texto que já contém Rolador de Dados colado após $$', () => {
    const raw = `Cálculo de Dano Crítico (x3):
    $$(\\text{Dano Base Modificado: } 3d8 + 2) \\times 3$$
    $$\\text{Dano Final Brutal: } 9d8+6$$ Rolador de Dados`;

    const cleaned = cleanInternalTags(raw);

    assert.ok(!cleaned.includes('$$'));
    assert.ok(cleaned.includes('Dano Final Brutal: 9d8+6'));
    assert.ok(!cleaned.includes('9d8+6 Rolador de Dados'));
  });
});

describe('G.L.I.T.C.H. - Motor Offline de Relíquias (AiOfflineEngine.ts)', () => {
  test('generateOfflineResponse deve gerar resposta com tom neutro do G.L.I.T.C.H. por padrão', () => {
    const knowledge = retrieveAiKnowledge('como rolar dados?', DEFAULT_AI_CONFIG);
    const msg = generateOfflineResponse('como rolar dados?', knowledge, 'none');

    assert.ok(msg.content.includes('[MODO OFFLINE — G.L.I.T.C.H.]'));
    assert.equal(msg.role, 'assistant');
    assert.equal(msg.relicPersona, 'none');
  });

  test('generateOfflineResponse deve adotar a voz do Anfitrião quando ativado', () => {
    const knowledge = retrieveAiKnowledge('como rolar dados?', { ...DEFAULT_AI_CONFIG, relicPersona: 'anfitriao' });
    const msg = generateOfflineResponse('como rolar dados?', knowledge, 'anfitriao');

    assert.ok(msg.content.includes('O ANFITRIÃO'));
    assert.ok(msg.content.includes('SENHORAS E SENHORES DO CAOS'));
    assert.equal(msg.role, 'assistant');
    assert.equal(msg.relicPersona, 'anfitriao');
  });

  test('generateOfflineResponse deve adotar a voz da Magistrada (Conhecimento)', () => {
    const knowledge = retrieveAiKnowledge('como funciona sanidade?', { ...DEFAULT_AI_CONFIG, relicPersona: 'magistrada' });
    const msg = generateOfflineResponse('como funciona sanidade?', knowledge, 'magistrada');

    assert.ok(msg.content.includes('TRIBUNAL DO EQUILÍBRIO'));
    assert.ok(msg.content.includes('Máscara do Desespero'));
    assert.equal(msg.relicPersona, 'magistrada');
  });

  test('generateOfflineResponse deve adotar a voz do Deus da Morte (Morte)', () => {
    const knowledge = retrieveAiKnowledge('como funciona iniciativa?', { ...DEFAULT_AI_CONFIG, relicPersona: 'deus_da_morte' });
    const msg = generateOfflineResponse('como funciona iniciativa?', knowledge, 'deus_da_morte');

    assert.ok(msg.content.includes('TEMPO ESCORRE NO LODO'));
    assert.ok(msg.content.includes('Coração de Lodo'));
    assert.equal(msg.relicPersona, 'deus_da_morte');
  });

  test('generateOfflineResponse deve adotar a voz do Diabo (Sangue)', () => {
    const knowledge = retrieveAiKnowledge('como funciona ataque especial?', { ...DEFAULT_AI_CONFIG, relicPersona: 'diabo' });
    const msg = generateOfflineResponse('como funciona ataque especial?', knowledge, 'diabo');

    assert.ok(msg.content.includes('SANGUE FERVILHA NO TRONO'));
    assert.ok(msg.content.includes('Trono de Sangue'));
    assert.equal(msg.relicPersona, 'diabo');
  });

  test('generateOfflineResponse deve adotar a voz de Senhor Veríssimo, Arthur Cervero e Kian', () => {
    const knowledgeVerissimo = retrieveAiKnowledge('missao', { ...DEFAULT_AI_CONFIG, relicPersona: 'verissimo' });
    const msgV = generateOfflineResponse('missao', knowledgeVerissimo, 'verissimo');
    assert.ok(msgV.content.includes('COMANDO DA ORDO REALITAS — SENHOR VERÍSSIMO'));
    assert.ok(msgV.content.includes('Que a Realidade não se curve!'));

    const knowledgeCervero = retrieveAiKnowledge('sobrevivencia', { ...DEFAULT_AI_CONFIG, relicPersona: 'cervero' });
    const msgC = generateOfflineResponse('sobrevivencia', knowledgeCervero, 'cervero');
    assert.ok(msgC.content.includes('ARTHUR CERVERO — FREQUÊNCIA DE CAMPO'));

    const knowledgeKian = retrieveAiKnowledge('ritual antigo', { ...DEFAULT_AI_CONFIG, relicPersona: 'kian' });
    const msgK = generateOfflineResponse('ritual antigo', knowledgeKian, 'kian');
    assert.ok(msgK.content.includes('KIAN — O SABER PRIMORDIAL'));
  });

  test('generateOfflineResponse deve adotar a voz do Árbitro Rápido, Co-Mestre e Build Advisor', () => {
    const knowledgeArbitro = retrieveAiKnowledge('agarrar', { ...DEFAULT_AI_CONFIG, relicPersona: 'arbitro_regras' });
    const msgA = generateOfflineResponse('agarrar', knowledgeArbitro, 'arbitro_regras');
    assert.ok(msgA.content.includes('ÁRBITRO RÁPIDO DE REGRAS EM MESA'));

    const knowledgeMestre = retrieveAiKnowledge('enigma', { ...DEFAULT_AI_CONFIG, relicPersona: 'co_mestre' });
    const msgM = generateOfflineResponse('enigma', knowledgeMestre, 'co_mestre');
    assert.ok(msgM.content.includes('CENTRAL DO CO-MESTRE & SUPORTE DO NARRADOR'));

    const knowledgeBuild = retrieveAiKnowledge('build', { ...DEFAULT_AI_CONFIG, relicPersona: 'build_advisor' });
    const msgB = generateOfflineResponse('build', knowledgeBuild, 'build_advisor');
    assert.ok(msgB.content.includes('AVALIADOR TÁTICO DE FICHAS & BUILDS'));
  });

  test('generateOfflineResponse deve citar o livro fonte correto de uma entidade', () => {
    const mockKnowledge = {
      systemPrompt: '',
      citations: [],
      matchedEntities: [
        {
          id: 'ent_horror_1',
          name: 'Lâmina de Medo',
          category: 'ritual',
          bookTitle: 'Sobrevivendo ao Horror',
          pageNumber: 42,
          description: 'Cria uma lâmina etérea.',
        } as any,
      ],
      matchedManualSections: [],
      resolvedPersona: 'none' as const,
    };
    const msg = generateOfflineResponse('lâmina de medo', mockKnowledge, 'none');
    assert.ok(msg.content.includes('Fonte: Sobrevivendo ao Horror — [Sobrevivendo ao Horror, Pág. 42]'));
    assert.ok(!msg.content.includes('[Livro Base, Pág. 42]'));
  });

  test('generateOfflineResponse com roleplayMode=true deve responder em personagem a perguntas cotidianas e situacionais sem erro de regra não encontrada', () => {
    const queryMorte = 'Se eu me sentar para tomar um café diante do lodo, como você reagiria?';
    const knowledgeMorte = retrieveAiKnowledge(queryMorte, {
      ...DEFAULT_AI_CONFIG,
      relicPersona: 'deus_da_morte',
      roleplayMode: true,
    });
    const msgMorte = generateOfflineResponse(queryMorte, knowledgeMorte, 'deus_da_morte', true);

    assert.equal(msgMorte.relicPersona, 'deus_da_morte');
    assert.equal(msgMorte.citations?.length ?? 0, 0);
    assert.ok(!msgMorte.content.includes('não localizei registros'));
    assert.ok(!msgMorte.content.includes('O silêncio engoliu essa busca'));
    assert.ok(msgMorte.content.includes('café') || msgMorte.content.includes('xícara'));

    const queryAnfitriao = 'Qual a sua opinião sincera sobre a Magistrada?';
    const knowledgeAnfitriao = retrieveAiKnowledge(queryAnfitriao, {
      ...DEFAULT_AI_CONFIG,
      relicPersona: 'anfitriao',
      roleplayMode: true,
    });
    const msgAnfitriao = generateOfflineResponse(queryAnfitriao, knowledgeAnfitriao, 'anfitriao', true);
    assert.equal(msgAnfitriao.relicPersona, 'anfitriao');
    assert.ok(msgAnfitriao.content.includes('Magistrada'));
    assert.ok(!msgAnfitriao.content.includes('Nem mesmo o Caos conseguiu pescar esse termo'));

    const queryCervero = 'Arthur, o que você anda tocando na guitarra ultimamente?';
    const knowledgeCervero = retrieveAiKnowledge(queryCervero, {
      ...DEFAULT_AI_CONFIG,
      relicPersona: 'cervero',
      roleplayMode: true,
    });
    const msgCervero = generateOfflineResponse(queryCervero, knowledgeCervero, 'cervero', true);
    assert.equal(msgCervero.relicPersona, 'cervero');
    assert.ok(msgCervero.content.includes('parceiro') || msgCervero.content.includes('Gaudérios'));
  });

  test('retrieveAiKnowledge deve formatar Sobrevivente NEX 0% com estágio e somar degree + bonus nas perícias', () => {
    const survivorChar: CharacterSheet = {
      id: 'char_ai_surv',
      name: 'Lucas Sobrevivente',
      player: 'Tester',
      classId: 'class__sobrevivendo_ao_horror__sobrevivente',
      originId: 'origin__livro_base__academico',
      trackId: '',
      rank: 'Recruta',
      affinity: 'Nenhum',
      nex: 0,
      survivorStage: 2,
      peRound: 0,
      attributes: { AGI: 1, FOR: 1, INT: 2, PRE: 2, VIG: 1 },
      pvCurrent: 12,
      pvMax: 12,
      peCurrent: 4,
      peMax: 4,
      sanCurrent: 12,
      sanMax: 12,
      defenseBonus: 0,
      displacement: '9m',
      protection: '',
      resistances: '',
      skills: {
        Investigação: { degree: 5, bonus: 3 },
      },
      inventory: [],
      attacks: [],
      abilities: [],
      entityIds: [],
      notes: '',
      updatedAt: new Date().toISOString(),
    };

    const knowledge = retrieveAiKnowledge('Qual meu limite de PE e meu bônus em Investigação?', DEFAULT_AI_CONFIG, survivorChar);
    assert.ok(knowledge.systemPrompt.includes('Sobrevivente — Estágio 2'));
    assert.ok(knowledge.systemPrompt.includes('Limite de PE por Turno: 1'));
    assert.ok(knowledge.systemPrompt.includes('Investigação (+8)'));
  });
});

describe('SOL-MEL-001: Respostas Curtas (max_tokens) e Diálogo Curto entre 2 Personas em 1 Requisição', () => {
  test('DEFAULT_AI_CONFIG inicia com shortResponses=false e secondaryRelicPersona=null e resolveEffectiveMaxTokens alterna 2048/550', () => {
    assert.equal(DEFAULT_AI_CONFIG.shortResponses, false);
    assert.equal(DEFAULT_AI_CONFIG.secondaryRelicPersona, null);
    assert.equal(SHORT_RESPONSE_MAX_TOKENS, 550);
    assert.equal(DEFAULT_RESPONSE_MAX_TOKENS, 2048);

    assert.equal(resolveEffectiveMaxTokens(DEFAULT_AI_CONFIG), 2048);
    assert.equal(resolveEffectiveMaxTokens({ ...DEFAULT_AI_CONFIG, shortResponses: true }), 550);
  });

  test('retrieveAiKnowledge só ativa diálogo entre 2 personas quando roleplayMode=true e personas forem distintas e capazes de roleplay', () => {
    const dualActive = retrieveAiKnowledge('Falem sobre o equilíbrio.', {
      ...DEFAULT_AI_CONFIG,
      relicPersona: 'anfitriao',
      secondaryRelicPersona: 'magistrada',
      roleplayMode: true,
      shortResponses: true,
    });
    assert.equal(dualActive.dualDialogueActive, true);
    assert.equal(dualActive.resolvedSecondaryPersona, 'magistrada');
    assert.equal(dualActive.shortResponsesActive, true);
    assert.ok(dualActive.systemPrompt.includes('[FALA: anfitriao]'));
    assert.ok(dualActive.systemPrompt.includes('[FALA: magistrada]'));
    assert.ok(dualActive.systemPrompt.includes('DIRETRIZ DE RESPOSTAS CURTAS'));

    // Com roleplayMode=false, não ativa diálogo dual
    const dualDisabled = retrieveAiKnowledge('Falem sobre o equilíbrio.', {
      ...DEFAULT_AI_CONFIG,
      relicPersona: 'anfitriao',
      secondaryRelicPersona: 'magistrada',
      roleplayMode: false,
    });
    assert.equal(dualDisabled.dualDialogueActive, false);
    assert.equal(dualDisabled.resolvedSecondaryPersona, null);

    // Mesma persona como primária e secundária não ativa diálogo
    const samePersona = retrieveAiKnowledge('Oi', {
      ...DEFAULT_AI_CONFIG,
      relicPersona: 'anfitriao',
      secondaryRelicPersona: 'anfitriao',
      roleplayMode: true,
    });
    assert.equal(samePersona.dualDialogueActive, false);
    assert.equal(samePersona.resolvedSecondaryPersona, null);
  });

  test('parseDualPersonaDialogue faz parse de [FALA: ...] e de **Nome:**, e retorna undefined se houver < 2 falas válidas', () => {
    const tagFormatted = `[FALA: anfitriao]
Luzes no palco! A Máscara continua séria demais.

[FALA: magistrada]
Seu ruído é passageiro, Anfitrião. O Equilíbrio permanece.`;
    const turns = parseDualPersonaDialogue(tagFormatted, 'anfitriao', 'magistrada');
    assert.ok(turns);
    assert.equal(turns.length, 2);
    assert.equal(turns[0].speakerPersona, 'anfitriao');
    assert.equal(turns[1].speakerPersona, 'magistrada');

    const colonFormatted = `**O Anfitrião:** Que chatice, Magistrada!
**A Magistrada:** Silêncio no tribunal.`;
    const colonTurns = parseDualPersonaDialogue(colonFormatted, 'anfitriao', 'magistrada');
    assert.ok(colonTurns);
    assert.equal(colonTurns.length, 2);
    assert.equal(colonTurns[0].speakerPersona, 'anfitriao');
    assert.equal(colonTurns[1].speakerPersona, 'magistrada');

    const invalid = parseDualPersonaDialogue('Apenas um texto corrido sem falas.', 'anfitriao', 'magistrada');
    assert.equal(invalid, undefined);
  });

  test('sendAiChatMessage em modo offline com 2 personas em Roleplay Livre usa specificTargets e gera dialogueTurns', async () => {
    const msg = await sendAiChatMessage({
      query: 'Conversem sobre o palco e o equilíbrio!',
      config: {
        ...DEFAULT_AI_CONFIG,
        provider: 'offline',
        relicPersona: 'anfitriao',
        secondaryRelicPersona: 'magistrada',
        roleplayMode: true,
        shortResponses: true,
      },
      chatHistory: [],
    });

    assert.equal(msg.relicPersona, 'anfitriao');
    assert.equal(msg.secondaryRelicPersona, 'magistrada');
    assert.ok(Array.isArray(msg.dialogueTurns) && msg.dialogueTurns.length === 2);
    assert.equal(msg.dialogueTurns![0].speakerPersona, 'anfitriao');
    assert.equal(msg.dialogueTurns![1].speakerPersona, 'magistrada');
    assert.ok(msg.dialogueTurns![0].content.length > 10);
    assert.ok(msg.dialogueTurns![1].content.length > 10);
  });

  test('sendAiChatMessage em provedor OpenAI-compatível (OpenRouter/Ollama) envia max_tokens=550 (ou num_predict=550) e faz 1 única requisição para diálogo dual', async () => {
    const originalFetch = globalThis.fetch;
    const calls: Array<{ url: string; body: any }> = [];

    try {
      globalThis.fetch = (async (url: any, init: any) => {
        const parsedBody = JSON.parse(String(init?.body || '{}'));
        calls.push({ url: String(url), body: parsedBody });
        return {
          ok: true,
          status: 200,
          json: async () => ({
            choices: [
              {
                message: {
                  content: `[FALA: anfitriao]\nZAP! Olha só quem apareceu!\n\n[FALA: deus_da_morte]\nTique... taque... seu brilho já está acabando.`,
                },
              },
            ],
          }),
        } as any;
      }) as any;

      const openRouterMsg = await sendAiChatMessage({
        query: 'Discutam sobre o tempo!',
        config: {
          ...DEFAULT_AI_CONFIG,
          provider: 'openrouter',
          apiKey: 'or-test-key',
          relicPersona: 'anfitriao',
          secondaryRelicPersona: 'deus_da_morte',
          roleplayMode: true,
          shortResponses: true,
        },
        chatHistory: [],
      });

      assert.equal(calls.length, 1, 'Diálogo dual deve ocorrer em exatamente 1 requisição');
      assert.equal(calls[0].body.max_tokens, 550);
      assert.equal(openRouterMsg.secondaryRelicPersona, 'deus_da_morte');
      assert.equal(openRouterMsg.dialogueTurns?.length, 2);

      // Ollama /api/chat usa options.num_predict=550
      await sendAiChatMessage({
        query: 'Fale rápido',
        config: {
          ...DEFAULT_AI_CONFIG,
          provider: 'ollama',
          endpoint: 'http://localhost:11434/api/chat',
          relicPersona: 'none',
          shortResponses: true,
        },
        chatHistory: [],
      });
      assert.equal(calls.length, 2);
      assert.equal(calls[1].body.options?.num_predict, 550);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  test('cleanInternalTags converte marcadores [FALA: ...] em rótulos legíveis para cópia e fallback visual', () => {
    const cleaned = cleanInternalTags('[FALA: anfitriao]\nOlá!\n\n[FALA: deus_da_morte]\nTempo.');
    assert.ok(!cleaned.includes('[FALA:'), 'Não deve restar tag [FALA:] crua');
    assert.ok(cleaned.includes('**O Anfitrião:** Olá!'));
    assert.ok(cleaned.includes('**O Deus da Morte:** Tempo.'));
  });
});

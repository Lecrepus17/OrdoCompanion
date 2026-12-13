import './setup';
import test, { describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import MasterScreen from '../src/app/(tabs)/master';
import TableScreen from '../src/app/(tabs)/table';
import {
  renderWithProviders,
  cleanup,
  fireClick,
  changeInputText,
} from './frontendTestUtils';
import { defaultRepository } from '../src/repositories/OfflineDataRepository';
import { Campaign } from '../src/types/compendium';
import { virtualTableManager } from '../src/services/virtualTable/VirtualTableManager';
import { LocalSimTableConnector } from '../src/services/virtualTable/LocalSimTableConnector';

describe('Frontend - Lote 5: Central do Mestre (SOL-MEL-005) & Mesa Virtual VTT (SOL-MEL-006)', () => {
  const sampleCampaign: Campaign = {
    id: 'camp_lote5_1',
    title: 'Operação Névoa Tática',
    subtitle: 'Caso de Teste Lote 5',
    description: 'Validação do Balanceador de Encontros e Escudo do Mestre.',
    threatLevel: 'Veterano',
    recommendedRank: 'Operador',
    masterNotes: 'Notas secretas.',
    stories: [
      {
        id: 'scene_1',
        title: 'Laboratório Submerso',
        summary: 'Entrada inundada do complexo.',
        details: 'Há vestígios de ritual de Morte.',
        clues: [{ id: 'clue_1', text: 'Diário do pesquisador', isFound: true }],
        isCompleted: false,
        order: 1,
      },
    ],
    monsters: [
      {
        id: 'mon_alive',
        name: 'Zumbi de Sangue',
        vd: 20,
        pvCurrent: 45,
        pvMax: 45,
        defense: 15,
        element: 'Sangue',
      },
      {
        id: 'mon_dead',
        name: 'Cultista Caído',
        vd: 15,
        pvCurrent: 0,
        pvMax: 20,
        defense: 12,
        element: 'Nenhum',
      },
    ],
    agents: [
      {
        id: 'link_1',
        sourceType: 'manual_sheet',
        linkedAt: new Date().toISOString(),
        characterSheet: {
          id: 'char_lote5_1',
          name: 'Arthur Cervero',
          player: 'Jogador',
          nex: 20,
          rank: 'Operador',
          originId: '',
          classId: 'Combatente',
          trackId: '',
          affinity: 'Sangue',
          attributes: { AGI: 2, FOR: 3, INT: 1, PRE: 1, VIG: 2 },
          pvCurrent: 30,
          pvMax: 30,
          peCurrent: 10,
          peMax: 10,
          sanCurrent: 20,
          sanMax: 20,
          defenseBonus: 0,
          skills: {},
          entityIds: [],
          notes: '',
          updatedAt: new Date().toISOString(),
        },
      },
    ],
    initiatives: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  beforeEach(async () => {
    await cleanup();
    LocalSimTableConnector.resetLocalRooms();
    await virtualTableManager.leaveTable();
    await defaultRepository.saveCampaigns([sampleCampaign]);
  });

  afterEach(async () => {
    await cleanup();
    await virtualTableManager.leaveTable();
    LocalSimTableConnector.resetLocalRooms();
  });

  test('MasterScreen: exibe Balanceador de Encontros na aba Ameaças e alterna filtro Apenas vivas', async () => {
    const { getByText, getByTestId, queryByText } = await renderWithProviders(
      <MasterScreen />,
      { mobile: 'android' }
    );

    await fireClick(getByText('Ameaças & Monstros'));

    const balancerCard = getByTestId('master-encounter-balancer-card');
    assert.ok(balancerCard);
    // NEX 20% vs VD 20 (apenas viva) => Equilibrado (Canônico)
    assert.ok(getByText(/Equilibrado \(Canônico\)/i));

    // Desativa "Apenas vivas" -> passa a somar VD 20 + 15 = 35 (Mortal/Extremo contra 20% NEX)
    await fireClick(getByTestId('btn-balancer-only-alive'));
    assert.ok(queryByText(/Mortal \/ Extremo/i));
  });

  test('MasterScreen: abre Escudo do Mestre 100% offline, navega entre abas e filtra via busca', async () => {
    const { getByTestId, getByText, queryByText, queryByTestId } = await renderWithProviders(
      <MasterScreen />,
      { mobile: false }
    );

    await fireClick(getByTestId('btn-open-master-screen'));
    assert.ok(getByTestId('master-screen-modal'));
    assert.ok(getByText('Escudo do Mestre'));
    assert.ok(getByText('100% OFFLINE'));

    // Troca para aba Manobras
    await fireClick(getByTestId('master-screen-tab-maneuvers'));
    assert.ok(getByText('Manobras Oficiais'));

    // Busca rápida em todas as seções
    await changeInputText(
      getByTestId('master-screen-search-input') as HTMLInputElement,
      'Camuflagem Total'
    );
    assert.ok(getByText('Camuflagem Total'));
    assert.strictEqual(Boolean(queryByText('Manobras Oficiais')), false);

    // Fecha modal
    await fireClick(getByTestId('master-screen-close-btn'));
    assert.strictEqual(Boolean(queryByText('100% OFFLINE')), false);
    assert.equal(queryByTestId('master-screen-modal'), null);
  });

  test('TableScreen: trava sala, executa rolagem secreta/sussurro e envia handout na aba Cena & Pistas', async () => {
    const res = await virtualTableManager.createTable({
      title: 'Sessão Segura Lote 5',
      masterId: 'master_lote5',
      masterName: 'Mestre Veríssimo',
      pin: '4321',
      useLocalSim: true,
    });
    assert.equal(res.success, true);

    const { getByTestId, getByText, queryByTestId } = await renderWithProviders(
      <TableScreen />,
      { mobile: 'android' }
    );

    // Badge de PIN e código da sala
    assert.ok(getByTestId('vtt-pin-badge'));
    assert.ok(getByTestId('vtt-copy-code-btn'));

    // Trava a sala na aba Equipe
    assert.strictEqual(Boolean(queryByTestId('vtt-locked-badge')), false);
    await fireClick(getByTestId('vtt-toggle-lock-btn'));
    assert.ok(getByTestId('vtt-locked-badge'));

    // Aba Rolagens: ativa modo secreto e realiza rolagem
    await fireClick(getByText(/Rolagens/i));
    await fireClick(getByTestId('vtt-secret-roll-toggle'));
    assert.ok(getByText(/Modo Secreto ATIVO/i));
    await fireClick(getByTestId('vtt-send-roll-btn'));
    assert.ok(getByText(/SECRETA \(MESTRE\)/i));

    // Aba Cena & Pistas: envio rápido de handout
    await fireClick(getByText(/Cena & Pistas/i));
    assert.ok(getByTestId('vtt-quick-handout-box'));
    await changeInputText(
      getByTestId('vtt-handout-title-input') as HTMLInputElement,
      'Bilhete da Ordem'
    );
    await changeInputText(
      getByTestId('vtt-handout-content-input') as HTMLInputElement,
      'Encontrem-me na doca 4 à meia-noite.'
    );
    await fireClick(getByTestId('vtt-send-handout-btn'));
    assert.ok(getByText('Bilhete da Ordem'));
    assert.ok(getByText('Encontrem-me na doca 4 à meia-noite.'));
  });

  test('TableScreen Lote 10: badge de modo, troca de agente, controles de combate, sussurro direcionado, pistas e ferramentas do Mestre', async () => {
    const agentB = {
      ...sampleCampaign.agents[0].characterSheet!,
      id: 'char_l10_b',
      name: 'Elizabeth Webber',
      classId: 'Especialista',
      nex: 35,
    };
    await defaultRepository.saveCharacters([
      sampleCampaign.agents[0].characterSheet!,
      agentB,
    ]);

    const res = await virtualTableManager.createTable({
      title: 'Sessão Completa Lote 10',
      masterId: 'master_lote10',
      masterName: 'Mestre Lote 10',
      campaignId: sampleCampaign.id,
      useLocalSim: true,
    });
    assert.equal(res.success, true);

    // Conecta um jogador simulado na mesma sala local para testar sussurro direcionado
    const playerConn = new LocalSimTableConnector();
    await playerConn.connect(res.roomId, {
      userId: 'player_l10_1',
      userName: 'Thiago',
      role: 'player',
      isOnline: true,
      lastPing: Date.now(),
    });

    await virtualTableManager.addMonsterToInitiative({
      id: 'mon_l10_1',
      name: 'Carniçal Preto',
      initiative: 15,
      pvCurrent: 50,
      pvMax: 50,
      isHidden: false,
    });
    await virtualTableManager.broadcastScene({
      id: 'scene_l10_1',
      title: 'Arquivo Subterrâneo',
      summary: 'Estantes metálicas enferrujadas.',
      clues: [{ id: 'clue_l10_1', text: 'Mapa da Membrana', isFound: false }],
      broadcastedAt: new Date().toISOString(),
    });

    const { getByTestId, getByText, queryByTestId, queryByText } = await renderWithProviders(
      <TableScreen />,
      { mobile: 'android' }
    );

    // 1. Badge de modo de conexão (Simulação Local)
    assert.ok(getByTestId('vtt-connection-mode-badge'));
    assert.ok(getByText(/Simulação Local/i));

    // 2. Troca de agente dentro da mesa sem sair (SOL-MEL-004)
    await fireClick(getByTestId('vtt-switch-agent-btn'));
    assert.ok(getByTestId('vtt-switch-agent-modal'));
    await fireClick(getByTestId('vtt-switch-agent-option-char_l10_b'));
    assert.equal(virtualTableManager.getCurrentParticipant()?.agent?.name, 'Elizabeth Webber');

    await fireClick(getByTestId('vtt-switch-agent-btn'));
    await fireClick(getByTestId('vtt-switch-agent-none'));
    assert.equal(virtualTableManager.getCurrentParticipant()?.agent, undefined);

    // 3. Aba Combate: editar PV, ocultar, importar da campanha e remover (SOL-MEL-006 a)
    await fireClick(getByText(/Combate/i));
    const entryId = virtualTableManager.getRoomState()!.combat.entries[0].id;
    await fireClick(getByTestId(`vtt-combat-pv-minus5-${entryId}`));
    assert.ok(getByText('PV: 45/50'));

    await fireClick(getByTestId(`vtt-combat-toggle-hidden-${entryId}`));
    assert.ok(getByTestId(`vtt-combat-hidden-badge-${entryId}`));

    await fireClick(getByTestId(`vtt-combat-remove-${entryId}`));
    assert.equal(queryByTestId(`table-init-${entryId}`), null);

    // 4. Aba Rolagens: seletor de sussurro para jogador (SOL-MEL-006 b)
    await fireClick(getByText(/Rolagens/i));
    await fireClick(getByTestId('vtt-secret-roll-toggle'));
    assert.ok(getByTestId('vtt-whisper-target-bar'));
    await fireClick(getByTestId('vtt-whisper-target-player_l10_1'));
    await fireClick(getByTestId('vtt-send-roll-btn'));
    assert.ok(getByText(/SUSSURRO ➔ THIAGO/i));

    // 5. Aba Cena & Pistas: revelar pista e limpar cena (SOL-MEL-006 c)
    await fireClick(getByText(/Cena & Pistas/i));
    assert.ok(getByText('Mapa da Membrana'));
    await fireClick(getByTestId('vtt-toggle-clue-clue_l10_1'));
    assert.equal(
      virtualTableManager.getRoomState()?.activeScene?.clues[0].isFound,
      true
    );
    await fireClick(getByTestId('vtt-clear-scene-btn'));
    assert.equal(queryByText('Arquivo Subterrâneo'), null);

    // 6. Menu Ferramentas do Mestre: abre Escudo do Mestre e importa ameaça da campanha (SOL-MEL-006 d)
    await fireClick(getByTestId('vtt-master-tools-btn'));
    assert.ok(getByTestId('vtt-master-tools-modal'));
    await fireClick(getByTestId('vtt-tool-master-screen'));
    assert.ok(getByTestId('master-screen-modal'));
    await fireClick(getByTestId('master-screen-close-btn'));

    await fireClick(getByTestId('vtt-master-tools-btn'));
    await fireClick(getByTestId('vtt-tool-import-threats'));
    await fireClick(getByTestId('vtt-import-campaign-monster-mon_alive'));
    assert.ok(
      virtualTableManager
        .getRoomState()
        ?.combat.entries.some((e) => e.name === 'Zumbi de Sangue')
    );

    await playerConn.disconnect();
  });

  test('Revisão VTT: jogador vê banner neutro quando turno atual é de combatente oculto sem vazar nome', async () => {
    const masterConn = new LocalSimTableConnector();
    const roomCode = 'ORD-HIDD1';
    const masterConnected = await masterConn.connect(
      roomCode,
      {
        userId: 'master_hidden_1',
        userName: 'Mestre',
        role: 'master',
        isOnline: true,
        lastPing: Date.now(),
      },
      {
        title: 'Mesa Turno Oculto',
        masterId: 'master_hidden_1',
        masterName: 'Mestre',
      }
    );
    assert.equal(masterConnected, true);

    await masterConn.updateCombat({
      isActive: true,
      round: 1,
      currentTurnIndex: 0,
      entries: [
        {
          id: 'init_secret_1',
          refId: 'mon_secret_1',
          type: 'monster',
          name: 'Degolificada Secreta',
          initiative: 25,
          pvCurrent: 120,
          pvMax: 120,
          isHidden: true,
        },
      ],
    });

    const joinRes = await virtualTableManager.joinTable({
      roomId: roomCode,
      userId: 'player_observer_1',
      userName: 'Jogador',
      useLocalSim: true,
    });
    assert.equal(joinRes.success, true);

    const { getByTestId, getByText, queryByText } = await renderWithProviders(<TableScreen />, {
      mobile: 'android',
    });

    await fireClick(getByText(/Combate/i));
    assert.ok(getByTestId('vtt-hidden-turn-banner'));
    assert.equal(queryByText('Degolificada Secreta'), null);

    await masterConn.disconnect();
  });
});

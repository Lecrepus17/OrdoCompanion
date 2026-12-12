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
});

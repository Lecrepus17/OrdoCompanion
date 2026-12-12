import './setup';
import React from 'react';
import test, { describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  renderWithProviders,
  cleanup,
  fireClick,
  changeInputText,
} from './frontendTestUtils';
import { HorrorSceneTrackerModal } from '../src/components/HorrorSceneTrackerModal';
import { InvestigationBoardModal } from '../src/components/InvestigationBoardModal';
import { TensionAndSoundModal } from '../src/components/TensionAndSoundModal';
import { OnboardingModal } from '../src/components/OnboardingModal';
import { QuickSearchModal } from '../src/components/QuickSearchModal';
import { SessionJournalPanel } from '../src/components/SessionJournalPanel';
import MasterScreen from '../src/app/(tabs)/master';
import CharactersScreen from '../src/app/(tabs)/characters';
import { defaultRepository } from '../src/repositories/OfflineDataRepository';
import { Campaign, CharacterSheet, HorrorSceneState } from '../src/types/compendium';

describe('Frontend - Lote 7 (SOL-MEL-007, 008, 009, 010)', () => {
  beforeEach(async () => {
    await cleanup();
  });

  afterEach(async () => {
    await cleanup();
  });

  test('OnboardingModal navega pelos 3 passos e permite Pular ou abrir Termos/Privacidade', async () => {
    let closed = false;
    const ui = await renderWithProviders(
      <OnboardingModal visible={true} onClose={() => { closed = true; }} />
    );

    assert.ok(ui.getByText(/Operação Offline-First/i));
    await fireClick(ui.getByTestId('onboarding-next-btn'));
    assert.ok(ui.getByText(/Privacidade \(LGPD\) & Termos/i));
    assert.ok(ui.getByTestId('onboarding-open-privacy-btn'));
    assert.ok(ui.getByTestId('onboarding-open-terms-btn'));

    await fireClick(ui.getByTestId('onboarding-next-btn'));
    assert.ok(ui.getByText(/Acervo Oficial & Desbloqueio via PDF/i));
    await fireClick(ui.getByTestId('onboarding-skip-btn'));
    assert.equal(closed, true);
  });

  test('QuickSearchModal filtra resultados e fecha ao clicar no botão fechar', async () => {
    let closed = false;
    const ui = await renderWithProviders(
      <QuickSearchModal visible={true} onClose={() => { closed = true; }} />
    );

    const input = ui.getByTestId('quick-search-input');
    await changeInputText(input as HTMLInputElement, 'Mestre');
    assert.ok(ui.getByTestId('quick-search-item-tab_master'));

    await fireClick(ui.getByTestId('quick-search-close-btn'));
    assert.equal(closed, true);
  });

  test('QuickSearchModal ao selecionar um agente fecha busca e abre o dossiê do agente', async () => {
    const TINY_AVATAR =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const sheet: CharacterSheet = {
      id: 'char_qs_1',
      name: 'Arthur Cervero',
      player: 'Guaxinim',
      nex: 50,
      rank: 'Agente Especial',
      originId: 'operario',
      classId: 'combatente',
      trackId: 'guerreiro',
      affinity: 'Sangue',
      attributes: { AGI: 3, FOR: 3, INT: 1, PRE: 2, VIG: 3 },
      pvCurrent: 60,
      pvMax: 60,
      peCurrent: 25,
      peMax: 25,
      sanCurrent: 35,
      sanMax: 35,
      defenseBonus: 0,
      skills: {},
      entityIds: [],
      notes: '',
      avatarUri: TINY_AVATAR,
      updatedAt: new Date().toISOString(),
    };
    await defaultRepository.saveCharacters([sheet]);

    let closed = false;
    const ui = await renderWithProviders(
      <QuickSearchModal visible={true} onClose={() => { closed = true; }} />
    );

    const input = ui.getByTestId('quick-search-input');
    await changeInputText(input as HTMLInputElement, 'Arthur');
    await fireClick(ui.getByTestId(`quick-search-item-char_${sheet.id}`));

    assert.equal(closed, true);
    assert.ok(ui.getByTestId('preview-character-avatar'));
    assert.ok(ui.getByText('Arthur Cervero'));
  });

  test('HorrorSceneTrackerModal inicia cena de Furtividade e exibe participantes', async () => {
    let saved: HorrorSceneState | undefined;
    const ui = await renderWithProviders(
      <HorrorSceneTrackerModal
        visible={true}
        onClose={() => {}}
        scene={undefined}
        campaignAgents={[
          {
            id: 'ag_1',
            sourceType: 'manual_sheet',
            linkedAt: new Date().toISOString(),
            characterSheet: {
              id: 'c_1',
              name: 'Cesar Cohen',
              player: 'Calango',
              nex: 25,
              rank: 'Operador',
              originId: 'ti',
              classId: 'especialista',
              trackId: '',
              affinity: 'Nenhum',
              attributes: { AGI: 2, FOR: 1, INT: 4, PRE: 2, VIG: 1 },
              pvCurrent: 22,
              pvMax: 22,
              peCurrent: 15,
              peMax: 15,
              sanCurrent: 24,
              sanMax: 24,
              defenseBonus: 0,
              skills: {},
              entityIds: [],
              notes: '',
              updatedAt: new Date().toISOString(),
            },
          },
        ]}
        onSaveScene={(next) => {
          saved = next;
        }}
      />
    );

    await fireClick(ui.getByTestId('horror-mode-stealth-btn'));
    await fireClick(ui.getByTestId('horror-start-scene-btn'));
    assert.ok(saved);
    assert.equal(saved?.mode, 'stealth');
    assert.equal(saved?.participants[0].name, 'Cesar Cohen');
  });

  test('InvestigationBoardModal cria nó e adapta layout para viewport mobile (lista conectada)', async () => {
    let savedNodes = 0;
    const ui = await renderWithProviders(
      <InvestigationBoardModal
        visible={true}
        onClose={() => {}}
        board={{ nodes: [], edges: [], updatedAt: new Date().toISOString() }}
        onSaveBoard={(b) => {
          savedNodes = b.nodes.length;
        }}
      />,
      { mobile: 'android' }
    );

    await fireClick(ui.getByTestId('inv-open-new-node-btn'));
    await changeInputText(ui.getByTestId('inv-node-title-input') as HTMLInputElement, 'Foto da Mansão');
    await fireClick(ui.getByTestId('inv-save-node-btn'));
    assert.equal(savedNodes, 1);
  });

  test('TensionAndSoundModal no Android exibe aviso leve sem usar Web Audio e altera presets de timer', async () => {
    const ui = await renderWithProviders(
      <TensionAndSoundModal visible={true} onClose={() => {}} />,
      { mobile: 'android' }
    );

    assert.ok(ui.getByTestId('sound-native-notice'));
    await fireClick(ui.getByTestId('tension-preset-60'));
    assert.equal(ui.getByTestId('tension-clock-display').textContent, '01:00');
  });

  test('SessionJournalPanel cria nova entrada datada e atualiza lista', async () => {
    let latestCount = 0;
    const ui = await renderWithProviders(
      <SessionJournalPanel
        logs={[]}
        onChangeLogs={(next) => {
          latestCount = next.length;
        }}
      />
    );

    await fireClick(ui.getByTestId('btn-journal-toggle-form'));
    await changeInputText(ui.getByTestId('journal-input-title') as HTMLInputElement, 'Noite em Carpazinha');
    await changeInputText(ui.getByTestId('journal-input-summary') as HTMLInputElement, 'Encontramos o símbolo.');
    await fireClick(ui.getByTestId('btn-journal-save'));
    assert.equal(latestCount, 1);
  });

  test('MasterScreen exibe barra de Ferramentas de Sessão quando há campanha ativa', async () => {
    const camp: Campaign = {
      id: 'camp_lote7',
      title: 'Sinais do Outro Lado',
      stories: [],
      monsters: [],
      agents: [],
      initiatives: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await defaultRepository.saveCampaigns([camp]);

    const ui = await renderWithProviders(<MasterScreen />);
    assert.ok(ui.getByTestId('btn-master-open-horror-tracker'));
    assert.ok(ui.getByTestId('btn-master-open-investigation-board'));
    assert.ok(ui.getByTestId('btn-master-open-tension-sound'));
    assert.ok(ui.getByTestId('btn-master-open-session-journal'));
  });

  test('CharactersScreen exibe retrato na listagem e controles de avatar/diário na ficha', async () => {
    const sheet: CharacterSheet = {
      id: 'char_l7_ui',
      name: 'Thiago Fritz',
      player: 'Rakin',
      nex: 20,
      rank: 'Operador',
      originId: 'jornalista',
      classId: 'especialista',
      trackId: '',
      affinity: 'Nenhum',
      attributes: { AGI: 2, FOR: 2, INT: 3, PRE: 2, VIG: 2 },
      pvCurrent: 24,
      pvMax: 24,
      peCurrent: 12,
      peMax: 12,
      sanCurrent: 22,
      sanMax: 22,
      defenseBonus: 0,
      skills: {},
      entityIds: [],
      notes: '',
      updatedAt: new Date().toISOString(),
    };
    await defaultRepository.saveCharacters([sheet]);

    const ui = await renderWithProviders(<CharactersScreen />);
    assert.ok(ui.getByTestId(`char-list-avatar-${sheet.id}`));
    await fireClick(ui.getByTestId(`char-card-${sheet.id}`));
    assert.ok(ui.getByTestId('sheet-agent-avatar'));
    assert.ok(ui.getByTestId('btn-pick-agent-avatar'));
  });
});

import './setup';
import test, { describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import CompendiumScreen from '../src/app/(tabs)/index';
import { HorizontalScrollView } from '../src/components/HorizontalScrollView';
import { defaultRepository } from '../src/repositories/OfflineDataRepository';
import {
  collectAgentCompendiumEntityIds,
  getAgentMaxRitualCircle,
  isEntityCompatibleWithAgent,
} from '../src/utils/compendiumAgentFilter';
import { CharacterSheet, CompendiumFilters } from '../src/types/compendium';
import {
  renderWithProviders,
  cleanup,
  fireClick,
} from './frontendTestUtils';

const BASE_FILTERS: CompendiumFilters = {
  query: '',
  category: 'all',
  bookId: 'all',
  element: 'all',
  circle: 'all',
  itemCategory: 'all',
  powerType: 'all',
  classes: [],
  excludedTypes: ['rules', 'missionStories'],
  onlyFavorites: false,
  onlyCustomOrEdited: false,
  agentId: 'all',
  agentFilterMode: 'owned',
  sortBy: 'default',
  executionFilter: 'all',
  onlyWithDice: false,
  onlyWithPageRef: false,
};

function buildTestAgent(overrides?: Partial<CharacterSheet>): CharacterSheet {
  const all = defaultRepository.getAllEntities();
  const ritual = all.find((e) => e.category === 'ritual' && /cicatriza/i.test(e.name)) || all.find((e) => e.category === 'ritual')!;
  const power = all.find((e) => e.category === 'power')!;
  const cls = all.find((e) => e.category === 'class' && /ocultista/i.test(e.name)) || all.find((e) => e.category === 'class')!;
  const track = all.find((e) => e.category === 'track') || undefined;
  const origin = all.find((e) => e.category === 'origin')!;
  const weapon = all.find((e) => e.category === 'weapon')!;
  const item = all.find((e) => e.category === 'item')!;
  const condition = all.find((e) => e.category === 'condition')!;
  const skill = all.find((e) => e.category === 'skill')!;

  return {
    id: 'test-agent-filter-1',
    name: 'Agente Veríssimo Teste',
    player: 'Tester',
    nex: 35,
    rank: 'Operador',
    originId: origin.id,
    classId: cls.id,
    trackId: track?.id || '',
    affinity: 'Morte',
    attributes: { AGI: 2, FOR: 1, INT: 3, PRE: 3, VIG: 2 },
    pvCurrent: 20,
    pvMax: 20,
    peCurrent: 25,
    peMax: 25,
    sanCurrent: 30,
    sanMax: 30,
    defenseBonus: 0,
    protection: item.name,
    skills: {
      [skill.name]: { degree: 5, bonus: 0 },
    },
    attacks: [
      {
        id: 'atk_1',
        name: weapon.name,
        test: 'Pontaria',
        damage: '1d12',
        critical: '19/x3',
        range: 'Curto',
        special: '',
        sourceWeaponId: weapon.id,
      },
    ],
    inventory: [
      {
        id: 'inv_1',
        name: item.name,
        category: 'I',
        spaces: 1,
        sourceEntityId: item.id,
      },
    ],
    abilities: [],
    activeConditions: [condition.name],
    entityIds: [ritual.id, power.id],
    notes: '',
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe('Compêndio - Linhas Separadas, Filtro por Agente & Filtros Avançados', () => {
  beforeEach(async () => {
    await cleanup();
    await defaultRepository.initialize();
  });

  afterEach(async () => {
    await cleanup();
  });

  test('deve separar Elementos em linha própria distinta de Círculos de Ritual e Tipos de Poder', async () => {
    const { getByText, queryByTestId, getByTestId } = await renderWithProviders(
      <CompendiumScreen />,
      { mobile: false }
    );

    assert.ok(getByTestId('compendium-category-chips'));
    assert.ok(getByTestId('compendium-class-chips'));
    const elementRow = getByTestId('compendium-element-chips');
    assert.ok(elementRow);
    assert.equal(queryByTestId('compendium-ritual-circle-chips'), null);
    assert.equal(queryByTestId('compendium-power-type-chips'), null);

    // Seleciona Rituais -> linha de círculos aparece separada da linha de elementos
    await fireClick(getByText('Rituais'));
    const circleRow = getByTestId('compendium-ritual-circle-chips');
    assert.ok(circleRow);
    assert.equal(elementRow.contains(circleRow), false);
    assert.equal(circleRow.contains(elementRow), false);
    assert.ok(circleRow.textContent?.includes('1º Círculo'));
    assert.equal(elementRow.textContent?.includes('1º Círculo'), false);
    assert.ok(queryByTestId('btn-compendium-print-ritual-cards'));

    // Seleciona Poderes -> linha de tipos de poder aparece separada da linha de elementos
    await fireClick(getByText('Poderes'));
    const powerRow = getByTestId('compendium-power-type-chips');
    assert.ok(powerRow);
    assert.equal(elementRow.contains(powerRow), false);
    assert.equal(powerRow.contains(elementRow), false);
    assert.ok(powerRow.textContent?.includes('Poderes de Classe'));
    assert.equal(elementRow.textContent?.includes('Poderes de Classe'), false);
  });

  test('collectAgentCompendiumEntityIds deve reunir classe, trilha, origem, rituais, poderes, ataques, inventário, proteção, perícias e condições', () => {
    const all = defaultRepository.getAllEntities();
    const agent = buildTestAgent();
    const ids = collectAgentCompendiumEntityIds(agent, all, [], []);

    assert.ok(ids.has(agent.classId), 'Deve incluir classe');
    if (agent.trackId) assert.ok(ids.has(agent.trackId), 'Deve incluir trilha');
    assert.ok(ids.has(agent.originId), 'Deve incluir origem');
    for (const eid of agent.entityIds) {
      assert.ok(ids.has(eid), `Deve incluir entityId ${eid}`);
    }
    assert.ok(ids.has(agent.attacks![0].sourceWeaponId!), 'Deve incluir arma do ataque');
    assert.ok(ids.has(agent.inventory![0].sourceEntityId!), 'Deve incluir item do inventário');

    const skillName = Object.keys(agent.skills)[0];
    const skillEnt = all.find((e) => e.category === 'skill' && e.name === skillName);
    if (skillEnt) assert.ok(ids.has(skillEnt.id), 'Deve incluir perícia treinada');

    const condName = agent.activeConditions![0];
    const condEnt = all.find((e) => e.category === 'condition' && e.name === condName);
    if (condEnt) assert.ok(ids.has(condEnt.id), 'Deve incluir condição ativa');

    // No repositório, filtro por agente 'owned' mostra tudo daquele agente ignorando exclusões globais
    const found = defaultRepository.searchEntities(
      { ...BASE_FILTERS, agentId: agent.id, agentFilterMode: 'owned', excludedTypes: ['rituals', 'origins', 'weapons', 'items', 'conditions', 'powers'] },
      new Set(),
      { agentEntityIds: ids, agentSheet: agent, agentClassName: 'Ocultista' }
    );
    assert.equal(found.length, ids.size);
  });

  test('fluxo completo no modal de Filtros Avançados: selecionar agente, exibir banner, refinar por categoria e limpar', async () => {
    const agent = buildTestAgent();
    await defaultRepository.saveCharacters([agent]);

    const { getByTestId, queryByTestId, getByText } = await renderWithProviders(
      <CompendiumScreen />,
      { mobile: false }
    );

    // Abre modal de Filtros Avançados
    await fireClick(getByTestId('btn-compendium-advanced-filters'));
    const agentPill = getByTestId(`filter-agent-${agent.id}`);
    assert.ok(agentPill.textContent?.includes(agent.name));

    await fireClick(agentPill);
    // Fecha modal pelo botão "Ver X Resultados"
    await fireClick(getByText(/Ver \d+ Resultados/i));

    const banner = getByTestId('compendium-active-agent-banner');
    assert.ok(banner.textContent?.includes(agent.name));

    // Refina por categoria Rituais
    await fireClick(getByText('Rituais'));
    assert.ok(getByTestId('compendium-active-agent-banner'));

    // Limpa filtro por agente
    await fireClick(getByTestId('btn-clear-agent-filter'));
    assert.equal(queryByTestId('compendium-active-agent-banner'), null);
  });

  test('novos filtros avançados no repositório: sortBy, executionFilter, onlyWithDice, onlyWithPageRef e modo compatible', () => {
    const asc = defaultRepository.searchEntities({ ...BASE_FILTERS, category: 'ritual', sortBy: 'name_asc' });
    const desc = defaultRepository.searchEntities({ ...BASE_FILTERS, category: 'ritual', sortBy: 'name_desc' });
    assert.ok(asc.length > 2);
    assert.equal(asc[0].name, desc[desc.length - 1].name);

    const creaturesVdDesc = defaultRepository.searchEntities({ ...BASE_FILTERS, category: 'creature', sortBy: 'vd_desc' });
    if (creaturesVdDesc.length >= 2) {
      assert.ok((creaturesVdDesc[0].vd ?? -1) >= (creaturesVdDesc[1].vd ?? -1));
    }

    const padraoExec = defaultRepository.searchEntities({ ...BASE_FILTERS, category: 'ritual', executionFilter: 'padrão' });
    assert.ok(padraoExec.every((e) => (e.execution || '').toLowerCase().includes('padr')));

    const withDice = defaultRepository.searchEntities({ ...BASE_FILTERS, onlyWithDice: true });
    assert.ok(withDice.length > 0);
    assert.ok(withDice.every((e) => (e.diceFormulas && e.diceFormulas.length > 0) || Boolean(e.damage?.trim())));

    const withPageRef = defaultRepository.searchEntities({ ...BASE_FILTERS, onlyWithPageRef: true });
    assert.ok(withPageRef.every((e) => typeof e.pageNumber === 'number' && e.pageNumber > 0));

    // Compatibilidade por NEX/Classe
    assert.equal(getAgentMaxRitualCircle(20, true), 1);
    assert.equal(getAgentMaxRitualCircle(25, true), 2);
    assert.equal(getAgentMaxRitualCircle(55, true), 3);
    assert.equal(getAgentMaxRitualCircle(85, true), 4);
    assert.equal(getAgentMaxRitualCircle(40, false), 1);
    assert.equal(getAgentMaxRitualCircle(45, false), 2);
    assert.equal(getAgentMaxRitualCircle(75, false), 3);

    const agent = buildTestAgent({ nex: 20 });
    const ritual4 = defaultRepository.getAllEntities().find((e) => e.category === 'ritual' && e.circle === 4);
    if (ritual4) {
      assert.equal(isEntityCompatibleWithAgent(ritual4, agent, 'Ocultista'), false);
    }
    const creature = defaultRepository.getAllEntities().find((e) => e.category === 'creature');
    if (creature) {
      assert.equal(isEntityCompatibleWithAgent(creature, agent, 'Ocultista'), false);
    }
  });

  test('HorizontalScrollView renderiza em Web, Android e iOS sem vazar APIs DOM no Hermes', async () => {
    for (const mobile of [false, 'android', 'ios'] as const) {
      const { getByText } = await renderWithProviders(
        <HorizontalScrollView testID="hs-smoke">
          <span>Item A</span>
          <span>Item B</span>
        </HorizontalScrollView>,
        { mobile }
      );
      assert.ok(getByText('Item A'));
      await cleanup();
    }

    const hsCode = fs.readFileSync(
      path.resolve(__dirname, '../src/components/HorizontalScrollView.tsx'),
      'utf8'
    );
    const agentFilterCode = fs.readFileSync(
      path.resolve(__dirname, '../src/utils/compendiumAgentFilter.ts'),
      'utf8'
    );
    assert.ok(
      hsCode.includes("Platform.OS !== 'web' || typeof window === 'undefined'"),
      'HorizontalScrollView deve guardar acessos a window para Hermes Android'
    );
    assert.equal(/\b(window|document|navigator)\./.test(agentFilterCode), false);
  });
});

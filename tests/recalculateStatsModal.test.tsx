import './setup';
import test, { describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import RecalculateStatsModal from '../src/components/RecalculateStatsModal';
import { renderWithProviders, cleanup, fireClick } from './frontendTestUtils';
import { CharacterSheet, CompendiumEntity } from '../src/types/compendium';

const mockCombatente: CompendiumEntity = {
  id: 'class__livro_base__combatente',
  category: 'class',
  subCategory: 'Classe',
  name: 'Combatente',
  bookId: 'livro_base',
  bookTitle: 'Ordem Paranormal RPG',
  pageNumber: 24,
  element: 'Nenhum',
  summary: '',
  description: '',
  tags: [],
};

const getEntityById = (id: string) =>
  id === mockCombatente.id ? mockCombatente : undefined;

function makeSampleChar(overrides: Partial<CharacterSheet> = {}): CharacterSheet {
  return {
    id: 'char_modal_recalc',
    name: 'Agente Dante',
    player: 'Pedro',
    nex: 20,
    rank: 'Operador',
    originId: 'origin__livro_base__militar',
    classId: mockCombatente.id,
    trackId: '',
    affinity: 'Nenhum',
    attributes: { AGI: 1, FOR: 2, INT: 1, PRE: 1, VIG: 2 },
    pvCurrent: 30,
    pvMax: 52, // inflado (correto sem poder: 40; com Sangue de Ferro: 48)
    peCurrent: 12,
    peMax: 12,
    sanCurrent: 21,
    sanMax: 21, // sem desconto de transcendência (correto: 18)
    peRound: 4,
    dtRituals: 15,
    defenseBonus: 0,
    skills: {},
    abilities: [
      {
        id: 'ab_sf_manual',
        name: 'Sangue de Ferro',
        cost: 'Passiva',
        originPage: 'Poder Paranormal (Sangue)',
        description: '+2 PV por NEX',
        type: 'poder',
      },
    ],
    inventory: [],
    entityIds: [],
    transcendedCount: 0,
    notes: '',
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe('RecalculateStatsModal', () => {
  beforeEach(async () => {
    await cleanup();
  });

  afterEach(async () => {
    await cleanup();
  });

  test('exibe detalhamento do cálculo, poder paranormal detectado e stepper de transcendências', async () => {
    const screen = await renderWithProviders(
      <RecalculateStatsModal
        visible={true}
        character={makeSampleChar()}
        getEntityById={getEntityById}
        onClose={() => {}}
        onApply={() => {}}
      />
    );

    assert.ok(screen.getByTestId('recalculate-stats-modal'));
    assert.ok(screen.getByText(/Recalcular Status da Ficha/i));
    assert.ok(screen.getByText(/Sangue de Ferro/i));
    assert.ok(screen.getByTestId('recalc-transcend-panel'));
    assert.equal(screen.getByTestId('recalc-transcend-value').textContent?.trim(), '1');

    // Aumentar transcendência para 2 reduz SAN de 18 para 15
    await fireClick(screen.getByTestId('recalc-transcend-inc'));
    assert.equal(screen.getByTestId('recalc-transcend-value').textContent?.trim(), '2');
    assert.ok(screen.getByText(/Calculado:\s*15 SAN/i));

    // Diminuir para 0 restaura SAN para 21
    await fireClick(screen.getByTestId('recalc-transcend-dec'));
    await fireClick(screen.getByTestId('recalc-transcend-dec'));
    assert.equal(screen.getByTestId('recalc-transcend-value').textContent?.trim(), '0');
    assert.ok(screen.getByText(/Calculado:\s*21 SAN/i));
  });

  test('permite aplicar apenas os atributos selecionados e desativar restauração de valores atuais', async () => {
    let appliedPatch: Partial<CharacterSheet> | null = null;
    const screen = await renderWithProviders(
      <RecalculateStatsModal
        visible={true}
        character={makeSampleChar()}
        getEntityById={getEntityById}
        onClose={() => {}}
        onApply={(patch) => {
          appliedPatch = patch;
        }}
      />
    );

    // Desmarca tudo e marca apenas SAN
    await fireClick(screen.getByTestId('recalc-select-none'));
    await fireClick(screen.getByTestId('recalc-toggle-san'));
    // Desativa restauração de valores atuais
    await fireClick(screen.getByTestId('recalc-sync-current-toggle'));

    await fireClick(screen.getByTestId('recalc-apply-btn'));
    assert.ok(appliedPatch, 'Deve chamar onApply com patch seletivo');
    const patch = appliedPatch as Partial<CharacterSheet>;
    assert.equal(patch.pvMax, undefined);
    assert.equal(patch.peMax, undefined);
    assert.equal(patch.sanMax, 18);
    assert.equal(patch.sanCurrent, 18); // 21 limitado ao novo máximo 18
    assert.equal(patch.transcendedCount, 1);
  });
});

import './setup';
import test, { describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import CharactersScreen from '../src/app/(tabs)/characters';
import {
  renderWithProviders,
  cleanup,
  fireClick,
  changeInputText,
} from './frontendTestUtils';
import { defaultRepository } from '../src/repositories/OfflineDataRepository';
import { CharacterSheet } from '../src/types/compendium';

describe('Frontend - Lote 4: Interlúdio & Rastreadores Táticos de Sobrevivência', () => {
  const tacticalSheet: CharacterSheet = {
    id: 'char_lote4_1',
    name: 'Veríssimo Tático',
    player: 'Jogador',
    originId: 'origin__livro_base__chef',
    classId: 'class__livro_base__combatente',
    trackId: 'trk_tropadechoque',
    rank: 'Operador',
    affinity: 'Nenhum',
    nex: 25,
    attributes: { AGI: 2, FOR: 3, INT: 2, PRE: 2, VIG: 3 },
    pvCurrent: 30,
    pvMax: 50,
    peCurrent: 10,
    peMax: 25,
    sanCurrent: 20,
    sanMax: 30,
    defenseBonus: 0,
    displacement: '9m',
    skills: {
      Fortitude: { degree: 5, bonus: 0 },
      Medicina: { degree: 5, bonus: 0 },
      Diplomacia: { degree: 5, bonus: 0 },
      Pontaria: { degree: 10, bonus: 0 },
    },
    attacks: [
      {
        id: 'atk_pistola',
        name: 'Pistola Tática',
        test: 'Pontaria (2d20+10)',
        skillName: 'Pontaria',
        damage: '1d12',
        critical: '18/x2',
        range: 'Curto',
        special: 'Balístico',
      },
    ],
    abilities: [],
    inventory: [],
    entityIds: [],
    notes: '',
    updatedAt: new Date().toISOString(),
  };

  beforeEach(async () => {
    await cleanup();
    await defaultRepository.saveCharacters([tacticalSheet]);
  });

  afterEach(async () => {
    await cleanup();
  });

  test('abre o InterludeModal, seleciona conforto Confortável e aplica recuperação na ficha', async () => {
    const { getByText, getByTestId, queryByTestId } = await renderWithProviders(
      <CharactersScreen />,
      { mobile: 'android' }
    );

    await fireClick(getByText('Veríssimo Tático'));
    await fireClick(getByTestId('btn-open-interlude'));

    assert.ok(getByTestId('interlude-modal'));
    assert.ok(getByTestId('interlude-actions-counter'));

    await fireClick(getByTestId('interlude-comfort-confortavel'));
    assert.ok(getByTestId('interlude-preview-box'));

    await fireClick(getByTestId('interlude-apply-btn'));
    assert.strictEqual(queryByTestId('interlude-modal'), null);

    // NEX 25% (base 5) * Confortável (2x) = +10 PV (30 -> 40), +10 PE (10 -> 20)
    assert.ok(getByText('40 / 50'));
    assert.ok(getByText('20 / 25'));
    // Undo deve aparecer após aplicar interlúdio
    assert.ok(getByTestId('btn-vitals-undo'));
  });

  test('abre ConditionsModal, aplica Desprevenido e reduz Defesa em 5 pontos', async () => {
    const { getByText, getByTestId } = await renderWithProviders(<CharactersScreen />);

    await fireClick(getByText('Veríssimo Tático'));
    // Defesa base: 10 + AGI 2 = 12
    assert.ok(getByText('12'));

    await fireClick(getByTestId('btn-open-conditions-modal'));
    assert.ok(getByTestId('conditions-modal'));

    await changeInputText(getByTestId('conditions-search-input') as HTMLInputElement, 'Desprevenido');
    await fireClick(getByTestId('condition-toggle-desprevenido'));
    await fireClick(getByTestId('conditions-done-btn'));

    assert.ok(getByTestId('active-condition-chip-desprevenido'));
    // Defesa reduzida: 12 - 5 = 7
    assert.ok(getByText('7'));
  });

  test('dispara alerta de Dano Massivo ao sofrer >= 50% PV máx. e permite Desfazer (Undo)', async () => {
    const { getByText, getByTestId, queryByTestId } = await renderWithProviders(
      <CharactersScreen />
    );

    await fireClick(getByText('Veríssimo Tático'));
    assert.strictEqual(queryByTestId('massive-damage-alert'), null);

    // PV atual = 30, PV máx = 50 -> dano 25 (>= 25) deixa PV = 5 (> 0) -> Dano Massivo DT 19
    await changeInputText(getByTestId('input-quick-vital-amount') as HTMLInputElement, '25');
    await fireClick(getByTestId('btn-apply-pv-damage'));

    assert.ok(getByTestId('massive-damage-alert'));
    assert.ok(getByText(/DT 19/));
    assert.ok(getByText('5 / 50'));

    // Desfazer restaura PV para 30 / 50 e limpa alerta
    await fireClick(getByTestId('btn-vitals-undo'));
    assert.strictEqual(queryByTestId('massive-damage-alert'), null);
    assert.ok(getByText('30 / 50'));
  });

  test('exibe contadores contextuais 0/3 de Morrendo e Enlouquecendo apenas quando PV/SAN zeram', async () => {
    await defaultRepository.saveCharacters([
      {
        ...tacticalSheet,
        pvCurrent: 0,
        sanCurrent: 0,
      },
    ]);

    const { getByText, getByTestId } = await renderWithProviders(<CharactersScreen />);
    await fireClick(getByText('Veríssimo Tático'));

    assert.ok(getByTestId('tracker-morrendo'));
    assert.ok(getByTestId('tracker-enlouquecendo'));
    assert.strictEqual(getByTestId('morrendo-turns-count').textContent, '0/3');

    await fireClick(getByTestId('btn-morrendo-inc'));
    await fireClick(getByTestId('btn-morrendo-inc'));
    await fireClick(getByTestId('btn-morrendo-inc'));
    assert.strictEqual(getByTestId('morrendo-turns-count').textContent, '3/3');
    assert.ok(getByText(/MORTE \(3\/3 TURNOS MORRENDO\)/));

    await fireClick(getByTestId('btn-morrendo-stabilize'));
    assert.ok(getByText('1 / 50'));
  });

  test('controla Munição por Cena na aba Ataques e reseta ao iniciar Nova Cena', async () => {
    const { getByText, getByTestId } = await renderWithProviders(<CharactersScreen />);

    await fireClick(getByText('Veríssimo Tático'));
    await fireClick(getByText(/Ataques \(1\)/));

    assert.ok(getByTestId('sheet-attack-ammo-atk_pistola'));
    assert.strictEqual(getByTestId('sheet-attack-ammo-count-atk_pistola').textContent, '2 pac.');

    await fireClick(getByTestId('btn-ammo-use-scene-atk_pistola'));
    assert.strictEqual(getByTestId('sheet-attack-ammo-count-atk_pistola').textContent, '1 pac.');
    assert.ok(getByText('Cena Carregada ✓'));

    await fireClick(getByTestId('btn-reset-scene-ammo'));
    assert.ok(getByText('Carregar Cena'));
  });
});

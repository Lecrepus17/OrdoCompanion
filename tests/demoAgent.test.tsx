import './setup';
import React from 'react';
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import CharactersScreen from '../src/app/(tabs)/characters';
import { cleanup, fireClick, renderWithProviders } from './frontendTestUtils';
import { createDemoCharacterSheet } from '../src/utils/demoAgent';
import { calculateMaxStats, RANK_ITEM_LIMITS } from '../src/utils/progression';
import { defaultRepository } from '../src/repositories/OfflineDataRepository';

describe('Agente de Demonstração em 1 Clique (demoAgent.ts)', () => {
  beforeEach(async () => {
    await cleanup();
    await defaultRepository.saveCharacters([]);
  });

  afterEach(async () => {
    await cleanup();
  });

  it('createDemoCharacterSheet deve calcular PV/PE/SAN/PD/peRound/dtRituals via calculateMaxStats sem depender de packs pagos', () => {
    const sheet = createDemoCharacterSheet({
      playerName: 'Recrutador LinkedIn',
      classId: 'cls_combatente',
    });
    const expected = calculateMaxStats('Combatente', 15, sheet.attributes);

    assert.equal(sheet.player, 'Recrutador LinkedIn');
    assert.equal(sheet.classId, 'cls_combatente');
    assert.equal(sheet.nex, 15);
    assert.equal(sheet.rank, 'Operador');
    assert.equal(sheet.pvMax, expected.pvMax);
    assert.equal(sheet.pvCurrent, expected.pvMax);
    assert.equal(sheet.peMax, expected.peMax);
    assert.equal(sheet.peCurrent, expected.peMax);
    assert.equal(sheet.sanMax, expected.sanMax);
    assert.equal(sheet.sanCurrent, expected.sanMax);
    assert.equal(sheet.pdMax, expected.pdMax);
    assert.equal(sheet.pdCurrent, expected.pdMax);
    assert.equal(sheet.peRound, expected.peRound);
    assert.equal(sheet.dtRituals, expected.dtRituals);
    assert.equal(sheet.itemLimits?.cat1, RANK_ITEM_LIMITS['Operador'].cat1);
    assert.equal(sheet.itemLimits?.cat2, RANK_ITEM_LIMITS['Operador'].cat2);
    const attacks = sheet.attacks || [];
    const inventory = sheet.inventory || [];
    assert.ok(attacks.length >= 2);
    assert.ok(attacks.every((atk) => /^\d+d\d+(?:[+-]\d+)?$/.test(atk.damage)));
    assert.equal((sheet.entityIds || []).length, 0, 'Demo sheet não deve depender de entidades pagas de packs');
    assert.ok(inventory.length >= 3);
    assert.equal(sheet.skills?.['Luta']?.degree, 5);
    assert.equal(sheet.skills?.['Pontaria']?.degree, 5);
  });

  it('characters.tsx deve exibir botão de Agente de Demonstração no estado vazio e carregar a ficha ao clicar', async () => {
    const { getByTestId, getByText } = await renderWithProviders(
      React.createElement(CharactersScreen)
    );

    const demoBtn = getByTestId('load-demo-agent-btn');
    assert.ok(demoBtn, 'Botão load-demo-agent-btn deve aparecer no estado vazio');

    await fireClick(demoBtn);

    assert.ok(getByText(/Ataques \(2\)/i), 'Aba Ataques deve refletir os 2 ataques da ficha demo');
    assert.ok(getByText(/Inventário \(5\)/i), 'Aba Inventário deve refletir os 5 itens da ficha demo');
    assert.ok(getByText(/Habilidades & Rituais \(1\)/i), 'Aba Habilidades deve refletir a habilidade demo');

    const stored = await defaultRepository.getCharacters();
    assert.equal(stored.length, 1);
    assert.match(stored[0].name, /Verônica Dias/i);
  });
});

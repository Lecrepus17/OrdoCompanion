import { clearUnlockedBooksForTest } from './setup';
import test, { describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {
  renderWithProviders,
  cleanup,
  fireClick,
} from './frontendTestUtils';
import { defaultRepository } from '../src/repositories/OfflineDataRepository';
import { shouldCloseScreenOnPopState } from '../src/utils/webHistoryGuard';
import ProtectionModal, { ProtectionApplyPayload } from '../src/components/ProtectionModal';
import PrintSheetModal from '../src/components/PrintSheetModal';
import { resolveProtectionInventoryEntry } from '../src/utils/protections';
import WeaponsScreen from '../src/app/(tabs)/weapons';
import CharactersScreen from '../src/app/(tabs)/characters';
import { CharacterSheet, CustomWeapon } from '../src/types/compendium';

describe('Lote 11 — Armaria, PopState Web, Categorias & Armadura dos Couraças', () => {
  beforeEach(async () => {
    await cleanup();
    await defaultRepository.lockBook('arquivos_secretos_03');
  });

  afterEach(async () => {
    await defaultRepository.lockBook('arquivos_secretos_03');
    await cleanup();
  });

  test('shouldCloseScreenOnPopState protege sub-tela ao retornar de modais na Web', () => {
    // Fechar modal retorna assincronamente ao estado da própria tela: NÃO fecha
    assert.strictEqual(
      shouldCloseScreenOnPopState({ screen: 'character-sheet', charId: 'c1' }, 'character-sheet', false),
      false
    );
    assert.strictEqual(
      shouldCloseScreenOnPopState({ screen: 'master-campaign', id: 'm1' }, 'master-campaign', false),
      false
    );

    // Qualquer modal ainda aberto impede fechamento da tela subjacente
    assert.strictEqual(
      shouldCloseScreenOnPopState({ screen: 'other' }, 'character-sheet', true),
      false
    );

    // Voltar de verdade (sem modal aberto, saindo para fora do estado da tela) fecha
    assert.strictEqual(
      shouldCloseScreenOnPopState(null, 'character-sheet', false),
      true
    );
    assert.strictEqual(
      shouldCloseScreenOnPopState({ modal: 'old' }, 'master-campaign', false),
      true
    );
  });

  test('ProtectionModal oculta Armadura dos Couraças quando Arquivos Secretos #03 está bloqueado e exibe ao desbloquear', async () => {
    // 1. Bloqueado -> não deve aparecer no catálogo
    clearUnlockedBooksForTest();
    await defaultRepository.lockAllBooks();
    const lockedRes = await renderWithProviders(
      <ProtectionModal visible={true} onClose={() => {}} onApply={() => {}} />,
      { mobile: false }
    );
    assert.strictEqual(lockedRes.queryByTestId('btn-armor-couracas'), null);
    assert.ok(lockedRes.getByTestId('btn-armor-leve'));
    await cleanup();

    // 2. Desbloqueado -> deve aparecer, permitir escala semanal (+10 -> +12) e 0 espaços
    await defaultRepository.initialize();
    await defaultRepository.unlockBook('arquivos_secretos_03');
    let appliedPayload: ProtectionApplyPayload | null = null;
    const unlockedRes = await renderWithProviders(
      <ProtectionModal
        visible={true}
        onClose={() => {}}
        onApply={(payload) => {
          appliedPayload = payload;
        }}
      />,
      { mobile: false }
    );

    const couracasBtn = unlockedRes.getByTestId('btn-armor-couracas');
    assert.ok(couracasBtn);
    await fireClick(couracasBtn);

    const plusWeekBtn = unlockedRes.getByTestId('btn-couracas-weeks-plus');
    await fireClick(plusWeekBtn);
    await fireClick(plusWeekBtn);

    assert.ok(unlockedRes.getByTestId('preview-vulnerability'));
    assert.strictEqual(unlockedRes.getByTestId('preview-spaces').textContent, '0 esp.');
    assert.strictEqual(unlockedRes.getByTestId('preview-defense').textContent, '+12');

    await fireClick(unlockedRes.getByTestId('btn-apply-protections'));
    assert.ok(appliedPayload);
    const payload = appliedPayload as ProtectionApplyPayload;
    assert.strictEqual(payload.defenseEquip, 12);
    assert.strictEqual(payload.totalSpaces, 0);
    assert.strictEqual(payload.armorPenalty, 0);
    assert.ok(payload.resistancesText.includes('Sangue 10'));
    assert.strictEqual(payload.equippedItems[0].spaces, 0);
  });

  test('PrintSheetModal exibe categoria efetiva (Remendão só em equipamento geral) e preserva 0 esp.', async () => {
    const tecnicoChar: CharacterSheet = {
      id: 'char_print_cat',
      name: 'Engenheiro Tático',
      player: 'Tester',
      nex: 40,
      rank: 'Operador',
      originId: '',
      classId: 'Especialista',
      trackId: 'track__livro_base__especialista_tecnico',
      affinity: 'Nenhum',
      attributes: { AGI: 2, FOR: 2, INT: 3, PRE: 2, VIG: 2 },
      pvCurrent: 30,
      pvMax: 30,
      peCurrent: 20,
      peMax: 20,
      sanCurrent: 25,
      sanMax: 25,
      defenseBonus: 0,
      skills: {},
      entityIds: [],
      notes: '',
      updatedAt: new Date().toISOString(),
      inventory: [
        {
          id: 'inv_geral_1',
          name: 'Kit de Perícia',
          category: 'II',
          spaces: 1,
          itemType: 'geral',
        },
        {
          id: 'inv_arma_1',
          name: 'Pistola Vinculada',
          category: 'II',
          spaces: 1,
          itemType: 'geral',
          customWeaponId: 'cw_1',
        },
        {
          id: 'inv_couraca_1',
          name: 'Armadura dos Couraças',
          category: 'III',
          spaces: 0,
          itemType: 'protecao',
        },
      ],
    };

    const res = await renderWithProviders(
      <PrintSheetModal visible={true} character={tecnicoChar} onClose={() => {}} />,
      { mobile: 'android' }
    );

    assert.ok(res.getByText('Cat. I • 1 esp.'));
    assert.ok(res.getByText('Cat. II • 1 esp.'));
    assert.ok(res.getByText('Cat. III • 0 esp.'));
  });

  test('Armaria exibe chips compactos de agentes vinculados e Ficha exibe badge Cat. na aba Ataques', async () => {
    const weapon: CustomWeapon = {
      id: 'cw_lote11_linked',
      name: 'Karambit Amaldiçoada',
      baseWeaponName: 'Faca',
      weaponType: 'Corpo a corpo',
      proficiency: 'Simples',
      handedness: 'Leve',
      baseDamage: '1d4',
      baseCritical: '19/x2',
      baseRange: 'Corpo a corpo',
      baseDamageType: 'C',
      baseSpaces: 1,
      baseCategory: '0',
      modifications: ['maldicao_lancinante'],
      element: 'Sangue',
      finalDamage: '1d4 + 1d8 Sangue',
      finalCritical: '19/x2',
      finalRange: 'Corpo a corpo',
      finalSpaces: 1,
      finalCategory: 'II',
      attackBonus: 0,
      damageBonus: 0,
      specialRules: '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const charSheet: CharacterSheet = {
      id: 'char_lote11_atk',
      name: 'Joui Jouki',
      player: 'Tester',
      nex: 30,
      rank: 'Operador',
      originId: '',
      classId: 'Combatente',
      trackId: '',
      affinity: 'Sangue',
      attributes: { AGI: 3, FOR: 2, INT: 1, PRE: 2, VIG: 2 },
      pvCurrent: 40,
      pvMax: 40,
      peCurrent: 15,
      peMax: 15,
      sanCurrent: 20,
      sanMax: 20,
      defenseBonus: 0,
      skills: {},
      entityIds: [],
      notes: '',
      updatedAt: new Date().toISOString(),
      attacks: [
        {
          id: 'atk_l11_1',
          name: 'Karambit Amaldiçoada',
          test: 'Luta',
          damage: '1d4 + 1d8 Sangue',
          critical: '19/x2',
          range: 'Corpo a corpo',
          special: 'Corte',
          customWeaponId: weapon.id,
        },
      ],
      inventory: [
        {
          id: 'inv_l11_1',
          name: 'Karambit Amaldiçoada',
          category: 'II',
          spaces: 1,
          itemType: 'geral',
          customWeaponId: weapon.id,
          linkedAttackId: 'atk_l11_1',
          equipped: true,
        },
      ],
    };

    await defaultRepository.saveCustomWeapons([weapon]);
    await defaultRepository.saveCharacters([charSheet]);

    // 1. Armaria mostra chip de agente vinculado
    const armoryRes = await renderWithProviders(<WeaponsScreen />, { mobile: false });
    const chipsContainer = armoryRes.getByTestId(`weapon-linked-agents-${weapon.id}`);
    assert.ok(chipsContainer.textContent?.includes('Joui Jouki'));
    armoryRes.unmount();

    // 2. Ficha na aba Ataques mostra badge Cat. II
    const charRes = await renderWithProviders(<CharactersScreen />, { mobile: false });
    await fireClick(charRes.getByText('Joui Jouki'));
    await fireClick(charRes.getByText(/Ataques \(1\)/i));
    const catBadge = charRes.getByTestId('attack-category-badge-atk_l11_1');
    assert.strictEqual(catBadge.textContent, 'Cat. II');
  });

  test('Revisão Lote 11: resolveProtectionInventoryEntry lê Defesa +15 dos Couraças mesmo com +N antes e WeaponEditorModal detecta compartilhamento por inventário/sourceWeaponId', async () => {
    const resolved = resolveProtectionInventoryEntry({
      name: 'Armadura dos Couraças',
      category: 'II',
      spaces: 0,
      itemType: 'protecao',
      details: 'Bônus +2 em Intimidação • Defesa +15 • RD: Balístico/Impacto/Perfuração 5, Sangue 10',
    });
    assert.strictEqual(resolved.prot.defenseBonus, 15);

    const sharedWeapon: CustomWeapon = {
      id: 'cw_shared_rev_1',
      name: 'Machado Compartilhado',
      baseWeaponName: 'Machado',
      weaponType: 'Corpo a corpo',
      proficiency: 'Tática',
      handedness: 'Uma Mão',
      baseDamage: '1d8',
      baseCritical: 'x3',
      baseRange: 'Corpo a corpo',
      baseDamageType: 'C',
      baseSpaces: 2,
      baseCategory: 'I',
      modifications: [],
      element: 'Nenhum',
      finalDamage: '1d8',
      finalCritical: 'x3',
      finalRange: 'Corpo a corpo',
      finalSpaces: 2,
      finalCategory: 'I',
      attackBonus: 0,
      damageBonus: 0,
      specialRules: '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const agent1: CharacterSheet = {
      id: 'char_rev_1',
      name: 'Arthur Cervero',
      player: 'Tester',
      nex: 25,
      rank: 'Operador',
      originId: '',
      classId: 'Combatente',
      trackId: '',
      affinity: 'Nenhum',
      attributes: { AGI: 2, FOR: 3, INT: 1, PRE: 1, VIG: 2 },
      pvCurrent: 35,
      pvMax: 35,
      peCurrent: 12,
      peMax: 12,
      sanCurrent: 18,
      sanMax: 18,
      defenseBonus: 0,
      skills: {},
      entityIds: [],
      notes: '',
      updatedAt: new Date().toISOString(),
      attacks: [
        {
          id: 'atk_rev_1',
          name: 'Machado Compartilhado',
          test: 'Luta',
          damage: '1d8',
          critical: 'x3',
          range: 'Corpo a corpo',
          special: 'Corte',
          customWeaponId: sharedWeapon.id,
        },
      ],
      inventory: [
        {
          id: 'inv_rev_1',
          name: 'Machado Compartilhado',
          category: 'I',
          spaces: 2,
          itemType: 'geral',
          customWeaponId: sharedWeapon.id,
          linkedAttackId: 'atk_rev_1',
          equipped: true,
        },
      ],
    };

    const agent2: CharacterSheet = {
      ...agent1,
      id: 'char_rev_2',
      name: 'Kaiser',
      attacks: [
        {
          id: 'atk_rev_2',
          name: 'Machado Compartilhado',
          test: 'Luta',
          damage: '1d8',
          critical: 'x3',
          range: 'Corpo a corpo',
          special: 'Corte',
          linkMode: 'shared',
          sourceWeaponId: sharedWeapon.id,
        },
      ],
      inventory: [],
    };

    await defaultRepository.saveCustomWeapons([sharedWeapon]);
    await defaultRepository.saveCharacters([agent1, agent2]);

    const charRes = await renderWithProviders(<CharactersScreen />, { mobile: false });
    await fireClick(charRes.getByText('Arthur Cervero'));
    await fireClick(charRes.getByText(/Inventário \(1\)/i));
    await fireClick(charRes.getByTestId('sheet-inv-edit-inv_rev_1'));

    const banner = charRes.getByTestId('weapon-editor-shared-banner');
    assert.ok(banner.textContent?.includes('Arthur Cervero'));
    assert.ok(banner.textContent?.includes('Kaiser'));
  });
});

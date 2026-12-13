import './setup';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { loadMergedCompendiumForTests } from './packTestHelper';
import {
  buildCatalogItemFromCuratedItem,
  buildInventoryItemFromCatalogItem,
  buildInventoryItemFromCuratedItem,
  calculateCatalogItemStats,
  calculateInventoryMechanicsSummary,
  calculateItemSaveDt,
  formatSpacesLabel,
  getCuratedCompendiumItems,
  parseSpacesInput,
  resolveEffectiveItemCategoryAndLoad,
  syncCharacterWithCatalogItem,
} from '../src/utils/inventoryItems';
import { calculateActiveItemSkillBonuses } from '../src/utils/inventorySkills';
import { CharacterInventoryItem, CharacterSheet, CompendiumEntity } from '../src/types/compendium';

const seedEntities = loadMergedCompendiumForTests().entities as CompendiumEntity[];

function makeDummyAgent(overrides?: Partial<CharacterSheet>): CharacterSheet {
  return {
    id: 'char_inv_test',
    name: 'Agente Teste',
    player: 'Player',
    rank: 'Operador',
    affinity: 'Nenhum',
    trackId: '',
    classId: 'Especialista',
    originId: 'Policial',
    nex: 30,
    peRound: 6,
    attributes: { AGI: 3, FOR: 2, INT: 3, PRE: 2, VIG: 2 },
    pvCurrent: 30,
    pvMax: 30,
    peCurrent: 24,
    peMax: 24,
    sanCurrent: 25,
    sanMax: 25,
    defenseBonus: 0,
    skills: {},
    attacks: [],
    inventory: [],
    entityIds: [],
    notes: '',
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe('Catálogo Curado, Modificações e Mecânicas de Itens (inventoryItems.ts)', () => {
  it('parseSpacesInput e formatSpacesLabel devem suportar espaços decimais (0,5) e zero (0)', () => {
    assert.strictEqual(parseSpacesInput('0.5', 1), 0.5);
    assert.strictEqual(parseSpacesInput('0,5', 1), 0.5);
    assert.strictEqual(parseSpacesInput('0', 1), 0);
    assert.strictEqual(parseSpacesInput('', 1), 1);
    assert.strictEqual(formatSpacesLabel(0.5), '0,5');
    assert.strictEqual(formatSpacesLabel(0), '0');
    assert.strictEqual(formatSpacesLabel(2), '2');
  });

  it('getCuratedCompendiumItems deve filtrar não-itens (Aliados/Doenças) e enriquecer itens oficiais com mecânicas', () => {
    const curated = getCuratedCompendiumItems(seedEntities);
    assert.ok(curated.length >= 25, 'Deve conter os itens oficiais enriquecidos');

    const names = curated.map((i) => i.name.toLowerCase());
    assert.ok(!names.some((n) => n === 'aliado' || n === 'doenças' || n === 'venenos'));

    const cicatrizante = curated.find((i) => i.name.toLowerCase().includes('cicatrizante'));
    assert.ok(cicatrizante, 'Deve incluir Cicatrizante');
    assert.strictEqual(cicatrizante?.category, 'I');
    assert.strictEqual(cicatrizante?.spaces, 1);
    assert.strictEqual(cicatrizante?.consumable, true);
    assert.ok(cicatrizante?.mechanics.some((m) => m.type === 'heal_pv' && m.formula === '2d8+2'));

    const mochila = curated.find((i) => i.name.toLowerCase().includes('mochila militar'));
    assert.ok(mochila, 'Deve incluir Mochila Militar');
    assert.strictEqual(mochila?.spaces, 0);
    assert.strictEqual(mochila?.loadBonus, 2);

    const bandagem = curated.find((i) => i.name.toLowerCase().includes('bandagem'));
    assert.ok(bandagem, 'Deve incluir Bandagem');
    assert.strictEqual(bandagem?.spaces, 0.5);

    const granadaFrag = curated.find((i) => i.name.toLowerCase().includes('granada de fragmentação'));
    assert.ok(granadaFrag, 'Deve incluir Granada de Fragmentação');
    assert.ok(granadaFrag?.mechanics.some((m) => m.type === 'damage_roll' && m.formula === '8d6' && m.dtFormula === 'AGI'));
  });

  it('calculateCatalogItemStats deve aplicar Aprimorado, Discreto, Função Adicional e melhorias caseiras', () => {
    const stats = calculateCatalogItemStats({
      baseCategory: 'I',
      baseSpaces: 1,
      itemType: 'utensilio',
      skillBonus: 2,
      modifications: ['mod_acc_aprimorado', 'mod_acc_discreto'],
      customModifications: [
        { id: 'c1', name: 'Blindagem Leve', effect: '+RD', categoryIncrease: 1, spacesChange: 1 },
      ],
    });

    assert.strictEqual(stats.finalCategory, 'IV');
    assert.strictEqual(stats.finalSpaces, 1);
    assert.strictEqual(stats.effectiveSkillBonus, 5);

    const clampZero = calculateCatalogItemStats({
      baseCategory: '0',
      baseSpaces: 0.5,
      itemType: 'geral',
      modifications: ['mod_acc_discreto'],
    });
    assert.strictEqual(clampZero.finalCategory, 'I');
    assert.strictEqual(clampZero.finalSpaces, 0);
  });

  it('calculateInventoryMechanicsSummary deve somar carga fracionada x quantidade, bônus de mochila e RD de bloqueio apenas se equipado', () => {
    const curated = getCuratedCompendiumItems(seedEntities);
    const mochila = buildInventoryItemFromCuratedItem(
      curated.find((i) => i.name.toLowerCase().includes('mochila militar'))!
    );
    const bandagem = buildInventoryItemFromCuratedItem(
      curated.find((i) => i.name.toLowerCase().includes('bandagem'))!,
      3
    );
    const bracadeira = buildInventoryItemFromCuratedItem(
      curated.find((i) => i.name.toLowerCase().includes('braçadeira reforçada'))!
    );
    const depletedPotion: CharacterInventoryItem = {
      id: 'inv_depleted',
      name: 'Cicatrizante Vazio',
      category: 'I',
      spaces: 1,
      equipped: true,
      quantity: 0,
      consumable: true,
    };

    const summary = calculateInventoryMechanicsSummary([mochila, bandagem, bracadeira, depletedPotion]);
    assert.strictEqual(summary.totalSpacesUsed, 2.5); // Mochila 0 + Bandagem (0.5 * 3 = 1.5) + Braçadeira 1 + Vazio 0
    assert.strictEqual(summary.totalLoadBonusFromItems, 2);
    assert.strictEqual(summary.totalBlockRdBonus, 2);
    assert.strictEqual(summary.categoryCounts['I'], 5); // Mochila (1) + 3x Bandagem (3) + Braçadeira (1), item com qtd 0 não conta
    assert.strictEqual(summary.categoryCounts['0'], 0); // nenhum item Cat 0 com qtd > 0

    // Se desequipar a mochila e a braçadeira, os bônus passivos devem parar de contar
    mochila.equipped = false;
    bracadeira.equipped = false;
    const unequippedSummary = calculateInventoryMechanicsSummary([mochila, bandagem, bracadeira]);
    assert.strictEqual(unequippedSummary.totalLoadBonusFromItems, 0);
    assert.strictEqual(unequippedSummary.totalBlockRdBonus, 0);
  });

  it('calculateItemSaveDt deve calcular corretamente DT = 10 + PE por rodada + Atributo', () => {
    const agent = makeDummyAgent({ nex: 30, peRound: 6, attributes: { AGI: 4, FOR: 1, INT: 3, PRE: 2, VIG: 2 } });
    const dtAgi = calculateItemSaveDt(agent, 'AGI');
    assert.deepStrictEqual(dtAgi, { dt: 20, label: 'DT AGI 20' });

    const dtFixed = calculateItemSaveDt(agent, '15');
    assert.deepStrictEqual(dtFixed, { dt: 15, label: 'DT 15' });
  });

  it('syncCharacterWithCatalogItem deve propagar edições apenas para itens vinculados (shared) e preservar cópias (copied)', () => {
    const curated = getCuratedCompendiumItems(seedEntities);
    const cicatrizanteCurated = curated.find((i) => i.name.toLowerCase().includes('cicatrizante'))!;
    const catalog = {
      ...buildCatalogItemFromCuratedItem(cicatrizanteCurated),
      id: 'citem_shared_1',
    };
    const sharedInv = buildInventoryItemFromCatalogItem(catalog, { linkMode: 'shared', quantity: 2 });
    const copiedInv = buildInventoryItemFromCatalogItem(catalog, { linkMode: 'copied', quantity: 1 });

    const char = makeDummyAgent({ inventory: [sharedInv, copiedInv] });
    const editedCatalog = {
      ...catalog,
      name: 'Cicatrizante Modificado',
      finalCategory: 'II' as const,
      finalSpaces: 0.5,
    };

    const synced = syncCharacterWithCatalogItem(char, editedCatalog);
    assert.strictEqual(synced.changed, true);
    assert.strictEqual(synced.updated.inventory?.[0].name, 'Cicatrizante Modificado');
    assert.strictEqual(synced.updated.inventory?.[0].category, 'II');
    assert.strictEqual(synced.updated.inventory?.[0].quantity, 2); // preserva quantidade local da ficha
    assert.strictEqual(synced.updated.inventory?.[1].name, catalog.name); // cópia independente intacta
  });

  it('calculateActiveItemSkillBonuses deve aplicar bônus de mecânicas skill_bonus fixas em itens gerais equipados', () => {
    const curated = getCuratedCompendiumItems(seedEntities);
    const peDeMorto = curated.find((i) => i.name.toLowerCase().includes('pé de morto'));
    if (peDeMorto) {
      const invPe = buildInventoryItemFromCuratedItem(peDeMorto);
      const res = calculateActiveItemSkillBonuses([invPe]);
      assert.strictEqual(res.effectiveBonuses['Furtividade']?.bonus, 5);
    }
  });

  it('getCuratedCompendiumItems deve incluir itens amaldiçoados do Livro Base e suplementos com mecânicas e metadados corretos', () => {
    const curated = getCuratedCompendiumItems(seedEntities);

    // Vislumbre do Fim (óculos de Morte do Livro Base) com mecânica interativa
    const vislumbre = curated.find((i) => i.name === 'Vislumbre do Fim');
    assert.ok(vislumbre, 'Deve incluir Vislumbre do Fim');
    assert.strictEqual(vislumbre?.category, 'II');
    assert.strictEqual(vislumbre?.element, 'Morte');
    assert.strictEqual(vislumbre?.subCategoryGroup, 'amaldicoado');
    assert.ok(vislumbre?.mechanics.some((m) => m.label.includes('Concentrar')));

    // Anel Invertido (item amaldiçoado de suplemento antes bloqueado) com 0,5 espaço e Cat II extraídos
    const anel = curated.find((i) => i.name === 'Anel Invertido');
    assert.ok(anel, 'Deve incluir Anel Invertido');
    assert.strictEqual(anel?.category, 'II');
    assert.strictEqual(anel?.spaces, 0.5);
    assert.ok(anel?.mechanics.some((m) => m.formula === '4d10'));

    // Joias da Mente não deve gerar auto-colisão de aviso em calculateActiveItemSkillBonuses
    const joias = curated.find((i) => i.name === 'Joias da Mente');
    assert.ok(joias, 'Deve incluir Joias da Mente');
    const joiasInv = buildInventoryItemFromCatalogItem(
      {
        ...buildCatalogItemFromCuratedItem(joias!),
        id: 'citem_joias',
      },
      { linkMode: 'shared' }
    );
    const bonusRes = calculateActiveItemSkillBonuses([joiasInv]);
    assert.strictEqual(bonusRes.effectiveBonuses['Diplomacia']?.bonus, 2);
    assert.strictEqual(bonusRes.warnings.length, 0);

    // Maldições puras de armas/proteções continuam filtradas do catálogo de itens
    assert.ok(!curated.some((i) => i.name === 'Antielemento'));
    assert.ok(!curated.some((i) => i.name === 'Lancinante'));
  });

  it('resolveEffectiveItemCategoryAndLoad aplica reduções -I/-II/-III, -1 espaço e isenções de patente corretamente', () => {
    const engKit: CharacterInventoryItem = {
      id: 'i_eng',
      name: 'Kit Médico',
      category: 'II',
      spaces: 2,
      itemType: 'utensilio',
      categoryReductionTag: 'engenheiro',
    };
    const engAgent = makeDummyAgent({
      originId: 'origin__livro_base__engenheiro',
      inventory: [engKit],
    });
    const engRes = resolveEffectiveItemCategoryAndLoad(engKit, engAgent);
    assert.strictEqual(engRes.effectiveCategory, 'I');
    assert.strictEqual(engRes.effectiveSpaces, 2);
    assert.ok(engRes.reductionBadges.includes('Ferramenta Favorita (-I)'));

    const mochilaItem: CharacterInventoryItem = {
      id: 'i_moch',
      name: 'Cicatrizante',
      category: 'I',
      spaces: 1,
      itemType: 'geral',
      categoryReductionTag: 'mochila_utilidades',
    };
    const mochilaAgent = makeDummyAgent({
      entityIds: ['power__livro_base__mochila_de_utilidades'],
      inventory: [mochilaItem],
    });
    const mochilaRes = resolveEffectiveItemCategoryAndLoad(mochilaItem, mochilaAgent);
    assert.strictEqual(mochilaRes.effectiveCategory, '0');
    assert.strictEqual(mochilaRes.effectiveSpaces, 0);
    assert.ok(mochilaRes.reductionBadges.includes('Mochila de Utilidades (-I, -1 esp.)'));

    const favWeapon: CharacterInventoryItem = {
      id: 'i_anq',
      name: 'Fuzil Tático',
      category: 'III',
      spaces: 2,
      categoryReductionTag: 'aniquilador_favorita',
    };
    assert.strictEqual(
      resolveEffectiveItemCategoryAndLoad(
        favWeapon,
        makeDummyAgent({ trackId: 'track__livro_base__combatente_aniquilador', nex: 10 })
      ).effectiveCategory,
      'II'
    );
    assert.strictEqual(
      resolveEffectiveItemCategoryAndLoad(
        favWeapon,
        makeDummyAgent({ trackId: 'track__livro_base__combatente_aniquilador', nex: 40 })
      ).effectiveCategory,
      'I'
    );
    assert.strictEqual(
      resolveEffectiveItemCategoryAndLoad(
        favWeapon,
        makeDummyAgent({ trackId: 'track__livro_base__combatente_aniquilador', nex: 99 })
      ).effectiveCategory,
      '0'
    );

    const paraItem: CharacterInventoryItem = {
      id: 'i_para',
      name: 'Amuleto',
      category: 'II',
      spaces: 1,
      element: 'Morte',
    };
    const paraAgent = makeDummyAgent({
      entityIds: ['power__livro_base__ferramentas_paranormais'],
      inventory: [paraItem],
    });
    assert.strictEqual(
      resolveEffectiveItemCategoryAndLoad(paraItem, paraAgent).effectiveCategory,
      'I'
    );

    const granada: CharacterInventoryItem = {
      id: 'i_gran',
      name: 'Granada Incendiária',
      category: 'II',
      spaces: 1,
      itemType: 'geral',
    };
    const granAgent = makeDummyAgent({
      trackId: 'track__arquivos_secretos_04__especialista_granadeiro_blaster',
      nex: 10,
      inventory: [granada],
    });
    const granRes = resolveEffectiveItemCategoryAndLoad(granada, granAgent);
    assert.strictEqual(granRes.effectiveCategory, 'I');
    assert.strictEqual(granRes.isPatentExempt, true);
    const granSummary = calculateInventoryMechanicsSummary([granada], { character: granAgent });
    assert.strictEqual(granSummary.categoryCounts['I'], 0);

    const crimItem: CharacterInventoryItem = {
      id: 'i_crim',
      name: 'Submetralhadora',
      category: 'II',
      spaces: 1,
      categoryReductionTag: 'criminoso_isento',
    };
    const crimAgent = makeDummyAgent({
      originId: 'origin__livro_base__criminoso',
      inventory: [crimItem],
    });
    const crimRes = resolveEffectiveItemCategoryAndLoad(crimItem, crimAgent);
    assert.strictEqual(crimRes.isPatentExempt, true);
    assert.strictEqual(
      calculateInventoryMechanicsSummary([crimItem], { character: crimAgent }).categoryCounts['II'],
      0
    );
  });

  it('Remendão (Técnico 40%) reduz equipamento geral, mas NÃO reduz armas (mesmo com itemType geral) nem proteções', () => {
    const tecnicoAgent = makeDummyAgent({
      trackId: 'track__livro_base__especialista_tecnico',
      nex: 40,
    });

    const weaponAsGeral: CharacterInventoryItem = {
      id: 'inv_wpn_geral',
      name: 'Pistola Tática',
      category: 'II',
      spaces: 1,
      itemType: 'geral',
      customWeaponId: 'cw_pistola_1',
      linkedAttackId: 'atk_1',
    };
    const wpnRes = resolveEffectiveItemCategoryAndLoad(weaponAsGeral, tecnicoAgent);
    assert.strictEqual(wpnRes.effectiveCategory, 'II');
    assert.strictEqual(wpnRes.reductionBadges.includes('Remendão (-I)'), false);

    const protItem: CharacterInventoryItem = {
      id: 'inv_prot_1',
      name: 'Armadura dos Couraças',
      category: 'III',
      spaces: 0,
      itemType: 'protecao',
    };
    const protRes = resolveEffectiveItemCategoryAndLoad(protItem, tecnicoAgent);
    assert.strictEqual(protRes.effectiveCategory, 'III');
    assert.strictEqual(protRes.effectiveSpaces, 0);
    assert.strictEqual(protRes.reductionBadges.includes('Remendão (-I)'), false);

    const equipGeral: CharacterInventoryItem = {
      id: 'inv_kit_geral',
      name: 'Cicatrizante',
      category: 'II',
      spaces: 1,
      itemType: 'geral',
    };
    const geralRes = resolveEffectiveItemCategoryAndLoad(equipGeral, tecnicoAgent);
    assert.strictEqual(geralRes.effectiveCategory, 'I');
    assert.ok(geralRes.reductionBadges.includes('Remendão (-I)'));
  });
});

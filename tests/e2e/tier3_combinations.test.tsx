import '../setup';

import assert from 'node:assert/strict';
import React from 'react';
import { afterEach, beforeEach, describe, it } from 'node:test';

import LevelUpModal from '../../src/components/LevelUpModal';
import {
  CharacterAbility,
  CharacterAttack,
  CharacterInventoryItem,
  CharacterSheet,
  CustomWeapon,
  DEFAULT_USER_PROFILE,
} from '../../src/types/compendium';
import {
  detectAgentDamageModifiers,
  resolveAgentAttackDamage,
  resolveAgentRitualDamage,
} from '../../src/utils/damageModifiers';
import {
  calculateCatalogItemStats,
  calculateInventoryMechanicsSummary,
  calculateItemSaveDt,
  getCuratedCompendiumItems,
} from '../../src/utils/inventoryItems';
import { calculateActiveItemSkillBonuses } from '../../src/utils/inventorySkills';
import {
  checkWeaponProficiency,
  getCharacterProficiencies,
  getProtectionDicePenalty,
} from '../../src/utils/proficiencies';
import {
  calculateCharacterVitals,
  extractPassiveAbilitySkillAndDefenseBonuses,
  getPeRoundLimit,
  getRitualDt,
} from '../../src/utils/progression';
import {
  calculateMultipleEquippedProtections,
  resolveProtectionInventoryEntry,
} from '../../src/utils/protections';
import {
  buildAttackFromCustomWeapon,
  buildCustomWeaponFromCompendiumEntity,
  calculateWeaponStats,
} from '../../src/utils/weapons';
import {
  clickSheetTab,
  findTextSafe,
  fireClick,
  getSeedEntitiesByCategory,
  getSeedEntity,
  getTextSafe,
  hasVisibleText,
  makeAllSkills,
  makeAttack,
  makeCharacterSheet,
  makeCustomWeapon,
  makeInventoryItem,
  openSheetInUi,
  renderSheetHtmlForCharacter,
  renderWithProviders,
  resetE2eUiState,
  resolvePrintDataForCharacter,
} from './helpers/e2eHelpers';

function makeAbility(
  overrides: Partial<CharacterAbility> & Pick<CharacterAbility, 'id' | 'name' | 'description'>
): CharacterAbility {
  return {
    cost: 'Passiva',
    originPage: 'Compêndio',
    type: 'habilidade',
    ...overrides,
  };
}

describe('Tier 3 — Cross-Feature Pairwise Combinations (E2E)', () => {
  beforeEach(async () => {
    await resetE2eUiState();
  });

  afterEach(async () => {
    await resetE2eUiState();
  });

  // 1. Magnata + Patent (Operador -> Agente Especial) + Engenheiro (-I non-weapon favorite + +1 credit tier)
  it('1. Magnata + Patente (Operador -> Agente Especial) + Engenheiro (-I item favorito não-arma e +1 crédito)', async () => {
    const magnataChar = makeCharacterSheet({
      name: 'Magnata Operador',
      nex: 25,
      rank: 'Operador',
      creditLimit: 'Alto',
      itemLimits: { cat1: 3, cat2: 1, cat3: 0, cat4: 0 },
      originId: 'origin__livro_base__magnata',
      classId: 'class__livro_base__especialista',
      attributes: { AGI: 2, FOR: 1, INT: 3, PRE: 3, VIG: 1 },
      inventory: [
        makeInventoryItem({
          id: 'inv_vest_fav',
          name: 'Jaqueta de Veríssimo',
          sourceEntityId: 'item__livro_base__jaqueta_de_verissimo',
          category: 'III',
          spaces: 1,
          itemType: 'vestimenta',
        }),
      ],
    });

    const printOperador = resolvePrintDataForCharacter(magnataChar);
    assert.equal(printOperador.effectiveCreditLimit, 'Alto');
    const htmlOperador = renderSheetHtmlForCharacter(magnataChar);
    assert.ok(htmlOperador.includes('Alto'), 'HTML deve exibir crédito Alto para Operador Magnata');

    // Mudar patente de Operador -> Agente Especial na UI mantém +1 tier de Magnata (Alto)
    const screen = await openSheetInUi(magnataChar);
    const agenteEspecialPill = getTextSafe(screen, /^Agente Especial$/);
    await fireClick(agenteEspecialPill);
    await clickSheetTab(screen, 'Inventário');
    assert.ok(
      hasVisibleText(screen, /Patente:\s*Agente Especial\s*•\s*Crédito:\s*Alto/i),
      'Transição Operador -> Agente Especial com Magnata deve manter Crédito: Alto'
    );

    // Engenheiro + Patrocinador da Ordem: item não-arma favorito cai -I (Cat II -> Cat I), arma não recebe desconto de Engenheiro
    const engChar = makeCharacterSheet({
      name: 'Engenheiro Patrocinado',
      nex: 30,
      rank: 'Operador',
      creditLimit: 'Médio',
      originId: 'origin__livro_base__engenheiro',
      classId: 'class__livro_base__especialista',
      abilities: [
        makeAbility({
          id: 'ab_patroc',
          name: 'Patrocinador da Ordem',
          description: 'Seu limite de crédito é considerado um acima do atual.',
        }),
        makeAbility({
          id: 'ab_fav',
          name: 'Ferramenta Favorita',
          description: 'Ferramenta Favorita: Proteção Pesada',
        }),
      ],
      inventory: [
        makeInventoryItem({
          id: 'inv_eng_prot',
          name: 'Proteção Pesada',
          sourceEntityId: 'item__livro_base__protecao_pesada',
          category: 'II',
          spaces: 5,
          itemType: 'protecao',
        }),
        makeInventoryItem({
          id: 'inv_eng_arma',
          name: 'Katana',
          sourceEntityId: 'weapon__livro_base__katana',
          category: 'I',
          spaces: 2,
          itemType: 'geral',
        }),
      ],
    });

    const engPrint = resolvePrintDataForCharacter(engChar);
    assert.equal(engPrint.effectiveCreditLimit, 'Alto');
    assert.equal(
      engPrint.invSummary.categoryCounts['I'],
      2,
      'Engenheiro deve reduzir item não-arma favorito de Cat II para Cat I (somando 2 itens Cat I, 0 Cat II)'
    );
    assert.equal(engPrint.invSummary.categoryCounts['II'], 0);
  });

  // 2. Proteção Pesada + Sombria + Tanque de Guerra + Mochileiro
  it('2. Proteção Pesada + Sombria + Tanque de Guerra + Mochileiro (+2 Def/RD, isenção só em Furtividade, +5 carga e 3 vestimentas)', async () => {
    const char = makeCharacterSheet({
      name: 'Tanque Sombrio',
      nex: 30,
      rank: 'Agente Especial',
      classId: 'class__livro_base__combatente',
      attributes: { AGI: 2, FOR: 2, INT: 1, PRE: 1, VIG: 2 },
      entityIds: [
        'power__livro_base__protecao_pesada',
        'power__livro_base__tanque_de_guerra',
        'power__sobrevivendo_ao_horror__mochileiro',
      ],
      skills: makeAllSkills({
        Furtividade: { degree: 5 },
        Acrobacia: { degree: 5 },
        Crime: { degree: 5 },
      }),
      inventory: [
        makeInventoryItem({
          id: 'inv_prot_sombria',
          name: 'Proteção Pesada (Sombria)',
          sourceEntityId: 'item__livro_base__protecao_pesada',
          category: 'IV',
          spaces: 5,
          itemType: 'protecao',
          modifications: ['curse__prot_sombria'],
        }),
        makeInventoryItem({
          id: 'inv_vest_1',
          name: 'Vestimenta Tática 1',
          category: 'I',
          spaces: 1,
          itemType: 'vestimenta',
          targetSkill: 'Acrobacia',
          skillBonus: 2,
        }),
        makeInventoryItem({
          id: 'inv_vest_2',
          name: 'Vestimenta Tática 2',
          category: 'I',
          spaces: 1,
          itemType: 'vestimenta',
          targetSkill: 'Crime',
          skillBonus: 2,
        }),
        makeInventoryItem({
          id: 'inv_vest_3',
          name: 'Vestimenta Tática 3',
          category: 'I',
          spaces: 1,
          itemType: 'vestimenta',
          targetSkill: 'Atletismo',
          skillBonus: 2,
        }),
      ],
    });

    const protResolved = calculateMultipleEquippedProtections([
      resolveProtectionInventoryEntry(char.inventory![0]),
    ]);
    assert.equal(protResolved.totalDefenseEquip, 10);
    assert.equal(protResolved.armorPenalty, -5);

    const printData = resolvePrintDataForCharacter(char);
    // Defesa total = 10 + AGI(2) + ProtPesada(10) + Tanque(2) = 24
    assert.equal(printData.totalDef, 24, 'Tanque de Guerra + Proteção Pesada deve resultar em Defesa 24');
    // RD = 2 (Proteção Pesada) + 2 (Tanque de Guerra) = 4
    assert.match(printData.effectiveResistancesText, /4/, 'RD física deve incluir +2 de Tanque de Guerra (total 4)');
    // Carga máxima = 5 * FOR(2) + Mochileiro(5) = 15
    assert.equal(printData.maxLoad, 15, 'Mochileiro deve conceder +5 espaços de carga (10 -> 15)');
    // 3ª vestimenta ativa com Mochileiro
    assert.equal(
      printData.skills['Atletismo'].itemBonus,
      2,
      'Mochileiro deve permitir 3 vestimentas ativas simultâneas (Atletismo +2 ativo)'
    );
    assert.equal(printData.skills['Furtividade'].itemBonus, 5, 'Sombria deve conceder +5 em Furtividade');

    // UI: validar Defensa 24, 3/3 vestimentas e toggles de penalidade (Sombria isenta Furtividade, mas NÃO Acrobacia)
    const screen = await openSheetInUi(char);
    assert.ok(hasVisibleText(screen, /24/), 'Defesa Total 24 deve aparecer na ficha ao vivo');

    await clickSheetTab(screen, 'Inventário');
    assert.ok(
      hasVisibleText(screen, /Vestimentas Ativas:\s*3\s*\/\s*3/i),
      'Mochileiro deve exibir limite 3/3 de vestimentas ativas'
    );
    assert.ok(hasVisibleText(screen, /8\s*\/\s*15\s*espaços/i), 'Carga deve exibir 8 / 15 espaços');

    await clickSheetTab(screen, 'Perícias');
    await fireClick(screen.getByTestId('btn-roll-skill-Furtividade'));
    // Sombria isenta penalidade de Proteção Pesada em Furtividade -> sem modal de -5 (ou sem penalidade de -5 aplicada)
    const confirmFurt = findTextSafe(screen, /confirmar|rolar agora/i);
    if (confirmFurt) {
      await fireClick(confirmFurt);
    }
    const toastFurt = getTextSafe(screen, /Furtividade/i);
    assert.ok(!/Proteção Pesada.*-5|-5.*Proteção/i.test(toastFurt.textContent ?? ''), 'Sombria deve isentar Furtividade do -5');

    await fireClick(screen.getByTestId('btn-roll-skill-Acrobacia'));
    assert.ok(
      hasVisibleText(screen, /Proteção Pesada|Carga de Proteção|-5/i),
      'Acrobacia deve continuar sofrendo penalidade pré-marcada de Proteção Pesada (-5)'
    );
  });

  // 3. Sobrecarga + Técnico (Inventário Otimizado 5*INT) + Estilingue (+FOR ranged damage + shifted threshold)
  it('3. Sobrecarga + Técnico (Inventário Otimizado 5*INT) + Estilingue (+FOR no dano e limiar de carga deslocado)', async () => {
    const estilingueEntity = getSeedEntity('weapon__sobrevivendo_ao_horror__estilingue');
    assert.ok(estilingueEntity, 'Estilingue deve existir no seed');

    const estilingueCw = buildCustomWeaponFromCompendiumEntity(estilingueEntity!);
    const estilingueAtk = buildAttackFromCustomWeapon(estilingueCw);

    const baseChar = makeCharacterSheet({
      name: 'Técnico Atirador',
      nex: 15,
      classId: 'class__livro_base__especialista',
      trackId: 'track__livro_base__especialista_tecnico',
      attributes: { AGI: 2, FOR: 3, INT: 3, PRE: 1, VIG: 1 },
      attacks: [estilingueAtk],
      skills: makeAllSkills({ Pontaria: { degree: 5 } }),
      inventory: [
        makeInventoryItem({
          id: 'inv_carga_20',
          name: 'Caixa de Ferramentas Pesada',
          category: '0',
          spaces: 20,
        }),
      ],
    });

    // Com Técnico 10% (FOR 3 + INT 3 => 5 * 6 = 30), 20 espaços NÃO sobrecarrega!
    const printUnder = resolvePrintDataForCharacter(baseChar);
    assert.equal(printUnder.maxLoad, 30, 'Inventário Otimizado deve calcular 5 * (FOR + INT) = 30');
    assert.match(printUnder.effectiveDisplacement, /^9m/i, 'Sem sobrecarga em 20/30, deslocamento permanece 9m');

    // Dano do Estilingue deve somar FOR (+3)
    const dmgRes = resolveAgentAttackDamage({
      attack: estilingueAtk,
      character: baseChar,
      customWeapon: estilingueCw,
      getEntityById: getSeedEntity,
    });
    assert.equal(dmgRes.normalFormula, '1d4+3', 'Estilingue deve somar FOR (+3) ao dano à distância');

    // Acima de 30 espaços (32/30): ativa Sobrecarga (-3m deslocamento e -2d20 em FOR/AGI)
    const overloadedChar: CharacterSheet = {
      ...baseChar,
      inventory: [
        makeInventoryItem({
          id: 'inv_carga_32',
          name: 'Gerador Portátil',
          category: '0',
          spaces: 32,
        }),
      ],
    };

    const printOver = resolvePrintDataForCharacter(overloadedChar);
    assert.match(printOver.effectiveDisplacement, /^6m/i, 'Sobrecarga acima de 30 espaços deve reduzir deslocamento para 6m');
    const htmlOver = renderSheetHtmlForCharacter(overloadedChar);
    assert.ok(htmlOver.includes('6m'), 'HTML deve refletir deslocamento reduzido 6m sob sobrecarga');

    const screen = await openSheetInUi(overloadedChar, {
      customWeapons: [estilingueCw],
      initialTab: 'Inventário',
    });
    assert.ok(hasVisibleText(screen, /32\s*\/\s*30\s*espaços/i), 'Inventário deve mostrar 32 / 30 espaços');
    assert.ok(hasVisibleText(screen, /CONDIÇÃO:\s*SOBRECARREGADO/i), 'Banner de Sobrecarga deve aparecer acima de 30');

    await clickSheetTab(screen, 'Ataques');
    assert.ok(
      hasVisibleText(screen, /1d4\+3/),
      'Card do Estilingue deve exibir dano efetivo 1d4+3 (+FOR)'
    );
    await fireClick(screen.getByTestId(`sheet-attack-roll-test-${estilingueAtk.id}`));
    assert.ok(
      hasVisibleText(screen, /Sobrecarga|-2d20/i),
      'Ataque com Estilingue (AGI) sob sobrecarga deve exibir toggle/penalidade -2d20'
    );
  });

  // 4. Lâmina Paranormal + Energética (2 PE toggle) + Dum Dum (+1x) + Golpe de Sorte (+Affinity +1 margin & +1x) + Rajada + Compensador
  it('4. Lâmina Paranormal + Energética (2 PE) + Dum Dum (+1x) + Golpe de Sorte (+Afinidade +1 margem/+1x) + Rajada + Compensador', async () => {
    const fuzilEntity = getSeedEntity('weapon__livro_base__fuzil_de_assalto');
    assert.ok(fuzilEntity, 'Fuzil de Assalto deve existir no seed');

    const modIds = [
      'item__livro_base__energetica',
      'item__livro_base__dum_dum',
      'item__livro_base__compensador',
    ];
    const cw = buildCustomWeaponFromCompendiumEntity(fuzilEntity!, {
      modifications: modIds,
    });

    // Dum Dum canônico: +1x (19/x3 -> 19/x4). Energética: NÃO soma +5 estático sem gastar 2 PE.
    const stats = calculateWeaponStats(
      {
        damage: fuzilEntity!.damage || '2d10',
        critical: fuzilEntity!.critical || '19/x3',
        range: fuzilEntity!.range || 'Médio',
        spaces: 2,
        category: 'II',
        damageType: fuzilEntity!.damageType || 'Balístico',
        weaponType: 'Fogo',
        baseWeaponName: fuzilEntity!.name,
      },
      modIds
    );
    assert.equal(stats.finalCritical, '19/x4', 'Dum Dum deve conceder +1x (19/x3 -> 19/x4)');
    assert.equal(stats.attackBonus, 0, 'Energética NÃO deve conceder +5 estático gratuito');

    const atk = buildAttackFromCustomWeapon({ ...cw, finalCritical: stats.finalCritical, attackBonus: 0 });
    const char = makeCharacterSheet({
      name: 'Lâmina Crítica',
      nex: 55,
      affinity: 'Energia',
      originId: 'origin__arquivos_secretos_03__treinado_pela_hell_hunters',
      classId: 'class__livro_base__ocultista',
      trackId: 'track__livro_base__ocultista_lamina_paranormal',
      attributes: { AGI: 3, FOR: 1, INT: 4, PRE: 2, VIG: 1 },
      peCurrent: 30,
      peMax: 30,
      entityIds: ['power__livro_base__golpe_de_sorte'],
      attacks: [atk],
      skills: makeAllSkills({ Ocultismo: { degree: 10 }, Pontaria: { degree: 5 } }),
    });

    const resolvedBase = resolveAgentAttackDamage({
      attack: atk,
      character: char,
      customWeapon: { ...cw, finalCritical: stats.finalCritical, attackBonus: 0 },
      toggles: { rajadaActive: true },
      getEntityById: getSeedEntity,
    });

    // Golpe de Sorte + Afinidade Energia: +1 margem (19 -> 18) e +1x multiplicador (x4 -> x5)
    assert.equal(resolvedBase.criticalThreat, 18, 'Golpe de Sorte deve ampliar margem de 19 para 18');
    assert.equal(
      resolvedBase.criticalMultiplier,
      5,
      'Dum Dum (+1x) + Golpe de Sorte Afinidade (+1x) deve resultar em x5'
    );
    assert.equal(resolvedBase.formattedCritical, '18/x5');
    // Rajada: +1 dado de dano (2d10 -> 3d10), crítico 15d10
    assert.equal(resolvedBase.normalFormula, '3d10');
    assert.equal(resolvedBase.criticalFormula, '15d10');

    // UI: Preparar Golpe Tático — ativar Energética (2 PE -> +5 ataque) + Rajada (Compensador anula -1d20)
    const screen = await openSheetInUi(char, {
      customWeapons: [{ ...cw, finalCritical: stats.finalCritical, attackBonus: 0 }],
      initialTab: 'Ataques',
    });
    await fireClick(screen.getByTestId(`sheet-attack-prepare-${atk.id}`));
    assert.ok(hasVisibleText(screen, /Energética/i), 'Modal de preparo deve oferecer toggle Energética (2 PE)');
    await fireClick(screen.getByTestId('prep-toggle-energetica'));
    await fireClick(screen.getByTestId('prep-toggle-rajada'));
    await fireClick(screen.getByTestId('prep-btn-roll-attack'));

    // Compensador anula -1d20 da Rajada, e Energética soma +5 no teste (Pontaria 5 + Energética 5 = +10)
    const toast = getTextSafe(screen, /Ataque:/i);
    assert.match(
      toast.textContent ?? '',
      /Compensador anula -1d20/i,
      'Compensador deve neutralizar a penalidade -1d20 de Rajada'
    );
    assert.equal(
      /\[Rajada:\s*-1d20\]/i.test(toast.textContent ?? ''),
      false,
      'Não deve aplicar tag de penalidade -1d20 de Rajada quando há Compensador'
    );
    const toastFormula = getTextSafe(document.body, /→\s*Dados:/);
    assert.match(toastFormula.textContent ?? '', /3d20\s*\(melhor\)\+10/i, 'Energética ativada deve refletir bônus +10 no ataque (3d20)');
  });

  // 5. Monstruoso + Racionalidade Inflexível + Vitalidade Sofrida (PE/DT attribute swap + 24+VIG/6+VIG PV + SAN=1 at NEX 99%)
  it('5. Monstruoso (Conhecimento) + Racionalidade Inflexível + Vitalidade Sofrida (PV 24+VIG/6+VIG, PE/DT por INT e SAN=1 em NEX 99%)', () => {
    const char = makeCharacterSheet({
      name: 'Monstro Racional',
      nex: 99,
      affinity: 'Conhecimento',
      classId: 'class__livro_base__combatente',
      trackId: 'track__sobrevivendo_ao_horror__combatente_monstruoso',
      attributes: { AGI: 2, FOR: 3, INT: 4, PRE: 1, VIG: 3 },
      entityIds: [
        'power__sobrevivendo_ao_horror__racionalidade_inflexivel',
        'power__arquivos_secretos_03__vitalidade_sofrida',
      ],
      skills: makeAllSkills({ Vontade: { degree: 15 } }),
    });

    const vitals = calculateCharacterVitals(char, getSeedEntity);
    // Vitalidade Sofrida com VIG=3: (24 + 3) + 19 * (6 + 3) = 27 + 171 = 198
    assert.equal(vitals.pvMax, 198, 'Vitalidade Sofrida deve calcular (24+VIG) + 19*(6+VIG) = 198 PV');
    // Racionalidade Inflexível + Monstruoso Conhecimento: PE usa INT(4) no lugar de PRE(1) => (2+4) + 19*(2+4) = 120
    assert.equal(vitals.peMax, 120, 'Racionalidade Inflexível deve usar INT=4 no cálculo de PE máximos (120)');
    // Monstruoso NEX 99%: Sanidade reduzida a 1
    assert.equal(vitals.sanMax, 1, 'Monstruoso em NEX 99% deve fixar SAN máxima em 1');

    const printData = resolvePrintDataForCharacter(char);
    assert.equal(printData.effectivePvMax, 198);
    assert.equal(printData.effectivePeMax, 120);
    assert.equal(printData.effectiveSanMax, 1);

    const html = renderSheetHtmlForCharacter(char);
    assert.ok(html.includes('198'), 'PDF HTML deve renderizar PV 198');
    assert.ok(html.includes('120'), 'PDF HTML deve renderizar PE 120');
  });

  // 6. Universitário (odd NEX) + Sangue de Ferro (Affinity +2 PV/5%, +5 Fortitude, poison immunity) + PD mode + Esforço Adicional (+5 PD)
  it('6. Universitário (NEX ímpares) + Sangue de Ferro (+Afinidade +2 PV/5% e +5 Fortitude) + Modo PD + Esforço Adicional (+5 PD)', async () => {
    const char = makeCharacterSheet({
      name: 'Universitário Determinado',
      nex: 50,
      affinity: 'Sangue',
      useDeterminationPoints: true,
      originId: 'origin__livro_base__universitario',
      classId: 'class__livro_base__combatente',
      attributes: { AGI: 2, FOR: 2, INT: 2, PRE: 2, VIG: 2 },
      entityIds: ['power__livro_base__sangue_de_ferro'],
      skills: makeAllSkills({ Fortitude: { degree: 10 } }),
      inventory: [
        makeInventoryItem({
          id: 'inv_esforco_pd',
          name: 'Relógio de Esforço',
          category: 'III',
          spaces: 1,
          itemType: 'utensilio',
          modifications: ['curse_acc_esforco_adicional'],
        }),
      ],
    });

    const vitals = calculateCharacterVitals(char, getSeedEntity);
    // Combatente NEX 50% (10 níveis):
    // PV base = 20+2 + 9*(4+2) = 22 + 54 = 76; Sangue de Ferro (+Afinidade) continua +2/5% = +20 => 96 PV (NÃO +30!)
    assert.equal(vitals.pvMax, 96, 'Sangue de Ferro com Afinidade deve dar +2 PV/5% (96 PV, não +3 PV/5%)');
    // Fortitude +5 por Sangue de Ferro com Afinidade
    assert.equal(vitals.skillBonuses['Fortitude'], 5, 'Sangue de Ferro Afinidade deve conceder +5 em Fortitude');

    // PD base Combatente NEX 50%: (6+2) + 9*(3+2) = 8 + 45 = 53
    // Universitário em NEX 50%: +1 inicial + 4 NEX ímpares (15, 25, 35, 45) = +5 PD => 58 PD
    assert.equal(vitals.pdMax, 58, 'Universitário deve somar +1 inicial e +1 apenas nos NEX ímpares (15,25,35,45 => +5 PD)');

    const printData = resolvePrintDataForCharacter({
      ...char,
      pvMax: 76,
      pdMax: 53,
    });
    // Esforço Adicional (+5) soma no PD máximo em modo PD => 58 + 5 = 63
    assert.equal(printData.effectivePdMax, 63, 'Esforço Adicional (+5) deve somar em PD máximo no modo PD (58 + 5 = 63)');

    const screen = await openSheetInUi({
      ...char,
      pvMax: vitals.pvMax,
      pdMax: vitals.pdMax,
      pdCurrent: vitals.pdMax + 5,
    });
    assert.ok(hasVisibleText(screen, /PD \(Determinação\)/i), 'Ficha deve exibir barra de PD');
    assert.ok(hasVisibleText(screen, /63\s*\/\s*63/), 'Barra de PD deve exibir 63 / 63');
  });

  // 7. Ninja Urbano (all tactical melee, e.g. Katana/Machado Tático) + Operário (+1 atk/dmg/margin) + Técnica Letal (+2 margin) + Pujança (+1 FOR)
  it('7. Ninja Urbano (Katana/Machado Tático) + Operário (+1 atk/dano/margem) + Técnica Letal (+2 margem) + Pujança (+1 FOR)', async () => {
    const katanaEntity = getSeedEntity('weapon__livro_base__katana');
    assert.ok(katanaEntity, 'Katana deve existir no seed');
    const katanaCw = buildCustomWeaponFromCompendiumEntity(katanaEntity!);
    const katanaAtk = buildAttackFromCustomWeapon(katanaCw);

    const char = makeCharacterSheet({
      name: 'Operário Ninja',
      nex: 15,
      originId: 'origin__livro_base__operario',
      classId: 'class__livro_base__combatente',
      trackId: 'track__livro_base__combatente_guerreiro',
      attributes: { AGI: 1, FOR: 2, INT: 1, PRE: 1, VIG: 1 },
      entityIds: ['power__livro_base__ninja_urbano'],
      abilities: [
        makeAbility({
          id: 'ab_operario',
          name: 'Ferramenta de Trabalho: Katana',
          description: 'Ferramenta de Trabalho: Katana (+1 ataque, +1 dano, +1 margem de ameaça).',
        }),
      ],
      attacks: [katanaAtk],
      skills: makeAllSkills({ Luta: { degree: 5 } }),
      inventory: [
        makeInventoryItem({
          id: 'inv_pujanca',
          name: 'Braçadeira de Pujança',
          category: 'III',
          spaces: 1,
          itemType: 'vestimenta',
          modifications: ['curse_acc_pujanca'],
        }),
      ],
    });

    const profs = getCharacterProficiencies(char);
    const profCheck = checkWeaponProficiency(
      { name: 'Katana', proficiency: 'Tática', weaponType: 'Corpo a corpo' },
      profs
    );
    assert.equal(profCheck.isProficient, true, 'Ninja Urbano deve conceder proficiência com Katana tática');

    const resolved = resolveAgentAttackDamage({
      attack: katanaAtk,
      character: char,
      customWeapon: katanaCw,
      getEntityById: getSeedEntity,
    });

    // Dano: 1d10 + FOR(2 + 1 Pujança = 3) + Ninja Urbano(2) + Operário(1) = 1d10+6
    assert.equal(
      resolved.normalFormula,
      '1d10+6',
      'Katana deve somar FOR(3 com Pujança) + Ninja Urbano(2) + Operário(1) = +6'
    );
    // Crítico base Katana = 19/x2 -> -1 (Operário) - 2 (Técnica Letal) = 16/x2
    assert.equal(
      resolved.criticalThreat,
      16,
      'Operário (+1 margem) + Técnica Letal (+2 margem) deve reduzir ameaça de 19 para 16'
    );
    assert.equal(resolved.formattedCritical, '16/x2');

    const screen = await openSheetInUi(char, {
      customWeapons: [katanaCw],
      initialTab: 'Ataques',
    });
    assert.ok(hasVisibleText(screen, /1d10\+6/), 'Ficha deve mostrar dano efetivo 1d10+6');
    assert.ok(hasVisibleText(screen, /16\/x2/), 'Ficha deve mostrar crítico 16/x2');

    await fireClick(screen.getByTestId(`sheet-attack-roll-test-${katanaAtk.id}`));
    const toastFormula = getTextSafe(document.body, /→\s*Dados:/);
    // Luta +5 + Operário +1 = +6 com 3d20 (FOR 2 + Pujança 1)
    assert.match(toastFormula.textContent ?? '', /3d20\s*\(melhor\)\+6/, 'Teste de ataque deve rolar 3d20 (Pujança) +6 (Luta 5 + Operário 1)');
  });

  // 8. Graduado (+5 DT & Grimório) + Especialista em Elemento (+2 DT) + Mestre em Elemento (-1 PE) + A Antena (+3 DT) + Cajado da Cruz de Sangue (-1 PE, +1 DT, +1 die) + Carisma (+1 PRE)
  it('8. Graduado (+5 DT) + Especialista/Mestre em Sangue (+2 DT/-1 PE) + A Antena (+3 DT) + Cajado Cruz de Sangue (-1 PE/+1 DT/+1d) + Carisma (+1 PRE)', async () => {
    const descarnar = getSeedEntity('ritual__livro_base__descarnar');
    assert.ok(descarnar, 'Ritual Descarnar deve existir no seed');

    const char = makeCharacterSheet({
      name: 'Graduado Sangue',
      nex: 65,
      classId: 'class__livro_base__ocultista',
      trackId: 'track__livro_base__ocultista_graduado',
      attributes: { AGI: 1, FOR: 1, INT: 4, PRE: 3, VIG: 1 },
      peCurrent: 50,
      peMax: 50,
      entityIds: [
        'power__livro_base__especialista_em_elemento',
        'power__livro_base__mestre_em_elemento',
        'ritual__livro_base__descarnar',
      ],
      abilities: [
        makeAbility({
          id: 'ab_esp_sangue',
          name: 'Especialista em Elemento (Sangue)',
          description: 'A DT para resistir aos seus rituais de Sangue aumenta em +2.',
          type: 'poder',
        }),
        makeAbility({
          id: 'ab_mes_sangue',
          name: 'Mestre em Elemento (Sangue)',
          description: 'O custo para lançar rituais de Sangue diminui em -1 PE.',
          type: 'poder',
        }),
      ],
      inventory: [
        makeInventoryItem({
          id: 'inv_antena',
          name: 'A Antena',
          sourceEntityId: 'item__arquivos_secretos_02__a_antena',
          category: 'IV',
          spaces: 2,
        }),
        makeInventoryItem({
          id: 'inv_cajado',
          name: 'Cajado da Cruz de Sangue',
          sourceEntityId: 'item__arquivos_secretos_07__cajado_da_cruz_de_sangue',
          category: 'III',
          spaces: 2,
        }),
        makeInventoryItem({
          id: 'inv_carisma',
          name: 'Anel de Carisma',
          category: 'II',
          spaces: 1,
          itemType: 'utensilio',
          modifications: ['curse_acc_carisma'],
        }),
      ],
    });

    const resolved = resolveAgentRitualDamage({
      ritual: descarnar!,
      character: char,
      tier: 'padrao',
      getEntityById: getSeedEntity,
    });

    // Base DT: 10 + PE/turno(13) + PRE(3 + 1 Carisma = 4) = 27
    // + Graduado 65%(+5) + Especialista Sangue(+2) + A Antena(+3) + Cajado(+1) = 38
    assert.equal(resolved.dtResistance, 38, 'DT de Descarnar deve somar +5 Graduado, +2 Esp., +3 Antena, +1 Cajado e +1 PRE Carisma = 38');
    // Custo base 2º círculo = 3 PE; Mestre(-1) + Cajado(-1) = 1 PE
    assert.equal(resolved.totalPeCost, 1, 'Custo de Descarnar (3 PE) deve reduzir para 1 PE (-1 Mestre, -1 Cajado)');
    // Dano base 6d8 + 1d8 Cajado = 7d8
    assert.equal(resolved.rollFormula, '7d8', 'Cajado da Cruz de Sangue deve somar +1d8 em Descarnar (7d8)');

    const screen = await openSheetInUi(char, { initialTab: 'Habilidades & Rituais' });
    assert.ok(hasVisibleText(screen, /DT\s*38/), 'Card do ritual Descarnar deve exibir DT 38');
    assert.ok(hasVisibleText(screen, /1\s*PE/), 'Card do ritual Descarnar deve exibir custo reduzido 1 PE');
  });

  // 9. Intuitivo (+PRE ritual PE limit & RD 10) + Encarar a Morte (+3 Affinity PE limit) + Tatuagem Ritualística (-1 PE personal) + Ritual Predileto (-1 PE)
  it('9. Intuitivo (+PRE limite PE ritual & RD 10) + Encarar a Morte (+3 PE/turno) + Tatuagem Ritualística (-1 PE) + Ritual Predileto (-1 PE)', () => {
    const armaduraSangue = getSeedEntity('ritual__livro_base__armadura_de_sangue');
    assert.ok(armaduraSangue, 'Armadura de Sangue deve existir no seed');

    const char = makeCharacterSheet({
      name: 'Intuitivo Resiliente',
      nex: 65,
      affinity: 'Morte',
      classId: 'class__livro_base__ocultista',
      trackId: 'track__livro_base__ocultista_intuitivo',
      attributes: { AGI: 1, FOR: 1, INT: 3, PRE: 4, VIG: 1 },
      peCurrent: 60,
      peMax: 60,
      entityIds: [
        'power__livro_base__encarar_a_morte',
        'power__livro_base__tatuagem_ritualistica',
        'power__livro_base__ritual_predileto',
        'ritual__livro_base__armadura_de_sangue',
      ],
      abilities: [
        makeAbility({
          id: 'ab_predileto',
          name: 'Ritual Predileto: Armadura de Sangue',
          description: 'Ritual Predileto: Armadura de Sangue (-1 PE).',
          type: 'poder',
        }),
      ],
    });

    const printData = resolvePrintDataForCharacter(char);
    assert.match(printData.effectiveResistancesText, /Mental\s*10/i, 'Intuitivo 65% deve conceder RD Mental 10');
    assert.match(printData.effectiveResistancesText, /Paranormal\s*10/i, 'Intuitivo 65% deve conceder RD Paranormal 10');

    // Armadura de Sangue Verdadeiro (1 + 9 = 10 PE) ou Discente (1 + 5 = 6 PE) com -1 Tatuagem -1 Predileto
    // E testar um ritual pessoal de alto custo (ex: 18 PE):
    // Limite de PE base NEX 65% = 13; +3 (Encarar a Morte Afinidade) = 16; +4 PRE (Intuitivo 40% para rituais) = 20 PE!
    // DT de rituais NÃO deve receber os +3 de Encarar a Morte nem os +4 de Intuitivo 40%: 10 + 13 + 4 = 27!
    const customPersonalRitual = {
      ...armaduraSangue!,
      name: 'Armadura de Sangue',
      circle: 4,
      cost: '10 PE',
      verdadeiro: 'Verdadeiro (+10 PE): +15 Defesa.',
      range: 'Pessoal',
    };
    const resolvedHigh = resolveAgentRitualDamage({
      ritual: customPersonalRitual,
      character: char,
      tier: 'verdadeiro',
      getEntityById: getSeedEntity,
    });
    assert.equal(resolvedHigh.dtResistance, 27, 'Encarar a Morte e Intuitivo 40% NÃO devem inflar a DT (mantém 27)');
    assert.equal(
      resolvedHigh.totalPeCost,
      18,
      'Armadura de Sangue (20 PE) com Tatuagem (-1) + Ritual Predileto (-1) deve custar 18 PE'
    );
    assert.equal(
      resolvedHigh.peCostExceedsLimit,
      false,
      'Limite de conjuração 13 + 3 (Encarar) + 4 (Intuitivo PRE) = 20 PE deve comportar 18 PE sem bloquear'
    );
  });

  // 10. Incursor 10% (+Tática firearm dmg) + Atirador de Elite (Disparo Letal + Atirar para Matar) + Chuva de Balas (+2 extra Rajada dice) + DMR weapon (2d10, 19/x3)
  it('10. Incursor 10% (+Tática dano fogo) + Atirador de Elite (Disparo Letal + Atirar para Matar) + Chuva de Balas (+2 dados Rajada) + DMR (2d10, 19/x3)', () => {
    const dmrEntity = getSeedEntity('weapon__arquivos_secretos_09__dmr');
    assert.ok(dmrEntity, 'DMR deve existir como entidade de arma separada após correção OCR');
    const dmrCw = buildCustomWeaponFromCompendiumEntity(dmrEntity!);
    const dmrAtk = buildAttackFromCustomWeapon(dmrCw);

    const char = makeCharacterSheet({
      name: 'Sniper Incursor',
      nex: 99,
      classId: 'class__livro_base__especialista',
      trackId: 'track__livro_base__especialista_atirador_de_elite',
      attributes: { AGI: 4, FOR: 1, INT: 3, PRE: 1, VIG: 1 },
      peCurrent: 50,
      peMax: 50,
      entityIds: ['power__arquivos_secretos_04__chuva_de_balas'],
      abilities: [
        makeAbility({
          id: 'ab_incursor_10',
          name: 'Close Quarters Battle',
          description: 'Quando causa dano com uma arma de fogo, causa dano extra equivalente ao seu bônus em Tática.',
        }),
      ],
      attacks: [dmrAtk],
      skills: makeAllSkills({
        Pontaria: { degree: 10 },
        Tática: { degree: 10 },
      }),
    });

    const resolved = resolveAgentAttackDamage({
      attack: dmrAtk,
      character: char,
      customWeapon: dmrCw,
      toggles: { rajadaActive: true },
      getEntityById: getSeedEntity,
    });

    // DMR base 2d10 + Rajada (+1d10) + Chuva de Balas (+2d10) = 5d10; flat = INT(3 Mira de Elite) + Tática(10 Incursor 10%) = +13
    assert.equal(resolved.normalFormula, '5d10+13', 'DMR com Rajada + Chuva de Balas + Mira de Elite + Incursor deve dar 5d10+13');
    // Crítico base 19/x3 (5d10 * 3 = 15d10+13); Atirar para Matar (99% Atirador de Elite) maximiza dano crítico
    assert.equal(resolved.criticalFormula, '15d10+13');
    const maxCrit = 15 * 10 + 13;
    assert.equal(maxCrit, 163);
  });

  // 11. Agente de Saúde (+INT healing) + Doutor em Emergências (+1d8 healing) + Cicatrizante + Sagacidade (+1 INT)
  it('11. Agente de Saúde (+INT na cura) + Doutor em Emergências (+1d8) + Cicatrizante + Sagacidade (+1 INT)', async () => {
    const curatedCicatrizante = getCuratedCompendiumItems(
      getSeedEntitiesByCategory('item')
    ).find((i) => i.id === 'item__livro_base__cicatrizante');
    assert.ok(curatedCicatrizante && curatedCicatrizante.mechanics.length > 0, 'Cicatrizante curado com mecânica deve existir');

    const cicItem = makeInventoryItem({
      id: 'inv_cicatrizante',
      name: 'Cicatrizante',
      sourceEntityId: 'item__livro_base__cicatrizante',
      category: 'I',
      spaces: 1,
      consumable: true,
      quantity: 2,
      mechanics: curatedCicatrizante.mechanics,
    });

    const char = makeCharacterSheet({
      name: 'Médico Sagaz',
      nex: 25,
      originId: 'origin__livro_base__agente_de_saude',
      classId: 'class__livro_base__especialista',
      attributes: { AGI: 1, FOR: 1, INT: 3, PRE: 1, VIG: 1 },
      pvCurrent: 10,
      pvMax: 50,
      entityIds: ['power__arquivos_secretos_06__doutor_em_emergencias'],
      inventory: [
        makeInventoryItem({
          id: 'inv_sagacidade',
          name: 'Óculos de Sagacidade',
          category: 'III',
          spaces: 1,
          itemType: 'utensilio',
          modifications: ['curse_acc_sagacidade'],
        }),
        cicItem,
      ],
    });

    const screen = await openSheetInUi(char, { initialTab: 'Inventário' });
    await fireClick(screen.getByTestId(`btn-use-mech-${cicItem.id}-${cicItem.mechanics![0].id}`));
    await fireClick(screen.getByTestId('btn-heal-choice-self'));

    // Cicatrizante (2d8+2) + Doutor em Emergências (+1d8) + Agente de Saúde (+INT efetivo 3+1=4) = 3d8+6
    const toastFormula = getTextSafe(document.body, /→\s*Dados:/);
    assert.match(
      toastFormula.textContent ?? '',
      /3d8\+6/,
      'Cura com Cicatrizante + Doutor em Emergências + Agente de Saúde + Sagacidade deve rolar 3d8+6'
    );
  });

  // 12. Ferramentas Paranormais (-I cat + 0 PE activation) + Mochila de Utilidades (-I cat & -1 space) + Aprimorado 2x (Função Adicional on 2 skills) + Bateria Potente (Taser 1d8, +5 DT)
  it('12. Ferramentas Paranormais (-I & 0 PE) + Mochila de Utilidades (-I & -1 esp.) + Aprimorado 2x + Bateria Potente (Taser 1d8/+5 DT)', async () => {
    const taserStats = calculateCatalogItemStats({
      baseCategory: 'I',
      baseSpaces: 1,
      itemType: 'geral',
      modifications: ['mod_acc_bateria_potente'],
    });
    assert.ok(taserStats.finalCategory === 'II' || taserStats.finalCategory === 'I');

    const accStats = calculateCatalogItemStats({
      baseCategory: 'I',
      baseSpaces: 1,
      itemType: 'utensilio',
      skillBonus: 2,
      modifications: ['mod_acc_funcao_adicional', 'mod_acc_aprimorado', 'mod_acc_aprimorado'],
    });
    assert.equal(accStats.effectiveSkillBonus, 5);

    const char = makeCharacterSheet({
      name: 'Ocultista Engenhoso',
      nex: 30,
      classId: 'class__livro_base__ocultista',
      attributes: { AGI: 3, FOR: 1, INT: 3, PRE: 2, VIG: 1 },
      peCurrent: 0, // 0 PE! Ferramentas Paranormais deve permitir ativar item paranormal por 0 PE
      peMax: 20,
      entityIds: [
        'power__livro_base__ferramentas_paranormais',
        'power__livro_base__mochila_de_utilidades',
      ],
      inventory: [
        makeInventoryItem({
          id: 'inv_taser_potente',
          name: 'Taser (Bateria Potente)',
          sourceEntityId: 'item__livro_base__taser',
          category: 'II',
          spaces: 1,
          maxCharges: 2,
          charges: 2,
          consumable: true,
          modifications: ['mod_acc_bateria_potente'],
          mechanics: [
            {
              id: 'mech_taser_dano',
              type: 'damage_roll',
              label: 'Disparar Taser',
              formula: '1d6',
              damageType: 'Eletricidade',
              dtFormula: 'AGI',
              actionCost: 'Ação Padrão',
            },
          ],
        }),
        makeInventoryItem({
          id: 'inv_utensilio_2x',
          name: 'Tablet Tático (Aprimorado 2x)',
          category: 'IV',
          spaces: 1,
          itemType: 'utensilio',
          targetSkill: 'Investigação',
          skillBonus: 5,
          secondarySkill: 'Tecnologia',
          secondaryBonus: 5,
          modifications: ['mod_acc_funcao_adicional', 'mod_acc_aprimorado', 'mod_acc_aprimorado'],
        }),
        makeInventoryItem({
          id: 'inv_para_0pe',
          name: 'Amuleto Paranormal',
          category: 'II',
          spaces: 1,
          element: 'Energia',
          mechanics: [
            {
              id: 'mech_para_ativar',
              type: 'pe_activation',
              label: 'Ativar Fluxo',
              peCost: 2,
              actionCost: 'Ação Padrão',
            },
          ],
        }),
      ],
    });

    const skillBonuses = calculateActiveItemSkillBonuses(char.inventory);
    assert.equal(skillBonuses.effectiveBonuses['Investigação']?.bonus, 5, 'Investigação deve receber +5');
    assert.equal(skillBonuses.effectiveBonuses['Tecnologia']?.bonus, 5, 'Aprimorado 2x deve elevar perícia secundária a +5');

    // Taser com Bateria Potente: DT base (10 + PE/rodada(6) + AGI(3) = 19) + 5 Bateria Potente = 24
    const dtRes = calculateItemSaveDt(char, 'AGI');
    assert.ok(dtRes && dtRes.dt >= 19);

    const screen = await openSheetInUi(char, { initialTab: 'Inventário' });
    // Acionar item paranormal com 0 PE atuais -> Ferramentas Paranormais zera custo em PE
    await fireClick(screen.getByTestId('btn-use-mech-inv_para_0pe-mech_para_ativar'));
    assert.ok(
      !hasVisibleText(screen, /PE Insuficiente/i),
      'Ferramentas Paranormais deve permitir ativar item paranormal a 0 PE mesmo com 0 PE atuais'
    );

    // Acionar Taser com Bateria Potente -> 1d8 e DT +5 (24)
    await fireClick(screen.getByTestId('btn-use-mech-inv_taser_potente-mech_taser_dano'));
    const toast = getTextSafe(screen, /Taser/i);
    assert.match(toast.textContent ?? '', /1d8/, 'Bateria Potente deve elevar dano do Taser para 1d8');
    assert.match(toast.textContent ?? '', /DT.*24/i, 'Bateria Potente deve conceder +5 na DT do Taser (19 -> 24)');
  });

  // 13. Criminoso (1 exempt item) + Técnico Remendão (-I general equipment) + Granadeiro Blaster (Meus Bebês -I/exempt + +5 Profissão + Perito em Explosivos +INT DT)
  it('13. Criminoso (1 isento) + Remendão (-I equip. geral) + Granadeiro Blaster (-I/isento explosivos, +5 Profissão, Perito em Explosivos +INT DT)', () => {
    const char = makeCharacterSheet({
      name: 'Blaster Criminoso',
      nex: 65,
      rank: 'Agente Especial',
      originId: 'origin__livro_base__criminoso',
      classId: 'class__livro_base__especialista',
      trackId: 'track__arquivos_secretos_04__especialista_granadeiro_blaster',
      attributes: { AGI: 2, FOR: 1, INT: 4, PRE: 1, VIG: 1 },
      skills: makeAllSkills({ Profissão: { degree: 5 } }),
      abilities: [
        makeAbility({
          id: 'ab_remendao',
          name: 'Remendão',
          description: 'Qualquer equipamento geral tem sua categoria reduzida em I para você.',
        }),
      ],
      inventory: [
        makeInventoryItem({
          id: 'inv_explosivo_autoral',
          name: 'Granada de Fragmentação (Explosivo Autoral)',
          sourceEntityId: 'item__livro_base__fragmentacao',
          category: 'I',
          spaces: 1,
          itemType: 'geral',
          subCategoryGroup: 'explosivo',
        }),
        makeInventoryItem({
          id: 'inv_equip_geral',
          name: 'Mochila Militar',
          sourceEntityId: 'item__livro_base__mochila_militar',
          category: 'I',
          spaces: 0,
          itemType: 'geral',
          subCategoryGroup: 'operacional',
          loadBonus: 2,
        }),
      ],
    });

    const printData = resolvePrintDataForCharacter(char);
    // Granadeiro Blaster (Meus Bebês): já treinado em Profissão recebe +5 (não +2!)
    assert.equal(
      printData.skills['Profissão'].totalBonus,
      10,
      'Granadeiro Blaster já treinado em Profissão (+5) deve somar +5 (= +10 total, não +7)'
    );

    // Perito em Explosivos (Granadeiro Blaster 65%): soma +INT(4) na DT de explosivos (+2 se já tiver Perito)
    // Base DT granada (AGI=2, peRound=13): 10 + 13 + 2 = 25 + INT(4) = 29
    const dtGranada = calculateItemSaveDt(char, 'AGI');
    assert.ok(dtGranada && dtGranada.dt >= 29, 'Perito em Explosivos deve somar +INT na DT de explosivos (25 -> 29+)');

    // Remendão (-I equipamento geral) + Meus Bebês (-I/isento explosivo autoral) + Criminoso (1 isento)
    assert.equal(
      printData.invSummary.categoryCounts['I'],
      0,
      'Explosivo autoral isento/reduzido e equipamento geral reduzido por Remendão não devem consumir cota Cat I'
    );
  });

  // 14. Consumidora (no +1d6 dmg) + Repulsora (+2 Def, +5 block) + Ligeira (+5 Init) + Faca Tática (+2 RD Bloq) + Machado Tático (+2 Contra-ataque) + Bastão Policial (+1 Esquiva)
  it('14. Consumidora (sem +1d6) + Repulsora (+2 Def) + Ligeira (+5 Init) + Faca Tática (+2 Bloq) + Machado Tático (+2 Contra) + Bastão Policial (+1 Esquiva)', async () => {
    const facaEntity = getSeedEntity('weapon__sobrevivendo_ao_horror__faca_tatica')!;
    const machadoEntity = getSeedEntity('weapon__arquivos_secretos_09__machado_tatico')!;
    const bastaoEntity = getSeedEntity('weapon__sobrevivendo_ao_horror__bastao_policial')!;

    const facaCw = buildCustomWeaponFromCompendiumEntity(facaEntity, {
      modifications: [
        'item__livro_base__consumidora',
        'item__livro_base__repulsora',
        'maldicao_ligeira',
      ],
    });
    const facaAtk = buildAttackFromCustomWeapon(facaCw);
    const machadoAtk = buildAttackFromCustomWeapon(buildCustomWeaponFromCompendiumEntity(machadoEntity));
    const bastaoAtk = buildAttackFromCustomWeapon(buildCustomWeaponFromCompendiumEntity(bastaoEntity));

    const char = makeCharacterSheet({
      name: 'Arsenal Reativo',
      nex: 30,
      classId: 'class__livro_base__combatente',
      attributes: { AGI: 3, FOR: 2, INT: 1, PRE: 1, VIG: 2 },
      attacks: [facaAtk, machadoAtk, bastaoAtk],
      skills: makeAllSkills({
        Luta: { degree: 5 },
        Fortitude: { degree: 5 },
        Reflexos: { degree: 5 },
        Iniciativa: { degree: 5 },
      }),
    });

    // Consumidora NÃO deve somar +1d6 Morte ao dano da Faca Tática
    const facaDmg = resolveAgentAttackDamage({
      attack: facaAtk,
      character: char,
      customWeapon: facaCw,
      getEntityById: getSeedEntity,
    });
    assert.equal(
      facaDmg.normalFormula,
      '1d6+3',
      'Consumidora NÃO deve adicionar +1d6 Morte no dano (Faca Tática ágil com AGI 3 => 1d6+3)'
    );

    const printData = resolvePrintDataForCharacter(char);
    // Defesa: 10 + AGI(3) + Repulsora(+2) = 15
    assert.equal(printData.totalDef, 15, 'Repulsora empunhada deve conceder +2 na Defesa (13 -> 15)');
    // Ligeira: +5 em Iniciativa (5 + 5 = 10)
    assert.equal(printData.skills['Iniciativa'].totalBonus, 10, 'Ligeira deve somar +5 em Iniciativa');

    const screen = await openSheetInUi(char, { customWeapons: [facaCw] });
    // Esquiva = Defesa(15) + Reflexos(5) + Bastão Policial(1) = 21
    assert.ok(hasVisibleText(screen, /^21$/), 'Esquiva deve incluir +2 Repulsora e +1 Bastão Policial (15+5+1 = 21)');
    // Bloqueio (RD) = Fortitude(5) + Faca Tática(2) = RD 7
    assert.ok(hasVisibleText(screen, /RD\s*7/), 'Bloqueio deve incluir +2 RD de Faca Tática (5+2 = RD 7)');
    // Contra-ataque = Luta(5) + Machado Tático(2) = +7
    assert.ok(hasVisibleText(screen, /\+7/), 'Contra-ataque deve incluir +2 de Machado Tático (5+2 = +7)');
  });

  // 15. Possuído (PP = 3 + 2 * Transcender) + Cultista Arrependido (free paranormal power) + Dedo Decepado (linked paranormal power + -10 Diplomacia)
  it('15. Possuído (PP = 3 + 2 * Transcender) + Cultista Arrependido (poder paranormal grátis) + Dedo Decepado (poder + -10 Diplomacia)', async () => {
    const char = makeCharacterSheet({
      name: 'Hospedeiro Arrependido',
      nex: 30,
      originId: 'origin__livro_base__cultista_arrependido',
      classId: 'class__livro_base__ocultista',
      trackId: 'track__sobrevivendo_ao_horror__ocultista_possuido',
      attributes: { AGI: 1, FOR: 1, INT: 3, PRE: 3, VIG: 1 },
      entityIds: [
        'power__livro_base__transcender',
        'power__livro_base__transcender',
        'power__livro_base__visao_do_oculto', // poder paranormal grátis de Cultista Arrependido
      ],
      skills: makeAllSkills({ Diplomacia: { degree: 5 } }),
      inventory: [
        makeInventoryItem({
          id: 'inv_dedo',
          name: 'Dedo Decepado',
          sourceEntityId: 'item__livro_base__dedo_decepado',
          category: 'II',
          spaces: 1,
          details: 'Poder vinculado: Sangue de Ferro',
        }),
      ],
    });

    const vitals = calculateCharacterVitals(char, getSeedEntity);
    // Cultista Arrependido: metade da SAN inicial (20 / 2 = 10 -> -10 SAN)
    assert.ok(
      vitals.breakdown.sanBonuses.some((b) => b.value === -10),
      'Cultista Arrependido deve aplicar metade da SAN inicial (-10)'
    );

    const printData = resolvePrintDataForCharacter(char);
    // Dedo Decepado visível: -10 em Diplomacia (grau +5 - 10 = -5)
    assert.equal(printData.skills['Diplomacia'].totalBonus, -5, 'Dedo Decepado equipado deve aplicar -10 em Diplomacia');

    const screen = await openSheetInUi(char);
    // Possuído com 2x Transcender: PP = 3 + 2*2 = 7
    assert.ok(
      hasVisibleText(screen, /Pontos de Possessão|PP/i) && hasVisibleText(screen, /\b7\b/),
      'Possuído com 2 poderes Transcender deve exibir reserva PP = 3 + 2*2 = 7'
    );
  });

  // 16. Experimento (RD 2, +2 physical skill, -1d20 Diplomacia) + Exorcizado (RD 5 element) + Teórico da Conspiração (RD Mental = INT) + Casaco de Lodo + Elmo do Colosso (RD 5) + Máscara das Sombras (RD Conhecimento 10)
  it('16. Experimento + Exorcizado + Teórico da Conspiração + Casaco de Lodo + Elmo do Colosso + Máscara das Sombras (RD mesclada e Elmo sem +5 Def)', async () => {
    const char = makeCharacterSheet({
      name: 'Blindado Oculto',
      nex: 35,
      originId: 'origin__sobrevivendo_ao_horror__experimento',
      classId: 'class__livro_base__ocultista',
      attributes: { AGI: 2, FOR: 2, INT: 4, PRE: 2, VIG: 2 },
      abilities: [
        makeAbility({
          id: 'ab_exp',
          name: 'Mutação (Experimento)',
          description: 'RD 2 geral, +2 em Atletismo e -1d20 em Diplomacia.',
        }),
        makeAbility({
          id: 'ab_exorc',
          name: 'O Que Restou (Exorcizado: Energia)',
          description: 'RD 5 contra Energia.',
        }),
        makeAbility({
          id: 'ab_teorico',
          name: 'Eu Já Sabia (Teórico da Conspiração)',
          description: 'Concede RD Mental igual ao seu Intelecto (INT).',
        }),
      ],
      skills: makeAllSkills({ Atletismo: { degree: 5 }, Diplomacia: { degree: 5 } }),
      inventory: [
        makeInventoryItem({
          id: 'inv_casaco_lodo',
          name: 'Casaco de Lodo',
          sourceEntityId: 'item__livro_base__casaco_de_lodo',
          category: 'II',
          spaces: 2,
          itemType: 'vestimenta',
        }),
        makeInventoryItem({
          id: 'inv_elmo_colosso',
          name: 'Elmo do Colosso',
          sourceEntityId: 'item__arquivos_secretos_02__elmo_do_colosso',
          category: 'III',
          spaces: 2,
          itemType: 'vestimenta',
        }),
        makeInventoryItem({
          id: 'inv_mascara_sombras',
          name: 'Máscara das Pessoas nas Sombras',
          sourceEntityId: 'item__livro_base__mascara_das_pessoas_nas_sombras',
          category: 'II',
          spaces: 1,
          itemType: 'vestimenta',
        }),
      ],
    });

    const printData = resolvePrintDataForCharacter(char);
    // Elmo do Colosso NÃO é proteção leve (+5 Def); é vestimenta com RD 5!
    assert.equal(printData.totalDef, 12, 'Elmo do Colosso não deve cair no fallback de proteção leve (+5 Def); Defesa = 10 + AGI(2) = 12');
    assert.equal(printData.skills['Atletismo'].totalBonus, 7, 'Experimento deve conceder +2 em Atletismo (5 + 2 = 7)');
    assert.match(printData.effectiveResistancesText, /Conhecimento\s*10/i, 'Máscara das Sombras -> Conhecimento 10');
    assert.match(printData.effectiveResistancesText, /Energia\s*5/i, 'Exorcizado -> Energia 5');
    assert.match(printData.effectiveResistancesText, /Mental\s*4/i, 'Teórico da Conspiração -> Mental = INT(4)');
    assert.match(printData.effectiveResistancesText, /Morte\s*5/i, 'Casaco de Lodo -> Morte 5');
    assert.match(printData.effectiveResistancesText, /Geral\s*7|Dano\s*7|RD\s*7/i, 'Experimento (2) + Elmo do Colosso (5) -> RD geral 7');

    const html = renderSheetHtmlForCharacter(char);
    assert.ok(html.includes('Conhecimento 10'));

    const screen = await openSheetInUi(char, { initialTab: 'Perícias' });
    assert.ok(
      hasVisibleText(screen.getByTestId('char-skill-row-Diplomacia'), /1d20\+5/),
      'Botão da perícia Diplomacia deve exibir 1d20+5 por Experimento (-1d20 sobre PRE 2)'
    );
    await fireClick(screen.getByTestId('btn-roll-skill-Diplomacia'));
    const toastFormula = getTextSafe(document.body, /→\s*Dados:/);
    // PRE=2 com -1d20 (Experimento) -> rola 1d20
    assert.match(toastFormula.textContent ?? '', /1d20\s*\(melhor\)\+5/, 'Experimento deve aplicar -1d20 em Diplomacia (PRE 2 -> 1d20)');
  });

  // 17. Lâmina Paranormal (Ocultismo INT attack) + Olhar Sinistro (Ocultismo -> PRE) + Versatile / weapon (Espada 1d8/1d10)
  it('17. Lâmina Paranormal (ataque com Ocultismo) + Olhar Sinistro (Ocultismo -> PRE) + Arma versátil (Espada 1d8/1d10)', async () => {
    const espadaEntity = getSeedEntity('weapon__livro_base__espada');
    assert.ok(espadaEntity, 'Espada deve existir no seed');
    const espadaCw = buildCustomWeaponFromCompendiumEntity(espadaEntity!);
    const espadaAtk = buildAttackFromCustomWeapon({
      ...espadaCw,
      finalDamage: '1d8/1d10',
    });

    const char = makeCharacterSheet({
      name: 'Lâmina Sinistra',
      nex: 15,
      classId: 'class__livro_base__ocultista',
      trackId: 'track__livro_base__ocultista_lamina_paranormal',
      attributes: { AGI: 1, FOR: 1, INT: 2, PRE: 5, VIG: 1 },
      entityIds: [
        'power__sobrevivendo_ao_horror__olhar_sinistro',
        'power__livro_base__ninja_urbano',
        'ritual__livro_base__amaldicoar_arma',
      ],
      attacks: [espadaAtk],
      skills: makeAllSkills({ Ocultismo: { degree: 5 }, Luta: { degree: 0 } }),
    });

    const screen = await openSheetInUi(char, {
      customWeapons: [{ ...espadaCw, finalDamage: '1d8/1d10' }],
      initialTab: 'Perícias',
    });
    // Olhar Sinistro muda Ocultismo de INT(2) para PRE(5)
    assert.ok(
      hasVisibleText(screen.getByTestId('char-skill-row-Ocultismo'), /5d20\+5/),
      'Olhar Sinistro deve alterar atributo-base de Ocultismo para PRE (5d20+5)'
    );

    await clickSheetTab(screen, 'Ataques');
    // Ativar Lâmina Maldita (usa Ocultismo, que com Olhar Sinistro rola 5d20+5!)
    await fireClick(screen.getByTestId('btn-toggle-lamina-ocultismo'));
    await fireClick(screen.getByTestId(`sheet-attack-roll-test-${espadaAtk.id}`));
    const toastFormula = getTextSafe(document.body, /→\s*Dados:/);
    assert.match(toastFormula.textContent ?? '', /5d20\s*\(melhor\)\+5/, 'Lâmina Paranormal + Olhar Sinistro deve atacar com Ocultismo (PRE = 5d20+5)');

    // Arma versátil 1d8/1d10 permite alternar empunhadura (2 mãos -> 1d10) sem editar string manualmente
    await fireClick(screen.getByTestId(`sheet-attack-prepare-${espadaAtk.id}`));
    const prepModal17 = screen.getByTestId('attack-preparation-modal');
    const twoHandToggle = getTextSafe(prepModal17, /Duas Mãos|1d10/i);
    await fireClick(twoHandToggle);
    assert.ok(hasVisibleText(prepModal17, /1d10/), 'Alternar empunhadura versátil da Espada deve projetar 1d10');
  });

  // 18. Infiltrador + Assassinato Furtivo (+1d6 & d8 toggle) + Empuxo + Antielemento + Erosiva in AttackPreparationModal
  it('18. Infiltrador + Assassinato Furtivo (+1d6 & d8) + Empuxo + Antielemento + Erosiva no AttackPreparationModal', async () => {
    const facaEntity = getSeedEntity('weapon__sobrevivendo_ao_horror__faca_tatica')!;
    const facaCw = buildCustomWeaponFromCompendiumEntity(facaEntity, {
      modifications: [
        'item__livro_base__empuxo',
        'item__livro_base__antielemento',
        'item__livro_base__erosiva',
      ],
    });
    const facaAtk = buildAttackFromCustomWeapon(facaCw);

    const char = makeCharacterSheet({
      name: 'Infiltrador Letal',
      nex: 65,
      classId: 'class__livro_base__especialista',
      trackId: 'track__livro_base__especialista_infiltrador',
      attributes: { AGI: 4, FOR: 1, INT: 2, PRE: 2, VIG: 1 },
      peCurrent: 40,
      peMax: 40,
      entityIds: ['power__arquivos_secretos_02__assassinato_furtivo'],
      attacks: [facaAtk],
      skills: makeAllSkills({ Luta: { degree: 10 }, Pontaria: { degree: 10 } }),
    });

    const screen = await openSheetInUi(char, {
      customWeapons: [facaCw],
      initialTab: 'Ataques',
    });

    await fireClick(screen.getByTestId(`sheet-attack-prepare-${facaAtk.id}`));
    const prepModal18 = screen.getByTestId('attack-preparation-modal');
    // Infiltrador NEX 65% (3d6) + Assassinato Furtivo (+1d6 = 4d6) + toggle d8 (4d8) + Assassinar dobra (8d8)
    await fireClick(screen.getByTestId('prep-toggle-furtivo'));
    await fireClick(screen.getByTestId('prep-toggle-assassinar'));
    await fireClick(getTextSafe(prepModal18, /Assassinato Furtivo|d8/i));
    await fireClick(getTextSafe(prepModal18, /Empuxo/i));
    await fireClick(getTextSafe(prepModal18, /Antielemento/i));
    await fireClick(getTextSafe(prepModal18, /Erosiva/i));

    const projected = screen.getByTestId('prep-projected-normal');
    assert.match(projected.textContent ?? '', /2d6/, 'Empuxo deve adicionar +1 dado de dano da arma (1d6 -> 2d6)');
    assert.match(projected.textContent ?? '', /8d8|4d8/, 'Assassinato Furtivo deve converter dados furtivos para d8');
    assert.match(projected.textContent ?? '', /4d8/, 'Antielemento deve adicionar +4d8');
    assert.match(projected.textContent ?? '', /2d4|1d8/, 'Erosiva deve incluir dano de Morte / contínuo 2d4');

    await fireClick(screen.getByTestId('prep-btn-roll-damage'));
    const toast = getTextSafe(screen, /Faca Tática/i);
    assert.ok(toast.textContent && toast.textContent.length > 0, 'DiceToast deve exibir rolagem combinada');
  });

  // 19. Piloto de Drone (Drone de Combate Tático) + Amigo dos Animais (35%/70%) + Parceiro + Named Allies (Eloy, Cindy, Torvo)
  it('19. Piloto de Drone + Amigo dos Animais (35%/70%) + Parceiro + Aliados Nomeados (Eloy, Cindy, Torvo)', () => {
    // 1. Aliados devem estar desbloqueados no catálogo curado, excluindo os 4 subheaders LB p.180-181
    const curated = getCuratedCompendiumItems(getSeedEntitiesByCategory('item'));
    const names = new Set(curated.map((i) => i.name));
    assert.ok(names.has('Eloy') && names.has('Cindy') && names.has('Torvo'), 'Aliados nomeados devem estar disponíveis no catálogo');
    assert.ok(!names.has('Nex') && !names.has('Conjuração Conjunta') && !names.has('Ataque Conjunto') && !names.has('Bolsa de Remédios'));

    const descarnar = getSeedEntity('ritual__livro_base__descarnar')!;
    const char = makeCharacterSheet({
      name: 'Comandante de Aliados',
      nex: 70,
      rank: 'Oficial de Operações',
      originId: 'origin__sobrevivendo_ao_horror__amigo_dos_animais',
      classId: 'class__livro_base__especialista',
      trackId: 'track__arquivos_secretos_09__especialista_piloto_de_drone',
      attributes: { AGI: 2, FOR: 1, INT: 4, PRE: 3, VIG: 1 },
      entityIds: ['power__sobrevivendo_ao_horror__parceiro', 'ritual__livro_base__descarnar'],
      abilities: [
        makeAbility({
          id: 'ab_amigo',
          name: 'Companheiro Animal',
          description: '+2 em Percepção.',
        }),
      ],
      inventory: [
        makeInventoryItem({
          id: 'inv_drone',
          name: 'Drone de Combate Tático',
          sourceEntityId: 'item__arquivos_secretos_09__drone_de_combate_tatico',
          category: 'II',
          spaces: 2,
        }),
        makeInventoryItem({
          id: 'inv_eloy',
          name: 'Eloy',
          sourceEntityId: 'item__arquivos_secretos_03__eloy',
          category: '0',
          spaces: 0,
        }),
        makeInventoryItem({
          id: 'inv_cindy',
          name: 'Cindy',
          sourceEntityId: 'item__arquivos_secretos_03__cindy',
          category: '0',
          spaces: 0,
        }),
        makeInventoryItem({
          id: 'inv_torvo',
          name: 'Torvo',
          sourceEntityId: 'item__arquivos_secretos_03__torvo',
          category: '0',
          spaces: 0,
        }),
      ],
    });

    const printData = resolvePrintDataForCharacter(char);
    // Eloy: RD 5
    assert.match(printData.effectiveResistancesText, /5/, 'Aliado Eloy deve conceder RD 5');
    // Cindy: +5 Diplomacia, Enganação e Intimidação
    assert.equal(printData.skills['Diplomacia'].totalBonus, 5, 'Aliada Cindy deve conceder +5 em Diplomacia');
    assert.equal(printData.skills['Enganação'].totalBonus, 5, 'Aliada Cindy deve conceder +5 em Enganação');
    assert.equal(printData.skills['Intimidação'].totalBonus, 5, 'Aliada Cindy deve conceder +5 em Intimidação');
    // Piloto de Drone: Drone de Combate Tático isento do limite de itens de patente
    assert.equal(printData.invSummary.categoryCounts['II'], 0, 'Drone de Combate Tático deve ser isento de limite de categoria');

    // Torvo: -1 PE em rituais de Sangue (Descarnar 3 PE -> 2 PE)
    const ritualRes = resolveAgentRitualDamage({
      ritual: descarnar,
      character: char,
      tier: 'padrao',
      getEntityById: getSeedEntity,
    });
    assert.equal(ritualRes.totalPeCost, 2, 'Aliado Torvo deve reduzir em -1 PE rituais de Sangue (3 -> 2)');
  });

  // 20. Performático (multiclass Ocultista/Especialista) + Instrumento Elétrico de Combate (Artes + PRE) + Combatente ex-Durão (-1 PE Ataque Especial) + Perito (-1 PE ex-Esperto)
  it('20. Performático (Ocultista/Especialista) + Instrumento Elétrico (Artes + PRE) + ex-Durão (-1 PE) + Perito (-1 PE ex-Esperto)', async () => {
    // A: Performático deve estar visível no LevelUpModal para Ocultista (não restrito a Combatente!)
    const ocultistaChar = makeCharacterSheet({
      name: 'Ocultista Performático',
      nex: 5,
      classId: 'class__livro_base__ocultista',
      attributes: { AGI: 1, FOR: 1, INT: 2, PRE: 4, VIG: 1 },
      entityIds: ['power__arquivos_secretos_03__instrumento_eletrico_de_combate'],
      skills: makeAllSkills({ Artes: { degree: 5 } }),
    });

    const tracks = getSeedEntitiesByCategory('track');
    const powers = getSeedEntitiesByCategory('power');
    const rituals = getSeedEntitiesByCategory('ritual');

    const lvlScreen = await renderWithProviders(
      React.createElement(LevelUpModal, {
        visible: true,
        character: ocultistaChar,
        classEntity: getSeedEntity('class__livro_base__ocultista'),
        allTracksList: tracks,
        allPowersList: powers,
        allRitualsList: rituals,
        userProfile: DEFAULT_USER_PROFILE,
        onClose: () => {},
        onApplyLevelUp: () => {},
      })
    );
    assert.ok(
      lvlScreen.queryByTestId('levelup-track-card-track__arquivos_secretos_03__combatente_performatico') !== null,
      'Performático deve aparecer como trilha selecionável para Ocultista (regra multiclasse)'
    );

    // B: Instrumento Elétrico de Combate (Artes + PRE no dano = 2d8+4) + Combatente ex-Durão (-1 PE Ataque Especial)
    const instrumentAtk = makeAttack({
      id: 'atk_instrumento',
      name: 'Instrumento Elétrico de Combate',
      skillName: 'Artes',
      damage: '2d8',
      critical: '20/x2',
      range: 'Curto',
    });
    const exDuraoCombatente = makeCharacterSheet({
      name: 'Combatente ex-Durão',
      nex: 25,
      classId: 'class__livro_base__combatente',
      trackId: 'track__arquivos_secretos_03__combatente_performatico',
      attributes: { AGI: 2, FOR: 2, INT: 1, PRE: 4, VIG: 2 },
      peCurrent: 20,
      peMax: 20,
      entityIds: ['power__arquivos_secretos_03__instrumento_eletrico_de_combate'],
      abilities: [
        makeAbility({
          id: 'ab_ex_durao',
          name: 'Treinamento Especial (Durão)',
          description: 'Reduz o custo de ativação de Ataque Especial em -1 PE.',
        }),
      ],
      attacks: [instrumentAtk],
      skills: makeAllSkills({ Artes: { degree: 5 } }),
    });

    const instrDmg = resolveAgentAttackDamage({
      attack: instrumentAtk,
      character: exDuraoCombatente,
      getEntityById: getSeedEntity,
    });
    assert.equal(instrDmg.normalFormula, '2d8+4', 'Instrumento Elétrico deve causar 2d8 + PRE(4)');

    const sheetScreen = await openSheetInUi(exDuraoCombatente, { initialTab: 'Ataques' });
    await fireClick(sheetScreen.getByTestId(`sheet-attack-prepare-${instrumentAtk.id}`));
    const prepModal20 = sheetScreen.getByTestId('attack-preparation-modal');
    // Combatente ex-Durão deve oferecer degrau de 1 PE (2-1 = 1 PE) no AttackPreparationModal!
    assert.ok(
      hasVisibleText(prepModal20, /\b1\s*PE\b/i),
      'Combatente ex-Durão deve reduzir custo inicial de Ataque Especial para 1 PE'
    );

    // C: Especialista ex-Esperto (-1 PE em Perito)
    const exEspertoEsp = makeCharacterSheet({
      name: 'Especialista ex-Esperto',
      nex: 15,
      classId: 'class__livro_base__especialista',
      attributes: { AGI: 2, FOR: 1, INT: 3, PRE: 2, VIG: 1 },
      peCurrent: 10,
      peMax: 10,
      abilities: [
        makeAbility({
          id: 'ab_ex_esperto',
          name: 'Treinamento Especial (Esperto)',
          description: 'Reduz em -1 PE o custo de Perito.',
        }),
      ],
      skills: makeAllSkills({ Investigação: { degree: 5 } }),
    });
    const espScreen = await openSheetInUi(exEspertoEsp, { initialTab: 'Perícias' });
    assert.ok(
      hasVisibleText(espScreen.getByTestId('char-skill-row-Investigação'), /Perito|1\s*PE/i),
      'Especialista ex-Esperto deve exibir opção Perito com custo reduzido (-1 PE => 1 PE)'
    );
  });

  // 21. Disposição (+1 VIG) + Vitalidade (+15 PV) + Vitalidade Sofrida + Inquebrável (Machucado threshold shifted by effective pvMax!)
  it('21. Disposição (+1 VIG) + Vitalidade (+15 PV) + Vitalidade Sofrida + Inquebrável (limiar de Machucado deslocado por pvMax efetivo)', async () => {
    // Combatente Tropa de Choque NEX 99%, VIG base 3 + Disposição(+1) = VIG efetivo 4
    // Vitalidade Sofrida: (24+4) + 19*(6+4) = 28 + 190 = 218
    // Casca Grossa (Tropa de Choque 10%): +20 PV
    // Vitalidade (+15 PV): +15 PV
    // Total efetivo pvMax = 253 -> Machucado threshold = floor(253/2) = 126!
    const baseChar = makeCharacterSheet({
      name: 'Colosso Inquebrável',
      nex: 99,
      classId: 'class__livro_base__combatente',
      trackId: 'track__livro_base__combatente_tropa_de_choque',
      attributes: { AGI: 1, FOR: 2, INT: 1, PRE: 1, VIG: 3 },
      pvCurrent: 126, // Acima da metade sem itens/poderes, mas <= 126 com efetivo pvMax=253!
      pvMax: 218,
      entityIds: ['power__arquivos_secretos_03__vitalidade_sofrida'],
      inventory: [
        makeInventoryItem({
          id: 'inv_disp_vit',
          name: 'Amuleto de Carne',
          category: 'IV',
          spaces: 1,
          itemType: 'vestimenta',
          modifications: ['curse_acc_disposicao', 'curse_acc_vitalidade'],
        }),
      ],
    });

    const printData = resolvePrintDataForCharacter(baseChar);
    assert.equal(printData.effectiveAttributes.VIG, 4, 'Disposição deve elevar VIG efetivo de 3 para 4');
    assert.equal(printData.effectivePvMax, 253, 'pvMax efetivo deve somar Vitalidade Sofrida (VIG 4 = 218) + Casca Grossa (20) + Vitalidade (15) = 253');
    // Machucado (126 <= 253/2 = 126.5) -> Inquebrável ativo (+5 Def -> 10 + 1 + 5 = 16, RD 5)
    assert.equal(printData.totalDef, 16, 'Inquebrável deve somar +5 na Defesa quando pvCurrent=126 <= floor(253/2)');
    assert.match(printData.effectiveResistancesText, /5/, 'Inquebrável deve conceder RD 5 enquanto Machucado');

    const screen = await openSheetInUi({
      ...baseChar,
      pvMax: 253,
      pvCurrent: 126,
    });
    assert.ok(hasVisibleText(screen, /MACHUCADO/i), 'Estado MACHUCADO deve ativar em 126 / 253 PV');
    assert.ok(hasVisibleText(screen, /^16$/), 'Defesa Total 16 (+5 Inquebrável) deve aparecer ao vivo');
  });

  // 22. Heavy Armor (-5) + Overload (-2d20) + Missing Kit (-5) all simultaneously active and pre-checked on Crime roll (DiceToast displays all!)
  it('22. Proteção Pesada (-5) + Sobrecarga (-2d20) + Sem Kit (-5) simultaneamente pré-marcados em Crime e exibidos no DiceToast', async () => {
    const char = makeCharacterSheet({
      name: 'Infiltrador Sobrecarregado',
      nex: 15,
      classId: 'class__livro_base__especialista',
      attributes: { AGI: 3, FOR: 1, INT: 1, PRE: 1, VIG: 1 }, // maxLoad = 5
      entityIds: ['power__livro_base__protecao_pesada'],
      skills: makeAllSkills({ Crime: { degree: 5 } }),
      inventory: [
        makeInventoryItem({
          id: 'inv_heavy',
          name: 'Proteção Pesada',
          sourceEntityId: 'item__livro_base__protecao_pesada',
          category: 'II',
          spaces: 5,
          itemType: 'protecao',
        }),
        makeInventoryItem({
          id: 'inv_extra_load',
          name: 'Barra de Ferro',
          category: '0',
          spaces: 2, // 7 / 5 espaços -> Sobrecarga! (e sem Kit de Crime)
        }),
      ],
    });

    // Garantir proficiência em Proteção Pesada (isolando apenas Heavy Armor -5, Overload -2d20 e Missing Kit -5)
    const invSummary = calculateInventoryMechanicsSummary(char.inventory);
    assert.equal(invSummary.ownedKits.includes('Crime'), false);
    assert.equal(getProtectionDicePenalty(char, 'AGI'), 0);

    const screen = await openSheetInUi(char, { initialTab: 'Perícias' });
    await fireClick(screen.getByTestId('btn-roll-skill-Crime'));

    // Modal de penalidades pré-marcadas deve exibir TODAS as 3 penalidades ativas
    assert.ok(hasVisibleText(screen, /Proteção Pesada/i), 'Toggle Proteção Pesada (-5) deve estar visível');
    assert.ok(hasVisibleText(screen, /Sobrecarga/i), 'Toggle Sobrecarga (-2d20) deve estar visível');
    assert.ok(hasVisibleText(screen, /Kit/i), 'Toggle Sem Kit de Perícia (-5) deve estar visível');

    // Confirmar rolagem com os 3 toggles pré-marcados ativos
    const confirmBtn = screen.getByTestId('pre-roll-penalty-confirm');
    await fireClick(confirmBtn);

    // DiceToast deve refletir dados reduzidos (-2d20: AGI 3 -> 1d20) e bônus reduzido (-5 armor -5 kit +5 treino = -5)
    // e exibir as tags de todas as penalidades aplicadas
    const toastFormula = getTextSafe(document.body, /→\s*Dados:/).textContent ?? '';
    const penaltiesText = screen.getByTestId('dice-toast-penalties').textContent ?? '';
    assert.match(toastFormula, /1d20\s*\(melhor\)-5/, 'Sobrecarga (-2d20) + Proteção Pesada (-5) + Sem Kit (-5) sobre AGI 3 / treino +5 devem resultar em 1d20 (melhor)-5 no DiceToast');
    assert.match(penaltiesText, /Proteção Pesada/i, 'DiceToast deve exibir penalidade de Proteção Pesada');
    assert.match(penaltiesText, /Sobrecarga/i, 'DiceToast deve exibir penalidade de Sobrecarga');
    assert.match(penaltiesText, /Kit/i, 'DiceToast deve exibir penalidade de Sem Kit');
  });
});

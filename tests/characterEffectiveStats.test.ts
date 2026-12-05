import './setup';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CharacterSheet } from '../src/types/compendium';
import {
  resolveAttackTestMeta,
  resolveCharacterEffectiveStats,
  resolveEffectiveCreditLimit,
} from '../src/utils/characterEffectiveStats';
import { resolveSheetPrintSkillsAndStats } from '../src/utils/sheetPrinter';
import {
  calculateInventoryMechanicsSummary,
  calculateItemSaveDt,
} from '../src/utils/inventoryItems';
import { resolveAbilityDisplayCost } from '../src/utils/abilityCost';
import {
  detectAgentDamageModifiers,
  resolveAgentAttackDamage,
  resolveAgentRitualDamage,
} from '../src/utils/damageModifiers';
import { hasWeaponCompensador } from '../src/utils/weapons';

function makeAgent(overrides?: Partial<CharacterSheet>): CharacterSheet {
  return {
    id: 'char_eff_1',
    name: 'Agente M1',
    player: 'Tester',
    classId: 'class__livro_base__combatente',
    originId: '',
    trackId: '',
    rank: 'Recruta',
    affinity: 'Nenhum',
    nex: 20,
    peRound: 4,
    attributes: { AGI: 2, FOR: 2, INT: 2, PRE: 2, VIG: 2 },
    pvCurrent: 40,
    pvMax: 40,
    peCurrent: 16,
    peMax: 16,
    sanCurrent: 21,
    sanMax: 21,
    defenseBonus: 0,
    displacement: '9m',
    protection: '',
    resistances: '',
    skills: {
      Luta: { degree: 5, bonus: 0 },
      Pontaria: { degree: 10, bonus: 0 },
      Atletismo: { degree: 5, bonus: 0 },
    },
    attacks: [],
    abilities: [],
    inventory: [],
    entityIds: [],
    notes: '',
    updatedAt: '2026-11-28T00:00:00.000Z',
    ...overrides,
  };
}

describe('characterEffectiveStats.ts — Paridade Live/PDF e Modificadores Fase 1', () => {
  it('mantém paridade 1:1 entre resolveCharacterEffectiveStats e resolveSheetPrintSkillsAndStats', () => {
    const char = makeAgent({
      originId: 'origin__livro_base__magnata',
      resistances: 'Balístico 2, Fogo 5',
      inventory: [
        {
          id: 'inv_prot_lepida',
          name: 'Proteção Leve',
          category: 'III',
          spaces: 2,
          equipped: true,
          itemType: 'protecao',
          modifications: ['curse__prot_lepida'],
        },
        {
          id: 'inv_anel',
          name: 'Anel Amaldiçoado',
          category: 'IV',
          spaces: 1,
          equipped: true,
          itemType: 'utensilio',
          targetSkill: 'Luta',
          skillBonus: 2,
          modifications: [
            'curse_acc_vitalidade', // +15 PV
            'curse_acc_esforco_adicional', // +5 PE / PD
            'curse_acc_disposicao', // +1 VIG -> +4 PV (NEX 20% = 4 passos)
            'curse_acc_carisma', // +1 PRE -> +1 DT
            'curse_acc_potencia', // +1 DT
            'curse_acc_escudo_mental', // Mental 10
          ],
          customModifications: [
            {
              id: 'cm_san_1',
              name: 'Aura Serena',
              effect: '+4 de SAN máxima',
              categoryIncrease: 1,
            },
          ],
        },
      ],
    });

    const live = resolveCharacterEffectiveStats(char);
    const pdf = resolveSheetPrintSkillsAndStats(char);

    assert.deepStrictEqual(live.effectiveAttributes, pdf.effectiveAttributes);
    assert.strictEqual(live.effectivePvMax, pdf.effectivePvMax);
    assert.strictEqual(live.effectivePeMax, pdf.effectivePeMax);
    assert.strictEqual(live.effectiveSanMax, pdf.effectiveSanMax);
    assert.strictEqual(live.effectivePdMax, pdf.effectivePdMax);
    assert.strictEqual(live.effectiveDtRitual, pdf.effectiveDtRitual);
    assert.strictEqual(live.effectiveDisplacement, pdf.effectiveDisplacement);
    assert.strictEqual(live.effectiveResistancesText, pdf.effectiveResistancesText);
    assert.strictEqual(live.effectiveCreditLimit, pdf.effectiveCreditLimit);
    assert.strictEqual(live.totalDef, pdf.totalDef);
    assert.strictEqual(live.maxLoad, pdf.maxLoad);

    assert.strictEqual(live.vigPvAttrDelta, 4);
    assert.strictEqual(live.itemPvBonusTotal, 19); // +15 Vitalidade + 4 Disposição
    assert.strictEqual(live.effectivePvMax, 59);
    assert.strictEqual(live.effectivePeMax, 21);
    assert.strictEqual(live.effectiveSanMax, 25);
    assert.strictEqual(live.effectiveDtRitual, 18); // 10 + 4 + 3 (PRE) + 1 (Potência)
    assert.strictEqual(live.effectiveDisplacement, '12m (8□)'); // +3m Lépida
    assert.strictEqual(live.effectiveCreditLimit, 'Médio'); // Recruta Baixo + Magnata
    assert.ok(live.effectiveResistancesText.includes('Balístico 2'));
    assert.ok(live.effectiveResistancesText.includes('Fogo 5'));
    assert.ok(live.effectiveResistancesText.includes('Mental 10'));
  });

  it('Skate Caótico soma +3m apenas quando treinado em Acrobacia, Atletismo ou Pilotagem e respeita Sobrecarga (-3m)', () => {
    const skateItem = {
      id: 'inv_skate',
      name: 'Skate Caótico',
      sourceEntityId: 'item__arquivos_secretos_05__skate_caotico',
      category: 'I' as const,
      spaces: 1,
      equipped: true,
    };

    const untrained = makeAgent({
      skills: { Acrobacia: { degree: 0, bonus: 0 }, Atletismo: { degree: 0, bonus: 0 } },
      inventory: [skateItem],
    });
    assert.strictEqual(resolveCharacterEffectiveStats(untrained).effectiveDisplacement, '9m');

    const trained = makeAgent({
      skills: { Acrobacia: { degree: 5, bonus: 0 } },
      inventory: [skateItem],
    });
    assert.strictEqual(resolveCharacterEffectiveStats(trained).effectiveDisplacement, '12m (8□)');

    const overloaded = makeAgent({
      attributes: { AGI: 2, FOR: 1, INT: 1, PRE: 1, VIG: 1 }, // maxLoad = 5
      skills: { Acrobacia: { degree: 0, bonus: 0 }, Atletismo: { degree: 0, bonus: 0 } },
      inventory: [
        { id: 'heavy_bag', name: 'Caixa Pesada', category: '0', spaces: 7, equipped: true },
      ],
    });
    const overStats = resolveCharacterEffectiveStats(overloaded);
    assert.strictEqual(overStats.isOverloaded, true);
    assert.strictEqual(overStats.effectiveDisplacement, '6m (4□)');
  });

  it('mescla resistências sem duplicar proteções já salvas e resolve Magnata em todas as patentes', () => {
    const char = makeAgent({
      resistances: 'Balístico 2, Corte 2, Impacto 2, Perfuração 2',
      inventory: [
        {
          id: 'inv_prot_pesada',
          name: 'Proteção Pesada',
          category: 'II',
          spaces: 5,
          equipped: true,
          itemType: 'protecao',
        },
        {
          id: 'inv_jaqueta',
          name: 'Jaqueta de Veríssimo',
          sourceEntityId: 'item__livro_base__jaqueta_de_verissimo',
          category: 'IV',
          spaces: 1,
          equipped: true,
        },
      ],
    });
    const stats = resolveCharacterEffectiveStats(char);
    const matches = stats.effectiveResistancesText.match(/Balístico 2/g) || [];
    assert.strictEqual(matches.length, 1);
    assert.ok(stats.effectiveResistancesText.includes('Paranormal 15'));

    assert.strictEqual(resolveEffectiveCreditLimit('Recruta', undefined, true), 'Médio');
    assert.strictEqual(resolveEffectiveCreditLimit('Operador', undefined, true), 'Alto');
    assert.strictEqual(resolveEffectiveCreditLimit('Oficial de Operações', undefined, true), 'Ilimitado');
    assert.strictEqual(resolveEffectiveCreditLimit('Agente de Elite', undefined, true), 'Ilimitado');
  });

  it('resolveAttackTestMeta inclui passivos, itens e atributo efetivo no cálculo e rótulo dinâmico', () => {
    const char = makeAgent({
      attributes: { AGI: 2, FOR: 3, INT: 3, PRE: 1, VIG: 1 },
      skills: {
        Luta: { degree: 5, bonus: 0 },
        Ocultismo: { degree: 5, bonus: 0 },
      },
      abilities: [
        {
          id: 'ab_escarif',
          name: 'Ser Escarificado',
          cost: 'Passiva',
          originPage: 'AS#07',
          description: '+2 em Ocultismo.',
          type: 'poder',
        },
      ],
      inventory: [
        {
          id: 'inv_sagacidade',
          name: 'Grimório da Sagacidade',
          category: 'II',
          spaces: 1,
          equipped: true,
          itemType: 'utensilio',
          targetSkill: 'Ocultismo',
          skillBonus: 2,
          modifications: ['curse_acc_sagacidade', 'curse_acc_pujanca'],
        },
      ],
      attacks: [
        {
          id: 'atk_espada',
          name: 'Espada',
          skillName: 'Luta',
          attackBonus: 1,
          test: 'Luta',
          damage: '1d8',
          critical: '19/x2',
          range: 'Corpo a corpo',
          special: '',
        },
        {
          id: 'atk_lamina',
          name: 'Lâmina Maldita',
          skillName: 'Ocultismo',
          attackBonus: 1,
          test: 'Ocultismo',
          damage: '1d8',
          critical: '19/x2',
          range: 'Corpo a corpo',
          special: '',
        },
      ],
    });

    const stats = resolveCharacterEffectiveStats(char);
    const metaLuta = resolveAttackTestMeta(char, char.attacks![0], stats);
    assert.strictEqual(metaLuta.attrKey, 'FOR');
    assert.strictEqual(metaLuta.attrVal, 4); // 3 base + 1 Pujança
    assert.strictEqual(metaLuta.totalBonus, 6); // 5 (treino) + 1 (arma)
    assert.strictEqual(metaLuta.displayLabel, 'Luta (4d20+6)');

    const metaOcultismo = resolveAttackTestMeta(char, char.attacks![1], stats);
    assert.strictEqual(metaOcultismo.attrKey, 'INT');
    assert.strictEqual(metaOcultismo.attrVal, 4); // 3 base + 1 Sagacidade
    assert.strictEqual(metaOcultismo.totalBonus, 10); // 5 (treino) + 2 (Ser Escarificado) + 2 (item) + 1 (arma)
    assert.strictEqual(metaOcultismo.displayLabel, 'Ocultismo (4d20+10)');
  });

  it('detectAgentDamageModifiers e resolveAgentRitualDamage aplicam bônus de atributo de itens e Potência', () => {
    const char = makeAgent({
      nex: 20,
      peRound: 4,
      attributes: { AGI: 2, FOR: 2, INT: 2, PRE: 2, VIG: 2 },
      abilities: [
        {
          id: 'ab_rit_pot',
          name: 'Ritual Potente',
          cost: 'Passiva',
          originPage: 'LB',
          description: 'Soma seu Intelecto ao dano de rituais.',
          type: 'poder',
        },
      ],
      inventory: [
        {
          id: 'inv_acc',
          name: 'Anel Amaldiçoado',
          category: 'IV',
          spaces: 1,
          equipped: true,
          itemType: 'utensilio',
          modifications: [
            'curse_acc_pujanca', // +1 FOR
            'curse_acc_sagacidade', // +1 INT
            'curse_acc_carisma', // +1 PRE
            'curse_acc_potencia', // +1 DT
          ],
        },
      ],
    });

    const profile = detectAgentDamageModifiers(char);
    assert.strictEqual(profile.forValue, 3);
    assert.strictEqual(profile.intValue, 3);
    assert.strictEqual(profile.preValue, 3);

    const atkRes = resolveAgentAttackDamage({
      attack: {
        id: 'atk_1',
        name: 'Katana',
        test: 'Luta',
        damage: '1d10',
        critical: '19/x2',
        range: 'Corpo a corpo',
        special: 'Corte',
      },
      character: char,
      profile,
    });
    assert.strictEqual(atkRes.normalFormula, '1d10+3');

    const ritRes = resolveAgentRitualDamage({
      ritual: {
        id: 'rit_1',
        name: 'Decadência',
        description: 'Causa 2d8+2 de dano de Morte.',
      },
      character: char,
      profile,
    });
    assert.strictEqual(ritRes.dtResistance, 18); // 10 + 4 + 3 (PRE c/ Carisma) + 1 (Potência)
    assert.ok(ritRes.rollFormula.includes('+5')); // +2 base + 3 INT (Sagacidade)
  });

  it('calculateInventoryMechanicsSummary detecta kits por nome/detalhes e Instrumental, e hasWeaponCompensador detecta modificação', () => {
    const summary = calculateInventoryMechanicsSummary([
      { id: 'k1', name: 'Kit de Medicina', category: '0', spaces: 1, equipped: true },
      { id: 'k2', name: 'Kit Hacker', category: '0', spaces: 1, equipped: true },
      { id: 'k3', name: 'Kit de Arrombamento', category: '0', spaces: 1, equipped: false }, // desequipado
      { id: 'k4', name: 'Kit Genérico', category: '0', spaces: 1, equipped: true }, // sem perícia nomeada
      {
        id: 'k5',
        name: 'Relógio Tático',
        category: 'I',
        spaces: 1,
        equipped: true,
        instrumentalSkill: 'Enganação',
      },
    ]);
    assert.ok(summary.ownedKits.includes('Medicina'));
    assert.ok(summary.ownedKits.includes('Tecnologia'));
    assert.ok(summary.ownedKits.includes('Enganação'));
    assert.ok(!summary.ownedKits.includes('Crime'));

    assert.strictEqual(
      hasWeaponCompensador(undefined, {
        modifications: ['item__livro_base__compensador'],
        specialRules: '',
      }),
      true
    );
    assert.strictEqual(
      hasWeaponCompensador(
        { name: 'Submetralhadora', special: 'Balístico • Compensador' },
        undefined
      ),
      true
    );
    assert.strictEqual(
      hasWeaponCompensador({ name: 'Submetralhadora', special: 'Balístico' }, undefined),
      false
    );
  });

  it('regressões pré-release: afinidade >= 50%, DT sem inflação de PE/turno, carga sem dupla contagem, RD empilhada, custos de círculo e DT de itens', () => {
    // 1. Sangue de Ferro abaixo de 50% NEX não ativa Afinidade mesmo citando "Afinidade:" no texto
    const preAffChar = makeAgent({
      nex: 45,
      affinity: 'Sangue',
      attributes: { AGI: 2, FOR: 2, INT: 2, PRE: 2, VIG: 2 },
      abilities: [
        {
          id: 'ab_sf',
          name: 'Sangue de Ferro',
          type: 'poder',
          originPage: 'Livro Base',
          cost: 'Passiva',
          description: '+2 PV por 5% NEX. Afinidade: +5 em Fortitude.',
        },
        {
          id: 'ab_em',
          name: 'Encarar a Morte',
          type: 'poder',
          originPage: 'Livro Base',
          cost: 'Passiva',
          description: '+1 limite de PE/turno (+3 com Afinidade).',
        },
      ],
      originId: 'origin__livro_base__universitario',
      peRound: 9,
    });
    const effPre = resolveCharacterEffectiveStats(preAffChar);
    assert.strictEqual(effPre.passiveBonuses.skillBonuses['Fortitude'] || 0, 0);
    // Universitário e Encarar a Morte NÃO devem inflar effectiveDtRitual (base 45% -> 9 PE/turno + 2 PRE = 21)
    assert.strictEqual(effPre.effectiveDtRitual, 21);

    // 2. Inventário Organizado + Sagacidade (+1 INT) não deve duplicar +1 INT no maxLoad
    const orgChar = makeAgent({
      nex: 20,
      attributes: { AGI: 1, FOR: 1, INT: 2, PRE: 1, VIG: 1 },
      abilities: [
        {
          id: 'ab_org',
          name: 'Inventário Organizado',
          type: 'poder',
          originPage: 'Livro Base',
          cost: 'Passiva',
          description: 'Soma seu Intelecto ao limite de espaços.',
        },
      ],
      inventory: [
        {
          id: 'inv_sag',
          name: 'Vestimenta Sagacidade',
          itemType: 'vestimenta',
          category: 'II',
          spaces: 1,
          equipped: true,
          modifications: ['curse_acc_sagacidade'],
          details: 'Sagacidade (+1 INT)',
        },
      ],
    });
    const effOrg = resolveCharacterEffectiveStats(orgChar);
    assert.strictEqual(effOrg.effectiveAttributes.INT, 3);
    assert.strictEqual(effOrg.maxLoad, 8); // 5 (FOR 1) + 3 (INT 3 efetivo) = 8

    // 3. Experimento + Exorcizado + Elmo do Colosso (sem +5 defesa leve, RD empilhada = 7)
    const expChar = makeAgent({
      nex: 25,
      originId: 'origin__sobrevivendo_ao_horror__experimento',
      attributes: { AGI: 2, FOR: 1, INT: 1, PRE: 1, VIG: 1 },
      abilities: [
        {
          id: 'ab_exo',
          name: 'O Que Restou (Exorcizado: Energia)',
          type: 'poder',
          originPage: 'Arquivos Secretos',
          cost: 'Passiva',
          description: 'RD 5 contra Energia.',
        },
      ],
      inventory: [
        {
          id: 'inv_elmo',
          name: 'Elmo do Colosso',
          sourceEntityId: 'item__arquivos_secretos_03__elmo_do_colosso',
          category: 'II',
          spaces: 1,
          equipped: true,
          details: 'Concede RD 5.',
        },
      ],
    });
    const effExp = resolveCharacterEffectiveStats(expChar);
    assert.strictEqual(effExp.totalDef, 12); // 10 + AGI 2 (Elmo não dá +5 de proteção leve)
    assert.match(effExp.effectiveResistancesText, /RD\s+7/i);
    assert.match(effExp.effectiveResistancesText, /Energia\s+5/i);

    // 4. Custos canônicos de círculo de ritual (1/2/3/4 -> 1/3/6/10 PE)
    assert.strictEqual(resolveAbilityDisplayCost({ category: 'ritual', circle: 1 }), '1 PE');
    assert.strictEqual(resolveAbilityDisplayCost({ category: 'ritual', circle: 2 }), '3 PE');
    assert.strictEqual(resolveAbilityDisplayCost({ category: 'ritual', circle: 3 }), '6 PE');
    assert.strictEqual(resolveAbilityDisplayCost({ category: 'ritual', circle: 4 }), '10 PE');

    // 5. DT de itens: Bateria Potente em Taser (+5 DT) e Fogo Amigo
    const taserChar = makeAgent({
      nex: 50,
      peRound: 10,
      attributes: { AGI: 2, FOR: 1, INT: 4, PRE: 2, VIG: 1 },
    });
    const taserDt = calculateItemSaveDt(taserChar, 'VIG', undefined, {
      id: 'inv_taser',
      name: 'Taser',
      category: 'I',
      spaces: 1,
      modifications: ['mod_acc_bateria_potente'],
      details: 'Bateria Potente',
    });
    assert.ok(taserDt);
    assert.strictEqual(taserDt.dt, 26); // 10 + 10 (50%) + 1 (VIG) + 5 (Bateria Potente)

    const techChar = makeAgent({
      nex: 50,
      peRound: 10,
      attributes: { AGI: 2, FOR: 1, INT: 4, PRE: 2, VIG: 1 },
      abilities: [
        {
          id: 'ab_fa',
          name: 'Fogo Amigo',
          type: 'poder',
          originPage: 'Arquivos Secretos',
          cost: 'Passiva',
          description: 'Soma INT na DT de explosivos.',
        },
      ],
    });
    const amigoDt = calculateItemSaveDt(techChar, 'AGI');
    assert.ok(amigoDt);
    assert.strictEqual(amigoDt.dt, 26); // 10 + 10 (50%) + 2 (AGI) + 4 (INT)
  });
});

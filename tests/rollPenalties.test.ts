import './setup';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CharacterSheet } from '../src/types/compendium';
import {
  applySelectedPenalties,
  detectApplicableRollPenalties,
  formatOrdemRollFormula,
} from '../src/utils/rollPenalties';
import { rollOrdemTest } from '../src/utils/dice';

function makeChar(overrides?: Partial<CharacterSheet>): CharacterSheet {
  return {
    id: 'char_pen_1',
    name: 'Agente Penalidade',
    player: 'Tester',
    classId: 'class__livro_base__especialista',
    originId: '',
    trackId: '',
    rank: 'Operador',
    affinity: 'Nenhum',
    nex: 20,
    attributes: { AGI: 3, FOR: 2, INT: 2, PRE: 2, VIG: 2 },
    pvCurrent: 30,
    pvMax: 30,
    peCurrent: 20,
    peMax: 20,
    sanCurrent: 25,
    sanMax: 25,
    defenseBonus: 0,
    skills: {},
    attacks: [],
    abilities: [],
    inventory: [],
    entityIds: [],
    notes: '',
    updatedAt: '2026-11-28T00:00:00.000Z',
    ...overrides,
  };
}

describe('rollPenalties.ts — Proteção Pesada, Sobrecarga e Kit de Perícia', () => {
  it('detecta penalidade de Proteção Pesada (-5) em Acrobacia, Crime e Furtividade, e ignora Capacete Tático / Escudo', () => {
    const heavyChar = makeChar({
      inventory: [
        {
          id: 'prot_pesada',
          name: 'Proteção Pesada',
          category: 'II',
          spaces: 5,
          equipped: true,
          itemType: 'protecao',
        },
      ],
    });

    const acro = detectApplicableRollPenalties({
      character: heavyChar,
      attributeKey: 'AGI',
      skillName: 'Acrobacia',
      currentLoad: 5,
      maxLoad: 10,
      ownedKits: [],
    });
    assert.strictEqual(acro.penalties.length, 1);
    assert.strictEqual(acro.penalties[0].id, 'heavy_armor');
    assert.strictEqual(acro.penalties[0].bonusDelta, -5);
    assert.strictEqual(acro.penalties[0].defaultChecked, true);

    const atletismo = detectApplicableRollPenalties({
      character: heavyChar,
      attributeKey: 'FOR',
      skillName: 'Atletismo',
      currentLoad: 5,
      maxLoad: 10,
      ownedKits: [],
    });
    assert.strictEqual(atletismo.penalties.length, 0);

    const capaceteChar = makeChar({
      inventory: [
        {
          id: 'prot_cap',
          name: 'Capacete Tático',
          category: 'II',
          spaces: 1,
          equipped: true,
          itemType: 'protecao',
        },
        {
          id: 'prot_escudo',
          name: 'Escudo',
          category: '0',
          spaces: 2,
          equipped: true,
          itemType: 'escudo',
        },
      ],
    });
    const furtCapacete = detectApplicableRollPenalties({
      character: capaceteChar,
      attributeKey: 'AGI',
      skillName: 'Furtividade',
      currentLoad: 3,
      maxLoad: 10,
      ownedKits: [],
    });
    assert.strictEqual(furtCapacete.penalties.length, 0);
  });

  it('respeita isenção da maldição Sombria em Furtividade sem isentar Acrobacia ou Crime', () => {
    const sombriaChar = makeChar({
      inventory: [
        {
          id: 'prot_sombria',
          name: 'Proteção Pesada',
          category: 'IV',
          spaces: 5,
          equipped: true,
          itemType: 'protecao',
          modifications: ['curse__prot_sombria'],
        },
      ],
    });

    const furt = detectApplicableRollPenalties({
      character: sombriaChar,
      attributeKey: 'AGI',
      skillName: 'Furtividade',
      currentLoad: 5,
      maxLoad: 10,
      ownedKits: [],
    });
    assert.strictEqual(furt.penalties.length, 0);
    assert.ok(furt.exemptions.some((e) => e.includes('Sombria')));

    const acro = detectApplicableRollPenalties({
      character: sombriaChar,
      attributeKey: 'AGI',
      skillName: 'Acrobacia',
      currentLoad: 5,
      maxLoad: 10,
      ownedKits: [],
    });
    assert.strictEqual(acro.penalties.length, 1);
    assert.strictEqual(acro.penalties[0].id, 'heavy_armor');
  });

  it('detecta Sobrecarga (-2d20) apenas em testes de FOR e AGI (inclusive rolagem direta de atributo)', () => {
    const char = makeChar();

    const agiSkill = detectApplicableRollPenalties({
      character: char,
      attributeKey: 'AGI',
      skillName: 'Pontaria',
      currentLoad: 12,
      maxLoad: 10,
      ownedKits: [],
    });
    assert.strictEqual(agiSkill.penalties.length, 1);
    assert.strictEqual(agiSkill.penalties[0].id, 'overload');
    assert.strictEqual(agiSkill.penalties[0].diceDelta, -2);

    const directFor = detectApplicableRollPenalties({
      character: char,
      attributeKey: 'FOR',
      currentLoad: 12,
      maxLoad: 10,
      ownedKits: [],
    });
    assert.strictEqual(directFor.penalties.length, 1);
    assert.strictEqual(directFor.penalties[0].id, 'overload');

    const intSkill = detectApplicableRollPenalties({
      character: char,
      attributeKey: 'INT',
      skillName: 'Investigação',
      currentLoad: 12,
      maxLoad: 10,
      ownedKits: [],
    });
    assert.strictEqual(intSkill.penalties.length, 0);
  });

  it('detecta falta de Kit de Perícia (-5) em Crime, Enganação, Medicina e Tecnologia, e isenta quando possui kit ou Instrumental', () => {
    const char = makeChar();

    for (const [skillName, attr] of [
      ['Crime', 'AGI'],
      ['Enganação', 'PRE'],
      ['Medicina', 'INT'],
      ['Tecnologia', 'INT'],
    ] as const) {
      const missing = detectApplicableRollPenalties({
        character: char,
        attributeKey: attr,
        skillName,
        currentLoad: 2,
        maxLoad: 10,
        ownedKits: [],
      });
      assert.strictEqual(missing.penalties.length, 1, `${skillName} deve exigir kit`);
      assert.strictEqual(missing.penalties[0].id, 'missing_kit');
      assert.strictEqual(missing.penalties[0].bonusDelta, -5);

      const covered = detectApplicableRollPenalties({
        character: char,
        attributeKey: attr,
        skillName,
        currentLoad: 2,
        maxLoad: 10,
        ownedKits: [skillName],
      });
      assert.strictEqual(covered.penalties.length, 0);
      assert.ok(covered.exemptions.some((e) => e.includes(skillName)));
    }
  });

  it('acumula múltiplas penalidades em Crime e applySelectedPenalties calcula pool e tags corretamente', () => {
    const heavyChar = makeChar({
      inventory: [
        {
          id: 'prot_pesada',
          name: 'Proteção Pesada',
          category: 'II',
          spaces: 5,
          equipped: true,
          itemType: 'protecao',
        },
      ],
    });

    const detected = detectApplicableRollPenalties({
      character: heavyChar,
      attributeKey: 'AGI',
      skillName: 'Crime',
      currentLoad: 12,
      maxLoad: 10,
      ownedKits: [],
    });
    assert.strictEqual(detected.penalties.length, 3); // heavy_armor, overload, missing_kit

    // Base: 1 AGI, +10 bônus; com -2d20 sobrecarga -> -1 -> 3d20 (pior), e -5 -5 -> 0 bônus
    const appliedAll = applySelectedPenalties(1, 10, detected.penalties);
    assert.strictEqual(appliedAll.finalDice, -1);
    assert.strictEqual(appliedAll.finalBonus, 0);
    assert.strictEqual(appliedAll.formulaPreview, '3d20 (pior)');
    assert.deepStrictEqual(appliedAll.appliedPenaltyTags, [
      'Proteção Pesada: -5',
      'Sobrecarga: -2d20',
      'Sem Kit: -5',
    ]);

    assert.strictEqual(formatOrdemRollFormula(2, 5), '2d20 (melhor)+5');
    assert.strictEqual(formatOrdemRollFormula(0, -3), '2d20 (pior)-3');

    const rollRes = rollOrdemTest(
      appliedAll.finalDice,
      appliedAll.finalBonus,
      'Crime',
      20,
      undefined,
      appliedAll.appliedPenaltyTags
    );
    assert.deepStrictEqual(rollRes.appliedPenalties, appliedAll.appliedPenaltyTags);
    assert.strictEqual(rollRes.diceResults.length, 3);
  });
});

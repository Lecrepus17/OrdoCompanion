import './setup';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CharacterSheet } from '../src/types/compendium';
import {
  applyConditionDisplacement,
  evaluateMassiveDamage,
  expandActiveConditions,
  getCalmDownDt,
  getConditionRollPenalties,
  getStabilizeDt,
  summarizeActiveConditions,
  toggleOrEscalateCondition,
} from '../src/utils/conditionsEffects';
import { resolveCharacterEffectiveStats } from '../src/utils/characterEffectiveStats';
import { detectApplicableRollPenalties } from '../src/utils/rollPenalties';
import { snapshotFromSheet } from '../src/types/virtualTable';

function makeAgent(overrides?: Partial<CharacterSheet>): CharacterSheet {
  return {
    id: 'char_cond_1',
    name: 'Agente Tático',
    player: 'Tester',
    classId: 'class__livro_base__combatente',
    originId: '',
    trackId: '',
    rank: 'Operador',
    affinity: 'Nenhum',
    nex: 20,
    attributes: { AGI: 3, FOR: 2, INT: 2, PRE: 2, VIG: 2 },
    pvCurrent: 40,
    pvMax: 40,
    peCurrent: 16,
    peMax: 16,
    sanCurrent: 20,
    sanMax: 20,
    defenseBonus: 0,
    displacement: '9m',
    skills: {
      Luta: { degree: 5, bonus: 0 },
      Reflexos: { degree: 5, bonus: 0 },
      Percepção: { degree: 5, bonus: 0 },
      Iniciativa: { degree: 5, bonus: 0 },
    },
    attacks: [],
    abilities: [],
    inventory: [],
    entityIds: [],
    notes: '',
    updatedAt: '2026-12-06T00:00:00.000Z',
    ...overrides,
  };
}

describe('conditionsEffects.ts — Condições, Dano Massivo, Stats, Rolagens & VTT', () => {
  it('expande implicações transitivas e aplica não-acumulação de Defesa e RD', () => {
    const expExausto = expandActiveConditions(['exausto']);
    assert.ok(expExausto.includes('debilitado'));
    assert.ok(expExausto.includes('lento'));
    assert.ok(expExausto.includes('vulneravel'));

    const expPetrificado = expandActiveConditions(['petrificado']);
    assert.ok(expPetrificado.includes('inconsciente'));
    assert.ok(expPetrificado.includes('indefeso'));

    // Indefeso (-10) sobrepõe Desprevenido (-5); Vulnerável (-2) soma apenas 1x
    const sum = summarizeActiveConditions(['desprevenido', 'paralisado', 'vulneravel', 'enredado']);
    assert.strictEqual(sum.defenseDelta, -12); // -10 (indefeso) - 2 (vulneravel 1x)
    assert.strictEqual(sum.displacementMode, 'zero'); // paralisado -> imovel -> zero

    const sumPet = summarizeActiveConditions(['petrificado', 'alquebrado']);
    assert.strictEqual(sumPet.rdBonus, 10);
    assert.strictEqual(sumPet.peCostDelta, 1);
    assert.strictEqual(sumPet.autoFailReflexos, true);
  });

  it('calcula deslocamento sob Lento, Caído e Imóvel arredondando múltiplos de 1,5m', () => {
    assert.strictEqual(applyConditionDisplacement(9, 'half'), 4.5);
    assert.strictEqual(applyConditionDisplacement(7.5, 'half'), 3);
    assert.strictEqual(applyConditionDisplacement(12, 'half'), 6);
    assert.strictEqual(applyConditionDisplacement(9, '1.5m'), 1.5);
    assert.strictEqual(applyConditionDisplacement(9, 'zero'), 0);
  });

  it('integra Defesa, Deslocamento e RD no resolveCharacterEffectiveStats sem quebrar fichas sem condições', () => {
    const cleanAgent = makeAgent();
    const cleanStats = resolveCharacterEffectiveStats(cleanAgent);
    assert.strictEqual(cleanStats.totalDef, 13); // 10 + AGI 3
    assert.strictEqual(cleanStats.conditionDefensePenalty, 0);
    assert.strictEqual(cleanStats.effectiveDisplacement, '9m');

    const debuffAgent = makeAgent({
      activeConditions: ['desprevenido', 'lento', 'petrificado'],
    });
    const debuffStats = resolveCharacterEffectiveStats(debuffAgent);
    // Petrificado -> Inconsciente -> Indefeso (-10 Defesa, sobrepõe Desprevenido) + RD 10 + Imóvel (0m)
    assert.strictEqual(debuffStats.totalDef, 3);
    assert.strictEqual(debuffStats.effectiveDisplacement, '0m (0□)');
    assert.ok(debuffStats.effectiveResistancesText.includes('RD 10'));
  });

  it('detecta penalidades de rolagem sem acumular dentro da mesma família', () => {
    // Abalado + Apavorado: apenas Apavorado (-2d20) é aplicado em perícia
    const medoBoth = getConditionRollPenalties(['abalado', 'apavorado'], {
      attributeKey: 'PRE',
      skillName: 'Diplomacia',
    });
    assert.strictEqual(medoBoth.length, 1);
    assert.strictEqual(medoBoth[0].conditionId, 'apavorado');
    assert.strictEqual(medoBoth[0].diceDelta, -2);

    // Caído em ataque corpo a corpo (-2d20) vs ataque à distância (0)
    const caidoMelee = detectApplicableRollPenalties({
      character: makeAgent({ activeConditions: ['caido'] }),
      attributeKey: 'FOR',
      skillName: 'Luta',
      currentLoad: 2,
      maxLoad: 10,
      ownedKits: [],
      isAttackRoll: true,
      isMeleeAttack: true,
    });
    assert.ok(caidoMelee.penalties.some((p) => p.id === 'condition_caido' && p.diceDelta === -2));

    const caidoRanged = detectApplicableRollPenalties({
      character: makeAgent({ activeConditions: ['caido'] }),
      attributeKey: 'AGI',
      skillName: 'Pontaria',
      currentLoad: 2,
      maxLoad: 10,
      ownedKits: [],
      isAttackRoll: true,
      isMeleeAttack: false,
    });
    assert.strictEqual(caidoRanged.penalties.some((p) => p.id === 'condition_caido'), false);

    // Desprevenido em Reflexos (-1d20) e Surdo em Iniciativa (-2d20)
    const despRefl = getConditionRollPenalties(['desprevenido'], {
      attributeKey: 'AGI',
      skillName: 'Reflexos',
    });
    assert.strictEqual(despRefl[0].diceDelta, -1);

    const surdoInit = getConditionRollPenalties(['surdo'], {
      attributeKey: 'AGI',
      skillName: 'Iniciativa',
    });
    assert.strictEqual(surdoInit[0].diceDelta, -2);
  });

  it('escalona condições (Abalado->Apavorado, Fraco->Debilitado) e calcula Dano Massivo e DTs progressivas', () => {
    const escalated = toggleOrEscalateCondition(['abalado'], 'abalado', 'escalate');
    assert.deepStrictEqual(escalated, ['apavorado']);

    // Dano Massivo: 40 PV máx, sofre 25 de dano -> sobra 15 PV (> 0) -> DT = 15 + 2*2 = 19
    const massive = evaluateMassiveDamage(25, 40, 15);
    assert.strictEqual(massive.triggered, true);
    assert.strictEqual(massive.threshold, 20);
    assert.strictEqual(massive.dt, 19);

    // Se dano reduziu a 0 PV, não dispara alerta de Dano Massivo
    const knockedOut = evaluateMassiveDamage(40, 40, 0);
    assert.strictEqual(knockedOut.triggered, false);

    assert.strictEqual(getStabilizeDt(0), 20);
    assert.strictEqual(getStabilizeDt(2), 30);
    assert.strictEqual(getCalmDownDt(1), 25);
  });

  it('espelha condições ativas, Defesa reduzida e Deslocamento no snapshotFromSheet do VTT', () => {
    const sheet = makeAgent({
      defenseBonus: 5, // 10 + AGI 3 + 5 = 18 base
      activeConditions: ['desprevenido', 'lento'],
    });
    const snap = snapshotFromSheet(sheet);
    assert.ok(snap.conditions.includes('Desprevenido'));
    assert.ok(snap.conditions.includes('Lento'));
    assert.strictEqual(snap.defense, 13); // 18 - 5
    assert.strictEqual(snap.displacement, '4,5m');
  });
});

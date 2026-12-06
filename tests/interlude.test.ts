import './setup';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CharacterSheet } from '../src/types/compendium';
import {
  calculateInterludeOutcome,
  detectInterludeModifiers,
  getInterludeRecoveryBase,
} from '../src/utils/interlude';

function makeAgent(overrides?: Partial<CharacterSheet>): CharacterSheet {
  return {
    id: 'char_interlude_1',
    name: 'Agente Interlúdio',
    player: 'Tester',
    classId: 'class__livro_base__especialista',
    originId: '',
    trackId: '',
    rank: 'Operador',
    affinity: 'Nenhum',
    nex: 35,
    attributes: { AGI: 2, FOR: 1, INT: 3, PRE: 2, VIG: 2 },
    pvCurrent: 20,
    pvMax: 50,
    peCurrent: 5,
    peMax: 30,
    sanCurrent: 10,
    sanMax: 35,
    defenseBonus: 0,
    skills: {},
    attacks: [],
    abilities: [],
    inventory: [],
    entityIds: [],
    notes: '',
    updatedAt: '2026-12-06T00:00:00.000Z',
    ...overrides,
  };
}

describe('interlude.ts — Regras Canônicas de Cena de Interlúdio (LB p. 102–103 + SH)', () => {
  it('calcula recuperação de Dormir e Relaxar nos 4 níveis de conforto para NEX 35% (base 7)', () => {
    const agent = makeAgent({ nex: 35 });

    const baseInfo = getInterludeRecoveryBase(agent);
    assert.strictEqual(baseInfo.base, 7);
    assert.strictEqual(baseInfo.isSurvivor, false);

    // Precário (0.5x -> floor(3.5) = 3)
    const prec = calculateInterludeOutcome(agent, {
      actions: ['dormir', 'relaxar'],
      comfort: 'precario',
      relaxParticipants: 1,
    });
    assert.strictEqual(prec.pvGain, 3);
    assert.strictEqual(prec.peGain, 3);
    assert.strictEqual(prec.sanGain, 4); // 3 + 1 participante

    // Normal (1x -> 7)
    const norm = calculateInterludeOutcome(agent, {
      actions: ['dormir', 'relaxar'],
      comfort: 'normal',
      relaxParticipants: 3,
    });
    assert.strictEqual(norm.pvGain, 7);
    assert.strictEqual(norm.peGain, 7);
    assert.strictEqual(norm.sanGain, 10); // 7 + 3 participantes
    assert.strictEqual(norm.nextPv, 27);
    assert.strictEqual(norm.nextPe, 12);
    assert.strictEqual(norm.nextSan, 20);

    // Confortável (2x -> 14)
    const conf = calculateInterludeOutcome(agent, {
      actions: ['dormir'],
      comfort: 'confortavel',
    });
    assert.strictEqual(conf.pvGain, 14);
    assert.strictEqual(conf.peGain, 14);

    // Luxuoso (3x -> 21)
    const lux = calculateInterludeOutcome(agent, {
      actions: ['dormir'],
      comfort: 'luxuoso',
    });
    assert.strictEqual(lux.pvGain, 21);
    assert.strictEqual(lux.peGain, 21);
  });

  it('usa base 1 para Sobrevivente em qualquer estágio (1 a 5) e NEX 99% = 20', () => {
    const survivor = makeAgent({
      classId: 'class__sobrevivendo_ao_horror__sobrevivente',
      nex: 0,
      survivorStage: 4,
      pvCurrent: 5,
      pvMax: 16,
      peCurrent: 1,
      peMax: 6,
    });
    const baseSurv = getInterludeRecoveryBase(survivor);
    assert.strictEqual(baseSurv.isSurvivor, true);
    assert.strictEqual(baseSurv.base, 1);

    const resSurv = calculateInterludeOutcome(survivor, {
      actions: ['dormir'],
      comfort: 'confortavel',
    });
    assert.strictEqual(resSurv.pvGain, 2);
    assert.strictEqual(resSurv.peGain, 2);

    const nex99 = makeAgent({ nex: 99, pvCurrent: 10, pvMax: 100 });
    assert.strictEqual(getInterludeRecoveryBase(nex99).base, 20);
  });

  it('respeita o Modo PD (SH p. 105): Dormir recupera apenas PV, Relaxar recupera PD e Prato Favorito dá +2 PD Temp', () => {
    const pdAgent = makeAgent({
      useDeterminationPoints: true,
      nex: 25, // base = 5
      pvCurrent: 15,
      pvMax: 40,
      pdCurrent: 4,
      pdMax: 30,
      pdTemp: 1,
      peCurrent: 10,
      sanCurrent: 10,
    });

    const sleepOnly = calculateInterludeOutcome(pdAgent, {
      actions: ['dormir', 'alimentar'],
      comfort: 'normal',
      meals: ['favorito'],
    });
    assert.strictEqual(sleepOnly.pvGain, 5);
    assert.strictEqual(sleepOnly.peGain, 0);
    assert.strictEqual(sleepOnly.pdGain, 0);
    assert.strictEqual(sleepOnly.pdTempGain, 2);
    assert.strictEqual(sleepOnly.nextPdTemp, 3);

    const relaxEnergetic = calculateInterludeOutcome(pdAgent, {
      actions: ['relaxar', 'alimentar'],
      comfort: 'normal',
      meals: ['energetico'],
      relaxParticipants: 2,
    });
    // Prato Energético aumenta multiplicador de PD ao Relaxar (1x -> 2x = 10) + 2 participantes = 12
    assert.strictEqual(relaxEnergetic.pdGain, 12);
    assert.strictEqual(relaxEnergetic.nextPd, 16);
  });

  it('detecta e aplica Chef (2 pratos acumuláveis), Explorador/Mateiro (Precário->Normal), Notebook e Dedo Decepado', () => {
    const chefExplorer = makeAgent({
      nex: 20, // base = 4
      originId: 'origin__livro_base__chef',
      abilities: [
        {
          id: 'ab_exp',
          name: 'Manual do Sobrevivente',
          cost: 'Passiva',
          originPage: 'SH p. 10',
          description: '',
          type: 'habilidade',
        },
      ],
      inventory: [
        {
          id: 'inv_nb',
          name: 'Notebook',
          category: '0',
          spaces: 1,
          equipped: true,
        },
        {
          id: 'inv_quadro',
          name: 'Quadro de Investigação',
          category: 'I',
          spaces: 2,
          equipped: true,
        },
      ],
    });

    const mods = detectInterludeModifiers(chefExplorer);
    assert.strictEqual(mods.hasChef, true);
    assert.strictEqual(mods.upgradesPrecariousToNormal, true);
    assert.strictEqual(mods.hasNotebookOrBoardComputer, true);
    assert.strictEqual(mods.hasQuadroInvestigacao, true);

    // Chef escolhe Nutritivo 2x (acumula para 3x em Precário elevado a Normal -> 4 * 3 = 12 PV)
    const chefRes = calculateInterludeOutcome(chefExplorer, {
      actions: ['dormir', 'alimentar'],
      comfort: 'precario',
      meals: ['nutritivo', 'nutritivo'],
    });
    assert.strictEqual(chefRes.effectiveComfort, 'normal');
    assert.strictEqual(chefRes.pvGain, 12);
    assert.strictEqual(chefRes.peGain, 4);

    // Dedo Decepado assombrado (tirou 1 no 1d4) bloqueia cura ao Dormir/Relaxar
    const cursedAgent = makeAgent({
      inventory: [
        {
          id: 'inv_dedo',
          name: 'Dedo Decepado',
          category: 'II',
          spaces: 1,
          equipped: true,
        },
      ],
    });
    const hauntedRes = calculateInterludeOutcome(cursedAgent, {
      actions: ['dormir', 'relaxar'],
      comfort: 'luxuoso',
      dedoDecepadoHaunted: true,
    });
    assert.strictEqual(hauntedRes.pvGain, 0);
    assert.strictEqual(hauntedRes.peGain, 0);
    assert.strictEqual(hauntedRes.sanGain, 0);
    assert.ok(hauntedRes.warnings.some((w) => w.includes('Dedo Decepado')));
  });

  it('aplica Turno Invertido, Treinamento Militarizado (+1d8 grátis), caps de Exercitar/Ler e limpeza de cena', () => {
    const specialAgent = makeAgent({
      nex: 20, // base = 4
      attributes: { AGI: 2, FOR: 2, INT: 2, PRE: 2, VIG: 1 },
      originId: 'origin__arquivos_secretos_05__funcionario_de_beira_de_estrada',
      activeConditions: ['abalado', 'caido', 'doente'],
      dyingTurns: 2,
      insaneTurns: 1,
      sceneAmmoByAttackId: {
        atk_pistola: { packsRemaining: 1, sceneLoaded: true, shotsUsed: 3 },
      },
      abilities: [
        {
          id: 'ab_tm',
          name: 'Treinamento Militarizado',
          cost: 'Passiva',
          originPage: 'AS#04 p. 65',
          description: '',
          type: 'poder',
        },
      ],
    });

    const outcome = calculateInterludeOutcome(specialAgent, {
      actions: ['ler', 'revisar_caso'],
      comfort: 'normal',
      useTurnoInvertidoFreeSleep: true,
      useTreinamentoFreeExercise: true,
      clearTransientConditions: true,
      resetSceneTrackers: true,
    });

    assert.strictEqual(outcome.actionsUsed, 2);
    assert.strictEqual(outcome.isOverActionLimit, false);
    assert.strictEqual(outcome.hasSleepAction, true);
    assert.strictEqual(outcome.pvGain, 4);
    assert.strictEqual(outcome.exerciseDie, '+1d8');
    assert.strictEqual(outcome.exerciseBonusGain, 1); // cap VIG = 1
    assert.strictEqual(outcome.readBonusGain, 1);
    assert.deepStrictEqual(outcome.patch.activeConditions, ['doente']);
    assert.strictEqual(outcome.patch.dyingTurns, 0);
    assert.strictEqual(outcome.patch.insaneTurns, 0);
    assert.strictEqual(outcome.patch.sceneAmmoByAttackId?.atk_pistola.sceneLoaded, false);
    assert.strictEqual(outcome.patch.sceneAmmoByAttackId?.atk_pistola.packsRemaining, 1);
  });
});

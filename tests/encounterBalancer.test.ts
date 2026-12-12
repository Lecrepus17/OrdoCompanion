import './setup';
import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildEncounterAgentsFromLinks,
  buildEncounterMonstersFromCampaign,
  calculateEncounterBalance,
} from '../src/utils/encounterBalancer';
import { MASTER_SCREEN_SECTIONS } from '../src/components/MasterScreenModal';
import { CampaignAgentLink, CampaignMonster } from '../src/types/compendium';

describe('SOL-MEL-005 — Balanceador de Encontros & Escudo do Mestre', () => {
  test('classifica encontro incompleto quando faltam agentes ou ameaças', () => {
    const noAgents = calculateEncounterBalance({
      agents: [],
      monsters: [{ id: 'm1', name: 'Zumbi de Sangue', vd: 20 }],
    });
    assert.equal(noAgents.difficulty, 'incomplete');
    assert.equal(noAgents.totalPartyNex, 0);

    const noMonsters = calculateEncounterBalance({
      agents: [{ id: 'a1', name: 'Arthur', nex: 20, classId: 'Combatente' }],
      monsters: [],
    });
    assert.equal(noMonsters.difficulty, 'incomplete');
    assert.equal(noMonsters.totalPartyNex, 20);
  });

  test('classifica todas as faixas canônicas de dificuldade (trivial, moderado, equilibrado, difícil, mortal)', () => {
    const party = [
      { id: 'a1', name: 'Agente 1', nex: 25, classId: 'Combatente' },
      { id: 'a2', name: 'Agente 2', nex: 25, classId: 'Especialista' },
      { id: 'a3', name: 'Agente 3', nex: 25, classId: 'Ocultista' },
      { id: 'a4', name: 'Agente 4', nex: 25, classId: 'Combatente' },
    ]; // Soma NEX = 100

    const trivial = calculateEncounterBalance({
      agents: party,
      monsters: [{ id: 'm1', name: 'Ameaça Fraca', vd: 40 }],
    });
    assert.equal(trivial.difficulty, 'trivial');
    assert.equal(trivial.ratio, 0.4);

    const moderado = calculateEncounterBalance({
      agents: party,
      monsters: [{ id: 'm1', name: 'Ameaça Média', vd: 70 }],
    });
    assert.equal(moderado.difficulty, 'moderado');

    const equilibrado = calculateEncounterBalance({
      agents: party,
      monsters: [{ id: 'm1', name: 'Ameaça Padrão', vd: 100 }],
    });
    assert.equal(equilibrado.difficulty, 'equilibrado');
    assert.equal(equilibrado.recommendedVd.balanced, 100);

    const dificil = calculateEncounterBalance({
      agents: party,
      monsters: [{ id: 'm1', name: 'Ameaça Forte', vd: 130 }],
    });
    assert.equal(dificil.difficulty, 'dificil');

    const mortal = calculateEncounterBalance({
      agents: party,
      monsters: [{ id: 'm1', name: 'Ameaça Extrema', vd: 180 }],
    });
    assert.equal(mortal.difficulty, 'mortal');
  });

  test('contabiliza Sobreviventes pelo Estágio (1–5) e emite alerta de Sobrevivendo ao Horror', () => {
    const res = calculateEncounterBalance({
      agents: [
        { id: 's1', name: 'Lucas', nex: 0, classId: 'Sobrevivente', rank: 'Civil', survivorStage: 3 },
        { id: 's2', name: 'Marina', nex: 0, classId: 'Sobrevivente', rank: 'Civil', survivorStage: 2 },
      ],
      monsters: [{ id: 'm1', name: 'Existido', vd: 20 }],
    });

    assert.equal(res.survivorCount, 2);
    assert.equal(res.totalPartyNex, 5); // 3 + 2
    assert.ok(res.warnings.some((w) => w.includes('Sobrevivente')));
    assert.ok(res.warnings.some((w) => w.includes('VD ≥ 20')));
  });

  test('respeita filtro onlyAliveMonsters e emite alertas de economia de ações e ameaça única massiva', () => {
    const resAlive = calculateEncounterBalance({
      agents: [{ id: 'a1', name: 'Agente Solo', nex: 30, classId: 'Combatente' }],
      monsters: [
        { id: 'm1', name: 'Chefe', vd: 40, pvCurrent: 35, pvMax: 50 },
        { id: 'm2', name: 'Lacaio Derrotado', vd: 20, pvCurrent: 0, pvMax: 20 },
      ],
      onlyAliveMonsters: true,
    });
    assert.equal(resAlive.totalVd, 40);
    assert.equal(resAlive.threatsCount, 1);
    assert.ok(resAlive.warnings.some((w) => w.includes('Dano Massivo')));

    const resSwarm = calculateEncounterBalance({
      agents: [{ id: 'a1', name: 'Agente 1', nex: 20, classId: 'Especialista' }],
      monsters: [
        { id: 'm1', name: 'Cultista 1', vd: 10 },
        { id: 'm2', name: 'Cultista 2', vd: 10 },
        { id: 'm3', name: 'Cultista 3', vd: 10 },
      ],
    });
    assert.ok(resSwarm.warnings.some((w) => w.includes('Economia de ações')));
  });

  test('converte links de campanha e ameaças via helpers', () => {
    const links: CampaignAgentLink[] = [
      {
        id: 'link_1',
        sourceType: 'local_char',
        linkedAt: new Date().toISOString(),
        characterSheet: {
          id: 'c1',
          name: 'Dante',
          player: 'Player',
          nex: 40,
          rank: 'Operador',
          originId: '',
          classId: 'Ocultista',
          trackId: '',
          affinity: 'Morte',
          attributes: { AGI: 1, FOR: 1, INT: 3, PRE: 3, VIG: 1 },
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
        },
      },
    ];
    const monsters: CampaignMonster[] = [
      {
        id: 'mon_1',
        name: 'Carniceiro',
        vd: 40,
        pvCurrent: 60,
        pvMax: 60,
        defense: 18,
      },
    ];

    const res = calculateEncounterBalance({
      agents: buildEncounterAgentsFromLinks(links),
      monsters: buildEncounterMonstersFromCampaign(monsters),
    });

    assert.equal(res.totalPartyNex, 40);
    assert.equal(res.totalVd, 40);
    assert.equal(res.difficulty, 'equilibrado');
  });

  test('Escudo do Mestre possui todas as 6 seções canônicas offline populadas', () => {
    const ids = MASTER_SCREEN_SECTIONS.map((s) => s.id);
    assert.deepEqual(ids, ['dts', 'actions', 'maneuvers', 'cover', 'fear', 'recovery']);

    for (const sec of MASTER_SCREEN_SECTIONS) {
      assert.ok(sec.cards.length >= 2, `Seção ${sec.id} deve ter pelo menos 2 cartões`);
      for (const card of sec.cards) {
        assert.ok(card.rows.length >= 3, `Cartão ${card.id} deve ter linhas de referência`);
      }
    }
  });
});

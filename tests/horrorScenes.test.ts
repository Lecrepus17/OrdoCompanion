import './setup';
import test, { describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceHorrorRound,
  applyChaseOutcome,
  applyStealthAction,
  applyStealthEventToScene,
  createChaseScene,
  createStealthScene,
  getChaseAdvantage,
  getChaseStatusLabel,
  getDistractDt,
  getEffectiveChaseDt,
  getStealthGroupVisibility,
  rollChaseEvent,
  rollStealthEvent,
  toggleChaseObstacle,
} from '../src/utils/horrorScenes';
import { LocalSimTableConnector } from '../src/services/virtualTable/LocalSimTableConnector';
import { virtualTableManager } from '../src/services/virtualTable/VirtualTableManager';

describe('SOL-MEL-007: Rastreador de Cenas de Horror (Perseguição e Furtividade — SH pp. 91–94)', () => {
  beforeEach(() => {
    LocalSimTableConnector.resetLocalRooms();
  });

  afterEach(async () => {
    await virtualTableManager.leaveTable();
    LocalSimTableConnector.resetLocalRooms();
  });

  test('Perseguição: progressão padrão (3/3), Criar Obstáculo (-5 DT), Esforço Extra acumulativo e Despistar', () => {
    let scene = createChaseScene({
      title: 'Fuga de Santo Berço',
      role: 'prey',
      targetSuccesses: 3,
      maxFailures: 3,
      baseDt: 20,
      participantNames: ['Arthur', 'Dante'],
    });

    assert.equal(scene.participants.length, 2);
    assert.equal(getEffectiveChaseDt(scene), 20);

    // Criar Obstáculo reduz DT em -5 na rodada
    scene = toggleChaseObstacle(scene);
    assert.equal(getEffectiveChaseDt(scene), 15);

    const arthurId = scene.participants[0].id;
    const danteId = scene.participants[1].id;

    // Despistar exige >= 1 sucesso prévio
    const blockedEvade = applyChaseOutcome(scene, arthurId, 'evade_success');
    assert.ok(blockedEvade.warning);
    assert.equal(blockedEvade.scene.participants[0].successes, 0);

    // Esforço Extra: 1d4 no 1º uso, 2d4 no 2º uso
    const eff1 = applyChaseOutcome(scene, arthurId, 'extra_effort');
    assert.equal(eff1.extraEffortDamageDice, '1d4 PV');
    const eff2 = applyChaseOutcome(eff1.scene, arthurId, 'extra_effort');
    assert.equal(eff2.extraEffortDamageDice, '2d4 PV');
    scene = eff2.scene;

    // 1 sucesso + Despistar (+2) -> 3/3 = Escapou!
    scene = applyChaseOutcome(scene, arthurId, 'success').scene;
    assert.equal(getChaseAdvantage(scene.participants[0]), 1);
    scene = applyChaseOutcome(scene, arthurId, 'evade_success').scene;
    assert.equal(scene.participants[0].successes, 3);
    assert.equal(scene.participants[0].status, 'won');
    assert.equal(getChaseStatusLabel('prey', scene.participants[0].status), 'Escapou!');

    // Falhas até 3/3 -> Alcançado!
    scene = applyChaseOutcome(scene, danteId, 'evade_fail').scene; // +0? No, dante has 0 successes so blocked!
    scene = applyChaseOutcome(scene, danteId, 'failure').scene;
    scene = applyChaseOutcome(scene, danteId, 'failure').scene;
    scene = applyChaseOutcome(scene, danteId, 'failure').scene;
    assert.equal(scene.participants[1].status, 'lost');
    assert.equal(getChaseStatusLabel('prey', scene.participants[1].status), 'Alcançado!');

    // Avançar rodada reseta Criar Obstáculo
    scene = advanceHorrorRound(scene);
    assert.equal(scene.round, 2);
    assert.equal(scene.obstacleCreatedThisRound, false);
    assert.equal(getEffectiveChaseDt(scene), 20);
  });

  test('Perseguição: Tabela 2.3 (Eventos de Perseguição SH p. 92)', () => {
    assert.equal(rollChaseEvent(4).type, 'none');
    assert.equal(rollChaseEvent(9).type, 'obstacle');
    assert.equal(rollChaseEvent(11).test, 'Acrobacia DT 20');
    assert.equal(rollChaseEvent(19).type, 'shortcut');
    assert.equal(rollChaseEvent(19).test, 'Crime DT 25');
    assert.equal(rollChaseEvent(20).test, 'Sobrevivência DT 20');
  });

  test('Furtividade: Visibilidade individual (>=3), Visibilidade de Grupo (>=5), Distrair DT progressiva e Tabela 2.4', () => {
    let scene = createStealthScene({
      title: 'Infiltração na Mansão',
      algozName: 'Degolificada',
      useGroupVisibility: true,
      participantNames: ['Joui', 'Kaiser', 'Erin'],
    });

    const [joui, kaiser, erin] = scene.participants;

    // Ação discreta (+0), comum (+1), chamativa (+2)
    scene = applyStealthAction(scene, joui.id, 'discrete').scene;
    assert.equal(scene.participants[0].visibility, 0);

    scene = applyStealthAction(scene, joui.id, 'common').scene;
    assert.equal(scene.participants[0].visibility, 1);

    scene = applyStealthAction(scene, kaiser.id, 'flashy').scene;
    assert.equal(scene.participants[1].visibility, 2);
    assert.equal(scene.participants[1].isExposed, false);

    // Somando 1 + 2 + 2 = 5 -> Visibilidade do Grupo (>=5) expõe todos com visibilidade >= 1 (Erin continua em 0, oculta!)
    scene = applyStealthAction(scene, kaiser.id, 'common').scene; // kaiser=3 (individual>=3) -> reset to 2 and test erin=2?
    // Vamos baixar kaiser para 2 e subir joui para 2 e erin para 1 => grupo = 5
    scene = applyStealthAction(scene, kaiser.id, 'hide_success').scene; // kaiser=2
    scene = applyStealthAction(scene, joui.id, 'common').scene; // joui=2
    scene = applyStealthAction(scene, erin.id, 'common').scene; // erin=1 -> total=5
    assert.equal(getStealthGroupVisibility(scene), 5);
    assert.equal(scene.participants[0].isExposed, true);
    assert.equal(scene.participants[1].isExposed, true);
    assert.equal(scene.participants[2].isExposed, true);

    // Esconder-se reduz visibilidade de Erin para 0 -> total = 4 (<5) -> todos voltam a ficar ocultos
    scene = applyStealthAction(scene, erin.id, 'hide_success').scene;
    assert.equal(getStealthGroupVisibility(scene), 4);
    assert.equal(scene.participants[0].isExposed, false);
    assert.equal(scene.participants[2].isExposed, false);

    // Distrair: DT começa em 15, só 1 por rodada, depois avança para DT 20
    assert.equal(getDistractDt(scene), 15);
    const d1 = applyStealthAction(scene, joui.id, 'distract_success');
    assert.equal(d1.warning, undefined);
    scene = d1.scene;
    assert.equal(getDistractDt(scene), 20);
    const dBlocked = applyStealthAction(scene, kaiser.id, 'distract_success');
    assert.ok(dBlocked.warning);

    scene = advanceHorrorRound(scene);
    assert.equal(scene.distractUsedThisRound, false);

    // Evento Tabela 2.4: Procura implacável (roll 4 -> +2 para todos)
    const ev = rollStealthEvent(scene, 4);
    assert.equal(ev.deltaAll, 2);
    scene = applyStealthEventToScene(scene, ev);
    assert.equal(scene.participants[0].visibility, 3); // 1 + 2 = 3 -> EXPOSTO
    assert.equal(scene.participants[0].isExposed, true);
  });

  test('Espelhamento no VTT: Mestre transmite Cena de Horror e participantes recebem via LocalSimTableConnector', async () => {
    const createRes = await virtualTableManager.createTable({
      title: 'Mesa Horror',
      masterId: 'master_h1',
      masterName: 'Mestre',
      useLocalSim: true,
    });
    assert.equal(createRes.success, true);

    const playerConnector = new LocalSimTableConnector();
    let playerSeenTitle = '';
    const joined = await playerConnector.connect(
      createRes.roomId,
      {
        userId: 'player_h1',
        userName: 'Jogador',
        role: 'player',
        isOnline: true,
        lastPing: Date.now(),
      },
      {},
      {
        onRoomStateChange: (st) => {
          if (st.horrorScene) playerSeenTitle = st.horrorScene.title;
        },
      }
    );
    assert.equal(joined, true);

    const chase = createChaseScene({
      title: 'Perseguição na Floresta',
      participantNames: ['Agente 1'],
    });
    await virtualTableManager.broadcastHorrorScene(chase);

    assert.equal(virtualTableManager.getRoomState()?.horrorScene?.title, 'Perseguição na Floresta');
    assert.equal(playerSeenTitle, 'Perseguição na Floresta');

    await playerConnector.disconnect();
  });
});

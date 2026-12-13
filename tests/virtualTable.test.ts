import test from 'node:test';
import assert from 'node:assert/strict';
import './setup';
import {
  canUserSeeHandout,
  canUserSeeRoll,
  computeRoomPinHash,
  generateRoomCode,
  snapshotFromSheet,
  createEmptyCombatState,
  TableHandout,
  TableParticipant,
  TableRollEvent,
} from '../src/types/virtualTable';
import { CharacterSheet } from '../src/types/compendium';
import { LocalSimTableConnector } from '../src/services/virtualTable/LocalSimTableConnector';
import { SupabaseTableConnector } from '../src/services/virtualTable/SupabaseTableConnector';
import { VirtualTableManager } from '../src/services/virtualTable/VirtualTableManager';
import { generateUniqueUserId, isLegacySharedUserId } from '../src/utils/userIdentity';

test('Mesa Virtual - Utilitários e Modelos (src/types/virtualTable.ts)', async (t) => {
  await t.test('generateRoomCode gera código forte no padrão ORD-XXXXXXXX (8 chars padrão, 6–8 configurável)', () => {
    const code = generateRoomCode();
    assert.match(code, /^ORD-[A-Z0-9]{8}$/);
    const code2 = generateRoomCode();
    assert.match(code2, /^ORD-[A-Z0-9]{8}$/);
    assert.notEqual(code, code2);

    const code6 = generateRoomCode(6);
    assert.match(code6, /^ORD-[A-Z0-9]{6}$/);
  });

  await t.test('computeRoomPinHash gera hash SHA-256 determinístico por sala e PIN', async () => {
    const h1 = await computeRoomPinHash('ORD-ABCD1234', '4321');
    const h2 = await computeRoomPinHash('ord-abcd1234', '4321');
    const h3 = await computeRoomPinHash('ORD-ABCD1234', '9999');
    assert.ok(h1.length >= 16);
    assert.equal(h1, h2);
    assert.notEqual(h1, h3);
    assert.equal(await computeRoomPinHash('ORD-ABCD1234', ''), '');
  });

  await t.test('canUserSeeRoll e canUserSeeHandout aplicam visibilidade de segredos e sussurros', () => {
    const publicRoll: TableRollEvent = {
      id: 'r1',
      senderId: 'p1',
      senderName: 'Jogador 1',
      actionType: 'skill',
      label: 'Luta',
      formula: '2d20+5',
      diceResults: [10, 15],
      bonus: 5,
      total: 20,
      timestamp: '20:00',
    };
    assert.equal(canUserSeeRoll(publicRoll, 'p2', 'm1'), true);

    const secretRoll: TableRollEvent = {
      ...publicRoll,
      id: 'r2',
      isSecret: true,
      whisperToUserId: 'm1',
      whisperToName: 'Mestre',
    };
    assert.equal(canUserSeeRoll(secretRoll, 'p1', 'm1'), true);
    assert.equal(canUserSeeRoll(secretRoll, 'm1', 'm1'), true);
    assert.equal(canUserSeeRoll(secretRoll, 'p2', 'm1'), false);

    const privateHandout: TableHandout = {
      id: 'h1',
      title: 'Bilhete Secreto',
      content: 'Você reconhece a caligrafia.',
      category: 'bilhete',
      senderId: 'm1',
      senderName: 'Mestre',
      targetUserId: 'p1',
      targetUserName: 'Arthur',
      sentAt: new Date().toISOString(),
    };
    assert.equal(canUserSeeHandout(privateHandout, 'm1', 'm1'), true);
    assert.equal(canUserSeeHandout(privateHandout, 'p1', 'm1'), true);
    assert.equal(canUserSeeHandout(privateHandout, 'p2', 'm1'), false);
  });

  await t.test('snapshotFromSheet extrai dados essenciais e calcula defesa corretamente', () => {
    const dummySheet: CharacterSheet = {
      id: 'char_test_1',
      name: 'Arthur Cervero',
      player: 'Thiago',
      nex: 45,
      rank: 'Agente Especial',
      originId: 'origin_policial',
      classId: 'Combatente',
      trackId: 'track_aniquilador',
      affinity: 'Sangue',
      attributes: { AGI: 3, FOR: 2, INT: 1, PRE: 1, VIG: 3 },
      pvCurrent: 40,
      pvMax: 50,
      peCurrent: 15,
      peMax: 20,
      sanCurrent: 25,
      sanMax: 30,
      defenseBonus: 2,
      skills: {},
      entityIds: [],
      notes: '',
      updatedAt: new Date().toISOString(),
    };

    const snapshot = snapshotFromSheet(dummySheet);
    assert.equal(snapshot.id, 'char_test_1');
    assert.equal(snapshot.name, 'Arthur Cervero');
    assert.equal(snapshot.player, 'Thiago');
    assert.equal(snapshot.classTitle, 'Combatente');
    assert.equal(snapshot.nex, 45);
    // Defesa: 10 + AGI (3) + defenseBonus (2) = 15
    assert.equal(snapshot.defense, 15);
    assert.equal(snapshot.pvCurrent, 40);
    assert.equal(snapshot.pvMax, 50);
  });

  await t.test('snapshotFromSheet adiciona condição "Morrendo" quando PV <= 0', () => {
    const dyingSheet: CharacterSheet = {
      id: 'char_dying',
      name: 'Agente Ferido',
      player: 'Pedro',
      nex: 10,
      rank: 'Recruta',
      originId: '',
      classId: 'Especialista',
      trackId: '',
      affinity: 'Nenhum',
      attributes: { AGI: 1, FOR: 1, INT: 1, PRE: 1, VIG: 1 },
      pvCurrent: 0,
      pvMax: 20,
      peCurrent: 5,
      peMax: 10,
      sanCurrent: 15,
      sanMax: 20,
      defenseBonus: 0,
      skills: {},
      entityIds: [],
      notes: '',
      updatedAt: new Date().toISOString(),
    };

    const snapshot = snapshotFromSheet(dyingSheet);
    assert.ok(snapshot.conditions.includes('Morrendo'));
  });
});

test('Mesa Virtual - LocalSimTableConnector (src/services/virtualTable/LocalSimTableConnector.ts)', async (t) => {
  await t.test('Conecta e gerencia estado de sala e participantes', async () => {
    const connector = new LocalSimTableConnector();
    assert.equal(connector.getStatus(), 'disconnected');

    const participant: TableParticipant = {
      userId: 'user_master_1',
      userName: 'Mestre Celso',
      role: 'master',
      isOnline: true,
      lastPing: Date.now(),
    };

    let stateReceived = false;
    const connected = await connector.connect(
      'ORD-TEST',
      participant,
      { title: 'Sessão 1: O Orfanato' },
      {
        onRoomStateChange: (state) => {
          stateReceived = true;
          assert.equal(state.roomId, 'ORD-TEST');
          assert.equal(state.title, 'Sessão 1: O Orfanato');
          assert.equal(state.participants['user_master_1'].userName, 'Mestre Celso');
        },
      }
    );

    assert.equal(connected, true);
    assert.equal(connector.getStatus(), 'connected');
    assert.equal(stateReceived, true);

    await connector.disconnect();
    assert.equal(connector.getStatus(), 'disconnected');
  });

  await t.test('Transmite rolagens de dados com sucesso', async () => {
    const connector = new LocalSimTableConnector();
    const participant: TableParticipant = {
      userId: 'user_p1',
      userName: 'Jogador 1',
      role: 'player',
      isOnline: true,
      lastPing: Date.now(),
    };

    let receivedRoll: TableRollEvent | null = null;
    await connector.connect('ORD-ROLL', participant, {}, {
      onRollReceived: (roll) => {
        receivedRoll = roll;
      },
    });

    const testRoll: TableRollEvent = {
      id: 'roll_123',
      senderId: 'user_p1',
      senderName: 'Jogador 1',
      characterName: 'Arthur',
      actionType: 'skill',
      label: 'Teste de Luta',
      formula: '3d20 (melhor)+5',
      diceResults: [12, 19, 4],
      chosenDie: 19,
      bonus: 5,
      total: 24,
      isCritical: false,
      timestamp: '21:30:00',
    };

    await connector.broadcastRoll(testRoll);
    assert.ok(receivedRoll);
    const roll = receivedRoll as TableRollEvent;
    assert.equal(roll.total, 24);
    assert.equal(roll.label, 'Teste de Luta');

    await connector.disconnect();
  });
});

test('Mesa Virtual - VirtualTableManager (src/services/virtualTable/VirtualTableManager.ts)', async (t) => {
  const manager = VirtualTableManager.getInstance();

  await t.test('Cria mesa como Mestre em modo simulação local', async () => {
    const res = await manager.createTable({
      title: 'Campanha Espreitador',
      masterId: 'master_id_10',
      masterName: 'Mestre Veríssimo',
      useLocalSim: true,
    });

    assert.equal(res.success, true);
    assert.match(res.roomId, /^ORD-[A-Z0-9]{8}$/);

    const roomState = manager.getRoomState();
    assert.ok(roomState);
    assert.equal(roomState?.title, 'Campanha Espreitador');
    assert.equal(roomState?.masterName, 'Mestre Veríssimo');
  });

  await t.test('Adiciona iniciativa e ordena corretamente do maior para o menor', async () => {
    // Arthur tira 18
    await manager.rollMyInitiative(18, 'Arthur Cervero');
    // Monstro tira 22
    await manager.addMonsterToInitiative({
      id: 'zumbi_1',
      name: 'Zumbi de Sangue',
      initiative: 22,
      pvCurrent: 40,
      pvMax: 40,
    });

    const roomState = manager.getRoomState();
    assert.ok(roomState);
    assert.equal(roomState?.combat.entries.length, 2);
    // Primeiro deve ser Zumbi (22), depois Arthur (18)
    assert.equal(roomState?.combat.entries[0].name, 'Zumbi de Sangue');
    assert.equal(roomState?.combat.entries[0].initiative, 22);
    assert.equal(roomState?.combat.entries[1].name, 'Arthur Cervero');
    assert.equal(roomState?.combat.entries[1].initiative, 18);
  });

  await t.test('Avança turnos no combate', async () => {
    assert.equal(manager.getRoomState()?.combat.currentTurnIndex, 0);
    await manager.advanceTurn();
    assert.equal(manager.getRoomState()?.combat.currentTurnIndex, 1);
    // Ao dar a volta completa, incrementa a rodada
    await manager.advanceTurn();
    assert.equal(manager.getRoomState()?.combat.currentTurnIndex, 0);
    assert.equal(manager.getRoomState()?.combat.round, 2);
  });

  await t.test('Limpa combate e encerra mesa com sucesso', async () => {
    await manager.clearCombat();
    assert.equal(manager.getRoomState()?.combat.entries.length, 0);

    await manager.leaveTable();
    assert.equal(manager.getStatus(), 'disconnected');
    assert.equal(manager.getRoomState(), null);
  });
});

test('Mesa Virtual - Segurança Multi-Cliente (PIN, Trava, Expulsão e masterId)', async (t) => {
  await t.test('LocalSimTableConnector valida PIN, trava de sala, expulsão e bloqueio de escalação de papel', async () => {
    LocalSimTableConnector.resetLocalRooms();
    const roomId = generateRoomCode();
    const pinHash = await computeRoomPinHash(roomId, '2026');

    const masterConn = new LocalSimTableConnector();
    const masterParticipant: TableParticipant = {
      userId: 'master_1',
      userName: 'Mestre',
      role: 'master',
      isOnline: true,
      lastPing: Date.now(),
    };
    await masterConn.connect(roomId, masterParticipant, {
      title: 'Sala Segura',
      masterId: 'master_1',
      masterName: 'Mestre',
      hasPin: true,
      pinHash,
    });

    // 1. Jogador com PIN errado é rejeitado
    const wrongPinConn = new LocalSimTableConnector();
    const wrongJoin = await wrongPinConn.connect(roomId, {
      userId: 'player_wrong',
      userName: 'Intruso',
      role: 'player',
      isOnline: true,
      lastPing: Date.now(),
      joinPinHash: await computeRoomPinHash(roomId, '0000'),
    });
    assert.equal(wrongJoin, false);
    assert.match(wrongPinConn.getLastError() || '', /PIN/i);

    // 2. Jogador com PIN correto entra normalmente (mesmo se tentar enviar role: 'master', é rebaixado para player)
    const p1Conn = new LocalSimTableConnector();
    let p1State: any = null;
    let p1KickedReason: string | null = null;
    const okJoin = await p1Conn.connect(
      roomId,
      {
        userId: 'player_1',
        userName: 'Arthur',
        role: 'master', // tentativa de escalação
        isOnline: true,
        lastPing: Date.now(),
        joinPinHash: pinHash,
      },
      {},
      {
        onRoomStateChange: (s) => {
          p1State = s;
        },
        onKicked: (reason) => {
          p1KickedReason = reason;
        },
      }
    );
    assert.equal(okJoin, true);
    assert.equal(p1State.participants.player_1.role, 'player');
    assert.equal(p1State.pinHash, undefined); // pinHash nunca é vazado na rede

    // 3. Jogador envia sua própria iniciativa via submitInitiative e Mestre consolida
    await p1Conn.submitInitiative({
      id: 'init_p1',
      refId: 'player_1',
      type: 'agent',
      name: 'Arthur',
      initiative: 19,
    });
    assert.equal(p1State.combat.entries.length, 1);
    assert.equal(p1State.combat.entries[0].name, 'Arthur');

    // 4. Trava de sala impede novo participante
    await masterConn.setRoomLocked(true);
    assert.equal(p1State.isLocked, true);

    const lateConn = new LocalSimTableConnector();
    const lateJoin = await lateConn.connect(roomId, {
      userId: 'player_late',
      userName: 'Atrasado',
      role: 'player',
      isOnline: true,
      lastPing: Date.now(),
      joinPinHash: pinHash,
    });
    assert.equal(lateJoin, false);
    assert.match(lateConn.getLastError() || '', /travada/i);

    // 5. Mestre expulsa player_1 e bloqueia reingresso
    await masterConn.kickParticipant('player_1', 'Comportamento inadequado');
    assert.equal(p1KickedReason, 'Comportamento inadequado');
    assert.equal(p1Conn.getStatus(), 'error');

    await masterConn.setRoomLocked(false);
    const rejoinConn = new LocalSimTableConnector();
    const rejoin = await rejoinConn.connect(roomId, {
      userId: 'player_1',
      userName: 'Arthur',
      role: 'player',
      isOnline: true,
      lastPing: Date.now(),
      joinPinHash: pinHash,
    });
    assert.equal(rejoin, false);
    assert.match(rejoinConn.getLastError() || '', /removido/i);

    await masterConn.disconnect();
    LocalSimTableConnector.resetLocalRooms();
  });

  await t.test('SupabaseTableConnector rejeita eventos privilegiados de remetente que não seja masterId', async () => {
    const conn = new SupabaseTableConnector({ url: '', anonKey: '' });
    // Inicializa roomState interno sem conectar rede externa
    await conn.connect(
      'ORD-SUPA1234',
      {
        userId: 'player_viewer',
        userName: 'Observador',
        role: 'player',
        isOnline: true,
        lastPing: Date.now(),
      },
      {
        masterId: 'master_real',
        masterName: 'Mestre Real',
      }
    );

    // Tentativa forjada de combate por jogador comum deve ser ignorada
    const forgedCombat = conn.processBroadcastEvent('UPDATE_COMBAT', {
      senderId: 'player_attacker',
      combat: {
        isActive: true,
        round: 99,
        currentTurnIndex: 0,
        entries: [{ id: 'x', name: 'Hack', type: 'monster', initiative: 99 }],
      },
    });
    assert.equal(forgedCombat, false);
    assert.equal(conn.getRoomStateSnapshot()?.combat.round, 1);

    // Tentativa forjada de expulsão por não-mestre deve ser ignorada
    const forgedKick = conn.processBroadcastEvent('KICK_PARTICIPANT', {
      senderId: 'player_attacker',
      targetUserId: 'player_viewer',
    });
    assert.equal(forgedKick, false);

    // Evento legítimo vindo do masterId é aceito
    const validHandout = conn.processBroadcastEvent('BROADCAST_HANDOUT', {
      senderId: 'master_real',
      handout: {
        id: 'handout_1',
        title: 'Dossiê da Ordem',
        content: 'Documento autenticado.',
        category: 'documento',
        senderId: 'master_real',
        senderName: 'Mestre Real',
        sentAt: new Date().toISOString(),
      },
    });
    assert.equal(validHandout, true);
    assert.equal(conn.getRoomStateSnapshot()?.handouts?.length, 1);
  });

  await t.test('Lote 10 (SOL-ERR-004): generateUniqueUserId, processPresenceSync e processPresenceLeave evitam colisão e marcam ausentes offline', async () => {
    assert.equal(isLegacySharedUserId('user_local_1'), true);
    assert.equal(isLegacySharedUserId('user_merged'), true);
    assert.equal(isLegacySharedUserId('master_local'), true);
    assert.equal(isLegacySharedUserId(''), true);

    const id1 = generateUniqueUserId();
    const id2 = generateUniqueUserId();
    assert.match(id1, /^usr_/);
    assert.match(id2, /^usr_/);
    assert.notEqual(id1, id2);
    assert.equal(isLegacySharedUserId(id1), false);

    const conn = new SupabaseTableConnector({ url: '', anonKey: '' });
    await conn.connect(
      'ORD-PRESENCE',
      {
        userId: id1,
        userName: 'Mestre',
        role: 'master',
        isOnline: true,
        lastPing: Date.now(),
      },
      { masterId: id1, masterName: 'Mestre' }
    );

    // Sync com múltiplos participantes (inclusive múltiplas entradas na mesma chave)
    conn.processPresenceSync({
      shared_key: [
        {
          participant: {
            userId: 'usr_player_a',
            userName: 'Jogador A',
            role: 'player',
            isOnline: true,
            lastPing: Date.now(),
          },
        },
        {
          participant: {
            userId: 'usr_player_b',
            userName: 'Jogador B',
            role: 'player',
            isOnline: true,
            lastPing: Date.now(),
          },
        },
      ],
    });

    let snap = conn.getRoomStateSnapshot();
    assert.equal(snap?.participants['usr_player_a']?.isOnline, true);
    assert.equal(snap?.participants['usr_player_b']?.isOnline, true);

    // Jogador B ausente do próximo sync passa a isOnline: false
    conn.processPresenceSync({
      usr_player_a: [
        {
          participant: {
            userId: 'usr_player_a',
            userName: 'Jogador A',
            role: 'player',
            isOnline: true,
            lastPing: Date.now(),
          },
        },
      ],
    });
    snap = conn.getRoomStateSnapshot();
    assert.equal(snap?.participants['usr_player_a']?.isOnline, true);
    assert.equal(snap?.participants['usr_player_b']?.isOnline, false);
    assert.equal(snap?.participants[id1]?.isOnline, true);

    // Leave só marca offline se não restar outra presença ativa do mesmo usuário
    conn.processPresenceLeave(
      'usr_player_a',
      [{ participant: { userId: 'usr_player_a', userName: 'Jogador A', role: 'player', isOnline: true, lastPing: Date.now() } }],
      { usr_player_a: [{ participant: { userId: 'usr_player_a', userName: 'Jogador A', role: 'player', isOnline: true, lastPing: Date.now() } }] }
    );
    assert.equal(conn.getRoomStateSnapshot()?.participants['usr_player_a']?.isOnline, true);

    conn.processPresenceLeave(
      'usr_player_a',
      [{ participant: { userId: 'usr_player_a', userName: 'Jogador A', role: 'player', isOnline: true, lastPing: Date.now() } }],
      {}
    );
    assert.equal(conn.getRoomStateSnapshot()?.participants['usr_player_a']?.isOnline, false);
  });

  await t.test('Lote 10 (SOL-MEL-004 & SOL-MEL-006): updateAgent imutável/espectador, controle de combate e cena/pistas no VirtualTableManager', async () => {
    LocalSimTableConnector.resetLocalRooms();
    const manager = VirtualTableManager.getInstance();
    await manager.leaveTable();

    const createRes = await manager.createTable({
      title: 'Operação Lote 10',
      masterId: 'usr_master_10',
      masterName: 'Mestre Lote 10',
      useLocalSim: true,
    });
    assert.equal(createRes.success, true);
    assert.equal(manager.getConnectionMode(), 'local_sim');

    const agent1: CharacterSheet = {
      id: 'char_l10_1',
      name: 'Joui Jouki',
      player: 'Luba',
      nex: 40,
      rank: 'Operador',
      originId: '',
      classId: 'Combatente',
      trackId: '',
      affinity: 'Nenhum',
      attributes: { AGI: 3, FOR: 2, INT: 1, PRE: 2, VIG: 2 },
      pvCurrent: 42,
      pvMax: 42,
      peCurrent: 16,
      peMax: 16,
      sanCurrent: 24,
      sanMax: 24,
      defenseBonus: 0,
      skills: {},
      entityIds: [],
      notes: '',
      avatarUri: 'data:image/jpeg;base64,AAAA',
      updatedAt: new Date().toISOString(),
    };

    const beforeParticipant = manager.getCurrentParticipant();
    await manager.updateAgent(agent1);
    const afterParticipant = manager.getCurrentParticipant();
    assert.notEqual(beforeParticipant, afterParticipant, 'updateAgent deve clonar currentParticipant de forma imutável');
    assert.equal(afterParticipant?.role, 'master', 'Mestre deve manter papel master ao vincular ficha');
    assert.equal(afterParticipant?.agent?.name, 'Joui Jouki');
    assert.equal(manager.getRoomState()?.participantAvatars?.['char_l10_1'], 'data:image/jpeg;base64,AAAA');

    // Modo espectador (null) limpa o agente sem quebrar
    await manager.updateAgent(null);
    assert.equal(manager.getCurrentParticipant()?.agent, undefined);
    assert.equal(manager.getCurrentParticipant()?.role, 'master');

    // Controles de combate (SOL-MEL-006)
    await manager.addMonsterToInitiative({
      id: 'mon_l10',
      name: 'Degolificada',
      initiative: 18,
      pvCurrent: 80,
      pvMax: 80,
      isHidden: false,
    });
    const entry = manager.getRoomState()?.combat.entries.find((e) => e.refId === 'mon_l10');
    assert.ok(entry);

    await manager.updateCombatEntry(entry.id, { pvCurrent: 65 });
    assert.equal(manager.getRoomState()?.combat.entries.find((e) => e.id === entry.id)?.pvCurrent, 65);

    await manager.updateCombatEntry(entry.id, { pvCurrent: -10 });
    const defeated = manager.getRoomState()?.combat.entries.find((e) => e.id === entry.id);
    assert.equal(defeated?.pvCurrent, 0);
    assert.equal(defeated?.isDefeated, true);

    await manager.toggleCombatEntryHidden(entry.id);
    assert.equal(manager.getRoomState()?.combat.entries.find((e) => e.id === entry.id)?.isHidden, true);

    await manager.removeCombatEntry(entry.id);
    assert.equal(manager.getRoomState()?.combat.entries.length, 0);
    assert.equal(manager.getRoomState()?.combat.isActive, false);

    // Cena & pistas (revelar/ocultar e limpar)
    await manager.broadcastScene({
      id: 'sc_l10',
      title: 'Subsolo da Ordo',
      summary: 'Corredor escuro',
      clues: [{ id: 'c_1', text: 'Chave enferrujada', isFound: false }],
      broadcastedAt: new Date().toISOString(),
    });
    assert.equal(manager.getRoomState()?.activeScene?.clues[0].isFound, false);

    await manager.toggleSceneClueFound('c_1');
    assert.equal(manager.getRoomState()?.activeScene?.clues[0].isFound, true);

    await manager.clearActiveScene();
    assert.equal(manager.getRoomState()?.activeScene, undefined);

    await manager.leaveTable();
    assert.equal(manager.getConnectionMode(), 'disconnected');
    LocalSimTableConnector.resetLocalRooms();
  });
});

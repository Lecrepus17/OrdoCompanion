import './setup';
import fs from 'node:fs';
import path from 'node:path';
import test, { describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { setMobilePlatform, resetMockStorage } from './setup';
import {
  addBoardEdge,
  addBoardNode,
  createEmptyInvestigationBoard,
  filterBoardForPlayers,
  getNodeConnections,
  importSceneCluesToBoard,
  moveBoardNode,
  removeBoardNode,
} from '../src/utils/investigationBoard';
import {
  formatTensionSeconds,
  getTensionPhase,
  resolveLiveTensionRemainingSeconds,
  SOUND_PAD_PRESETS,
  TensionSoundEngine,
} from '../src/utils/tensionAudio';
import {
  hasCompletedOnboarding,
  markOnboardingCompleted,
  resetOnboardingStatus,
  shouldAutoShowOnboarding,
} from '../src/utils/onboarding';
import {
  attachGlobalWebKeyboardListeners,
  getRegisteredEscapeHandlerCount,
  isEscapeKey,
  isQuickSearchShortcut,
  registerWebEscapeHandler,
  triggerTopWebEscapeHandler,
} from '../src/utils/webKeyboardShortcuts';
import { searchGlobalQuickItems } from '../src/utils/quickSearch';
import { virtualTableManager } from '../src/services/virtualTable/VirtualTableManager';
import { LocalSimTableConnector } from '../src/services/virtualTable/LocalSimTableConnector';

describe('SOL-MEL-009 & SOL-MEL-010: Mural de Pistas, Timer/Áudio Enxuto, Onboarding & Atalhos', () => {
  beforeEach(() => {
    resetMockStorage();
    LocalSimTableConnector.resetLocalRooms();
    setMobilePlatform('web');
  });

  afterEach(async () => {
    await virtualTableManager.leaveTable();
    LocalSimTableConnector.resetLocalRooms();
    setMobilePlatform('web');
  });

  test('Mural de Investigação: CRUD de nós/arestas, remoção em cascata, filtro de segredos e importação de pistas', async () => {
    let board = createEmptyInvestigationBoard();
    const n1Res = addBoardNode(board, { type: 'clue', title: 'Bilhete Ensanguentado' });
    board = n1Res.board;
    const n2Res = addBoardNode(board, {
      type: 'suspect',
      title: 'Dr. Galvão (Culpado)',
      isHiddenFromPlayers: true,
    });
    board = n2Res.board;

    // Previne auto-laço e duplicata
    assert.equal(
      addBoardEdge(board, { fromNodeId: n1Res.node.id, toNodeId: n1Res.node.id }).added,
      false
    );
    const edge1 = addBoardEdge(board, {
      fromNodeId: n1Res.node.id,
      toNodeId: n2Res.node.id,
      label: 'Caligrafia idêntica',
    });
    assert.equal(edge1.added, true);
    board = edge1.board;
    assert.equal(
      addBoardEdge(board, { fromNodeId: n2Res.node.id, toNodeId: n1Res.node.id }).added,
      false
    );

    assert.equal(getNodeConnections(board, n1Res.node.id).length, 1);

    // Clamp de coordenadas ao mover
    board = moveBoardNode(board, n1Res.node.id, 150, -20);
    assert.equal(board.nodes[0].x, 95);
    assert.equal(board.nodes[0].y, 5);

    // filterBoardForPlayers remove nós secretos do Mestre e arestas ligadas a eles
    const publicBoard = filterBoardForPlayers(board);
    assert.equal(publicBoard.nodes.length, 1);
    assert.equal(publicBoard.edges.length, 0);

    // Remoção de nó limpa arestas órfãs
    const afterRemove = removeBoardNode(board, n2Res.node.id);
    assert.equal(afterRemove.nodes.length, 1);
    assert.equal(afterRemove.edges.length, 0);

    // Importação de pistas das cenas sem duplicar
    const imp = importSceneCluesToBoard(afterRemove, [
      {
        id: 'sc1',
        title: 'Laboratório',
        summary: '',
        details: '',
        clues: [
          { id: 'c1', text: 'Bilhete Ensanguentado', isFound: true },
          { id: 'c2', text: 'Frasco de Lodo', isFound: false },
        ],
      },
    ]);
    assert.equal(imp.importedCount, 1);
    assert.equal(imp.board.nodes.length, 2);

    // Espelhamento no VTT
    const room = await virtualTableManager.createTable({
      title: 'Mesa Mural',
      masterId: 'master_m1',
      masterName: 'Mestre',
      useLocalSim: true,
    });
    assert.equal(room.success, true);
    await virtualTableManager.broadcastInvestigationBoard(publicBoard);
    assert.equal(virtualTableManager.getRoomState()?.investigationBoard?.nodes.length, 1);
  });

  test('Timer de Tensão & Mesa de Som Enxuta: zero .mp3 pesados em assets e blindagem no Android/Hermes', () => {
    assert.equal(formatTensionSeconds(185), '03:05');
    assert.equal(getTensionPhase(180, 180), 'normal');
    assert.equal(getTensionPhase(40, 180), 'warning');
    assert.equal(getTensionPhase(25, 180), 'critical');
    assert.equal(getTensionPhase(0, 180), 'expired');

    const baseNow = Date.parse('2026-12-12T00:00:00.000Z');
    const pausedTimer = {
      label: 'Pausado',
      totalSeconds: 180,
      remainingSeconds: 120,
      isRunning: false,
      endsAtIso: new Date(baseNow + 45_000).toISOString(),
    };
    assert.equal(resolveLiveTensionRemainingSeconds(pausedTimer, baseNow), 120);

    const runningTimer = {
      label: 'Em curso',
      totalSeconds: 180,
      remainingSeconds: 120,
      isRunning: true,
      endsAtIso: new Date(baseNow + 45_000).toISOString(),
    };
    assert.equal(resolveLiveTensionRemainingSeconds(runningTimer, baseNow), 45);
    assert.equal(resolveLiveTensionRemainingSeconds(runningTimer, baseNow + 60_000), 0);
    assert.equal(resolveLiveTensionRemainingSeconds(null, baseNow), 0);

    assert.equal(SOUND_PAD_PRESETS.length, 6);

    // Garante que nenhum arquivo de áudio pesado (.mp3/.wav/.ogg) foi adicionado em assets/
    const assetsDir = path.join(process.cwd(), 'assets');
    if (fs.existsSync(assetsDir)) {
      const files = fs.readdirSync(assetsDir);
      const audioFiles = files.filter((f) => /\.(mp3|wav|ogg|m4a)$/i.test(f));
      assert.deepEqual(audioFiles, []);
    }

    // No Android/Hermes, TensionSoundEngine não acessa DOM/WebAudio e retorna suporte=false com segurança
    setMobilePlatform('android');
    const engine = new TensionSoundEngine();
    const res = engine.togglePreset('rain');
    assert.equal(res.supported, false);
    assert.equal(res.playing, false);
    engine.stopAll();
  });

  test('Onboarding Inicial (SOL-MEL-010): persistência, skip e proteção de rotas /privacy, /terms e /oauthredirect', async () => {
    assert.equal(await hasCompletedOnboarding(), false);
    assert.equal(shouldAutoShowOnboarding('/', false), true);
    assert.equal(shouldAutoShowOnboarding('/privacy', false), false);
    assert.equal(shouldAutoShowOnboarding('/terms', false), false);
    assert.equal(shouldAutoShowOnboarding('/oauthredirect', false), false);

    await markOnboardingCompleted(true);
    assert.equal(await hasCompletedOnboarding(), true);
    assert.equal(shouldAutoShowOnboarding('/', true), false);

    await resetOnboardingStatus();
    assert.equal(await hasCompletedOnboarding(), false);
  });

  test('Atalhos PC/PWA (Ctrl+K/Cmd+K e pilha LIFO Esc) com blindagem estrita no Android', () => {
    assert.equal(isQuickSearchShortcut({ key: 'k', ctrlKey: true }), true);
    assert.equal(isQuickSearchShortcut({ key: 'K', metaKey: true }), true);
    assert.equal(isQuickSearchShortcut({ key: 'k', ctrlKey: true, altKey: true }), false);
    assert.equal(isEscapeKey({ key: 'Escape' }), true);

    // Pilha LIFO de Esc
    const closedOrder: string[] = [];
    const unreg1 = registerWebEscapeHandler(() => closedOrder.push('first'));
    const unreg2 = registerWebEscapeHandler(() => closedOrder.push('second'));
    assert.equal(getRegisteredEscapeHandlerCount(), 2);

    assert.equal(triggerTopWebEscapeHandler(), true);
    assert.deepEqual(closedOrder, ['second']);
    unreg2();
    assert.equal(triggerTopWebEscapeHandler(), true);
    assert.deepEqual(closedOrder, ['second', 'first']);
    unreg1();

    // No Web: Ctrl+K dispara busca rápida
    setMobilePlatform('web');
    let searchTriggered = 0;
    const detachWeb = attachGlobalWebKeyboardListeners({
      onQuickSearch: () => {
        searchTriggered += 1;
      },
    });
    const ev = new window.KeyboardEvent('keydown', { key: 'k', ctrlKey: true });
    window.dispatchEvent(ev);
    assert.equal(searchTriggered, 1);
    detachWeb();

    // No Android: attachGlobalWebKeyboardListeners é noop seguro
    setMobilePlatform('android');
    const detachAndroid = attachGlobalWebKeyboardListeners({
      onQuickSearch: () => {
        searchTriggered += 1;
      },
    });
    window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'k', ctrlKey: true }));
    assert.equal(searchTriggered, 1);
    detachAndroid();
  });

  test('Busca Rápida Global (quickSearch.ts): encontra abas, agentes, campanhas e entidades sem acento', () => {
    const items = searchGlobalQuickItems({
      query: 'cicatrizacao',
      entities: [
        {
          id: 'rit_cic',
          category: 'ritual',
          subCategory: 'Morte 1',
          name: 'Cicatrização',
          bookId: 'livro_base',
          bookTitle: 'Livro Base',
          pageNumber: 125,
          element: 'Morte',
          summary: 'Acelera cura',
          description: 'Cura 3d8+3 PV',
          tags: [],
        },
      ],
      characters: [],
      campaigns: [],
    });
    assert.ok(items.some((i) => i.id === 'ent_rit_cic'));
  });
});

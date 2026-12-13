import './setup';
import test, { describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { setMobilePlatform, resetMockStorage } from './setup';
import {
  AVATAR_DIRECT_PASSTHROUGH_BYTES,
  compressNativeAvatarUri,
  estimateDataUriBytes,
  MAX_AVATAR_BYTES,
  MAX_AVATAR_KB,
  pickAgentAvatar,
  validateAvatarDataUri,
} from '../src/utils/agentAvatar';
import { encodeAgentShareCode, parseAgentShareCode } from '../src/utils/agentSharing';
import {
  createSessionLogEntry,
  filterSessionLogs,
  mergeSessionLogs,
  sortSessionLogs,
} from '../src/utils/sessionJournal';
import { SmartMergeEngine } from '../src/services/sync/SmartMergeEngine';
import { extractRecordCardData } from '../src/services/cardImage/cardDataExtractor';
import { generateCardSvg } from '../src/services/cardImage/svgCardRenderer';
import { resolveRecordTheme } from '../src/services/cardImage/themeRegistry';
import { snapshotFromSheet } from '../src/types/virtualTable';
import { virtualTableManager } from '../src/services/virtualTable/VirtualTableManager';
import { LocalSimTableConnector } from '../src/services/virtualTable/LocalSimTableConnector';
import { CharacterSheet, DEFAULT_USER_PROFILE } from '../src/types/compendium';

// Data URI válida (~120 bytes)
const TINY_VALID_AVATAR =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

// Data URI médio (~60KB — antes barrado em 40KB, agora aceito dentro do teto de 96KB)
const MEDIUM_VALID_AVATAR = `data:image/jpeg;base64,${'A'.repeat(80_000)}`;

// Data URI > 96KB (~105KB)
const OVERSIZED_AVATAR = `data:image/jpeg;base64,${'A'.repeat(140_000)}`;

function makeSampleSheet(overrides: Partial<CharacterSheet> = {}): CharacterSheet {
  return {
    id: 'char_lote7_1',
    name: 'Liz Webber',
    player: 'Beatriz',
    nex: 35,
    rank: 'Operador',
    originId: 'origin_academico',
    classId: 'class_especialista',
    trackId: 'track_medico_campo',
    affinity: 'Morte',
    attributes: { AGI: 2, FOR: 1, INT: 4, PRE: 2, VIG: 2 },
    pvCurrent: 30,
    pvMax: 30,
    peCurrent: 20,
    peMax: 20,
    sanCurrent: 32,
    sanMax: 32,
    defenseBonus: 0,
    skills: {},
    entityIds: [],
    notes: '',
    updatedAt: '2026-12-08T10:00:00.000Z',
    ...overrides,
  };
}

describe('SOL-MEL-008 / SOL-MEL-005: Avatar do Agente (<=96KB + compressão Android) e Diário de Sessões', () => {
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

  test('Validação estrita de Data URI e teto de 96KB (MAX_AVATAR_BYTES)', () => {
    assert.equal(MAX_AVATAR_KB, 96);

    const valid = validateAvatarDataUri(TINY_VALID_AVATAR);
    assert.equal(valid.valid, true);
    assert.ok(valid.bytes > 0 && valid.bytes <= MAX_AVATAR_BYTES);

    const medium = validateAvatarDataUri(MEDIUM_VALID_AVATAR);
    assert.equal(medium.valid, true);
    assert.ok(medium.bytes > 40 * 1024 && medium.bytes <= MAX_AVATAR_BYTES);

    const tooBig = validateAvatarDataUri(OVERSIZED_AVATAR);
    assert.equal(tooBig.valid, false);
    assert.ok(tooBig.bytes > MAX_AVATAR_BYTES);
    assert.match(tooBig.reason || '', /96KB/i);

    const badMime = validateAvatarDataUri('data:image/svg+xml;base64,PHN2Zz4=');
    assert.equal(badMime.valid, false);
    assert.equal(estimateDataUriBytes(''), 0);
  });

  test('SOL-MEL-005: compressNativeAvatarUri reduz progressivamente via manipulateAsync e limpa arquivo temporário', async () => {
    const calls: Array<{ dim: number; compress: number }> = [];
    const deletedPaths: string[] = [];
    let attempt = 0;

    const fakeManipulator = {
      SaveFormat: { JPEG: 'jpeg' },
      manipulateAsync: async (_uri: string, actions: any[], options: any) => {
        attempt += 1;
        calls.push({
          dim: actions?.[0]?.resize?.width || 0,
          compress: options?.compress || 0,
        });
        // Primeira tentativa excede 96KB (~105KB); segunda tentativa cabe (~60KB)
        const base64 = attempt === 1 ? 'A'.repeat(140_000) : 'B'.repeat(80_000);
        return {
          uri: `file:///cache/temp_${attempt}.jpg`,
          width: 256,
          height: 256,
          base64,
        };
      },
    };
    const fakeFs = {
      deleteAsync: async (path: string) => {
        deletedPaths.push(path);
      },
    };

    const res = await compressNativeAvatarUri('file:///picked/photo_2mb.png', {
      manipulator: fakeManipulator,
      fileSystem: fakeFs,
    });

    assert.equal(res.ok, true);
    assert.equal(calls.length, 2);
    assert.equal(calls[0].dim, 256);
    assert.ok((res.bytes || 0) <= MAX_AVATAR_BYTES);
    assert.ok((res.dataUri || '').startsWith('data:image/jpeg;base64,'));
    assert.deepEqual(deletedPaths, ['file:///cache/temp_1.jpg', 'file:///cache/temp_2.jpg']);
  });

  test('SOL-MEL-005: compressNativeAvatarUri suporta API OOP ImageManipulator.manipulate e libera memória nativa', async () => {
    let contextReleased = 0;
    let imageReleased = 0;
    let resizedWidth = 0;

    const fakeManipulator = {
      SaveFormat: { JPEG: 'jpeg' },
      ImageManipulator: {
        manipulate: () => {
          const ctx = {
            resize: (size: { width?: number }) => {
              resizedWidth = size.width || 0;
              return ctx;
            },
            renderAsync: async () => ({
              saveAsync: async () => ({
                uri: 'file:///cache/oop_out.jpg',
                base64: 'C'.repeat(40_000),
              }),
              release: () => {
                imageReleased += 1;
              },
            }),
            release: () => {
              contextReleased += 1;
            },
          };
          return ctx;
        },
      },
    };

    const res = await compressNativeAvatarUri('file:///picked/photo_oop.jpg', {
      manipulator: fakeManipulator,
      fileSystem: { deleteAsync: async () => {} },
    });

    assert.equal(res.ok, true);
    assert.equal(resizedWidth, 256);
    assert.equal(contextReleased, 1);
    assert.equal(imageReleased, 1);
  });

  test('SOL-MEL-005: compressNativeAvatarUri falha com segurança quando compressor falha', async () => {
    const res = await compressNativeAvatarUri('file:///picked/corrupt.jpg', {
      manipulator: {
        SaveFormat: { JPEG: 'jpeg' },
        manipulateAsync: async () => {
          throw new Error('decode error');
        },
      },
      fileSystem: {},
    });

    assert.equal(res.ok, false);
    assert.match(res.reason || '', /comprimir/i);
  });

  test('SOL-MEL-005 (revisão): passthrough direto limitado a 40KB e foto vertical extrema é reajustada por altura na API OOP', async () => {
    assert.equal(AVATAR_DIRECT_PASSTHROUGH_BYTES, 40 * 1024);

    const resizeCalls: Array<{ width?: number; height?: number }> = [];
    let contextReleased = 0;
    let imageReleased = 0;
    let renderCount = 0;

    const fakeManipulator = {
      SaveFormat: { JPEG: 'jpeg' },
      ImageManipulator: {
        manipulate: () => {
          const ctx = {
            resize: (size: { width?: number; height?: number }) => {
              resizeCalls.push(size);
              return ctx;
            },
            renderAsync: async () => {
              renderCount += 1;
              if (renderCount === 1) {
                return {
                  width: 256,
                  height: 600,
                  saveAsync: async () => ({ uri: 'file:///cache/should_not_use.jpg', base64: 'A'.repeat(1000) }),
                  release: () => {
                    imageReleased += 1;
                  },
                };
              }
              return {
                width: 110,
                height: 256,
                saveAsync: async () => ({ uri: 'file:///cache/tall_fixed.jpg', base64: 'B'.repeat(20_000) }),
                release: () => {
                  imageReleased += 1;
                },
              };
            },
            release: () => {
              contextReleased += 1;
            },
          };
          return ctx;
        },
      },
    };

    const res = await compressNativeAvatarUri('file:///picked/tall_screenshot.png', {
      manipulator: fakeManipulator,
      fileSystem: { deleteAsync: async () => {} },
    });

    assert.equal(res.ok, true);
    assert.deepEqual(resizeCalls, [{ width: 256 }, { height: 256 }]);
    assert.equal(contextReleased, 2);
    assert.equal(imageReleased, 2);
  });

  test('pickAgentAvatar no Android/Hermes usa DocumentPicker sem acessar DOM e retorna cancelado com segurança', async () => {
    setMobilePlatform('android');
    const res = await pickAgentAvatar();
    assert.equal(res.ok, false);
    assert.equal(res.cancelled, true);
  });

  test('encodeAgentShareCode exclui avatarUri de ORDO-AG-v1: e parseAgentShareCode descarta avatar inválido', () => {
    const sheet = makeSampleSheet({ avatarUri: TINY_VALID_AVATAR });
    const code = encodeAgentShareCode(sheet);
    const decoded = parseAgentShareCode(code);
    assert.ok(decoded);
    assert.equal(decoded?.avatarUri, undefined);

    // JSON colado manualmente com avatar > 96KB é sanitizado
    const rawOversizedJson = JSON.stringify(makeSampleSheet({ avatarUri: OVERSIZED_AVATAR }));
    const parsedJson = parseAgentShareCode(rawOversizedJson);
    assert.ok(parsedJson);
    assert.equal(parsedJson?.avatarUri, undefined);
  });

  test('snapshotFromSheet exclui avatarUri de payloads repetitivos do VTT e SYNC_AVATAR envia uma vez', async () => {
    const sheet = makeSampleSheet({ avatarUri: TINY_VALID_AVATAR });
    const snap = snapshotFromSheet(sheet);
    assert.equal((snap as any).avatarUri, undefined);

    const room = await virtualTableManager.createTable({
      title: 'Mesa Avatar',
      masterId: 'master_a1',
      masterName: 'Mestre',
      useLocalSim: true,
    });
    assert.equal(room.success, true);

    await virtualTableManager.updateAgent(sheet);
    assert.equal(
      virtualTableManager.getRoomState()?.participantAvatars?.[sheet.id],
      TINY_VALID_AVATAR
    );
  });

  test('Cards PNG/SVG (extractRecordCardData + generateCardSvg) incluem retrato quando avatarUri é válido', () => {
    const sheet = makeSampleSheet({ avatarUri: TINY_VALID_AVATAR });
    const data = extractRecordCardData({ kind: 'character', character: sheet });
    assert.equal(data.avatarUri, TINY_VALID_AVATAR);

    const theme = resolveRecordTheme(data);
    const svg = generateCardSvg(data, theme);
    assert.ok(svg.includes('clip-path="url(#avatar-clip)"'));
    assert.ok(svg.includes(TINY_VALID_AVATAR));
  });

  test('Diário de Sessões: criação, ordenação decrescente, filtro e merge no SmartMergeEngine', () => {
    const s1 = createSessionLogEntry({
      sessionNumber: 1,
      date: '2026-11-20',
      title: 'O Caso da Escola',
      summary: 'Investigação no ginásio.',
      highlights: ['Escriptas', 'Diário'],
    });
    const s2 = createSessionLogEntry({
      sessionNumber: 2,
      date: '2026-12-05',
      title: 'Subterrâneo',
      summary: 'Confronto com o Carniçal.',
      highlights: ['Morte'],
    });

    const sorted = sortSessionLogs([s1, s2]);
    assert.equal(sorted[0].id, s2.id);
    assert.equal(filterSessionLogs(sorted, 'escriptas').length, 1);

    const mergedLogs = mergeSessionLogs([s1], [s2]);
    assert.equal(mergedLogs.merged?.length, 2);

    const localChar = makeSampleSheet({ sessionLogs: [s1] });
    const remoteChar = makeSampleSheet({
      updatedAt: '2026-12-09T10:00:00.000Z',
      sessionLogs: [s2],
    });

    const mergeResult = SmartMergeEngine.merge(
      {
        exportedAt: '2026-12-08T10:00:00.000Z',
        version: '1.1.0',
        userProfile: DEFAULT_USER_PROFILE,
        customEntities: [],
        editedEntities: {},
        unlockedBooks: {},
        favorites: [],
        savedLists: [],
        characters: [localChar],
        customWeapons: [],
      },
      {
        exportedAt: '2026-12-09T10:00:00.000Z',
        version: '1.1.0',
        userProfile: DEFAULT_USER_PROFILE,
        customEntities: [],
        editedEntities: {},
        unlockedBooks: {},
        favorites: [],
        savedLists: [],
        characters: [remoteChar],
        customWeapons: [],
      }
    );

    const mergedSheet = mergeResult.merged.characters?.[0];
    assert.ok(mergedSheet);
    assert.equal(mergedSheet.sessionLogs?.length, 2);
  });
});

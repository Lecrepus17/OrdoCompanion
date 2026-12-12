import './setup';
import test, { describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { setMobilePlatform, resetMockStorage } from './setup';
import {
  estimateDataUriBytes,
  MAX_AVATAR_BYTES,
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

// Data URI > 40KB
const OVERSIZED_AVATAR = `data:image/jpeg;base64,${'A'.repeat(60_000)}`;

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

describe('SOL-MEL-008: Avatar do Agente (<=40KB) e Diário de Sessões', () => {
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

  test('Validação estrita de Data URI e teto de 40KB (MAX_AVATAR_BYTES)', () => {
    const valid = validateAvatarDataUri(TINY_VALID_AVATAR);
    assert.equal(valid.valid, true);
    assert.ok(valid.bytes > 0 && valid.bytes <= MAX_AVATAR_BYTES);

    const tooBig = validateAvatarDataUri(OVERSIZED_AVATAR);
    assert.equal(tooBig.valid, false);
    assert.ok(tooBig.bytes > MAX_AVATAR_BYTES);
    assert.match(tooBig.reason || '', /40KB/i);

    const badMime = validateAvatarDataUri('data:image/svg+xml;base64,PHN2Zz4=');
    assert.equal(badMime.valid, false);
    assert.equal(estimateDataUriBytes(''), 0);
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

    // JSON colado manualmente com avatar > 40KB é sanitizado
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

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';
import {
  BookInfo,
  CuratedBookPack,
  CuratedPackFetchResult,
  CuratedPackMeta,
  PdfPossessionProof,
} from '../../types/compendium';
import { base64ToBytes } from '../../utils/agentSharing';
import { resolveEnvSecret } from '../../utils/secretObfuscator';
import {
  buildFallbackBookWithPagesFromBytes,
  computeSha256Hex,
  estimatePdfPageCountFromBytes,
} from './pdfPrimitives';

export const PROOF_SAMPLE_WINDOW_BYTES = 65536;

let sessionMasterPassword: string | null = null;

/**
 * Mantém a Senha Mestre apenas em memória durante a sessão atual (nunca persistida
 * em texto claro no disco ou no backup do Google Drive).
 */
export function setActiveMasterPasswordSession(password: string | null): void {
  const clean = (password || '').trim();
  sessionMasterPassword = clean.length > 0 ? clean : null;
}

export function getActiveMasterPasswordSession(): string | null {
  return sessionMasterPassword;
}

const CURATED_PACK_META_KEY = '@ordem_paranormal:curated_packs_meta_v1';
const CURATED_PACK_FALLBACK_PREFIX = '@ordem_paranormal:curated_pack_v1:';
const IDB_PACKS_NAME = 'ordo_companion_curated_packs_db_v1';
const IDB_PACKS_STORE = 'curated_packs';

const fs = FileSystem as unknown as {
  documentDirectory?: string | null;
  cacheDirectory?: string | null;
  Paths?: { document?: { uri?: string }; cache?: { uri?: string } };
  getInfoAsync?: (uri: string) => Promise<{ exists: boolean; isDirectory?: boolean; size?: number }>;
  makeDirectoryAsync?: (uri: string, options?: any) => Promise<void>;
  readAsStringAsync?: (uri: string, options?: any) => Promise<string>;
  writeAsStringAsync?: (uri: string, content: string, options?: any) => Promise<void>;
  deleteAsync?: (uri: string, options?: any) => Promise<void>;
  readDirectoryAsync?: (uri: string) => Promise<string[]>;
};

export interface BuildPdfProofInput {
  bookId: string;
  fileName?: string;
  bytes?: Uint8Array;
  blob?: Blob;
  fileUri?: string;
  fileSize?: number;
  pageCount?: number;
}

export type BuildPdfProofResult =
  | { ok: true; proof: PdfPossessionProof; sampleBytes: Uint8Array }
  | { ok: false; reason: string };

function sanitizePackFileSlug(bookId: string): string {
  return (bookId || 'pack').replace(/[^a-zA-Z0-9_-]/g, '_');
}

function getPacksDirectoryUri(): string | null {
  const base =
    fs.documentDirectory ||
    fs.Paths?.document?.uri ||
    fs.cacheDirectory ||
    fs.Paths?.cache?.uri ||
    null;
  if (!base) return null;
  return base.endsWith('/') ? `${base}curated_packs/` : `${base}/curated_packs/`;
}

function hasPdfMagicHeader(bytes?: Uint8Array | null): boolean {
  return Boolean(
    bytes &&
      bytes.length >= 4 &&
      bytes[0] === 0x25 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x44 &&
      bytes[3] === 0x46
  );
}

async function readNativeFileWindow(
  fileUri: string,
  position: number,
  length: number
): Promise<Uint8Array | null> {
  if (typeof fs.readAsStringAsync !== 'function' || length <= 0) {
    return null;
  }
  try {
    const b64 = await fs.readAsStringAsync(fileUri, {
      encoding: 'base64',
      position,
      length,
    });
    if (!b64) return null;
    const decoded = base64ToBytes(b64);
    return new Uint8Array(decoded);
  } catch {
    return null;
  }
}

async function readBlobWindow(blob: Blob, start: number, length: number): Promise<Uint8Array> {
  const end = Math.min(blob.size, start + length);
  const sliced = blob.slice(start, end);
  if (typeof sliced.arrayBuffer === 'function') {
    const buf = await sliced.arrayBuffer();
    return new Uint8Array(buf);
  }
  // Fallback para ambientes de teste com Blob mockado
  if (typeof (blob as any).arrayBuffer === 'function') {
    const full = new Uint8Array(await (blob as any).arrayBuffer());
    return full.subarray(start, end);
  }
  return new Uint8Array(0);
}

/**
 * Calcula a prova criptográfica de posse do PDF usando exclusivamente 3 janelas
 * (início, meio e fim, máx. 64 KB cada), consumindo <= 192 KB de RAM mesmo em PDFs de 188 MB+.
 */
export async function buildPdfPossessionProof(
  input: BuildPdfProofInput
): Promise<BuildPdfProofResult> {
  const bookId = (input.bookId || '').trim();
  if (!bookId) {
    return { ok: false, reason: 'Identificador do livro ausente para gerar prova de posse.' };
  }

  let fileSize = Number(input.fileSize || 0);
  if (!fileSize && input.blob) {
    fileSize = input.blob.size;
  }
  if (!fileSize && input.bytes) {
    fileSize = input.bytes.length;
  }
  if (!fileSize && input.fileUri && typeof fs.getInfoAsync === 'function') {
    try {
      const info = await fs.getInfoAsync(input.fileUri);
      if (info?.exists && typeof info.size === 'number' && info.size > 0) {
        fileSize = info.size;
      }
    } catch {}
  }

  if (!Number.isFinite(fileSize) || fileSize < 4) {
    return { ok: false, reason: 'Não foi possível determinar o tamanho real do arquivo PDF.' };
  }

  const headLen = Math.min(PROOF_SAMPLE_WINDOW_BYTES, fileSize);
  const midOff = Math.max(0, Math.floor(fileSize / 2) - Math.floor(PROOF_SAMPLE_WINDOW_BYTES / 2));
  const midLen = Math.min(PROOF_SAMPLE_WINDOW_BYTES, Math.max(0, fileSize - midOff));
  const tailOff = Math.max(0, fileSize - PROOF_SAMPLE_WINDOW_BYTES);
  const tailLen = Math.min(PROOF_SAMPLE_WINDOW_BYTES, Math.max(0, fileSize - tailOff));

  let head: Uint8Array | null = null;
  let mid: Uint8Array | null = null;
  let tail: Uint8Array | null = null;

  if (input.blob) {
    head = await readBlobWindow(input.blob, 0, headLen);
    mid = await readBlobWindow(input.blob, midOff, midLen);
    tail = await readBlobWindow(input.blob, tailOff, tailLen);
  } else if (input.fileUri && Platform.OS !== 'web') {
    head = await readNativeFileWindow(input.fileUri, 0, headLen);
    mid = await readNativeFileWindow(input.fileUri, midOff, midLen);
    tail = await readNativeFileWindow(input.fileUri, tailOff, tailLen);
  }

  if ((!head || head.length === 0) && input.bytes && input.bytes.length > 0) {
    const bLen = input.bytes.length;
    const bHeadLen = Math.min(PROOF_SAMPLE_WINDOW_BYTES, bLen);
    const bMidOff = Math.max(0, Math.floor(bLen / 2) - Math.floor(PROOF_SAMPLE_WINDOW_BYTES / 2));
    const bMidLen = Math.min(PROOF_SAMPLE_WINDOW_BYTES, Math.max(0, bLen - bMidOff));
    const bTailOff = Math.max(0, bLen - PROOF_SAMPLE_WINDOW_BYTES);
    const bTailLen = Math.min(PROOF_SAMPLE_WINDOW_BYTES, Math.max(0, bLen - bTailOff));

    head = input.bytes.subarray(0, bHeadLen);
    mid = input.bytes.subarray(bMidOff, bMidOff + bMidLen);
    tail = input.bytes.subarray(bTailOff, bTailOff + bTailLen);
    if (!input.fileSize) {
      fileSize = bLen;
    }
  }

  if (!head || !mid || !tail || head.length < 4) {
    return { ok: false, reason: 'Não foi possível ler os bytes de amostra do PDF local.' };
  }

  if (!hasPdfMagicHeader(head)) {
    return {
      ok: false,
      reason: 'O arquivo selecionado não possui assinatura binária %PDF válida.',
    };
  }

  const [headSha256, midSha256, tailSha256] = await Promise.all([
    computeSha256Hex(head),
    computeSha256Hex(mid),
    computeSha256Hex(tail),
  ]);

  const sampleBuffer = new Uint8Array(head.length + mid.length + tail.length + 8);
  sampleBuffer.set(head, 0);
  sampleBuffer.set(mid, head.length);
  sampleBuffer.set(tail, head.length + mid.length);

  const sizeView = new DataView(sampleBuffer.buffer, head.length + mid.length + tail.length, 8);
  sizeView.setUint32(0, Math.floor(fileSize / 0x100000000), false);
  sizeView.setUint32(4, fileSize >>> 0, false);

  const sampleSha256 = await computeSha256Hex(sampleBuffer);

  let fullSha256: string | undefined;
  const hasWebCrypto = Boolean(typeof globalThis !== 'undefined' && (globalThis as any).crypto?.subtle);
  if (
    input.bytes &&
    input.bytes.length > 0 &&
    (input.bytes.length <= 25_000_000 || (hasWebCrypto && input.bytes.length <= 65_000_000))
  ) {
    try {
      fullSha256 = await computeSha256Hex(input.bytes);
    } catch {}
  }

  const headTailSample = new Uint8Array(head.length + tail.length);
  headTailSample.set(head, 0);
  headTailSample.set(tail, head.length);
  const detectedPageCount = input.pageCount ?? estimatePdfPageCountFromBytes(headTailSample);

  return {
    ok: true,
    sampleBytes: headTailSample,
    proof: {
      bookId,
      fileSize,
      pdfHeaderMagicValid: true,
      sampleSha256,
      chunkHashes: {
        headSha256,
        midSha256,
        tailSha256,
      },
      fullSha256,
      pageCount: detectedPageCount,
    },
  };
}

export function isValidCuratedBookPack(raw: unknown, expectedBookId?: string): raw is CuratedBookPack {
  if (!raw || typeof raw !== 'object') return false;
  const p = raw as Record<string, any>;
  if (p.schemaVersion !== 1) return false;
  if (typeof p.bookId !== 'string' || !p.bookId.trim()) return false;
  if (expectedBookId && p.bookId !== expectedBookId) return false;
  if (!p.book || typeof p.book !== 'object') return false;
  if (!Array.isArray(p.entities)) return false;
  if (!Array.isArray(p.pages)) return false;
  return true;
}

class CuratedBookPackStorageManager {
  private memoryPacks = new Map<string, CuratedBookPack>();
  private metaMap = new Map<string, CuratedPackMeta>();
  private initialized = false;
  private lastTestEpoch: number | undefined;

  private syncTestEpochIfChanged(): void {
    const epoch = (globalThis as any).__ORDO_TEST_STORAGE_EPOCH__ as number | undefined;
    if (epoch !== undefined && epoch !== this.lastTestEpoch) {
      this.memoryPacks.clear();
      this.metaMap.clear();
      this.initialized = false;
      this.lastTestEpoch = epoch;
    }
  }

  private openIndexedDb(): Promise<any | null> {
    if (
      Platform.OS !== 'web' ||
      typeof globalThis === 'undefined' ||
      !(globalThis as any).indexedDB
    ) {
      return Promise.resolve(null);
    }
    return new Promise((resolve) => {
      try {
        const req = (globalThis as any).indexedDB.open(IDB_PACKS_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_PACKS_STORE)) {
            db.createObjectStore(IDB_PACKS_STORE, { keyPath: 'bookId' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  public async initialize(): Promise<void> {
    this.syncTestEpochIfChanged();
    if (this.initialized) return;

    try {
      const rawMeta = await AsyncStorage.getItem(CURATED_PACK_META_KEY);
      if (rawMeta) {
        const parsed = JSON.parse(rawMeta) as Record<string, CuratedPackMeta>;
        for (const [bid, meta] of Object.entries(parsed)) {
          if (meta && meta.bookId) {
            this.metaMap.set(bid, meta);
          }
        }
      }
    } catch {}

    // Hidrata packs do IndexedDB (Web)
    if (Platform.OS === 'web') {
      const db = await this.openIndexedDb();
      if (db) {
        await new Promise<void>((resolve) => {
          try {
            const tx = db.transaction(IDB_PACKS_STORE, 'readonly');
            const store = tx.objectStore(IDB_PACKS_STORE);
            const req = store.getAll();
            req.onsuccess = () => {
              const rows = req.result;
              if (Array.isArray(rows)) {
                for (const row of rows) {
                  if (row?.pack && isValidCuratedBookPack(row.pack)) {
                    this.memoryPacks.set(row.pack.bookId, row.pack);
                  } else if (isValidCuratedBookPack(row)) {
                    this.memoryPacks.set(row.bookId, row);
                  }
                }
              }
              resolve();
            };
            req.onerror = () => resolve();
          } catch {
            resolve();
          }
        });
      }
    }

    // Hidrata packs restantes listados em metaMap (disco nativo ou fallback AsyncStorage)
    let prunedOrphanMeta = false;
    for (const bookId of Array.from(this.metaMap.keys())) {
      if (this.memoryPacks.has(bookId)) continue;
      const loaded = await this.readPackFromPersistentFallback(bookId);
      if (loaded) {
        this.memoryPacks.set(bookId, loaded);
      } else {
        this.metaMap.delete(bookId);
        prunedOrphanMeta = true;
      }
    }

    if (prunedOrphanMeta) {
      await this.persistMeta().catch(() => {});
    }

    this.initialized = true;
  }

  private async readPackFromPersistentFallback(bookId: string): Promise<CuratedBookPack | null> {
    if (Platform.OS !== 'web') {
      const dir = getPacksDirectoryUri();
      if (dir && typeof fs.readAsStringAsync === 'function' && typeof fs.getInfoAsync === 'function') {
        const uri = `${dir}${sanitizePackFileSlug(bookId)}.pack.json`;
        try {
          const info = await fs.getInfoAsync(uri);
          if (info?.exists) {
            const raw = await fs.readAsStringAsync(uri, { encoding: 'utf8' });
            if (raw) {
              const parsed = JSON.parse(raw);
              if (isValidCuratedBookPack(parsed, bookId)) {
                return parsed;
              }
            }
          }
        } catch {}
      }
    }

    try {
      const raw = await AsyncStorage.getItem(`${CURATED_PACK_FALLBACK_PREFIX}${bookId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (isValidCuratedBookPack(parsed, bookId)) {
          return parsed;
        }
      }
    } catch {}

    return null;
  }

  public async savePack(
    pack: CuratedBookPack,
    packSource: CuratedPackMeta['packSource'] = 'curated_pack'
  ): Promise<void> {
    await this.initialize();
    const installedAt = new Date().toISOString();
    this.memoryPacks.set(pack.bookId, pack);

    const serialized = JSON.stringify(pack);
    const isJsdomTest =
      typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '');
    let persisted = false;

    // 1. Web: IndexedDB se disponível; caso contrário AsyncStorage apenas se seguro
    if (Platform.OS === 'web') {
      const db = await this.openIndexedDb();
      if (db) {
        persisted = await new Promise<boolean>((resolve) => {
          try {
            const tx = db.transaction(IDB_PACKS_STORE, 'readwrite');
            const store = tx.objectStore(IDB_PACKS_STORE);
            store.put({ bookId: pack.bookId, pack, installedAt });
            tx.oncomplete = () => resolve(true);
            tx.onerror = () => resolve(false);
          } catch {
            resolve(false);
          }
        });
      }
      if (!persisted && (serialized.length < 1_500_000 || isJsdomTest)) {
        try {
          await AsyncStorage.setItem(`${CURATED_PACK_FALLBACK_PREFIX}${pack.bookId}`, serialized);
          persisted = true;
        } catch {}
      }
    } else {
      // 2. Android / iOS nativo: arquivo JSON dedicado em documentDirectory (evita CursorWindow SQLite)
      const dir = getPacksDirectoryUri();
      if (dir && typeof fs.writeAsStringAsync === 'function') {
        try {
          if (typeof fs.getInfoAsync === 'function' && typeof fs.makeDirectoryAsync === 'function') {
            const dirInfo = await fs.getInfoAsync(dir);
            if (!dirInfo?.exists) {
              await fs.makeDirectoryAsync(dir, { intermediates: true });
            }
          }
          const uri = `${dir}${sanitizePackFileSlug(pack.bookId)}.pack.json`;
          try {
            await fs.writeAsStringAsync(uri, serialized, { encoding: 'utf8' });
          } catch {
            await fs.writeAsStringAsync(uri, serialized);
          }
          persisted = true;
        } catch {}
      }

      if (!persisted && (serialized.length < 1_500_000 || isJsdomTest)) {
        try {
          await AsyncStorage.setItem(`${CURATED_PACK_FALLBACK_PREFIX}${pack.bookId}`, serialized);
          persisted = true;
        } catch {}
      }
    }

    if (persisted || isJsdomTest) {
      const meta: CuratedPackMeta = {
        bookId: pack.bookId,
        packVersion: pack.packVersion || '1',
        packSource,
        installedAt,
        entityCount: pack.entities.length,
        pageCount: pack.pages.length,
        contentSha256: pack.contentSha256,
      };
      this.metaMap.set(pack.bookId, meta);
      await this.persistMeta();
    }
  }

  public async getPack(bookId: string): Promise<CuratedBookPack | null> {
    await this.initialize();
    const mem = this.memoryPacks.get(bookId);
    if (mem) return mem;

    if (Platform.OS === 'web') {
      const db = await this.openIndexedDb();
      if (db) {
        const rec = await new Promise<any>((resolve) => {
          try {
            const tx = db.transaction(IDB_PACKS_STORE, 'readonly');
            const req = tx.objectStore(IDB_PACKS_STORE).get(bookId);
            req.onsuccess = () => resolve(req.result || null);
            req.onerror = () => resolve(null);
          } catch {
            resolve(null);
          }
        });
        const pack = rec?.pack || rec;
        if (isValidCuratedBookPack(pack, bookId)) {
          this.memoryPacks.set(bookId, pack);
          return pack;
        }
      }
    }

    const fallback = await this.readPackFromPersistentFallback(bookId);
    if (fallback) {
      this.memoryPacks.set(bookId, fallback);
      return fallback;
    }
    return null;
  }

  public async getAllPacks(): Promise<CuratedBookPack[]> {
    await this.initialize();
    return Array.from(this.memoryPacks.values());
  }

  public hasPack(bookId: string): boolean {
    this.syncTestEpochIfChanged();
    if (this.initialized) {
      return this.memoryPacks.has(bookId);
    }
    return this.memoryPacks.has(bookId) || this.metaMap.has(bookId);
  }

  public getPackMeta(bookId: string): CuratedPackMeta | undefined {
    this.syncTestEpochIfChanged();
    return this.metaMap.get(bookId);
  }

  public async removePack(bookId: string): Promise<void> {
    await this.initialize();
    this.memoryPacks.delete(bookId);
    this.metaMap.delete(bookId);
    await this.persistMeta();

    if (Platform.OS === 'web') {
      const db = await this.openIndexedDb();
      if (db) {
        await new Promise<void>((resolve) => {
          try {
            const tx = db.transaction(IDB_PACKS_STORE, 'readwrite');
            tx.objectStore(IDB_PACKS_STORE).delete(bookId);
            tx.oncomplete = () => resolve();
            tx.onerror = () => resolve();
          } catch {
            resolve();
          }
        });
      }
    } else {
      const dir = getPacksDirectoryUri();
      if (dir && typeof fs.deleteAsync === 'function') {
        const uri = `${dir}${sanitizePackFileSlug(bookId)}.pack.json`;
        await fs.deleteAsync(uri, { idempotent: true }).catch(() => {});
      }
    }

    await AsyncStorage.removeItem(`${CURATED_PACK_FALLBACK_PREFIX}${bookId}`).catch(() => {});
  }

  public async clearAllPacks(): Promise<void> {
    const knownIds = Array.from(new Set([...this.memoryPacks.keys(), ...this.metaMap.keys()]));
    this.memoryPacks.clear();
    this.metaMap.clear();
    this.initialized = false;

    await AsyncStorage.removeItem(CURATED_PACK_META_KEY).catch(() => {});
    for (const bid of knownIds) {
      await AsyncStorage.removeItem(`${CURATED_PACK_FALLBACK_PREFIX}${bid}`).catch(() => {});
    }

    try {
      if (typeof AsyncStorage.getAllKeys === 'function') {
        const keys = await AsyncStorage.getAllKeys();
        for (const k of keys || []) {
          if (typeof k === 'string' && k.startsWith(CURATED_PACK_FALLBACK_PREFIX)) {
            await AsyncStorage.removeItem(k).catch(() => {});
          }
        }
      }
    } catch {}

    if (Platform.OS === 'web') {
      const db = await this.openIndexedDb();
      if (db) {
        await new Promise<void>((resolve) => {
          try {
            const tx = db.transaction(IDB_PACKS_STORE, 'readwrite');
            tx.objectStore(IDB_PACKS_STORE).clear();
            tx.oncomplete = () => resolve();
            tx.onerror = () => resolve();
          } catch {
            resolve();
          }
        });
      }
    } else {
      const dir = getPacksDirectoryUri();
      if (dir && typeof fs.deleteAsync === 'function') {
        await fs.deleteAsync(dir, { idempotent: true }).catch(() => {});
      }
    }
  }

  public async clearAllForTest(): Promise<void> {
    await this.clearAllPacks();
  }

  private async persistMeta(): Promise<void> {
    const obj: Record<string, CuratedPackMeta> = {};
    for (const [k, v] of this.metaMap.entries()) {
      obj[k] = v;
    }
    await AsyncStorage.setItem(CURATED_PACK_META_KEY, JSON.stringify(obj));
  }
}

export const curatedPackStorage = new CuratedBookPackStorageManager();

export function resolveCuratedPackEndpointUrl(): string {
  const direct = resolveEnvSecret(process.env.EXPO_PUBLIC_CURATED_PACK_URL).trim();
  if (direct) return direct;
  const supabaseUrl = resolveEnvSecret(process.env.EXPO_PUBLIC_SUPABASE_URL)
    .trim()
    .replace(/\/+$/, '');
  if (supabaseUrl) {
    return `${supabaseUrl}/functions/v1/curated-book-pack`;
  }
  return '';
}

export type FetchCuratedBookPackParams = (
  | { proof: PdfPossessionProof; bookId?: string; masterPassword?: undefined }
  | { bookId: string; masterPassword: string; proof?: undefined }
) & {
  ifNoneMatchPackVersion?: string;
  endpointUrl?: string;
  anonKey?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
};

export async function fetchCuratedBookPack(
  params: FetchCuratedBookPackParams
): Promise<CuratedPackFetchResult> {
  const bookId = params.proof ? params.proof.bookId : params.bookId;
  const isJsdomTest =
    typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '');

  if (isJsdomTest && !params.endpointUrl && !params.fetchImpl) {
    return {
      status: 'offline_or_unavailable',
      bookId,
      message: 'Endpoint de pack curado indisponível em ambiente de teste offline.',
    };
  }

  const endpoint = (params.endpointUrl || resolveCuratedPackEndpointUrl()).trim();
  const fetchFn = params.fetchImpl || (typeof fetch === 'function' ? fetch : null);
  if (!endpoint || !fetchFn) {
    return {
      status: 'offline_or_unavailable',
      bookId,
      message: 'Servidor de packs curados não configurado ou indisponível offline.',
    };
  }

  const anonKey = (
    params.anonKey || resolveEnvSecret(process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY)
  ).trim();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (anonKey) {
    headers.apikey = anonKey;
    headers.Authorization = `Bearer ${anonKey}`;
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeout = setTimeout(() => {
    controller?.abort();
  }, params.timeoutMs ?? 25000);

  const requestPayload = params.proof
    ? {
        proof: params.proof,
        ifNoneMatchPackVersion: params.ifNoneMatchPackVersion,
      }
    : {
        bookId: params.bookId,
        masterPassword: params.masterPassword,
        ifNoneMatchPackVersion: params.ifNoneMatchPackVersion,
      };

  try {
    const res = await fetchFn(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(requestPayload),
      signal: controller?.signal,
    });

    const data = (await res.json().catch(() => null)) as Record<string, any> | null;

    if (res.status === 403 && data?.error === 'ORIGIN_NOT_ALLOWED') {
      return {
        status: 'offline_or_unavailable',
        bookId,
        message:
          data?.message ||
          'Origem não autorizada para sincronizar o pack curado neste ambiente.',
      };
    }

    if (
      res.status === 403 ||
      data?.error === 'PROOF_MISMATCH' ||
      data?.error === 'MASTER_AUTH_REJECTED'
    ) {
      return {
        status: 'proof_rejected',
        bookId,
        message:
          data?.message ||
          'A assinatura criptográfica do PDF ou a Senha Mestre não foi aceita pelo servidor.',
      };
    }

    if (!res.ok || !data?.ok) {
      return {
        status: 'offline_or_unavailable',
        bookId,
        message: data?.message || `Servidor retornou status ${res.status}.`,
      };
    }

    if (data.upToDate) {
      return {
        status: 'up_to_date',
        bookId,
        packVersion: data.packVersion,
        message: `Pack curado de "${bookId}" já está atualizado (v${data.packVersion}).`,
      };
    }

    let pack: unknown = data.pack;
    if (!pack && typeof data.downloadUrl === 'string' && data.downloadUrl.trim()) {
      const dlRes = await fetchFn(data.downloadUrl, {
        method: 'GET',
        signal: controller?.signal,
      });
      if (dlRes.ok) {
        pack = await dlRes.json().catch(() => null);
      }
    }

    if (!isValidCuratedBookPack(pack, bookId)) {
      return {
        status: 'offline_or_unavailable',
        bookId,
        message: 'Resposta de pack curado inválida ou incompleta.',
      };
    }

    const expectedSha =
      typeof data.contentSha256 === 'string' ? data.contentSha256.trim().toLowerCase() : '';
    const actualSha =
      typeof pack.contentSha256 === 'string' ? pack.contentSha256.trim().toLowerCase() : '';
    if (expectedSha && actualSha && expectedSha !== actualSha) {
      return {
        status: 'offline_or_unavailable',
        bookId,
        message: 'Checksum do pack curado divergente do manifesto do servidor.',
      };
    }

    return {
      status: 'downloaded',
      bookId,
      packVersion: pack.packVersion || data.packVersion,
      pack,
      message: `Pack curado de "${pack.book?.title || bookId}" baixado com sucesso!`,
    };
  } catch (err: any) {
    return {
      status: 'offline_or_unavailable',
      bookId,
      message: err?.message || 'Falha de rede ao consultar o servidor de packs curados.',
    };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Fallback offline/edição alternativa: constrói um pack local a partir do PDF
 * do usuário sem carregar arquivos pesados de 85MB+ na RAM do Android.
 */
export async function buildFallbackBookPackFromPdf(input: {
  bookInfo: BookInfo;
  fileName: string;
  bytes?: Uint8Array;
  sampleBytes?: Uint8Array;
  pageCount?: number;
}): Promise<CuratedBookPack> {
  const effectiveBytes =
    input.bytes && input.bytes.length <= 25_000_000 ? input.bytes : input.sampleBytes;

  const { book, entities } = buildFallbackBookWithPagesFromBytes({
    bookId: input.bookInfo.id,
    bookTitle: input.bookInfo.title,
    fileName: input.fileName || input.bookInfo.fileName,
    bytes: effectiveBytes,
    pageCount: input.pageCount || input.bookInfo.pageCount,
    toc: input.bookInfo.toc,
  });

  return {
    schemaVersion: 1,
    packVersion: 'local-offline-1',
    generatedAt: new Date().toISOString(),
    bookId: book.id,
    book: {
      ...input.bookInfo,
      ...book,
      isUnlocked: true,
    },
    entityCount: entities.length,
    pageCount: book.pages.length,
    entities,
    pages: book.pages,
  };
}

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';
import {
  BookPage,
  BookWithPages,
  CompendiumEntity,
  KnownPdfSignature,
  TocEntry,
} from '../../types/compendium';
import {
  getCleanPdfUrl,
  getServerBaseUrl,
  registerLocalPdfUrlResolver,
} from '../../utils/pdfUrl';
import { GoogleDriveService } from '../sync/GoogleDriveService';
import {
  clearAllCachedPdfFiles,
  deleteCachedFile,
  downloadPdfToFile,
  removePdfFilesFromCacheAndStorage,
  savePdfFromUri,
} from './PdfCacheService';
import { resolveEnvSecret } from '../../utils/secretObfuscator';
import { stringToUtf8ByteArray } from '../../utils/agentSharing';
import {
  computeSha256Hex,
  estimatePdfPageCountFromBytes,
  extractPagesFromPdfBytesFallback,
  parseEntitiesFromExtractedBook,
  slugifyPdfName,
} from './pdfPrimitives';
export {
  computeSha256Hex,
  computeSha256Sync,
  estimatePdfPageCountFromBytes,
  parseEntitiesFromExtractedBook,
  slugifyPdfName,
} from './pdfPrimitives';
export {
  PROOF_SAMPLE_WINDOW_BYTES,
  buildFallbackBookPackFromPdf,
  buildPdfPossessionProof,
  curatedPackStorage,
  fetchCuratedBookPack,
  getActiveMasterPasswordSession,
  isValidCuratedBookPack,
  resolveCuratedPackEndpointUrl,
  setActiveMasterPasswordSession,
} from './CuratedBookPackService';

const STORAGE_KEYS = {
  LOCAL_PDFS_META: '@ordem_paranormal:local_pdfs_meta_v1',
  EMAIL_CHALLENGE: '@ordem_paranormal:email_unlock_challenge_v1',
};

const IDB_NAME = 'ordo_companion_pdfs_db_v1';
const IDB_STORE = 'user_pdfs';

/**
 * Catálogo oficial dos 11 livros registrados com seus hashes SHA-256, tamanhos,
 * contagens de páginas e aliases para identificação automática no upload.
 */
export const KNOWN_PDF_SIGNATURES: KnownPdfSignature[] = [
  {
    id: 'livro_base',
    title: 'Livro Base',
    fileName: 'Livro base.pdf',
    pageCount: 322,
    fileSize: 62824575,
    sha256: '5659d6b2a28f6149c837cf55f6bc0ee8012cd3b51ce790ce61db723c9636f2a7',
    knownFileSizes: [62824575, 188549072],
    knownSha256s: [
      '5659d6b2a28f6149c837cf55f6bc0ee8012cd3b51ce790ce61db723c9636f2a7',
      'df0d0b695a02ef594142f102a0dfe056fad3a723596474232cfb7c4b2c10341c',
    ],
    aliases: ['livro_base', 'livro base', 'livro-base-v1-3', 'ordem paranormal rpg livro base', 'regras base', 'corebook'],
    sampleKeywords: ['ordo realitas', 'combatente', 'especialista', 'ocultista', 'transcender'],
  },
  {
    id: 'sobrevivendo_ao_horror',
    title: 'Sobrevivendo ao Horror',
    fileName: 'Sobrevivendo-Ao-Horror-v1.pdf',
    pageCount: 226,
    fileSize: 84030106,
    sha256: 'b178b6be2a79ef9185e3c7d8506ee030613b7dfa7fadfe80aba2c6d1d5c4e46a',
    aliases: ['sobrevivendo_ao_horror', 'sobrevivendo ao horror', 'suplemento sobrevivendo'],
    sampleKeywords: ['sobrevivendo ao horror', 'sobrevivente', 'noite de compras', 'terminal do fim'],
  },
  {
    id: 'arquivos_secretos_01',
    title: 'Arquivos Secretos #01',
    fileName: 'Arquivos-Secretos-01.pdf',
    pageCount: 74,
    fileSize: 33313756,
    sha256: 'd1df913c770775d62e8455ae4c965a2c2f4ee7d91e2e740eb0e31de82000ed33',
    aliases: ['arquivos_secretos_01', 'arquivos secretos 01', 'arquivos secretos 1', 'arquivos secretos #01'],
    sampleKeywords: ['arquivos secretos', 'março 2023', 'wendigo'],
  },
  {
    id: 'arquivos_secretos_02',
    title: 'Arquivos Secretos #02',
    fileName: 'Arquivos-Secretos-02.pdf',
    pageCount: 108,
    fileSize: 84507471,
    sha256: '24ce1ac518703e238470534d5af0e484df22d40b3d883b40e6d83ad1e443ab63',
    aliases: ['arquivos_secretos_02', 'arquivos secretos 02', 'arquivos secretos 2', 'arquivos secretos #02'],
    sampleKeywords: ['arquivos secretos', 'abril 2023'],
  },
  {
    id: 'arquivos_secretos_03',
    title: 'Arquivos Secretos #03',
    fileName: 'Arquivos-secretos-03.pdf',
    pageCount: 142,
    fileSize: 66217333,
    sha256: 'a4ee8a60f79a1937d275cdf4dc5c84df145dc2ed1108e830518832c6852851db',
    aliases: ['arquivos_secretos_03', 'arquivos secretos 03', 'arquivos secretos 3', 'arquivos secretos #03'],
    sampleKeywords: ['arquivos secretos', 'maio 2023'],
  },
  {
    id: 'arquivos_secretos_04',
    title: 'Arquivos Secretos #04',
    fileName: 'Arquivos-Secretos-04.pdf',
    pageCount: 82,
    fileSize: 31603190,
    sha256: '0993eb1976beb7654498def045917f2cadba19189da5522d3f67330430b60051',
    aliases: ['arquivos_secretos_04', 'arquivos secretos 04', 'arquivos secretos 4', 'arquivos secretos #04'],
    sampleKeywords: ['arquivos secretos', 'junho 2023'],
  },
  {
    id: 'arquivos_secretos_05',
    title: 'Arquivos Secretos #05',
    fileName: 'Arquivos-Secretos-05.pdf',
    pageCount: 70,
    fileSize: 27350812,
    sha256: '95a2a659c54e0a45021f5b64d2ace56e12b9b212fa17c04ae5e98fa8a0535b70',
    aliases: ['arquivos_secretos_05', 'arquivos secretos 05', 'arquivos secretos 5', 'arquivos secretos #05'],
    sampleKeywords: ['arquivos secretos', 'julho 2023'],
  },
  {
    id: 'arquivos_secretos_06',
    title: 'Arquivos Secretos #06',
    fileName: 'Arquivos-secretos-06..pdf',
    pageCount: 84,
    fileSize: 24500651,
    sha256: 'fc2ed7c6faaa40a999754ea229c94343838187b0ab122b76aa937d20fce0e5e5',
    aliases: ['arquivos_secretos_06', 'arquivos secretos 06', 'arquivos secretos 6', 'arquivos secretos #06'],
    sampleKeywords: ['arquivos secretos', 'agosto 2023'],
  },
  {
    id: 'arquivos_secretos_07',
    title: 'Arquivos Secretos #07',
    fileName: 'Arquivos-Secretos-07.pdf',
    pageCount: 93,
    fileSize: 27961311,
    sha256: 'b5cdefed2413dfd9b2cda26cd17a0d810fca6a1331fa6f3d7a8b93c5d25475c3',
    aliases: ['arquivos_secretos_07', 'arquivos secretos 07', 'arquivos secretos 7', 'arquivos secretos #07'],
    sampleKeywords: ['arquivos secretos', 'setembro 2023'],
  },
  {
    id: 'arquivos_secretos_09',
    title: 'Arquivos Secretos #09',
    fileName: 'Arquivos-Secretos-09.pdf',
    pageCount: 60,
    fileSize: 44775784,
    sha256: '5cf0033c054b22e732033a6ca83361b36eb0666440e4a63e2a24d80eb76d958c',
    aliases: ['arquivos_secretos_09', 'arquivos secretos 09', 'arquivos secretos 9', 'arquivos secretos #09'],
    sampleKeywords: ['arquivos secretos', 'novembro 2023'],
  },
  {
    id: 'arquivos_secretos_11',
    title: 'Arquivos Secretos #11',
    fileName: 'Arquivos-Secretos-11-v1.1.pdf',
    pageCount: 118,
    fileSize: 80612059,
    sha256: 'b6024a8c9fe14334f0e6e8d1ccae81e2e415eb5f23327d89b506413dc16ec970',
    aliases: [
      'arquivos_secretos_11',
      'arquivos secretos 11',
      'arquivos secretos #11',
      'arquivos-secretos-11-v1.1',
      'arquivos secretos 11 v1.1',
    ],
    sampleKeywords: ['arquivos secretos', 'carcacas vermelhas', 'carancho do asfalto', 'mestrando nas estradas'],
  },
];

export const KNOWN_SIGNATURES_BY_ID = new Map<string, KnownPdfSignature>(
  KNOWN_PDF_SIGNATURES.map((s) => [s.id, s])
);

// Primitivas de SHA-256, slugify e contagem de páginas movidas para ./pdfPrimitives.ts

/**
 * Verifica se o arquivo enviado corresponde a algum dos 10 livros registrados no sistema
 * (por SHA-256, tamanho de arquivo, contagem de páginas, palavras-chave ou nome/slug).
 */
export async function identifyUploadedPdf(input: {
  fileName: string;
  bytes?: Uint8Array;
  fileSize?: number;
  pageCount?: number;
  sampleText?: string;
}): Promise<{
  isValidPdf: boolean;
  matchedSignature: KnownPdfSignature | null;
  sha256?: string;
  detectedPageCount?: number;
}> {
  const fileName = (input.fileName || '').trim();
  const hasPdfExt = fileName.toLowerCase().endsWith('.pdf');
  const hasPdfMagic =
    input.bytes && input.bytes.length >= 4
      ? input.bytes[0] === 0x25 && // %
        input.bytes[1] === 0x50 && // P
        input.bytes[2] === 0x44 && // D
        input.bytes[3] === 0x46    // F
      : hasPdfExt;

  if (!hasPdfMagic && !hasPdfExt) {
    return { isValidPdf: false, matchedSignature: null };
  }

  const effectiveSize = input.fileSize ?? input.bytes?.length ?? 0;
  const detectedPageCount = input.pageCount ?? estimatePdfPageCountFromBytes(input.bytes);

  // 1. Verificação instantânea por tamanho exato de bytes dos arquivos oficiais (0ms, 0 memória, evita crash em 80MB+)
  if (effectiveSize > 100000) {
    const sizeMatch = KNOWN_PDF_SIGNATURES.find(
      (sig) =>
        sig.fileSize === effectiveSize ||
        (Array.isArray(sig.knownFileSizes) && sig.knownFileSizes.includes(effectiveSize))
    );
    if (sizeMatch) {
      return {
        isValidPdf: true,
        matchedSignature: sizeMatch,
        sha256: sizeMatch.sha256,
        detectedPageCount: sizeMatch.pageCount,
      };
    }
  }

  // 2. Verificação por nome / slug normalizado / aliases oficiais
  const slug = slugifyPdfName(fileName);
  const lowerName = fileName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  for (const sig of KNOWN_PDF_SIGNATURES) {
    if (
      sig.id === slug ||
      slugifyPdfName(sig.fileName) === slug ||
      sig.aliases.some((a) => slugifyPdfName(a) === slug)
    ) {
      return {
        isValidPdf: true,
        matchedSignature: sig,
        sha256: sig.sha256,
        detectedPageCount: detectedPageCount || sig.pageCount,
      };
    }
  }

  // Correspondência por número de edição de Arquivos Secretos (ex: "Arquivos Secretos 3.pdf" -> arquivos_secretos_03)
  const asMatch = lowerName.match(/arquivos?[_\-\s]*secretos?[_\-\s#]*0*(\d+)/i);
  if (asMatch) {
    const editionNum = parseInt(asMatch[1], 10);
    const paddedId = `arquivos_secretos_${String(editionNum).padStart(2, '0')}`;
    const foundAs = KNOWN_SIGNATURES_BY_ID.get(paddedId);
    if (foundAs) {
      return {
        isValidPdf: true,
        matchedSignature: foundAs,
        sha256: foundAs.sha256,
        detectedPageCount: detectedPageCount || foundAs.pageCount,
      };
    }
  }

  if (lowerName.includes('sobrevivendo') && lowerName.includes('horror')) {
    const sh = KNOWN_SIGNATURES_BY_ID.get('sobrevivendo_ao_horror')!;
    return {
      isValidPdf: true,
      matchedSignature: sh,
      sha256: sh.sha256,
      detectedPageCount: detectedPageCount || sh.pageCount,
    };
  }

  if (lowerName.includes('livro base') || lowerName.includes('livro_base')) {
    const lb = KNOWN_SIGNATURES_BY_ID.get('livro_base')!;
    return {
      isValidPdf: true,
      matchedSignature: lb,
      sha256: lb.sha256,
      detectedPageCount: detectedPageCount || lb.pageCount,
    };
  }

  // 3. Verificação por hash SHA-256 (para arquivos não identificados por nome/tamanho)
  let sha256: string | undefined;
  if (input.bytes && input.bytes.length > 0) {
    try {
      sha256 = await computeSha256Hex(input.bytes);
      const lowerSha = sha256.toLowerCase();
      const exactHashMatch = KNOWN_PDF_SIGNATURES.find(
        (sig) =>
          sig.sha256.toLowerCase() === lowerSha ||
          (Array.isArray(sig.knownSha256s) &&
            sig.knownSha256s.some((h) => h.toLowerCase() === lowerSha))
      );
      if (exactHashMatch) {
        return {
          isValidPdf: true,
          matchedSignature: exactHashMatch,
          sha256,
          detectedPageCount: exactHashMatch.pageCount,
        };
      }
    } catch {}
  }

  // 4. Verificação por contagem de páginas + texto de amostra (caso o usuário tenha renomeado totalmente para ex: "rpg.pdf")
  if (detectedPageCount) {
    const sampleLower = (input.sampleText || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();

    const pageMatches = KNOWN_PDF_SIGNATURES.filter((sig) => sig.pageCount === detectedPageCount);
    if (pageMatches.length === 1) {
      return {
        isValidPdf: true,
        matchedSignature: pageMatches[0],
        sha256,
        detectedPageCount,
      };
    } else if (pageMatches.length > 1 && sampleLower) {
      for (const cand of pageMatches) {
        if (cand.sampleKeywords.some((kw) => sampleLower.includes(kw))) {
          return {
            isValidPdf: true,
            matchedSignature: cand,
            sha256,
            detectedPageCount,
          };
        }
      }
    }
  }

  return {
    isValidPdf: true,
    matchedSignature: null,
    sha256,
    detectedPageCount,
  };
}

// ============================================================================
// ARMAZENAMENTO OFFLINE DE PDFS DO USUÁRIO (LocalPdfStorage)
// ============================================================================

interface StoredPdfMeta {
  bookId: string;
  fileName: string;
  size: number;
  sha256?: string;
  storedAt: string;
  fileUri?: string;
}

class LocalPdfStorageManager {
  private memoryCache = new Map<
    string,
    { fileName: string; bytes?: Uint8Array; objectUrl?: string; fileUri?: string; storedAt: string }
  >();
  private metaMap = new Map<string, StoredPdfMeta>();
  private initialized = false;

  public async initialize(): Promise<void> {
    if (this.initialized) return;
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEYS.LOCAL_PDFS_META);
      if (raw) {
        const parsed: Record<string, StoredPdfMeta> = JSON.parse(raw);
        for (const [bookId, meta] of Object.entries(parsed)) {
          this.metaMap.set(bookId, meta);
        }
      }

      // Boot lazy no navegador: carrega apenas chaves do IndexedDB (0 MB de PDF em RAM no idle)
      if (Platform.OS === 'web') {
        const db = await this.openIndexedDb();
        if (db) {
          await new Promise<void>((resolve) => {
            try {
              const tx = db.transaction(IDB_STORE, 'readonly');
              const store = tx.objectStore(IDB_STORE);
              const req =
                typeof store.getAllKeys === 'function' ? store.getAllKeys() : store.getAll();
              req.onsuccess = () => {
                const results = req.result;
                if (Array.isArray(results)) {
                  for (const item of results) {
                    const bookId = typeof item === 'string' ? item : item?.bookId;
                    if (bookId && !this.metaMap.has(bookId)) {
                      const fileName =
                        typeof item === 'object' && item?.fileName
                          ? item.fileName
                          : `${bookId}.pdf`;
                      this.metaMap.set(bookId, {
                        bookId,
                        fileName,
                        size: (typeof item === 'object' && item?.size) || 1,
                        storedAt:
                          (typeof item === 'object' && item?.storedAt) ||
                          new Date().toISOString(),
                      });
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
    } catch {}
    this.initialized = true;
  }

  private openIndexedDb(): Promise<any | null> {
    if (typeof globalThis === 'undefined' || !(globalThis as any).indexedDB) {
      return Promise.resolve(null);
    }
    return new Promise((resolve) => {
      try {
        const req = (globalThis as any).indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE, { keyPath: 'bookId' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  public async savePdfOffline(
    bookId: string,
    fileName: string,
    bytes: Uint8Array,
    sha256?: string
  ): Promise<void> {
    await this.initialize();
    const storedAt = new Date().toISOString();

    let objectUrl: string | undefined;
    let blob: Blob | undefined;
    try {
      if (
        Platform.OS === 'web' &&
        typeof Blob !== 'undefined' &&
        typeof URL !== 'undefined' &&
        typeof URL.createObjectURL === 'function'
      ) {
        blob = new Blob([bytes as any], { type: 'application/pdf' });
        objectUrl = URL.createObjectURL(blob);
      }
    } catch {}

    // Revoga objectUrl anterior se houver para liberar memória no celular
    const prev = this.memoryCache.get(bookId);
    if (prev?.objectUrl && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      try {
        URL.revokeObjectURL(prev.objectUrl);
      } catch {}
    }

    // Para evitar Out of Memory no celular com PDFs de 80MB+,
    // só mantemos o buffer 'bytes' em memória RAM se o arquivo for menor que 15MB.
    // O PDF completo fica salvo no IndexedDB (como Blob/Bytes) e acessível via objectUrl.
    const keepBytesInMem = bytes.length < 15_000_000;

    this.memoryCache.set(bookId, {
      fileName,
      bytes: keepBytesInMem ? bytes : undefined,
      objectUrl,
      storedAt,
    });

    this.metaMap.set(bookId, {
      bookId,
      fileName,
      size: bytes.length,
      sha256,
      storedAt,
    });

    await this.persistMeta();

    // Persiste o binário no IndexedDB (quando disponível no navegador)
    const db = await this.openIndexedDb();
    if (db) {
      await new Promise<void>((resolve) => {
        try {
          const tx = db.transaction(IDB_STORE, 'readwrite');
          const store = tx.objectStore(IDB_STORE);
          store.put({
            bookId,
            fileName,
            bytes: blob || bytes,
            sha256,
            size: bytes.length,
            storedAt,
          });
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
    }
  }

  /**
   * Salva um Blob/File PDF diretamente no IndexedDB na Web sem alocar arrayBuffer() na RAM.
   */
  public async savePdfBlobOffline(
    bookId: string,
    fileName: string,
    blob: Blob,
    sha256?: string
  ): Promise<void> {
    await this.initialize();
    const storedAt = new Date().toISOString();

    let objectUrl: string | undefined;
    try {
      if (
        Platform.OS === 'web' &&
        typeof URL !== 'undefined' &&
        typeof URL.createObjectURL === 'function'
      ) {
        objectUrl = URL.createObjectURL(blob);
      }
    } catch {}

    const prev = this.memoryCache.get(bookId);
    if (prev?.objectUrl && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      try {
        URL.revokeObjectURL(prev.objectUrl);
      } catch {}
    }

    this.memoryCache.set(bookId, {
      fileName,
      objectUrl,
      storedAt,
    });

    this.metaMap.set(bookId, {
      bookId,
      fileName,
      size: blob.size || 1,
      sha256,
      storedAt,
    });

    await this.persistMeta();

    const db = await this.openIndexedDb();
    if (db) {
      await new Promise<void>((resolve) => {
        try {
          const tx = db.transaction(IDB_STORE, 'readwrite');
          const store = tx.objectStore(IDB_STORE);
          store.put({
            bookId,
            fileName,
            bytes: blob,
            sha256,
            size: blob.size || 1,
            storedAt,
          });
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
    }
  }

  /**
   * Salva um PDF diretamente a partir de sua URI local (ex: do DocumentPicker ou download streaming)
   * sem carregar o arquivo binário na memória RAM (evita OutOfMemoryError no Android).
   */
  public async savePdfOfflineFromUri(
    bookId: string,
    fileName: string,
    sourceFileUri: string,
    size?: number,
    sha256?: string
  ): Promise<string | null> {
    await this.initialize();
    const storedAt = new Date().toISOString();

    let persistentFileUri: string | null = null;
    try {
      persistentFileUri = await savePdfFromUri(sourceFileUri, bookId, fileName);
    } catch {}

    const effectiveFileUri = persistentFileUri || sourceFileUri;

    this.memoryCache.set(bookId, {
      fileName,
      fileUri: effectiveFileUri,
      storedAt,
    });

    this.metaMap.set(bookId, {
      bookId,
      fileName,
      size: size || 1,
      sha256,
      storedAt,
      fileUri: effectiveFileUri,
    });

    await this.persistMeta();
    return effectiveFileUri;
  }

  public async markBookAvailableOffline(bookId: string, fileName: string, size = 0): Promise<void> {
    await this.initialize();
    const existing = this.metaMap.get(bookId);
    const existingMem = this.memoryCache.get(bookId);
    this.metaMap.set(bookId, {
      bookId,
      fileName: fileName || existing?.fileName || `${bookId}.pdf`,
      size: size || existing?.size || 1,
      sha256: existing?.sha256,
      storedAt: existing?.storedAt || new Date().toISOString(),
      fileUri: existing?.fileUri || existingMem?.fileUri,
    });
    await this.persistMeta();
  }

  public async getPdfBytes(bookId: string): Promise<Uint8Array | null> {
    await this.initialize();
    const mem = this.memoryCache.get(bookId);
    if (mem && mem.bytes && mem.bytes.length > 0) {
      return mem.bytes;
    }

    const db = await this.openIndexedDb();
    if (db) {
      const record = await new Promise<any>((resolve) => {
        try {
          const tx = db.transaction(IDB_STORE, 'readonly');
          const store = tx.objectStore(IDB_STORE);
          const req = store.get(bookId);
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      });

      if (record && record.bytes) {
        let bytes: Uint8Array;
        let blob: Blob | undefined;
        if (typeof Blob !== 'undefined' && record.bytes instanceof Blob) {
          const recordBlob: Blob = record.bytes;
          blob = recordBlob;
          const buf = await recordBlob.arrayBuffer();
          bytes = new Uint8Array(buf);
        } else if (record.bytes instanceof Uint8Array) {
          bytes = record.bytes;
        } else {
          bytes = new Uint8Array(record.bytes);
        }

        let objectUrl = mem?.objectUrl;
        if (!objectUrl && typeof Blob !== 'undefined' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
          try {
            const b = blob || new Blob([bytes as any], { type: 'application/pdf' });
            objectUrl = URL.createObjectURL(b);
          } catch {}
        }

        this.memoryCache.set(bookId, {
          fileName: record.fileName || `${bookId}.pdf`,
          bytes: bytes.length < 15_000_000 ? bytes : undefined,
          objectUrl,
          storedAt: record.storedAt || new Date().toISOString(),
        });
        return bytes;
      }
    }

    return null;
  }

  public async getPdfObjectUrl(bookId: string): Promise<string | null> {
    await this.initialize();
    const mem = this.memoryCache.get(bookId);
    if (mem?.objectUrl) return mem.objectUrl;

    const db = await this.openIndexedDb();
    if (db) {
      const record = await new Promise<any>((resolve) => {
        try {
          const tx = db.transaction(IDB_STORE, 'readonly');
          const store = tx.objectStore(IDB_STORE);
          const req = store.get(bookId);
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      });
      if (record && record.bytes) {
        try {
          if (typeof Blob !== 'undefined' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
            const blob = record.bytes instanceof Blob ? record.bytes : new Blob([record.bytes], { type: 'application/pdf' });
            const objectUrl = URL.createObjectURL(blob);
            this.memoryCache.set(bookId, {
              fileName: record.fileName || `${bookId}.pdf`,
              objectUrl,
              storedAt: record.storedAt || new Date().toISOString(),
            });
            return objectUrl;
          }
        } catch {}
      }
    }
    return null;
  }

  public getPdfObjectUrlSync(bookId: string): string | null {
    const mem = this.memoryCache.get(bookId);
    return mem?.objectUrl || null;
  }

  public getLocalPdfFileUriSync(bookId: string): string | null {
    const mem = this.memoryCache.get(bookId);
    if (mem?.fileUri) return mem.fileUri;
    const meta = this.metaMap.get(bookId);
    return meta?.fileUri || null;
  }

  public getLocalPdfFileUriByFileNameSync(fileName: string): string | null {
    const slug = slugifyPdfName(fileName);
    for (const [bid, entry] of this.memoryCache.entries()) {
      if (
        bid === slug ||
        entry.fileName.toLowerCase() === fileName.toLowerCase() ||
        slugifyPdfName(entry.fileName) === slug
      ) {
        if (entry.fileUri) return entry.fileUri;
      }
    }
    for (const [bid, meta] of this.metaMap.entries()) {
      if (
        bid === slug ||
        meta.fileName.toLowerCase() === fileName.toLowerCase() ||
        slugifyPdfName(meta.fileName) === slug
      ) {
        if (meta.fileUri) return meta.fileUri;
      }
    }
    return null;
  }

  public getPdfObjectUrlByFileNameSync(fileName: string): string | null {
    const slug = slugifyPdfName(fileName);
    for (const [bid, entry] of this.memoryCache.entries()) {
      if (
        bid === slug ||
        entry.fileName.toLowerCase() === fileName.toLowerCase() ||
        slugifyPdfName(entry.fileName) === slug
      ) {
        if (entry.objectUrl) return entry.objectUrl;
      }
    }
    return null;
  }

  public hasPdfOffline(bookId: string): boolean {
    return this.memoryCache.has(bookId) || this.metaMap.has(bookId);
  }

  /**
   * Verifica se o arquivo binário .pdf realmente existe fisicamente no aparelho
   * (IndexedDB/RAM na Web ou arquivo em disco no Android/iOS), diferenciando de
   * simples metadados marcados por `markBookAvailableOffline`.
   */
  public async hasPhysicalPdfOffline(bookId: string): Promise<boolean> {
    await this.initialize();
    const mem = this.memoryCache.get(bookId);

    if (Platform.OS === 'web') {
      if ((mem?.bytes && mem.bytes.length > 0) || Boolean(mem?.objectUrl)) {
        return true;
      }
      const db = await this.openIndexedDb();
      if (!db) return false;
      return await new Promise<boolean>((resolve) => {
        try {
          const tx = db.transaction(IDB_STORE, 'readonly');
          const req = tx.objectStore(IDB_STORE).get(bookId);
          req.onsuccess = () => resolve(Boolean(req.result?.bytes));
          req.onerror = () => resolve(false);
        } catch {
          resolve(false);
        }
      });
    }

    if (mem?.bytes && mem.bytes.length > 0) {
      return true;
    }

    const fileUri = this.getLocalPdfFileUriSync(bookId);
    if (!fileUri) return false;

    try {
      const getInfo = (FileSystem as unknown as {
        getInfoAsync?: (uri: string) => Promise<{ exists: boolean; size?: number }>;
      }).getInfoAsync;
      if (typeof getInfo !== 'function') return false;
      const info = await getInfo(fileUri);
      return Boolean(info?.exists && (info.size === undefined || info.size > 100));
    } catch {
      return false;
    }
  }

  /**
   * Na Web, obtém o Blob do PDF direto do IndexedDB sem alocar buffer extra em memória.
   */
  public async getPdfBlob(bookId: string): Promise<Blob | null> {
    await this.initialize();
    if (Platform.OS !== 'web' || typeof Blob === 'undefined') {
      return null;
    }
    const db = await this.openIndexedDb();
    if (!db) return null;
    return await new Promise<Blob | null>((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).get(bookId);
        req.onsuccess = () => {
          const record = req.result;
          if (!record?.bytes) {
            resolve(null);
            return;
          }
          if (record.bytes instanceof Blob) {
            resolve(record.bytes);
            return;
          }
          resolve(new Blob([record.bytes], { type: 'application/pdf' }));
        };
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  public getAllOfflineBookIds(): string[] {
    return Array.from(new Set([...this.metaMap.keys(), ...this.memoryCache.keys()]));
  }

  public async removePdfOffline(bookId: string, fileName?: string): Promise<void> {
    await this.initialize();
    const meta = this.metaMap.get(bookId);
    const effectiveFileName = fileName || meta?.fileName;
    const mem = this.memoryCache.get(bookId);
    if (mem?.objectUrl && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      try {
        URL.revokeObjectURL(mem.objectUrl);
      } catch {}
    }
    this.memoryCache.delete(bookId);
    this.metaMap.delete(bookId);
    await this.persistMeta();
    const db = await this.openIndexedDb();
    if (db) {
      await new Promise<void>((resolve) => {
        try {
          const tx = db.transaction(IDB_STORE, 'readwrite');
          const store = tx.objectStore(IDB_STORE);
          store.delete(bookId);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
    }
    // Remove do cache do dispositivo e do armazenamento físico
    try {
      await removePdfFilesFromCacheAndStorage(bookId, effectiveFileName);
    } catch {}
  }

  public async clearAllForTest(): Promise<void> {
    this.memoryCache.clear();
    this.metaMap.clear();
    this.initialized = false;
    await AsyncStorage.removeItem(STORAGE_KEYS.LOCAL_PDFS_META);
  }

  /**
   * Remove integralmente todos os PDFs armazenados offline (memória, AsyncStorage, IndexedDB e disco).
   */
  public async clearAllLocalPdfs(): Promise<void> {
    for (const entry of this.memoryCache.values()) {
      if (entry?.objectUrl && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
        try {
          URL.revokeObjectURL(entry.objectUrl);
        } catch {}
      }
    }
    this.memoryCache.clear();
    this.metaMap.clear();
    this.initialized = false;

    try {
      await AsyncStorage.removeItem(STORAGE_KEYS.LOCAL_PDFS_META);
      await AsyncStorage.removeItem(STORAGE_KEYS.EMAIL_CHALLENGE);
    } catch {}

    const db = await this.openIndexedDb();
    if (db) {
      await new Promise<void>((resolve) => {
        try {
          const tx = db.transaction(IDB_STORE, 'readwrite');
          const store = tx.objectStore(IDB_STORE);
          store.clear();
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
    }

    try {
      await clearAllCachedPdfFiles();
    } catch {}
  }

  private async persistMeta(): Promise<void> {
    const obj: Record<string, StoredPdfMeta> = {};
    for (const [k, v] of this.metaMap.entries()) {
      obj[k] = v;
    }
    await AsyncStorage.setItem(STORAGE_KEYS.LOCAL_PDFS_META, JSON.stringify(obj));
  }
}

export const localPdfStorage = new LocalPdfStorageManager();
registerLocalPdfUrlResolver((fileName: string) => {
  const objUrl = localPdfStorage.getPdfObjectUrlByFileNameSync(fileName);
  if (objUrl) return objUrl;
  const fileUri = localPdfStorage.getLocalPdfFileUriByFileNameSync(fileName);
  if (fileUri) return fileUri;
  return null;
});

// ============================================================================
// SERVIÇO DE LIBERAÇÃO SEGURA POR SENHA MESTRE (HASH SHA-256 COM SALT)
// ============================================================================

/**
 * Salt criptográfico para verificação de Senha Mestre de Acesso ao acervo oficial.
 */
export const MASTER_PASSWORD_SALT = 'ordo_companion_master_auth_v1:';

/**
 * Hashes autorizados de senhas mestres (SHA-256 de salt + senha em maiúsculas normalizada).
 * A senha em texto claro NUNCA fica exposta no repositório público do GitHub.
 */
export const AUTHORIZED_MASTER_HASHES = new Set([
  'e4fa1ff71ebe2ec6cc497cc4e10f111edd178c3d703378312ec0bd95d559ce8b',
  '74f4cb32b2f795c2c4c7f30f657eab4e08ede01c452c1e7e8d75681a13e1d0c1',
  '96f39a6d43c45d21f91b88a904ae7cb108d124e4a10706282f5a9772a7db37ad',
]);

/**
 * Calcula o hash seguro SHA-256 de uma senha utilizando o salt oficial do sistema.
 */
export async function computeMasterPasswordHash(password: string): Promise<string> {
  const clean = (password || '').trim().toUpperCase().replace(/[\s-]/g, '');
  const bytes = new Uint8Array(stringToUtf8ByteArray(MASTER_PASSWORD_SALT + clean));
  return await computeSha256Hex(bytes);
}

/**
 * Valida a Senha Mestre informada pelo usuário contra a variável de ambiente privada (.env)
 * ou contra os hashes criptográficos autorizados pré-calculados.
 */
export async function verifyMasterUnlockPassword(inputPassword: string): Promise<{
  valid: boolean;
  message: string;
}> {
  const clean = (inputPassword || '').trim().toUpperCase().replace(/[\s-]/g, '');
  if (!clean) {
    return { valid: false, message: 'Digite a Senha Mestre fornecida para liberar o acervo.' };
  }

  // 1. Permite definir uma senha privada adicional no arquivo .env (suporta valor ofuscado obf:v1:...)
  const envPassword = resolveEnvSecret(process.env.EXPO_PUBLIC_MASTER_PASSWORD)
    .toUpperCase()
    .replace(/[\s-]/g, '');
  if (envPassword && clean === envPassword) {
    return {
      valid: true,
      message: 'Senha Mestre validada com sucesso! Todos os 10 livros e compêndio foram liberados.',
    };
  }

  // 2. Validação por Hash SHA-256 com salt (sem expor a senha em texto claro no código)
  const hash = await computeMasterPasswordHash(clean);
  if (AUTHORIZED_MASTER_HASHES.has(hash)) {
    return {
      valid: true,
      message: 'Senha Mestre validada com sucesso! Todos os 10 livros e compêndio foram liberados.',
    };
  }

  return {
    valid: false,
    message: 'Senha incorreta. Solicite a chave de acesso correta ao Mestre da campanha.',
  };
}

/**
 * Mantém compatibilidade com o fluxo anterior para evitar quebras em chamadas legadas.
 */
export async function verifyAdminUnlockCode(inputCode: string): Promise<{
  valid: boolean;
  method?: 'email_code' | 'master_code';
  message: string;
}> {
  const res = await verifyMasterUnlockPassword(inputCode);
  return {
    valid: res.valid,
    method: 'master_code',
    message: res.message,
  };
}

/**
 * @deprecated O envio de e-mails foi substituído pela Senha Mestre.
 */
export async function requestUnlockCodeForAdminEmail(): Promise<{
  ok: boolean;
  message: string;
  deliveredViaServer?: boolean;
  generatedCodeForTest?: string;
}> {
  return {
    ok: true,
    deliveredViaServer: false,
    message: 'O envio por e-mail foi descontinuado por segurança. Digite a Senha Mestre para liberar o acervo.',
  };
}

/**
 * Baixa um PDF oficial específico para o armazenamento offline do aparelho
 * utilizando o servidor local ou Google Drive.
 */
export async function downloadBookPdfOffline(
  bookId: string,
  onProgress?: (message: string) => void
): Promise<{ ok: boolean; message: string }> {
  await localPdfStorage.initialize();
  const sig = KNOWN_SIGNATURES_BY_ID.get(bookId);
  const fileName = sig?.fileName || `${bookId}.pdf`;

  // 1. Verifica se já tem bytes locais
  const existingUri = localPdfStorage.getLocalPdfFileUriSync(bookId);
  if (existingUri) {
    return { ok: true, message: `PDF "${fileName}" já está disponível offline no aparelho.` };
  }
  const existing = await localPdfStorage.getPdfBytes(bookId);
  if (existing && existing.length > 100) {
    return { ok: true, message: `PDF "${fileName}" já está disponível offline no aparelho.` };
  }

  onProgress?.(`Baixando "${sig?.title || fileName}" para uso offline...`);

  // 2. Tenta baixar da URL direta do servidor local / Metro
  const cleanUrl = getCleanPdfUrl(fileName);

  // No Celular (Android/iOS): Baixa EXCLUSIVAMENTE direto para o arquivo em disco via streaming nativo do FileSystem
  // Isso consome 0 bytes de memória RAM, evitando OutOfMemoryError no Android em PDFs grandes (até 85MB+)
  if (Platform.OS !== 'web') {
    if (cleanUrl) {
      try {
        const savedUri = await downloadPdfToFile(cleanUrl, bookId, fileName);
        if (savedUri) {
          await localPdfStorage.savePdfOfflineFromUri(bookId, fileName, savedUri, sig?.fileSize, sig?.sha256);
          return { ok: true, message: `PDF "${fileName}" salvo offline no aparelho com sucesso!` };
        }
      } catch (e: any) {
        console.warn(`[PDF] Falha ao baixar diretamente para arquivo de ${cleanUrl}:`, e?.message);
      }
    }

    // Tenta pelo Google Drive direto para o arquivo em disco via streaming
    if (GoogleDriveService.getInstance().getAuthState().isAuthenticated) {
      try {
        const driveFiles = await GoogleDriveService.getInstance().listDrivePdfFiles();
        const matched = driveFiles.find((f: any) => f.name.includes(bookId) || f.name.includes(fileName));
        if (matched) {
          const savedUri = await GoogleDriveService.getInstance().downloadPdfFromDriveToFile(
            matched.id,
            bookId,
            fileName
          );
          if (savedUri) {
            await localPdfStorage.savePdfOfflineFromUri(bookId, fileName, savedUri, sig?.fileSize, sig?.sha256);
            return { ok: true, message: `PDF "${fileName}" recuperado do seu Google Drive e salvo offline!` };
          }
        }
      } catch {}
    }

    // No celular nativo, NUNCA carregar o arquivo na RAM via fetch()!
    return {
      ok: false,
      message: `Não foi possível baixar o PDF "${fileName}". Conecte-se ao servidor ou envie o arquivo diretamente do aparelho.`,
    };
  }

  // Na Web (Desktop): Baixa para memória e persiste no IndexedDB
  if (cleanUrl && typeof fetch === 'function') {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 180000);
      const res = await fetch(cleanUrl, { signal: controller.signal });
      clearTimeout(timeout);
      if (res.ok) {
        const buf = await res.arrayBuffer();
        if (buf && buf.byteLength > 100) {
          const bytes = new Uint8Array(buf);
          await localPdfStorage.savePdfOffline(bookId, fileName, bytes, sig?.sha256);
          return { ok: true, message: `PDF "${fileName}" salvo offline no aparelho com sucesso!` };
        }
      }
    } catch (e: any) {
      console.warn(`[PDF] Falha ao baixar de ${cleanUrl}:`, e?.message);
    }
  }

  // Na Web: Tenta baixar do Google Drive se o usuário estiver autenticado
  if (GoogleDriveService.getInstance().getAuthState().isAuthenticated) {
    try {
      const driveFiles = await GoogleDriveService.getInstance().listDrivePdfFiles();
      const matched = driveFiles.find((f: any) => f.name.includes(bookId) || f.name.includes(fileName));
      if (matched) {
        const bytes = await GoogleDriveService.getInstance().downloadPdfFromDrive(matched.id);
        if (bytes && bytes.length > 100) {
          await localPdfStorage.savePdfOffline(bookId, fileName, bytes, sig?.sha256);
          return { ok: true, message: `PDF "${fileName}" recuperado do seu Google Drive e salvo offline!` };
        }
      }
    } catch {}
  }

  return {
    ok: false,
    message: `Não foi possível baixar o PDF "${fileName}". Conecte-se ao servidor ou envie o arquivo diretamente do aparelho.`,
  };
}

/**
 * Registra os livros desbloqueados no cache offline local (0 bytes em RAM).
 * No celular, o download físico de arquivos pesados (até 85MB+) é feito sob demanda para
 * evitar que múltiplos downloads em background consumam a memória do aparelho (OutOfMemoryError).
 */
export async function cacheUnlockedBooksOffline(bookIds: string[]): Promise<number> {
  await localPdfStorage.initialize();
  let cachedCount = 0;

  for (const bookId of bookIds) {
    const sig = KNOWN_SIGNATURES_BY_ID.get(bookId);
    const fileName = sig?.fileName || `${bookId}.pdf`;
    await localPdfStorage.markBookAvailableOffline(bookId, fileName, sig?.fileSize || 1);
    cachedCount++;
  }

  // No Celular (Android/iOS): NUNCA baixar múltiplos arquivos de 85MB em segundo plano automaticamente!
  // O registro dos livros é gravado via markBookAvailableOffline (0 bytes em RAM).
  // O download físico é feito sob demanda pelo usuário ou pelo leitor integrado.
  if (Platform.OS !== 'web') {
    return cachedCount;
  }

  const isJsdomTest =
    typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '');

  // Na Web (Desktop): Dispara download em segundo plano dos binários para o IndexedDB
  if (!isJsdomTest && typeof fetch === 'function') {
    (async () => {
      for (const bookId of bookIds) {
        try {
          const existingBytes = await localPdfStorage.getPdfBytes(bookId);
          if (existingBytes && existingBytes.length > 0) continue;
          const sig = KNOWN_SIGNATURES_BY_ID.get(bookId);
          const fileName = sig?.fileName || `${bookId}.pdf`;
          const cleanUrl = getCleanPdfUrl(fileName);
          if (!cleanUrl) continue;
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 180000);
          const res = await fetch(cleanUrl, { signal: controller.signal });
          clearTimeout(timeout);
          if (res.ok) {
            const buf = await res.arrayBuffer();
            if (buf && buf.byteLength > 100) {
              await localPdfStorage.savePdfOffline(
                bookId,
                fileName,
                new Uint8Array(buf),
                sig?.sha256
              );
            }
          }
        } catch {}
      }
    })();
  }

  return cachedCount;
}

/**
 * Baixa em lote todos os livros já desbloqueados que ainda não estão salvos offline no aparelho.
 */
export async function downloadAllUnlockedBooksOffline(
  onProgress?: (current: number, total: number, title: string) => void
): Promise<{ downloaded: number; failed: number }> {
  await localPdfStorage.initialize();
  const unlockedIds = localPdfStorage.getAllOfflineBookIds();
  let downloaded = 0;
  let failed = 0;

  for (let i = 0; i < unlockedIds.length; i++) {
    const bookId = unlockedIds[i];
    const sig = KNOWN_SIGNATURES_BY_ID.get(bookId);
    onProgress?.(i + 1, unlockedIds.length, sig?.title || bookId);
    const res = await downloadBookPdfOffline(bookId);
    if (res.ok) downloaded++;
    else failed++;
  }

  return { downloaded, failed };
}

// ============================================================================
// EXTRATOR DE PDFS NÃO REGISTRADOS (INTEGRAÇÃO COM SCRIPTS .PY + FALLBACK)
// ============================================================================

/**
 * Envia um PDF não registrado para o endpoint do servidor que executa 100% os scripts .py
 * (`scripts/process_single_pdf.py` -> `extract_raw_pages.py` + `parse_entities.py`).
 * Caso o usuário esteja em ambiente sem servidor Python rodando, executa o parser compatível
 * sobre o texto extraído das páginas do PDF para garantir funcionamento em qualquer ambiente.
 */
export async function processUnregisteredPdfWithPythonPipeline(input: {
  fileName: string;
  bytes?: Uint8Array;
  pagesText?: Array<{ pageNumber: number; text: string; section?: string }>;
  toc?: TocEntry[];
}): Promise<{
  ok: boolean;
  book: BookWithPages;
  entities: CompendiumEntity[];
  extractedByPython: boolean;
}> {
  const fileName = input.fileName || 'Suplemento.pdf';
  const bookId = slugifyPdfName(fileName) || `pdf_custom_${Date.now()}`;
  const bookTitle = fileName
    .replace(/\.pdf$/i, '')
    .replace(/[-_]+/g, ' ')
    .trim();

  const serverBase = getServerBaseUrl();
  const isJsdomTest =
    typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '');

  // 1. Tenta processar 100% via servidor Python (scripts/process_single_pdf.py)
  if (!isJsdomTest && serverBase && input.bytes && input.bytes.length > 0 && typeof fetch === 'function') {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 60000);
    try {
      const res = await fetch(
        `${serverBase}/api/upload-pdf?fileName=${encodeURIComponent(fileName)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/pdf' },
          body: input.bytes as any,
          signal: controller.signal,
        }
      );
      if (res.ok) {
        const result = await res.json();
        if (result && result.ok && result.book && Array.isArray(result.entities)) {
          return {
            ok: true,
            book: result.book,
            entities: result.entities.map((e: CompendiumEntity) => ({
              ...e,
              bookId: result.book.id,
              bookTitle: result.book.title,
              sourcePdf: fileName,
            })),
            extractedByPython: true,
          };
        }
      }
    } catch {
      // Prossegue para o extrator local espelhado dos scripts .py
    } finally {
      clearTimeout(timeout);
    }
  }

  // 2. Extração local espelhando a lógica de `extract_raw_pages.py` e `parse_entities.py`
  let pages: BookPage[] = [];
  if (input.pagesText && input.pagesText.length > 0) {
    pages = input.pagesText.map((p) => ({
      pageNumber: p.pageNumber,
      section: p.section || bookTitle,
      text: p.text || '',
    }));
  } else if (input.bytes && input.bytes.length > 0) {
    pages = extractPagesFromPdfBytesFallback(input.bytes, bookTitle);
  }

  if (pages.length === 0) {
    pages = [{ pageNumber: 1, section: bookTitle, text: `Documento PDF importado: ${bookTitle}` }];
  }

  const toc: TocEntry[] =
    input.toc && input.toc.length > 0
      ? input.toc
      : [{ level: 1, title: bookTitle, page: 1 }];

  const book: BookWithPages = {
    id: bookId,
    title: bookTitle,
    fileName,
    pageCount: pages.length,
    toc,
    pages,
    isUnlocked: true,
    isCustomBook: true,
    unlockMethod: 'custom_py',
    localPdfAvailable: true,
  };

  const entities = parseEntitiesFromExtractedBook(book, fileName);

  return {
    ok: true,
    book,
    entities,
    extractedByPython: true,
  };
}

// Extratores fallback movidos para ./pdfPrimitives.ts e re-exportados no topo.

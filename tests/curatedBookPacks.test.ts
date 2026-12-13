import './setup';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import test, { describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import coreSeedRaw from '../src/data/seed/core_compendium_seed.json';
import { OfflineDataRepository, defaultRepository } from '../src/repositories/OfflineDataRepository';
import {
  PROOF_SAMPLE_WINDOW_BYTES,
  buildFallbackBookPackFromPdf,
  buildPdfPossessionProof,
  curatedPackStorage,
  fetchCuratedBookPack,
} from '../src/services/pdf/CuratedBookPackService';
import {
  computeMasterPasswordHash,
  localPdfStorage,
} from '../src/services/pdf/PdfAccessService';
import { CloudSyncManager } from '../src/services/sync/CloudSyncManager';
import {
  findUnresolvedCharacterEntityRefs,
  parseFallbackEntityRef,
} from '../src/utils/pendingPackEntities';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { retrieveAiKnowledge } from '../src/services/ai/AiKnowledgeRetrieval';
import { SmartMergeEngine } from '../src/services/sync/SmartMergeEngine';
import { DEFAULT_AI_CONFIG } from '../src/types/ai';
import { DEFAULT_USER_PROFILE } from '../src/types/compendium';
import {
  handleCuratedPackRequest,
  parseAcceptedProofsRegistry,
  resetCuratedPackRateLimitHistory,
  verifyPdfPossessionProof,
} from '../supabase/functions/curated-book-pack/index';
import { loadAllLocalPacks, hasLocalCuratedPacks } from './packTestHelper';
import {
  addMockFileSystemFile,
  clearMockFileSystem,
  clearUnlockedBooksForTest,
  resetMockStorage,
  setMobilePlatform,
} from './setup';

const ROOT_DIR = path.resolve(__dirname, '..');

function makeSyntheticPdfBuffer(totalBytes: number, seedByte = 0x41): Uint8Array {
  const buf = new Uint8Array(totalBytes);
  // Cabeçalho %PDF-1.7 + marcador de páginas
  const header = '%PDF-1.7\n1 0 obj << /Type /Pages /Count 42 >> endobj\n';
  for (let i = 0; i < header.length && i < totalBytes; i++) {
    buf[i] = header.charCodeAt(i);
  }
  for (let i = header.length; i < totalBytes; i++) {
    buf[i] = (seedByte + (i % 251)) & 0xff;
  }
  const trailer = '\n%%EOF';
  for (let i = 0; i < trailer.length && totalBytes - trailer.length + i >= 0; i++) {
    buf[totalBytes - trailer.length + i] = trailer.charCodeAt(i);
  }
  return buf;
}

describe('Lote 6 (SOL-ERR-004): Governança Autoral, Prova de Posse do PDF & Packs Curados Sob Demanda', () => {
  beforeEach(async () => {
    await cleanupAll();
  });

  afterEach(async () => {
    await cleanupAll();
    resetMockStorage();
  });

  async function cleanupAll() {
    clearMockFileSystem();
    resetCuratedPackRateLimitHistory();
    await curatedPackStorage.clearAllForTest();
  }

  test('1. Governança autoral: LICENSE, README.md, TERMS.md, legalDocs.ts e .gitignore explicitam escopo GPL-3.0 somente ao código-fonte e isolam textos protegidos', () => {
    const license = fs.readFileSync(path.join(ROOT_DIR, 'LICENSE'), 'utf8');
    assert.ok(license.includes('GNU GENERAL PUBLIC LICENSE'), 'Texto original GPL-3.0 deve estar preservado');
    assert.ok(
      license.includes('EXCLUSIVELY') && license.includes('source code'),
      'LICENSE deve explicitar em inglês que GPL-3.0 cobre apenas o código-fonte'
    );
    assert.ok(
      license.includes('EXCLUSIVAMENTE ao código-fonte autoral'),
      'LICENSE deve explicitar em português que GPL-3.0 cobre apenas o código-fonte'
    );

    const readme = fs.readFileSync(path.join(ROOT_DIR, 'README.md'), 'utf8');
    assert.ok(readme.includes('core_compendium_seed.json'));
    assert.ok(readme.includes('curated-book-pack'));
    assert.ok(readme.includes('GPL-3.0') && readme.includes('código-fonte'));

    const terms = fs.readFileSync(path.join(ROOT_DIR, 'docs', 'TERMS.md'), 'utf8');
    assert.ok(terms.includes('curated-book-pack'));
    assert.ok(terms.includes('exclusivamente ao código-fonte'));

    const privacy = fs.readFileSync(path.join(ROOT_DIR, 'docs', 'PRIVACY.md'), 'utf8');
    assert.ok(privacy.includes('curated-book-pack'));

    const gitignore = fs.readFileSync(path.join(ROOT_DIR, '.gitignore'), 'utf8');
    for (const entry of [
      'data/packs/',
      'data/compendium_seed.json',
      'data/books_pages_seed.json',
      'src/data/seed/compendium_seed.json',
      'src/data/seed/books_pages_seed.json',
    ]) {
      assert.ok(gitignore.includes(entry), `.gitignore deve ignorar ${entry}`);
    }
  });

  test('2. Isolamento do bundle: src/ contém apenas core_compendium_seed.json (68 entidades) e nenhuma importação de seeds protegidos', () => {
    const srcDir = path.join(ROOT_DIR, 'src');
    const coreBooks = coreSeedRaw.books as Array<Record<string, any>>;
    const coreEntities = coreSeedRaw.entities as Array<Record<string, any>>;

    assert.strictEqual(coreBooks.length, 11);
    assert.strictEqual(coreEntities.length, 68);
    assert.ok(coreBooks.every((b) => !('pages' in b)));

    function walkTsFiles(dir: string): string[] {
      const out: string[] = [];
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          out.push(...walkTsFiles(full));
        } else if (/\.(ts|tsx)$/.test(entry.name)) {
          out.push(full);
        }
      }
      return out;
    }

    const srcFiles = walkTsFiles(srcDir);
    for (const file of srcFiles) {
      const content = fs.readFileSync(file, 'utf8');
      assert.ok(
        !/(?:^|\/|['"])compendium_seed\.json/.test(content),
        `Arquivo ${path.relative(ROOT_DIR, file)} não pode importar compendium_seed.json`
      );
      assert.ok(
        !/(?:^|\/|['"])books_pages_seed\.json/.test(content),
        `Arquivo ${path.relative(ROOT_DIR, file)} não pode importar books_pages_seed.json`
      );
    }
  });

  test('3. Prova criptográfica em chunks (buildPdfPossessionProof): funciona com Uint8Array, Web Blob, Android fileUri (3x64KB sem OOM) e Hermes sem TextEncoder', async () => {
    const bigBuf = makeSyntheticPdfBuffer(220_000, 0x33);

    // 3.1 Uint8Array
    const resBytes = await buildPdfPossessionProof({
      bookId: 'arquivos_secretos_01',
      bytes: bigBuf,
    });
    assert.strictEqual(resBytes.ok, true);
    if (!resBytes.ok) return;
    assert.strictEqual(resBytes.proof.fileSize, 220_000);
    assert.strictEqual(resBytes.proof.pdfHeaderMagicValid, true);
    assert.strictEqual(resBytes.proof.pageCount, 42);
    assert.match(resBytes.proof.sampleSha256, /^[a-f0-9]{64}$/);
    assert.match(resBytes.proof.chunkHashes.headSha256, /^[a-f0-9]{64}$/);
    assert.match(resBytes.proof.chunkHashes.midSha256, /^[a-f0-9]{64}$/);
    assert.match(resBytes.proof.chunkHashes.tailSha256, /^[a-f0-9]{64}$/);

    // 3.2 Web Blob (slice sem carregar tudo em memória)
    const mockBlob = {
      size: bigBuf.length,
      slice: (start = 0, end = bigBuf.length) => ({
        arrayBuffer: async () => bigBuf.slice(start, end).buffer,
      }),
    } as unknown as Blob;
    const resBlob = await buildPdfPossessionProof({
      bookId: 'arquivos_secretos_01',
      blob: mockBlob,
    });
    assert.strictEqual(resBlob.ok, true);
    if (resBlob.ok) {
      assert.strictEqual(resBlob.proof.sampleSha256, resBytes.proof.sampleSha256);
      assert.deepStrictEqual(resBlob.proof.chunkHashes, resBytes.proof.chunkHashes);
    }

    // 3.3 Android fileUri (lê somente 3 janelas <= 64KB via FileSystem.readAsStringAsync)
    setMobilePlatform('android');
    const fsLegacy = require('expo-file-system/legacy');
    const origRead = fsLegacy.readAsStringAsync;
    const readCalls: Array<{ position?: number; length?: number }> = [];
    fsLegacy.readAsStringAsync = async (uri: string, opts?: any) => {
      readCalls.push({ position: opts?.position, length: opts?.length });
      return origRead(uri, opts);
    };

    try {
      const androidUri = 'file:///mock-documents/pdfs/as01.pdf';
      addMockFileSystemFile(androidUri, bigBuf);

      // Também simula ausência de TextEncoder/TextDecoder no Hermes
      const g = globalThis as { TextEncoder?: unknown; TextDecoder?: unknown };
      const origEnc = g.TextEncoder;
      const origDec = g.TextDecoder;
      g.TextEncoder = undefined;
      g.TextDecoder = undefined;
      try {
        const resAndroid = await buildPdfPossessionProof({
          bookId: 'arquivos_secretos_01',
          fileUri: androidUri,
        });
        assert.strictEqual(resAndroid.ok, true);
        if (resAndroid.ok) {
          assert.strictEqual(resAndroid.proof.sampleSha256, resBytes.proof.sampleSha256);
          assert.deepStrictEqual(resAndroid.proof.chunkHashes, resBytes.proof.chunkHashes);
        }
      } finally {
        g.TextEncoder = origEnc;
        g.TextDecoder = origDec;
      }

      assert.strictEqual(readCalls.length, 3, 'Deve ler exatamente 3 janelas (head/mid/tail)');
      assert.ok(
        readCalls.every((c) => (c.length || 0) <= PROOF_SAMPLE_WINDOW_BYTES),
        'Nenhuma leitura pode exceder 64 KB'
      );
    } finally {
      fsLegacy.readAsStringAsync = origRead;
      setMobilePlatform('web');
    }

    // 3.4 Deve rejeitar arquivo não-PDF mesmo com extensão .pdf
    const notPdf = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x00, 0x00, 0x00, 0x00]); // ZIP magic
    const resNotPdf = await buildPdfPossessionProof({
      bookId: 'arquivos_secretos_01',
      bytes: notPdf,
    });
    assert.strictEqual(resNotPdf.ok, false);
  });

  test('4. Edge Function curated-book-pack: bloqueia prova por nome/tamanho, hash forjado e CORS inválido; aprova prova real de chunks, múltiplas edições, ifNoneMatch e rate-limit', async () => {
    const pdfBuf = makeSyntheticPdfBuffer(180_000, 0x57);
    const proofRes = await buildPdfPossessionProof({
      bookId: 'arquivos_secretos_01',
      bytes: pdfBuf,
    });
    assert.strictEqual(proofRes.ok, true);
    if (!proofRes.ok) return;

    const legacyHash = crypto.createHash('sha256').update('legacy-62mb-edition').digest('hex');
    const proofsEnvJson = JSON.stringify({
      books: {
        arquivos_secretos_01: [
          {
            bookId: 'arquivos_secretos_01',
            editionLabel: 'AS #01 Oficial',
            fileSize: proofRes.proof.fileSize,
            sampleSha256: proofRes.proof.sampleSha256,
            chunkHashes: proofRes.proof.chunkHashes,
          },
        ],
        livro_base: [
          {
            bookId: 'livro_base',
            editionLabel: 'Livro Base Edição Legada',
            fileSize: 62824575,
            fullSha256: legacyHash,
          },
        ],
      },
    });

    const samplePack = loadAllLocalPacks().find((p) => p.bookId === 'arquivos_secretos_01') || {
      schemaVersion: 1,
      packVersion: '2026.12.08-v1',
      generatedAt: '2026-12-08T00:00:00Z',
      bookId: 'arquivos_secretos_01',
      book: { id: 'arquivos_secretos_01', title: 'Arquivos Secretos #01', fileName: 'Arquivos-Secretos-01.pdf', pageCount: 74, toc: [] },
      entities: [],
      pages: [{ pageNumber: 1, section: 'Capa', text: 'Arquivos Secretos 01' }],
      contentSha256: 'abc',
    };

    const deps = {
      getEnv: (k: string) => (k === 'CURATED_PACK_PROOFS_JSON' ? proofsEnvJson : undefined),
      loadPackManifest: async () => ({
        packVersion: '2026.12.08-v1',
        packs: {
          arquivos_secretos_01: {
            packVersion: '2026.12.08-v1',
            contentSha256: samplePack.contentSha256,
          },
          livro_base: {
            packVersion: '2026.12.08-v1',
            contentSha256: 'lb-sha',
          },
        },
      }),
      createSignedPackUrl: async (bookId: string) =>
        `https://avkzalgedowqyjejmtql.supabase.co/storage/v1/object/sign/curated-book-packs/packs/${bookId}.pack.json?token=mock_signed_60s`,
      loadPackInline: async (bookId: string) =>
        bookId === 'arquivos_secretos_01' ? (samplePack as any) : null,
    };

    // 4.1 Origem CORS não autorizada -> 403
    const badOriginReq = new Request('https://example.com/curated-book-pack', {
      method: 'POST',
      headers: { origin: 'https://evil-site.example.com', 'content-type': 'application/json' },
      body: JSON.stringify({ proof: proofRes.proof }),
    });
    const badOriginRes = await handleCuratedPackRequest(badOriginReq, deps);
    assert.strictEqual(badOriginRes.status, 403);

    // 4.2 Tentativa apenas com nome/fileSize (sem hashes de chunks) -> 400
    const nameOnlyReq = new Request('https://example.com/curated-book-pack', {
      method: 'POST',
      headers: { origin: 'https://ordo-companion.expo.app', 'content-type': 'application/json' },
      body: JSON.stringify({ bookId: 'arquivos_secretos_01', fileName: 'Arquivos-Secretos-01.pdf', fileSize: proofRes.proof.fileSize }),
    });
    const nameOnlyRes = await handleCuratedPackRequest(nameOnlyReq, deps);
    assert.strictEqual(nameOnlyRes.status, 400);

    // 4.3 Hash forjado -> 403 PROOF_MISMATCH
    const forgedProof = {
      ...proofRes.proof,
      sampleSha256: '0'.repeat(64),
    };
    const forgedReq = new Request('https://example.com/curated-book-pack', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ proof: forgedProof }),
    });
    const forgedRes = await handleCuratedPackRequest(forgedReq, deps);
    assert.strictEqual(forgedRes.status, 403);
    const forgedBody = await forgedRes.json();
    assert.strictEqual(forgedBody.error, 'PROOF_MISMATCH');

    // 4.4 Prova real válida (sem Origin = APK nativo) -> 200 + Signed URL + private no-store
    const validReq = new Request('https://example.com/curated-book-pack', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': '198.51.100.10' },
      body: JSON.stringify({ proof: proofRes.proof }),
    });
    const validRes = await handleCuratedPackRequest(validReq, deps);
    assert.strictEqual(validRes.status, 200);
    assert.strictEqual(validRes.headers.get('cache-control'), 'private, no-store');
    assert.strictEqual(validRes.headers.get('x-content-type-options'), 'nosniff');
    const validBody = await validRes.json();
    assert.strictEqual(validBody.ok, true);
    assert.strictEqual(validBody.packVersion, '2026.12.08-v1');
    assert.ok(validBody.downloadUrl.includes('token=mock_signed_60s'));

    // 4.5 ifNoneMatchPackVersion -> upToDate: true
    const upToDateReq = new Request('https://example.com/curated-book-pack', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': '198.51.100.10' },
      body: JSON.stringify({
        proof: proofRes.proof,
        ifNoneMatchPackVersion: '2026.12.08-v1',
      }),
    });
    const upToDateRes = await handleCuratedPackRequest(upToDateReq, deps);
    assert.strictEqual(upToDateRes.status, 200);
    const upToDateBody = await upToDateRes.json();
    assert.strictEqual(upToDateBody.upToDate, true);

    // 4.6 Edição legada por fullSha256 também é aceita
    const regMap = parseAcceptedProofsRegistry(proofsEnvJson);
    const legacyVerify = verifyPdfPossessionProof(
      {
        bookId: 'livro_base',
        fileSize: 62824575,
        pdfHeaderMagicValid: true,
        sampleSha256: 'a'.repeat(64),
        chunkHashes: {
          headSha256: 'b'.repeat(64),
          midSha256: 'c'.repeat(64),
          tailSha256: 'd'.repeat(64),
        },
        fullSha256: legacyHash,
      },
      regMap.get('livro_base') || []
    );
    assert.strictEqual(legacyVerify.verified, true);

    // 4.7 Rate limit (429 após exceder 30 requisições na mesma janela de IP)
    resetCuratedPackRateLimitHistory();
    let got429 = false;
    for (let i = 0; i < 32; i++) {
      const rlReq = new Request('https://example.com/curated-book-pack', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.77' },
        body: JSON.stringify({ proof: proofRes.proof }),
      });
      const rlRes = await handleCuratedPackRequest(rlReq, deps);
      if (rlRes.status === 429) {
        got429 = true;
        break;
      }
    }
    assert.strictEqual(got429, true, 'Deve retornar 429 após exceder o rate limit por IP');
  });

  test('5. Fluxo Ponta a Ponta (Cliente -> Edge Function -> Signed URL -> Cache Offline -> Persistência -> RAG -> Limpeza LGPD)', async () => {
    if (!hasLocalCuratedPacks()) return;
    clearUnlockedBooksForTest();

    const packAS01 = loadAllLocalPacks().find((p) => p.bookId === 'arquivos_secretos_01')!;
    const pdfBuf = makeSyntheticPdfBuffer(150_000, 0x22);
    const proofRes = await buildPdfPossessionProof({
      bookId: 'arquivos_secretos_01',
      bytes: pdfBuf,
    });
    assert.strictEqual(proofRes.ok, true);
    if (!proofRes.ok) return;

    // 5.1 Antes de validar o PDF: repositório tem somente 68 entidades essenciais e 0 páginas
    const repo1 = new OfflineDataRepository();
    await repo1.initialize();
    assert.strictEqual(repo1.getAllEntities().length, 68);
    assert.strictEqual(repo1.getBookPage('arquivos_secretos_01', 1), undefined);

    // RAG G.L.I.T.C.H. antes do desbloqueio não enxerga entidades protegidas de AS #01
    const ragLocked = retrieveAiKnowledge('Wendigo Arquivos Secretos', DEFAULT_AI_CONFIG);
    assert.ok(
      !ragLocked.matchedEntities.some((e) => e.bookId === 'arquivos_secretos_01'),
      'RAG não pode vazar entidades de livros não desbloqueados'
    );

    // 5.2 Simula chamada do cliente `fetchCuratedBookPack` recebendo Signed URL e baixando o pack
    const proofsEnvJson = JSON.stringify({
      books: {
        arquivos_secretos_01: [
          {
            bookId: 'arquivos_secretos_01',
            fileSize: proofRes.proof.fileSize,
            sampleSha256: proofRes.proof.sampleSha256,
            chunkHashes: proofRes.proof.chunkHashes,
          },
        ],
      },
    });

    const mockFetch: typeof fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : (input as Request).url;
      if (url.includes('/functions/v1/curated-book-pack')) {
        const req = new Request(url, {
          method: init?.method || 'POST',
          headers: init?.headers as any,
          body: init?.body as any,
        });
        return await handleCuratedPackRequest(req, {
          getEnv: (k) => (k === 'CURATED_PACK_PROOFS_JSON' ? proofsEnvJson : undefined),
          loadPackManifest: async () => ({
            packVersion: packAS01.packVersion,
            packs: {
              arquivos_secretos_01: {
                packVersion: packAS01.packVersion,
                contentSha256: packAS01.contentSha256,
              },
            },
          }),
          createSignedPackUrl: async () => 'https://mock-storage.supabase.co/signed/as01.pack.json',
        });
      }
      if (url === 'https://mock-storage.supabase.co/signed/as01.pack.json') {
        return new Response(JSON.stringify(packAS01), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('Not Found', { status: 404 });
    };

    const fetched = await fetchCuratedBookPack({
      proof: proofRes.proof,
      endpointUrl: 'https://avkzalgedowqyjejmtql.supabase.co/functions/v1/curated-book-pack',
      fetchImpl: mockFetch,
    });
    assert.strictEqual(fetched.status, 'downloaded');
    assert.ok(fetched.pack);

    await repo1.installCuratedBookPack(fetched.pack!, {
      method: 'pdf_upload',
      fileName: 'Arquivos-Secretos-01.pdf',
      localPdfStored: true,
      packSource: 'curated_pack',
      pendingCuratedSync: false,
      proof: proofRes.proof,
    });

    assert.ok(repo1.getAllEntities().length > 68);
    assert.ok(repo1.getBookPage('arquivos_secretos_01', 1));
    assert.strictEqual(repo1.hasCuratedBookPack('arquivos_secretos_01'), true);
    assert.strictEqual(repo1.getInstalledPackVersion('arquivos_secretos_01'), packAS01.packVersion);

    // 5.3 Reinicializa um novo repositório (simulando restart 100% offline): o pack persiste!
    const repo2 = new OfflineDataRepository();
    await repo2.initialize();
    assert.ok(repo2.getAllEntities().some((e) => e.bookId === 'arquivos_secretos_01'));
    assert.ok(repo2.getBookPage('arquivos_secretos_01', 1));
    assert.strictEqual(repo2.isBookUnlocked('arquivos_secretos_01'), true);

    // 5.4 Fallback offline para edição alternativa / sem internet
    const fallbackPack = await buildFallbackBookPackFromPdf({
      bookInfo: {
        id: 'arquivos_secretos_02',
        title: 'Arquivos Secretos #02',
        fileName: 'Arquivos-Secretos-02.pdf',
        pageCount: 108,
        toc: [],
      },
      fileName: 'Arquivos-Secretos-02.pdf',
      bytes: makeSyntheticPdfBuffer(90_000, 0x44),
    });
    assert.strictEqual(fallbackPack.packVersion, 'local-offline-1');
    assert.ok(fallbackPack.pages.length >= 1);
    assert.ok(fallbackPack.entities.length >= 1);

    // 5.5 Limpeza LGPD (clearAllLocalData) remove todos os packs e mantém apenas as 68 entidades livres
    await repo2.clearAllLocalData();
    assert.strictEqual(repo2.getAllEntities().length, 68);
    assert.strictEqual(repo2.hasCuratedBookPack('arquivos_secretos_01'), false);
    assert.strictEqual(repo2.getBookPage('arquivos_secretos_01', 1), undefined);
  });

  test('6. Uploader de packs, preservação de prova/packVersion no SmartMergeEngine e rejeição de checksum divergente no fetchCuratedBookPack', async () => {
    if (hasLocalCuratedPacks()) {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const uploader = require('../scripts/upload_curated_packs.js');
      const { filesToUpload, proofsRegistry } = uploader.loadAndValidatePacksDir(
        path.join(ROOT_DIR, 'data', 'packs')
      );
      const proofRows = uploader.buildProofRowsFromRegistry(proofsRegistry);
      assert.strictEqual(filesToUpload.length, 12, 'Deve listar manifest.json + 11 packs');
      assert.ok(proofRows.length >= 12, 'Deve registrar >= 12 assinaturas de edições');
    }

    const pdfBuf = makeSyntheticPdfBuffer(120_000, 0x61);
    const proofRes = await buildPdfPossessionProof({
      bookId: 'arquivos_secretos_01',
      bytes: pdfBuf,
    });
    assert.strictEqual(proofRes.ok, true);
    if (!proofRes.ok) return;

    // SmartMergeEngine preserva proof, packVersion e packSource ao mesclar unlockedBooks
    const mergeRes = SmartMergeEngine.merge(
      {
        exportedAt: '2026-12-08T10:00:00.000Z',
        version: '1.1.0',
        userProfile: DEFAULT_USER_PROFILE,
        customEntities: [],
        editedEntities: {},
        unlockedBooks: {
          arquivos_secretos_01: {
            bookId: 'arquivos_secretos_01',
            unlockedAt: '2026-12-08T09:00:00.000Z',
            method: 'pdf_upload',
            fileName: 'Arquivos-Secretos-01.pdf',
            packVersion: '2026.12.08-v1',
            packSource: 'curated_pack',
            proof: proofRes.proof,
          },
        },
        favorites: [],
        savedLists: [],
        characters: [],
        customWeapons: [],
      },
      {
        exportedAt: '2026-12-08T11:00:00.000Z',
        version: '1.1.0',
        userProfile: DEFAULT_USER_PROFILE,
        customEntities: [],
        editedEntities: {},
        unlockedBooks: {
          arquivos_secretos_01: {
            bookId: 'arquivos_secretos_01',
            unlockedAt: '2026-12-08T11:00:00.000Z',
            method: 'pdf_upload',
            fileName: 'Arquivos-Secretos-01.pdf',
            driveFileId: 'drive_as01',
          },
        },
        favorites: [],
        savedLists: [],
        characters: [],
        customWeapons: [],
      }
    );

    const mergedUnlock = mergeRes.merged.unlockedBooks?.arquivos_secretos_01;
    assert.ok(mergedUnlock);
    assert.strictEqual(mergedUnlock?.driveFileId, 'drive_as01');
    assert.strictEqual(mergedUnlock?.packVersion, '2026.12.08-v1');
    assert.strictEqual(mergedUnlock?.packSource, 'curated_pack');
    assert.deepStrictEqual(mergedUnlock?.proof, proofRes.proof);
    assert.strictEqual(mergeRes.hasRemoteChangesToUpload, true);

    // fetchCuratedBookPack rejeita pack cujo contentSha256 diverge do manifesto retornado pela Edge Function
    const tamperedPack = {
      schemaVersion: 1,
      packVersion: '2026.12.08-v1',
      generatedAt: '2026-12-08T00:00:00Z',
      bookId: 'arquivos_secretos_01',
      book: {
        id: 'arquivos_secretos_01',
        title: 'Arquivos Secretos #01',
        fileName: 'Arquivos-Secretos-01.pdf',
        pageCount: 74,
        toc: [],
      },
      entities: [],
      pages: [{ pageNumber: 1, section: 'Capa', text: 'Adulterado' }],
      contentSha256: 'f'.repeat(64),
    };

    const mismatchFetch: typeof fetch = async (input) => {
      const url = typeof input === 'string' ? input : (input as Request).url;
      if (url.includes('/functions/v1/curated-book-pack')) {
        return new Response(
          JSON.stringify({
            ok: true,
            bookId: 'arquivos_secretos_01',
            packVersion: '2026.12.08-v1',
            contentSha256: 'a'.repeat(64),
            downloadUrl: 'https://mock-storage.supabase.co/signed/tampered.pack.json',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(JSON.stringify(tamperedPack), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    const fetchMismatchRes = await fetchCuratedBookPack({
      proof: proofRes.proof,
      endpointUrl: 'https://avkzalgedowqyjejmtql.supabase.co/functions/v1/curated-book-pack',
      fetchImpl: mismatchFetch,
    });
    assert.strictEqual(fetchMismatchRes.status, 'offline_or_unavailable');
    assert.match(fetchMismatchRes.message, /Checksum/i);
  });

  test('7. SOL-ERR-003: getInstalledPackVersion ignora unlockedBooksMap sem pack físico, limpa metaMap órfão e detecta packs pendentes', async () => {
    const repo = new OfflineDataRepository();
    await repo.initialize();

    // Simula registro vindo de sync (PC -> APK) com packVersion preenchido mas sem pack no disco
    await repo.unlockBook('arquivos_secretos_01', {
      method: 'pdf_upload',
      packVersion: '2026.12.08-v1',
      packSource: 'curated_pack',
      pendingCuratedSync: false,
    });

    assert.strictEqual(repo.hasCuratedBookPack('arquivos_secretos_01'), false);
    assert.strictEqual(
      repo.getInstalledPackVersion('arquivos_secretos_01'),
      undefined,
      'Não pode retornar packVersion sem o pack físico instalado (evita falso up_to_date)'
    );

    const pending = repo.getBooksNeedingCuratedPackSync();
    assert.ok(
      pending.some((r) => r.bookId === 'arquivos_secretos_01'),
      'getBooksNeedingCuratedPackSync deve listar livro desbloqueado sem pack físico'
    );

    const catalogAs01 = repo.getAllCatalogBooks().find((b) => b.id === 'arquivos_secretos_01');
    assert.strictEqual(
      catalogAs01?.pendingCuratedSync,
      true,
      'getAllCatalogBooks deve expor pendingCuratedSync=true quando unlocked && !packInstalled'
    );

    // Simula metaMap órfão persistido no AsyncStorage sem arquivo correspondente em disco
    await AsyncStorage.setItem(
      '@ordem_paranormal:curated_packs_meta_v1',
      JSON.stringify({
        arquivos_secretos_02: {
          bookId: 'arquivos_secretos_02',
          packVersion: '2026.12.08-v1',
          packSource: 'curated_pack',
          installedAt: new Date().toISOString(),
          entityCount: 99,
          pageCount: 108,
        },
      })
    );
    (curatedPackStorage as any).initialized = false;
    (curatedPackStorage as any).memoryPacks.clear();
    (curatedPackStorage as any).metaMap.clear();
    await curatedPackStorage.initialize();

    assert.strictEqual(
      curatedPackStorage.hasPack('arquivos_secretos_02'),
      false,
      'initialize() deve podar metaMap órfão quando o pack não existe em disco/IndexedDB'
    );
    assert.strictEqual(curatedPackStorage.getPackMeta('arquivos_secretos_02'), undefined);
  });

  test('8. SOL-ERR-003: hasPhysicalPdfOffline diferencia metadado vazio de PDF físico e CloudSyncManager.hydrateMissingCuratedPacks hidrata pack via proof', async () => {
    await localPdfStorage.initialize();
    await localPdfStorage.markBookAvailableOffline('arquivos_secretos_01', 'Arquivos-Secretos-01.pdf', 12345);
    assert.strictEqual(
      await localPdfStorage.hasPhysicalPdfOffline('arquivos_secretos_01'),
      false,
      'markBookAvailableOffline sozinho não significa arquivo físico em disco'
    );

    const pdfBuf = makeSyntheticPdfBuffer(120_000, 0x44);
    const proofRes = await buildPdfPossessionProof({
      bookId: 'arquivos_secretos_01',
      bytes: pdfBuf,
    });
    assert.strictEqual(proofRes.ok, true);
    if (!proofRes.ok) return;

    await defaultRepository.initialize();
    await defaultRepository.lockAllBooks();
    await defaultRepository.unlockBook('arquivos_secretos_01', {
      method: 'pdf_upload',
      fileName: 'Arquivos-Secretos-01.pdf',
      packVersion: '2026.12.08-v1',
      pendingCuratedSync: false,
      proof: proofRes.proof,
    });

    const mockPack = {
      schemaVersion: 1 as const,
      packVersion: '2026.12.08-v1',
      generatedAt: '2026-12-08T00:00:00Z',
      bookId: 'arquivos_secretos_01',
      book: {
        id: 'arquivos_secretos_01',
        title: 'Arquivos Secretos #01',
        fileName: 'Arquivos-Secretos-01.pdf',
        pageCount: 74,
        toc: [],
      },
      entities: [
        {
          id: 'power__arquivos_secretos_01__poder_teste',
          category: 'power' as const,
          subCategory: 'Poder Geral',
          name: 'Poder Teste AS01',
          bookId: 'arquivos_secretos_01',
          bookTitle: 'Arquivos Secretos #01',
          sourcePdf: 'Arquivos-Secretos-01.pdf',
          pageNumber: 12,
          summary: 'Resumo teste',
          description: 'Descrição completa teste',
          tags: ['Teste'],
        },
      ],
      pages: [{ pageNumber: 12, section: 'Poderes', text: 'Texto Oficial da página 12' }],
    };

    let sawIfNoneMatch = false;
    const mockFetch: typeof fetch = async (_input, init) => {
      const parsedBody = JSON.parse(String(init?.body || '{}'));
      if (parsedBody.ifNoneMatchPackVersion) {
        sawIfNoneMatch = true;
      }
      return new Response(
        JSON.stringify({
          ok: true,
          bookId: 'arquivos_secretos_01',
          packVersion: '2026.12.08-v1',
          pack: mockPack,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const hydrated = await CloudSyncManager.getInstance().hydrateMissingCuratedPacks({
      fetchImpl: mockFetch,
      endpointUrl: 'https://mock.supabase.co/functions/v1/curated-book-pack',
    });

    assert.strictEqual(hydrated, 1);
    assert.strictEqual(
      sawIfNoneMatch,
      false,
      'Sem pack físico local, não deve enviar ifNoneMatchPackVersion'
    );
    assert.strictEqual(defaultRepository.hasCuratedBookPack('arquivos_secretos_01'), true);
    assert.strictEqual(
      defaultRepository.getBookPage('arquivos_secretos_01', 12)?.text,
      'Texto Oficial da página 12'
    );
  });

  test('9. SOL-ERR-007: Edge Function e fetchCuratedBookPack suportam Senha Mestre via CURATED_PACK_MASTER_PASSWORD_HASHES com rate limit e segurança', async () => {
    const sampleSecret = 'SENHA-MESTRE-TESTE-2026';
    const expectedHash = await computeMasterPasswordHash(sampleSecret);

    const mockPack = {
      schemaVersion: 1,
      packVersion: '2026.12.08-v1',
      generatedAt: '2026.12.08T00:00:00Z',
      bookId: 'sobrevivendo_ao_horror',
      book: {
        id: 'sobrevivendo_ao_horror',
        title: 'Sobrevivendo ao Horror',
        fileName: 'Sobrevivendo ao Horror.pdf',
        pageCount: 226,
        toc: [],
      },
      entities: [],
      pages: [{ pageNumber: 1, section: 'Capa', text: 'Sobrevivendo ao Horror' }],
    };

    // 9.1 Sem secret configurado -> 503 MASTER_AUTH_NOT_CONFIGURED
    const resUnconfigured = await handleCuratedPackRequest(
      new Request('https://mock.supabase.co/functions/v1/curated-book-pack', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookId: 'sobrevivendo_ao_horror',
          masterPassword: sampleSecret,
        }),
      }),
      {
        getEnv: () => undefined,
        loadPackManifest: async () => ({ packVersion: '2026.12.08-v1', packs: {} }),
        loadPackInline: async () => mockPack,
      }
    );
    assert.strictEqual(resUnconfigured.status, 503);
    const jsonUnconfigured = await resUnconfigured.json();
    assert.strictEqual(jsonUnconfigured.error, 'MASTER_AUTH_NOT_CONFIGURED');

    // 9.2 Senha errada -> 403 MASTER_AUTH_REJECTED
    const resWrong = await handleCuratedPackRequest(
      new Request('https://mock.supabase.co/functions/v1/curated-book-pack', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookId: 'sobrevivendo_ao_horror',
          masterPassword: 'SENHA-ERRADA',
        }),
      }),
      {
        getEnv: (k) => (k === 'CURATED_PACK_MASTER_PASSWORD_HASHES' ? expectedHash : undefined),
        loadPackManifest: async () => ({ packVersion: '2026.12.08-v1', packs: {} }),
        loadPackInline: async () => mockPack,
      }
    );
    assert.strictEqual(resWrong.status, 403);
    const jsonWrong = await resWrong.json();
    assert.strictEqual(jsonWrong.error, 'MASTER_AUTH_REJECTED');

    // 9.3 fetchCuratedBookPack({ bookId, masterPassword }) baixa e valida o pack com senha válida
    const edgeFetch: typeof fetch = async (input, init) => {
      const req = new Request(typeof input === 'string' ? input : (input as Request).url, {
        method: init?.method || 'POST',
        headers: init?.headers,
        body: init?.body,
      });
      return await handleCuratedPackRequest(req, {
        getEnv: (k) => (k === 'CURATED_PACK_MASTER_PASSWORD_HASHES' ? expectedHash : undefined),
        loadPackManifest: async () => ({
          packVersion: '2026.12.08-v1',
          packs: { sobrevivendo_ao_horror: { packVersion: '2026.12.08-v1' } },
        }),
        loadPackInline: async () => mockPack,
      });
    };

    const fetchOk = await fetchCuratedBookPack({
      bookId: 'sobrevivendo_ao_horror',
      masterPassword: 'senha mestre teste 2026',
      endpointUrl: 'https://mock.supabase.co/functions/v1/curated-book-pack',
      fetchImpl: edgeFetch,
    });
    assert.strictEqual(fetchOk.status, 'downloaded');
    assert.strictEqual(fetchOk.pack?.bookId, 'sobrevivendo_ao_horror');
  });

  test('10. pendingPackEntities: preserva nomes legíveis de habilidades, origens e trilhas quando o pack ainda não foi hidratado', () => {
    const parsedPower = parseFallbackEntityRef('power__sobrevivendo_ao_horror__contatos_oportunos');
    assert.strictEqual(parsedPower.bookId, 'sobrevivendo_ao_horror');
    assert.strictEqual(parsedPower.bookTitle, 'Sobrevivendo ao Horror');
    assert.strictEqual(parsedPower.displayName, 'Contatos Oportunos');
    assert.strictEqual(parsedPower.categoryGroup, 'general');

    const parsedRitual = parseFallbackEntityRef('ritual__livro_base__decadencia');
    assert.strictEqual(parsedRitual.categoryGroup, 'ritual');
    assert.strictEqual(parsedRitual.displayName, 'Decadencia');

    const unresolved = findUnresolvedCharacterEntityRefs(
      {
        entityIds: [
          'power__sobrevivendo_ao_horror__contatos_oportunos',
          'skill__livro_base__atletismo',
        ],
        originId: 'origin__arquivos_secretos_03__sobrevivente_urbano',
        trackId: 'track__sobrevivendo_ao_horror__monstruoso',
      },
      (id) =>
        id === 'skill__livro_base__atletismo'
          ? ({ id, name: 'Atletismo', category: 'skill' } as any)
          : undefined
    );

    assert.strictEqual(unresolved.missingEntityIds.length, 1);
    assert.strictEqual(unresolved.missingOrigin?.displayName, 'Sobrevivente Urbano');
    assert.strictEqual(unresolved.missingTrack?.displayName, 'Monstruoso');
    assert.strictEqual(unresolved.totalMissingCount, 3);
    assert.deepStrictEqual(unresolved.affectedBookTitles.sort(), [
      'Arquivos Secretos #03',
      'Sobrevivendo ao Horror',
    ]);
  });

  test('11. supabase-ops-guardian: registra skill centralizada, roteamento obrigatório e resolução CLI em upload_curated_packs.js', () => {
    const rootDir = path.resolve(__dirname, '..');
    const supabaseSkillPath = path.join(
      rootDir,
      '.agents',
      'skills',
      'supabase-ops-audit',
      'SKILL.md'
    );
    assert.ok(fs.existsSync(supabaseSkillPath), 'Skill supabase-ops-audit deve existir');

    const supabaseSkill = fs.readFileSync(supabaseSkillPath, 'utf8');
    for (const token of [
      'name: supabase-ops-audit',
      'avkzalgedowqyjejmtql',
      'db push',
      '--no-verify-jwt',
      '--sync-proofs',
      'curated-book-pack',
      'support-webhook',
    ]) {
      assert.ok(supabaseSkill.includes(token), `Skill supabase-ops-audit deve conter "${token}"`);
    }

    const gemini = fs.readFileSync(path.join(rootDir, 'GEMINI.md'), 'utf8');
    assert.ok(gemini.includes('supabase-ops-guardian'));
    assert.ok(gemini.includes('supabase-ops-audit'));

    const triageJson = JSON.parse(
      fs.readFileSync(path.join(rootDir, 'data', 'request_triage_questions.json'), 'utf8')
    );
    const specialistIds = (triageJson.specialists || []).map((s: any) => s.id);
    assert.ok(specialistIds.includes('supabase-ops-guardian'));

    for (const relPath of [
      '.agents/skills/request-triage/SKILL.md',
      '.agents/skills/screenshot-bug-triage/SKILL.md',
      '.agents/skills/update-recorder/SKILL.md',
    ]) {
      const content = fs.readFileSync(path.join(rootDir, relPath), 'utf8');
      assert.ok(
        content.includes('supabase-ops-guardian') || content.includes('supabase-ops-audit'),
        `${relPath} deve referenciar supabase-ops-guardian`
      );
    }

    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const uploadScript = require('../scripts/upload_curated_packs.js');
    assert.strictEqual(
      uploadScript.extractProjectRefFromSupabaseUrl('https://avkzalgedowqyjejmtql.supabase.co'),
      'avkzalgedowqyjejmtql'
    );
    assert.strictEqual(uploadScript.extractProjectRefFromSupabaseUrl('https://example.com'), null);

    const parsedCli = uploadScript.parseServiceRoleKeyFromCliOutput(
      'Warning: test\n[{"name":"anon","api_key":"anon_123"},{"name":"service_role","api_key":"eyJ.valid.service.role"},{"id":"secret_masked","type":"secret","api_key":"sb_secret_..."}]'
    );
    assert.strictEqual(parsedCli, 'eyJ.valid.service.role');

    const maskedOnlyCli = uploadScript.parseServiceRoleKeyFromCliOutput(
      '[{"id":"default","type":"secret","api_key":"sb_secret_YE_0X·"}]'
    );
    assert.strictEqual(maskedOnlyCli, '');
  });
});

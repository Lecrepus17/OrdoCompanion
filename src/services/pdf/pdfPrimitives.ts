import { BookPage, BookWithPages, CompendiumEntity, TocEntry } from '../../types/compendium';
import { latin1BytesToString, utf8ByteArrayToStringLossy } from '../../utils/agentSharing';

/**
 * Implementação SHA-256 compatível com Web, Node e React Native/Hermes sem dependências nativas externas.
 */
export async function computeSha256Hex(bytes: Uint8Array): Promise<string> {
  try {
    if (typeof globalThis !== 'undefined' && (globalThis as any).crypto?.subtle) {
      const hashBuffer = await (globalThis as any).crypto.subtle.digest('SHA-256', bytes);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {}
  return computeSha256Sync(bytes);
}

export function computeSha256Sync(bytes: Uint8Array): string {
  // Proteção contra Out-of-Memory e travamento no celular com arquivos grandes (> 5MB)
  if (bytes.length > 5_000_000) {
    const headLen = 500_000;
    const tailLen = 500_000;
    const sample = new Uint8Array(headLen + tailLen + 8);
    sample.set(bytes.subarray(0, headLen), 0);
    sample.set(bytes.subarray(bytes.length - tailLen), headLen);
    const view = new DataView(sample.buffer);
    view.setUint32(sample.length - 8, Math.floor(bytes.length / 0x100000000), false);
    view.setUint32(sample.length - 4, bytes.length >>> 0, false);
    return computeSha256InternalSync(sample);
  }
  return computeSha256InternalSync(bytes);
}

function computeSha256InternalSync(bytes: Uint8Array): string {
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const l = bytes.length;
  const bitLenHi = Math.floor((l * 8) / 0x100000000);
  const bitLenLo = (l * 8) >>> 0;
  const paddedLen = ((l + 9 + 63) >> 6) << 6;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[l] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, bitLenHi, false);
  view.setUint32(paddedLen - 4, bitLenLo, false);

  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const v1 = w[i - 15];
      const s0 = ((v1 >>> 7) | (v1 << 25)) ^ ((v1 >>> 18) | (v1 << 14)) ^ (v1 >>> 3);
      const v2 = w[i - 2];
      const s1 = ((v2 >>> 17) | (v2 << 15)) ^ ((v2 >>> 19) | (v2 << 13)) ^ (v2 >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((v) => v.toString(16).padStart(8, '0'))
    .join('');
}

export function slugifyPdfName(fileName: string): string {
  const withoutExt = (fileName || '').replace(/\.pdf$/i, '');
  const withoutVersion = withoutExt
    .replace(/(?:[-_\s]+v\d+(?:[-_.]\d+)*)+$/i, '')
    .replace(/\.+/g, '-');
  return withoutVersion
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase();
}

/**
 * Estima a contagem de páginas diretamente dos bytes de um arquivo PDF caso o leitor não informe.
 */
export function estimatePdfPageCountFromBytes(bytes?: Uint8Array): number | undefined {
  if (!bytes || bytes.length < 16) return undefined;
  try {
    const headLen = Math.min(bytes.length, 250000);
    const tailStart = Math.max(0, bytes.length - 250000);
    const sample =
      latin1BytesToString(bytes.subarray(0, headLen)) +
      '\n' +
      (tailStart > 0 ? latin1BytesToString(bytes.subarray(tailStart)) : '');

    const counts: number[] = [];
    const regex = /\/Type\s*\/Pages\b[^>]*?\/Count\s+(\d+)|\/Count\s+(\d+)\s+[^>]*?\/Type\s*\/Pages\b/g;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(sample)) !== null) {
      const n = parseInt(match[1] || match[2], 10);
      if (!isNaN(n) && n > 0 && n < 5000) {
        counts.push(n);
      }
    }
    if (counts.length > 0) {
      return Math.max(...counts);
    }
  } catch {}
  return undefined;
}

export function extractPagesFromPdfBytesFallback(
  bytes: Uint8Array,
  defaultSection: string,
  pageCountOverride?: number
): BookPage[] {
  const estCount = pageCountOverride || estimatePdfPageCountFromBytes(bytes) || 1;
  const rawStr = utf8ByteArrayToStringLossy(bytes.subarray(0, Math.min(bytes.length, 500000)));

  const textChunks: string[] = [];
  const parenRegex = /\(([^()\\]{3,200})\)/g;
  let m: RegExpExecArray | null;
  while ((m = parenRegex.exec(rawStr)) !== null) {
    const cleaned = m[1].replace(/\s+/g, ' ').trim();
    if (/[A-Za-zÀ-ÖØ-öø-ÿ]{3,}/.test(cleaned)) {
      textChunks.push(cleaned);
    }
    if (textChunks.length >= 200) break;
  }

  const combinedText = textChunks.join('\n');
  const pages: BookPage[] = [];
  const safeCount = Math.min(Math.max(1, estCount), 1000);
  for (let i = 1; i <= safeCount; i++) {
    pages.push({
      pageNumber: i,
      section: defaultSection,
      text: i === 1 && combinedText ? combinedText : `Página ${i} de ${defaultSection}`,
    });
  }
  return pages;
}

/**
 * Aplica os mesmos padrões de extração de entidades de `scripts/parse_entities.py`
 * garantindo que cada item salve seu `bookId`, `bookTitle` e `sourcePdf`.
 */
export function parseEntitiesFromExtractedBook(
  book: BookWithPages,
  sourcePdfName: string
): CompendiumEntity[] {
  const entities: CompendiumEntity[] = [];
  const seenIds = new Set<string>();

  const makeEntityId = (category: string, name: string) => {
    const slug = name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
    return `${category}__${book.id}__${slug || Date.now()}`;
  };

  for (const page of book.pages) {
    const txt = page.text || '';
    if (!txt.trim()) continue;

    const ritualRegex =
      /([^\n]{3,45})\n+(?:(SANGUE|MORTE|CONHECIMENTO|ENERGIA|MEDO)\s*(\d)?[^\n]*\n+)?[•\s]*Execução:?\s*([^\n;]+)(?:;\s*|\n+\s*)Alcance:?\s*([^\n;]+)(?:;\s*|\n+\s*)(?:Alvo|Área|Efeito):?\s*([^\n;]+)(?:(?:;\s*|\n+\s*)Duração:?\s*([^\n;]+))?(?:(?:;\s*|\n+\s*)Resistência:?\s*([^\n;]+))?/gi;
    let rm: RegExpExecArray | null;
    while ((rm = ritualRegex.exec(txt)) !== null) {
      const rawName = rm[1].trim();
      const elementRaw = (rm[2] || 'Medo').trim();
      const element =
        elementRaw.charAt(0).toUpperCase() + elementRaw.slice(1).toLowerCase();
      const circle = parseInt(rm[3] || '1', 10) || 1;
      const id = makeEntityId('ritual', rawName);
      if (!seenIds.has(id)) {
        seenIds.add(id);
        entities.push({
          id,
          category: 'ritual',
          subCategory: `Ritual de ${circle}º Círculo`,
          name: rawName,
          bookId: book.id,
          bookTitle: book.title,
          sourcePdf: sourcePdfName,
          pageNumber: page.pageNumber,
          element,
          circle,
          execution: rm[4]?.trim(),
          range: rm[5]?.trim(),
          target: rm[6]?.trim(),
          duration: rm[7]?.trim() || 'Instantânea',
          resistance: rm[8]?.trim() || 'Nenhuma',
          summary: `${element} ${circle}º Círculo • Execução: ${rm[4]?.trim()} • Alcance: ${rm[5]?.trim()}`,
          description: txt.slice(rm.index, Math.min(txt.length, rm.index + 900)).trim(),
          tags: ['Ritual', element, `${circle}º Círculo`, book.title],
        });
      }
    }

    const creatureRegex = /([^\n]{3,45})\s+VD\s+(\d+)[\s\S]{1,400}?DEFESA\s+(\d+)[\s\S]{1,300}?PV\s+(\d+)/gi;
    let cm: RegExpExecArray | null;
    while ((cm = creatureRegex.exec(txt)) !== null) {
      const rawName = cm[1].replace(/^(CRIATURA|AMEAÇA)\s+/i, '').trim();
      const vd = parseInt(cm[2], 10) || 20;
      const defense = parseInt(cm[3], 10) || 15;
      const pv = parseInt(cm[4], 10) || 50;
      const id = makeEntityId('creature', rawName);
      if (!seenIds.has(id)) {
        seenIds.add(id);
        entities.push({
          id,
          category: 'creature',
          subCategory: 'Ameaça Paranormal',
          name: rawName,
          bookId: book.id,
          bookTitle: book.title,
          sourcePdf: sourcePdfName,
          pageNumber: page.pageNumber,
          element: 'Medo',
          vd,
          defense,
          pv,
          summary: `VD ${vd} • Defesa ${defense} • PV ${pv}`,
          description: txt.slice(cm.index, Math.min(txt.length, cm.index + 1200)).trim(),
          tags: ['Ameaça', `VD ${vd}`, book.title],
        });
      }
    }
  }

  if (entities.length === 0) {
    const firstPageText = book.pages[0]?.text || `Conteúdo extraído de ${book.title}`;
    entities.push({
      id: makeEntityId('rule', book.title),
      category: 'rule',
      subCategory: 'Suplemento / Documento PDF',
      name: book.title,
      bookId: book.id,
      bookTitle: book.title,
      sourcePdf: sourcePdfName,
      pageNumber: 1,
      element: 'Nenhum',
      summary: `Documento PDF (${book.pageCount} páginas) • Origem: ${sourcePdfName}`,
      description: firstPageText.slice(0, 1500),
      tags: ['PDF Importado', book.title],
    });
  }

  return entities;
}

export function buildFallbackBookWithPagesFromBytes(input: {
  bookId: string;
  bookTitle: string;
  fileName: string;
  bytes?: Uint8Array;
  pageCount?: number;
  toc?: TocEntry[];
}): { book: BookWithPages; entities: CompendiumEntity[] } {
  const pages =
    input.bytes && input.bytes.length > 0
      ? extractPagesFromPdfBytesFallback(input.bytes, input.bookTitle, input.pageCount)
      : [
          {
            pageNumber: 1,
            section: input.bookTitle,
            text: `Documento PDF local: ${input.bookTitle}`,
          },
        ];

  const book: BookWithPages = {
    id: input.bookId,
    title: input.bookTitle,
    fileName: input.fileName,
    pageCount: input.pageCount || pages.length,
    toc:
      input.toc && input.toc.length > 0
        ? input.toc
        : [{ level: 1, title: input.bookTitle, page: 1 }],
    pages,
    isUnlocked: true,
    unlockMethod: 'pdf_upload',
    localPdfAvailable: true,
  };

  const entities = parseEntitiesFromExtractedBook(book, input.fileName);
  return { book, entities };
}

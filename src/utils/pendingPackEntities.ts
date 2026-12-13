import { BookInfo, CharacterSheet, CompendiumEntity } from '../types/compendium';

const FALLBACK_BOOK_TITLES: Record<string, string> = {
  livro_base: 'Livro Base',
  sobrevivendo_ao_horror: 'Sobrevivendo ao Horror',
  arquivos_secretos_01: 'Arquivos Secretos #01',
  arquivos_secretos_02: 'Arquivos Secretos #02',
  arquivos_secretos_03: 'Arquivos Secretos #03',
  arquivos_secretos_04: 'Arquivos Secretos #04',
  arquivos_secretos_05: 'Arquivos Secretos #05',
  arquivos_secretos_06: 'Arquivos Secretos #06',
  arquivos_secretos_07: 'Arquivos Secretos #07',
  arquivos_secretos_09: 'Arquivos Secretos #09',
  arquivos_secretos_11: 'Arquivos Secretos #11',
};

const LOWERCASE_WORDS = new Set([
  'a',
  'ao',
  'aos',
  'as',
  'com',
  'da',
  'das',
  'de',
  'do',
  'dos',
  'e',
  'em',
  'na',
  'nas',
  'no',
  'nos',
  'o',
  'os',
  'ou',
  'para',
  'por',
  'sem',
]);

export interface FallbackEntityRef {
  id: string;
  category: string;
  bookId: string;
  bookTitle: string;
  displayName: string;
  categoryGroup: 'class_power' | 'paranormal_power' | 'ritual' | 'general';
}

export interface UnresolvedCharacterEntityRefs {
  missingEntityIds: FallbackEntityRef[];
  missingOrigin?: FallbackEntityRef;
  missingTrack?: FallbackEntityRef;
  affectedBookTitles: string[];
  totalMissingCount: number;
}

function humanizeSlug(rawSlug: string): string {
  const words = String(rawSlug || '')
    .split(/[_-]+/)
    .map((w) => w.trim())
    .filter(Boolean);
  if (words.length === 0) return 'Registro Pendente';

  return words
    .map((word, idx) => {
      const lower = word.toLowerCase();
      if (idx > 0 && LOWERCASE_WORDS.has(lower)) {
        return lower;
      }
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
}

/**
 * Extrai nome legível, categoria e livro de origem de um ID canônico
 * (`<category>__<bookId>__<slug>`) quando o pack correspondente ainda não está instalado.
 */
export function parseFallbackEntityRef(
  entityId: string,
  catalogBooks?: BookInfo[]
): FallbackEntityRef {
  const cleanId = String(entityId || '').trim();
  const parts = cleanId.split('__');

  let category = 'power';
  let bookId = '';
  let slug = cleanId;

  if (parts.length >= 3) {
    category = parts[0] || 'power';
    bookId = parts[1] || '';
    slug = parts.slice(2).join('_');
  } else if (parts.length === 2) {
    category = parts[0] || 'power';
    slug = parts[1] || cleanId;
  }

  const matchedBook = bookId ? catalogBooks?.find((b) => b.id === bookId) : undefined;
  const bookTitle =
    matchedBook?.title ||
    (bookId ? FALLBACK_BOOK_TITLES[bookId] || humanizeSlug(bookId) : 'Suplemento Pendente');

  const displayName = humanizeSlug(slug);
  const categoryGroup: FallbackEntityRef['categoryGroup'] =
    category === 'ritual' ? 'ritual' : 'general';

  return {
    id: cleanId,
    category,
    bookId,
    bookTitle,
    displayName,
    categoryGroup,
  };
}

/**
 * Identifica vínculos da ficha (`entityIds`, `originId`, `trackId`) que não resolvem
 * temporariamente via `getEntityById` devido a packs pendentes de hidratação.
 */
export function findUnresolvedCharacterEntityRefs(
  char: Pick<CharacterSheet, 'entityIds' | 'originId' | 'trackId'>,
  getEntityById: (id: string) => CompendiumEntity | undefined,
  catalogBooks?: BookInfo[]
): UnresolvedCharacterEntityRefs {
  const missingEntityIds: FallbackEntityRef[] = [];
  const bookTitlesSet = new Set<string>();
  const seen = new Set<string>();

  for (const eid of char.entityIds || []) {
    if (!eid || seen.has(eid)) continue;
    seen.add(eid);
    if (!getEntityById(eid)) {
      const ref = parseFallbackEntityRef(eid, catalogBooks);
      missingEntityIds.push(ref);
      if (ref.bookTitle) bookTitlesSet.add(ref.bookTitle);
    }
  }

  let missingOrigin: FallbackEntityRef | undefined;
  if (char.originId && !getEntityById(char.originId)) {
    missingOrigin = parseFallbackEntityRef(char.originId, catalogBooks);
    if (missingOrigin.bookTitle) bookTitlesSet.add(missingOrigin.bookTitle);
  }

  let missingTrack: FallbackEntityRef | undefined;
  if (char.trackId && !getEntityById(char.trackId)) {
    missingTrack = parseFallbackEntityRef(char.trackId, catalogBooks);
    if (missingTrack.bookTitle) bookTitlesSet.add(missingTrack.bookTitle);
  }

  const totalMissingCount =
    missingEntityIds.length + (missingOrigin ? 1 : 0) + (missingTrack ? 1 : 0);

  return {
    missingEntityIds,
    missingOrigin,
    missingTrack,
    affectedBookTitles: Array.from(bookTitlesSet),
    totalMissingCount,
  };
}

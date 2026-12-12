import fs from 'node:fs';
import path from 'node:path';
import { BookInfo, BookWithPages, CompendiumEntity, CuratedBookPack } from '../src/types/compendium';
import coreSeedRaw from '../src/data/seed/core_compendium_seed.json';

const ROOT_DIR = path.resolve(__dirname, '..');
const PACKS_DIR = path.join(ROOT_DIR, 'data', 'packs');
const MANIFEST_PATH = path.join(PACKS_DIR, 'manifest.json');

let cachedPacks: CuratedBookPack[] | null = null;

export function hasLocalCuratedPacks(): boolean {
  return fs.existsSync(MANIFEST_PATH);
}

export function loadLocalPackManifest(): {
  schemaVersion: number;
  packVersion: string;
  generatedAt: string;
  totalBooks: number;
  totalEntities: number;
  totalPages: number;
  packs: Record<string, any>;
} | null {
  if (!fs.existsSync(MANIFEST_PATH)) return null;
  return JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
}

export function loadAllLocalPacks(): CuratedBookPack[] {
  if (cachedPacks) return cachedPacks;
  const manifest = loadLocalPackManifest();
  if (!manifest || !manifest.packs) return [];

  const list: CuratedBookPack[] = [];
  for (const meta of Object.values(manifest.packs)) {
    const filePath = path.join(PACKS_DIR, meta.packFile || `${meta.bookId}.pack.json`);
    if (fs.existsSync(filePath)) {
      list.push(JSON.parse(fs.readFileSync(filePath, 'utf8')) as CuratedBookPack);
    }
  }
  cachedPacks = list;
  return list;
}

export function loadMergedCompendiumForTests(): {
  books: BookInfo[];
  entities: CompendiumEntity[];
} {
  const packs = loadAllLocalPacks();
  if (packs.length === 0) {
    return {
      books: (coreSeedRaw.books || []) as unknown as BookInfo[],
      entities: (coreSeedRaw.entities || []) as unknown as CompendiumEntity[],
    };
  }

  const books: BookInfo[] = [];
  const entities: CompendiumEntity[] = [];
  for (const p of packs) {
    books.push(p.book);
    entities.push(...p.entities);
  }
  return { books, entities };
}

export function loadMergedPagesForTests(): {
  books: Record<string, BookWithPages>;
} {
  const packs = loadAllLocalPacks();
  const books: Record<string, BookWithPages> = {};
  for (const p of packs) {
    books[p.bookId] = {
      ...p.book,
      pages: p.pages,
    };
  }
  return { books };
}

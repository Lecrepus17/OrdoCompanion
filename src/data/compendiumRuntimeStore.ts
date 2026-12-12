import coreCompendiumSeedRaw from './seed/core_compendium_seed.json';
import { BookInfo, CompendiumEntity } from '../types/compendium';

export interface CoreCompendiumSeedPayload {
  version: string;
  schemaVersion: number;
  packVersion: string;
  generatedAt: string;
  stats?: {
    coreEntities: number;
    catalogBooks: number;
    totalCatalogEntities: number;
  };
  books: BookInfo[];
  entities: CompendiumEntity[];
}

export const CORE_COMPENDIUM_SEED = coreCompendiumSeedRaw as unknown as CoreCompendiumSeedPayload;

const coreEntityMap = new Map<string, CompendiumEntity>(
  (CORE_COMPENDIUM_SEED.entities || []).map((e) => [e.id, e])
);

const packEntitiesByBook = new Map<string, Map<string, CompendiumEntity>>();
const runtimeEntityIndex = new Map<string, CompendiumEntity>(coreEntityMap);

function rebuildRuntimeIndex(): void {
  runtimeEntityIndex.clear();
  for (const [id, ent] of coreEntityMap.entries()) {
    runtimeEntityIndex.set(id, ent);
  }
  for (const bookMap of packEntitiesByBook.values()) {
    for (const [id, ent] of bookMap.entries()) {
      runtimeEntityIndex.set(id, ent);
    }
  }
}

export function registerRuntimePackEntities(bookId: string, entities: CompendiumEntity[]): void {
  const map = new Map<string, CompendiumEntity>();
  for (const ent of entities || []) {
    if (ent && ent.id) {
      map.set(ent.id, ent);
    }
  }
  packEntitiesByBook.set(bookId, map);
  rebuildRuntimeIndex();
}

export function unregisterRuntimePackEntities(bookId: string): void {
  if (packEntitiesByBook.delete(bookId)) {
    rebuildRuntimeIndex();
  }
}

export function resetRuntimeCompendiumStore(): void {
  packEntitiesByBook.clear();
  rebuildRuntimeIndex();
}

export function getRuntimeCompendiumEntityById(id: string): CompendiumEntity | undefined {
  return runtimeEntityIndex.get(id);
}

export function getRuntimeCompendiumEntities(): CompendiumEntity[] {
  return Array.from(runtimeEntityIndex.values());
}

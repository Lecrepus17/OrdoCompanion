import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  BookInfo,
  BookPage,
  BookUnlockMethod,
  BookWithPages,
  Campaign,
  CatalogBookInfo,
  CharacterSheet,
  CompendiumEntity,
  CompendiumFilters,
  CompendiumSearchOptions,
  CuratedBookPack,
  CustomCatalogItem,
  CustomWeapon,
  EntityCategory,
  EntityClassFilter,
  ExcludableType,
  SavedList,
  UnlockedBookRecord,
  UserProfile,
  DEFAULT_USER_PROFILE,
  DEFAULT_PINNED_TABS,
  DEFAULT_HIDDEN_TABS,
} from '../types/compendium';
import { isLegacyDefaultNavigationConfig } from '../utils/tabNavigation';
import { generateUniqueUserId, isLegacySharedUserId } from '../utils/userIdentity';
import { IDataRepository } from './IDataRepository';
import { localPdfStorage } from '../services/pdf/PdfAccessService';
import { curatedPackStorage } from '../services/pdf/CuratedBookPackService';
import { clearAllSecureItems } from '../utils/secureStorage';
import { SUPPORT_PRIVACY_CONSENT_KEY } from '../services/support/SupportService';
import {
  CORE_COMPENDIUM_SEED,
  registerRuntimePackEntities,
  resetRuntimeCompendiumStore,
  unregisterRuntimePackEntities,
} from '../data/compendiumRuntimeStore';
import { isEntityCompatibleWithAgent } from '../utils/compendiumAgentFilter';

export const UNLOCKED_BOOKS_STORAGE_KEY = '@ordem_paranormal:unlocked_books_v1';

const STORAGE_KEYS = {
  CUSTOM_ENTITIES: '@ordem_paranormal:custom_entities_v1',
  EDITED_ENTITIES: '@ordem_paranormal:edited_entities_v1',
  UNLOCKED_BOOKS: UNLOCKED_BOOKS_STORAGE_KEY,
  DYNAMIC_BOOKS: '@ordem_paranormal:dynamic_books_v1',
  DYNAMIC_ENTITIES: '@ordem_paranormal:dynamic_entities_v1',
  FAVORITES: '@ordem_paranormal:favorites_v1',
  SAVED_LISTS: '@ordem_paranormal:saved_lists_v1',
  CHARACTERS: '@ordem_paranormal:characters_v1',
  CAMPAIGNS: '@ordem_paranormal:campaigns_v1',
  CUSTOM_WEAPONS: '@ordem_paranormal:custom_weapons_v1',
  CUSTOM_ITEMS: '@ordem_paranormal:custom_items_v1',
  USER_PROFILE: '@ordem_paranormal:user_profile_v1',
  DELETED_CHARACTER_IDS: '@ordem_paranormal:deleted_character_ids_v1',
  DELETED_CAMPAIGN_IDS: '@ordem_paranormal:deleted_campaign_ids_v1',
  DELETED_CUSTOM_WEAPON_IDS: '@ordem_paranormal:deleted_custom_weapon_ids_v1',
  DELETED_CUSTOM_ITEM_IDS: '@ordem_paranormal:deleted_custom_item_ids_v1',
  DELETED_DYNAMIC_BOOK_IDS: '@ordem_paranormal:deleted_dynamic_book_ids_v1',
  DELETED_CUSTOM_ENTITY_IDS: '@ordem_paranormal:deleted_custom_entity_ids_v1',
  REVERTED_EDITED_ENTITY_IDS: '@ordem_paranormal:reverted_edited_entity_ids_v1',
  DELETED_SAVED_LIST_IDS: '@ordem_paranormal:deleted_saved_list_ids_v1',
  REMOVED_FAVORITE_IDS: '@ordem_paranormal:removed_favorite_ids_v1',
  LOCKED_BOOK_IDS: '@ordem_paranormal:locked_book_ids_v1',
};

export function normalizeText(str: string): string {
  return (str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function sortBooksCanonical<T extends BookInfo>(books: T[]): T[] {
  return [...books].sort((a, b) => {
    const keyA = getBookPriority(a);
    const keyB = getBookPriority(b);
    if (keyA.priority !== keyB.priority) {
      return keyA.priority - keyB.priority;
    }
    if (keyA.num !== keyB.num) {
      return keyA.num - keyB.num;
    }
    return (a.title || '').localeCompare(b.title || '', 'pt-BR');
  });
}

function getBookPriority(book: BookInfo): { priority: number; num: number } {
  const all = `${book.id || ''} ${book.title || ''} ${book.fileName || ''}`.toLowerCase();
  if (all.includes('livro_base') || all.includes('livro base')) {
    return { priority: 0, num: 0 };
  }
  if (all.includes('sobrevivendo') || all.includes('horror')) {
    return { priority: 1, num: 0 };
  }
  if (all.includes('arquivo')) {
    const match = all.match(/\d+/);
    const num = match ? parseInt(match[0], 10) : 999;
    return { priority: 2, num };
  }
  return { priority: 3, num: 0 };
}

export function getEntityClasses(
  ent: CompendiumEntity
): Array<EntityClassFilter> {
  const cn = (ent.className || '').trim().toLowerCase();
  const sc = (ent.subCategory || '').trim().toLowerCase();
  const name = (ent.name || '').trim().toLowerCase();
  const cat = ent.category;
  const tags = (ent.tags || []).map((t) => t.trim().toLowerCase());

  const matched: Array<'Combatente' | 'Especialista' | 'Ocultista'> = [];

  const check = (term: string) => {
    if (cat === 'class') {
      return name.includes(term);
    }
    return (
      cn.includes(term) ||
      sc.includes(term) ||
      tags.includes(term) ||
      tags.includes(`poder de ${term}`) ||
      tags.includes(`trilha de ${term}`)
    );
  };

  if (check('combatente')) matched.push('Combatente');
  if (check('especialista')) matched.push('Especialista');
  if (check('ocultista')) matched.push('Ocultista');

  if (matched.length === 0) {
    return ['none'];
  }
  return matched;
}

export function isEntityExcluded(
  ent: CompendiumEntity,
  excludedTypes?: ExcludableType[]
): boolean {
  if (!excludedTypes || excludedTypes.length === 0) return false;

  for (const t of excludedTypes) {
    if (
      t === 'rules' &&
      ent.category === 'rule' &&
      ent.subCategory !== 'Dossiê / Caso (Arquivos Secretos)' &&
      !ent.bookId.startsWith('arquivos_secretos')
    ) {
      return true;
    }
    if (
      t === 'missionStories' &&
      ent.category === 'rule' &&
      (ent.subCategory === 'Dossiê / Caso (Arquivos Secretos)' ||
        ent.bookId.startsWith('arquivos_secretos'))
    ) {
      return true;
    }
    if (t === 'creatures' && ent.category === 'creature') {
      return true;
    }
    if (t === 'items' && ent.category === 'item') {
      return true;
    }
    if (t === 'weapons' && ent.category === 'weapon') {
      return true;
    }
    if (t === 'origins' && ent.category === 'origin') {
      return true;
    }
    if (t === 'conditions' && (ent.category === 'condition' || ent.category === 'skill')) {
      return true;
    }
    if (t === 'rituals' && ent.category === 'ritual') {
      return true;
    }
    if (t === 'powers' && ent.category === 'power') {
      return true;
    }
  }

  return false;
}

export const DEFAULT_UNLOCKED_BASE_BOOK_ID = 'livro_base';
export const DEFAULT_UNLOCKED_BASE_CATEGORIES: ReadonlySet<EntityCategory> = new Set<EntityCategory>([
  'class',
  'skill',
  'condition',
]);

/**
 * Identifica os registros do núcleo essencial do Livro Base (Classes, Perícias e Condições)
 * que ficam liberados por padrão mesmo antes do upload do PDF, mantendo o livro e os demais
 * registros bloqueados até o envio do arquivo ou Senha Mestre.
 */
export function isDefaultUnlockedBaseEntity(
  entity: Pick<CompendiumEntity, 'bookId' | 'category'>
): boolean {
  return (
    entity.bookId === DEFAULT_UNLOCKED_BASE_BOOK_ID &&
    DEFAULT_UNLOCKED_BASE_CATEGORIES.has(entity.category)
  );
}

export class OfflineDataRepository implements IDataRepository {
  private coreEntitiesMap: Map<string, CompendiumEntity> = new Map();
  private curatedPacksMap: Map<string, CuratedBookPack> = new Map();
  private packEntitiesMap: Map<string, CompendiumEntity> = new Map();
  private customEntitiesMap: Map<string, CompendiumEntity> = new Map();
  private editedEntitiesMap: Map<string, CompendiumEntity> = new Map();
  private dynamicEntitiesMap: Map<string, CompendiumEntity> = new Map();
  private booksList: BookInfo[] = [];
  private dynamicBooksMap: Map<string, BookWithPages> = new Map();
  private unlockedBooksMap: Map<string, UnlockedBookRecord> = new Map();
  private bookFileNameByIdMap: Map<string, string> = new Map();
  private entityCountByBookMap: Map<string, number> = new Map();
  private entityCategoryCountsByBookMap: Map<string, Partial<Record<EntityCategory, number>>> =
    new Map();
  private defaultUnlockedCountByBookMap: Map<string, number> = new Map();
  private booksPagesMap: Map<string, BookWithPages> = new Map();
  private bookPagesByNumMap: Map<string, BookPage> = new Map();
  private pageNormTextCache: WeakMap<BookPage, string> = new WeakMap();
  private entitySearchTextCache: Map<string, string> = new Map();
  private entityClassesCache: Map<string, Array<EntityClassFilter>> = new Map();
  private cachedAllEntities: CompendiumEntity[] | null = null;
  private userProfile: UserProfile = DEFAULT_USER_PROFILE;
  private initialized = false;

  async initialize(): Promise<void> {
    await localPdfStorage.initialize();
    await curatedPackStorage.initialize();

    if (!this.initialized) {
      this.booksList = sortBooksCanonical(CORE_COMPENDIUM_SEED.books || []);
      this.coreEntitiesMap.clear();
      this.bookFileNameByIdMap.clear();
      this.entityCountByBookMap.clear();
      this.entityCategoryCountsByBookMap.clear();
      this.defaultUnlockedCountByBookMap.clear();

      for (const b of this.booksList) {
        this.bookFileNameByIdMap.set(b.id, b.fileName);
        this.entityCountByBookMap.set(b.id, b.entityCount || 0);
        this.entityCategoryCountsByBookMap.set(b.id, b.categoryCounts || {});
        this.defaultUnlockedCountByBookMap.set(b.id, b.defaultUnlockedEntityCount || 0);
      }

      for (const ent of CORE_COMPENDIUM_SEED.entities || []) {
        const sourcePdf =
          ent.sourcePdf || this.bookFileNameByIdMap.get(ent.bookId) || `${ent.bookId}.pdf`;
        const enriched: CompendiumEntity = {
          ...ent,
          sourcePdf,
        };
        this.coreEntitiesMap.set(ent.id, enriched);
        if (isDefaultUnlockedBaseEntity(enriched) && !this.defaultUnlockedCountByBookMap.get(ent.bookId)) {
          this.defaultUnlockedCountByBookMap.set(
            ent.bookId,
            (this.defaultUnlockedCountByBookMap.get(ent.bookId) || 0) + 1
          );
        }
      }
    }

    this.unlockedBooksMap.clear();
    this.dynamicBooksMap.clear();
    this.dynamicEntitiesMap.clear();
    this.customEntitiesMap.clear();
    this.editedEntitiesMap.clear();
    this.curatedPacksMap.clear();
    this.packEntitiesMap.clear();
    this.booksPagesMap.clear();
    this.bookPagesByNumMap.clear();
    resetRuntimeCompendiumStore();
    this.invalidateEntityCache();

    try {
      const [
        customRaw,
        editedRaw,
        profileRaw,
        unlockedRaw,
        dynamicBooksRaw,
        dynamicEntitiesRaw,
      ] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEYS.CUSTOM_ENTITIES),
        AsyncStorage.getItem(STORAGE_KEYS.EDITED_ENTITIES),
        AsyncStorage.getItem(STORAGE_KEYS.USER_PROFILE),
        AsyncStorage.getItem(STORAGE_KEYS.UNLOCKED_BOOKS),
        AsyncStorage.getItem(STORAGE_KEYS.DYNAMIC_BOOKS),
        AsyncStorage.getItem(STORAGE_KEYS.DYNAMIC_ENTITIES),
      ]);

      if (profileRaw) {
        try {
          this.userProfile = { ...DEFAULT_USER_PROFILE, ...JSON.parse(profileRaw) };
          if (isLegacyDefaultNavigationConfig(this.userProfile.navigationConfig)) {
            this.userProfile.navigationConfig = {
              pinnedTabs: [...DEFAULT_PINNED_TABS],
              hiddenTabs: [...DEFAULT_HIDDEN_TABS],
            };
          }
        } catch {}
      } else {
        this.userProfile = {
          ...DEFAULT_USER_PROFILE,
          navigationConfig: {
            pinnedTabs: [...DEFAULT_PINNED_TABS],
            hiddenTabs: [...DEFAULT_HIDDEN_TABS],
          },
        };
      }

      if (isLegacySharedUserId(this.userProfile.id)) {
        this.userProfile = {
          ...this.userProfile,
          id: generateUniqueUserId(),
        };
        try {
          await AsyncStorage.setItem(STORAGE_KEYS.USER_PROFILE, JSON.stringify(this.userProfile));
        } catch {}
      }

      if (unlockedRaw) {
        try {
          const parsedUnlocked = JSON.parse(unlockedRaw);
          if (Array.isArray(parsedUnlocked)) {
            for (const bid of parsedUnlocked) {
              if (typeof bid === 'string' && bid) {
                this.unlockedBooksMap.set(bid, {
                  bookId: bid,
                  unlockedAt: new Date().toISOString(),
                  method: 'pdf_upload',
                });
              }
            }
          } else if (parsedUnlocked && typeof parsedUnlocked === 'object') {
            for (const [bid, rec] of Object.entries(parsedUnlocked)) {
              if (rec && typeof rec === 'object') {
                this.unlockedBooksMap.set(bid, rec as UnlockedBookRecord);
              }
            }
          }
        } catch {}
      }

      if (dynamicBooksRaw) {
        try {
          const parsedDynBooks: BookWithPages[] = JSON.parse(dynamicBooksRaw);
          for (const db of parsedDynBooks) {
            if (db && db.id) {
              this.dynamicBooksMap.set(db.id, db);
              this.bookFileNameByIdMap.set(db.id, db.fileName);
              this.booksPagesMap.set(db.id, db);
              for (const page of db.pages || []) {
                this.bookPagesByNumMap.set(`${db.id}:${page.pageNumber}`, page);
              }
            }
          }
        } catch {}
      }

      if (dynamicEntitiesRaw) {
        try {
          const parsedDynEnts: CompendiumEntity[] = JSON.parse(dynamicEntitiesRaw);
          const dynByBook = new Map<string, CompendiumEntity[]>();
          for (const de of parsedDynEnts) {
            if (de && de.id) {
              const sourcePdf =
                de.sourcePdf || this.bookFileNameByIdMap.get(de.bookId) || `${de.bookId}.pdf`;
              const enriched = { ...de, sourcePdf };
              this.dynamicEntitiesMap.set(de.id, enriched);
              this.entityCountByBookMap.set(
                de.bookId,
                (this.entityCountByBookMap.get(de.bookId) || 0) + 1
              );
              this.incrementBookCategoryCount(de.bookId, de.category);
              const list = dynByBook.get(de.bookId) || [];
              list.push(enriched);
              dynByBook.set(de.bookId, list);
            }
          }
          for (const [bid, list] of dynByBook.entries()) {
            registerRuntimePackEntities(bid, list);
          }
        } catch {}
      }

      // Carrega packs curados salvos offline (IndexedDB na Web ou disco no Android)
      try {
        const installedPacks = await curatedPackStorage.getAllPacks();
        for (const pack of installedPacks) {
          this.applyPackToMemory(pack);
        }
      } catch {}

      if (customRaw) {
        const parsedCustom: CompendiumEntity[] = JSON.parse(customRaw);
        for (const item of parsedCustom) {
          this.customEntitiesMap.set(item.id, {
            ...item,
            sourcePdf: item.sourcePdf || 'Homebrew',
            isCustom: true,
          });
        }
      }

      if (editedRaw) {
        const parsedEdited: Record<string, CompendiumEntity> = JSON.parse(editedRaw);
        for (const [id, item] of Object.entries(parsedEdited)) {
          this.editedEntitiesMap.set(id, { ...item, isEdited: true });
        }
      }
    } catch (e) {
      console.warn('Erro ao carregar customizações locais:', e);
    }

    this.initialized = true;
  }

  private getNormalizedSearchText(ent: CompendiumEntity): string {
    let cached = this.entitySearchTextCache.get(ent.id);
    if (cached === undefined) {
      cached = normalizeText(
        `${ent.name} ${ent.subCategory} ${ent.element} ${ent.summary} ${ent.description} ${ent.bookTitle} ${(ent.tags || []).join(' ')}`
      );
      this.entitySearchTextCache.set(ent.id, cached);
    }
    return cached;
  }

  private getCachedEntityClasses(ent: CompendiumEntity): Array<EntityClassFilter> {
    let cached = this.entityClassesCache.get(ent.id);
    if (cached === undefined) {
      cached = getEntityClasses(ent);
      this.entityClassesCache.set(ent.id, cached);
    }
    return cached;
  }

  private incrementBookCategoryCount(bookId: string, category: EntityCategory): void {
    const map = this.entityCategoryCountsByBookMap.get(bookId) || {};
    map[category] = (map[category] || 0) + 1;
    this.entityCategoryCountsByBookMap.set(bookId, map);
  }

  private invalidateEntityCache(id?: string): void {
    this.cachedAllEntities = null;
    if (id) {
      this.entitySearchTextCache.delete(id);
      this.entityClassesCache.delete(id);
    } else {
      this.entitySearchTextCache.clear();
      this.entityClassesCache.clear();
    }
  }

  // ============================================================================
  // CONTROLE DE ACESSO POR LIVRO / ORIGEM DO PDF
  // ============================================================================

  getUnlockedBookIds(): string[] {
    return Array.from(this.unlockedBooksMap.keys());
  }

  getUnlockedBooksRecordMap(): Record<string, UnlockedBookRecord> {
    return Object.fromEntries(this.unlockedBooksMap.entries());
  }

  isBookUnlocked(bookId: string): boolean {
    if (!bookId || bookId === 'custom') return true;
    return this.unlockedBooksMap.has(bookId);
  }

  isEntityUnlocked(entity: Pick<CompendiumEntity, 'bookId' | 'category'>): boolean {
    if (!entity.bookId || entity.bookId === 'custom') return true;
    if (this.isBookUnlocked(entity.bookId)) return true;
    return isDefaultUnlockedBaseEntity(entity);
  }

  private applyPackToMemory(pack: CuratedBookPack): void {
    const bid = pack.bookId;
    if (!bid) return;
    this.curatedPacksMap.set(bid, pack);

    const fileName = pack.book?.fileName || this.bookFileNameByIdMap.get(bid) || `${bid}.pdf`;
    if (fileName) {
      this.bookFileNameByIdMap.set(bid, fileName);
    }

    // Remove entidades anteriores deste pack antes de reinserir
    for (const [eid, ent] of Array.from(this.packEntitiesMap.entries())) {
      if (ent.bookId === bid) {
        this.packEntitiesMap.delete(eid);
      }
    }

    const enrichedList: CompendiumEntity[] = [];
    for (const ent of pack.entities || []) {
      if (!ent || !ent.id) continue;
      const enriched: CompendiumEntity = {
        ...ent,
        bookId: ent.bookId || bid,
        bookTitle: ent.bookTitle || pack.book?.title || bid,
        sourcePdf: ent.sourcePdf || fileName,
      };
      this.packEntitiesMap.set(enriched.id, enriched);
      enrichedList.push(enriched);
    }

    const bookWithPages: BookWithPages = {
      id: bid,
      title: pack.book?.title || bid,
      fileName,
      pageCount: pack.book?.pageCount || pack.pages?.length || 0,
      toc: pack.book?.toc || [],
      pages: pack.pages || [],
      isUnlocked: true,
      packVersion: pack.packVersion,
    };
    this.booksPagesMap.set(bid, bookWithPages);
    for (const key of Array.from(this.bookPagesByNumMap.keys())) {
      if (key.startsWith(`${bid}:`)) {
        this.bookPagesByNumMap.delete(key);
      }
    }
    for (const page of bookWithPages.pages) {
      this.bookPagesByNumMap.set(`${bid}:${page.pageNumber}`, page);
    }

    if (!this.entityCountByBookMap.get(bid)) {
      this.entityCountByBookMap.set(bid, enrichedList.length);
    }

    registerRuntimePackEntities(bid, enrichedList);
  }

  async installCuratedBookPack(
    pack: CuratedBookPack,
    record?: Partial<UnlockedBookRecord>
  ): Promise<UnlockedBookRecord> {
    const packSource =
      record?.packSource ||
      (pack.packVersion === 'local-offline-1' ? 'local_extractor' : 'curated_pack');

    await curatedPackStorage.savePack(pack, packSource);
    this.applyPackToMemory(pack);
    this.invalidateEntityCache();

    return await this.unlockBook(pack.bookId, {
      ...record,
      fileName: record?.fileName || pack.book?.fileName,
      packVersion: pack.packVersion,
      packSource,
      packInstalledAt: record?.packInstalledAt || new Date().toISOString(),
    });
  }

  async removeCuratedBookPack(bookId: string): Promise<void> {
    this.curatedPacksMap.delete(bookId);
    this.booksPagesMap.delete(bookId);
    for (const key of Array.from(this.bookPagesByNumMap.keys())) {
      if (key.startsWith(`${bookId}:`)) {
        this.bookPagesByNumMap.delete(key);
      }
    }
    for (const [eid, ent] of Array.from(this.packEntitiesMap.entries())) {
      if (ent.bookId === bookId) {
        this.packEntitiesMap.delete(eid);
      }
    }
    unregisterRuntimePackEntities(bookId);
    await curatedPackStorage.removePack(bookId);
    this.invalidateEntityCache();
  }

  hasCuratedBookPack(bookId: string): boolean {
    return this.curatedPacksMap.has(bookId) || curatedPackStorage.hasPack(bookId);
  }

  getInstalledPackVersion(bookId: string): string | undefined {
    if (!this.hasCuratedBookPack(bookId)) {
      return undefined;
    }
    return (
      this.curatedPacksMap.get(bookId)?.packVersion ||
      curatedPackStorage.getPackMeta(bookId)?.packVersion
    );
  }

  /**
   * Retorna os livros oficiais desbloqueados que ainda precisam baixar ou atualizar
   * seu pack curado completo localmente (ex.: pós-sync do Drive, pré-Lote 6 ou Senha Mestre).
   */
  getBooksNeedingCuratedPackSync(): UnlockedBookRecord[] {
    const officialBookIds = new Set(this.booksList.map((b) => b.id));
    const pending: UnlockedBookRecord[] = [];
    for (const [bookId, rec] of this.unlockedBooksMap.entries()) {
      if (!officialBookIds.has(bookId)) continue;
      const hasPack = this.hasCuratedBookPack(bookId);
      const packMeta = curatedPackStorage.getPackMeta(bookId);
      const isPendingFallbackUpgrade =
        hasPack && packMeta?.packSource === 'local_extractor' && Boolean(rec.pendingCuratedSync);
      if (!hasPack || isPendingFallbackUpgrade) {
        pending.push(rec);
      }
    }
    return pending;
  }

  async unlockBook(
    bookId: string,
    record?: Partial<UnlockedBookRecord>
  ): Promise<UnlockedBookRecord> {
    const existing = this.unlockedBooksMap.get(bookId);
    const fileName =
      record?.fileName ||
      existing?.fileName ||
      this.bookFileNameByIdMap.get(bookId) ||
      `${bookId}.pdf`;

    const fullRecord: UnlockedBookRecord = {
      bookId,
      unlockedAt: record?.unlockedAt || existing?.unlockedAt || new Date().toISOString(),
      method: record?.method || existing?.method || 'pdf_upload',
      fileName,
      sha256: record?.sha256 || existing?.sha256,
      localPdfStored:
        record?.localPdfStored ?? existing?.localPdfStored ?? localPdfStorage.hasPdfOffline(bookId),
      driveFileId: record?.driveFileId || existing?.driveFileId,
      packVersion: record?.packVersion || existing?.packVersion,
      packSource: record?.packSource || existing?.packSource,
      packInstalledAt: record?.packInstalledAt || existing?.packInstalledAt,
      pendingCuratedSync: record?.pendingCuratedSync ?? existing?.pendingCuratedSync,
      proof: record?.proof || existing?.proof,
    };

    this.unlockedBooksMap.set(bookId, fullRecord);
    this.invalidateEntityCache();
    await this.persistUnlockedBooks();
    await this.removeTombstoneIds(STORAGE_KEYS.LOCKED_BOOK_IDS, [bookId]);
    return fullRecord;
  }

  async unlockAllBooks(method: BookUnlockMethod = 'email_code'): Promise<UnlockedBookRecord[]> {
    const nowIso = new Date().toISOString();
    const allBookIds = new Set<string>([
      ...this.booksList.map((b) => b.id),
      ...this.dynamicBooksMap.keys(),
    ]);

    const records: UnlockedBookRecord[] = [];
    for (const bid of allBookIds) {
      const existing = this.unlockedBooksMap.get(bid);
      const fileName = this.bookFileNameByIdMap.get(bid) || `${bid}.pdf`;
      const rec: UnlockedBookRecord = {
        bookId: bid,
        unlockedAt: existing?.unlockedAt || nowIso,
        method: existing?.method || method,
        fileName,
        sha256: existing?.sha256,
        localPdfStored: Boolean(existing?.localPdfStored),
        driveFileId: existing?.driveFileId,
        packVersion: existing?.packVersion || this.getInstalledPackVersion(bid),
        packSource: existing?.packSource,
        packInstalledAt: existing?.packInstalledAt,
        pendingCuratedSync: existing?.pendingCuratedSync,
        proof: existing?.proof,
      };
      this.unlockedBooksMap.set(bid, rec);
      records.push(rec);
    }

    this.invalidateEntityCache();
    await this.persistUnlockedBooks();
    return records;
  }

  async lockBook(bookId: string): Promise<void> {
    const hadUnlocked = this.unlockedBooksMap.delete(bookId);
    await this.removeCuratedBookPack(bookId);
    await this.addTombstoneId(STORAGE_KEYS.LOCKED_BOOK_IDS, bookId);
    if (hadUnlocked) {
      this.invalidateEntityCache();
      await this.persistUnlockedBooks();
    }
  }

  async lockAllBooks(): Promise<void> {
    this.unlockedBooksMap.clear();
    this.curatedPacksMap.clear();
    this.packEntitiesMap.clear();
    this.booksPagesMap.clear();
    this.bookPagesByNumMap.clear();
    resetRuntimeCompendiumStore();
    await curatedPackStorage.clearAllPacks();
    this.invalidateEntityCache();
    await this.persistUnlockedBooks();
  }

  async registerDynamicPdfBook(
    book: BookWithPages,
    entities: CompendiumEntity[],
    fileName?: string,
    sha256?: string
  ): Promise<UnlockedBookRecord> {
    const cleanBook: BookWithPages = {
      ...book,
      fileName: fileName || book.fileName || `${book.id}.pdf`,
      isUnlocked: true,
      isCustomBook: true,
      unlockMethod: 'custom_py',
    };

    this.dynamicBooksMap.set(cleanBook.id, cleanBook);
    this.bookFileNameByIdMap.set(cleanBook.id, cleanBook.fileName);
    this.booksPagesMap.set(cleanBook.id, cleanBook);

    for (const page of cleanBook.pages || []) {
      this.bookPagesByNumMap.set(`${cleanBook.id}:${page.pageNumber}`, page);
    }

    // Remove entidades antigas do mesmo bookId dinâmico antes de reinserir
    for (const [eid, ent] of this.dynamicEntitiesMap.entries()) {
      if (ent.bookId === cleanBook.id) {
        this.dynamicEntitiesMap.delete(eid);
      }
    }

    let count = 0;
    this.entityCategoryCountsByBookMap.set(cleanBook.id, {});
    const enrichedDynList: CompendiumEntity[] = [];
    for (const ent of entities) {
      const enriched: CompendiumEntity = {
        ...ent,
        bookId: cleanBook.id,
        bookTitle: cleanBook.title,
        sourcePdf: cleanBook.fileName,
      };
      this.dynamicEntitiesMap.set(enriched.id, enriched);
      enrichedDynList.push(enriched);
      this.incrementBookCategoryCount(cleanBook.id, enriched.category);
      count++;
    }
    this.entityCountByBookMap.set(cleanBook.id, count);
    registerRuntimePackEntities(cleanBook.id, enrichedDynList);

    await Promise.all([this.persistDynamicBooks(), this.persistDynamicEntities()]);

    const deletedList = await this.getDeletedDynamicBookIds();
    if (deletedList.includes(cleanBook.id)) {
      const filtered = deletedList.filter((id) => id !== cleanBook.id);
      await AsyncStorage.setItem(STORAGE_KEYS.DELETED_DYNAMIC_BOOK_IDS, JSON.stringify(filtered));
    }

    return await this.unlockBook(cleanBook.id, {
      method: 'custom_py',
      fileName: cleanBook.fileName,
      sha256,
      localPdfStored: true,
    });
  }

  getDynamicBooks(): BookWithPages[] {
    return Array.from(this.dynamicBooksMap.values());
  }

  getDynamicEntities(): CompendiumEntity[] {
    return Array.from(this.dynamicEntitiesMap.values());
  }

  async deleteDynamicPdfBook(bookId: string): Promise<boolean> {
    const isDynamic = this.dynamicBooksMap.has(bookId);
    const hasEntities = Array.from(this.dynamicEntitiesMap.values()).some((e) => e.bookId === bookId);
    const hasPages = this.booksPagesMap.has(bookId);

    if (!isDynamic && !hasEntities && !hasPages) {
      if (this.unlockedBooksMap.has(bookId)) {
        await this.lockBook(bookId);
      }
      return false;
    }

    // 1. Remove páginas daquele livro do mapa por página
    const dynBook = this.dynamicBooksMap.get(bookId);
    if (dynBook && dynBook.pages) {
      for (const p of dynBook.pages) {
        this.bookPagesByNumMap.delete(`${bookId}:${p.pageNumber}`);
      }
    }
    for (const key of Array.from(this.bookPagesByNumMap.keys())) {
      if (key.startsWith(`${bookId}:`)) {
        this.bookPagesByNumMap.delete(key);
      }
    }

    // 2. Remove o livro dos mapas
    this.dynamicBooksMap.delete(bookId);
    this.booksPagesMap.delete(bookId);
    this.bookFileNameByIdMap.delete(bookId);
    this.entityCountByBookMap.delete(bookId);
    this.entityCategoryCountsByBookMap.delete(bookId);

    // 3. Remove entidades dinâmicas associadas ao livro
    for (const [eid, ent] of Array.from(this.dynamicEntitiesMap.entries())) {
      if (ent.bookId === bookId) {
        this.dynamicEntitiesMap.delete(eid);
        this.editedEntitiesMap.delete(eid);
      }
    }

    // 4. Remove do mapa de livros desbloqueados e runtime store
    this.unlockedBooksMap.delete(bookId);
    unregisterRuntimePackEntities(bookId);

    // 5. Invalida cache de entidades
    this.invalidateEntityCache();

    // 6. Grava tombstone de deleção para evitar ressurreição no sync com Drive
    await this.markDynamicBookDeleted(bookId);

    // 7. Persiste alterações no armazenamento local
    await Promise.all([
      this.persistDynamicBooks(),
      this.persistDynamicEntities(),
      this.persistUnlockedBooks(),
      this.persistEditedEntities(),
    ]);

    return true;
  }

  private async persistUnlockedBooks(): Promise<void> {
    const obj = Object.fromEntries(this.unlockedBooksMap.entries());
    await AsyncStorage.setItem(STORAGE_KEYS.UNLOCKED_BOOKS, JSON.stringify(obj));
  }

  private async persistDynamicBooks(): Promise<void> {
    const arr = Array.from(this.dynamicBooksMap.values());
    await AsyncStorage.setItem(STORAGE_KEYS.DYNAMIC_BOOKS, JSON.stringify(arr));
  }

  private async persistDynamicEntities(): Promise<void> {
    const arr = Array.from(this.dynamicEntitiesMap.values());
    await AsyncStorage.setItem(STORAGE_KEYS.DYNAMIC_ENTITIES, JSON.stringify(arr));
  }

  // ============================================================================
  // LISTAGEM E BUSCA DE ENTIDADES (FILTRADAS PELOS LIVROS DESBLOQUEADOS)
  // ============================================================================

  getAllEntities(): CompendiumEntity[] {
    if (this.cachedAllEntities) {
      return this.cachedAllEntities;
    }

    const merged: CompendiumEntity[] = [];
    const seenIds = new Set<string>();

    // 1. Entidades customizadas (Homebrew do usuário) estão sempre liberadas
    for (const custom of this.customEntitiesMap.values()) {
      seenIds.add(custom.id);
      merged.push(custom);
    }

    // 2. Entidades extraídas de PDFs dinâmicos (via .py) cujos livros estão liberados
    for (const [id, dynEnt] of this.dynamicEntitiesMap.entries()) {
      if (!this.isEntityUnlocked(dynEnt) || seenIds.has(id)) continue;
      seenIds.add(id);
      const edited = this.editedEntitiesMap.get(id);
      merged.push(edited ? { ...dynEnt, ...edited, isEdited: true } : dynEnt);
    }

    // 3. Entidades dos packs curados instalados cujos livros estão liberados
    for (const [id, packEnt] of this.packEntitiesMap.entries()) {
      if (!this.isEntityUnlocked(packEnt) || seenIds.has(id)) continue;
      seenIds.add(id);
      const edited = this.editedEntitiesMap.get(id);
      merged.push(edited ? { ...packEnt, ...edited, isEdited: true } : packEnt);
    }

    // 4. Núcleo essencial padrão do Livro Base (Classes, Perícias e Condições)
    for (const [id, coreEnt] of this.coreEntitiesMap.entries()) {
      if (!this.isEntityUnlocked(coreEnt) || seenIds.has(id)) continue;
      seenIds.add(id);
      const edited = this.editedEntitiesMap.get(id);
      merged.push(edited ? { ...coreEnt, ...edited, isEdited: true } : coreEnt);
    }

    this.cachedAllEntities = merged;
    return merged;
  }

  getEntityById(id: string): CompendiumEntity | undefined {
    if (this.customEntitiesMap.has(id)) {
      return this.customEntitiesMap.get(id);
    }
    if (this.dynamicEntitiesMap.has(id)) {
      const dyn = this.dynamicEntitiesMap.get(id)!;
      if (!this.isEntityUnlocked(dyn)) return undefined;
      const edited = this.editedEntitiesMap.get(id);
      return edited ? { ...dyn, ...edited, isEdited: true } : dyn;
    }
    const packEnt = this.packEntitiesMap.get(id);
    if (packEnt) {
      if (!this.isEntityUnlocked(packEnt)) return undefined;
      const edited = this.editedEntitiesMap.get(id);
      return edited ? { ...packEnt, ...edited, isEdited: true } : packEnt;
    }
    const core = this.coreEntitiesMap.get(id);
    if (core && !this.isEntityUnlocked(core)) {
      return undefined;
    }
    const edited = this.editedEntitiesMap.get(id);
    if (core && edited) {
      return { ...core, ...edited, isEdited: true };
    }
    if (core) return core;
    if (edited && this.isEntityUnlocked(edited)) {
      return edited;
    }
    return undefined;
  }

  hasOriginalSeedVersion(id: string): boolean {
    return (
      (this.coreEntitiesMap.has(id) ||
        this.packEntitiesMap.has(id) ||
        this.dynamicEntitiesMap.has(id)) &&
      this.editedEntitiesMap.has(id)
    );
  }

  searchEntities(
    filters: CompendiumFilters,
    favoriteIds?: Set<string>,
    options?: CompendiumSearchOptions
  ): CompendiumEntity[] {
    const all = this.getAllEntities();
    const qNorm = normalizeText(filters.query);
    const qTokens = qNorm ? qNorm.split(/\s+/).filter(Boolean) : [];

    const hasAgentFilter = Boolean(filters.agentId && filters.agentId !== 'all');
    const isAgentCompatibleMode = hasAgentFilter && filters.agentFilterMode === 'compatible';
    const hasCategory = filters.category !== 'all';
    const hasBookId = filters.bookId !== 'all';
    const isCustomBook = filters.bookId === 'custom';
    const hasElement = filters.element !== 'all';
    const lowerElement = hasElement ? filters.element.toLowerCase() : '';
    const hasCircle = filters.circle !== 'all';
    const hasExecution = Boolean(filters.executionFilter && filters.executionFilter !== 'all');
    const execNorm = hasExecution ? normalizeText(filters.executionFilter!) : '';
    const hasItemCategory = filters.itemCategory !== 'all';
    const hasClasses = Boolean(filters.classes && filters.classes.length > 0);
    const hasExclusions = Boolean(filters.excludedTypes && filters.excludedTypes.length > 0);
    const hasMinVd = typeof filters.minVd === 'number';
    const hasMaxVd = typeof filters.maxVd === 'number';
    const onlyFavorites = Boolean(filters.onlyFavorites && favoriteIds);
    const onlyCustomOrEdited = Boolean(filters.onlyCustomOrEdited);
    const onlyWithDice = Boolean(filters.onlyWithDice);
    const onlyWithPageRef = Boolean(filters.onlyWithPageRef);
    const hasTokens = qTokens.length > 0;

    const filtered = all.filter((ent) => {
      if (hasAgentFilter) {
        if (isAgentCompatibleMode && options?.agentSheet) {
          if (!isEntityCompatibleWithAgent(ent, options.agentSheet, options.agentClassName)) {
            return false;
          }
        } else {
          if (!options?.agentEntityIds?.has(ent.id)) {
            return false;
          }
        }
      }

      if (hasCategory) {
        if (filters.category === 'weapon') {
          if (ent.category !== 'weapon' && !(ent.category === 'item' && Boolean(ent.damage))) {
            return false;
          }
        } else if (ent.category !== filters.category) {
          return false;
        }
      }

      if (hasBookId) {
        if (isCustomBook) {
          if (!ent.isCustom && !ent.isEdited) return false;
        } else if (ent.bookId !== filters.bookId) {
          return false;
        }
      }

      if (hasElement) {
        if (!ent.element || !ent.element.toLowerCase().includes(lowerElement)) {
          return false;
        }
      }

      if (hasCircle) {
        if (ent.category !== 'ritual' || ent.circle !== filters.circle) return false;
      }

      if (hasExecution) {
        if (!ent.execution || !normalizeText(ent.execution).includes(execNorm)) {
          return false;
        }
      }

      if (hasItemCategory) {
        if (ent.category !== 'weapon' && ent.category !== 'item') return false;
        if (ent.itemCategory !== filters.itemCategory) return false;
      }

      if (filters.powerType && filters.powerType !== 'all' && ent.category === 'power') {
        const sub = (ent.subCategory || '').toLowerCase();
        const isClass = sub.includes('combatente') || sub.includes('especialista') || sub.includes('ocultista');
        const isParanormal = sub.includes('paranormal') || (!isClass && ent.element && ent.element !== 'Nenhum');
        if (filters.powerType === 'class' && !isClass) return false;
        if (filters.powerType === 'paranormal' && !isParanormal) return false;
        if (filters.powerType === 'general' && (isClass || isParanormal)) return false;
      }

      if (hasClasses) {
        const entClasses = this.getCachedEntityClasses(ent);
        const matches = filters.classes!.some((c) => entClasses.includes(c));
        if (!matches) return false;
      }

      // Quando filtrando tudo de um agente (modo 'owned'), não aplicar exclusões globais
      if (hasExclusions && !(hasAgentFilter && !isAgentCompatibleMode)) {
        if (filters.category === 'all' || filters.category !== ent.category) {
          if (isEntityExcluded(ent, filters.excludedTypes)) return false;
        }
      }

      if (hasMinVd) {
        if (ent.category !== 'creature' || (ent.vd ?? 0) < filters.minVd!) return false;
      }

      if (hasMaxVd) {
        if (ent.category !== 'creature' || (ent.vd ?? 0) > filters.maxVd!) return false;
      }

      if (onlyFavorites) {
        if (!favoriteIds!.has(ent.id)) return false;
      }

      if (onlyCustomOrEdited) {
        if (!ent.isCustom && !ent.isEdited) return false;
      }

      if (onlyWithDice) {
        const hasDice =
          (Array.isArray(ent.diceFormulas) && ent.diceFormulas.length > 0) ||
          Boolean(ent.damage && ent.damage.trim().length > 0);
        if (!hasDice) return false;
      }

      if (onlyWithPageRef) {
        if (!(typeof ent.pageNumber === 'number' && ent.pageNumber > 0)) return false;
      }

      if (hasTokens) {
        const searchable = this.getNormalizedSearchText(ent);
        for (let i = 0; i < qTokens.length; i++) {
          if (!searchable.includes(qTokens[i])) return false;
        }
      }

      return true;
    });

    const applySort = (list: CompendiumEntity[]): CompendiumEntity[] => {
      const sortBy = filters.sortBy;
      if (!sortBy || sortBy === 'default') return list;
      const copy = [...list];
      copy.sort((a, b) => {
        if (sortBy === 'name_asc') {
          return a.name.localeCompare(b.name, 'pt-BR');
        }
        if (sortBy === 'name_desc') {
          return b.name.localeCompare(a.name, 'pt-BR');
        }
        if (sortBy === 'circle_asc') {
          const ca = typeof a.circle === 'number' ? a.circle : 99;
          const cb = typeof b.circle === 'number' ? b.circle : 99;
          if (ca !== cb) return ca - cb;
          return a.name.localeCompare(b.name, 'pt-BR');
        }
        if (sortBy === 'vd_asc') {
          const va = typeof a.vd === 'number' ? a.vd : Number.MAX_SAFE_INTEGER;
          const vb = typeof b.vd === 'number' ? b.vd : Number.MAX_SAFE_INTEGER;
          if (va !== vb) return va - vb;
          return a.name.localeCompare(b.name, 'pt-BR');
        }
        if (sortBy === 'vd_desc') {
          const va = typeof a.vd === 'number' ? a.vd : -1;
          const vb = typeof b.vd === 'number' ? b.vd : -1;
          if (va !== vb) return vb - va;
          return a.name.localeCompare(b.name, 'pt-BR');
        }
        return 0;
      });
      return copy;
    };

    if (!hasTokens) {
      return applySort(filtered);
    }

    const scored = filtered.map((ent, originalIndex) => {
      let score = 0;
      const nameNorm = normalizeText(ent.name).trim();

      // 1. Exact title match: +1000
      if (nameNorm === qNorm) {
        score += 1000;
      } else if (nameNorm.startsWith(qNorm)) {
        // 2. Title starts with query: +500
        score += 500;
      }

      // 3. Title contains tokens: +300
      let tokensInTitle = 0;
      for (const t of qTokens) {
        if (nameNorm.includes(t)) {
          tokensInTitle++;
        }
      }
      if (tokensInTitle === qTokens.length && qTokens.length > 0) {
        score += 300;
      } else if (tokensInTitle > 0) {
        score += Math.round((300 * tokensInTitle) / qTokens.length);
      }

      // 4. Subtitle / type match: +150
      const subNorm = normalizeText(ent.subCategory || '').trim();
      const catNorm = normalizeText(ent.category || '').trim();
      const itemCatNorm = normalizeText(ent.itemCategory || '').trim();
      if (
        (subNorm && (subNorm.includes(qNorm) || qTokens.some((t) => subNorm.includes(t)))) ||
        (catNorm && (catNorm.includes(qNorm) || qTokens.some((t) => catNorm.includes(t)))) ||
        (itemCatNorm && (itemCatNorm.includes(qNorm) || qTokens.some((t) => itemCatNorm.includes(t))))
      ) {
        score += 150;
      }

      // 5. Element / class / tags: +100
      const elementNorm = normalizeText(ent.element || '').trim();
      const tagsNorm = (ent.tags || []).map((t) => normalizeText(t).trim());
      const classesNorm = this.getCachedEntityClasses(ent).map((c) => normalizeText(c).trim());

      let elementOrTagsMatched = false;
      if (elementNorm && (elementNorm.includes(qNorm) || qTokens.some((t) => elementNorm.includes(t)))) {
        elementOrTagsMatched = true;
      }
      if (!elementOrTagsMatched && tagsNorm.some((t) => t.includes(qNorm) || qTokens.some((tok) => t.includes(tok)))) {
        elementOrTagsMatched = true;
      }
      if (!elementOrTagsMatched && classesNorm.some((c) => c.includes(qNorm) || qTokens.some((tok) => c.includes(tok)))) {
        elementOrTagsMatched = true;
      }
      if (elementOrTagsMatched) {
        score += 100;
      }

      // 6. Description / body match: +10
      const descNorm = normalizeText(ent.description || '').trim();
      const summaryNorm = normalizeText(ent.summary || '').trim();
      if (
        (descNorm && (descNorm.includes(qNorm) || qTokens.some((t) => descNorm.includes(t)))) ||
        (summaryNorm && (summaryNorm.includes(qNorm) || qTokens.some((t) => summaryNorm.includes(t))))
      ) {
        score += 10;
      }

      return { ent, score, originalIndex };
    });

    scored.sort((a, b) => {
      if (b.score !== a.score) {
        return b.score - a.score;
      }
      return a.originalIndex - b.originalIndex;
    });

    if (filters.sortBy && filters.sortBy !== 'default') {
      return applySort(scored.map((s) => s.ent));
    }

    return scored.map((s) => s.ent);
  }

  async createEntity(input: Omit<CompendiumEntity, 'id'>): Promise<CompendiumEntity> {
    const id = `custom__${input.category}__${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newEntity: CompendiumEntity = {
      ...input,
      id,
      bookId: input.bookId || 'custom',
      bookTitle: input.bookTitle || 'Conteúdo Pessoal (Homebrew)',
      sourcePdf: input.sourcePdf || 'Homebrew',
      isCustom: true,
      updatedAt: new Date().toISOString(),
    };

    this.customEntitiesMap.set(id, newEntity);
    this.invalidateEntityCache(id);
    await this.persistCustomEntities();
    return newEntity;
  }

  async updateEntity(id: string, patch: Partial<CompendiumEntity>): Promise<CompendiumEntity> {
    if (this.customEntitiesMap.has(id)) {
      const existing = this.customEntitiesMap.get(id)!;
      const updated: CompendiumEntity = {
        ...existing,
        ...patch,
        id,
        isCustom: true,
        updatedAt: new Date().toISOString(),
      };
      this.customEntitiesMap.set(id, updated);
      this.invalidateEntityCache(id);
      await this.persistCustomEntities();
      await this.removeTombstoneIds(STORAGE_KEYS.DELETED_CUSTOM_ENTITY_IDS, [id]);
      return updated;
    }

    const base =
      this.getEntityById(id) ||
      this.packEntitiesMap.get(id) ||
      this.coreEntitiesMap.get(id) ||
      this.dynamicEntitiesMap.get(id);
    if (!base) {
      throw new Error(`Entidade ${id} não encontrada`);
    }

    const updatedOfficial: CompendiumEntity = {
      ...base,
      ...patch,
      id,
      isEdited: true,
      updatedAt: new Date().toISOString(),
    };
    this.editedEntitiesMap.set(id, updatedOfficial);
    this.invalidateEntityCache(id);
    await this.persistEditedEntities();
    await this.removeTombstoneIds(STORAGE_KEYS.REVERTED_EDITED_ENTITY_IDS, [id]);
    return updatedOfficial;
  }

  private async getTombstoneIds(storageKey: string): Promise<string[]> {
    try {
      const raw = await AsyncStorage.getItem(storageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private async addTombstoneId(storageKey: string, id: string): Promise<void> {
    if (!id) return;
    const existing = await this.getTombstoneIds(storageKey);
    if (!existing.includes(id)) {
      existing.push(id);
      await AsyncStorage.setItem(storageKey, JSON.stringify(existing));
    }
  }

  private async removeTombstoneIds(storageKey: string, idsToRemove: string[]): Promise<void> {
    if (!idsToRemove || idsToRemove.length === 0) return;
    const removeSet = new Set(idsToRemove);
    const existing = await this.getTombstoneIds(storageKey);
    const filtered = existing.filter((id) => !removeSet.has(id));
    if (filtered.length !== existing.length) {
      await AsyncStorage.setItem(storageKey, JSON.stringify(filtered));
    }
  }

  async deleteCustomEntity(id: string): Promise<void> {
    if (this.customEntitiesMap.has(id)) {
      this.customEntitiesMap.delete(id);
      this.invalidateEntityCache(id);
      await this.persistCustomEntities();
      await this.addTombstoneId(STORAGE_KEYS.DELETED_CUSTOM_ENTITY_IDS, id);
    }
  }

  async resetEntityToDefault(id: string): Promise<CompendiumEntity | undefined> {
    if (this.editedEntitiesMap.has(id)) {
      this.editedEntitiesMap.delete(id);
      this.invalidateEntityCache(id);
      await this.persistEditedEntities();
      await this.addTombstoneId(STORAGE_KEYS.REVERTED_EDITED_ENTITY_IDS, id);
    }
    return (
      this.packEntitiesMap.get(id) ||
      this.coreEntitiesMap.get(id) ||
      this.dynamicEntitiesMap.get(id)
    );
  }

  private async persistCustomEntities(): Promise<void> {
    const arr = Array.from(this.customEntitiesMap.values());
    await AsyncStorage.setItem(STORAGE_KEYS.CUSTOM_ENTITIES, JSON.stringify(arr));
  }

  private async persistEditedEntities(): Promise<void> {
    const obj: Record<string, CompendiumEntity> = {};
    for (const [k, v] of this.editedEntitiesMap.entries()) {
      obj[k] = v;
    }
    await AsyncStorage.setItem(STORAGE_KEYS.EDITED_ENTITIES, JSON.stringify(obj));
  }

  /**
   * Retorna apenas os livros aos quais o usuário já possui acesso desbloqueado
   * (para exibição no leitor de PDFs e nos filtros de livros).
   */
  getBooks(): BookInfo[] {
    const combined: BookInfo[] = [];

    for (const b of this.booksList) {
      if (!this.isBookUnlocked(b.id)) continue;
      const rec = this.unlockedBooksMap.get(b.id);
      const packMeta = curatedPackStorage.getPackMeta(b.id);
      combined.push({
        ...b,
        isUnlocked: true,
        unlockedAt: rec?.unlockedAt,
        unlockMethod: rec?.method,
        localPdfAvailable: Boolean(rec?.localPdfStored || localPdfStorage.hasPdfOffline(b.id)),
        driveFileId: rec?.driveFileId,
        packVersion: packMeta?.packVersion || rec?.packVersion || b.packVersion,
        packInstalled: this.curatedPacksMap.has(b.id) || Boolean(packMeta),
        packSource: packMeta?.packSource || rec?.packSource,
        pendingCuratedSync: rec?.pendingCuratedSync,
      });
    }

    for (const db of this.dynamicBooksMap.values()) {
      if (!this.isBookUnlocked(db.id)) continue;
      const rec = this.unlockedBooksMap.get(db.id);
      combined.push({
        id: db.id,
        title: db.title,
        fileName: db.fileName,
        pageCount: db.pageCount,
        toc: db.toc,
        isUnlocked: true,
        isCustomBook: true,
        unlockedAt: rec?.unlockedAt,
        unlockMethod: rec?.method || 'custom_py',
        localPdfAvailable: Boolean(rec?.localPdfStored || localPdfStorage.hasPdfOffline(db.id)),
        driveFileId: rec?.driveFileId,
      });
    }

    return sortBooksCanonical(combined);
  }

  /**
   * Retorna o catálogo completo de todos os livros registrados + livros dinâmicos
   * com status de desbloqueio, quantidade de entidades e disponibilidade offline/Drive.
   */
  getAllCatalogBooks(): CatalogBookInfo[] {
    const catalog: CatalogBookInfo[] = [];

    for (const b of this.booksList) {
      const unlocked = this.isBookUnlocked(b.id);
      const rec = this.unlockedBooksMap.get(b.id);
      const packMeta = curatedPackStorage.getPackMeta(b.id);
      const packInstalled = this.curatedPacksMap.has(b.id) || Boolean(packMeta);
      const localAvail = Boolean(rec?.localPdfStored || localPdfStorage.hasPdfOffline(b.id));
      const totalCount = this.entityCountByBookMap.get(b.id) || b.entityCount || 0;
      const defaultCount = this.defaultUnlockedCountByBookMap.get(b.id) || b.defaultUnlockedEntityCount || 0;
      const installedPackCount =
        this.curatedPacksMap.get(b.id)?.entities.length ?? packMeta?.entityCount;
      const unlockedEntityCount = unlocked
        ? installedPackCount ?? defaultCount
        : defaultCount;

      catalog.push({
        ...b,
        isUnlocked: unlocked,
        unlockedAt: rec?.unlockedAt,
        unlockMethod: rec?.method,
        entityCount: totalCount,
        unlockedEntityCount,
        hasDefaultUnlockedEntities: defaultCount > 0,
        categoryCounts: this.entityCategoryCountsByBookMap.get(b.id) || b.categoryCounts || {},
        localPdfAvailable: localAvail,
        driveFileId: rec?.driveFileId,
        driveSynced: Boolean(rec?.driveFileId),
        packVersion: packMeta?.packVersion || rec?.packVersion || b.packVersion,
        packInstalled,
        packSource: packMeta?.packSource || rec?.packSource || (defaultCount > 0 ? 'core_only' : undefined),
        pendingCuratedSync: Boolean(rec?.pendingCuratedSync || (unlocked && !packInstalled)),
      });
    }

    for (const db of this.dynamicBooksMap.values()) {
      if (this.booksList.some((b) => b.id === db.id)) continue;
      const unlocked = this.isBookUnlocked(db.id);
      const rec = this.unlockedBooksMap.get(db.id);
      const localAvail = Boolean(rec?.localPdfStored || localPdfStorage.hasPdfOffline(db.id));
      const totalCount = this.entityCountByBookMap.get(db.id) || 0;
      catalog.push({
        id: db.id,
        title: db.title,
        fileName: db.fileName,
        pageCount: db.pageCount,
        toc: db.toc,
        isUnlocked: unlocked,
        isCustomBook: true,
        unlockedAt: rec?.unlockedAt,
        unlockMethod: rec?.method || 'custom_py',
        entityCount: totalCount,
        unlockedEntityCount: unlocked ? totalCount : 0,
        hasDefaultUnlockedEntities: false,
        categoryCounts: this.entityCategoryCountsByBookMap.get(db.id) || {},
        localPdfAvailable: localAvail,
        driveFileId: rec?.driveFileId,
        driveSynced: Boolean(rec?.driveFileId),
      });
    }

    return sortBooksCanonical(catalog);
  }

  getBookPage(bookId: string, pageNumber: number): BookPage | undefined {
    if (!this.isBookUnlocked(bookId)) return undefined;
    return this.bookPagesByNumMap.get(`${bookId}:${pageNumber}`);
  }

  searchInBookPages(
    bookId: string | 'all',
    query: string
  ): Array<{
    bookId: string;
    bookTitle: string;
    pageNumber: number;
    section: string;
    snippet: string;
  }> {
    const qNorm = normalizeText(query);
    if (!qNorm || qNorm.length < 2) return [];

    const results: Array<{
      bookId: string;
      bookTitle: string;
      pageNumber: number;
      section: string;
      snippet: string;
    }> = [];

    for (const [bid, book] of this.booksPagesMap.entries()) {
      if (!this.isBookUnlocked(bid)) continue;
      if (bookId !== 'all' && bid !== bookId) continue;

      for (const page of book.pages) {
        let normPage = this.pageNormTextCache.get(page);
        if (normPage === undefined) {
          normPage = (page.text || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase();
          this.pageNormTextCache.set(page, normPage);
        }
        const matchIndex = normPage.indexOf(qNorm);
        if (matchIndex !== -1) {
          const start = Math.max(0, matchIndex - 60);
          const end = Math.min(page.text.length, matchIndex + qNorm.length + 120);
          const rawSnippet = page.text.slice(start, end).replace(/\s+/g, ' ').trim();
          results.push({
            bookId: bid,
            bookTitle: book.title,
            pageNumber: page.pageNumber,
            section: page.section,
            snippet: (start > 0 ? '...' : '') + rawSnippet + (end < page.text.length ? '...' : ''),
          });
          if (results.length >= 80) return results;
        }
      }
    }

    return results;
  }

  async getFavorites(): Promise<string[]> {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEYS.FAVORITES);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  async toggleFavorite(entityId: string): Promise<string[]> {
    const current = await this.getFavorites();
    const set = new Set(current);
    if (set.has(entityId)) {
      set.delete(entityId);
      await this.addTombstoneId(STORAGE_KEYS.REMOVED_FAVORITE_IDS, entityId);
    } else {
      set.add(entityId);
      await this.removeTombstoneIds(STORAGE_KEYS.REMOVED_FAVORITE_IDS, [entityId]);
    }
    const updated = Array.from(set);
    await AsyncStorage.setItem(STORAGE_KEYS.FAVORITES, JSON.stringify(updated));
    return updated;
  }

  async getSavedLists(): Promise<SavedList[]> {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEYS.SAVED_LISTS);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  async saveLists(lists: SavedList[]): Promise<void> {
    const prev = await this.getSavedLists();
    const nextIds = new Set(lists.map((l) => l.id));
    for (const old of prev) {
      if (old?.id && !nextIds.has(old.id)) {
        await this.addTombstoneId(STORAGE_KEYS.DELETED_SAVED_LIST_IDS, old.id);
      }
    }
    const recreatedIds = lists.map((l) => l.id).filter(Boolean);
    if (recreatedIds.length > 0) {
      await this.removeTombstoneIds(STORAGE_KEYS.DELETED_SAVED_LIST_IDS, recreatedIds);
    }
    await AsyncStorage.setItem(STORAGE_KEYS.SAVED_LISTS, JSON.stringify(lists));
  }

  async getDeletedCharacterIds(): Promise<string[]> {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEYS.DELETED_CHARACTER_IDS);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  async markCharacterDeleted(sheetId: string): Promise<void> {
    const list = await this.getDeletedCharacterIds();
    if (!list.includes(sheetId)) {
      list.push(sheetId);
      await AsyncStorage.setItem(STORAGE_KEYS.DELETED_CHARACTER_IDS, JSON.stringify(list));
    }
  }

  async getDeletedCampaignIds(): Promise<string[]> {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEYS.DELETED_CAMPAIGN_IDS);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  async markCampaignDeleted(campaignId: string): Promise<void> {
    const list = await this.getDeletedCampaignIds();
    if (!list.includes(campaignId)) {
      list.push(campaignId);
      await AsyncStorage.setItem(STORAGE_KEYS.DELETED_CAMPAIGN_IDS, JSON.stringify(list));
    }
  }

  async getDeletedCustomWeaponIds(): Promise<string[]> {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEYS.DELETED_CUSTOM_WEAPON_IDS);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  async markCustomWeaponDeleted(weaponId: string): Promise<void> {
    const list = await this.getDeletedCustomWeaponIds();
    if (!list.includes(weaponId)) {
      list.push(weaponId);
      await AsyncStorage.setItem(STORAGE_KEYS.DELETED_CUSTOM_WEAPON_IDS, JSON.stringify(list));
    }
  }

  async getDeletedCustomItemIds(): Promise<string[]> {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEYS.DELETED_CUSTOM_ITEM_IDS);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  async markCustomItemDeleted(itemId: string): Promise<void> {
    const list = await this.getDeletedCustomItemIds();
    if (!list.includes(itemId)) {
      list.push(itemId);
      await AsyncStorage.setItem(STORAGE_KEYS.DELETED_CUSTOM_ITEM_IDS, JSON.stringify(list));
    }
  }

  async getDeletedDynamicBookIds(): Promise<string[]> {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEYS.DELETED_DYNAMIC_BOOK_IDS);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  async markDynamicBookDeleted(bookId: string): Promise<void> {
    const list = await this.getDeletedDynamicBookIds();
    if (!list.includes(bookId)) {
      list.push(bookId);
      await AsyncStorage.setItem(STORAGE_KEYS.DELETED_DYNAMIC_BOOK_IDS, JSON.stringify(list));
    }
  }

  async getCharacters(): Promise<CharacterSheet[]> {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEYS.CHARACTERS);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  async saveCharacters(characters: CharacterSheet[]): Promise<void> {
    await AsyncStorage.setItem(STORAGE_KEYS.CHARACTERS, JSON.stringify(characters));
  }

  async getCampaigns(): Promise<Campaign[]> {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEYS.CAMPAIGNS);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  async saveCampaigns(campaigns: Campaign[]): Promise<void> {
    await AsyncStorage.setItem(STORAGE_KEYS.CAMPAIGNS, JSON.stringify(campaigns));
  }

  async getCustomWeapons(): Promise<CustomWeapon[]> {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEYS.CUSTOM_WEAPONS);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  async saveCustomWeapons(weapons: CustomWeapon[]): Promise<void> {
    await AsyncStorage.setItem(STORAGE_KEYS.CUSTOM_WEAPONS, JSON.stringify(weapons));
  }

  async getCustomItems(): Promise<CustomCatalogItem[]> {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEYS.CUSTOM_ITEMS);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  async saveCustomItems(items: CustomCatalogItem[]): Promise<void> {
    await AsyncStorage.setItem(STORAGE_KEYS.CUSTOM_ITEMS, JSON.stringify(items));
  }

  async getUserProfile(): Promise<UserProfile> {
    return { ...this.userProfile };
  }

  async saveUserProfile(profile: UserProfile): Promise<void> {
    const safeId = !isLegacySharedUserId(profile.id)
      ? profile.id
      : !isLegacySharedUserId(this.userProfile.id)
      ? this.userProfile.id
      : generateUniqueUserId();
    this.userProfile = {
      ...profile,
      id: safeId,
      updatedAt: new Date().toISOString(),
    };
    await AsyncStorage.setItem(STORAGE_KEYS.USER_PROFILE, JSON.stringify(this.userProfile));
  }

  async exportUserDataJson(): Promise<string> {
    const [favorites, savedLists, characters, campaigns, customWeapons, customItems, userProfile, deletedCharacterIds, deletedCampaignIds, deletedCustomWeaponIds, deletedCustomItemIds, deletedDynamicBookIds] = await Promise.all([
      this.getFavorites(),
      this.getSavedLists(),
      this.getCharacters(),
      this.getCampaigns(),
      this.getCustomWeapons(),
      this.getCustomItems(),
      this.getUserProfile(),
      this.getDeletedCharacterIds(),
      this.getDeletedCampaignIds(),
      this.getDeletedCustomWeaponIds(),
      this.getDeletedCustomItemIds(),
      this.getDeletedDynamicBookIds(),
    ]);

    const payload = {
      exportedAt: new Date().toISOString(),
      userProfile,
      customEntities: Array.from(this.customEntitiesMap.values()),
      editedEntities: Object.fromEntries(this.editedEntitiesMap.entries()),
      unlockedBooks: Object.fromEntries(this.unlockedBooksMap.entries()),
      dynamicBooks: Array.from(this.dynamicBooksMap.values()),
      dynamicEntities: Array.from(this.dynamicEntitiesMap.values()),
      favorites,
      savedLists,
      characters,
      campaigns,
      customWeapons,
      customItems,
      deletedCharacterIds,
      deletedCampaignIds,
      deletedCustomWeaponIds,
      deletedCustomItemIds,
      deletedDynamicBookIds,
      deletedCustomEntityIds: await this.getTombstoneIds(STORAGE_KEYS.DELETED_CUSTOM_ENTITY_IDS),
      revertedEditedEntityIds: await this.getTombstoneIds(STORAGE_KEYS.REVERTED_EDITED_ENTITY_IDS),
      deletedSavedListIds: await this.getTombstoneIds(STORAGE_KEYS.DELETED_SAVED_LIST_IDS),
      removedFavoriteIds: await this.getTombstoneIds(STORAGE_KEYS.REMOVED_FAVORITE_IDS),
      lockedBookIds: await this.getTombstoneIds(STORAGE_KEYS.LOCKED_BOOK_IDS),
    };

    return JSON.stringify(payload, null, 2);
  }

  async importUserDataJson(rawJson: string): Promise<void> {
    const parsed = JSON.parse(rawJson);
    const localDeletedDynamic = await this.getDeletedDynamicBookIds();
    const deletedDynamicSet = new Set<string>([
      ...(Array.isArray(parsed.deletedDynamicBookIds) ? parsed.deletedDynamicBookIds : []),
      ...localDeletedDynamic,
    ]);

    if (parsed.userProfile && typeof parsed.userProfile === 'object') {
      await this.saveUserProfile(parsed.userProfile);
    }

    if (parsed.unlockedBooks && typeof parsed.unlockedBooks === 'object') {
      for (const [bid, rec] of Object.entries(parsed.unlockedBooks)) {
        if (rec && typeof rec === 'object' && !deletedDynamicSet.has(bid)) {
          this.unlockedBooksMap.set(bid, rec as UnlockedBookRecord);
        }
      }
      await this.persistUnlockedBooks();
    }

    if (Array.isArray(parsed.dynamicBooks)) {
      for (const db of parsed.dynamicBooks) {
        if (db && db.id && !deletedDynamicSet.has(db.id)) {
          this.dynamicBooksMap.set(db.id, db);
          this.bookFileNameByIdMap.set(db.id, db.fileName);
          this.booksPagesMap.set(db.id, db);
          for (const page of db.pages || []) {
            this.bookPagesByNumMap.set(`${db.id}:${page.pageNumber}`, page);
          }
        }
      }
      await this.persistDynamicBooks();
    }

    if (Array.isArray(parsed.dynamicEntities)) {
      const groupedByBook = new Map<string, CompendiumEntity[]>();
      for (const de of parsed.dynamicEntities) {
        if (de && de.id && (!de.bookId || !deletedDynamicSet.has(de.bookId))) {
          this.dynamicEntitiesMap.set(de.id, de);
          const bId = de.bookId || 'custom';
          const list = groupedByBook.get(bId) || [];
          list.push(de);
          groupedByBook.set(bId, list);
        }
      }
      for (const [bId, ents] of groupedByBook.entries()) {
        registerRuntimePackEntities(bId, ents);
        this.entityCountByBookMap.set(bId, ents.length);
        const catCounts: Partial<Record<EntityCategory, number>> = {};
        for (const e of ents) {
          catCounts[e.category] = (catCounts[e.category] || 0) + 1;
        }
        this.entityCategoryCountsByBookMap.set(bId, catCounts);
      }
      this.invalidateEntityCache();
      await this.persistDynamicEntities();
    }

    if (Array.isArray(parsed.customEntities)) {
      this.customEntitiesMap.clear();
      for (const item of parsed.customEntities) {
        if (item && item.id) {
          this.customEntitiesMap.set(item.id, { ...item, isCustom: true });
        }
      }
      await this.persistCustomEntities();
    }

    if (parsed.editedEntities && typeof parsed.editedEntities === 'object') {
      this.editedEntitiesMap.clear();
      for (const [id, item] of Object.entries(parsed.editedEntities)) {
        this.editedEntitiesMap.set(id, { ...(item as CompendiumEntity), isEdited: true });
      }
      await this.persistEditedEntities();
    }

    if (Array.isArray(parsed.favorites)) {
      await AsyncStorage.setItem(STORAGE_KEYS.FAVORITES, JSON.stringify(parsed.favorites));
    }

    if (Array.isArray(parsed.savedLists)) {
      await this.saveLists(parsed.savedLists);
    }

    if (Array.isArray(parsed.characters)) {
      await this.saveCharacters(parsed.characters);
      await this.removeTombstoneIds(
        STORAGE_KEYS.DELETED_CHARACTER_IDS,
        parsed.characters.map((c: any) => c?.id).filter(Boolean)
      );
    }

    if (Array.isArray(parsed.campaigns)) {
      await this.saveCampaigns(parsed.campaigns);
      await this.removeTombstoneIds(
        STORAGE_KEYS.DELETED_CAMPAIGN_IDS,
        parsed.campaigns.map((c: any) => c?.id).filter(Boolean)
      );
    }

    if (Array.isArray(parsed.customWeapons)) {
      await this.saveCustomWeapons(parsed.customWeapons);
      await this.removeTombstoneIds(
        STORAGE_KEYS.DELETED_CUSTOM_WEAPON_IDS,
        parsed.customWeapons.map((w: any) => w?.id).filter(Boolean)
      );
    }

    if (Array.isArray(parsed.customItems)) {
      await this.saveCustomItems(parsed.customItems);
      await this.removeTombstoneIds(
        STORAGE_KEYS.DELETED_CUSTOM_ITEM_IDS,
        parsed.customItems.map((it: any) => it?.id).filter(Boolean)
      );
    }

    if (Array.isArray(parsed.deletedCharacterIds)) {
      const existing = await this.getDeletedCharacterIds();
      const restoredIds = new Set(
        Array.isArray(parsed.characters) ? parsed.characters.map((c: any) => c?.id) : []
      );
      const union = Array.from(new Set([...existing, ...parsed.deletedCharacterIds])).filter(
        (id) => !restoredIds.has(id)
      );
      await AsyncStorage.setItem(STORAGE_KEYS.DELETED_CHARACTER_IDS, JSON.stringify(union));
    }

    if (Array.isArray(parsed.deletedCampaignIds)) {
      const existing = await this.getDeletedCampaignIds();
      const restoredIds = new Set(
        Array.isArray(parsed.campaigns) ? parsed.campaigns.map((c: any) => c?.id) : []
      );
      const union = Array.from(new Set([...existing, ...parsed.deletedCampaignIds])).filter(
        (id) => !restoredIds.has(id)
      );
      await AsyncStorage.setItem(STORAGE_KEYS.DELETED_CAMPAIGN_IDS, JSON.stringify(union));
    }

    if (Array.isArray(parsed.deletedCustomWeaponIds)) {
      const existing = await this.getDeletedCustomWeaponIds();
      const restoredIds = new Set(
        Array.isArray(parsed.customWeapons) ? parsed.customWeapons.map((w: any) => w?.id) : []
      );
      const union = Array.from(new Set([...existing, ...parsed.deletedCustomWeaponIds])).filter(
        (id) => !restoredIds.has(id)
      );
      await AsyncStorage.setItem(STORAGE_KEYS.DELETED_CUSTOM_WEAPON_IDS, JSON.stringify(union));
    }

    if (Array.isArray(parsed.deletedCustomItemIds)) {
      const existing = await this.getDeletedCustomItemIds();
      const restoredIds = new Set(
        Array.isArray(parsed.customItems) ? parsed.customItems.map((it: any) => it?.id) : []
      );
      const union = Array.from(new Set([...existing, ...parsed.deletedCustomItemIds])).filter(
        (id) => !restoredIds.has(id)
      );
      await AsyncStorage.setItem(STORAGE_KEYS.DELETED_CUSTOM_ITEM_IDS, JSON.stringify(union));
    }

    const extraTombstonePairs: Array<[string, unknown]> = [
      [STORAGE_KEYS.DELETED_CUSTOM_ENTITY_IDS, parsed.deletedCustomEntityIds],
      [STORAGE_KEYS.REVERTED_EDITED_ENTITY_IDS, parsed.revertedEditedEntityIds],
      [STORAGE_KEYS.DELETED_SAVED_LIST_IDS, parsed.deletedSavedListIds],
      [STORAGE_KEYS.REMOVED_FAVORITE_IDS, parsed.removedFavoriteIds],
      [STORAGE_KEYS.LOCKED_BOOK_IDS, parsed.lockedBookIds],
    ];
    for (const [key, list] of extraTombstonePairs) {
      if (Array.isArray(list)) {
        const existing = await this.getTombstoneIds(key);
        const union = Array.from(new Set([...existing, ...list]));
        await AsyncStorage.setItem(key, JSON.stringify(union));
      }
    }

    if (Array.isArray(parsed.deletedDynamicBookIds) || localDeletedDynamic.length > 0) {
      const union = Array.from(deletedDynamicSet);
      await AsyncStorage.setItem(STORAGE_KEYS.DELETED_DYNAMIC_BOOK_IDS, JSON.stringify(union));

      let hasChanges = false;
      for (const delId of union) {
        if (this.dynamicBooksMap.has(delId)) {
          this.dynamicBooksMap.delete(delId);
          this.booksPagesMap.delete(delId);
          this.bookFileNameByIdMap.delete(delId);
          this.entityCountByBookMap.delete(delId);
          this.entityCategoryCountsByBookMap.delete(delId);
          hasChanges = true;
        }
        if (this.unlockedBooksMap.has(delId)) {
          this.unlockedBooksMap.delete(delId);
          hasChanges = true;
        }
        for (const [eid, ent] of Array.from(this.dynamicEntitiesMap.entries())) {
          if (ent.bookId === delId) {
            this.dynamicEntitiesMap.delete(eid);
            hasChanges = true;
          }
        }
      }
      if (hasChanges) {
        await Promise.all([
          this.persistDynamicBooks(),
          this.persistDynamicEntities(),
          this.persistUnlockedBooks(),
        ]);
      }
    }

    this.invalidateEntityCache();
  }

  /**
   * Remove integralmente todos os dados locais do usuário armazenados pelo aplicativo
   * (fichas, campanhas, armas, itens, favoritos, listas, perfil, histórico de IA/suporte,
   * anotações de PDF, PDFs em cache/IndexedDB e credenciais locais), preservando apenas
   * a base de regras estática para que o app continue funcional (LGPD Art. 18, VI).
   */
  async clearAllLocalData(): Promise<void> {
    const keysToRemove = new Set<string>([
      ...Object.values(STORAGE_KEYS),
      SUPPORT_PRIVACY_CONSENT_KEY,
    ]);

    try {
      if (typeof AsyncStorage.getAllKeys === 'function') {
        const allKeys = await AsyncStorage.getAllKeys();
        for (const k of allKeys || []) {
          if (
            typeof k === 'string' &&
            (k.startsWith('@ordem_paranormal:') ||
              k.startsWith('@ordo_') ||
              k.startsWith('@guia_ordem_'))
          ) {
            keysToRemove.add(k);
          }
        }
      }
    } catch {}

    await Promise.all(
      Array.from(keysToRemove).map((k) => AsyncStorage.removeItem(k).catch(() => {}))
    );

    try {
      await localPdfStorage.clearAllLocalPdfs();
    } catch {}

    try {
      await curatedPackStorage.clearAllPacks();
    } catch {}

    try {
      await clearAllSecureItems();
    } catch {}

    this.curatedPacksMap.clear();
    this.packEntitiesMap.clear();
    this.booksPagesMap.clear();
    this.bookPagesByNumMap.clear();
    resetRuntimeCompendiumStore();
    this.customEntitiesMap.clear();
    this.editedEntitiesMap.clear();
    this.dynamicEntitiesMap.clear();
    this.dynamicBooksMap.clear();
    this.unlockedBooksMap.clear();
    this.entitySearchTextCache.clear();
    this.entityClassesCache.clear();
    this.userProfile = {
      ...DEFAULT_USER_PROFILE,
      navigationConfig: {
        pinnedTabs: [...DEFAULT_PINNED_TABS],
        hiddenTabs: [...DEFAULT_HIDDEN_TABS],
      },
    };
    this.initialized = false;
    this.invalidateEntityCache();
    await this.initialize();
  }
}

export const defaultRepository = new OfflineDataRepository();

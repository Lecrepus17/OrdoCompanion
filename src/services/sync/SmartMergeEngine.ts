import {
  BookWithPages,
  Campaign,
  CharacterSheet,
  CompendiumEntity,
  CustomCatalogItem,
  CustomWeapon,
  SavedList,
  UnlockedBookRecord,
  UserProfile,
} from '../../types/compendium';
import { DriveStoredPdfRef, MergeResult, UserDataBackupPayload } from './types';
import { mergeSessionLogs } from '../../utils/sessionJournal';
import { generateUniqueUserId, isLegacySharedUserId } from '../../utils/userIdentity';

declare module './types' {
  interface UserDataBackupPayload {
    deletedDynamicBookIds?: string[];
  }
}


/**
 * Converte timestamp ISO para millisegundos com fallback seguro
 */
function parseDate(isoString?: string): number {
  if (!isoString) return 0;
  const t = new Date(isoString).getTime();
  return isNaN(t) ? 0 : t;
}

export class SmartMergeEngine {
  /**
   * Executa a mesclagem inteligente entre os dados locais e remotos
   * preservando as versões mais recentes sem apagar dados de nenhum dispositivo.
   */
  public static merge(
    local: UserDataBackupPayload,
    remote: UserDataBackupPayload
  ): MergeResult {
    let hasLocalChangesToApply = false;
    let hasRemoteChangesToUpload = false;
    let conflictsResolved = 0;

    // 1. Personagens / Fichas
    const localChars = local.characters || [];
    const remoteChars = remote.characters || [];
    const charMap = new Map<string, CharacterSheet>();

    const allCharIds = new Set([
      ...localChars.map((c) => c.id),
      ...remoteChars.map((c) => c.id),
    ]);

    // Rastreia IDs explicitamente excluídos para evitar ressuscitar agentes deletados no Google Drive
    const mergedDeletedCharIds = Array.from(new Set([
      ...(local.deletedCharacterIds || []),
      ...(remote.deletedCharacterIds || []),
    ]));
    const deletedCharSet = new Set(mergedDeletedCharIds);
    if (mergedDeletedCharIds.length > (local.deletedCharacterIds || []).length) {
      hasLocalChangesToApply = true;
    }
    if (mergedDeletedCharIds.length > (remote.deletedCharacterIds || []).length) {
      hasRemoteChangesToUpload = true;
    }

    for (const id of allCharIds) {
      if (deletedCharSet.has(id)) {
        if (remoteChars.some((c) => c.id === id)) hasRemoteChangesToUpload = true;
        if (localChars.some((c) => c.id === id)) hasLocalChangesToApply = true;
        continue;
      }
      const loc = localChars.find((c) => c.id === id);
      const rem = remoteChars.find((c) => c.id === id);

      if (loc && rem) {
        const locTime = parseDate(loc.updatedAt);
        const remTime = parseDate(rem.updatedAt);
        const logsMerge = mergeSessionLogs(loc.sessionLogs, rem.sessionLogs);

        if (remTime > locTime) {
          charMap.set(
            id,
            logsMerge.merged ? { ...rem, sessionLogs: logsMerge.merged } : rem
          );
          hasLocalChangesToApply = true;
          if (logsMerge.changedFromRemote) hasRemoteChangesToUpload = true;
          conflictsResolved++;
        } else if (locTime > remTime) {
          charMap.set(
            id,
            logsMerge.merged ? { ...loc, sessionLogs: logsMerge.merged } : loc
          );
          hasRemoteChangesToUpload = true;
          if (logsMerge.changedFromLocal) hasLocalChangesToApply = true;
          conflictsResolved++;
        } else {
          charMap.set(
            id,
            logsMerge.merged ? { ...loc, sessionLogs: logsMerge.merged } : loc
          );
          if (logsMerge.changedFromLocal) hasLocalChangesToApply = true;
          if (logsMerge.changedFromRemote) hasRemoteChangesToUpload = true;
        }
      } else if (loc && !rem) {
        charMap.set(id, loc);
        hasRemoteChangesToUpload = true;
      } else if (!loc && rem) {
        charMap.set(id, rem);
        hasLocalChangesToApply = true;
      }
    }
    const mergedCharacters = Array.from(charMap.values());

    // 1.1 Campanhas do Mestre
    const localCampaigns = local.campaigns || [];
    const remoteCampaigns = remote.campaigns || [];
    const campaignMap = new Map<string, Campaign>();

    const allCampaignIds = new Set([
      ...localCampaigns.map((c) => c.id),
      ...remoteCampaigns.map((c) => c.id),
    ]);

    const mergedDeletedCampIds = Array.from(new Set([
      ...(local.deletedCampaignIds || []),
      ...(remote.deletedCampaignIds || []),
    ]));
    const deletedCampSet = new Set(mergedDeletedCampIds);
    if (mergedDeletedCampIds.length > (local.deletedCampaignIds || []).length) {
      hasLocalChangesToApply = true;
    }
    if (mergedDeletedCampIds.length > (remote.deletedCampaignIds || []).length) {
      hasRemoteChangesToUpload = true;
    }

    for (const id of allCampaignIds) {
      if (deletedCampSet.has(id)) {
        if (remoteCampaigns.some((c) => c.id === id)) hasRemoteChangesToUpload = true;
        if (localCampaigns.some((c) => c.id === id)) hasLocalChangesToApply = true;
        continue;
      }
      const loc = localCampaigns.find((c) => c.id === id);
      const rem = remoteCampaigns.find((c) => c.id === id);

      if (loc && rem) {
        const locTime = parseDate(loc.updatedAt);
        const remTime = parseDate(rem.updatedAt);
        const logsMerge = mergeSessionLogs(loc.sessionLogs, rem.sessionLogs);

        if (remTime > locTime) {
          campaignMap.set(
            id,
            logsMerge.merged ? { ...rem, sessionLogs: logsMerge.merged } : rem
          );
          hasLocalChangesToApply = true;
          if (logsMerge.changedFromRemote) hasRemoteChangesToUpload = true;
          conflictsResolved++;
        } else if (locTime > remTime) {
          campaignMap.set(
            id,
            logsMerge.merged ? { ...loc, sessionLogs: logsMerge.merged } : loc
          );
          hasRemoteChangesToUpload = true;
          if (logsMerge.changedFromLocal) hasLocalChangesToApply = true;
          conflictsResolved++;
        } else {
          campaignMap.set(
            id,
            logsMerge.merged ? { ...loc, sessionLogs: logsMerge.merged } : loc
          );
          if (logsMerge.changedFromLocal) hasLocalChangesToApply = true;
          if (logsMerge.changedFromRemote) hasRemoteChangesToUpload = true;
        }
      } else if (loc && !rem) {
        campaignMap.set(id, loc);
        hasRemoteChangesToUpload = true;
      } else if (!loc && rem) {
        campaignMap.set(id, rem);
        hasLocalChangesToApply = true;
      }
    }
    const mergedCampaigns = Array.from(campaignMap.values());

    // 2. Armas Customizadas
    const localWeapons = local.customWeapons || [];
    const remoteWeapons = remote.customWeapons || [];
    const weaponMap = new Map<string, CustomWeapon>();

    const allWeaponIds = new Set([
      ...localWeapons.map((w) => w.id),
      ...remoteWeapons.map((w) => w.id),
    ]);

    const mergedDeletedWeaponIds = Array.from(new Set([
      ...(local.deletedCustomWeaponIds || []),
      ...(remote.deletedCustomWeaponIds || []),
    ]));
    const deletedWeaponSet = new Set(mergedDeletedWeaponIds);
    if (mergedDeletedWeaponIds.length > (local.deletedCustomWeaponIds || []).length) {
      hasLocalChangesToApply = true;
    }
    if (mergedDeletedWeaponIds.length > (remote.deletedCustomWeaponIds || []).length) {
      hasRemoteChangesToUpload = true;
    }

    for (const id of allWeaponIds) {
      if (deletedWeaponSet.has(id)) {
        if (remoteWeapons.some((w) => w.id === id)) hasRemoteChangesToUpload = true;
        if (localWeapons.some((w) => w.id === id)) hasLocalChangesToApply = true;
        continue;
      }
      const loc = localWeapons.find((w) => w.id === id);
      const rem = remoteWeapons.find((w) => w.id === id);

      if (loc && rem) {
        const locTime = parseDate(loc.updatedAt || loc.createdAt);
        const remTime = parseDate(rem.updatedAt || rem.createdAt);

        if (remTime > locTime) {
          weaponMap.set(id, rem);
          hasLocalChangesToApply = true;
          conflictsResolved++;
        } else if (locTime > remTime) {
          weaponMap.set(id, loc);
          hasRemoteChangesToUpload = true;
          conflictsResolved++;
        } else {
          weaponMap.set(id, loc);
        }
      } else if (loc && !rem) {
        weaponMap.set(id, loc);
        hasRemoteChangesToUpload = true;
      } else if (!loc && rem) {
        weaponMap.set(id, rem);
        hasLocalChangesToApply = true;
      }
    }
    const mergedWeapons = Array.from(weaponMap.values());

    // 2.5. Itens & Acessórios Customizados (Depósito)
    const localItems = local.customItems || [];
    const remoteItems = remote.customItems || [];
    const itemMap = new Map<string, CustomCatalogItem>();

    const allItemIds = new Set([
      ...localItems.map((it) => it.id),
      ...remoteItems.map((it) => it.id),
    ]);

    const mergedDeletedItemIds = Array.from(new Set([
      ...(local.deletedCustomItemIds || []),
      ...(remote.deletedCustomItemIds || []),
    ]));
    const deletedItemSet = new Set(mergedDeletedItemIds);
    if (mergedDeletedItemIds.length > (local.deletedCustomItemIds || []).length) {
      hasLocalChangesToApply = true;
    }
    if (mergedDeletedItemIds.length > (remote.deletedCustomItemIds || []).length) {
      hasRemoteChangesToUpload = true;
    }

    for (const id of allItemIds) {
      if (deletedItemSet.has(id)) {
        if (remoteItems.some((it) => it.id === id)) hasRemoteChangesToUpload = true;
        if (localItems.some((it) => it.id === id)) hasLocalChangesToApply = true;
        continue;
      }
      const loc = localItems.find((it) => it.id === id);
      const rem = remoteItems.find((it) => it.id === id);

      if (loc && rem) {
        const locTime = parseDate(loc.updatedAt || loc.createdAt);
        const remTime = parseDate(rem.updatedAt || rem.createdAt);

        if (remTime > locTime) {
          itemMap.set(id, rem);
          hasLocalChangesToApply = true;
          conflictsResolved++;
        } else if (locTime > remTime) {
          itemMap.set(id, loc);
          hasRemoteChangesToUpload = true;
          conflictsResolved++;
        } else {
          itemMap.set(id, loc);
        }
      } else if (loc && !rem) {
        itemMap.set(id, loc);
        hasRemoteChangesToUpload = true;
      } else if (!loc && rem) {
        itemMap.set(id, rem);
        hasLocalChangesToApply = true;
      }
    }
    const mergedItems = Array.from(itemMap.values());

    // 3. Entidades Customizadas (Homebrews)
    const localCustom = local.customEntities || [];
    const remoteCustom = remote.customEntities || [];
    const customMap = new Map<string, CompendiumEntity>();

    const allCustomIds = new Set([
      ...localCustom.map((e) => e.id),
      ...remoteCustom.map((e) => e.id),
    ]);

    for (const id of allCustomIds) {
      const loc = localCustom.find((e) => e.id === id);
      const rem = remoteCustom.find((e) => e.id === id);

      if (loc && rem) {
        const locTime = parseDate(loc.updatedAt);
        const remTime = parseDate(rem.updatedAt);

        if (remTime > locTime) {
          customMap.set(id, rem);
          hasLocalChangesToApply = true;
          conflictsResolved++;
        } else if (locTime > remTime) {
          customMap.set(id, loc);
          hasRemoteChangesToUpload = true;
          conflictsResolved++;
        } else {
          customMap.set(id, loc);
        }
      } else if (loc && !rem) {
        customMap.set(id, loc);
        hasRemoteChangesToUpload = true;
      } else if (!loc && rem) {
        customMap.set(id, rem);
        hasLocalChangesToApply = true;
      }
    }
    const mergedCustomEntities = Array.from(customMap.values());

    // 4. Entidades Oficiais Editadas
    const localEdited = local.editedEntities || {};
    const remoteEdited = remote.editedEntities || {};
    const mergedEdited: Record<string, CompendiumEntity> = {};

    const allEditedIds = new Set([
      ...Object.keys(localEdited),
      ...Object.keys(remoteEdited),
    ]);

    for (const id of allEditedIds) {
      const loc = localEdited[id];
      const rem = remoteEdited[id];

      if (loc && rem) {
        const locTime = parseDate(loc.updatedAt);
        const remTime = parseDate(rem.updatedAt);

        if (remTime > locTime) {
          mergedEdited[id] = rem;
          hasLocalChangesToApply = true;
        } else {
          mergedEdited[id] = loc;
          if (locTime > remTime) hasRemoteChangesToUpload = true;
        }
      } else if (loc && !rem) {
        mergedEdited[id] = loc;
        hasRemoteChangesToUpload = true;
      } else if (!loc && rem) {
        mergedEdited[id] = rem;
        hasLocalChangesToApply = true;
      }
    }

    // 5. Favoritos (União de Conjuntos - Nunca perde um favorito)
    const localFavs = new Set(local.favorites || []);
    const remoteFavs = new Set(remote.favorites || []);
    const mergedFavsSet = new Set([...localFavs, ...remoteFavs]);
    const mergedFavorites = Array.from(mergedFavsSet);

    if (mergedFavorites.length !== localFavs.size) {
      hasLocalChangesToApply = true;
    }
    if (mergedFavorites.length !== remoteFavs.size) {
      hasRemoteChangesToUpload = true;
    }

    // 6. Listas Salvas
    const localLists = local.savedLists || [];
    const remoteLists = remote.savedLists || [];
    const listMap = new Map<string, SavedList>();

    const allListIds = new Set([
      ...localLists.map((l) => l.id),
      ...remoteLists.map((l) => l.id),
    ]);

    for (const id of allListIds) {
      const loc = localLists.find((l) => l.id === id);
      const rem = remoteLists.find((l) => l.id === id);

      if (loc && rem) {
        // Une os IDs de entidades salvos na lista
        const combinedEntityIds = Array.from(
          new Set([...loc.entityIds, ...rem.entityIds])
        );
        const locTime = parseDate(loc.updatedAt || loc.createdAt);
        const remTime = parseDate(rem.updatedAt || rem.createdAt);
        const base = remTime > locTime ? rem : loc;

        listMap.set(id, {
          ...base,
          entityIds: combinedEntityIds,
        });

        if (combinedEntityIds.length !== loc.entityIds.length) {
          hasLocalChangesToApply = true;
        }
        if (combinedEntityIds.length !== rem.entityIds.length) {
          hasRemoteChangesToUpload = true;
        }
      } else if (loc && !rem) {
        listMap.set(id, loc);
        hasRemoteChangesToUpload = true;
      } else if (!loc && rem) {
        listMap.set(id, rem);
        hasLocalChangesToApply = true;
      }
    }
    const mergedSavedLists = Array.from(listMap.values());

    // 7. Perfil do Jogador (protege UUID único do dispositivo contra regressão de backups antigos)
    const nowIso = new Date().toISOString();
    let mergedProfile: UserProfile;

    const localIdValid = !isLegacySharedUserId(local.userProfile?.id);
    const remoteIdValid = !isLegacySharedUserId(remote.userProfile?.id);
    let resolvedProfileId: string;

    if (localIdValid) {
      resolvedProfileId = local.userProfile!.id;
      if (remote.userProfile && !remoteIdValid) {
        hasRemoteChangesToUpload = true;
      }
    } else if (remoteIdValid) {
      resolvedProfileId = remote.userProfile!.id;
      if (local.userProfile) {
        hasLocalChangesToApply = true;
      }
    } else {
      resolvedProfileId = generateUniqueUserId();
      if (local.userProfile) hasLocalChangesToApply = true;
      if (remote.userProfile) hasRemoteChangesToUpload = true;
    }

    if (local.userProfile && remote.userProfile) {
      const locTime = parseDate(local.userProfile.updatedAt);
      const remTime = parseDate(remote.userProfile.updatedAt);
      const base = remTime > locTime ? remote.userProfile : local.userProfile;

      mergedProfile = {
        ...base,
        id: resolvedProfileId,
        cloudSyncEnabled: true,
        lastSyncAt: nowIso,
      };

      if (remTime > locTime) hasLocalChangesToApply = true;
      if (locTime > remTime) hasRemoteChangesToUpload = true;
    } else if (local.userProfile) {
      mergedProfile = {
        ...local.userProfile,
        id: resolvedProfileId,
        cloudSyncEnabled: true,
        lastSyncAt: nowIso,
      };
      hasRemoteChangesToUpload = true;
    } else if (remote.userProfile) {
      mergedProfile = {
        ...remote.userProfile,
        id: resolvedProfileId,
        cloudSyncEnabled: true,
        lastSyncAt: nowIso,
      };
      hasLocalChangesToApply = true;
    } else {
      mergedProfile = {
        id: resolvedProfileId,
        playerName: '',
        cloudSyncEnabled: true,
        lastSyncAt: nowIso,
        updatedAt: nowIso,
      };
    }

    // 8. Livros Desbloqueados (União de Conjuntos - Nunca perde acesso a um livro já desbloqueado)
    // Rastreia IDs de livros dinâmicos explicitamente excluídos para evitar ressuscitar PDFs no Google Drive
    const mergedDeletedDynamicBookIds = Array.from(new Set([
      ...(local.deletedDynamicBookIds || []),
      ...(remote.deletedDynamicBookIds || []),
    ]));
    const deletedDynamicBookSet = new Set(mergedDeletedDynamicBookIds);
    if (mergedDeletedDynamicBookIds.length > (local.deletedDynamicBookIds || []).length) {
      hasLocalChangesToApply = true;
    }
    if (mergedDeletedDynamicBookIds.length > (remote.deletedDynamicBookIds || []).length) {
      hasRemoteChangesToUpload = true;
    }

    const localUnlocked = local.unlockedBooks || {};
    const remoteUnlocked = remote.unlockedBooks || {};
    const mergedUnlockedBooks: Record<string, UnlockedBookRecord> = {};
    const allUnlockedIds = new Set([
      ...Object.keys(localUnlocked),
      ...Object.keys(remoteUnlocked),
    ]);

    for (const bid of allUnlockedIds) {
      if (deletedDynamicBookSet.has(bid)) {
        if (remoteUnlocked[bid]) hasRemoteChangesToUpload = true;
        if (localUnlocked[bid]) hasLocalChangesToApply = true;
        continue;
      }
      const loc = localUnlocked[bid];
      const rem = remoteUnlocked[bid];
      if (loc && rem) {
        const locTime = parseDate(loc.unlockedAt);
        const remTime = parseDate(rem.unlockedAt);
        const base = remTime > locTime ? rem : loc;
        mergedUnlockedBooks[bid] = {
          ...base,
          driveFileId: loc.driveFileId || rem.driveFileId,
          localPdfStored: Boolean(loc.localPdfStored || rem.localPdfStored),
          proof: base.proof || loc.proof || rem.proof,
          packVersion: base.packVersion || loc.packVersion || rem.packVersion,
          packSource: base.packSource || loc.packSource || rem.packSource,
          packInstalledAt: base.packInstalledAt || loc.packInstalledAt || rem.packInstalledAt,
          pendingCuratedSync: base.pendingCuratedSync ?? loc.pendingCuratedSync ?? rem.pendingCuratedSync,
        };
        if (!loc.driveFileId && rem.driveFileId) {
          hasLocalChangesToApply = true;
        }
        if (loc.driveFileId && !rem.driveFileId) {
          hasRemoteChangesToUpload = true;
        }
        if (!loc.proof && rem.proof) {
          hasLocalChangesToApply = true;
        }
        if (loc.proof && !rem.proof) {
          hasRemoteChangesToUpload = true;
        }
      } else if (loc && !rem) {
        mergedUnlockedBooks[bid] = loc;
        hasRemoteChangesToUpload = true;
      } else if (!loc && rem) {
        mergedUnlockedBooks[bid] = rem;
        hasLocalChangesToApply = true;
      }
    }

    // 9. Livros e Entidades Dinâmicos (Extraídos via Python de PDFs não registrados)
    const localDynBooks = local.dynamicBooks || [];
    const remoteDynBooks = remote.dynamicBooks || [];
    const dynBookMap = new Map<string, BookWithPages>();
    for (const b of remoteDynBooks) {
      if (b && b.id) {
        if (deletedDynamicBookSet.has(b.id)) {
          hasRemoteChangesToUpload = true;
          continue;
        }
        dynBookMap.set(b.id, b);
      }
    }
    for (const b of localDynBooks) {
      if (b && b.id) {
        if (deletedDynamicBookSet.has(b.id)) {
          hasLocalChangesToApply = true;
          continue;
        }
        if (!dynBookMap.has(b.id)) hasRemoteChangesToUpload = true;
        dynBookMap.set(b.id, b);
      }
    }
    if (dynBookMap.size > localDynBooks.filter((b) => b && !deletedDynamicBookSet.has(b.id)).length) {
      hasLocalChangesToApply = true;
    }
    const mergedDynamicBooks = Array.from(dynBookMap.values());

    const localDynEnts = local.dynamicEntities || [];
    const remoteDynEnts = remote.dynamicEntities || [];
    const dynEntMap = new Map<string, CompendiumEntity>();
    for (const e of remoteDynEnts) {
      if (e && e.id) {
        if (e.bookId && deletedDynamicBookSet.has(e.bookId)) {
          hasRemoteChangesToUpload = true;
          continue;
        }
        dynEntMap.set(e.id, e);
      }
    }
    for (const e of localDynEnts) {
      if (e && e.id) {
        if (e.bookId && deletedDynamicBookSet.has(e.bookId)) {
          hasLocalChangesToApply = true;
          continue;
        }
        if (!dynEntMap.has(e.id)) hasRemoteChangesToUpload = true;
        dynEntMap.set(e.id, e);
      }
    }
    if (dynEntMap.size > localDynEnts.filter((e) => e && (!e.bookId || !deletedDynamicBookSet.has(e.bookId))).length) {
      hasLocalChangesToApply = true;
    }
    const mergedDynamicEntities = Array.from(dynEntMap.values());

    // 10. Referências de Arquivos PDF salvos no Google Drive
    const localDrivePdfs = local.drivePdfFiles || {};
    const remoteDrivePdfs = remote.drivePdfFiles || {};
    const mergedDrivePdfs: Record<string, DriveStoredPdfRef> = {};
    const allDrivePdfBookIds = new Set([
      ...Object.keys(localDrivePdfs),
      ...Object.keys(remoteDrivePdfs),
    ]);
    for (const bid of allDrivePdfBookIds) {
      if (deletedDynamicBookSet.has(bid)) {
        if (remoteDrivePdfs[bid]) hasRemoteChangesToUpload = true;
        if (localDrivePdfs[bid]) hasLocalChangesToApply = true;
        continue;
      }
      mergedDrivePdfs[bid] = remoteDrivePdfs[bid] || localDrivePdfs[bid];
    }

    const mergedPayload: UserDataBackupPayload = {
      exportedAt: nowIso,
      version: '1.1.0',
      userProfile: mergedProfile,
      customEntities: mergedCustomEntities,
      editedEntities: mergedEdited,
      unlockedBooks: mergedUnlockedBooks,
      dynamicBooks: mergedDynamicBooks,
      dynamicEntities: mergedDynamicEntities,
      drivePdfFiles: mergedDrivePdfs,
      favorites: mergedFavorites,
      savedLists: mergedSavedLists,
      characters: mergedCharacters,
      campaigns: mergedCampaigns,
      customWeapons: mergedWeapons,
      customItems: mergedItems,
      deletedCharacterIds: mergedDeletedCharIds,
      deletedCampaignIds: mergedDeletedCampIds,
      deletedCustomWeaponIds: mergedDeletedWeaponIds,
      deletedCustomItemIds: mergedDeletedItemIds,
      deletedDynamicBookIds: mergedDeletedDynamicBookIds,
    };

    return {
      merged: mergedPayload,
      hasLocalChangesToApply,
      hasRemoteChangesToUpload,
      stats: {
        charactersCount: mergedCharacters.length,
        campaignsCount: mergedCampaigns.length,
        weaponsCount: mergedWeapons.length,
        itemsCount: mergedItems.length,
        customEntitiesCount: mergedCustomEntities.length,
        favoritesCount: mergedFavorites.length,
        listsCount: mergedSavedLists.length,
        unlockedBooksCount: Object.keys(mergedUnlockedBooks).length,
        dynamicBooksCount: mergedDynamicBooks.length,
        pdfsSyncedCount: Object.keys(mergedDrivePdfs).length,
        conflictsResolved,
      },
    };
  }
}

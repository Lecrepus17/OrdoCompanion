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

    // 1. Personagens / Fichas (lookup O(N) via Map)
    const localChars = local.characters || [];
    const remoteChars = remote.characters || [];
    const localCharById = new Map(localChars.map((c) => [c.id, c]));
    const remoteCharById = new Map(remoteChars.map((c) => [c.id, c]));
    const charMap = new Map<string, CharacterSheet>();

    const allCharIds = new Set([
      ...localCharById.keys(),
      ...remoteCharById.keys(),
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
      const loc = localCharById.get(id);
      const rem = remoteCharById.get(id);
      if (deletedCharSet.has(id)) {
        if (rem) hasRemoteChangesToUpload = true;
        if (loc) hasLocalChangesToApply = true;
        continue;
      }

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

    // 1.1 Campanhas do Mestre (lookup O(N) via Map)
    const localCampaigns = local.campaigns || [];
    const remoteCampaigns = remote.campaigns || [];
    const localCampaignById = new Map(localCampaigns.map((c) => [c.id, c]));
    const remoteCampaignById = new Map(remoteCampaigns.map((c) => [c.id, c]));
    const campaignMap = new Map<string, Campaign>();

    const allCampaignIds = new Set([
      ...localCampaignById.keys(),
      ...remoteCampaignById.keys(),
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
      const loc = localCampaignById.get(id);
      const rem = remoteCampaignById.get(id);
      if (deletedCampSet.has(id)) {
        if (rem) hasRemoteChangesToUpload = true;
        if (loc) hasLocalChangesToApply = true;
        continue;
      }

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

    // 2. Armas Customizadas (lookup O(N) via Map)
    const localWeapons = local.customWeapons || [];
    const remoteWeapons = remote.customWeapons || [];
    const localWeaponById = new Map(localWeapons.map((w) => [w.id, w]));
    const remoteWeaponById = new Map(remoteWeapons.map((w) => [w.id, w]));
    const weaponMap = new Map<string, CustomWeapon>();

    const allWeaponIds = new Set([
      ...localWeaponById.keys(),
      ...remoteWeaponById.keys(),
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
      const loc = localWeaponById.get(id);
      const rem = remoteWeaponById.get(id);
      if (deletedWeaponSet.has(id)) {
        if (rem) hasRemoteChangesToUpload = true;
        if (loc) hasLocalChangesToApply = true;
        continue;
      }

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

    // 2.5. Itens & Acessórios Customizados (Depósito) (lookup O(N) via Map)
    const localItems = local.customItems || [];
    const remoteItems = remote.customItems || [];
    const localItemById = new Map(localItems.map((it) => [it.id, it]));
    const remoteItemById = new Map(remoteItems.map((it) => [it.id, it]));
    const itemMap = new Map<string, CustomCatalogItem>();

    const allItemIds = new Set([
      ...localItemById.keys(),
      ...remoteItemById.keys(),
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
      const loc = localItemById.get(id);
      const rem = remoteItemById.get(id);
      if (deletedItemSet.has(id)) {
        if (rem) hasRemoteChangesToUpload = true;
        if (loc) hasLocalChangesToApply = true;
        continue;
      }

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

    // 3. Entidades Customizadas (Homebrews) com O(N) Map e tombstones
    const deletedCustomEntSet = new Set<string>([
      ...(local.deletedCustomEntityIds || []),
      ...(remote.deletedCustomEntityIds || []),
    ]);
    const localCustom = local.customEntities || [];
    const remoteCustom = remote.customEntities || [];
    const localCustomById = new Map(localCustom.map((e) => [e.id, e]));
    const remoteCustomById = new Map(remoteCustom.map((e) => [e.id, e]));
    const customMap = new Map<string, CompendiumEntity>();

    const allCustomIds = new Set([
      ...localCustomById.keys(),
      ...remoteCustomById.keys(),
    ]);

    for (const id of allCustomIds) {
      if (deletedCustomEntSet.has(id)) {
        if (localCustomById.has(id)) hasLocalChangesToApply = true;
        if (remoteCustomById.has(id)) hasRemoteChangesToUpload = true;
        continue;
      }
      const loc = localCustomById.get(id);
      const rem = remoteCustomById.get(id);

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

    // 4. Entidades Oficiais Editadas (com suporte a tombstones de reversão)
    const revertedEditedSet = new Set<string>([
      ...(local.revertedEditedEntityIds || []),
      ...(remote.revertedEditedEntityIds || []),
    ]);
    const localEdited = local.editedEntities || {};
    const remoteEdited = remote.editedEntities || {};
    const mergedEdited: Record<string, CompendiumEntity> = {};

    const allEditedIds = new Set([
      ...Object.keys(localEdited),
      ...Object.keys(remoteEdited),
    ]);

    for (const id of allEditedIds) {
      if (revertedEditedSet.has(id)) {
        if (localEdited[id]) hasLocalChangesToApply = true;
        if (remoteEdited[id]) hasRemoteChangesToUpload = true;
        continue;
      }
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

    // 5. Favoritos (União de Conjuntos menos tombstones de remoção)
    const removedFavSet = new Set<string>([
      ...(local.removedFavoriteIds || []),
      ...(remote.removedFavoriteIds || []),
    ]);
    const localFavs = new Set((local.favorites || []).filter((id) => !removedFavSet.has(id)));
    const remoteFavs = new Set((remote.favorites || []).filter((id) => !removedFavSet.has(id)));
    const mergedFavsSet = new Set([...localFavs, ...remoteFavs]);
    const mergedFavorites = Array.from(mergedFavsSet);

    if (
      mergedFavorites.length !== (local.favorites || []).length ||
      mergedFavorites.length !== localFavs.size
    ) {
      hasLocalChangesToApply = true;
    }
    if (
      mergedFavorites.length !== (remote.favorites || []).length ||
      mergedFavorites.length !== remoteFavs.size
    ) {
      hasRemoteChangesToUpload = true;
    }

    // 6. Listas Salvas (O(N) com Map e suporte a tombstones + metadados)
    const deletedListSet = new Set<string>([
      ...(local.deletedSavedListIds || []),
      ...(remote.deletedSavedListIds || []),
    ]);
    const localLists = local.savedLists || [];
    const remoteLists = remote.savedLists || [];
    const localListById = new Map(localLists.map((l) => [l.id, l]));
    const remoteListById = new Map(remoteLists.map((l) => [l.id, l]));
    const listMap = new Map<string, SavedList>();

    const allListIds = new Set([
      ...localListById.keys(),
      ...remoteListById.keys(),
    ]);

    for (const id of allListIds) {
      if (deletedListSet.has(id)) {
        if (localListById.has(id)) hasLocalChangesToApply = true;
        if (remoteListById.has(id)) hasRemoteChangesToUpload = true;
        continue;
      }
      const loc = localListById.get(id);
      const rem = remoteListById.get(id);

      if (loc && rem) {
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

        const metadataChanged =
          loc.name !== rem.name || (loc.description || '') !== (rem.description || '');
        if (combinedEntityIds.length !== loc.entityIds.length || (metadataChanged && remTime > locTime)) {
          hasLocalChangesToApply = true;
        }
        if (combinedEntityIds.length !== rem.entityIds.length || (metadataChanged && locTime > remTime)) {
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

    const lockedBookSet = new Set<string>([
      ...(local.lockedBookIds || []),
      ...(remote.lockedBookIds || []),
    ]);
    for (const bid of allUnlockedIds) {
      if (deletedDynamicBookSet.has(bid) || lockedBookSet.has(bid)) {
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
          // localPdfStored é estado físico deste aparelho — nunca contamina outro dispositivo
          localPdfStored: Boolean(loc.localPdfStored),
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
      deletedCustomEntityIds: Array.from(deletedCustomEntSet),
      revertedEditedEntityIds: Array.from(revertedEditedSet),
      deletedSavedListIds: Array.from(deletedListSet),
      removedFavoriteIds: Array.from(removedFavSet),
      lockedBookIds: Array.from(lockedBookSet),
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

import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, Platform } from 'react-native';
import { defaultRepository } from '../../repositories/OfflineDataRepository';
import {
  buildPdfPossessionProof,
  fetchCuratedBookPack,
  KNOWN_SIGNATURES_BY_ID,
  localPdfStorage,
} from '../pdf/PdfAccessService';
import { GoogleDriveService } from './GoogleDriveService';
import { SmartMergeEngine } from './SmartMergeEngine';
import {
  MergeStats,
  SyncAuthState,
  SyncProgressCallback,
  SyncStatus,
  UserDataBackupPayload,
} from './types';

const STORAGE_KEYS = {
  AUTO_SYNC_ENABLED: '@ordem_paranormal:auto_sync_enabled_v1',
  LAST_SYNC_STATS: '@ordem_paranormal:last_sync_stats_v1',
};

export interface SyncExecutionResult {
  success: boolean;
  message: string;
  stats?: MergeStats;
  lastSyncAt?: string;
  error?: string;
}

export class CloudSyncManager {
  private static instance: CloudSyncManager;
  private driveService: GoogleDriveService;
  private currentStatus: SyncStatus = 'idle';
  private statusListeners: Set<SyncProgressCallback> = new Set();
  private reloadListeners: Set<() => void | Promise<void>> = new Set();
  private autoSyncTimer: any = null;
  private isAutoSyncEnabled: boolean = true;
  private lastStats: MergeStats | null = null;
  private isSyncInProgress: boolean = false;
  private pendingResync: boolean = false;
  private authListenerRegistered: boolean = false;
  private lifecycleListenersRegistered: boolean = false;
  private lastForegroundCheckAt: number = 0;

  private constructor() {
    this.driveService = GoogleDriveService.getInstance();
  }

  public static getInstance(): CloudSyncManager {
    if (!CloudSyncManager.instance) {
      CloudSyncManager.instance = new CloudSyncManager();
    }
    return CloudSyncManager.instance;
  }

  private setupLifecycleListeners(): void {
    if (!this.authListenerRegistered) {
      this.authListenerRegistered = true;
      this.driveService.addAuthStateListener(() => {
        this.notifyStatus(this.currentStatus);
      });
    }

    if (this.lifecycleListenersRegistered) return;
    this.lifecycleListenersRegistered = true;

    const handleResumeOrOnline = () => {
      const now = Date.now();
      if (now - this.lastForegroundCheckAt < 60_000) return;
      this.lastForegroundCheckAt = now;

      this.driveService
        .refreshSessionIfNeeded()
        .then((ok) => {
          if (ok && this.isAutoSyncEnabled) {
            this.syncNow({ quiet: true }).catch(() => {});
          }
        })
        .catch(() => {});
    };

    if (Platform.OS !== 'web') {
      if (AppState && typeof AppState.addEventListener === 'function') {
        AppState.addEventListener('change', (nextState) => {
          if (nextState === 'active') {
            handleResumeOrOnline();
          }
        });
      }
      return;
    }

    if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof document !== 'undefined') {
      try {
        window.addEventListener('online', handleResumeOrOnline);
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            handleResumeOrOnline();
          }
        });
      } catch {}
    }
  }

  /**
   * Inicializa o gerenciador de sincronização
   */
  public async initialize(): Promise<void> {
    this.setupLifecycleListeners();
    await this.driveService.initialize();

    try {
      const [savedAutoSync, savedStats] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEYS.AUTO_SYNC_ENABLED),
        AsyncStorage.getItem(STORAGE_KEYS.LAST_SYNC_STATS),
      ]);

      if (savedAutoSync !== null) {
        this.isAutoSyncEnabled = savedAutoSync === 'true';
      }

      if (savedStats) {
        this.lastStats = JSON.parse(savedStats);
      }
    } catch {}

    // Se estiver autenticado e auto-sync ativado, sincroniza em segundo plano no boot
    const auth = this.driveService.getAuthState();
    if (auth.isAuthenticated && this.isAutoSyncEnabled) {
      const bootTimer = setTimeout(() => {
        this.syncNow({ quiet: true }).catch(() => {});
      }, 1500);
      (bootTimer as unknown as { unref?: () => void })?.unref?.();
    }
  }

  public getStatus(): SyncStatus {
    return this.currentStatus;
  }

  public getAuthState(): SyncAuthState {
    return this.driveService.getAuthState();
  }

  public isAutoSyncActive(): boolean {
    return this.isAutoSyncEnabled;
  }

  public async setAutoSyncEnabled(enabled: boolean): Promise<void> {
    this.isAutoSyncEnabled = enabled;
    await AsyncStorage.setItem(STORAGE_KEYS.AUTO_SYNC_ENABLED, String(enabled));
  }

  public getLastStats(): MergeStats | null {
    return this.lastStats;
  }

  public addStatusListener(listener: SyncProgressCallback): () => void {
    this.statusListeners.add(listener);
    listener(this.currentStatus);
    return () => this.statusListeners.delete(listener);
  }

  public addDataReloadListener(listener: () => void | Promise<void>): () => void {
    this.reloadListeners.add(listener);
    return () => this.reloadListeners.delete(listener);
  }

  private async notifyDataReload(): Promise<void> {
    for (const listener of this.reloadListeners) {
      try {
        await listener();
      } catch (err) {
        console.warn('[CloudSyncManager] Erro no listener de recarregamento reativo:', err);
      }
    }
  }

  private notifyStatus(status: SyncStatus, message?: string) {
    this.currentStatus = status;
    for (const listener of this.statusListeners) {
      try {
        listener(status, message);
      } catch {}
    }
  }

  /**
   * Conecta a conta do Google Drive
   */
  public async connectGoogleDrive(): Promise<SyncAuthState> {
    this.notifyStatus('checking', 'Conectando ao Google Drive...');
    const auth = await this.driveService.signIn();
    if (auth.isAuthenticated) {
      this.notifyStatus('idle', 'Conectado com sucesso!');
      // Executa sincronização inicial automaticamente
      this.syncNow({ quiet: false }).catch(() => {});
    } else {
      this.notifyStatus('error', auth.error || 'Não foi possível conectar.');
    }
    return auth;
  }

  /**
   * Cancela qualquer sincronização automática agendada em andamento.
   */
  public cancelScheduledAutoSync(): void {
    if (this.autoSyncTimer) {
      clearTimeout(this.autoSyncTimer);
      this.autoSyncTimer = null;
    }
  }

  /**
   * Exclui permanentemente os arquivos de backup e PDFs do aplicativo armazenados
   * na pasta oculta (appDataFolder) do Google Drive do usuário.
   */
  public async deleteCloudBackup(): Promise<{
    success: boolean;
    deletedCount: number;
    message: string;
  }> {
    this.cancelScheduledAutoSync();

    const auth = this.driveService.getAuthState();
    if (!auth.isAuthenticated) {
      return {
        success: false,
        deletedCount: 0,
        message: 'Google Drive não conectado.',
      };
    }

    try {
      this.notifyStatus('syncing', 'Excluindo backup do Google Drive...');
      const { deletedCount, failedCount } = await this.driveService.deleteAllAppDataFiles();
      this.lastStats = null;
      try {
        await AsyncStorage.removeItem(STORAGE_KEYS.LAST_SYNC_STATS);
      } catch {}
      await this.setAutoSyncEnabled(false);
      this.notifyStatus('idle', 'Backup remoto removido do Google Drive.');

      if (failedCount > 0) {
        return {
          success: false,
          deletedCount,
          message: `Removido(s) ${deletedCount} arquivo(s), mas ${failedCount} falhou(aram). Tente novamente.`,
        };
      }

      return {
        success: true,
        deletedCount,
        message:
          deletedCount > 0
            ? `Backup remoto excluído permanentemente do Google Drive (${deletedCount} arquivo(s)).`
            : 'Nenhum arquivo de backup encontrado no seu Google Drive.',
      };
    } catch (err: any) {
      const msg = err?.message || 'Erro ao excluir backup no Google Drive.';
      this.notifyStatus('error', msg);
      return {
        success: false,
        deletedCount: 0,
        message: msg,
      };
    }
  }

  /**
   * Desconecta a conta do Google Drive
   */
  public async disconnectGoogleDrive(): Promise<void> {
    this.cancelScheduledAutoSync();
    await this.driveService.signOut();
    this.notifyStatus('idle');
  }

  /**
   * Agenda sincronização automática debounced (útil após criar/editar fichas)
   */
  public scheduleAutoSync(delayMs: number = 3000): void {
    if (!this.isAutoSyncEnabled) return;
    const auth = this.driveService.getAuthState();
    if (!auth.isAuthenticated) return;

    if (this.autoSyncTimer) {
      clearTimeout(this.autoSyncTimer);
    }

    this.autoSyncTimer = setTimeout(() => {
      this.syncNow({ quiet: true }).catch(() => {});
    }, delayMs);
  }

  /**
   * Envia imediatamente o binário de um PDF para o Google Drive próprio do usuário (caso esteja autenticado)
   * e vincula o driveFileId ao livro desbloqueado.
   */
  public async uploadPdfToUserDriveIfConnected(
    bookId: string,
    fileName: string,
    pdfBytes?: Uint8Array
  ): Promise<string | undefined> {
    const auth = this.driveService.getAuthState();
    if (!auth.isAuthenticated) return undefined;

    try {
      const bytesToUpload = pdfBytes || (await localPdfStorage.getPdfBytes(bookId));
      if (!bytesToUpload || bytesToUpload.length === 0) return undefined;

      const recMap = defaultRepository.getUnlockedBooksRecordMap();
      const existingDriveId = recMap[bookId]?.driveFileId;
      const driveInfo = await this.driveService.uploadPdfToDrive(
        bookId,
        fileName,
        bytesToUpload,
        existingDriveId
      );
      if (driveInfo?.id) {
        await defaultRepository.unlockBook(bookId, {
          driveFileId: driveInfo.id,
          localPdfStored: true,
        });
        return driveInfo.id;
      }
    } catch (e) {
      console.warn('[CloudSyncManager] Aviso ao salvar PDF no Google Drive do usuário:', e);
    }
    return undefined;
  }

  /**
   * Sincroniza os arquivos .pdf entre o armazenamento offline local (LocalPdfStorage)
   * e a pasta appDataFolder do Google Drive do usuário.
   */
  private async syncPdfBinariesWithDrive(): Promise<number> {
    let syncedCount = 0;
    try {
      const driveFiles = await this.driveService.listDrivePdfFiles();
      const driveByBookId = new Map<string, string>();
      for (const df of driveFiles) {
        const m = df.name.match(/^ordo_pdf__(.+)\.pdf$/i);
        if (m && m[1]) {
          driveByBookId.set(m[1], df.id);
        }
      }

      const unlockedMap = defaultRepository.getUnlockedBooksRecordMap();
      const allUnlockedIds = Object.keys(unlockedMap);

      for (const bookId of allUnlockedIds) {
        const rec = unlockedMap[bookId];
        const remoteDriveId = rec?.driveFileId || driveByBookId.get(bookId);
        const hasPhysicalLocal = await localPdfStorage.hasPhysicalPdfOffline(bookId);

        if (hasPhysicalLocal && !remoteDriveId) {
          // Só lê os bytes locais quando o PDF realmente precisa subir para o Google Drive
          const localBytes = await localPdfStorage.getPdfBytes(bookId);
          if (localBytes && localBytes.length > 0) {
            const uploaded = await this.driveService.uploadPdfToDrive(
              bookId,
              rec?.fileName || `${bookId}.pdf`,
              localBytes
            );
            if (uploaded?.id) {
              await defaultRepository.unlockBook(bookId, {
                driveFileId: uploaded.id,
                localPdfStored: true,
              });
              syncedCount++;
            }
          }
        } else if (!hasPhysicalLocal && remoteDriveId) {
          // O PDF está salvo no Google Drive do usuário, mas ainda não foi baixado neste aparelho
          try {
            if (Platform.OS !== 'web') {
              // No celular: baixa via streaming nativo direto para o arquivo em disco (0 bytes em RAM)
              const savedUri = await this.driveService.downloadPdfFromDriveToFile(
                remoteDriveId,
                bookId,
                rec?.fileName
              );
              if (savedUri) {
                await localPdfStorage.savePdfOfflineFromUri(
                  bookId,
                  rec?.fileName || `${bookId}.pdf`,
                  savedUri,
                  KNOWN_SIGNATURES_BY_ID.get(bookId)?.fileSize,
                  rec?.sha256
                );
                await defaultRepository.unlockBook(bookId, {
                  driveFileId: remoteDriveId,
                  localPdfStored: true,
                });
                syncedCount++;
              }
            } else {
              // Na Web: baixa os bytes para o IndexedDB
              const downloadedBytes = await this.driveService.downloadPdfFromDrive(remoteDriveId);
              if (downloadedBytes && downloadedBytes.length > 0) {
                await localPdfStorage.savePdfOffline(
                  bookId,
                  rec?.fileName || `${bookId}.pdf`,
                  downloadedBytes,
                  rec?.sha256
                );
                await defaultRepository.unlockBook(bookId, {
                  driveFileId: remoteDriveId,
                  localPdfStored: true,
                });
                syncedCount++;
              }
            }
          } catch {}
        } else if (remoteDriveId && !rec?.driveFileId) {
          await defaultRepository.unlockBook(bookId, {
            driveFileId: remoteDriveId,
            localPdfStored: true,
          });
        }
      }
    } catch (e) {
      console.warn('[CloudSyncManager] Aviso durante sincronização de arquivos PDF no Drive:', e);
    }
    return syncedCount;
  }

  /**
   * Hidrata sequencialmente os packs curados ausentes para livros oficiais já desbloqueados
   * (ex.: sincronizados de outro dispositivo via Drive ou pré-Lote 6 com PDF em disco).
   */
  public async hydrateMissingCuratedPacks(options?: {
    fetchImpl?: typeof fetch;
    endpointUrl?: string;
  }): Promise<number> {
    let hydratedCount = 0;
    try {
      const pending = defaultRepository.getBooksNeedingCuratedPackSync();
      for (const rec of pending) {
        const bookId = rec.bookId;
        let proof = rec.proof;

        if (!proof) {
          const localUri = localPdfStorage.getLocalPdfFileUriSync(bookId);
          const localBlob = !localUri ? await localPdfStorage.getPdfBlob(bookId) : null;
          const localBytes =
            !localUri && !localBlob ? await localPdfStorage.getPdfBytes(bookId) : null;

          if (localUri || localBlob || (localBytes && localBytes.length > 0)) {
            const proofRes = await buildPdfPossessionProof({
              bookId,
              fileName: rec.fileName,
              fileUri: localUri || undefined,
              blob: localBlob || undefined,
              bytes: localBytes || undefined,
            });
            if (proofRes.ok) {
              proof = proofRes.proof;
            }
          }
        }

        if (!proof) continue;

        let fetchRes = await fetchCuratedBookPack({
          proof,
          ifNoneMatchPackVersion: defaultRepository.getInstalledPackVersion(bookId),
          fetchImpl: options?.fetchImpl,
          endpointUrl: options?.endpointUrl,
        });

        if (fetchRes.status === 'up_to_date' && !defaultRepository.hasCuratedBookPack(bookId)) {
          fetchRes = await fetchCuratedBookPack({
            proof,
            fetchImpl: options?.fetchImpl,
            endpointUrl: options?.endpointUrl,
          });
        }

        if (fetchRes.status === 'downloaded' && fetchRes.pack) {
          await defaultRepository.installCuratedBookPack(fetchRes.pack, {
            packSource: 'curated_pack',
            pendingCuratedSync: false,
            proof,
          });
          hydratedCount++;
        }
      }
    } catch (e) {
      console.warn('[CloudSyncManager] Aviso durante hidratação automática de packs curados:', e);
    }
    return hydratedCount;
  }

  /**
   * Executa a sincronização completa entre dados locais e Google Drive
   */
  public async syncNow(options?: { quiet?: boolean }): Promise<SyncExecutionResult> {
    if (this.isSyncInProgress) {
      this.pendingResync = true;
      return {
        success: false,
        message: 'Uma sincronização já está em andamento. Nova sincronização agendada.',
      };
    }

    const auth = this.driveService.getAuthState();
    if (!auth.isAuthenticated) {
      this.notifyStatus('idle');
      return {
        success: false,
        message: 'Google Drive não conectado. Faça login para sincronizar.',
      };
    }

    this.isSyncInProgress = true;
    this.notifyStatus('syncing', 'Consultando dados no Google Drive...');

    try {
      // 1. Obtém os dados locais completos
      const localJsonStr = await defaultRepository.exportUserDataJson();
      const localData: UserDataBackupPayload = JSON.parse(localJsonStr);

      // 2. Procura arquivo de backup existente no Google Drive
      const remoteFile = await this.driveService.findBackupFile();

      let mergedPayload: UserDataBackupPayload;
      let stats: MergeStats;

      if (!remoteFile) {
        // Primeiro backup: envia todos os dados locais para o Google Drive
        this.notifyStatus('syncing', 'Criando backup inicial no Google Drive...');
        const uploaded = await this.driveService.uploadBackup(localData);

        stats = {
          charactersCount: localData.characters?.length || 0,
          weaponsCount: localData.customWeapons?.length || 0,
          customEntitiesCount: localData.customEntities?.length || 0,
          favoritesCount: localData.favorites?.length || 0,
          listsCount: localData.savedLists?.length || 0,
          conflictsResolved: 0,
        };

        // Atualiza perfil local com data de sincronização
        if (localData.userProfile) {
          await defaultRepository.saveUserProfile({
            ...localData.userProfile,
            cloudSyncEnabled: true,
            lastSyncAt: uploaded.modifiedTime,
          });
        }
      } else {
        // Arquivo remoto existe: baixa e re-lê snapshot local fresco imediatamente antes do merge
        this.notifyStatus('syncing', 'Baixando dados remotos para mesclagem...');
        const remoteData = await this.driveService.downloadBackup(remoteFile.id);

        this.notifyStatus('syncing', 'Mesclando alterações inteligentes...');
        const freshLocalJsonStr = await defaultRepository.exportUserDataJson();
        const freshLocalData: UserDataBackupPayload = JSON.parse(freshLocalJsonStr);
        const mergeResult = SmartMergeEngine.merge(freshLocalData, remoteData);
        mergedPayload = mergeResult.merged;
        stats = mergeResult.stats;

        // Se houver dados mais novos ou complementares para aplicar localmente
        if (mergeResult.hasLocalChangesToApply) {
          this.notifyStatus('syncing', 'Atualizando armazenamento local...');
          await defaultRepository.importUserDataJson(JSON.stringify(mergedPayload));
          await this.notifyDataReload();
        } else if (freshLocalData.userProfile) {
          // Apenas atualiza o timestamp de sync preservando alterações locais recentes
          await defaultRepository.saveUserProfile({
            ...freshLocalData.userProfile,
            cloudSyncEnabled: true,
            lastSyncAt: new Date().toISOString(),
          });
        }

        // Se houver dados locais para subir para o Drive
        if (mergeResult.hasRemoteChangesToUpload || !remoteFile) {
          this.notifyStatus('syncing', 'Enviando alterações para o Google Drive...');
          await this.driveService.uploadBackup(mergedPayload, remoteFile.id);
        }
      }

      // 3. Sincroniza também os arquivos PDF (.pdf) entre o Google Drive do usuário e o armazenamento offline
      this.notifyStatus('syncing', 'Sincronizando PDFs offline com o Google Drive...');
      const pdfsSynced = await this.syncPdfBinariesWithDrive();
      const hydratedPacks = await this.hydrateMissingCuratedPacks();
      if (pdfsSynced > 0 || hydratedPacks > 0) {
        if (pdfsSynced > 0) {
          stats.pdfsSyncedCount = (stats.pdfsSyncedCount || 0) + pdfsSynced;
        }
        await this.notifyDataReload();
      }

      const nowIso = new Date().toISOString();
      this.lastStats = stats;
      await AsyncStorage.setItem(STORAGE_KEYS.LAST_SYNC_STATS, JSON.stringify(stats));

      this.notifyStatus('synced', 'Sincronização concluída com sucesso!');
      setTimeout(() => {
        if (this.currentStatus === 'synced') {
          this.notifyStatus('idle');
        }
      }, 4000);

      return {
        success: true,
        message: 'Dados sincronizados com sucesso!',
        stats,
        lastSyncAt: nowIso,
      };
    } catch (err: any) {
      console.error('Falha na sincronização com Google Drive:', err);
      const errMsg = err?.message || 'Erro durante a sincronização.';
      this.notifyStatus('error', errMsg);
      return {
        success: false,
        message: errMsg,
        error: errMsg,
      };
    } finally {
      this.isSyncInProgress = false;
      if (this.pendingResync) {
        this.pendingResync = false;
        this.scheduleAutoSync();
      }
    }
  }
}

export const cloudSyncManager = CloudSyncManager.getInstance();

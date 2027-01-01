import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  computeRoomPinHash,
  createEmptyCombatState,
  generateRoomCode,
  isAuthorizedMasterEvent,
  snapshotFromSheet,
  TableCombatState,
  TableHandout,
  TableInitiativeItem,
  TableParticipant,
  TableRole,
  TableRollEvent,
  TableSceneBroadcast,
  TableTensionTimerState,
  VirtualTableRoomConfig,
  VirtualTableRoomState,
} from '../../types/virtualTable';
import { CharacterSheet, HorrorSceneState, InvestigationBoardState } from '../../types/compendium';
import { validateAvatarDataUri } from '../../utils/agentAvatar';
import {
  IVirtualTableConnector,
  TableConnectionMode,
  TableConnectionStatus,
  TableEventHandlers,
} from './IVirtualTableConnector';
import { LocalSimTableConnector } from './LocalSimTableConnector';
import { DEFAULT_SUPABASE_CONFIG, SupabaseTableConnector } from './SupabaseTableConnector';

const STORAGE_KEYS = {
  CONFIG: '@ordem_paranormal:vtt_config_v1',
  LAST_ROOM: '@ordem_paranormal:vtt_last_room_v1',
  SAVED_ROOMS: '@ordem_paranormal:vtt_saved_rooms_v1',
};

function isAccessDenialError(message?: string): boolean {
  if (!message) return false;
  const norm = message.toLowerCase();
  return (
    norm.includes('pin') ||
    norm.includes('travada') ||
    norm.includes('removido') ||
    norm.includes('expulso')
  );
}

export class VirtualTableManager {
  private static instance: VirtualTableManager;
  private connector: IVirtualTableConnector | null = null;
  private currentRoomState: VirtualTableRoomState | null = null;
  private currentParticipant: TableParticipant | null = null;
  private connectionStatus: TableConnectionStatus = 'disconnected';
  private connectionMode: TableConnectionMode = 'disconnected';
  private fallbackNotice: string | undefined = undefined;
  private config: VirtualTableRoomConfig = {};
  private listeners: Set<(state: VirtualTableRoomState | null) => void> = new Set();
  private statusListeners: Set<(status: TableConnectionStatus, error?: string) => void> = new Set();
  private rollListeners: Set<(roll: TableRollEvent) => void> = new Set();
  private handoutListeners: Set<(handout: TableHandout) => void> = new Set();
  private lastSyncedAvatars: Map<string, string> = new Map();

  private constructor() {
    this.loadSavedConfig();
  }

  public static getInstance(): VirtualTableManager {
    if (!VirtualTableManager.instance) {
      VirtualTableManager.instance = new VirtualTableManager();
    }
    return VirtualTableManager.instance;
  }

  public async loadSavedConfig(): Promise<VirtualTableRoomConfig> {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEYS.CONFIG);
      if (raw) {
        this.config = JSON.parse(raw);
      }
    } catch (err) {
      console.warn('[VirtualTableManager] Falha ao carregar config:', err);
    }
    return this.config;
  }

  public async saveConfig(patch: Partial<VirtualTableRoomConfig>): Promise<void> {
    this.config = { ...this.config, ...patch };
    await AsyncStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(this.config));
  }

  public getConfig(): VirtualTableRoomConfig {
    return this.config;
  }

  public getStatus(): TableConnectionStatus {
    return this.connectionStatus;
  }

  public getConnectionMode(): TableConnectionMode {
    return this.connectionMode;
  }

  public getFallbackNotice(): string | undefined {
    return this.fallbackNotice;
  }

  public getRoomState(): VirtualTableRoomState | null {
    return this.currentRoomState;
  }

  public getCurrentParticipant(): TableParticipant | null {
    return this.currentParticipant;
  }

  public subscribeToRoomState(callback: (state: VirtualTableRoomState | null) => void): () => void {
    this.listeners.add(callback);
    callback(this.currentRoomState);
    return () => this.listeners.delete(callback);
  }

  public subscribeToStatus(callback: (status: TableConnectionStatus, error?: string) => void): () => void {
    this.statusListeners.add(callback);
    callback(this.connectionStatus);
    return () => this.statusListeners.delete(callback);
  }

  public subscribeToRolls(callback: (roll: TableRollEvent) => void): () => void {
    this.rollListeners.add(callback);
    return () => this.rollListeners.delete(callback);
  }

  public subscribeToHandouts(callback: (handout: TableHandout) => void): () => void {
    this.handoutListeners.add(callback);
    return () => this.handoutListeners.delete(callback);
  }

  /**
   * Cria uma nova Mesa Virtual como Mestre
   */
  public async createTable(options: {
    title: string;
    masterId: string;
    masterName: string;
    campaignId?: string;
    pin?: string;
    isLocked?: boolean;
    useLocalSim?: boolean;
  }): Promise<{ success: boolean; roomId: string; error?: string }> {
    const roomId = generateRoomCode();
    const cleanPin = (options.pin || '').trim();
    const pinHash = cleanPin ? await computeRoomPinHash(roomId, cleanPin) : undefined;

    const participant: TableParticipant = {
      userId: options.masterId,
      userName: options.masterName,
      role: 'master',
      isOnline: true,
      lastPing: Date.now(),
    };

    const initialData: Partial<VirtualTableRoomState> = {
      roomId,
      title: options.title || `Mesa ${roomId}`,
      masterId: options.masterId,
      masterName: options.masterName,
      campaignId: options.campaignId,
      combat: createEmptyCombatState(),
      recentRolls: [],
      handouts: [],
      isLocked: Boolean(options.isLocked),
      hasPin: Boolean(pinHash),
      pinHash,
      kickedUserIds: [],
    };

    const res = await this.establishConnection(roomId, participant, initialData, options.useLocalSim);
    if (res.connected) {
      await this.saveLastRoom(roomId);
      return { success: true, roomId };
    }
    return {
      success: false,
      roomId,
      error: res.error || 'Não foi possível conectar à sala criada.',
    };
  }

  /**
   * Entra em uma Mesa Virtual existente
   */
  public async joinTable(options: {
    roomId: string;
    userId: string;
    userName: string;
    role?: TableRole;
    characterSheet?: CharacterSheet;
    pin?: string;
    useLocalSim?: boolean;
  }): Promise<{ success: boolean; error?: string }> {
    const cleanRoomId = options.roomId.trim().toUpperCase();
    const cleanPin = (options.pin || '').trim();
    const joinPinHash = cleanPin ? await computeRoomPinHash(cleanRoomId, cleanPin) : undefined;

    const participant: TableParticipant = {
      userId: options.userId,
      userName: options.userName,
      role: options.role || 'player',
      isOnline: true,
      lastPing: Date.now(),
      joinPinHash,
      agent: options.characterSheet ? snapshotFromSheet(options.characterSheet) : undefined,
    };

    const res = await this.establishConnection(cleanRoomId, participant, {}, options.useLocalSim);
    if (res.connected) {
      await this.saveLastRoom(cleanRoomId);
      if (options.characterSheet?.avatarUri && validateAvatarDataUri(options.characterSheet.avatarUri).valid) {
        await this.syncAvatarIfChanged(options.characterSheet.id, options.characterSheet.avatarUri);
      }
      return { success: true };
    }
    return {
      success: false,
      error: res.error || 'Falha ao conectar à sala. Verifique o código informado.',
    };
  }

  /**
   * Desconecta da Mesa atual
   */
  public async leaveTable(): Promise<void> {
    if (this.connector) {
      await this.connector.disconnect();
      this.connector = null;
    }
    this.lastSyncedAvatars.clear();
    this.currentRoomState = null;
    this.currentParticipant = null;
    this.connectionMode = 'disconnected';
    this.fallbackNotice = undefined;
    this.updateStatus('disconnected');
    this.notifyState();
  }

  /**
   * Transmite uma rolagem para a mesa
   */
  public async broadcastRoll(roll: TableRollEvent): Promise<void> {
    if (!this.connector || this.connectionStatus !== 'connected') return;
    await this.connector.broadcastRoll(roll);
  }

  /**
   * Atualiza os dados do agente na mesa (PV, PE, Sanidade, Condições) ou troca de ficha/espectador (`null`).
   * Clona `currentParticipant` de forma imutável e sincroniza retrato somente quando houver alteração real.
   */
  public async updateAgent(sheet: CharacterSheet | null): Promise<void> {
    if (!this.connector || !this.currentParticipant) return;
    const nextRole: TableRole =
      this.currentParticipant.role === 'master'
        ? 'master'
        : sheet
        ? 'player'
        : 'spectator';
    const nextParticipant: TableParticipant = {
      ...this.currentParticipant,
      role: nextRole,
      agent: sheet ? snapshotFromSheet(sheet) : undefined,
      lastPing: Date.now(),
    };
    this.currentParticipant = nextParticipant;
    await this.connector.updateParticipant(nextParticipant);
    if (sheet) {
      await this.syncAvatarIfChanged(sheet.id, sheet.avatarUri);
    }
  }

  private async syncAvatarIfChanged(agentId: string, avatarUri?: string): Promise<void> {
    if (!this.connector?.broadcastAvatar) return;
    const validUri = avatarUri && validateAvatarDataUri(avatarUri).valid ? avatarUri : '';
    const prev = this.lastSyncedAvatars.get(agentId) || '';
    if (validUri === prev) return;
    this.lastSyncedAvatars.set(agentId, validUri);
    await this.connector.broadcastAvatar(agentId, validUri || null);
  }

  /**
   * Controle de Combate & Iniciativa
   */
  public async rollMyInitiative(initiativeRoll: number, name?: string): Promise<void> {
    if (!this.connector || !this.currentRoomState || !this.currentParticipant) return;

    const charName = name || this.currentParticipant.agent?.name || this.currentParticipant.userName;
    const isMaster = isAuthorizedMasterEvent(this.currentRoomState, this.currentParticipant.userId);

    const newEntry: TableInitiativeItem = {
      id: `init_${this.currentParticipant.userId}_${Date.now()}`,
      refId: this.currentParticipant.userId,
      type: isMaster ? 'monster' : 'agent',
      name: charName,
      initiative: initiativeRoll,
      pvCurrent: this.currentParticipant.agent?.pvCurrent,
      pvMax: this.currentParticipant.agent?.pvMax,
    };

    if (!isMaster) {
      await this.connector.submitInitiative(newEntry);
      return;
    }

    const combat = {
      ...this.currentRoomState.combat,
      entries: [...(this.currentRoomState.combat?.entries || [])],
    };

    const existingIndex = combat.entries.findIndex(
      (e) => e.refId === this.currentParticipant?.userId || e.name === charName
    );
    if (existingIndex >= 0) {
      combat.entries[existingIndex] = newEntry;
    } else {
      combat.entries.push(newEntry);
    }

    combat.entries.sort((a, b) => b.initiative - a.initiative);
    combat.isActive = true;

    await this.connector.updateCombat(combat);
  }

  public async advanceTurn(): Promise<void> {
    if (!this.connector || !this.currentRoomState || !this.currentParticipant) return;
    if (!isAuthorizedMasterEvent(this.currentRoomState, this.currentParticipant.userId)) return;

    const combat = {
      ...this.currentRoomState.combat,
      entries: [...(this.currentRoomState.combat?.entries || [])],
    };
    if (combat.entries.length === 0) return;

    const nextIndex = (combat.currentTurnIndex + 1) % combat.entries.length;
    const nextRound = nextIndex === 0 ? combat.round + 1 : combat.round;

    combat.currentTurnIndex = nextIndex;
    combat.round = nextRound;

    await this.connector.updateCombat(combat);
  }

  public async clearCombat(): Promise<void> {
    if (!this.connector || !this.currentRoomState || !this.currentParticipant) return;
    if (!isAuthorizedMasterEvent(this.currentRoomState, this.currentParticipant.userId)) return;
    const combat = createEmptyCombatState();
    await this.connector.updateCombat(combat);
  }

  public async addMonsterToInitiative(monster: {
    id: string;
    name: string;
    initiative: number;
    pvCurrent?: number;
    pvMax?: number;
    isHidden?: boolean;
  }): Promise<void> {
    if (!this.connector || !this.currentRoomState || !this.currentParticipant) return;
    if (!isAuthorizedMasterEvent(this.currentRoomState, this.currentParticipant.userId)) return;

    const combat = {
      ...this.currentRoomState.combat,
      entries: [...(this.currentRoomState.combat?.entries || [])],
    };

    const newEntry: TableInitiativeItem = {
      id: `init_mon_${monster.id}_${Date.now()}`,
      refId: monster.id,
      type: 'monster',
      name: monster.name,
      initiative: monster.initiative,
      pvCurrent: monster.pvCurrent,
      pvMax: monster.pvMax,
      isHidden: monster.isHidden,
    };

    combat.entries.push(newEntry);
    combat.entries.sort((a, b) => b.initiative - a.initiative);
    combat.isActive = true;

    await this.connector.updateCombat(combat);
  }

  public async updateCombatEntry(
    entryId: string,
    patch: Partial<Pick<TableInitiativeItem, 'pvCurrent' | 'pvMax' | 'initiative' | 'isHidden' | 'isDefeated' | 'notes'>>
  ): Promise<void> {
    if (!this.connector || !this.currentRoomState || !this.currentParticipant) return;
    if (!isAuthorizedMasterEvent(this.currentRoomState, this.currentParticipant.userId)) return;

    const entries = [...(this.currentRoomState.combat?.entries || [])];
    const idx = entries.findIndex((e) => e.id === entryId);
    if (idx < 0) return;

    const current = entries[idx];
    const nextPvCurrent =
      patch.pvCurrent !== undefined ? Math.max(0, Math.round(patch.pvCurrent)) : current.pvCurrent;
    const nextPvMax =
      patch.pvMax !== undefined ? Math.max(1, Math.round(patch.pvMax)) : current.pvMax;
    const nextIsDefeated =
      patch.isDefeated !== undefined
        ? patch.isDefeated
        : nextPvCurrent !== undefined
        ? nextPvCurrent <= 0
        : current.isDefeated;

    entries[idx] = {
      ...current,
      ...patch,
      pvCurrent: nextPvCurrent,
      pvMax: nextPvMax,
      isDefeated: nextIsDefeated,
    };

    if (patch.initiative !== undefined) {
      entries.sort((a, b) => b.initiative - a.initiative);
    }

    await this.connector.updateCombat({
      ...this.currentRoomState.combat,
      entries,
    });
  }

  public async removeCombatEntry(entryId: string): Promise<void> {
    if (!this.connector || !this.currentRoomState || !this.currentParticipant) return;
    if (!isAuthorizedMasterEvent(this.currentRoomState, this.currentParticipant.userId)) return;

    const oldEntries = this.currentRoomState.combat?.entries || [];
    const removedIdx = oldEntries.findIndex((e) => e.id === entryId);
    if (removedIdx < 0) return;

    const entries = oldEntries.filter((e) => e.id !== entryId);
    const prevTurn = this.currentRoomState.combat?.currentTurnIndex || 0;
    let nextTurn = prevTurn;
    if (entries.length === 0) {
      nextTurn = 0;
    } else if (removedIdx < prevTurn) {
      nextTurn = Math.max(0, prevTurn - 1);
    } else if (nextTurn >= entries.length) {
      nextTurn = 0;
    }

    await this.connector.updateCombat({
      ...this.currentRoomState.combat,
      isActive: entries.length > 0 ? this.currentRoomState.combat.isActive : false,
      currentTurnIndex: nextTurn,
      entries,
    });
  }

  public async toggleCombatEntryHidden(entryId: string): Promise<void> {
    if (!this.connector || !this.currentRoomState || !this.currentParticipant) return;
    if (!isAuthorizedMasterEvent(this.currentRoomState, this.currentParticipant.userId)) return;
    const target = (this.currentRoomState.combat?.entries || []).find((e) => e.id === entryId);
    if (!target) return;
    await this.updateCombatEntry(entryId, { isHidden: !target.isHidden });
  }

  public async broadcastScene(scene: TableSceneBroadcast | null): Promise<void> {
    if (!this.connector || !this.currentRoomState || !this.currentParticipant) return;
    if (!isAuthorizedMasterEvent(this.currentRoomState, this.currentParticipant.userId)) return;
    await this.connector.broadcastScene(scene);
  }

  public async clearActiveScene(): Promise<void> {
    await this.broadcastScene(null);
  }

  public async toggleSceneClueFound(clueId: string): Promise<void> {
    if (!this.connector || !this.currentRoomState || !this.currentParticipant) return;
    if (!isAuthorizedMasterEvent(this.currentRoomState, this.currentParticipant.userId)) return;
    const activeScene = this.currentRoomState.activeScene;
    if (!activeScene || !Array.isArray(activeScene.clues)) return;

    const nextClues = activeScene.clues.map((clue) =>
      clue.id === clueId ? { ...clue, isFound: !clue.isFound } : clue
    );
    await this.broadcastScene({
      ...activeScene,
      clues: nextClues,
    });
  }

  public async broadcastHandout(handout: TableHandout): Promise<void> {
    if (!this.connector || !this.currentRoomState || !this.currentParticipant) return;
    if (!isAuthorizedMasterEvent(this.currentRoomState, this.currentParticipant.userId)) return;
    await this.connector.broadcastHandout(handout);
  }

  public async broadcastHorrorScene(horrorScene: HorrorSceneState | null): Promise<void> {
    if (!this.connector || !this.currentRoomState || !this.currentParticipant) return;
    if (!isAuthorizedMasterEvent(this.currentRoomState, this.currentParticipant.userId)) return;
    await this.connector.broadcastHorrorScene?.(horrorScene);
  }

  public async broadcastInvestigationBoard(board: InvestigationBoardState | null): Promise<void> {
    if (!this.connector || !this.currentRoomState || !this.currentParticipant) return;
    if (!isAuthorizedMasterEvent(this.currentRoomState, this.currentParticipant.userId)) return;
    await this.connector.broadcastInvestigationBoard?.(board);
  }

  public async broadcastTensionTimer(timer: TableTensionTimerState | null): Promise<void> {
    if (!this.connector || !this.currentRoomState || !this.currentParticipant) return;
    if (!isAuthorizedMasterEvent(this.currentRoomState, this.currentParticipant.userId)) return;
    await this.connector.broadcastTensionTimer?.(timer);
  }

  public async setRoomLocked(locked: boolean): Promise<void> {
    if (!this.connector || !this.currentRoomState || !this.currentParticipant) return;
    if (!isAuthorizedMasterEvent(this.currentRoomState, this.currentParticipant.userId)) return;
    await this.connector.setRoomLocked(locked);
  }

  public async kickParticipant(targetUserId: string, reason?: string): Promise<void> {
    if (!this.connector || !this.currentRoomState || !this.currentParticipant) return;
    if (!isAuthorizedMasterEvent(this.currentRoomState, this.currentParticipant.userId)) return;
    await this.connector.kickParticipant(targetUserId, reason);
  }

  // --- Privados & Handlers ---

  private async establishConnection(
    roomId: string,
    participant: TableParticipant,
    initialData: Partial<VirtualTableRoomState>,
    forceLocalSim?: boolean
  ): Promise<{ connected: boolean; error?: string }> {
    this.connectionMode = 'disconnected';
    this.fallbackNotice = undefined;
    this.updateStatus('connecting');

    if (this.connector) {
      await this.connector.disconnect();
      this.connector = null;
    }

    const hasCustomSupabase = !!(this.config.supabaseUrl && this.config.supabaseAnonKey);
    const supabaseUrl = hasCustomSupabase ? this.config.supabaseUrl : DEFAULT_SUPABASE_CONFIG.url;
    const supabaseAnonKey = hasCustomSupabase ? this.config.supabaseAnonKey : DEFAULT_SUPABASE_CONFIG.anonKey;
    const hasSupabase = !!(supabaseUrl && supabaseAnonKey);

    if (!forceLocalSim && hasSupabase) {
      this.connector = new SupabaseTableConnector({
        url: supabaseUrl,
        anonKey: supabaseAnonKey,
      });
    } else {
      this.connector = new LocalSimTableConnector();
    }

    let lastStatusError: string | undefined;

    const handlers: TableEventHandlers = {
      onStatusChange: (status, err) => {
        if (err) lastStatusError = err;
        this.updateStatus(status, err);
      },
      onRoomStateChange: (state) => {
        this.currentRoomState = state;
        this.notifyState();
      },
      onRollReceived: (roll) => {
        this.rollListeners.forEach((l) => l(roll));
      },
      onHandoutReceived: (handout) => {
        this.handoutListeners.forEach((l) => l(handout));
      },
      onParticipantJoined: () => {},
      onParticipantLeft: () => {},
      onCombatUpdated: (combat) => {
        if (this.currentRoomState) {
          this.currentRoomState = {
            ...this.currentRoomState,
            combat,
          };
          this.notifyState();
        }
      },
      onSceneBroadcast: (scene) => {
        if (this.currentRoomState) {
          this.currentRoomState = {
            ...this.currentRoomState,
            activeScene: scene || undefined,
          };
          this.notifyState();
        }
      },
      onHorrorSceneUpdated: (horrorScene) => {
        if (this.currentRoomState) {
          this.currentRoomState = {
            ...this.currentRoomState,
            horrorScene,
          };
          this.notifyState();
        }
      },
      onInvestigationBoardUpdated: (investigationBoard) => {
        if (this.currentRoomState) {
          this.currentRoomState = {
            ...this.currentRoomState,
            investigationBoard,
          };
          this.notifyState();
        }
      },
      onTensionTimerUpdated: (tensionTimer) => {
        if (this.currentRoomState) {
          this.currentRoomState = {
            ...this.currentRoomState,
            tensionTimer,
          };
          this.notifyState();
        }
      },
      onRoomSecurityChanged: (security) => {
        if (this.currentRoomState) {
          this.currentRoomState = {
            ...this.currentRoomState,
            isLocked: security.isLocked,
            hasPin: security.hasPin,
          };
          this.notifyState();
        }
      },
      onKicked: (reason) => {
        lastStatusError = reason;
        this.currentRoomState = null;
        this.currentParticipant = null;
        this.connector = null;
        this.connectionMode = 'disconnected';
        this.fallbackNotice = undefined;
        this.updateStatus('error', reason);
        this.notifyState();
      },
    };

    this.currentParticipant = participant;
    const connected = await this.connector.connect(roomId, participant, initialData, handlers);
    if (!connected) {
      const connectorErr = this.connector.getLastError?.() || lastStatusError;
      if (isAccessDenialError(connectorErr)) {
        this.currentRoomState = null;
        this.currentParticipant = null;
        this.connectionMode = 'disconnected';
        this.fallbackNotice = undefined;
        this.updateStatus('error', connectorErr);
        this.notifyState();
        return { connected: false, error: connectorErr };
      }

      if (this.connector instanceof SupabaseTableConnector) {
        console.warn('[VirtualTableManager] Supabase falhou, iniciando fallback para LocalSim...');
        const prevConnector = this.connector;
        if (prevConnector) {
          try {
            await prevConnector.disconnect();
          } catch {}
        }
        this.connector = new LocalSimTableConnector();
        const simConnected = await this.connector.connect(roomId, participant, initialData, handlers);
        if (simConnected) {
          this.connectionMode = 'local_sim';
          this.fallbackNotice =
            'Servidor Realtime indisponível no momento — operando em Simulação Local (somente neste aparelho).';
          this.updateStatus('connected');
          return { connected: true };
        }
        const simErr = this.connector.getLastError?.() || lastStatusError;
        this.currentRoomState = null;
        this.currentParticipant = null;
        this.connectionMode = 'disconnected';
        this.fallbackNotice = undefined;
        this.updateStatus('error', simErr || 'Não foi possível estabelecer conexão.');
        return { connected: false, error: simErr || 'Não foi possível estabelecer conexão.' };
      }

      this.currentRoomState = null;
      this.currentParticipant = null;
      this.connectionMode = 'disconnected';
      this.fallbackNotice = undefined;
      this.updateStatus('error', connectorErr || 'Não foi possível estabelecer conexão.');
      return { connected: false, error: connectorErr || 'Não foi possível estabelecer conexão.' };
    }

    if (this.connector instanceof SupabaseTableConnector) {
      this.connectionMode = 'realtime';
      this.fallbackNotice = undefined;
    } else {
      this.connectionMode = 'local_sim';
      this.fallbackNotice =
        !forceLocalSim && !hasSupabase
          ? 'Servidor Realtime não configurado — operando em Simulação Local.'
          : undefined;
    }
    this.updateStatus('connected');
    return { connected: true };
  }

  private updateStatus(status: TableConnectionStatus, error?: string): void {
    this.connectionStatus = status;
    this.statusListeners.forEach((l) => l(status, error));
  }

  private notifyState(): void {
    this.listeners.forEach((l) => l(this.currentRoomState));
  }

  private async saveLastRoom(roomId: string): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.LAST_ROOM, roomId);
    } catch {}
  }

  public async getLastRoom(): Promise<string | null> {
    try {
      return await AsyncStorage.getItem(STORAGE_KEYS.LAST_ROOM);
    } catch {
      return null;
    }
  }
}

export const virtualTableManager = VirtualTableManager.getInstance();

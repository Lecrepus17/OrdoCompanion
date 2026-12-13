import { Platform } from 'react-native';
import { HorrorSceneState, InvestigationBoardState } from '../../types/compendium';
import {
  canAdoptMasterFromSync,
  createEmptyCombatState,
  isAuthorizedMasterEvent,
  sanitizeRoomStateForBroadcast,
  TableCombatState,
  TableHandout,
  TableInitiativeItem,
  TableParticipant,
  TableRollEvent,
  TableSceneBroadcast,
  TableTensionTimerState,
  VirtualTableRoomState,
} from '../../types/virtualTable';
import {
  IVirtualTableConnector,
  TableConnectionStatus,
  TableEventHandlers,
} from './IVirtualTableConnector';

/**
 * Conector de Simulação Local.
 * Permite testar múltiplos jogadores, o Mestre e rolagens simultâneas
 * no mesmo dispositivo, no navegador (via BroadcastChannel entre abas)
 * ou em modo Sandbox via barramento em memória sem depender de credenciais externas.
 */
export class LocalSimTableConnector implements IVirtualTableConnector {
  private static localRooms: Map<string, Set<LocalSimTableConnector>> = new Map();

  public static resetLocalRooms(): void {
    LocalSimTableConnector.localRooms.clear();
  }

  private status: TableConnectionStatus = 'disconnected';
  private lastError: string | undefined = undefined;
  private kickedDuringConnectReason: string | undefined = undefined;
  private roomId: string | null = null;
  private currentParticipant: TableParticipant | null = null;
  private handlers: TableEventHandlers = {};
  private roomState: VirtualTableRoomState | null = null;
  private broadcastChannel: any = null;

  public getStatus(): TableConnectionStatus {
    return this.status;
  }

  public getLastError(): string | undefined {
    return this.lastError;
  }

  public async connect(
    roomId: string,
    participant: TableParticipant,
    initialRoomData?: Partial<VirtualTableRoomState>,
    handlers?: TableEventHandlers
  ): Promise<boolean> {
    this.status = 'connecting';
    this.lastError = undefined;
    this.kickedDuringConnectReason = undefined;
    this.roomId = roomId;
    this.currentParticipant = participant;
    this.handlers = handlers || {};
    this.handlers.onStatusChange?.('connecting');

    const { joinPinHash: _discardPinHash, ...publicParticipant } = participant;

    // Verifica se já existe um Mestre na sala local antes de aceitar papel de Mestre
    const existingPeers = LocalSimTableConnector.localRooms.get(roomId);
    let existingMasterId = '';
    if (existingPeers) {
      for (const peer of existingPeers) {
        if (peer.roomState?.masterId) {
          existingMasterId = peer.roomState.masterId;
          break;
        }
      }
    }

    if (
      existingMasterId &&
      existingMasterId !== participant.userId &&
      publicParticipant.role === 'master'
    ) {
      publicParticipant.role = 'player';
    }

    // Inicializa estado padrão se ainda não existir
    this.roomState = {
      roomId,
      title: initialRoomData?.title || `Mesa ${roomId}`,
      masterId:
        initialRoomData?.masterId ||
        (!existingMasterId && publicParticipant.role === 'master'
          ? publicParticipant.userId
          : ''),
      masterName:
        initialRoomData?.masterName ||
        (participant.role === 'master' ? participant.userName : 'Mestre'),
      campaignId: initialRoomData?.campaignId,
      participants: {
        [participant.userId]: publicParticipant,
      },
      combat: initialRoomData?.combat || createEmptyCombatState(),
      activeScene: initialRoomData?.activeScene,
      horrorScene: initialRoomData?.horrorScene,
      investigationBoard: initialRoomData?.investigationBoard,
      tensionTimer: initialRoomData?.tensionTimer,
      participantAvatars: initialRoomData?.participantAvatars || {},
      recentRolls: initialRoomData?.recentRolls || [],
      handouts: initialRoomData?.handouts || [],
      isLocked: Boolean(initialRoomData?.isLocked),
      hasPin: Boolean(initialRoomData?.hasPin || initialRoomData?.pinHash),
      pinHash: initialRoomData?.pinHash,
      kickedUserIds: initialRoomData?.kickedUserIds || [],
      updatedAt: new Date().toISOString(),
    };

    // Registra no barramento local em memória para simulações multi-cliente (inclusive em Node/Android)
    if (!LocalSimTableConnector.localRooms.has(roomId)) {
      LocalSimTableConnector.localRooms.set(roomId, new Set());
    }
    LocalSimTableConnector.localRooms.get(roomId)!.add(this);

    // Suporte a BroadcastChannel para abas no navegador Web (com guarda dupla Hermes-safe)
    if (
      Platform.OS === 'web' &&
      typeof window !== 'undefined' &&
      typeof (window as any).BroadcastChannel !== 'undefined'
    ) {
      try {
        this.broadcastChannel = new (window as any).BroadcastChannel(`ordo_vtt_${roomId}`);
        this.broadcastChannel.onmessage = (event: any) => {
          this.handleChannelMessage(event.data);
        };
      } catch (err) {
        console.warn('[LocalSimTable] Erro ao criar BroadcastChannel:', err);
      }
    }

    // Notifica demais clientes sobre ingresso (inclui joinPinHash apenas na mensagem JOIN para validação do Mestre)
    this.emitToPeers({
      type: 'JOIN',
      participant,
    });

    if (this.kickedDuringConnectReason) {
      const reason = this.kickedDuringConnectReason;
      this.cleanupConnectionResources();
      this.status = 'error';
      this.lastError = reason;
      this.roomState = null;
      this.roomId = null;
      this.handlers.onStatusChange?.('error', reason);
      return false;
    }

    this.status = 'connected';
    this.handlers.onStatusChange?.('connected');
    if (this.roomState) {
      this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));
    }

    return true;
  }

  public async disconnect(): Promise<void> {
    if (this.roomId && this.currentParticipant) {
      this.emitToPeers({
        type: 'LEAVE',
        userId: this.currentParticipant.userId,
      });
    }
    this.cleanupConnectionResources();
    this.status = 'disconnected';
    this.handlers.onStatusChange?.('disconnected');
    this.roomState = null;
    this.roomId = null;
    this.currentParticipant = null;
  }

  public async broadcastRoll(roll: TableRollEvent): Promise<void> {
    if (!this.roomState) return;

    this.roomState = {
      ...this.roomState,
      recentRolls: [roll, ...this.roomState.recentRolls.slice(0, 49)],
      updatedAt: new Date().toISOString(),
    };

    this.handlers.onRollReceived?.(roll);
    this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));

    this.emitToPeers({
      type: 'ROLL',
      roll,
    });
  }

  public async updateParticipant(participant: TableParticipant): Promise<void> {
    if (!this.roomState) return;
    const { joinPinHash: _discard, ...safeParticipant } = participant;

    // Impede escalação indevida de papel para Mestre
    if (
      safeParticipant.role === 'master' &&
      this.roomState.masterId &&
      safeParticipant.userId !== this.roomState.masterId
    ) {
      safeParticipant.role = 'player';
    }

    if (this.currentParticipant?.userId === safeParticipant.userId) {
      this.currentParticipant = safeParticipant;
    }

    this.roomState = {
      ...this.roomState,
      participants: {
        ...this.roomState.participants,
        [safeParticipant.userId]: safeParticipant,
      },
      updatedAt: new Date().toISOString(),
    };

    this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));

    this.emitToPeers({
      type: 'UPDATE_PARTICIPANT',
      participant: safeParticipant,
      senderId: this.currentParticipant?.userId,
    });
  }

  public async updateCombat(combat: TableCombatState): Promise<void> {
    if (!this.roomState || !this.currentParticipant) return;
    if (!isAuthorizedMasterEvent(this.roomState, this.currentParticipant.userId)) return;

    this.roomState = {
      ...this.roomState,
      combat,
      updatedAt: new Date().toISOString(),
    };

    this.handlers.onCombatUpdated?.(combat);
    this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));

    this.emitToPeers({
      type: 'UPDATE_COMBAT',
      senderId: this.currentParticipant.userId,
      combat,
    });
  }

  public async submitInitiative(entry: TableInitiativeItem): Promise<void> {
    if (!this.roomState || !this.currentParticipant) return;
    if (isAuthorizedMasterEvent(this.roomState, this.currentParticipant.userId)) {
      const combat = { ...this.roomState.combat, entries: [...this.roomState.combat.entries] };
      const idx = combat.entries.findIndex(
        (e) => (entry.refId && e.refId === entry.refId) || e.name === entry.name
      );
      if (idx >= 0) combat.entries[idx] = entry;
      else combat.entries.push(entry);
      combat.entries.sort((a, b) => b.initiative - a.initiative);
      combat.isActive = true;
      await this.updateCombat(combat);
      return;
    }

    const safeEntry: TableInitiativeItem = {
      ...entry,
      refId: this.currentParticipant.userId,
      type: 'agent',
    };

    this.emitToPeers({
      type: 'SUBMIT_INITIATIVE',
      senderId: this.currentParticipant.userId,
      entry: safeEntry,
    });
  }

  public async broadcastScene(scene: TableSceneBroadcast | null): Promise<void> {
    if (!this.roomState || !this.currentParticipant) return;
    if (!isAuthorizedMasterEvent(this.roomState, this.currentParticipant.userId)) return;

    this.roomState = {
      ...this.roomState,
      activeScene: scene || undefined,
      updatedAt: new Date().toISOString(),
    };

    this.handlers.onSceneBroadcast?.(scene);
    this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));

    this.emitToPeers({
      type: 'BROADCAST_SCENE',
      senderId: this.currentParticipant.userId,
      scene,
    });
  }

  public async broadcastHandout(handout: TableHandout): Promise<void> {
    if (!this.roomState || !this.currentParticipant) return;
    if (!isAuthorizedMasterEvent(this.roomState, this.currentParticipant.userId)) return;

    const currentHandouts = this.roomState.handouts || [];
    const nextHandouts = [handout, ...currentHandouts.filter((h) => h.id !== handout.id)].slice(
      0,
      50
    );

    this.roomState = {
      ...this.roomState,
      handouts: nextHandouts,
      updatedAt: new Date().toISOString(),
    };

    this.handlers.onHandoutReceived?.(handout);
    this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));

    this.emitToPeers({
      type: 'BROADCAST_HANDOUT',
      senderId: this.currentParticipant.userId,
      handout,
    });
  }

  public async broadcastHorrorScene(horrorScene: HorrorSceneState | null): Promise<void> {
    if (!this.roomState || !this.currentParticipant) return;
    if (!isAuthorizedMasterEvent(this.roomState, this.currentParticipant.userId)) return;

    this.roomState = {
      ...this.roomState,
      horrorScene,
      updatedAt: new Date().toISOString(),
    };

    this.handlers.onHorrorSceneUpdated?.(horrorScene);
    this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));

    this.emitToPeers({
      type: 'BROADCAST_HORROR_SCENE',
      senderId: this.currentParticipant.userId,
      horrorScene,
    });
  }

  public async broadcastInvestigationBoard(board: InvestigationBoardState | null): Promise<void> {
    if (!this.roomState || !this.currentParticipant) return;
    if (!isAuthorizedMasterEvent(this.roomState, this.currentParticipant.userId)) return;

    this.roomState = {
      ...this.roomState,
      investigationBoard: board,
      updatedAt: new Date().toISOString(),
    };

    this.handlers.onInvestigationBoardUpdated?.(board);
    this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));

    this.emitToPeers({
      type: 'BROADCAST_INVESTIGATION_BOARD',
      senderId: this.currentParticipant.userId,
      board,
    });
  }

  public async broadcastTensionTimer(timer: TableTensionTimerState | null): Promise<void> {
    if (!this.roomState || !this.currentParticipant) return;
    if (!isAuthorizedMasterEvent(this.roomState, this.currentParticipant.userId)) return;

    this.roomState = {
      ...this.roomState,
      tensionTimer: timer,
      updatedAt: new Date().toISOString(),
    };

    this.handlers.onTensionTimerUpdated?.(timer);
    this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));

    this.emitToPeers({
      type: 'BROADCAST_TENSION_TIMER',
      senderId: this.currentParticipant.userId,
      timer,
    });
  }

  public async broadcastAvatar(key: string, avatarUri: string | null): Promise<void> {
    if (!this.roomState || !this.currentParticipant || !key) return;
    const nextAvatars = { ...(this.roomState.participantAvatars || {}) };
    if (avatarUri) {
      nextAvatars[key] = avatarUri;
    } else {
      delete nextAvatars[key];
    }

    this.roomState = {
      ...this.roomState,
      participantAvatars: nextAvatars,
      updatedAt: new Date().toISOString(),
    };
    this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));

    this.emitToPeers({
      type: 'SYNC_AVATAR',
      senderId: this.currentParticipant.userId,
      key,
      avatarUri,
    });
  }

  public async setRoomLocked(locked: boolean): Promise<void> {
    if (!this.roomState || !this.currentParticipant) return;
    if (!isAuthorizedMasterEvent(this.roomState, this.currentParticipant.userId)) return;

    this.roomState = {
      ...this.roomState,
      isLocked: locked,
      updatedAt: new Date().toISOString(),
    };

    const security = {
      isLocked: Boolean(this.roomState.isLocked),
      hasPin: Boolean(this.roomState.hasPin || this.roomState.pinHash),
    };
    this.handlers.onRoomSecurityChanged?.(security);
    this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));

    this.emitToPeers({
      type: 'ROOM_SETTINGS',
      senderId: this.currentParticipant.userId,
      ...security,
    });
  }

  public async kickParticipant(targetUserId: string, reason?: string): Promise<void> {
    if (!this.roomState || !this.currentParticipant) return;
    if (!isAuthorizedMasterEvent(this.roomState, this.currentParticipant.userId)) return;
    if (!targetUserId || targetUserId === this.roomState.masterId) return;

    const kickedSet = new Set(this.roomState.kickedUserIds || []);
    kickedSet.add(targetUserId);

    const nextParticipants = { ...this.roomState.participants };
    delete nextParticipants[targetUserId];

    const kickReason = reason || 'Você foi removido desta mesa pelo Mestre.';

    this.roomState = {
      ...this.roomState,
      participants: nextParticipants,
      kickedUserIds: Array.from(kickedSet),
      updatedAt: new Date().toISOString(),
    };

    this.handlers.onParticipantLeft?.(targetUserId);
    this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));

    this.emitToPeers({
      type: 'KICK_PARTICIPANT',
      senderId: this.currentParticipant.userId,
      masterId: this.roomState.masterId,
      targetUserId,
      reason: kickReason,
    });
  }

  public async syncFullRoomState(state: VirtualTableRoomState): Promise<void> {
    if (!this.currentParticipant) return;
    if (!isAuthorizedMasterEvent(state, this.currentParticipant.userId)) return;

    const existingPinHash = this.roomState?.pinHash;
    this.roomState = {
      ...state,
      pinHash: state.pinHash || existingPinHash,
    };

    const sanitized = sanitizeRoomStateForBroadcast(this.roomState);
    this.handlers.onRoomStateChange?.(sanitized);

    this.emitToPeers({
      type: 'SYNC_FULL',
      senderId: this.currentParticipant.userId,
      state: sanitized,
    });
  }

  private cleanupConnectionResources(): void {
    if (this.roomId) {
      const peers = LocalSimTableConnector.localRooms.get(this.roomId);
      if (peers) {
        peers.delete(this);
        if (peers.size === 0) {
          LocalSimTableConnector.localRooms.delete(this.roomId);
        }
      }
    }
    if (this.broadcastChannel) {
      try {
        this.broadcastChannel.close();
      } catch {}
      this.broadcastChannel = null;
    }
  }

  private emitToPeers(message: any): void {
    if (this.roomId) {
      const peers = LocalSimTableConnector.localRooms.get(this.roomId);
      if (peers) {
        for (const peer of Array.from(peers)) {
          if (peer !== this) {
            peer.handleChannelMessage(message);
          }
        }
      }
    }
    if (this.broadcastChannel) {
      try {
        this.broadcastChannel.postMessage(message);
      } catch {}
    }
  }

  private handleChannelMessage(data: any): void {
    if (!data || !this.roomState) return;

    switch (data.type) {
      case 'JOIN': {
        const p: TableParticipant = data.participant;
        if (!p || p.userId === this.currentParticipant?.userId) return;

        // O Mestre é autoridade de admissão (expulsos, trava da sala e PIN)
        if (isAuthorizedMasterEvent(this.roomState, this.currentParticipant?.userId)) {
          if (this.roomState.kickedUserIds?.includes(p.userId)) {
            this.emitToPeers({
              type: 'KICK_PARTICIPANT',
              senderId: this.currentParticipant?.userId,
              masterId: this.roomState.masterId,
              targetUserId: p.userId,
              reason: 'Você foi removido desta mesa pelo Mestre.',
            });
            return;
          }

          if (this.roomState.isLocked) {
            this.emitToPeers({
              type: 'KICK_PARTICIPANT',
              senderId: this.currentParticipant?.userId,
              masterId: this.roomState.masterId,
              targetUserId: p.userId,
              reason: 'Sala travada pelo Mestre. Novos ingressos estão bloqueados.',
            });
            return;
          }

          if (
            (this.roomState.hasPin || this.roomState.pinHash) &&
            p.joinPinHash !== this.roomState.pinHash
          ) {
            this.emitToPeers({
              type: 'KICK_PARTICIPANT',
              senderId: this.currentParticipant?.userId,
              masterId: this.roomState.masterId,
              targetUserId: p.userId,
              reason: 'PIN de acesso incorreto ou não informado.',
            });
            return;
          }

          const { joinPinHash: _discardPin, ...cleanParticipant } = p;
          if (
            cleanParticipant.role === 'master' &&
            cleanParticipant.userId !== this.roomState.masterId
          ) {
            cleanParticipant.role = 'player';
          }

          this.roomState.participants[cleanParticipant.userId] = {
            ...cleanParticipant,
            isOnline: true,
          };
          this.handlers.onParticipantJoined?.(cleanParticipant);
          this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));

          this.emitToPeers({
            type: 'SYNC_FULL',
            senderId: this.currentParticipant?.userId,
            state: sanitizeRoomStateForBroadcast(this.roomState),
          });
        } else {
          // Outro participante comum apenas registra se não estiver expulso/travado
          const { joinPinHash: _discardPin, ...cleanParticipant } = p;
          if (cleanParticipant.role === 'master' && cleanParticipant.userId !== this.roomState.masterId) {
            cleanParticipant.role = 'player';
          }
          this.roomState.participants[cleanParticipant.userId] = cleanParticipant;
          this.handlers.onParticipantJoined?.(cleanParticipant);
          this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));
        }
        break;
      }
      case 'LEAVE': {
        const uid: string = data.userId;
        if (uid && this.roomState.participants[uid]) {
          delete this.roomState.participants[uid];
          this.handlers.onParticipantLeft?.(uid);
          this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));
        }
        break;
      }
      case 'ROLL': {
        const roll: TableRollEvent = data.roll;
        if (roll) {
          this.roomState.recentRolls = [roll, ...this.roomState.recentRolls.slice(0, 49)];
          this.handlers.onRollReceived?.(roll);
          this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));
        }
        break;
      }
      case 'UPDATE_PARTICIPANT': {
        const p: TableParticipant = data.participant;
        if (p) {
          if (this.roomState.kickedUserIds?.includes(p.userId)) return;
          const { joinPinHash: _discard, ...clean } = p;
          if (clean.role === 'master' && clean.userId !== this.roomState.masterId) {
            clean.role = 'player';
          }
          this.roomState.participants[clean.userId] = clean;
          this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));
        }
        break;
      }
      case 'SUBMIT_INITIATIVE': {
        if (!isAuthorizedMasterEvent(this.roomState, this.currentParticipant?.userId)) return;
        const senderId: string | undefined = data.senderId;
        const entry: TableInitiativeItem | undefined = data.entry;
        if (!senderId || !entry) return;
        if (this.roomState.kickedUserIds?.includes(senderId)) return;
        if (entry.refId !== senderId || entry.type !== 'agent') return;

        const combat: TableCombatState = {
          ...this.roomState.combat,
          entries: [...(this.roomState.combat?.entries || [])],
        };
        const existingIndex = combat.entries.findIndex(
          (e) => e.refId === senderId || e.name === entry.name
        );
        if (existingIndex >= 0) {
          combat.entries[existingIndex] = entry;
        } else {
          combat.entries.push(entry);
        }
        combat.entries.sort((a, b) => b.initiative - a.initiative);
        combat.isActive = true;
        void this.updateCombat(combat);
        break;
      }
      case 'UPDATE_COMBAT': {
        if (!isAuthorizedMasterEvent(this.roomState, data.senderId)) return;
        const c: TableCombatState = data.combat;
        if (c) {
          this.roomState.combat = c;
          this.handlers.onCombatUpdated?.(c);
          this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));
        }
        break;
      }
      case 'BROADCAST_SCENE': {
        if (!isAuthorizedMasterEvent(this.roomState, data.senderId)) return;
        const s = data.scene as TableSceneBroadcast | null | undefined;
        if (s !== undefined) {
          this.roomState.activeScene = s || undefined;
          this.handlers.onSceneBroadcast?.(s);
          this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));
        }
        break;
      }
      case 'BROADCAST_HANDOUT': {
        if (!isAuthorizedMasterEvent(this.roomState, data.senderId)) return;
        const h: TableHandout = data.handout;
        if (h) {
          const existing = this.roomState.handouts || [];
          this.roomState.handouts = [h, ...existing.filter((x) => x.id !== h.id)].slice(0, 50);
          this.handlers.onHandoutReceived?.(h);
          this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));
        }
        break;
      }
      case 'BROADCAST_HORROR_SCENE': {
        if (!isAuthorizedMasterEvent(this.roomState, data.senderId)) return;
        const hs: HorrorSceneState | null = data.horrorScene ?? null;
        this.roomState.horrorScene = hs;
        this.handlers.onHorrorSceneUpdated?.(hs);
        this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));
        break;
      }
      case 'BROADCAST_INVESTIGATION_BOARD': {
        if (!isAuthorizedMasterEvent(this.roomState, data.senderId)) return;
        const board: InvestigationBoardState | null = data.board ?? null;
        this.roomState.investigationBoard = board;
        this.handlers.onInvestigationBoardUpdated?.(board);
        this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));
        break;
      }
      case 'BROADCAST_TENSION_TIMER': {
        if (!isAuthorizedMasterEvent(this.roomState, data.senderId)) return;
        const timer: TableTensionTimerState | null = data.timer ?? null;
        this.roomState.tensionTimer = timer;
        this.handlers.onTensionTimerUpdated?.(timer);
        this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));
        break;
      }
      case 'SYNC_AVATAR': {
        const key: string | undefined = data.key;
        const avatarUri: string | null = data.avatarUri ?? null;
        if (!key || this.roomState.kickedUserIds?.includes(data.senderId)) return;
        const nextAvatars = { ...(this.roomState.participantAvatars || {}) };
        if (avatarUri) nextAvatars[key] = avatarUri;
        else delete nextAvatars[key];
        this.roomState.participantAvatars = nextAvatars;
        this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));
        break;
      }
      case 'ROOM_SETTINGS': {
        if (!isAuthorizedMasterEvent(this.roomState, data.senderId)) return;
        this.roomState.isLocked = Boolean(data.isLocked);
        if (typeof data.hasPin === 'boolean') {
          this.roomState.hasPin = data.hasPin;
        }
        this.handlers.onRoomSecurityChanged?.({
          isLocked: Boolean(this.roomState.isLocked),
          hasPin: Boolean(this.roomState.hasPin),
        });
        this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));
        break;
      }
      case 'KICK_PARTICIPANT': {
        const isValidAuthority =
          isAuthorizedMasterEvent(this.roomState, data.senderId) ||
          (!this.roomState.masterId && data.senderId && data.senderId === data.masterId);
        if (!isValidAuthority) return;

        const targetId: string | undefined = data.targetUserId;
        const reason: string = data.reason || 'Você foi removido desta mesa pelo Mestre.';
        if (!targetId) return;

        if (targetId === this.currentParticipant?.userId) {
          if (this.status === 'connecting') {
            this.kickedDuringConnectReason = reason;
            return;
          }
          this.lastError = reason;
          this.handlers.onKicked?.(reason);
          this.cleanupConnectionResources();
          this.status = 'error';
          this.roomState = null;
          this.roomId = null;
          this.handlers.onStatusChange?.('error', reason);
          return;
        }

        const kickedSet = new Set(this.roomState.kickedUserIds || []);
        kickedSet.add(targetId);
        this.roomState.kickedUserIds = Array.from(kickedSet);
        if (this.roomState.participants[targetId]) {
          delete this.roomState.participants[targetId];
          this.handlers.onParticipantLeft?.(targetId);
        }
        this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));
        break;
      }
      case 'SYNC_FULL': {
        const s: VirtualTableRoomState = data.state;
        if (s && canAdoptMasterFromSync(this.roomState, data.senderId, s)) {
          if (
            this.currentParticipant &&
            s.kickedUserIds?.includes(this.currentParticipant.userId)
          ) {
            const reason = 'Você foi removido desta mesa pelo Mestre.';
            if (this.status === 'connecting') {
              this.kickedDuringConnectReason = reason;
              return;
            }
            this.lastError = reason;
            this.handlers.onKicked?.(reason);
            this.cleanupConnectionResources();
            this.status = 'error';
            this.roomState = null;
            this.roomId = null;
            this.handlers.onStatusChange?.('error', reason);
            return;
          }
          this.roomState = sanitizeRoomStateForBroadcast(s);
          this.handlers.onRoomStateChange?.(this.roomState);
        }
        break;
      }
    }
  }
}

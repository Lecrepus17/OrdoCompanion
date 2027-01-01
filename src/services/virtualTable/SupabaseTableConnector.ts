import { createClient, RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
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

// Chaves padrão para testes (ou preenchidas pelo usuário nas configurações da mesa)
// Padrão oficial embutido no build via EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY (eas.json / .env).
// Usa apenas o Realtime (broadcast + presence), sem tabelas. Nunca usar a service_role aqui.
export const DEFAULT_SUPABASE_CONFIG = {
  url: (process.env.EXPO_PUBLIC_SUPABASE_URL || '').trim().replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, ''),
  anonKey: (process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '').trim(),
};

export class SupabaseTableConnector implements IVirtualTableConnector {
  private status: TableConnectionStatus = 'disconnected';
  private lastError: string | undefined = undefined;
  private supabase: SupabaseClient | null = null;
  private channel: RealtimeChannel | null = null;
  private roomId: string | null = null;
  private currentParticipant: TableParticipant | null = null;
  private handlers: TableEventHandlers = {};
  private roomState: VirtualTableRoomState | null = null;
  private isDisconnecting = false;
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly maxReconnectAttempts = 5;

  constructor(private customConfig?: { url?: string; anonKey?: string }) {}

  public getStatus(): TableConnectionStatus {
    return this.status;
  }

  public getLastError(): string | undefined {
    return this.lastError;
  }

  public getRoomStateSnapshot(): VirtualTableRoomState | null {
    return this.roomState ? sanitizeRoomStateForBroadcast(this.roomState) : null;
  }

  public async connect(
    roomId: string,
    participant: TableParticipant,
    initialRoomData?: Partial<VirtualTableRoomState>,
    handlers?: TableEventHandlers
  ): Promise<boolean> {
    const supabaseUrl = this.customConfig?.url || DEFAULT_SUPABASE_CONFIG.url;
    const supabaseKey = this.customConfig?.anonKey || DEFAULT_SUPABASE_CONFIG.anonKey;

    this.isDisconnecting = false;
    this.reconnectAttempts = 0;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.status = 'connecting';
    this.lastError = undefined;
    this.roomId = roomId;
    this.currentParticipant = participant;
    this.handlers = handlers || {};
    this.handlers.onStatusChange?.('connecting');

    const { joinPinHash: _discardPin, ...publicParticipant } = participant;

    // Inicializa estado padrão da sala
    this.roomState = {
      roomId,
      title: initialRoomData?.title || `Mesa ${roomId}`,
      masterId: initialRoomData?.masterId || (participant.role === 'master' ? participant.userId : ''),
      masterName: initialRoomData?.masterName || (participant.role === 'master' ? participant.userName : 'Mestre'),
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

    // Caso não tenha URL/Chave configurada, reporta aviso e retorna falso para fallback
    if (!supabaseUrl || !supabaseKey) {
      console.warn('[SupabaseTableConnector] Credenciais do Supabase não fornecidas.');
      this.status = 'error';
      this.lastError = 'Credenciais do Supabase não configuradas.';
      this.handlers.onStatusChange?.('error', this.lastError);
      return false;
    }

    try {
      this.supabase = createClient(supabaseUrl, supabaseKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
        realtime: {
          params: {
            eventsPerSecond: 10,
          },
        },
      });

      const channelName = `ordo_table_${roomId.toLowerCase().replace(/[^a-z0-9_-]/g, '')}`;

      this.channel = this.supabase.channel(channelName, {
        config: {
          broadcast: { self: false },
          presence: { key: participant.userId },
        },
      });

      // 1. Escuta presença de jogadores online
      this.channel
        .on('presence', { event: 'sync' }, () => {
          if (!this.channel || !this.roomState) return;
          const presenceState = this.channel.presenceState<{ participant?: TableParticipant }>();
          this.processPresenceSync(presenceState);
        })
        .on('presence', { event: 'join' }, ({ newPresences }) => {
          if (!this.roomState) return;
          const list = Array.isArray(newPresences) ? newPresences : [];
          for (const item of list) {
            const joined = item?.participant as TableParticipant | undefined;
            if (!joined || !joined.userId) continue;

            if (isAuthorizedMasterEvent(this.roomState, this.currentParticipant?.userId)) {
              if (this.roomState.kickedUserIds?.includes(joined.userId)) {
                void this.sendKickBroadcast(joined.userId, 'Você foi removido desta mesa pelo Mestre.');
                continue;
              }
              if (this.roomState.isLocked && !this.roomState.participants[joined.userId]) {
                void this.sendKickBroadcast(
                  joined.userId,
                  'Sala travada pelo Mestre. Novos ingressos estão bloqueados.'
                );
                continue;
              }
              if (
                (this.roomState.hasPin || this.roomState.pinHash) &&
                joined.joinPinHash !== this.roomState.pinHash
              ) {
                void this.sendKickBroadcast(
                  joined.userId,
                  'PIN de acesso incorreto ou não informado.'
                );
                continue;
              }
            }

            const { joinPinHash: _d, ...cleanJoined } = joined;
            if (cleanJoined.role === 'master' && this.roomState.masterId && cleanJoined.userId !== this.roomState.masterId) {
              cleanJoined.role = 'player';
            }

            this.roomState.participants[cleanJoined.userId] = { ...cleanJoined, isOnline: true };
            this.handlers.onParticipantJoined?.(cleanJoined);
            this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));

            // Se eu sou o Mestre, envio o estado completo sanitizado para o jogador recém-chegado
            if (isAuthorizedMasterEvent(this.roomState, this.currentParticipant?.userId)) {
              void this.syncFullRoomState(this.roomState);
            }
          }
        })
        .on('presence', { event: 'leave' }, ({ key, leftPresences }) => {
          if (!this.roomState) return;
          const activePresenceState = this.channel?.presenceState?.<{ participant?: TableParticipant }>();
          this.processPresenceLeave(
            key,
            leftPresences as Array<{ participant?: TableParticipant }>,
            activePresenceState
          );
        });

      // 2. Escuta eventos de Broadcast em tempo real
      this.channel
        .on('broadcast', { event: 'ROLL' }, ({ payload }) => {
          this.processBroadcastEvent('ROLL', payload);
        })
        .on('broadcast', { event: 'UPDATE_PARTICIPANT' }, ({ payload }) => {
          this.processBroadcastEvent('UPDATE_PARTICIPANT', payload);
        })
        .on('broadcast', { event: 'SUBMIT_INITIATIVE' }, ({ payload }) => {
          this.processBroadcastEvent('SUBMIT_INITIATIVE', payload);
        })
        .on('broadcast', { event: 'UPDATE_COMBAT' }, ({ payload }) => {
          this.processBroadcastEvent('UPDATE_COMBAT', payload);
        })
        .on('broadcast', { event: 'BROADCAST_SCENE' }, ({ payload }) => {
          this.processBroadcastEvent('BROADCAST_SCENE', payload);
        })
        .on('broadcast', { event: 'BROADCAST_HANDOUT' }, ({ payload }) => {
          this.processBroadcastEvent('BROADCAST_HANDOUT', payload);
        })
        .on('broadcast', { event: 'BROADCAST_HORROR_SCENE' }, ({ payload }) => {
          this.processBroadcastEvent('BROADCAST_HORROR_SCENE', payload);
        })
        .on('broadcast', { event: 'BROADCAST_INVESTIGATION_BOARD' }, ({ payload }) => {
          this.processBroadcastEvent('BROADCAST_INVESTIGATION_BOARD', payload);
        })
        .on('broadcast', { event: 'BROADCAST_TENSION_TIMER' }, ({ payload }) => {
          this.processBroadcastEvent('BROADCAST_TENSION_TIMER', payload);
        })
        .on('broadcast', { event: 'SYNC_AVATAR' }, ({ payload }) => {
          this.processBroadcastEvent('SYNC_AVATAR', payload);
        })
        .on('broadcast', { event: 'ROOM_SETTINGS' }, ({ payload }) => {
          this.processBroadcastEvent('ROOM_SETTINGS', payload);
        })
        .on('broadcast', { event: 'KICK_PARTICIPANT' }, ({ payload }) => {
          this.processBroadcastEvent('KICK_PARTICIPANT', payload);
        })
        .on('broadcast', { event: 'SYNC_FULL' }, ({ payload }) => {
          this.processBroadcastEvent('SYNC_FULL', payload);
        })
        .on('broadcast', { event: 'REQUEST_SYNC' }, ({ payload }) => {
          this.processBroadcastEvent('REQUEST_SYNC', payload);
        });

      // 3. Inscreve no canal
      return new Promise<boolean>((resolve) => {
        if (!this.channel) {
          resolve(false);
          return;
        }

        this.channel.subscribe(async (status, err) => {
          if (status === 'SUBSCRIBED') {
            this.status = 'connected';
            this.reconnectAttempts = 0;
            this.handlers.onStatusChange?.('connected');

            // Rastreia nossa presença (inclui joinPinHash somente no join inicial)
            await this.channel?.track({
              participant: this.currentParticipant,
              onlineAt: new Date().toISOString(),
            });

            if (this.roomState) {
              this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));
            }
            if (
              this.currentParticipant &&
              !isAuthorizedMasterEvent(this.roomState, this.currentParticipant.userId)
            ) {
              void this.requestRoomSync();
            }
            resolve(true);
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
            this.status = status === 'CLOSED' ? 'disconnected' : 'error';
            this.lastError =
              err?.message ||
              (status === 'CLOSED'
                ? 'Canal Supabase encerrado.'
                : 'Falha ao conectar canal Supabase');
            this.handlers.onStatusChange?.(this.status, this.lastError);
            if (!this.isDisconnecting && (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT')) {
              this.scheduleReconnect();
            }
            resolve(false);
          }
        });
      });
    } catch (err: any) {
      this.status = 'error';
      this.lastError = err?.message || 'Erro ao inicializar Supabase';
      this.handlers.onStatusChange?.('error', this.lastError);
      return false;
    }
  }

  /**
   * Processa o snapshot de Presence do Supabase iterando todas as entradas por chave
   * e marcando como offline (`isOnline: false`) participantes que saíram da presença.
   */
  public processPresenceSync(
    presenceState: Record<string, Array<{ participant?: TableParticipant }>>
  ): void {
    if (!this.roomState) return;
    const updatedParticipants: Record<string, TableParticipant> = {
      ...this.roomState.participants,
    };
    const onlineUserIds = new Set<string>();

    Object.keys(presenceState || {}).forEach((key) => {
      const list = presenceState[key];
      if (!Array.isArray(list)) return;
      for (const item of list) {
        const rawP = item?.participant;
        if (!rawP || !rawP.userId) continue;
        if (this.roomState?.kickedUserIds?.includes(rawP.userId)) continue;
        if (this.roomState?.isLocked && !updatedParticipants[rawP.userId]) continue;
        if (
          (this.roomState?.hasPin || this.roomState?.pinHash) &&
          !updatedParticipants[rawP.userId] &&
          isAuthorizedMasterEvent(this.roomState, this.currentParticipant?.userId) &&
          rawP.joinPinHash !== this.roomState?.pinHash
        ) {
          continue;
        }
        const { joinPinHash: _d, ...p } = rawP;
        if (p.role === 'master' && this.roomState?.masterId && p.userId !== this.roomState.masterId) {
          p.role = 'player';
        }
        updatedParticipants[p.userId] = { ...p, isOnline: true };
        onlineUserIds.add(p.userId);
      }
    });

    // Marca participantes ausentes do snapshot como offline (preservando o próprio usuário local conectado)
    Object.keys(updatedParticipants).forEach((uid) => {
      if (!onlineUserIds.has(uid) && uid !== this.currentParticipant?.userId) {
        updatedParticipants[uid] = { ...updatedParticipants[uid], isOnline: false };
      }
    });

    this.roomState.participants = updatedParticipants;
    this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));
  }

  /**
   * Processa saída de presença iterando todas as entradas em `leftPresences`
   * e confirmando que o usuário não possui outra aba/dispositivo ativo antes de marcá-lo offline.
   */
  public processPresenceLeave(
    key: string,
    leftPresences?: Array<{ participant?: TableParticipant }>,
    activePresenceState?: Record<string, Array<{ participant?: TableParticipant }>>
  ): void {
    if (!this.roomState) return;
    const leftUserIds = new Set<string>();
    if (Array.isArray(leftPresences) && leftPresences.length > 0) {
      for (const item of leftPresences) {
        if (item?.participant?.userId) {
          leftUserIds.add(item.participant.userId);
        }
      }
    }
    if (leftUserIds.size === 0 && key) {
      leftUserIds.add(key);
    }

    const stillOnlineIds = new Set<string>();
    if (activePresenceState) {
      Object.keys(activePresenceState).forEach((k) => {
        const list = activePresenceState[k];
        if (!Array.isArray(list)) return;
        for (const item of list) {
          if (item?.participant?.userId) {
            stillOnlineIds.add(item.participant.userId);
          }
        }
      });
    }

    let changed = false;
    for (const uid of leftUserIds) {
      if (!stillOnlineIds.has(uid) && this.roomState.participants[uid]) {
        this.roomState.participants[uid] = {
          ...this.roomState.participants[uid],
          isOnline: false,
        };
        this.handlers.onParticipantLeft?.(uid);
        changed = true;
      }
    }

    if (changed) {
      this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));
    }
  }

  /**
   * Processa e valida eventos de broadcast recebidos (incluindo autorização estrita por masterId).
   * Exposto também para auditoria em testes unitários.
   */
  public processBroadcastEvent(event: string, payload: any): boolean {
    if (!this.roomState || !payload) return false;

    switch (event) {
      case 'ROLL': {
        const roll = payload as TableRollEvent;
        if (!roll || !roll.id) return false;
        if (roll.senderId && this.roomState.kickedUserIds?.includes(roll.senderId)) return false;
        this.roomState.recentRolls = [roll, ...this.roomState.recentRolls.slice(0, 49)];
        this.handlers.onRollReceived?.(roll);
        this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));
        return true;
      }
      case 'UPDATE_PARTICIPANT': {
        const raw = (payload.participant || payload) as TableParticipant;
        if (!raw || !raw.userId) return false;
        if (this.roomState.kickedUserIds?.includes(raw.userId)) return false;
        const { joinPinHash: _d, ...p } = raw;
        if (p.role === 'master' && this.roomState.masterId && p.userId !== this.roomState.masterId) {
          p.role = 'player';
        }
        this.roomState.participants[p.userId] = p;
        this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));
        return true;
      }
      case 'SUBMIT_INITIATIVE': {
        if (!isAuthorizedMasterEvent(this.roomState, this.currentParticipant?.userId)) {
          return false;
        }
        const senderId: string | undefined = payload.senderId;
        const entry: TableInitiativeItem | undefined = payload.entry;
        if (!senderId || !entry) return false;
        if (this.roomState.kickedUserIds?.includes(senderId)) return false;
        if (entry.refId !== senderId || entry.type !== 'agent') return false;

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
        return true;
      }
      case 'UPDATE_COMBAT': {
        const senderId: string | undefined = payload.senderId;
        const combat = (payload.combat || (senderId ? undefined : payload)) as TableCombatState | undefined;
        if (!isAuthorizedMasterEvent(this.roomState, senderId)) return false;
        if (!combat) return false;
        this.roomState.combat = combat;
        this.handlers.onCombatUpdated?.(combat);
        this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));
        return true;
      }
      case 'BROADCAST_SCENE': {
        const senderId: string | undefined = payload.senderId;
        const scene =
          payload.scene !== undefined
            ? (payload.scene as TableSceneBroadcast | null)
            : senderId
            ? undefined
            : (payload as TableSceneBroadcast);
        if (!isAuthorizedMasterEvent(this.roomState, senderId)) return false;
        if (scene === undefined) return false;
        this.roomState.activeScene = scene || undefined;
        this.handlers.onSceneBroadcast?.(scene);
        this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));
        return true;
      }
      case 'BROADCAST_HANDOUT': {
        const senderId: string | undefined = payload.senderId;
        const handout = (payload.handout || (senderId ? undefined : payload)) as TableHandout | undefined;
        if (!isAuthorizedMasterEvent(this.roomState, senderId)) return false;
        if (!handout) return false;
        const current = this.roomState.handouts || [];
        this.roomState.handouts = [handout, ...current.filter((h) => h.id !== handout.id)].slice(0, 50);
        this.handlers.onHandoutReceived?.(handout);
        this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));
        return true;
      }
      case 'BROADCAST_HORROR_SCENE': {
        const senderId: string | undefined = payload.senderId;
        if (!isAuthorizedMasterEvent(this.roomState, senderId)) return false;
        const horrorScene = (payload.horrorScene ?? null) as HorrorSceneState | null;
        this.roomState.horrorScene = horrorScene;
        this.handlers.onHorrorSceneUpdated?.(horrorScene);
        this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));
        return true;
      }
      case 'BROADCAST_INVESTIGATION_BOARD': {
        const senderId: string | undefined = payload.senderId;
        if (!isAuthorizedMasterEvent(this.roomState, senderId)) return false;
        const board = (payload.board ?? null) as InvestigationBoardState | null;
        this.roomState.investigationBoard = board;
        this.handlers.onInvestigationBoardUpdated?.(board);
        this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));
        return true;
      }
      case 'BROADCAST_TENSION_TIMER': {
        const senderId: string | undefined = payload.senderId;
        if (!isAuthorizedMasterEvent(this.roomState, senderId)) return false;
        const timer = (payload.timer ?? null) as TableTensionTimerState | null;
        this.roomState.tensionTimer = timer;
        this.handlers.onTensionTimerUpdated?.(timer);
        this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));
        return true;
      }
      case 'SYNC_AVATAR': {
        const key: string | undefined = payload.key;
        const senderId: string | undefined = payload.senderId;
        const avatarUri: string | null = payload.avatarUri ?? null;
        if (!key || this.roomState.kickedUserIds?.includes(senderId || '')) return false;
        const isSenderMaster = isAuthorizedMasterEvent(this.roomState, senderId);
        const ownsKey =
          Boolean(senderId) &&
          (key === senderId || key.startsWith(`${senderId}:`) || key.startsWith(`char_${senderId}`));
        if (!isSenderMaster && !ownsKey) return false;
        if (avatarUri !== null && typeof avatarUri === 'string') {
          const safe =
            avatarUri.startsWith('data:image/') ||
            avatarUri.startsWith('https://') ||
            avatarUri.startsWith('http://');
          if (!safe || avatarUri.length > 300_000) return false;
        }
        const nextAvatars = { ...(this.roomState.participantAvatars || {}) };
        if (avatarUri) nextAvatars[key] = avatarUri;
        else delete nextAvatars[key];
        this.roomState.participantAvatars = nextAvatars;
        this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));
        return true;
      }
      case 'ROOM_SETTINGS': {
        const senderId: string | undefined = payload.senderId;
        if (!isAuthorizedMasterEvent(this.roomState, senderId)) return false;
        this.roomState.isLocked = Boolean(payload.isLocked);
        if (typeof payload.hasPin === 'boolean') {
          this.roomState.hasPin = payload.hasPin;
        }
        this.handlers.onRoomSecurityChanged?.({
          isLocked: Boolean(this.roomState.isLocked),
          hasPin: Boolean(this.roomState.hasPin),
        });
        this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));
        return true;
      }
      case 'KICK_PARTICIPANT': {
        const senderId: string | undefined = payload.senderId;
        if (!isAuthorizedMasterEvent(this.roomState, senderId)) return false;

        const targetId: string | undefined = payload.targetUserId;
        const reason: string = payload.reason || 'Você foi removido desta mesa pelo Mestre.';
        if (!targetId) return false;

        if (targetId === this.currentParticipant?.userId) {
          this.lastError = reason;
          this.handlers.onKicked?.(reason);
          void this.disconnect();
          this.status = 'error';
          this.handlers.onStatusChange?.('error', reason);
          return true;
        }

        const kickedSet = new Set(this.roomState.kickedUserIds || []);
        kickedSet.add(targetId);
        this.roomState.kickedUserIds = Array.from(kickedSet);
        if (this.roomState.participants[targetId]) {
          delete this.roomState.participants[targetId];
          this.handlers.onParticipantLeft?.(targetId);
        }
        this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));
        return true;
      }
      case 'SYNC_FULL': {
        const senderId: string | undefined = payload.senderId;
        const fullState = (payload.state || (senderId ? undefined : payload)) as
          | VirtualTableRoomState
          | undefined;
        if (!fullState) return false;
        if (this.currentParticipant?.role === 'master' && this.roomState.masterId === this.currentParticipant.userId) {
          return false;
        }
        if (!canAdoptMasterFromSync(this.roomState, senderId, fullState)) {
          return false;
        }
        if (
          this.currentParticipant &&
          fullState.kickedUserIds?.includes(this.currentParticipant.userId)
        ) {
          const reason = 'Você foi removido desta mesa pelo Mestre.';
          this.lastError = reason;
          this.handlers.onKicked?.(reason);
          void this.disconnect();
          this.status = 'error';
          this.handlers.onStatusChange?.('error', reason);
          return true;
        }
        this.roomState = sanitizeRoomStateForBroadcast(fullState);
        this.handlers.onRoomStateChange?.(this.roomState);
        return true;
      }
      case 'REQUEST_SYNC': {
        const senderId: string | undefined = payload?.senderId;
        if (!senderId || senderId === this.currentParticipant?.userId) return false;
        if (!isAuthorizedMasterEvent(this.roomState, this.currentParticipant?.userId)) {
          return false;
        }
        if (this.roomState.kickedUserIds?.includes(senderId)) {
          void this.sendKickBroadcast(senderId, 'Você foi removido desta mesa pelo Mestre.');
          return true;
        }
        void this.syncFullRoomState(this.roomState);
        return true;
      }
      default:
        return false;
    }
  }

  public async requestRoomSync(): Promise<void> {
    if (!this.channel || !this.currentParticipant) return;
    try {
      await this.channel.send({
        type: 'broadcast',
        event: 'REQUEST_SYNC',
        payload: {
          senderId: this.currentParticipant.userId,
          requestedAt: new Date().toISOString(),
        },
      });
    } catch {}
  }

  private scheduleReconnect(): void {
    if (
      this.isDisconnecting ||
      this.reconnectTimer ||
      !this.roomId ||
      !this.currentParticipant ||
      this.reconnectAttempts >= this.maxReconnectAttempts
    ) {
      return;
    }
    const attempt = this.reconnectAttempts + 1;
    this.reconnectAttempts = attempt;
    const delayMs = Math.min(15000, 1000 * Math.pow(2, attempt - 1));
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (this.isDisconnecting || !this.roomId || !this.currentParticipant) return;
      const roomId = this.roomId;
      const participant = this.currentParticipant;
      const snapshot = this.roomState ? { ...this.roomState } : undefined;
      const handlers = this.handlers;
      void this.connect(roomId, participant, snapshot, handlers);
    }, delayMs);
  }

  public async disconnect(): Promise<void> {
    this.isDisconnecting = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    const prevChannel = this.channel;
    const prevSupabase = this.supabase;
    this.channel = null;
    this.supabase = null;
    if (prevChannel) {
      try {
        await prevChannel.untrack();
        await prevChannel.unsubscribe();
      } catch {}
      try {
        if (prevSupabase && typeof prevSupabase.removeChannel === 'function') {
          await prevSupabase.removeChannel(prevChannel);
        }
      } catch {}
    }
    if (prevSupabase) {
      try {
        prevSupabase.realtime?.disconnect?.();
      } catch {}
    }
    this.status = 'disconnected';
    this.handlers.onStatusChange?.('disconnected');
    this.roomState = null;
    this.roomId = null;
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

    if (this.channel) {
      await this.channel.send({
        type: 'broadcast',
        event: 'ROLL',
        payload: roll,
      });
    }
  }

  public async updateParticipant(participant: TableParticipant): Promise<void> {
    if (!this.roomState) return;
    const { joinPinHash: _d, ...safeParticipant } = participant;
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

    if (this.channel) {
      await this.channel.send({
        type: 'broadcast',
        event: 'UPDATE_PARTICIPANT',
        payload: { participant: safeParticipant },
      });
      // Atualiza presença sem reenviar joinPinHash
      await this.channel.track({
        participant: safeParticipant,
        onlineAt: new Date().toISOString(),
      });
    }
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

    if (this.channel) {
      await this.channel.send({
        type: 'broadcast',
        event: 'UPDATE_COMBAT',
        payload: { senderId: this.currentParticipant.userId, combat },
      });
    }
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

    if (this.channel) {
      await this.channel.send({
        type: 'broadcast',
        event: 'SUBMIT_INITIATIVE',
        payload: {
          senderId: this.currentParticipant.userId,
          entry: safeEntry,
        },
      });
    }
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

    if (this.channel) {
      await this.channel.send({
        type: 'broadcast',
        event: 'BROADCAST_SCENE',
        payload: { senderId: this.currentParticipant.userId, scene },
      });
    }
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

    if (this.channel) {
      await this.channel.send({
        type: 'broadcast',
        event: 'BROADCAST_HANDOUT',
        payload: { senderId: this.currentParticipant.userId, handout },
      });
    }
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

    if (this.channel) {
      await this.channel.send({
        type: 'broadcast',
        event: 'BROADCAST_HORROR_SCENE',
        payload: { senderId: this.currentParticipant.userId, horrorScene },
      });
    }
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

    if (this.channel) {
      await this.channel.send({
        type: 'broadcast',
        event: 'BROADCAST_INVESTIGATION_BOARD',
        payload: { senderId: this.currentParticipant.userId, board },
      });
    }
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

    if (this.channel) {
      await this.channel.send({
        type: 'broadcast',
        event: 'BROADCAST_TENSION_TIMER',
        payload: { senderId: this.currentParticipant.userId, timer },
      });
    }
  }

  public async broadcastAvatar(key: string, avatarUri: string | null): Promise<void> {
    if (!this.roomState || !this.currentParticipant || !key) return;
    const nextAvatars = { ...(this.roomState.participantAvatars || {}) };
    if (avatarUri) nextAvatars[key] = avatarUri;
    else delete nextAvatars[key];

    this.roomState = {
      ...this.roomState,
      participantAvatars: nextAvatars,
      updatedAt: new Date().toISOString(),
    };
    this.handlers.onRoomStateChange?.(sanitizeRoomStateForBroadcast(this.roomState));

    if (this.channel) {
      await this.channel.send({
        type: 'broadcast',
        event: 'SYNC_AVATAR',
        payload: { senderId: this.currentParticipant.userId, key, avatarUri },
      });
    }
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

    if (this.channel) {
      await this.channel.send({
        type: 'broadcast',
        event: 'ROOM_SETTINGS',
        payload: { senderId: this.currentParticipant.userId, ...security },
      });
    }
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

    await this.sendKickBroadcast(targetUserId, kickReason);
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

    if (this.channel) {
      await this.channel.send({
        type: 'broadcast',
        event: 'SYNC_FULL',
        payload: {
          senderId: this.currentParticipant.userId,
          state: sanitized,
        },
      });
    }
  }

  private async sendKickBroadcast(targetUserId: string, reason: string): Promise<void> {
    if (!this.channel || !this.roomState || !this.currentParticipant) return;
    await this.channel.send({
      type: 'broadcast',
      event: 'KICK_PARTICIPANT',
      payload: {
        senderId: this.currentParticipant.userId,
        masterId: this.roomState.masterId,
        targetUserId,
        reason,
      },
    });
  }
}

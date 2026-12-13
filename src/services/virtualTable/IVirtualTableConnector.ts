import { HorrorSceneState, InvestigationBoardState } from '../../types/compendium';
import {
  TableCombatState,
  TableHandout,
  TableInitiativeItem,
  TableParticipant,
  TableRollEvent,
  TableSceneBroadcast,
  TableTensionTimerState,
  VirtualTableRoomState,
} from '../../types/virtualTable';

export type TableConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

export type TableConnectionMode = 'realtime' | 'local_sim' | 'disconnected';

export interface TableEventHandlers {
  onStatusChange?: (status: TableConnectionStatus, error?: string) => void;
  onRoomStateChange?: (state: VirtualTableRoomState) => void;
  onRollReceived?: (roll: TableRollEvent) => void;
  onHandoutReceived?: (handout: TableHandout) => void;
  onParticipantJoined?: (participant: TableParticipant) => void;
  onParticipantLeft?: (userId: string) => void;
  onSceneBroadcast?: (scene: TableSceneBroadcast | null) => void;
  onHorrorSceneUpdated?: (horrorScene: HorrorSceneState | null) => void;
  onInvestigationBoardUpdated?: (board: InvestigationBoardState | null) => void;
  onTensionTimerUpdated?: (timer: TableTensionTimerState | null) => void;
  onCombatUpdated?: (combat: TableCombatState) => void;
  onKicked?: (reason: string) => void;
  onRoomSecurityChanged?: (security: { isLocked: boolean; hasPin: boolean }) => void;
}

export interface IVirtualTableConnector {
  getStatus(): TableConnectionStatus;
  getLastError?(): string | undefined;
  connect(
    roomId: string,
    participant: TableParticipant,
    initialRoomData?: Partial<VirtualTableRoomState>,
    handlers?: TableEventHandlers
  ): Promise<boolean>;
  disconnect(): Promise<void>;
  broadcastRoll(roll: TableRollEvent): Promise<void>;
  updateParticipant(participant: TableParticipant): Promise<void>;
  updateCombat(combat: TableCombatState): Promise<void>;
  submitInitiative(entry: TableInitiativeItem): Promise<void>;
  broadcastScene(scene: TableSceneBroadcast | null): Promise<void>;
  broadcastHandout(handout: TableHandout): Promise<void>;
  broadcastHorrorScene?(horrorScene: HorrorSceneState | null): Promise<void>;
  broadcastInvestigationBoard?(board: InvestigationBoardState | null): Promise<void>;
  broadcastTensionTimer?(timer: TableTensionTimerState | null): Promise<void>;
  broadcastAvatar?(key: string, avatarUri: string | null): Promise<void>;
  setRoomLocked(locked: boolean): Promise<void>;
  kickParticipant(targetUserId: string, reason?: string): Promise<void>;
  syncFullRoomState(state: VirtualTableRoomState): Promise<void>;
}

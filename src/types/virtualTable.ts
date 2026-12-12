import * as ExpoCrypto from 'expo-crypto';
import {
  CharacterSheet,
  HorrorSceneState,
  InvestigationBoardState,
  ParanormalElement,
} from './compendium';
import {
  applyConditionDisplacement,
  summarizeActiveConditions,
} from '../utils/conditionsEffects';

export type TableRole = 'master' | 'player' | 'spectator';

export interface TableAgentSnapshot {
  id: string;
  name: string;
  player: string;
  classTitle: string;
  nex: number;
  rank: string;
  avatarIcon?: string;
  pvCurrent: number;
  pvMax: number;
  peCurrent: number;
  peMax: number;
  sanCurrent: number;
  sanMax: number;
  useDeterminationPoints?: boolean;
  pdCurrent?: number;
  pdMax?: number;
  defense: number;
  conditions: string[]; // ex: "Sangrando", "Inconsciente", "Abalado", "Perturbado"
  displacement?: string;
  updatedAt: string;
}

export interface TableParticipant {
  userId: string;
  userName: string;
  role: TableRole;
  isOnline: boolean;
  lastPing: number;
  joinPinHash?: string;
  agent?: TableAgentSnapshot;
}

export type TableRollActionType =
  | 'skill'
  | 'attack'
  | 'damage'
  | 'initiative'
  | 'sanity'
  | 'ritual'
  | 'formula';

export interface TableRollEvent {
  id: string;
  senderId: string;
  senderName: string;
  characterName?: string;
  actionType: TableRollActionType;
  label: string;
  formula: string;
  diceResults: number[];
  chosenDie?: number;
  bonus: number;
  total: number;
  isCritical?: boolean;
  isFumble?: boolean;
  isSecret?: boolean;
  whisperToUserId?: string;
  whisperToName?: string;
  details?: string;
  timestamp: string;
}

export type TableHandoutCategory = 'pista' | 'documento' | 'bilhete' | 'imagem';

export interface TableHandout {
  id: string;
  title: string;
  content: string;
  category: TableHandoutCategory;
  senderId: string;
  senderName: string;
  targetUserId?: string;
  targetUserName?: string;
  sceneTitle?: string;
  sentAt: string;
}

export interface TableInitiativeItem {
  id: string;
  refId?: string; // id do agente, monstro ou NPC
  type: 'agent' | 'monster' | 'custom';
  name: string;
  initiative: number;
  pvCurrent?: number;
  pvMax?: number;
  isDefeated?: boolean;
  isHidden?: boolean; // Monstros ocultos até que o mestre revele
  notes?: string;
}

export interface TableCombatState {
  isActive: boolean;
  round: number;
  currentTurnIndex: number;
  entries: TableInitiativeItem[];
}

export interface TableSceneBroadcast {
  id: string;
  title: string;
  summary: string;
  details?: string;
  imageUrl?: string;
  clues: Array<{ id: string; text: string; isFound: boolean }>;
  broadcastedAt: string;
}

export interface VirtualTableRoomConfig {
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  enableSecretRolls?: boolean;
  showMonsterHealthBar?: boolean; // Se mostra barra de PV para jogadores
}

export interface TableTensionTimerState {
  label: string;
  totalSeconds: number;
  remainingSeconds: number;
  isRunning: boolean;
  endsAtIso?: string;
  updatedAt: string;
}

export interface VirtualTableRoomState {
  roomId: string; // ex: "ORD-A7K9M2P4"
  title: string;
  masterId: string;
  masterName: string;
  campaignId?: string;
  participants: Record<string, TableParticipant>;
  combat: TableCombatState;
  activeScene?: TableSceneBroadcast;
  horrorScene?: HorrorSceneState | null;
  investigationBoard?: InvestigationBoardState | null;
  tensionTimer?: TableTensionTimerState | null;
  participantAvatars?: Record<string, string>;
  recentRolls: TableRollEvent[];
  handouts?: TableHandout[];
  isLocked?: boolean;
  hasPin?: boolean;
  pinHash?: string;
  kickedUserIds?: string[];
  updatedAt: string;
  config?: VirtualTableRoomConfig;
}

export function createEmptyCombatState(): TableCombatState {
  return {
    isActive: false,
    round: 1,
    currentTurnIndex: 0,
    entries: [],
  };
}

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 caracteres sem ambiguidade (I, O, 0, 1)

/**
 * Obtém bytes aleatórios criptograficamente seguros usando expo-crypto,
 * com fallback para Web Crypto API e Math.random() apenas em último caso.
 */
export function getSecureRandomBytes(length: number): Uint8Array {
  const safeLen = Math.max(1, Math.floor(length));
  try {
    if (typeof ExpoCrypto.getRandomBytes === 'function') {
      const bytes = ExpoCrypto.getRandomBytes(safeLen);
      if (bytes && bytes.length >= safeLen) {
        return bytes;
      }
    }
  } catch {
    // Fallback para Web Crypto / Math.random abaixo
  }

  try {
    const webCrypto = (globalThis as { crypto?: { getRandomValues?: (arr: Uint8Array) => Uint8Array } }).crypto;
    if (webCrypto && typeof webCrypto.getRandomValues === 'function') {
      const arr = new Uint8Array(safeLen);
      webCrypto.getRandomValues(arr);
      return arr;
    }
  } catch {
    // Fallback final abaixo
  }

  const fallback = new Uint8Array(safeLen);
  for (let i = 0; i < safeLen; i++) {
    fallback[i] = Math.floor(Math.random() * 256);
  }
  return fallback;
}

/**
 * Gera código de sala forte com prefixo ORD- e sufixo de 6 a 8 caracteres (padrão 8).
 * Usa máscara & 31 sobre alfabeto de 32 símbolos (sem viés de módulo).
 */
export function generateRoomCode(length = 8): string {
  const suffixLen = Math.min(8, Math.max(6, Math.floor(length || 8)));
  const bytes = getSecureRandomBytes(suffixLen);
  let code = '';
  for (let i = 0; i < suffixLen; i++) {
    code += ROOM_CODE_ALPHABET.charAt(bytes[i] & 31);
  }
  return `ORD-${code}`;
}

function deterministicHashFallback(raw: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < raw.length; i++) {
    const c = raw.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + ((h2 << 6) >>> 0) + (h2 >>> 2);
  }
  return `fb_${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

/**
 * Computa hash SHA-256 salted pelo código da sala para validar PIN sem expor o valor em texto puro.
 */
export async function computeRoomPinHash(roomId: string, pin: string): Promise<string> {
  const cleanRoom = (roomId || '').trim().toUpperCase();
  const cleanPin = (pin || '').trim();
  if (!cleanPin) return '';
  const payload = `ordo-vtt-pin-v1:${cleanRoom}:${cleanPin}`;
  try {
    const shaAlg = ExpoCrypto.CryptoDigestAlgorithm?.SHA256;
    if (typeof ExpoCrypto.digestStringAsync === 'function' && Boolean(shaAlg)) {
      return await ExpoCrypto.digestStringAsync(shaAlg, payload);
    }
  } catch {
    // Fallback abaixo
  }
  return deterministicHashFallback(payload);
}

/**
 * Verifica se o remetente é o Mestre legítimo da sala para eventos privilegiados.
 */
export function isAuthorizedMasterEvent(
  roomState: VirtualTableRoomState | null | undefined,
  senderId?: string | null
): boolean {
  if (!roomState || !senderId) return false;
  if (roomState.masterId) {
    return roomState.masterId === senderId;
  }
  const participant = roomState.participants?.[senderId];
  return Boolean(participant && participant.role === 'master');
}

/**
 * Permite adotar o masterId vindo do primeiro SYNC_FULL apenas quando a sala local
 * ainda não possui masterId conhecido ou o remetente já coincide com o masterId.
 */
export function canAdoptMasterFromSync(
  currentState: VirtualTableRoomState | null | undefined,
  senderId: string | undefined,
  incomingState: VirtualTableRoomState | null | undefined
): boolean {
  if (!incomingState || !senderId || !incomingState.masterId) return false;
  if (incomingState.masterId !== senderId) return false;
  if (!currentState?.masterId) return true;
  return currentState.masterId === senderId;
}

/**
 * Remove o hash do PIN antes de transmitir o estado completo da sala na rede.
 */
export function sanitizeRoomStateForBroadcast(
  state: VirtualTableRoomState
): VirtualTableRoomState {
  const { pinHash, ...rest } = state;
  return {
    ...rest,
    hasPin: Boolean(state.hasPin || pinHash),
  };
}

/**
 * Determina se um usuário pode visualizar o conteúdo completo de uma rolagem.
 * Rolagens secretas / sussurros são visíveis apenas para o remetente, o Mestre e destinatário específico.
 */
export function canUserSeeRoll(
  roll: TableRollEvent,
  viewerUserId?: string | null,
  masterId?: string | null
): boolean {
  if (!roll.isSecret && !roll.whisperToUserId) return true;
  if (!viewerUserId) return false;
  if (viewerUserId === roll.senderId) return true;
  if (masterId && viewerUserId === masterId) return true;
  if (roll.whisperToUserId && viewerUserId === roll.whisperToUserId) return true;
  return false;
}

/**
 * Determina se um usuário pode visualizar um handout / pista enviada na Mesa Virtual.
 */
export function canUserSeeHandout(
  handout: TableHandout,
  viewerUserId?: string | null,
  masterId?: string | null
): boolean {
  if (!handout.targetUserId) return true;
  if (!viewerUserId) return false;
  if (viewerUserId === handout.senderId) return true;
  if (masterId && viewerUserId === masterId) return true;
  return viewerUserId === handout.targetUserId;
}

export function snapshotFromSheet(sheet: CharacterSheet): TableAgentSnapshot {
  // Coleta possíveis condições a partir de anotações ou estado
  const conditions: string[] = [];
  if (sheet.pvCurrent <= 0) {
    conditions.push('Morrendo');
  } else if (sheet.pvCurrent < sheet.pvMax / 2) {
    conditions.push('Machucado');
  }
  if (sheet.useDeterminationPoints) {
    const pdCur = sheet.pdCurrent ?? 0;
    const pdMax = sheet.pdMax ?? 1;
    if (pdCur <= 0) {
      conditions.push('Sem Determinação');
    } else if (pdCur < pdMax / 2) {
      conditions.push('Determinação Baixa');
    }
  } else if (sheet.sanCurrent <= 0) {
    conditions.push('Enlouquecendo');
  }

  const condSummary = summarizeActiveConditions(sheet.activeConditions);
  for (const cName of condSummary.displayNames) {
    if (!conditions.includes(cName)) {
      conditions.push(cName);
    }
  }

  const baseDefense = 10 + (sheet.attributes?.AGI || 0) + (sheet.defenseBonus || 0);
  const defense = Math.max(0, baseDefense + condSummary.defenseDelta);

  let effectiveDisplacement = sheet.displacement || '9m';
  if (condSummary.displacementMode !== 'normal') {
    const m = effectiveDisplacement.match(/^(-?\d+(?:[.,]\d+)?)\s*m/i);
    const baseMeters = m ? parseFloat(m[1].replace(',', '.')) : 9;
    const adj = applyConditionDisplacement(baseMeters, condSummary.displacementMode);
    const adjStr = Number.isInteger(adj) ? String(adj) : String(adj).replace('.', ',');
    effectiveDisplacement = `${adjStr}m`;
  }

  return {
    id: sheet.id,
    name: sheet.name,
    player: sheet.player,
    classTitle: sheet.classId || 'Agente',
    nex: sheet.nex || 5,
    rank: sheet.rank || 'Recruta',
    pvCurrent: sheet.pvCurrent,
    pvMax: sheet.pvMax,
    peCurrent: sheet.peCurrent,
    peMax: sheet.peMax,
    sanCurrent: sheet.sanCurrent,
    sanMax: sheet.sanMax,
    useDeterminationPoints: Boolean(sheet.useDeterminationPoints),
    pdCurrent: sheet.pdCurrent,
    pdMax: sheet.pdMax,
    defense,
    conditions,
    displacement: effectiveDisplacement,
    updatedAt: new Date().toISOString(),
  };
}

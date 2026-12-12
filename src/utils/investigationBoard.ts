import {
  CampaignStoryScene,
  InvestigationBoardState,
  InvestigationEdge,
  InvestigationNode,
  InvestigationNodeStatus,
  InvestigationNodeType,
} from '../types/compendium';

export const INVESTIGATION_NODE_TYPE_META: Record<
  InvestigationNodeType,
  { label: string; color: string; icon: string }
> = {
  clue: { label: 'Pista', color: '#F59E0B', icon: 'search' },
  suspect: { label: 'Suspeito', color: '#EF4444', icon: 'person' },
  location: { label: 'Local', color: '#38BDF8', icon: 'location' },
  event: { label: 'Evento', color: '#10B981', icon: 'time' },
  entity: { label: 'Entidade', color: '#A855F7', icon: 'skull' },
};

export const INVESTIGATION_STATUS_META: Record<
  InvestigationNodeStatus,
  { label: string; color: string }
> = {
  open: { label: 'Em aberto', color: '#F59E0B' },
  confirmed: { label: 'Confirmada', color: '#10B981' },
  debunked: { label: 'Descartada', color: '#6B7280' },
};

function genId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function clampCoord(value: number): number {
  if (!Number.isFinite(value)) return 50;
  return Math.min(95, Math.max(5, Math.round(value * 10) / 10));
}

export function createEmptyInvestigationBoard(): InvestigationBoardState {
  return {
    nodes: [],
    edges: [],
    updatedAt: new Date().toISOString(),
  };
}

function computeNextGridPosition(existingCount: number): { x: number; y: number } {
  const cols = 3;
  const col = existingCount % cols;
  const row = Math.floor(existingCount / cols) % 4;
  const x = clampCoord(18 + col * 32);
  const y = clampCoord(16 + row * 22);
  return { x, y };
}

export function addBoardNode(
  board: InvestigationBoardState,
  input: {
    type: InvestigationNodeType;
    title: string;
    notes?: string;
    status?: InvestigationNodeStatus;
    x?: number;
    y?: number;
    isHiddenFromPlayers?: boolean;
  }
): { board: InvestigationBoardState; node: InvestigationNode } {
  const pos =
    typeof input.x === 'number' && typeof input.y === 'number'
      ? { x: clampCoord(input.x), y: clampCoord(input.y) }
      : computeNextGridPosition(board.nodes.length);

  const node: InvestigationNode = {
    id: genId('inv_node'),
    type: input.type,
    title: input.title.trim() || 'Novo Registro',
    notes: input.notes?.trim() || undefined,
    status: input.status || 'open',
    x: pos.x,
    y: pos.y,
    isHiddenFromPlayers: Boolean(input.isHiddenFromPlayers),
    createdAt: new Date().toISOString(),
  };

  return {
    node,
    board: {
      ...board,
      nodes: [...board.nodes, node],
      updatedAt: new Date().toISOString(),
    },
  };
}

export function updateBoardNode(
  board: InvestigationBoardState,
  nodeId: string,
  patch: Partial<Omit<InvestigationNode, 'id' | 'createdAt'>>
): InvestigationBoardState {
  return {
    ...board,
    nodes: board.nodes.map((n) =>
      n.id === nodeId
        ? {
            ...n,
            ...patch,
            x: patch.x !== undefined ? clampCoord(patch.x) : n.x,
            y: patch.y !== undefined ? clampCoord(patch.y) : n.y,
          }
        : n
    ),
    updatedAt: new Date().toISOString(),
  };
}

export function moveBoardNode(
  board: InvestigationBoardState,
  nodeId: string,
  x: number,
  y: number
): InvestigationBoardState {
  return updateBoardNode(board, nodeId, { x: clampCoord(x), y: clampCoord(y) });
}

export function removeBoardNode(
  board: InvestigationBoardState,
  nodeId: string
): InvestigationBoardState {
  return {
    ...board,
    nodes: board.nodes.filter((n) => n.id !== nodeId),
    edges: board.edges.filter((e) => e.fromNodeId !== nodeId && e.toNodeId !== nodeId),
    updatedAt: new Date().toISOString(),
  };
}

export function addBoardEdge(
  board: InvestigationBoardState,
  input: {
    fromNodeId: string;
    toNodeId: string;
    label?: string;
    style?: 'solid' | 'dashed';
  }
): { board: InvestigationBoardState; added: boolean; reason?: string } {
  if (!input.fromNodeId || !input.toNodeId) {
    return { board, added: false, reason: 'Selecione dois nós válidos para conectar.' };
  }
  if (input.fromNodeId === input.toNodeId) {
    return { board, added: false, reason: 'Não é possível conectar um nó a si mesmo.' };
  }
  const hasFrom = board.nodes.some((n) => n.id === input.fromNodeId);
  const hasTo = board.nodes.some((n) => n.id === input.toNodeId);
  if (!hasFrom || !hasTo) {
    return { board, added: false, reason: 'Um dos nós selecionados não existe no mural.' };
  }

  const duplicate = board.edges.some(
    (e) =>
      (e.fromNodeId === input.fromNodeId && e.toNodeId === input.toNodeId) ||
      (e.fromNodeId === input.toNodeId && e.toNodeId === input.fromNodeId)
  );
  if (duplicate) {
    return { board, added: false, reason: 'Esses dois elementos já estão conectados no mural.' };
  }

  const edge: InvestigationEdge = {
    id: genId('inv_edge'),
    fromNodeId: input.fromNodeId,
    toNodeId: input.toNodeId,
    label: input.label?.trim() || undefined,
    style: input.style || 'solid',
  };

  return {
    added: true,
    board: {
      ...board,
      edges: [...board.edges, edge],
      updatedAt: new Date().toISOString(),
    },
  };
}

export function removeBoardEdge(
  board: InvestigationBoardState,
  edgeId: string
): InvestigationBoardState {
  return {
    ...board,
    edges: board.edges.filter((e) => e.id !== edgeId),
    updatedAt: new Date().toISOString(),
  };
}

export function getNodeConnections(
  board: InvestigationBoardState,
  nodeId: string
): Array<{ edge: InvestigationEdge; otherNode: InvestigationNode }> {
  const results: Array<{ edge: InvestigationEdge; otherNode: InvestigationNode }> = [];
  for (const edge of board.edges) {
    const otherId =
      edge.fromNodeId === nodeId
        ? edge.toNodeId
        : edge.toNodeId === nodeId
        ? edge.fromNodeId
        : null;
    if (!otherId) continue;
    const otherNode = board.nodes.find((n) => n.id === otherId);
    if (otherNode) {
      results.push({ edge, otherNode });
    }
  }
  return results;
}

/**
 * Remove nós marcados como secretos do Mestre e quaisquer vínculos ligados a eles
 * antes de transmitir o mural para a Mesa Virtual (VTT).
 */
export function filterBoardForPlayers(board: InvestigationBoardState): InvestigationBoardState {
  const visibleNodes = board.nodes.filter((n) => !n.isHiddenFromPlayers);
  const visibleSet = new Set(visibleNodes.map((n) => n.id));
  const visibleEdges = board.edges.filter(
    (e) => visibleSet.has(e.fromNodeId) && visibleSet.has(e.toNodeId)
  );
  return {
    ...board,
    nodes: visibleNodes,
    edges: visibleEdges,
  };
}

/**
 * Importa pistas das cenas da campanha sem duplicar títulos já presentes no mural.
 */
export function importSceneCluesToBoard(
  board: InvestigationBoardState,
  scenes: CampaignStoryScene[]
): { board: InvestigationBoardState; importedCount: number } {
  const existingTitles = new Set(board.nodes.map((n) => n.title.trim().toLowerCase()));
  let current = board;
  let importedCount = 0;

  for (const scene of scenes) {
    for (const clue of scene.clues || []) {
      const normalized = (clue.text || '').trim();
      if (!normalized || existingTitles.has(normalized.toLowerCase())) continue;
      existingTitles.add(normalized.toLowerCase());
      const res = addBoardNode(current, {
        type: 'clue',
        title: normalized,
        notes: `Cena: ${scene.title}`,
        status: clue.isFound ? 'confirmed' : 'open',
        isHiddenFromPlayers: !clue.isFound,
      });
      current = res.board;
      importedCount += 1;
    }
  }

  return { board: current, importedCount };
}

import {
  ChaseEventEntry,
  ChaseParticipant,
  ChaseParticipantStatus,
  ChaseRole,
  ChaseSceneState,
  HorrorSceneState,
  StealthEventEntry,
  StealthParticipant,
  StealthSceneState,
} from '../types/compendium';

// ============================================================
// Regras Canônicas de Perseguição e Furtividade
// Sobrevivendo ao Horror (pp. 91–94)
// ============================================================

export type ChaseOutcomeType =
  | 'success'
  | 'failure'
  | 'cut_shortcut_success'
  | 'cut_shortcut_fail'
  | 'extra_effort'
  | 'evade_success'
  | 'evade_fail'
  | 'sacrifice'
  | 'adjust_success'
  | 'adjust_failure';

export interface ChaseOutcomeResult {
  scene: ChaseSceneState;
  extraEffortDamageDice?: string;
  warning?: string;
}

export type StealthActionType =
  | 'discrete'
  | 'common'
  | 'flashy'
  | 'hide_success'
  | 'hide_fail'
  | 'distract_success'
  | 'distract_fail'
  | 'draw_attention'
  | 'delta_plus'
  | 'delta_minus';

function genId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function rollDie(sides: number): number {
  return Math.floor(Math.random() * sides) + 1;
}

export function createChaseScene(options: {
  title?: string;
  role?: ChaseRole;
  targetSuccesses?: number;
  maxFailures?: number;
  baseDt?: number;
  skillMode?: 'foot' | 'vehicle' | 'mount';
  participantNames?: string[];
}): ChaseSceneState {
  const role: ChaseRole = options.role || 'prey';
  const names = (options.participantNames || []).filter((n) => n.trim().length > 0);
  const participants: ChaseParticipant[] = names.map((name, idx) => ({
    id: `chase_p_${idx}_${Date.now()}`,
    name: name.trim(),
    role,
    successes: 0,
    failures: 0,
    extraEffortCount: 0,
    status: 'active',
  }));

  return {
    id: genId('chase'),
    title: options.title?.trim() || 'Cena de Perseguição',
    mode: 'chase',
    role,
    targetSuccesses: Math.max(1, options.targetSuccesses ?? 3),
    maxFailures: Math.max(1, options.maxFailures ?? 3),
    baseDt: Math.max(5, options.baseDt ?? 20),
    round: 1,
    obstacleCreatedThisRound: false,
    skillMode: options.skillMode || 'foot',
    participants,
    updatedAt: new Date().toISOString(),
  };
}

export function createStealthScene(options: {
  title?: string;
  algozName?: string;
  useGroupVisibility?: boolean;
  groupThreshold?: number;
  individualThreshold?: number;
  participantNames?: string[];
}): StealthSceneState {
  const names = (options.participantNames || []).filter((n) => n.trim().length > 0);
  const participants: StealthParticipant[] = names.map((name, idx) => ({
    id: `stealth_p_${idx}_${Date.now()}`,
    name: name.trim(),
    visibility: 0,
    isExposed: false,
  }));

  return evaluateStealthExposure({
    id: genId('stealth'),
    title: options.title?.trim() || 'Cena de Furtividade',
    mode: 'stealth',
    algozName: options.algozName?.trim() || 'Algoz / Ameaça',
    useGroupVisibility: Boolean(options.useGroupVisibility),
    groupThreshold: Math.max(2, options.groupThreshold ?? 5),
    individualThreshold: Math.max(1, options.individualThreshold ?? 3),
    round: 1,
    distractUsesInScene: 0,
    distractUsedThisRound: false,
    participants,
    updatedAt: new Date().toISOString(),
  });
}

export function getEffectiveChaseDt(scene: ChaseSceneState): number {
  return Math.max(5, scene.baseDt - (scene.obstacleCreatedThisRound ? 5 : 0));
}

export function getChaseStatusLabel(role: ChaseRole, status: ChaseParticipantStatus): string {
  if (status === 'won') {
    return role === 'prey' ? 'Escapou!' : 'Alcançou a Presa!';
  }
  if (status === 'lost') {
    return role === 'prey' ? 'Alcançado!' : 'Perdeu a Presa!';
  }
  return 'Em curso';
}

export function getChaseAdvantage(p: ChaseParticipant): number {
  return p.successes - p.failures;
}

function computeChaseParticipantStatus(
  successes: number,
  failures: number,
  targetSuccesses: number,
  maxFailures: number
): ChaseParticipantStatus {
  if (failures >= maxFailures) return 'lost';
  if (successes >= targetSuccesses) return 'won';
  return 'active';
}

/**
 * Aplica o resultado de uma ação/teste em uma cena de Perseguição (SH pp. 91–92).
 */
export function applyChaseOutcome(
  scene: ChaseSceneState,
  participantId: string,
  outcome: ChaseOutcomeType,
  delta = 1
): ChaseOutcomeResult {
  const target = scene.participants.find((p) => p.id === participantId);
  if (!target) {
    return { scene };
  }

  const isManualAdjust = outcome === 'adjust_success' || outcome === 'adjust_failure';
  if (!isManualAdjust && target.status !== 'active') {
    return {
      scene,
      warning: `"${target.name}" já encerrou a perseguição (${getChaseStatusLabel(target.role, target.status)}). Use ajuste manual para reabrir.`,
    };
  }

  if (
    (outcome === 'evade_success' || outcome === 'evade_fail') &&
    target.successes < 1
  ) {
    return {
      scene,
      warning: 'Despistar exige ao menos 1 sucesso acumulado na perseguição (SH p. 91).',
    };
  }

  let extraEffortDamageDice: string | undefined;

  const updatedParticipants = scene.participants.map((p) => {
    if (p.id !== participantId) return p;

    let successes = p.successes;
    let failures = p.failures;
    let extraEffortCount = p.extraEffortCount;

    switch (outcome) {
      case 'success':
        successes += 1;
        break;
      case 'failure':
        failures += 1;
        break;
      case 'cut_shortcut_success':
        successes += 2;
        break;
      case 'cut_shortcut_fail':
        failures += 1;
        break;
      case 'extra_effort':
        extraEffortCount += 1;
        extraEffortDamageDice = `${extraEffortCount}d4 PV`;
        break;
      case 'evade_success':
        successes += 2;
        break;
      case 'evade_fail':
        failures += 2;
        break;
      case 'sacrifice':
        failures += 1;
        break;
      case 'adjust_success':
        successes = Math.max(0, successes + delta);
        break;
      case 'adjust_failure':
        failures = Math.max(0, failures + delta);
        break;
    }

    successes = Math.min(scene.targetSuccesses, Math.max(0, successes));
    failures = Math.min(scene.maxFailures, Math.max(0, failures));

    return {
      ...p,
      successes,
      failures,
      extraEffortCount,
      status: computeChaseParticipantStatus(
        successes,
        failures,
        scene.targetSuccesses,
        scene.maxFailures
      ),
    };
  });

  return {
    scene: {
      ...scene,
      participants: updatedParticipants,
      updatedAt: new Date().toISOString(),
    },
    extraEffortDamageDice,
  };
}

/**
 * Alterna a ação "Criar Obstáculo" da rodada (máx. 1 por rodada, reduz a DT em -5, SH p. 91).
 */
export function toggleChaseObstacle(scene: ChaseSceneState): ChaseSceneState {
  return {
    ...scene,
    obstacleCreatedThisRound: !scene.obstacleCreatedThisRound,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Tabela 2.3: Eventos de Perseguição (Sobrevivendo ao Horror p. 92).
 */
export function rollChaseEvent(roll1d20?: number): ChaseEventEntry {
  const roll = Math.min(20, Math.max(1, Math.floor(roll1d20 ?? rollDie(20))));

  if (roll <= 8) {
    return {
      roll,
      type: 'none',
      title: 'Sem Evento Especial',
      effect: 'Perseguição segue sem obstáculos ou atalhos imprevistos nesta rodada.',
    };
  }
  if (roll <= 10) {
    return {
      roll,
      type: 'obstacle',
      title: 'Entulhos bloqueiam o caminho',
      test: 'Força DT 15',
      effect: 'Obstáculo: quem falhar no teste sofre -2d20 em Atletismo nesta rodada.',
    };
  }
  if (roll <= 12) {
    return {
      roll,
      type: 'obstacle',
      title: 'Piso escorregadio',
      test: 'Acrobacia DT 20',
      effect: 'Obstáculo: quem falhar no teste sofre -2d20 em Atletismo nesta rodada.',
    };
  }
  if (roll <= 14) {
    return {
      roll,
      type: 'obstacle',
      title: 'Um entulho rola pelo caminho!',
      test: 'Reflexos DT 20',
      effect: 'Obstáculo: quem falhar no teste sofre -2d20 em Atletismo nesta rodada.',
    };
  }
  if (roll === 15) {
    return {
      roll,
      type: 'obstacle',
      title: 'Multidão impedindo a passagem',
      test: 'Intimidação DT 20',
      effect: 'Obstáculo: quem falhar no teste sofre -2d20 em Atletismo nesta rodada.',
    };
  }
  if (roll <= 17) {
    return {
      roll,
      type: 'shortcut',
      title: 'Caminho mais curto, mas bloqueado por algo pesado',
      test: 'Força DT 15',
      effect: 'Atalho: sucesso concede +2d20 em Atletismo; falha impõe -2d20 nesta rodada.',
    };
  }
  if (roll === 18) {
    return {
      roll,
      type: 'shortcut',
      title: 'Vias labirínticas (cortar caminho ou se perder)',
      test: 'Percepção DT 20',
      effect: 'Atalho: sucesso concede +2d20 em Atletismo; falha impõe -2d20 nesta rodada.',
    };
  }
  if (roll === 19) {
    return {
      roll,
      type: 'shortcut',
      title: 'Uma porta leva a um atalho… mas está trancada!',
      test: 'Crime DT 25',
      effect: 'Atalho: sucesso concede +2d20 em Atletismo; falha impõe -2d20 nesta rodada.',
    };
  }
  return {
    roll,
    type: 'shortcut',
    title: 'Um caminho oculto por vegetação',
    test: 'Sobrevivência DT 20',
    effect: 'Atalho: sucesso concede +2d20 em Atletismo; falha impõe -2d20 nesta rodada.',
  };
}

/**
 * Calcula a Visibilidade total do grupo e avalia quais participantes estão expostos (SH p. 93).
 */
export function getStealthGroupVisibility(scene: StealthSceneState): number {
  return scene.participants.reduce((sum, p) => sum + Math.max(0, p.visibility), 0);
}

export function evaluateStealthExposure(scene: StealthSceneState): StealthSceneState {
  const groupTotal = getStealthGroupVisibility(scene);
  const groupTriggered = scene.useGroupVisibility && groupTotal >= scene.groupThreshold;

  const updated = scene.participants.map((p) => {
    const vis = Math.max(0, p.visibility);
    const isExposed =
      vis >= scene.individualThreshold || (groupTriggered && vis >= 1);
    return {
      ...p,
      visibility: vis,
      isExposed,
    };
  });

  return {
    ...scene,
    participants: updated,
  };
}

/**
 * DT progressiva da ação Distrair (SH p. 94): começa em 15 e aumenta +5 por uso na cena.
 */
export function getDistractDt(scene: StealthSceneState): number {
  return 15 + Math.max(0, scene.distractUsesInScene) * 5;
}

/**
 * Aplica ação de furtividade com deltas canônicos de Visibilidade (SH pp. 93–94).
 */
export function applyStealthAction(
  scene: StealthSceneState,
  participantId: string,
  action: StealthActionType,
  allyId?: string
): { scene: StealthSceneState; warning?: string } {
  const actor = scene.participants.find((p) => p.id === participantId);
  if (!actor) return { scene };

  if (
    (action === 'distract_success' || action === 'distract_fail') &&
    scene.distractUsedThisRound
  ) {
    return {
      scene,
      warning: 'Apenas um personagem pode realizar a ação Distrair por rodada (SH p. 94).',
    };
  }

  let distractUsesInScene = scene.distractUsesInScene;
  let distractUsedThisRound = scene.distractUsedThisRound;

  const participants = scene.participants.map((p) => {
    let vis = p.visibility;

    if (p.id === participantId) {
      switch (action) {
        case 'discrete':
        case 'hide_fail':
          break;
        case 'common':
          vis += 1;
          break;
        case 'flashy':
          vis += 2;
          break;
        case 'hide_success':
          vis = Math.max(0, vis - 1);
          break;
        case 'distract_success':
          if (!allyId || allyId === participantId) {
            vis = Math.max(0, vis - 1);
          }
          break;
        case 'distract_fail':
          vis += 1;
          break;
        case 'draw_attention':
          vis += 2;
          break;
        case 'delta_plus':
          vis += 1;
          break;
        case 'delta_minus':
          vis = Math.max(0, vis - 1);
          break;
      }
    } else if (allyId && p.id === allyId) {
      if (action === 'distract_success' || action === 'draw_attention') {
        vis = Math.max(0, vis - 1);
      }
    }

    return { ...p, visibility: Math.max(0, vis) };
  });

  if (action === 'distract_success' || action === 'distract_fail') {
    distractUsesInScene += 1;
    distractUsedThisRound = true;
  }

  return {
    scene: evaluateStealthExposure({
      ...scene,
      distractUsesInScene,
      distractUsedThisRound,
      participants,
      updatedAt: new Date().toISOString(),
    }),
  };
}

/**
 * Tabela 2.4: Eventos de Furtividade (Sobrevivendo ao Horror p. 94).
 */
export function rollStealthEvent(
  scene: StealthSceneState,
  roll1d20?: number,
  targetIndex?: number
): StealthEventEntry {
  const roll = Math.min(20, Math.max(1, Math.floor(roll1d20 ?? rollDie(20))));
  const count = scene.participants.length;
  const resolvedIdx =
    count > 0
      ? Math.min(count - 1, Math.max(0, targetIndex ?? Math.floor(Math.random() * count)))
      : -1;
  const target = resolvedIdx >= 0 ? scene.participants[resolvedIdx] : undefined;

  if (roll <= 2) {
    return {
      roll,
      title: `${scene.algozName} chega muito perto`,
      effect: `${target ? target.name : 'Um agente'} precisa ficar imóvel em silêncio e sofre 1d6 de dano mental (ou metade da Presença Perturbadora, o que for maior).`,
      mentalDamageNote: '1d6 mental (ou metade da PP)',
      targetParticipantId: target?.id,
      targetParticipantName: target?.name,
    };
  }
  if (roll <= 5) {
    return {
      roll,
      title: 'Procura implacável!',
      effect: 'A visibilidade de TODOS os personagens aumenta em +2.',
      deltaAll: 2,
    };
  }
  if (roll <= 8) {
    return {
      roll,
      title: `${scene.algozName} salta na direção de um alvo`,
      effect: `A visibilidade de ${target ? target.name : 'um personagem'} aumenta em +2.`,
      deltaTarget: 2,
      targetParticipantId: target?.id,
      targetParticipantName: target?.name,
    };
  }
  if (roll <= 15) {
    return {
      roll,
      title: `${scene.algozName} procura os personagens`,
      effect: 'A visibilidade de TODOS os personagens aumenta em +1.',
      deltaAll: 1,
    };
  }
  if (roll <= 17) {
    return {
      roll,
      title: `${scene.algozName} avança na direção de um alvo`,
      effect: `A visibilidade de ${target ? target.name : 'um personagem'} aumenta em +1.`,
      deltaTarget: 1,
      targetParticipantId: target?.id,
      targetParticipantName: target?.name,
    };
  }
  if (roll <= 19) {
    return {
      roll,
      title: `${scene.algozName} para por um momento`,
      effect: 'Nenhum efeito na visibilidade nesta rodada.',
    };
  }
  return {
    roll,
    title: `${scene.algozName} se distrai`,
    effect: `A visibilidade de ${target ? target.name : 'um personagem'} diminui em -1.`,
    deltaTarget: -1,
    targetParticipantId: target?.id,
    targetParticipantName: target?.name,
  };
}

export function applyStealthEventToScene(
  scene: StealthSceneState,
  event: StealthEventEntry
): StealthSceneState {
  const participants = scene.participants.map((p) => {
    let vis = p.visibility;
    if (typeof event.deltaAll === 'number' && event.deltaAll !== 0) {
      vis += event.deltaAll;
    }
    if (
      typeof event.deltaTarget === 'number' &&
      event.deltaTarget !== 0 &&
      event.targetParticipantId === p.id
    ) {
      vis += event.deltaTarget;
    }
    return { ...p, visibility: Math.max(0, vis) };
  });

  return evaluateStealthExposure({
    ...scene,
    participants,
    lastEvent: event,
    updatedAt: new Date().toISOString(),
  });
}

export function advanceHorrorRound<T extends HorrorSceneState>(scene: T): T {
  if (scene.mode === 'chase') {
    return {
      ...scene,
      round: scene.round + 1,
      obstacleCreatedThisRound: false,
      updatedAt: new Date().toISOString(),
    };
  }
  return {
    ...scene,
    round: scene.round + 1,
    distractUsedThisRound: false,
    updatedAt: new Date().toISOString(),
  };
}

import {
  CharacterSheet,
  CompendiumEntity,
  SceneAmmoTracker,
} from '../types/compendium';
import { ResolvedCharacterEffectiveStats } from './characterEffectiveStats';
import { filterPersistentConditionsAfterScene } from './conditionsEffects';
import {
  getPeRoundLimit,
  getSurvivorStage,
  isSurvivorClass,
} from './progression';

export type RestComfortLevel = 'precario' | 'normal' | 'confortavel' | 'luxuoso';

export type InterludeActionType =
  | 'dormir'
  | 'relaxar'
  | 'alimentar'
  | 'ler'
  | 'manutencao'
  | 'exercitar'
  | 'revisar_caso';

export type InterludeMealType =
  | 'favorito'
  | 'nutritivo'
  | 'energetico'
  | 'rapido';

export interface InterludeActionDef {
  id: InterludeActionType;
  label: string;
  shortDesc: string;
  repeatable: boolean;
  icon: string;
}

export const INTERLUDE_ACTIONS: InterludeActionDef[] = [
  {
    id: 'dormir',
    label: 'Dormir',
    shortDesc: 'Recupera PV e PE (ou apenas PV no Modo PD) conforme conforto',
    repeatable: false,
    icon: 'bed-outline',
  },
  {
    id: 'relaxar',
    label: 'Relaxar',
    shortDesc: 'Recupera SAN (ou PD no Modo PD) +1 por aliado relaxando junto',
    repeatable: false,
    icon: 'cafe-outline',
  },
  {
    id: 'alimentar',
    label: 'Alimentar-se',
    shortDesc: 'Prato especial (Favorito, Nutritivo, Energético ou Rápido)',
    repeatable: false,
    icon: 'restaurant-outline',
  },
  {
    id: 'exercitar',
    label: 'Exercitar-se',
    shortDesc: 'Recebe +1d6 em teste de AGI/FOR/VIG até o fim da missão (máx. VIG)',
    repeatable: true,
    icon: 'barbell-outline',
  },
  {
    id: 'ler',
    label: 'Ler',
    shortDesc: 'Recebe +1d6 em teste de INT/PRE até o fim da missão (máx. INT)',
    repeatable: true,
    icon: 'book-outline',
  },
  {
    id: 'manutencao',
    label: 'Manutenção',
    shortDesc: 'Conserta item quebrado (PV ao máximo) ou fabrica em campo',
    repeatable: true,
    icon: 'construct-outline',
  },
  {
    id: 'revisar_caso',
    label: 'Revisar Caso',
    shortDesc: 'Novo teste de perícia para obter pista complementar perdida',
    repeatable: true,
    icon: 'search-outline',
  },
];

export const REST_COMFORT_OPTIONS: Array<{
  id: RestComfortLevel;
  label: string;
  multiplier: number;
  desc: string;
}> = [
  {
    id: 'precario',
    label: 'Precário',
    multiplier: 0.5,
    desc: '×0,5 (carro, barraca, chão)',
  },
  {
    id: 'normal',
    label: 'Normal',
    multiplier: 1,
    desc: '×1 (quarto simples, cama e banheiro)',
  },
  {
    id: 'confortavel',
    label: 'Confortável',
    multiplier: 2,
    desc: '×2 (hotel 3 estrelas / pousada)',
  },
  {
    id: 'luxuoso',
    label: 'Luxuoso',
    multiplier: 3,
    desc: '×3 (hotel de luxo / spa VIP)',
  },
];

export const INTERLUDE_MEALS: Array<{
  id: InterludeMealType;
  label: string;
  standardEffect: string;
  pdEffect: string;
}> = [
  {
    id: 'favorito',
    label: 'Prato Favorito',
    standardEffect: '+2 SAN ao Relaxar neste interlúdio',
    pdEffect: '+2 PD Temporários (Modo PD)',
  },
  {
    id: 'nutritivo',
    label: 'Prato Nutritivo',
    standardEffect: '+1× na recuperação de PV ao Dormir',
    pdEffect: '+1× na recuperação de PV ao Dormir',
  },
  {
    id: 'energetico',
    label: 'Prato Energético',
    standardEffect: '+1× na recuperação de PE ao Dormir',
    pdEffect: '+1× na recuperação de PD ao Relaxar (Modo PD)',
  },
  {
    id: 'rapido',
    label: 'Prato Rápido',
    standardEffect: '+5 no teste de Revisar Caso neste interlúdio',
    pdEffect: '+5 no teste de Revisar Caso neste interlúdio',
  },
];

export interface InterludeModifiersProfile {
  hasChef: boolean;
  upgradesPrecariousToNormal: boolean;
  hasBancosReclinaveis: boolean;
  hasTurnoInvertido: boolean;
  hasTreinamentoMilitarizado: boolean;
  hasNotebookOrBoardComputer: boolean;
  hasDedoDecepado: boolean;
  hasQuadroInvestigacao: boolean;
  modifierLabels: string[];
}

export interface InterludePlanInput {
  actions: InterludeActionType[];
  comfort: RestComfortLevel;
  meals?: InterludeMealType[];
  relaxParticipants?: number;
  useTurnoInvertidoFreeSleep?: boolean;
  useTreinamentoFreeExercise?: boolean;
  dedoDecepadoHaunted?: boolean;
  clearTransientConditions?: boolean;
  resetSceneTrackers?: boolean;
  maintenanceNote?: string;
  reviewCaseNote?: string;
}

export interface InterludeCalculationResult {
  isPdMode: boolean;
  isSurvivor: boolean;
  recoveryBase: number;
  baseLabel: string;
  modifiers: InterludeModifiersProfile;
  requestedComfort: RestComfortLevel;
  effectiveComfort: RestComfortLevel;
  comfortMultiplier: number;
  actionsUsed: number;
  maxActions: number;
  isOverActionLimit: boolean;
  hasSleepAction: boolean;
  hasRelaxAction: boolean;
  hasMealAction: boolean;
  exerciseCount: number;
  readCount: number;
  maintenanceCount: number;
  reviewCaseCount: number;
  pvGain: number;
  peGain: number;
  sanGain: number;
  pdGain: number;
  pdTempGain: number;
  exerciseBonusGain: number;
  exerciseDie: '+1d6' | '+1d8';
  readBonusGain: number;
  readDie: '+1d6';
  reviewCaseBonus: number;
  nextPv: number;
  nextPe: number;
  nextSan: number;
  nextPd: number;
  nextPdTemp: number;
  nextExerciseCount: number;
  nextReadCount: number;
  patch: Partial<CharacterSheet>;
  summaryLines: string[];
  warnings: string[];
}

function normalizeStr(s?: string | null): string {
  return (s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[_-]+/g, ' ')
    .toLowerCase()
    .trim();
}

function getComfortMultiplier(comfort: RestComfortLevel): number {
  switch (comfort) {
    case 'precario':
      return 0.5;
    case 'confortavel':
      return 2;
    case 'luxuoso':
      return 3;
    case 'normal':
    default:
      return 1;
  }
}

/**
 * Detecta automaticamente origens, poderes e itens da ficha que alteram cenas de interlúdio.
 */
export function detectInterludeModifiers(
  character: CharacterSheet,
  getEntityById?: (id: string) => CompendiumEntity | undefined
): InterludeModifiersProfile {
  const originEnt = character.originId ? getEntityById?.(character.originId) : undefined;
  const originText = normalizeStr(
    `${character.originId || ''} ${originEnt?.name || ''} ${originEnt?.powerName || ''}`
  );

  const abilitiesText = normalizeStr(
    (character.abilities || []).map((a) => `${a.name} ${a.originPage || ''}`).join(' ')
  );
  const entitiesText = normalizeStr(
    (character.entityIds || [])
      .map((id) => `${id} ${getEntityById?.(id)?.name || ''}`)
      .join(' ')
  );
  const allPowerText = `${originText} ${abilitiesText} ${entitiesText}`;

  const inv = character.inventory || [];
  const equippedInv = inv.filter((it) => it.equipped !== false && (it.quantity ?? 1) > 0);
  const equippedText = normalizeStr(
    equippedInv.map((it) => `${it.name} ${it.sourceEntityId || ''} ${it.details || ''}`).join(' ')
  );
  const allInvText = normalizeStr(
    inv.map((it) => `${it.name} ${it.sourceEntityId || ''} ${it.details || ''}`).join(' ')
  );

  // Chef (LB p. 27) — não confundir com "Chef do Outro Lado" (SaH p. 9)
  const isChefDoOutroLado =
    originText.includes('chef_do_outro_lado') ||
    originText.includes('chef do outro lado') ||
    abilitiesText.includes('fome do outro lado');
  const hasChef =
    !isChefDoOutroLado &&
    (originText.includes('ingrediente secreto') ||
      abilitiesText.includes('ingrediente secreto') ||
      normalizeStr(originEnt?.name) === 'chef' ||
      character.originId === 'origin__livro_base__chef');

  // Explorador (SH p. 10) e Mateiro (SH p. 13) consideram condições de sono precárias como normais
  const upgradesPrecariousToNormal =
    allPowerText.includes('explorador') ||
    allPowerText.includes('manual do sobrevivente') ||
    allPowerText.includes('mateiro') ||
    allPowerText.includes('mapa celeste');

  const hasBancosReclinaveis = allInvText.includes('bancos reclinaveis');
  const hasTurnoInvertido =
    allPowerText.includes('funcionario de beira de estrada') ||
    allPowerText.includes('turno invertido');
  const hasTreinamentoMilitarizado = allPowerText.includes('treinamento militarizado');
  const hasNotebookOrBoardComputer =
    equippedText.includes('notebook') ||
    equippedText.includes('tablet') ||
    equippedText.includes('computador de bordo');
  const hasDedoDecepado = equippedText.includes('dedo decepado');
  const hasQuadroInvestigacao = allInvText.includes('quadro de investigacao');

  const modifierLabels: string[] = [];
  if (hasChef) modifierLabels.push('Chef (Ingrediente Secreto: 2 pratos)');
  if (upgradesPrecariousToNormal) {
    modifierLabels.push('Explorador/Mateiro (Precário → Normal)');
  }
  if (hasBancosReclinaveis) {
    modifierLabels.push('Bancos Reclináveis (Confortável no veículo)');
  }
  if (hasTurnoInvertido) {
    modifierLabels.push('Turno Invertido (Dormir sem ação 1×/missão)');
  }
  if (hasTreinamentoMilitarizado) {
    modifierLabels.push('Treinamento Militarizado (Exercitar grátis + 1d8)');
  }
  if (hasNotebookOrBoardComputer) {
    modifierLabels.push(
      character.useDeterminationPoints
        ? 'Notebook/Computador (+1 PD ao Relaxar)'
        : 'Notebook/Computador (+1 SAN ao Relaxar)'
    );
  }
  if (hasQuadroInvestigacao) {
    modifierLabels.push('Quadro de Investigação (+5 Revisar Caso)');
  }
  if (hasDedoDecepado) {
    modifierLabels.push('Dedo Decepado (1d4 no Dormir/Relaxar: 1 = sem cura)');
  }

  return {
    hasChef,
    upgradesPrecariousToNormal,
    hasBancosReclinaveis,
    hasTurnoInvertido,
    hasTreinamentoMilitarizado,
    hasNotebookOrBoardComputer,
    hasDedoDecepado,
    hasQuadroInvestigacao,
    modifierLabels,
  };
}

/**
 * Retorna a base canônica de recuperação por descanso (limite de PE/rodada ou 1 para Sobrevivente).
 */
export function getInterludeRecoveryBase(
  character: CharacterSheet,
  getEntityById?: (id: string) => CompendiumEntity | undefined
): { base: number; isSurvivor: boolean; survivorStage?: number; label: string } {
  const classEnt = character.classId ? getEntityById?.(character.classId) : undefined;
  const survivor =
    isSurvivorClass(classEnt?.name || character.classId) || (character.nex ?? 5) === 0;

  if (survivor) {
    const stage = getSurvivorStage(character);
    return {
      base: 1,
      isSurvivor: true,
      survivorStage: stage,
      label: `Sobrevivente ${stage}º Estágio • Base 1`,
    };
  }

  const nex = character.nex ?? 5;
  const base = getPeRoundLimit(nex);
  return {
    base,
    isSurvivor: false,
    label: `NEX ${nex}% • Limite ${base}`,
  };
}

/**
 * Calcula todos os ganhos, limites e o patch pronto de `CharacterSheet` para uma cena de interlúdio.
 */
export function calculateInterludeOutcome(
  character: CharacterSheet,
  input: InterludePlanInput,
  options?: {
    getEntityById?: (id: string) => CompendiumEntity | undefined;
    effectiveStats?: ResolvedCharacterEffectiveStats | null;
  }
): InterludeCalculationResult {
  const getEntityById = options?.getEntityById;
  const eff = options?.effectiveStats;
  const isPdMode = Boolean(character.useDeterminationPoints);
  const modifiers = detectInterludeModifiers(character, getEntityById);
  const baseInfo = getInterludeRecoveryBase(character, getEntityById);

  const actionsList = [...(input.actions || [])];
  const freeSleepActive = Boolean(
    modifiers.hasTurnoInvertido && input.useTurnoInvertidoFreeSleep
  );
  const freeExerciseActive = Boolean(
    modifiers.hasTreinamentoMilitarizado && input.useTreinamentoFreeExercise
  );

  // Contabiliza consumo dos 2 slots de ação do interlúdio
  let freeSleepConsumed = false;
  let freeExerciseConsumed = false;
  let actionsUsed = 0;

  for (const act of actionsList) {
    if (act === 'dormir' && freeSleepActive && !freeSleepConsumed) {
      freeSleepConsumed = true;
      continue;
    }
    if (act === 'exercitar' && freeExerciseActive && !freeExerciseConsumed) {
      freeExerciseConsumed = true;
      continue;
    }
    actionsUsed += 1;
  }

  const maxActions = 2;
  const isOverActionLimit = actionsUsed > maxActions;

  const hasSleepAction = freeSleepActive || actionsList.includes('dormir');
  const hasRelaxAction = actionsList.includes('relaxar');
  const hasMealAction = actionsList.includes('alimentar');
  const exerciseCount =
    actionsList.filter((a) => a === 'exercitar').length +
    (freeExerciseActive && !actionsList.includes('exercitar') ? 1 : 0);
  const readCount = actionsList.filter((a) => a === 'ler').length;
  const maintenanceCount = actionsList.filter((a) => a === 'manutencao').length;
  const reviewCaseCount = actionsList.filter((a) => a === 'revisar_caso').length;

  const effectiveComfort: RestComfortLevel =
    input.comfort === 'precario' && modifiers.upgradesPrecariousToNormal
      ? 'normal'
      : input.comfort;
  const comfortMultiplier = getComfortMultiplier(effectiveComfort);

  const maxMeals = modifiers.hasChef ? 2 : 1;
  const activeMeals = hasMealAction ? (input.meals || []).slice(0, maxMeals) : [];
  const favoriteCount = activeMeals.filter((m) => m === 'favorito').length;
  const nutritiousCount = activeMeals.filter((m) => m === 'nutritivo').length;
  const energeticCount = activeMeals.filter((m) => m === 'energetico').length;
  const quickMealCount = activeMeals.filter((m) => m === 'rapido').length;

  const warnings: string[] = [];
  if (isOverActionLimit) {
    warnings.push(`Limite canônico de 2 ações excedido (${actionsUsed}/2 ações).`);
  }

  const sleepCountInList = actionsList.filter((a) => a === 'dormir').length;
  const relaxCountInList = actionsList.filter((a) => a === 'relaxar').length;
  const mealCountInList = actionsList.filter((a) => a === 'alimentar').length;
  if (sleepCountInList > 1) warnings.push('Dormir só pode ser feito 1× por interlúdio.');
  if (relaxCountInList > 1) warnings.push('Relaxar só pode ser feito 1× por interlúdio.');
  if (mealCountInList > 1) warnings.push('Alimentar-se só pode ser feito 1× por interlúdio.');

  const haunted = Boolean(modifiers.hasDedoDecepado && input.dedoDecepadoHaunted);
  if (haunted && (hasSleepAction || hasRelaxAction)) {
    warnings.push(
      'Dedo Decepado (1 no 1d4): assombrado pelas memórias, não recupera PV, PE, SAN ou PD neste descanso.'
    );
  }

  const pvMax = eff?.effectivePvMax ?? character.pvMax;
  const peMax = eff?.effectivePeMax ?? character.peMax;
  const sanMax = eff?.effectiveSanMax ?? character.sanMax;
  const pdMax = eff?.effectivePdMax ?? (character.pdMax ?? 1);

  let pvGain = 0;
  let peGain = 0;
  let sanGain = 0;
  let pdGain = 0;
  let pdTempGain = 0;

  // Dormir (LB p. 103 + SH p. 105)
  if (hasSleepAction && !haunted) {
    const pvMult = comfortMultiplier + nutritiousCount;
    pvGain = Math.max(1, Math.floor(baseInfo.base * pvMult));
    if (!isPdMode) {
      const peMult = comfortMultiplier + energeticCount;
      peGain = Math.max(1, Math.floor(baseInfo.base * peMult));
    }
  }

  // Relaxar (LB p. 103 + SH p. 40, 105)
  const participantsCount = Math.max(1, Math.min(10, Math.floor(input.relaxParticipants ?? 1)));
  if (hasRelaxAction && !haunted) {
    const notebookBonus = modifiers.hasNotebookOrBoardComputer ? 1 : 0;
    if (isPdMode) {
      const pdMult = comfortMultiplier + energeticCount;
      pdGain = Math.max(1, Math.floor(baseInfo.base * pdMult)) + participantsCount + notebookBonus;
    } else {
      const favoriteSanBonus = favoriteCount * 2;
      sanGain =
        Math.max(1, Math.floor(baseInfo.base * comfortMultiplier)) +
        participantsCount +
        notebookBonus +
        favoriteSanBonus;
    }
  }

  // Prato Favorito no Modo PD fornece +2 PD temporários (SH p. 105)
  if (isPdMode && favoriteCount > 0) {
    pdTempGain = favoriteCount * 2;
  }

  const currentPv = character.pvCurrent ?? 0;
  const currentPe = character.peCurrent ?? 0;
  const currentSan = character.sanCurrent ?? 0;
  const currentPd = character.pdCurrent ?? 0;
  const currentPdTemp = character.pdTemp ?? 0;

  const nextPv = pvGain > 0 ? Math.max(currentPv, Math.min(pvMax, currentPv + pvGain)) : currentPv;
  const nextPe = peGain > 0 ? Math.max(currentPe, Math.min(peMax, currentPe + peGain)) : currentPe;
  const nextSan = sanGain > 0 ? Math.max(currentSan, Math.min(sanMax, currentSan + sanGain)) : currentSan;
  const nextPd = pdGain > 0 ? Math.max(currentPd, Math.min(pdMax, currentPd + pdGain)) : currentPd;
  const nextPdTemp = currentPdTemp + pdTempGain;

  const vigCap = Math.max(1, eff?.effectiveAttributes.VIG ?? character.attributes?.VIG ?? 1);
  const intCap = Math.max(1, eff?.effectiveAttributes.INT ?? character.attributes?.INT ?? 1);
  const curExercise = character.interludeExerciseBonusCount ?? 0;
  const curRead = character.interludeReadBonusCount ?? 0;
  const nextExerciseCount = Math.min(vigCap, curExercise + exerciseCount);
  const nextReadCount = Math.min(intCap, curRead + readCount);
  const exerciseBonusGain = Math.max(0, nextExerciseCount - curExercise);
  const readBonusGain = Math.max(0, nextReadCount - curRead);

  if (exerciseCount > 0 && exerciseBonusGain < exerciseCount) {
    warnings.push(`Exercitar-se limitado ao Vigor (${vigCap}).`);
  }
  if (readCount > 0 && readBonusGain < readCount) {
    warnings.push(`Ler limitado ao Intelecto (${intCap}).`);
  }

  const exerciseDie: '+1d6' | '+1d8' = modifiers.hasTreinamentoMilitarizado ? '+1d8' : '+1d6';
  const readDie: '+1d6' = '+1d6';
  const reviewCaseBonus =
    reviewCaseCount > 0
      ? quickMealCount * 5 + (modifiers.hasQuadroInvestigacao ? 5 : 0)
      : 0;

  const patch: Partial<CharacterSheet> = {};
  if (nextPv !== currentPv) patch.pvCurrent = nextPv;
  if (!isPdMode && nextPe !== currentPe) patch.peCurrent = nextPe;
  if (!isPdMode && nextSan !== currentSan) patch.sanCurrent = nextSan;
  if (isPdMode && nextPd !== currentPd) patch.pdCurrent = nextPd;
  if (isPdMode && nextPdTemp !== currentPdTemp) patch.pdTemp = nextPdTemp;
  if (nextExerciseCount !== curExercise) patch.interludeExerciseBonusCount = nextExerciseCount;
  if (nextReadCount !== curRead) patch.interludeReadBonusCount = nextReadCount;

  if (input.clearTransientConditions) {
    patch.activeConditions = filterPersistentConditionsAfterScene(character.activeConditions);
    patch.dyingTurns = 0;
    patch.insaneTurns = 0;
    patch.dyingStabilizeCount = 0;
    patch.insaneCalmCount = 0;
  }

  if (input.resetSceneTrackers && character.sceneAmmoByAttackId) {
    const nextAmmo: Record<string, SceneAmmoTracker> = {};
    for (const [atkId, tracker] of Object.entries(character.sceneAmmoByAttackId)) {
      nextAmmo[atkId] = {
        ...tracker,
        sceneLoaded: false,
        shotsUsed: 0,
      };
    }
    patch.sceneAmmoByAttackId = nextAmmo;
  }

  const summaryLines: string[] = [];
  if (hasSleepAction) {
    if (isPdMode) {
      summaryLines.push(
        `Dormir (${effectiveComfort}): +${pvGain} PV (${currentPv} → ${nextPv}) • Modo PD: não recupera PE`
      );
    } else {
      summaryLines.push(
        `Dormir (${effectiveComfort}): +${pvGain} PV (${currentPv} → ${nextPv}), +${peGain} PE (${currentPe} → ${nextPe})`
      );
    }
  }
  if (hasRelaxAction) {
    if (isPdMode) {
      summaryLines.push(
        `Relaxar (${effectiveComfort}, ${participantsCount} part.): +${pdGain} PD (${currentPd} → ${nextPd})`
      );
    } else {
      summaryLines.push(
        `Relaxar (${effectiveComfort}, ${participantsCount} part.): +${sanGain} SAN (${currentSan} → ${nextSan})`
      );
    }
  }
  if (pdTempGain > 0) {
    summaryLines.push(`Prato Favorito (Modo PD): +${pdTempGain} PD Temporários`);
  }
  if (exerciseCount > 0) {
    summaryLines.push(
      `Exercitar-se: +${exerciseBonusGain} dado (${exerciseDie} em AGI/FOR/VIG${
        modifiers.hasTreinamentoMilitarizado ? ' ou Dano' : ''
      }) [${nextExerciseCount}/${vigCap}]`
    );
  }
  if (readCount > 0) {
    summaryLines.push(
      `Ler: +${readBonusGain} dado (${readDie} em INT/PRE) [${nextReadCount}/${intCap}]`
    );
  }
  if (maintenanceCount > 0) {
    summaryLines.push(
      `Manutenção (${maintenanceCount}×): item reparado aos PV máximos${
        input.maintenanceNote?.trim() ? ` (${input.maintenanceNote.trim()})` : ''
      }`
    );
  }
  if (reviewCaseCount > 0) {
    summaryLines.push(
      `Revisar Caso (${reviewCaseCount}×)${reviewCaseBonus > 0 ? ` com +${reviewCaseBonus} no teste` : ''}${
        input.reviewCaseNote?.trim() ? `: ${input.reviewCaseNote.trim()}` : ''
      }`
    );
  }

  return {
    isPdMode,
    isSurvivor: baseInfo.isSurvivor,
    recoveryBase: baseInfo.base,
    baseLabel: baseInfo.label,
    modifiers,
    requestedComfort: input.comfort,
    effectiveComfort,
    comfortMultiplier,
    actionsUsed,
    maxActions,
    isOverActionLimit,
    hasSleepAction,
    hasRelaxAction,
    hasMealAction,
    exerciseCount,
    readCount,
    maintenanceCount,
    reviewCaseCount,
    pvGain,
    peGain,
    sanGain,
    pdGain,
    pdTempGain,
    exerciseBonusGain,
    exerciseDie,
    readBonusGain,
    readDie,
    reviewCaseBonus,
    nextPv,
    nextPe,
    nextSan,
    nextPd,
    nextPdTemp,
    nextExerciseCount,
    nextReadCount,
    patch,
    summaryLines,
    warnings,
  };
}

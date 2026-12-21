import {
  CharacterAttributes,
  CharacterSheet,
  CharacterSkillEntry,
  CompendiumEntity,
  ParanormalElement,
} from '../types/compendium';
import { confirmAction } from './alert';

export type Character = CharacterSheet;

export interface StatIncreases {
  pvGain: number;
  peGain: number;
  sanGain: number;
  pdGain: number;
  basePv: number;
  basePe: number;
  baseSan: number;
  basePd: number;
}

export interface VitalsModifierBreakdown {
  name: string;
  value: number;
}

export interface CharacterVitalsOptions {
  className?: string;
  nex?: number;
  survivorStage?: number;
  hasSurvivorDurao?: boolean;
  attributes?: CharacterAttributes;
  origin?: string;
  useDeterminationPoints?: boolean;
  hasVitalidadeReforcada?: boolean;
  hasVitalidadeSofrida?: boolean;
  hasRacionalidadeInflexivel?: boolean;
  hasTanqueDeGuerra?: boolean;
  hasEncararAMorte?: boolean;
  hasEncararAMorteAffinity?: boolean;
  hasSangueDeFerro?: boolean;
  hasSangueDeFerroAffinity?: boolean;
  hasPotencialAprimorado?: boolean;
  hasPotencialAprimoradoAffinity?: boolean;
  hasVontadeInabalavel?: boolean;
  hasCombatenteEsforcado?: boolean;
  hasCascaGrossa?: boolean;
  hasDesgarrado?: boolean;
  hasUniversitario?: boolean;
  hasVitima?: boolean;
  hasCultistaArrependido?: boolean;
  hasExCarcacaVermelha?: boolean;
  hasMergulhador?: boolean;
  hasPersonalidadeEsoterica?: boolean;
  hasAdaptacaoClimatica?: boolean;
  hasReflexosDefensivos?: boolean;
  hasPrecognicao?: boolean;
  hasVisaoDoOculto?: boolean;
  hasEspreitarDaBesta?: boolean;
  hasEspreitarDaBestaAffinity?: boolean;
  hasSensitivo?: boolean;
  hasPolicial?: boolean;
  hasEspecialistaProtecaoLeve?: boolean;
  hasMuitoSorrateiro?: boolean;
  hasBibliotecarioForcaDoSaber?: boolean;
  bibliotecarioIntAlreadyApplied?: boolean;
  transcendedCount?: number;
  monstruosoVariant?: 'combatente' | 'especialista' | 'ocultista' | null;
  monstruosoAffinity?: ParanormalElement;
  hasMonstruosoPeSwap?: boolean;
  monstruosoPeAttrKey?: keyof CharacterAttributes;
  hasMonstruosoDtSwap?: boolean;
  isMonstruoso99?: boolean;
  monstruosoMortePvBonus?: boolean;
}

export interface CharacterVitalsResult {
  pvMax: number;
  peMax: number;
  sanMax: number;
  pdMax: number;
  peRound: number;
  dtRituals: number;
  defense: number;
  defenseBonusFromPowers?: number;
  skillBonuses: Record<string, number>;
  breakdown: {
    basePv: number;
    basePe: number;
    baseSan: number;
    basePd: number;
    pvFromNex: number;
    peFromNex: number;
    sanFromNex: number;
    pdFromNex: number;
    pvBonuses: VitalsModifierBreakdown[];
    peBonuses: VitalsModifierBreakdown[];
    sanBonuses: VitalsModifierBreakdown[];
    pdBonuses: VitalsModifierBreakdown[];
    skillBonusesList: Array<{ skill: string; bonus: number; source: string }>;
  };
}

export function isUsingDeterminationPoints(
  char?: Pick<CharacterSheet, 'useDeterminationPoints'> | null
): boolean {
  return Boolean(char?.useDeterminationPoints);
}

export function getEffortResourceLabel(
  char?: Pick<CharacterSheet, 'useDeterminationPoints'> | null
): 'PD' | 'PE' {
  return char?.useDeterminationPoints ? 'PD' : 'PE';
}

export function getEffortCurrent(
  char?: Pick<CharacterSheet, 'useDeterminationPoints' | 'peCurrent' | 'pdCurrent'> | null
): number {
  if (!char) return 0;
  return char.useDeterminationPoints ? (char.pdCurrent ?? 0) : (char.peCurrent ?? 0);
}

export function getEffortMax(
  char?: Pick<CharacterSheet, 'useDeterminationPoints' | 'peMax' | 'pdMax'> | null
): number {
  if (!char) return 1;
  return char.useDeterminationPoints ? (char.pdMax ?? 1) : (char.peMax ?? 1);
}

export function getEffortTemp(
  char?: Pick<CharacterSheet, 'useDeterminationPoints' | 'peTemp' | 'pdTemp'> | null
): number {
  if (!char) return 0;
  return char.useDeterminationPoints ? (char.pdTemp ?? 0) : (char.peTemp ?? 0);
}

export type AgentRank =
  | 'Recruta'
  | 'Operador'
  | 'Agente Especial'
  | 'Oficial de Operações'
  | 'Agente de Elite';

export const RANK_ITEM_LIMITS = {
  Civil: { cat1: 1, cat2: 0, cat3: 0, cat4: 0, credit: 'Baixo' as const },
  Recruta: { cat1: 2, cat2: 0, cat3: 0, cat4: 0, credit: 'Baixo' as const },
  Operador: { cat1: 3, cat2: 1, cat3: 0, cat4: 0, credit: 'Médio' as const },
  'Agente Especial': { cat1: 3, cat2: 2, cat3: 1, cat4: 0, credit: 'Médio' as const },
  'Oficial de Operações': { cat1: 3, cat2: 3, cat3: 2, cat4: 1, credit: 'Alto' as const },
  'Agente de Elite': { cat1: 3, cat2: 3, cat3: 3, cat4: 2, credit: 'Ilimitado' as const },
} as const;

export interface SkillDefinition {
  name: string;
  attr: keyof CharacterAttributes;
  trainedOnly?: boolean;
  armorPenalty?: boolean;
  requiresKit?: boolean;
}

export const OFFICIAL_SKILLS_LIST: SkillDefinition[] = [
  { name: 'Acrobacia', attr: 'AGI', armorPenalty: true },
  { name: 'Adestramento', attr: 'PRE', trainedOnly: true },
  { name: 'Artes', attr: 'PRE', trainedOnly: true },
  { name: 'Atletismo', attr: 'FOR' },
  { name: 'Atualidades', attr: 'INT' },
  { name: 'Ciências', attr: 'INT', trainedOnly: true },
  { name: 'Crime', attr: 'AGI', trainedOnly: true, armorPenalty: true, requiresKit: true },
  { name: 'Diplomacia', attr: 'PRE' },
  { name: 'Enganação', attr: 'PRE', requiresKit: true },
  { name: 'Fortitude', attr: 'VIG' },
  { name: 'Furtividade', attr: 'AGI', armorPenalty: true },
  { name: 'Iniciativa', attr: 'AGI' },
  { name: 'Intimidação', attr: 'PRE' },
  { name: 'Intuição', attr: 'PRE' },
  { name: 'Investigação', attr: 'INT' },
  { name: 'Luta', attr: 'FOR' },
  { name: 'Medicina', attr: 'INT', requiresKit: true },
  { name: 'Ocultismo', attr: 'INT', trainedOnly: true },
  { name: 'Percepção', attr: 'PRE' },
  { name: 'Pilotagem', attr: 'AGI', trainedOnly: true },
  { name: 'Pontaria', attr: 'AGI' },
  { name: 'Profissão', attr: 'INT', trainedOnly: true },
  { name: 'Reflexos', attr: 'AGI' },
  { name: 'Religião', attr: 'PRE', trainedOnly: true },
  { name: 'Sobrevivência', attr: 'INT' },
  { name: 'Tática', attr: 'INT', trainedOnly: true },
  { name: 'Tecnologia', attr: 'INT', trainedOnly: true, requiresKit: true },
  { name: 'Vontade', attr: 'PRE' },
];

export interface NexMilestone {
  nex: number;
  title: string;
  description: string;
  needsTrackChoice?: boolean;
  needsClassPower?: boolean;
  canTranscend?: boolean;
  isTranscendRuleActive?: boolean;
  canTranscendSeparately?: boolean; // Regra opcional: em marcos de classe oficiais, ganha poder de classe E pode transcender separadamente
  onlyParanormal?: boolean; // Regra opcional: nesta subida SÓ é permitido escolher Poder Paranormal (não pode ser poder de classe)
  needsAttributeIncrease?: boolean;
  needsSkillTrainingIncrease?: boolean; // promotion to Veterano (+10) or Expert (+15)
  skillTrainingTargetDegree?: 10 | 15;
  skillTrainingQuota?: number;
  needsAffinityChoice?: boolean;
  needsRitualChoice?: boolean;
  ritualChoicesCount?: number;
  maxRitualCircle?: number;
  trackAbility?: { title: string; description: string };
  classAbilityUpgrade?: string;
  recommendedRank?: AgentRank;
}

/**
 * Retorna a quantidade de passos de 5% de NEX para escalonamento de vitais.
 * - NEX 0% = 0 passos (para habilidades que escalam a cada 5% de NEX)
 * - NEX 5% = 1 passo
 * - NEX 10% = 2 passos ... NEX 50% = 10 passos ... NEX 99% = 20 passos (20º patamar / nível 20)
 */
export function getStepCount(nex: number): number {
  if (nex <= 0) return 0;
  if (nex >= 99) return 20;
  return Math.max(1, Math.floor(nex / 5));
}

/**
 * Retorna a quantidade de passos de 10% de NEX (usado por Vontade Inabalável).
 * - NEX 0% e 5% = 0 passos
 * - NEX 10% = 1 passo ... NEX 20% = 2 passos ... NEX 50% = 5 passos ... NEX 99% = 10 passos
 */
export function getTenPercentStepCount(nex: number): number {
  if (nex < 10) return 0;
  if (nex >= 99) return 10;
  return Math.floor(nex / 10);
}

export function isSurvivorClass(className?: string | null): boolean {
  return Boolean((className || '').toLowerCase().includes('sobrevivente'));
}

export function getSurvivorStage(
  character?: Pick<CharacterSheet, 'survivorStage' | 'nex'> | null
): number {
  if (character?.survivorStage && character.survivorStage >= 1) {
    return Math.min(5, Math.max(1, Math.floor(character.survivorStage)));
  }
  return 1;
}

export function isPossuidoTrack(trackIdOrName?: string | null): boolean {
  const norm = (trackIdOrName || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  return norm.includes('possuido');
}

/**
 * Calcula a reserva máxima de Pontos de Possessão (PP) para a trilha Possuído (SaH p. 29):
 * PP = 3 + 2 * quantidade de vezes que possui o poder Transcender.
 */
export function getPossuidoMaxPp(
  character?: Pick<CharacterSheet, 'trackId' | 'entityIds' | 'abilities' | 'transcendedCount'> | null,
  trackName?: string
): number {
  if (!character) return 0;
  if (!isPossuidoTrack(character.trackId) && !isPossuidoTrack(trackName)) {
    return 0;
  }
  const entityTranscenderCount = (character.entityIds || []).filter((id) =>
    id.toLowerCase().includes('transcender')
  ).length;
  const abilityTranscenderCount = (character.abilities || []).filter((ab) =>
    (ab.name || '').toLowerCase().includes('transcender')
  ).length;
  const transcenderCount = Math.max(
    entityTranscenderCount,
    abilityTranscenderCount,
    character.transcendedCount || 0
  );
  return 3 + 2 * transcenderCount;
}

/**
 * Verifica se o personagem possui Lâmina Maldita (Lâmina Paranormal NEX >= 10% ou habilidade explícita).
 */
export function hasLaminaMaldita(
  character?: Pick<CharacterSheet, 'trackId' | 'nex' | 'abilities' | 'entityIds'> | null,
  trackName?: string,
  getEntityById?: (id: string) => CompendiumEntity | undefined
): boolean {
  if (!character) return false;
  const norm = (s?: string | null) =>
    (s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/_/g, ' ');
  const nex = character.nex ?? 5;
  const trackText = norm(`${character.trackId || ''} ${trackName || ''}`);
  if (trackText.includes('lamina paranormal') && nex >= 10) {
    return true;
  }
  if (
    (character.abilities || []).some((ab) =>
      norm(`${ab.name} ${ab.description || ''}`).includes('lamina maldita')
    )
  ) {
    return true;
  }
  return (character.entityIds || []).some((id) => {
    const ent = getEntityById ? getEntityById(id) : undefined;
    const text = norm(`${id} ${ent?.name || ''} ${ent?.description || ''}`);
    return text.includes('lamina maldita') || (text.includes('lamina paranormal') && nex >= 10);
  });
}

function resolvePeAttrValue(
  attrs: CharacterAttributes,
  options?: Partial<CharacterVitalsOptions>
): number {
  if (options?.hasRacionalidadeInflexivel && options?.monstruosoPeAttrKey) {
    return Math.max(attrs.INT, attrs[options.monstruosoPeAttrKey]);
  }
  if (options?.monstruosoPeAttrKey) {
    return attrs[options.monstruosoPeAttrKey];
  }
  return options?.hasRacionalidadeInflexivel ? attrs.INT : attrs.PRE;
}

/**
 * Calcula os ganhos de PV, PE e SAN para um avanço de 5% de NEX.
 * Suporta modificadores opcionais por patamar (Desgarrado, Universitário, Vítima, etc.).
 */
export function calculateStatIncreases(
  className: string,
  attrs: CharacterAttributes,
  options?: Partial<CharacterVitalsOptions>
): StatIncreases {
  const norm = (className || '').toLowerCase();
  const peAttr = resolvePeAttrValue(attrs, options);
  let basePv = 3;
  let basePe = 3;
  let baseSan = 4;
  let basePd = 4;
  let pvGain = Math.max(1, 3 + attrs.VIG);
  let peGain = Math.max(1, 3 + peAttr);
  let sanGain = 4;
  let pdGain = Math.max(1, 4 + peAttr);

  if (norm.includes('combatente')) {
    basePv = 4;
    basePe = 2;
    baseSan = 3;
    basePd = 3;
    pvGain = Math.max(1, 4 + attrs.VIG);
    peGain = Math.max(1, 2 + peAttr);
    sanGain = 3;
    pdGain = Math.max(1, 3 + peAttr);
  } else if (norm.includes('ocultista')) {
    basePv = 2;
    basePe = 4;
    baseSan = 5;
    basePd = 5;
    pvGain = Math.max(1, 2 + attrs.VIG);
    peGain = Math.max(1, 4 + peAttr);
    sanGain = 5;
    pdGain = Math.max(1, 5 + peAttr);
  } else if (norm.includes('sobrevivente')) {
    basePv = 2;
    basePe = 1;
    baseSan = 2;
    basePd = 2;
    pvGain = 2;
    peGain = 1;
    sanGain = 2;
    pdGain = 2;
  }

  if (options) {
    if (options.hasVitalidadeSofrida) {
      basePv = 6;
      pvGain = Math.max(1, 6 + attrs.VIG);
    }
    if (options.hasDesgarrado) pvGain += 1;
    if (options.hasCascaGrossa) pvGain += 1;
    if (options.hasVitalidadeReforcada) pvGain += 1;
    if (options.hasSangueDeFerro) pvGain += 2;
    if (options.hasUniversitario) {
      const targetNex = (options as { targetNex?: number }).targetNex;
      const grantsOddNexPe =
        targetNex === undefined
          ? true
          : targetNex >= 15 && targetNex <= 95 && targetNex % 10 === 5;
      if (grantsOddNexPe) {
        peGain += 1;
        pdGain += 1;
      }
    }
    if (options.hasCombatenteEsforcado) {
      peGain += 1;
      pdGain += 1;
    }
    if (options.hasPotencialAprimorado) {
      const potBonus = options.hasPotencialAprimoradoAffinity ? 2 : 1;
      peGain += potBonus;
      pdGain += potBonus;
    }
    if (options.hasVitima) sanGain += 1;
  }

  return {
    pvGain,
    peGain,
    sanGain,
    pdGain,
    basePv,
    basePe,
    baseSan,
    basePd,
  };
}

/**
 * Calcula o escalonamento total canônico de PV, PE e SAN de um agente conforme seu NEX,
 * classe, atributos, origem e poderes especiais:
 * - Vitalidade Reforçada: +1 PV para cada 5% de NEX e +2 em Fortitude.
 * - Sangue de Ferro: +2 PV por 5% de NEX (com afinidade: +3 PV por 5% de NEX e +5 em Fortitude).
 * - Potencial Aprimorado: +1 PE por nível/passo de NEX (com afinidade: +2 PE por nível/passo).
 * - Vontade Inabalável: +1 PE para cada 10% de NEX e +2 em Vontade.
 * - Desgarrado (Calejado): +1 PV para cada 5% de NEX.
 * - Universitário (Dedicação): +1 PE para cada 5% de NEX e +1 limite de PE por turno.
 * - Vítima (Cicatrizes Psicológicas): +1 SAN para cada 5% de NEX.
 * - Cultista Arrependido: metade da SAN inicial (-Math.floor(baseSan / 2)).
 */
export function calculateMaxStats(
  className: string,
  nex: number,
  attrs: CharacterAttributes,
  options?: Partial<CharacterVitalsOptions>
): CharacterVitalsResult {
  const normClass = (className || '').toLowerCase();
  const isSobrevivente = normClass.includes('sobrevivente');
  const isCombatente = normClass.includes('combatente');
  const isOcultista = normClass.includes('ocultista');

  // Quantidade de passos de 5% e 10%
  const nexSteps = getStepCount(nex);
  const tenPercentSteps = getTenPercentStepCount(nex);

  // Níveis extras além da base de NEX 5% (ou estágio 1)
  const totalLevels = nex <= 0 ? 1 : nex >= 99 ? 20 : Math.max(1, Math.floor(nex / 5));
  const extraAdvances = Math.max(0, totalLevels - 1);

  const peAttr = resolvePeAttrValue(attrs, options);

  let basePv = 16 + attrs.VIG;
  let pvPerLevel = Math.max(1, 3 + attrs.VIG);
  let basePe = 3 + peAttr;
  let pePerLevel = Math.max(1, 3 + peAttr);
  let baseSan = 16;
  let sanPerLevel = 4;
  let basePd = 8 + peAttr;
  let pdPerLevel = Math.max(1, 4 + peAttr);
  let survivorStage = 1;

  if (isCombatente) {
    basePv = 20 + attrs.VIG;
    pvPerLevel = Math.max(1, 4 + attrs.VIG);
    basePe = 2 + peAttr;
    pePerLevel = Math.max(1, 2 + peAttr);
    baseSan = 12;
    sanPerLevel = 3;
    basePd = 6 + peAttr;
    pdPerLevel = Math.max(1, 3 + peAttr);
  } else if (isOcultista) {
    basePv = 12 + attrs.VIG;
    pvPerLevel = Math.max(1, 2 + attrs.VIG);
    basePe = 4 + peAttr;
    pePerLevel = Math.max(1, 4 + peAttr);
    baseSan = 20;
    sanPerLevel = 5;
    basePd = 10 + peAttr;
    pdPerLevel = Math.max(1, 5 + peAttr);
  } else if (isSobrevivente) {
    survivorStage = options?.survivorStage
      ? Math.min(5, Math.max(1, Math.floor(options.survivorStage)))
      : 1;
    basePv = 8 + attrs.VIG;
    pvPerLevel = 2;
    basePe = 2 + peAttr;
    pePerLevel = 1;
    baseSan = 8;
    sanPerLevel = 2;
    basePd = 4 + peAttr;
    pdPerLevel = 2;
  }

  if (options?.hasVitalidadeSofrida) {
    basePv = 24 + attrs.VIG;
    pvPerLevel = Math.max(1, 6 + attrs.VIG);
  }

  const actualExtraAdvances = isSobrevivente ? Math.max(0, survivorStage - 1) : extraAdvances;

  const pvFromNex = actualExtraAdvances * pvPerLevel;
  const peFromNex = actualExtraAdvances * pePerLevel;
  let sanFromNex = actualExtraAdvances * sanPerLevel;
  const pdFromNex = actualExtraAdvances * pdPerLevel;

  // Desconto de Sanidade de avanços em que o agente Transcendeu
  if (options?.transcendedCount && options.transcendedCount > 0) {
    sanFromNex = Math.max(0, sanFromNex - options.transcendedCount * sanPerLevel);
  }

  // Origens
  const normOrigin = (options?.origin || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/_/g, ' ');
  const hasDesgarrado =
    options?.hasDesgarrado ??
    (normOrigin.includes('desgarrado') || normOrigin.includes('calejado'));
  const hasUniversitario =
    options?.hasUniversitario ??
    (normOrigin.includes('universit') || normOrigin.includes('dedica'));
  const hasVitima =
    options?.hasVitima ??
    (normOrigin.includes('vitima') || normOrigin.includes('cicatrizes'));
  const hasCultistaArrependido =
    options?.hasCultistaArrependido ??
    (normOrigin.includes('cultista') || normOrigin.includes('tracos'));
  const hasExCarcacaVermelha =
    options?.hasExCarcacaVermelha ??
    (normOrigin.includes('ex-carcaca vermelha') ||
      normOrigin.includes('ex carcaca vermelha') ||
      normOrigin.includes('metal e sangue'));
  const hasMergulhador =
    options?.hasMergulhador ??
    (normOrigin.includes('mergulhador') || normOrigin.includes('folego de nadador'));
  const hasPolicial =
    options?.hasPolicial ??
    (normOrigin.includes('policial') || normOrigin.includes('patrulha'));

  // Poderes
  const hasVitalidadeReforcada = Boolean(options?.hasVitalidadeReforcada);
  const hasSangueDeFerro = Boolean(options?.hasSangueDeFerro);
  const hasSangueDeFerroAffinity = Boolean(options?.hasSangueDeFerroAffinity);
  const hasPotencialAprimorado = Boolean(options?.hasPotencialAprimorado);
  const hasPotencialAprimoradoAffinity = Boolean(options?.hasPotencialAprimoradoAffinity);
  const hasVontadeInabalavel = Boolean(options?.hasVontadeInabalavel);
  const hasCombatenteEsforcado = Boolean(options?.hasCombatenteEsforcado);
  const hasCascaGrossa = Boolean(options?.hasCascaGrossa);
  const hasPersonalidadeEsoterica = Boolean(options?.hasPersonalidadeEsoterica);
  const hasAdaptacaoClimatica = Boolean(options?.hasAdaptacaoClimatica);
  const hasReflexosDefensivos = Boolean(options?.hasReflexosDefensivos);
  const hasPrecognicao = Boolean(options?.hasPrecognicao);
  const hasVisaoDoOculto = Boolean(options?.hasVisaoDoOculto);
  const hasEspreitarDaBesta = Boolean(options?.hasEspreitarDaBesta);
  const hasEspreitarDaBestaAffinity = Boolean(options?.hasEspreitarDaBestaAffinity);
  const hasSensitivo = Boolean(options?.hasSensitivo);
  const hasEspecialistaProtecaoLeve = Boolean(options?.hasEspecialistaProtecaoLeve);
  const hasMuitoSorrateiro = Boolean(options?.hasMuitoSorrateiro);
  const hasBibliotecarioForcaDoSaber = Boolean(options?.hasBibliotecarioForcaDoSaber);

  const pvBonuses: VitalsModifierBreakdown[] = [];
  const peBonuses: VitalsModifierBreakdown[] = [];
  const sanBonuses: VitalsModifierBreakdown[] = [];
  const skillBonusesList: Array<{ skill: string; bonus: number; source: string }> = [];
  const skillBonuses: Record<string, number> = {};
  let defenseBonusFromPowers = 0;

  // 1. Vitalidade Reforçada: +1 PV para cada 5% de NEX e +2 em Fortitude
  if (hasVitalidadeReforcada) {
    const val = nexSteps * 1;
    pvBonuses.push({ name: 'Vitalidade Reforçada', value: val });
    skillBonusesList.push({ skill: 'Fortitude', bonus: 2, source: 'Vitalidade Reforçada' });
    skillBonuses['Fortitude'] = (skillBonuses['Fortitude'] || 0) + 2;
  }

  // 2. Sangue de Ferro: +2 PV por 5% de NEX (com afinidade: mantém +2 PV/NEX, +5 em Fortitude e imune a venenos/doenças)
  if (hasSangueDeFerro) {
    const val = nexSteps * 2;
    pvBonuses.push({
      name: hasSangueDeFerroAffinity ? 'Sangue de Ferro (Afinidade)' : 'Sangue de Ferro',
      value: val,
    });
    if (hasSangueDeFerroAffinity) {
      skillBonusesList.push({ skill: 'Fortitude', bonus: 5, source: 'Sangue de Ferro (Afinidade)' });
      skillBonuses['Fortitude'] = (skillBonuses['Fortitude'] || 0) + 5;
    }
  }

  // 3. Casca Grossa: +1 PV por 5% de NEX
  if (hasCascaGrossa) {
    const val = nexSteps * 1;
    pvBonuses.push({ name: 'Casca Grossa', value: val });
  }

  // 4. Desgarrado: +1 PV para cada 5% de NEX
  if (hasDesgarrado) {
    const val = nexSteps * 1;
    pvBonuses.push({ name: 'Desgarrado (Calejado)', value: val });
  }

  // 5. Mergulhador: +5 PV fixos
  if (hasMergulhador) {
    pvBonuses.push({ name: 'Mergulhador', value: 5 });
  }

  // 5.1. Durão (Trilha de Sobrevivente - SH p. 32): +4 PV no 2º estágio e +2 PV adicionais no 3º estágio
  if (options?.hasSurvivorDurao) {
    if (isSobrevivente) {
      if (survivorStage >= 2) {
        pvBonuses.push({ name: 'Durão', value: survivorStage >= 3 ? 6 : 4 });
      }
    } else {
      pvBonuses.push({ name: 'Durão', value: options?.survivorStage === 2 ? 4 : 6 });
    }
  }

  // 6. Potencial Aprimorado: +1 PE por nível/passo de NEX (com afinidade: +2 PE)
  if (hasPotencialAprimorado) {
    const perStep = hasPotencialAprimoradoAffinity ? 2 : 1;
    const val = nexSteps * perStep;
    peBonuses.push({
      name: hasPotencialAprimoradoAffinity ? 'Potencial Aprimorado (Afinidade)' : 'Potencial Aprimorado',
      value: val,
    });
  }

  // 7. Vontade Inabalável: +1 PE para cada 10% de NEX e +2 em Vontade
  if (hasVontadeInabalavel) {
    const val = tenPercentSteps * 1;
    peBonuses.push({ name: 'Vontade Inabalável', value: val });
    skillBonusesList.push({ skill: 'Vontade', bonus: 2, source: 'Vontade Inabalável' });
    skillBonuses['Vontade'] = (skillBonuses['Vontade'] || 0) + 2;
  }

  // 8. Combatente Esforçado: +1 PE por 5% de NEX
  if (hasCombatenteEsforcado) {
    const val = nexSteps * 1;
    peBonuses.push({ name: 'Combatente Esforçado', value: val });
  }

  // 9. Universitário (LB p. 31): +1 PE inicial (5% NEX) e +1 PE adicional apenas em NEX ímpares (15, 25, ..., 95 -> +10 em 99%) + +1 limite PE/turno
  if (hasUniversitario) {
    const val = 1 + Math.floor(Math.max(0, nexSteps - 1) / 2);
    peBonuses.push({ name: 'Universitário (Dedicação)', value: val });
  }

  // 10. Personalidade Esotérica: +3 PE fixos
  if (hasPersonalidadeEsoterica) {
    peBonuses.push({ name: 'Personalidade Esotérica', value: 3 });
  }

  // 10.1 Bibliotecário 99% (A Força do Saber - SH p. 25): +1 INT e soma esse INT efetivo no total de PE
  if (hasBibliotecarioForcaDoSaber) {
    const effectiveBibInt = Math.max(
      0,
      (attrs.INT ?? 0) + (options?.bibliotecarioIntAlreadyApplied ? 0 : 1)
    );
    if (effectiveBibInt > 0) {
      peBonuses.push({ name: 'Bibliotecário (A Força do Saber)', value: effectiveBibInt });
    }
  }

  // 11. Vítima: +1 SAN para cada 5% de NEX
  if (hasVitima) {
    const val = nexSteps * 1;
    sanBonuses.push({ name: 'Vítima (Cicatrizes Psicológicas)', value: val });
  }

  // 12. Cultista Arrependido: metade da Sanidade inicial normal (Livro Base p. 28)
  if (hasCultistaArrependido) {
    sanBonuses.push({ name: 'Cultista Arrependido', value: -Math.floor(baseSan / 2) });
  }

  // 12B. Ex-Carcaça Vermelha (Metal e Sangue — AS #11, p. 111): -2 SAN permanente
  if (hasExCarcacaVermelha) {
    sanBonuses.push({ name: 'Ex-Carcaça Vermelha (Metal e Sangue)', value: -2 });
  }

  // 13. Adaptação Climática: +2 em Fortitude
  if (hasAdaptacaoClimatica) {
    skillBonusesList.push({ skill: 'Fortitude', bonus: 2, source: 'Adaptação Climática' });
    skillBonuses['Fortitude'] = (skillBonuses['Fortitude'] || 0) + 2;
  }

  // 14. Reflexos Defensivos: +2 em Defesa e +2 em testes de resistência (Fortitude, Reflexos, Vontade)
  if (hasReflexosDefensivos) {
    defenseBonusFromPowers += 2;
    ['Fortitude', 'Reflexos', 'Vontade'].forEach((sk) => {
      skillBonusesList.push({ skill: sk, bonus: 2, source: 'Reflexos Defensivos' });
      skillBonuses[sk] = (skillBonuses[sk] || 0) + 2;
    });
  }

  // 15. Precognição: +2 em Defesa e +2 em testes de resistência (Fortitude, Reflexos, Vontade)
  if (hasPrecognicao) {
    defenseBonusFromPowers += 2;
    ['Fortitude', 'Reflexos', 'Vontade'].forEach((sk) => {
      skillBonusesList.push({ skill: sk, bonus: 2, source: 'Precognição' });
      skillBonuses[sk] = (skillBonuses[sk] || 0) + 2;
    });
  }

  // 16. Visão do Oculto: +5 em Percepção
  if (hasVisaoDoOculto) {
    skillBonusesList.push({ skill: 'Percepção', bonus: 5, source: 'Visão do Oculto' });
    skillBonuses['Percepção'] = (skillBonuses['Percepção'] || 0) + 5;
  }

  // 17. Espreitar da Besta: +5 em Furtividade (+10 com Afinidade)
  if (hasEspreitarDaBesta) {
    const val = hasEspreitarDaBestaAffinity ? 10 : 5;
    const src = hasEspreitarDaBestaAffinity ? 'Espreitar da Besta (Afinidade)' : 'Espreitar da Besta';
    skillBonusesList.push({ skill: 'Furtividade', bonus: val, source: src });
    skillBonuses['Furtividade'] = (skillBonuses['Furtividade'] || 0) + val;
  }

  // 18. Sensitivo: +5 em Diplomacia, Intimidação e Intuição
  if (hasSensitivo) {
    ['Diplomacia', 'Intimidação', 'Intuição'].forEach((sk) => {
      skillBonusesList.push({ skill: sk, bonus: 5, source: 'Sensitivo' });
      skillBonuses[sk] = (skillBonuses[sk] || 0) + 5;
    });
  }

  // 19. Policial (Patrulha): +2 em Defesa
  if (hasPolicial) {
    defenseBonusFromPowers += 2;
  }

  // 20. Especialista em Proteção Leve: +2 na Defesa e +2 em Reflexos quando usando proteção leve
  if (hasEspecialistaProtecaoLeve) {
    defenseBonusFromPowers += 2;
    skillBonusesList.push({ skill: 'Reflexos', bonus: 2, source: 'Especialista em Proteção Leve' });
    skillBonuses['Reflexos'] = (skillBonuses['Reflexos'] || 0) + 2;
  }

  // 21. Muito Sorrateiro: +3 em Furtividade
  if (hasMuitoSorrateiro) {
    skillBonusesList.push({ skill: 'Furtividade', bonus: 3, source: 'Muito Sorrateiro' });
    skillBonuses['Furtividade'] = (skillBonuses['Furtividade'] || 0) + 3;
  }

  // 22. Tanque de Guerra: +2 na Defesa quando usando proteção pesada
  if (options?.hasTanqueDeGuerra) {
    defenseBonusFromPowers += 2;
  }

  // 23. Monstruoso (Combatente - SaH p. 18): Morte soma FOR nos PV máximos
  if (options?.monstruosoMortePvBonus && attrs.FOR) {
    pvBonuses.push({ name: 'Ser Amaldiçoado (Morte)', value: attrs.FOR });
  }

  const totalPvBonuses = pvBonuses.reduce((acc, b) => acc + b.value, 0);
  const totalPeBonuses = peBonuses.reduce((acc, b) => acc + b.value, 0);
  const totalSanBonuses = sanBonuses.reduce((acc, b) => acc + b.value, 0);
  // Sobrevivendo ao Horror p. 105: todos os efeitos relacionados a PE aplicam-se diretamente a PD
  // (Vítima/Cicatrizes Psicológicas deixa de dar bônus numérico e passa a conceder +1d20 em Vontade contra medo)
  const pdBonuses: VitalsModifierBreakdown[] = peBonuses.map((b) => ({ ...b }));
  const totalPdBonuses = pdBonuses.reduce((acc, b) => acc + b.value, 0);

  const pvMax = Math.max(1, basePv + pvFromNex + totalPvBonuses);
  const peMax = Math.max(1, basePe + peFromNex + totalPeBonuses);
  const sanMax = options?.isMonstruoso99
    ? 1
    : Math.max(1, baseSan + sanFromNex + totalSanBonuses);
  const pdMax = Math.max(1, basePd + pdFromNex + totalPdBonuses);

  const basePeRound = isSobrevivente ? 1 : getPeRoundLimit(nex);
  let peRound = basePeRound;
  if (hasUniversitario) {
    peRound += 1;
  }
  if (options?.hasEncararAMorte) {
    peRound += options.hasEncararAMorteAffinity ? 3 : 1;
  }
  const dtAttr =
    options?.hasMonstruosoDtSwap && options?.monstruosoPeAttrKey
      ? attrs[options.monstruosoPeAttrKey]
      : attrs.PRE;
  // LB p. 31 / p. 116: Universitário e Encarar a Morte aumentam PE por turno, sem afetar DT de efeitos
  const dtRituals = 10 + basePeRound + dtAttr;
  const defense = 10 + attrs.AGI;

  return {
    pvMax,
    peMax,
    sanMax,
    pdMax,
    peRound,
    dtRituals,
    defense,
    defenseBonusFromPowers,
    skillBonuses,
    breakdown: {
      basePv,
      basePe,
      baseSan,
      basePd,
      pvFromNex,
      peFromNex,
      sanFromNex,
      pdFromNex,
      pvBonuses,
      peBonuses,
      sanBonuses,
      pdBonuses,
      skillBonusesList,
    },
  };
}

/**
 * Inspeciona a ficha de um personagem e detecta automaticamente modificadores de vitais
 * presentes em sua origem, poderes, habilidades e afinidade paranormal.
 */
export function detectVitalsModifiers(
  character: CharacterSheet,
  getEntityById?: (id: string) => CompendiumEntity | undefined
): CharacterVitalsOptions {
  const norm = (s?: string) =>
    (s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/_/g, ' ');

  const originEnt = getEntityById && character.originId ? getEntityById(character.originId) : null;
  const originStr = norm(character.originId) + ' ' + norm(originEnt?.name);

  let hasDesgarrado = originStr.includes('desgarrado') || originStr.includes('calejado');
  let hasUniversitario = originStr.includes('universit') || originStr.includes('dedica');
  let hasVitima = originStr.includes('vitima') || originStr.includes('cicatrizes');
  let hasCultistaArrependido = originStr.includes('cultista') || originStr.includes('tracos');
  let hasExCarcacaVermelha =
    originStr.includes('ex-carcaca vermelha') ||
    originStr.includes('ex carcaca vermelha') ||
    originStr.includes('metal e sangue');
  let hasMergulhador = originStr.includes('mergulhador') || originStr.includes('folego de nadador');
  let hasPolicial = originStr.includes('policial') || originStr.includes('patrulha');

  let hasVitalidadeReforcada = false;
  let hasVitalidadeSofrida = false;
  let hasRacionalidadeInflexivel = false;
  let hasTanqueDeGuerraPower = false;
  let hasEncararAMorte = false;
  let hasEncararAMorteAffinity = false;
  let hasSangueDeFerro = false;
  let hasSangueDeFerroAffinity = false;
  let hasPotencialAprimorado = false;
  let hasPotencialAprimoradoAffinity = false;
  let hasVontadeInabalavel = false;
  let hasCombatenteEsforcado = false;
  let hasCascaGrossa = false;
  let hasPersonalidadeEsoterica = false;
  let hasAdaptacaoClimatica = false;
  let hasReflexosDefensivos = false;
  let hasPrecognicao = false;
  let hasVisaoDoOculto = false;
  let hasEspreitarDaBesta = false;
  let hasEspreitarDaBestaAffinity = false;
  let hasSensitivo = false;
  let hasEspecialistaProtecaoLevePower = false;
  let hasMuitoSorrateiro = false;
  let hasSurvivorDurao = false;
  let hasBibliotecarioForcaDoSaber = false;

  const checkTextForPowers = (name: string, desc: string) => {
    const n = norm(name);
    const nDash = n.replace(/[–—]/g, '-');
    const d = norm(desc);

    if (n.includes('calejado') || d.includes('calejado') || n.includes('desgarrado')) {
      hasDesgarrado = true;
    }
    if (n.includes('dedica') || d.includes('dedica') || n.includes('universit')) {
      hasUniversitario = true;
    }
    if (n.includes('cicatrizes') || d.includes('cicatrizes') || n.includes('vitima')) {
      hasVitima = true;
    }
    if (n.includes('tracos do outro lado') || d.includes('tracos do outro lado') || n.includes('cultista')) {
      hasCultistaArrependido = true;
    }
    if (
      n.includes('metal e sangue') ||
      d.includes('metal e sangue') ||
      n.includes('ex-carcaca vermelha') ||
      n.includes('ex carcaca vermelha')
    ) {
      hasExCarcacaVermelha = true;
    }
    if (n.includes('mergulhador') || n.includes('folego de nadador') || d.includes('folego de nadador')) {
      hasMergulhador = true;
    }
    if (n.includes('patrulha') || n === 'policial') {
      hasPolicial = true;
    }

    if (n.includes('vitalidade reforcada')) {
      hasVitalidadeReforcada = true;
    }
    if (n.includes('vitalidade sofrida')) {
      hasVitalidadeSofrida = true;
    }
    if (n.includes('racionalidade inflexivel')) {
      hasRacionalidadeInflexivel = true;
    }
    if (n.includes('tanque de guerra')) {
      hasTanqueDeGuerraPower = true;
    }
    if (n.includes('encarar a morte')) {
      hasEncararAMorte = true;
      if (
        n.includes('afinidade') ||
        (character.affinity === 'Morte' && (character.nex ?? 0) >= 50)
      ) {
        hasEncararAMorteAffinity = true;
      }
    }
    if (n.includes('sangue de ferro')) {
      hasSangueDeFerro = true;
      if (
        n.includes('afinidade') ||
        (character.affinity === 'Sangue' && (character.nex ?? 0) >= 50)
      ) {
        hasSangueDeFerroAffinity = true;
      }
    }
    if (n.includes('potencial aprimorado')) {
      hasPotencialAprimorado = true;
      if (
        n.includes('afinidade') ||
        (character.affinity === 'Morte' && (character.nex ?? 0) >= 50)
      ) {
        hasPotencialAprimoradoAffinity = true;
      }
    }
    if (n.includes('vontade inabalavel')) {
      hasVontadeInabalavel = true;
    }
    if (n.includes('combatente esforcado') || n.includes('combatente esforçado') || d.includes('combatente esforcado')) {
      hasCombatenteEsforcado = true;
    }
    if (n.includes('personalidade esoterica') || n.includes('personalidade esotérica') || d.includes('personalidade esoterica')) {
      hasPersonalidadeEsoterica = true;
    }
    if (n.includes('casca grossa') || d.includes('casca grossa')) {
      hasCascaGrossa = true;
    }
    if (n.includes('adaptacao climatica') || d.includes('adaptacao climatica')) {
      hasAdaptacaoClimatica = true;
    }
    if (n.includes('reflexos defensivos')) {
      hasReflexosDefensivos = true;
    }
    if (n.includes('precognicao')) {
      hasPrecognicao = true;
    }
    if (n.includes('visao do oculto')) {
      hasVisaoDoOculto = true;
    }
    if (n.includes('espreitar da besta')) {
      hasEspreitarDaBesta = true;
      if (
        n.includes('afinidade') ||
        (character.affinity === 'Sangue' && (character.nex ?? 0) >= 50)
      ) {
        hasEspreitarDaBestaAffinity = true;
      }
    }
    if (
      (n === 'sensitivo' ||
        n.includes('power livro base sensitivo') ||
        d.includes('+5 em testes de diplomacia, intimidacao e intuicao')) &&
      !n.includes('rebelde')
    ) {
      hasSensitivo = true;
    }
    if (n.includes('especialista em protecao leve')) {
      hasEspecialistaProtecaoLevePower = true;
    }
    if (n.includes('muito sorrateiro') || d.includes('muito sorrateiro')) {
      hasMuitoSorrateiro = true;
    }
    if (n.includes('a forca do saber')) {
      hasBibliotecarioForcaDoSaber = true;
    }
    if (
      n === 'durao' ||
      nDash.includes('estagio 2 - durao') ||
      n.includes('durao (estagio 2)') ||
      n.includes('durao (2o estagio)') ||
      n.includes('durao (2º estagio)')
    ) {
      hasSurvivorDurao = true;
    }
  };

  if (character.abilities && Array.isArray(character.abilities)) {
    for (const ab of character.abilities) {
      checkTextForPowers(ab.name, ab.description || '');
    }
  }

  if (character.entityIds && Array.isArray(character.entityIds)) {
    for (const id of character.entityIds) {
      const ent = getEntityById ? getEntityById(id) : null;
      checkTextForPowers(ent?.name || id, ent?.description || '');
    }
  }

  const trackEnt = getEntityById && character.trackId ? getEntityById(character.trackId) : null;
  const trackStr = norm(`${character.trackId || ''} ${trackEnt?.name || ''}`);
  if (trackStr.includes('tropa de choque') && (character.nex ?? 5) >= 10) {
    hasCascaGrossa = true;
  }
  if (trackStr.includes('durao')) {
    hasSurvivorDurao = true;
  }
  if (trackStr.includes('bibliotecario') && (character.nex ?? 5) >= 99) {
    hasBibliotecarioForcaDoSaber = true;
  }

  const wearsLightProtection =
    (character.inventory || []).some((item) => {
      if (item.equipped === false || (item.quantity ?? 1) <= 0) return false;
      const itemNorm = norm(`${item.name || ''} ${item.details || ''} ${item.justification || ''}`);
      return (
        itemNorm.includes('protecao leve') ||
        (item.itemType === 'protecao' && itemNorm.includes('leve'))
      );
    }) || norm(character.protection).includes('protecao leve');

  const wearsHeavyProtection =
    (character.inventory || []).some((item) => {
      if (item.equipped === false || (item.quantity ?? 1) <= 0) return false;
      const itemNorm = norm(`${item.name || ''} ${item.details || ''} ${item.justification || ''}`);
      return (
        itemNorm.includes('protecao pesada') ||
        (item.itemType === 'protecao' && itemNorm.includes('pesada'))
      );
    }) || norm(character.protection).includes('protecao pesada');

  const hasEspecialistaProtecaoLeve = hasEspecialistaProtecaoLevePower && wearsLightProtection;
  const hasTanqueDeGuerra = hasTanqueDeGuerraPower && wearsHeavyProtection;

  const classEnt = getEntityById && character.classId ? getEntityById(character.classId) : null;
  const className = classEnt?.name || character.classId || 'Especialista';
  const normClass = norm(className);
  const nexVal = character.nex ?? 5;

  // Trilha Monstruoso (Combatente SaH p. 18, Especialista/Ocultista AS#07)
  const isMonstruoso = trackStr.includes('monstruoso');
  let monstruosoVariant: 'combatente' | 'especialista' | 'ocultista' | null = null;
  if (isMonstruoso) {
    if (
      trackStr.includes('combatente') ||
      (!trackStr.includes('especialista') && !trackStr.includes('ocultista') && normClass.includes('combatente'))
    ) {
      monstruosoVariant = 'combatente';
    } else if (
      trackStr.includes('especialista') ||
      (!trackStr.includes('combatente') && !trackStr.includes('ocultista') && normClass.includes('especialista'))
    ) {
      monstruosoVariant = 'especialista';
    } else if (
      trackStr.includes('ocultista') ||
      (!trackStr.includes('combatente') && !trackStr.includes('especialista') && normClass.includes('ocultista'))
    ) {
      monstruosoVariant = 'ocultista';
    }
  }

  const monstruosoAffinity = character.affinity;
  const normAffinity = norm(monstruosoAffinity);
  const ELEMENT_TO_ATTR_KEY: Record<string, keyof CharacterAttributes> = {
    sangue: 'FOR',
    morte: 'VIG',
    conhecimento: 'INT',
    energia: 'AGI',
  };
  const affinityAttrKey = ELEMENT_TO_ATTR_KEY[normAffinity];
  const monstruosoMortePvBonus =
    monstruosoVariant === 'combatente' && nexVal >= 10 && normAffinity === 'morte';

  const hasMonstruosoPeSwap = Boolean(
    affinityAttrKey &&
      ((monstruosoVariant === 'combatente' && nexVal >= 40) ||
        ((monstruosoVariant === 'especialista' || monstruosoVariant === 'ocultista') && nexVal >= 10))
  );
  const monstruosoPeAttrKey = hasMonstruosoPeSwap ? affinityAttrKey : undefined;
  const hasMonstruosoDtSwap = Boolean(
    monstruosoVariant === 'ocultista' && nexVal >= 10 && affinityAttrKey
  );
  const isMonstruoso99 = isMonstruoso && nexVal >= 99;

  return {
    className,
    nex: character.nex ?? 5,
    survivorStage: character.survivorStage,
    attributes: character.attributes,
    origin: originEnt?.name || character.originId,
    hasVitalidadeReforcada,
    hasVitalidadeSofrida,
    hasRacionalidadeInflexivel,
    hasTanqueDeGuerra,
    hasEncararAMorte,
    hasEncararAMorteAffinity,
    hasSangueDeFerro,
    hasSangueDeFerroAffinity,
    hasPotencialAprimorado,
    hasPotencialAprimoradoAffinity,
    hasVontadeInabalavel,
    hasCombatenteEsforcado,
    hasCascaGrossa,
    hasDesgarrado,
    hasUniversitario,
    hasVitima,
    hasCultistaArrependido,
    hasExCarcacaVermelha,
    hasMergulhador,
    hasPersonalidadeEsoterica,
    hasAdaptacaoClimatica,
    hasReflexosDefensivos,
    hasPrecognicao,
    hasVisaoDoOculto,
    hasEspreitarDaBesta,
    hasEspreitarDaBestaAffinity,
    hasSensitivo,
    hasPolicial,
    hasEspecialistaProtecaoLeve,
    hasMuitoSorrateiro,
    hasSurvivorDurao,
    hasBibliotecarioForcaDoSaber,
    monstruosoVariant,
    monstruosoAffinity,
    hasMonstruosoPeSwap,
    monstruosoPeAttrKey,
    hasMonstruosoDtSwap,
    isMonstruoso99,
    monstruosoMortePvBonus,
  };
}

/**
 * Calcula os vitais de um personagem completo, integrando sua ficha e o compêndio.
 */
export function calculateCharacterVitals(
  character: CharacterSheet,
  getEntityById?: (id: string) => CompendiumEntity | undefined,
  optionsOverride?: Partial<CharacterVitalsOptions>
): CharacterVitalsResult {
  const detected = detectVitalsModifiers(character, getEntityById);
  const mergedOptions: CharacterVitalsOptions = {
    ...detected,
    transcendedCount: character.transcendedCount,
    useDeterminationPoints: Boolean(character.useDeterminationPoints),
    ...optionsOverride,
  };

  const className = mergedOptions.className || detected.className || 'Especialista';
  const nex = mergedOptions.nex ?? character.nex ?? 5;
  const attrs = mergedOptions.attributes || character.attributes || { FOR: 1, AGI: 1, INT: 1, PRE: 1, VIG: 1 };

  return calculateMaxStats(className, nex, attrs, mergedOptions);
}

/**
 * Calcula o limite de PE que um agente pode gastar por rodada com base no seu NEX
 * Regra canônica: NEX / 5 (mínimo 1), com NEX >= 99 retornando 20 (Tabela 1.2 do Livro Base p. 20)
 */
export function getPeRoundLimit(nex: number): number {
  if (nex >= 99) return 20;
  return Math.max(1, Math.floor(nex / 5));
}

/**
 * Calcula a Dificuldade do Teste (DT) de rituais e habilidades
 * Regra: 10 + limite de PE por rodada + Presença
 */
export function getRitualDt(nex: number, pre: number): number {
  return 10 + getPeRoundLimit(nex) + pre;
}

/**
 * Retorna a patente canônica recomendada conforme o patamar de NEX
 */
export function getRecommendedRank(nex: number): AgentRank {
  if (nex >= 95) return 'Agente de Elite';
  if (nex >= 70) return 'Oficial de Operações';
  if (nex >= 50) return 'Agente Especial';
  if (nex >= 20) return 'Operador';
  return 'Recruta';
}

/**
 * Extrai a introdução narrativa completa de uma trilha do compêndio, sem cortes
 */
export function getTrackDescription(track?: CompendiumEntity | null): string {
  if (!track) return '';
  const desc = track.description || '';
  if (desc) {
    const parts = desc.split(/(?:NEX\s*)?\b\d+%\s*[-–—]|(?:Est[áa]gio\s*\d+\s*[-–—])/i);
    if (parts && parts[0] && parts[0].trim().length > 10) {
      return parts[0].replace(/\s+/g, ' ').trim();
    }
  }
  return (track.summary || desc || '').replace(/\s+/g, ' ').trim();
}

/**
 * Extrai as habilidades de uma trilha de Sobrevivente por Estágio (Estágio 2, Estágio 4, etc.)
 */
export function parseSurvivorTrackAbilities(
  trackDescription: string
): Record<number, { title: string; description: string }> {
  const result: Record<number, { title: string; description: string }> = {};
  if (!trackDescription) return result;

  const pattern =
    /Est[áa]gio\s*(\d+)\s*[-–—]\s*([^.\n]+)[.:]?\s*([\s\S]*?)(?=(?:Est[áa]gio\s*\d+\s*[-–—]|$))/gi;
  let match;

  while ((match = pattern.exec(trackDescription)) !== null) {
    const stageVal = parseInt(match[1], 10);
    const title = match[2].trim();
    const desc = match[3].trim();
    result[stageVal] = { title, description: desc };
  }

  return result;
}

export interface SurvivorStageMilestone {
  stage: number;
  title: string;
  description: string;
  needsTrackChoice?: boolean;
  needsAttributeIncrease?: boolean;
  maxAttributeCap?: number;
  needsExtraSkillChoice?: boolean;
  needsEntendidoChoices?: boolean;
  needsRitualChoice?: boolean;
  grantsCicatrizado?: boolean;
  trackAbility?: { title: string; description: string };
}

/**
 * Retorna as regras e seleções oficiais para cada Estágio de Sobrevivente (SH p. 31–33)
 */
export function getSurvivorStageMilestone(
  targetStage: number,
  trackEntity?: CompendiumEntity
): SurvivorStageMilestone {
  const normTrack = ((trackEntity?.name || '') + ' ' + (trackEntity?.id || ''))
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  const parsed = trackEntity?.description ? parseSurvivorTrackAbilities(trackEntity.description) : {};

  switch (targetStage) {
    case 2: {
      const milestone: SurvivorStageMilestone = {
        stage: 2,
        title: '2º Estágio: Escolha de Trilha',
        description:
          'Você escolhe uma Trilha de Sobrevivente (Durão, Esperto ou Esotérico) e recebe sua habilidade de 2º estágio.',
        needsTrackChoice: true,
        trackAbility: parsed[2],
      };
      if (normTrack.includes('esperto')) {
        milestone.needsExtraSkillChoice = true;
      }
      return milestone;
    }
    case 3:
      return {
        stage: 3,
        title: '3º Estágio: Aumento de Atributo',
        description:
          'Aumente um atributo à sua escolha em +1 (máximo 3). Se aumentar Intelecto, recebe +1 perícia treinada.',
        needsAttributeIncrease: true,
        maxAttributeCap: 3,
      };
    case 4: {
      const milestone: SurvivorStageMilestone = {
        stage: 4,
        title: '4º Estágio: Habilidade de Trilha',
        description:
          'Você recebe a habilidade de 4º estágio da sua Trilha de Sobrevivente.',
        trackAbility: parsed[4],
      };
      if (normTrack.includes('esperto')) {
        milestone.needsEntendidoChoices = true;
      }
      if (normTrack.includes('esoterico')) {
        milestone.needsRitualChoice = true;
      }
      return milestone;
    }
    case 5:
      return {
        stage: 5,
        title: '5º Estágio: Cicatrizado',
        description:
          'Você sobreviveu a horrores extremos e recebe a habilidade Cicatrizado.',
        grantsCicatrizado: true,
      };
    default:
      return {
        stage: targetStage,
        title: `${targetStage}º Estágio: Sobrevivente`,
        description: 'Avanço de estágio do Sobrevivente.',
      };
  }
}

export type SpecialTrainingTargetClass = 'Combatente' | 'Especialista' | 'Ocultista';

export interface SpecialTrainingBenefits {
  targetClass: SpecialTrainingTargetClass;
  pvBonus: number;
  peBonus: number;
  sanBonus: number;
  pdBonus: number;
  mandatorySkills: string[];
  choiceGroups: Array<{ options: string[]; selectCount: number }>;
  freeChoicesCount: number;
  ritualsToChoose: number;
  needsPeritoSkills: boolean;
  replacesAbilityName?: string;
  abilityDiscountNote?: string;
  keepsIniciadoRitualBonus?: boolean;
}

/**
 * Retorna os benefícios canônicos da transição de Sobrevivente para uma classe oficial
 * via Treinamento Especial (Sobrevivendo ao Horror p. 33).
 */
export function getSpecialTrainingBenefits(
  targetClass: SpecialTrainingTargetClass,
  currentTrackName?: string
): SpecialTrainingBenefits {
  const normTrack = (currentTrackName || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  if (targetClass === 'Combatente') {
    const benefits: SpecialTrainingBenefits = {
      targetClass: 'Combatente',
      pvBonus: 8,
      peBonus: 0,
      sanBonus: 0,
      pdBonus: 0,
      mandatorySkills: [],
      choiceGroups: [
        { options: ['Luta', 'Pontaria'], selectCount: 1 },
        { options: ['Fortitude', 'Reflexos'], selectCount: 1 },
      ],
      freeChoicesCount: 0,
      ritualsToChoose: 0,
      needsPeritoSkills: false,
    };
    if (normTrack.includes('durao')) {
      benefits.replacesAbilityName = 'Pancada Forte';
      benefits.abilityDiscountNote = 'Reduz o custo de Ataque Especial em -1 PE (1 PE para +5)';
    }
    return benefits;
  }

  if (targetClass === 'Especialista') {
    const benefits: SpecialTrainingBenefits = {
      targetClass: 'Especialista',
      pvBonus: 4,
      peBonus: 1,
      sanBonus: 4,
      pdBonus: 3,
      mandatorySkills: [],
      choiceGroups: [],
      freeChoicesCount: 6,
      ritualsToChoose: 0,
      needsPeritoSkills: true,
    };
    if (normTrack.includes('esperto')) {
      benefits.replacesAbilityName = 'Entendido';
      benefits.abilityDiscountNote = 'Reduz o custo de Perito em -1 PE (1 PE para +1d6)';
    }
    return benefits;
  }

  // Ocultista
  const benefits: SpecialTrainingBenefits = {
    targetClass: 'Ocultista',
    pvBonus: 0,
    peBonus: 2,
    sanBonus: 8,
    pdBonus: 5,
    mandatorySkills: ['Ocultismo', 'Vontade'],
    choiceGroups: [],
    freeChoicesCount: 2,
    ritualsToChoose: 3,
    needsPeritoSkills: false,
  };
  if (normTrack.includes('esoterico')) {
    benefits.keepsIniciadoRitualBonus = true;
  }
  return benefits;
}

/**
 * Retorna o círculo máximo de ritual acessível para um Ocultista conforme seu NEX (Livro Base p. 42)
 */
export function getMaxRitualCircleForNex(nex: number): 1 | 2 | 3 | 4 {
  if (nex >= 85) return 4;
  if (nex >= 55) return 3;
  if (nex >= 25) return 2;
  return 1;
}

/**
 * Extrai as habilidades de uma trilha por patamar de NEX (10%, 40%, 65%, 99%)
 */
export function parseTrackAbilities(
  trackDescription: string
): Record<number, { title: string; description: string }> {
  const result: Record<number, { title: string; description: string }> = {};
  if (!trackDescription) return result;

  // Regex para blocos no formato: NEX 10% - Título. Descrição... (ou 10% - Título)
  const pattern = /(?:NEX\s*)?(\d+)%\s*[-–—]\s*([^.\n]+)[.:]?\s*([\s\S]*?)(?=(?:(?:NEX\s*)?\d+%\s*[-–—]|$))/gi;
  let match;

  while ((match = pattern.exec(trackDescription)) !== null) {
    const nexVal = parseInt(match[1], 10);
    const title = match[2].trim();
    const desc = match[3].trim();
    result[nexVal] = { title, description: desc };
  }

  return result;
}

/**
 * Retorna as regras e seleções oficiais para um patamar de NEX específico
 */
export function getNexMilestone(
  className: string,
  targetNex: number,
  trackEntity?: CompendiumEntity,
  currentAttrs?: CharacterAttributes,
  options?: { transcendEvery5Nex?: boolean }
): NexMilestone {
  const norm = (className || '').toLowerCase();
  const trackAbilities = trackEntity ? parseTrackAbilities(trackEntity.description) : {};
  const trackAbilityForThisNex = trackAbilities[targetNex];
  const recRank = getRecommendedRank(targetNex);
  const intVal = currentAttrs ? currentAttrs.INT : 2;

  // Cota de perícias para promoção de grau (Livro Base v1.2: Combatente 2 + Int, Especialista 5 + Int, Ocultista 3 + Int)
  let veteranoQuota = 2 + Math.max(0, intVal);
  if (norm.includes('especialista')) {
    veteranoQuota = 5 + Math.max(0, intVal);
  } else if (norm.includes('ocultista')) {
    veteranoQuota = 3 + Math.max(0, intVal);
  }

  const milestone: NexMilestone = {
    nex: targetNex,
    title: `Avanço para NEX ${targetNex}%`,
    description: '',
    recommendedRank: recRank,
  };

  if (trackAbilityForThisNex) {
    milestone.trackAbility = trackAbilityForThisNex;
  }

  switch (targetNex) {
    case 10:
      milestone.title = 'NEX 10%: Escolha de Trilha';
      milestone.description =
        'Você escolhe uma Trilha para seu agente e ganha a primeira habilidade da trilha.';
      milestone.needsTrackChoice = true;
      break;

    case 15:
    case 30:
    case 45:
    case 60:
    case 90:
      milestone.title = `NEX ${targetNex}%: Poder de Classe`;
      milestone.description =
        'Você ganha um Poder de Classe ou pode escolher um Poder Geral / Poder Paranormal.';
      milestone.needsClassPower = true;
      break;

    case 20:
      milestone.title = 'NEX 20%: Aumento de Atributo';
      milestone.description =
        'Você recebe +1 em um atributo à sua escolha (máximo 5).';
      milestone.needsAttributeIncrease = true;
      break;

    case 25:
      milestone.title = 'NEX 25%: Aprimoramento de Classe';
      if (norm.includes('combatente')) {
        milestone.description =
          'Ataque Especial aprimorado: pode gastar 3 PE para receber +10 no teste ou dano.';
        milestone.classAbilityUpgrade = 'Ataque Especial (3 PE / +10)';
      } else if (norm.includes('especialista')) {
        milestone.description =
          'Perito aprimorado: o bônus nas perícias peritas aumenta para +1d8.';
        milestone.classAbilityUpgrade = 'Perito (+1d8)';
      } else if (norm.includes('ocultista')) {
        milestone.description =
          'Escolhido pelo Outro Lado: você desbloqueia o 2º Círculo de Rituais e aprende 1 novo ritual.';
        milestone.needsRitualChoice = true;
        milestone.maxRitualCircle = 2;
        milestone.classAbilityUpgrade = 'Rituais de 2º Círculo';
      } else {
        milestone.description = 'Avanço de estágio e fortalecimento do agente.';
      }
      break;

    case 35:
      milestone.title = 'NEX 35%: Grau de Treinamento';
      milestone.description =
        'Suas perícias treinadas avançam para o grau de Veterano (+10).';
      milestone.needsSkillTrainingIncrease = true;
      milestone.skillTrainingTargetDegree = 10;
      milestone.skillTrainingQuota = veteranoQuota;
      break;

    case 40:
      milestone.title = 'NEX 40%: Habilidade de Trilha';
      if (norm.includes('especialista')) {
        milestone.description =
          'Você ganha a segunda habilidade de sua Trilha e a habilidade Engenhosidade (ao usar Eclético, pode gastar +2 PE para agir como Veterano).';
        milestone.classAbilityUpgrade = 'Engenhosidade (Veterano)';
      } else {
        milestone.description =
          'Você ganha a segunda habilidade concedida pela sua Trilha de Classe.';
      }
      break;

    case 50:
      milestone.title = 'NEX 50%: Aumento de Atributo, Versatilidade & Afinidade';
      milestone.description =
        'Você recebe +1 em um atributo (máx 5), Versatilidade (um poder de sua classe ou o 1º poder de outra trilha) e escolhe uma Afinidade com um Elemento Paranormal.';
      milestone.needsAttributeIncrease = true;
      milestone.needsAffinityChoice = true;
      milestone.needsClassPower = true;
      break;

    case 55:
      milestone.title = 'NEX 55%: Aprimoramento de Classe';
      if (norm.includes('combatente')) {
        milestone.description =
          'Ataque Especial aprimorado: pode gastar 4 PE para receber +15 no teste ou dano.';
        milestone.classAbilityUpgrade = 'Ataque Especial (4 PE / +15)';
      } else if (norm.includes('especialista')) {
        milestone.description =
          'Perito aprimorado: o bônus nas perícias peritas aumenta para +1d10.';
        milestone.classAbilityUpgrade = 'Perito (+1d10)';
      } else if (norm.includes('ocultista')) {
        milestone.description =
          'Escolhido pelo Outro Lado: você desbloqueia o 3º Círculo de Rituais e aprende 1 novo ritual.';
        milestone.needsRitualChoice = true;
        milestone.maxRitualCircle = 3;
        milestone.classAbilityUpgrade = 'Rituais de 3º Círculo';
      }
      break;

    case 65:
      milestone.title = 'NEX 65%: Habilidade de Trilha';
      milestone.description =
        'Você ganha a terceira habilidade concedida pela sua Trilha de Classe.';
      break;

    case 70:
      milestone.title = 'NEX 70%: Grau de Treinamento (Expert)';
      milestone.description =
        'Suas perícias de grau Veterano (+10) avançam para o grau de Expert (+15).';
      milestone.needsSkillTrainingIncrease = true;
      milestone.skillTrainingTargetDegree = 15;
      milestone.skillTrainingQuota = veteranoQuota;
      break;

    case 75:
      milestone.title = 'NEX 75%: Poder de Classe';
      if (norm.includes('especialista')) {
        milestone.description =
          'Você ganha um Poder de Especialista e aprimora Engenhosidade (ao usar Eclético, pode gastar +4 PE para agir como Expert).';
        milestone.classAbilityUpgrade = 'Engenhosidade (Expert)';
      } else {
        milestone.description =
          'Você ganha um Poder de Classe ou pode escolher um Poder Geral / Poder Paranormal.';
      }
      milestone.needsClassPower = true;
      break;

    case 80:
      milestone.title = 'NEX 80%: Aumento de Atributo';
      milestone.description =
        'Você recebe +1 em um atributo à sua escolha (máximo 5).';
      milestone.needsAttributeIncrease = true;
      break;

    case 85:
      milestone.title = 'NEX 85%: Aprimoramento de Classe';
      if (norm.includes('combatente')) {
        milestone.description =
          'Ataque Especial aprimorado: pode gastar 5 PE para receber +20 no teste ou dano.';
        milestone.classAbilityUpgrade = 'Ataque Especial (5 PE / +20)';
      } else if (norm.includes('especialista')) {
        milestone.description =
          'Perito aprimorado: o bônus nas perícias peritas aumenta para +1d12.';
        milestone.classAbilityUpgrade = 'Perito (+1d12)';
      } else if (norm.includes('ocultista')) {
        milestone.description =
          'Escolhido pelo Outro Lado: você desbloqueia o 4º Círculo de Rituais e aprende 1 novo ritual.';
        milestone.needsRitualChoice = true;
        milestone.maxRitualCircle = 4;
        milestone.classAbilityUpgrade = 'Rituais de 4º Círculo';
      }
      break;

    case 95:
      milestone.title = 'NEX 95%: Aumento de Atributo';
      milestone.description =
        'Você recebe +1 em um atributo à sua escolha (máximo 5).';
      milestone.needsAttributeIncrease = true;
      break;

    case 99:
      milestone.title = 'NEX 99%: Habilidade Suprema de Trilha';
      milestone.description =
        'Você atinge o ápice paranormal de sua trilha e recebe a habilidade definitiva de NEX 99%.';
      break;

    default:
      milestone.title = `NEX ${targetNex}%: Evolução Geral`;
      milestone.description =
        'Aumento padrão de pontos vitais, limite de PE por rodada e DT de rituais.';
      break;
  }

  const officialClassPowerNex = [15, 30, 45, 50, 60, 75, 90];
  const hasOfficialClassPower = officialClassPowerNex.includes(targetNex);

  // Livro Base p. 42 & 45: Ocultista aprende 1 ritual em TODOS os avanços de NEX (>= 10%);
  // Trilha Graduado (Saber Ampliado) concede +1 ritual adicional em 10% e sempre que desbloqueia um novo círculo (25%, 55%, 85%).
  if (norm.includes('ocultista') && targetNex >= 10) {
    milestone.needsRitualChoice = true;
    milestone.maxRitualCircle = getMaxRitualCircleForNex(targetNex);
    const normTrack = ((trackEntity?.name || '') + ' ' + (trackEntity?.id || '')).toLowerCase();
    const isGraduado = normTrack.includes('graduado');
    milestone.ritualChoicesCount = isGraduado && [10, 25, 55, 85].includes(targetNex) ? 2 : 1;
  }

  if (options?.transcendEvery5Nex) {
    milestone.isTranscendRuleActive = true;
    milestone.canTranscend = true;

    if (hasOfficialClassPower) {
      // Nos patamares oficiais: ganha o Poder de Classe E escolhe o Poder Paranormal SEPARADAMENTE
      milestone.needsClassPower = true;
      milestone.canTranscendSeparately = true;
      milestone.onlyParanormal = false;
      milestone.description = milestone.description
        ? `${milestone.description} (Regra Caseira Ativa: Você ganha o Poder de Classe oficial e pode escolher um Poder Paranormal separadamente).`
        : 'Você ganha o Poder de Classe oficial e, pela regra caseira opcional, pode escolher um Poder Paranormal separadamente.';
    } else {
      // Nos patamares não-oficiais de classe: SÓ pode escolher Poder Paranormal (não pode ser poder de classe)
      milestone.needsClassPower = false;
      milestone.canTranscendSeparately = false;
      milestone.onlyParanormal = true;
      milestone.description = milestone.description
        ? `${milestone.description} (Regra Caseira: Você pode opcionalmente Transcender escolhendo um Poder Paranormal ao custo de não ganhar Sanidade).`
        : 'Regra Caseira Ativa: Você pode opcionalmente Transcender escolhendo um Poder Paranormal nesta subida ao custo de não ganhar Sanidade.';
    }
  } else {
    // Regra desativada (Oficial RAW): apenas os patamares oficiais ganham poder (podendo ser poder de classe, geral ou paranormal sem SAN)
    milestone.canTranscendSeparately = false;
    milestone.onlyParanormal = false;
    milestone.isTranscendRuleActive = false;
    if (hasOfficialClassPower) {
      milestone.needsClassPower = true;
      milestone.canTranscend = true;
    } else {
      milestone.needsClassPower = false;
      milestone.canTranscend = false;
    }
  }

  return milestone;
}

/**
 * Informações de perícias para a criação do agente em 5% NEX
 */
export function getClassSkillRules(
  className: string,
  intAttr: number
): {
  freeChoicesCount: number;
  mandatorySkills: string[];
  choiceGroups: Array<{ options: string[]; selectCount: number }>;
} {
  const norm = (className || '').toLowerCase();
  const intBonus = Math.max(0, intAttr);

  if (norm.includes('combatente')) {
    return {
      freeChoicesCount: 1 + intBonus,
      mandatorySkills: [],
      choiceGroups: [
        { options: ['Luta', 'Pontaria'], selectCount: 1 },
        { options: ['Fortitude', 'Reflexos'], selectCount: 1 },
      ],
    };
  }

  if (norm.includes('ocultista')) {
    return {
      freeChoicesCount: 3 + intBonus,
      mandatorySkills: ['Ocultismo', 'Vontade'],
      choiceGroups: [],
    };
  }

  if (norm.includes('sobrevivente')) {
    return {
      freeChoicesCount: 1 + intBonus,
      mandatorySkills: [],
      choiceGroups: [],
    };
  }

  // Especialista
  return {
    freeChoicesCount: 7 + intBonus,
    mandatorySkills: [],
    choiceGroups: [],
  };
}

/**
 * Retorna as perícias concedidas e escolhas extras de uma origem oficial.
 * Regra Oficial de Ordem Paranormal: Toda origem concede exatamente 2 perícias treinadas no total.
 * - Para 55 origens padrão: 2 perícias fixas identificadas no campo trainedSkills.
 * - Para Amnésico ("Duas à escolha do mestre"): 0 fixas, 2 escolhas livres extras.
 * - Para Profetizado ("Vontade e mais uma à sua escolha"): 1 fixa ('Vontade'), 1 escolha livre extra.
 * - Para Ferido por Ritual: 1 fixa ('Ocultismo'), 1 escolha livre extra.
 * - Para Treinado pela Hell Hunters: 0 fixas, 2 escolhas livres extras.
 */
export function getOriginSkillsInfo(trainedSkillsText?: string): {
  originGrantedSkills: string[];
  extraOriginChoices: number;
  originChoicePairs?: string[][];
  originRestrictedChoices?: string[];
} {
  if (!trainedSkillsText) {
    return { originGrantedSkills: [], extraOriginChoices: 2 };
  }
  const text = trainedSkillsText;
  const list: string[] = [];
  for (const sk of OFFICIAL_SKILLS_LIST) {
    const regex = new RegExp(
      '(?:^|[^a-zA-ZáàâãéèêíïóôõöúçñÁÀÂÃÉÈÊÍÏÓÔÕÖÚÇÑ])' +
        sk.name +
        '(?:[^a-zA-ZáàâãéèêíïóôõöúçñÁÀÂÃÉÈÊÍÏÓÔÕÖÚÇÑ]|$)',
      'i'
    );
    if (regex.test(text)) {
      list.push(sk.name);
    }
  }

  if (list.length === 2) {
    return { originGrantedSkills: list, extraOriginChoices: 0 };
  }
  if (list.length === 1) {
    return { originGrantedSkills: list, extraOriginChoices: 1 };
  }
  if (list.length === 0) {
    return { originGrantedSkills: [], extraOriginChoices: 2 };
  }

  // Mais de 2 detectadas (origens com escolhas condicionais no texto de trainedSkills)
  const lower = text.toLowerCase();
  if (
    lower.includes('ocultismo e 1 perícia') ||
    lower.includes('ocultismo e uma perícia')
  ) {
    const restricted = list.filter((s) => s !== 'Ocultismo');
    return {
      originGrantedSkills: ['Ocultismo'],
      extraOriginChoices: 1,
      originRestrictedChoices: restricted.length > 0 ? restricted : ['Fortitude', 'Vontade', 'Reflexos'],
    };
  }

  // Pares exclusivos (ex.: "Escolha entre Luta e Fortitude ou Pontaria e Reflexos" — Treinado pela Hell Hunters)
  if (lower.includes(' ou ') && list.length >= 4) {
    const parts = text.split(/\bou\b/i);
    if (parts.length === 2) {
      const extractFromPart = (part: string) =>
        OFFICIAL_SKILLS_LIST.map((sk) => {
          const rx = new RegExp(
            '(?:^|[^a-zA-ZáàâãéèêíïóôõöúçñÁÀÂÃÉÈÊÍÏÓÔÕÖÚÇÑ])(' +
              sk.name +
              ')(?:[^a-zA-ZáàâãéèêíïóôõöúçñÁÀÂÃÉÈÊÍÏÓÔÕÖÚÇÑ]|$)',
            'i'
          );
          const match = rx.exec(part);
          return match ? { name: sk.name, index: match.index } : null;
        })
          .filter((item): item is { name: string; index: number } => item !== null)
          .sort((a, b) => a.index - b.index)
          .map((item) => item.name);
      const pairA = extractFromPart(parts[0]);
      const pairB = extractFromPart(parts[1]);
      if (pairA.length === 2 && pairB.length === 2) {
        return {
          originGrantedSkills: [],
          extraOriginChoices: 0,
          originChoicePairs: [pairA, pairB],
        };
      }
    }
  }

  return { originGrantedSkills: [], extraOriginChoices: 2 };
}

export interface InitialSkillBudget {
  originGrantedSkills: string[];
  extraOriginChoices: number;
  effectiveMandatorySkills: string[];
  choiceGroups: Array<{ options: string[]; selectCount: number; isSatisfiedByOrigin: boolean }>;
  totalFreeChoices: number;
  totalTrainedExpected: number;
}

/**
 * Calcula o orçamento oficial de perícias na criação assistida em NEX 5%.
 * Garante que a soma total de perícias treinadas respeite exatamente as regras oficiais.
 */
export function calculateInitialSkillBudget(
  className: string,
  intAttr: number,
  originTrainedSkillsText?: string,
  groupExchanges?: Record<number, boolean>
): InitialSkillBudget {
  const { originGrantedSkills, extraOriginChoices } = getOriginSkillsInfo(originTrainedSkillsText);
  const classRules = getClassSkillRules(className, intAttr);

  const effectiveMandatorySkills = classRules.mandatorySkills.filter(
    (sk) => !originGrantedSkills.includes(sk)
  );
  const duplicateMandatoryCount = classRules.mandatorySkills.filter((sk) =>
    originGrantedSkills.includes(sk)
  ).length;

  let extraGroupChoices = 0;
  const choiceGroups = classRules.choiceGroups.map((grp, idx) => {
    const isSatisfiedByOrigin = grp.options.every((opt) => originGrantedSkills.includes(opt));
    if (isSatisfiedByOrigin || groupExchanges?.[idx]) {
      extraGroupChoices += 1;
    }
    return {
      options: grp.options,
      selectCount: grp.selectCount,
      isSatisfiedByOrigin,
    };
  });

  const totalFreeChoices =
    classRules.freeChoicesCount +
    extraOriginChoices +
    duplicateMandatoryCount +
    extraGroupChoices;

  const norm = (className || '').toLowerCase();
  const intVal = Math.max(0, intAttr);
  let classTotal = 7 + intVal;
  if (norm.includes('combatente')) {
    classTotal = 3 + intVal;
  } else if (norm.includes('ocultista')) {
    classTotal = 5 + intVal;
  } else if (norm.includes('sobrevivente')) {
    classTotal = 1 + intVal;
  }

  const totalTrainedExpected = 2 + classTotal;

  return {
    originGrantedSkills,
    extraOriginChoices,
    effectiveMandatorySkills,
    choiceGroups,
    totalFreeChoices,
    totalTrainedExpected,
  };
}

export interface PrereqContext {
  targetNex?: number;
  targetAttributes?: CharacterAttributes;
}

export interface PrerequisiteCheckResult {
  met: boolean;
  details: string;
  unmetDetails: string[];
}

function normalizePrereqStr(s: string): string {
  return (s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function checkPrerequisiteClause(
  clause: string,
  character: CharacterSheet,
  getEntityById?: (id: string) => CompendiumEntity | undefined,
  context?: PrereqContext
): { met: boolean; details: string } {
  const c = clause.trim();
  const cNorm = normalizePrereqStr(c);
  if (!c || cNorm === 'nenhum' || cNorm === '—' || cNorm === '-') {
    return { met: true, details: 'Nenhum' };
  }

  // 1. Contagem de poderes paranormais: 'Morte 1', 'Sangue 2', 'Energia 1', 'Conhecimento 1'
  const elemMatch = c.match(/^(Conhecimento|Energia|Morte|Sangue)\s+(\d+)$/i);
  if (elemMatch) {
    const elemName = elemMatch[1];
    const needed = parseInt(elemMatch[2], 10);
    const normElem = normalizePrereqStr(elemName);
    let count = 0;
    const countedNames = new Set<string>();

    if (character.entityIds && Array.isArray(character.entityIds)) {
      for (const id of character.entityIds) {
        const ent = getEntityById ? getEntityById(id) : null;
        if (ent && ent.category === 'power') {
          if (normalizePrereqStr(ent.element).includes(normElem)) {
            countedNames.add(normalizePrereqStr(ent.name));
            count++;
          }
        } else if (!getEntityById && id.toLowerCase().includes(normElem)) {
          count++;
        }
      }
    }

    if (character.abilities && Array.isArray(character.abilities)) {
      for (const ab of character.abilities) {
        const abNormName = normalizePrereqStr(ab.name);
        if (ab.type === 'poder' && !countedNames.has(abNormName)) {
          if (normalizePrereqStr(ab.description + ' ' + (ab.originPage || '')).includes(normElem)) {
            countedNames.add(abNormName);
            count++;
          }
        }
      }
    }

    const met = count >= needed;
    return {
      met,
      details: met
        ? `Possui ${count}/${needed} poderes de ${elemName}`
        : `Requer ${needed} ${needed === 1 ? 'poder prévio' : 'poderes prévios'} de ${elemName} (possui ${count})`,
    };
  }

  // 2. NEX: 'NEX 30%', 'NEX 60%'
  const nexMatch = c.match(/NEX\s*(\d+)%/i);
  if (nexMatch) {
    const neededNex = parseInt(nexMatch[1], 10);
    const currNex = context?.targetNex ?? character.nex ?? 5;
    const met = currNex >= neededNex;
    return {
      met,
      details: met ? `NEX ${currNex}% >= ${neededNex}%` : `Requer NEX ${neededNex}% (atual: ${currNex}%)`,
    };
  }

  // 3. Atributo com 'ou': 'For 2 ou Agi 2', 'For 3 ou Vig 3'
  const attrOrMatch = c.match(/^(For|Agi|Int|Pre|Vig)\s*\+?(\d+)\s+ou\s+(For|Agi|Int|Pre|Vig)\s*\+?(\d+)$/i);
  if (attrOrMatch) {
    const a1 = attrOrMatch[1].toUpperCase() as keyof CharacterAttributes;
    const v1 = parseInt(attrOrMatch[2], 10);
    const a2 = attrOrMatch[3].toUpperCase() as keyof CharacterAttributes;
    const v2 = parseInt(attrOrMatch[4], 10);
    const attrs = context?.targetAttributes || character.attributes || { FOR: 1, AGI: 1, INT: 1, PRE: 1, VIG: 1 };
    const val1 = attrs[a1] ?? 0;
    const val2 = attrs[a2] ?? 0;
    const met = val1 >= v1 || val2 >= v2;
    return {
      met,
      details: met
        ? `${a1} ${val1} ou ${a2} ${val2}`
        : `Requer ${a1} ${v1} ou ${a2} ${v2} (atual: ${a1} ${val1}, ${a2} ${val2})`,
    };
  }

  // 4. Atributo simples: 'For 2', 'Int 2', 'For +2', 'Agi 3', 'Pre 2', 'Vig 2'
  const singleAttrMatch = c.match(/^(For|Agi|Int|Pre|Vig)\s*\+?(\d+)$/i);
  if (singleAttrMatch) {
    const a = singleAttrMatch[1].toUpperCase() as keyof CharacterAttributes;
    const v = parseInt(singleAttrMatch[2], 10);
    const attrs = context?.targetAttributes || character.attributes || { FOR: 1, AGI: 1, INT: 1, PRE: 1, VIG: 1 };
    const val = attrs[a] ?? 0;
    const met = val >= v;
    return {
      met,
      details: met ? `${a} ${val} >= ${v}` : `Requer ${a} ${v} (atual: ${val})`,
    };
  }

  // 5. Perícias: 'treinado em Luta', 'veterano em Medicina', 'treinado em Luta ou Pontaria'
  const skillMatch = c.match(/^(treinado|veterano|expert)\s+(?:em|na perícia)\s*(.*)$/i);
  if (skillMatch) {
    const levelStr = skillMatch[1].toLowerCase();
    const reqDegree = levelStr === 'veterano' ? 10 : levelStr === 'expert' ? 15 : 5;
    const skillTarget = (skillMatch[2] || '').trim();

    if (!skillTarget) {
      return { met: true, details: 'Treinado na perícia' };
    }

    const checkSkill = (skName: string) => {
      const norm = normalizePrereqStr(skName);
      for (const [key, val] of Object.entries(character.skills || {})) {
        if (normalizePrereqStr(key) === norm && (val.degree ?? 0) >= reqDegree) {
          return true;
        }
      }
      return false;
    };

    if (skillTarget.includes(' ou ')) {
      const parts = skillTarget.split(' ou ');
      const met = parts.some((p) => checkSkill(p));
      return {
        met,
        details: met ? `${skillMatch[1]} em ${skillTarget}` : `Requer ${skillMatch[1]} em ${skillTarget}`,
      };
    }

    if (skillTarget.includes(' e ')) {
      const parts = skillTarget.split(' e ');
      const met = parts.every((p) => checkSkill(p));
      return {
        met,
        details: met ? `${skillMatch[1]} em ${skillTarget}` : `Requer ${skillMatch[1]} em ${skillTarget}`,
      };
    }

    const met = checkSkill(skillTarget);
    return {
      met,
      details: met ? `${skillMatch[1]} em ${skillTarget}` : `Requer ${skillMatch[1]} em ${skillTarget}`,
    };
  }

  // 6. Rituais: 'conjurar ritual de 1° círculo', 'conjurar ritual de Sangue'
  if (cNorm.includes('conjurar ritual')) {
    let count = 0;
    let maxCircle = 0;
    let hasSangue = false;
    const isSangueReq = cNorm.includes('sangue');
    const circMatch = cNorm.match(/(\d+)[°º]\s*circulo/);
    const reqCircle = circMatch ? parseInt(circMatch[1], 10) : 1;

    if (character.entityIds && Array.isArray(character.entityIds)) {
      for (const id of character.entityIds) {
        const ent = getEntityById ? getEntityById(id) : null;
        if (ent && ent.category === 'ritual') {
          count++;
          if ((ent.circle || 1) > maxCircle) maxCircle = ent.circle || 1;
          if (normalizePrereqStr(ent.element).includes('sangue')) hasSangue = true;
        }
      }
    }
    if (character.abilities && Array.isArray(character.abilities)) {
      for (const ab of character.abilities) {
        if (ab.type === 'ritual') {
          count++;
          if (normalizePrereqStr(ab.description).includes('sangue')) hasSangue = true;
        }
      }
    }

    const met = isSangueReq ? hasSangue : count > 0 && maxCircle >= reqCircle;
    return {
      met,
      details: met ? 'Conjura rituais necessários' : `Requer ${c}`,
    };
  }

  // 7. Verificação por nome de poder/habilidade/recurso
  const hasNamed =
    (character.entityIds || []).some((id) => {
      const ent = getEntityById ? getEntityById(id) : null;
      return (
        ent &&
        (normalizePrereqStr(ent.name) === cNorm || normalizePrereqStr(ent.name).includes(cNorm))
      );
    }) ||
    (character.abilities || []).some((ab) => {
      const abNorm = normalizePrereqStr(ab.name);
      return abNorm === cNorm || abNorm.includes(cNorm);
    });

  return {
    met: hasNamed,
    details: hasNamed ? `Possui "${c}"` : `Requer "${c}"`,
  };
}

export function checkPrerequisite(
  prerequisite: string | undefined | null,
  character: CharacterSheet | null | undefined,
  getEntityById?: (id: string) => CompendiumEntity | undefined,
  context?: PrereqContext
): PrerequisiteCheckResult {
  if (
    !prerequisite ||
    prerequisite.trim() === '' ||
    prerequisite === 'Nenhum' ||
    prerequisite === '—' ||
    prerequisite === '-'
  ) {
    return { met: true, details: 'Nenhum', unmetDetails: [] };
  }

  if (!character) {
    return { met: true, details: 'Nenhum', unmetDetails: [] };
  }

  const clauses = prerequisite
    .split(/,(?![^(]*\))/)
    .map((cl) => cl.trim())
    .filter(Boolean);

  const results = clauses.map((cl) =>
    checkPrerequisiteClause(cl, character, getEntityById, context)
  );
  const met = results.every((r) => r.met);
  const unmetDetails = results.filter((r) => !r.met).map((r) => r.details);

  return {
    met,
    details: met ? 'Requisito atendido' : unmetDetails.join('; '),
    unmetDetails,
  };
}

/**
 * Exibe um alerta permissivo de pré-requisitos não atendidos ao selecionar ou vincular um elemento,
 * permitindo ao jogador escolher 'Adicionar mesmo assim' ou cancelar sem bloqueio forçado.
 */
export function confirmUnmetPrerequisites(
  entityName: string,
  unmetDetails: string[] | string,
  onConfirm: () => void,
  onCancel?: () => void
): void {
  const detailsStr = Array.isArray(unmetDetails) ? unmetDetails.join('\n• ') : unmetDetails;
  const message = `O agente atualmente não atende a todos os pré-requisitos para "${entityName}":\n\n• ${detailsStr}\n\nDeseja adicionar mesmo assim?`;

  confirmAction({
    title: 'Pré-requisitos Não Atendidos',
    message,
    confirmText: 'Adicionar mesmo assim',
    cancelText: 'Cancelar',
    destructive: false,
    onConfirm,
    onCancel,
  });
}

/**
 * Aplica a concessão canônica de perícia proveniente de habilidade de origem ou classe:
 * - Se a perícia não constar no registro ou for destreinada (degree === 0 ou undefined), torna-se Treinada (degree: 5),
 *   preservando qualquer bônus existente e customName.
 * - Se a perícia já for previamente treinada (degree >= 5, ex: 5, 10 ou 15), mantém o grau de treinamento
 *   (sem duplicar ou pular grau) e adiciona um bônus fixo de +2 (entry.bonus + 2), preservando customName.
 * - Retorna um clone raso imutável do objeto de perícias.
 */
export function applyCanonicalSkillGrant(
  skills: Record<string, CharacterSkillEntry>,
  skillName: string,
  alreadyTrainedBonus: number = 2
): Record<string, CharacterSkillEntry> {
  const baseSkills = skills || {};
  const current = baseSkills[skillName];
  const currentDegree = current?.degree || 0;

  if (currentDegree === 0) {
    const updatedEntry: CharacterSkillEntry = {
      ...(current || {}),
      degree: 5,
      bonus: current?.bonus || 0,
    };
    return {
      ...baseSkills,
      [skillName]: updatedEntry,
    };
  }

  const updatedEntry: CharacterSkillEntry = {
    ...current,
    degree: current.degree,
    bonus: (current.bonus || 0) + alreadyTrainedBonus,
  };
  return {
    ...baseSkills,
    [skillName]: updatedEntry,
  };
}

/**
 * Retorna o bônus canônico (+5 ou padrão +2) quando a perícia concedida já é treinada,
 * com base na frase específica da habilidade (ex.: "Meus Bebês" e "Laboratório de Campo" concedem +5).
 */
export function getCanonicalSkillGrantBonus(
  description?: string,
  abilityName?: string,
  skillName?: string
): number {
  const cleanDesc = (description || '').replace(/\s+/g, ' ').trim();
  if (!cleanDesc) return 2;

  const lowerName = (abilityName || '').toLowerCase();
  const sentences = cleanDesc.split(/(?<=[.!?\n])\s+/);

  for (const sentence of sentences) {
    const sLower = sentence.toLowerCase();
    if (skillName && !sLower.includes(skillName.toLowerCase())) continue;
    if (/recebe\s*\+5\s*(?:nela|nessa\s+per[íi]cia|em)/i.test(sentence)) {
      return 5;
    }
  }

  if (
    (lowerName.includes('meus beb') || lowerName.includes('laborat')) &&
    /recebe\s*\+5\s*nela/i.test(cleanDesc)
  ) {
    return 5;
  }
  return 2;
}

/**
 * Extrai as perícias canônicas concedidas passivamente pelo texto/nome de uma habilidade
 * de origem, classe, trilha ou poder.
 */
export function extractCanonicalSkillGrants(
  description?: string,
  abilityName?: string,
  currentSkills?: Record<string, CharacterSkillEntry>
): string[] {
  if (!description && !abilityName) return [];
  const cleanDesc = (description || '').replace(/\s+/g, ' ').trim();
  if (!cleanDesc) return [];

  const granted: string[] = [];
  const sentences = cleanDesc.split(/(?<=[.!?\n])\s+/);

  for (const sentence of sentences) {
    const sLower = sentence.toLowerCase();
    // Ignorar habilidades temporárias ativadas por gasto de PE ou limitadas à cena
    if (
      sLower.includes('gastar') ||
      sLower.includes('gaste') ||
      sLower.includes('até o fim da cena') ||
      sLower.includes('até o final da cena') ||
      sLower.includes('próximo teste')
    ) {
      continue;
    }

    // 1. Escolha entre duas perícias (ex: "Escolha uma perícia entre Diplomacia ou Enganação. Você recebe treinamento",
    //    ou "Você recebe treinamento em Pilotagem ou Tecnologia (escolha uma)")
    const matchedInSentence = OFFICIAL_SKILLS_LIST.filter((sk) => {
      const rx = new RegExp(
        `(?:^|[^a-zA-ZáàâãéèêíïóôõöúçñÁÀÂÃÉÈÊÍÏÓÔÕÖÚÇÑ])${sk.name}(?:[^a-zA-ZáàâãéèêíïóôõöúçñÁÀÂÃÉÈÊÍÏÓÔÕÖÚÇÑ]|$)`,
        'i'
      );
      return rx.test(sentence);
    });

    if (
      matchedInSentence.length === 2 &&
      (sLower.includes('recebe treinamento') ||
        sLower.includes('escolha uma perícia entre') ||
        sLower.includes('escolha uma)'))
    ) {
      const [optA, optB] = matchedInSentence;
      if (currentSkills) {
        const degA = currentSkills[optA.name]?.degree || 0;
        const degB = currentSkills[optB.name]?.degree || 0;
        if (degA === 0 && degB > 0) {
          if (!granted.includes(optA.name)) granted.push(optA.name);
        } else if (degB === 0 && degA > 0) {
          if (!granted.includes(optB.name)) granted.push(optB.name);
        } else {
          if (!granted.includes(optA.name)) granted.push(optA.name);
        }
      } else {
        if (!granted.includes(optA.name)) granted.push(optA.name);
      }
      continue;
    }

    // 2. Concessão direta de treinamento em perícia única ("Você recebe treinamento em [uma] X")
    for (const sk of OFFICIAL_SKILLS_LIST) {
      const trainRx = new RegExp(
        `(?:recebe|ganha|concede|torna-se)\\s+(?:treinamento\\s+(?:em|na\\s+per[íi]cia)|treinado\\s+(?:em|na\\s+per[íi]cia))\\s+(?:uma?\\s+)?${sk.name}(?:[^a-zA-ZáàâãéèêíïóôõöúçñÁÀÂÃÉÈÊÍÏÓÔÕÖÚÇÑ]|$)`,
        'i'
      );
      const bonusRx = new RegExp(
        `(?:você\\s+recebe|recebe)\\s+\\+2\\s+em\\s+${sk.name}(?:\\s*\\([^)]+\\))?\\s*[.,;]`,
        'i'
      );
      if (trainRx.test(sentence) || bonusRx.test(sentence)) {
        if (!granted.includes(sk.name)) {
          granted.push(sk.name);
        }
      }
    }
  }

  // Caso em que "Escolha uma perícia entre X ou Y." está na primeira frase e "Você recebe treinamento na perícia escolhida" na segunda
  if (
    granted.length === 0 &&
    /escolha\s+uma\s+per[íi]cia\s+entre/i.test(cleanDesc) &&
    /recebe\s+treinamento\s+na\s+per[íi]cia\s+escolhida/i.test(cleanDesc)
  ) {
    const choiceMatch = cleanDesc.match(
      /escolha\s+uma\s+per[íi]cia\s+entre\s+([^.]+)/i
    );
    if (choiceMatch) {
      const opts = OFFICIAL_SKILLS_LIST.filter((sk) =>
        new RegExp(sk.name, 'i').test(choiceMatch[1])
      );
      if (opts.length >= 2) {
        const [optA, optB] = opts;
        if (currentSkills) {
          const degA = currentSkills[optA.name]?.degree || 0;
          const degB = currentSkills[optB.name]?.degree || 0;
          if (degA === 0 && degB > 0) {
            granted.push(optA.name);
          } else if (degB === 0 && degA > 0) {
            granted.push(optB.name);
          } else {
            granted.push(optA.name);
          }
        } else {
          granted.push(optA.name);
        }
      }
    }
  }

  return granted;
}


/**
 * Avalia os pré-requisitos de um ritual (círculo máximo de acesso e pré-requisitos descritivos):
 * - Se (ritual.circle || 1) > maxCircle, registra pendência de círculo:
 *   "Requer acesso a rituais de Xº círculo (atual: Yº círculo)".
 * - Se ritual.prerequisite estiver preenchido, avalia checkPrerequisite e mescla as pendências.
 * - Retorna { met: boolean, details: string, unmetDetails: string[] }.
 */
export function checkRitualPrerequisites(
  ritual: { circle?: number; prerequisite?: string; name?: string },
  character: Character | null | undefined,
  maxCircle: number,
  getEntityById?: (id: string) => CompendiumEntity | undefined,
  context?: PrereqContext
): { met: boolean; details: string; unmetDetails: string[] } {
  const unmetDetails: string[] = [];
  const requiredCircle = ritual.circle || 1;

  if (requiredCircle > maxCircle) {
    unmetDetails.push(
      `Requer acesso a rituais de ${requiredCircle}º círculo (atual: ${maxCircle}º círculo)`
    );
  }

  if (ritual.prerequisite) {
    const prereqRes = checkPrerequisite(
      ritual.prerequisite,
      character,
      getEntityById,
      context
    );
    if (!prereqRes.met) {
      if (prereqRes.unmetDetails && prereqRes.unmetDetails.length > 0) {
        unmetDetails.push(...prereqRes.unmetDetails);
      } else if (prereqRes.details) {
        unmetDetails.push(prereqRes.details);
      }
    }
  }

  const met = unmetDetails.length === 0;
  return {
    met,
    details: met ? 'Requisitos atendidos' : unmetDetails.join('; '),
    unmetDetails,
  };
}

/**
 * Consolida bônus numéricos passivos de perícias e Defesa provenientes de poderes,
 * origens e habilidades de trilha (ex: Vontade Inabalável, Reflexos Defensivos,
 * Policial/Patrulha, Especialista em Proteção Leve, Gatuno, Iniciativa Aprimorada,
 * O Sorriso, Ser Escarificado, Diplomata/Conexões, Profetizado/Luta ou Fuga).
 *
 * Não aplica bônus condicionais de "treinamento ou +2", evitando somar +2 indevidamente
 * quando o personagem apenas adquiriu o grau Treinado pela fonte.
 */
export interface PassiveAbilityBonusesResult {
  skillBonuses: Record<string, number>;
  skillAttributeOverrides?: Record<string, keyof CharacterAttributes>;
  defenseOtherBonus: number;
  loadBonus: number;
  hasInventarioOrganizado: boolean;
  hasInventarioOtimizado?: boolean;
  hasMochileiro?: boolean;
  hasTanqueDeGuerra?: boolean;
  encararAMortePeBonus?: number;
  intAttributeBonus?: number;
  forAttributeBonus?: number;
  agiAttributeBonus?: number;
  preAttributeBonus?: number;
  ritualDtBonus?: number;
  hasTeoricoDaConspiracao?: boolean;
  hasExperimento?: boolean;
  hasCascaGrossa: boolean;
  hasMonstruosoEnergiaBlockRd?: boolean;
  hasMagnata: boolean;
  displacementBonusMeters: number;
  resistancesList: string[];
}

export function extractPassiveAbilitySkillAndDefenseBonuses(
  character: CharacterSheet,
  getEntityById?: (id: string) => CompendiumEntity | undefined,
  options?: {
    effectivePvMax?: number;
    effectiveAttributes?: CharacterAttributes;
  }
): PassiveAbilityBonusesResult {
  const norm = (s?: string) =>
    (s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/_/g, ' ');

  const vitals = calculateCharacterVitals(character, getEntityById);
  const skillBonuses: Record<string, number> = { ...(vitals.skillBonuses || {}) };
  let defenseOtherBonus = vitals.defenseBonusFromPowers || 0;

  const addSkillBonus = (skillName: string, delta: number) => {
    skillBonuses[skillName] = (skillBonuses[skillName] || 0) + delta;
  };

  const originEnt = getEntityById && character.originId ? getEntityById(character.originId) : null;
  const originStr = norm(`${character.originId || ''} ${originEnt?.name || ''} ${originEnt?.powerName || ''}`);

  const trackEnt = getEntityById && character.trackId ? getEntityById(character.trackId) : null;
  const trackStr = norm(`${character.trackId || ''} ${trackEnt?.name || ''}`);
  const trackParsed = parseTrackAbilities(trackEnt?.description || '');
  const nex = character.nex ?? 5;

  const unlockedTrackAbilities = Object.entries(trackParsed)
    .filter(([nexKey]) => Number(nexKey) <= nex)
    .map(([, val]) => norm(`${val.title} ${val.description}`));

  const abilityTexts = [
    ...(character.abilities || []).map((ab) => norm(`${ab.name} ${ab.description || ''}`)),
    ...(character.entityIds || []).map((id) => {
      const ent = getEntityById ? getEntityById(id) : null;
      return norm(`${id} ${ent?.name || ''} ${ent?.description || ''}`);
    }),
    ...unlockedTrackAbilities,
  ];

  const hasTextMatch = (pattern: RegExp) => abilityTexts.some((t) => pattern.test(t));

  // Origens com bônus passivo incondicional em perícia específica
  if (originStr.includes('diplomata') || originStr.includes('conexoes')) {
    addSkillBonus('Diplomacia', 2);
  }
  if (originStr.includes('profetizado') || originStr.includes('luta ou fuga')) {
    addSkillBonus('Vontade', 2);
  }

  // Granadeiro Blaster (NEX 10% - Meus Bebês): +5 em Profissão se já for treinado
  const isGranadeiroMeusBebes =
    (trackStr.includes('granadeiro blaster') && nex >= 10) || hasTextMatch(/meus bebes/);
  if (isGranadeiroMeusBebes && (character.skills?.['Profissão']?.degree || 0) >= 5) {
    addSkillBonus('Profissão', 5);
  }

  // Experimento (SaH): +2 na perícia física escolhida (quando registrada em abilities)
  const hasExperimento =
    originStr.includes('experimento') || hasTextMatch(/mutacao \(experimento\)/);
  if (hasExperimento) {
    const physicalSkill = OFFICIAL_SKILLS_LIST.find((sk) => {
      if (sk.attr !== 'FOR' && sk.attr !== 'AGI' && sk.attr !== 'VIG') return false;
      const skNorm = norm(sk.name);
      return (character.abilities || []).some((ab) => {
        const abNorm = norm(`${ab.name} ${ab.description || ''}`);
        if (!abNorm.includes('mutacao') && !abNorm.includes('experimento')) return false;
        return new RegExp(`\\+2\\s*(?:em\\s+)?${skNorm}\\b`).test(abNorm);
      });
    });
    if (physicalSkill) {
      addSkillBonus(physicalSkill.name, 2);
    }
  }

  // Cindy (Aliada - AS#03): +5 em Diplomacia, Enganação e Intimidação quando equipada no inventário
  const hasEquippedCindyAlly = (character.inventory || []).some((item) => {
    if (item.equipped === false || (item.quantity ?? 1) <= 0) return false;
    return (
      item.sourceEntityId === 'item__arquivos_secretos_03__cindy' ||
      norm(item.name) === 'cindy'
    );
  });
  if (hasEquippedCindyAlly) {
    addSkillBonus('Diplomacia', 5);
    addSkillBonus('Enganação', 5);
    addSkillBonus('Intimidação', 5);
  }

  // Trilha: Operações Especiais (NEX 10% - Iniciativa Aprimorada -> +5 em Iniciativa)
  if (
    hasTextMatch(/iniciativa aprimorada/) ||
    (trackStr.includes('operacoes especiais') && nex >= 10)
  ) {
    addSkillBonus('Iniciativa', 5);
  }

  // Trilha: Infiltrador (NEX 40% - Gatuno -> +5 em Atletismo e Crime)
  if (
    hasTextMatch(/\bgatuno\b/) ||
    (trackStr.includes('infiltrador') && nex >= 40)
  ) {
    addSkillBonus('Atletismo', 5);
    addSkillBonus('Crime', 5);
  }

  // Trilha: Agente Secreto (NEX 40% - O Sorriso -> +2 em Diplomacia e Enganação)
  if (
    hasTextMatch(/o sorriso/) ||
    (trackStr.includes('agente secreto') && nex >= 40)
  ) {
    addSkillBonus('Diplomacia', 2);
    addSkillBonus('Enganação', 2);
  }

  // Trilha: Monstruoso Ocultista (NEX 10% - Ser Escarificado -> +2 Ocultismo, -2 Diplomacia/Enganação/Intuição)
  if (
    hasTextMatch(/ser escarificado/) ||
    (trackStr.includes('monstruoso') && trackStr.includes('ocultista') && nex >= 10)
  ) {
    addSkillBonus('Ocultismo', 2);
    addSkillBonus('Diplomacia', -2);
    addSkillBonus('Enganação', -2);
    addSkillBonus('Intuição', -2);
  }

  // Capacidade de carga, proteção/RD, crédito, deslocamento e resistências passivas
  const hasInventarioOrganizado = hasTextMatch(/inventario organizado/);
  const hasInventarioOtimizado =
    hasTextMatch(/inventario otimizado/) ||
    (trackStr.includes('tecnico') && nex >= 10);
  const hasBibliotecarioForcaDoSaber =
    (trackStr.includes('bibliotecario') && nex >= 99) ||
    hasTextMatch(/a forca do saber/);
  const intAttributeBonus = hasBibliotecarioForcaDoSaber ? 1 : 0;
  const hasGraduadoRituaisEficientes =
    (trackStr.includes('graduado') && nex >= 65) ||
    hasTextMatch(/rituais eficientes/);
  const ritualDtBonus = hasGraduadoRituaisEficientes ? 5 : 0;
  const hasCascaGrossa =
    hasTextMatch(/casca grossa/) || (trackStr.includes('tropa de choque') && nex >= 10);
  const hasInquebravel =
    (trackStr.includes('tropa de choque') && nex >= 99) ||
    unlockedTrackAbilities.some((t) => /\binquebravel\b/.test(t)) ||
    (character.abilities || []).some((ab) => /\binquebravel\b/.test(norm(ab.name)));
  const hasMagnata =
    originStr.includes('magnata') || hasTextMatch(/patrocinador da ordem/);
  const hasMuambeiroMascate =
    hasTextMatch(/\bmascate\b/) || (trackStr.includes('muambeiro') && nex >= 10);
  const hasMochileiro = hasTextMatch(/\bmochileiro\b/);

  const effectiveIntForPassives = Math.max(
    0,
    options?.effectiveAttributes?.INT !== undefined
      ? options.effectiveAttributes.INT
      : (character.attributes?.INT || 0) + intAttributeBonus
  );
  let loadBonus = 0;
  if (hasInventarioOrganizado) {
    loadBonus += effectiveIntForPassives;
  }
  if (hasInventarioOtimizado) {
    loadBonus += 5 * effectiveIntForPassives;
  }
  if (hasMuambeiroMascate) {
    loadBonus += 5;
  }
  if (hasMochileiro) {
    loadBonus += 5;
  }

  // Substituições de atributo-chave de perícia e bônus de Observador (+INT em Intuição)
  const skillAttributeOverrides: Record<string, keyof CharacterAttributes> = {};
  if (hasTextMatch(/racionalidade inflexivel/)) {
    skillAttributeOverrides['Vontade'] = 'INT';
  }
  if (hasTextMatch(/olhar sinistro/)) {
    skillAttributeOverrides['Ocultismo'] = 'PRE';
  }
  if (hasTextMatch(/\bvalentao\b/)) {
    skillAttributeOverrides['Intimidação'] = 'FOR';
  }
  if (hasTextMatch(/\bobservador\b/) && effectiveIntForPassives !== 0) {
    addSkillBonus('Intuição', effectiveIntForPassives);
  }

  let displacementBonusMeters = 0;
  if (hasTextMatch(/\batletico\b/)) {
    displacementBonusMeters += 3;
  }
  if (hasTextMatch(/correria desesperada/)) {
    displacementBonusMeters += 3;
  }

  // Monstruoso passivos (defesa, deslocamento, RD por elemento e penalidade de PRE em NEX 65%)
  const detectedVitalsMods = detectVitalsModifiers(character, getEntityById);
  const normMonstAffinity = norm(character.affinity);
  if (detectedVitalsMods.monstruosoVariant === 'especialista' && nex >= 10 && normMonstAffinity === 'energia') {
    displacementBonusMeters += 6;
  }
  if (detectedVitalsMods.monstruosoVariant === 'combatente' && nex >= 10 && normMonstAffinity === 'conhecimento') {
    defenseOtherBonus += effectiveIntForPassives;
  }
  const hasMonstruosoEnergiaBlockRd =
    detectedVitalsMods.monstruosoVariant === 'combatente' && nex >= 10 && normMonstAffinity === 'energia';
  const preAttributeBonus = detectedVitalsMods.monstruosoVariant && nex >= 65 ? -1 : 0;

  // Resistências passivas de "Resistir a Elemento" (ex: "Resistir a Sangue", "Resistir a Elemento (Morte)")
  const resistancesList: string[] = [];
  const elementNames: Array<{ key: string; label: 'Sangue' | 'Morte' | 'Conhecimento' | 'Energia' }> = [
    { key: 'sangue', label: 'Sangue' },
    { key: 'morte', label: 'Morte' },
    { key: 'conhecimento', label: 'Conhecimento' },
    { key: 'energia', label: 'Energia' },
  ];
  const resistanceByElement = new Map<string, number>();

  const inspectResistSource = (rawName: string, rawDesc: string) => {
    const cleanName = norm(rawName);
    // Remove trecho padrão "Escolha entre Conhecimento, Energia, Morte ou Sangue" antes de buscar elemento específico
    const strippedDesc = norm(rawDesc).replace(/escolha entre[^.!?\n]+/g, ' ');
    const combined = `${cleanName} ${strippedDesc}`;
    if (!combined.includes('resistir')) return;

    for (const el of elementNames) {
      const explicitDirect = new RegExp(`resistir\\s+a\\s+${el.key}|${el.key}\\s+(?:10|20)|escolhido\\s*[:\\-]\\s*${el.key}`);
      if (cleanName.includes(el.key) || explicitDirect.test(combined)) {
        const hasElAffinity =
          cleanName.includes('afinidade') ||
          (norm(character.affinity) === el.key && nex >= 50);
        const val = hasElAffinity ? 20 : 10;
        const prev = resistanceByElement.get(el.label) || 0;
        if (val > prev) {
          resistanceByElement.set(el.label, val);
        }
      }
    }
  };

  for (const ab of character.abilities || []) {
    inspectResistSource(ab.name || '', ab.description || '');
  }
  for (const id of character.entityIds || []) {
    const ent = getEntityById ? getEntityById(id) : null;
    inspectResistSource(ent?.name || id, ent?.description || '');
  }
  for (const [elLabel, val] of resistanceByElement.entries()) {
    resistancesList.push(`${elLabel} ${val}`);
  }

  // Sangue de Ferro (Afinidade): imune a venenos e doenças (LB p. 116)
  if (detectedVitalsMods.hasSangueDeFerro && detectedVitalsMods.hasSangueDeFerroAffinity) {
    resistancesList.push('Imune a venenos e doenças');
  }

  // Monstruoso (Combatente - SaH p. 18): RD 5/10/15/20 por patamar de NEX (10/40/65/99)
  if (detectedVitalsMods.monstruosoVariant === 'combatente' && nex >= 10) {
    const monstRd = nex >= 99 ? 20 : nex >= 65 ? 15 : nex >= 40 ? 10 : 5;
    if (normMonstAffinity === 'sangue') {
      resistancesList.push(`Balístico ${monstRd}`, `Sangue ${monstRd}`);
    } else if (normMonstAffinity === 'morte') {
      resistancesList.push(`Perfuração ${monstRd}`, `Morte ${monstRd}`);
    } else if (normMonstAffinity === 'conhecimento') {
      resistancesList.push(`Balístico ${monstRd}`, `Conhecimento ${monstRd}`);
    } else if (normMonstAffinity === 'energia') {
      resistancesList.push(`Corte ${monstRd}`, `Eletricidade ${monstRd}`, `Fogo ${monstRd}`, `Energia ${monstRd}`);
      if (nex >= 65) {
        resistancesList.push(`Químico ${monstRd}`);
      }
    }
  }

  // Tropa de Choque 99% (Inquebrável - LB p. 25): +5 Defesa e RD 5 enquanto Machucado
  const refPvMax =
    options?.effectivePvMax && options.effectivePvMax > 0
      ? options.effectivePvMax
      : (character.pvMax ?? 0) > 0
      ? character.pvMax
      : vitals.pvMax;
  const isMachucado =
    refPvMax > 0 && (character.pvCurrent ?? refPvMax) <= Math.floor(refPvMax / 2);
  if (hasInquebravel && isMachucado) {
    defenseOtherBonus += 5;
    resistancesList.push('RD 5');
  }

  // Sangue Fervente (LB p. 116): +1 FOR (+2 com Afinidade) enquanto Machucado
  let forAttributeBonus = 0;
  const agiAttributeBonus = 0;
  if (hasTextMatch(/sangue fervente/) && isMachucado) {
    const hasSangueFerventeAffinity =
      (character.abilities || []).some(
        (ab) => norm(ab.name).includes('sangue fervente') && norm(ab.name).includes('afinidade')
      ) ||
      (norm(character.affinity) === 'sangue' && nex >= 50);
    forAttributeBonus += hasSangueFerventeAffinity ? 2 : 1;
  }

  // Sangue Prazeroso (AS#01): RD 5 enquanto Machucado
  if (hasTextMatch(/sangue prazeroso/) && isMachucado) {
    resistancesList.push('RD 5');
  }

  // Experimento (SaH): RD 2 geral
  if (hasExperimento) {
    resistancesList.push('RD 2');
  }

  // Exorcizado (AS#07): RD 5 contra elemento escolhido em O Que Restou
  const hasExorcizado =
    originStr.includes('exorcizado') || hasTextMatch(/o que restou/);
  if (hasExorcizado) {
    const exorcizadoElements = ['Sangue', 'Morte', 'Conhecimento', 'Energia', 'Medo'] as const;
    for (const ab of character.abilities || []) {
      const abNorm = norm(`${ab.name} ${ab.description || ''}`);
      if (!abNorm.includes('exorcizado') && !abNorm.includes('o que restou')) continue;
      const matchedEl = exorcizadoElements.find(
        (el) =>
          new RegExp(`exorcizado\\s*[:\\-]\\s*${norm(el)}|rd\\s*5\\s+contra\\s+${norm(el)}`).test(
            abNorm
          )
      );
      if (matchedEl) {
        resistancesList.push(`${matchedEl} 5`);
      }
    }
  }

  // Teórico da Conspiração (Eu Já Sabia - LB p. 31): RD Mental = INT
  const hasTeoricoDaConspiracao =
    originStr.includes('teorico da conspiracao') ||
    originStr.includes('eu ja sabia') ||
    hasTextMatch(/\beu ja sabia\b/);
  if (hasTeoricoDaConspiracao && effectiveIntForPassives > 0) {
    resistancesList.push(`Mental ${effectiveIntForPassives}`);
  }

  // Transtornado Arrependido (Sofrimento de Sangue - AS#01): RD Mental 2 + floor(sangueCount / 2)
  const hasTranstornadoArrependido =
    originStr.includes('transtornado arrependido') ||
    originStr.includes('sofrimento de sangue') ||
    hasTextMatch(/sofrimento de sangue/);
  if (hasTranstornadoArrependido) {
    const countedSangueKeys = new Set<string>();
    let sangueCount = 0;
    const isSangueElementValue = (rawEl: unknown): boolean => {
      if (typeof rawEl === 'string') return norm(rawEl).includes('sangue');
      if (Array.isArray(rawEl)) return rawEl.some((x) => norm(String(x)).includes('sangue'));
      return false;
    };

    for (const id of character.entityIds || []) {
      const ent = getEntityById ? getEntityById(id) : null;
      const catOk = !ent?.category || ent.category === 'ritual' || ent.category === 'power';
      const hasSangueEl = ent
        ? catOk &&
          (isSangueElementValue(ent.element) ||
            isSangueElementValue((ent as unknown as { elements?: unknown }).elements))
        : norm(id).includes('sangue');
      if (hasSangueEl) {
        const nameKey = norm(ent?.name || id);
        if (!countedSangueKeys.has(id) && !countedSangueKeys.has(nameKey)) {
          sangueCount += 1;
          countedSangueKeys.add(id);
          if (nameKey) countedSangueKeys.add(nameKey);
        }
      }
    }

    for (const ab of character.abilities || []) {
      if (ab.type && ab.type !== 'ritual' && ab.type !== 'poder') continue;
      const abId = ab.id || '';
      const nameKey = norm(ab.name);
      if ((abId && countedSangueKeys.has(abId)) || (nameKey && countedSangueKeys.has(nameKey))) {
        continue;
      }
      const ent = abId && getEntityById ? getEntityById(abId) : null;
      const abEl = (ab as unknown as { element?: unknown }).element;
      const abElements = (ab as unknown as { elements?: unknown }).elements;
      const hasSangue = ent
        ? isSangueElementValue(ent.element) ||
          isSangueElementValue((ent as unknown as { elements?: unknown }).elements)
        : isSangueElementValue(abEl) ||
          isSangueElementValue(abElements) ||
          /\bsangue\b/.test(nameKey) ||
          /elemento\s*[:\-]?\s*sangue/.test(norm(ab.description));
      if (hasSangue) {
        sangueCount += 1;
        if (abId) countedSangueKeys.add(abId);
        if (nameKey) countedSangueKeys.add(nameKey);
      }
    }

    resistancesList.push(`Mental ${2 + Math.floor(sangueCount / 2)}`);
  }

  // Intuitivo 65% (Inabalável - LB p. 33): RD Mental 10 e Paranormal 10
  const hasIntuitivoInabalavel =
    (trackStr.includes('intuitivo') && nex >= 65) ||
    unlockedTrackAbilities.some((t) => /\binabalavel\b/.test(t) && !t.includes('vontade inabalavel')) ||
    (character.abilities || []).some((ab) => {
      const n = norm(ab.name);
      return n === 'inabalavel' || n.startsWith('inabalavel (');
    });
  if (hasIntuitivoInabalavel) {
    resistancesList.push('Mental 10');
    resistancesList.push('Paranormal 10');
  }

  const encararAMortePeBonus = detectedVitalsMods.hasEncararAMorte
    ? detectedVitalsMods.hasEncararAMorteAffinity
      ? 3
      : 1
    : 0;

  return {
    skillBonuses,
    skillAttributeOverrides,
    defenseOtherBonus,
    loadBonus,
    hasInventarioOrganizado,
    hasInventarioOtimizado,
    hasMochileiro,
    hasTanqueDeGuerra: Boolean(detectedVitalsMods.hasTanqueDeGuerra),
    encararAMortePeBonus,
    intAttributeBonus,
    forAttributeBonus,
    agiAttributeBonus,
    preAttributeBonus,
    ritualDtBonus,
    hasTeoricoDaConspiracao,
    hasExperimento,
    hasCascaGrossa,
    hasMonstruosoEnergiaBlockRd,
    hasMagnata,
    displacementBonusMeters,
    resistancesList,
  };
}

/**
 * Mescla um bônus salvo na ficha com o bônus passivo calculado de poderes/origens/trilhas,
 * evitando dupla contagem quando a ficha já armazenava esse bônus, sem sobrescrever ajustes manuais.
 */
export function mergePassiveSkillBonus(savedBonus: number, passiveBonus: number): number {
  if (passiveBonus > 0) {
    return savedBonus >= 0 ? Math.max(savedBonus, passiveBonus) : savedBonus + passiveBonus;
  }
  if (passiveBonus < 0) {
    if (savedBonus === 0) return passiveBonus;
    if (savedBonus <= passiveBonus) return savedBonus;
    return savedBonus + passiveBonus;
  }
  return savedBonus;
}

const CANONICAL_REPEATABLE_POWER_IDS = new Set<string>([
  'power__livro_base__transcender',
  'power__livro_base__treinamento_em_pericia',
  'power__livro_base__aprender_ritual',
  'power__sobrevivendo_ao_horror__foco_em_pericia',
  'power__arquivos_secretos_01__habilidade_aprimorada',
]);

const CANONICAL_REPEATABLE_POWER_NAMES = new Set<string>([
  'transcender',
  'treinamento em pericia',
  'aprender ritual',
  'foco em pericia',
  'habilidade aprimorada',
]);

function normalizePowerOwnershipName(name?: string | null): string {
  return (name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripPowerTrailingTags(name?: string | null): string {
  let cleaned = normalizePowerOwnershipName(name);
  let prev = '';
  while (cleaned !== prev) {
    prev = cleaned;
    cleaned = cleaned
      .replace(
        /\s*\((?:nex\s*\d+%?|\d+º?\s*estagio|afinidade|poder|poder\s+paranormal|ele\s+me\s+ensina|trilha|origem|classe|manual|[^)]*)\)\s*$/i,
        ''
      )
      .trim();
  }
  return cleaned;
}

/**
 * Indica se um poder pode ser escolhido múltiplas vezes pelas regras canônicas
 * (ex.: Transcender, Treinamento em Perícia, Aprender Ritual, Foco em Perícia, <Habilidade> Aprimorada).
 */
export function isRepeatablePower(
  power: Pick<CompendiumEntity, 'id' | 'name' | 'description'>
): boolean {
  if (power.id && CANONICAL_REPEATABLE_POWER_IDS.has(power.id)) {
    return true;
  }
  const normName = normalizePowerOwnershipName(power.name);
  if (normName && CANONICAL_REPEATABLE_POWER_NAMES.has(normName)) {
    return true;
  }
  const desc = power.description || '';
  if (/pode escolher es[st]e poder (?:v[aá]rias|outras|quantas) vezes/i.test(desc)) {
    return true;
  }
  return false;
}

/**
 * Verifica se o agente já possui o poder (em `entityIds` ou em `abilities` manuais/migradas).
 * Poderes canonicamente repetíveis retornam sempre `false` para permanecerem selecionáveis.
 */
export function characterAlreadyHasPower(
  character: Pick<CharacterSheet, 'entityIds' | 'abilities'> | null | undefined,
  power: Pick<CompendiumEntity, 'id' | 'name' | 'description'>
): boolean {
  if (!character || isRepeatablePower(power)) {
    return false;
  }

  const entityIds = character.entityIds || [];
  if (power.id && entityIds.includes(power.id)) {
    return true;
  }

  const targetNameNorm = normalizePowerOwnershipName(power.name);
  const abilities = character.abilities || [];
  for (const ab of abilities) {
    if (power.id && ab.id === power.id) {
      return true;
    }
    if (!targetNameNorm) continue;
    if (normalizePowerOwnershipName(ab.name) === targetNameNorm) {
      return true;
    }
    if (stripPowerTrailingTags(ab.name) === targetNameNorm) {
      return true;
    }
  }

  return false;
}



import {
  CharacterAttributes,
  CharacterRank,
  CharacterSheet,
  CharacterSkillEntry,
  CompendiumEntity,
  CustomWeapon,
} from '../types/compendium';
import {
  ResolvedCharacterEffectiveStats,
  resolveCharacterEffectiveStats,
  resolveEffectiveCreditLimit,
} from './characterEffectiveStats';
import {
  calculateCharacterVitals,
  CharacterVitalsResult,
  detectVitalsModifiers,
  extractPassiveAbilitySkillAndDefenseBonuses,
  getPeRoundLimit,
  getRecommendedRank,
  getStepCount,
  getSurvivorStage,
  getTenPercentStepCount,
  isSurvivorClass,
  mergePassiveSkillBonus,
  RANK_ITEM_LIMITS,
} from './progression';

export type RecalcStatKey =
  | 'pv'
  | 'pe'
  | 'san'
  | 'pd'
  | 'peRound'
  | 'dtRituals'
  | 'skills'
  | 'rank';

export type RecalcBreakdownTone = 'neutral' | 'positive' | 'negative' | 'paranormal' | 'info';

export interface RecalcBreakdownLine {
  label: string;
  valueText: string;
  detail?: string;
  tone?: RecalcBreakdownTone;
}

export interface DetectedParanormalPower {
  id: string;
  name: string;
  element?: string;
  source: 'entityIds' | 'abilities';
}

export interface TranscendenceDetectionResult {
  savedTranscendedCount: number;
  transcenderEntryCount: number;
  detectedParanormalPowers: DetectedParanormalPower[];
  excludedDedoPowers: string[];
  freeFromCultistaArrependido: boolean;
  recommendedTranscendedCount: number;
  maxTranscendedCount: number;
  hasDiscrepancy: boolean;
}

export interface RecalcSkillChange {
  skill: string;
  currentBonus: number;
  nextBonus: number;
  passiveBonus: number;
  delta: number;
  sources: string[];
}

export interface RecalcStatItem {
  key: RecalcStatKey;
  title: string;
  accentColor: string;
  icon: string;
  currentDisplay: number | string;
  calculatedDisplay: number | string;
  currentLabel: string;
  calculatedLabel: string;
  delta: number;
  hasDifference: boolean;
  defaultSelected: boolean;
  breakdownLines: RecalcBreakdownLine[];
  summaryNote?: string;
}

export interface RecalculateStatsPreview {
  items: RecalcStatItem[];
  transcendence: TranscendenceDetectionResult;
  effectiveTranscendedCount: number;
  calc: CharacterVitalsResult;
  currentEffective: ResolvedCharacterEffectiveStats;
  nextEffective: ResolvedCharacterEffectiveStats;
  nextStoredPvMax: number;
  nextStoredPeMax: number;
  nextStoredSanMax: number;
  nextStoredPdMax: number;
  updatedSkills: Record<string, CharacterSkillEntry>;
  skillChanges: RecalcSkillChange[];
  recommendedRank: CharacterRank;
  divergentCount: number;
  className: string;
  originName: string;
  trackName: string;
  isSurvivor: boolean;
  isPdMode: boolean;
  hasActiveMask: boolean;
  maskPvBonus: number;
  maskPeBonus: number;
}

function normalizeStr(s?: string | null): string {
  return (s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function isClassPowerSubcategory(sub?: string): boolean {
  const s = (sub || '').toLowerCase();
  return s.includes('combatente') || s.includes('especialista') || s.includes('ocultista');
}

function isTranscenderIdentifier(id?: string, name?: string): boolean {
  return (
    (id || '').toLowerCase().includes('transcender') ||
    normalizeStr(name).includes('transcender')
  );
}

function isParanormalPowerEntity(ent?: CompendiumEntity | null): boolean {
  if (!ent || ent.category !== 'power') return false;
  const sub = (ent.subCategory || '').toLowerCase();
  if (sub.includes('paranormal')) return true;
  if (!isClassPowerSubcategory(sub) && ent.element && ent.element !== 'Nenhum') {
    return true;
  }
  return false;
}

function stripAbilitySuffix(name?: string | null): string {
  let cleaned = normalizeStr(name);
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

function formatSigned(val: number): string {
  return val >= 0 ? `+${val}` : `${val}`;
}

function getBaseClassInfo(className: string): {
  label: string;
  basePvFlat: number;
  pvPerLevelFlat: number;
  basePeFlat: number;
  pePerLevelFlat: number;
  baseSan: number;
  sanPerLevel: number;
  basePdFlat: number;
  pdPerLevelFlat: number;
} {
  const norm = normalizeStr(className);
  if (norm.includes('combatente')) {
    return {
      label: 'Combatente',
      basePvFlat: 20,
      pvPerLevelFlat: 4,
      basePeFlat: 2,
      pePerLevelFlat: 2,
      baseSan: 12,
      sanPerLevel: 3,
      basePdFlat: 6,
      pdPerLevelFlat: 3,
    };
  }
  if (norm.includes('ocultista')) {
    return {
      label: 'Ocultista',
      basePvFlat: 12,
      pvPerLevelFlat: 2,
      basePeFlat: 4,
      pePerLevelFlat: 4,
      baseSan: 20,
      sanPerLevel: 5,
      basePdFlat: 10,
      pdPerLevelFlat: 5,
    };
  }
  if (norm.includes('sobrevivente')) {
    return {
      label: 'Sobrevivente',
      basePvFlat: 8,
      pvPerLevelFlat: 2,
      basePeFlat: 2,
      pePerLevelFlat: 1,
      baseSan: 8,
      sanPerLevel: 2,
      basePdFlat: 4,
      pdPerLevelFlat: 2,
    };
  }
  return {
    label: 'Especialista',
    basePvFlat: 16,
    pvPerLevelFlat: 3,
    basePeFlat: 3,
    pePerLevelFlat: 3,
    baseSan: 16,
    sanPerLevel: 4,
    basePdFlat: 8,
    pdPerLevelFlat: 4,
  };
}

function getPeAttributeInfo(
  attrs: CharacterAttributes,
  mods: ReturnType<typeof detectVitalsModifiers>
): { key: keyof CharacterAttributes; value: number; note?: string } {
  if (mods.hasRacionalidadeInflexivel && mods.monstruosoPeAttrKey) {
    const monVal = attrs[mods.monstruosoPeAttrKey] ?? 0;
    const intVal = attrs.INT ?? 0;
    if (intVal >= monVal) {
      return {
        key: 'INT',
        value: intVal,
        note: 'Racionalidade Inflexível (usa INT em vez de PRE)',
      };
    }
    return {
      key: mods.monstruosoPeAttrKey,
      value: monVal,
      note: `Monstruoso (${mods.monstruosoAffinity || 'Afinidade'})`,
    };
  }
  if (mods.monstruosoPeAttrKey) {
    return {
      key: mods.monstruosoPeAttrKey,
      value: attrs[mods.monstruosoPeAttrKey] ?? 0,
      note: `Monstruoso (${mods.monstruosoAffinity || 'Afinidade'})`,
    };
  }
  if (mods.hasRacionalidadeInflexivel) {
    return {
      key: 'INT',
      value: attrs.INT ?? 0,
      note: 'Racionalidade Inflexível (usa INT em vez de PRE)',
    };
  }
  return { key: 'PRE', value: attrs.PRE ?? 0 };
}

/**
 * Detecta poderes paranormais na ficha (compêndio ou adicionados manualmente)
 * para estimar corretamente quantos avanços tiveram Transcender (sem ganho de SAN).
 * Desconta automaticamente:
 *  - Poderes vinculados exclusivamente a um item Dedo Decepado equipado
 *  - 1 poder paranormal gratuito da origem Cultista Arrependido (que já paga metade da SAN inicial)
 */
export function detectParanormalTranscendences(
  character: CharacterSheet,
  getEntityById?: (id: string) => CompendiumEntity | undefined
): TranscendenceDetectionResult {
  const mods = detectVitalsModifiers(character, getEntityById);
  const className = mods.className || 'Especialista';
  const isSurvivor = isSurvivorClass(className) && (character.nex ?? 0) === 0;
  const savedTranscendedCount = Math.max(0, character.transcendedCount || 0);
  const maxTranscendedCount = isSurvivor ? 0 : Math.max(0, getStepCount(character.nex ?? 5) - 1);

  const dedoLinkedIds = new Set<string>();
  const dedoLinkedNames = new Set<string>();
  for (const item of character.inventory || []) {
    if (item.linkedParanormalPowerId) {
      dedoLinkedIds.add(item.linkedParanormalPowerId);
      const linkedEnt = getEntityById ? getEntityById(item.linkedParanormalPowerId) : undefined;
      const linkedNameNorm = normalizeStr(linkedEnt?.name || item.linkedParanormalPowerName);
      if (linkedNameNorm) dedoLinkedNames.add(linkedNameNorm);
    } else if (item.linkedParanormalPowerName) {
      dedoLinkedNames.add(normalizeStr(item.linkedParanormalPowerName));
    }
  }

  let transcenderEntityCount = 0;
  let transcenderAbilityCount = 0;
  const detectedParanormalPowers: DetectedParanormalPower[] = [];
  const excludedDedoPowers: string[] = [];
  const seenPowerKeys = new Set<string>();
  const seenDedoNames = new Set<string>();

  for (const eid of character.entityIds || []) {
    const ent = getEntityById ? getEntityById(eid) : undefined;
    if (isTranscenderIdentifier(eid, ent?.name)) {
      transcenderEntityCount += 1;
      continue;
    }
    if (!isParanormalPowerEntity(ent)) {
      continue;
    }
    const powerName = ent?.name || eid;
    const key = stripAbilitySuffix(powerName) || eid;
    if (dedoLinkedIds.has(eid) || (key && dedoLinkedNames.has(key))) {
      if (!seenDedoNames.has(key)) {
        seenDedoNames.add(key);
        excludedDedoPowers.push(powerName);
      }
      continue;
    }
    if (seenPowerKeys.has(key)) continue;
    seenPowerKeys.add(key);
    detectedParanormalPowers.push({
      id: eid,
      name: powerName,
      element: ent?.element && ent.element !== 'Nenhum' ? ent.element : undefined,
      source: 'entityIds',
    });
  }

  for (const ab of character.abilities || []) {
    const ent = ab.id && getEntityById ? getEntityById(ab.id) : undefined;
    if (isTranscenderIdentifier(ab.id, ab.name)) {
      transcenderAbilityCount += 1;
      continue;
    }
    const isRitual = ab.type === 'ritual' || normalizeStr(ab.originPage).includes('ritual');
    if (isRitual) continue;

    const originNorm = normalizeStr(ab.originPage);
    const isManualParanormal =
      isParanormalPowerEntity(ent) ||
      originNorm.includes('paranormal') ||
      originNorm.includes('transcender');
    if (!isManualParanormal) continue;

    const key = stripAbilitySuffix(ab.name) || ab.id;
    if (dedoLinkedIds.has(ab.id) || (key && dedoLinkedNames.has(key))) {
      if (!seenDedoNames.has(key)) {
        seenDedoNames.add(key);
        excludedDedoPowers.push(ab.name);
      }
      continue;
    }
    if (seenPowerKeys.has(key)) continue;
    seenPowerKeys.add(key);

    const extractedEl =
      ent?.element && ent.element !== 'Nenhum'
        ? ent.element
        : (ab.originPage || '').match(/Sangue|Morte|Conhecimento|Energia|Medo/i)?.[0];

    detectedParanormalPowers.push({
      id: ab.id,
      name: ab.name,
      element: extractedEl,
      source: 'abilities',
    });
  }

  const transcenderEntryCount = Math.max(transcenderEntityCount, transcenderAbilityCount);
  const rawParanormalCount = Math.max(detectedParanormalPowers.length, transcenderEntryCount);
  const freeFromCultistaArrependido = Boolean(mods.hasCultistaArrependido);
  const adjustedCount = Math.max(0, rawParanormalCount - (freeFromCultistaArrependido ? 1 : 0));
  const recommendedTranscendedCount = Math.min(maxTranscendedCount, adjustedCount);

  return {
    savedTranscendedCount,
    transcenderEntryCount,
    detectedParanormalPowers,
    excludedDedoPowers,
    freeFromCultistaArrependido,
    recommendedTranscendedCount,
    maxTranscendedCount,
    hasDiscrepancy: savedTranscendedCount !== recommendedTranscendedCount,
  };
}

function buildSkillSourcesMap(
  character: CharacterSheet,
  calc: CharacterVitalsResult,
  passiveBonuses: ReturnType<typeof extractPassiveAbilitySkillAndDefenseBonuses>,
  getEntityById?: (id: string) => CompendiumEntity | undefined
): Record<string, string[]> {
  const sources: Record<string, string[]> = {};
  const add = (skill: string, source: string) => {
    if (!sources[skill]) sources[skill] = [];
    if (!sources[skill].includes(source)) sources[skill].push(source);
  };

  for (const entry of calc.breakdown.skillBonusesList) {
    add(entry.skill, `${entry.source} (${formatSigned(entry.bonus)})`);
  }

  const originEnt = getEntityById && character.originId ? getEntityById(character.originId) : null;
  const originStr = normalizeStr(
    `${character.originId || ''} ${originEnt?.name || ''} ${originEnt?.powerName || ''}`
  );
  if (originStr.includes('diplomata') || originStr.includes('conexoes')) {
    add('Diplomacia', 'Diplomata / Conexões (+2)');
  }
  if (originStr.includes('profetizado') || originStr.includes('luta ou fuga')) {
    add('Vontade', 'Profetizado / Luta ou Fuga (+2)');
  }

  const trackEnt = getEntityById && character.trackId ? getEntityById(character.trackId) : null;
  const trackStr = normalizeStr(`${character.trackId || ''} ${trackEnt?.name || ''}`);
  const nex = character.nex ?? 5;
  if (trackStr.includes('operacoes especiais') && nex >= 10) {
    add('Iniciativa', 'Operações Especiais (+5)');
  }
  if (trackStr.includes('infiltrador') && nex >= 40) {
    add('Atletismo', 'Infiltrador / Gatuno (+5)');
    add('Crime', 'Infiltrador / Gatuno (+5)');
  }
  if (trackStr.includes('agente secreto') && nex >= 40) {
    add('Diplomacia', 'Agente Secreto / O Sorriso (+2)');
    add('Enganação', 'Agente Secreto / O Sorriso (+2)');
  }
  if (trackStr.includes('monstruoso') && trackStr.includes('ocultista') && nex >= 10) {
    add('Ocultismo', 'Ser Escarificado (+2)');
    add('Diplomacia', 'Ser Escarificado (-2)');
    add('Enganação', 'Ser Escarificado (-2)');
    add('Intuição', 'Ser Escarificado (-2)');
  }

  for (const [skill, val] of Object.entries(passiveBonuses.skillBonuses)) {
    if (val !== 0 && (!sources[skill] || sources[skill].length === 0)) {
      add(skill, `Passivo da ficha (${formatSigned(val)})`);
    }
  }

  return sources;
}

function isParanormalModifierName(name: string): boolean {
  const n = normalizeStr(name);
  return (
    n.includes('sangue de ferro') ||
    n.includes('potencial aprimorado') ||
    n.includes('ser amaldicoado') ||
    n.includes('monstruoso') ||
    n.includes('encarar a morte') ||
    n.includes('transcend') ||
    n.includes('paranormal')
  );
}

/**
 * Monta o diagnóstico completo de recálculo da ficha com justificativas linha a linha
 * para cada status, sem mutar a ficha original.
 */
export function buildRecalculatePreview(
  character: CharacterSheet,
  options?: {
    getEntityById?: (id: string) => CompendiumEntity | undefined;
    customWeapons?: CustomWeapon[];
    transcendedCountOverride?: number;
  }
): RecalculateStatsPreview {
  const getEntityById = options?.getEntityById;
  const customWeapons = options?.customWeapons;

  const transcendence = detectParanormalTranscendences(character, getEntityById);
  const rawOverride = options?.transcendedCountOverride;
  const effectiveTranscendedCount =
    rawOverride !== undefined
      ? Math.max(0, Math.min(transcendence.maxTranscendedCount, rawOverride))
      : transcendence.recommendedTranscendedCount;

  const currentEffective = resolveCharacterEffectiveStats(character, {
    getEntityById,
    customWeapons,
  });

  const mods = detectVitalsModifiers(character, getEntityById);
  const className = mods.className || 'Especialista';
  const originEnt = getEntityById && character.originId ? getEntityById(character.originId) : null;
  const trackEnt = getEntityById && character.trackId ? getEntityById(character.trackId) : null;
  const originName = originEnt?.name || character.originId || 'Não definida';
  const trackName = trackEnt?.name || character.trackId || 'Nenhuma';

  const isSurvivor = isSurvivorClass(className) && (character.nex ?? 0) === 0;
  const isPdMode = Boolean(character.useDeterminationPoints);
  const survivorStage = getSurvivorStage(character);
  const nex = character.nex ?? 5;
  const nexSteps = getStepCount(nex);
  const totalLevels = nex <= 0 ? 1 : nex >= 99 ? 20 : Math.max(1, Math.floor(nex / 5));
  const extraAdvances = isSurvivor ? Math.max(0, survivorStage - 1) : Math.max(0, totalLevels - 1);
  const tenPercentSteps = getTenPercentStepCount(nex);

  const calc = calculateCharacterVitals(character, getEntityById, {
    transcendedCount: effectiveTranscendedCount,
  });
  const passiveBonuses = extractPassiveAbilitySkillAndDefenseBonuses(character, getEntityById);

  // Atualiza bônus passivos de perícias sem sobrescrever ajustes manuais / customName
  const updatedSkills: Record<string, CharacterSkillEntry> = { ...(character.skills || {}) };
  const skillSourcesMap = buildSkillSourcesMap(character, calc, passiveBonuses, getEntityById);
  const skillChanges: RecalcSkillChange[] = [];

  for (const [skName, pVal] of Object.entries(passiveBonuses.skillBonuses)) {
    if (pVal !== undefined && pVal !== 0) {
      const existing = updatedSkills[skName] || { degree: 0, bonus: 0 };
      const curBonus = existing.bonus || 0;
      const nextBonus = mergePassiveSkillBonus(curBonus, pVal);
      updatedSkills[skName] = {
        ...existing,
        degree: existing.degree || 0,
        bonus: nextBonus,
      };
      if (nextBonus !== curBonus) {
        skillChanges.push({
          skill: skName,
          currentBonus: curBonus,
          nextBonus,
          passiveBonus: pVal,
          delta: nextBonus - curBonus,
          sources: skillSourcesMap[skName] || [`Passivo (${formatSigned(pVal)})`],
        });
      }
    }
  }

  const hasActiveMask = Boolean(character.maskConfig?.enabled && character.maskConfig?.isActive);
  const maskPvBonus = hasActiveMask ? 20 : 0;
  const maskPeBonus = hasActiveMask ? 10 : 0;

  const nextStoredPvMax = calc.pvMax + maskPvBonus;
  const nextStoredPeMax = calc.peMax + maskPeBonus;
  const nextStoredSanMax = calc.sanMax;
  const nextStoredPdMax = calc.pdMax + maskPeBonus;

  const nextEffective = resolveCharacterEffectiveStats(
    {
      ...character,
      pvMax: nextStoredPvMax,
      peMax: nextStoredPeMax,
      sanMax: nextStoredSanMax,
      pdMax: nextStoredPdMax,
      peRound: calc.peRound,
      dtRituals: calc.dtRituals,
      skills: updatedSkills,
      transcendedCount: effectiveTranscendedCount,
    },
    { getEntityById, customWeapons }
  );

  const baseInfo = getBaseClassInfo(className);
  const attrs = character.attributes || { AGI: 1, FOR: 1, INT: 1, PRE: 1, VIG: 1 };
  const peAttrInfo = getPeAttributeInfo(attrs, mods);
  const effPvBaseFlat = mods.hasVitalidadeSofrida ? 24 : baseInfo.basePvFlat;
  const effPvPerLevelFlat = mods.hasVitalidadeSofrida ? 6 : baseInfo.pvPerLevelFlat;
  const pvPerLevel = isSurvivor ? 2 : Math.max(1, effPvPerLevelFlat + attrs.VIG);
  const pePerLevel = isSurvivor ? 1 : Math.max(1, baseInfo.pePerLevelFlat + peAttrInfo.value);
  const sanPerLevel = isSurvivor ? 2 : baseInfo.sanPerLevel;
  const pdPerLevel = isSurvivor ? 2 : Math.max(1, baseInfo.pdPerLevelFlat + peAttrInfo.value);

  const items: RecalcStatItem[] = [];

  // -------------------------------------------------------------------------
  // 1. PV (Pontos de Vida)
  // -------------------------------------------------------------------------
  const pvLines: RecalcBreakdownLine[] = [
    {
      label: mods.hasVitalidadeSofrida
        ? `Base ${baseInfo.label} (Vitalidade Sofrida)`
        : `Base ${baseInfo.label}`,
      valueText: `${calc.breakdown.basePv}`,
      detail: `${effPvBaseFlat} + ${attrs.VIG} VIG`,
      tone: 'neutral',
    },
    {
      label: isSurvivor
        ? `Evolução (${extraAdvances} estágio${extraAdvances === 1 ? '' : 's'} além do 1º)`
        : `Avanços de NEX (${extraAdvances}× acima de 5%)`,
      valueText: formatSigned(calc.breakdown.pvFromNex),
      detail: isSurvivor
        ? `${extraAdvances} × 2 fixo`
        : `${extraAdvances} × (${effPvPerLevelFlat} + ${attrs.VIG} VIG = ${pvPerLevel})`,
      tone: calc.breakdown.pvFromNex > 0 ? 'positive' : 'neutral',
    },
  ];
  for (const bonus of calc.breakdown.pvBonuses) {
    const isPara = isParanormalModifierName(bonus.name);
    pvLines.push({
      label: bonus.name,
      valueText: formatSigned(bonus.value),
      detail:
        normalizeStr(bonus.name).includes('sangue de ferro')
          ? `${nexSteps} passos × 2 PV`
          : normalizeStr(bonus.name).includes('vitalidade reforcada') ||
            normalizeStr(bonus.name).includes('casca grossa') ||
            normalizeStr(bonus.name).includes('desgarrado')
          ? `${nexSteps} passos × 1 PV`
          : undefined,
      tone: isPara ? 'paranormal' : bonus.value >= 0 ? 'positive' : 'negative',
    });
  }
  if (hasActiveMask) {
    pvLines.push({
      label: `Máscara Ativa (${character.maskConfig?.maskName || 'Forma Suprema'})`,
      valueText: `+${maskPvBonus}`,
      tone: 'paranormal',
    });
  }
  if (nextEffective.itemPvBonusTotal !== 0) {
    pvLines.push({
      label: 'Itens / Atributos de Itens Equipados',
      valueText: formatSigned(nextEffective.itemPvBonusTotal),
      detail: 'Aplicado dinamicamente (não duplica ao recalcular)',
      tone: 'info',
    });
  }

  const pvDelta = nextEffective.effectivePvMax - currentEffective.effectivePvMax;
  items.push({
    key: 'pv',
    title: 'PV (Pontos de Vida)',
    accentColor: '#EF4444',
    icon: 'heart-outline',
    currentDisplay: currentEffective.effectivePvMax,
    calculatedDisplay: nextEffective.effectivePvMax,
    currentLabel: `${currentEffective.effectivePvMax} PV`,
    calculatedLabel: `${nextEffective.effectivePvMax} PV`,
    delta: pvDelta,
    hasDifference: pvDelta !== 0 || (character.pvMax || 0) !== nextStoredPvMax,
    defaultSelected: true,
    breakdownLines: pvLines,
    summaryNote:
      pvDelta > 0
        ? `Aumenta o PV máximo em ${formatSigned(pvDelta)}.`
        : pvDelta < 0
        ? `Corrige o PV máximo em ${pvDelta} (ex.: após reduzir NEX manualmente ou soma duplicada).`
        : 'O PV máximo já está alinhado com as regras.',
  });

  // -------------------------------------------------------------------------
  // 2A. PE e SAN (modo padrão) OU 2B. PD (modo Pontos de Determinação)
  // -------------------------------------------------------------------------
  if (isPdMode) {
    const pdLines: RecalcBreakdownLine[] = [
      {
        label: `Base ${baseInfo.label} (Modo PD — SH p. 105)`,
        valueText: `${calc.breakdown.basePd}`,
        detail: `${baseInfo.basePdFlat} + ${peAttrInfo.value} ${peAttrInfo.key}${
          peAttrInfo.note ? ` • ${peAttrInfo.note}` : ''
        }`,
        tone: 'neutral',
      },
      {
        label: isSurvivor
          ? `Evolução (${extraAdvances} estágio${extraAdvances === 1 ? '' : 's'} além do 1º)`
          : `Avanços de NEX (${extraAdvances}× acima de 5%)`,
        valueText: formatSigned(calc.breakdown.pdFromNex),
        detail: isSurvivor
          ? `${extraAdvances} × 2 fixo`
          : `${extraAdvances} × (${baseInfo.pdPerLevelFlat} + ${peAttrInfo.value} ${peAttrInfo.key} = ${pdPerLevel})`,
        tone: calc.breakdown.pdFromNex > 0 ? 'positive' : 'neutral',
      },
    ];
    for (const bonus of calc.breakdown.pdBonuses) {
      pdLines.push({
        label: bonus.name,
        valueText: formatSigned(bonus.value),
        tone: isParanormalModifierName(bonus.name)
          ? 'paranormal'
          : bonus.value >= 0
          ? 'positive'
          : 'negative',
      });
    }
    if (hasActiveMask) {
      pdLines.push({
        label: `Máscara Ativa (${character.maskConfig?.maskName || 'Forma Suprema'})`,
        valueText: `+${maskPeBonus}`,
        tone: 'paranormal',
      });
    }
    if (nextEffective.itemPdBonusTotal !== 0) {
      pdLines.push({
        label: 'Itens Equipados',
        valueText: formatSigned(nextEffective.itemPdBonusTotal),
        detail: 'Aplicado dinamicamente (não duplica ao recalcular)',
        tone: 'info',
      });
    }

    const pdDelta = nextEffective.effectivePdMax - currentEffective.effectivePdMax;
    const rawCurPdMax = character.pdMax ?? currentEffective.effectivePdMax;
    items.push({
      key: 'pd',
      title: 'PD (Pontos de Determinação)',
      accentColor: '#A855F7',
      icon: 'shield-half-outline',
      currentDisplay: currentEffective.effectivePdMax,
      calculatedDisplay: nextEffective.effectivePdMax,
      currentLabel: `${currentEffective.effectivePdMax} PD`,
      calculatedLabel: `${nextEffective.effectivePdMax} PD`,
      delta: pdDelta,
      hasDifference: pdDelta !== 0 || rawCurPdMax !== nextStoredPdMax,
      defaultSelected: true,
      breakdownLines: pdLines,
      summaryNote:
        pdDelta !== 0
          ? `Ajusta o PD máximo em ${formatSigned(pdDelta)}.`
          : 'No modo PD, Transcender não reduz PD diretamente (SH p. 105).',
    });
  } else {
    // PE
    const peLines: RecalcBreakdownLine[] = [
      {
        label: `Base ${baseInfo.label}`,
        valueText: `${calc.breakdown.basePe}`,
        detail: `${baseInfo.basePeFlat} + ${peAttrInfo.value} ${peAttrInfo.key}${
          peAttrInfo.note ? ` • ${peAttrInfo.note}` : ''
        }`,
        tone: 'neutral',
      },
      {
        label: isSurvivor
          ? `Evolução (${extraAdvances} estágio${extraAdvances === 1 ? '' : 's'} além do 1º)`
          : `Avanços de NEX (${extraAdvances}× acima de 5%)`,
        valueText: formatSigned(calc.breakdown.peFromNex),
        detail: isSurvivor
          ? `${extraAdvances} × 1 fixo`
          : `${extraAdvances} × (${baseInfo.pePerLevelFlat} + ${peAttrInfo.value} ${peAttrInfo.key} = ${pePerLevel})`,
        tone: calc.breakdown.peFromNex > 0 ? 'positive' : 'neutral',
      },
    ];
    for (const bonus of calc.breakdown.peBonuses) {
      const n = normalizeStr(bonus.name);
      peLines.push({
        label: bonus.name,
        valueText: formatSigned(bonus.value),
        detail: n.includes('vontade inabalavel')
          ? `${tenPercentSteps} passos de 10% × 1 PE`
          : n.includes('potencial aprimorado')
          ? `${nexSteps} passos × ${n.includes('afinidade') ? 2 : 1} PE`
          : n.includes('combatente esforcado')
          ? `${nexSteps} passos × 1 PE`
          : undefined,
        tone: isParanormalModifierName(bonus.name)
          ? 'paranormal'
          : bonus.value >= 0
          ? 'positive'
          : 'negative',
      });
    }
    if (hasActiveMask) {
      peLines.push({
        label: `Máscara Ativa (${character.maskConfig?.maskName || 'Forma Suprema'})`,
        valueText: `+${maskPeBonus}`,
        tone: 'paranormal',
      });
    }
    if (nextEffective.itemPeBonusTotal !== 0) {
      peLines.push({
        label: 'Itens Equipados',
        valueText: formatSigned(nextEffective.itemPeBonusTotal),
        detail: 'Aplicado dinamicamente (não duplica ao recalcular)',
        tone: 'info',
      });
    }

    const peDelta = nextEffective.effectivePeMax - currentEffective.effectivePeMax;
    items.push({
      key: 'pe',
      title: 'PE (Pontos de Esforço)',
      accentColor: '#F59E0B',
      icon: 'flash-outline',
      currentDisplay: currentEffective.effectivePeMax,
      calculatedDisplay: nextEffective.effectivePeMax,
      currentLabel: `${currentEffective.effectivePeMax} PE`,
      calculatedLabel: `${nextEffective.effectivePeMax} PE`,
      delta: peDelta,
      hasDifference: peDelta !== 0 || (character.peMax || 0) !== nextStoredPeMax,
      defaultSelected: true,
      breakdownLines: peLines,
      summaryNote:
        peDelta > 0
          ? `Aumenta o PE máximo em ${formatSigned(peDelta)}.`
          : peDelta < 0
          ? `Corrige o PE máximo em ${peDelta}.`
          : 'O PE máximo já está alinhado com as regras.',
    });

    // SAN
    const rawSanFromNex = extraAdvances * sanPerLevel;
    const transcendSanDeduction = Math.min(rawSanFromNex, effectiveTranscendedCount * sanPerLevel);
    const sanLines: RecalcBreakdownLine[] = [
      {
        label: `Base ${baseInfo.label}`,
        valueText: `${calc.breakdown.baseSan}`,
        tone: 'neutral',
      },
      {
        label: isSurvivor
          ? `Evolução (${extraAdvances} estágio${extraAdvances === 1 ? '' : 's'} além do 1º)`
          : `Avanços de NEX (${extraAdvances}× acima de 5%)`,
        valueText: formatSigned(rawSanFromNex),
        detail: `${extraAdvances} × ${sanPerLevel} SAN`,
        tone: rawSanFromNex > 0 ? 'positive' : 'neutral',
      },
    ];
    if (effectiveTranscendedCount > 0) {
      const namesList = transcendence.detectedParanormalPowers.map((p) => p.name);
      const detailParts: string[] = [
        `${effectiveTranscendedCount}× sem ganho de ${sanPerLevel} SAN por Transcender`,
      ];
      if (namesList.length > 0) {
        detailParts.push(`Detectados: ${namesList.join(', ')}`);
      }
      sanLines.push({
        label: `Transcendências (${effectiveTranscendedCount}×)`,
        valueText: `-${transcendSanDeduction}`,
        detail: detailParts.join(' • '),
        tone: 'paranormal',
      });
    } else if (transcendence.detectedParanormalPowers.length > 0 && transcendence.freeFromCultistaArrependido) {
      sanLines.push({
        label: 'Poder Paranormal da Origem (Cultista Arrependido)',
        valueText: '0 desconto de avanço',
        detail: `Coberto pela penalidade inicial de Cultista Arrependido: ${transcendence.detectedParanormalPowers
          .map((p) => p.name)
          .join(', ')}`,
        tone: 'info',
      });
    }
    if (transcendence.excludedDedoPowers.length > 0) {
      sanLines.push({
        label: 'Excluído(s) via Dedo Decepado',
        valueText: 'Ignorado',
        detail: `${transcendence.excludedDedoPowers.join(', ')} (não consome avanço de Transcender)`,
        tone: 'info',
      });
    }
    for (const bonus of calc.breakdown.sanBonuses) {
      sanLines.push({
        label: bonus.name,
        valueText: formatSigned(bonus.value),
        detail: normalizeStr(bonus.name).includes('vitima')
          ? `${nexSteps} passos × 1 SAN`
          : undefined,
        tone: bonus.value >= 0 ? 'positive' : 'negative',
      });
    }
    if (mods.isMonstruoso99) {
      sanLines.push({
        label: 'Monstruoso NEX 99%',
        valueText: 'Fixo em 1',
        detail: 'Regra canônica de trilha fixa a Sanidade máxima em 1.',
        tone: 'paranormal',
      });
    }
    if (nextEffective.itemSanBonusTotal !== 0) {
      sanLines.push({
        label: 'Itens Equipados',
        valueText: formatSigned(nextEffective.itemSanBonusTotal),
        detail: 'Aplicado dinamicamente (não duplica ao recalcular)',
        tone: 'info',
      });
    }

    const sanDelta = nextEffective.effectiveSanMax - currentEffective.effectiveSanMax;
    items.push({
      key: 'san',
      title: 'SAN (Sanidade)',
      accentColor: '#38BDF8',
      icon: 'eye-outline',
      currentDisplay: currentEffective.effectiveSanMax,
      calculatedDisplay: nextEffective.effectiveSanMax,
      currentLabel: `${currentEffective.effectiveSanMax} SAN`,
      calculatedLabel: `${nextEffective.effectiveSanMax} SAN`,
      delta: sanDelta,
      hasDifference:
        sanDelta !== 0 ||
        (character.sanMax || 0) !== nextStoredSanMax ||
        (character.transcendedCount || 0) !== effectiveTranscendedCount,
      defaultSelected: true,
      breakdownLines: sanLines,
      summaryNote:
        sanDelta < 0
          ? `Desconta ${Math.abs(sanDelta)} SAN indevida (ex.: poder paranormal sem desconto ou NEX reduzido).`
          : sanDelta > 0
          ? `Aumenta a Sanidade máxima em ${formatSigned(sanDelta)}.`
          : 'A Sanidade máxima já está alinhada com as regras.',
    });
  }

  // -------------------------------------------------------------------------
  // 3. Limite de PE / Rodada
  // -------------------------------------------------------------------------
  const basePeRound = isSurvivor ? 1 : getPeRoundLimit(nex);
  const curPeRound = character.peRound || basePeRound;
  const peRoundLines: RecalcBreakdownLine[] = [
    {
      label: isSurvivor ? 'Base Sobrevivente' : `Base NEX ${nex}% (NEX ÷ 5)`,
      valueText: `${basePeRound}`,
      tone: 'neutral',
    },
  ];
  if (mods.hasUniversitario) {
    peRoundLines.push({
      label: 'Universitário (Dedicação)',
      valueText: '+1',
      tone: 'positive',
    });
  }
  if (mods.hasEncararAMorte) {
    peRoundLines.push({
      label: mods.hasEncararAMorteAffinity ? 'Encarar a Morte (Afinidade)' : 'Encarar a Morte',
      valueText: mods.hasEncararAMorteAffinity ? '+3' : '+1',
      tone: 'paranormal',
    });
  }
  items.push({
    key: 'peRound',
    title: 'Limite de PE / Rodada',
    accentColor: '#F59E0B',
    icon: 'speedometer-outline',
    currentDisplay: curPeRound,
    calculatedDisplay: calc.peRound,
    currentLabel: `${curPeRound} PE/rod.`,
    calculatedLabel: `${calc.peRound} PE/rod.`,
    delta: calc.peRound - curPeRound,
    hasDifference: calc.peRound !== curPeRound,
    defaultSelected: true,
    breakdownLines: peRoundLines,
  });

  // -------------------------------------------------------------------------
  // 4. DT de Rituais
  // -------------------------------------------------------------------------
  const dtAttrKey =
    mods.hasMonstruosoDtSwap && mods.monstruosoPeAttrKey ? mods.monstruosoPeAttrKey : 'PRE';
  const dtAttrVal = attrs[dtAttrKey] ?? 0;
  const curDt = character.dtRituals || 10 + basePeRound + (attrs.PRE ?? 0);
  const dtLines: RecalcBreakdownLine[] = [
    { label: 'Base do sistema', valueText: '10', tone: 'neutral' },
    { label: `Limite base de PE (NEX ${nex}%)`, valueText: `+${basePeRound}`, tone: 'neutral' },
    {
      label: dtAttrKey === 'PRE' ? 'Atributo Presença (PRE)' : `Atributo ${dtAttrKey} (Monstruoso)`,
      valueText: `+${dtAttrVal}`,
      tone: dtAttrKey === 'PRE' ? 'neutral' : 'paranormal',
    },
  ];
  if (mods.hasUniversitario || mods.hasEncararAMorte) {
    dtLines.push({
      label: 'Observação Canônica',
      valueText: 'Sem bônus',
      detail: 'Universitário e Encarar a Morte aumentam PE/rodada, mas não a DT de rituais.',
      tone: 'info',
    });
  }
  items.push({
    key: 'dtRituals',
    title: 'DT de Rituais',
    accentColor: '#8B5CF6',
    icon: 'sparkles-outline',
    currentDisplay: curDt,
    calculatedDisplay: calc.dtRituals,
    currentLabel: `DT ${curDt}`,
    calculatedLabel: `DT ${calc.dtRituals}`,
    delta: calc.dtRituals - curDt,
    hasDifference: calc.dtRituals !== curDt,
    defaultSelected: true,
    breakdownLines: dtLines,
  });

  // -------------------------------------------------------------------------
  // 5. Bônus Passivos de Perícias
  // -------------------------------------------------------------------------
  const allPassiveSkillEntries = Object.entries(passiveBonuses.skillBonuses).filter(
    ([, val]) => val !== undefined && val !== 0
  );
  if (allPassiveSkillEntries.length > 0 || skillChanges.length > 0) {
    const skillLines: RecalcBreakdownLine[] = allPassiveSkillEntries.map(([sk, val]) => {
      const ch = skillChanges.find((c) => c.skill === sk);
      const srcs = skillSourcesMap[sk] || [];
      return {
        label: sk,
        valueText: ch
          ? `${formatSigned(ch.currentBonus)} ➔ ${formatSigned(ch.nextBonus)}`
          : `${formatSigned(val)} (ok)`,
        detail: srcs.length > 0 ? srcs.join(', ') : undefined,
        tone: ch ? (ch.delta > 0 ? 'positive' : 'negative') : 'neutral',
      };
    });

    items.push({
      key: 'skills',
      title: 'Bônus Passivos de Perícias',
      accentColor: '#10B981',
      icon: 'school-outline',
      currentDisplay: skillChanges.length > 0 ? `${skillChanges.length} pend.` : 'Alinhado',
      calculatedDisplay: `${allPassiveSkillEntries.length} bônus`,
      currentLabel:
        skillChanges.length > 0
          ? `${skillChanges.length} perícia(s) desatualizada(s)`
          : 'Bônus sincronizados',
      calculatedLabel: `${allPassiveSkillEntries.length} bônus passivo(s)`,
      delta: skillChanges.length,
      hasDifference: skillChanges.length > 0,
      defaultSelected: skillChanges.length > 0,
      breakdownLines: skillLines,
      summaryNote:
        'Mescla apenas bônus passivos de poderes/origens/trilhas, preservando bônus manuais e nomes personalizados.',
    });
  }

  // -------------------------------------------------------------------------
  // 6. Patente Recomendada (apenas quando diverge, desmarcada por padrão)
  // -------------------------------------------------------------------------
  const recommendedRank: CharacterRank = isSurvivor ? character.rank : getRecommendedRank(nex);
  if (!isSurvivor && recommendedRank !== character.rank) {
    const limits = RANK_ITEM_LIMITS[recommendedRank];
    const nextCredit = resolveEffectiveCreditLimit(
      recommendedRank,
      undefined,
      passiveBonuses.hasMagnata
    );
    items.push({
      key: 'rank',
      title: 'Patente Recomendada',
      accentColor: '#EAB308',
      icon: 'medal-outline',
      currentDisplay: character.rank,
      calculatedDisplay: recommendedRank,
      currentLabel: character.rank,
      calculatedLabel: recommendedRank,
      delta: 1,
      hasDifference: true,
      defaultSelected: false,
      breakdownLines: [
        {
          label: `Recomendação para NEX ${nex}%`,
          valueText: recommendedRank,
          detail: `Limites: Cat I:${limits.cat1} / II:${limits.cat2} / III:${limits.cat3} / IV:${limits.cat4} • Crédito ${nextCredit}`,
          tone: 'info',
        },
        {
          label: 'Proteção de Mesa',
          valueText: 'Opcional',
          detail: 'Desmarcado por padrão para não sobrescrever promoções personalizadas do Mestre.',
          tone: 'neutral',
        },
      ],
    });
  }

  const divergentCount = items.filter((it) => it.hasDifference).length;

  return {
    items,
    transcendence,
    effectiveTranscendedCount,
    calc,
    currentEffective,
    nextEffective,
    nextStoredPvMax,
    nextStoredPeMax,
    nextStoredSanMax,
    nextStoredPdMax,
    updatedSkills,
    skillChanges,
    recommendedRank,
    divergentCount,
    className,
    originName,
    trackName,
    isSurvivor,
    isPdMode,
    hasActiveMask,
    maskPvBonus,
    maskPeBonus,
  };
}

/**
 * Gera um patch mínimo contendo APENAS as chaves selecionadas pelo usuário no popup de recálculo.
 */
export function applyRecalculateSelection(
  character: CharacterSheet,
  preview: RecalculateStatsPreview,
  selectedKeys: RecalcStatKey[],
  options: { syncCurrentToMax: boolean }
): Partial<CharacterSheet> {
  const selected = new Set<RecalcStatKey>(selectedKeys);
  const patch: Partial<CharacterSheet> = {};

  if (selected.has('pv')) {
    patch.pvMax = preview.nextStoredPvMax;
    patch.pvCurrent = options.syncCurrentToMax
      ? preview.nextEffective.effectivePvMax
      : Math.min(character.pvCurrent ?? 0, preview.nextEffective.effectivePvMax);
  }

  if (selected.has('pe')) {
    patch.peMax = preview.nextStoredPeMax;
    patch.peCurrent = options.syncCurrentToMax
      ? preview.nextEffective.effectivePeMax
      : Math.min(character.peCurrent ?? 0, preview.nextEffective.effectivePeMax);
  }

  if (selected.has('san')) {
    patch.sanMax = preview.nextStoredSanMax;
    patch.sanCurrent = options.syncCurrentToMax
      ? preview.nextEffective.effectiveSanMax
      : Math.min(character.sanCurrent ?? 0, preview.nextEffective.effectiveSanMax);
    patch.transcendedCount = preview.effectiveTranscendedCount;
  }

  if (selected.has('pd')) {
    patch.pdMax = preview.nextStoredPdMax;
    const curPd = character.pdCurrent ?? preview.nextEffective.effectivePdMax;
    patch.pdCurrent = options.syncCurrentToMax
      ? preview.nextEffective.effectivePdMax
      : Math.min(curPd, preview.nextEffective.effectivePdMax);
  }

  if (selected.has('peRound')) {
    patch.peRound = preview.calc.peRound;
  }

  if (selected.has('dtRituals')) {
    patch.dtRituals = preview.calc.dtRituals;
  }

  if (selected.has('skills')) {
    patch.skills = preview.updatedSkills;
  }

  if (selected.has('rank') && !preview.isSurvivor) {
    const targetRank = preview.recommendedRank;
    const limits = RANK_ITEM_LIMITS[targetRank as keyof typeof RANK_ITEM_LIMITS];
    patch.rank = targetRank;
    if (limits) {
      patch.itemLimits = {
        cat1: limits.cat1,
        cat2: limits.cat2,
        cat3: limits.cat3,
        cat4: limits.cat4,
      };
    }
    patch.creditLimit = resolveEffectiveCreditLimit(
      targetRank,
      undefined,
      preview.nextEffective.passiveBonuses.hasMagnata
    );
  }

  return patch;
}

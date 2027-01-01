import { getRuntimeCompendiumEntityById } from '../data/compendiumRuntimeStore';
import {
  CharacterAttack,
  CharacterAttributes,
  CharacterSheet,
  CompendiumEntity,
  CustomWeapon,
} from '../types/compendium';
import {
  calculateActiveItemSkillBonuses,
  InventorySkillBonusResult,
} from './inventorySkills';
import {
  calculateInventoryMechanicsSummary,
  formatSpacesLabel,
  InventoryMechanicsSummary,
} from './inventoryItems';
import {
  calculateCharacterVitals,
  calculateMaxStats,
  detectVitalsModifiers,
  extractPassiveAbilitySkillAndDefenseBonuses,
  getPeRoundLimit,
  mergePassiveSkillBonus,
  OFFICIAL_SKILLS_LIST,
  PassiveAbilityBonusesResult,
} from './progression';
import {
  calculateMultipleEquippedProtections,
  EquippedProtectionsResult,
  isProtectionInventoryEntry,
  resolveProtectionInventoryEntry,
} from './protections';
import {
  applyConditionDisplacement,
  ConditionsEffectsSummary,
  summarizeActiveConditions,
} from './conditionsEffects';

// O catálogo em tempo de execução combina núcleo essencial + packs curados instalados.

function normalizeStr(s?: string | null): string {
  return (s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function getSkillTrainingRoman(rawDegree: unknown): string {
  if (
    rawDegree === null ||
    rawDegree === undefined ||
    rawDegree === '' ||
    rawDegree === 0 ||
    rawDegree === '0'
  ) {
    return '';
  }
  const num =
    typeof rawDegree === 'number'
      ? rawDegree
      : parseInt(String(rawDegree).replace(/[^\d]/g, ''), 10);
  if (num === 15 || num === 3) return 'III';
  if (num === 10 || num === 2) return 'II';
  if (num === 5 || num === 1) return 'I';

  const str = String(rawDegree).trim().toUpperCase();
  if (str === 'III' || str.includes('EXPERT')) return 'III';
  if (str === 'II' || str.includes('VETERANO')) return 'II';
  if (str === 'I' || str.includes('TREINADO')) return 'I';

  return '';
}

export function getSkillTotalBonus(rawDegree: unknown, otherBonus: number = 0): number {
  const num =
    typeof rawDegree === 'number'
      ? rawDegree
      : parseInt(String(rawDegree).replace(/[^\d]/g, ''), 10);
  let degreeVal = 0;
  if (num === 15 || num === 3) degreeVal = 15;
  else if (num === 10 || num === 2) degreeVal = 10;
  else if (num === 5 || num === 1) degreeVal = 5;
  return degreeVal + (otherBonus || 0);
}

export interface ResolvedPrintSkillEntry {
  name: string;
  attr: 'AGI' | 'FOR' | 'INT' | 'PRE' | 'VIG';
  degree: number;
  savedBonus: number;
  passiveBonus: number;
  itemBonus: number;
  itemSourceName?: string;
  maskBonus: number;
  otherBonus: number;
  totalBonus: number;
  treinoText: string;
  bonusText: string;
  outrosText: string;
  customName?: string;
}

export function mergeResistanceTexts(texts: Array<string | undefined>): string {
  const byType = new Map<string, { label: string; value: number }>();
  const freeform = new Set<string>();

  for (const rawBlock of texts) {
    if (!rawBlock || !rawBlock.trim()) continue;
    const parts = rawBlock
      .split(/[,•;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    for (const part of parts) {
      const m = part.match(/^(?:rd\s+)?(.+?)\s+(\d+)$/i);
      if (m) {
        const cleanLabel = m[1].trim();
        const val = parseInt(m[2], 10);
        if (!cleanLabel || !Number.isFinite(val) || val <= 0) continue;
        const rawNorm = normalizeStr(cleanLabel);
        const isGenericRd = rawNorm === 'geral' || rawNorm === 'rd' || rawNorm === 'dano';
        const normKey = isGenericRd ? 'rd' : rawNorm;
        const displayLabel = isGenericRd ? 'RD' : cleanLabel;
        const existing = byType.get(normKey);
        if (!existing || val > existing.value) {
          byType.set(normKey, { label: existing?.label || displayLabel, value: val });
        }
      } else {
        freeform.add(part);
      }
    }
  }

  return [
    ...Array.from(byType.values()).map((entry) => `${entry.label} ${entry.value}`),
    ...Array.from(freeform),
  ].join(', ');
}

export type CreditLimitTier = 'Baixo' | 'Médio' | 'Alto' | 'Ilimitado';

export function getDefaultRankCreditLimit(rank?: string): CreditLimitTier {
  const clean = (rank || '').trim().toLowerCase();
  if (clean.includes('elite')) return 'Ilimitado';
  if (clean.includes('oficial')) return 'Alto';
  if (clean.includes('operador') || clean.includes('especial')) return 'Médio';
  return 'Baixo';
}

export function bumpCreditTier(tier: string): CreditLimitTier {
  const order: CreditLimitTier[] = ['Baixo', 'Médio', 'Alto', 'Ilimitado'];
  const idx = order.findIndex((o) => normalizeStr(o) === normalizeStr(tier));
  if (idx >= 0 && idx < order.length - 1) {
    return order[idx + 1];
  }
  return idx >= 0 ? order[idx] : 'Baixo';
}

export function resolveEffectiveCreditLimit(
  rank: string | undefined,
  rawCreditLimit: string | undefined,
  hasMagnata: boolean
): CreditLimitTier {
  const defaultRankCredit = getDefaultRankCreditLimit(rank);
  const rawCredit = (rawCreditLimit || '').trim();
  const isCreditAtDefault =
    !rawCredit || normalizeStr(rawCredit) === normalizeStr(defaultRankCredit);
  if (hasMagnata && isCreditAtDefault) {
    return bumpCreditTier(defaultRankCredit);
  }
  const order: CreditLimitTier[] = ['Baixo', 'Médio', 'Alto', 'Ilimitado'];
  const matched = order.find((o) => normalizeStr(o) === normalizeStr(rawCredit));
  return matched || defaultRankCredit;
}

export interface ResolveCharacterEffectiveStatsOptions {
  originEntity?: CompendiumEntity | null;
  classEntity?: CompendiumEntity | null;
  trackEntity?: CompendiumEntity | null;
  customWeapons?: CustomWeapon[];
  getEntityById?: (id: string) => CompendiumEntity | undefined;
}

export interface WeaponReactionBonuses {
  defenseBonus: number;
  iniciativaBonus: number;
  esquivaBonus: number;
  bloqueioRdBonus: number;
  contraAtaqueBonus: number;
}

export interface ResolvedCharacterEffectiveStats {
  skills: Record<string, ResolvedPrintSkillEntry>;
  itemSkillBonuses: InventorySkillBonusResult;
  invSummary: InventoryMechanicsSummary;
  passiveBonuses: PassiveAbilityBonusesResult;
  weaponReactionBonuses: WeaponReactionBonuses;
  maskTestBonus: number;
  maskDtBonus: number;
  peRodada: number;
  nivelCalculado: number;
  effectiveAttributes: {
    AGI: number;
    FOR: number;
    INT: number;
    PRE: number;
    VIG: number;
  };
  vigPvAttrDelta: number;
  itemPvBonusTotal: number;
  itemPeBonusTotal: number;
  itemSanBonusTotal: number;
  itemPdBonusTotal: number;
  effectivePvMax: number;
  effectivePeMax: number;
  effectiveSanMax: number;
  effectivePdMax: number;
  equippedProtections: EquippedProtectionsResult;
  effectiveDefenseEquip: number;
  effectiveDefenseOther: number;
  activeConditionsSummary: ConditionsEffectsSummary;
  conditionDefensePenalty: number;
  totalDef: number;
  effectiveDtRitual: number;
  effectiveProtectionText: string;
  effectiveResistancesText: string;
  rawDisplacement: string;
  displacementDelta: number;
  displacementSources: string[];
  effectiveDisplacement: string;
  effectiveCreditLimit: string;
  maxLoad: number;
  currentLoad: number;
  curLoad: string;
  isOverloaded: boolean;
}

export function resolveCharacterEffectiveStats(
  char: CharacterSheet,
  options?: ResolveCharacterEffectiveStatsOptions
): ResolvedCharacterEffectiveStats {
  const effectiveChar: CharacterSheet = {
    ...char,
    originId: char.originId || options?.originEntity?.id || '',
    classId: char.classId || options?.classEntity?.id || '',
    trackId: char.trackId || options?.trackEntity?.id || '',
  };

  const resolveEntity = (id: string): CompendiumEntity | undefined => {
    if (
      options?.originEntity &&
      (id === options.originEntity.id || id === effectiveChar.originId)
    ) {
      return options.originEntity;
    }
    if (
      options?.classEntity &&
      (id === options.classEntity.id || id === effectiveChar.classId)
    ) {
      return options.classEntity;
    }
    if (
      options?.trackEntity &&
      (id === options.trackEntity.id || id === effectiveChar.trackId)
    ) {
      return options.trackEntity;
    }
    if (options?.getEntityById) {
      return options.getEntityById(id) || getRuntimeCompendiumEntityById(id);
    }
    return getRuntimeCompendiumEntityById(id);
  };

  const passiveBonusesInitial = extractPassiveAbilitySkillAndDefenseBonuses(
    effectiveChar,
    resolveEntity
  );
  const itemSkillBonuses = calculateActiveItemSkillBonuses(char.inventory || [], {
    maxClothingLimit: passiveBonusesInitial.hasMochileiro ? 3 : 2,
  });

  // Passivos de armas equipadas / ataques vinculados e modificações/maldições de armas
  let hasRepulsora = false;
  let hasLigeira = false;
  let hasBastaoPolicial = false;
  let hasFacaTatica = false;
  let hasMachadoTatico = false;

  const customWeaponMap = new Map<string, CustomWeapon>(
    (options?.customWeapons || []).map((cw) => [cw.id, cw])
  );
  const inspectWeaponPassive = (
    name?: string,
    extra?: string,
    mods?: string[],
    sourceEntityId?: string
  ) => {
    const normText = normalizeStr(`${name || ''} ${extra || ''} ${sourceEntityId || ''}`);
    const normMods = (mods || []).map((m) => normalizeStr(m));
    if (normMods.some((m) => m.includes('repulsora')) || normText.includes('repulsora')) {
      hasRepulsora = true;
    }
    if (normMods.some((m) => m.includes('ligeira')) || normText.includes('ligeira')) {
      hasLigeira = true;
    }
    if (
      normText.includes('bastao policial') ||
      sourceEntityId === 'weapon__sobrevivendo_ao_horror__bastao_policial'
    ) {
      hasBastaoPolicial = true;
    }
    if (
      normText.includes('faca tatica') ||
      sourceEntityId === 'weapon__sobrevivendo_ao_horror__faca_tatica'
    ) {
      hasFacaTatica = true;
    }
    if (
      normText.includes('machado tatico') ||
      sourceEntityId === 'weapon__arquivos_secretos_09__machado_tatico'
    ) {
      hasMachadoTatico = true;
    }
  };

  for (const atk of char.attacks || []) {
    const cw = atk.customWeaponId ? customWeaponMap.get(atk.customWeaponId) : undefined;
    inspectWeaponPassive(
      `${atk.name || ''} ${cw?.name || ''} ${cw?.baseWeaponName || ''}`,
      atk.special,
      cw?.modifications
    );
  }
  for (const it of char.inventory || []) {
    if (it.equipped === false || (it.quantity ?? 1) <= 0) continue;
    inspectWeaponPassive(it.name, it.details, it.modifications, it.sourceEntityId);
  }

  const weaponReactionBonuses: WeaponReactionBonuses = {
    defenseBonus: (hasRepulsora ? 2 : 0) + (hasRepulsora && char.repulsoraBlockActive ? 5 : 0),
    iniciativaBonus: hasLigeira ? 5 : 0,
    esquivaBonus: hasBastaoPolicial ? 1 : 0,
    bloqueioRdBonus: hasFacaTatica ? 2 : 0,
    contraAtaqueBonus: hasMachadoTatico ? 2 : 0,
  };

  if (hasLigeira) {
    const existingInit = itemSkillBonuses.effectiveBonuses['Iniciativa'];
    if (!existingInit || 5 > existingInit.bonus) {
      itemSkillBonuses.effectiveBonuses['Iniciativa'] = {
        skillName: 'Iniciativa',
        bonus: 5,
        sourceItemName: 'Ligeira',
        itemType: 'geral',
      };
    }
  }

  const invSummary = calculateInventoryMechanicsSummary(char.inventory || [], {
    hasInventarioOrganizado: passiveBonusesInitial.hasInventarioOrganizado,
    skills: effectiveChar.skills,
    character: effectiveChar,
    getEntityById: resolveEntity,
  });

  const initialEffectiveAttributes = {
    AGI:
      (char.attributes?.AGI ?? 0) +
      invSummary.attributeBonusesFromItems.AGI +
      (passiveBonusesInitial.agiAttributeBonus || 0),
    FOR:
      (char.attributes?.FOR ?? 0) +
      invSummary.attributeBonusesFromItems.FOR,
    INT:
      (char.attributes?.INT ?? 0) +
      invSummary.attributeBonusesFromItems.INT +
      (passiveBonusesInitial.intAttributeBonus || 0),
    PRE:
      (char.attributes?.PRE ?? 0) +
      invSummary.attributeBonusesFromItems.PRE +
      (passiveBonusesInitial.preAttributeBonus || 0),
    VIG: (char.attributes?.VIG ?? 0) + invSummary.attributeBonusesFromItems.VIG,
  };

  const maskTestBonus =
    char.maskConfig?.enabled &&
    char.maskConfig?.isActive &&
    char.maskConfig?.grantBonusTests !== false
      ? 5
      : 0;
  const maskDtBonus =
    char.maskConfig?.enabled &&
    char.maskConfig?.isActive &&
    char.maskConfig?.grantBonusDt !== false
      ? 5
      : 0;

  const vitalsMods = detectVitalsModifiers(effectiveChar, resolveEntity);
  const vitalsBase = calculateCharacterVitals(effectiveChar, resolveEntity);
  const vitalsEffective = calculateCharacterVitals(
    { ...effectiveChar, attributes: initialEffectiveAttributes },
    resolveEntity,
    { bibliotecarioIntAlreadyApplied: (passiveBonusesInitial.intAttributeBonus || 0) > 0 }
  );

  const peRodada = Math.max(char.peRound || 0, vitalsEffective.peRound);
  const isSobreviventeClass =
    normalizeStr(vitalsMods.className).includes('sobrevivente') || (char.nex ?? 5) === 0;
  const nivelCalculado = isSobreviventeClass
    ? Math.max(1, Math.min(5, char.survivorStage || 1))
    : getPeRoundLimit(char.nex ?? 5);

  const baseClassPv = vitalsBase.breakdown.basePv + vitalsBase.breakdown.pvFromNex;
  const baseClassPe = vitalsBase.breakdown.basePe + vitalsBase.breakdown.peFromNex;
  const baseClassSan = vitalsBase.breakdown.baseSan + vitalsBase.breakdown.sanFromNex;

  const pvPowersTotal = vitalsBase.breakdown.pvBonuses.reduce((acc, b) => acc + b.value, 0);
  const pePowersTotal = vitalsBase.breakdown.peBonuses.reduce((acc, b) => acc + b.value, 0);
  const sanPowersTotal = vitalsBase.breakdown.sanBonuses.reduce((acc, b) => acc + b.value, 0);

  const vigPvAttrDelta =
    invSummary.attributeBonusesFromItems.VIG > 0 ||
    (vitalsMods.monstruosoMortePvBonus && invSummary.attributeBonusesFromItems.FOR > 0)
      ? vitalsEffective.pvMax - vitalsBase.pvMax
      : 0;

  const itemPvBonusTotal = vigPvAttrDelta + invSummary.totalPvBonusFromItems;
  const itemPeBonusTotal = invSummary.totalPeBonusFromItems;
  const itemSanBonusTotal = invSummary.totalSanBonusFromItems;
  const itemPdBonusTotal = invSummary.totalPeBonusFromItems;

  let effectivePvMax = Math.max(
    1,
    (char.pvMax || 0) +
      ((char.pvMax || 0) === baseClassPv ? pvPowersTotal : 0) +
      itemPvBonusTotal
  );
  if (vitalsMods.hasVitalidadeSofrida) {
    const isStaleDefaultPv = (char.pvMax || 0) === 21 && (char.nex ?? 5) > 5;
    const unswappedBasePv = calculateMaxStats(
      vitalsMods.className || 'Especialista',
      effectiveChar.nex ?? 5,
      effectiveChar.attributes || { AGI: 1, FOR: 1, INT: 1, PRE: 1, VIG: 1 },
      { ...vitalsMods, hasVitalidadeSofrida: false }
    ).pvMax;
    const rawClassOnlyPv = calculateMaxStats(
      vitalsMods.className || 'Especialista',
      effectiveChar.nex ?? 5,
      effectiveChar.attributes || { AGI: 1, FOR: 1, INT: 1, PRE: 1, VIG: 1 },
      { className: vitalsMods.className, nex: effectiveChar.nex ?? 5, attributes: effectiveChar.attributes }
    ).pvMax;
    if (
      isStaleDefaultPv ||
      (char.pvMax || 0) === unswappedBasePv ||
      (char.pvMax || 0) === rawClassOnlyPv
    ) {
      effectivePvMax = Math.max(1, vitalsEffective.pvMax + invSummary.totalPvBonusFromItems);
    }
  }

  // Segunda passagem de passivos com effectivePvMax e effectiveAttributes reais
  const passiveBonuses = extractPassiveAbilitySkillAndDefenseBonuses(
    effectiveChar,
    resolveEntity,
    {
      effectivePvMax,
      effectiveAttributes: initialEffectiveAttributes,
    }
  );

  const effectiveAttributes = {
    ...initialEffectiveAttributes,
    FOR:
      (char.attributes?.FOR ?? 0) +
      invSummary.attributeBonusesFromItems.FOR +
      (passiveBonuses.forAttributeBonus || 0),
  };

  let effectivePeMax = Math.max(
    1,
    (char.peMax || 0) +
      ((char.peMax || 0) === baseClassPe ? pePowersTotal : 0) +
      itemPeBonusTotal
  );
  if (vitalsMods.hasMonstruosoPeSwap || vitalsMods.hasRacionalidadeInflexivel) {
    const isStaleDefaultPe = (char.peMax || 0) === 3 && (char.nex ?? 5) > 5;
    const unswappedBasePe = calculateMaxStats(
      vitalsMods.className || 'Especialista',
      effectiveChar.nex ?? 5,
      effectiveChar.attributes || { AGI: 1, FOR: 1, INT: 1, PRE: 1, VIG: 1 },
      {
        ...vitalsMods,
        hasMonstruosoPeSwap: false,
        monstruosoPeAttrKey: undefined,
        hasRacionalidadeInflexivel: false,
      }
    ).peMax;
    if (isStaleDefaultPe || (char.peMax || 0) === unswappedBasePe) {
      effectivePeMax = Math.max(1, vitalsBase.peMax + itemPeBonusTotal);
    }
  }

  const effectiveSanMax = vitalsMods.isMonstruoso99
    ? 1
    : Math.max(
        0,
        (char.sanMax || 0) +
          ((char.sanMax || 0) === baseClassSan ? sanPowersTotal : 0) +
          itemSanBonusTotal
      );
  const baseClassPd = vitalsBase.breakdown.basePd + vitalsBase.breakdown.pdFromNex;
  const pdPowersTotal = vitalsBase.breakdown.pdBonuses.reduce((acc, b) => acc + b.value, 0);
  const rawPdMax = char.pdMax ?? vitalsBase.pdMax;
  let effectivePdMax = Math.max(
    1,
    rawPdMax +
      (rawPdMax === baseClassPd ? pdPowersTotal : 0) +
      itemPdBonusTotal
  );
  if (vitalsMods.hasMonstruosoPeSwap || vitalsMods.hasRacionalidadeInflexivel) {
    const isStaleDefaultPd = rawPdMax === 3 && (char.nex ?? 5) > 5;
    const unswappedBasePd = calculateMaxStats(
      vitalsMods.className || 'Especialista',
      effectiveChar.nex ?? 5,
      effectiveChar.attributes || { AGI: 1, FOR: 1, INT: 1, PRE: 1, VIG: 1 },
      {
        ...vitalsMods,
        hasMonstruosoPeSwap: false,
        monstruosoPeAttrKey: undefined,
        hasRacionalidadeInflexivel: false,
      }
    ).pdMax;
    if (isStaleDefaultPd || rawPdMax === unswappedBasePd) {
      effectivePdMax = Math.max(1, vitalsBase.pdMax + itemPdBonusTotal);
    }
  }

  const protInventoryItems = (char.inventory || []).filter((it) => {
    if (it.equipped === false || (it.quantity ?? 1) <= 0) return false;
    const isExplicitProt =
      it.itemType === 'protecao' ||
      it.itemType === 'escudo' ||
      Boolean(it.id && it.id.startsWith('inv_prot_'));
    const normName = normalizeStr(it.name);
    const isLedShieldAsGeneral =
      !isExplicitProt &&
      (it.sourceEntityId === 'item__arquivos_secretos_09__escudo_balistico_led' ||
        normName.includes('escudo balistico led'));
    if (isLedShieldAsGeneral) return false;
    return isProtectionInventoryEntry(it);
  });
  const protEntries = protInventoryItems.map((it) => resolveProtectionInventoryEntry(it));
  const equippedProtections = calculateMultipleEquippedProtections(protEntries, {
    hasTanqueDeGuerra: passiveBonuses.hasTanqueDeGuerra,
  });

  const hasAnyProtectionInInventory = (char.inventory || []).some((it) => {
    const isExplicitProt =
      it.itemType === 'protecao' ||
      it.itemType === 'escudo' ||
      Boolean(it.id && it.id.startsWith('inv_prot_'));
    const normName = normalizeStr(it.name);
    const isLedShieldAsGeneral =
      !isExplicitProt &&
      (it.sourceEntityId === 'item__arquivos_secretos_09__escudo_balistico_led' ||
        normName.includes('escudo balistico led'));
    if (isLedShieldAsGeneral) return false;
    return isProtectionInventoryEntry(it);
  });

  const defenseEquipManualOffset =
    typeof char.defenseEquipManualOffset === 'number'
      ? char.defenseEquipManualOffset
      : 0;

  const effectiveDefenseEquip =
    hasAnyProtectionInInventory
      ? Math.max(0, equippedProtections.totalDefenseEquip + defenseEquipManualOffset)
      : (char.defenseEquip || 0) > 0
      ? char.defenseEquip || 0
      : Math.max(0, equippedProtections.totalDefenseEquip + defenseEquipManualOffset);
  const trackEntityResolved = effectiveChar.trackId
    ? resolveEntity(effectiveChar.trackId)
    : undefined;
  const isPerformaticoTrack =
    normalizeStr(effectiveChar.trackId).includes('performatico') ||
    normalizeStr(trackEntityResolved?.name).includes('performatico');
  const performaticoDefenseBonus =
    isPerformaticoTrack &&
    (effectiveChar.nex ?? 5) >= 99 &&
    char.performaticoRitmoContagianteActive
      ? 5
      : 0;

  const effectiveDefenseOther =
    (char.defenseOther || 0) +
    invSummary.totalDefenseBonusFromItems +
    passiveBonuses.defenseOtherBonus +
    weaponReactionBonuses.defenseBonus +
    performaticoDefenseBonus;
  const activeConditionsSummary = summarizeActiveConditions(char.activeConditions);
  const conditionDefensePenalty = activeConditionsSummary.defenseDelta;
  const totalDef = Math.max(
    0,
    10 +
      effectiveAttributes.AGI +
      effectiveDefenseEquip +
      effectiveDefenseOther +
      conditionDefensePenalty
  );

  const basePeRoundForDt = isSobreviventeClass ? 1 : getPeRoundLimit(char.nex ?? 5);
  const dtAttrKey =
    vitalsMods.hasMonstruosoDtSwap && vitalsMods.monstruosoPeAttrKey
      ? vitalsMods.monstruosoPeAttrKey
      : 'PRE';
  const savedDtAttrVal = char.attributes?.[dtAttrKey] || 0;
  const rawSavedBaseDt =
    10 + (char.peRound || basePeRoundForDt) + savedDtAttrVal;
  const rawSavedPreBaseDt =
    10 + (char.peRound || basePeRoundForDt) + (char.attributes?.PRE || 0);
  const canonicalBaseDt = 10 + basePeRoundForDt + savedDtAttrVal;
  const canonicalPreBaseDt = 10 + basePeRoundForDt + (char.attributes?.PRE || 0);
  const dtManualOffset =
    !char.dtRituals ||
    char.dtRituals === rawSavedBaseDt ||
    char.dtRituals === canonicalBaseDt ||
    char.dtRituals === rawSavedPreBaseDt ||
    char.dtRituals === canonicalPreBaseDt
      ? 0
      : char.dtRituals - canonicalBaseDt;
  const peRoundForDt = basePeRoundForDt;
  const effectiveDtRitual =
    10 +
    peRoundForDt +
    effectiveAttributes[dtAttrKey] +
    dtManualOffset +
    invSummary.totalDtBonusFromItems +
    maskDtBonus +
    (passiveBonuses.ritualDtBonus || 0);

  const effectiveProtectionText =
    (char.protection || '').trim() || equippedProtections.protectionText;
  const extractMaxGenericRd = (block?: string): number => {
    const merged = mergeResistanceTexts([block]);
    const match = merged.match(/\bRD\s+(\d+)\b/i);
    return match ? parseInt(match[1], 10) || 0 : 0;
  };
  const manualOrPassiveGenericRd = Math.max(
    extractMaxGenericRd(char.resistances),
    extractMaxGenericRd(passiveBonuses.resistancesList.join(', '))
  );
  const itemOrProtGenericRd = Math.max(
    extractMaxGenericRd(equippedProtections.resistancesText),
    extractMaxGenericRd(invSummary.itemResistancesList.join(', '))
  );
  const stackedGenericRd =
    manualOrPassiveGenericRd + itemOrProtGenericRd + activeConditionsSummary.rdBonus;
  const effectiveResistancesText = mergeResistanceTexts([
    char.resistances,
    equippedProtections.resistancesText,
    ...(invSummary.itemResistancesList || []),
    ...(passiveBonuses.resistancesList || []),
    stackedGenericRd > 0 ? `RD ${stackedGenericRd}` : undefined,
    passiveBonuses.hasTeoricoDaConspiracao &&
    invSummary.attributeBonusesFromItems.INT > 0 &&
    effectiveAttributes.INT > 0
      ? `Mental ${effectiveAttributes.INT}`
      : undefined,
  ]);

  // Inventário Organizado / Otimizado já somam INT efetivo dentro de passiveBonuses.loadBonus (Pass 2)
  const baseFor = effectiveAttributes.FOR;
  const maxLoad =
    (baseFor <= 0 ? 2 : baseFor * 5) +
    (char.maxLoadBonus || 0) +
    invSummary.totalLoadBonusFromItems +
    passiveBonuses.loadBonus;
  const currentLoad = invSummary.totalSpacesUsed;
  const curLoad = formatSpacesLabel(currentLoad);
  const isOverloaded = currentLoad > maxLoad;

  const protDisplacementBonus =
    equippedProtections.displacementBonusMeters ||
    (!protInventoryItems.length && normalizeStr(char.protection).includes('lepida') ? 3 : 0);
  const overloadDisplacementPenalty = isOverloaded ? -3 : 0;
  const displacementDelta =
    passiveBonuses.displacementBonusMeters +
    invSummary.displacementBonusMetersFromItems +
    protDisplacementBonus +
    overloadDisplacementPenalty;

  const displacementSources: string[] = [];
  if (passiveBonuses.displacementBonusMeters > 0) {
    displacementSources.push(`Poderes +${passiveBonuses.displacementBonusMeters}m`);
  }
  if (invSummary.displacementBonusMetersFromItems > 0) {
    displacementSources.push(`Itens +${invSummary.displacementBonusMetersFromItems}m`);
  }
  if (protDisplacementBonus > 0) {
    displacementSources.push(`Lépida +${protDisplacementBonus}m`);
  }
  if (isOverloaded) {
    displacementSources.push('Sobrecarga -3m');
  }
  if (
    activeConditionsSummary.displacementMode !== 'normal' &&
    activeConditionsSummary.displacementSourceLabel
  ) {
    displacementSources.push(activeConditionsSummary.displacementSourceLabel);
  }

  const rawDisp = (char.displacement || '').trim();
  const dispMatch = rawDisp.match(/^(-?\d+(?:[.,]\d+)?)\s*m(?:\b|\s*\()/i);
  const parsedDispMeters = dispMatch
    ? parseFloat(dispMatch[1].replace(',', '.'))
    : !rawDisp
    ? 9
    : null;

  let effectiveDisplacement: string;
  if (
    parsedDispMeters !== null &&
    (displacementDelta !== 0 ||
      parsedDispMeters < 0 ||
      activeConditionsSummary.displacementMode !== 'normal')
  ) {
    const preConditionMeters = Math.max(0, Math.max(0, parsedDispMeters) + displacementDelta);
    const effectiveMeters = applyConditionDisplacement(
      preConditionMeters,
      activeConditionsSummary.displacementMode
    );
    const metersStr = Number.isInteger(effectiveMeters)
      ? String(effectiveMeters)
      : String(effectiveMeters).replace('.', ',');
    const squares = Math.floor(effectiveMeters / 1.5);
    effectiveDisplacement = `${metersStr}m (${squares}□)`;
  } else {
    effectiveDisplacement = rawDisp || '9m (6□)';
  }

  const effectiveCreditLimit = resolveEffectiveCreditLimit(
    char.rank,
    char.creditLimit,
    passiveBonuses.hasMagnata
  );

  const isExorcista40 =
    (normalizeStr(effectiveChar.trackId).includes('exorcista') ||
      normalizeStr(trackEntityResolved?.name).includes('exorcista')) &&
    (effectiveChar.nex ?? 5) >= 40;

  const skills: Record<string, ResolvedPrintSkillEntry> = {};
  for (const sk of OFFICIAL_SKILLS_LIST) {
    const entry = char.skills?.[sk.name];
    let degree = entry?.degree || 0;
    if (sk.name === 'Religião' && isExorcista40 && degree < 10) {
      degree = 10;
    }
    const savedBonus = entry?.bonus || 0;
    const passiveBonus = passiveBonuses.skillBonuses[sk.name] || 0;
    const itemBonusInfo = itemSkillBonuses.effectiveBonuses[sk.name];
    const itemBonus = itemBonusInfo ? itemBonusInfo.bonus : 0;
    const itemPenalty = itemSkillBonuses.skillPenalties?.[sk.name]?.penalty || 0;

    const effectiveBaseBonus = mergePassiveSkillBonus(savedBonus, passiveBonus);
    const otherBonus = effectiveBaseBonus + itemBonus + itemPenalty + maskTestBonus;
    const totalBonus = getSkillTotalBonus(degree, otherBonus);
    const treinoText = getSkillTrainingRoman(degree);
    const bonusText =
      degree !== 0 || otherBonus !== 0 || totalBonus !== 0 ? String(totalBonus) : '';
    const outrosText =
      otherBonus !== 0 ? (otherBonus > 0 ? `+${otherBonus}` : `${otherBonus}`) : '';

    const effectiveAttr = passiveBonuses.skillAttributeOverrides?.[sk.name] || sk.attr;

    skills[sk.name] = {
      name: sk.name,
      attr: effectiveAttr,
      degree,
      savedBonus,
      passiveBonus,
      itemBonus,
      itemSourceName: itemBonusInfo?.sourceItemName,
      maskBonus: maskTestBonus,
      otherBonus,
      totalBonus,
      treinoText,
      bonusText,
      outrosText,
      customName: entry?.customName,
    };
  }

  return {
    skills,
    itemSkillBonuses,
    invSummary,
    passiveBonuses,
    weaponReactionBonuses,
    maskTestBonus,
    maskDtBonus,
    peRodada,
    nivelCalculado,
    effectiveAttributes,
    vigPvAttrDelta,
    itemPvBonusTotal,
    itemPeBonusTotal,
    itemSanBonusTotal,
    itemPdBonusTotal,
    effectivePvMax,
    effectivePeMax,
    effectiveSanMax,
    effectivePdMax,
    equippedProtections,
    effectiveDefenseEquip,
    effectiveDefenseOther,
    activeConditionsSummary,
    conditionDefensePenalty,
    totalDef,
    effectiveDtRitual,
    effectiveProtectionText,
    effectiveResistancesText,
    rawDisplacement: rawDisp || '9m',
    displacementDelta,
    displacementSources,
    effectiveDisplacement,
    effectiveCreditLimit,
    maxLoad,
    currentLoad,
    curLoad,
    isOverloaded,
  };
}

export interface ResolvedAttackTestMeta {
  skillName: string;
  attrKey: keyof CharacterAttributes;
  attrVal: number;
  totalBonus: number;
  diceDesc: string;
  displayLabel: string;
  itemBonus: number;
  itemSourceName?: string;
}

export function resolveAttackTestMeta(
  char: CharacterSheet,
  attack: CharacterAttack,
  effectiveStats: ResolvedCharacterEffectiveStats,
  options?: { useLaminaOcultismo?: boolean }
): ResolvedAttackTestMeta {
  const rawTest = (attack.test || '').trim();
  const normRawTest = normalizeStr(rawTest);
  const matchedSkillFromTest = !attack.skillName && rawTest
    ? OFFICIAL_SKILLS_LIST.find((sk) => {
        const normSk = normalizeStr(sk.name);
        return (
          normRawTest === normSk ||
          normRawTest.startsWith(`${normSk} `) ||
          normRawTest.startsWith(`${normSk}(`) ||
          normRawTest.startsWith(`${normSk}+`) ||
          normRawTest.startsWith(`${normSk}-`)
        );
      })
    : undefined;

  const fallbackSkill = attack.range === 'Corpo a corpo' ? 'Luta' : 'Pontaria';
  const baseSkillName = attack.skillName || matchedSkillFromTest?.name || fallbackSkill;
  const useOcultismo =
    Boolean(options?.useLaminaOcultismo) &&
    (baseSkillName === 'Luta' || baseSkillName === 'Pontaria');
  const skillName = useOcultismo ? 'Ocultismo' : baseSkillName;
  const skillDef = OFFICIAL_SKILLS_LIST.find((s) => s.name === skillName);
  const resolvedSkill = effectiveStats.skills[skillName];
  const attrKey: keyof CharacterAttributes =
    resolvedSkill?.attr || skillDef?.attr || (attack.range === 'Corpo a corpo' ? 'FOR' : 'AGI');
  const attrVal = effectiveStats.effectiveAttributes[attrKey];

  let operarioAttackBonus = 0;
  const hasOperario =
    normalizeStr(char.originId).includes('operario') ||
    (char.abilities || []).some((ab) => {
      const n = normalizeStr(ab.name);
      return n.includes('ferramenta de trabalho') || n.includes('operario');
    });
  if (hasOperario) {
    let opWeapon = normalizeStr(char.operarioWeaponName);
    if (!opWeapon) {
      for (const ab of char.abilities || []) {
        const abName = normalizeStr(ab.name);
        const abDesc = normalizeStr(ab.description);
        if (abName.includes('ferramenta de trabalho') || abName.includes('operario')) {
          const m =
            (ab.name || '').match(/(?:ferramenta de trabalho|arma escolhida)\s*[:\-]\s*([^(\n.;,]+)/i) ||
            (ab.description || '').match(/(?:ferramenta de trabalho|arma escolhida)\s*[:\-]\s*([^(\n.;,]+)/i);
          if (m && m[1]) {
            opWeapon = normalizeStr(m[1]);
            break;
          }
          if (abDesc) {
            opWeapon = abDesc;
          }
        }
      }
    }
    if (!opWeapon && char.notes) {
      const m = char.notes.match(/ferramenta de trabalho\s*[:\-]\s*([^\n.,;]+)/i);
      if (m && m[1]) opWeapon = normalizeStr(m[1]);
    }
    const atkNameNorm = normalizeStr(attack.name);
    if (opWeapon && atkNameNorm && (atkNameNorm.includes(opWeapon) || opWeapon.includes(atkNameNorm))) {
      operarioAttackBonus = 1;
    }
  }

  const totalBonus =
    (resolvedSkill?.totalBonus ?? 0) + (attack.attackBonus || 0) + operarioAttackBonus;

  const diceDesc =
    attrVal <= 0 ? `${2 + Math.abs(attrVal)}d20 (menor)` : `${attrVal}d20`;
  const bonusStr = totalBonus > 0 ? `+${totalBonus}` : totalBonus < 0 ? `${totalBonus}` : '';
  const hasCustomNonSkillTest =
    !useOcultismo &&
    !attack.skillName &&
    Boolean(rawTest) &&
    !/^[+-]?\d+$/.test(rawTest) &&
    !matchedSkillFromTest;

  const labelBase = hasCustomNonSkillTest ? rawTest : skillName;
  const displayLabel = `${labelBase} (${diceDesc}${bonusStr})`;

  return {
    skillName,
    attrKey,
    attrVal,
    totalBonus,
    diceDesc,
    displayLabel,
    itemBonus: resolvedSkill?.itemBonus || 0,
    itemSourceName: resolvedSkill?.itemSourceName,
  };
}

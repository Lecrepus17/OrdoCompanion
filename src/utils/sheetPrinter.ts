import { Platform } from 'react-native';
import * as Print from 'expo-print';
import { CharacterSheet, CompendiumEntity } from '../types/compendium';
import compendiumSeedRaw from '../data/seed/compendium_seed.json';
import {
  summarizeAbility,
  summarizeAttackCritSpec,
  getDescStyle,
} from './abilitySummarizer';
import { resolveAbilityDisplayCost } from './abilityCost';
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
  extractPassiveAbilitySkillAndDefenseBonuses,
  getPeRoundLimit,
  mergePassiveSkillBonus,
  calculateCharacterVitals,
  PassiveAbilityBonusesResult,
} from './progression';
import {
  calculateMultipleEquippedProtections,
  isProtectionInventoryEntry,
  resolveProtectionInventoryEntry,
} from './protections';
import {
  BASE_FRONT_B64,
  BASE_BACK_B64,
  SH_FRONT_B64,
  SH_BACK_B64,
} from '../assets/sheetTemplates';

export type SheetType = 'livro_base' | 'sobrevivendo_horror';

export interface GenerateSheetOptions {
  character: CharacterSheet;
  sheetType?: SheetType;
  pages?: 'all' | 'front' | 'back';
  originEntity?: CompendiumEntity | null;
  classEntity?: CompendiumEntity | null;
  trackEntity?: CompendiumEntity | null;
}

export const OFFICIAL_SKILLS_PRINT: Array<{
  name: string;
  attr: 'AGI' | 'FOR' | 'INT' | 'PRE' | 'VIG';
  topPctBase: number;
  topPctSH: number;
  trainedOnly?: boolean;
  hasCustomName?: boolean;
}> = [
  { name: 'Acrobacia', attr: 'AGI', topPctBase: 19.80, topPctSH: 20.30 },
  { name: 'Adestramento', attr: 'PRE', topPctBase: 21.91, topPctSH: 22.41, trainedOnly: true },
  { name: 'Artes', attr: 'PRE', topPctBase: 24.02, topPctSH: 24.52, trainedOnly: true },
  { name: 'Atletismo', attr: 'FOR', topPctBase: 26.13, topPctSH: 26.63 },
  { name: 'Atualidades', attr: 'INT', topPctBase: 28.24, topPctSH: 28.74 },
  { name: 'Ciências', attr: 'INT', topPctBase: 30.35, topPctSH: 30.85, trainedOnly: true },
  { name: 'Crime', attr: 'AGI', topPctBase: 32.46, topPctSH: 32.96, trainedOnly: true },
  { name: 'Diplomacia', attr: 'PRE', topPctBase: 34.57, topPctSH: 35.07 },
  { name: 'Enganação', attr: 'PRE', topPctBase: 36.68, topPctSH: 37.18 },
  { name: 'Fortitude', attr: 'VIG', topPctBase: 38.79, topPctSH: 39.29 },
  { name: 'Furtividade', attr: 'AGI', topPctBase: 40.90, topPctSH: 41.40 },
  { name: 'Iniciativa', attr: 'AGI', topPctBase: 43.01, topPctSH: 43.51 },
  { name: 'Intimidação', attr: 'PRE', topPctBase: 45.12, topPctSH: 45.62 },
  { name: 'Intuição', attr: 'PRE', topPctBase: 47.23, topPctSH: 47.73 },
  { name: 'Investigação', attr: 'INT', topPctBase: 49.34, topPctSH: 49.84 },
  { name: 'Luta', attr: 'FOR', topPctBase: 51.45, topPctSH: 51.95 },
  { name: 'Medicina', attr: 'INT', topPctBase: 53.56, topPctSH: 54.06 },
  { name: 'Ocultismo', attr: 'INT', topPctBase: 55.67, topPctSH: 56.17, trainedOnly: true },
  { name: 'Percepção', attr: 'PRE', topPctBase: 57.78, topPctSH: 58.28 },
  { name: 'Pilotagem', attr: 'AGI', topPctBase: 59.89, topPctSH: 60.39, trainedOnly: true },
  { name: 'Pontaria', attr: 'AGI', topPctBase: 62.00, topPctSH: 62.50 },
  { name: 'Profissão', attr: 'INT', topPctBase: 64.11, topPctSH: 64.61, trainedOnly: true, hasCustomName: true },
  { name: 'Reflexos', attr: 'AGI', topPctBase: 66.22, topPctSH: 66.72 },
  { name: 'Religião', attr: 'PRE', topPctBase: 68.33, topPctSH: 68.83, trainedOnly: true },
  { name: 'Sobrevivência', attr: 'INT', topPctBase: 70.44, topPctSH: 70.94 },
  { name: 'Tática', attr: 'INT', topPctBase: 72.55, topPctSH: 73.05, trainedOnly: true },
  { name: 'Tecnologia', attr: 'INT', topPctBase: 74.66, topPctSH: 75.16, trainedOnly: true },
  { name: 'Vontade', attr: 'PRE', topPctBase: 76.77, topPctSH: 77.27 },
];

function escapeHtml(text?: string | number | null): string {
  if (text === null || text === undefined) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function formatPageRef(
  originPage?: string | null,
  fallbackBookId?: string,
  fallbackPage?: number
): string {
  if (fallbackPage) {
    const book = (fallbackBookId || '').toLowerCase().includes('horror') ? 'SH' : 'LB';
    return `${book} p. ${fallbackPage}`;
  }
  if (!originPage) return '';
  const text = originPage.trim();
  if (!text) return '';

  // Match existing references like "LB p. 24", "SH p. 30", "p. 45", "Página 120"
  const pageMatch = text.match(/(?:p(?:[áa]g(?:ina)?)?\.?\s*|#\s*)(\d+)/i) || text.match(/\b(\d+)\b/);
  if (pageMatch) {
    let book = 'LB';
    const lower = text.toLowerCase();
    if (lower.includes('horror') || lower.includes('sh')) book = 'SH';
    else if (lower.includes('arquivo') || lower.includes('as')) book = 'AS';
    return `${book} p. ${pageMatch[1]}`;
  }

  // If text mentions Origem, Trilha, Classe
  const lower = text.toLowerCase();
  if (lower.includes('origem')) return 'Origem';
  if (lower.includes('trilha')) return 'Trilha';
  if (lower.includes('classe')) return 'Classe';

  // Truncate to 7 chars max so it fits in the column
  return text.length > 7 ? text.slice(0, 7) : text;
}

export function getSkillTrainingRoman(rawDegree: unknown): string {
  if (rawDegree === null || rawDegree === undefined || rawDegree === '' || rawDegree === 0 || rawDegree === '0') {
    return '';
  }
  const num = typeof rawDegree === 'number' ? rawDegree : parseInt(String(rawDegree).replace(/[^\d]/g, ''), 10);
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
  const num = typeof rawDegree === 'number' ? rawDegree : parseInt(String(rawDegree).replace(/[^\d]/g, ''), 10);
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

function mergeResistanceTexts(texts: Array<string | undefined>): string {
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
        const normKey = cleanLabel
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase();
        const existing = byType.get(normKey);
        if (!existing || val > existing.value) {
          byType.set(normKey, { label: existing?.label || cleanLabel, value: val });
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

function getDefaultRankCreditLimit(rank?: string): 'Baixo' | 'Médio' | 'Alto' | 'Ilimitado' {
  const clean = (rank || '').trim().toLowerCase();
  if (clean.includes('elite')) return 'Ilimitado';
  if (clean.includes('oficial')) return 'Alto';
  if (clean.includes('operador') || clean.includes('especial')) return 'Médio';
  return 'Baixo';
}

function bumpCreditTier(tier: string): string {
  const order = ['Baixo', 'Médio', 'Alto', 'Ilimitado'];
  const norm = (s: string) =>
    s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
  const idx = order.findIndex((o) => norm(o) === norm(tier));
  if (idx >= 0 && idx < order.length - 1) {
    return order[idx + 1];
  }
  return tier;
}

export interface ResolvedSheetPrintData {
  skills: Record<string, ResolvedPrintSkillEntry>;
  itemSkillBonuses: InventorySkillBonusResult;
  invSummary: InventoryMechanicsSummary;
  passiveBonuses: PassiveAbilityBonusesResult;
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
  effectivePvMax: number;
  effectivePeMax: number;
  effectiveSanMax: number;
  effectivePdMax: number;
  effectiveDefenseEquip: number;
  effectiveDefenseOther: number;
  totalDef: number;
  effectiveDtRitual: number;
  effectiveProtectionText: string;
  effectiveResistancesText: string;
  effectiveDisplacement: string;
  effectiveCreditLimit: string;
  maxLoad: number;
  curLoad: string;
}

export function resolveSheetPrintSkillsAndStats(
  char: CharacterSheet,
  options?: {
    originEntity?: CompendiumEntity | null;
    classEntity?: CompendiumEntity | null;
    trackEntity?: CompendiumEntity | null;
  }
): ResolvedSheetPrintData {
  const seedEntities = ((compendiumSeedRaw as any)?.entities || []) as CompendiumEntity[];
  const effectiveChar: CharacterSheet = {
    ...char,
    originId: char.originId || options?.originEntity?.id || '',
    classId: char.classId || options?.classEntity?.id || '',
    trackId: char.trackId || options?.trackEntity?.id || '',
  };

  const getEntityById = (id: string): CompendiumEntity | undefined => {
    if (options?.originEntity && (id === options.originEntity.id || id === effectiveChar.originId)) {
      return options.originEntity;
    }
    if (options?.classEntity && (id === options.classEntity.id || id === effectiveChar.classId)) {
      return options.classEntity;
    }
    if (options?.trackEntity && (id === options.trackEntity.id || id === effectiveChar.trackId)) {
      return options.trackEntity;
    }
    return seedEntities.find((e) => e.id === id);
  };

  const itemSkillBonuses = calculateActiveItemSkillBonuses(char.inventory || []);
  const passiveBonuses = extractPassiveAbilitySkillAndDefenseBonuses(effectiveChar, getEntityById);
  const invSummary = calculateInventoryMechanicsSummary(char.inventory || [], {
    hasInventarioOrganizado: passiveBonuses.hasInventarioOrganizado,
  });

  const effectiveAttributes = {
    AGI: (char.attributes?.AGI ?? 0) + invSummary.attributeBonusesFromItems.AGI,
    FOR: (char.attributes?.FOR ?? 0) + invSummary.attributeBonusesFromItems.FOR,
    INT: (char.attributes?.INT ?? 0) + invSummary.attributeBonusesFromItems.INT,
    PRE: (char.attributes?.PRE ?? 0) + invSummary.attributeBonusesFromItems.PRE,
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

  const vitalsBase = calculateCharacterVitals(effectiveChar, getEntityById);
  const vitalsEffective = calculateCharacterVitals(
    { ...effectiveChar, attributes: effectiveAttributes },
    getEntityById
  );

  const peRodada = Math.max(char.peRound || 0, vitalsEffective.peRound);
  const nivelCalculado = Math.max(1, Math.floor((char.nex || 5) / 5));

  const baseClassPv = vitalsBase.breakdown.basePv + vitalsBase.breakdown.pvFromNex;
  const baseClassPe = vitalsBase.breakdown.basePe + vitalsBase.breakdown.peFromNex;
  const baseClassSan = vitalsBase.breakdown.baseSan + vitalsBase.breakdown.sanFromNex;

  const pvPowersTotal = vitalsBase.breakdown.pvBonuses.reduce((acc, b) => acc + b.value, 0);
  const pePowersTotal = vitalsBase.breakdown.peBonuses.reduce((acc, b) => acc + b.value, 0);
  const sanPowersTotal = vitalsBase.breakdown.sanBonuses.reduce((acc, b) => acc + b.value, 0);

  const vigPvAttrDelta =
    invSummary.attributeBonusesFromItems.VIG > 0
      ? vitalsEffective.pvMax - vitalsBase.pvMax
      : 0;

  const effectivePvMax = Math.max(
    1,
    (char.pvMax || 0) +
      ((char.pvMax || 0) === baseClassPv ? pvPowersTotal : 0) +
      vigPvAttrDelta +
      invSummary.totalPvBonusFromItems
  );
  const effectivePeMax = Math.max(
    1,
    (char.peMax || 0) +
      ((char.peMax || 0) === baseClassPe ? pePowersTotal : 0) +
      invSummary.totalPeBonusFromItems
  );
  const effectiveSanMax = Math.max(
    0,
    (char.sanMax || 0) +
      ((char.sanMax || 0) === baseClassSan ? sanPowersTotal : 0) +
      invSummary.totalSanBonusFromItems
  );
  const baseClassPd = vitalsBase.breakdown.basePd + vitalsBase.breakdown.pdFromNex;
  const pdPowersTotal = vitalsBase.breakdown.pdBonuses.reduce((acc, b) => acc + b.value, 0);
  const rawPdMax = char.pdMax ?? vitalsBase.pdMax;
  const effectivePdMax = Math.max(
    1,
    rawPdMax +
      (rawPdMax === baseClassPd ? pdPowersTotal : 0) +
      invSummary.totalPeBonusFromItems
  );

  const protInventoryItems = (char.inventory || []).filter((it) => {
    if (it.equipped === false || (it.quantity ?? 1) <= 0) return false;
    const isExplicitProt =
      it.itemType === 'protecao' ||
      it.itemType === 'escudo' ||
      Boolean(it.id && it.id.startsWith('inv_prot_'));
    const normName = (it.name || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    const isLedShieldAsGeneral =
      !isExplicitProt &&
      (it.sourceEntityId === 'item__arquivos_secretos_09__escudo_balistico_led' ||
        normName.includes('escudo balistico led'));
    if (isLedShieldAsGeneral) return false;
    return isProtectionInventoryEntry(it);
  });
  const protEntries = protInventoryItems.map((it) => resolveProtectionInventoryEntry(it));
  const equippedProt = calculateMultipleEquippedProtections(protEntries);

  const effectiveDefenseEquip =
    (char.defenseEquip || 0) > 0 ? char.defenseEquip || 0 : equippedProt.totalDefenseEquip;
  const effectiveDefenseOther =
    (char.defenseOther || 0) +
    invSummary.totalDefenseBonusFromItems +
    passiveBonuses.defenseOtherBonus;
  const totalDef =
    10 +
    effectiveAttributes.AGI +
    effectiveDefenseEquip +
    effectiveDefenseOther;

  const rawBaseDt =
    10 + (char.peRound || getPeRoundLimit(char.nex || 5)) + (char.attributes?.PRE || 0);
  const dtManualOffset = char.dtRituals ? char.dtRituals - rawBaseDt : 0;
  const effectiveDtRitual =
    10 +
    peRodada +
    effectiveAttributes.PRE +
    dtManualOffset +
    invSummary.totalDtBonusFromItems +
    maskDtBonus;

  const effectiveProtectionText = (char.protection || '').trim() || equippedProt.protectionText;
  const effectiveResistancesText = mergeResistanceTexts([
    char.resistances,
    equippedProt.resistancesText,
    ...(invSummary.itemResistancesList || []),
    ...(passiveBonuses.resistancesList || []),
  ]);

  const dispBonus =
    passiveBonuses.displacementBonusMeters + invSummary.displacementBonusMetersFromItems;
  const rawDisp = (char.displacement || '').trim();
  const isDefaultDisp =
    !rawDisp || /^9\s*m(?:\s*\(\s*6\s*(?:□|q|quadrados?)?\s*\))?$/i.test(rawDisp);
  const effectiveDisplacement =
    dispBonus > 0 && isDefaultDisp
      ? `${9 + dispBonus}m (${Math.floor((9 + dispBonus) / 1.5)}□)`
      : rawDisp || '9m (6□)';

  const defaultRankCredit = getDefaultRankCreditLimit(char.rank);
  const rawCredit = (char.creditLimit || '').trim();
  const normText = (s: string) =>
    s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
  const isCreditAtDefault =
    !rawCredit || normText(rawCredit) === normText(defaultRankCredit);
  const effectiveCreditLimit =
    passiveBonuses.hasMagnata && isCreditAtDefault
      ? bumpCreditTier(defaultRankCredit)
      : rawCredit || defaultRankCredit;

  const extraIntLoad = passiveBonuses.hasInventarioOrganizado
    ? invSummary.attributeBonusesFromItems.INT
    : 0;
  const baseFor = effectiveAttributes.FOR;
  const maxLoad =
    (baseFor <= 0 ? 2 : baseFor * 5) +
    (char.maxLoadBonus || 0) +
    invSummary.totalLoadBonusFromItems +
    passiveBonuses.loadBonus +
    extraIntLoad;
  const curLoad = formatSpacesLabel(invSummary.totalSpacesUsed);

  const skills: Record<string, ResolvedPrintSkillEntry> = {};
  for (const sk of OFFICIAL_SKILLS_PRINT) {
    const entry = char.skills?.[sk.name];
    const degree = entry?.degree || 0;
    const savedBonus = entry?.bonus || 0;
    const passiveBonus = passiveBonuses.skillBonuses[sk.name] || 0;
    const itemBonusInfo = itemSkillBonuses.effectiveBonuses[sk.name];
    const itemBonus = itemBonusInfo ? itemBonusInfo.bonus : 0;

    const effectiveBaseBonus = mergePassiveSkillBonus(savedBonus, passiveBonus);
    const otherBonus = effectiveBaseBonus + itemBonus + maskTestBonus;
    const totalBonus = getSkillTotalBonus(degree, otherBonus);
    const treinoText = getSkillTrainingRoman(degree);
    const bonusText =
      degree !== 0 || otherBonus !== 0 || totalBonus !== 0 ? String(totalBonus) : '';
    const outrosText =
      otherBonus !== 0 ? (otherBonus > 0 ? `+${otherBonus}` : `${otherBonus}`) : '';

    skills[sk.name] = {
      name: sk.name,
      attr: sk.attr,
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
    maskTestBonus,
    maskDtBonus,
    peRodada,
    nivelCalculado,
    effectiveAttributes,
    effectivePvMax,
    effectivePeMax,
    effectiveSanMax,
    effectivePdMax,
    effectiveDefenseEquip,
    effectiveDefenseOther,
    totalDef,
    effectiveDtRitual,
    effectiveProtectionText,
    effectiveResistancesText,
    effectiveDisplacement,
    effectiveCreditLimit,
    maxLoad,
    curLoad,
  };
}

export function generateSheetHtml(options: GenerateSheetOptions): string {
  const {
    character: char,
    sheetType = 'livro_base',
    pages = 'all',
    originEntity,
    classEntity,
    trackEntity,
  } = options;

  if (!char) return '';

  const isSH = sheetType === 'sobrevivendo_horror';
  const frontBg = isSH ? SH_FRONT_B64 : BASE_FRONT_B64;
  const backBg = isSH ? SH_BACK_B64 : BASE_BACK_B64;

  const originName = originEntity?.name || char.originId || '';
  const className = (classEntity?.name || char.classId || '').trim();
  let trackName = (trackEntity?.name || char.trackId || '').trim();

  // Strip duplicate class name from track (e.g., "Piloto de Drone (Especialista)" -> "Piloto de Drone")
  if (className && trackName) {
    trackName = trackName
      .replace(new RegExp(`\\s*\\(${className}\\)$`, 'i'), '')
      .trim();
    if (trackName.toLowerCase() === className.toLowerCase()) {
      trackName = '';
    }
  }
  trackName = trackName.replace(/\s*\((Combatente|Especialista|Ocultista|Sobrevivente)\)$/i, '').trim();

  const classDisplay = className ? (trackName ? `${className} (${trackName})` : className) : trackName;

  const resolved = resolveSheetPrintSkillsAndStats(char, {
    originEntity,
    classEntity,
    trackEntity,
  });
  const {
    peRodada,
    nivelCalculado,
    effectiveAttributes,
    effectiveDtRitual: dtRitual,
    totalDef,
    effectiveDefenseEquip,
    effectiveDefenseOther,
    effectivePvMax,
    effectivePeMax,
    effectiveSanMax,
    effectivePdMax,
    effectiveProtectionText,
    effectiveResistancesText,
    effectiveDisplacement,
    effectiveCreditLimit,
    maxLoad,
    curLoad,
  } = resolved;
  const hasInventarioOrganizado = resolved.passiveBonuses.hasInventarioOrganizado;

  // Collect abilities & rituals to display
  const allAbilities = [...(char.abilities || [])];

  // If origin has a power not yet listed in abilities, include it
  if (
    originEntity?.powerName &&
    !allAbilities.some((a) => a.name.toLowerCase() === originEntity.powerName?.toLowerCase())
  ) {
    const originBook = originEntity.bookId?.toLowerCase().includes('horror') ? 'SH' : 'LB';
    const originPageText = originEntity.pageNumber ? `${originBook} p. ${originEntity.pageNumber}` : 'Origem';
    allAbilities.unshift({
      id: 'origin_power',
      name: originEntity.powerName,
      cost: resolveAbilityDisplayCost({
        name: originEntity.powerName,
        description: originEntity.powerDescription,
        summary: originEntity.summary,
        category: 'power',
      }),
      originPage: originPageText,
      description: originEntity.powerDescription || originEntity.summary || '',
      type: 'poder',
    });
  }

  // Include any linked rituals or powers from entityIds not already in list
  if (char.entityIds && char.entityIds.length > 0) {
    const seedEntities = (compendiumSeedRaw as any)?.entities || [];
    char.entityIds.forEach((eid) => {
      const ent = seedEntities.find((e: any) => e.id === eid);
      if (ent && (ent.category === 'ritual' || ent.category === 'power')) {
        const alreadyIn = allAbilities.some(
          (a) => a.id === eid || a.name.toLowerCase() === ent.name.toLowerCase()
        );
        if (!alreadyIn) {
          const costText = resolveAbilityDisplayCost({
            name: ent.name,
            description: ent.description,
            summary: ent.summary,
            category: ent.category,
            circle: ent.circle,
          });
          const originBook = ent.bookId?.toLowerCase().includes('horror') ? 'SH' : 'LB';
          const pageRef = ent.pageNumber ? `${originBook} p. ${ent.pageNumber}` : (ent.category === 'ritual' ? 'Ritual' : 'Poder');
          allAbilities.push({
            id: ent.id,
            name: ent.name,
            cost: costText,
            originPage: pageRef,
            description: ent.summary || ent.description || '',
            type: ent.category === 'ritual' ? 'ritual' : 'poder',
          });
        }
      }
    });
  }

  // Attacks list (up to 5)
  const attacksList = (char.attacks || []).slice(0, 5);

  // Inventory list (up to 22 items across 2 columns)
  const invList = char.inventory || [];
  const col1Items = invList.slice(0, 11);
  const col2Items = invList.slice(11, 22);

  // HTML content for Front Page
  const renderFrontPage = () => {
    if (isSH) {
      // SOBREVIVENDO AO HORROR - FRENTE
      return `
        <div class="sheet-page front-page" style="background-image: url('${frontBg}');">
          <!-- Personagem & Jogador (Posicionados precisamente dentro dos colchetes) -->
          <div class="field" style="left: 11.4%; top: 3.4%; width: 27.4%; height: 2.8%; font-weight: bold; font-size: 13px;">
            ${escapeHtml(char.name)}
          </div>
          <div class="field" style="left: 41.0%; top: 3.4%; width: 12.8%; height: 2.8%; font-size: 12px;">
            ${escapeHtml(char.player)}
          </div>

          <!-- Atributos Hexagonais (Centralizados na metade superior branca de cada hexágono) -->
          <div class="attr-val" style="left: 29.17%; top: 13.4%; width: 7.6%; height: 3.4%;">${effectiveAttributes.AGI}</div>
          <div class="attr-val" style="left: 15.55%; top: 20.2%; width: 7.6%; height: 3.4%;">${effectiveAttributes.FOR}</div>
          <div class="attr-val" style="left: 42.83%; top: 20.2%; width: 7.6%; height: 3.4%;">${effectiveAttributes.INT}</div>
          <div class="attr-val" style="left: 19.45%; top: 32.6%; width: 7.6%; height: 3.4%;">${effectiveAttributes.PRE}</div>
          <div class="attr-val" style="left: 38.77%; top: 32.6%; width: 7.6%; height: 3.4%;">${effectiveAttributes.VIG}</div>

          <!-- Origem & Classe -->
          <div class="field" style="left: 21.4%; top: 44.35%; width: 31.6%; height: 2.7%; font-weight: 600; font-size: 12px;">
            ${escapeHtml(originName)}
          </div>
          <div class="field" style="left: 20.0%; top: 48.55%; width: 33.0%; height: 2.7%; font-weight: 600; font-size: 12px;">
            ${escapeHtml(classDisplay)}
          </div>

          <!-- Status Vitais Sobrevivendo ao Horror (Totais/Máximos preenchidos nos quadrados, Atuais vazios para anotação a lápis) -->
          <!-- Linha 1: PV e PD -->
          <div class="stat-box" style="left: 12.55%; top: 52.55%; width: 7.15%; height: 4.15%; color: #dc2626;">${effectivePvMax}</div>
          <div class="stat-box" style="left: 35.45%; top: 52.55%; width: 6.65%; height: 4.15%; color: #9333ea;">${char.useDeterminationPoints ? effectivePdMax : ''}</div>

          <!-- Linha 2: PE e SAN -->
          <div class="stat-box" style="left: 12.55%; top: 60.6%; width: 7.1%; height: 4.15%; color: #d97706;">${char.useDeterminationPoints ? '' : effectivePeMax}</div>
          <div class="stat-box" style="left: 37.9%; top: 60.55%; width: 6.9%; height: 4.15%; color: #0284c7;">${char.useDeterminationPoints ? '' : effectiveSanMax}</div>

          <!-- Defesa (no escudo) e Decomposição (alinhado acima de Equip. / Outros) -->
          <div class="field center num-display" style="left: 12.35%; top: 68.5%; width: 7.2%; height: 4.5%; font-weight: 800; font-size: 20px;">
            ${totalDef}
          </div>
          <div class="field center num-display" style="left: 28.45%; top: 72.0%; width: 3.3%; height: 1.55%; font-size: 11px; font-weight: 800;">
            ${effectiveDefenseEquip}
          </div>
          <div class="field center num-display" style="left: 32.65%; top: 72.0%; width: 3.3%; height: 1.55%; font-size: 11px; font-weight: 800;">
            ${effectiveDefenseOther}
          </div>

          <!-- Deslocamento (DESL ao lado da Defesa) -->
          <div class="field center num-display" style="left: 44.7%; top: 68.6%; width: 8.8%; height: 3.5%; font-weight: 800; font-size: 12.5px;">
            ${escapeHtml(effectiveDisplacement)}
          </div>

          <!-- Proteção e Resistências -->
          <div class="field" style="left: 18.8%; top: 76.2%; width: 35.5%; height: 1.5%; font-size: 10.5px;">
            ${escapeHtml(effectiveProtectionText)}
          </div>
          <div class="field" style="left: 21.0%; top: 78.4%; width: 33.3%; height: 1.5%; font-size: 10.5px;">
            ${escapeHtml(effectiveResistancesText)}
          </div>

          <!-- 28 Perícias Preenchidas (BÔNUS numérico, Treino I/II/III, Outros) -->
          ${OFFICIAL_SKILLS_PRINT.map((sk) => {
            const resolvedSk = resolved.skills[sk.name];
            const treinoText = resolvedSk.treinoText;
            const bonusText = resolvedSk.bonusText;
            const outrosText = resolvedSk.outrosText;

            return `
              ${
                sk.hasCustomName && resolvedSk.customName
                  ? `<div class="field" style="left: 66.95%; top: ${sk.topPctSH - 0.2}%; width: 6.45%; height: 1.55%; font-size: 8.5px; font-weight: 600;">
                      ${escapeHtml(resolvedSk.customName)}
                    </div>`
                  : ''
              }
              <!-- BÔNUS NUMÉRICO (entre + e ) impressos) -->
              ${
                bonusText
                  ? `<div class="field center num-display" style="left: 80.7%; top: ${sk.topPctSH - 0.2}%; width: 3.1%; height: 1.55%; font-weight: 800; font-size: 11px; color: #0f172a;">
                      ${bonusText}
                    </div>`
                  : ''
              }
              <!-- TREINO (I, II ou III) -->
              ${
                treinoText
                  ? `<div class="field center skill-roman" style="left: 84.8%; top: ${sk.topPctSH - 0.2}%; width: 3.6%; height: 1.55%; font-size: 11px; letter-spacing: 0.5px;">
                      ${treinoText}
                    </div>`
                  : ''
              }
              <!-- OUTROS -->
              ${
                outrosText
                  ? `<div class="field center num-display" style="left: 89.4%; top: ${sk.topPctSH - 0.2}%; width: 3.6%; height: 1.55%; font-size: 10.5px; font-weight: 700;">
                      ${outrosText}
                    </div>`
                  : ''
              }
            `;
          }).join('')}

          <!-- Ataques (5 linhas) -->
          ${attacksList
            .map((atk, idx) => {
              const top = 84.65 + idx * 2.055;
              const critSpec = summarizeAttackCritSpec(atk);
              const critStyle = getDescStyle(critSpec);
              const nameStyle = (atk.name || '').length > 22 ? 'font-size: 9.5px;' : 'font-size: 11px;';
              const fullSpec = [atk.critical, atk.range, atk.special].filter(Boolean).join(' • ');
              return `
                <div class="field" style="left: 10.55%; top: ${top}%; width: 28.3%; height: 1.6%; font-weight: 600; ${nameStyle}" title="${escapeHtml(atk.name)}">
                  ${escapeHtml(atk.name)}
                </div>
                <div class="field center" style="left: 40.15%; top: ${top}%; width: 10.3%; height: 1.6%; font-size: 10.5px;">
                  ${escapeHtml(atk.test)}
                </div>
                <div class="field center" style="left: 51.8%; top: ${top}%; width: 10.6%; height: 1.6%; font-weight: bold; font-size: 11px;">
                  ${escapeHtml(atk.damage)}
                </div>
                <div class="field" style="left: 63.9%; top: ${top}%; width: 29.3%; height: 1.6%; ${critStyle}" title="${escapeHtml(fullSpec)}">
                  ${escapeHtml(critSpec)}
                </div>
              `;
            })
            .join('')}
        </div>
      `;
    }

    // LIVRO BASE - FRENTE
    return `
      <div class="sheet-page front-page" style="background-image: url('${frontBg}');">
        <!-- Personagem & Jogador (Posicionados dentro dos colchetes) -->
        <div class="field" style="left: 12.6%; top: 3.4%; width: 27.8%; height: 2.8%; font-weight: bold; font-size: 13px;">
          ${escapeHtml(char.name)}
        </div>
        <div class="field" style="left: 42.5%; top: 3.4%; width: 13.0%; height: 2.8%; font-size: 12px;">
          ${escapeHtml(char.player)}
        </div>

        <!-- Atributos Hexagonais (Centralizados na metade superior branca de cada hexágono) -->
        <div class="attr-val" style="left: 30.84%; top: 13.0%; width: 7.6%; height: 3.4%;">${effectiveAttributes.AGI}</div>
        <div class="attr-val" style="left: 17.22%; top: 19.8%; width: 7.6%; height: 3.4%;">${effectiveAttributes.FOR}</div>
        <div class="attr-val" style="left: 44.50%; top: 19.8%; width: 7.6%; height: 3.4%;">${effectiveAttributes.INT}</div>
        <div class="attr-val" style="left: 21.18%; top: 32.2%; width: 7.6%; height: 3.4%;">${effectiveAttributes.PRE}</div>
        <div class="attr-val" style="left: 40.53%; top: 32.2%; width: 7.6%; height: 3.4%;">${effectiveAttributes.VIG}</div>

        <!-- Origem & Classe -->
        <div class="field" style="left: 23.0%; top: 43.9%; width: 33.0%; height: 2.65%; font-weight: 600; font-size: 12px;">
          ${escapeHtml(originName)}
        </div>
        <div class="field" style="left: 21.7%; top: 48.7%; width: 34.3%; height: 2.7%; font-weight: 600; font-size: 12px;">
          ${escapeHtml(classDisplay)}
        </div>

        <!-- NEX, PE / Rodada, Deslocamento -->
        <div class="field center num-display" style="left: 17.8%; top: 53.3%; width: 4.5%; height: 3.3%; font-weight: 800; font-size: 14.5px;">
          ${char.nex}
        </div>
        <div class="field center num-display" style="left: 25.8%; top: 53.3%; width: 6.75%; height: 3.2%; font-weight: 800; font-size: 14.5px;">
          ${peRodada}
        </div>
        <div class="field center num-display" style="left: 41.8%; top: 53.2%; width: 14.2%; height: 3.45%; font-weight: 800; font-size: 12.5px;">
          ${escapeHtml(effectiveDisplacement)}
        </div>

        <!-- Status Vitais Livro Base (Totais/Máximos preenchidos nos quadrados, Atuais vazios para anotação a lápis) -->
        <div class="stat-box" style="left: 14.3%; top: 58.8%; width: 7.1%; height: 4.15%; color: #dc2626;">${effectivePvMax}</div>
        <div class="stat-box" style="left: 36.55%; top: 58.8%; width: 6.7%; height: 4.2%; color: #d97706;">${effectivePeMax}</div>
        <div class="stat-box" style="left: 41.45%; top: 68.0%; width: 7.8%; height: 4.15%; color: #0284c7;">${effectiveSanMax}</div>

        <!-- Defesa (no escudo) e Decomposição (alinhado acima de Equip. / Outros) -->
        <div class="field center num-display" style="left: 14.05%; top: 68.0%; width: 7.1%; height: 4.5%; font-weight: 800; font-size: 20px;">
          ${totalDef}
        </div>
        <div class="field center num-display" style="left: 30.1%; top: 71.55%; width: 3.3%; height: 1.55%; font-size: 11px; font-weight: 800;">
          ${effectiveDefenseEquip}
        </div>
        <div class="field center num-display" style="left: 34.3%; top: 71.55%; width: 3.3%; height: 1.55%; font-size: 11px; font-weight: 800;">
          ${effectiveDefenseOther}
        </div>

        <!-- Proteção e Resistências -->
        <div class="field" style="left: 20.5%; top: 75.7%; width: 35.5%; height: 1.5%; font-size: 10.5px;">
          ${escapeHtml(effectiveProtectionText)}
        </div>
        <div class="field" style="left: 22.7%; top: 77.9%; width: 33.3%; height: 1.5%; font-size: 10.5px;">
          ${escapeHtml(effectiveResistancesText)}
        </div>

        <!-- 28 Perícias Preenchidas (BÔNUS numérico, Treino I/II/III, Outros) -->
        ${OFFICIAL_SKILLS_PRINT.map((sk) => {
          const resolvedSk = resolved.skills[sk.name];
          const treinoText = resolvedSk.treinoText;
          const bonusText = resolvedSk.bonusText;
          const outrosText = resolvedSk.outrosText;

          return `
            ${
              sk.hasCustomName && resolvedSk.customName
                ? `<div class="field" style="left: 68.65%; top: ${sk.topPctBase - 0.2}%; width: 6.45%; height: 1.55%; font-size: 8.5px; font-weight: 600;">
                    ${escapeHtml(resolvedSk.customName)}
                  </div>`
                : ''
            }
            <!-- BÔNUS NUMÉRICO (entre + e ) impressos) -->
            ${
              bonusText
                ? `<div class="field center num-display" style="left: 82.35%; top: ${sk.topPctBase - 0.2}%; width: 3.15%; height: 1.55%; font-weight: 800; font-size: 11px; color: #0f172a;">
                    ${bonusText}
                  </div>`
                : ''
            }
            <!-- TREINO (I, II ou III) -->
            ${
              treinoText
                ? `<div class="field center skill-roman" style="left: 86.5%; top: ${sk.topPctBase - 0.2}%; width: 3.6%; height: 1.55%; font-size: 11px; letter-spacing: 0.5px;">
                    ${treinoText}
                  </div>`
                : ''
            }
            <!-- OUTROS -->
            ${
              outrosText
                ? `<div class="field center num-display" style="left: 91.1%; top: ${sk.topPctBase - 0.2}%; width: 3.6%; height: 1.55%; font-size: 10.5px; font-weight: 700;">
                    ${outrosText}
                  </div>`
                : ''
            }
          `;
        }).join('')}

        <!-- Ataques (5 linhas) -->
        ${attacksList
          .map((atk, idx) => {
            const top = 84.15 + idx * 2.055;
            const critSpec = summarizeAttackCritSpec(atk);
            const critStyle = getDescStyle(critSpec);
            const nameStyle = (atk.name || '').length > 22 ? 'font-size: 9.5px;' : 'font-size: 11px;';
            const fullSpec = [atk.critical, atk.range, atk.special].filter(Boolean).join(' • ');
            return `
              <div class="field" style="left: 12.25%; top: ${top}%; width: 28.3%; height: 1.6%; font-weight: 600; ${nameStyle}" title="${escapeHtml(atk.name)}">
                ${escapeHtml(atk.name)}
              </div>
              <div class="field center" style="left: 41.85%; top: ${top}%; width: 10.25%; height: 1.6%; font-size: 10.5px;">
                ${escapeHtml(atk.test)}
              </div>
              <div class="field center" style="left: 53.5%; top: ${top}%; width: 10.6%; height: 1.6%; font-weight: bold; font-size: 11px;">
                ${escapeHtml(atk.damage)}
              </div>
              <div class="field" style="left: 65.55%; top: ${top}%; width: 29.3%; height: 1.6%; ${critStyle}" title="${escapeHtml(fullSpec)}">
                ${escapeHtml(critSpec)}
              </div>
            `;
          })
          .join('')}
      </div>
    `;
  };

  // HTML content for Back Page
  const renderBackPage = () => {
    if (isSH) {
      // SOBREVIVENDO AO HORROR - VERSO
      return `
        <div class="sheet-page back-page" style="background-image: url('${backBg}');">
          <!-- Topo Esquerdo: EVOLUÇÃO DO PERSONAGEM -->
          <!-- NEX % -->
          <div class="field center num-display" style="left: 13.9%; top: 7.25%; width: 4.8%; height: 3.35%; font-weight: 800; font-size: 14px;">
            ${char.nex}
          </div>
          <!-- NÍVEL / NEX -->
          <div class="field center num-display" style="left: 21.0%; top: 11.55%; width: 6.85%; height: 3.35%; font-weight: 800; font-size: 14px;">
            ${nivelCalculado}
          </div>
          <div class="field center num-display" style="left: 30.35%; top: 11.55%; width: 4.8%; height: 3.35%; font-weight: 800; font-size: 14px;">
            ${char.nex}
          </div>
          <!-- LIMITE DE PE / PD (Metade superior branca do hexágono, acima do rótulo impresso) -->
          <div class="field center num-display" style="left: 41.0%; top: 7.5%; width: 8.5%; height: 3.8%; font-weight: 900; font-size: 19px;">
            ${peRodada}
          </div>
          <!-- PATENTE -->
          <div class="field center" style="left: 18.65%; top: 15.85%; width: 31.2%; height: 3.35%; font-weight: bold; font-size: 12px;">
            ${escapeHtml(char.rank || 'Recruta')}
          </div>

          <!-- Topo Direito: ANOTAÇÕES (Alinhado com as linhas pautadas) -->
          <div class="ruled-notes" style="left: 53.0%; top: 6.7%; width: 35.7%; height: 12.2%; line-height: 5.91mm; font-size: 9px;">
            ${escapeHtml(char.notes || [char.appearance, char.personality, char.history, char.objective].filter(Boolean).join(' • '))}
          </div>

          <!-- Seção Central: HABILIDADES & RITUAIS -->
          <!-- DT de Rituais (ao lado do título da seção) -->
          <div class="field center num-display" style="left: 81.35%; top: 20.18%; width: 6.4%; height: 2.68%; font-weight: 800; font-size: 15px;">
            ${dtRitual}
          </div>

          <!-- Lista de Habilidades e Rituais (até 20 linhas centralizadas) -->
          ${allAbilities
            .slice(0, 20)
            .map((ab, idx) => {
              const top = 22.9 + idx * 2.00;
              const descSummary = summarizeAbility(ab.name, ab.description);
              const displayCost = resolveAbilityDisplayCost({
                savedCost: ab.cost,
                name: ab.name,
                description: ab.description,
                summary: descSummary,
                category: ab.type === 'ritual' ? 'ritual' : 'power',
              });
              const descStyle = getDescStyle(descSummary);
              const nameStyle = (ab.name || '').length > 22 ? 'font-size: 9px;' : 'font-size: 10px;';
              return `
                <div class="field" style="left: 6.6%; top: ${top}%; width: 26.4%; height: 1.58%; font-weight: bold; ${nameStyle}" title="${escapeHtml(ab.name)}">
                  ${escapeHtml(ab.name)}
                </div>
                <div class="field center" style="left: 34.5%; top: ${top}%; width: 5.55%; height: 1.58%; font-size: 9.5px;">
                  ${escapeHtml(displayCost)}
                </div>
                <div class="field center" style="left: 41.1%; top: ${top}%; width: 6.2%; height: 1.58%; font-size: 8.5px;">
                  ${escapeHtml(formatPageRef(ab.originPage))}
                </div>
                <div class="field field-desc" style="left: 48.45%; top: ${top}%; width: 40.6%; height: 1.58%; ${descStyle}" title="${escapeHtml(ab.description || descSummary)}">
                  ${escapeHtml(descSummary)}
                </div>
              `;
            })
            .join('')}

          <!-- Seção Inferior: INVENTÁRIO -->
          <!-- Pontos de Prestígio e Patente -->
          <div class="field center num-display" style="left: 42.97%; top: 64.27%; width: 6.32%; height: 2.68%; font-weight: 800; font-size: 13.5px;">
            ${char.prestige || 0}
          </div>
          <div class="field center" style="left: 56.53%; top: 64.27%; width: 31.21%; height: 2.68%; font-weight: bold; font-size: 12px;">
            ${escapeHtml(char.rank || 'Recruta')}
          </div>

          <!-- Limites de Itens (I, II, III, IV) -->
          <div class="field center num-display" style="left: 13.25%; top: 68.1%; width: 5.45%; height: 2.63%; font-weight: 800; font-size: 13.5px;">
            ${char.itemLimits?.cat1 ?? 2}
          </div>
          <div class="field center num-display" style="left: 20.0%; top: 68.1%; width: 5.39%; height: 2.63%; font-weight: 800; font-size: 13.5px;">
            ${char.itemLimits?.cat2 ?? 0}
          </div>
          <div class="field center num-display" style="left: 26.75%; top: 68.1%; width: 5.39%; height: 2.63%; font-weight: 800; font-size: 13.5px;">
            ${char.itemLimits?.cat3 ?? 0}
          </div>
          <div class="field center num-display" style="left: 33.44%; top: 68.1%; width: 5.45%; height: 2.63%; font-weight: 800; font-size: 13.5px;">
            ${char.itemLimits?.cat4 ?? 0}
          </div>

          <!-- Limite de Crédito -->
          <div class="field center" style="left: 48.17%; top: 68.1%; width: 23.84%; height: 2.63%; font-weight: bold; font-size: 12px;">
            ${escapeHtml(effectiveCreditLimit)}
          </div>

          <!-- Carga Atual e Máxima -->
          <div class="field center num-display" style="left: 78.45%; top: 68.1%; width: 4.77%; height: 2.63%; font-weight: 800; font-size: 12.5px;">
            ${curLoad}
          </div>
          <div class="field center num-display" style="left: 84.15%; top: 68.1%; width: 4.83%; height: 2.63%; font-weight: 800; font-size: 12.5px;">
            ${maxLoad}
          </div>

          <!-- Itens do Inventário em 2 Colunas (até 11 por coluna) -->
          ${col1Items
            .map((it, idx) => {
              const top = 73.8 + idx * 2.00;
              const qty = it.quantity !== undefined ? it.quantity : 1;
              const rawSpaces = it.spaces ?? 1;
              const unitSpaces = hasInventarioOrganizado && rawSpaces === 0.5 ? 0.25 : rawSpaces;
              const itemSpaces = formatSpacesLabel(unitSpaces * qty);
              const label = `${qty > 1 ? `${qty}x ` : ''}${it.name}`;
              return `
                <div class="field" style="left: 6.85%; top: ${top}%; width: 27.1%; height: 1.58%; font-size: 10px;">
                  ${escapeHtml(label)}
                </div>
                <div class="field center" style="left: 35.35%; top: ${top}%; width: 5.05%; height: 1.58%; font-size: 10px;">
                  ${escapeHtml(it.category || '0')}
                </div>
                <div class="field center" style="left: 41.55%; top: ${top}%; width: 5.05%; height: 1.58%; font-size: 10px;">
                  ${itemSpaces}
                </div>
              `;
            })
            .join('')}

          ${col2Items
            .map((it, idx) => {
              const top = 73.8 + idx * 2.00;
              const qty = it.quantity !== undefined ? it.quantity : 1;
              const rawSpaces = it.spaces ?? 1;
              const unitSpaces = hasInventarioOrganizado && rawSpaces === 0.5 ? 0.25 : rawSpaces;
              const itemSpaces = formatSpacesLabel(unitSpaces * qty);
              const label = `${qty > 1 ? `${qty}x ` : ''}${it.name}`;
              return `
                <div class="field" style="left: 49.2%; top: ${top}%; width: 27.1%; height: 1.58%; font-size: 10px;">
                  ${escapeHtml(label)}
                </div>
                <div class="field center" style="left: 77.7%; top: ${top}%; width: 5.05%; height: 1.58%; font-size: 10px;">
                  ${escapeHtml(it.category || '0')}
                </div>
                <div class="field center" style="left: 83.9%; top: ${top}%; width: 5.1%; height: 1.58%; font-size: 10px;">
                  ${itemSpaces}
                </div>
              `;
            })
            .join('')}
        </div>
      `;
    }

    // LIVRO BASE - VERSO
    return `
      <div class="sheet-page back-page" style="background-image: url('${backBg}');">
        <!-- DT de Rituais (topo direito) -->
        <div class="field center num-display" style="left: 79.94%; top: 3.37%; width: 6.32%; height: 2.68%; font-weight: 800; font-size: 15px;">
          ${dtRitual}
        </div>

        <!-- Habilidades & Rituais (até 20 linhas) -->
        ${allAbilities
          .slice(0, 20)
          .map((ab, idx) => {
            const top = 6.15 + idx * 2.00;
            const descSummary = summarizeAbility(ab.name, ab.description);
            const displayCost = resolveAbilityDisplayCost({
              savedCost: ab.cost,
              name: ab.name,
              description: ab.description,
              summary: descSummary,
              category: ab.type === 'ritual' ? 'ritual' : 'power',
            });
            const descStyle = getDescStyle(descSummary);
            const nameStyle = (ab.name || '').length > 22 ? 'font-size: 9px;' : 'font-size: 10px;';
            return `
              <div class="field" style="left: 5.1%; top: ${top}%; width: 26.5%; height: 1.55%; font-weight: bold; ${nameStyle}" title="${escapeHtml(ab.name)}">
                ${escapeHtml(ab.name)}
              </div>
              <div class="field center" style="left: 33.0%; top: ${top}%; width: 5.6%; height: 1.55%; font-size: 9.5px;">
                ${escapeHtml(displayCost)}
              </div>
              <div class="field center" style="left: 39.65%; top: ${top}%; width: 6.25%; height: 1.55%; font-size: 8.5px;">
                ${escapeHtml(formatPageRef(ab.originPage))}
              </div>
              <div class="field field-desc" style="left: 47.0%; top: ${top}%; width: 40.65%; height: 1.55%; ${descStyle}" title="${escapeHtml(ab.description || descSummary)}">
                ${escapeHtml(descSummary)}
              </div>
            `;
          })
          .join('')}

        <!-- Inventário Cabeçalho -->
        <div class="field center num-display" style="left: 41.49%; top: 47.46%; width: 6.32%; height: 2.63%; font-weight: 800; font-size: 13.5px;">
          ${char.prestige || 0}
        </div>
        <div class="field center" style="left: 55.05%; top: 47.46%; width: 31.21%; height: 2.68%; font-weight: bold; font-size: 12px;">
          ${escapeHtml(char.rank || 'Recruta')}
        </div>

        <!-- Limite de Itens -->
        <div class="field center num-display" style="left: 11.83%; top: 51.29%; width: 5.39%; height: 2.63%; font-weight: 800; font-size: 13.5px;">
          ${char.itemLimits?.cat1 ?? 2}
        </div>
        <div class="field center num-display" style="left: 18.58%; top: 51.29%; width: 5.39%; height: 2.63%; font-weight: 800; font-size: 13.5px;">
          ${char.itemLimits?.cat2 ?? 0}
        </div>
        <div class="field center num-display" style="left: 25.26%; top: 51.29%; width: 5.45%; height: 2.63%; font-weight: 800; font-size: 13.5px;">
          ${char.itemLimits?.cat3 ?? 0}
        </div>
        <div class="field center num-display" style="left: 32.01%; top: 51.29%; width: 5.39%; height: 2.63%; font-weight: 800; font-size: 13.5px;">
          ${char.itemLimits?.cat4 ?? 0}
        </div>

        <!-- Limite de Crédito -->
        <div class="field center" style="left: 46.69%; top: 51.29%; width: 23.84%; height: 2.63%; font-weight: bold; font-size: 12px;">
          ${escapeHtml(effectiveCreditLimit)}
        </div>

        <!-- Carga Atual / Carga Máx -->
        <div class="field center num-display" style="left: 76.97%; top: 51.29%; width: 4.83%; height: 2.63%; font-weight: 800; font-size: 12.5px;">
          ${curLoad}
        </div>
        <div class="field center num-display" style="left: 82.72%; top: 51.29%; width: 4.77%; height: 2.63%; font-weight: 800; font-size: 12.5px;">
          ${maxLoad}
        </div>

        <!-- Inventário: Tabela 2 Colunas (até 11 itens por coluna) -->
        ${col1Items
          .map((it, idx) => {
            const top = 57.0 + idx * 2.00;
            const qty = it.quantity !== undefined ? it.quantity : 1;
            const rawSpaces = it.spaces ?? 1;
            const unitSpaces = hasInventarioOrganizado && rawSpaces === 0.5 ? 0.25 : rawSpaces;
            const itemSpaces = formatSpacesLabel(unitSpaces * qty);
            const label = `${qty > 1 ? `${qty}x ` : ''}${it.name}`;
            return `
              <div class="field" style="left: 5.35%; top: ${top}%; width: 27.1%; height: 1.58%; font-size: 10px;">
                ${escapeHtml(label)}
              </div>
              <div class="field center" style="left: 33.85%; top: ${top}%; width: 5.05%; height: 1.58%; font-size: 10px;">
                ${escapeHtml(it.category || '0')}
              </div>
              <div class="field center" style="left: 40.05%; top: ${top}%; width: 5.1%; height: 1.58%; font-size: 10px;">
                ${itemSpaces}
              </div>
            `;
          })
          .join('')}

        ${col2Items
          .map((it, idx) => {
            const top = 57.0 + idx * 2.00;
            const qty = it.quantity !== undefined ? it.quantity : 1;
            const rawSpaces = it.spaces ?? 1;
            const unitSpaces = hasInventarioOrganizado && rawSpaces === 0.5 ? 0.25 : rawSpaces;
            const itemSpaces = formatSpacesLabel(unitSpaces * qty);
            const label = `${qty > 1 ? `${qty}x ` : ''}${it.name}`;
            return `
              <div class="field" style="left: 47.75%; top: ${top}%; width: 27.1%; height: 1.58%; font-size: 10px;">
                ${escapeHtml(label)}
              </div>
              <div class="field center" style="left: 76.3%; top: ${top}%; width: 5.05%; height: 1.58%; font-size: 10px;">
                ${escapeHtml(it.category || '0')}
              </div>
              <div class="field center" style="left: 82.5%; top: ${top}%; width: 5.05%; height: 1.58%; font-size: 10px;">
                ${itemSpaces}
              </div>
            `;
          })
          .join('')}

        <!-- Livro Base: Descrição (Aparência, Personalidade, Histórico, Objetivo alinhados exatamente com as linhas pautadas) -->
        <div class="ruled-desc" style="left: 5.1%; width: 19.6%;">
          ${escapeHtml(char.appearance || '')}
        </div>
        <div class="ruled-desc" style="left: 26.0%; width: 19.6%;">
          ${escapeHtml(char.personality || '')}
        </div>
        <div class="ruled-desc" style="left: 47.0%; width: 19.6%;">
          ${escapeHtml(char.history || '')}
        </div>
        <div class="ruled-desc" style="left: 67.95%; width: 19.6%;">
          ${escapeHtml(char.objective || '')}
        </div>
      </div>
    `;
  };

  return `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <title>Ficha de Agente - ${escapeHtml(char.name || 'Ordem Paranormal')}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 0;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    body {
      margin: 0;
      padding: 0;
      background: #111827;
      font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif;
      color: #0f172a;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 20px;
    }
    .sheet-page {
      position: relative;
      width: 210mm;
      height: 297mm;
      background-size: 100% 100%;
      background-repeat: no-repeat;
      background-position: center;
      overflow: hidden;
      box-shadow: 0 10px 25px rgba(0,0,0,0.5);
    }
    .field-desc {
      line-height: 1.15;
    }
    .field {
      position: absolute;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      display: flex;
      align-items: center;
      color: #0f172a;
    }
    .center {
      justify-content: center;
      text-align: center;
    }
    .num-display {
      font-family: 'Bahnschrift', 'Oswald', 'Roboto Condensed', 'Arial Narrow', 'Impact', 'Segoe UI', sans-serif;
      font-variant-numeric: tabular-nums;
      letter-spacing: -0.25px;
    }
    .skill-roman {
      font-family: 'Palatino Linotype', 'Book Antiqua', 'Georgia', 'Times New Roman', serif;
      font-weight: 700;
    }
    .attr-val {
      position: absolute;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: 'Bahnschrift', 'Oswald', 'Roboto Condensed', 'Arial Narrow', 'Impact', 'Segoe UI', sans-serif;
      font-variant-numeric: tabular-nums;
      font-weight: 900;
      font-size: 25px;
      color: #09090b;
      letter-spacing: -0.5px;
    }
    .stat-box {
      position: absolute;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: 'Bahnschrift', 'Oswald', 'Roboto Condensed', 'Arial Narrow', 'Impact', 'Segoe UI', sans-serif;
      font-variant-numeric: tabular-nums;
      font-weight: 800;
      font-size: 18px;
      letter-spacing: -0.3px;
    }
    .stat-box-max {
      position: absolute;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: 'Bahnschrift', 'Oswald', 'Roboto Condensed', 'Arial Narrow', 'Impact', 'Segoe UI', sans-serif;
      font-variant-numeric: tabular-nums;
      font-weight: 700;
      font-size: 14px;
      color: #1e293b;
    }
    .ruled-desc {
      position: absolute;
      top: 84.3%;
      height: 11.2%;
      overflow: hidden;
      font-size: 9.5px;
      line-height: 5.94mm;
      color: #1e293b;
      white-space: pre-wrap;
      word-break: break-word;
    }
    .ruled-notes {
      position: absolute;
      overflow: hidden;
      color: #1e293b;
      white-space: pre-wrap;
      word-break: break-word;
    }

    @media print {
      body {
        background: transparent !important;
        gap: 0 !important;
        padding: 0 !important;
      }
      .sheet-page {
        width: 100vw !important;
        height: 100vh !important;
        box-shadow: none !important;
        page-break-after: always !important;
        break-after: page !important;
      }
      .back-page {
        page-break-after: avoid !important;
        break-after: avoid !important;
      }
    }
  </style>
</head>
<body>
  ${pages === 'all' || pages === 'front' ? renderFrontPage() : ''}
  ${pages === 'all' || pages === 'back' ? renderBackPage() : ''}
</body>
</html>
  `.trim();
}

/**
 * Execute native or browser printing of the sheet
 */
export async function printCharacterSheet(options: GenerateSheetOptions): Promise<void> {
  const html = generateSheetHtml(options);

  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    try {
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      document.body.appendChild(iframe);

      const doc = iframe.contentWindow?.document;
      if (!doc) {
        throw new Error('Não foi possível inicializar iframe de impressão');
      }

      doc.open();
      doc.write(html);
      doc.close();

      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setTimeout(() => {
          document.body.removeChild(iframe);
        }, 3000);
      }, 500);
    } catch (e) {
      console.warn('Fallback to opening printable window:', e);
      openPrintableTab(options);
    }
  } else {
    // Native mobile (Expo Print)
    await Print.printAsync({ html });
  }
}

/**
 * Opens the printable sheet in a new browser tab
 */
export function openPrintableTab(options: GenerateSheetOptions): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    void printCharacterSheet(options);
    return;
  }

  const html = generateSheetHtml(options);
  const printWindow = typeof window !== 'undefined' ? window.open('', '_blank') : null;
  if (printWindow && printWindow.document) {
    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
  }
}

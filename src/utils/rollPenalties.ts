import {
  CharacterAttack,
  CharacterAttributes,
  CharacterSheet,
  CustomWeapon,
} from '../types/compendium';
import { OFFICIAL_SKILLS_LIST } from './progression';
import {
  isProtectionInventoryEntry,
  resolveProtectionInventoryEntry,
} from './protections';
import { hasWeaponCompensador } from './weapons';
import { getConditionRollPenalties } from './conditionsEffects';

export type RollPenaltyId =
  | 'heavy_armor'
  | 'overload'
  | 'missing_kit'
  | 'rajada'
  | `condition_${string}`;

export interface RollPenaltyOption {
  id: RollPenaltyId;
  label: string;
  shortTag: string;
  description: string;
  diceDelta: number;
  bonusDelta: number;
  defaultChecked: boolean;
}

export interface RollPenaltyDetectionInput {
  character: CharacterSheet;
  attributeKey: keyof CharacterAttributes;
  skillName?: string;
  currentLoad: number;
  maxLoad: number;
  ownedKits: string[];
  hasRajada?: boolean;
  hasCompensador?: boolean;
  isAttackRoll?: boolean;
  isMeleeAttack?: boolean;
}

export interface RollPenaltyResolution {
  penalties: RollPenaltyOption[];
  exemptions: string[];
}

export interface AppliedRollPenaltiesResult {
  finalDice: number;
  finalBonus: number;
  appliedPenaltyTags: string[];
  formulaPreview: string;
}

function normalizeStr(s?: string | null): string {
  return (s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function hasWeaponCompensadorMod(
  attack?: Pick<CharacterAttack, 'special' | 'name'> | null,
  customWeapon?: Pick<CustomWeapon, 'modifications' | 'specialRules'> | null
): boolean {
  return hasWeaponCompensador(attack, customWeapon);
}

export function formatOrdemRollFormula(diceCount: number, bonus: number): string {
  const isPenaltyPool = diceCount <= 0;
  const poolCount = isPenaltyPool ? 2 + Math.abs(diceCount) : diceCount;
  const signStr = bonus > 0 ? `+${bonus}` : bonus < 0 ? `${bonus}` : '';
  return isPenaltyPool
    ? `${poolCount}d20 (pior)${signStr}`
    : `${poolCount}d20 (melhor)${signStr}`;
}

export function detectApplicableRollPenalties(
  input: RollPenaltyDetectionInput
): RollPenaltyResolution {
  const penalties: RollPenaltyOption[] = [];
  const exemptions: string[] = [];
  const { character, attributeKey, skillName, currentLoad, maxLoad, ownedKits } = input;

  const skillDef = skillName
    ? OFFICIAL_SKILLS_LIST.find((s) => normalizeStr(s.name) === normalizeStr(skillName))
    : undefined;

  // 1. Proteção Pesada (-5 em Acrobacia, Crime e Furtividade; isenção de Sombria em Furtividade)
  if (skillDef?.armorPenalty) {
    const inv = character.inventory || [];
    const protInvItems = inv.filter((it) => isProtectionInventoryEntry(it));
    let hasHeavyArmorPenalty = false;
    let hasSombriaCurse = false;

    if (protInvItems.length > 0) {
      for (const it of protInvItems) {
        if (it.equipped === false || (it.quantity ?? 1) <= 0) continue;
        const resolved = resolveProtectionInventoryEntry(it);
        if ((resolved.prot.armorPenalty ?? 0) < 0) {
          hasHeavyArmorPenalty = true;
        }
        const itemHasSombria =
          resolved.curses.some((c) => normalizeStr(c) === 'sombria') ||
          (it.modifications || []).some((m) => normalizeStr(m).includes('sombria'));
        if (itemHasSombria) {
          hasSombriaCurse = true;
        }
      }
    } else {
      const protNorm = normalizeStr(character.protection);
      hasHeavyArmorPenalty = protNorm.includes('pesada');
      hasSombriaCurse = protNorm.includes('sombria');
    }

    if (hasHeavyArmorPenalty) {
      if (normalizeStr(skillDef.name) === 'furtividade' && hasSombriaCurse) {
        exemptions.push('Sombria: isenta penalidade de carga em Furtividade');
      } else {
        penalties.push({
          id: 'heavy_armor',
          label: 'Proteção Pesada',
          shortTag: 'Proteção Pesada: -5',
          description: `Penalidade de carga em ${skillDef.name} (-5 no teste)`,
          diceDelta: 0,
          bonusDelta: -5,
          defaultChecked: true,
        });
      }
    }
  }

  // 2. Sobrecarga (-2d20 em testes de FOR e AGI)
  if (currentLoad > maxLoad && (attributeKey === 'FOR' || attributeKey === 'AGI')) {
    penalties.push({
      id: 'overload',
      label: 'Sobrecarga',
      shortTag: 'Sobrecarga: -2d20',
      description: `Carga excedida (${currentLoad}/${maxLoad} esp.) — -2d20 em testes de ${attributeKey}`,
      diceDelta: -2,
      bonusDelta: 0,
      defaultChecked: true,
    });
  }

  // 3. Ausência de Kit de Perícia (-5 em Crime, Enganação, Medicina, Tecnologia; respeita posse de kit / Instrumental)
  if (skillDef?.requiresKit) {
    const normalizedOwned = new Set((ownedKits || []).map((k) => normalizeStr(k)));
    if (normalizedOwned.has(normalizeStr(skillDef.name))) {
      exemptions.push(`Kit/Instrumental: ${skillDef.name}`);
    } else {
      penalties.push({
        id: 'missing_kit',
        label: 'Sem Kit de Perícia',
        shortTag: 'Sem Kit: -5',
        description: `${skillDef.name} exige Kit de Perícia para certos usos (-5 quando aplicável)`,
        diceDelta: 0,
        bonusDelta: -5,
        defaultChecked: true,
      });
    }
  }

  // 4. Condições Ativas da Ficha (Livro Base v1.3 p. 320–321)
  const conditionPenalties = getConditionRollPenalties(character.activeConditions, {
    attributeKey,
    skillName,
    isAttackRoll: input.isAttackRoll,
    isMeleeAttack: input.isMeleeAttack,
  });
  for (const cp of conditionPenalties) {
    penalties.push({
      id: `condition_${cp.conditionId}`,
      label: cp.label,
      shortTag: cp.shortTag,
      description: cp.description,
      diceDelta: cp.diceDelta,
      bonusDelta: cp.bonusDelta,
      defaultChecked: true,
    });
  }

  return { penalties, exemptions };
}

export function applySelectedPenalties(
  baseDice: number,
  baseBonus: number,
  selectedPenalties: RollPenaltyOption[]
): AppliedRollPenaltiesResult {
  let diceDelta = 0;
  let bonusDelta = 0;
  const appliedPenaltyTags: string[] = [];

  for (const pen of selectedPenalties) {
    diceDelta += pen.diceDelta;
    bonusDelta += pen.bonusDelta;
    appliedPenaltyTags.push(pen.shortTag);
  }

  const finalDice = Math.max(-10, baseDice + diceDelta);
  const finalBonus = baseBonus + bonusDelta;
  const formulaPreview = formatOrdemRollFormula(finalDice, finalBonus);

  return {
    finalDice,
    finalBonus,
    appliedPenaltyTags,
    formulaPreview,
  };
}

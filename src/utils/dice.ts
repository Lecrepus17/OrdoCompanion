import AsyncStorage from '@react-native-async-storage/async-storage';
import { CriticalDamageMode, DiceRollResult, WeaponAttackContext } from '../types/compendium';
import { parseCritical } from './weapons';

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Rolagem oficial do sistema Ordem Paranormal RPG:
 * - Se attributeDice >= 1: rola N d20 e escolhe o MAIOR resultado.
 * - Se attributeDice <= 0: rola (2 + |attributeDice|) d20 e escolhe o MENOR resultado.
 * - Desastre (Fumble): Ocorre apenas se TODOS os dados rolados resultarem em 1 (Regra Oficial p. 16).
 * - Sucesso Crítico: Ocorre quando o dado escolhido for maior ou igual à Margem de Ameaça (padrão 20).
 */
export function rollOrdemTest(
  attributeDice: number,
  bonus: number = 0,
  label: string = 'Teste de Perícia',
  criticalThreat: number = 20,
  attackContext?: WeaponAttackContext,
  appliedPenalties?: string[]
): DiceRollResult {
  const rawAttr = Number.isFinite(attributeDice) ? Math.trunc(attributeDice) : 0;
  const clampedAttr = Math.max(-20, Math.min(20, rawAttr));
  const isPenaltyPool = clampedAttr <= 0;
  const poolCount = Math.min(50, isPenaltyPool ? 2 + Math.abs(clampedAttr) : clampedAttr);
  const diceResults: number[] = [];

  for (let i = 0; i < poolCount; i++) {
    diceResults.push(randomInt(1, 20));
  }

  const chosenDie = isPenaltyPool
    ? Math.min(...diceResults)
    : Math.max(...diceResults);

  const total = chosenDie + bonus;
  const signStr = bonus > 0 ? `+${bonus}` : bonus < 0 ? `${bonus}` : '';
  const formulaText = isPenaltyPool
    ? `${poolCount}d20 (pior)${signStr}`
    : `${poolCount}d20 (melhor)${signStr}`;

  // Regra Oficial de Ordem Paranormal RPG:
  // "Desastre: Se todos os dados rolados resultarem em 1, você comete um desastre."
  const isFumble = diceResults.length > 0 && diceResults.every((d) => d === 1);
  const effectiveThreat = Math.min(20, Math.max(1, criticalThreat || 20));
  const isCritical = chosenDie >= effectiveThreat;

  return {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    label,
    mode: 'skill',
    formulaText,
    diceResults,
    chosenDie,
    bonus,
    total,
    isCritical,
    isFumble,
    ...(appliedPenalties && appliedPenalties.length > 0 ? { appliedPenalties } : {}),
    attackContext,
    timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
  };
}

/**
 * Avalia fórmulas de dados de Ordem Paranormal:
 * Exemplos: "4d6+10", "2d8+1d6+4", "5d20+20", "1d10-2"
 */
export function rollDiceFormula(
  formulaInput: string,
  label: string = 'Rolagem de Dados',
  attackContext?: WeaponAttackContext
): DiceRollResult {
  const cleaned = formulaInput.replace(/\s+/g, '').toLowerCase();

  // Caso seja notação de teste de criatura/perícia como "5d20+20", "d20+5" ou "-1d20+5"
  const skillMatch = cleaned.match(/^(-?)(\d*)d20([+\-]\d+)?$/);
  if (skillMatch) {
    const sign = skillMatch[1] === '-' ? -1 : 1;
    const rawCount = skillMatch[2] ? parseInt(skillMatch[2], 10) : 1;
    const numD20 = sign * rawCount;
    const mod = skillMatch[3] ? parseInt(skillMatch[3], 10) : 0;
    const threat = attackContext?.critical ? parseCritical(attackContext.critical).threat : 20;
    return rollOrdemTest(numD20, mod, label, threat, attackContext);
  }

  // Suporta multiplicador simples no final da fórmula (ex: "2d6*2", "2d6x2")
  let formulaMult = 1;
  let coreCleaned = cleaned;
  const multMatch = cleaned.match(/^(.+?)([*x])(\d+)$/);
  if (multMatch && /d\d+/.test(multMatch[1])) {
    coreCleaned = multMatch[1];
    formulaMult = Math.max(1, Math.min(20, parseInt(multMatch[3], 10) || 1));
  }

  const tokenRegex = /([+\-]?)(\d*)d(\d+)|([+\-]?\d+)/g;
  let match: RegExpExecArray | null;
  const allDice: number[] = [];
  let flatBonus = 0;

  while ((match = tokenRegex.exec(coreCleaned)) !== null) {
    if (match[3]) {
      const sign = match[1] === '-' ? -1 : 1;
      const count = match[2] ? Math.min(100, Math.max(1, parseInt(match[2], 10))) : 1;
      const faces = Math.max(2, parseInt(match[3], 10));
      for (let i = 0; i < count; i++) {
        allDice.push(sign * randomInt(1, faces));
      }
    } else if (match[4]) {
      flatBonus += parseInt(match[4], 10);
    }
  }

  if (allDice.length === 0) {
    return rollOrdemTest(1, flatBonus, label, 20, attackContext);
  }

  const diceSum = allDice.reduce((acc, v) => acc + v, 0);
  const total = (diceSum + flatBonus) * formulaMult;

  return {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    label,
    mode: 'formula',
    formulaText: formulaInput.trim(),
    diceResults: allDice,
    bonus: flatBonus,
    total,
    attackContext,
    timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
  };
}

/**
 * Expande a fórmula de dano multiplicando a quantidade de dados base pelo multiplicador de crítico.
 * Regra oficial de Ordem Paranormal v1.1 (p. 56 e p. 84).
 * Ex: "1d8+2" com x2 -> "2d8+2"
 * Ex: "2d6+4" com x3 -> "6d6+4"
 * Ex: "d12" com x2 -> "2d12"
 */
export function expandFormulaForCritical(formula: string, multiplier: number): string {
  const mult = Math.max(1, multiplier || 2);
  const trimmed = formula.trim();

  // Multiplica apenas o primeiro bloco de dados base da arma em qualquer posição (ex: "4 + 1d8" -> "4 + 2d8")
  const firstDiceRegex = /(^|.*?)(\d*)d(\d+)(.*)$/i;
  const match = trimmed.match(firstDiceRegex);
  if (match) {
    const prefix = match[1] || '';
    const rawCount = match[2] ? parseInt(match[2], 10) : 1;
    const count = Math.max(1, rawCount) * mult;
    const die = match[3];
    const rest = match[4] || '';
    return `${prefix}${count}d${die}${rest}`;
  }

  return formula;
}

/**
 * Calcula o dano máximo de uma fórmula de dados sem rolar aleatório.
 * Cada dado assume sua face máxima (ex: d8 vira 8, d6 vira 6).
 */
export function calculateMaxDamageForFormula(formula: string): { diceResults: number[]; bonus: number; total: number } {
  const cleaned = formula.replace(/\s+/g, '').toLowerCase();
  const tokenRegex = /([+\-]?)(\d*)d(\d+)|([+\-]?\d+)/g;
  let match: RegExpExecArray | null;
  const allDice: number[] = [];
  let flatBonus = 0;

  while ((match = tokenRegex.exec(cleaned)) !== null) {
    if (match[3]) {
      const sign = match[1] === '-' ? -1 : 1;
      const count = match[2] ? Math.min(100, Math.max(1, parseInt(match[2], 10))) : 1;
      const faces = Math.max(2, parseInt(match[3], 10));
      for (let i = 0; i < count; i++) {
        allDice.push(sign * faces);
      }
    } else if (match[4]) {
      flatBonus += parseInt(match[4], 10);
    }
  }

  const diceSum = allDice.reduce((acc, v) => acc + v, 0);
  return {
    diceResults: allDice,
    bonus: flatBonus,
    total: diceSum + flatBonus,
  };
}

export interface WeaponDamageRollOptions {
  weaponName: string;
  damage: string; // Ex: "2d6", "1d8+2", "3d6+2 + 2d6"
  critical: string; // Ex: "19/x3", "20/x2", "x3"
  normalFormula?: string;
  criticalFormula?: string;
  isCrit?: boolean;
  isMaxDamage?: boolean;
  mode?: CriticalDamageMode; // 'multiply_dice' (padrão oficial v1.1) | 'multiply_damage'
  customLabel?: string;
  attackContext?: WeaponAttackContext;
}

/**
 * Normaliza configurações legadas de dano crítico (ex.: 'max_damage' removido como preferência)
 * para garantir um modo de cálculo válido, mantendo 'multiply_dice' como padrão.
 */
export function normalizeCriticalDamageMode(mode?: string | null): CriticalDamageMode {
  if (mode === 'multiply_damage' || mode === 'ask_user' || mode === 'multiply_dice') {
    return mode;
  }
  return 'multiply_dice';
}

function parseFlatBonusOnly(expr: string): number {
  const cleaned = expr.replace(/\s+/g, '');
  if (!cleaned) return 0;
  const matches = cleaned.match(/[+\-]?\d+/g);
  if (!matches) return 0;
  return matches.reduce((sum, token) => sum + (parseInt(token, 10) || 0), 0);
}

/**
 * Rolagem de dano de arma com suporte aos dois modos de cálculo de crítico e ao crítico máximo:
 * - Modo 'multiply_dice' (Padrão Oficial v1.1): Multiplica a quantidade de dados base rolados (ex: 1d4 x2 -> 2d4).
 * - Modo 'multiply_damage' (Alternativo): Rola os dados base da arma e multiplica o resultado deles pelo multiplicador, somando bônus fixos sem multiplicá-los (ex: 1d4+2 x2 -> (1d4 × 2) + 2).
 * - 'isMaxDamage': Dano Máximo (botão Crítico Máx ou 20 natural), sem aleatoriedade, respeitando o modo configurado.
 */
export function rollWeaponDamage(options: WeaponDamageRollOptions): DiceRollResult {
  const {
    weaponName,
    damage,
    critical,
    normalFormula,
    criticalFormula,
    isCrit = false,
    isMaxDamage = false,
    mode: rawMode = 'multiply_dice',
    customLabel,
    attackContext,
  } = options;

  const effectiveMode: 'multiply_dice' | 'multiply_damage' =
    rawMode === 'multiply_damage' ? 'multiply_damage' : 'multiply_dice';

  const parsedCrit = parseCritical(critical);
  const mult = parsedCrit.mult || 2;
  const cleanDamage = (normalFormula || attackContext?.normalFormula || damage || '1d6').trim();
  const explicitCritFormula = (criticalFormula || attackContext?.criticalFormula || '').trim();

  // Contexto de ataque salvo no resultado da rolagem para re-rolagens rápidas
  const effectiveAttackContext: WeaponAttackContext = attackContext || {
    weaponName,
    damage: (damage || cleanDamage).trim(),
    critical,
    normalFormula: normalFormula || undefined,
    criticalFormula: criticalFormula || undefined,
  };

  // Se a arma possui apenas dano estático (sem dados "d"), bônus fixos não multiplicam em crítico
  const hasDice = /d\d+/i.test(cleanDamage);
  if (!hasDice) {
    const flatVal = parseInt(cleanDamage, 10) || 0;
    const isCriticalHit = isCrit || isMaxDamage;

    return {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      label: customLabel || (isCriticalHit ? `Dano CRÍTICO de ${weaponName} (x${mult})` : `Dano de ${weaponName}`),
      mode: 'formula',
      formulaText: isCriticalHit ? `${cleanDamage} (Crítico x${mult}) = ${flatVal}` : `${cleanDamage}`,
      diceResults: [],
      bonus: flatVal,
      total: flatVal,
      isCritical: isCriticalHit,
      isMaxDamage,
      attackContext: effectiveAttackContext,
      timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    };
  }

  // Separa os termos de dados multiplicáveis (quando explicitCritFormula existe, ex.: Lancinante) do restante fixo/não-multiplicável
  const parseDiceTerms = (expr: string): Array<{ faces: number; count: number }> => {
    const terms: Array<{ faces: number; count: number }> = [];
    const rx = /([+\-]?)(\d*)d(\d+)/gi;
    let m: RegExpExecArray | null;
    while ((m = rx.exec(expr)) !== null) {
      if (m[1] === '-') continue;
      terms.push({
        count: m[2] ? Math.max(1, parseInt(m[2], 10)) : 1,
        faces: Math.max(2, parseInt(m[3], 10)),
      });
    }
    return terms;
  };
  const deriveMultiplicativeSplit = (): { multExpr: string; nonMultExpr: string } => {
    const normTerms = parseDiceTerms(cleanDamage);
    const critTerms = explicitCritFormula ? parseDiceTerms(explicitCritFormula) : [];
    if (explicitCritFormula && mult > 1 && critTerms.length > 0 && normTerms.length > 0) {
      const multParts: string[] = [];
      const nonMultParts: string[] = [];
      const normByFace = new Map<number, number>();
      const critByFace = new Map<number, number>();
      normTerms.forEach((t) => normByFace.set(t.faces, (normByFace.get(t.faces) || 0) + t.count));
      critTerms.forEach((t) => critByFace.set(t.faces, (critByFace.get(t.faces) || 0) + t.count));
      let usedExtraMult = false;
      for (const [faces, nCount] of normByFace.entries()) {
        const cCount = critByFace.get(faces) ?? nCount;
        // Resolve m * mult + k = cCount e m + k = nCount => m = (cCount - nCount) / (mult - 1)
        const mRaw = (cCount - nCount) / (mult - 1);
        const mCount = Number.isInteger(mRaw) && mRaw >= 0 ? Math.min(nCount, mRaw) : 0;
        const kCount = nCount - mCount;
        if (mCount > 0) {
          multParts.push(`${mCount}d${faces}`);
          if (mCount > 1 || normByFace.size > 1) usedExtraMult = true;
        }
        if (kCount > 0) nonMultParts.push(`${kCount}d${faces}`);
      }
      if (usedExtraMult && multParts.length > 0) {
        const flatBonusOnly = parseFlatBonusOnly(cleanDamage);
        if (flatBonusOnly > 0) nonMultParts.push(`${flatBonusOnly}`);
        else if (flatBonusOnly < 0) nonMultParts.push(`${flatBonusOnly}`);
        const nonMultStr = nonMultParts
          .map((p, idx) => (idx === 0 ? p : p.startsWith('-') ? p : `+${p}`))
          .join('');
        return { multExpr: multParts.join('+'), nonMultExpr: nonMultStr };
      }
    }
    const firstDiceMatch = cleanDamage.match(/^(\d*)d(\d+)(.*)$/i);
    const baseDiceExpr = firstDiceMatch
      ? `${firstDiceMatch[1] ? parseInt(firstDiceMatch[1], 10) : 1}d${firstDiceMatch[2]}`
      : cleanDamage;
    const restExpr = firstDiceMatch ? (firstDiceMatch[3] || '').trim() : '';
    return { multExpr: baseDiceExpr, nonMultExpr: restExpr };
  };

  const firstDiceMatch = cleanDamage.match(/^(\d*)d(\d+)(.*)$/i);
  const { multExpr: baseDiceExpr, nonMultExpr: restExpr } = deriveMultiplicativeSplit();
  const restHasDice = /d\d+/i.test(restExpr);

  // 1. CRÍTICO MÁXIMO (botão Crítico Máx, disponível em qualquer situação)
  if (isMaxDamage) {
    if (effectiveMode === 'multiply_damage' && firstDiceMatch) {
      const baseMax = calculateMaxDamageForFormula(baseDiceExpr);
      const baseMaxSum = baseMax.diceResults.reduce((acc, v) => acc + v, 0);
      const restCalc = restHasDice
        ? calculateMaxDamageForFormula(restExpr)
        : { diceResults: [], bonus: parseFlatBonusOnly(restExpr), total: parseFlatBonusOnly(restExpr) };
      const critTotal = baseMaxSum * mult + restCalc.total;
      const restLabel = restExpr ? ` ${restExpr.startsWith('+') || restExpr.startsWith('-') ? restExpr : `+ ${restExpr}`}` : '';

      return {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        label: customLabel || `CRÍTICO MÁXIMO de ${weaponName} (x${mult})`,
        mode: 'formula',
        formulaText: `(${baseDiceExpr} × ${mult})${restLabel} [Máximo] = (${baseMaxSum} × ${mult})${restCalc.total !== 0 ? (restCalc.total > 0 ? ` + ${restCalc.total}` : ` - ${Math.abs(restCalc.total)}`) : ''}`,
        diceResults: [...baseMax.diceResults, ...restCalc.diceResults],
        bonus: restCalc.bonus,
        total: critTotal,
        isCritical: true,
        isMaxDamage: true,
        attackContext: effectiveAttackContext,
        timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      };
    } else {
      const expanded = explicitCritFormula || expandFormulaForCritical(cleanDamage, mult);
      const maxCalc = calculateMaxDamageForFormula(expanded);
      return {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        label: customLabel || `CRÍTICO MÁXIMO de ${weaponName} (x${mult})`,
        mode: 'formula',
        formulaText: `${expanded} (Máximo)`,
        diceResults: maxCalc.diceResults,
        bonus: maxCalc.bonus,
        total: maxCalc.total,
        isCritical: true,
        isMaxDamage: true,
        attackContext: effectiveAttackContext,
        timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      };
    }
  }

  // 2. CRÍTICO NORMAL
  if (isCrit) {
    if (effectiveMode === 'multiply_dice') {
      const expanded = explicitCritFormula || expandFormulaForCritical(cleanDamage, mult);
      const rollRes = rollDiceFormula(
        expanded,
        customLabel || `Dano CRÍTICO de ${weaponName} (x${mult})`,
        effectiveAttackContext
      );
      return {
        ...rollRes,
        isCritical: true,
        attackContext: effectiveAttackContext,
      };
    } else {
      // mode === 'multiply_damage': rola os dados base da arma, multiplica o resultado deles por mult e soma o restante sem multiplicar
      const baseRoll = rollDiceFormula(
        baseDiceExpr,
        customLabel || `Dano CRÍTICO de ${weaponName} (x${mult})`,
        effectiveAttackContext
      );
      const baseDiceSum = baseRoll.diceResults.reduce((acc, v) => acc + v, 0);
      const restRoll = restHasDice
        ? rollDiceFormula(restExpr)
        : { diceResults: [], bonus: parseFlatBonusOnly(restExpr), total: parseFlatBonusOnly(restExpr) };
      const critTotal = baseDiceSum * mult + restRoll.total;
      const restLabel = restExpr ? ` ${restExpr.startsWith('+') || restExpr.startsWith('-') ? restExpr : `+ ${restExpr}`}` : '';

      return {
        ...baseRoll,
        label: customLabel || `Dano CRÍTICO de ${weaponName} (x${mult})`,
        formulaText: `(${baseDiceExpr} × ${mult})${restLabel} = (${baseDiceSum} × ${mult})${restRoll.total !== 0 ? (restRoll.total > 0 ? ` + ${restRoll.total}` : ` - ${Math.abs(restRoll.total)}`) : ''}`,
        diceResults: [...baseRoll.diceResults, ...restRoll.diceResults],
        bonus: restRoll.bonus,
        total: critTotal,
        isCritical: true,
        attackContext: effectiveAttackContext,
      };
    }
  }

  // 3. DANO NORMAL
  const normalRoll = rollDiceFormula(
    cleanDamage,
    customLabel || `Dano de ${weaponName}`,
    effectiveAttackContext
  );
  return {
    ...normalRoll,
    attackContext: effectiveAttackContext,
  };
}

export const CUSTOM_DICE_STORAGE_KEY = '@ordo_custom_dice_formulas';

export const DEFAULT_QUICK_FORMULAS = [
  '1d4',
  '1d6',
  '1d8',
  '1d10',
  '1d12',
  '2d6',
  '4d6',
  '6d6',
  '2d8+4',
  '3d10+5',
];

/**
 * Validador canônico de fórmulas de dados para criação de botões rápidos customizados.
 */
export function isValidDiceFormula(formula: string): boolean {
  if (!formula || typeof formula !== 'string') return false;
  const clean = formula.trim().toLowerCase();
  if (clean.length === 0 || clean.length > 50) return false;

  if (/[^0-9d+\-\s]/.test(clean)) return false;
  if (!/\b(\d*d\d+)\b/.test(clean)) return false;

  const tokens = clean.split(/(?=[+\-])/).map((t) => t.trim().replace(/^[+\-]/, '').trim());
  for (const t of tokens) {
    if (!t) return false;
    const isDice = /^(\d+)?d(\d+)$/.test(t);
    const isFixed = /^[+\-]?\d+$/.test(t);
    if (!isDice && !isFixed) return false;

    if (isDice) {
      const match = t.match(/^(\d+)?d(\d+)$/);
      if (match) {
        const count = match[1] ? parseInt(match[1], 10) : 1;
        const faces = parseInt(match[2], 10);
        if (count < 1 || count > 100 || faces < 2 || faces > 1000) return false;
      }
    }
  }

  return true;
}

/**
 * Carrega a lista efetiva de fórmulas rápidas (padrão + customizadas salvas).
 */
export async function loadQuickFormulas(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(CUSTOM_DICE_STORAGE_KEY);
    if (!raw) return [...DEFAULT_QUICK_FORMULAS];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [...DEFAULT_QUICK_FORMULAS];
    }
    return Array.from(new Set([...DEFAULT_QUICK_FORMULAS, ...parsed]));
  } catch {
    return [...DEFAULT_QUICK_FORMULAS];
  }
}

/**
 * Adiciona uma nova fórmula customizada e persiste no AsyncStorage.
 */
export async function addCustomFormula(formula: string): Promise<{ success: boolean; formulas: string[]; error?: string }> {
  const clean = (formula || '').trim();
  if (!isValidDiceFormula(clean)) {
    return {
      success: false,
      formulas: await loadQuickFormulas(),
      error: 'Fórmula de dados inválida. Use notações como "2d8+4", "3d6+1d4" ou "5d10".',
    };
  }

  const current = await loadQuickFormulas();
  if (current.includes(clean)) {
    return {
      success: true,
      formulas: current,
    };
  }

  const updated = [...current, clean];
  const customOnly = updated.filter((f) => !DEFAULT_QUICK_FORMULAS.includes(f));
  await AsyncStorage.setItem(CUSTOM_DICE_STORAGE_KEY, JSON.stringify(customOnly));

  return {
    success: true,
    formulas: updated,
  };
}

/**
 * Remove uma fórmula customizada e atualiza o AsyncStorage.
 */
export async function removeCustomFormula(formula: string): Promise<string[]> {
  const current = await loadQuickFormulas();
  const updated = current.filter((f) => f !== formula);
  const customOnly = updated.filter((f) => !DEFAULT_QUICK_FORMULAS.includes(f));
  await AsyncStorage.setItem(CUSTOM_DICE_STORAGE_KEY, JSON.stringify(customOnly));
  return updated;
}

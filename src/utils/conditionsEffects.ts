import { CharacterAttributes } from '../types/compendium';

export type TacticalConditionCategory =
  | 'medo'
  | 'fadiga'
  | 'mental'
  | 'paralisia'
  | 'sentidos'
  | 'fisica';

export interface TacticalConditionDef {
  id: string;
  name: string;
  category: TacticalConditionCategory;
  shortEffect: string;
  description: string;
  implies?: string[];
  escalatesTo?: string;
  defenseDelta?: number;
  defenseNote?: string;
  displacementMode?: 'zero' | '1.5m' | 'half';
  peCostDelta?: number;
  rdBonus?: number;
  isTransientSceneCondition?: boolean;
}

export interface ConditionsEffectsSummary {
  directIds: string[];
  effectiveIds: string[];
  displayNames: string[];
  defenseDelta: number;
  defenseNotes: string[];
  displacementMode: 'normal' | 'half' | '1.5m' | 'zero';
  displacementSourceLabel?: string;
  peCostDelta: number;
  rdBonus: number;
  autoFailReflexos: boolean;
  summaryTags: string[];
}

export interface ConditionRollPenalty {
  conditionId: string;
  label: string;
  shortTag: string;
  description: string;
  diceDelta: number;
  bonusDelta: number;
}

export interface MassiveDamageResult {
  triggered: boolean;
  damageTaken: number;
  pvMax: number;
  threshold: number;
  dt: number;
  description: string;
}

function normalizeStr(s?: string | null): string {
  return (s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Catálogo canônico de Condições (Livro Base v1.3 p. 320–321 + Arquivos Secretos #03 p. 124).
 */
export const TACTICAL_CONDITIONS: TacticalConditionDef[] = [
  {
    id: 'abalado',
    name: 'Abalado',
    category: 'medo',
    shortEffect: '-1d20 em testes',
    description: 'Sofre -1d20 em testes. Se ficar abalado novamente, em vez disso fica apavorado. Condição de medo.',
    escalatesTo: 'apavorado',
    isTransientSceneCondition: true,
  },
  {
    id: 'apavorado',
    name: 'Apavorado',
    category: 'medo',
    shortEffect: '-2d20 em perícias; fugir',
    description:
      'Sofre -2d20 em testes de perícia e deve fugir da fonte do medo da maneira mais eficiente possível (sem se aproximar voluntariamente). Condição de medo.',
    isTransientSceneCondition: true,
  },
  {
    id: 'agarrado',
    name: 'Agarrado',
    category: 'paralisia',
    shortEffect: 'Desprevenido, Imóvel, -1d20 ataque',
    description:
      'Fica desprevenido e imóvel, sofre -1d20 em testes de ataque e só pode atacar com armas leves. Ataques à distância contra envolvidos têm 50% de chance de errar o alvo.',
    implies: ['desprevenido', 'imovel'],
    isTransientSceneCondition: true,
  },
  {
    id: 'alquebrado',
    name: 'Alquebrado',
    category: 'mental',
    shortEffect: '+1 PE/PD em habilidades e rituais',
    description: 'O custo em pontos de esforço (ou determinação) das habilidades e dos rituais aumenta em +1.',
    peCostDelta: 1,
    isTransientSceneCondition: true,
  },
  {
    id: 'asfixiado',
    name: 'Asfixiado',
    category: 'fisica',
    shortEffect: 'Prende fôlego VIG rod.; Fortitude',
    description:
      'Não pode respirar. Prende a respiração por rodadas iguais a VIG; depois faz Fortitude por rodada (DT 5 + 5/teste) ou cai inconsciente e perde 1d6 PV/rodada.',
    isTransientSceneCondition: true,
  },
  {
    id: 'atordoado',
    name: 'Atordoado',
    category: 'mental',
    shortEffect: 'Desprevenido; sem ações',
    description: 'Fica desprevenido e não pode fazer ações. Condição mental.',
    implies: ['desprevenido'],
    isTransientSceneCondition: true,
  },
  {
    id: 'caido',
    name: 'Caído',
    category: 'fisica',
    shortEffect: 'Desl. 1,5m; -2d20 corpo a corpo; Def -5/+5',
    description:
      'Sofre -2d20 em ataques corpo a corpo e deslocamento reduzido a 1,5m. Sofre -5 na Defesa contra ataques corpo a corpo, mas recebe +5 na Defesa contra ataques à distância.',
    displacementMode: '1.5m',
    defenseNote: 'Caído (-5 corpo a corpo / +5 distância)',
    isTransientSceneCondition: true,
  },
  {
    id: 'cego',
    name: 'Cego',
    category: 'sentidos',
    shortEffect: 'Desprevenido, Lento, -2d20 AGI/FOR',
    description:
      'Fica desprevenido e lento, não faz testes de Percepção para observar, sofre -2d20 em perícias de AGI/FOR e todos os alvos recebem camuflagem total.',
    implies: ['desprevenido', 'lento'],
    isTransientSceneCondition: true,
  },
  {
    id: 'confuso',
    name: 'Confuso',
    category: 'mental',
    shortEffect: 'Comportamento aleatório (1d6)',
    description:
      'Comporta-se de modo aleatório (1d6 no início do turno: 1 move 1d8; 2-3 balbucia sem ações; 4-5 ataca o ser mais próximo; 6 encerra a condição).',
    isTransientSceneCondition: true,
  },
  {
    id: 'debilitado',
    name: 'Debilitado',
    category: 'fisica',
    shortEffect: '-2d20 em AGI, FOR e VIG',
    description:
      'Sofre -2d20 em testes de Agilidade, Força e Vigor. Se ficar debilitado novamente, em vez disso fica inconsciente.',
    escalatesTo: 'inconsciente',
    isTransientSceneCondition: true,
  },
  {
    id: 'desprevenido',
    name: 'Desprevenido',
    category: 'fisica',
    shortEffect: '-5 Defesa e -1d20 Reflexos',
    description:
      'Despreparado para reagir. Sofre -5 na Defesa e -1d20 em testes de Reflexos (aplicado contra inimigos que não possa perceber).',
    defenseDelta: -5,
    isTransientSceneCondition: true,
  },
  {
    id: 'doente',
    name: 'Doente',
    category: 'fisica',
    shortEffect: 'Sob efeito de doença',
    description: 'Sob efeito de uma doença específica até ser curada.',
    isTransientSceneCondition: false,
  },
  {
    id: 'em_chamas',
    name: 'Em Chamas',
    category: 'fisica',
    shortEffect: '1d6 dano de fogo no início do turno',
    description:
      'Sofre 1d6 pontos de dano de fogo no início de seus turnos. Pode gastar uma ação padrão para apagar com as mãos (ou imersão em água).',
    isTransientSceneCondition: true,
  },
  {
    id: 'enjoado',
    name: 'Enjoado',
    category: 'fisica',
    shortEffect: 'Só 1 ação (padrão OU movimento)',
    description: 'Só pode realizar uma ação padrão ou de movimento (não ambas) por rodada.',
    isTransientSceneCondition: true,
  },
  {
    id: 'enredado',
    name: 'Enredado',
    category: 'paralisia',
    shortEffect: 'Lento, Vulnerável, -1d20 ataque',
    description: 'Fica lento, vulnerável e sofre -1d20 em testes de ataque. Condição de paralisia.',
    implies: ['lento', 'vulneravel'],
    isTransientSceneCondition: true,
  },
  {
    id: 'envenenado',
    name: 'Envenenado',
    category: 'fisica',
    shortEffect: 'Efeito/dano recorrente do veneno',
    description:
      'Varia conforme o veneno (outra condição ou dano recorrente no início do turno; dano recorrente de venenos se acumula).',
    isTransientSceneCondition: false,
  },
  {
    id: 'esmorecido',
    name: 'Esmorecido',
    category: 'mental',
    shortEffect: '-2d20 em INT e PRE',
    description: 'Sofre -2d20 em testes de Intelecto e Presença. Condição mental.',
    isTransientSceneCondition: true,
  },
  {
    id: 'exausto',
    name: 'Exausto',
    category: 'fadiga',
    shortEffect: 'Debilitado, Lento e Vulnerável',
    description:
      'Fica debilitado, lento e vulnerável. Se ficar exausto novamente, em vez disso fica inconsciente. Condição de fadiga.',
    implies: ['debilitado', 'lento', 'vulneravel'],
    escalatesTo: 'inconsciente',
    isTransientSceneCondition: true,
  },
  {
    id: 'fascinado',
    name: 'Fascinado',
    category: 'mental',
    shortEffect: '-2d20 Percepção; só observa',
    description:
      'Sofre -2d20 em Percepção e não pode fazer ações exceto observar o foco. Qualquer ação hostil anula; balançar gasta ação padrão.',
    isTransientSceneCondition: true,
  },
  {
    id: 'fatigado',
    name: 'Fatigado',
    category: 'fadiga',
    shortEffect: 'Fraco e Vulnerável',
    description:
      'Fica fraco e vulnerável. Se ficar fatigado novamente, em vez disso fica exausto. Condição de fadiga.',
    implies: ['fraco', 'vulneravel'],
    escalatesTo: 'exausto',
    isTransientSceneCondition: true,
  },
  {
    id: 'fraco',
    name: 'Fraco',
    category: 'fisica',
    shortEffect: '-1d20 em AGI, FOR e VIG',
    description:
      'Sofre -1d20 em testes de Agilidade, Força e Vigor. Se ficar fraco novamente, em vez disso fica debilitado.',
    escalatesTo: 'debilitado',
    isTransientSceneCondition: true,
  },
  {
    id: 'frustrado',
    name: 'Frustrado',
    category: 'mental',
    shortEffect: '-1d20 em INT e PRE',
    description:
      'Sofre -1d20 em testes de Intelecto e Presença. Se ficar frustrado novamente, em vez disso fica esmorecido. Condição mental.',
    escalatesTo: 'esmorecido',
    isTransientSceneCondition: true,
  },
  {
    id: 'imovel',
    name: 'Imóvel',
    category: 'paralisia',
    shortEffect: 'Deslocamento 0m',
    description: 'Todas as formas de deslocamento são reduzidas a 0m. Condição de paralisia.',
    displacementMode: 'zero',
    isTransientSceneCondition: true,
  },
  {
    id: 'inconsciente',
    name: 'Inconsciente',
    category: 'fisica',
    shortEffect: 'Indefeso; 0 ações/reações',
    description:
      'Fica indefeso e não pode fazer ações, incluindo reações. Balançar um ser para acordá-lo gasta uma ação padrão.',
    implies: ['indefeso'],
    displacementMode: 'zero',
    isTransientSceneCondition: true,
  },
  {
    id: 'indefeso',
    name: 'Indefeso',
    category: 'fisica',
    shortEffect: '-10 Defesa; falha em Reflexos',
    description:
      'Considerado desprevenido, mas sofre -10 na Defesa (não acumula com desprevenido), falha automaticamente em Reflexos e pode sofrer golpes de misericórdia.',
    defenseDelta: -10,
    isTransientSceneCondition: true,
  },
  {
    id: 'lento',
    name: 'Lento',
    category: 'paralisia',
    shortEffect: 'Deslocamento ½; não corre/investe',
    description:
      'Todas as formas de deslocamento são reduzidas à metade (arredondado para baixo para múltiplos de 1,5m) e não pode correr ou fazer investidas.',
    displacementMode: 'half',
    isTransientSceneCondition: true,
  },
  {
    id: 'ofuscado',
    name: 'Ofuscado',
    category: 'sentidos',
    shortEffect: '-1d20 em ataque e Percepção',
    description: 'Sofre -1d20 em testes de ataque e de Percepção. Condição de sentidos.',
    isTransientSceneCondition: true,
  },
  {
    id: 'paralisado',
    name: 'Paralisado',
    category: 'paralisia',
    shortEffect: 'Imóvel, Indefeso; só ações mentais',
    description: 'Fica imóvel e indefeso e só pode realizar ações puramente mentais. Condição de paralisia.',
    implies: ['imovel', 'indefeso'],
    isTransientSceneCondition: true,
  },
  {
    id: 'pasmo',
    name: 'Pasmo',
    category: 'mental',
    shortEffect: 'Sem ações',
    description: 'Não pode fazer ações. Condição mental.',
    isTransientSceneCondition: true,
  },
  {
    id: 'petrificado',
    name: 'Petrificado',
    category: 'fisica',
    shortEffect: 'Inconsciente e RD 10',
    description: 'Fica inconsciente e recebe resistência a dano 10.',
    implies: ['inconsciente'],
    rdBonus: 10,
    isTransientSceneCondition: true,
  },
  {
    id: 'sangrando',
    name: 'Sangrando',
    category: 'fisica',
    shortEffect: 'Início do turno VIG DT 20 ou 1d6 PV',
    description:
      'No início de seus turnos, faz teste de Vigor (DT 20): se passar estabiliza e remove; se falhar perde 1d6 PV. Medicina (DT 20, ação completa) também estabiliza.',
    isTransientSceneCondition: true,
  },
  {
    id: 'surdo',
    name: 'Surdo',
    category: 'sentidos',
    shortEffect: '-2d20 Iniciativa; ruim p/ rituais',
    description:
      'Não faz testes de Percepção para ouvir, sofre -2d20 em Iniciativa e fica em condição ruim para lançar rituais.',
    isTransientSceneCondition: true,
  },
  {
    id: 'surpreendido',
    name: 'Surpreendido',
    category: 'fisica',
    shortEffect: 'Desprevenido e sem ações',
    description: 'Não ciente de seus inimigos. Fica desprevenido e não pode fazer ações.',
    implies: ['desprevenido'],
    isTransientSceneCondition: true,
  },
  {
    id: 'vulneravel',
    name: 'Vulnerável',
    category: 'fisica',
    shortEffect: '-2 na Defesa',
    description: 'Sofre -2 na Defesa.',
    defenseDelta: -2,
    isTransientSceneCondition: true,
  },
  {
    id: 'tremulo',
    name: 'Trêmulo',
    category: 'medo',
    shortEffect: '-1d20 em FOR e VIG (AS#03)',
    description: 'Tomado por tremeliques. Sofre -1d20 em testes baseados em Força e Vigor por 3 rodadas (AS#03 p. 124).',
    isTransientSceneCondition: true,
  },
];

const CONDITION_BY_ID = new Map<string, TacticalConditionDef>(
  TACTICAL_CONDITIONS.map((c) => [c.id, c])
);

const CONDITION_BY_NORM_NAME = new Map<string, TacticalConditionDef>(
  TACTICAL_CONDITIONS.map((c) => [normalizeStr(c.name), c])
);

export function getConditionDef(idOrName: string): TacticalConditionDef | undefined {
  const clean = normalizeStr(idOrName);
  return CONDITION_BY_ID.get(clean) || CONDITION_BY_NORM_NAME.get(clean);
}

/**
 * Expande condições diretas resolvendo `implies` recursivamente, preservando ordem determinística e sem ciclos.
 */
export function expandActiveConditions(conditionIds?: string[]): string[] {
  if (!conditionIds || conditionIds.length === 0) return [];
  const seen = new Set<string>();
  const ordered: string[] = [];

  const visit = (rawId: string) => {
    const def = getConditionDef(rawId);
    const id = def ? def.id : normalizeStr(rawId);
    if (!id || seen.has(id)) return;
    seen.add(id);
    ordered.push(id);
    if (def?.implies) {
      for (const imp of def.implies) {
        visit(imp);
      }
    }
  };

  for (const raw of conditionIds) {
    visit(raw);
  }
  return ordered;
}

/**
 * Calcula deslocamento após aplicar condição de movimento (LB p. 320–321).
 */
export function applyConditionDisplacement(
  baseMeters: number,
  mode: 'normal' | 'half' | '1.5m' | 'zero'
): number {
  const safeBase = Math.max(0, baseMeters);
  if (mode === 'zero') return 0;
  if (mode === '1.5m') return safeBase > 0 ? Math.min(safeBase, 1.5) : 0;
  if (mode === 'half') {
    // Metade arredondada para baixo para o primeiro incremento de 1,5m
    return Math.floor(safeBase / 2 / 1.5) * 1.5;
  }
  return safeBase;
}

/**
 * Consolida os efeitos mecânicos passivos das condições ativas (Defesa, Deslocamento, Custo PE/PD, RD).
 * Respeita não-acumulação canônica (ex.: Indefeso -10 substitui Desprevenido -5; Vulnerável -2 no máx. 1x).
 */
export function summarizeActiveConditions(conditionIds?: string[]): ConditionsEffectsSummary {
  const directIds = (conditionIds || [])
    .map((id) => getConditionDef(id)?.id || normalizeStr(id))
    .filter((id, idx, arr) => Boolean(id) && arr.indexOf(id) === idx);

  if (directIds.length === 0) {
    return {
      directIds: [],
      effectiveIds: [],
      displayNames: [],
      defenseDelta: 0,
      defenseNotes: [],
      displacementMode: 'normal',
      peCostDelta: 0,
      rdBonus: 0,
      autoFailReflexos: false,
      summaryTags: [],
    };
  }

  const effectiveIds = expandActiveConditions(directIds);
  const effSet = new Set(effectiveIds);

  const displayNames = directIds.map((id) => getConditionDef(id)?.name || id);

  // Defesa: Indefeso (-10) sobrepõe Desprevenido (-5); Vulnerável (-2) não acumula consigo mesmo.
  let defenseDelta = 0;
  if (effSet.has('indefeso')) {
    defenseDelta -= 10;
  } else if (effSet.has('desprevenido')) {
    defenseDelta -= 5;
  }
  if (effSet.has('vulneravel')) {
    defenseDelta -= 2;
  }

  const defenseNotes: string[] = [];
  if (effSet.has('caido')) {
    defenseNotes.push('Caído (-5 corpo a corpo / +5 distância)');
  }

  // Precedência de deslocamento: zero > 1.5m > half > normal
  let displacementMode: 'normal' | 'half' | '1.5m' | 'zero' = 'normal';
  let displacementSourceLabel: string | undefined;
  if (effSet.has('imovel') || effSet.has('inconsciente') || effSet.has('paralisado') || effSet.has('petrificado')) {
    displacementMode = 'zero';
    const src = directIds.find((id) => {
      const exp = expandActiveConditions([id]);
      return exp.includes('imovel') || exp.includes('inconsciente');
    });
    displacementSourceLabel = `${getConditionDef(src || 'imovel')?.name || 'Imóvel'} (0m)`;
  } else if (effSet.has('caido')) {
    displacementMode = '1.5m';
    displacementSourceLabel = 'Caído (1,5m)';
  } else if (effSet.has('lento') || effSet.has('cego') || effSet.has('enredado') || effSet.has('exausto')) {
    displacementMode = 'half';
    const src = directIds.find((id) => expandActiveConditions([id]).includes('lento'));
    displacementSourceLabel = `${getConditionDef(src || 'lento')?.name || 'Lento'} (½)`;
  }

  const peCostDelta = effSet.has('alquebrado') ? 1 : 0;
  const rdBonus = effSet.has('petrificado') ? 10 : 0;
  const autoFailReflexos = effSet.has('indefeso');

  const summaryTags: string[] = [];
  if (defenseDelta !== 0) summaryTags.push(`Defesa ${defenseDelta}`);
  if (defenseNotes.length > 0) summaryTags.push('Defesa Caído (-5/+5)');
  if (displacementMode !== 'normal' && displacementSourceLabel) {
    summaryTags.push(`Deslocamento: ${displacementSourceLabel}`);
  }
  if (peCostDelta > 0) summaryTags.push(`+${peCostDelta} PE/PD por uso`);
  if (rdBonus > 0) summaryTags.push(`RD +${rdBonus}`);
  if (autoFailReflexos) summaryTags.push('Falha auto em Reflexos');

  return {
    directIds,
    effectiveIds,
    displayNames,
    defenseDelta,
    defenseNotes,
    displacementMode,
    displacementSourceLabel,
    peCostDelta,
    rdBonus,
    autoFailReflexos,
    summaryTags,
  };
}

/**
 * Retorna penalidades de rolagem aplicáveis das condições ativas (não acumula na mesma família).
 */
export function getConditionRollPenalties(
  conditionIds: string[] | undefined,
  ctx: {
    attributeKey: keyof CharacterAttributes;
    skillName?: string;
    isAttackRoll?: boolean;
    isMeleeAttack?: boolean;
  }
): ConditionRollPenalty[] {
  const effectiveIds = expandActiveConditions(conditionIds);
  if (effectiveIds.length === 0) return [];
  const effSet = new Set(effectiveIds);
  const normSkill = normalizeStr(ctx.skillName);
  const isSkillOrAttack = Boolean(ctx.skillName || ctx.isAttackRoll);
  const penalties: ConditionRollPenalty[] = [];

  // Família Medo: Apavorado (-2d20 perícias) sobrepõe Abalado (-1d20 testes)
  if (effSet.has('apavorado')) {
    if (isSkillOrAttack) {
      penalties.push({
        conditionId: 'apavorado',
        label: 'Condição: Apavorado',
        shortTag: 'Apavorado: -2d20',
        description: 'Condição de medo — sofre -2d20 em testes de perícia (sobrepõe Abalado)',
        diceDelta: -2,
        bonusDelta: 0,
      });
    }
  } else if (effSet.has('abalado')) {
    penalties.push({
      conditionId: 'abalado',
      label: 'Condição: Abalado',
      shortTag: 'Abalado: -1d20',
      description: 'Condição de medo — sofre -1d20 em testes',
      diceDelta: -1,
      bonusDelta: 0,
    });
  }

  // Família Física (AGI/FOR/VIG): Debilitado (-2d20) sobrepõe Fraco (-1d20)
  if (ctx.attributeKey === 'AGI' || ctx.attributeKey === 'FOR' || ctx.attributeKey === 'VIG') {
    if (effSet.has('debilitado')) {
      penalties.push({
        conditionId: 'debilitado',
        label: 'Condição: Debilitado',
        shortTag: 'Debilitado: -2d20',
        description: `Sofre -2d20 em testes de ${ctx.attributeKey} (sobrepõe Fraco)`,
        diceDelta: -2,
        bonusDelta: 0,
      });
    } else if (effSet.has('fraco')) {
      penalties.push({
        conditionId: 'fraco',
        label: 'Condição: Fraco',
        shortTag: 'Fraco: -1d20',
        description: `Sofre -1d20 em testes de ${ctx.attributeKey}`,
        diceDelta: -1,
        bonusDelta: 0,
      });
    }
  }

  // Família Mental (INT/PRE): Esmorecido (-2d20) sobrepõe Frustrado (-1d20)
  if (ctx.attributeKey === 'INT' || ctx.attributeKey === 'PRE') {
    if (effSet.has('esmorecido')) {
      penalties.push({
        conditionId: 'esmorecido',
        label: 'Condição: Esmorecido',
        shortTag: 'Esmorecido: -2d20',
        description: `Sofre -2d20 em testes de ${ctx.attributeKey} (sobrepõe Frustrado)`,
        diceDelta: -2,
        bonusDelta: 0,
      });
    } else if (effSet.has('frustrado')) {
      penalties.push({
        conditionId: 'frustrado',
        label: 'Condição: Frustrado',
        shortTag: 'Frustrado: -1d20',
        description: `Sofre -1d20 em testes de ${ctx.attributeKey}`,
        diceDelta: -1,
        bonusDelta: 0,
      });
    }
  }

  // Cego: -2d20 em testes de perícias baseadas em Agilidade ou Força
  if (
    effSet.has('cego') &&
    Boolean(ctx.skillName) &&
    (ctx.attributeKey === 'AGI' || ctx.attributeKey === 'FOR')
  ) {
    penalties.push({
      conditionId: 'cego',
      label: 'Condição: Cego',
      shortTag: 'Cego: -2d20',
      description: `Cego sofre -2d20 em testes de perícias de ${ctx.attributeKey}`,
      diceDelta: -2,
      bonusDelta: 0,
    });
  }

  // Desprevenido (quando não Indefeso, pois Indefeso falha automaticamente em Reflexos): -1d20 em Reflexos
  if (effSet.has('desprevenido') && !effSet.has('indefeso') && normSkill === 'reflexos') {
    penalties.push({
      conditionId: 'desprevenido',
      label: 'Condição: Desprevenido',
      shortTag: 'Desprevenido: -1d20',
      description: 'Desprevenido sofre -1d20 em testes de Reflexos',
      diceDelta: -1,
      bonusDelta: 0,
    });
  }

  // Ofuscado: -1d20 em testes de ataque e Percepção
  if (effSet.has('ofuscado') && (ctx.isAttackRoll || normSkill === 'percepcao')) {
    penalties.push({
      conditionId: 'ofuscado',
      label: 'Condição: Ofuscado',
      shortTag: 'Ofuscado: -1d20',
      description: 'Ofuscado sofre -1d20 em testes de ataque e Percepção',
      diceDelta: -1,
      bonusDelta: 0,
    });
  }

  // Surdo: -2d20 em Iniciativa
  if (effSet.has('surdo') && normSkill === 'iniciativa') {
    penalties.push({
      conditionId: 'surdo',
      label: 'Condição: Surdo',
      shortTag: 'Surdo: -2d20',
      description: 'Surdo sofre -2d20 em testes de Iniciativa',
      diceDelta: -2,
      bonusDelta: 0,
    });
  }

  // Fascinado: -2d20 em Percepção
  if (effSet.has('fascinado') && normSkill === 'percepcao') {
    penalties.push({
      conditionId: 'fascinado',
      label: 'Condição: Fascinado',
      shortTag: 'Fascinado: -2d20',
      description: 'Fascinado sofre -2d20 em testes de Percepção',
      diceDelta: -2,
      bonusDelta: 0,
    });
  }

  // Caído: -2d20 em ataques corpo a corpo
  if (effSet.has('caido') && (ctx.isMeleeAttack || (ctx.isAttackRoll && normSkill === 'luta'))) {
    penalties.push({
      conditionId: 'caido',
      label: 'Condição: Caído',
      shortTag: 'Caído: -2d20',
      description: 'Caído sofre -2d20 em ataques corpo a corpo',
      diceDelta: -2,
      bonusDelta: 0,
    });
  }

  // Agarrado / Enredado: -1d20 em testes de ataque
  if (ctx.isAttackRoll) {
    if (effSet.has('agarrado')) {
      penalties.push({
        conditionId: 'agarrado',
        label: 'Condição: Agarrado',
        shortTag: 'Agarrado: -1d20',
        description: 'Agarrado sofre -1d20 em testes de ataque (só armas leves)',
        diceDelta: -1,
        bonusDelta: 0,
      });
    }
    if (effSet.has('enredado')) {
      penalties.push({
        conditionId: 'enredado',
        label: 'Condição: Enredado',
        shortTag: 'Enredado: -1d20',
        description: 'Enredado sofre -1d20 em testes de ataque',
        diceDelta: -1,
        bonusDelta: 0,
      });
    }
  }

  // Trêmulo (AS#03): -1d20 em FOR e VIG
  if (effSet.has('tremulo') && (ctx.attributeKey === 'FOR' || ctx.attributeKey === 'VIG')) {
    penalties.push({
      conditionId: 'tremulo',
      label: 'Condição: Trêmulo',
      shortTag: 'Trêmulo: -1d20',
      description: `Trêmulo sofre -1d20 em testes baseados em ${ctx.attributeKey}`,
      diceDelta: -1,
      bonusDelta: 0,
    });
  }

  return penalties;
}

/**
 * Alterna ou escalona uma condição ativa (ex.: Abalado -> Apavorado, Fraco -> Debilitado, Fatigado -> Exausto).
 */
export function toggleOrEscalateCondition(
  currentIds: string[] | undefined,
  conditionId: string,
  mode: 'toggle' | 'escalate' = 'toggle'
): string[] {
  const def = getConditionDef(conditionId);
  const targetId = def ? def.id : normalizeStr(conditionId);
  if (!targetId) return currentIds ? [...currentIds] : [];

  const list = (currentIds || []).map((id) => getConditionDef(id)?.id || normalizeStr(id)).filter(Boolean);
  const exists = list.includes(targetId);

  if (mode === 'escalate') {
    if (!exists) return [...list, targetId];
    if (def?.escalatesTo) {
      const nextList = list.filter((id) => id !== targetId);
      if (!nextList.includes(def.escalatesTo)) {
        nextList.push(def.escalatesTo);
      }
      return nextList;
    }
    return list;
  }

  return exists ? list.filter((id) => id !== targetId) : [...list, targetId];
}

/**
 * Remove condições passageiras de cena (usado ao concluir cena / descanso de interlúdio).
 */
export function filterPersistentConditionsAfterScene(currentIds?: string[]): string[] {
  if (!currentIds || currentIds.length === 0) return [];
  return currentIds.filter((rawId) => {
    const def = getConditionDef(rawId);
    return def ? def.isTransientSceneCondition === false : false;
  });
}

/**
 * Regra Canônica de Dano Massivo (Livro Base v1.3 p. 98):
 * Se sofrer dano >= 50% dos PV totais de uma só vez e NÃO for reduzido a 0 PV,
 * deve passar em Fortitude (DT 15 + 2 para cada 10 pontos de dano sofridos) ou cair para 0 PV.
 */
export function evaluateMassiveDamage(
  damageTaken: number,
  pvMax: number,
  resultingPv: number
): MassiveDamageResult {
  const safeDamage = Math.max(0, Math.floor(damageTaken));
  const safePvMax = Math.max(0, Math.floor(pvMax));
  const threshold = Math.ceil(safePvMax / 2);
  const dt = 15 + Math.floor(safeDamage / 10) * 2;
  const triggered =
    safeDamage > 0 &&
    safePvMax > 0 &&
    safeDamage >= safePvMax / 2 &&
    resultingPv > 0;

  return {
    triggered,
    damageTaken: safeDamage,
    pvMax: safePvMax,
    threshold,
    dt,
    description: triggered
      ? `Dano Massivo (${safeDamage} PV ≥ ${threshold} PV máx./2)! Teste de Fortitude DT ${dt} ou cai a 0 PV (Morrendo/Inconsciente).`
      : '',
  };
}

/**
 * DT de Medicina para encerrar Morrendo na cena: 20 + 5 por vez que já foi estabilizado na cena (LB p. 321).
 */
export function getStabilizeDt(stabilizeCount?: number): number {
  return 20 + 5 * Math.max(0, Math.floor(stabilizeCount || 0));
}

/**
 * DT de Diplomacia para encerrar Enlouquecendo na cena: 20 + 5 por vez que já foi acalmado na cena (LB p. 320).
 */
export function getCalmDownDt(calmCount?: number): number {
  return 20 + 5 * Math.max(0, Math.floor(calmCount || 0));
}

import {
  CharacterAttributes,
  CharacterSheet,
  CharacterSkillEntry,
} from '../types/compendium';
import { calculateMaxStats, RANK_ITEM_LIMITS } from './progression';

export interface CreateDemoAgentOptions {
  playerName?: string;
  classId?: string;
}

const DEMO_SKILL_NAMES = [
  'Luta',
  'Pontaria',
  'Fortitude',
  'Reflexos',
  'Investigação',
  'Percepção',
] as const;

/**
 * Gera uma ficha fictícia de demonstração (sem texto protegido de livros)
 * para que visitantes possam testar ficha, rolador, combate, exportação PDF/PNG
 * e temas em 1 clique sem precisar configurar PDFs ou criar um agente do zero.
 */
export function createDemoCharacterSheet(
  options: CreateDemoAgentOptions = {}
): CharacterSheet {
  const attributes: CharacterAttributes = {
    AGI: 2,
    FOR: 2,
    INT: 1,
    PRE: 2,
    VIG: 2,
  };
  const nex = 15;
  const stats = calculateMaxStats('Combatente', nex, attributes);
  const limits = RANK_ITEM_LIMITS['Operador'];
  const stamp = Date.now();

  const skills: Record<string, CharacterSkillEntry> = {};
  for (const name of DEMO_SKILL_NAMES) {
    skills[name] = { degree: 5, bonus: 0 };
  }

  return {
    id: `char_demo_${stamp}`,
    name: 'Agente Verônica Dias (Demo)',
    player: (options.playerName || '').trim() || 'Visitante',
    nex,
    displacement: '9m',
    peRound: stats.peRound,
    dtRituals: stats.dtRituals,
    rank: 'Operador',
    prestige: 20,
    creditLimit: limits.credit,
    maxLoadBonus: 0,
    itemLimits: {
      cat1: limits.cat1,
      cat2: limits.cat2,
      cat3: limits.cat3,
      cat4: limits.cat4,
    },
    originId: '',
    classId: options.classId || '',
    trackId: '',
    affinity: 'Nenhum',
    attributes,
    pvCurrent: stats.pvMax,
    pvMax: stats.pvMax,
    peCurrent: stats.peMax,
    peMax: stats.peMax,
    sanCurrent: stats.sanMax,
    sanMax: stats.sanMax,
    useDeterminationPoints: false,
    pdCurrent: stats.pdMax,
    pdMax: stats.pdMax,
    defenseBonus: 0,
    defenseEquip: 5,
    defenseOther: 0,
    protection: 'Proteção Leve',
    resistances: '',
    skills,
    attacks: [
      {
        id: `atk_demo_pistola_${stamp}`,
        name: 'Pistola Tática',
        test: 'Pontaria (2d20+5)',
        skillName: 'Pontaria',
        damage: '1d12',
        critical: '18/x2',
        range: 'Curto',
        special: 'Balístico • Ficha de Demonstração',
        proficiency: 'Tática',
      },
      {
        id: `atk_demo_faca_${stamp}`,
        name: 'Faca de Combate',
        test: 'Luta (2d20+5)',
        skillName: 'Luta',
        damage: '1d4',
        critical: '19/x2',
        range: 'Corpo a corpo',
        special: 'Corte • Ficha de Demonstração',
        proficiency: 'Simples',
      },
    ],
    abilities: [
      {
        id: `ab_demo_${stamp}`,
        name: 'Prontidão Tática (Exemplo)',
        cost: 'Passiva',
        originPage: 'Ficha de Demonstração',
        description:
          'Recurso ilustrativo da ficha demo. Edite livremente ou substitua por habilidades reais do seu compêndio.',
        type: 'habilidade',
      },
    ],
    inventory: [
      {
        id: `inv_demo_prot_${stamp}`,
        name: 'Proteção Leve',
        category: 'I',
        spaces: 2,
        itemType: 'protecao',
        equipped: true,
        details: '+5 na Defesa (item de demonstração).',
      },
      {
        id: `inv_demo_pistola_${stamp}`,
        name: 'Pistola Tática',
        category: 'I',
        spaces: 1,
        equipped: true,
        details: 'Arma de fogo de demonstração (1d12, 18/x2).',
      },
      {
        id: `inv_demo_faca_${stamp}`,
        name: 'Faca de Combate',
        category: '0',
        spaces: 1,
        equipped: true,
        details: 'Lâmina utilitária de campo (1d4, 19/x2).',
      },
      {
        id: `inv_demo_lanterna_${stamp}`,
        name: 'Lanterna Tática',
        category: '0',
        spaces: 1,
        equipped: false,
        details: 'Equipamento básico de exploração.',
      },
      {
        id: `inv_demo_kit_${stamp}`,
        name: 'Kit de Primeiros Socorros',
        category: '0',
        spaces: 1,
        equipped: false,
        consumable: true,
        details: 'Suprimentos médicos de campo.',
      },
    ],
    appearance: 'Jaqueta escura tática, distintivo de campo e lanterna presa ao ombro.',
    personality: 'Pragmática, atenta a detalhes e focada em manter o esquadrão inteiro.',
    history:
      'Agente fictícia criada automaticamente para demonstração rápida do Ordo Companion.',
    objective: 'Explorar os recursos do aplicativo na prática.',
    entityIds: [],
    notes:
      'Esta é uma ficha de demonstração (editável e excluível a qualquer momento) criada para testar rolagens, combate, inventário, temas e exportação em PDF/PNG sem precisar importar PDFs primeiro.',
    transcendEvery5Nex: false,
    updatedAt: new Date().toISOString(),
  };
}

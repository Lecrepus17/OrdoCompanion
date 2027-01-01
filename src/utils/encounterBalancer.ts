import {
  CampaignAgentLink,
  CampaignMonster,
  CharacterSheet,
} from '../types/compendium';
import { getSurvivorStage, isSurvivorClass } from './progression';

export type EncounterDifficultyLevel =
  | 'incomplete'
  | 'trivial'
  | 'moderado'
  | 'equilibrado'
  | 'dificil'
  | 'mortal';

export interface EncounterAgentInput {
  id: string;
  name: string;
  nex: number;
  classId?: string;
  rank?: string;
  survivorStage?: number;
}

export interface EncounterMonsterInput {
  id: string;
  name: string;
  vd: number;
  pvCurrent?: number;
  pvMax?: number;
}

export interface EncounterAgentBreakdown {
  id: string;
  name: string;
  isSurvivor: boolean;
  survivorStage?: number;
  rawNex: number;
  effectiveNex: number;
}

export interface EncounterMonsterBreakdown {
  id: string;
  name: string;
  vd: number;
  isAlive: boolean;
  included: boolean;
}

export interface EncounterBalanceResult {
  totalPartyNex: number;
  rawPartyNex: number;
  averageNex: number;
  totalVd: number;
  agentsCount: number;
  survivorCount: number;
  threatsCount: number;
  aliveThreatsCount: number;
  ratio: number;
  difficulty: EncounterDifficultyLevel;
  difficultyLabel: string;
  difficultyColor: string;
  summary: string;
  warnings: string[];
  recommendedVd: {
    moderate: number;
    balanced: number;
    hard: number;
    extreme: number;
  };
  agentBreakdown: EncounterAgentBreakdown[];
  monsterBreakdown: EncounterMonsterBreakdown[];
}

function roundToNearestFive(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 5;
  return Math.max(5, Math.round(value / 5) * 5);
}

/**
 * Converte links de agentes da campanha em entradas do balanceador.
 */
export function buildEncounterAgentsFromLinks(
  links: CampaignAgentLink[] = []
): EncounterAgentInput[] {
  return links.map((link) => {
    const sheet: CharacterSheet = link.characterSheet;
    return {
      id: link.id || sheet.id,
      name: sheet.name,
      nex: sheet.nex ?? 0,
      classId: sheet.classId,
      rank: sheet.rank,
      survivorStage: sheet.survivorStage,
    };
  });
}

/**
 * Converte ameaças da campanha em entradas do balanceador.
 */
export function buildEncounterMonstersFromCampaign(
  monsters: CampaignMonster[] = []
): EncounterMonsterInput[] {
  return monsters.map((mon) => ({
    id: mon.id,
    name: mon.name,
    vd: Number.isFinite(mon.vd) ? mon.vd : 0,
    pvCurrent: mon.pvCurrent,
    pvMax: mon.pvMax,
  }));
}

function detectSurvivor(agent: EncounterAgentInput): boolean {
  if (isSurvivorClass(agent.classId)) return true;
  if ((agent.nex ?? 0) === 0 && (agent.rank === 'Civil' || (agent.survivorStage ?? 0) >= 1)) {
    return true;
  }
  return false;
}

/**
 * Calcula o equilíbrio tático de um encontro segundo o livro de regras de Ordem Paranormal v1.1
 * (VD total ≈ soma de NEX dos agentes) e Sobrevivendo ao Horror (Estágios 1–5).
 */
export function calculateEncounterBalance(input: {
  agents: EncounterAgentInput[];
  monsters: EncounterMonsterInput[];
  onlyAliveMonsters?: boolean;
}): EncounterBalanceResult {
  const agents = input.agents || [];
  const monsters = input.monsters || [];
  const onlyAliveMonsters = Boolean(input.onlyAliveMonsters);

  let totalPartyNex = 0;
  let rawPartyNex = 0;
  let survivorCount = 0;

  const agentBreakdown: EncounterAgentBreakdown[] = agents.map((agent) => {
    const isSurvivor = detectSurvivor(agent);
    const rawNex = Math.max(0, Math.round(agent.nex || 0));
    let effectiveNex = rawNex;
    let stage: number | undefined;

    if (isSurvivor) {
      survivorCount++;
      stage = getSurvivorStage({
        survivorStage: agent.survivorStage,
        nex: agent.nex,
      });
      // Sobreviventes contribuem com NEX equivalente ao Estágio (1% a 5%)
      effectiveNex = stage;
    }

    rawPartyNex += rawNex;
    totalPartyNex += effectiveNex;

    return {
      id: agent.id,
      name: agent.name,
      isSurvivor,
      survivorStage: stage,
      rawNex,
      effectiveNex,
    };
  });

  let totalVd = 0;
  let aliveThreatsCount = 0;
  let includedThreatsCount = 0;
  let singleMaxVd = 0;

  const monsterBreakdown: EncounterMonsterBreakdown[] = monsters.map((mon) => {
    const vd = Math.max(0, Math.round(mon.vd || 0));
    const isAlive = (mon.pvCurrent ?? mon.pvMax ?? 1) > 0;
    const included = !onlyAliveMonsters || isAlive;

    if (isAlive) aliveThreatsCount++;
    if (included) {
      includedThreatsCount++;
      totalVd += vd;
      if (vd > singleMaxVd) singleMaxVd = vd;
    }

    return {
      id: mon.id,
      name: mon.name,
      vd,
      isAlive,
      included,
    };
  });

  const agentsCount = agents.length;
  const threatsCount = includedThreatsCount;
  const averageNex = agentsCount > 0 ? Math.round(totalPartyNex / agentsCount) : 0;

  const recommendedVd = {
    moderate: totalPartyNex > 0 ? roundToNearestFive(totalPartyNex * 0.65) : 5,
    balanced: totalPartyNex > 0 ? roundToNearestFive(totalPartyNex * 1.0) : 5,
    hard: totalPartyNex > 0 ? roundToNearestFive(totalPartyNex * 1.3) : 10,
    extreme: totalPartyNex > 0 ? roundToNearestFive(totalPartyNex * 1.6) : 15,
  };

  const ratio =
    totalPartyNex > 0 && threatsCount > 0
      ? Number((totalVd / totalPartyNex).toFixed(2))
      : 0;

  let difficulty: EncounterDifficultyLevel = 'incomplete';
  let difficultyLabel = 'Aguardando Dados';
  let difficultyColor = '#64748B';
  let summary = 'Vincule agentes e adicione ameaças na campanha para calcular o equilíbrio.';

  if (agentsCount === 0) {
    summary = 'Nenhum agente vinculado na aba "Agentes da Mesa" para calcular o NEX do grupo.';
  } else if (threatsCount === 0) {
    summary =
      onlyAliveMonsters && monsters.length > 0
        ? 'Todas as ameaças da campanha estão com 0 PV no momento.'
        : 'Nenhuma ameaça adicionada na campanha para comparar com o NEX do grupo.';
  } else if (totalPartyNex <= 0) {
    summary = 'A soma de NEX do grupo é 0%. Adicione agentes com NEX válido ou estágio de Sobrevivente.';
  } else if (ratio < 0.5) {
    difficulty = 'trivial';
    difficultyLabel = 'Fácil / Trivial';
    difficultyColor = '#10B981';
    summary = `VD total (${totalVd}) muito abaixo da soma de NEX (${totalPartyNex}%). Encontro de aquecimento com baixo risco.`;
  } else if (ratio < 0.85) {
    difficulty = 'moderado';
    difficultyLabel = 'Moderado';
    difficultyColor = '#38BDF8';
    summary = `VD total (${totalVd}) abaixo da soma de NEX (${totalPartyNex}%). Consome alguns recursos (PE/PV), mas favorece o grupo.`;
  } else if (ratio <= 1.15) {
    difficulty = 'equilibrado';
    difficultyLabel = 'Equilibrado (Canônico)';
    difficultyColor = '#F59E0B';
    summary = `VD total (${totalVd}) alinhada com a soma de NEX (${totalPartyNex}%). Desafio padrão justo de Ordem Paranormal.`;
  } else if (ratio <= 1.45) {
    difficulty = 'dificil';
    difficultyLabel = 'Difícil / Perigoso';
    difficultyColor = '#F97316';
    summary = `VD total (${totalVd}) acima da soma de NEX (${totalPartyNex}%). Alto risco de agentes entrarem em Morrendo ou Enlouquecendo.`;
  } else {
    difficulty = 'mortal';
    difficultyLabel = 'Mortal / Extremo';
    difficultyColor = '#EF4444';
    summary = `VD total (${totalVd}) excede em muito o NEX do grupo (${totalPartyNex}%). Risco severo de TPK sem fuga ou estratégia.`;
  }

  const warnings: string[] = [];

  if (survivorCount > 0) {
    warnings.push(
      totalVd >= 20
        ? `Grupo inclui ${survivorCount} Sobrevivente(s) (limite fixo de 1 PE/rodada). Encontros de VD ≥ 20 tendem a exigir fuga, furtividade ou estratégia de Sobrevivendo ao Horror.`
        : `Grupo inclui ${survivorCount} Sobrevivente(s) contabilizado(s) pelo Estágio (1%–5% NEX eq.) devido ao limite de 1 PE/rodada.`
    );
  }

  if (agentsCount > 0 && threatsCount >= 3 && threatsCount > agentsCount) {
    warnings.push(
      `Economia de ações desfavorável (${threatsCount} ameaças vs. ${agentsCount} agentes): múltiplos inimigos aumentam a letalidade além da soma nominal de VD.`
    );
  }

  if (totalPartyNex > 0 && singleMaxVd > totalPartyNex * 1.25) {
    warnings.push(
      `Ameaça única de VD ${singleMaxVd} supera em >25% o NEX total do grupo (${totalPartyNex}%): risco elevado de Dano Massivo (Fortitude DT 15) em um único golpe.`
    );
  }

  return {
    totalPartyNex,
    rawPartyNex,
    averageNex,
    totalVd,
    agentsCount,
    survivorCount,
    threatsCount,
    aliveThreatsCount,
    ratio,
    difficulty,
    difficultyLabel,
    difficultyColor,
    summary,
    warnings,
    recommendedVd,
    agentBreakdown,
    monsterBreakdown,
  };
}

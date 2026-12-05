import {
  BookInfo,
  CatalogBookInfo,
  CompendiumEntity,
  EntityCategory,
} from '../types/compendium';

export interface BookMissionHighlight {
  title: string;
  pageNumber: number;
  summary: string;
  recommendedNex?: string;
}

export interface BookMechanicHighlight {
  title: string;
  pageNumber: number;
  summary: string;
  tag?: string;
}

export interface BookSummaryItem {
  id: string;
  name: string;
  category: EntityCategory;
  subCategory: string;
  pageNumber: number;
  metaLine: string;
  shortSummary: string;
  element?: string;
}

export type BookWhatsNewSectionKey =
  | 'origin'
  | 'class'
  | 'track'
  | 'ritual'
  | 'power'
  | 'weapon'
  | 'item_cursed'
  | 'item_vehicle'
  | 'item_ally'
  | 'item_hazard'
  | 'item_general'
  | 'condition'
  | 'creature'
  | 'skill';

export interface BookWhatsNewSection {
  key: BookWhatsNewSectionKey;
  title: string;
  singularTitle: string;
  icon: string;
  accent: string;
  count: number;
  items: BookSummaryItem[];
}

export interface BookWhatsNewReport {
  bookId: string;
  bookTitle: string;
  fileName: string;
  pageCount: number;
  isUnlocked: boolean;
  isCustomBook: boolean;
  tagline: string;
  totalEntities: number;
  categoryCounts: Partial<Record<EntityCategory, number>>;
  quickBadges: string[];
  missions: BookMissionHighlight[];
  mechanics: BookMechanicHighlight[];
  sections: BookWhatsNewSection[];
}

interface CuratedBookHighlights {
  tagline: string;
  missions: BookMissionHighlight[];
  mechanics: BookMechanicHighlight[];
}

export const OFFICIAL_BOOK_HIGHLIGHTS: Record<string, CuratedBookHighlights> = {
  livro_base: {
    tagline:
      'Livro de Regras Básico (v1.3): núcleo completo de criação de agentes, perícias, combate, rituais, maldições e ameaças.',
    missions: [],
    mechanics: [
      {
        title: 'Criação de Agentes & Progressão de NEX',
        pageNumber: 23,
        tag: 'Sistema Base',
        summary:
          'Define Atributos, 26 Origens, 3 Classes base (Combatente, Especialista, Ocultista), 15 Trilhas e evolução de PV/PE/SAN por NEX.',
      },
      {
        title: 'Testes de Perícias & Graus de Treinamento',
        pageNumber: 48,
        tag: 'Sistema Base',
        summary:
          '28 perícias oficiais com rolagens de múltiplos d20, bônus de Treinado (+5), Veterano (+10) e Expert (+15).',
      },
      {
        title: 'Patentes, Pontos de Prestígio & Arsenal',
        pageNumber: 61,
        tag: 'Equipamento',
        summary:
          'Limites de carga por Força, patentes da Ordem (Recruta a Agente de Elite), armas, proteções e modificações.',
      },
      {
        title: 'Combate, Investigação & Interlúdio',
        pageNumber: 89,
        tag: 'Regras',
        summary:
          'Estrutura de cenas de ação, pistas de investigação, descanso/alimentação e regras de morrendo e loucura.',
      },
      {
        title: 'Membrana, Rituais & Itens Amaldiçoados',
        pageNumber: 105,
        tag: 'Outro Lado',
        summary:
          'Os cinco Elementos, 82 rituais de 1º a 4º círculo, poderes paranormais, afinidade e itens amaldiçoados.',
      },
    ],
  },
  sobrevivendo_ao_horror: {
    tagline:
      'Expansão de Terror & Sobrevivência: nova classe Sobrevivente, Pontos de Determinação, regras de horror e 2 missões prontas.',
    missions: [
      {
        title: 'Missão 1: Noite de Compras',
        pageNumber: 169,
        recommendedNex: 'Sobreviventes / NEX 0–5%',
        summary:
          'Missão de terror e sobrevivência em um estabelecimento isolado sob ataque paranormal.',
      },
      {
        title: 'Missão 2: O Terminal do Fim',
        pageNumber: 195,
        recommendedNex: 'Agentes / Morte',
        summary:
          'Investigação e confronto em um terminal marcado pela influência de Morte (inclui a criatura O Terminal).',
      },
    ],
    mechanics: [
      {
        title: 'Nova Classe: O Sobrevivente',
        pageNumber: 31,
        tag: 'Nova Classe',
        summary:
          'Classe jogável de Estágios 1 a 5 (0% NEX), com trilhas Durão, Esperto e Esotérico e ingresso na Ordem via Treinamento Especial.',
      },
      {
        title: 'Mestrando Terror & Cenas de Perseguição/Furtividade',
        pageNumber: 82,
        tag: 'Nova Mecânica',
        summary:
          'Regras dedicadas para investigação tensa, perseguições em turnos de fuga e furtividade sob perigo iminente.',
      },
      {
        title: 'Pontos de Determinação (PD) & Regras Opcionais',
        pageNumber: 99,
        tag: 'Regra Opcional',
        summary:
          'Unifica PE e Sanidade em Pontos de Determinação, além de regras opcionais de ferimentos, medo, baterias e evolução.',
      },
    ],
  },
  arquivos_secretos_01: {
    tagline:
      'Agatha, Os Transtornados & Ritos e Maldições: culto de Sangue, trilha Maledictólogo e dossiê de Hexatombe.',
    missions: [
      {
        title: 'Missões com Transtornados',
        pageNumber: 40,
        summary:
          'Ganchos e estruturas de operação envolvendo o culto dos Transtornados e rituais de Sangue.',
      },
      {
        title: 'Os Três Atos do Hexatombe & A Volante e o Cangaceiro',
        pageNumber: 60,
        summary:
          'Estrutura narrativa do Hexatombe e conto/conteúdo bônus histórico de A Volante e o Cangaceiro.',
      },
    ],
    mechanics: [
      {
        title: 'Novo Uso para Perícia: Ocultismo',
        pageNumber: 43,
        tag: 'Nova Mecânica',
        summary:
          'Expande usos práticos de Ocultismo para ritos e identificação de vestígios ritualísticos.',
      },
      {
        title: 'Regras Opcionais: Ritos & Maldições',
        pageNumber: 56,
        tag: 'Regra Opcional',
        summary:
          'Mecânicas complementares de sacrifício, ritos sangrentos e penalidades ligadas a maldições.',
      },
    ],
  },
  arquivos_secretos_02: {
    tagline:
      'O Hexatombe & Os Mascarados: fichas dos Mascarados, Aliados especiais, Poderes de Intenção e As Máscaras.',
    missions: [
      {
        title: 'Dossiê: O Hexatombe & Os Mascarados',
        pageNumber: 4,
        summary:
          'Panorama completo do Hexatombe e dos agentes Mascarados com variações de ficha e aliados.',
      },
    ],
    mechanics: [
      {
        title: 'Poderes de Intenção',
        pageNumber: 94,
        tag: 'Nova Mecânica',
        summary:
          '5 poderes ligados à Coroa de Espinhos ativados por gatilhos específicos durante o combate.',
      },
      {
        title: 'As Máscaras & Aliados dos Mascarados',
        pageNumber: 96,
        tag: 'Itens & Aliados',
        summary:
          'Regras das Máscaras amaldiçoadas/paranormais e 11 aliados nomeados (Jonas, Dalmo, Jae, Kemi, Labirinto, etc.).',
      },
    ],
  },
  arquivos_secretos_03: {
    tagline:
      'Psikolera, Os Couraças, Os Pássaros & Mais Hexatombe: Veículos Operacionais, Poderes de Sacrifício e 14 Aliados.',
    missions: [
      {
        title: 'Dossiês: Psikolera, Os Couraças e Os Pássaros',
        pageNumber: 4,
        summary:
          'Perfis, fichas e relações das três facções/grupos do Hexatombe com múltiplos aliados e ameaças.',
      },
    ],
    mechanics: [
      {
        title: 'Veículos Operacionais & Regalias de Veículos',
        pageNumber: 125,
        tag: 'Nova Mecânica',
        summary:
          'Sistema de estatísticas de veículos da Ordo Realitas (PV, Defesa, RD, carga) com 25 regalias e melhorias.',
      },
      {
        title: 'Poderes de Sacrifício',
        pageNumber: 108,
        tag: 'Nova Mecânica',
        summary:
          'Poderes ligados a sacrifícios pessoais e do grupo em prol de efeitos paranormais extremos.',
      },
      {
        title: 'Novas Condições: Apaixonado e Trêmulo',
        pageNumber: 124,
        tag: 'Condições',
        summary:
          'Duas novas condições oficiais de estado emocional e tremor físico, além de regras opcionais adicionais (p. 120).',
      },
    ],
  },
  arquivos_secretos_04: {
    tagline:
      'Complexo 0413 & A Produção do Anfitrião: sistema completo de Hacking, Simulacro e trilha Granadeiro Blaster.',
    missions: [
      {
        title: 'Complexo 0413 & Missões com a Produção do Anfitrião',
        pageNumber: 4,
        summary:
          'Registros do Complexo 0413 e diretrizes de missão contra a Produção do Anfitrião.',
      },
    ],
    mechanics: [
      {
        title: 'Sistema de Hacking',
        pageNumber: 72,
        tag: 'Nova Mecânica',
        summary:
          'Regras detalhadas de invasão digital, firewall, contra-medidas e ações de Tecnologia em cena.',
      },
      {
        title: 'Gerador de Produção do Anfitrião & Regras Caóticas',
        pageNumber: 48,
        tag: 'Regra Opcional',
        summary:
          'Tabelas e regras caóticas de Energia, incluindo o Simulacro e o ritual Backup.',
      },
    ],
  },
  arquivos_secretos_05: {
    tagline:
      'TV Varminho & Alheios Ameaçadores: Poderes de Transmissão, Criptologista do Oculto e 9 regalias veiculares.',
    missions: [
      {
        title: 'TV Varminho & Missões com a Emissora',
        pageNumber: 20,
        summary:
          'Estrutura da torre/emissora TV Varminho, programação anômala e ganchos de investigação com Alheios.',
      },
    ],
    mechanics: [
      {
        title: 'Poderes de Transmissão & Regras Alheias',
        pageNumber: 52,
        tag: 'Nova Mecânica',
        summary:
          '3 Poderes de Transmissão ligados ao sinal anômalo e regras de exposição/interferência dos Alheios.',
      },
      {
        title: 'Gerador de Funcionários da TV Varminho & Regalias de Veículos',
        pageNumber: 23,
        tag: 'Ferramenta / Veículos',
        summary:
          'Gerador rápido de NPCs da emissora (p. 23) e 9 novas regalias de veículos adaptadas à estrada (p. 59).',
      },
    ],
  },
  arquivos_secretos_06: {
    tagline:
      'Panacea Industries & Projeto Titanomaquia: Doenças, Venenos, Regras Intoxicantes e 3 origens corporativas.',
    missions: [
      {
        title: 'Dossiê Panacea Industries & Projeto Titanomaquia',
        pageNumber: 4,
        summary:
          'Relatórios internos, sedes internacionais e ameaças experimentais da corporação farmacêutica Panacea.',
      },
    ],
    mechanics: [
      {
        title: 'Regras Intoxicantes: Doenças e Venenos',
        pageNumber: 64,
        tag: 'Nova Mecânica',
        summary:
          'Introduz 4 novas doenças e 4 novos venenos letais (p. 75–76) com estágios, DT de Fortitude e efeitos.',
      },
    ],
  },
  arquivos_secretos_07: {
    tagline:
      'Vampyrus & Terribilis Fides: trilhas Monstruoso para Especialista e Ocultista, ritos fúnebres e novo uso de Religião.',
    missions: [
      {
        title: 'Dossiê Vampyrus, Os Caçadores & Terribilis Fides',
        pageNumber: 4,
        summary:
          'Investigação sobre os vampiros (Raziel, Alvira, Sabara), espécime Zéfero, Stryzga e Apóstata.',
      },
    ],
    mechanics: [
      {
        title: 'Novo Uso para a Perícia Religião & Regulae Obscurae',
        pageNumber: 74,
        tag: 'Nova Mecânica',
        summary:
          'Amplia usos de Religião contra entidades profanas (p. 80) e traz regras obscuras de caça aos vampiros.',
      },
      {
        title: 'Trilhas Monstruoso (Especialista & Ocultista)',
        pageNumber: 81,
        tag: 'Novas Trilhas',
        summary:
          'Adapta a trilha Monstruoso para Especialista (p. 81) e Ocultista (p. 85), expandindo mutações elementais.',
      },
    ],
  },
  arquivos_secretos_09: {
    tagline:
      'Hell Hunters: mercenários caçadores, Drones Táticos, Piloto de Drone, Incursor e 5 novas armas.',
    missions: [
      {
        title: 'Missões com Hell Hunters & Dossiê da Equipe',
        pageNumber: 15,
        summary:
          'Funcionamento organizacional, base temporária e fichas dos 8 mercenários da equipe Hell Hunters.',
      },
    ],
    mechanics: [
      {
        title: 'Drones Táticos & Trilha Piloto de Drone',
        pageNumber: 41,
        tag: 'Nova Mecânica',
        summary:
          'Regras de operação remota de drones de combate e reconhecimento, além da trilha de Especialista Piloto de Drone.',
      },
      {
        title: 'Gerador de Mercenários & Regras Mercenárias',
        pageNumber: 14,
        tag: 'Regra Opcional',
        summary:
          'Contratos, pagamento, criação rápida de mercenários (p. 14) e novo arsenal bélico e de proteções táticas.',
      },
    ],
  },
  arquivos_secretos_11: {
    tagline:
      'Diário de Arthur Cervero, Mestrando nas Estradas, Ambientes Paranormais e a missão Carcaças Vermelhas.',
    missions: [
      {
        title: 'Missão: Carcaças Vermelhas',
        pageNumber: 58,
        recommendedNex: 'NEX 20% (4 Operadores)',
        summary:
          'Perseguição pelas estradas enevoadas da Serra Gaúcha contra um culto de motociclistas de Sangue (com 7 cenas, aliados e fichas).',
      },
    ],
    mechanics: [
      {
        title: 'Mestrando nas Estradas (Itinerários, Encontros e Acidentes)',
        pageNumber: 34,
        tag: 'Nova Mecânica',
        summary:
          'Sistema completo de viagens rodoviárias: roteiros, testes de navegação, 4 tabelas de encontros aleatórios e regras de colisões/acidentes.',
      },
      {
        title: 'Ambientes Paranormais (Presenças Elementais)',
        pageNumber: 101,
        tag: 'Nova Mecânica',
        summary:
          'Efeitos ambientais contínuos por elemento (Sangue, Morte, Conhecimento, Energia e Medo) escaláveis de NEX 5% a 95%.',
      },
      {
        title: 'Nova Regra: Rituais e Dano em Testes Estendidos',
        pageNumber: 63,
        tag: 'Nova Mecânica',
        summary:
          'Permite usar Ocultismo (ou +2 se já aplicável) ao gastar PE com rituais ou habilidades de dano para resolver testes estendidos.',
      },
      {
        title: 'Novas Regalias Menores e Maiores para Veículos',
        pageNumber: 56,
        tag: 'Veículos',
        summary:
          'Introduz "regalias menores" (3 menores = 1 regalia inteira), incluindo Airbag, Ar-condicionado, GPS, Painéis Solares e Carrinho Lateral.',
      },
      {
        title: 'Regra Opcional: Limite de Dados',
        pageNumber: 115,
        tag: 'Regra Opcional',
        summary:
          'Limita rolagens entre -3d20 e 5d20 por teste, detalha atributo zero/negativo e cria a habilidade Fonte do Medo para criaturas com Enigma de Medo.',
      },
    ],
  },
};

const SECTION_DEFINITIONS: Array<{
  key: BookWhatsNewSectionKey;
  title: string;
  singularTitle: string;
  icon: string;
  accent: string;
}> = [
  { key: 'origin', title: 'Novas Origens', singularTitle: 'Nova Origem', icon: 'person-add-outline', accent: '#38BDF8' },
  { key: 'class', title: 'Novas Classes', singularTitle: 'Nova Classe', icon: 'shield-outline', accent: '#F59E0B' },
  { key: 'track', title: 'Novas Trilhas', singularTitle: 'Nova Trilha', icon: 'git-branch-outline', accent: '#A855F7' },
  { key: 'ritual', title: 'Novos Rituais', singularTitle: 'Novo Ritual', icon: 'flame-outline', accent: '#EF4444' },
  { key: 'power', title: 'Novos Poderes', singularTitle: 'Novo Poder', icon: 'flash-outline', accent: '#EC4899' },
  { key: 'weapon', title: 'Novas Armas', singularTitle: 'Nova Arma', icon: 'hardware-chip-outline', accent: '#F97316' },
  { key: 'item_cursed', title: 'Itens Amaldiçoados & Paranormais', singularTitle: 'Item Amaldiçoado/Paranormal', icon: 'sparkles-outline', accent: '#C084FC' },
  { key: 'item_vehicle', title: 'Regalias & Veículos', singularTitle: 'Regalia/Veículo', icon: 'car-sport-outline', accent: '#14B8A6' },
  { key: 'item_ally', title: 'Novos Aliados', singularTitle: 'Novo Aliado', icon: 'people-outline', accent: '#10B981' },
  { key: 'item_hazard', title: 'Doenças & Venenos', singularTitle: 'Doença/Veneno', icon: 'skull-outline', accent: '#84CC16' },
  { key: 'item_general', title: 'Equipamentos, Proteções & Modificações', singularTitle: 'Equipamento/Modificação', icon: 'briefcase-outline', accent: '#60A5FA' },
  { key: 'condition', title: 'Novas Condições', singularTitle: 'Nova Condição', icon: 'alert-circle-outline', accent: '#FBBF24' },
  { key: 'creature', title: 'Novas Ameaças & Criaturas', singularTitle: 'Nova Ameaça', icon: 'bug-outline', accent: '#DC2626' },
  { key: 'skill', title: 'Perícias', singularTitle: 'Perícia', icon: 'compass-outline', accent: '#06B6D4' },
];

export function formatPtNumber(n: number): string {
  const safe = Number.isFinite(n) ? Math.trunc(n) : 0;
  return String(safe).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function cleanSingleLine(text: string | undefined | null): string {
  if (!text) return '';
  return text.replace(/\s+/g, ' ').trim();
}

function truncateText(text: string, maxLen: number): string {
  const clean = cleanSingleLine(text);
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  return (lastSpace > maxLen * 0.55 ? sliced.slice(0, lastSpace) : sliced).trimEnd() + '…';
}

function firstSentence(text: string, maxLen = 135): string {
  const clean = cleanSingleLine(text);
  if (!clean) return '';
  const match = clean.match(/^(.+?[.!?])(?:\s|$)/);
  const sentence = match ? match[1] : clean;
  return truncateText(sentence, maxLen);
}

function classifyItemSection(ent: CompendiumEntity): BookWhatsNewSectionKey {
  const sub = (ent.subCategory || '').toLowerCase();
  if (sub.includes('aliad')) return 'item_ally';
  if (sub.includes('veículo') || sub.includes('veiculo') || sub.includes('regalia')) {
    return 'item_vehicle';
  }
  if (sub.includes('doença') || sub.includes('doenca') || sub.includes('veneno')) {
    return 'item_hazard';
  }
  if (
    sub.includes('amaldiçoad') ||
    sub.includes('amaldicoad') ||
    sub.includes('paranormal') ||
    sub.includes('maldiç') ||
    sub.includes('maldic')
  ) {
    return 'item_cursed';
  }
  return 'item_general';
}

function formatEntitySummaryItem(ent: CompendiumEntity): BookSummaryItem {
  let metaLine = cleanSingleLine(ent.subCategory || '');
  let rawShort = cleanSingleLine(ent.shortDescription || ent.summary || ent.description);

  switch (ent.category) {
    case 'origin': {
      const skills = cleanSingleLine(ent.trainedSkills) || 'Perícias da Origem';
      const power = cleanSingleLine(ent.powerName);
      metaLine = power ? `${skills} · ${power}` : skills;
      rawShort = cleanSingleLine(ent.powerDescription || ent.shortDescription || ent.summary);
      break;
    }
    case 'class': {
      const parts: string[] = [];
      if (ent.initialPV) parts.push(`PV ${cleanSingleLine(ent.initialPV)}`);
      if (ent.initialPE) parts.push(`PE ${cleanSingleLine(ent.initialPE)}`);
      if (ent.initialSAN) parts.push(`SAN ${cleanSingleLine(ent.initialSAN)}`);
      metaLine = parts.length > 0 ? parts.join(' · ') : 'Classe Jogável';
      break;
    }
    case 'track': {
      metaLine = ent.className ? `Trilha de ${cleanSingleLine(ent.className)}` : cleanSingleLine(ent.subCategory || 'Trilha');
      break;
    }
    case 'ritual': {
      const parts = [
        ent.element && ent.element !== 'Nenhum' ? ent.element : undefined,
        ent.circle ? `${ent.circle}º Círculo` : undefined,
        ent.execution ? cleanSingleLine(ent.execution) : undefined,
      ].filter(Boolean);
      metaLine = parts.join(' · ') || 'Ritual';
      break;
    }
    case 'power': {
      const parts = [
        cleanSingleLine(ent.subCategory) || 'Poder',
        ent.element && ent.element !== 'Nenhum' ? ent.element : undefined,
        ent.prerequisite && ent.prerequisite !== 'Nenhum' ? `Pré-req: ${cleanSingleLine(ent.prerequisite)}` : undefined,
      ].filter(Boolean);
      metaLine = parts.join(' · ');
      break;
    }
    case 'weapon': {
      const parts = [
        ent.itemCategory ? `Cat. ${cleanSingleLine(ent.itemCategory)}` : undefined,
        ent.damage
          ? `${cleanSingleLine(ent.damage)}${ent.damageType ? ` (${cleanSingleLine(ent.damageType)})` : ''}`
          : undefined,
        ent.critical ? `Crít. ${cleanSingleLine(ent.critical)}` : undefined,
      ].filter(Boolean);
      metaLine = parts.join(' · ') || 'Arma';
      break;
    }
    case 'item': {
      const parts = [
        cleanSingleLine(ent.subCategory) || 'Item',
        ent.element && ent.element !== 'Nenhum' ? ent.element : undefined,
        ent.itemCategory ? `Cat. ${cleanSingleLine(ent.itemCategory)}` : undefined,
        ent.spaces ? `${cleanSingleLine(ent.spaces)} esp.` : undefined,
      ].filter(Boolean);
      metaLine = parts.join(' · ');
      break;
    }
    case 'creature': {
      const parts = [
        typeof ent.vd === 'number' ? `VD ${ent.vd}` : undefined,
        ent.element && ent.element !== 'Nenhum' ? ent.element : undefined,
        typeof ent.pv === 'number' ? `PV ${ent.pv}` : undefined,
        typeof ent.defense === 'number' ? `Def ${ent.defense}` : undefined,
      ].filter(Boolean);
      metaLine = parts.join(' · ') || 'Ameaça';
      rawShort = cleanSingleLine(ent.disturbingPresence && ent.disturbingPresence !== 'Nenhuma'
        ? `Presença Perturbadora: ${ent.disturbingPresence}`
        : ent.summary || ent.description);
      break;
    }
    case 'condition': {
      metaLine = cleanSingleLine(ent.conditionType || ent.subCategory || 'Condição');
      break;
    }
    case 'skill': {
      metaLine = ent.baseAttribute ? `Atributo Base: ${ent.baseAttribute}` : 'Perícia';
      break;
    }
    default:
      break;
  }

  return {
    id: ent.id,
    name: ent.name,
    category: ent.category,
    subCategory: ent.subCategory || '',
    pageNumber: ent.pageNumber || 1,
    metaLine,
    shortSummary: truncateText(rawShort, 130),
    element: ent.element && ent.element !== 'Nenhum' ? ent.element : undefined,
  };
}

function findRuleSummary(
  ruleEntities: CompendiumEntity[],
  pageNumber: number,
  title: string
): string {
  const normTitle = title.toLowerCase();
  const match =
    ruleEntities.find((r) => r.name.toLowerCase() === normTitle) ||
    ruleEntities.find((r) => r.pageNumber === pageNumber);
  if (!match) return `Seção detalhada na página ${pageNumber}.`;
  const raw = (match.description || match.summary || '')
    .replace(/\[Página\s+\d+\]\s*/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  return firstSentence(raw, 145) || `Seção detalhada na página ${pageNumber}.`;
}

export function detectDynamicMissions(
  book: Pick<BookInfo, 'toc'>,
  ruleEntities: CompendiumEntity[]
): BookMissionHighlight[] {
  const missions: BookMissionHighlight[] = [];
  const seen = new Set<string>();
  const missionRegex = /\b(miss[ãa]o|miss[õo]es|caso\b|aventura|one[-\s]?shot|opera[çc][ãa]o:)/i;

  for (const entry of book.toc || []) {
    const title = cleanSingleLine(entry.title);
    if (!title || !missionRegex.test(title)) continue;
    if (/^miss[ãa]o\s+\d+:|^miss[ãa]o:/i.test(title) || entry.level <= 2) {
      const key = title.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      missions.push({
        title,
        pageNumber: entry.page || 1,
        summary: findRuleSummary(ruleEntities, entry.page || 1, title),
      });
    }
  }

  for (const r of ruleEntities) {
    const title = cleanSingleLine(r.name);
    if (!title || !missionRegex.test(title)) continue;
    const key = title.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    missions.push({
      title,
      pageNumber: r.pageNumber || 1,
      summary: findRuleSummary(ruleEntities, r.pageNumber || 1, title),
    });
  }

  return missions;
}

export function detectDynamicMechanics(
  book: Pick<BookInfo, 'toc'>,
  ruleEntities: CompendiumEntity[]
): BookMechanicHighlight[] {
  const mechanics: BookMechanicHighlight[] = [];
  const seen = new Set<string>();
  const mechRegex =
    /\b(nova\s+regra|novas\s+regras|regra\s+opcional|regras\s+opcionais|novo\s+uso|mec[âa]nica|ambientes?\s+paranorma|hacking|ve[íi]culos?\s+operacionais|regalias|persegui[çc][ãa]o|furtividade|doen[çc]as|venenos|limite\s+de\s+dados)\b/i;

  const candidates: Array<{ title: string; pageNumber: number }> = [
    ...(book.toc || []).map((t) => ({ title: cleanSingleLine(t.title), pageNumber: t.page || 1 })),
    ...ruleEntities.map((r) => ({ title: cleanSingleLine(r.name), pageNumber: r.pageNumber || 1 })),
  ];

  for (const cand of candidates) {
    if (!cand.title || !mechRegex.test(cand.title)) continue;
    const key = cand.title.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    mechanics.push({
      title: cand.title,
      pageNumber: cand.pageNumber,
      tag: /opcional/i.test(cand.title) ? 'Regra Opcional' : 'Nova Mecânica',
      summary: findRuleSummary(ruleEntities, cand.pageNumber, cand.title),
    });
  }

  return mechanics;
}

function pluralLabel(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

export function buildBookWhatsNewReport(
  book: BookInfo | CatalogBookInfo,
  bookEntities: CompendiumEntity[]
): BookWhatsNewReport {
  const catalogBook = book as CatalogBookInfo;
  const isUnlocked = book.isUnlocked !== undefined ? Boolean(book.isUnlocked) : true;
  const isCustomBook = Boolean(book.isCustomBook);

  const grouped: Record<BookWhatsNewSectionKey, BookSummaryItem[]> = {
    origin: [],
    class: [],
    track: [],
    ritual: [],
    power: [],
    weapon: [],
    item_cursed: [],
    item_vehicle: [],
    item_ally: [],
    item_hazard: [],
    item_general: [],
    condition: [],
    creature: [],
    skill: [],
  };

  const ruleEntities: CompendiumEntity[] = [];
  const computedCounts: Partial<Record<EntityCategory, number>> = {};

  for (const ent of bookEntities) {
    computedCounts[ent.category] = (computedCounts[ent.category] || 0) + 1;
    if (ent.category === 'rule') {
      ruleEntities.push(ent);
      continue;
    }
    let key: BookWhatsNewSectionKey;
    if (ent.category === 'item') {
      key = classifyItemSection(ent);
    } else {
      key = ent.category as BookWhatsNewSectionKey;
    }
    if (grouped[key]) {
      grouped[key].push(formatEntitySummaryItem(ent));
    }
  }

  const sections: BookWhatsNewSection[] = [];
  if (isUnlocked) {
    for (const def of SECTION_DEFINITIONS) {
      const items = grouped[def.key];
      if (items.length > 0) {
        items.sort((a, b) => a.pageNumber - b.pageNumber || a.name.localeCompare(b.name, 'pt-BR'));
        sections.push({
          key: def.key,
          title: def.title,
          singularTitle: def.singularTitle,
          icon: def.icon,
          accent: def.accent,
          count: items.length,
          items,
        });
      }
    }
  }

  const hasCatalogCategoryCounts =
    Boolean(catalogBook.categoryCounts) &&
    Object.keys(catalogBook.categoryCounts || {}).length > 0;
  const categoryCounts: Partial<Record<EntityCategory, number>> = !isUnlocked
    ? hasCatalogCategoryCounts
      ? catalogBook.categoryCounts!
      : computedCounts
    : Object.keys(computedCounts).length > 0
      ? computedCounts
      : catalogBook.categoryCounts || {};

  const totalEntities = !isUnlocked
    ? catalogBook.entityCount ||
      Object.values(categoryCounts).reduce((acc, v) => acc + (v || 0), 0) ||
      bookEntities.length
    : bookEntities.length > 0
      ? bookEntities.length
      : catalogBook.entityCount ||
        Object.values(categoryCounts).reduce((acc, v) => acc + (v || 0), 0);

  const curated = OFFICIAL_BOOK_HIGHLIGHTS[book.id];
  const dynamicMissions = detectDynamicMissions(book, ruleEntities);
  const dynamicMechanics = detectDynamicMechanics(book, ruleEntities);

  const missions: BookMissionHighlight[] = curated ? [...curated.missions] : [...dynamicMissions];
  if (curated) {
    for (const dm of dynamicMissions) {
      const dmLow = dm.title.toLowerCase();
      const exists = missions.some(
        (m) => m.title.toLowerCase().includes(dmLow) || dmLow.includes(m.title.toLowerCase())
      );
      if (!exists) missions.push(dm);
    }
  }

  const mechanics: BookMechanicHighlight[] = curated
    ? [...curated.mechanics]
    : [...dynamicMechanics];
  if (curated) {
    for (const dmech of dynamicMechanics) {
      const dLow = dmech.title.toLowerCase();
      const exists = mechanics.some(
        (m) => m.title.toLowerCase().includes(dLow) || dLow.includes(m.title.toLowerCase())
      );
      if (!exists) mechanics.push(dmech);
    }
  }

  const quickBadges: string[] = [];
  const pushCount = (count: number | undefined, singular: string, plural: string) => {
    if (count && count > 0) quickBadges.push(pluralLabel(count, singular, plural));
  };

  if (sections.length > 0) {
    pushCount(grouped.origin.length, 'Origem', 'Origens');
    pushCount(grouped.class.length, 'Classe', 'Classes');
    pushCount(grouped.track.length, 'Trilha', 'Trilhas');
    pushCount(grouped.ritual.length, 'Ritual', 'Rituais');
    pushCount(grouped.power.length, 'Poder', 'Poderes');
    pushCount(grouped.weapon.length, 'Arma', 'Armas');
    pushCount(grouped.item_cursed.length, 'Item Amaldiçoado', 'Itens Amaldiçoados');
    pushCount(grouped.item_vehicle.length, 'Regalia', 'Regalias');
    pushCount(grouped.item_ally.length, 'Aliado', 'Aliados');
    pushCount(grouped.item_hazard.length, 'Doença/Veneno', 'Doenças/Venenos');
    pushCount(grouped.item_general.length, 'Equipamento', 'Equipamentos');
    pushCount(grouped.condition.length, 'Condição', 'Condições');
    pushCount(grouped.creature.length, 'Ameaça', 'Ameaças');
  } else {
    pushCount(categoryCounts.origin, 'Origem', 'Origens');
    pushCount(categoryCounts.class, 'Classe', 'Classes');
    pushCount(categoryCounts.track, 'Trilha', 'Trilhas');
    pushCount(categoryCounts.ritual, 'Ritual', 'Rituais');
    pushCount(categoryCounts.power, 'Poder', 'Poderes');
    pushCount(categoryCounts.weapon, 'Arma', 'Armas');
    pushCount(categoryCounts.item, 'Item', 'Itens');
    pushCount(categoryCounts.condition, 'Condição', 'Condições');
    pushCount(categoryCounts.creature, 'Ameaça', 'Ameaças');
  }
  if (missions.length > 0) {
    quickBadges.push(pluralLabel(missions.length, 'Missão', 'Missões'));
  }

  let tagline = curated?.tagline || '';
  if (!tagline) {
    const parts: string[] = [];
    if (quickBadges.length > 0) {
      parts.push(`Contém ${quickBadges.slice(0, 5).join(', ')}`);
    }
    if (mechanics.length > 0) {
      parts.push(`novas mecânicas (${mechanics.slice(0, 2).map((m) => m.title).join(', ')})`);
    }
    tagline =
      parts.length > 0
        ? `${parts.join(' e ')} extraídos de ${book.fileName}.`
        : `Suplemento/PDF indexado com ${book.pageCount} páginas e ${totalEntities} entidades no compêndio.`;
  }

  return {
    bookId: book.id,
    bookTitle: book.title,
    fileName: book.fileName,
    pageCount: book.pageCount,
    isUnlocked,
    isCustomBook,
    tagline,
    totalEntities,
    categoryCounts,
    quickBadges,
    missions,
    mechanics,
    sections,
  };
}

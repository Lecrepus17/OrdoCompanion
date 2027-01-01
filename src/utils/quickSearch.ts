import {
  Campaign,
  CharacterSheet,
  CompendiumEntity,
  KNOWN_TAB_DEFINITIONS,
} from '../types/compendium';

export interface QuickSearchResultItem {
  id: string;
  kind: 'tab' | 'character' | 'campaign' | 'entity';
  title: string;
  subtitle: string;
  icon: string;
  route?: string;
  entityId?: string;
  characterId?: string;
  campaignId?: string;
}

function normalizeSearchText(text: string): string {
  return (text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

const TAB_ROUTES: Record<string, string> = {
  index: '/(tabs)',
  characters: '/(tabs)/characters',
  weapons: '/(tabs)/weapons',
  books: '/(tabs)/books',
  dice: '/(tabs)/dice',
  favorites: '/(tabs)/favorites',
  master: '/(tabs)/master',
  table: '/(tabs)/table',
  oracle: '/(tabs)/oracle',
  support: '/(tabs)/support',
};

export function searchGlobalQuickItems(params: {
  query: string;
  entities: CompendiumEntity[];
  characters: CharacterSheet[];
  campaigns: Campaign[];
  limitPerGroup?: number;
}): QuickSearchResultItem[] {
  const q = normalizeSearchText(params.query);
  const limit = params.limitPerGroup ?? 5;
  const results: QuickSearchResultItem[] = [];

  // 1. Abas / Navegação Rápida
  const tabs = Object.values(KNOWN_TAB_DEFINITIONS)
    .filter((t) => {
      if (!q) return true;
      return normalizeSearchText(`${t.label} ${t.headerTitle} ${t.description}`).includes(q);
    })
    .slice(0, q ? limit : 4)
    .map<QuickSearchResultItem>((t) => ({
      id: `tab_${t.id}`,
      kind: 'tab',
      title: t.label,
      subtitle: t.description,
      icon: t.icon || 'apps-outline',
      route: TAB_ROUTES[t.id] || '/(tabs)',
    }));
  results.push(...tabs);

  // 2. Fichas de Agentes
  const chars = (params.characters || [])
    .filter((c) => {
      if (!q) return true;
      return normalizeSearchText(`${c.name} ${c.player} ${c.rank}`).includes(q);
    })
    .slice(0, q ? limit : 3)
    .map<QuickSearchResultItem>((c) => ({
      id: `char_${c.id}`,
      kind: 'character',
      title: c.name,
      subtitle: `Agente • NEX ${c.nex}% • ${c.rank}${c.player ? ` (${c.player})` : ''}`,
      icon: 'person',
      route: '/(tabs)/characters',
      characterId: c.id,
    }));
  results.push(...chars);

  // 3. Campanhas do Mestre
  const camps = (params.campaigns || [])
    .filter((c) => {
      if (!q) return true;
      return normalizeSearchText(`${c.title} ${c.subtitle || ''}`).includes(q);
    })
    .slice(0, q ? limit : 2)
    .map<QuickSearchResultItem>((c) => ({
      id: `camp_${c.id}`,
      kind: 'campaign',
      title: c.title,
      subtitle: `Campanha${c.threatLevel ? ` • ${c.threatLevel}` : ''}`,
      icon: 'skull',
      route: '/(tabs)/master',
      campaignId: c.id,
    }));
  results.push(...camps);

  // 4. Compêndio (multi-token com ranking por relevância: exato > prefixo > título > resumo)
  if (q.length >= 1) {
    const tokens = q.split(/\s+/).filter(Boolean);
    const scoredEnts: Array<{ ent: CompendiumEntity; score: number }> = [];
    for (const e of params.entities || []) {
      const nameNorm = normalizeSearchText(e.name);
      const fullNorm = normalizeSearchText(
        `${e.name} ${e.subCategory} ${e.element} ${e.summary}`
      );
      if (!tokens.every((t) => fullNorm.includes(t))) continue;
      let score = 0;
      if (nameNorm === q) score += 100;
      else if (nameNorm.startsWith(q)) score += 60;
      else if (nameNorm.includes(q)) score += 35;
      for (const t of tokens) {
        if (nameNorm.includes(t)) score += 15;
      }
      scoredEnts.push({ ent: e, score });
    }
    scoredEnts.sort((a, b) => b.score - a.score || a.ent.name.localeCompare(b.ent.name, 'pt-BR'));
    const ents = scoredEnts.slice(0, 8).map<QuickSearchResultItem>(({ ent: e }) => ({
      id: `ent_${e.id}`,
      kind: 'entity',
      title: e.name,
      subtitle: `${e.subCategory || e.category} • ${e.bookTitle}${e.pageNumber ? ` p. ${e.pageNumber}` : ''}`,
      icon: 'book-outline',
      entityId: e.id,
    }));
    results.push(...ents);
  }

  return results;
}

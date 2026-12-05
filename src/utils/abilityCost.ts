import { CANONICAL_ABILITY_SUMMARIES, normalizeAbilityKey } from './abilitySummarizer';

const WRITTEN_NUMBERS_PT: Record<string, string> = {
  um: '1',
  uma: '1',
  dois: '2',
  duas: '2',
  tres: '3',
  três: '3',
  quatro: '4',
  cinco: '5',
  seis: '6',
  dez: '10',
};

function normalizeCostToken(rawAmount: string, rawUnit: string, rawPer?: string): string {
  const cleanAmtKey = rawAmount
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const hasPlus = cleanAmtKey.startsWith('+');
  const bareAmt = hasPlus ? cleanAmtKey.slice(1).trim() : cleanAmtKey;
  const mappedDigits = WRITTEN_NUMBERS_PT[bareAmt] || bareAmt;
  const amount = `${hasPlus ? '+' : ''}${mappedDigits}`;
  const unit = rawUnit.trim().toUpperCase();
  const suffix = rawPer ? `/${rawPer.trim().toLowerCase()}` : '';
  return `${amount} ${unit}${suffix}`;
}

/**
 * Extrai o custo de ativação (ex.: "1 PE", "2 PE", "+2 PE", "1 PE/alvo", "2 SAN")
 * a partir da descrição ou resumo oficial da habilidade/poder.
 * Retorna "Passiva" quando não houver custo ativo de ativação.
 */
export function inferAbilityCostFromText(
  description?: string | null,
  summary?: string | null
): string {
  const sources = [description, summary].filter(
    (s): s is string => typeof s === 'string' && s.trim().length > 0
  );

  for (const raw of sources) {
    const text = raw.replace(/\s+/g, ' ').trim();

    // 1. Verbo explícito de gasto/pagamento ("gastar 1 PE", "gastar uma reação e 1 PE", "pagando 2 PE", "gastar um PE")
    const spendMatch = text.match(
      /\b(?:gastar?|gaste|pagar?|pague|pagando|custo\s+de)\s+(?:uma\s+rea[çc][aã]o\s+e\s+|uma\s+a[çc][aã]o\s+[^,.;()]+\s+e\s+)?(\+?\d+|um|uma|dois|duas|tr[êe]s|quatro|cinco|seis|dez)\s*(PE|PD|SAN)(?:\s*(?:\/|por\s+)(alvo|ser|rodada|ataque))?\b/i
    );
    if (spendMatch) {
      return normalizeCostToken(spendMatch[1], spendMatch[2], spendMatch[3]);
    }

    // 2. Perda voluntária de Sanidade como ativação ("Perde 2 SAN para...")
    const sanSacrificeMatch = text.match(/\bperde\s+(\d+|um|uma|dois|duas|tr[êe]s)\s*(SAN)\s+para\b/i);
    if (sanSacrificeMatch) {
      return normalizeCostToken(sanSacrificeMatch[1], sanSacrificeMatch[2]);
    }

    // 3. Início imperativo de resumo ("Gaste 2 PE...", "Pague 1 PE...")
    const startImperative = text.match(
      /^(?:gaste|pague)\s+(\+?\d+)\s*(PE|PD|SAN)(?:\s*\/\s*(alvo|ser|rodada|ataque))?\b/i
    );
    if (startImperative) {
      return normalizeCostToken(startImperative[1], startImperative[2], startImperative[3]);
    }

    // 4. Custo entre parênteses em resumos canônicos: "Reação (1 PE):", "1x/cena (2 PE):", "Manobra quebrar (1 PE):"
    // Exclui explicitamente ganhos como "recebe (+1 PE)" ou "recupera (1 PE)".
    const parenMatch = text.match(
      /(?:^|[:;.]\s*|\b(?:rea[çc][aã]o|movimento|completa|padr[aã]o|livre|1x\/\w+|ao\s+[^():]{2,35}|com\s+[^():]{2,25}|in[ií]cio\s+[^():]{2,25}|manobra\s+[^():]{2,35}|teste\s+[^():]{2,25})\s*)\(\s*(?:rea[çc][aã]o,\s*|a[çc][aã]o\s+\w+,\s*|gaste\s*|pague\s*)?(\+?\d+)\s*(PE|PD|SAN)(?:\s*\/\s*(alvo|ser|rodada|ataque))?\s*\)/i
    );
    if (parenMatch) {
      return normalizeCostToken(parenMatch[1], parenMatch[2], parenMatch[3]);
    }
  }

  return 'Passiva';
}

export function resolveAbilityDisplayCost(params: {
  savedCost?: string | null;
  name?: string | null;
  description?: string | null;
  summary?: string | null;
  category?: string | null;
  circle?: number | string | null;
}): string {
  const cleanSaved = (params.savedCost || '').trim();
  if (cleanSaved && cleanSaved.toLowerCase() !== 'passiva') {
    return cleanSaved;
  }

  if (params.category === 'ritual') {
    const circleNum = Number(params.circle);
    if (circleNum === 1) return '1 PE';
    if (circleNum === 2) return '3 PE';
    if (circleNum === 3) return '6 PE';
    if (circleNum === 4) return '10 PE';
    return '1 PE';
  }

  const canonicalSummary = params.name
    ? CANONICAL_ABILITY_SUMMARIES[normalizeAbilityKey(params.name)]
    : undefined;

  return inferAbilityCostFromText(params.description, params.summary || canonicalSummary);
}

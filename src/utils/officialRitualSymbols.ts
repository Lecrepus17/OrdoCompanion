import officialSymbolsBundle from '../data/officialRitualSymbols.json';
import { validateRitualSymbolDataUri } from './ritualSymbolImage';

export type SymbolSurface = 'onLight' | 'onDark';
export type OfficialSymbolSection = 'rituals' | 'elements' | 'invocations';
export type OfficialSymbolSource =
  | 'custom'
  | 'official_ritual'
  | 'official_element'
  | 'none';

export interface OfficialSymbolVariantPair {
  onLight: string;
  onDark: string;
}

export interface OfficialRitualSymbolsBundle {
  schemaVersion: number;
  generatedAt: string;
  sourceFolderUrl: string;
  elements: Record<string, OfficialSymbolVariantPair>;
  invocations: Record<string, OfficialSymbolVariantPair>;
  rituals: Record<string, OfficialSymbolVariantPair>;
}

export interface OfficialSymbolCatalogItem {
  ref: string;
  section: OfficialSymbolSection;
  key: string;
  label: string;
  onLight: string;
  onDark: string;
}

export interface ResolvedRitualSymbol {
  uri?: string;
  source: OfficialSymbolSource;
  label: string;
  matchedKey?: string;
  isUserSelected?: boolean;
  selectedRef?: string;
}

export const OFFICIAL_SYMBOL_URI_PREFIX = 'official:';

const BUNDLE = officialSymbolsBundle as OfficialRitualSymbolsBundle;

const RITUAL_SYMBOL_NAME_ALIASES: Record<string, string> = {
  'aprimoramento fisico': 'aprimorar fisico',
  'fisico aprimorado': 'aprimorar fisico',
  'aprimoramento mental': 'aprimorar mente',
  'consumir manacial': 'consumir manancial',
  'ouvir os surrurros': 'ouvir os sussurros',
  'controle mental (emissao)': 'controle mental',
  'controle mental emissao': 'controle mental',
  'controle mental (absorcao)': 'controle mental absorcao',
  'ligacao telepatica (emissao)': 'ligacao telepatica',
  'ligacao telepatica (absorcao)': 'ligacao telepatica absorcao',
  'vinculo de sangue 1': 'vinculo de sangue',
  'amaldicoar arma com sangue': 'amaldicoar arma:sangue',
  'amaldicoar arma com morte': 'amaldicoar arma:morte',
};

const ELEMENT_KEY_ALIASES: Record<string, string> = {
  sangue: 'sangue',
  morte: 'morte',
  conhecimento: 'conhecimento',
  energia: 'energia',
  medo: 'medo',
  'outro lado': 'outro_lado',
  outro_lado: 'outro_lado',
  nenhum: 'outro_lado',
  variavel: 'outro_lado',
  paranormal: 'outro_lado',
  calamidade: 'calamidade',
  sigilos: 'sigilos',
  transcendencia: 'transcendencia',
};

const OFFICIAL_SYMBOL_DISPLAY_LABELS: Record<string, string> = {
  // Elementos & Geral
  calamidade: 'Calamidade',
  conhecimento: 'Conhecimento',
  energia: 'Energia',
  medo: 'Medo',
  morte: 'Morte',
  outro_lado: 'Outro Lado',
  sangue: 'Sangue',
  sigilos: 'Sigilos',
  transcendencia: 'Transcendência',
  // Invocações
  'dama de sangue': 'Dama de Sangue',
  desespero: 'Desespero',
  'eterno santo berco': 'Eterno Santo Berço',
  'heilag vagga': 'Heilag Vagga',
  'o anfitriao': 'O Anfitrião',
  pacto: 'Pacto',
  // Rituais
  'alterar memoria': 'Alterar Memória',
  'amaldicoar arma:morte': 'Amaldiçoar Arma (Morte)',
  'amaldicoar arma:sangue': 'Amaldiçoar Arma (Sangue)',
  'amaldicoar tecnologia': 'Amaldiçoar Tecnologia',
  'ancora temporal': 'Âncora Temporal',
  'aprimorar fisico': 'Aprimorar Físico',
  'aprimorar mente': 'Aprimorar Mente',
  'armadura de sangue': 'Armadura de Sangue',
  'chamas do caos': 'Chamas do Caos',
  cicatrizacao: 'Cicatrização',
  cineraria: 'Cinerária',
  'coincidencia forcada': 'Coincidência Forçada',
  'compreensao paranormal': 'Compreensão Paranormal',
  'consumir manancial': 'Consumir Manancial',
  'contato paranormal': 'Contato Paranormal',
  'controle mental': 'Controle Mental (Emissão)',
  'controle mental absorcao': 'Controle Mental (Absorção)',
  'convocacao instantanea': 'Convocação Instantânea',
  'corpo adaptado': 'Corpo Adaptado',
  decadencia: 'Decadência',
  definhar: 'Definhar',
  'desacelerar impacto': 'Desacelerar Impacto',
  descarnar: 'Descarnar',
  'distorcao temporal': 'Distorção Temporal',
  'distorcer aparencia': 'Distorcer Aparência',
  'eco espiral': 'Eco Espiral',
  eletrocussao: 'Eletrocussão',
  enfeiticar: 'Enfeitiçar',
  'esconder dos olhos': 'Esconder dos Olhos',
  'espirais da perdicao': 'Espirais da Perdição',
  'forma monstruosa': 'Forma Monstruosa',
  'fortalecimento sensorial': 'Fortalecimento Sensorial',
  hemofagia: 'Hemofagia',
  inexistir: 'Inexistir',
  'involucro de carne': 'Invólucro de Carne',
  'ligacao telepatica': 'Ligação Telepática (Emissão)',
  'ligacao telepatica absorcao': 'Ligação Telepática (Absorção)',
  localizacao: 'Localização',
  luz: 'Luz',
  'mergulho mental': 'Mergulho Mental',
  'miasma entropico': 'Miasma Entrópico',
  'nuvem de cinzas': 'Nuvem de Cinzas',
  'odio incontrolavel': 'Ódio Incontrolável',
  'ouvir os sussurros': 'Ouvir os Sussurros',
  paradoxo: 'Paradoxo',
  'polarizacao caotica': 'Polarização Caótica',
  possessao: 'Possessão',
  'rejeitar nevoa': 'Rejeitar Névoa',
  'salto fantasma': 'Salto Fantasma',
  'sopro do caos': 'Sopro do Caos',
  'tela de ruido': 'Tela de Ruído',
  teletransporte: 'Teletransporte',
  'terceiro olho': 'Terceiro Olho',
  'transfigurar agua': 'Transfigurar Água',
  'transfusao vital': 'Transfusão Vital',
  'velocidade mortal': 'Velocidade Mortal',
  'vinculo de sangue': 'Vínculo de Sangue 1',
  'vinculo de sangue 2': 'Vínculo de Sangue 2',
  'vomitar pestes': 'Vomitar Pestes',
  'zerar entropia': 'Zerar Entropia',
};

export const OFFICIAL_RITUAL_SYMBOLS_STATS = {
  elementsCount: Object.keys(BUNDLE.elements || {}).length,
  invocationsCount: Object.keys(BUNDLE.invocations || {}).length,
  ritualsCount: Object.keys(BUNDLE.rituals || {}).length,
};

/**
 * Normaliza o nome de um ritual ou elemento para busca insensível a acentos,
 * caixa e múltiplos espaços.
 */
export function normalizeRitualSymbolKey(value?: string | null): string {
  if (!value || typeof value !== 'string') return '';
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildOfficialSymbolRef(
  section: OfficialSymbolSection,
  key: string
): string {
  return `${OFFICIAL_SYMBOL_URI_PREFIX}${section}:${key}`;
}

export function parseOfficialSymbolRef(
  value?: string | null
): { section: OfficialSymbolSection; key: string } | null {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed.startsWith(OFFICIAL_SYMBOL_URI_PREFIX)) return null;
  const rest = trimmed.slice(OFFICIAL_SYMBOL_URI_PREFIX.length);
  const firstColon = rest.indexOf(':');
  if (firstColon <= 0) return null;
  const section = rest.slice(0, firstColon) as OfficialSymbolSection;
  const key = rest.slice(firstColon + 1).trim();
  if (
    section !== 'rituals' &&
    section !== 'elements' &&
    section !== 'invocations'
  ) {
    return null;
  }
  if (!key) return null;
  return { section, key };
}

export function isValidOfficialSymbolRef(value?: string | null): boolean {
  const parsed = parseOfficialSymbolRef(value);
  if (!parsed) return false;
  return Boolean(BUNDLE[parsed.section]?.[parsed.key]);
}

/**
 * Valida se o valor armazenado em `symbolImageUri` é válido, aceitando tanto
 * referências leves da galeria (`official:<seção>:<chave>`) quanto uploads Base64 <= 48KB.
 */
export function isValidRitualSymbolValue(value?: string | null): boolean {
  if (!value || typeof value !== 'string') return false;
  if (isValidOfficialSymbolRef(value)) return true;
  return validateRitualSymbolDataUri(value).valid;
}

export function formatOfficialSymbolLabel(
  _section: OfficialSymbolSection,
  key: string
): string {
  if (OFFICIAL_SYMBOL_DISPLAY_LABELS[key]) {
    return OFFICIAL_SYMBOL_DISPLAY_LABELS[key];
  }
  return key
    .replace(/_/g, ' ')
    .replace(/:/g, ' • ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function getOfficialSymbolLabelByRef(
  value?: string | null
): string | undefined {
  const parsed = parseOfficialSymbolRef(value);
  if (!parsed || !BUNDLE[parsed.section]?.[parsed.key]) return undefined;
  return formatOfficialSymbolLabel(parsed.section, parsed.key);
}

/**
 * Lista os símbolos oficiais da galeria (filtrados opcionalmente por seção),
 * deduplicando a chave de fallback `amaldicoar arma` quando as variantes
 * específicas (`Sangue`/`Morte`) estão presentes.
 */
export function listOfficialRitualSymbols(
  section?: OfficialSymbolSection
): OfficialSymbolCatalogItem[] {
  const sections: OfficialSymbolSection[] = section
    ? [section]
    : ['rituals', 'elements', 'invocations'];
  const items: OfficialSymbolCatalogItem[] = [];

  for (const sec of sections) {
    const map = BUNDLE[sec] || {};
    for (const [key, pair] of Object.entries(map)) {
      if (
        sec === 'rituals' &&
        key === 'amaldicoar arma' &&
        map['amaldicoar arma:sangue']
      ) {
        continue;
      }
      if (!pair?.onLight && !pair?.onDark) continue;
      items.push({
        ref: buildOfficialSymbolRef(sec, key),
        section: sec,
        key,
        label: formatOfficialSymbolLabel(sec, key),
        onLight: pair.onLight || pair.onDark,
        onDark: pair.onDark || pair.onLight,
      });
    }
  }

  return items.sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
}

function pickSurfaceUri(
  pair: OfficialSymbolVariantPair | undefined,
  surface: SymbolSurface
): string | undefined {
  if (!pair) return undefined;
  return pair[surface] || pair.onDark || pair.onLight || undefined;
}

function normalizeElementKey(element?: string | null): string {
  const norm = normalizeRitualSymbolKey(element);
  if (!norm) return '';
  const clean = norm.replace(/_light$/i, '').trim();
  if (ELEMENT_KEY_ALIASES[clean]) return ELEMENT_KEY_ALIASES[clean];
  for (const key of ['sangue', 'morte', 'conhecimento', 'energia', 'medo']) {
    if (clean.includes(key)) return key;
  }
  return '';
}

/**
 * Resolve o símbolo oficial em PNG otimizado de um Elemento Paranormal (ou Outro Lado/Geral).
 */
export function resolveElementSymbolUri(
  element?: string | null,
  surface: SymbolSurface = 'onDark'
): string | undefined {
  const key = normalizeElementKey(element);
  if (!key) return undefined;
  return pickSurfaceUri(BUNDLE.elements?.[key], surface);
}

/**
 * Resolve o símbolo oficial de um ritual respeitando prioridade estrita:
 * 1a. Referência selecionada da galeria oficial (`official:<seção>:<chave>`)
 * 1b. Imagem personalizada anexada pelo usuário (`data:image/...` validada <= 48KB)
 * 2. Símbolo oficial específico do ritual (ou invocação), considerando variante elemental
 * 3. Símbolo oficial real do Elemento Paranormal (fallback seguro)
 * 4. Nenhum (permite fallback SVG vetorial legado caso necessário)
 */
export function resolveOfficialRitualSymbol(
  input: {
    name?: string | null;
    element?: string | null;
    symbolImageUri?: string | null;
  },
  surface: SymbolSurface = 'onDark'
): ResolvedRitualSymbol {
  const parsedRef = parseOfficialSymbolRef(input.symbolImageUri);
  if (parsedRef) {
    const pair = BUNDLE[parsedRef.section]?.[parsedRef.key];
    const refUri = pickSurfaceUri(pair, surface);
    if (refUri) {
      return {
        uri: refUri,
        source:
          parsedRef.section === 'elements'
            ? 'official_element'
            : 'official_ritual',
        label:
          parsedRef.section === 'elements'
            ? 'SÍMBOLO ELEMENTAL'
            : 'SÍMBOLO DO RITUAL',
        matchedKey: parsedRef.key,
        isUserSelected: true,
        selectedRef: input.symbolImageUri!.trim(),
      };
    }
  }

  if (
    input.symbolImageUri &&
    validateRitualSymbolDataUri(input.symbolImageUri).valid
  ) {
    return {
      uri: input.symbolImageUri,
      source: 'custom',
      label: 'SÍMBOLO PERSONALIZADO',
      isUserSelected: true,
    };
  }

  const rawNorm = normalizeRitualSymbolKey(input.name);
  const canonicalName = RITUAL_SYMBOL_NAME_ALIASES[rawNorm] || rawNorm;
  const elKey = normalizeElementKey(input.element);

  if (canonicalName) {
    // 1. Chave qualificada por elemento (ex.: "amaldicoar arma:morte")
    if (elKey) {
      const qualifiedKey = `${canonicalName}:${elKey}`;
      const qualifiedPair = BUNDLE.rituals?.[qualifiedKey];
      const qualifiedUri = pickSurfaceUri(qualifiedPair, surface);
      if (qualifiedUri) {
        return {
          uri: qualifiedUri,
          source: 'official_ritual',
          label: 'SÍMBOLO DO RITUAL',
          matchedKey: qualifiedKey,
          isUserSelected: false,
        };
      }
    }

    // 2. Chave direta em rituais
    const ritualPair = BUNDLE.rituals?.[canonicalName];
    const ritualUri = pickSurfaceUri(ritualPair, surface);
    if (ritualUri) {
      return {
        uri: ritualUri,
        source: 'official_ritual',
        label: 'SÍMBOLO DO RITUAL',
        matchedKey: canonicalName,
        isUserSelected: false,
      };
    }

    // 3. Chave direta em invocações
    const invPair = BUNDLE.invocations?.[canonicalName];
    const invUri = pickSurfaceUri(invPair, surface);
    if (invUri) {
      return {
        uri: invUri,
        source: 'official_ritual',
        label: 'SÍMBOLO DO RITUAL',
        matchedKey: canonicalName,
        isUserSelected: false,
      };
    }
  }

  // 4. Fallback para o símbolo real do Elemento (ou Outro Lado quando variável/neutro)
  const fallbackElKey = elKey || 'outro_lado';
  const elementUri = pickSurfaceUri(BUNDLE.elements?.[fallbackElKey], surface);
  if (elementUri) {
    return {
      uri: elementUri,
      source: 'official_element',
      label: 'SÍMBOLO ELEMENTAL',
      matchedKey: fallbackElKey,
      isUserSelected: false,
    };
  }

  return {
    uri: undefined,
    source: 'none',
    label: 'SIGILO',
    isUserSelected: false,
  };
}

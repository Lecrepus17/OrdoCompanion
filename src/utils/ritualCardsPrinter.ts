import { Platform } from 'react-native';
import * as Print from 'expo-print';
import { CharacterAbility, CompendiumEntity } from '../types/compendium';
import { extractRitualUpgradeSection } from '../services/cardImage/cardDataExtractor';
import { resolveRecordTheme } from '../services/cardImage/themeRegistry';
import { renderElementalSigilSvgMarkup } from './ritualSymbolImage';
import {
  isValidRitualSymbolValue,
  resolveOfficialRitualSymbol,
} from './officialRitualSymbols';

export type RitualA4GridLayout = '2x2' | '2x3' | '3x3';
export type RitualA4VisualMode = 'print_light' | 'elemental_dark';

export interface RitualPrintSelectionItem {
  ritual: CompendiumEntity;
  copies?: number;
  /** `null` limpa explicitamente um símbolo salvo anteriormente para voltar ao automático */
  overrideSymbolUri?: string | null;
}

export interface ExpandedRitualCardSlot {
  slotIndex: number;
  copyNumber: number;
  totalCopies: number;
  ritual: CompendiumEntity;
  effectiveSymbolUri?: string;
}

export interface PaginatedRitualA4Result {
  gridLayout: RitualA4GridLayout;
  cols: number;
  rows: number;
  cardsPerPage: number;
  totalCards: number;
  totalPages: number;
  emptySlotsOnLastPage: number;
  pages: ExpandedRitualCardSlot[][];
}

export interface RitualA4BatchOptions {
  gridLayout?: RitualA4GridLayout;
  visualMode?: RitualA4VisualMode;
  showCutGuides?: boolean;
  title?: string;
}

export const RITUAL_GRID_SPECS: Record<
  RitualA4GridLayout,
  {
    cols: number;
    rows: number;
    cardsPerPage: number;
    label: string;
    shortLabel: string;
    dimensionsLabel: string;
  }
> = {
  '2x2': {
    cols: 2,
    rows: 2,
    cardsPerPage: 4,
    label: '2×2 (4 cartas/A4)',
    shortLabel: '4 / A4',
    dimensionsLabel: '~94×138mm • Ideal p/ textos longos',
  },
  '2x3': {
    cols: 2,
    rows: 3,
    cardsPerPage: 6,
    label: '2×3 (6 cartas/A4)',
    shortLabel: '6 / A4',
    dimensionsLabel: '~94×91mm • Compacto equilibrado',
  },
  '3x3': {
    cols: 3,
    rows: 3,
    cardsPerPage: 9,
    label: '3×3 (9 cartas/A4)',
    shortLabel: '9 / A4',
    dimensionsLabel: '~62×91mm • Poker (rituais curtos)',
  },
};

const CANONICAL_CIRCLE_PE: Record<number, number> = {
  1: 1,
  2: 3,
  3: 6,
  4: 10,
};

function escapeHtml(text?: string | number | null): string {
  if (text === null || text === undefined) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Converte uma habilidade manual do tipo 'ritual' da ficha do agente em um CompendiumEntity compatível
 * para impressão padronizada de Carta de Ritual junto com rituais oficiais ou homebrews.
 */
export function buildPrintableRitualFromAbility(
  ability: CharacterAbility,
  fallbackElement = 'Nenhum'
): CompendiumEntity {
  const desc = ability.description || '';
  const detectedElement =
    ['Sangue', 'Morte', 'Conhecimento', 'Energia', 'Medo'].find((el) =>
      new RegExp(`\\b${el}\\b`, 'i').test(`${ability.name} ${ability.originPage} ${desc}`)
    ) || fallbackElement;

  const circleMatch = `${ability.originPage} ${desc}`.match(/([1-4])[º°]?\s*c[íi]rculo/i);
  const circle = circleMatch ? parseInt(circleMatch[1], 10) : 1;

  return {
    id: `sheet_ritual_${ability.id}`,
    category: 'ritual',
    subCategory: `Ritual • ${circle}º Círculo`,
    name: ability.name || 'Ritual do Agente',
    bookId: 'custom',
    bookTitle: ability.originPage || 'Ficha do Agente',
    pageNumber: 1,
    element: detectedElement,
    circle,
    execution: 'Padrão',
    range: 'Variável',
    target: 'Veja texto',
    duration: 'Variável',
    resistance: 'Veja texto',
    summary: desc.slice(0, 120),
    description: desc || 'Ritual registrado manualmente na ficha do agente.',
    tags: ['Ritual', detectedElement],
    isCustom: true,
  };
}

/**
 * Empilha os rituais selecionados (e respectivas cópias) sequencialmente em páginas A4.
 * Conforme mais rituais são selecionados, novas folhas A4 são abertas automaticamente.
 */
export function paginateRitualCardsForA4(
  items: RitualPrintSelectionItem[],
  gridLayout: RitualA4GridLayout = '2x2'
): PaginatedRitualA4Result {
  const spec = RITUAL_GRID_SPECS[gridLayout] || RITUAL_GRID_SPECS['2x2'];
  const expanded: ExpandedRitualCardSlot[] = [];

  for (const entry of items || []) {
    if (!entry?.ritual) continue;
    const copies = Math.max(1, Math.min(20, Math.floor(entry.copies ?? 1)));
    const candidateSymbol =
      entry.overrideSymbolUri === null
        ? undefined
        : entry.overrideSymbolUri || entry.ritual.symbolImageUri;
    const validSymbol =
      candidateSymbol && isValidRitualSymbolValue(candidateSymbol)
        ? candidateSymbol
        : undefined;

    for (let c = 1; c <= copies; c++) {
      expanded.push({
        slotIndex: expanded.length,
        copyNumber: c,
        totalCopies: copies,
        ritual: entry.ritual,
        effectiveSymbolUri: validSymbol,
      });
    }
  }

  const pages: ExpandedRitualCardSlot[][] = [];
  for (let i = 0; i < expanded.length; i += spec.cardsPerPage) {
    pages.push(expanded.slice(i, i + spec.cardsPerPage));
  }

  const totalCards = expanded.length;
  const totalPages = pages.length;
  const lastPageCount = totalPages > 0 ? pages[totalPages - 1].length : 0;
  const emptySlotsOnLastPage =
    totalPages > 0 ? Math.max(0, spec.cardsPerPage - lastPageCount) : spec.cardsPerPage;

  return {
    gridLayout,
    cols: spec.cols,
    rows: spec.rows,
    cardsPerPage: spec.cardsPerPage,
    totalCards,
    totalPages,
    emptySlotsOnLastPage,
    pages,
  };
}

function computeAdaptiveTypography(
  ritual: CompendiumEntity,
  gridLayout: RitualA4GridLayout
): {
  namePt: number;
  elementPt: number;
  metaPt: number;
  descPt: number;
  advPt: number;
  microPt: number;
  hasAdvanced: boolean;
  topHeightPct: number;
} {
  const descLen = (ritual.description || ritual.summary || '').length;
  const advLen = (ritual.discente || '').length + (ritual.verdadeiro || '').length;
  const totalLen = descLen + advLen;
  const hasAdvanced = Boolean(
    (ritual.discente && ritual.discente.trim()) ||
      (ritual.verdadeiro && ritual.verdadeiro.trim())
  );

  // Se o ritual não tem Discente/Verdadeiro, dá mais área para Nome+Descrição+Símbolo
  const topHeightPct = hasAdvanced ? (advLen > 260 ? 54 : 58) : 76;

  if (gridLayout === '3x3') {
    const dense = totalLen > 420;
    const veryDense = totalLen > 700;
    return {
      namePt: (ritual.name || '').length > 20 ? 8.2 : 9.2,
      elementPt: 8.5,
      metaPt: veryDense ? 5.8 : 6.2,
      descPt: veryDense ? 6.0 : dense ? 6.5 : 7.1,
      advPt: veryDense ? 5.8 : dense ? 6.2 : 6.8,
      microPt: 5.5,
      hasAdvanced,
      topHeightPct,
    };
  }

  if (gridLayout === '2x3') {
    const dense = totalLen > 520;
    const veryDense = totalLen > 850;
    return {
      namePt: (ritual.name || '').length > 22 ? 9.5 : 10.8,
      elementPt: 10,
      metaPt: veryDense ? 6.6 : 7.1,
      descPt: veryDense ? 6.8 : dense ? 7.4 : 8.1,
      advPt: veryDense ? 6.6 : dense ? 7.1 : 7.7,
      microPt: 6.2,
      hasAdvanced,
      topHeightPct,
    };
  }

  // '2x2' (4 cartas grandes por A4 - formato Grimório/Tarot)
  const dense = totalLen > 750;
  const veryDense = totalLen > 1200;
  return {
    namePt: (ritual.name || '').length > 24 ? 11.5 : 13.2,
    elementPt: 11.8,
    metaPt: veryDense ? 7.5 : 8.2,
    descPt: veryDense ? 7.7 : dense ? 8.5 : 9.4,
    advPt: veryDense ? 7.5 : dense ? 8.2 : 8.9,
    microPt: 6.8,
    hasAdvanced,
    topHeightPct,
  };
}

function renderSingleRitualCardHtml(
  slot: ExpandedRitualCardSlot,
  gridLayout: RitualA4GridLayout,
  visualMode: RitualA4VisualMode,
  showCutGuides: boolean
): string {
  const { ritual, effectiveSymbolUri } = slot;
  const theme = resolveRecordTheme(ritual);
  const isLight = visualMode === 'print_light';

  const cardBg = isLight ? '#FFFFFF' : theme.colors.bgGradientStart;
  const wallColor = isLight ? '#0F172A' : theme.colors.borderColor;
  const accentColor = isLight ? theme.colors.primary : theme.colors.accent;
  const textMain = isLight ? '#09090B' : theme.colors.textColor;
  const textSub = isLight ? '#334155' : theme.colors.textSecondary;
  const textMuted = isLight ? '#64748B' : theme.colors.textMuted;
  const symbolBoxBg = isLight ? '#F8FAFC' : 'rgba(0,0,0,0.28)';

  const typo = computeAdaptiveTypography(ritual, gridLayout);
  const bottomHeightPct = 100 - typo.topHeightPct;

  const circleNum = ritual.circle || 1;
  const basePe = CANONICAL_CIRCLE_PE[circleNum] ?? 1;
  const circleHeader = `${circleNum}º CÍRCULO • ${basePe} PE`;

  const metaParts: string[] = [];
  if (ritual.execution) metaParts.push(`<b>Exec.:</b> ${escapeHtml(ritual.execution)}`);
  if (ritual.range) metaParts.push(`<b>Alcance:</b> ${escapeHtml(ritual.range)}`);
  if (ritual.target) metaParts.push(`<b>Alvo:</b> ${escapeHtml(ritual.target)}`);
  if (ritual.duration) metaParts.push(`<b>Duração:</b> ${escapeHtml(ritual.duration)}`);
  if (ritual.resistance && ritual.resistance.toLowerCase() !== 'nenhuma') {
    metaParts.push(`<b>Resist.:</b> ${escapeHtml(ritual.resistance)}`);
  }

  const rawDesc = (ritual.description || ritual.summary || 'Sem descrição cadastrada.').trim();
  const elementUpper = (
    ritual.element && ritual.element !== 'Nenhum' ? ritual.element : 'Paranormal'
  ).toUpperCase();

  const upgrades: Array<{ title: string; content: string }> = [];
  if (ritual.discente && ritual.discente.trim()) {
    const sec = extractRitualUpgradeSection('Discente', ritual.discente, '+2 PE', accentColor);
    upgrades.push({ title: sec.title, content: sec.content });
  }
  if (ritual.verdadeiro && ritual.verdadeiro.trim()) {
    const sec = extractRitualUpgradeSection('Verdadeiro', ritual.verdadeiro, '+5 PE', accentColor);
    upgrades.push({ title: sec.title, content: sec.content });
  }

  const resolvedSymbol = resolveOfficialRitualSymbol(
    {
      name: ritual.name,
      element: ritual.element,
      symbolImageUri: effectiveSymbolUri,
    },
    isLight ? 'onLight' : 'onDark'
  );
  const symbolUri = resolvedSymbol.uri;
  const sigilSvg = !symbolUri
    ? `<svg viewBox="0 0 200 200" class="ritual-sigil-svg" xmlns="http://www.w3.org/2000/svg">
        ${renderElementalSigilSvgMarkup(
          ritual.element,
          isLight ? '#0F172A' : theme.colors.textColor,
          accentColor,
          100,
          100,
          76
        )}
      </svg>`
    : '';
  const symbolCaptionText =
    resolvedSymbol.source === 'official_element'
      ? 'SÍMBOLO ELEMENTAL'
      : resolvedSymbol.source === 'none'
      ? 'SIGILO'
      : 'SÍMBOLO';

  return `
    <div class="card-slot ${showCutGuides ? 'with-cut-guide' : ''}">
      <div class="ritual-card" style="background:${cardBg}; border-color:${wallColor}; color:${textMain};">
        <!-- Metade Superior Bipartida: Esquerda (Nome + Descrição) | Direita (Elemento + Símbolo) -->
        <div class="card-top-split" style="height:${typo.topHeightPct}%; border-bottom-color:${wallColor};">
          <div class="card-left-col" style="border-right-color:${wallColor};">
            <!-- Caixa NOME -->
            <div class="cell-name" style="border-bottom-color:${wallColor};">
              <div class="accent-bar" style="background:${accentColor};"></div>
              <div class="micro-label" style="font-size:${typo.microPt}pt; color:${textMuted};">
                ${escapeHtml(circleHeader)}
              </div>
              <div class="ritual-title" style="font-size:${typo.namePt}pt; color:${textMain};">
                ${escapeHtml(ritual.name)}
              </div>
            </div>

            <!-- Caixa DESCRIÇÃO -->
            <div class="cell-desc">
              <div class="micro-label" style="font-size:${typo.microPt}pt; color:${accentColor};">
                DESCRIÇÃO
              </div>
              ${
                metaParts.length > 0
                  ? `<div class="ritual-meta" style="font-size:${typo.metaPt}pt; color:${textSub}; border-bottom-color:${wallColor};">
                      ${metaParts.join(' • ')}
                    </div>`
                  : ''
              }
              <div class="ritual-desc-text" style="font-size:${typo.descPt}pt; color:${textMain};">
                ${escapeHtml(rawDesc)}
              </div>
            </div>
          </div>

          <!-- Coluna Direita: ELEMENTO & SÍMBOLO -->
          <div class="card-right-col">
            <div class="accent-bar" style="background:${accentColor};"></div>
            <div class="element-header">
              <div class="micro-label" style="font-size:${typo.microPt}pt; color:${textMuted};">
                ELEMENTO
              </div>
              <div class="element-title" style="font-size:${typo.elementPt}pt; color:${accentColor};">
                ${escapeHtml(elementUpper)}
              </div>
            </div>

            <div class="symbol-box" style="background:${symbolBoxBg}; border-color:${wallColor};">
              ${
                symbolUri
                  ? `<img src="${escapeHtml(symbolUri)}" alt="Símbolo de ${escapeHtml(ritual.name)}" class="ritual-symbol-img" />`
                  : sigilSvg
              }
            </div>

            <div class="micro-label symbol-caption" style="font-size:${typo.microPt}pt; color:${textMuted};">
              ${symbolCaptionText}
            </div>
          </div>
        </div>

        <!-- Metade Inferior (100% Largura): AVANÇADOS -->
        <div class="cell-advanced" style="height:${bottomHeightPct}%;">
          <div class="adv-header-row">
            <span class="micro-label" style="font-size:${typo.microPt}pt; color:${accentColor};">AVANÇADOS</span>
            <span class="micro-source" style="font-size:${Math.max(5.2, typo.microPt - 0.4)}pt; color:${textMuted};">
              ${escapeHtml(ritual.bookTitle || 'Ordo Companion')}${ritual.pageNumber ? ` • p.${ritual.pageNumber}` : ''}
            </span>
          </div>
          ${
            upgrades.length > 0
              ? `<div class="adv-list">
                  ${upgrades
                    .map(
                      (up) => `
                    <div class="adv-item" style="font-size:${typo.advPt}pt; color:${textSub};">
                      <span class="adv-tier-title" style="color:${accentColor};">${escapeHtml(up.title)}:</span>
                      <span>${escapeHtml(up.content)}</span>
                    </div>`
                    )
                    .join('')}
                </div>`
              : `<div class="adv-empty" style="font-size:${typo.advPt}pt; color:${textMuted};">
                  Sem formas Discente ou Verdadeiro registradas.
                </div>`
          }
        </div>
      </div>
    </div>
  `.trim();
}

/**
 * Gera o documento HTML completo com paginação A4 automática para impressão ou exportação em PDF.
 */
export function generateRitualCardsA4Html(
  items: RitualPrintSelectionItem[],
  options: RitualA4BatchOptions = {}
): string {
  const gridLayout = options.gridLayout || '2x2';
  const visualMode = options.visualMode || 'print_light';
  const showCutGuides = options.showCutGuides !== false;
  const docTitle = options.title || 'Cartas de Rituais - Ordo Companion';

  const paginated = paginateRitualCardsForA4(items, gridLayout);
  if (paginated.totalCards === 0) return '';

  const pagesHtml = paginated.pages
    .map((pageSlots, pageIdx) => {
      const isLastPage = pageIdx === paginated.pages.length - 1;
      const cardsHtml = pageSlots
        .map((slot) =>
          renderSingleRitualCardHtml(slot, gridLayout, visualMode, showCutGuides)
        )
        .join('\n');

      // Preenche slots restantes com células invisíveis para manter dimensões idênticas na última folha A4
      const placeholdersHtml = Array.from({ length: paginated.emptySlotsOnLastPage })
        .map(() => '<div class="card-slot-placeholder"></div>')
        .join('');

      return `
        <section class="a4-page ${isLastPage ? 'last-a4-page' : ''}" data-page="${pageIdx + 1}">
          <div class="a4-cards-grid" style="grid-template-columns: repeat(${paginated.cols}, minmax(0, 1fr)); grid-template-rows: repeat(${paginated.rows}, minmax(0, 1fr));">
            ${cardsHtml}
            ${isLastPage ? placeholdersHtml : ''}
          </div>
          <footer class="a4-footer">
            <span>ORDO COMPANION • CARTAS DE RITUAIS (${escapeHtml(RITUAL_GRID_SPECS[gridLayout].label)})</span>
            <span>Folha ${pageIdx + 1} de ${paginated.totalPages} • ${paginated.totalCards} carta(s)</span>
          </footer>
        </section>
      `;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <title>${escapeHtml(docTitle)}</title>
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
    html, body {
      margin: 0;
      padding: 0;
      background: #1E293B;
      font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif;
    }
    body {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 16px;
      padding: 16px 0;
    }
    .a4-page {
      width: 210mm;
      height: 297mm;
      padding: 7.5mm 8mm 6mm 8mm;
      background: #FFFFFF;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45);
      overflow: hidden;
    }
    .a4-cards-grid {
      display: grid;
      width: 100%;
      height: 277.5mm;
      gap: 3.2mm;
    }
    .a4-footer {
      height: 4.5mm;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 7pt;
      font-weight: 700;
      color: #64748B;
      letter-spacing: 0.4px;
      padding: 0 1mm;
    }
    .card-slot {
      width: 100%;
      height: 100%;
      min-width: 0;
      min-height: 0;
      padding: 0.8mm;
    }
    .card-slot.with-cut-guide {
      outline: 0.3mm dashed #94A3B8;
      outline-offset: 0.6mm;
    }
    .card-slot-placeholder {
      width: 100%;
      height: 100%;
    }
    .ritual-card {
      width: 100%;
      height: 100%;
      border-style: solid;
      border-width: 0.75mm;
      border-radius: 1.6mm;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .card-top-split {
      display: flex;
      flex-direction: row;
      width: 100%;
      min-height: 0;
      border-bottom-style: solid;
      border-bottom-width: 0.65mm;
    }
    .card-left-col {
      width: 56%;
      height: 100%;
      display: flex;
      flex-direction: column;
      min-width: 0;
      min-height: 0;
      border-right-style: solid;
      border-right-width: 0.65mm;
    }
    .card-right-col {
      width: 44%;
      height: 100%;
      padding: 2mm 1.8mm 1.6mm 1.8mm;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      position: relative;
      min-width: 0;
      min-height: 0;
    }
    .accent-bar {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      height: 1mm;
    }
    .cell-name {
      padding: 2.1mm 2.2mm 1.6mm 2.2mm;
      border-bottom-style: solid;
      border-bottom-width: 0.65mm;
      position: relative;
      flex-shrink: 0;
    }
    .micro-label {
      font-weight: 900;
      letter-spacing: 0.6px;
      text-transform: uppercase;
      line-height: 1.15;
    }
    .ritual-title {
      font-weight: 900;
      line-height: 1.12;
      margin-top: 0.4mm;
      word-break: break-word;
    }
    .cell-desc {
      padding: 1.6mm 2.2mm 1.8mm 2.2mm;
      flex: 1;
      display: flex;
      flex-direction: column;
      min-height: 0;
      overflow: hidden;
    }
    .ritual-meta {
      line-height: 1.24;
      padding-bottom: 1mm;
      margin-top: 0.5mm;
      margin-bottom: 1mm;
      border-bottom-width: 0.25mm;
      border-bottom-style: solid;
      flex-shrink: 0;
    }
    .ritual-desc-text {
      line-height: 1.26;
      overflow: hidden;
      white-space: pre-line;
      word-break: break-word;
    }
    .element-header {
      text-align: center;
      width: 100%;
      margin-top: 0.4mm;
      flex-shrink: 0;
    }
    .element-title {
      font-weight: 900;
      letter-spacing: 0.5px;
      line-height: 1.15;
      margin-top: 0.3mm;
      word-break: break-word;
    }
    .symbol-box {
      width: 88%;
      flex: 1;
      max-height: 72%;
      margin: 1.2mm 0;
      border-width: 0.28mm;
      border-style: solid;
      border-radius: 1.5mm;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 1.2mm;
      overflow: hidden;
    }
    .ritual-symbol-img {
      max-width: 100%;
      max-height: 100%;
      object-fit: contain;
      display: block;
    }
    .ritual-sigil-svg {
      width: 90%;
      height: 90%;
      max-width: 100%;
      max-height: 100%;
      display: block;
    }
    .symbol-caption {
      text-align: center;
      flex-shrink: 0;
    }
    .cell-advanced {
      width: 100%;
      padding: 1.6mm 2.2mm 1.8mm 2.2mm;
      display: flex;
      flex-direction: column;
      min-height: 0;
      overflow: hidden;
    }
    .adv-header-row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      margin-bottom: 0.8mm;
      flex-shrink: 0;
    }
    .micro-source {
      font-weight: 700;
      opacity: 0.85;
    }
    .adv-list {
      display: flex;
      flex-direction: column;
      gap: 0.9mm;
      overflow: hidden;
    }
    .adv-item {
      line-height: 1.24;
      word-break: break-word;
    }
    .adv-tier-title {
      font-weight: 900;
    }
    .adv-empty {
      font-style: italic;
      margin-top: 0.6mm;
    }

    @media print {
      html, body {
        background: #FFFFFF !important;
        padding: 0 !important;
        gap: 0 !important;
      }
      .a4-page {
        box-shadow: none !important;
        page-break-after: always !important;
        break-after: page !important;
      }
      .last-a4-page {
        page-break-after: avoid !important;
        break-after: avoid !important;
      }
    }
  </style>
</head>
<body>
  ${pagesHtml}
</body>
</html>`.trim();
}

/**
 * Executa a impressão das folhas A4 de cartas de rituais no Android/iOS (expo-print)
 * ou no navegador Desktop/PWA (iframe oculto com fallback de nova aba).
 */
export async function printRitualCardsA4(
  items: RitualPrintSelectionItem[],
  options: RitualA4BatchOptions = {}
): Promise<void> {
  const html = generateRitualCardsA4Html(items, options);
  if (!html) return;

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
        throw new Error('Não foi possível inicializar iframe de impressão A4');
      }

      doc.open();
      doc.write(html);
      doc.close();

      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setTimeout(() => {
          try {
            if (iframe.parentNode) {
              iframe.parentNode.removeChild(iframe);
            }
          } catch {}
        }, 3000);
      }, 450);
    } catch (err) {
      console.warn('[ritualCardsPrinter] Fallback para nova aba de impressão:', err);
      openRitualCardsA4Tab(items, options);
    }
  } else {
    await Print.printAsync({ html });
  }
}

/**
 * Abre as folhas A4 prontas para recorte/PDF em uma nova aba do navegador (Web/Desktop PWA).
 */
export function openRitualCardsA4Tab(
  items: RitualPrintSelectionItem[],
  options: RitualA4BatchOptions = {}
): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    void printRitualCardsA4(items, options);
    return;
  }

  const html = generateRitualCardsA4Html(items, options);
  if (!html) return;

  const printWindow = window.open('', '_blank', 'noopener,noreferrer');
  if (printWindow && printWindow.document) {
    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
  }
}

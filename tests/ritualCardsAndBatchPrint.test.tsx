import './setup';
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { CompendiumEntity } from '../src/types/compendium';
import {
  compressNativeRitualSymbolUri,
  formatRitualSymbolSizeKb,
  MAX_RITUAL_SYMBOL_BYTES,
  renderElementalSigilSvgMarkup,
  validateRitualSymbolDataUri,
} from '../src/utils/ritualSymbolImage';
import {
  buildOfficialSymbolRef,
  getOfficialSymbolLabelByRef,
  isValidOfficialSymbolRef,
  isValidRitualSymbolValue,
  listOfficialRitualSymbols,
  OFFICIAL_RITUAL_SYMBOLS_STATS,
  parseOfficialSymbolRef,
  resolveElementSymbolUri,
  resolveOfficialRitualSymbol,
} from '../src/utils/officialRitualSymbols';
import {
  extractRecordCardData,
  extractRitualUpgradeSection,
} from '../src/services/cardImage/cardDataExtractor';
import { normalizeRecordCardData } from '../src/services/cardImage/cardExportService';
import { generateCardSvg } from '../src/services/cardImage/svgCardRenderer';
import { resolveRecordTheme } from '../src/services/cardImage/themeRegistry';
import {
  buildPrintableRitualFromAbility,
  generateRitualCardsA4Html,
  paginateRitualCardsForA4,
  printRitualCardsA4,
} from '../src/utils/ritualCardsPrinter';
import { RecordImageCard } from '../src/components/cardImage/RecordImageCard';
import { RecordImageExportModal } from '../src/components/cardImage/RecordImageExportModal';
import { RitualCardsBatchPrintModal } from '../src/components/RitualCardsBatchPrintModal';
import { RitualSymbolPickerModal } from '../src/components/RitualSymbolPickerModal';
import { changeInputText, cleanup, fireClick, renderWithProviders } from './frontendTestUtils';
import { setMobilePlatform } from './setup';

const TINY_PNG_DATA_URI =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

function makeRitual(index: number, overrides: Partial<CompendiumEntity> = {}): CompendiumEntity {
  const elements = ['Sangue', 'Morte', 'Conhecimento', 'Energia', 'Medo'];
  const el = elements[index % elements.length];
  return {
    id: `rit_test_${index}`,
    name: `Ritual de Teste ${index}`,
    category: 'ritual',
    subCategory: 'Ritual • 2º Círculo',
    bookId: 'custom',
    bookTitle: 'Grimório Pessoal',
    pageNumber: index,
    element: el,
    circle: 2,
    execution: 'Padrão',
    range: 'Curto',
    target: '1 ser',
    duration: 'Cena',
    resistance: 'Vontade reduz à metade',
    summary: `Resumo do ritual ${index}.`,
    description: `Descrição tática do ritual ${index} canalizando ${el}.`,
    discente: '(+3 PE, requer 2º círculo): aumenta o dano em +2d6.',
    verdadeiro: '(+7 PE, requer 3º círculo e afinidade): afeta todos os inimigos em alcance curto.',
    tags: ['Ritual', el],
    isCustom: true,
    ...overrides,
  };
}

describe('SOL-MEL-007: Cartas de Rituais Padronizadas, Símbolos (<=48KB) & Impressão em Lote A4', () => {
  beforeEach(async () => {
    await cleanup();
  });

  afterEach(async () => {
    await cleanup();
    setMobilePlatform('web');
  });

  it('1. Valida Data URI de símbolo de ritual (<= 48KB), rejeita excesso e gera sigilos vetoriais dos 5 elementos', async () => {
    const valid = validateRitualSymbolDataUri(TINY_PNG_DATA_URI);
    assert.equal(valid.valid, true);
    assert.ok(valid.bytes > 0 && valid.bytes <= MAX_RITUAL_SYMBOL_BYTES);
    assert.equal(formatRitualSymbolSizeKb(TINY_PNG_DATA_URI), '1 KB');

    const invalidMime = validateRitualSymbolDataUri('https://example.com/simbolo.png');
    assert.equal(invalidMime.valid, false);

    // Payload > 48KB deve ser barrado para proteger o CursorWindow do AsyncStorage no Android
    const oversizedBase64 = 'A'.repeat(Math.ceil((MAX_RITUAL_SYMBOL_BYTES + 2048) * 1.37));
    const oversized = validateRitualSymbolDataUri(`data:image/jpeg;base64,${oversizedBase64}`);
    assert.equal(oversized.valid, false);
    assert.match(oversized.reason || '', /48KB/);

    // Compressão nativa simulada via manipulateAsync
    const compressed = await compressNativeRitualSymbolUri('file:///tmp/raw_symbol.png', {
      manipulator: {
        SaveFormat: { JPEG: 'jpeg' },
        manipulateAsync: async () => ({
          base64: TINY_PNG_DATA_URI.split(',')[1],
          uri: 'file:///tmp/out.jpg',
        }),
      },
    });
    assert.equal(compressed.ok, true);
    assert.ok(compressed.dataUri?.startsWith('data:image/jpeg;base64,'));

    for (const el of ['Sangue', 'Morte', 'Conhecimento', 'Energia', 'Medo', 'Nenhum']) {
      const sigil = renderElementalSigilSvgMarkup(el, '#111827', '#DC2626');
      assert.ok(sigil.includes('<circle'));
    }
  });

  it('2. Extrai custos canônicos reais de Discente/Verdadeiro e preserva symbolImageUri/avatarUri na normalização', () => {
    const rit = makeRitual(1, {
      symbolImageUri: TINY_PNG_DATA_URI,
      discente: '(+3 PE): muda a execução para reação.',
      verdadeiro: '(+7 PE, requer 3º círculo): dobra a área.',
    });

    const cardData = extractRecordCardData(rit);
    assert.equal(cardData.symbolImageUri, TINY_PNG_DATA_URI);
    assert.equal(cardData.ritualMeta?.circleLabel, '2º Círculo');
    assert.equal(cardData.ritualMeta?.costLabel, '3 PE');
    assert.equal(cardData.extraSections?.[0]?.title, 'Discente (+3 PE)');
    assert.equal(cardData.extraSections?.[0]?.content, 'muda a execução para reação.');
    assert.equal(cardData.extraSections?.[1]?.title, 'Verdadeiro (+7 PE, requer 3º círculo)');

    // Quando não há prefixo "(+X PE)" no texto, mantém fallback canônico (+2 PE / +5 PE)
    const fallbackSec = extractRitualUpgradeSection(
      'Discente',
      'O alvo ganha +2 em ataques.',
      '+2 PE',
      '#38BDF8'
    );
    assert.equal(fallbackSec.title, 'Discente (+2 PE)');

    // normalizeRecordCardData não pode mais descartar avatarUri nem symbolImageUri
    const normalized = normalizeRecordCardData({
      ...cardData,
      avatarUri: TINY_PNG_DATA_URI,
      customBgImageUri: TINY_PNG_DATA_URI,
    });
    assert.equal(normalized.avatarUri, TINY_PNG_DATA_URI);
    assert.equal(normalized.symbolImageUri, TINY_PNG_DATA_URI);
    assert.equal(normalized.customBgImageUri, TINY_PNG_DATA_URI);
    assert.equal(normalized.ritualMeta?.costLabel, '3 PE');
  });

  it('3. Renderiza layout padronizado de Carta de Ritual (esboço bipartido) em SVG e React Native', async () => {
    const ritWithImg = makeRitual(2, {
      name: 'Hemofagia Ritualística',
      element: 'Sangue',
      symbolImageUri: TINY_PNG_DATA_URI,
    });
    const data = extractRecordCardData(ritWithImg);
    const theme = resolveRecordTheme(ritWithImg);

    const svgLight = generateCardSvg(data, theme, {
      layoutPreset: 'ritual_card',
      printFriendlyLight: true,
      customBgImageUri: TINY_PNG_DATA_URI,
    });
    assert.ok(svgLight.includes('id="ritual-cell-name"'));
    assert.ok(svgLight.includes('id="ritual-cell-description"'));
    assert.ok(svgLight.includes('id="ritual-cell-element-symbol"'));
    assert.ok(svgLight.includes('id="ritual-cell-advanced"'));
    assert.ok(svgLight.includes('Hemofagia') && svgLight.includes('Ritualística'));
    assert.ok(svgLight.includes('SANGUE'));
    assert.ok(svgLight.includes('SÍMBOLO DO RITUAL'));
    assert.ok(svgLight.includes(TINY_PNG_DATA_URI));

    // Sem imagem própria deve renderizar o sigilo vetorial do elemento
    const ritNoImg = makeRitual(3, { element: 'Conhecimento', symbolImageUri: undefined });
    const svgAutoSigil = generateCardSvg(extractRecordCardData(ritNoImg), resolveRecordTheme(ritNoImg), {
      layoutPreset: 'ritual_card',
    });
    assert.ok(svgAutoSigil.includes('SIGILO ELEMENTAL'));
    assert.ok(svgAutoSigil.includes('CONHECIMENTO'));

    // Componente React Native no preset ritual_card
    const { getByText, getByTestId } = await renderWithProviders(
      <RecordImageCard
        data={data}
        theme={theme}
        layoutPreset="ritual_card"
        printFriendlyLight={true}
      />
    );
    assert.ok(getByTestId('record-image-card-preview'));
    assert.ok(getByTestId('ritual-card-custom-symbol-image'));
    assert.ok(getByText('Hemofagia Ritualística'));
    assert.ok(getByText('DESCRIÇÃO'));
    assert.ok(getByText('ELEMENTO'));
    assert.ok(getByText('AVANÇADOS'));
  });

  it('4. Empilha múltiplos rituais em páginas A4 (2x2, 2x3 e 3x3) abrindo novas folhas conforme seleção cresce', async () => {
    const nineRituals = Array.from({ length: 9 }, (_, idx) => ({
      ritual: makeRitual(idx + 1, {
        symbolImageUri: idx === 0 ? TINY_PNG_DATA_URI : undefined,
      }),
      copies: idx === 0 ? 2 : 1, // 10 cartas no total
    }));

    // Grade 2x2 (4 por A4): 10 cartas -> 3 folhas A4 (4 + 4 + 2, sobrando 2 slots na última)
    const p2x2 = paginateRitualCardsForA4(nineRituals, '2x2');
    assert.equal(p2x2.cardsPerPage, 4);
    assert.equal(p2x2.totalCards, 10);
    assert.equal(p2x2.totalPages, 3);
    assert.equal(p2x2.pages[0].length, 4);
    assert.equal(p2x2.pages[1].length, 4);
    assert.equal(p2x2.pages[2].length, 2);
    assert.equal(p2x2.emptySlotsOnLastPage, 2);

    // Grade 2x3 (6 por A4): 10 cartas -> 2 folhas A4 (6 + 4)
    const p2x3 = paginateRitualCardsForA4(nineRituals, '2x3');
    assert.equal(p2x3.cardsPerPage, 6);
    assert.equal(p2x3.totalPages, 2);

    // Grade 3x3 (9 por A4): 10 cartas -> 2 folhas A4 (9 + 1)
    const p3x3 = paginateRitualCardsForA4(nineRituals, '3x3');
    assert.equal(p3x3.cardsPerPage, 9);
    assert.equal(p3x3.totalPages, 2);

    const html = generateRitualCardsA4Html(nineRituals, {
      gridLayout: '2x2',
      visualMode: 'print_light',
      showCutGuides: true,
    });
    assert.ok(html.includes('@page'));
    assert.ok(html.includes('size: A4 portrait'));
    assert.ok(html.includes('data-page="1"'));
    assert.ok(html.includes('data-page="2"'));
    assert.ok(html.includes('data-page="3"'));
    assert.ok(html.includes('Folha 3 de 3 • 10 carta(s)'));
    assert.ok(html.includes('class="ritual-symbol-img"'));
    assert.ok(html.includes('SÍMBOLO ELEMENTAL'));

    // Conversão de ritual manual da ficha do agente
    const manualRitual = buildPrintableRitualFromAbility(
      {
        id: 'ab_manual_1',
        name: 'Selo de Cinzas',
        cost: '3 PE',
        originPage: '2º Círculo • Morte',
        description: 'Cria uma barreira entrópica ao redor do conjurador.',
        type: 'ritual',
      },
      'Morte'
    );
    assert.equal(manualRitual.category, 'ritual');
    assert.equal(manualRitual.element, 'Morte');
    assert.equal(manualRitual.circle, 2);

    // Execução segura no Android APK via expo-print sem acessar window/document
    setMobilePlatform('android');
    await assert.doesNotReject(async () => {
      await printRitualCardsA4([{ ritual: manualRitual, copies: 1 }]);
    });
  });

  it('5. RitualCardsBatchPrintModal e RecordImageExportModal permitem alternar layout e empilhar cartas nas folhas A4', async () => {
    const customRituals = Array.from({ length: 5 }, (_, idx) =>
      makeRitual(idx + 1, { id: `custom_batch_rit_${idx + 1}` })
    );

    // 5.1 RecordImageExportModal inicia no preset Carta de Ritual para rituais e permite alternar
    const exportModal = await renderWithProviders(
      <RecordImageExportModal
        visible={true}
        target={customRituals[0]}
        onClose={() => {}}
      />
    );
    assert.ok(exportModal.getByTestId('preset-btn-ritual-card'));
    assert.ok(exportModal.getByTestId('preset-btn-standard-card'));
    assert.ok(exportModal.getByTestId('toggle-ritual-print-light'));
    assert.ok(exportModal.getByTestId('btn-modal-open-a4-batch'));
    await fireClick(exportModal.getByTestId('toggle-ritual-print-light'));
    await fireClick(exportModal.getByTestId('preset-btn-standard-card'));
    await cleanup();

    // 5.2 RitualCardsBatchPrintModal empilha cartas dinamicamente em folhas A4 conforme selecionadas
    const batchModal = await renderWithProviders(
      <RitualCardsBatchPrintModal
        visible={true}
        onClose={() => {}}
        initialSelectedIds={['custom_batch_rit_1', 'custom_batch_rit_2', 'custom_batch_rit_3', 'custom_batch_rit_4']}
        extraRituals={customRituals}
        contextTitle="Grimório do Ocultista"
      />
    );

    // 4 cartas selecionadas inicialmente na grade 2x2 -> 1 folha A4 cheia
    assert.ok(batchModal.getByTestId('a4-page-indicator-1'));
    assert.equal(batchModal.queryByTestId('a4-page-indicator-2'), null);
    assert.match(
      String(batchModal.getByTestId('batch-a4-summary-text').textContent || ''),
      /4.*carta.*1.*folha A4/i
    );

    // Ao selecionar o 5º ritual, deve empilhar automaticamente abrindo a Folha A4 #2!
    await fireClick(batchModal.getByTestId('batch-ritual-toggle-custom_batch_rit_5'));
    assert.ok(batchModal.getByTestId('a4-page-indicator-2'));
    assert.match(
      String(batchModal.getByTestId('batch-a4-summary-text').textContent || ''),
      /5.*cartas.*2.*folhas A4/i
    );

    // Trocar grade para 2x3 (6 por A4) reagrupa as 5 cartas de volta em 1 única folha A4
    await fireClick(batchModal.getByTestId('batch-grid-2x3'));
    assert.equal(batchModal.queryByTestId('a4-page-indicator-2'), null);
  });

  it('6. Resolve símbolos reais oficiais (rituais exatos, apelidos, Amaldiçoar Arma, onLight vs onDark e fallback elemental)', async () => {
    assert.ok(OFFICIAL_RITUAL_SYMBOLS_STATS.elementsCount >= 5);
    assert.ok(OFFICIAL_RITUAL_SYMBOLS_STATS.ritualsCount >= 55);

    // 6.1 Rituais exatos (onLight vs onDark distintos e válidos <= 48KB)
    for (const rName of ['Armadura de Sangue', 'Cicatrização', 'Cinerária', 'Velocidade Mortal']) {
      const light = resolveOfficialRitualSymbol({ name: rName, element: 'Sangue' }, 'onLight');
      const dark = resolveOfficialRitualSymbol({ name: rName, element: 'Sangue' }, 'onDark');
      assert.equal(light.source, 'official_ritual', `${rName} deve resolver como official_ritual`);
      assert.equal(dark.source, 'official_ritual');
      assert.ok(light.uri && validateRitualSymbolDataUri(light.uri).valid);
      assert.ok(dark.uri && validateRitualSymbolDataUri(dark.uri).valid);
      assert.notEqual(light.uri, dark.uri, `${rName} deve diferenciar onLight e onDark`);
    }

    // 6.2 Aliases e variações de nome do Drive vs Compêndio
    for (const aliasName of [
      'Aprimorar Físico',
      'Aprimorar Mente',
      'Consumir Manancial',
      'Ouvir os Sussurros',
      'Controle Mental',
      'Ligação Telepática',
      'Vínculo de Sangue',
    ]) {
      const res = resolveOfficialRitualSymbol({ name: aliasName, element: 'Conhecimento' }, 'onLight');
      assert.equal(res.source, 'official_ritual', `Alias "${aliasName}" deve resolver símbolo próprio`);
      assert.ok(res.uri && validateRitualSymbolDataUri(res.uri).valid);
    }

    // 6.3 Chave qualificada por elemento (Amaldiçoar Arma Sangue vs Morte)
    const armaSangue = resolveOfficialRitualSymbol(
      { name: 'Amaldiçoar Arma', element: 'Sangue' },
      'onLight'
    );
    const armaMorte = resolveOfficialRitualSymbol(
      { name: 'Amaldiçoar Arma', element: 'Morte' },
      'onLight'
    );
    assert.equal(armaSangue.source, 'official_ritual');
    assert.equal(armaMorte.source, 'official_ritual');
    assert.notEqual(armaSangue.uri, armaMorte.uri);

    // 6.4 Fallback oficial do Elemento para ritual sem símbolo específico
    const unmapped = resolveOfficialRitualSymbol(
      { name: 'Ritual Homebrew Inexistente', element: 'Energia' },
      'onDark'
    );
    assert.equal(unmapped.source, 'official_element');
    assert.equal(unmapped.uri, resolveElementSymbolUri('Energia', 'onDark'));

    // 6.5 Prioridade absoluta de imagem personalizada anexada sobre o oficial
    const customOverride = resolveOfficialRitualSymbol(
      { name: 'Cicatrização', element: 'Morte', symbolImageUri: TINY_PNG_DATA_URI },
      'onLight'
    );
    assert.equal(customOverride.source, 'custom');
    assert.equal(customOverride.uri, TINY_PNG_DATA_URI);

    // 6.6 Preview React Native sem custom symbol renderiza símbolo oficial real
    const officialRit = makeRitual(10, {
      name: 'Cicatrização',
      element: 'Morte',
      symbolImageUri: undefined,
    });
    const { getByTestId } = await renderWithProviders(
      <RecordImageCard
        data={extractRecordCardData(officialRit)}
        theme={resolveRecordTheme(officialRit)}
        layoutPreset="ritual_card"
        printFriendlyLight={true}
      />
    );
    assert.ok(getByTestId('ritual-card-official-symbol-image'));
  });

  it('7. Galeria de símbolos (official: refs, busca sem acento, troca de abas e adaptação onLight/onDark)', async () => {
    const refVinculo2 = buildOfficialSymbolRef('rituals', 'vinculo de sangue 2');
    const refTransc = buildOfficialSymbolRef('elements', 'transcendencia');
    assert.equal(refVinculo2, 'official:rituals:vinculo de sangue 2');
    assert.deepEqual(parseOfficialSymbolRef(refVinculo2), {
      section: 'rituals',
      key: 'vinculo de sangue 2',
    });
    assert.equal(isValidOfficialSymbolRef(refVinculo2), true);
    assert.equal(isValidOfficialSymbolRef('official:rituals:nao_existe'), false);
    assert.equal(isValidRitualSymbolValue(refTransc), true);
    assert.equal(isValidRitualSymbolValue(TINY_PNG_DATA_URI), true);
    assert.equal(getOfficialSymbolLabelByRef(refVinculo2), 'Vínculo de Sangue 2');
    assert.equal(getOfficialSymbolLabelByRef(refTransc), 'Transcendência');

    // Catálogo completo (deduplicando chave genérica de amaldiçoar arma)
    const allCatalog = listOfficialRitualSymbols();
    assert.ok(allCatalog.length >= 70);
    assert.equal(allCatalog.some((i) => i.key === 'amaldicoar arma'), false);
    assert.equal(allCatalog.some((i) => i.key === 'amaldicoar arma:sangue'), true);

    // Resolve referência official: com adaptação onLight vs onDark
    const resLight = resolveOfficialRitualSymbol(
      { name: 'Ritual Homebrew Qualquer', element: 'Sangue', symbolImageUri: refVinculo2 },
      'onLight'
    );
    const resDark = resolveOfficialRitualSymbol(
      { name: 'Ritual Homebrew Qualquer', element: 'Sangue', symbolImageUri: refVinculo2 },
      'onDark'
    );
    assert.equal(resLight.source, 'official_ritual');
    assert.equal(resLight.isUserSelected, true);
    assert.equal(resLight.selectedRef, refVinculo2);
    assert.notEqual(resLight.uri, resDark.uri);

    // Preservação em extractRecordCardData + SVG + impressão A4
    const homebrewWithGalleryRef = makeRitual(11, {
      name: 'Ritual da Transcendência',
      element: 'Medo',
      symbolImageUri: refTransc,
    });
    const cardData = extractRecordCardData(homebrewWithGalleryRef);
    assert.equal(cardData.symbolImageUri, refTransc);

    const svgLight = generateCardSvg(cardData, resolveRecordTheme(homebrewWithGalleryRef), {
      layoutPreset: 'ritual_card',
      printFriendlyLight: true,
    });
    assert.ok(svgLight.includes(resLight.uri ? 'data:image/png;base64,' : ''));
    const transcLight = resolveOfficialRitualSymbol(
      { symbolImageUri: refTransc },
      'onLight'
    ).uri!;
    const transcDark = resolveOfficialRitualSymbol(
      { symbolImageUri: refTransc },
      'onDark'
    ).uri!;
    assert.ok(svgLight.includes(transcLight));

    const htmlLight = generateRitualCardsA4Html(
      [{ ritual: homebrewWithGalleryRef, copies: 1 }],
      { visualMode: 'print_light' }
    );
    const htmlDark = generateRitualCardsA4Html(
      [{ ritual: homebrewWithGalleryRef, copies: 1 }],
      { visualMode: 'elemental_dark' }
    );
    assert.ok(htmlLight.includes(transcLight));
    assert.ok(htmlDark.includes(transcDark));

    // UI do RitualSymbolPickerModal: abas, busca sem acento, seleção e reset automático
    const selectedValues: Array<string | undefined> = [];
    let closedCount = 0;
    const picker = await renderWithProviders(
      <RitualSymbolPickerModal
        visible={true}
        onClose={() => {
          closedCount += 1;
        }}
        currentValue={refVinculo2}
        ritualName="Ritual Homebrew"
        ritualElement="Sangue"
        onSelectSymbol={(val) => {
          selectedValues.push(val);
        }}
      />
    );

    assert.ok(picker.getByTestId('ritual-symbol-picker-modal'));
    assert.ok(picker.getByTestId('symbol-picker-upload-btn'));
    assert.ok(picker.getByTestId('symbol-picker-reset-auto-btn'));

    // Busca sem acento encontra "Cinerária"
    await changeInputText(
      picker.getByTestId('symbol-picker-search-input') as HTMLInputElement,
      'cineraria'
    );
    assert.ok(picker.getByTestId('symbol-picker-item-rituals-cineraria'));
    assert.equal(picker.queryByTestId('symbol-picker-item-rituals-hemofagia'), null);

    // Selecionar item devolve referência official: e fecha o modal
    await fireClick(picker.getByTestId('symbol-picker-item-rituals-cineraria'));
    assert.equal(selectedValues[0], 'official:rituals:cineraria');
    assert.equal(closedCount, 1);

    // Limpa busca, troca para Elementos e Invocações e testa Voltar ao Automático
    await changeInputText(
      picker.getByTestId('symbol-picker-search-input') as HTMLInputElement,
      ''
    );
    await fireClick(picker.getByTestId('symbol-picker-tab-elements'));
    assert.ok(picker.getByTestId('symbol-picker-item-elements-transcendencia'));

    await fireClick(picker.getByTestId('symbol-picker-tab-invocations'));
    assert.ok(picker.getByTestId('symbol-picker-item-invocations-pacto'));

    await fireClick(picker.getByTestId('symbol-picker-reset-auto-btn'));
    assert.equal(selectedValues[1], undefined);
    assert.equal(closedCount, 2);
  });
});

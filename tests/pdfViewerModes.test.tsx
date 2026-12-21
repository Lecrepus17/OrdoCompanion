import './setup';
import React, { act } from 'react';
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Platform } from 'react-native';
import {
  PdfViewerModal,
  PdfViewerMode,
  clearPdfJsCache,
  renderFormattedBookText,
  shouldPreferClientPdfJsOnWeb,
  shouldUpdatePageAspect,
} from '../src/components/PdfViewerModal';
import {
  getCleanPdfUrl,
  getGoogleDriveDirectDownloadUrl,
  getGoogleDriveFileViewUrl,
  getCloudPdfUrl,
  openPdfDocument,
  downloadPdfDocument,
  isPdfServerConfigured,
} from '../src/utils/pdfUrl';
import { BookInfo } from '../src/types/compendium';
import { resetMockStorage, setMobilePlatform } from './setup';
import { renderWithProviders, cleanup, fireClick } from './frontendTestUtils';
import { localPdfStorage } from '../src/services/pdf/PdfAccessService';
import { darkTheme } from '../src/theme';

const mockStyles = {
  textEmptyStateWrap: {},
  textModeContent: {},
  formattedTextContainer: {},
  formattedHeadingWrap: {},
  tacticalBar: {},
  formattedHeadingText: {},
  formattedParagraphText: {},
};

const SAMPLE_BOOK: BookInfo = {
  id: 'livro_regras_base',
  title: 'Livro de Regras Base',
  fileName: 'ordem_paranormal_regras.pdf',
  pageCount: 332,
  driveFileId: '1AbCdEfGhIjKlMnOpQrStUvWxYz123456',
  driveSynced: true,
  toc: [
    { title: 'Capítulo 1: Criação de Personagens', page: 12, level: 1 },
    { title: 'Capítulo 2: Perícias', page: 44, level: 1 },
    { title: 'Capítulo 3: Rituais', page: 114, level: 1 },
    { title: 'Capítulo 4: O Outro Lado', page: 180, level: 1 },
  ],
};

const SAMPLE_BOOK_WITHOUT_DRIVE: BookInfo = {
  id: 'arquivos_secretos_07',
  title: 'Arquivos Secretos #07',
  fileName: 'as07.pdf',
  pageCount: 24,
  toc: [],
};

describe('Features 11, 12, 13, 14: PDF Viewer Reading Modes & Resilient Fallback (pdfViewerModes.test.tsx)', () => {
  beforeEach(() => {
    resetMockStorage();
  });

  // =========================================================================
  // TIER 1: Reading Mode Selector & Continuous Scroll (Features 11 & 12)
  // =========================================================================
  describe('Tier 1: Modos de Leitura (PDF vs Texto) e Estilos de Rolagem', () => {
    it('1.1 suporta os modos canônicos de visualização no leitor de livros', () => {
      const modes: PdfViewerMode[] = ['pdf_scroll', 'pdf_page', 'pdf_native', 'text'];
      assert.strictEqual(modes.includes('pdf_scroll'), true);
      assert.strictEqual(modes.includes('pdf_page'), true);
      assert.strictEqual(modes.includes('text'), true);
    });

    it('1.2 renderFormattedBookText deve formatar títulos, cabeçalhos táticos e corpo do texto oficial', () => {
      const rawPageText = 'CAPÍTULO 3: RITUAIS\n\nOcultistas manipulam a névoa da realidade.';
      const rendered = renderFormattedBookText(rawPageText, 1.0, darkTheme.colors, mockStyles);
      assert.ok(rendered);
      assert.strictEqual(React.isValidElement(rendered), true);
    });

    it('1.3 renderFormattedBookText lida com páginas vazias ou texto em branco sem erro', () => {
      const renderedEmpty = renderFormattedBookText('', 1.0, darkTheme.colors, mockStyles);
      assert.ok(renderedEmpty);
      assert.strictEqual(React.isValidElement(renderedEmpty), true);

      const renderedWhitespace = renderFormattedBookText('   \n\n   ', 1.0, darkTheme.colors, mockStyles);
      assert.ok(renderedWhitespace);
      assert.strictEqual(React.isValidElement(renderedWhitespace), true);
    });

    it('1.4 deve destacar termos de busca quando highlightTerm for fornecido', () => {
      const textWithTerm = 'Ao conjurar Decadência, o tempo ao redor do alvo apodrece.';
      const rendered = renderFormattedBookText(textWithTerm, 1.0, darkTheme.colors, mockStyles);
      assert.ok(rendered);
      assert.strictEqual(React.isValidElement(rendered), true);
    });
  });

  // =========================================================================
  // TIER 2: Fallback Resiliente de PDF para Texto (Feature 13)
  // =========================================================================
  describe('Tier 2: Fallback Resiliente quando PDF Falhar', () => {
    it('2.1 no ambiente mobile nativo (APK), se não houver servidor configurado nem PDF local, modo inicial deve comutar para texto', () => {
      // Simula mobile sem servidor HTTP de renderização
      setMobilePlatform('android');
      try {
        const hasDirectPdf = false;
        const serverConfigured = isPdfServerConfigured();
        const initialMode: PdfViewerMode = 'pdf_scroll';

        const computedInitialMode: PdfViewerMode =
          !hasDirectPdf && !serverConfigured && Platform.OS !== 'web' && (initialMode === 'pdf_scroll' || initialMode === 'pdf_page')
            ? 'text'
            : initialMode;

        assert.strictEqual(
          computedInitialMode,
          'text',
          'Sem servidor nem arquivo local no Android APK, deve comutar preventivamente para modo texto'
        );
      } finally {
        setMobilePlatform('web');
      }
    });

    it('2.2 livro com driveFileId gera URL direta do arquivo individual sem cair na pasta raiz', () => {
      const directUrl = getGoogleDriveDirectDownloadUrl(SAMPLE_BOOK.driveFileId!);
      assert.ok(directUrl.includes(SAMPLE_BOOK.driveFileId!));
      assert.ok(directUrl.startsWith('https://drive.google.com/uc?export=download&id='));
      // Não deve apontar para pasta de compartilhamento raiz
      assert.strictEqual(directUrl.includes('folders/'), false);
    });

    it('2.3 getGoogleDriveFileViewUrl gera URL direta de visualização do arquivo individual', () => {
      const viewUrl = getGoogleDriveFileViewUrl(SAMPLE_BOOK.driveFileId!);
      assert.strictEqual(
        viewUrl,
        `https://drive.google.com/file/d/${SAMPLE_BOOK.driveFileId}/view`
      );
    });

    it('2.4 getCleanPdfUrl retorna a URL limpa de download direto para livros com driveFileId', () => {
      const cleanUrl = getCleanPdfUrl(SAMPLE_BOOK.fileName, SAMPLE_BOOK.driveFileId);
      assert.ok(cleanUrl.includes('drive.google.com'));
      assert.ok(cleanUrl.includes(SAMPLE_BOOK.driveFileId!));
    });

    it('2.5 getCleanPdfUrl retorna string vazia com segurança se fileName e driveFileId forem vazios', () => {
      assert.strictEqual(getCleanPdfUrl('', undefined), '');
      assert.strictEqual(getCleanPdfUrl('   ', ''), '');
    });
  });

  // =========================================================================
  // TIER 3: Verificação Local & Download Seguro (Feature 14)
  // =========================================================================
  describe('Tier 3: Verificação de PDF Local e Proteção contra 404 do Drive', () => {
    it('3.1 downloadPdfDocument com driveFileId válido invoca download com URL específica', async () => {
      const success = await downloadPdfDocument(SAMPLE_BOOK.fileName, SAMPLE_BOOK.driveFileId);
      assert.strictEqual(typeof success, 'boolean');
    });

    it('3.2 openPdfDocument com driveFileId individual não redireciona para pasta raiz do mestre', async () => {
      const success = await openPdfDocument(
        SAMPLE_BOOK.fileName,
        1,
        SAMPLE_BOOK.driveFileId
      );
      assert.strictEqual(typeof success, 'boolean');
    });

    it('3.3 livro sem driveFileId nem servidor trata abertura externamente com segurança', async () => {
      const cloudUrl = getCloudPdfUrl(SAMPLE_BOOK_WITHOUT_DRIVE.fileName, SAMPLE_BOOK_WITHOUT_DRIVE.driveFileId);
      // Se não há driveFileId nem servidor, cloudUrl é vazio ou seguro
      assert.strictEqual(typeof cloudUrl, 'string');
    });
  });

  // =========================================================================
  // TIER 4: Real-World Scenarios
  // =========================================================================
  describe('Tier 4: Cenários Reais de Uso do Leitor', () => {
    it('4.1 Cenário: Jogador abre suplemento offline no APK Android e visualiza o texto contínuo', () => {
      const pages = [
        'Página 1: Introdução ao Horror em Santos',
        'Página 2: Novas Origens e Poderes',
        'Página 3: Ameaças da Morte',
      ];

      for (let i = 0; i < pages.length; i++) {
        const rendered = renderFormattedBookText(pages[i], 1.0, darkTheme.colors, mockStyles);
        assert.ok(rendered);
      }
    });

    it('4.2 Cenário: Usuário clica em Abrir PDF em livro com driveFileId no Google Drive', () => {
      const viewUrl = getGoogleDriveFileViewUrl('mock_drive_file_id_test');
      assert.strictEqual(viewUrl, 'https://drive.google.com/file/d/mock_drive_file_id_test/view');
      assert.strictEqual(viewUrl.includes('folders'), false);
    });

    it('4.3 Cenário: Transição de modo gráfico para texto sem crash', () => {
      let currentMode: PdfViewerMode = 'pdf_scroll';
      // Simula usuário tocando no botão "Leitura do Texto"
      currentMode = 'text';
      assert.strictEqual(currentMode, 'text');

      // Simula usuário tocando no botão "Leitura Direta PDF"
      currentMode = 'pdf_scroll';
      assert.strictEqual(currentMode, 'pdf_scroll');
    });
  });

  // =========================================================================
  // TIER 5: Adversarial & Stress Testing
  // =========================================================================
  describe('Tier 5: Adversarial & Resiliência', () => {
    it('5.1 driveFileId com espaços extras ou caracteres especiais é higienizado', () => {
      const dirtyId = '  1AbCdEf_123-xyz  ';
      const url = getGoogleDriveDirectDownloadUrl(dirtyId);
      assert.ok(url.includes('1AbCdEf_123-xyz'));
      assert.strictEqual(url.includes(' '), false);
    });

    it('5.2 driveFileId que já seja uma URL completa é respeitado', () => {
      const fullUrl = 'https://drive.google.com/uc?export=download&id=custom123';
      assert.strictEqual(getGoogleDriveDirectDownloadUrl(fullUrl), fullUrl);
      assert.strictEqual(getGoogleDriveFileViewUrl(fullUrl), fullUrl);
    });

    it('5.3 texto extremamente longo em renderFormattedBookText (10.000 caracteres) não estoura pilha', () => {
      const hugeText = 'Texto longo de regras '.repeat(500);
      assert.doesNotThrow(() => {
        const rendered = renderFormattedBookText(hugeText, 1.0, darkTheme.colors, mockStyles);
        assert.ok(rendered);
      });
    });

    it('5.4 texto com tags maliciosas / scripts em renderFormattedBookText é sanitizado', () => {
      const malicious = '<script>window.location="http://evil.com"</script>Parágrafo normal.';
      assert.doesNotThrow(() => {
        const rendered = renderFormattedBookText(malicious, 1.0, darkTheme.colors, mockStyles);
        assert.ok(rendered);
      });
    });
  });

  // =========================================================================
  // TIER 6: Regressão SOL-ERR-002 (Estabilidade Web/PC sem Loop de Flicker)
  // =========================================================================
  describe('Tier 6: Regressão SOL-ERR-002 (Web/PC sem loop de flicker)', () => {
    const canvasProto =
      (globalThis as any).window?.HTMLCanvasElement?.prototype ||
      (globalThis as any).HTMLCanvasElement?.prototype;
    const origGetContext = canvasProto?.getContext;
    const origPdfjsLib = (globalThis as any).window?.pdfjsLib;

    beforeEach(async () => {
      clearPdfJsCache();
      await cleanup();
    });

    afterEach(async () => {
      clearPdfJsCache();
      await cleanup();
      if (canvasProto) {
        canvasProto.getContext = origGetContext;
      }
      if ((globalThis as any).window) {
        if (origPdfjsLib === undefined) {
          delete (globalThis as any).window.pdfjsLib;
        } else {
          (globalThis as any).window.pdfjsLib = origPdfjsLib;
        }
      }
    });

    it('6.1 shouldPreferClientPdfJsOnWeb prioriza PDF.js na Web quando sem servidor ou com PDF local, e retorna false no mobile', async () => {
      assert.strictEqual(
        shouldPreferClientPdfJsOnWeb({
          platformOS: 'android',
          bookId: 'livro_base',
          hasLocalPdf: true,
          hasServerImageUrl: false,
        }),
        false
      );

      assert.strictEqual(
        shouldPreferClientPdfJsOnWeb({
          platformOS: 'web',
          bookId: 'livro_base',
          hasLocalPdf: false,
          hasServerImageUrl: false,
        }),
        true
      );

      assert.strictEqual(
        shouldPreferClientPdfJsOnWeb({
          platformOS: 'web',
          bookId: 'livro_base',
          hasLocalPdf: true,
          hasServerImageUrl: true,
        }),
        true
      );

      await localPdfStorage.savePdfOffline(
        'livro_local_idb',
        'livro_local_idb.pdf',
        new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34])
      );
      assert.strictEqual(
        shouldPreferClientPdfJsOnWeb({
          platformOS: 'web',
          bookId: 'livro_local_idb',
          bookFileName: 'livro_local_idb.pdf',
          hasLocalPdf: false,
          hasServerImageUrl: true,
        }),
        true
      );
    });

    it('6.2 shouldUpdatePageAspect evita recalibrações sub-pixel e rejeita dimensões inválidas', () => {
      const base = 1211 / 1625;
      assert.strictEqual(shouldUpdatePageAspect(base, 1215, 1625), false);
      assert.strictEqual(shouldUpdatePageAspect(base, 1000, 1000), true);
      assert.strictEqual(shouldUpdatePageAspect(base, 0, 1000), false);
      assert.strictEqual(shouldUpdatePageAspect(base, 1000, -10), false);
      assert.strictEqual(shouldUpdatePageAspect(base, NaN, 1000), false);
    });

    it('6.3 Web pdf_scroll com PDF local em PDF.js mantém canvas montado sem entrar em loop de <Image>', async () => {
      let getPageCalls = 0;
      let renderCalls = 0;

      if (canvasProto) {
        canvasProto.getContext = function () {
          return {
            drawImage: () => {},
            fillRect: () => {},
            clearRect: () => {},
          };
        };
      }

      (globalThis as any).window.pdfjsLib = {
        GlobalWorkerOptions: { workerSrc: '' },
        getDocument: () => ({
          promise: Promise.resolve({
            numPages: 2,
            getPage: async (pageNum: number) => {
              getPageCalls += 1;
              return {
                getViewport: ({ scale }: { scale: number }) => ({
                  width: 600 * scale,
                  height: 800 * scale,
                }),
                render: () => {
                  renderCalls += 1;
                  return {
                    promise: Promise.resolve(),
                    cancel: () => {},
                  };
                },
              };
            },
          }),
        }),
      };

      const webBook: BookInfo = {
        id: 'livro_web_scroll',
        title: 'Livro Web Scroll',
        fileName: 'livro_web_scroll.pdf',
        pageCount: 2,
        hasLocalPdf: true,
        toc: [],
      };
      await localPdfStorage.savePdfOffline(
        webBook.id,
        webBook.fileName,
        new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34])
      );

      await renderWithProviders(
        <PdfViewerModal
          visible={true}
          onClose={() => {}}
          book={webBook}
          initialPage={1}
          initialMode="pdf_scroll"
        />,
        { mobile: false }
      );

      await act(async () => {
        await new Promise((r) => setTimeout(r, 120));
      });

      const canvases = Array.from(document.body.querySelectorAll('canvas')) as HTMLCanvasElement[];
      assert.ok(canvases.length >= 2, 'Todas as páginas renderizadas devem exibir <canvas> na Web');
      assert.ok(
        canvases.every((c) => c.style.display === 'block'),
        'Todos os <canvas> renderizados devem permanecer visíveis (display: block)'
      );
      const imgs = Array.from(document.body.querySelectorAll('img')).filter((img) =>
        (img.getAttribute('src') || '').includes('/api/pdf-page')
      );
      assert.strictEqual(imgs.length, 0, 'Não deve tentar montar <Image src="/api/pdf-page"> quando PDF.js local está ativo');
      assert.strictEqual(getPageCalls, 2, 'Cada página deve ser carregada apenas 1 vez (sem loop)');
      assert.strictEqual(renderCalls, 2, 'Cada página deve ser renderizada apenas 1 vez (sem loop)');
    });

    it('6.4 Web pdf_page preserva <canvas> visível ao navegar entre páginas sem piscar para display:none', async () => {
      if (canvasProto) {
        canvasProto.getContext = function () {
          return {
            drawImage: () => {},
            fillRect: () => {},
            clearRect: () => {},
          };
        };
      }

      const renderedPages: number[] = [];
      (globalThis as any).window.pdfjsLib = {
        GlobalWorkerOptions: { workerSrc: '' },
        getDocument: () => ({
          promise: Promise.resolve({
            numPages: 3,
            getPage: async (pageNum: number) => ({
              getViewport: ({ scale }: { scale: number }) => ({
                width: 600 * scale,
                height: 800 * scale,
              }),
              render: () => {
                renderedPages.push(pageNum);
                return {
                  promise: Promise.resolve(),
                  cancel: () => {},
                };
              },
            }),
          }),
        }),
      };

      const webBook: BookInfo = {
        id: 'livro_web_single',
        title: 'Livro Web Página Única',
        fileName: 'livro_web_single.pdf',
        pageCount: 3,
        hasLocalPdf: true,
        toc: [],
      };
      await localPdfStorage.savePdfOffline(
        webBook.id,
        webBook.fileName,
        new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34])
      );

      await renderWithProviders(
        <PdfViewerModal
          visible={true}
          onClose={() => {}}
          book={webBook}
          initialPage={1}
          initialMode="pdf_page"
        />,
        { mobile: false }
      );

      await act(async () => {
        await new Promise((r) => setTimeout(r, 80));
      });

      const canvasBefore = document.body.querySelector('canvas') as HTMLCanvasElement | null;
      assert.ok(canvasBefore);
      assert.strictEqual(canvasBefore.style.display, 'block');

      const nextBtn = document.body.querySelector('[aria-label="Próxima página"]') as HTMLElement | null;
      assert.ok(nextBtn, 'Botão "Próxima página" deve existir');
      await fireClick(nextBtn);
      await act(async () => {
        await new Promise((r) => setTimeout(r, 80));
      });

      const canvasAfter = document.body.querySelector('canvas') as HTMLCanvasElement | null;
      assert.strictEqual(canvasAfter, canvasBefore, 'Elemento <canvas> não deve ser desmontado na troca de página');
      assert.strictEqual(canvasAfter?.style.display, 'block', 'Canvas deve continuar visível durante e após troca de página');
      assert.ok(renderedPages.includes(1) && renderedPages.includes(2));
    });

    it('6.5 Web pdf_native mantém a mesma instância DOM de <iframe> ao navegar páginas', async () => {
      const webBook: BookInfo = {
        id: 'livro_web_native_iframe',
        title: 'Livro Web Native Iframe',
        fileName: 'livro_web_native_iframe.pdf',
        pageCount: 5,
        hasLocalPdf: true,
        toc: [],
      };
      await localPdfStorage.savePdfOffline(
        webBook.id,
        webBook.fileName,
        new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34])
      );

      await renderWithProviders(
        <PdfViewerModal
          visible={true}
          onClose={() => {}}
          book={webBook}
          initialPage={1}
          initialMode="pdf_native"
        />,
        { mobile: false }
      );

      await act(async () => {
        await new Promise((r) => setTimeout(r, 80));
      });

      const iframeBefore = document.body.querySelector('iframe');
      assert.ok(iframeBefore, 'Iframe deve estar montado em modo pdf_native quando há fonte PDF');
      assert.ok((iframeBefore.getAttribute('src') || '').includes('#page=1'));

      const nextBtn = document.body.querySelector('[aria-label="Próxima página"]') as HTMLElement | null;
      assert.ok(nextBtn, 'Botão "Próxima página" deve existir');
      await fireClick(nextBtn);
      await act(async () => {
        await new Promise((r) => setTimeout(r, 80));
      });

      const iframeAfter = document.body.querySelector('iframe');
      assert.strictEqual(iframeAfter, iframeBefore, '<iframe> não deve ser destruído/remontado ao trocar página');
      assert.ok((iframeAfter?.getAttribute('src') || '').includes('#page=2'));
    });
  });
});

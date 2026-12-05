import './setup';
import test, { describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import BooksScreen from '../src/app/(tabs)/books';
import { PdfViewerModal } from '../src/components/PdfViewerModal';
import { PdfUploadAccessModal } from '../src/components/PdfUploadAccessModal';
import {
  renderWithProviders,
  cleanup,
  fireClick,
  changeInputText,
} from './frontendTestUtils';

describe('Frontend - Tela de Biblioteca e Leitor de PDFs (books.tsx)', () => {
  beforeEach(async () => {
    await cleanup();
  });

  afterEach(async () => {
    await cleanup();
  });

  test('deve renderizar a biblioteca de livros canônicos e o banner do visualizador na Web', async () => {
    const { getByText, queryByText, getByPlaceholder } = await renderWithProviders(
      <BooksScreen />,
      { mobile: false }
    );

    // Barra de busca em páginas
    assert.ok(getByPlaceholder(/Pesquisar trecho/i));
    // Banner informativo
    assert.ok(getByText(/Visualizador de PDF Integrado/i));
    // Título da seção com os 10 livros
    assert.ok(queryByText(/Biblioteca de PDFs Anexados/i));
    // Livro principal canônico
    assert.ok(queryByText(/Livro Base/i));
  });

  test('deve renderizar no ambiente Celular (Android e iOS) adaptando a lista e chips de sumário', async () => {
    const { getByText, queryByText, getAllByText } = await renderWithProviders(
      <BooksScreen />,
      { mobile: 'android' }
    );

    assert.ok(queryByText(/Visualizador de PDF Integrado/i));
    // Botões de leitura nos cards
    const readBtns = getAllByText(/Ler PDF/i);
    assert.ok(readBtns.length > 0, 'Deve exibir botões Ler PDF nos cards no celular');
  });

  test('deve abrir o modal de leitura de PDF ao clicar em "Ler PDF"', async () => {
    const { getAllByText, queryByText } = await renderWithProviders(<BooksScreen />, {
      mobile: 'ios',
    });

    const readBtns = getAllByText(/Ler PDF/i);
    assert.ok(readBtns.length > 0);
    await fireClick(readBtns[0]);

    // O modal do visualizador de PDF deve abrir
    assert.ok(queryByText(/Página|Capítulos|Visualizador/i));
  });

  test('PdfViewerModal deve exibir o botão de retorno "Voltar" com seta e acionar onClose ao ser clicado', async () => {
    let closed = false;
    const mockBook = {
      id: 'livro_base',
      title: 'Livro Base',
      fileName: 'Livro base.pdf',
      pageCount: 322,
      toc: [],
    };

    const { getByText } = await renderWithProviders(
      <PdfViewerModal
        visible={true}
        onClose={() => {
          closed = true;
        }}
        book={mockBook}
        initialPage={1}
      />
    );

    const backBtn = getByText('Voltar');
    assert.ok(backBtn, 'Deve exibir o botão "Voltar" no cabeçalho do leitor de PDF');

    await fireClick(backBtn);
    assert.strictEqual(closed, true, 'Deve acionar onClose para retornar à listagem dos livros');
  });

  test('deve filtrar ocorrências em páginas ao digitar no campo de busca', async () => {
    const { getByPlaceholder, queryByText } = await renderWithProviders(<BooksScreen />);

    const searchInput = getByPlaceholder(/Pesquisar trecho/i);
    // Digita um termo canônico comum dos livros
    await changeInputText(searchInput, 'Sanidade');

    // Deve exibir ocorrências encontradas ou cabeçalho de busca
    assert.ok(queryByText(/ocorrências encontradas|Sanidade/i));
  });

  test('deve evitar duplicidade de botões (sem Manual duplicado) e abrir gerenciamento por ponto único', async () => {
    const { queryByText, getAllByTestId, getByTestId } = await renderWithProviders(<BooksScreen />);

    // Botão Manual duplicado removido (fica apenas no header global)
    assert.equal(queryByText('Manual'), null);
    // Único botão de abrir modal de PDFs
    assert.equal(getAllByTestId('btn-open-pdf-access-modal').length, 1);
    assert.ok(getByTestId('btn-open-pdf-access-modal'));
  });

  test('deve exibir botão "Ver Resumo" nos livros e abrir o modal BookWhatsNewModal com novidades do livro', async () => {
    const { getByText, getByTestId, queryByText } = await renderWithProviders(
      <BooksScreen />,
      { mobile: false }
    );

    const summaryBtn = getByTestId('btn-book-summary-livro_base');
    assert.ok(summaryBtn, 'Deve exibir botão "Ver Resumo" no card do Livro Base');

    await fireClick(summaryBtn);
    assert.ok(getByText(/Resumo: Livro Base/i), 'Deve abrir o modal de resumo do livro');

    const closeBtn = getByTestId('btn-close-book-whats-new');
    await fireClick(closeBtn);
    assert.equal(queryByText(/Resumo: Livro Base/i), null);
  });

  test('PdfUploadAccessModal deve exibir botão "O que traz" no catálogo e abrir prévia de resumo', async () => {
    const { getByText, getByTestId } = await renderWithProviders(
      <PdfUploadAccessModal visible={true} onClose={() => {}} />,
      { mobile: false }
    );

    const whatBringsBtn = getByTestId('btn-catalog-summary-arquivos_secretos_11');
    assert.ok(whatBringsBtn, 'Cada livro do catálogo deve ter botão "O que traz"');

    await fireClick(whatBringsBtn);
    assert.ok(
      getByText(/Resumo: Arquivos Secretos #11/i),
      'Deve abrir o resumo de Arquivos Secretos #11'
    );
    assert.ok(
      getByText(/Carcaças Vermelhas/i),
      'Deve destacar a missão Carcaças Vermelhas mesmo na prévia'
    );
    assert.ok(getByTestId('btn-close-book-whats-new'));
  });
});

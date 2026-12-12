import './setup';
import React, { act } from 'react';
// @ts-ignore
import { createRoot, Root } from 'react-dom/client';
import test, { describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { ThemeProvider } from '../src/theme';
import { MasterScreenModal } from '../src/components/MasterScreenModal';
import { resetMockStorage, setMobilePlatform } from './setup';

describe('Frontend Isolado - MasterScreenModal (SOL-MEL-005)', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    resetMockStorage();
    setMobilePlatform('web');
  });

  afterEach(async () => {
    if (root) {
      await act(async () => {
        root?.unmount();
      });
      root = null;
    }
    if (container && container.parentNode) {
      container.parentNode.removeChild(container);
      container = null;
    }
    if (typeof document !== 'undefined' && document.body) {
      document.body.innerHTML = '';
    }
    resetMockStorage();
    setMobilePlatform('web');
  });

  async function renderModal(
    options: { visible: boolean; onClose: () => void; mobile?: 'android' | 'web' }
  ) {
    setMobilePlatform(options.mobile || 'web');
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    await act(async () => {
      root!.render(
        <ThemeProvider>
          <MasterScreenModal visible={options.visible} onClose={options.onClose} />
        </ThemeProvider>
      );
      await new Promise((r) => setTimeout(r, 30));
    });
  }

  function findByTestId(testId: string): HTMLElement {
    const el = document.body.querySelector(`[data-testid="${testId}"]`) as HTMLElement | null;
    if (!el) {
      throw new Error(`Elemento com data-testid="${testId}" não encontrado.`);
    }
    return el;
  }

  function hasText(text: string): boolean {
    return (document.body.textContent || '').includes(text);
  }

  async function clickEl(el: HTMLElement) {
    await act(async () => {
      el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      await new Promise((r) => setTimeout(r, 20));
    });
  }

  async function changeInput(el: HTMLInputElement, value: string) {
    await act(async () => {
      const nativeSetter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        'value'
      )?.set;
      if (nativeSetter) {
        nativeSetter.call(el, value);
      } else {
        el.value = value;
      }
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 20));
    });
  }

  test('renderiza selo 100% OFFLINE, alterna entre as abas canônicas e fecha pelo botão', async () => {
    let closed = false;
    await renderModal({
      visible: true,
      mobile: 'android',
      onClose: () => {
        closed = true;
      },
    });

    assert.ok(findByTestId('master-screen-modal'));
    assert.ok(hasText('Escudo do Mestre'));
    assert.ok(hasText('100% OFFLINE'));
    assert.ok(hasText('Tabela de Dificuldades (DT)'));

    await clickEl(findByTestId('master-screen-tab-maneuvers'));
    assert.ok(hasText('Manobras Oficiais'));

    await clickEl(findByTestId('master-screen-tab-cover'));
    assert.ok(hasText('Cobertura Leve'));

    await clickEl(findByTestId('master-screen-tab-fear'));
    assert.ok(hasText('Presença Perturbadora'));

    await clickEl(findByTestId('master-screen-tab-recovery'));
    assert.ok(hasText('Dormir & Conforto'));

    await clickEl(findByTestId('master-screen-close-btn'));
    assert.equal(closed, true);
  });

  test('filtra regras instantaneamente por busca em todas as seções', async () => {
    await renderModal({
      visible: true,
      mobile: 'web',
      onClose: () => {},
    });

    const input = findByTestId('master-screen-search-input') as HTMLInputElement;
    await changeInput(input, 'Camuflagem Total');

    assert.ok(hasText('Camuflagem Total'));
    assert.ok(hasText('50% de chance de falha'));
    assert.equal(hasText('Tabela de Dificuldades (DT)'), false);
  });
});

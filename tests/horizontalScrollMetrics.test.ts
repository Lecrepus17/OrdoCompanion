import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeHorizontalScrollMetrics,
  HORIZONTAL_SCROLL_OVERFLOW_EPSILON,
} from '../src/utils/horizontalScrollMetrics';

describe('HorizontalScrollView - computeHorizontalScrollMetrics', () => {
  test('sem overflow deve retornar canScroll, canScrollLeft e canScrollRight como false', () => {
    const exact = computeHorizontalScrollMetrics(360, 360, 0);
    assert.equal(exact.canScroll, false);
    assert.equal(exact.canScrollLeft, false);
    assert.equal(exact.canScrollRight, false);
    assert.equal(exact.maxScrollX, 0);
    assert.equal(exact.thumbWidthPercent, 100);
    assert.equal(exact.thumbLeftPercent, 0);

    const withinEpsilon = computeHorizontalScrollMetrics(
      360,
      360 + HORIZONTAL_SCROLL_OVERFLOW_EPSILON,
      0
    );
    assert.equal(withinEpsilon.canScroll, false);
    assert.equal(withinEpsilon.canScrollLeft, false);
    assert.equal(withinEpsilon.canScrollRight, false);
  });

  test('com overflow no início deve permitir rolar apenas para a direita', () => {
    const m = computeHorizontalScrollMetrics(300, 600, 0);
    assert.equal(m.canScroll, true);
    assert.equal(m.canScrollLeft, false);
    assert.equal(m.canScrollRight, true);
    assert.equal(m.maxScrollX, 300);
    assert.equal(m.progress, 0);
    assert.equal(m.thumbWidthPercent, 50);
    assert.equal(m.thumbLeftPercent, 0);
  });

  test('no meio do scroll deve permitir rolar para ambos os lados com thumb centralizado', () => {
    const m = computeHorizontalScrollMetrics(300, 600, 150);
    assert.equal(m.canScroll, true);
    assert.equal(m.canScrollLeft, true);
    assert.equal(m.canScrollRight, true);
    assert.equal(m.progress, 0.5);
    assert.equal(m.thumbWidthPercent, 50);
    assert.equal(m.thumbLeftPercent, 25);
  });

  test('no fim do scroll deve permitir rolar apenas para a esquerda', () => {
    const m = computeHorizontalScrollMetrics(300, 600, 300);
    assert.equal(m.canScroll, true);
    assert.equal(m.canScrollLeft, true);
    assert.equal(m.canScrollRight, false);
    assert.equal(m.progress, 1);
    assert.equal(m.thumbLeftPercent + m.thumbWidthPercent, 100);
  });

  test('conteúdo muito longo deve aplicar clamp mínimo de 18% na largura do thumb', () => {
    const m = computeHorizontalScrollMetrics(200, 4000, 0);
    assert.equal(m.canScroll, true);
    assert.equal(m.thumbWidthPercent, 18);
    assert.equal(m.thumbLeftPercent, 0);

    const end = computeHorizontalScrollMetrics(200, 4000, 3800);
    assert.equal(end.thumbWidthPercent, 18);
    assert.equal(end.thumbLeftPercent, 82);
  });
});

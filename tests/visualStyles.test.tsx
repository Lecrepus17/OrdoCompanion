import './setup';
import React from 'react';
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { View, Text } from 'react-native';
import {
  BASE_THEME_ORDER,
  getContrastingTextColor,
  getThemeVariant,
  resolveStyledThemeColors,
  resolveVisualStyleTokens,
  VISUAL_STYLE_ORDER,
  VISUAL_STYLE_STORAGE_KEY,
  useTheme,
  useThemedStyles,
  ThemeColors,
  VisualStyleTokens,
} from '../src/theme';
import { ThemeSelectorModal } from '../src/components/ThemeSelectorModal';
import { AtmosphericBackground } from '../src/components/AtmosphericBackground';
import { EntityCard } from '../src/components/EntityCard';
import { AttributePentagramView } from '../src/components/OrdoEditorialPrimitives';
import type { CompendiumEntity } from '../src/types/compendium';
import { renderWithProviders, cleanup, fireClick } from './frontendTestUtils';
import { resetMockStorage, setMobilePlatform } from './setup';

const HEX6_REGEX = /^#[0-9A-Fa-f]{6}$/;

function relativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const rgb = [0, 2, 4]
    .map((idx) => parseInt(clean.slice(idx, idx + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

function contrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

function VisualStyleProbe() {
  const { visualStyleId, visualStyle, colors } = useTheme();
  const styles = useThemedStyles(
    (c: ThemeColors, _isDark: boolean, vs: VisualStyleTokens) => ({
      box: {
        backgroundColor: c.background,
        borderRadius: vs.radii.card,
      },
    })
  );

  return (
    <View testID="vs-probe-box" style={styles.box}>
      <Text testID="vs-probe-id">{visualStyleId}</Text>
      <Text testID="vs-probe-radius">{String(visualStyle.radii.card)}</Text>
      <Text testID="vs-probe-bg">{colors.background}</Text>
      <Text testID="vs-probe-grad">{visualStyle.gradient.webCssBackground}</Text>
    </View>
  );
}

const SAMPLE_RITUAL: CompendiumEntity = {
  id: 'ritual_martirio_test',
  name: 'Martírio de Sangue',
  category: 'ritual',
  subCategory: 'Ritual',
  element: 'Sangue',
  circle: 4,
  summary: 'Sacrifício supremo ao Sangue.',
  description: 'Você se entrega ao Sangue e recebe +10 em ataque e Defesa.',
  bookId: 'sobrevivendo_ao_horror',
  bookTitle: 'Sobrevivendo ao Horror',
  pageNumber: 50,
  diceFormulas: ['3d6'],
  tags: ['ritual', 'sangue'],
};

describe('Sistema de 14 Estilos Visuais + 10 Temas + Fundo Gradiente Atmosférico', () => {
  beforeEach(async () => {
    await cleanup();
    resetMockStorage();
    setMobilePlatform('web');
  });

  afterEach(async () => {
    await cleanup();
    resetMockStorage();
    setMobilePlatform('web');
  });

  it('deve validar todas as 280 combinações (14 estilos × 10 temas × 2 modos) com cores hex válidas, gradiente e contraste WCAG AA nos modos claros', () => {
    let totalCombos = 0;
    let lightCombos = 0;

    for (const styleId of VISUAL_STYLE_ORDER) {
      for (const baseId of BASE_THEME_ORDER) {
        for (const mode of ['dark', 'light'] as const) {
          totalCombos++;
          const baseTheme = getThemeVariant(baseId, mode);
          const styled = resolveStyledThemeColors(baseTheme, styleId);
          const tokens = resolveVisualStyleTokens(baseTheme, styled, styleId, true);

          // Todos os tokens base precisam permanecer hex #RRGGBB
          for (const key of [
            'background',
            'surface',
            'surfaceElevated',
            'surfaceHighlight',
            'border',
            'text',
            'textSecondary',
            'textMuted',
            'primary',
          ] as const) {
            assert.match(
              styled[key],
              HEX6_REGEX,
              `${styleId}/${baseId}/${mode}: colors.${key} (${styled[key]}) deve ser hex #RRGGBB`
            );
          }

          // Os 4 estilos (incluindo 'classico') devem ter fundo gradiente configurado
          assert.ok(
            tokens.gradient.webCssBackground.includes('radial-gradient') &&
              tokens.gradient.webCssBackground.includes('linear-gradient'),
            `${styleId}/${baseId}/${mode}: webCssBackground deve combinar radial-gradient e linear-gradient`
          );

          // Contraste WCAG 2.1 AA (>= 4.5:1) nas 24 combinações claras
          if (mode === 'light') {
            lightCombos++;
            const label = `${styleId}/${baseId}/light`;
            assert.ok(
              contrastRatio(styled.text, styled.background) >= 4.5,
              `${label}: text/background < 4.5 (${contrastRatio(styled.text, styled.background).toFixed(2)})`
            );
            assert.ok(
              contrastRatio(styled.textSecondary, styled.background) >= 4.5,
              `${label}: textSecondary/background < 4.5 (${contrastRatio(styled.textSecondary, styled.background).toFixed(2)})`
            );
            assert.ok(
              contrastRatio(styled.textMuted, styled.background) >= 4.5,
              `${label}: textMuted/background < 4.5 (${contrastRatio(styled.textMuted, styled.background).toFixed(2)})`
            );
            assert.ok(
              contrastRatio(styled.primary, styled.background) >= 4.5,
              `${label}: primary/background < 4.5 (${contrastRatio(styled.primary, styled.background).toFixed(2)})`
            );
            assert.ok(
              contrastRatio(styled.primary, styled.surface) >= 4.5,
              `${label}: primary/surface < 4.5 (${contrastRatio(styled.primary, styled.surface).toFixed(2)})`
            );
            assert.ok(
              contrastRatio('#FFFFFF', styled.primary) >= 4.5,
              `${label}: #FFFFFF/primary < 4.5 (${contrastRatio('#FFFFFF', styled.primary).toFixed(2)})`
            );
          }
        }
      }
    }

    assert.strictEqual(totalCombos, 280);
    assert.strictEqual(lightCombos, 140);
  });

  it('deve alternar os 4 estilos no ThemeSelectorModal, persistir no AsyncStorage e atualizar useThemedStyles', async () => {
    const { getByTestId } = await renderWithProviders(
      <>
        <VisualStyleProbe />
        <ThemeSelectorModal visible={true} onClose={() => {}} />
      </>
    );

    assert.ok(getByTestId('visual-style-switcher'));
    // Default deve ser 'cris_glass'
    assert.equal(getByTestId('vs-probe-id').textContent, 'cris_glass');
    assert.equal(getByTestId('vs-probe-radius').textContent, '18');
    assert.ok(getByTestId('visual-style-active-badge-cris_glass'));

    // Confirma que todos os 14 estilos renderizam a miniatura de prévia
    for (const styleId of VISUAL_STYLE_ORDER) {
      assert.ok(
        getByTestId(`visual-style-preview-${styleId}`),
        `miniatura de prévia ausente para ${styleId}`
      );
    }

    // Troca para Dossiê & Livro Base
    await fireClick(getByTestId('visual-style-option-dossie'));
    assert.equal(getByTestId('vs-probe-id').textContent, 'dossie');
    assert.equal(getByTestId('vs-probe-radius').textContent, '3');
    assert.ok(getByTestId('visual-style-active-badge-dossie'));
    assert.equal(await AsyncStorage.getItem(VISUAL_STYLE_STORAGE_KEY), 'dossie');

    // Troca para Arquivos Secretos
    await fireClick(getByTestId('visual-style-option-arquivos_secretos'));
    assert.equal(getByTestId('vs-probe-id').textContent, 'arquivos_secretos');
    assert.equal(getByTestId('vs-probe-radius').textContent, '0');
    assert.equal(await AsyncStorage.getItem(VISUAL_STYLE_STORAGE_KEY), 'arquivos_secretos');

    // Troca para Grimório Ocultista
    await fireClick(getByTestId('visual-style-option-grimorio_oculto'));
    assert.equal(getByTestId('vs-probe-id').textContent, 'grimorio_oculto');
    assert.equal(getByTestId('vs-probe-radius').textContent, '8');
    assert.equal(await AsyncStorage.getItem(VISUAL_STYLE_STORAGE_KEY), 'grimorio_oculto');

    // Troca para Foco & Mestre (Compacto)
    await fireClick(getByTestId('visual-style-option-foco_tatico'));
    assert.equal(getByTestId('vs-probe-id').textContent, 'foco_tatico');
    assert.equal(getByTestId('vs-probe-radius').textContent, '6');
    assert.equal(await AsyncStorage.getItem(VISUAL_STYLE_STORAGE_KEY), 'foco_tatico');

    // Testa seleção dos novos estilos fora de Ordem Paranormal
    for (const [id, expectedRadius] of [
      ['neo_brutal', '4'],
      ['crt_terminal', '0'],
      ['suico_industrial', '10'],
      ['hud_tatico', '2'],
      ['caderno_campo', '4'],
      ['art_deco', '2'],
      ['e_ink', '2'],
      ['soft_craft', '20'],
    ] as const) {
      await fireClick(getByTestId(`visual-style-option-${id}`));
      assert.equal(getByTestId('vs-probe-id').textContent, id);
      assert.equal(getByTestId('vs-probe-radius').textContent, expectedRadius);
      assert.equal(await AsyncStorage.getItem(VISUAL_STYLE_STORAGE_KEY), id);
    }

    // Confirma grade de cores de tema em 2 colunas e presença dos 4 novos temas base
    assert.ok(getByTestId('theme-color-grid'));
    assert.ok(getByTestId('theme-option-sobrevivente'));
    assert.ok(getByTestId('theme-option-cris'));
    assert.ok(getByTestId('theme-option-tenebris'));
    assert.ok(getByTestId('theme-option-santo_berco'));

    // Troca para Clássico (preserva gradiente no fundo!)
    await fireClick(getByTestId('visual-style-option-classico'));
    assert.equal(getByTestId('vs-probe-id').textContent, 'classico');
    assert.equal(getByTestId('vs-probe-radius').textContent, '14');
    assert.ok(getByTestId('vs-probe-grad').textContent?.includes('radial-gradient'));
    assert.equal(await AsyncStorage.getItem(VISUAL_STYLE_STORAGE_KEY), 'classico');

    // Volta para Dossiê
    await fireClick(getByTestId('visual-style-option-dossie'));
    assert.equal(getByTestId('vs-probe-id').textContent, 'dossie');
    assert.equal(await AsyncStorage.getItem(VISUAL_STYLE_STORAGE_KEY), 'dossie');
  });

  it('deve renderizar AtmosphericBackground na Web e no Android sem orbes circulares brutos', async () => {
    const webRender = await renderWithProviders(<AtmosphericBackground />, { mobile: false });
    assert.ok(webRender.getByTestId('atmospheric-background'));
    await cleanup();

    const androidRender = await renderWithProviders(<AtmosphericBackground />, {
      mobile: 'android',
    });
    const androidBg = androidRender.getByTestId('atmospheric-background');
    assert.ok(androidBg);
    assert.equal(
      androidBg.children.length,
      0,
      'Android não deve renderizar Views circulares sobrepostas dentro de AtmosphericBackground'
    );
    const bgStyle = (androidBg as any).style || {};
    const bgImage = String(bgStyle.backgroundImage || '');
    assert.ok(
      bgImage.includes('radial-gradient') && bgImage.includes('linear-gradient'),
      `Android backgroundImage deve combinar radial-gradient e linear-gradient (recebido: "${bgImage}")`
    );
    assert.ok(
      !bgImage.includes('transparent'),
      `backgroundImage não deve usar keyword transparent para evitar banding escuro (${bgImage})`
    );
    // JSDOM normaliza espaços após vírgulas em element.style.backgroundImage;
    // validamos a forma serializada sem espaços diretamente no token de gradiente.
    assert.ok(
      /rgba\(\d+,\s*\d+,\s*\d+,\s*0\)/.test(bgImage),
      `backgroundImage deve finalizar stops radiais em rgba(r, g, b, 0) (${bgImage})`
    );
    const sampleTheme = getThemeVariant('padrao', 'dark');
    const sampleColors = resolveStyledThemeColors(sampleTheme, 'cris_glass');
    const sampleTokens = resolveVisualStyleTokens(sampleTheme, sampleColors, 'cris_glass', true);
    assert.ok(
      /rgba\(\d+,\d+,\d+,0\)/.test(sampleTokens.gradient.webCssBackground),
      `token webCssBackground deve finalizar stops radiais em rgba(r,g,b,0) sem espaços (${sampleTokens.gradient.webCssBackground})`
    );
  });

  it('deve renderizar EntityCard nos 4 estilos visuais preservando testIDs e conteúdo', async () => {
    for (const styleId of VISUAL_STYLE_ORDER) {
      await AsyncStorage.setItem(VISUAL_STYLE_STORAGE_KEY, styleId);
      const { getByTestId, queryByText } = await renderWithProviders(
        <EntityCard
          entity={SAMPLE_RITUAL}
          isFavorite={false}
          onToggleFavorite={() => {}}
          onRollFormula={() => {}}
          onInspectEntity={() => {}}
        />
      );
      assert.ok(getByTestId('entity-card-ritual_martirio_test'), `card ausente em ${styleId}`);
      assert.ok(getByTestId('entity-info-ritual_martirio_test'), `info btn ausente em ${styleId}`);
      assert.ok(queryByText(/Martírio de Sangue/i), `título ausente em ${styleId}`);
      await cleanup();
    }
  });

  it('deve renderizar AttributePentagramView com todos os 5 atributos e botões de rolagem', async () => {
    let rolledAttr = '';
    const items = (['AGI', 'FOR', 'INT', 'PRE', 'VIG'] as const).map((key, idx) => ({
      key,
      label: key,
      baseValue: idx + 1,
      effectiveValue: idx + 1,
      itemBonus: key === 'AGI' ? 1 : 0,
      onDecrement: () => {},
      onIncrement: () => {},
      onRoll: () => {
        rolledAttr = key;
      },
    }));

    const { getByTestId } = await renderWithProviders(
      <AttributePentagramView items={items} nexLabel="NEX 45%" />
    );

    assert.ok(getByTestId('attribute-pentagram-view'));
    assert.equal(getByTestId('sheet-attr-value-AGI').textContent, '1');
    assert.ok(getByTestId('sheet-attr-base-AGI'));
    assert.equal(getByTestId('sheet-attr-value-VIG').textContent, '5');

    await fireClick(getByTestId('btn-roll-attr-AGI'));
    assert.equal(rolledAttr, 'AGI');
  });

  it('deve calcular onPrimary com alto contraste (incluindo tema Morte escuro)', () => {
    assert.equal(getContrastingTextColor('#D4D4D8'), '#09090B');
    assert.equal(getContrastingTextColor('#8F161D'), '#FFFFFF');
    assert.equal(getContrastingTextColor('#EAB308'), '#09090B');

    const morteDark = getThemeVariant('morte', 'dark');
    const morteStyled = resolveStyledThemeColors(morteDark, 'dossie');
    const morteTokens = resolveVisualStyleTokens(morteDark, morteStyled, 'dossie', true);
    assert.equal(morteTokens.surfaces.onPrimary, '#09090B');

    const padraoLight = getThemeVariant('padrao', 'light');
    const padraoStyled = resolveStyledThemeColors(padraoLight, 'dossie');
    const padraoTokens = resolveVisualStyleTokens(padraoLight, padraoStyled, 'dossie', true);
    assert.equal(padraoTokens.surfaces.onPrimary, '#FFFFFF');
  });
});

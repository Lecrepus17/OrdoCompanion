import './setup';
import React from 'react';
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { View, Text } from 'react-native';
import { ThemeSelectorModal } from '../src/components/ThemeSelectorModal';
import { useTheme, useThemedStyles, ThemeColors } from '../src/theme';
import { renderWithProviders, cleanup, fireClick } from './frontendTestUtils';
import { resetMockStorage } from './setup';

const THEME_STORAGE_KEY = '@guia_ordem_theme_id';

function ThemeProbeComponent() {
  const { themeId, baseThemeId, colorMode, isDark, colors } = useTheme();
  const styles = useThemedStyles((c: ThemeColors) => ({
    box: { backgroundColor: c.background },
  }));

  return (
    <View testID="theme-probe-box" style={styles.box}>
      <Text testID="probe-theme-id">{themeId}</Text>
      <Text testID="probe-base-id">{baseThemeId}</Text>
      <Text testID="probe-color-mode">{colorMode}</Text>
      <Text testID="probe-is-dark">{String(isDark)}</Text>
      <Text testID="probe-bg">{colors.background}</Text>
    </View>
  );
}

describe('Frontend - Sistema de Temas Claro/Escuro (SOL-MEL-002)', () => {
  beforeEach(async () => {
    await cleanup();
    resetMockStorage();
  });

  afterEach(async () => {
    await cleanup();
    resetMockStorage();
  });

  it('deve alternar entre Escuro e Claro no ThemeSelectorModal mantendo o elemento selecionado e persistindo no storage', async () => {
    const { getByTestId, queryByTestId } = await renderWithProviders(
      <>
        <ThemeProbeComponent />
        <ThemeSelectorModal visible={true} onClose={() => {}} />
      </>
    );

    assert.equal(getByTestId('probe-theme-id').textContent, 'dark');
    assert.equal(getByTestId('probe-color-mode').textContent, 'dark');
    assert.ok(getByTestId('theme-option-sangue'));

    // Seleciona Sangue no modo escuro
    await fireClick(getByTestId('theme-option-sangue'));
    assert.equal(getByTestId('probe-theme-id').textContent, 'sangue');
    assert.equal(getByTestId('probe-base-id').textContent, 'sangue');
    assert.equal(getByTestId('probe-is-dark').textContent, 'true');
    const darkBg = getByTestId('probe-bg').textContent;

    // Alterna para Claro -> deve migrar automaticamente para sangue_light
    await fireClick(getByTestId('theme-mode-light'));
    assert.equal(getByTestId('probe-theme-id').textContent, 'sangue_light');
    assert.equal(getByTestId('probe-base-id').textContent, 'sangue');
    assert.equal(getByTestId('probe-color-mode').textContent, 'light');
    assert.equal(getByTestId('probe-is-dark').textContent, 'false');
    assert.ok(getByTestId('theme-option-sangue_light'));
    assert.equal(queryByTestId('theme-option-sangue'), null);

    const lightBg = getByTestId('probe-bg').textContent;
    assert.notEqual(darkBg, lightBg);
    assert.equal(await AsyncStorage.getItem(THEME_STORAGE_KEY), 'sangue_light');

    // Sincroniza <meta name="theme-color"> na Web
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    assert.ok(metaTheme);
    assert.equal(metaTheme?.getAttribute('content'), lightBg);
  });

  it('deve restaurar themeId legado "light" como Padrão no modo Claro com retrocompatibilidade total', async () => {
    await AsyncStorage.setItem(THEME_STORAGE_KEY, 'light');

    const { getByTestId } = await renderWithProviders(
      <>
        <ThemeProbeComponent />
        <ThemeSelectorModal visible={true} onClose={() => {}} />
      </>
    );

    assert.equal(getByTestId('probe-theme-id').textContent, 'light');
    assert.equal(getByTestId('probe-base-id').textContent, 'padrao');
    assert.equal(getByTestId('probe-color-mode').textContent, 'light');
    assert.equal(getByTestId('probe-is-dark').textContent, 'false');
    assert.ok(getByTestId('theme-option-light'));

    // Alterna para Escuro -> retorna para 'dark'
    await fireClick(getByTestId('theme-mode-dark'));
    assert.equal(getByTestId('probe-theme-id').textContent, 'dark');
    assert.equal(getByTestId('probe-base-id').textContent, 'padrao');
    assert.equal(getByTestId('probe-color-mode').textContent, 'dark');
  });

  it('deve invalidar/atualizar cache do useThemedStyles quando o modo muda de Escuro para Claro no mesmo elemento', async () => {
    const { getByTestId } = await renderWithProviders(
      <>
        <ThemeProbeComponent />
        <ThemeSelectorModal visible={true} onClose={() => {}} />
      </>
    );

    await fireClick(getByTestId('theme-option-energia'));
    const darkStyleBg = getByTestId('theme-probe-box').style.backgroundColor;

    await fireClick(getByTestId('theme-mode-light'));
    assert.equal(getByTestId('probe-theme-id').textContent, 'energia_light');
    const lightStyleBg = getByTestId('theme-probe-box').style.backgroundColor;
    assert.notEqual(darkStyleBg, lightStyleBg);
  });
});

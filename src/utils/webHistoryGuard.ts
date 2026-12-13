/**
 * Helper puro para decidir se um evento `popstate` na Web deve fechar a sub-tela ativa
 * (Ficha de Agente ou Campanha do Mestre) sem fechar indevidamente ao encerrar modais filhos.
 */
export function shouldCloseScreenOnPopState(
  state: unknown,
  expectedScreen: string,
  hasOpenModal: boolean
): boolean {
  if (hasOpenModal) return false;
  const screen =
    state && typeof state === 'object' && 'screen' in state
      ? (state as { screen?: unknown }).screen
      : undefined;
  if (screen === expectedScreen) return false;
  return true;
}

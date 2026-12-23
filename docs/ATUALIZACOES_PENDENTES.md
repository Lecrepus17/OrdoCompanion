# 📋 Atualizações Pendentes para o Próximo Release

> **Versão Atual Publicada**: `1.9.0-beta.1` (Android `versionCode: 26`)  
> **Versão Sugerida**: `1.9.0-beta.2` (Motivo: [Aguardando novas entregas] Ciclo limpo iniciado após a release `v1.9.0-beta.1`)  
> **Última Atualização**: 2026-12-23 21:09

> [!IMPORTANT]
> **Isolamento Estrito de Ciclo**: Este arquivo acumula **exclusivamente** o que for desenvolvido a partir de agora para a futura versão (`1.9.0-beta.2`). Tudo o que pertenceu à `v1.9.0-beta.1` e versões anteriores já foi exportado para `docs/RELEASE_NOTES.md` e arquivado em `docs/HISTORICO_RELEASES.md`.

---

## 🚀 Resumo do Próximo Release v1.9.0-beta.2 (Changelog de Usuário)
* **Prévia Visual em Miniatura nos Estilos de Interface**:
  * Cada um dos 14 cartões em **Aparência & Temas ➔ Estilo da Interface** agora exibe uma miniatura em tempo real da janela (cabeçalho, cards duplos, barra inferior flutuante ou reta e texturas como scanlines, grade milimetrada, cantoneiras HUD e moldura dupla) reagindo dinamicamente ao tema e ao modo Escuro/Claro selecionados, além do contador de combinações (`280 combinações`) e selo sólido **Ativo**.
* **Gradiente Atmosférico Real no Android APK**:
  * Substituídos os círculos sobrepostos no fundo nativo Android pelo shader real `backgroundImage` (`radial-gradient` + `linear-gradient` nativos do React Native 0.88) com stops de transição suave da mesma matiz para `alpha 0`, eliminando bordas circulares brutas e faixas escuras.

---

## 📦 Detalhamento Técnico das Modificações

### ✨ Novas Funcionalidades (Features)
- `src/components/ThemeSelectorModal.tsx`: adicionado subcomponente puro-RN `<StyleMiniPreview />` (sem DOM/SVG, compatível com Hermes Android e Web/PC), cálculo memoizado de paletas por estilo (`stylePreviewMap`), contador de combinações no cabeçalho da seção e pílula sólida `Ativo` (`visual-style-active-badge-*`).

### 🐛 Correções de Bugs (Fixes)
- `src/components/AtmosphericBackground.tsx`: removidas as 5 `Views` circulares concêntricas (`orbOuter`, `orbMid`, `orbCore`, `orbBottomOuter`, `orbBottomCore`) no branch nativo; aplicado `backgroundImage: g.webCssBackground` com renderização de shader real no Android/iOS (RN 0.88+).
- `src/theme/visualStyles.ts`: adicionado helper `hexToRgbaCss` (sem espaços internos em `rgba(r,g,b,a)`) e refinados os stops radiais para 3 pontos com fade para `rgba(r,g,b,0)` da mesma cor em vez de `transparent`.

### 🧪 Testes Automatizados
- `tests/visualStyles.test.tsx`: validada presença de `visual-style-preview-*` para todos os 14 estilos, movimentação de `visual-style-active-badge-*`, ausência de `View`s filhas no `AtmosphericBackground` Android e stops `rgba(r,g,b,0)` sem `transparent`.

---

## 🛠️ Comando para Gerar o Próximo Release
```bash
npm run release 1.9.0-beta.2
```

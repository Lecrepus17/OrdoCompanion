# 📋 Atualizações Pendentes para o Próximo Release

> **Versão Atual Publicada**: `1.8.0-beta.6` (Android `versionCode: 21`)  
> **Versão Sugerida**: `1.8.0-beta.7` (Motivo: [Minor Beta] Integração dos símbolos oficiais de *Ordem Paranormal* nas cartas de rituais, impressão A4, cards PNG/SVG e UI do app + higienização de governança)  
> **Última Atualização**: 2026-12-16 19:56

> [!IMPORTANT]
> **Isolamento Estrito de Ciclo**: Este arquivo acumula **exclusivamente** o que for desenvolvido a partir de agora para a futura versão (`1.8.0-beta.7`). Tudo o que pertenceu à `v1.8.0-beta.6` e versões anteriores já foi exportado para `docs/RELEASE_NOTES.md` e arquivado em `docs/HISTORICO_RELEASES.md`.

---

## 🚀 Resumo do Próximo Release v1.8.0-beta.7 (Changelog de Usuário)
* **Símbolos Reais de Ordem Paranormal & Galeria Oficial nas Cartas**:
  * As Cartas de Rituais (impressão em lote A4 e exportação PNG/SVG/Preview) agora exibem automaticamente os **símbolos ocultistas reais** de cada ritual (55 rituais do compêndio mapeados + variantes) e, nos demais casos, o **símbolo real do Elemento Paranormal**, adaptando-se automaticamente ao Fundo Branco econômico (versão preta) e aos temas escuros.
  * Nova **Galeria de Símbolos (`RitualSymbolPickerModal`)** acessível na criação/edição de rituais, no Lote A4 e na exportação de carta individual: permite buscar e escolher qualquer um dos **75+ símbolos oficiais** (abas *Rituais*, *Elementos & Geral* e *Invocações*) com 1 toque mantendo adaptação automática claro/escuro, enviar imagem personalizada do aparelho ou voltar ao símbolo automático.
  * Os símbolos reais dos Elementos e Rituais também foram aplicados nos **Detalhes do Ritual**, nas miniaturas do **Lote A4**, nos chips do **Modal de Exportação** e nos ícones do **Seletor de Temas**.

---

## 📦 Detalhamento Técnico das Modificações

### ✨ Novas Funcionalidades (Features)
- **`scripts/sync_ritual_symbols.py` & `.gitignore`**: script de sincronização do Google Drive salvando os 154 PNGs originais em `data/simbolos_drive/` (ignorado no Git) e gerando o bundle otimizado `src/data/officialRitualSymbols.json` (`780.9 KB` totais, máx `6.3 KB`/ítem, variantes `onLight` e `onDark` para `9` elementos/símbolos gerais, `6` invocações e `61` entradas de rituais).
- **`src/utils/officialRitualSymbols.ts` & `src/services/cardImage/cardDataExtractor.ts`**: resolvedor multiplataforma (`resolveOfficialRitualSymbol`, `resolveElementSymbolUri`, `listOfficialRitualSymbols`, `isValidRitualSymbolValue`) com referências leves `official:<seção>:<chave>` e prioridade estrita (`official:` da galeria -> upload personalizado -> ritual oficial -> elemento oficial -> fallback SVG).
- **`src/components/RitualSymbolPickerModal.tsx`**: nova galeria reutilizável com abas (*Rituais*, *Elementos & Geral*, *Invocações*), busca sem acentos, botão de upload manual do aparelho e reset para automático, conectada em `src/app/entity/editor.tsx`, `RitualCardsBatchPrintModal.tsx` e `RecordImageExportModal.tsx`.
- **`src/utils/ritualCardsPrinter.ts`, `src/services/cardImage/svgCardRenderer.ts`, `src/components/cardImage/RecordImageCard.tsx` & `RecordImageExportModal.tsx`**: integração automática dos símbolos reais (com adaptação `onLight`/`onDark`) nas Cartas de Rituais A4, no exportador PNG/SVG (incluindo badges elementais do card padrão) e nas pílulas de tema.
- **`src/app/entity/[id].tsx`, `src/app/entity/editor.tsx`, `src/components/RitualCardsBatchPrintModal.tsx` & `src/components/ThemeSelectorModal.tsx`**: exibição dos símbolos reais oficiais nos parâmetros do ritual, prévia automática no editor, miniaturas adaptativas na lista de lote A4 e ícones elementais reais no seletor de temas.

### 🐛 Correções de Bugs (Fixes)
- **`docs/SOLICITACOES.md` & `docs/COMMITS_PENDENTES.md`**: verificação do manifesto remoto `2026.12.13-v1` no Supabase (`11` livros, `1.766` entidades, `12` provas e Edge Function `HTTP 200`) e higienização da fila de pendências já publicadas na `v1.8.0-beta.6`.
- **`package.json`, `package-lock.json` & `app.json`**: atualização das 17 dependências compatíveis com o Expo SDK 58 via `npx expo install --fix` (`expo` `~58.1.4`, `expo-router` `~58.1.1`, `react-native` `0.88.2`, `react-native-safe-area-context` `~5.11.1`, `react-native-screens` `~4.31.0`, `expo-dev-client` `~58.0.23`, `expo-file-system` `~58.0.18` no lockfile e demais módulos `expo-*`) + adição do plugin `"expo-status-bar"` em `app.json` (`npx expo install --check` aprovado sem pendências).
- **`src/services/pdf/pdfJsCache.ts`, `src/components/PdfViewerModal.tsx` & `src/context/AppContext.tsx`**: extração de `pdfDocsCache`, `pdfDocsLoadingPromises` e `clearPdfJsCache` para `src/services/pdf/pdfJsCache.ts`, eliminando o *require cycle* `AppContext.tsx -> PdfViewerModal.tsx -> AppContext.tsx` e mantendo a reexportação `clearPdfJsCache` em `PdfViewerModal.tsx`.

### 🧪 Testes Automatizados
- **`tests/ritualCardsAndBatchPrint.test.tsx`**: ampliado com suíte de validação dos símbolos reais oficiais (correspondência exata, aliases, `Amaldiçoar Arma` Sangue/Morte, `onLight` vs `onDark` `<= 48KB`, fallback elemental, prioridade custom, referências `official:` e UI da galeria `RitualSymbolPickerModal`).

---

## 🛠️ Comando para Gerar o Próximo Release
```bash
npm run release 1.8.0-beta.7
```

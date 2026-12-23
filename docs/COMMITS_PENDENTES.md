# 🎯 Commits Pendentes

Registro das alterações prontas para commit com título e descrição detalhada no padrão **Conventional Commits**.

---

## ⏳ Fila de Commits Pendentes

### 1. Miniatura de prévia nos Estilos de Interface + gradiente nativo real no Android APK:

#### Título:
`fix(themes,android): adiciona previa em miniatura nos estilos e gradiente nativo real no APK`

#### Descrição (Body):
- Adiciona `<StyleMiniPreview />` puro-RN em `src/components/ThemeSelectorModal.tsx` exibindo prévia dinâmica de cabeçalho, cards, barra inferior e texturas (scanlines, grade, cantoneiras, moldura dupla) para os 14 estilos, contador de 280 combinações e selo sólido **Ativo**
- Remove as 5 `Views` circulares sobrepostas de `src/components/AtmosphericBackground.tsx` no Android/iOS, passando a usar `backgroundImage` com shaders nativos `RadialGradient` + `LinearGradient` do React Native 0.88+
- Adiciona `hexToRgbaCss` (sem espaços internos) e fade radial de 3 stops para mesma matiz `rgba(r,g,b,0)` em `src/theme/visualStyles.ts` (eliminando `transparent` e banding)
- Atualiza `tests/visualStyles.test.tsx` cobrindo miniaturas, badge `Ativo`, ausência de `View`s circulares no Android e sintaxe dos stops radiais

#### Comando Git Pronto:
```bash
git add src/theme/visualStyles.ts src/components/AtmosphericBackground.tsx src/components/ThemeSelectorModal.tsx tests/visualStyles.test.tsx docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "fix(themes,android): adiciona previa em miniatura nos estilos e gradiente nativo real no APK" -m "- Adiciona StyleMiniPreview puro-RN nos 14 estilos do ThemeSelectorModal com contador de 280 combinacoes e selo Ativo" -m "- Substitui circulos sobrepostos no Android por backgroundImage nativo (RadialGradient + LinearGradient) do RN 0.88+" -m "- Refina stops radiais para 3 pontos com rgba(r,g,b,0) sem espacos internos e atualiza visualStyles.test.tsx"
```

### 2. Sistema de 14 Estilos Visuais + 10 Temas Base (280 combinações) + modal padronizado em 2 colunas + gradiente e tipografia OFL:

#### Título:
`feat(themes,ui): expande para 14 estilos visuais e 10 temas em grade 2 colunas com gradiente e WCAG AA`

#### Descrição (Body):
- Adiciona 6 fontes OFL offline em `assets/fonts/` (`Cinzel`, `Crimson Pro`, `Girassol`, `Oswald`, `Space Grotesk`, `Special Elite`) e loader não bloqueante em `src/theme/typography.ts`
- Adiciona 4 novos temas base (`sobrevivente`, `cris`, `tenebris`, `santo_berco` — Escuro e Claro) em `src/theme/themes.ts`, totalizando 10 temas / 20 paletas oficiais
- Adiciona 14 estilos de interface em `src/theme/visualStyles.ts` (`dossie`, `cris_glass`, `arquivos_secretos`, `grimorio_oculto`, `foco_tatico`, `neo_brutal`, `crt_terminal`, `suico_industrial`, `hud_tatico`, `caderno_campo`, `art_deco`, `e_ink`, `soft_craft`, `classico`), totalizando 280 combinações com contraste WCAG 2.1 AA nas 140 variantes claras
- Padroniza `ThemeSelectorModal.tsx` exibindo **Estilo da Interface** e **Cor do Tema** na mesma grade compacta de 2 colunas dentro do `ScrollView`, com `header` e `Escuro / Claro` fixos no topo
- Suporta padrões sutis de fundo (`grain`, `scanlines`, `grid`) em `AtmosphericBackground.tsx`, banners em `OrdoEditorialPrimitives.tsx`, assinaturas de card em `EntityCard.tsx`, `CustomBottomTabBar.tsx` e `_layout.tsx`
- Corrige empilhamento de abas (`AtmosphericBackground` por cena opaca) e adiciona `surfaces.onPrimary` + cores condicionais `isDark` no modo Claro/Papel; validado com `typecheck`, `31/31` testes direcionados, `test:db` e `build:pc`

#### Comando Git Pronto:
```bash
git add assets/fonts/ src/theme/ src/components/AtmosphericBackground.tsx src/components/OrdoEditorialPrimitives.tsx src/components/ThemeSelectorModal.tsx src/components/CustomBottomTabBar.tsx src/components/EntityCard.tsx src/components/SupportCenterView.tsx src/app/_layout.tsx src/app/+html.tsx public/index.html "src/app/(tabs)/" "src/app/entity/" tests/setup.ts tests/themes.test.ts tests/visualStyles.test.tsx docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "feat(themes,ui): expande para 14 estilos visuais e 10 temas em grade 2 colunas com gradiente e WCAG AA" -m "- Adiciona 4 novos temas (sobrevivente, cris, tenebris, santo_berco) e 8 novos estilos (total: 14 estilos x 10 temas = 280 combinacoes)" -m "- Padroniza selecao de Cor do Tema no mesmo padrao de grade 2 colunas do Estilo da Interface" -m "- Adiciona padroes scanlines/grid/grain, token onPrimary, empilhamento corrigido e fontes OFL offline" -m "- Atualiza tests/themes.test.ts e tests/visualStyles.test.tsx validando 140 modos claros WCAG AA"
```

### 2. Correção do título `11 PDFs`, atualização dos 10 prints e re-renderização do vídeo promocional:

#### Título:
`fix(books,docs): corrige titulo para 11 PDFs e atualiza 10 prints e video promocional`

#### Descrição (Body):
- Corrige `headerTitle` em `src/app/(tabs)/_layout.tsx` de `Acervo de Livros (10 PDFs)` para `Acervo de Livros (11 PDFs)` e republica na Web (`npm run deploy:web`)
- Atualiza `video/scripts/capture_web_screenshots.mjs` para hidratar os 11 packs curados no IndexedDB (`1.766` entidades, `1.389` páginas), ocultar onboarding, popular Armaria/Campanha/Conversa IA e suportar `--only=books`
- Recaptura e audita visualmente todos os 10 prints de `docs/screenshots/` e os 9 prints 2x Retina de `video/public/screenshots/`, além de atualizar `docs/screenshots/README.md`
- Corrige strings remanescentes em `video/src/Promo.tsx` (`12 Paletas`) e `video/src/components/EndCard.tsx` (`1.766 ITENS`) e re-renderiza os vídeos finais em `video/out/`

#### Comando Git Pronto:
```bash
git add "src/app/(tabs)/_layout.tsx" docs/screenshots/ video/public/screenshots/ video/scripts/capture_web_screenshots.mjs video/src/Promo.tsx video/src/components/EndCard.tsx docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "fix(books,docs): corrige titulo para 11 PDFs e atualiza 10 prints e video promocional" -m "- Corrige headerTitle da aba Livros para Acervo de Livros (11 PDFs)" -m "- Atualiza script de captura com hidratacao dos 11 packs no IndexedDB e flag --only=books" -m "- Recaptura todos os 10 prints do README e 9 prints 2x Retina do video" -m "- Alinha textos de Promo.tsx (12 Paletas) e EndCard.tsx (1.766 ITENS) e re-renderiza videos"
```

### 2. Preparação completa para publicação pública (segurança, Open Graph, demo em 1 clique, CI e docs):

#### Título:
`chore(security,web,docs): blinda segredos e Drive, adiciona Open Graph, agente demo, CI e atualiza video/README`

#### Descrição (Body):
- Remove `EXPO_PUBLIC_DEFAULT_GEMINI_API_KEY`, `EXPO_PUBLIC_DEFAULT_GROQ_API_KEY` e `EXPO_PUBLIC_GDRIVE_BOOKS_FOLDER_URL` dos 3 perfis de `eas.json` e elimina fallbacks hardcoded do Drive em `src/utils/pdfUrl.ts`
- Blinda `scripts/build_web_pc.js` com `SAFE_PUBLIC_WEB_ENV_KEYS`, `EXPO_NO_DOTENV=1` e scanner pós-export `scanWebDistForLeakedSecrets` para impedir vazamento do `.env` local no bundle Web/PC
- Adiciona `public/og-image.png` (`1200×630`), meta tags Open Graph/Twitter/SEO em `public/index.html` e `src/app/+html.tsx`, além de validação obrigatória no build Web (`deploy:web` publicado no EAS Hosting)
- Cria `src/utils/demoAgent.ts` e integra o card **Explorar Agente de Demonstração** (`load-demo-agent-btn`) no estado vazio de `src/app/(tabs)/characters.tsx`
- Adiciona workflow CI (`.github/workflows/ci.yml`), remove `TEST_READY.md`, atualiza `README.md`, `video/src/copy.ts` e `video/LEGENDAS_POSTS.md` com números reais (`1.226` testes / `105` arquivos, `1.766` entidades, `6` temas / `12` paletas)
- Adiciona `tests/demoAgent.test.tsx` e amplia `tests/desktopPwaSupport.test.ts`, `tests/pdfUrl.test.ts`, `tests/compendiumPdfIntegration.test.tsx` e `tests/pdfViewerModes.test.tsx`

#### Comando Git Pronto:
```bash
git add eas.json src/utils/pdfUrl.ts src/utils/demoAgent.ts "src/app/(tabs)/characters.tsx" src/app/+html.tsx public/index.html public/og-image.png scripts/build_web_pc.js .github/workflows/ci.yml README.md TEST_READY.md video/src/copy.ts video/LEGENDAS_POSTS.md tests/demoAgent.test.tsx tests/desktopPwaSupport.test.ts tests/pdfUrl.test.ts tests/compendiumPdfIntegration.test.tsx tests/pdfViewerModes.test.tsx docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "chore(security,web,docs): blinda segredos e Drive, adiciona Open Graph, agente demo, CI e atualiza video/README" -m "- Remove chaves padrao de IA e URL do Drive de eas.json e fallbacks de pdfUrl.ts" -m "- Isola build_web_pc.js com allowlist, EXPO_NO_DOTENV=1 e scanner pos-export de segredos" -m "- Adiciona public/og-image.png e meta tags Open Graph/Twitter/SEO na Web" -m "- Adiciona Agente de Demonstracao em 1 clique no estado vazio de characters.tsx" -m "- Adiciona CI no GitHub Actions, remove TEST_READY.md e atualiza README e video promocional"
```

### 2. Filtros separados no Compêndio, filtro avançado por agente e indicador visual de scroll horizontal:

#### Título:
`feat(compendium,ui): separa linhas de filtro, adiciona filtro por agente e indicador de scroll horizontal`

#### Descrição (Body):
- Separa a 3ª linha de filtros em `src/app/(tabs)/index.tsx` mantendo Elementos Paranormais em linha própria e exibindo Círculos de Ritual / Tipos de Poder em uma 4ª linha contextual dedicada
- Adiciona filtro por Agente (modos `Tudo do agente` ignorando exclusões globais e `Compatível (Classe/NEX)`), ordenação, execução de ritual e filtros rápidos (`onlyWithDice`, `onlyWithPageRef`) em `src/types/compendium.ts`, `src/utils/compendiumAgentFilter.ts`, `OfflineDataRepository.ts`, `AppContext.tsx` e no modal de Filtros Avançados
- Cria `src/utils/horizontalScrollMetrics.ts` e `src/components/HorizontalScrollView.tsx` com trilho proporcional e setas clicáveis (tema claro/escuro e sincronização Web/Desktop isolada do Hermes Android) e migra todos os 52 scrolls horizontais do app em 22 arquivos (incluindo barras de ações e abas de `characters.tsx`)
- Adiciona `tests/horizontalScrollMetrics.test.ts` e `tests/compendiumAdvancedFilters.test.tsx`; validado com `npm run typecheck`, 50/50 testes direcionados e `npm run test:front` (344/344)

#### Comando Git Pronto:
```bash
git add src/utils/horizontalScrollMetrics.ts src/components/HorizontalScrollView.tsx src/utils/compendiumAgentFilter.ts src/types/compendium.ts src/repositories/IDataRepository.ts src/repositories/OfflineDataRepository.ts src/context/AppContext.tsx "src/app/(tabs)/index.tsx" "src/app/(tabs)/characters.tsx" "src/app/(tabs)/weapons.tsx" "src/app/(tabs)/master.tsx" "src/app/(tabs)/oracle.tsx" "src/app/(tabs)/table.tsx" "src/app/(tabs)/books.tsx" src/app/entity/editor.tsx src/components/AnnotationToolbar.tsx src/components/AppManualModal.tsx src/components/BookWhatsNewModal.tsx src/components/ConditionsModal.tsx src/components/CreateAgentModal.tsx src/components/ItemEditorModal.tsx src/components/LevelUpModal.tsx src/components/MasterScreenModal.tsx src/components/PdfViewerModal.tsx src/components/ProtectionModal.tsx src/components/RitualCardsBatchPrintModal.tsx src/components/RitualSymbolPickerModal.tsx src/components/ThreatCreatorModal.tsx src/components/WeaponEditorModal.tsx src/components/cardImage/RecordImageExportModal.tsx tests/horizontalScrollMetrics.test.ts tests/compendiumAdvancedFilters.test.tsx docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "feat(compendium,ui): separa linhas de filtro, adiciona filtro por agente e indicador de scroll horizontal" -m "- Separa Elementos Paranormais de Circulos de Ritual e Tipos de Poder em linhas distintas no Compendio" -m "- Adiciona filtro por Agente (modos Tudo do agente e Compativel), ordenacao, execucao e flags rapidas nos Filtros Avancados" -m "- Cria HorizontalScrollView com indicador proporcional e setas clicaveis e migra todos os scrolls horizontais do app" -m "- Adiciona testes unitarios/UI e valida typecheck e npm run test:front (344/344)"
```

### 2. Ocultar poderes já possuídos no NEX assistido + popup interativo de recálculo de atributos:

#### Título:
`feat(characters,progression): oculta poderes repetidos no avanco assistido e adiciona popup de recalculo`

#### Descrição (Body):
- Adiciona `isRepeatablePower` e `characterAlreadyHasPower` em `src/utils/progression.ts` para ocultar poderes de classe, gerais e paranormais já presentes em `entityIds` ou `abilities` manuais no `LevelUpModal`, preservando repetíveis (*Transcender*, *Treinamento em Perícia*, *Aprender Ritual*, *Foco em Perícia*, *<Habilidade> Aprimorada*)
- Cria `src/utils/recalculateStats.ts` com detecção de transcendências (incluindo poderes paranormais manuais, exceção de *Cultista Arrependido* e exclusão de *Dedo Decepado*), detalhamento linha a linha e aplicação seletiva sem duplicar bônus de itens ou máscara
- Cria `src/components/RecalculateStatsModal.tsx` (responsivo mobile/desktop, `BackHandler` protegido) com checkboxes por atributo, stepper manual de transcendências no card de SAN e toggle para sincronizar valores atuais
- Conecta o popup ao botão `Recalcular Status` e adiciona atalho `Recalcular` no card `Status Vital` em `src/app/(tabs)/characters.tsx`
- Adiciona `tests/recalculateStats.test.ts` (7 testes), `tests/recalculateStatsModal.test.tsx` (2 testes), amplia `tests/levelUpModal.test.tsx` e adapta o teste `1.5` de `tests/e2e/tier1_features_p1_p2.test.tsx`; validado com `npm run test:all` (1211/1211 + `typecheck` + `test:db`)

#### Comando Git Pronto:
```bash
git add src/utils/progression.ts src/components/LevelUpModal.tsx src/utils/recalculateStats.ts src/components/RecalculateStatsModal.tsx "src/app/(tabs)/characters.tsx" tests/recalculateStats.test.ts tests/recalculateStatsModal.test.tsx tests/levelUpModal.test.tsx tests/e2e/tier1_features_p1_p2.test.tsx docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "feat(characters,progression): oculta poderes repetidos no avanco assistido e adiciona popup de recalculo" -m "- Adiciona isRepeatablePower e characterAlreadyHasPower em progression.ts e filtra poderes ja possuidos no LevelUpModal mantendo repetiveis" -m "- Cria recalculateStats.ts com deteccao de transcendencias manuais, Cultista Arrependido, Dedo Decepado, breakdown detalhado e patch seletivo" -m "- Cria RecalculateStatsModal e integra ao botao Recalcular Status e ao card Status Vital em characters.tsx" -m "- Adiciona testes unitarios/UI e valida npm run test:all (1211 testes, typecheck e test:db)"
```

### 2. Persistência de Longa Duração do Login Google (Android APK + Web/PC PWA):

#### Título:
`fix(sync,auth,web): garante persistencia de longa duracao do login Google no Android e Web/PWA`

#### Descrição (Body):
- Impede perda do `GOOGLE_REFRESH_TOKEN` em falhas transitórias/offline no `GoogleDriveService.ts`, distinguindo revogação permanente (`invalid_grant`) de erro de rede e preservando o refresh token quando omitido na rotação
- Adiciona janela de renovação proativa (5 min), lock contra refresh concorrente (`refreshInFlight`), timer preventivo, retry automático em HTTP `401` na Drive API e `login_hint` + `prompt: ''` na reconexão Web GIS
- Implementa cofre cifrado AES-GCM 256-bit em IndexedDB (`vault` e `session_vault`) em `src/utils/secureStorage.ts` para manter sessão entre fechamentos de janela no PWA sem gravar tokens em `localStorage`
- Cria e implanta Edge Function `supabase/functions/google-oauth-broker/index.ts` (troca/refresh/revogação com `session_handle` cifrado e CORS restritivo) e configura `EXPO_PUBLIC_GOOGLE_OAUTH_BROKER_URL` em `eas.json` e `.env.example`
- Conecta renovação automática ao voltar ao foreground/online em `CloudSyncManager.ts` e botão `Reconectar Conta Google` com e-mail lembrado em `UserProfileModal.tsx`
- Adiciona `tests/googleAuthPersistence.test.ts` (7 testes) e valida `npm run test:all` (1201 testes) + `npm run build:pc`

#### Comando Git Pronto:
```bash
git add .env.example eas.json src/utils/secureStorage.ts src/services/sync/GoogleDriveService.ts src/services/sync/CloudSyncManager.ts src/components/UserProfileModal.tsx supabase/functions/google-oauth-broker/index.ts tests/googleAuthPersistence.test.ts docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "fix(sync,auth,web): garante persistencia de longa duracao do login Google no Android e Web/PWA" -m "- Preserva refresh_token em falhas offline/transitorias e distingue revogacao permanente invalid_grant em GoogleDriveService" -m "- Adiciona renovacao proativa (5 min), lock de concorrencia, retry automatico em 401 e prompt inteligente no Web GIS" -m "- Adiciona cofre cifrado AES-GCM em IndexedDB (vault/session_vault) em secureStorage.ts sem gravar em localStorage" -m "- Cria Edge Function google-oauth-broker e integra renovacao em foreground/online no CloudSyncManager e UI" -m "- Adiciona tests/googleAuthPersistence.test.ts e valida npm run test:all (1201 testes) e npm run build:pc"
```

### 2. Símbolos Ocultistas Reais de Ordem Paranormal nas Cartas & Interface + Higienização de Governança:

#### Título:
`feat(rituals,cards,themes): integra simbolos reais de Ordem Paranormal nas cartas A4, exportacao e UI`

#### Descrição (Body):
- Salva os 154 PNGs originais do Google Drive em `data/simbolos_drive/` (ignorado em `.gitignore`) e cria `scripts/sync_ritual_symbols.py` gerando `src/data/officialRitualSymbols.json` (`780.9 KB`, variantes `onLight` e `onDark`)
- Cria `src/utils/officialRitualSymbols.ts` (`resolveOfficialRitualSymbol`, `resolveElementSymbolUri`, `listOfficialRitualSymbols`, referências `official:<seção>:<chave>`) com prioridade `official:/custom -> official_ritual -> official_element -> svg fallback`
- Cria a galeria `src/components/RitualSymbolPickerModal.tsx` (abas Rituais/Elementos/Invocações, busca sem acentos, upload manual e reset automático) integrada ao Editor, Lote A4 e Exportação de Carta (incluindo suporte em `cardDataExtractor.ts`)
- Integra os símbolos reais nas Cartas de Rituais A4 (`ritualCardsPrinter.ts`), exportação SVG/PNG e cards padrão (`svgCardRenderer.ts`, `RecordImageCard.tsx`, `RecordImageExportModal.tsx`), Lote A4 (`RitualCardsBatchPrintModal.tsx`), Detalhes/Editor de Rituais (`entity/[id].tsx`, `entity/editor.tsx`) e Seletor de Temas (`ThemeSelectorModal.tsx`)
- Amplia testes em `tests/ritualCardsAndBatchPrint.test.tsx` e higieniza `docs/SOLICITACOES.md`, `docs/ATUALIZACOES_PENDENTES.md` e `docs/COMMITS_PENDENTES.md`

#### Comando Git Pronto:
```bash
git add .gitignore scripts/sync_ritual_symbols.py src/data/officialRitualSymbols.json src/utils/officialRitualSymbols.ts src/services/cardImage/cardDataExtractor.ts src/utils/ritualCardsPrinter.ts src/services/cardImage/svgCardRenderer.ts src/components/cardImage/RecordImageCard.tsx src/components/cardImage/RecordImageExportModal.tsx src/components/RitualCardsBatchPrintModal.tsx src/components/RitualSymbolPickerModal.tsx src/components/ThemeSelectorModal.tsx "src/app/entity/[id].tsx" src/app/entity/editor.tsx tests/ritualCardsAndBatchPrint.test.tsx docs/SOLICITACOES.md docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "feat(rituals,cards,themes): integra simbolos reais de Ordem Paranormal nas cartas A4, galeria e UI" -m "- Cria scripts/sync_ritual_symbols.py e gera bundle otimizado officialRitualSymbols.json (onLight/onDark) mantendo originais do Drive em data/simbolos_drive/ no .gitignore" -m "- Implementa resolveOfficialRitualSymbol, resolveElementSymbolUri e referencias leves official:<secao>:<chave> com prioridade sobre fallback automatico" -m "- Cria galeria RitualSymbolPickerModal (busca, abas, upload manual e reset) conectada ao Editor, Lote A4 e Exportacao de Carta" -m "- Atualiza impressao A4, exportacao SVG/PNG, preview de cards, detalhes de rituais e ThemeSelectorModal; amplia testes e governanca"
```

### 3. Atualização de Dependências do Expo SDK 58 & Remoção de Require Cycle (`AppContext` ↔ `PdfViewerModal`):

#### Título:
`chore(deps,pdf): atualiza dependencias do Expo SDK 58 e remove require cycle de AppContext/PdfViewerModal`

#### Descrição (Body):
- Atualiza as 17 dependências compatíveis com o Expo SDK 58 via `npx expo install --fix` (`expo ~58.1.4`, `expo-router ~58.1.1`, `react-native 0.88.2`, `react-native-safe-area-context ~5.11.1`, `react-native-screens ~4.31.0`, etc.) e registra `"expo-status-bar"` nos plugins de `app.json`
- Extrai `pdfDocsCache`, `pdfDocsLoadingPromises` e `clearPdfJsCache` para `src/services/pdf/pdfJsCache.ts`, removendo a dependência circular entre `src/context/AppContext.tsx` e `src/components/PdfViewerModal.tsx`
- Atualiza `docs/ATUALIZACOES_PENDENTES.md` e `docs/COMMITS_PENDENTES.md` após aprovação integral em `npm run test:all`

#### Comando Git Pronto:
```bash
git add package.json package-lock.json app.json src/services/pdf/pdfJsCache.ts src/components/PdfViewerModal.tsx src/context/AppContext.tsx docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "chore(deps,pdf): atualiza dependencias do Expo SDK 58 e remove require cycle de AppContext/PdfViewerModal" -m "- Atualiza 17 pacotes do Expo SDK 58 (expo ~58.1.4, react-native 0.88.2, expo-router ~58.1.1) e plugin expo-status-bar em app.json" -m "- Move cache de documentos PDF.js (clearPdfJsCache) para src/services/pdf/pdfJsCache.ts eliminando require cycle com AppContext" -m "- Valida com npx expo install --check e npm run test:all (1194 testes e typecheck)"
```

---

## 📜 Histórico de Commits Recentes

### ✅ 1. Preparação da Release v1.9.0-beta.2 (versionCode 27):
```bash
git add package.json app.json version.json docs/RELEASE_NOTES.md docs/HISTORICO_RELEASES.md docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "chore(release): prepara versao v1.9.0-beta.2 (versionCode 27)" \
  -m "- Atualiza versao em package.json, app.json e version.json para 1.9.0-beta.2" \
  -m "- Incrementa android.versionCode para 27 em app.json" \
  -m "- Gera docs/RELEASE_NOTES.md e arquiva notas da v1.9.0-beta.2 em docs/HISTORICO_RELEASES.md" \
  -m "- Reseta docs/ATUALIZACOES_PENDENTES.md para o proximo ciclo e atualiza docs/COMMITS_PENDENTES.md"
git tag v1.9.0-beta.2
```

### ✅ 1. Preparação da Release v1.9.0-beta.1 (versionCode 26):
```bash
git add package.json app.json version.json docs/RELEASE_NOTES.md docs/HISTORICO_RELEASES.md docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "chore(release): prepara versao v1.9.0-beta.1 (versionCode 26)" \
  -m "- Atualiza versao em package.json, app.json e version.json para 1.9.0-beta.1" \
  -m "- Incrementa android.versionCode para 26 em app.json" \
  -m "- Gera docs/RELEASE_NOTES.md e arquiva notas da v1.9.0-beta.1 em docs/HISTORICO_RELEASES.md" \
  -m "- Reseta docs/ATUALIZACOES_PENDENTES.md para o proximo ciclo e atualiza docs/COMMITS_PENDENTES.md"
git tag v1.9.0-beta.1
```

### ✅ 1. Preparação da Release v1.8.0-beta.10 (versionCode 25):
```bash
git add package.json app.json version.json docs/RELEASE_NOTES.md docs/HISTORICO_RELEASES.md docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "chore(release): prepara versao v1.8.0-beta.10 (versionCode 25)" \
  -m "- Atualiza versao em package.json, app.json e version.json para 1.8.0-beta.10" \
  -m "- Incrementa android.versionCode para 25 em app.json" \
  -m "- Gera docs/RELEASE_NOTES.md e arquiva notas da v1.8.0-beta.10 em docs/HISTORICO_RELEASES.md" \
  -m "- Reseta docs/ATUALIZACOES_PENDENTES.md para o proximo ciclo e atualiza docs/COMMITS_PENDENTES.md"
git tag v1.8.0-beta.10
```

### ✅ 1. Preparação da Release v1.8.0-beta.9 (versionCode 24):
```bash
git add package.json app.json version.json docs/RELEASE_NOTES.md docs/HISTORICO_RELEASES.md docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "chore(release): prepara versao v1.8.0-beta.9 (versionCode 24)" \
  -m "- Atualiza versao em package.json, app.json e version.json para 1.8.0-beta.9" \
  -m "- Incrementa android.versionCode para 24 em app.json" \
  -m "- Gera docs/RELEASE_NOTES.md e arquiva notas da v1.8.0-beta.9 em docs/HISTORICO_RELEASES.md" \
  -m "- Reseta docs/ATUALIZACOES_PENDENTES.md para o proximo ciclo e atualiza docs/COMMITS_PENDENTES.md"
git tag v1.8.0-beta.9
```

### ✅ 1. Preparação da Release v1.8.0-beta.8 (versionCode 23):
```bash
git add package.json app.json version.json docs/RELEASE_NOTES.md docs/HISTORICO_RELEASES.md docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "chore(release): prepara versao v1.8.0-beta.8 (versionCode 23)" \
  -m "- Atualiza versao em package.json, app.json e version.json para 1.8.0-beta.8" \
  -m "- Incrementa android.versionCode para 23 em app.json" \
  -m "- Gera docs/RELEASE_NOTES.md e arquiva notas da v1.8.0-beta.8 em docs/HISTORICO_RELEASES.md" \
  -m "- Reseta docs/ATUALIZACOES_PENDENTES.md para o proximo ciclo e atualiza docs/COMMITS_PENDENTES.md"
git tag v1.8.0-beta.8
```

### ✅ 1. Preparação da Release v1.8.0-beta.7 (versionCode 22):
```bash
git add package.json app.json version.json docs/RELEASE_NOTES.md docs/HISTORICO_RELEASES.md docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "chore(release): prepara versao v1.8.0-beta.7 (versionCode 22)" \
  -m "- Atualiza versao em package.json, app.json e version.json para 1.8.0-beta.7" \
  -m "- Incrementa android.versionCode para 22 em app.json" \
  -m "- Gera docs/RELEASE_NOTES.md e arquiva notas da v1.8.0-beta.7 em docs/HISTORICO_RELEASES.md" \
  -m "- Reseta docs/ATUALIZACOES_PENDENTES.md para o proximo ciclo e atualiza docs/COMMITS_PENDENTES.md"
git tag v1.8.0-beta.7
```

### ✅ 1. Preparação da Release v1.8.0-beta.6 (versionCode 21):
```bash
git add package.json app.json version.json docs/RELEASE_NOTES.md docs/HISTORICO_RELEASES.md docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "chore(release): prepara versao v1.8.0-beta.6 (versionCode 21)" \
  -m "- Atualiza versao em package.json, app.json e version.json para 1.8.0-beta.6" \
  -m "- Incrementa android.versionCode para 21 em app.json" \
  -m "- Gera docs/RELEASE_NOTES.md e arquiva notas da v1.8.0-beta.6 em docs/HISTORICO_RELEASES.md" \
  -m "- Reseta docs/ATUALIZACOES_PENDENTES.md para o proximo ciclo e atualiza docs/COMMITS_PENDENTES.md"
git tag v1.8.0-beta.6
```

### ✅ 2. Cartas de Rituais Padronizadas, Símbolos & Impressão em Lote A4 (`SOL-MEL-007` / `v1.8.0-beta.6`):
- **Título**: `feat(rituals,cards,print): adiciona cartas de rituais padronizadas, simbolos e impressao em lote A4 (SOL-MEL-007)`
- **Resumo**: Adiciona `symbolImageUri` (`<= 48KB`), layout padronizado bipartido de Carta de Ritual (PNG/SVG e RN, modo Fundo Branco econômico e `customBgImageUri`), extração canônica de Discente/Verdadeiro e impressão em lote A4 (`2×2`, `2×3`, `3×3`) com cobertura em `tests/ritualCardsAndBatchPrint.test.tsx`.

### ✅ 3. Agente Especializado Supabase (`supabase-ops-guardian`) & Resolução Automática via CLI (`v1.8.0-beta.6`):
- **Título**: `feat(agents,supabase): cria especialista supabase-ops-guardian e automatiza resolucao CLI no upload de packs`
- **Resumo**: Cria a skill `.agents/skills/supabase-ops-audit/SKILL.md`, integra roteamento obrigatório em `GEMINI.md`, `data/request_triage_questions.json` e skills, adiciona resolução automática de `service_role` via CLI em `scripts/upload_curated_packs.js` e amplia `tests/curatedBookPacks.test.ts`.

### ✅ 1. Preparação da Release v1.8.0-beta.5 (versionCode 20):
```bash
git add package.json app.json version.json docs/RELEASE_NOTES.md docs/HISTORICO_RELEASES.md docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "chore(release): prepara versao v1.8.0-beta.5 (versionCode 20)" \
  -m "- Atualiza versao em package.json, app.json e version.json para 1.8.0-beta.5" \
  -m "- Incrementa android.versionCode para 20 em app.json" \
  -m "- Gera docs/RELEASE_NOTES.md e arquiva notas da v1.8.0-beta.5 em docs/HISTORICO_RELEASES.md" \
  -m "- Reseta docs/ATUALIZACOES_PENDENTES.md para o proximo ciclo e atualiza docs/COMMITS_PENDENTES.md"
git tag v1.8.0-beta.5
```

### ✅ Lote 13 — G.L.I.T.C.H.: Respostas Curtas & Diálogo Curto entre 2 Personas (`SOL-MEL-001` / `v1.8.0-beta.5`):
- **Título**: `feat(ai,oracle): adiciona toggle de respostas curtas e dialogo curto entre 2 personas no roleplay livre (Lote 13)`
- **Resumo**: Adiciona `shortResponses` (`SHORT_RESPONSE_MAX_TOKENS = 550` em Gemini, Groq, OpenRouter e Ollama `/api/chat` + `/v1/chat/completions`), `secondaryRelicPersona`, `AiDialogueTurn`, `resolveSecondaryRelicPersona`, `parseDualPersonaDialogue` em 1 única requisição, fallback offline via `specificTargets` em `AiOfflineEngine.ts`, sanitização de `[FALA: ...]` em `AiClient.ts` e `GlitchVoiceService.ts`, toggle `"⚡ Curtas"` e seletor `"2ª:"` exclusivo do Roleplay Livre em `oracle.tsx`, e turnos coloridos em `AiChatMessageItem.tsx`.

### ✅ Lote 12 — Progressão NEX 35%/INT, Compressão de Avatar no Android & Consentimento LGPD (`SOL-ERR-005` + `SOL-MEL-005` + `SOL-MEL-003` / `v1.8.0-beta.5`):
- **Título**: `feat(levelup,avatar,support,lgpd): adiciona pericia por INT, compressao de avatar Android (96KB) e consentimento LGPD persistente (Lote 12)`
- **Resumo**: Mantém regra canônica de Grau de Treinamento (NEX 35%/70%) com aviso explicativo/cota e concede escolha de `+1` perícia treinada ao subir INT nos marcos 20/50/80/95% em `LevelUpModal.tsx`; instala `expo-image-manipulator` (`~58.0.16`), eleva `MAX_AVATAR_BYTES` para `96KB` (`256×256` JPEG) com `compressNativeAvatarUri` em `agentAvatar.ts`; persiste consentimento LGPD versionado e revogável em `SupportService.ts`/`SupportCenterView.tsx` com limpeza em `OfflineDataRepository.clearAllLocalData()` e alinhamento em `legalDocs.ts`, `docs/PRIVACY.md` e `public/privacy/index.html`.

### ✅ Lote 11 — Armaria, Categorias Canônicas, Navegação Web & Armadura dos Couraças (`SOL-ERR-006` + `SOL-ERR-001` + `SOL-MEL-002` / `v1.8.0-beta.5`):
- **Título**: `fix(armory,rules,web,protections): corrige popstate na ficha, categorias de armas/Remendao e integra Armadura dos Couracas (Lote 11)`
- **Resumo**: Cria `webHistoryGuard.ts` evitando fechamento involuntário por `popstate` em `characters.tsx` e `master.tsx` na Web; aplica `+2/+1` de maldições em armas (`weapons.ts`), exclui armas/proteções de *Remendão* (`inventoryItems.ts`), alinha `PrintSheetModal.tsx`, sincroniza Inventário ↔ Armaria (`WeaponEditorModal.tsx` + `characters.tsx`) com badge `Cat.` e chips de agentes vinculados em `weapons.tsx`; extrai `item__arquivos_secretos_03__armaduras_dos_couracas` (*AS #03* p. 115) em `parse_entities.py` (`DEFAULT_PACK_VERSION = 2026.12.13-v1`) e integra suporte completo/gated em `protections.ts`, `proficiencies.ts` e `ProtectionModal.tsx`.

### ✅ Lote 10 — Presença/ID Único por Dispositivo, Troca de Agente e Ferramentas do Mestre no VTT (`SOL-ERR-004` + `SOL-MEL-004` + `SOL-MEL-006` / `v1.8.0-beta.5`):
- **Título**: `feat(vtt,sync): corrige presenca/id unico por dispositivo, troca de agente e ferramentas do mestre (Lote 10)`
- **Resumo**: Substitui `user_local_1` por UUID único persistente em `userIdentity.ts` e `OfflineDataRepository.ts` com proteção contra regressão no `SmartMergeEngine.ts`; corrige `processPresenceSync`/`join`/`leave` no `SupabaseTableConnector.ts`, expõe `tableConnectionMode`/`tableFallbackNotice` no `VirtualTableManager.ts` e `AppContext.tsx`; adiciona modal `"Trocar Agente"` (incluindo modo Espectador), controles de combate (com banner `vtt-hidden-turn-banner`), sussurros direcionados, pistas e menu `"Ferramentas do Mestre"` em `table.tsx`.

### ✅ Lote 9 — Estabilização do Leitor de PDF Web/PC (`SOL-ERR-002` / `v1.8.0-beta.5`):
- **Título**: `fix(pdf,web): elimina loop de flicker no leitor pdf web/pc e estabiliza modos scroll, pagina e iframe (SOL-ERR-002)`
- **Resumo**: Evita requisições 404 para `/api/pdf-page` em hosts estáticos/PWA sem servidor explícito (`pdfUrl.ts`), prioriza `PDF.js` local/IndexedDB em `PdfViewerModal.tsx`, separa estados de erro e modo de renderização, deduplica leitura em voo, usa buffer offscreen e estabiliza chave de `<iframe>` em `pdf_native`, mantendo `NativePdfReader.native.tsx` intacto.

### ✅ 1. Preparação da Release v1.8.0-beta.4 (versionCode 19):
```bash
git add package.json app.json version.json docs/RELEASE_NOTES.md docs/HISTORICO_RELEASES.md docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "chore(release): prepara versao v1.8.0-beta.4 (versionCode 19)" \
  -m "- Atualiza versao em package.json, app.json e version.json para 1.8.0-beta.4" \
  -m "- Incrementa android.versionCode para 19 em app.json" \
  -m "- Gera docs/RELEASE_NOTES.md e arquiva notas da v1.8.0-beta.4 em docs/HISTORICO_RELEASES.md" \
  -m "- Reseta docs/ATUALIZACOES_PENDENTES.md para o proximo ciclo e atualiza docs/COMMITS_PENDENTES.md"
git tag v1.8.0-beta.4
```

### ✅ Correção Emergencial — Hidratação de Packs Curados, Texto Oficial Pós-Sync, Senha Mestre & Proteção de Habilidades (`SOL-ERR-003` + `SOL-ERR-007`):
- **Título**: `fix(packs,sync,characters): restaura hidratacao de packs curados, Texto Oficial e habilidades pendentes (SOL-ERR-003, SOL-ERR-007)`
- **Resumo**: Corrige `getInstalledPackVersion()` sem fallback para `unlockedBooksMap` e poda `metaMap` órfão; adiciona `hasPhysicalPdfOffline()`, reativa download de PDFs do Drive e hidrata packs faltantes no `CloudSyncManager` e no boot; adiciona autenticação server-side opcional por Senha Mestre na Edge Function `curated-book-pack` (`CURATED_PACK_MASTER_PASSWORD_HASHES`); preserva habilidades, origens e trilhas de packs pendentes na ficha (`pendingPackEntities.ts` + `characters.tsx`) e exibe ação `"Sincronizar Packs Pendentes"`, contadores dinâmicos no Compêndio e testes de regressão em `tests/curatedBookPacks.test.ts`.

### ✅ 1. Preparação da Release v1.8.0-beta.3 (versionCode 18):
```bash
git add package.json app.json version.json docs/RELEASE_NOTES.md docs/HISTORICO_RELEASES.md docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "chore(release): prepara versao v1.8.0-beta.3 (versionCode 18)" \
  -m "- Atualiza versao em package.json, app.json e version.json para 1.8.0-beta.3" \
  -m "- Incrementa android.versionCode para 18 em app.json" \
  -m "- Gera docs/RELEASE_NOTES.md e arquiva notas da v1.8.0-beta.3 em docs/HISTORICO_RELEASES.md" \
  -m "- Reseta docs/ATUALIZACOES_PENDENTES.md para o proximo ciclo e atualiza docs/COMMITS_PENDENTES.md"
git tag v1.8.0-beta.3
```

### ✅ Lote 8 — Nova Identidade Visual & Assets Multiplataforma (`SOL-MEL-011` / `v1.8.0-beta.3`):
- **Título**: `feat(brand,assets): aplica nova identidade visual, banner e icones multiplataforma (SOL-MEL-011)`
- **Resumo**: Regenera todos os ícones limpos (`1024`/`512`/`192`), Adaptive Icon (`66%` *safe zone*), lockup vertical de Splash e banner 16:9 (`assets/`, `public/` e `video/public/`), atualiza os 20 recursos nativos Android (`drawable-*/splashscreen_logo.png` e `mipmap-*/ic_launcher*.webp`), unifica `#0A0A0C` em `colors.xml` e `app.json`, incrementa `CACHE_NAME` em `public/sw.js` (`v3`), aplica banner no `README.md` e logo em `UserProfileModal.tsx`, adiciona validação em `tests/desktopPwaSupport.test.ts` e atualiza a governança.

### ✅ Lotes 5, 6 e 7 — Central do Mestre, VTT, Packs Curados GPL-3.0, Cenas SH, Avatar/Diário, Mural & QoL (`v1.8.0-beta.3`):
- **Título**: `feat(master,vtt,packs,qol): conclui lotes 5, 6 e 7 para v1.8.0-beta.3`
- **Resumo**: Consolida **Lote 5** (`SOL-MEL-005`/`006`: balanceador de encontros NEX × VD, Escudo do Mestre offline e segurança/PIN/sussurros/handouts no VTT), **Lote 6** (`SOL-ERR-004`: escopo GPL-3.0, remoção dos seeds protegidos do repositório/bundle, packs curados sob demanda com prova SHA-256 3×64KB e Edge Function `curated-book-pack`) e **Lote 7** (`SOL-MEL-007` a `010`: rastreador *Sobrevivendo ao Horror*, retrato `≤ 40KB` + Diário de Sessões, Mural de Investigação adaptativo + Timer ao vivo/Som procedural, Onboarding de 3 passos e atalhos `Ctrl+K`/`Esc`), além da estabilização de rolagem em `oracle.tsx` / `frontendOracle.test.tsx`.

### ✅ 1. Preparação da Release v1.8.0-beta.2 (versionCode 17):
```bash
git add package.json app.json version.json docs/RELEASE_NOTES.md docs/HISTORICO_RELEASES.md docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "chore(release): prepara versao v1.8.0-beta.2 (versionCode 17)" \
  -m "- Atualiza versao em package.json, app.json e version.json para 1.8.0-beta.2" \
  -m "- Incrementa android.versionCode para 17 em app.json" \
  -m "- Gera docs/RELEASE_NOTES.md e arquiva notas da v1.8.0-beta.2 em docs/HISTORICO_RELEASES.md" \
  -m "- Reseta docs/ATUALIZACOES_PENDENTES.md para o proximo ciclo e atualiza docs/COMMITS_PENDENTES.md"
git tag v1.8.0-beta.2
```

### ✅ Lote 3 — G.L.I.T.C.H. Multi-Conversas & Variantes Claro/Escuro para Todos os Temas (`SOL-MEL-001` + `SOL-MEL-002`):
- **Título**: `feat(privacy,security,a11y,ai,theme): implementa LGPD, hardening, WCAG 2.1, multi-conversas GLITCH e 6 temas claro-escuro`
- **Resumo**: Consolida adequação LGPD (`SOL-ERR-001`), hardening mobile/Web/Edge (`SOL-ERR-002`), acessibilidade WCAG 2.1 (`SOL-ERR-003`), G.L.I.T.C.H. multi-conversas (`SOL-MEL-001` até 8 threads/100 msgs + botão Ir para o fim) e variantes Claro/Escuro calibradas para todos os 6 temas (`SOL-MEL-002`).

### ✅ Lote 4 — Assistente de Interlúdio (`SOL-MEL-003`) & Rastreadores Táticos de Sobrevivência (`SOL-MEL-004`):
- **Título**: `feat(sheet,rules): implementa Cena de Interludio e Rastreadores Taticos de Sobrevivencia`
- **Resumo**: Adiciona campos opcionais de condições/turnos/munição em `CharacterSheet`, motor canônico `src/utils/interlude.ts` + `InterludeModal`, motor `src/utils/conditionsEffects.ts` + `ConditionsModal` integrados a Defesa/Deslocamento/`rollPenalties`/VTT, contadores `0/3`, Dano Massivo, Munição por Cena e Undo rápido em `characters.tsx`, com cobertura em `tests/interlude.test.ts`, `tests/conditionsEffects.test.ts` e `tests/lote4InterludeAndSurvival.test.tsx`.

### ✅ Revisão dos Vídeos Promocionais com Imagens Reais & Remoção da Cena do Mestre:
- **Título**: `chore(marketing): revisa videos promocionais com imagens reais e remove cena da area do mestre`
- **Resumo**: Adiciona `video/scripts/capture_web_screenshots.mjs` e capturas reais 2x Retina em `video/public/screenshots/`, atualiza componentes Remotion (`Promo`, `PhoneFrame`, `DesktopFrame`, `EndCard`, `CtaBadge`, `copy` e `TacticalHudOverlay`) e remove referências à Área/Central do Mestre substituindo por Armaria e 7 Temas.

### ✅ 1. Preparação da Release v1.8.0-beta.1 (versionCode 16):
```bash
git add package.json app.json version.json docs/RELEASE_NOTES.md docs/HISTORICO_RELEASES.md docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "chore(release): prepara versao v1.8.0-beta.1 (versionCode 16)" \
  -m "- Atualiza versao em package.json, app.json e version.json para 1.8.0-beta.1" \
  -m "- Incrementa android.versionCode para 16 em app.json" \
  -m "- Gera docs/RELEASE_NOTES.md e arquiva notas da v1.8.0-beta.1 em docs/HISTORICO_RELEASES.md" \
  -m "- Reseta docs/ATUALIZACOES_PENDENTES.md para o proximo ciclo e atualiza docs/COMMITS_PENDENTES.md"
git tag v1.8.0-beta.1
```

### ✅ 2. Resumo de Novidades por Livro / PDF ("O Que Traz") (`v1.8.0-beta.1`):
- **Título**: `feat(books,compendium): adiciona resumo estruturado de novidades por livro e PDF`
- **Resumo**: Cria `src/utils/bookWhatsNew.ts`, expõe `categoryCounts` em `CatalogBookInfo`, cria `BookWhatsNewModal`/`BookWhatsNewContent` (com prévia segura sem vazar entidades bloqueadas, proteção anti-bubbling na Web e `BackHandler` Android), integra badges e **Ver Resumo** em `books.tsx` (memoizado) + **O que traz** e atalho pós-upload em `PdfUploadAccessModal.tsx`, adiciona testes em `tests/bookWhatsNew.test.ts` e `tests/frontendBooks.test.tsx` e atualiza governança para `v1.8.0-beta.1`.

### ✅ 1. Adição do Suplemento *Arquivos Secretos #11 (v1.1)* ao Compêndio, Leitor de PDFs e Regras (`v1.8.0-beta.1`):
- **Título**: `feat(compendium,pdf,rules): extrai e integra Arquivos Secretos #11 (v1.1) ao compendio e leitor`
- **Resumo**: Extrai e indexa integralmente `Arquivos-Secretos-11-v1.1.pdf` (118 páginas, 57 novas entidades → 11 livros, 1.389 páginas, 1.768 entidades), adiciona parsers em `scripts/parse_entities.py`, filtra PDFs não-oficiais em `extract_raw_pages.py`/`extract_all.py`, registra assinatura SHA-256 em `PdfAccessService.ts`, aplica `-2 SAN` permanente de *Ex-Carcaça Vermelha* (inclusive por `originId`/habilidade) em `progression.ts` e atualiza contadores globais e testes.

### ✅ 1. Preparação da Release v1.7.0-beta.3 (versionCode 15):
```bash
git add package.json app.json version.json docs/RELEASE_NOTES.md docs/HISTORICO_RELEASES.md docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "chore(release): prepara versao v1.7.0-beta.3 (versionCode 15)" \
  -m "- Atualiza versao em package.json, app.json e version.json para 1.7.0-beta.3" \
  -m "- Incrementa android.versionCode para 15 em app.json" \
  -m "- Gera docs/RELEASE_NOTES.md e arquiva notas da v1.7.0-beta.3 em docs/HISTORICO_RELEASES.md" \
  -m "- Reseta docs/ATUALIZACOES_PENDENTES.md para o proximo ciclo e atualiza docs/COMMITS_PENDENTES.md"
git tag v1.7.0-beta.3
```

### ✅ Resolução do Lote Discord — Soqueira, Armaria Web & Calibração/Tipografia PDF (`#ORD-52534U`, `#ORD-3902LE`, `#ORD-46569C`, `#ORD-19123H`, `#ORD-6553L7`, `#ORD-5112AB`) (2026-11-28):
- **Título**: `fix(armory,printer,compendium): resolve lote do Discord com Soqueira, Armaria Web e calibracao PDF`
- **Resumo**: Corrige fechamento involuntário do seletor de arma base na Web isolando `pushState`/`popstate` com `useRef` em `WeaponEditorModal`, `weapons.tsx` e `PdfViewerModal`; recalibra pixel a pixel frente e verso das fichas *Sobrevivendo ao Horror* e *Livro Base* e adiciona tipografia offline estilo Ordem nos numerais e romanos em `sheetPrinter.ts`; corrige resumo de *Golpe Demolidor* + 6 habilidades truncadas e cria `abilityCost.ts` para exibir custo real em PE/PD/SAN; habilita *Soqueira* e mais 7 armas/itens especiais dos suplementos na Armaria com modificações e maldições corpo a corpo; amplia testes (`1.008/1.008` aprovados).

### ✅ Supressão de Modal de Atualização na Web, Deploy Automatizado & Links no README (`SOL-ERR-001` / `SOL-MEL-001` / `SOL-MEL-002`) (2026-11-23):
- **Título**: `fix(web,docs): desativa modal de atualizacao na web, adiciona deploy:web e links no README`
- **Resumo**: Suprime o modal de atualização manual e a checagem estilo APK na Web (`Platform.OS === 'web'`) preservando o fluxo no Android, atualiza Service Worker para `ordo-companion-pwa-v2`, adiciona script `npm run deploy:web` (`eas deploy --prod`), atualiza `README.md` com links oficiais Web/PC/Android APK e amplia testes automatizados.

### ✅ Modo Opcional de Pontos de Determinação (PD — *Sobrevivendo ao Horror*, `SOL-MEL-001`) (2026-11-23):
- **Título**: `feat(rules,characters): adiciona modo opcional de Pontos de Determinacao (PD) de Sobrevivendo ao Horror`
- **Resumo**: Adiciona campos opcionais `useDeterminationPoints`/`pdCurrent`/`pdMax`/`pdTemp`, fórmulas canônicas (SH p. 105–106) em `progression.ts`, fluxo completo em `CreateAgentModal`, `LevelUpModal`, `AttackPreparationModal`, `characters.tsx`, `master.tsx`, `table.tsx`, `tableSessionExportService.ts`, `sheetPrinter.ts` (SH), `PrintSheetModal`, `RecordPreviewModal`, `agentSharing.ts` e `AiKnowledgeRetrieval.ts`, com cobertura em `tests/determinationPoints.test.ts`.

### ✅ 1. Preparação da Release v1.7.0-beta.2 (versionCode 14):
```bash
git add package.json app.json version.json docs/RELEASE_NOTES.md docs/HISTORICO_RELEASES.md docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "chore(release): prepara versao v1.7.0-beta.2 (versionCode 14)" \
  -m "- Atualiza versao em package.json, app.json e version.json para 1.7.0-beta.2" \
  -m "- Incrementa android.versionCode para 14 em app.json" \
  -m "- Gera docs/RELEASE_NOTES.md e arquiva notas da v1.7.0-beta.2 em docs/HISTORICO_RELEASES.md" \
  -m "- Reseta docs/ATUALIZACOES_PENDENTES.md para o proximo ciclo e atualiza docs/COMMITS_PENDENTES.md"
git tag v1.7.0-beta.2
```

### ✅ Varredura Geral e Eliminação de Botões/Controles Duplicados em Todas as Telas e Modais (`SOL-MEL-001`) (2026-11-22):
- **Título**: `refactor(ui): elimina botoes duplicados e padroniza acoes em todas as telas e modais`
- **Resumo**: Lotes 1 a 5 eliminando botões/controles redundantes em 48 telas e modais, ocultando atalho G.L.I.T.C.H. quando Oráculo está ativo/fixado, removendo 7 botões Manual/Regras duplicados, centralizando Suporte/Temas/Backup no `UserProfileModal`, adicionando `tests/uiDeduplicationRegression.test.tsx` e atualizando 10 suítes de frontend/navegação.

### ✅ Núcleo Essencial do Livro Base Liberado por Padrão (Sem Expor PDF — `SOL-MEL-001`) (2026-11-22):
- **Título**: `feat(compendium,pdf): libera nucleo essencial do Livro Base por padrao mantendo PDF bloqueado`
- **Resumo**: Separa acesso de dados (`isEntityUnlocked`, liberando 3 Classes, 28 Perícias e 37 Condições do Livro Base) do acesso ao PDF (`isBookUnlocked`, leitor e outros 9 livros bloqueados), remove fallbacks de abertura sem upload e atualiza `tests/pdfAccessAndUnlock.test.tsx` e `tests/deletePdfBook.test.tsx`.

### ✅ Vestimentas com Duas Perícias e Bônus Extras na Impressão PDF & Ficha Ativa (`SOL-ERR-001` / `SOL-ERR-002`) (2026-11-22):
- **Título**: `fix(printer,rules): soma vestimentas duplas e todos os bonus/campos extras na impressao PDF e ficha ativa`
- **Resumo**: Suporta multi-perícia (`Função Adicional` / `Amuleto Sagrado`), maldições e poderes passivos em `inventorySkills.ts`, `inventoryItems.ts`, `progression.ts`, `sheetPrinter.ts`, `PrintSheetModal.tsx` e `characters.tsx`, com ampliação de `tests/rulesInventorySkills.test.ts` e `tests/sheetPrinter.test.ts`.

### ✅ Vídeo Promocional Multiplataforma (Celular Android APK + PC Web/Desktop PWA) (2026-11-22):
- **Título**: `chore(marketing): adiciona showcase PC Desktop PWA no video promocional e thumbnail`
- **Resumo**: Cria `DesktopFrame.tsx` e atualiza `video/src/Promo.tsx`, `copy.ts`, `EndCard.tsx`, legendas e `docs/PLANO_VIDEO_PROMOCIONAL.md` com showcase multiplataforma Celular + PC e Thumbnail Duo Showcase.

### ✅ Correção & Validação Completa da Central de Suporte / Discord no Android, Web e Edge Function (`SOL-ERR-002`) (2026-11-22):
- **Título**: `fix(support,android): corrige envio ao discord no celular, reenvio local e roteamento da edge function`
- **Resumo**: Corrige `handleOpenDiscord` no Android APK, adiciona timeout Hermes-safe e reenvio local em `SupportService.ts`, refatora `supabase/functions/support-webhook/index.ts` para `#erros` vs `#melhorias`, oculta `Salvar Informações` na aba Suporte do `UserProfileModal.tsx` e amplia `tests/supportService.test.ts` e `tests/frontendSupport.test.tsx`.

### ✅ Múltiplas Armaduras/Proteções no Assistente de Proteções e Aplicação Automática na Defesa (`#ORD-83296E`) (2026-11-22):
- **Título**: `fix(characters): suporta multiplas armaduras no assistente de protecoes e soma automatica na defesa`
- **Resumo**: Adiciona cálculo e sincronização multi-armadura em `src/utils/protections.ts`, `ProtectionModal.tsx` e `characters.tsx`, alternando slots entre `Ativa na Defesa` e `Na Mochila`, com cobertura em `tests/defenseProtections.test.ts`.

### ✅ Modo Roleplay Livre vs. Compromisso com a Realidade e Base de Lore Expandida na IA G.L.I.T.C.H. (`SOL-MEL-001`) (2026-11-22):
- **Título**: `feat(ai): adiciona modo roleplay livre vs compromisso com regras na GLITCH`
- **Resumo**: Adiciona `roleplayMode` (`false` por padrão), lore expandida e variantes `*_ROLEPLAY_PROMPT` para Personagens e Relíquias, sintetizador offline in-character em `AiOfflineEngine.ts`, alternador rápido em `oracle.tsx` e `AiConfigModal.tsx`, e testes em `tests/ai.test.ts` e `tests/frontendOracle.test.tsx`.

### ✅ 1. Preparação da Release v1.7.0-beta.1 (versionCode 13):
```bash
git add package.json app.json version.json docs/RELEASE_NOTES.md docs/HISTORICO_RELEASES.md docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "chore(release): prepara versao v1.7.0-beta.1 (versionCode 13)" \
  -m "- Atualiza versao em package.json, app.json e version.json para 1.7.0-beta.1" \
  -m "- Incrementa android.versionCode para 13 em app.json" \
  -m "- Gera docs/RELEASE_NOTES.md e arquiva notas da v1.7.0-beta.1 em docs/HISTORICO_RELEASES.md" \
  -m "- Reseta docs/ATUALIZACOES_PENDENTES.md para o proximo ciclo e atualiza docs/COMMITS_PENDENTES.md"
git tag v1.7.0-beta.1
```

### ✅ Blindagem Pré-Release, SemVer Beta, Build Web/PC Seguro e CI (`v1.7.0-beta.1`) (2026-11-20):
- **Título**: `fix(release,web,ci): corrige semver beta, higieniza dist/pdfs no build:pc e blinda pipeline de release`
- **Resumo**: Corrige `compareSemVer` em `UpdateCheckerService.ts` para sufixos `-beta.N`/`-rc.N` e amplia `tests/updateChecker.test.ts`; cria `scripts/build_web_pc.js` removendo `dist/pdfs/` e validando artefatos PWA/OAuth em `package.json` e `tests/desktopPwaSupport.test.ts`; ajusta `public/index.html` (`viewport-fit=cover`, `http-equiv`, safe-area, scrollbars desktop); torna determinístico `tests/frontendOracle.test.tsx`; adiciona trava de working tree limpa em `scripts/create_release.js`, preserva `docs/RELEASE_NOTES.md` no `.github/workflows/release-apk.yml` e atualiza governança para `v1.7.0-beta.1`.

### ✅ Diagnóstico e Compatibilidade do Login Google OAuth no Android & Callback Web Estático (`SOL-ERR-001`) (2026-11-20):
- **Título**: `fix(sync,android,web): adiciona scheme reverso oauth, callback estatico e diagnostico de login google`
- **Resumo**: Registra scheme reverso do Client ID Android e `usesCleartextTraffic` em `AndroidManifest.xml` e `app.json`; implementa alternância persistida entre `custom_scheme` e `reverse_client_id` no `GoogleDriveService`; adiciona `formatGoogleOAuthError`, `getOAuthDiagnostics`, painel colapsável adaptado por plataforma e cópia de diagnóstico OAuth no `UserProfileModal`; cria `public/oauthredirect.html` e `public/oauthredirect/index.html` + bypass/fallback em `public/sw.js`; amplia `tests/googleDriveService.test.ts` e atualiza `docs/SOLICITACOES.md`.

### ✅ Correção de Instalação PWA no Build Estático Web/PC (`public/index.html`, Ícone `512x512` e Manifesto) (2026-11-20):
- **Título**: `fix(web,pwa): adiciona public/index.html para output single, icone 512x512 real e manifesto pwa estrito`
- **Resumo**: Cria `public/index.html` com placeholders Expo (`%LANG_ISO_CODE%`, `%WEB_TITLE%`) injetando manifesto, `beforeinstallprompt` e `/sw.js` no modo `single`; gera `public/icon-512.png` (`512x512`) real separando `any`/`maskable` em `public/manifest.json`; inclui `/icon-512.png` em `public/sw.js` e `+html.tsx`; atualiza instruções Chrome/Edge em `desktopPwa.ts` e listener `ordo:pwa-install-ready` no `UserProfileModal`; amplia `tests/desktopPwaSupport.test.ts` e recompila `dist/`.

### ✅ Especialista Web/Desktop (`web-desktop-guardian`) e UI/UX Multiplataforma (`mobile-ui-expert`) (2026-11-20):
- **Título**: `docs(agents,ui): cria especialista web-desktop-guardian e atualiza mobile-ui-expert para mobile e pc`
- **Resumo**: Cria a skill `.agents/skills/web-desktop-audit/SKILL.md` (`web-desktop-guardian`), evolui `.agents/skills/mobile-ui-audit/SKILL.md` para responsividade mobile (`360px`/paisagem), tablet e desktop (`1024px–1920px+`) com tema claro/escuro, integra ambos no `GEMINI.md`, `data/request_triage_questions.json`, `request-triage` e `screenshot-bug-triage`, e adiciona validação em `tests/desktopPwaSupport.test.ts`.

### ✅ Aplicativo para PC (Web App + PWA Instalável Offline — `SOL-MEL-001`) (2026-11-20):
- **Título**: `feat(web,pwa): disponibiliza aplicativo para pc instalavel offline e gestao de backup json`
- **Resumo**: Configura manifesto PWA (`public/manifest.json`), Service Worker offline (`public/sw.js`), ícones em `public/`, shell HTML (`src/app/+html.tsx`, `app.json`), utilitário `src/utils/desktopPwa.ts` blindado para Android Hermes, atualizador PC (`UpdateCheckerService`, `UpdateNotificationModal`), opções desktop no `UserProfileModal`, scripts `build:web`/`build:pc`, instruções PC em `create_release.js` e suíte `tests/desktopPwaSupport.test.ts`.

### ✅ Central de Solicitações (Discord & Chat Direto), SSOT de Perguntas Críticas e Roteamento Separado no App/APK (2026-11-20):
- **Título**: `feat(support,governance): implementa central de solicitacoes, leitor Discord, SSOT de perguntas e roteamento de erros vs melhorias`
- **Resumo**: Cria `data/request_triage_questions.json` (SSOT), `scripts/discord_requests.js`, skill `request-triage`, `docs/SOLICITACOES.md`, Padrão 6 em `GEMINI.md`, roteamento separado em `SupportService`/`SupportCenterView`/`support-webhook` compatível com APK Android e suíte `tests/discordRequests.test.ts` (`npm run test:all` 951/951 aprovados).

### ✅ 1. Preparação da Release v1.6.0-beta.1 (versionCode 12):
```bash
git add package.json app.json version.json docs/RELEASE_NOTES.md docs/HISTORICO_RELEASES.md docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "chore(release): prepara versao v1.6.0-beta.1 (versionCode 12)" \
  -m "- Atualiza versao em package.json, app.json e version.json para 1.6.0-beta.1" \
  -m "- Incrementa android.versionCode para 12 em app.json" \
  -m "- Gera docs/RELEASE_NOTES.md e arquiva notas da v1.6.0-beta.1 em docs/HISTORICO_RELEASES.md" \
  -m "- Reseta docs/ATUALIZACOES_PENDENTES.md para o proximo ciclo e atualiza docs/COMMITS_PENDENTES.md"
git tag v1.6.0-beta.1
```

### ✅ Tickets de Suporte (#ORD-33762V, #ORD-4662K3, #ORD-5322T7, #ORD-4017YV, #ORD-913969) & Auditoria Geral (2026-11-20):
- **Título**: `feat(characters,master,armory): implementa Mascarados, maldições de proteções/itens, criador de ameaças C.R.I.S. e auditoria geral`
- **Resumo**: Forma Suprema dos Mascarados, 10 maldições de proteções/escudos + 13 de acessórios com elementos opressores, `ThreatCreatorModal` estilo C.R.I.S. (VD 20–400), correções no `LevelUpModal`, Armaria ampliada e auditoria completa de UI 360px/tema claro e Android APK (946 testes aprovados).

### ✅ Depósito de Itens, Importação Curada do Compêndio & Mecânicas Interativas (2026-11-15):
- **Título**: `feat(inventory): adicionar depósito de itens, compêndio curado e mecânicas interativas`
- **Resumo**: Depósito compartilhado offline/Drive/Supabase, restauração dos 32 itens amaldiçoados autônomos e mecânicas canônicas (*Vislumbre do Fim*, *Frasco de Lodo*, *Anel Invertido*, cura Mim vs Aliado, badges `PV Temp.`/`PE Temp.`, estado `0 usos` e Recarregar), botão `Compêndio` na sub-aba `Itens & Acessórios` e impressão atualizada.

### ✅ 1. Preparação da Release v1.5.1-beta.1 (versionCode 11):
```bash
git add package.json app.json version.json docs/RELEASE_NOTES.md docs/HISTORICO_RELEASES.md docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "chore(release): prepara versao v1.5.1-beta.1 (versionCode 11)" \
  -m "- Atualiza versao em package.json, app.json e version.json para 1.5.1-beta.1" \
  -m "- Incrementa android.versionCode para 11 em app.json" \
  -m "- Gera docs/RELEASE_NOTES.md e arquiva notas da v1.5.1-beta.1 em docs/HISTORICO_RELEASES.md" \
  -m "- Reseta docs/ATUALIZACOES_PENDENTES.md para o proximo ciclo e atualiza docs/COMMITS_PENDENTES.md"
git tag v1.5.1-beta.1
```

### ✅ 9. Layout Responsivo e Altura Automática na Geração de Imagem dos Cards:
- **Título**: `fix(cards): corrige overflow da moldura e ajusta altura da imagem ao conteudo`

### ✅ 8. Motor de Modificadores Dinâmicos de Dano por Agente, Preparação de Golpe Tático e Conjuração de Rituais:
- **Título**: `feat(rules,characters): implementa modificadores dinamicos de dano por agente, preparacao de golpe e rituais`

### ✅ 7. Extração Completa dos Mascarados (Arquivos Secretos #02), Armas Amaldiçoadas e Botão Do Compêndio no Inventário:
- **Título**: `fix(compendium,weapons): restaura itens, armas, poderes e aliados dos Mascarados e integra ao inventario`

### ✅ 6. Registro de Pendência Técnica (Modificadores Dinâmicos de Dano por Agente):
- **Título**: `docs(roadmap): registra pendencia de modificadores dinamicos de dano por agente`

### ✅ 5. Unificação de Armas (Agentes <-> Armaria), Cálculo de Crítico e Botão Crítico Máx Sempre Visível:
- **Título**: `feat(weapons,combat): unifica armas entre agentes e armaria e corrige calculo de critico`

### ✅ 4. Auditoria Hermes APK: Substituição de `TextEncoder`/`TextDecoder` por Codecs Puros em Segredos e PDFs:
- **Título**: `fix(android,hermes): substitui TextEncoder e TextDecoder por codecs puros em segredos e pdfs`

### ✅ 3. Reconhecimento de Voz Nativo (Microfone STT) no G.L.I.T.C.H. para Android/iOS:
- **Título**: `feat(ai,android): implementa reconhecimento de voz nativo no microfone do glitch`

### ✅ 2. Correção de Exportação PNG dos Cards no Android APK (Erro `Buffer`) e Remoção do Botão SVG:
- **Título**: `fix(cards,android): corrige exportacao png sem Buffer e remove botao svg do modal`

### ✅ 1. Blindagem contra OutOfMemoryError na Importação em Lote de PDFs no Android:
- **Título**: `fix(pdf,android): otimiza importacao em lote de pdfs e bloqueia arrayBuffer no mobile`

### ✅ 1. Correção do Pacote Inválido e Sincronização do Build Gradle Nativo no APK v1.5.0-beta.2:
```bash
git add android/app/build.gradle app.json scripts/create_release.js docs/COMMITS_PENDENTES.md
git commit -m "fix(android): sincroniza versionCode (10) e versionName no build.gradle nativo com v1 e v2 signing" \
  -m "- Sincroniza dinamicamente versionCode e versionName do app.json no android/app/build.gradle" \
  -m "- Incrementa versionCode para 10 para resolver rejeicao de instalacao por versao antiga" \
  -m "- Inclui android/app/build.gradle nos arquivos gerenciados pelo create_release.js"
```

### ✅ 2. Preparação da Release v1.5.0-beta.2 (versionCode 9):
```bash
git add package.json app.json version.json docs/RELEASE_NOTES.md docs/HISTORICO_RELEASES.md docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "chore(release): prepara versao v1.5.0-beta.2 (versionCode 9)" \
  -m "- Atualiza versao em package.json, app.json e version.json para 1.5.0-beta.2" \
  -m "- Incrementa android.versionCode para 9 em app.json" \
  -m "- Gera docs/RELEASE_NOTES.md e arquiva notas da v1.5.0-beta.2 em docs/HISTORICO_RELEASES.md" \
  -m "- Reseta docs/ATUALIZACOES_PENDENTES.md para o proximo ciclo e atualiza docs/COMMITS_PENDENTES.md"
git tag v1.5.0-beta.2
```

### ✅ 1. Correção de Tela Preta ao Rolar PDF Nativo e Exibição da Página do PDF nos Registros do Compêndio:
```bash
git add src/components/pdf/NativePdfReader.native.tsx src/components/PdfViewerModal.tsx src/app/entity/[id].tsx src/services/pdf/PdfAccessService.ts src/services/pdf/PdfCacheService.ts tests/nativePdfReader.test.tsx tests/frontendEntityScreens.test.tsx docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "fix(pdf): corrige tela preta ao rolar pdf nativo e exibe pagina real no compendio" \
  -m "- Isola a prop page inicial no NativePdfReader.native.tsx evitando que onPageChanged re-acione drawPdf() e recicle os bitmaps no Android durante a rolagem" \
  -m "- Elimina efeitos colaterais desnecessarios por pagina no PdfViewerModal quando useNativeReader esta ativo e preserva o modo PDF ao resolver a URI local" \
  -m "- Renderiza a pagina real do PDF via NativePdfReader na secao Pagina Original do PDF dos registros do compendio (entity/[id].tsx) sem substituir pelo texto" \
  -m "- Preserva fileUri em markBookAvailableOffline, normaliza sufixos -v1-3 em slugifyPdfName e amplia resolucao em getLocalPdfFileUri" \
  -m "- Adiciona testes em tests/nativePdfReader.test.tsx e tests/frontendEntityScreens.test.tsx"
```

### ✅ 1. Suporte a Build ID Existente e Otimização do EAS CLI no Upload de APK:
```bash
git add scripts/build_and_upload_apk.js docs/COMMITS_PENDENTES.md
git commit -m "chore(build): suporta build id manual e otimiza chamada eas no build_and_upload_apk" \
  -m "- Permite passar o buildId como argumento opcional para retomar o monitoramento de builds em andamento" \
  -m "- Remove flags redundantes para evitar falhas de GraphQL com versoes antigas do eas-cli"
```

### ✅ 2. Preparação da Release v1.5.0-beta.1 (versionCode 8):
```bash
git add package.json app.json version.json docs/RELEASE_NOTES.md docs/HISTORICO_RELEASES.md docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "chore(release): prepara versao v1.5.0-beta.1 (versionCode 8)" \
  -m "- Atualiza versao em package.json, app.json e version.json para 1.5.0-beta.1" \
  -m "- Incrementa android.versionCode para 8 em app.json" \
  -m "- Gera docs/RELEASE_NOTES.md e arquiva notas da v1.5.0-beta.1 em docs/HISTORICO_RELEASES.md" \
  -m "- Reseta docs/ATUALIZACOES_PENDENTES.md para o proximo ciclo e atualiza docs/COMMITS_PENDENTES.md"
git tag v1.5.0-beta.1
```
### ✅ 1. Leitor de PDF Nativo Offline no APK (`react-native-pdf`):
```bash
git add package.json package-lock.json app.json src/types/declarations.d.ts src/utils/nativePdfSource.ts src/components/pdf/NativePdfReader.native.tsx src/components/pdf/NativePdfReader.web.tsx src/components/pdf/NativePdfReader.tsx src/components/PdfViewerModal.tsx tests/setup.ts tests/nativePdfReader.test.tsx docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "feat(pdf): adiciona leitor de pdf nativo offline no apk com react-native-pdf" \
  -m "- Renderiza PDFs locais (file://) dentro do app no Android/iOS sem depender do servidor Metro" \
  -m "- Cria NativePdfReader com isolamento por plataforma (.native.tsx, .web.tsx e stub Node/test)" \
  -m "- Implementa resolveNativePdfUri em src/utils/nativePdfSource.ts com streaming direto do disco (cache: false)" \
  -m "- Integra navegacao de paginas, TOC, links Ver no Livro e fallback para modo texto/abertura externa com content URI no PdfViewerModal" \
  -m "- Adiciona mocks em tests/setup.ts e suite de testes em tests/nativePdfReader.test.tsx"
```

### ✅ 1. Alinhamento Fiel de Abas/Cabeçalhos do App e Crédito Musical (Sub_Clair) no Vídeo Promocional:
```bash
git add video/src/copy.ts video/src/components/PhoneFrame.tsx video/src/components/EndCard.tsx video/scripts/add_music.ps1 video/LEGENDAS_POSTS.md docs/COMMITS_PENDENTES.md
git commit -m "chore(marketing): alinha nomes reais das abas no video e adiciona creditos de Sub_Clair" \
  -m "- Atualiza PhoneFrame.tsx para exibir os cabecalhos (Guia Ordem Paranormal, Acervo de Livros, Fichas de Agentes, etc.) e a barra inferior (Compendio, Agentes, Livros, Salvos, Dados, Mais) identicos ao app real" \
  -m "- Sincroniza cortes de cena com os drops da faixa de Sub_Clair (4.0s e 23.5s) e adiciona credito visual no EndCard e em LEGENDAS_POSTS.md"
```

### ✅ 1. Projeto Remotion para Vídeo Promocional do APK (`video/`):
```bash
git add .gitignore tsconfig.json docs/PLANO_VIDEO_PROMOCIONAL.md docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md video/package.json video/package-lock.json video/tsconfig.json video/remotion.config.ts video/README.md video/LEGENDAS_POSTS.md video/public/icon.png video/scripts/capture.ps1 video/scripts/render.ps1 video/scripts/add_music.ps1 video/src/
git commit -m "chore(marketing): adiciona projeto remotion para video promocional do apk" \
  -m "- Cria workspace isolado em video/ com Remotion 4 (composicoes Promo16x9, Promo9x16 e Thumbnail)" \
  -m "- Implementa componentes visuais 3D (PhoneFrame, AnimatedBackground, GlitchText, CtaBadge, EndCard) com paleta oficial do tema escuro" \
  -m "- Adiciona scripts automatizados de captura via ADB (capture.ps1), renderizacao multi-formato (render.ps1), mixagem rapida de audio (add_music.ps1) e legendas prontas (LEGENDAS_POSTS.md)" \
  -m "- Atualiza .gitignore, tsconfig.json, docs/PLANO_VIDEO_PROMOCIONAL.md e governanca"
```

### ✅ 1. Remoção do Plano de Compatibilidade Android APK Concluído:
```bash
git add docs/PLANO_COMPATIBILIDADE_ANDROID_APK.md docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "docs: remove plano de compatibilidade android apk apos conclusao integral" \
  -m "- Remove docs/PLANO_COMPATIBILIDADE_ANDROID_APK.md visto que todas as diretrizes de compatibilidade com o runtime Hermes Android ja foram 100% implementadas e validadas" \
  -m "- Atualiza governanca em docs/ATUALIZACOES_PENDENTES.md e docs/COMMITS_PENDENTES.md"
```

### ✅ 1. Automação de Build e Upload de APK (`d4c0225`):
```bash
git add package.json package-lock.json scripts/build_and_upload_apk.js
git commit -m "fix(build): sincroniza package-lock.json com expo-speech e adiciona script build:apk" \
  -m "- Sincroniza package-lock.json com expo-speech@58.0.3 para suportar npm ci no EAS Build" \
  -m "- Cria script scripts/build_and_upload_apk.js para compilacao e upload automatico de APK no GitHub Releases"
git tag -f v1.4.0-beta.1
```

### ✅ 2. Preparação da Release v1.4.0-beta.1 (versionCode 7):
```bash
git add package.json app.json version.json docs/RELEASE_NOTES.md docs/HISTORICO_RELEASES.md docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "chore(release): prepara versao v1.4.0-beta.1 (versionCode 7)" \
  -m "- Atualiza versao em package.json, app.json e version.json para 1.4.0-beta.1" \
  -m "- Incrementa android.versionCode para 7 em app.json" \
  -m "- Gera docs/RELEASE_NOTES.md e arquiva notas da v1.4.0-beta.1 em docs/HISTORICO_RELEASES.md" \
  -m "- Reseta docs/ATUALIZACOES_PENDENTES.md para o proximo ciclo e atualiza docs/COMMITS_PENDENTES.md"
git tag v1.4.0-beta.1
```
### ✅ 1. Plano do Vídeo Promocional e Governança Consolidada:
```bash
git add docs/PLANO_VIDEO_PROMOCIONAL.md docs/README.md GEMINI.md docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "docs(marketing): registra plano aprovado do video promocional do apk e atualiza governanca" \
  -m "- Cria docs/PLANO_VIDEO_PROMOCIONAL.md com roteiro, decisoes do usuario, estrutura Remotion e captura hibrida via emulador" \
  -m "- Adiciona secao Pendencias Aprovadas no GEMINI.md e padroniza pasta docs/imagensDosProblemas" \
  -m "- Indexa o plano em docs/README.md e atualiza governanca em docs/ATUALIZACOES_PENDENTES.md e docs/COMMITS_PENDENTES.md"
```

### ✅ 2. Blindagem de Segurança do Webhook do Discord (Proxy Supabase), Ofuscação de Chaves e Limpeza do Git (`c84194c`):
```bash
git add eas.json .env.example scripts/obfuscate_secrets.js src/utils/secretObfuscator.ts supabase/functions/support-webhook/index.ts supabase/migrations/20261107_support_tickets_security.sql tests/supportService.test.ts
git commit -m "feat(security): implementa proxy supabase para webhook, ofuscacao de chaves e protecao anti-spam" \
  -m "- Remove chaves de API, senha mestre e URL do Discord Webhook em texto claro do eas.json" \
  -m "- Cria utilitario secretObfuscator.ts e CLI scripts/obfuscate_secrets.js (formato obf:v1: com XOR + Base64)" \
  -m "- Implementa Supabase Edge Function (support-webhook) e migracao RLS com validacao de assinatura X-Ordo-Signature e rate limit por IP" \
  -m "- Adiciona testes unitarios de seguranca em tests/supportService.test.ts"
```

### ✅ 3. Resolução dos 18 Problemas Reportados nos Prints (`19ec0b0`):
```bash
git add package.json .gitignore .agents/skills/screenshot-bug-triage/SKILL.md docs/HISTORICO_RELEASES.md src/app/oauthredirect.tsx src/app/_layout.tsx src/app/(tabs)/books.tsx src/app/(tabs)/characters.tsx src/app/(tabs)/dice.tsx src/app/(tabs)/oracle.tsx src/components/AiConfigModal.tsx src/components/PdfViewerModal.tsx src/components/SupportCenterView.tsx src/components/UpdateNotificationModal.tsx src/components/UserProfileModal.tsx src/repositories/OfflineDataRepository.ts src/services/ai/AiClient.ts src/services/ai/GlitchVoiceService.ts src/services/cardImage/cardDataExtractor.ts src/services/cardImage/cardExportService.ts src/services/cardImage/svgCardRenderer.ts src/services/pdf/PdfAccessService.ts src/services/support/SupportService.ts src/services/support/types.ts src/services/updates/UpdateCheckerService.ts src/types/compendium.ts src/utils/dice.ts tests/compendiumSearchRanking.test.ts tests/criticalDamageRules.test.ts tests/dicePresets.test.ts tests/pdfViewerModes.test.tsx tests/cardLayoutAlignment.test.ts tests/supportAndUpdates.test.ts tests/glitchResilience.test.ts tests/m1ChallengerStress.test.tsx tests/m1EdgeCaseCompatibility.test.tsx TEST_READY.md
git commit -m "feat(mobile): resolve os 18 problemas de interface, leitor pdf, busca, dados, critico e cards reportados nos prints" \
  -m "- Implementa leitor de PDF/texto com modo duplo, rolagem continua em FlatList e fallback resiliente (Features 11, 12, 13, 14)" \
  -m "- Adiciona algoritmo aditivo de relevancia e ranqueamento na busca do compendio priorizando correspondencia exata e prefixos (Feature 10)" \
  -m "- Implementa selecao de calculo de dano critico (dados, dano, maximo, perguntar), atalho para armaria e presets customizados de dados no AsyncStorage (Features 15, 16, 17)" \
  -m "- Adiciona exportacao real de imagens PNG/SVG nativas via expo-sharing, alinhamento de subtitulo e desduplicacao de resumo nos cards (Features 18, 19, 20)" \
  -m "- Implementa rota /oauthredirect para retorno de login Google, download resiliente de APK com fallback para releases, convite permanente do Discord e transparencia de tickets ORD- (Features 1, 2, 3, 4)" \
  -m "- Melhora IA GLITCH com sanitizacao Gemini, fallback Groq 8B, sintese TTS defensiva, feedback STT gracioso e ScrollView no topo do Oraculo (Features 5, 6, 7, 8, 9)" \
  -m "- Remove 100% dos prints resolvidos em docs/imagensDosProblemas/ e adiciona 7 suites E2E (133 testes)"
```

### ✅ 1. Selo Latest Automático nas Releases do GitHub:
```bash
git add scripts/create_release.js docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "fix(release): define make_latest=true ao publicar releases no GitHub" \
  -m "- Configura prerelease: false e make_latest: 'true' na API REST do GitHub em create_release.js" \
  -m "- Adiciona flag --latest no fallback via GitHub CLI" \
  -m "- Atualiza governanca em docs/ATUALIZACOES_PENDENTES.md e docs/COMMITS_PENDENTES.md"
```

### ✅ 2. Preparação da Release v1.3.0-beta.2 (versionCode 6):
```bash
git add package.json app.json version.json docs/RELEASE_NOTES.md docs/HISTORICO_RELEASES.md docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "chore(release): prepara versao v1.3.0-beta.2 (versionCode 6)" \
  -m "- Atualiza versao em package.json, app.json e version.json para 1.3.0-beta.2" \
  -m "- Incrementa android.versionCode de 5 para 6 em app.json" \
  -m "- Gera docs/RELEASE_NOTES.md e arquiva notas da v1.3.0-beta.2 em docs/HISTORICO_RELEASES.md" \
  -m "- Reseta docs/ATUALIZACOES_PENDENTES.md para o proximo ciclo (1.3.0-beta.3) e atualiza docs/COMMITS_PENDENTES.md"
git tag v1.3.0-beta.2
```

### ✅ 2. Atualização de Configurações do TypeScript no VS Code:
```bash
git add .vscode/settings.json docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "chore(vscode): atualiza chaves depreciadas do tsdk no settings.json" \
  -m "- Substitui typescript.tsdk por js/ts.tsdk.path" \
  -m "- Substitui typescript.enablePromptUseWorkspaceTsdk por js/ts.tsdk.promptToUseWorkspaceVersion" \
  -m "- Atualiza governanca em docs/ATUALIZACOES_PENDENTES.md e docs/COMMITS_PENDENTES.md"
```

### ✅ 2. Painel Dev Oculto em Release na Central de Suporte:
```bash
git add src/components/SupportCenterView.tsx
git commit -m "feat(support): oculta painel do desenvolvedor em builds de release" \
  -m "- Envolve o Painel do Desenvolvedor / Mestre da Central de Suporte em __DEV__, ocultando-o no APK de release"
```

### ✅ 2. Configuração Oficial do Build (Webhook, Supabase, Groq, Discord e Rotação do Gemini):
```bash
git add eas.json .env.example src/services/virtualTable/SupabaseTableConnector.ts src/services/virtualTable/VirtualTableManager.ts src/services/support/SupportService.ts docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "feat(config): embute webhook, supabase, groq e convite do discord oficiais no build" \
  -m "- Adiciona EXPO_PUBLIC_SUPPORT_DISCORD_WEBHOOK_URL, SUPABASE_URL/ANON_KEY, DEFAULT_GROQ_API_KEY e SUPPORT_DISCORD_INVITE aos perfis do eas.json" \
  -m "- DEFAULT_SUPABASE_CONFIG passa a ler variaveis de ambiente e VirtualTableManager usa o Supabase oficial como padrao" \
  -m "- Rotaciona a chave padrao do Gemini e remove chave real do .env.example" \
  -m "- Atualiza fallback do convite do Discord no SupportService" \
  -m "- Atualiza governanca em docs/ATUALIZACOES_PENDENTES.md e docs/COMMITS_PENDENTES.md"
```

### 1. Automação de Release Notes, Clipboard e Isolamento de Ciclo entre Versões:
```bash
git add scripts/create_release.js .agents/skills/update-recorder/SKILL.md GEMINI.md docs/RELEASE_NOTES.md docs/HISTORICO_RELEASES.md docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "chore(release): automatiza release notes, clipboard e reset de ciclo por versao" \
  -m "- Evolui scripts/create_release.js para gerar docs/RELEASE_NOTES.md e copiar automaticamente para o Clipboard (Ctrl+V)" \
  -m "- Arquiva a versao lancada em docs/HISTORICO_RELEASES.md e reseta docs/ATUALIZACOES_PENDENTES.md isolando cada ciclo de versao" \
  -m "- Torna o incremento de android.versionCode idempotente e adiciona flags --open e --publish" \
  -m "- Atualiza skill update-recorder e GEMINI.md com a regra de isolamento estrito entre releases"
```

### 1. Preparação da Release v1.3.0-beta.1 (versionCode 5):
```bash
git add package.json app.json version.json docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "chore(release): prepara versao v1.3.0-beta.1 (versionCode 5)" \
  -m "- Atualiza versao em package.json, app.json e version.json para 1.3.0-beta.1" \
  -m "- Incrementa android.versionCode de 4 para 5 em app.json" \
  -m "- Sincroniza manifesto version.json com URLs da release v1.3.0-beta.1 e changelog consolidado" \
  -m "- Atualiza registros de governanca em docs/ATUALIZACOES_PENDENTES.md e docs/COMMITS_PENDENTES.md"
git tag v1.3.0-beta.1
```

### 1. Resolução Completa dos 22 Problemas de UI Mobile, APK, PDF, Sincronização Drive, IA G.L.I.T.C.H. e Fluxo de Prints:
```bash
git add .gitignore GEMINI.md .agents/skills/screenshot-bug-triage/SKILL.md src/services/ai/AiClient.ts src/services/ai/AiKnowledgeRetrieval.ts src/services/ai/AiOfflineEngine.ts src/services/ai/GlitchVoiceService.ts src/app/(tabs)/oracle.tsx src/components/AiConfigModal.tsx src/components/PdfViewerModal.tsx src/utils/pdfUrl.ts src/app/(tabs)/books.tsx src/app/(tabs)/characters.tsx src/components/PrintSheetModal.tsx src/components/cardImage/RecordImageExportModal.tsx src/services/cardImage/cardExportService.ts src/services/support/SupportService.ts src/services/support/types.ts src/components/SupportCenterView.tsx src/app/(tabs)/_layout.tsx src/components/CustomBottomTabBar.tsx src/repositories/OfflineDataRepository.ts src/services/sync/SmartMergeEngine.ts src/context/AppContext.tsx tests/pdfUrl.test.ts tests/pdfViewer.test.ts tests/e2e_issues_suite.test.ts docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "fix(mobile): resolve os 22 problemas de ui, apk, pdf, sync drive, voz e ia reportados nos prints" \
  -m "- Corrige validacao da chave padrao Gemini com fallback offline, TTS nativo via expo-speech e priorizacao RAG no modo offline (Problemas 5, 7, 21)" \
  -m "- Implementa download direto de PDF, pre-visualizacao in-app, remocao de spinner/botao flutuante travado e tipografia do leitor texto (Problemas 3, 4, 8, 16, 22)" \
  -m "- Adiciona rolagem horizontal no topo da ficha, edicao de arma in-place no agente, pilulas sem corte, ajuste do botao de protecao e pre-visualizacao de impressao (Problemas 10, 11, 12, 18, 20)" \
  -m "- Corrige sobreposicao de botoes PNG, compartilhamento nativo de imagem via expo-sharing, layout em paisagem do gerador e formato PNG 1080x1350 (Problemas 6, 9, 14, 15)" \
  -m "- Ajusta deep-link do Discord, modal de configuracoes do desenvolvedor/webhook, cabecalho do menu de suporte e compactacao global em modo paisagem (Problemas 1, 2, 17, 19)" \
  -m "- Implementa tombstones deletedDynamicBookIds no SmartMergeEngine e OfflineDataRepository impedindo retorno de PDFs excluidos ao sincronizar com o Drive (Problema 13)" \
  -m "- Adiciona suite E2E automatizada em tests/e2e_issues_suite.test.ts (39 testes cobrindo os 22 problemas, 100% aprovados)" \
  -m "- Configura fluxo continuo de triagem de prints em docs/imagensDosProblemas no .gitignore, GEMINI.md e skill screenshot-bug-triage" \
  -m "- Atualiza governanca em docs/ATUALIZACOES_PENDENTES.md e docs/COMMITS_PENDENTES.md"
```

### 2. Suporte a Anotações Desenhadas na Página do Livro no Tablet (Stylus e Gestos):
```bash
git add src/types/annotations.ts src/services/annotations/pageAnnotationsService.ts src/utils/annotationGeometry.ts src/components/PageAnnotationOverlay.tsx src/components/AnnotationToolbar.tsx tests/pageAnnotations.test.ts tests/pageAnnotationOverlay.test.tsx
git commit -m "feat(books): implementa suporte a anotacoes desenhadas na pagina do livro no tablet" \
  -m "- Cria PageAnnotationOverlay com captura de gestos PanResponder e renderizacao vetorial multiplataforma (SVG na Web e Native segments)" \
  -m "- Implementa AnnotationToolbar dedicada para tablets e celulares com ferramentas de Caneta, Marca-Texto, Borracha e paleta dos 5 Elementos" \
  -m "- Adiciona utilitarios geometricos com normalizacao de coordenadas [0, 1] e hit-test de borracha em annotationGeometry.ts" \
  -m "- Implementa PageAnnotationsService para persistencia local no AsyncStorage com cache sincrono e indexacao de paginas anotadas" \
  -m "- Integra botao Anotar, badge indicador e suporte a Undo/Redo/Limpar no PdfViewerModal em modos pagina unica e rolagem continua" \
  -m "- Adiciona suites de testes em tests/pageAnnotations.test.ts e tests/pageAnnotationOverlay.test.tsx (100% aprovados)"
```

### 3. Validação do Livro Base v1.3 e Integração de 28 Itens Amaldiçoados Especiais (1.645 Entidades):
```bash
git add data/compendium_seed.json src/data/seed/compendium_seed.json scripts/parse_entities.py
git commit -m "feat(compendium): valida livro base v1.3 e cataloga 28 itens amaldicoados especiais (1645 entidades)" \
  -m "- Valida e audita extração canônica do Livro Base oficial v1.3 (332 páginas) com todas as erratas integradas" \
  -m "- Implementa parser dedicado para os 28 Itens Amaldiçoados Especiais (Punhos Enraivecidos, Jaqueta de Veríssimo, Crânio Espiral, etc.) em parse_entities.py" \
  -m "- Expande compêndio para 1.645 entidades únicas (311 itens, 107 rituais, 58 armas, 39 condições, 59 origens, 606 regras)" \
  -m "- Sincroniza binários do PDF oficial v1.3 em pdfs/, public/pdfs/ e dist/pdfs/ para visualização in-app" \
  -m "- Valida integridade referencial com test_database_integrity.py e suíte completa de Smart Testing Gates (100% aprovados)"
```

### 4. Conclusão da Compatibilidade Android APK (BackHandler, Clipboard Universal e Blindagem Hermes):
```bash
git add src/utils/clipboard.ts src/app/(tabs)/master.tsx src/components/AiChatMessageItem.tsx src/components/AppManualModal.tsx src/components/CreateAgentModal.tsx src/components/LevelUpModal.tsx src/components/MoreTabsModal.tsx src/components/PrerequisiteAlertModal.tsx src/components/ProtectionModal.tsx src/components/RecordPreviewModal.tsx src/components/ThemeSelectorModal.tsx src/components/UpdateNotificationModal.tsx src/components/UserProfileModal.tsx src/services/virtualTable/tableSessionExportService.ts src/utils/sheetPrinter.ts tests/backHandlerNavigation.test.tsx tests/clipboard.test.ts
git commit -m "feat(android): completa 100% de compatibilidade apk hermes com backhandler e clipboard unificado" \
  -m "- Implementa utilitário universal clipboard.ts com cópia e leitura resilientes e fallback para Share.share no Android nativo" \
  -m "- Substitui ocorrências diretas de navigator.clipboard em fichas, perfil, IA GLITCH, suporte e exportação de cards" \
  -m "- Adiciona fluxo de restauração manual de backup com TextInput nativo no UserProfileModal, eliminando dependência de window.prompt" \
  -m "- Implementa interceptação de BackHandler com retrocesso de etapas e diálogo confirmAction em CreateAgentModal e LevelUpModal" \
  -m "- Implementa navegação hierárquica por hardware em master.tsx deselecionando campanha ativa antes de fechar tela" \
  -m "- Adiciona listeners seguros de BackHandler em todos os modais da aplicação prevenindo fechamento involuntário do app" \
  -m "- Blinda chamadas a window.open e document.createElement em sheetPrinter.ts e tableSessionExportService.ts com integração Expo Print e Sharing" \
  -m "- Adiciona baterias de testes em tests/clipboard.test.ts e tests/backHandlerNavigation.test.tsx (100% aprovados)"
```

### 1. Compatibilidade Android APK, Agente Especializado e Runtime Hermes:
```bash
git add .agents/skills/android-apk-audit/ app.json src/services/ai/AiClient.ts src/utils/agentSharing.ts tests/agentSharing.test.ts tests/agentSharing.adversarial.test.ts tests/aiOllama.adversarial.test.ts tests/appJson.adversarial.test.ts docs/PLANO_COMPATIBILIDADE_ANDROID_APK.md docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "feat(android): implementa agente guardiao e compatibilidade de runtime para apk hermes" \
  -m "- Cria skill especializada android-apk-audit em .agents/skills/ e registra agente android-apk-guardian" \
  -m "- Configura app.json com largeHeap, permissao INTERNET, usesCleartextTraffic e adjustPan para Android" \
  -m "- Implementa resolucao dinamica de host (10.0.2.2 / dev server) para IA Ollama local no Android em AiClient.ts" \
  -m "- Reimplementa codificacao Base64 sem Buffer/btoa no motor Hermes com suporte a UTF-8 e emojis em agentSharing.ts" \
  -m "- Adiciona testes adversariais em tests/agentSharing.adversarial.test.ts, tests/aiOllama.adversarial.test.ts e tests/appJson.adversarial.test.ts" \
  -m "- Cria documento de diagnostico e instrucoes passo a passo em docs/PLANO_COMPATIBILIDADE_ANDROID_APK.md" \
  -m "- Atualiza governanca em docs/ATUALIZACOES_PENDENTES.md e docs/COMMITS_PENDENTES.md"
```

### 1. Livro Base v1.3 com 1.617 Entidades e Erratas Oficiais:
```bash
git add .agents/skills/commit-generator/SKILL.md .gitignore GEMINI.md data/books_pages_seed.json data/cache/pages_livro_base.json data/compendium_seed.json scripts/extract_all.py scripts/extract_raw_pages.py scripts/parse_entities.py scripts/test_database_integrity.py src/data/seed/books_pages_seed.json src/data/seed/compendium_seed.json tests/compendiumPdfIntegration.test.tsx tests/databaseIntegrity.test.ts tests/levelUpModal.test.tsx docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "feat(compendium): atualiza livro base para v1.3 com 1617 entidades e erratas oficiais" \
  -m "- Extrai e indexa livro base v1.3 oficial (332 páginas) preservando os 10 suplementos canônicos (1.271 páginas totais)" \
  -m "- Expande base de dados para 1.617 entidades únicas (606 regras, 107 rituais, 58 armas, 39 condições e 59 origens)" \
  -m "- Adiciona condições oficiais Enlouquecendo e Perturbado, novo item Medidor de Estabilidade da Membrana e ritual Flagelo de Sangue" \
  -m "- Aplica erratas canônicas em Artista Marcial, Golpe Pesado, Disparo Impactante, Lâmina Maldita, Perda de Vida e ameaças" \
  -m "- Atualiza scripts de extração/integridade e suíte de testes de banco de dados" \
  -m "- Atualiza diretrizes de governança em GEMINI.md e commit-generator para isolamento estrito de commits por escopo de IA"
```

### 2. Sistema de Dano Crítico Flexível, Crítico Máximo e Atalhos no DiceToast (`dc36e94`):
```bash
git commit -m "feat(combat): implementa modos de dano critico, botao de critico maximo e atalhos rapidos no toast" \
  -m "- Implementa motor rollWeaponDamage com suporte aos modos multiply_dice (padrao oficial v1.1) e multiply_damage (alternativo) em dice.ts" \
  -m "- Implementa calculo e botao de Critico Maximo (faces maximas sem aleatoriedade) na ficha de agentes, Armaria e RecordPreviewModal" \
  -m "- Adiciona seletor de preferencia de dano critico no perfil de usuario (UserProfileModal) e por agente (characters.tsx)" \
  -m "- Adiciona atalhos rapidos de rolagem de dano no DiceToast ao testar ataque com destaque tatico para 20 natural" \
  -m "- Corrige truncamento de bonus de dano na Armaria (weapons.tsx)" \
  -m "- Adiciona bateria de 20 testes unitarios em tests/dice.test.ts e atualiza governanca"
```

### 2. Release v1.2.0-beta.2 (Vitais por NEX, Voz no G.L.I.T.C.H. e Exportação de Sessão):
```bash
git commit -m "feat: release v1.2.0-beta.2 - vitais por NEX, voz no GLITCH e exportacao de mesa" \
  -m "- Recalculo unificado e escalonamento automatico de vitais (PV, PE, SAN) por NEX e bonus passivos canonicos em progression.ts, LevelUpModal e CreateAgentModal" \
  -m "- Alerta permissivo de pre-requisitos (Adicionar mesmo assim) em poderes e rituais" \
  -m "- Comando e resposta por voz (STT/TTS) com filtro de radio militar no G.L.I.T.C.H." \
  -m "- Exportacao completa do historico de sessao da Mesa Virtual em JSON estruturado e PDF tatico da Ordo Realitas" \
  -m "- Suporte a expo-sharing para compartilhamento de relatorios" \
  -m "- Incremento de versao no app.json (versionCode 4, 1.2.0-beta.2), package.json e version.json"
```

### 3. Assistente de Proteções, Proficiências e Vestimentas na Ficha de Personagens:
```bash
git add TEST_READY.md src/components/ProtectionModal.tsx src/app/(tabs)/characters.tsx src/app/(tabs)/weapons.tsx tests/frontendCharacters.test.tsx tests/defenseProtections.test.ts tests/proficienciesAndClothing.test.ts docs/ATUALIZACOES_PENDENTES.md docs/COMMITS_PENDENTES.md
git commit -m "feat(characters): assistente de proteções, proficiências e vestimentas" \
  -m "- Implementa ProtectionModal.tsx para seleção de proteções e escudos com modificações oficiais e cálculo de Defesa/RD" \
  -m "- Integra assistente de proteções no card de Defesa e sincroniza com inventário da ficha em characters.tsx" \
  -m "- Implementa verificação de proficiências de armas/proteções com alertas visuais e penalidades de -2d20 em characters.tsx e weapons.tsx" \
  -m "- Implementa sistema didático de vestimentas/utensílios com limite de 2 ativas, justificativa narrativa e reflexão de bônus em perícias" \
  -m "- Cria suítes de testes em tests/defenseProtections.test.ts, tests/proficienciesAndClothing.test.ts e tests/frontendCharacters.test.tsx (491 testes 100% passando)" \
  -m "- Documenta matriz de cobertura de testes em TEST_READY.md e atualiza governança em docs/ATUALIZACOES_PENDENTES.md e docs/COMMITS_PENDENTES.md"
```

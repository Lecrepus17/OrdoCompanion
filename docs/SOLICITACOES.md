# 🗂️ Central de Solicitações — Ordo Companion (Erros & Melhorias)

Este documento centraliza o backlog triado de **🐛 Erros** e **💡 Melhorias** vindos do servidor **Discord** (membros e Central de Suporte do App) ou de **solicitações diretas no chat** com a IA.

---

## ⚡ Como Usar no Dia a Dia

### 1. Buscar e Avaliar Novidades do Discord
Basta pedir no chat:
> *"Veja quais são os novos erros e melhorias do Discord e me passe o relatório para eu escolher."*

Ou para filtrar apenas um tipo:
> *"Busque apenas os novos erros do Discord."* / *"Avalie as novas melhorias do Discord."*

### 2. Fazer uma Solicitação Direta pelo Chat (Mesmo Crivo Crítico)
Basta enviar sua ideia ou bug no chat dizendo:
> *"Avalie essa melhoria: [descreva a ideia]"*  
> *"Avalie esse erro: [descreva o problema]"*

Em ambos os casos, a IA inspecionará o código real, responderá às perguntas críticas, consultará os agentes especializados (**Regras Canônicas**, **UI/UX Mobile**, **Android APK/Hermes**, **Sync Offline**, **IA G.L.I.T.C.H.**) e abrirá o **questionário interativo** para você escolher o que aprovar, implementar na hora ou guardar aqui.

### 3. Como Editar, Adicionar ou Remover Perguntas da Análise (Lugar Único / SSOT)
Todas as perguntas da avaliação crítica ficam centralizadas em um único arquivo:
* 📄 **[`data/request_triage_questions.json`](../data/request_triage_questions.json)**

Para mudar o questionário da IA:
* **Remover / Desativar**: mude `"active": false` ou remova o objeto do array `"questions"`.
* **Modificar**: edite `"title"` ou `"promptHint"`.
* **Adicionar**: inclua um novo objeto com `"id"`, `"number"`, `"title"`, `"promptHint"` e `"active": true`.

Você pode conferir a lista ativa pelo terminal com:
```bash
npm run requests:questions
```

---

## 🤖 Configuração Rápida do Bot Leitor do Discord

1. Acesse o [Discord Developer Portal](https://discord.com/developers/applications) ➔ **New Application** ➔ aba **Bot** ➔ copie o **Token** (e ative **Message Content Intent** em *Privileged Gateway Intents* para ler textos livres dos membros).
2. Gere o link de convite em **OAuth2 ➔ URL Generator** marcando `bot` com permissões somente de leitura/triagem: `View Channels`, `Read Message History` e (opcional) `Add Reactions`. Convide o Bot para o servidor do Ordo Companion.
3. No Discord, ative o *Modo Desenvolvedor* (*Configurações ➔ Avançado*), clique com o botão direito nos canais `#erros` e `#melhorias` e copie os IDs.
4. No arquivo `.env` local (nunca versionado no Git), preencha:
   ```dotenv
   # Dica: você pode ofuscar o token com `node scripts/obfuscate_secrets.js "SEU_TOKEN"`
   DISCORD_BOT_TOKEN=
   DISCORD_BUGS_CHANNEL_ID=ID_DO_CANAL_DE_ERROS
   DISCORD_SUGGESTIONS_CHANNEL_ID=ID_DO_CANAL_DE_MELHORIAS
   # Opcional: se também tiver um canal único misto (#suporte)
   DISCORD_GENERAL_SUPPORT_CHANNEL_ID=
   ```
5. Teste a conexão no terminal:
   ```bash
   npm run requests:test
   ```

> **Compatibilidade APK (Envio pelo App)**:
> O aplicativo Android (`.apk`) continua enviando relatos com segurança via Supabase Edge Function (`support-webhook`) ou Webhook direto (`SupportService.ts`), roteando automaticamente `bug` / `rule_error` para `DISCORD_BUGS_WEBHOOK_URL` (`#erros`) e `suggestion` para `DISCORD_SUGGESTIONS_WEBHOOK_URL` (`#melhorias`), com fallback para o Webhook geral.

---

## 🐛 Fila 1: Erros Validados Aguardando Correção (`SOL-ERR-XXX`)

*Nenhum erro pendente na fila atual.*

---

## 💡 Fila 2: Melhorias Aprovadas Aguardando Implementação (`SOL-MEL-XXX`)

*Nenhuma melhoria pendente na fila atual.*

---

## 🗓️ Roteiro de Execução por Sessão (Lotes de Produção)

Para economizar contexto/tokens e manter validação rigorosa (`npm run typecheck` + Smart Testing Gates) em cada etapa, execute **1 lote por conversa dedicada** *(os Lotes 1 a 8 já foram concluídos e arquivados no Histórico como `SOL-ERR-HIST-17` a `20` e `SOL-MEL-HIST-15` a `25`; os Lotes 9 a 13 compõem a nova fila aprovada abaixo)*:

### ✅ Lote 9 — Concluído (`SOL-ERR-003` + `SOL-ERR-007` ✅ em `2026-12-12`; `SOL-ERR-002` ✅ em `2026-12-13`)
* **Entregue (`2026-12-12` — `SOL-ERR-003` + `SOL-ERR-007`):**
  * `CuratedBookPackService.ts` + `PdfAccessService.ts`: persistência segura de packs antes de `metaMap` (guard `AsyncStorage` `< 1.5MB`), poda de `metaMap` órfão no `initialize()`, `hasPhysicalPdfOffline()` / `getPdfBlob()`, sessão em memória da Senha Mestre e `fetchCuratedBookPack` suportando `{ bookId, masterPassword }`.
  * `OfflineDataRepository.ts` + `CloudSyncManager.ts` + `AppContext.tsx`: `getInstalledPackVersion()` corrigido sem fallback para `unlockedBooksMap`, `getBooksNeedingCuratedPackSync()`, remoção do código morto em `syncPdfBinariesWithDrive()`, `hydrateMissingCuratedPacks()` pós-sync e auto-hidratação em background no boot, guarda de `up_to_date` sem pack local, `syncAllPendingCuratedPacks()` e reatividade de `getBookPage`/`searchInBookPages` (`versionTick`).
  * `supabase/functions/curated-book-pack/index.ts`: validação server-side da Senha Mestre via `CURATED_PACK_MASTER_PASSWORD_HASHES` / `CURATED_PACK_MASTER_PASSWORD_HASH` com `constantTimeEqual` e rate-limit por IP (mantendo `core_compendium_seed.json` em 68 entidades livres).
  * `src/utils/pendingPackEntities.ts` + `characters.tsx` + `PdfUploadAccessModal.tsx` + `index.tsx`: preservação visual das habilidades/origens/trilhas pendentes na ficha do agente (banner + cards legíveis sem descartar dados), ação `"Sincronizar Packs Pendentes"`, banner no Compêndio e contagens dinâmicas em `EXCLUDABLE_OPTIONS`.
* **Entregue (`2026-12-13` — `SOL-ERR-002`):**
  * `src/utils/pdfUrl.ts`: guarda `isLocalWebDevServerOrigin()` impedindo chamadas 404 para `/api/pdf-page` em builds estáticos/PWA (`__DEV__ === false` ou domínio de produção) sem servidor explícito.
  * `src/components/PdfViewerModal.tsx`: deduplicação de carregamento em voo (`pdfDocsLoadingPromises`) priorizando `objectUrl` do IndexedDB, separação estrita de estado (`useClientPdfJs` / `webSinglePageUsePdfJs` vs. `imageError` / `pdfJsError` sem alternar de volta para `<Image>` pós-render), renderização offscreen em troca de página/zoom preservando o `<canvas>` visível em `pdf_scroll` e `pdf_page`, estabilização de `React.memo` e `shouldUpdatePageAspect` (`tolerance = 0.02`), e `<iframe>` com `key` estável por livro em `pdf_native` (mantendo `NativePdfReader.native.tsx` 100% intacto).
  * Cobertura de regressão em `tests/pdfUrl.test.ts` e `tests/pdfViewerModes.test.tsx`.

### ✅ Lote 10 — Concluído (`SOL-ERR-004` + `SOL-MEL-004` + `SOL-MEL-006` ✅ em `2026-12-13`)
* **Entregue (`2026-12-13`):**
  * `SOL-ERR-004`: criado `src/utils/userIdentity.ts` (`isLegacySharedUserId`, `generateUniqueUserId`), migração automática no `OfflineDataRepository.ts` e guarda anti-regressão no `SmartMergeEngine.ts`; corrigidos `processPresenceSync` (iterando todas as entradas por chave e marcando ausentes como `isOnline: false`), `join` e `processPresenceLeave` no `SupabaseTableConnector.ts`; expostos `tableConnectionMode` (`Online (Realtime)` vs `Simulação Local`) e `tableFallbackNotice` no `VirtualTableManager.ts`, `AppContext.tsx` e `table.tsx`.
  * `SOL-MEL-004`: `VirtualTableManager.updateAgent(sheet | null)` imutável com modo espectador e propagação de avatar + `tableParticipant` reativo no `AppContext.tsx` + modal **"Trocar Agente"** (`vtt-switch-agent-modal`) em `src/app/(tabs)/table.tsx`.
  * `SOL-MEL-006`: controles de PV (`-5`/`-1`/`+1`/`+5`), ocultar/revelar (`isHidden`), remover combatente e importar ameaças da campanha em Combate; seletor de destinatário de sussurro (`whisperToUserId`) em Rolagens; revelar/ocultar pistas (`isFound`) e limpar cena ativa em Cena & Pistas; e menu **"Ferramentas do Mestre"** integrando `MasterScreenModal`, `TensionAndSoundModal`, `HorrorSceneTrackerModal`, `InvestigationBoardModal` e importação de ameaças em `table.tsx`.
  * Cobertura de regressão em `tests/virtualTable.test.ts`, `tests/smartMerge.test.ts` e `tests/lote5MasterAndVtt.test.tsx`.

### ✅ Lote 11 — Concluído (`SOL-ERR-006` + `SOL-ERR-001` + `SOL-MEL-002` ✅ em `2026-12-13`)
* **Entregue (`2026-12-13`):**
  * `SOL-ERR-006`: criado `src/utils/webHistoryGuard.ts` (`shouldCloseScreenOnPopState`) protegendo `src/app/(tabs)/characters.tsx` e `src/app/(tabs)/master.tsx` contra fechamento acidental via `popstate` após modais no Web; corrigida regra canônica de maldições em armas (`+2` na 1ª, `+1` nas demais via `isWeaponCurseModification`) em `src/utils/weapons.ts` + legenda em `WeaponEditorModal.tsx`; corrigido `isGeneralEquipmentInventoryItem`/`isWeaponInventoryItem` em `src/utils/inventoryItems.ts` (impedindo *Remendão* de reduzir armas/proteções); alinhado `PrintSheetModal.tsx` com `resolveEffectiveItemCategoryAndLoad` e `spaces: 0`; roteada edição de armas vinculadas no Inventário para `WeaponEditorModal` com `syncCharacterWithCustomWeapon` retrocompatível via `linkedAttackId`/`sourceWeaponId`; exibidos badge `Cat.` na aba Ataques (`characters.tsx`) e chips compactos de agentes vinculados nos cards da Armaria (`weapons.tsx`).
  * `SOL-ERR-001` + `SOL-MEL-002`: extraída `item__arquivos_secretos_03__armaduras_dos_couracas` (*Arquivos Secretos #03*, p. 115) em `scripts/parse_entities.py` (com preservação explícita dos overrides oficiais de `cursed_weapon_overrides` como *Soqueira*, *Fuzil Alheio*, *Dupla Obsessiva*, etc.) e regenerados os packs curados locais (`1.766` entidades, mantendo `core_compendium_seed.json` em `68` entidades livres); expandidos `src/utils/protections.ts`, `src/utils/proficiencies.ts` (`requiredProficiency: 'Nenhuma'` sem penalidade de proficiência) e `src/components/ProtectionModal.tsx` (0 espaços, escala semanal `+10` a `+20`, RD `Balístico/Impacto/Perfuração 5, Sangue 10`, vulnerabilidade `Morte`, conflito elemental opressor e gating pelo desbloqueio de `arquivos_secretos_03`).
  * Cobertura de regressão em `tests/lote11ArmoryAndCouracas.test.tsx`, `tests/weapons.test.ts`, `tests/inventoryItems.test.ts` e `tests/rulesProtections.test.ts`.

### ✅ Lote 12 — Concluído (`SOL-ERR-005` + `SOL-MEL-005` + `SOL-MEL-003` ✅ em `2026-12-13`)
* **Entregue (`2026-12-13`):**
  * `SOL-ERR-005`: mantida regra canônica no Grau de Treinamento (NEX 35%/70% promovendo apenas perícias já Treinadas `+5`, sem liberar destreinadas `+0`), adicionados explicação canônica da regra e alerta de cota (`levelup-training-shortfall-notice`) orientando conferir a aba Perícias, optional chaining em `character.skills?.[sk.name]` e seletor de `+1` perícia treinada ao aumentar `INT` nos marcos NEX 20/50/80/95% (`attrIntExtraSkill` com `applyCanonicalSkillGrant`) em `src/components/LevelUpModal.tsx`.
  * `SOL-MEL-005`: instalado `expo-image-manipulator` (`~58.0.16`), elevado o teto seguro de avatar para `96KB` (`MAX_AVATAR_BYTES = 96 * 1024`, `256×256` JPEG) em `src/utils/agentAvatar.ts` e `src/types/compendium.ts`, e implementado `compressNativeAvatarUri` com redução progressiva (suporte OOP `ImageManipulator.manipulate` + fallback `manipulateAsync`, liberação de memória nativa e limpeza de arquivo temporário) no Android APK.
  * `SOL-MEL-003`: persistência local versionada (`SUPPORT_PRIVACY_CONSENT_KEY` vinculada a `LEGAL_DOCS_UPDATED_AT`) e revogável do consentimento LGPD em `SupportService.ts` e `SupportCenterView.tsx`, remoção garantida em `OfflineDataRepository.clearAllLocalData()`, e atualização de `src/data/legalDocs.ts`, `docs/PRIVACY.md` e `public/privacy/index.html` (`13 de dezembro de 2026`).
  * Cobertura de regressão em `tests/levelUpModal.test.tsx`, `tests/agentAvatarAndJournal.test.ts`, `tests/supportService.test.ts`, `tests/frontendSupport.test.tsx` e `tests/lgpdAndAccessibility.test.tsx` (+ mock `expo-image-manipulator` em `tests/setup.ts`).

### ✅ Lote 13 — Concluído (`SOL-MEL-001` ✅ e `SOL-MEL-007` ✅ em `2026-12-13`; packs sincronizados no Supabase ✅)
* **Entregue (`2026-12-13` — `SOL-MEL-001`):**
  * `src/types/ai.ts`, `AiKnowledgeRetrieval.ts`, `AiClient.ts` & `AiOfflineEngine.ts`: adicionados `shortResponses` (`SHORT_RESPONSE_MAX_TOKENS = 550` aplicado em Gemini, Groq, OpenRouter e Ollama `/api/chat` + `/v1/chat/completions`), `secondaryRelicPersona`, `AiDialogueTurn`, `resolveSecondaryRelicPersona`, `parseDualPersonaDialogue` (`[FALA: ...]` e `**Nome:**` com fallback seguro) em **1 única requisição**, e `generateOfflineDualRoleplayResponse` aproveitando `specificTargets`.
  * `src/app/(tabs)/oracle.tsx`, `AiChatMessageItem.tsx` & `AiConfigModal.tsx`: toggle compacto **`⚡ Curtas`** (`short-responses-toggle`) na barra de categorias, seletor horizontal **`2ª:`** (`secondary-persona-selector`) exibido apenas com Roleplay Livre ativo (limpando estado ao trocar persona/desativar roleplay e preservado ao salvar no `AiConfigModal`), cabeçalho `Persona 1 × Persona 2` (`DIÁLOGO`) e renderização por turnos coloridos (`dialogue-turns-container` / `dialogue-turn-*`) sem poluir telas `360px`.
  * Cobertura de regressão em `tests/ai.test.ts` e `tests/frontendOracle.test.tsx`.
* **Entregue (`2026-12-13` — `SOL-MEL-007`):**
  * `src/utils/ritualSymbolImage.ts`, `src/types/compendium.ts` & `src/app/entity/editor.tsx`: campo `symbolImageUri` opcional (`≤ 48KB` Data URI JPEG/PNG/WebP com compressão via `expo-image-manipulator` no Android e Canvas offscreen na Web, preservando transparência em PNGs leves e protegendo o `CursorWindow` do `AsyncStorage`), seletor visual no editor de rituais e gerador vetorial SVG 0KB de sigilos dos 5 elementos (`renderElementalSigilSvgMarkup`).
  * `RecordImageCard.tsx`, `svgCardRenderer.ts`, `cardDataExtractor.ts`, `cardExportService.ts` & `RecordImageExportModal.tsx`: layout padronizado **`ritual_card`** fiel ao esboço bipartido (`Nome` + `Descrição/Parâmetros` à esquerda, `Elemento + Símbolo` à direita e `Avançados` na base em 100% da largura), modo `Fundo Branco (Econômico)` vs `Temático Escuro`, suporte a `customBgImageUri` Base64, extração canônica do custo real de `Discente`/`Verdadeiro` e preservação de `avatarUri`/`symbolImageUri` em `normalizeRecordCardData`.
  * `src/utils/ritualCardsPrinter.ts` & `src/components/RitualCardsBatchPrintModal.tsx`: seleção em lote de rituais (Compêndio, Homebrew/Editados, Listas/Grimórios e Rituais da Ficha do Agente com suporte a rituais manuais), controle de cópias, anexo rápido de símbolo e empilhamento automático em folhas **A4** (`2×2` = 4/A4, `2×3` = 6/A4 e `3×3` = 9/A4) com guias de corte, tipografia adaptativa e impressão offline via `expo-print` (Android APK) e `iframe`/nova aba (PC/Web), integrado em `characters.tsx`, `index.tsx`, `entity/[id].tsx` e `favorites.tsx`.
  * Cobertura de regressão em `tests/ritualCardsAndBatchPrint.test.tsx`.
* **Publicação dos Packs Curados (Supabase Storage — verificado ✅ em `2026-12-16`):** packs `2026.12.13-v1` (`11` livros, `1.766` entidades incluindo *Armadura dos Couraças*, e `12` provas em `public.curated_book_proofs`) confirmados no Storage privado e respondendo `HTTP 200` via Edge Function `curated-book-pack`.


### ✅ Lote 5 — Central do Mestre & Mesa Virtual VTT (`SOL-MEL-005` + `SOL-MEL-006`) *(Concluído em `2026-12-08` / `v1.8.0-beta.3`)*
* **Escopo Entregue:**
  * `SOL-MEL-005`: `src/utils/encounterBalancer.ts` (NEX do grupo × VD das ameaças com Sobreviventes por Estágio 1–5 e alertas táticos), `src/components/MasterScreenModal.tsx` (Escudo do Mestre 100% offline com 6 seções e busca instantânea) integrados em `src/app/(tabs)/master.tsx`.
  * `SOL-MEL-006`: `generateRoomCode()` (6–8 chars com `expo-crypto`) e `computeRoomPinHash()` em `src/types/virtualTable.ts`, PIN opcional, trava de sala, expulsar participante, validação de `masterId` em `SupabaseTableConnector.ts` e `LocalSimTableConnector.ts` + `VirtualTableManager.ts` + `AppContext.tsx`, além de rolagens secretas/sussurro e envio rápido de handouts em `src/app/(tabs)/table.tsx`.

### ✅ Lote 6 — Direitos Autorais & Download da Base Curada via Prova de Posse do PDF (`SOL-ERR-004`) *(Concluído em `2026-12-08` / `v1.8.0-beta.3`)*
* **Escopo Entregue:**
  * Governança autoral em `LICENSE`, `README.md`, `docs/TERMS.md`, `docs/PRIVACY.md`, `src/data/legalDocs.ts` e `.gitignore` explicitando escopo exclusivo GPL-3.0 ao código-fonte e removendo os seeds integrais protegidos do Git/bundle público (`src/data/seed/core_compendium_seed.json` mantém apenas 68 entidades livres + catálogo de 11 livros).
  * Pipeline de particionamento e publicação (`scripts/build_curated_packs.py`, `scripts/upload_curated_packs.js`, `scripts/extract_all.py`, `scripts/parse_entities.py`, `scripts/test_database_integrity.py`) gerando `data/packs/<bookId>.pack.json`, `manifest.json` e `proofs_registry.json` (fora do Git).
  * Backend Supabase (`supabase/migrations/20261208_curated_book_packs.sql` e `supabase/functions/curated-book-pack/index.ts`) com bucket privado `curated-book-packs`, rate limit por IP e verificação criptográfica de 3 janelas de bytes (`head`/`mid`/`tail` SHA-256 + `fileSize` + `%PDF`) antes de emitir Signed URL de 60s.
  * Cliente (`src/services/pdf/CuratedBookPackService.ts`, `src/services/pdf/pdfPrimitives.ts`, `src/services/pdf/PdfAccessService.ts`, `src/data/compendiumRuntimeStore.ts`, `src/repositories/OfflineDataRepository.ts`, `src/context/AppContext.tsx`, `src/services/sync/SmartMergeEngine.ts`, `src/components/PdfUploadAccessModal.tsx`) com prova em streaming de 3×64KB (0 OOM no Android), cache offline em disco/IndexedDB, checagem de `contentSha256` e fallback offline para extração local.

### ✅ Lote 7 — Sobrevivendo ao Horror, Avatar/Diário, Mural de Pistas & QoL (`SOL-MEL-007` + `SOL-MEL-008` + `SOL-MEL-009` + `SOL-MEL-010`) *(Concluído em `2026-12-12` / `v1.8.0-beta.3`)*
* **Escopo Entregue:**
  * `SOL-MEL-007`: Motor canônico `src/utils/horrorScenes.ts` (*Sobrevivendo ao Horror* pp. 91–94: Perseguição com trilha de sucessos/falhas, distância, Criar Obstáculo `-5 DT`, Esforço Extra acumulativo, Despistar e Tabela 2.3; Furtividade com Visibilidade individual/grupo `≥ 5`, Distrair progressivo e Tabela 2.4) + `src/components/HorrorSceneTrackerModal.tsx` integrado em `master.tsx` e espelhado no VTT (`table.tsx` / `VirtualTableManager.ts`).
  * `SOL-MEL-008`: Motor `src/utils/agentAvatar.ts` (teto estrito de `40KB`, Photo/Document Picker nativo sem permissões invasivas e compressão Canvas offscreen Web) + `src/components/AgentAvatar.tsx` na Ficha, Listagem, VTT (`SYNC_AVATAR` sem inflar `snapshotFromSheet`), `RecordPreviewModal` e Cards PNG/SVG (`RecordImageCard.tsx`, `cardDataExtractor.ts`, `svgCardRenderer.ts`), excluindo `avatarUri` de `ORDO-AG-v1:` em `agentSharing.ts`; além de `src/utils/sessionJournal.ts` + `src/components/SessionJournalPanel.tsx` para Diário de Sessões datado em agentes e campanhas com mesclagem sem perda no `SmartMergeEngine.ts`.
  * `SOL-MEL-009`: `src/utils/investigationBoard.ts` + `src/components/InvestigationBoardModal.tsx` (lista conectada em `360px` e quadro visual interativo em Tablet/PC `≥ 768px`, importação de pistas de cenas e filtragem automática de nós secretos `filterBoardForPlayers` ao espelhar no VTT) + `src/utils/tensionAudio.ts` + `src/components/TensionAndSoundModal.tsx` (Timer de Tensão com contagem regressiva ao vivo espelhada no VTT via `resolveLiveTensionRemainingSeconds`, 6 presets procedurais via Web Audio API com zero `.mp3` no APK e importação de áudio local no PC/Web).
  * `SOL-MEL-010`: `src/utils/onboarding.ts` + `src/components/OnboardingModal.tsx` (3 passos puláveis ligados a LGPD/Termos e atalho para upload de PDF em `_layout.tsx` e reabertura via `UserProfileModal.tsx`) + `src/utils/webKeyboardShortcuts.ts` + `src/utils/quickSearch.ts` + `src/components/QuickSearchModal.tsx` (`Ctrl+K`/`Cmd+K` abrindo busca global com acesso direto ao dossiê do agente e pilha LIFO `Esc` nos modais exclusivamente em `Platform.OS === 'web'`).

### ✅ Lote 8 — Nova Identidade Visual & Assets Multiplataforma (`SOL-MEL-011`) *(Concluído em `2026-12-12` / `v1.8.0-beta.3`)*
* **Escopo Entregue:**
  * Aplicação completa dos 3 conceitos aprovados pelo desenvolvedor (ícone limpo sem texto `1024×1024`, lockup vertical `ORDO COMPANION` para Splash e banner tático 16:9 `1024×576`) gerando os 30 arquivos otimizados em `assets/`, `public/`, `video/public/` e `android/app/src/main/res/` (`drawable-{mdpi..xxxhdpi}/splashscreen_logo.png` e `mipmap-{mdpi..xxxhdpi}/ic_launcher{,_round,_foreground}.webp` na *safe zone* de 66%).
  * Unificação do fundo `#0A0A0C` em `app.json` (`splash` e `android.adaptiveIcon`) e `android/app/src/main/res/values/colors.xml` (`splashscreen_background` e `iconBackground`, eliminando o antigo `#FFFFFF`), bump de cache PWA em `public/sw.js` (`ordo-companion-pwa-v3`), banner em `README.md`, logo oficial em `UserProfileModal.tsx` (*Sistema & Atualizações*) e testes de integridade em `tests/desktopPwaSupport.test.ts`.
  * *Nota de governança*: identidade visual baseada em adaptação de fã não-comercial do emblema da Ordo Realitas (*Ordem Paranormal* — Cellbit / Jambô Editora), já coberta pelo Aviso Legal em `README.md` e excluída do escopo GPL-3.0 em `LICENSE`.

---

## ✅ Histórico de Solicitações Implementadas

| ID | Tipo | Origem / Protocolo | Título | Data / Versão |
| :--- | :--- | :--- | :--- | :--- |
| `SOL-ERR-HIST-01` | 🐛 Erro | Discord `#erros` (`#ORD-9386DK`, `#ORD-5040KS`) | OutOfMemoryError no upload de PDF no Android | `2026-11-09` / `v1.5.1-beta.1` |
| `SOL-ERR-HIST-02` | 🐛 Erro | Discord `#erros` (`#ORD-5322T7`) | Maldições em proteções e salto de atributo na ficha assistida | `2026-11-18` / `v1.6.0-beta.1` |
| `SOL-ERR-HIST-03` | 🐛 Erro | Chat Direto (`SOL-ERR-001`) | Falha no login Google OAuth em celulares de outros usuários (`access_denied`, scheme reverso Android e diagnóstico OAuth) | `2026-11-20` / `v1.6.0-beta.2` |
| `SOL-ERR-HIST-04` | 🐛 Erro | Discord `#erros` (`#ORD-83296E`) | Múltiplas armaduras/proteções no Assistente de Proteções somando automaticamente na Defesa e RD, com alternância entre Ativa e Mochila | `2026-11-22` / `v1.7.0-beta.2` |
| `SOL-ERR-HIST-05` | 🐛 Erro | Chat Direto (`SOL-ERR-002`) | Correção e validação ponta a ponta da Central de Suporte / Discord no Android APK, Web e Edge Function (`#erros` vs `#melhorias`, preservação de rascunho + reenvio, botão Abrir Discord no Hermes e ocultação de `Salvar Informações` na aba Suporte) | `2026-11-22` / `v1.7.0-beta.2` |
| `SOL-ERR-HIST-06` | 🐛 Erro | Chat Direto (`SOL-ERR-001`) | Vestimentas com +2 em duas perícias (`Função Adicional` e `Amuleto Sagrado`) somadas nas colunas `Outros` e `BÔNUS` da impressão PDF (`LB` e `SH`) com seletor direto no `ItemEditorModal` | `2026-11-22` / `v1.7.0-beta.2` |
| `SOL-ERR-HIST-07` | 🐛 Erro | Chat Direto (`SOL-ERR-002`) | Bônus extras passivos de Sanidade/Enlouquecer (`Vontade` + itens), Defesa, Poderes, Origens, Trilhas (`Iniciativa Aprimorada`, `Gatuno`, `O Sorriso`, `Ser Escarificado`), Maldições de Acessórios/Proteções (`Sombria`/`Lépida`) e Forma Suprema na ficha ativa e impressão PDF | `2026-11-22` / `v1.7.0-beta.2` |
| `SOL-ERR-HIST-08` | 🐛 Erro | Chat Direto (`SOL-ERR-001`) | Supressão do modal de atualização manual e da verificação remota estilo APK na Web (`Platform.OS === 'web'`), mantendo atualização automática transparente via servidor/Service Worker e preservando o modal no Android | `2026-11-23` / `v1.7.0-beta.3` |
| `SOL-MEL-HIST-01` | 💡 Melhoria | Discord `#erros` (`#ORD-33762V`) | Mecânica dos Mascarados & Forma Suprema | `2026-11-13` / `v1.6.0-beta.1` |
| `SOL-MEL-HIST-02` | 💡 Melhoria | Discord `#erros` (`#ORD-4662K3`) | Importar itens do Compêndio na aba Inventário do Agente | `2026-11-14` / `v1.6.0-beta.1` |
| `SOL-MEL-HIST-03` | 💡 Melhoria | Discord `#erros` (`#ORD-4017YV`) | Armaria para proteções, vestimentas e itens com maldições | `2026-11-18` / `v1.6.0-beta.1` |
| `SOL-MEL-HIST-04` | 💡 Melhoria | Discord `#erros` (`#ORD-913969`) | Criador completo de Ameaças estilo C.R.I.S. (VD 20–400) | `2026-11-18` / `v1.6.0-beta.1` |
| `SOL-MEL-HIST-05` | 💡 Melhoria | Chat Direto (`SOL-MEL-001`) | Aplicativo para PC (Web App + PWA Instalável Offline) com backup `.json` em disco e atualizador PC | `2026-11-20` / `v1.6.0-beta.2` |
| `SOL-MEL-HIST-06` | 💡 Melhoria | Chat Direto (`SOL-MEL-001`) | Modo Roleplay Livre vs. Compromisso com a Realidade (desativado por padrão) e base de lore expandida para Personagens e Relíquias na IA G.L.I.T.C.H. | `2026-11-22` / `v1.7.0-beta.2` |
| `SOL-MEL-HIST-07` | 💡 Melhoria | Chat Direto (`SOL-MEL-001`) | Núcleo essencial do Livro Base (3 Classes, 28 Perícias e 37 Condições) liberado por padrão mantendo o PDF, leitor e demais 734 registros/9 livros bloqueados até o upload | `2026-11-22` / `v1.7.0-beta.2` |
| `SOL-MEL-HIST-08` | 💡 Melhoria | Chat Direto (`SOL-MEL-001`) | Varredura geral e eliminação de botões/controles duplicados em todas as 48 telas e modais do aplicativo (Lotes 1 a 5), centralizando Suporte/Temas/Backup no Perfil do Usuário | `2026-11-22` / `v1.7.0-beta.2` |
| `SOL-MEL-HIST-09` | 💡 Melhoria | Chat Direto (`SOL-MEL-001`) | Modo opcional de Pontos de Determinação (PD) de *Sobrevivendo ao Horror* (p. 105–106) unificando PE e Sanidade na criação, avanço de NEX, ficha ativa, combate/rituais, Mestre, Mesa Virtual, impressão PDF SH, compartilhamento e IA G.L.I.T.C.H. | `2026-11-23` / `v1.7.0-beta.3` |
| `SOL-MEL-HIST-10` | 💡 Melhoria | Chat Direto (`SOL-MEL-001` / `SOL-MEL-002`) | Script automatizado `npm run deploy:web` (`eas deploy --prod`) e atualização do `README.md` com links oficiais de acesso Web (`ordo-companion.expo.app`), instalação PC PWA e download direto do APK Android | `2026-11-23` / `v1.7.0-beta.3` |
| `SOL-ERR-HIST-09` | 🐛 Erro | Discord `#erros` (`#ORD-52534U`) | Correção do fechamento automático do modal seletor de arma base na Armaria Web (`pushState`/`popstate` com `useRef` em `WeaponEditorModal`, `weapons.tsx` e `PdfViewerModal`) | `2026-11-28` / `v1.7.0-beta.3` |
| `SOL-ERR-HIST-10` | 🐛 Erro | Discord `#erros` (`#ORD-3902LE`) | Calibração pixel a pixel de todos os campos da impressão PDF (*Sobrevivendo ao Horror* e *Livro Base*, frente e verso: atributos hexagonais, perícias, cabeçalho, status, defesa, habilidades e inventário) | `2026-11-28` / `v1.7.0-beta.3` |
| `SOL-ERR-HIST-11` | 🐛 Erro | Discord `#erros` (`#ORD-46569C`) | Resumo canônico de *Golpe Demolidor* na impressão de ficha contemplando manobra quebrar ou atacar objeto e revisão de 6 resumos truncados | `2026-11-28` / `v1.7.0-beta.3` |
| `SOL-ERR-HIST-12` | 🐛 Erro | Discord `#erros` (`#ORD-19123H`) | Extração automática de custo em PE/PD/SAN (`abilityCost.ts`) para *Golpe Demolidor* e demais poderes ativos na criação, subida de NEX e impressão de ficha | `2026-11-28` / `v1.7.0-beta.3` |
| `SOL-MEL-HIST-11` | 💡 Melhoria | Discord `#melhorias` (`#ORD-6553L7`) | Suporte à *Soqueira* (e mais 7 armas/itens especiais dos suplementos) na Armaria com modificações e maldições corpo a corpo aplicadas aos ataques desarmados | `2026-11-28` / `v1.7.0-beta.3` |
| `SOL-MEL-HIST-12` | 💡 Melhoria | Discord `#melhorias` (`#ORD-5112AB`) | Tipografia estilo Ordem Paranormal 100% offline nos numerais de destaque e algarismos romanos de treino nas fichas PDF | `2026-11-28` / `v1.7.0-beta.3` |
| `SOL-ERR-HIST-13` | 🐛 Erro | Chat Direto (`SOL-ERR-001`) | Progressão completa dos 5 Estágios do Sobrevivente (*Durão*, *Esperto*, *Esotérico*, atributo máx 3, *Cicatrizado*, limite fixo de 1 PE/rodada, patente `Civil` e *Treinamento Especial* para NEX 5% — *SH* p. 31–33) | `2026-11-28` / `v1.7.0-beta.3` |
| `SOL-ERR-HIST-14` | 🐛 Erro | Chat Direto (`SOL-ERR-002`) | Ocultista aprendendo 1 novo ritual em todos os avanços de NEX (*Escolhido pelo Outro Lado*) e 2 rituais nos marcos da trilha *Graduado* (*Saber Ampliado* — *LB* p. 42, 45) | `2026-11-28` / `v1.7.0-beta.3` |
| `SOL-ERR-HIST-15` | 🐛 Erro | Chat Direto (`SOL-ERR-003`) | Origem *Cultista Arrependido* descontando metade da Sanidade inicial da classe (`-baseSan / 2`: `-10` Ocultista, `-8` Especialista, `-6` Combatente, `-4` Sobrevivente — *LB* p. 28) | `2026-11-28` / `v1.7.0-beta.3` |
| `SOL-ERR-HIST-16` | 🐛 Erro | Chat Direto (`SOL-ERR-004`) | Filtro estrito de 1º Círculo na busca da criação do Ocultista, bloqueio de rituais já conhecidos no `LevelUpModal` (`.slice(0, 60)`) e suporte a Sobrevivente na criação rápida (`handleCreateNewAgent`) | `2026-11-28` / `v1.7.0-beta.3` |
| `SOL-MEL-HIST-13` | 💡 Melhoria | Chat Direto (`SOL-MEL-001`) | Kit inicial automático/opcional de *Componentes Ritualísticos* (Cat. 0 • 1 espaço por elemento distinto) no inventário ao criar Ocultista | `2026-11-28` / `v1.7.0-beta.3` |
| `SOL-MEL-HIST-14` | 💡 Melhoria | Chat Direto (`SOL-MEL-002`) | Filtro rápido por Elemento nos rituais (`CreateAgentModal` e `LevelUpModal`), banner guiado de *Cultista Arrependido* na Etapa 6 e rótulos contextuais de Sobrevivente | `2026-11-28` / `v1.7.0-beta.3` |
| `SOL-ERR-HIST-17` | 🐛 Erro | Chat Direto (`SOL-ERR-001`) | Adequação completa à LGPD (revisão de `PRIVACY.md`/`TERMS.md`, rotas `/privacy` e `/terms`, visualização in-app, exclusão dupla de dados locais e backup no Google Drive, consentimento explícito no Suporte e aviso em IA externa) | `2026-12-06` / `v1.8.0-beta.2` |
| `SOL-ERR-HIST-18` | 🐛 Erro | Chat Direto (`SOL-ERR-003`) | Acessibilidade WCAG 2.1 / eMAG (desbloqueio de zoom Web em `+html.tsx`, `:focus-visible`, `accessibilityRole`/`accessibilityLabel` em modais, `onRequestClose` no VTT e ícone `energia` em `ThemeSelectorModal`) | `2026-12-06` / `v1.8.0-beta.2` |
| `SOL-ERR-HIST-19` | 🐛 Erro | Chat Direto (`SOL-ERR-002`) | Hardening de Segurança Mobile/Web/Edge (`expo-secure-store` em `GoogleDriveService.ts` e `oracle.tsx`, GIS Web OAuth + limpeza `oauthredirect.html`, `network_security_config.xml` + `allowBackup="false"` no Android e CORS restritivo + rate-limit SHA-256 em `support-webhook`) | `2026-12-06` / `v1.8.0-beta.2` |
| `SOL-MEL-HIST-15` | 💡 Melhoria | Chat Direto (`SOL-MEL-001`) | G.L.I.T.C.H. Multi-Conversas & Botão "Ir para o fim" (`AiConversationThread`, `MAX_CONVERSATIONS = 8`, `MAX_MESSAGES_PER_CONVERSATION = 100`, migração automática de `CHAT_HISTORY`, `AiConversationsModal.tsx` com criação/troca/renomeação inline/exclusão/contador e botão flutuante `scrollToEnd` em `oracle.tsx`) | `2026-12-06` / `v1.8.0-beta.2` |
| `SOL-MEL-HIST-16` | 💡 Melhoria | Chat Direto (`SOL-MEL-002`) | Sistema de Temas com Variantes Claro/Escuro para todos os 6 temas (`BaseThemeId` × `ThemeColorMode`, 12 paletas calibradas com contraste WCAG AA para `Padrão`, `Sangue`, `Morte`, `Conhecimento`, `Energia` e `Medo`, cache composto `${base}:${mode}` em `ThemeContext.tsx`, sincronização `<meta name="theme-color">` e seletor segmentado Escuro/Claro em `ThemeSelectorModal.tsx`) | `2026-12-06` / `v1.8.0-beta.2` |
| `SOL-MEL-HIST-17` | 💡 Melhoria | Chat Direto (`SOL-MEL-003` — Lote 4) | Assistente de Cena de Interlúdio & Descanso (`interlude.ts` + `InterludeModal.tsx`): até 2 ações, 4 níveis de conforto, NEX/Sobrevivente, Modo PD, detecção de Chef/Explorador/Mateiro/Notebook/Treinamento Militarizado/Turno Invertido/Dedo Decepado e limpeza de cena | `2026-12-06` / `v1.8.0-beta.2` |
| `SOL-MEL-HIST-18` | 💡 Melhoria | Chat Direto (`SOL-MEL-004` — Lote 4) | Rastreadores Táticos de Sobrevivência na ficha (`conditionsEffects.ts` + `ConditionsModal.tsx` + `characters.tsx`): Condições Ativas com impacto em Defesa/Deslocamento/Rolagens/VTT, contadores contextuais `0/3` de Morrendo e Enlouquecendo, alerta automático de Dano Massivo, Munição por Cena e Undo rápido | `2026-12-06` / `v1.8.0-beta.2` |
| `SOL-MEL-HIST-19` | 💡 Melhoria | Chat Direto (`SOL-MEL-005` — Lote 5) | Central do Mestre: Balanceador automático de encontros (`encounterBalancer.ts` — NEX × VD com suporte a Sobreviventes em Estágios 1–5, filtro apenas vivas e alertas táticos) + modal "Escudo do Mestre" 100% offline (`MasterScreenModal.tsx` com 6 seções canônicas e busca instantânea) em `master.tsx` | `2026-12-08` / `v1.8.0-beta.3` |
| `SOL-MEL-HIST-20` | 💡 Melhoria | Chat Direto (`SOL-MEL-006` — Lote 5) | Mesa Virtual (VTT): códigos fortes de 6–8 chars via `expo-crypto`, PIN opcional (SHA-256), trava de sala, expulsar participante, validação estrita de `masterId`, rolagens secretas/sussurro ao Mestre e envio rápido de handouts/pistas em `virtualTable.ts`, `LocalSimTableConnector.ts`, `SupabaseTableConnector.ts`, `VirtualTableManager.ts`, `AppContext.tsx` e `table.tsx` | `2026-12-08` / `v1.8.0-beta.3` |
| `SOL-ERR-HIST-20` | 🐛 Erro | Chat Direto (`SOL-ERR-004` — Lote 6) | Governança de direitos autorais & download sob demanda da base curada via prova real de posse do PDF: escopo GPL-3.0 explícito em `LICENSE`/`README.md`/`TERMS.md`/`legalDocs.ts`, seeds protegidos isolados fora do Git/bundle (`core_compendium_seed.json` com 68 entidades livres), pipeline `build_curated_packs.py` + `upload_curated_packs.js`, Edge Function `curated-book-pack` + bucket privado validando chunks SHA-256 (3×64KB) e cache offline com fallback local | `2026-12-08` / `v1.8.0-beta.3` |
| `SOL-MEL-HIST-21` | 💡 Melhoria | Chat Direto (`SOL-MEL-007` — Lote 7) | *Sobrevivendo ao Horror*: rastreador dedicado de cenas de Perseguição (trilha de sucessos/falhas, distância, Criar Obstáculo `-5 DT`, Esforço Extra, Despistar e Tabela 2.3) e Furtividade (Visibilidade individual/grupo `≥ 5`, Distrair progressivo e Tabela 2.4) em `horrorScenes.ts` + `HorrorSceneTrackerModal.tsx` integrado a `master.tsx` e espelhado no VTT | `2026-12-12` / `v1.8.0-beta.3` |
| `SOL-MEL-HIST-22` | 💡 Melhoria | Chat Direto (`SOL-MEL-008` — Lote 7) | Retrato personalizado do agente (`agentAvatar.ts` + `AgentAvatar.tsx`, limite estrito `≤ 40KB` via Photo Picker nativo / Canvas Web, excluído de `ORDO-AG-v1:` e `snapshotFromSheet`, exibido na Ficha, VTT `SYNC_AVATAR`, `RecordPreviewModal` e Cards PNG/SVG) + Diário de Sessões datado (`sessionJournal.ts` + `SessionJournalPanel.tsx`) com mesclagem offline sem perda no `SmartMergeEngine.ts` | `2026-12-12` / `v1.8.0-beta.3` |
| `SOL-MEL-HIST-23` | 💡 Melhoria | Chat Direto (`SOL-MEL-009` — Lote 7) | Mural visual de investigação adaptativo (`investigationBoard.ts` + `InvestigationBoardModal.tsx`: lista conectada em `360px`, quadro visual em Tablet/PC, filtro de nós secretos ao espelhar no VTT) + Timer de Tensão com contagem regressiva ao vivo no VTT (`resolveLiveTensionRemainingSeconds`) e Mesa de Som procedural enxuta sem `.mp3` no APK (`tensionAudio.ts` + `TensionAndSoundModal.tsx`) | `2026-12-12` / `v1.8.0-beta.3` |
| `SOL-MEL-HIST-24` | 💡 Melhoria | Chat Direto (`SOL-MEL-010` — Lote 7) | Qualidade de Vida (QoL): Onboarding inicial pulável de 3 passos (`onboarding.ts` + `OnboardingModal.tsx` ligado a Privacidade/Termos e PDF em `_layout.tsx` + `UserProfileModal.tsx`) e atalhos PC/PWA (`webKeyboardShortcuts.ts` + `quickSearch.ts` + `QuickSearchModal.tsx` com `Ctrl+K`/`Cmd+K` abrindo busca global + dossiê de agentes e pilha LIFO `Esc` nos modais) | `2026-12-12` / `v1.8.0-beta.3` |
| `SOL-MEL-HIST-25` | 💡 Melhoria | Chat Direto (`SOL-MEL-011` — Lote 8) | Nova Identidade Visual Multiplataforma: ícone limpo sem texto miúdo, lockup vertical para Splash (`66%` safe zone no Android), banner 16:9 (`assets/banner.png`), regeneração completa de `assets/`, `public/`, `video/public/` e 20 recursos nativos Android (`drawable-*` + `mipmap-*`), unificação `#0A0A0C` em `colors.xml`/`app.json`, cache-busting `sw.js` (`v3`), `README.md` e `UserProfileModal.tsx` *(adaptação de fã do emblema da Ordo Realitas — Cellbit / Jambô Editora, coberta pelo Aviso Legal)* | `2026-12-12` / `v1.8.0-beta.3` |
| `SOL-ERR-HIST-21` | 🐛 Erro | Discord `#erros` (`#ORD-9225WI` — Lote 9) | Hidratação de Texto Oficial e packs curados no APK pós-sync Google Drive e pré-Lote 6 (`getInstalledPackVersion` corrigido sem falso `up_to_date`, `hasPhysicalPdfOffline`, `CloudSyncManager.hydrateMissingCuratedPacks`, auto-hidratação no boot e reatividade em `getBookPage`) | `2026-12-12` / `v1.8.0-beta.4` |
| `SOL-ERR-HIST-22` | 🐛 Erro | Chat Direto (`SOL-ERR-007` — Lote 9) | Hidratação completa das 1.768 entidades no Acesso Total (Senha Mestre via `CURATED_PACK_MASTER_PASSWORD_HASHES` server-side na Edge Function `curated-book-pack`), proteção de habilidades/origens/trilhas pendentes na ficha (`pendingPackEntities.ts` + `characters.tsx`), botão `"Sincronizar Packs Pendentes"` (`PdfUploadAccessModal.tsx`), banner e contagens dinâmicas no Compêndio (`index.tsx`) | `2026-12-12` / `v1.8.0-beta.4` |
| `SOL-ERR-HIST-23` | 🐛 Erro | Discord `#erros` (`#ORD-701477` — Lote 9) | Eliminação do loop infinito de flicker no leitor PDF Web/PC (PWA): detecção segura de servidor dev local em `pdfUrl.ts`, priorização de PDF.js/IndexedDB com estados separados em `PdfViewerModal.tsx`, renderização offscreen mantendo `<canvas>` visível em `pdf_scroll`/`pdf_page`, tolerância em `pageAspect` e `<iframe>` estável em `pdf_native` | `2026-12-13` / `v1.8.0-beta.5` |
| `SOL-ERR-HIST-24` | 🐛 Erro | Discord `#erros` (`#ORD-1524VU` — Lote 10) | Mesa Virtual (VTT): substituição de `'user_local_1'` por UUID único persistente por dispositivo (`userIdentity.ts` + `OfflineDataRepository.ts` + guarda no `SmartMergeEngine.ts`), correção de `presence` `sync`/`join`/`leave` no `SupabaseTableConnector.ts` e badge `Online (Realtime)` vs `Simulação Local` + aviso de fallback em `table.tsx` | `2026-12-13` / `v1.8.0-beta.5` |
| `SOL-MEL-HIST-26` | 💡 Melhoria | Discord `#melhorias` (`#ORD-6750L9` — Lote 10) | Mesa Virtual (VTT): troca de agente dentro da sala conectada sem sair (ou modo espectador `null`) via modal `"Trocar Agente"` em `table.tsx`, clonagem imutável em `VirtualTableManager.updateAgent` e propagação reativa de `tableParticipant` e avatar | `2026-12-13` / `v1.8.0-beta.5` |
| `SOL-MEL-HIST-27` | 💡 Melhoria | Discord `#melhorias` (`#ORD-5616GT` — Lote 10) | Mesa Virtual (VTT): controles do Mestre em Combate (PV `-5/-1/+1/+5`, `isHidden`, remover e importar ameaças da campanha), seletor de destinatário de sussurro em Rolagens, revelar/ocultar pistas e limpar cena em Cena & Pistas, e menu `"Ferramentas do Mestre"` (Escudo, Timer/Som, Horror SH, Mural e Ameaças) em `table.tsx` | `2026-12-13` / `v1.8.0-beta.5` |
| `SOL-ERR-HIST-25` | 🐛 Erro | Discord `#erros` (`#ORD-7571KL` — Lote 11) | Armaria, Categorias Canônicas & Navegação Web: guarda `popstate` (`webHistoryGuard.ts` em `characters.tsx`/`master.tsx`), 1ª maldição em arma `+2` (*LB* p. 154), filtro de *Remendão*, categoria efetiva em `PrintSheetModal.tsx`, edição sincronizada Inventário⇄Armaria (`WeaponEditorModal`), badge `Cat.` na aba Ataques e chips de agentes vinculados em `weapons.tsx` | `2026-12-13` / `v1.8.0-beta.5` |
| `SOL-ERR-HIST-26` | 🐛 Erro | Discord `#erros` (`#ORD-70563K` — Lote 11) | Extração de `Armaduras dos Couraças` (*Arquivos Secretos #03*, p. 115) em `parse_entities.py` (`arquivos_secretos_03.pack.json`) + suporte canônico em `protections.ts`/`proficiencies.ts` (`0` espaços, dispensa proficiência, RD Balístico/Impacto/Perfuração `5` + `Sangue 10`, vulnerável a `Morte` e escala semanal `+10..+20`) | `2026-12-13` / `v1.8.0-beta.5` |
| `SOL-MEL-HIST-28` | 💡 Melhoria | Discord `#melhorias` (`#ORD-9707F1` — Lote 11) | Assistente de Proteções (`ProtectionModal.tsx`): catálogo com *Armadura dos Couraças* liberado mediante desbloqueio de `arquivos_secretos_03`, stepper semanal `+10..+20`, validação de elementos opressivos e preservação de `0` espaços no inventário e Depósito | `2026-12-13` / `v1.8.0-beta.5` |
| `SOL-ERR-HIST-27` | 🐛 Erro | Discord `#erros` (`#ORD-1810DM` — Lote 12) | Grau de Treinamento (NEX 35%/70%) e ganho de `+1` perícia treinada ao subir `INT` em NEX 20/50/80/95%: explicação canônica da regra (`+5`), alerta orientando conferir a aba Perícias quando faltarem perícias elegíveis, optional chaining em `character.skills` e seletor de perícia extra por `INT` em `LevelUpModal.tsx` | `2026-12-13` / `v1.8.0-beta.5` |
| `SOL-MEL-HIST-29` | 💡 Melhoria | Discord `#melhorias` (`#ORD-37440F` — Lote 12) | Retrato de agente até `96KB` (`256×256` JPEG) com compressão automática no Android APK via `expo-image-manipulator` (`compressNativeAvatarUri` com redução progressiva, limpeza de temporários e fallback seguro em `agentAvatar.ts`) | `2026-12-13` / `v1.8.0-beta.5` |
| `SOL-MEL-HIST-30` | 💡 Melhoria | Discord `#melhorias` (`#ORD-3272V9` — Lote 12) | Consentimento LGPD na Central de Suporte memorizado localmente por versão da Política (`LEGAL_DOCS_UPDATED_AT`), com revogação imediata pelo interruptor em `SupportCenterView.tsx`, limpeza em `clearAllLocalData()` e alinhamento em `PRIVACY.md` / `legalDocs.ts` | `2026-12-13` / `v1.8.0-beta.5` |
| `SOL-MEL-HIST-31` | 💡 Melhoria | Discord `#melhorias` (`#ORD-5814IO` — Lote 13) | G.L.I.T.C.H. (`SOL-MEL-001`): toggle `"⚡ Curtas"` (`max_tokens: 550` em Gemini/Groq/OpenRouter/Ollama) e modo diálogo curto entre 2 personas no Roleplay Livre em 1 única requisição (`parseDualPersonaDialogue`), fallback offline via `specificTargets` e turnos estruturados em `oracle.tsx` e `AiChatMessageItem.tsx` | `2026-12-13` / `v1.8.0-beta.5` |
| `SOL-MEL-HIST-32` | 💡 Melhoria | Discord `#melhorias` (`#ORD-4796DR`) + Chat Direto (`SOL-MEL-007` — Lote 13) | Cartas de Rituais padronizadas (layout bipartido fiel ao esboço com Nome, Descrição/Parâmetros, Elemento/Símbolo e Avançados), upload de imagem de símbolo `≤ 48KB` no editor/modal (`ritualSymbolImage.ts`) com sigilos vetoriais automáticos por elemento e impressão em lote empilhando várias cartas em folhas A4 (`2×2`, `2×3`, `3×3`, modo econômico branco ou temático escuro e guias de corte em `ritualCardsPrinter.ts` + `RitualCardsBatchPrintModal.tsx`) | `2026-12-13` / `v1.8.0-beta.6` |
| `SOL-MEL-HIST-33` | 💡 Melhoria | Chat Direto (`SOL-MEL-001` / `expo prebuild`) | Migração SDK Expo 58: remoção da propriedade raiz depreciada `androidNavigationBar` em `app.json`, instalação de `expo-navigation-bar@~58.0.4` (plugin `{ "style": "light" }`) e `expo-system-ui@~58.0.7` (`userInterfaceStyle: "automatic"`), atualização de `styles.xml`/`strings.xml`, sincronização dinâmica de barra de navegação e fundo raiz Android em `ThemeContext.tsx`, mocks e testes em `appJson.adversarial.test.ts` (`0` warnings no `expo config --type prebuild`) | `2026-12-31` / `v1.9.0-beta.3` |

---

## ❌ Histórico de Solicitações Recusadas / Descartadas

| ID | Tipo | Origem / Protocolo | Título | Motivo Técnico / Crítico da Rejeição | Data |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `SOL-ERR-HIST-00` | 🐛 Ruído / Teste | Discord `#erros` (`#ORD-3923R0`, `#ORD-5686TZ`, `#ORD-8340DT`, `#ORD-6484JQ`) | Mensagens de teste de formulário e verificação de Proxy | Registros históricos de teste de fumaça / integração sem defeito real associado | `2026-11-07` |
| `SOL-TEST-HIST-01` | 🧪 Ruído / Teste | Discord `#erros` (`#ORD-656020`, `#ORD-4657H6`, `#ORD-17995W`, `#ORD-3981TI`) e `#melhorias` (`#ORD-7104SS`) | Mensagens de teste da Central de Suporte (`v1.7.0-beta.1`) | Testes manuais enviados pelo desenvolvedor (`teste` / `teste melhoria`) marcados como prontos (`done`) sem defeito ou melhoria real | `2026-11-23` |
| `SOL-MEL-REJ-01` | 💡 Melhoria | Chat Direto (`SOL-MEL-003`) | Liberar classe *Sobrevivente* e suas 3 trilhas por padrão sem upload do PDF de *Sobrevivendo ao Horror* | Recusado para preservar a política de desbloqueio de suplementos por PDF (`SOL-MEL-HIST-07`), mantendo apenas o núcleo essencial do *Livro Base* liberado por padrão | `2026-11-28` |

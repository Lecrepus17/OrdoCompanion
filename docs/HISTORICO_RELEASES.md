# 📜 Histórico de Releases Publicadas — Ordo Companion

Arquivo histórico contendo o registro imutável de cada versão lançada.

---

## 🚀 Release v1.9.0-beta.4 (2027-01-01)

### Resumo de Usuário (GitHub Release Notes)
- **Regras, Fichas e Combate mais fiéis ao livro**: correção de *Calibre Grosso*, *Escudo Mental*, *Máquina de Matar*, *Alquebrado*, *Indefeso*, `PD`/`PE`, *Transcender* (`Vítima`), seleção de origem duplicada e pré-checagem de condições e marcos pendentes ao subir de nível.
- **Sincronização, Compêndio e Login mais confiáveis**: tombstones para exclusões/edições/favoritos/listas/livros, merge `O(N)` via `Map`, correção de filtros de categoria, resync concorrente no Drive, endurecimento do broker OAuth e proteção de chaves no cofre Web.
- **Leitor de PDF e Anotações aprimorados**: fallback ESM local do PDF.js (`pdf.min.mjs`), correção de compartilhamento `file://` no Android, escala de traços e captura de pressão da caneta stylus na Web.
- **Mesa Virtual, Mestre, Horror, Dados e Áudio**: reconexão com backoff e `REQUEST_SYNC`, confirmações antes de limpar combate/iniciativa/cenas, ações completas de Perseguição e Furtividade, debounce nas notas secretas do Mestre, vibração nativa no timer de tensão e limpeza de nós de áudio.
- **IA G.L.I.T.C.H. & Voz**: timeouts reais em todas as chamadas HTTP, header `x-goog-api-key` no Gemini, filtros por categoria de persona, seletor rolável com todos os agentes, limpeza de citações no TTS e descarte de respostas obsoletas.
- **Exportação, Suporte, PWA e Segurança**: fallback `.svg` legítimo, sanitização HTML/SVG, SemVer 2.0.0 completo, cooldown anti-spam de 15s no suporte, `clipboard` resiliente em HTTP LAN, varredura ampliada de segredos e carimbo automático de versão no Service Worker.

### Detalhamento Técnico Consolidado
### 🐛 Correções de Bugs (`ERR-01`..`ERR-32`)

#### Regras Canônicas, Fichas & Criação/Evolução (`ERR-01`..`ERR-07`)
- **`ERR-01`** (`src/utils/weapons.ts`): Adicionado `addExtraDamageDice` para que *Calibre Grosso* some +1 dado do mesmo tipo (LB p. 58) em vez de subir passo de dano.
- **`ERR-02`** (`src/utils/protections.ts`, `src/utils/proficiencies.ts`): Adicionado `isEscudoMentalItem`, excluindo *Escudo Mental* das verificações de proteção/proficiência; `proficiencies.ts` trata corretamente `equipped === false` e `quantity <= 0`.
- **`ERR-03`** (`src/utils/characterEffectiveStats.ts`): Prioridade corrigida de `hasAnyProtectionInInventory` com `defenseEquipManualOffset` e cálculo prévio de `dtAttrKey` (`monstruosoPeAttrKey` ou `'PRE'`) antes de `rawSavedBaseDt`/`canonicalBaseDt`.
- **`ERR-04`** (`src/utils/dice.ts`): `rollOrdemTest` com clamp/truncagem; `rollDiceFormula` suportando `d20`, `-1d20+5` e multiplicadores `*`/`x`; `expandFormulaForCritical` localizando o primeiro dado em qualquer posição; `rollWeaponDamage` derivando divisão multiplicativa via `explicitCritFormula` (incluindo *Lancinante* em `multiply_damage`).
- **`ERR-05`** (`src/app/(tabs)/characters.tsx`, `src/utils/protections.ts`): `syncCharacterProtectionState` + `buildProtectionPatchForInventory` aplicados ao equipar, salvar e excluir itens; confirmação de falha automática de Reflexos sob *Indefeso*; `handleToggleMaskSupport` subtraindo `-10` apenas em `pd*` no modo PD; preservação de bônus de `peRound`/`dtAttrKey` no ajuste manual de NEX e atributos; formatação correta de `originSkillSwapActive`.
- **`ERR-06`** (`src/utils/damageModifiers.ts`, `src/app/(tabs)/characters.tsx`): *Máquina de Matar* (99% Aniquilador) restrita a ataques armados (`!cls.isUnarmed`) e à arma favorita (`aniquilador_favorita`) quando presente; custo adicional `peCostDelta` de *Alquebrado* aplicado em ataques com custo de PE, rituais, habilidades e itens; gasto de PE diferido para `critPromptAttack.onBeforeRoll` quando `ask_user`.
- **`ERR-07`** (`src/components/CreateAgentModal.tsx`, `src/components/LevelUpModal.tsx`): Removidos seletores duplicados de origem nas Etapas 3 e 5; reset de escolhas de origem ao trocar `selectedOriginId`; inclusão de `selectedPowerIds` em `stats`; `LevelUpModal` usando `detectVitalsModifiers`, `peAttrKey` real no PE retroativo, `targetVitals` com `chosenPowerIds` e `skillBonuses` em `doNotIncreaseNex`, e preservação de `+1` SAN (*Vítima* + *Transcender*).

#### Compêndio, Sync & Autenticação (`ERR-08`..`ERR-13`)
- **`ERR-08`** (`src/repositories/OfflineDataRepository.ts`, `src/app/entity/editor.tsx`): Filtros `searchEntities` isolando categorias válidas (`ritual`/`weapon`/`item`/`creature`); `getEntityById` respeitando `isEntityUnlocked(edited)`; `unlockAllBooks` preservando `localPdfStored` real; editor preservando `tags`, aceitando `0`, validando nome vazio e hidratando ao `ready`.
- **`ERR-09`** (`src/repositories/OfflineDataRepository.ts`, `src/services/sync/types.ts`, `src/services/sync/SmartMergeEngine.ts`): Adicionados 5 tombstones (`deletedCustomEntityIds`, `revertedEditedEntityIds`, `deletedSavedListIds`, `removedFavoriteIds`, `lockedBookIds`) e integração completa com export/import JSON e re-registro de `dynamicEntities`.
- **`ERR-10`** (`src/services/sync/CloudSyncManager.ts`, `src/services/sync/SmartMergeEngine.ts`): Flag `pendingResync`, releitura de `freshLocalData` após `downloadBackup`, upload de PDF apenas quando `hasPhysicalLocal && !remoteDriveId`, `metadataChanged` em `savedLists` e `localPdfStored` mantido por dispositivo.
- **`ERR-11`** (`src/services/sync/GoogleDriveService.ts`): `ensureBrokerAvailability()` lazy dentro de `signIn()`, `prompt` otimizado no broker, limpeza de `refreshToken`/`sessionHandle` após 401 pós-refresh e revogação via body `POST` com `encodeURIComponent`.
- **`ERR-12`** (`src/app/oauthredirect.tsx`, `src/utils/secureStorage.ts`): Fechamento de popup Web via `window.close()` sem navegar para `/`; proteção do back stack nativo quando `!canGoBack()`; serialização da inicialização da chave mestra Web (`masterKeyInitPromise`).
- **`ERR-13`** (`supabase/functions/google-oauth-broker/index.ts`, `src/context/AppContext.tsx`): Validação estrita de `Origin` (`403` se ausente), remoção de `localhost` em produção sem `GOOGLE_OAUTH_ALLOW_LOCALHOST === 'true'`, validação de `redirect_uri`, aviso quando `GOOGLE_OAUTH_SESSION_ENC_KEY` não está configurado (mantendo fallback compatível), cleanup de listeners VTT no `AppContext`, `charactersRef`/`userProfileRef` fora de updaters `setState`, limpeza de anotações ao excluir PDF dinâmico e suporte a `fileUri` no Android.

#### PDFs, Packs Curados & Anotações (`ERR-14`..`ERR-19`)
- **`ERR-14`** (`src/components/PdfUploadAccessModal.tsx`): Removido bypass de desbloqueio ao cancelar no nativo; upload Web passando `blob: file` sem `arrayBuffer()`; removido fallback falso no badge "Salvo no Drive"; limpeza de `<input>` ao desmontar.
- **`ERR-15`** (`metro.config.js`, `src/components/PdfViewerModal.tsx`): Suporte a `.mjs` em `/pdfjs/` sem copiar PDFs enviados para `public/pdfs/`; fallback em cadeia (`/pdfjs/pdf.min.js` → ESM `/pdfjs/pdf.min.mjs` → CDN).
- **`ERR-16`** (`src/components/PdfViewerModal.tsx`): `handleOpenExternalPdf` passando `file://` direto para `Sharing.shareAsync` (convertendo para `content://` apenas no fallback `Linking.openURL`), `baseScale` via `basePageWidth` e `scrollEnabled={!isAnnotationModeActive}`.
- **`ERR-17`** (`src/components/PageAnnotationOverlay.tsx`, `src/utils/annotationGeometry.ts`): Escala proporcional de espessura de traço (`widthScale`) e `aspectRatio` em `isPointNearStroke`.
- **`ERR-18`** (`src/utils/pdfUrl.ts`, `src/services/pdf/PdfCacheService.ts`, `src/services/pdf/CuratedBookPackService.ts`): Remoção de retorno morto em `customGdriveBooksFolderUrl === ''`; matching estrito na exclusão de PDFs em cache; distinção de `403 ORIGIN_NOT_ALLOWED` como `offline_or_unavailable`.
- **`ERR-19`** (`src/services/pdf/PdfAccessService.ts`): Inicialização lazy usando `store.getAllKeys()` em vez de `store.getAll()` e método `savePdfBlobOffline()`.

#### Mesa Virtual, Dados, Mestre, Horror & Áudio (`ERR-20`..`ERR-24`)
- **`ERR-20`** (`src/services/virtualTable/SupabaseTableConnector.ts`, `src/services/virtualTable/VirtualTableManager.ts`): `connect()` retornando `false` em `'CLOSED'`, cleanup completo (`removeChannel` + `realtime?.disconnect?.()`), validação `isAuthorizedMasterEvent` em `KICK_PARTICIPANT`, ownership/sanitização em `SYNC_AVATAR`, bloqueio de `ROLL` para `kickedUserIds` e desconexão prévia antes do fallback local.
- **`ERR-21`** (`src/services/virtualTable/tableSessionExportService.ts`, `src/utils/encounterBalancer.ts`, `src/utils/sessionJournal.ts`): Fallback Web (`Blob`/`Print.printAsync`) executado antes de `fs.writeAsStringAsync` quando `!isAvailable`; `detectSurvivor` mais preciso; data local em `getTodayIsoDate()` e suporte a tombstones `deletedIds?` + `Map` em `mergeSessionLogs`.
- **`ERR-22`** (`src/utils/horrorScenes.ts`, `src/components/HorrorSceneTrackerModal.tsx`, `src/components/InvestigationBoardModal.tsx`): Bloqueio de ações em participantes encerrados (exceto ajuste manual), precedência de `failures >= maxFailures` sobre `won`, resync de `selectedMode`/`titleInput`, limpeza de `connectModeFromId` ao deletar nó e `pointerEvents="none"` em arestas/labels.
- **`ERR-23`** (`src/utils/tensionAudio.ts`, `src/components/TensionAndSoundModal.tsx`): Desconexão de nós Web Audio (`osc`/`gain`/`filter`), `heartbeat` via `masterGain`, fallback `window.focus` em `importLocalAudioFile`, efeitos de expiração movidos para `useEffect` e re-espelhamento de `endsAtIso` ao somar `+30s`.
- **`ERR-24`** (`src/app/(tabs)/dice.tsx`, `src/components/virtualTable/TableExportModal.tsx`, `src/app/(tabs)/master.tsx`, `src/app/(tabs)/table.tsx`): `showAlert`/`BackHandler`/`useWebEscapeClose`/`useSafeAreaInsets` consistentes; correção de `|| 1` para `typeof === 'number'`; iniciativa usando perícia real/AGI; `key` estável no `TextInput` de iniciativa; título real da campanha no `TableExportModal`.

#### IA G.L.I.T.C.H. & Voz (`ERR-25`..`ERR-28`)
- **`ERR-25`** (`src/services/ai/AiClient.ts`): `fetchWithTimeout` (12s, `AbortController`) em todos os `fetch`; Gemini usando header `x-goog-api-key` sem `?key=`, remoção de `'gemini-3.8-flash'`, abort em 400/401/403/abort/safety, concatenação de parts não-`thought`, sanitização de erros/chaves e teste real HTTP para `openrouter`.
- **`ERR-26`** (`src/services/ai/AiKnowledgeRetrieval.ts`, `src/services/ai/AiOfflineEngine.ts`): Uso de `getEntityClasses(e)`, scoring ponderado com `\b` para termos curtos, teto de 600 chars por descrição, correção `'oi '` → `'oi'` e exibição de citações mesmo com entidades encontradas.
- **`ERR-27`** (`src/services/ai/GlitchVoiceService.ts`): Limpeza de tags `[Entidade: ...]` e `[..., Pág. N]` no TTS, guarda `speakingSessionId`, STT Web iterando de `i = 0` e ignorando `'aborted'`.
- **`ERR-28`** (`src/app/(tabs)/oracle.tsx`, `src/components/AiConfigModal.tsx`, `src/components/AiChatMessageItem.tsx`): `pendingConvIds`/`threadVersionRef` contra respostas obsoletas, `confirmAction` ao limpar histórico, migração de `AI_API_KEY` para `'vault'`, correção de `isMissingKey`/badges para `ollama`/`openrouter`, `pitch`/`rate` no `speak`, preservação de `endpoint`, `maxWidth: 560` no modal e `filteredSuggestedActions.length`.

#### Exportação, Suporte, PWA, Scripts & Segurança Supabase (`ERR-29`..`ERR-32`)
- **`ERR-29`** (`src/services/cardImage/cardExportService.ts`, `src/utils/sheetPrinter.ts`, `src/utils/ritualCardsPrinter.ts`, `src/utils/agentSharing.ts`): Escaping HTML/SVG (`escapeHtmlBasic`), fallback legítimo `.svg` (`image/svg+xml`), escape regex em `className`, `noopener,noreferrer` em `window.open` e coerção numérica em `sanitizeImportedSheet`.
- **`ERR-30`** (`src/services/updates/UpdateCheckerService.ts`, `public/sw.js`, `src/utils/webKeyboardShortcuts.ts`, `src/utils/desktopPwa.ts`): SemVer 2.0.0 completo, `event.waitUntil(fetchPromise)` e `Response.error()` no Service Worker, `useRef` estável no `useWebEscapeClose` e fallback `window.focus` em `pickJsonFileOnWeb`.
- **`ERR-31`** (`scripts/create_release.js`, `scripts/build_and_upload_apk.js`, `scripts/discord_requests.js`): Push seguro sem `--force` em `main`, `Start-Process` no Windows `--open`, cleanup/limite de redirects (5) em `downloadFile`, `verifyApkSignatureNotDebug` fail-closed, validação UUID + timeout 45min no cloud build, `afterMessageId` e leitura direta de starter post em threads de fórum do Discord.
- **`ERR-32`** (`supabase/functions/support-webhook/index.ts`, `supabase/functions/curated-book-pack/index.ts`, `supabase/migrations/20270101_security_hardening_rate_limits.sql`): Extração segura de IP (`cf-connecting-ip` → `x-real-ip` → IP mais à direita de `x-forwarded-for`), RPCs atômicas de rate limit (`service_role` only, `rpcRes.status === 200` com fallback REST) e remoção de policy `INSERT` anônima em `public.support_tickets`.

### ✨ Melhorias (`MEL-01`..`MEL-22`)

#### Fichas, Combate & Busca (`MEL-01`..`MEL-09`)
- **`MEL-01`** (`src/types/compendium.ts`, `src/utils/characterEffectiveStats.ts`): Campo tipado `defenseEquipManualOffset?: number` em `CharacterSheet` sem casts inseguros.
- **`MEL-02`/`MEL-03`** (`src/app/(tabs)/characters.tsx`, `src/components/AttackPreparationModal.tsx`): Confirmação permissiva de limite/saldo PE/PD em rituais, passagem de `getEntityById` ao `AttackPreparationModal` e banner `AVISOS DE CONDIÇÕES ATIVAS` (*Alquebrado*, *Agarrado*).
- **`MEL-04`** (`src/app/(tabs)/characters.tsx`): Chips de bônus de Interlúdio (`Exercitar-se` / `Ler`) com uso rápido e decremento (confirmado e mantido).
- **`MEL-05`** (`src/components/LevelUpModal.tsx`): Checklist permissivo de marcos pendentes (`needsTrackChoice`, `needsAttributeIncrease`, `needsAffinityChoice`, `needsClassPower`) antes de confirmar evolução.
- **`MEL-06`/`MEL-07`** (`src/services/sync/SmartMergeEngine.ts`, `src/utils/quickSearch.ts`): Lookups `O(N)` via `Map` para `characters`, `campaigns`, `customWeapons` e `customItems`; busca multi-token ranqueada por relevância em `quickSearch.ts`.
- **`MEL-08`/`MEL-09`** (`src/app/(tabs)/favorites.tsx`, `src/context/AppContext.tsx`): `entityByIdMap`, renderização de fallback via `parseFallbackEntityRef` para itens de pacotes pendentes em Listas Salvas, botão `"Cartas A4"` condicional na aba Editados e lookup `O(1)` de classe em `AppContext.tsx`.

#### Build Web/PWA & Anotações (`MEL-10`..`MEL-13`)
- **`MEL-10`/`MEL-11`** (`scripts/build_web_pc.js`): Cópia de `pdf.min.mjs`/`pdf.worker.min.mjs` para `dist/pdfjs/`, carimbo de versão + timestamp em `CACHE_NAME` do `dist/sw.js`, expansão de `FORBIDDEN_DIST_PATTERNS` (`sb_secret_`, `service_role`, `GOCSPX-`, `sk-or-v1-`, `ghp_`, `github_pat_`), varredura de `sw.js`, `manifest.json`, `.map` e `oauthredirect*.html`, remoção de `readEnvKeysFromDotEnv` e envio de `env: exportEnv` no `--deploy`.
- **`MEL-12`/`MEL-13`** (`src/components/PageAnnotationOverlay.tsx`, `src/services/annotations/pageAnnotationsService.ts`): Captura de pressão (`pressure`) via Pointer Events na Web (`touchAction: 'none'`), `pageAspect` declarado antes de `panResponder` e pub/sub `subscribe(listener)` em `PageAnnotationsService`.

#### Mesa Virtual, Mestre, Horror, Som & IA (`MEL-14`..`MEL-19`)
- **`MEL-14`** (`src/services/virtualTable/SupabaseTableConnector.ts`): Broadcast `REQUEST_SYNC` (Mestre responde com `SYNC_FULL`) e reconexão automática com backoff exponencial (até 5 tentativas) em `CHANNEL_ERROR`/`TIMED_OUT`.
- **`MEL-15`/`MEL-16`** (`src/app/(tabs)/master.tsx`, `src/app/(tabs)/table.tsx`): Debounce de 400ms + flush `onBlur` em `masterNotes`; `confirmAction` em `handleClearInitiative` e `clearTableCombat`.
- **`MEL-17`** (`src/components/HorrorSceneTrackerModal.tsx`): `confirmAction` ao encerrar cena e botões para ações completas do motor (`Atalho Falha`, `Despistar Falha`, `Sacrifício`, `Distrair Falha`, `Chamar Atenção`).
- **`MEL-18`** (`src/components/TensionAndSoundModal.tsx`): Vibração nativa (`Vibration.vibrate([0, 250, 120, 250])`) no aviso de 30s e ao zerar o timer.
- **`MEL-19`** (`src/components/AiConfigModal.tsx`, `src/app/(tabs)/oracle.tsx`): Remoção do chip/placeholder `'gemini-3.8-flash'`, `maxLength={500}` com contador em `customInstructions`, abas de categoria filtrando `RELIC_OPTIONS` e `HorizontalScrollView` exibindo todos os agentes no Oráculo.

#### Utilitários, Suporte & Packs (`MEL-20`..`MEL-22`)
- **`MEL-20`** (`src/utils/clipboard.ts`): Fallback Web `<textarea>` + `document.execCommand('copy')` (HTTP LAN) e tentativa segura de `require('expo-clipboard')` dinâmico no nativo.
- **`MEL-21`** (`src/services/support/SupportService.ts`): Cooldown padrão anti-spam alterado de `0` para `15000ms` (15s).
- **`MEL-22`** (`scripts/upload_curated_packs.js`): Fallback de `EXPO_PUBLIC_SUPABASE_URL` via `eas.json` e erro explícito se `--sync-proofs` for usado sem `proofs_registry.json`.

### 🧪 Testes Automatizados & Validação
- `node --check` aprovado (`EXIT 0`) em `create_release.js`, `build_web_pc.js`, `build_and_upload_apk.js`, `upload_curated_packs.js` e `discord_requests.js`.
- `npm run test:all` aprovado (`EXIT 0`):
  - `tsc --noEmit`: 0 erros.
  - Suíte unitária/integração: **1.245/1.245 testes passaram** (`255` suítes, `0` falhas).
  - `npm run test:db`: `68` entidades livres no bundle, `11` livros / `1.389` páginas / `1.766` entidades únicas nos packs.
- Testes atualizados para refletir o comportamento corrigido e o novo cooldown de 15s: `tests/weapons.test.ts`, `tests/frontendWeapons.test.tsx`, `tests/damageModifiers.test.ts`, `tests/sheetPrinter.test.ts`, `tests/googleAuthPersistence.test.ts`, `tests/nativePdfReader.test.tsx`, `tests/updateChecker.test.ts`, `tests/cardImage.test.ts`, `tests/m1ChallengerStress.test.tsx`, `tests/supportAndUpdates.test.ts` e `tests/e2e_issues_suite.test.ts`.

### ⚠️ Pendência Externa de Infraestrutura (Supabase)
- O projeto `ordo-companion` (`avkzalgedowqyjejmtql`) estava com status `INACTIVE` (pausado) durante a execução. Após restaurá-lo no painel do Supabase, executar:
  1. `npx supabase db push --dry-run --remote=avkzalgedowqyjejmtql` e `npx supabase db push --remote=avkzalgedowqyjejmtql --yes`
  2. `npx supabase functions deploy curated-book-pack --no-verify-jwt --remote=avkzalgedowqyjejmtql --yes`
  3. `npx supabase functions deploy support-webhook --no-verify-jwt --remote=avkzalgedowqyjejmtql --yes`
  4. `npx supabase functions deploy google-oauth-broker --no-verify-jwt --remote=avkzalgedowqyjejmtql --yes`
  5. `npx supabase issues --remote=avkzalgedowqyjejmtql` (e opcionalmente configurar o secret `GOOGLE_OAUTH_SESSION_ENC_KEY`).

---

## 🚀 Release v1.9.0-beta.3 (2027-01-01)

### Resumo de Usuário (GitHub Release Notes)
* **Contingência de Build Local Assinado do APK**:
  * Detecção automática de cota mensal atingida no EAS Cloud com instruções guiadas (`npx eas credentials -p android` + `credencial.json`), compilação `assembleRelease` assinada localmente (`npm run build:apk:local`), bloqueio de certificado `CN=Android Debug` e limpeza automática de arquivos temporários ao concluir.
* **Migração SDK Expo 58 (`expo-navigation-bar` + `expo-system-ui`)**:
  * Removidos os avisos do `expo prebuild` com migração da barra de navegação e sincronização dinâmica de barra/fundo no Android ao alternar entre temas claros e escuros.
* **Vídeos Promocionais, Prints e Documentação `v1.9.0`**:
  * Recapturadas as 19 telas (`video/public/screenshots/` e `docs/screenshots/`), atualizados roteiro, thumbnail, legendas e `README.md` para destacar os **10 temas × 14 estilos visuais (280 combinações)** e corrigir a contagem de páginas para **1.389 páginas**, com vídeos re-renderizados em `video/out/`.
* **Estruturação de Commits & Governança**:
  * Fila de commits higienizada com arquivamento imediato de entregas já commitadas e novas diretrizes em `commit-generator`, `update-recorder`, `GEMINI.md` e `docs/GUIA_ATUALIZACOES.md`.

### Detalhamento Técnico Consolidado
### ✨ Novas Funcionalidades (Features)
- **Build APK & Fallback EAS** (`scripts/build_and_upload_apk.js`, `android/app/build.gradle`, `package.json`): adicionados scripts `build:apk:local` e `build:apk:clean`, assinatura dinâmica via variáveis `ORDO_UPLOAD_*`, detecção de cota EAS (código `2`), parsing multi-formato de `credencial.json`/`credentials.json`, isolamento de variáveis privadas (`EXPO_NO_DOTENV=1` + `eas.json` production env), validação `keytool` contra `CN=Android Debug` e limpeza segura automática preservando `android/app/debug.keystore`.
- **Segurança de Repositório** (`.gitignore`, `.easignore`): adicionados `credencial.json`, `credentials.json`, `*.keystore` (com exceção `!android/app/debug.keystore`) e `android/keystores/`.

### 📝 Documentação & Governança (Docs/Chore)
- **Marketing & Vídeos `v1.9.0`** (`video/src/copy.ts`, `video/src/Promo.tsx`, `video/LEGENDAS_POSTS.md`, `video/public/screenshots/*.png`, `docs/screenshots/*.png`, `docs/screenshots/README.md`, `docs/PLANO_VIDEO_PROMOCIONAL.md`, `README.md`): recapturados todos os 19 prints no build Web/PC atualizado (`cris_glass` + 11 packs curados), atualizados textos/thumbnail/legendas/`README.md` para 10 temas × 14 estilos visuais (280 combinações) e 1.389 páginas, e re-renderizados os formatos `16:9`, `9:16`, Discord (`2,92 MB`) e `thumbnail.png`.
- **Migração SDK Expo (`SOL-MEL-001` / `SOL-MEL-HIST-33`)** (`package.json`, `package-lock.json`, `app.json`, `android/app/src/main/res/values/styles.xml`, `android/app/src/main/res/values/strings.xml`, `src/theme/ThemeContext.tsx`, `GEMINI.md`, `docs/SOLICITACOES.md`): removida chave depreciada `androidNavigationBar`, instalados `expo-navigation-bar@~58.0.4` (`style: "light"`) e `expo-system-ui@~58.0.7` (`userInterfaceStyle: "automatic"`), adicionada sincronização dinâmica de barra/fundo raiz no Android em `ThemeContext.tsx` e removido lembrete imediato de `GEMINI.md`.
- **Pendência com Lembrete Obrigatório** (`GEMINI.md`, `docs/SOLICITACOES.md`): registrada pendência técnica `SOL-MEL-001` sobre aviso não bloqueante do `expo prebuild` (`androidNavigationBar` → `expo-navigation-bar` e `userInterfaceStyle` → `expo-system-ui`) com alerta de lembrete obrigatório na próxima mensagem.
- **Governança de Commits & Releases** (`docs/COMMITS_PENDENTES.md`, `.agents/skills/commit-generator/SKILL.md`, `.agents/skills/update-recorder/SKILL.md`, `scripts/create_release.js`, `docs/GUIA_ATUALIZACOES.md`): fila de commits higienizada (9 itens antigos arquivados em formato compacto), regras de higiene e protocolo de 2 fases do fallback de cota EAS documentados.

### 🧪 Testes Automatizados
- Adicionados mocks de `expo-navigation-bar` e `expo-system-ui` em `tests/setup.ts` e asserções estritas da migração em `tests/appJson.adversarial.test.ts`; validado com `npx expo config --type prebuild` (`0` warnings), `npm run typecheck` e `41/41` testes (`appJson.adversarial`, `buildAndUploadApk`, `desktopPwaSupport`, `themes` e `frontendThemes`).
- Criado `tests/buildAndUploadApk.test.ts` cobrindo detecção de cota EAS, parsing de flags CLI e credenciais, bloqueio de `debug.keystore`, ambiente Gradle limpo, validação `keytool`, limpeza segura e integridade de `.gitignore`, `.easignore`, `package.json` e `android/app/build.gradle`.
- Validado com `node --check`, `npm run typecheck` e `npx tsx --test tests/buildAndUploadApk.test.ts tests/appJson.adversarial.test.ts tests/desktopPwaSupport.test.ts` (`29/29` aprovados).

---

## 🚀 Release v1.9.0-beta.2 (2026-12-23)

### Resumo de Usuário (GitHub Release Notes)
* **Prévia Visual em Miniatura nos Estilos de Interface**:
  * Cada um dos 14 cartões em **Aparência & Temas ➔ Estilo da Interface** agora exibe uma miniatura em tempo real da janela (cabeçalho, cards duplos, barra inferior flutuante ou reta e texturas como scanlines, grade milimetrada, cantoneiras HUD e moldura dupla) reagindo dinamicamente ao tema e ao modo Escuro/Claro selecionados, além do contador de combinações (`280 combinações`) e selo sólido **Ativo**.
* **Gradiente Atmosférico Real no Android APK**:
  * Substituídos os círculos sobrepostos no fundo nativo Android pelo shader real `backgroundImage` (`radial-gradient` + `linear-gradient` nativos do React Native 0.88) com stops de transição suave da mesma matiz para `alpha 0`, eliminando bordas circulares brutas e faixas escuras.

### Detalhamento Técnico Consolidado
### ✨ Novas Funcionalidades (Features)
- `src/components/ThemeSelectorModal.tsx`: adicionado subcomponente puro-RN `<StyleMiniPreview />` (sem DOM/SVG, compatível com Hermes Android e Web/PC), cálculo memoizado de paletas por estilo (`stylePreviewMap`), contador de combinações no cabeçalho da seção e pílula sólida `Ativo` (`visual-style-active-badge-*`).

### 🐛 Correções de Bugs (Fixes)
- `src/components/AtmosphericBackground.tsx`: removidas as 5 `Views` circulares concêntricas (`orbOuter`, `orbMid`, `orbCore`, `orbBottomOuter`, `orbBottomCore`) no branch nativo; aplicado `backgroundImage: g.webCssBackground` com renderização de shader real no Android/iOS (RN 0.88+).
- `src/theme/visualStyles.ts`: adicionado helper `hexToRgbaCss` (sem espaços internos em `rgba(r,g,b,a)`) e refinados os stops radiais para 3 pontos com fade para `rgba(r,g,b,0)` da mesma cor em vez de `transparent`.

### 🧪 Testes Automatizados
- `tests/visualStyles.test.tsx`: validada presença de `visual-style-preview-*` para todos os 14 estilos, movimentação de `visual-style-active-badge-*`, ausência de `View`s filhas no `AtmosphericBackground` Android e stops `rgba(r,g,b,0)` sem `transparent`.

---

## 🚀 Release v1.9.0-beta.1 (2026-12-23)

### Resumo de Usuário (GitHub Release Notes)
- **Segurança & Direitos Autorais Blindados**: Remoção de chaves de API padrão de `eas.json` e do link público hardcoded do Google Drive em `src/utils/pdfUrl.ts`, além de isolamento estrito de `.env` (`EXPO_NO_DOTENV=1` + allowlist + scanner pós-export) no build e deploy Web/PC.
- **Prévia Rica nas Redes Sociais (Open Graph & Twitter Cards)**: Adicionada capa `public/og-image.png` (`1200×630`) e meta tags de descrição, `og:*` e `twitter:card` em `public/index.html` e `src/app/+html.tsx` para previews perfeitos no LinkedIn, Discord, WhatsApp e X.
- **Agente de Demonstração em 1 Clique**: Novo botão **"Explorar Agente de Demonstração"** no estado vazio de Agentes que carrega a ficha pronta *Agente Verônica Dias (Demo)* (Combatente NEX 15%, Operador) para testar rolagens, combate, inventário, temas e exportação PDF/PNG sem precisar importar PDFs.
- **Integração Contínua (CI) & Documentação Atualizada**: Novo workflow `.github/workflows/ci.yml` (`typecheck`, `test` e `test:db`) com badge no `README.md`, remoção do relatório interno `TEST_READY.md`, números atualizados (`1.226` testes em `105` arquivos, `1.766` entidades, `6` temas / `12` paletas) e vídeo promocional/legendas atualizados.
- **14 Estilos Visuais Intercambiáveis + 10 Temas Base (280 combinações) + Grade Padronizada em 2 Colunas**: O modal *Aparência & Temas* agora exibe **Estilo da Interface** (14 estilos: **Dossiê & Livro Base**, **Tático C.R.I.S.**, **Arquivos Secretos**, **Grimório Ocultista**, **Foco & Mestre**, **Neo-Brutalismo**, **Terminal CRT**, **Industrial Suíço**, **HUD Tático**, **Caderno de Campo**, **Art Déco**, **E-Ink Leitura**, **Soft Craft** e **Clássico**) e **Cor do Tema** (10 temas Escuro/Claro, incluindo **Sobrevivendo ao Horror**, **Terminal C.R.I.S.**, **Tenebris** e **Santo Berço**) ambos no mesmo padrão compacto de **2 colunas** com header e `Escuro / Claro` fixos no topo, 6 fontes OFL offline embutidas (`Cinzel`, `Crimson Pro`, `Girassol`, `Oswald`, `Space Grotesk`, `Special Elite`), gradientes atmosféricos e padrões (`grain`, `scanlines`, `grid` na Web).
- **Correções de Empilhamento e Contraste**: Restaurada opacidade por cena (`sceneStyle` e containers raiz com `<AtmosphericBackground />` em cada tela de aba), adicionado token automático `onPrimary` (alto contraste em botões primários do tema `Morte` escuro) e adaptadas cores fixas de modo escuro para o modo Claro/Papel.

### Detalhamento Técnico Consolidado
### ✨ Novas Funcionalidades (Features)
- `assets/fonts/`, `src/theme/typography.ts`, `src/theme/themes.ts`, `src/theme/visualStyles.ts`, `src/theme/ThemeContext.tsx`, `src/theme/index.ts`, `src/components/AtmosphericBackground.tsx`, `src/components/OrdoEditorialPrimitives.tsx`, `src/components/ThemeSelectorModal.tsx`, `src/components/CustomBottomTabBar.tsx`, `src/components/EntityCard.tsx`, `src/components/SupportCenterView.tsx`, `src/app/_layout.tsx`, `src/app/(tabs)/_layout.tsx` e 12 telas de rota: sistema de **14 Estilos Visuais + 10 Temas Base (20 paletas / 280 combinações)** com persistência em `@guia_ordem_visual_style_id`, fundo gradiente atmosférico universal (CSS `radial-gradient` + `linear-gradient` e padrões `grain`/`scanlines`/`grid` na Web, e orbes concêntricos leves no Android Hermes), grade padronizada em 2 colunas no `ThemeSelectorModal`, **Pentagrama de Atributos** com toggle `Pentagrama / Grade` e moldura em colchetes `[ ]` nos vitais em `characters.tsx`, 6 fontes OFL offline, token `onPrimary` e contraste WCAG 2.1 AA (`>= 4.5:1`) validado nas **140 variantes claras**.
- `src/utils/demoAgent.ts` + `src/app/(tabs)/characters.tsx`: `createDemoCharacterSheet` (100% fictício, cálculos canônicos via `calculateMaxStats` e `RANK_ITEM_LIMITS`, sem depender de packs pagos) e card/botão `load-demo-agent-btn` no estado vazio de Agentes.
- `public/og-image.png`, `public/index.html`, `src/app/+html.tsx` e `scripts/build_web_pc.js`: banner `1200×630` RGB `#0A0A0C`, meta tags SEO/Open Graph/Twitter Cards e validação obrigatória de `og-image.png` em `verifyWebDistArtifacts`.
- `.github/workflows/ci.yml`: workflow automático em `push`/`pull_request` para `main` executando `npm run typecheck`, `npm run test` e `npm run test:db`.

### 🔒 Segurança, Governança & Direitos Autorais
- `eas.json`: removidas `EXPO_PUBLIC_DEFAULT_GEMINI_API_KEY`, `EXPO_PUBLIC_DEFAULT_GROQ_API_KEY` e `EXPO_PUBLIC_GDRIVE_BOOKS_FOLDER_URL` dos 3 perfis (`development`, `preview`, `production`).
- `src/utils/pdfUrl.ts`: removidos os dois fallbacks hardcoded da pasta pública do Google Drive (`1OL9QXvphFLto...`), retornando `''` quando não configurada.
- `scripts/build_web_pc.js`: adicionados `SAFE_PUBLIC_WEB_ENV_KEYS`, `EXPO_NO_DOTENV=1` em `buildExportEnv()` e scanner pós-export `scanWebDistForLeakedSecrets()` bloqueando vazamentos de chaves/webhooks/Drive em `dist/`.
- `TEST_READY.md` removido da raiz; `README.md`, `video/src/copy.ts` e `video/LEGENDAS_POSTS.md` alinhados aos números reais e re-renderização dos vídeos promocionais em `video/out/`.

### 🐛 Correções de Bugs (Fixes)
- `src/app/(tabs)/_layout.tsx`: corrigido `headerTitle` da aba Livros de `'Acervo de Livros (10 PDFs)'` para `'Acervo de Livros (11 PDFs)'` (alinhado com `src/types/compendium.ts`).

### 🎨 Mídia, Galeria & Vídeo Promocional
- `docs/screenshots/01..10.png` + `docs/screenshots/README.md`: todos os 10 prints da galeria do `README.md` recapturados da build real com os 11 packs hidratados (`1.766` entidades, `1.389` páginas), novos símbolos oficiais, toggle Escuro/Claro, Combate VTT, Armaria modificada e `Acervo de Livros (11 PDFs)`.
- `video/public/screenshots/*.png`, `video/scripts/capture_web_screenshots.mjs` (suporte `--only=books` e hidratação IndexedDB dos 11 packs), `video/src/Promo.tsx` (`12 Paletas`) e `video/src/components/EndCard.tsx` (`1.766 ITENS`), com re-renderização completa de `video/out/`.

### 🧪 Testes Automatizados
- `tests/visualStyles.test.tsx` (novo) + `tests/themes.test.ts` + `tests/setup.ts`: suporte a `.ttf`/`.otf` e mock de `expo-font`; valida **280 combinações (`14 estilos × 10 temas × 2 modos`)**, contraste WCAG AA nas **140 variantes claras**, token `onPrimary`, gradiente nos 14 estilos, grade de 2 colunas no `ThemeSelectorModal`, `AtmosphericBackground`, `EntityCard` e `AttributePentagramView`. Validado com **`npm run test:all`** (**`1.232/1.232`** testes em `255` suítes + `tsc --noEmit` + `test:db`: 68 entidades livres / 11 packs / 1.389 páginas / 1.766 entidades) e `npm run build:pc` (6 fontes empacotadas, 0 vazamentos).
- `tests/demoAgent.test.tsx` (novo): valida cálculos canônicos da ficha demo e abertura em 1 clique em `characters.tsx`.
- `tests/pdfUrl.test.ts` e `tests/compendiumPdfIntegration.test.tsx`: garantem ausência de chaves/Drive em `eas.json` e fallback seguro vazio em `pdfUrl.ts`.
- `tests/pdfViewerModes.test.tsx`: substituído ID mock com prefixo real por `mock_drive_file_id_test`.
- `tests/desktopPwaSupport.test.ts`: valida `public/og-image.png` (`1200×630`), meta tags Open Graph/Twitter, allowlist `EXPO_NO_DOTENV=1` e `scanWebDistForLeakedSecrets`.

---

## 🚀 Release v1.8.0-beta.10 (2026-12-21)

### Resumo de Usuário (GitHub Release Notes)
* **Compêndio — Linhas de Filtro Separadas**:
  * Elementos Paranormais agora ficam em uma linha própria e dedicada, separados dos chips contextuais de **Círculos de Ritual** (+ impressão A4) e **Tipos de Poder**.
* **Compêndio — Filtros Avançados & Filtro por Agente**:
  * Novo filtro **por Agente** no botão de Filtros Avançados (à direita da busca), permitindo visualizar **tudo vinculado ao agente** (classe, trilha, origem, perícias treinadas, poderes, rituais, armas, itens e condições ativas, ignorando exclusões globais) ou alternar para **Compatível (Classe/NEX)**.
  * Novos filtros avançados: **Ordenar Resultados** (Relevância, Nome A→Z/Z→A, Círculo, VD), **Elemento Paranormal**, **Execução (Rituais)**, **Com Rolagem de Dados** e **Com Página no Livro**, além de badge numérico de filtros ativos e banner rápido do agente selecionado.
* **Sinalização Visual de Scroll Lateral em Todo o App**:
  * Novo indicador intuitivo (`‹ ━━━ ›`) abaixo de todas as barras roláveis horizontalmente (filtros do Compêndio, ações da ficha do agente como Interlúdio/Recalcular, abas de Perícias/Habilidades/Inventário, Armaria, Mestre, Mesa Virtual, Oráculo, Livros e modais), exibindo automaticamente quando há conteúdo lateral, a proporção visível e a posição atual — com setas clicáveis no PC/mobile.

### Detalhamento Técnico Consolidado
### ✨ Novas Funcionalidades (Features)
- `src/utils/horizontalScrollMetrics.ts` & `src/components/HorizontalScrollView.tsx`: Cálculo puro de métricas de scroll horizontal (`computeHorizontalScrollMetrics`) e componente reutilizável `forwardRef` com trilho proporcional, setas clicáveis, tema claro/escuro e sincronização Web/Desktop protegida contra vazamento no Hermes Android.
- `src/utils/compendiumAgentFilter.ts`: Helper `collectAgentCompendiumEntityIds`, `getAgentMaxRitualCircle` e `isEntityCompatibleWithAgent` cobrindo identidade, `entityIds`, `abilities`, `attacks`, `inventory`, `protection`, `activeConditions` e `skills` treinadas.
- `src/types/compendium.ts`, `src/repositories/IDataRepository.ts`, `src/repositories/OfflineDataRepository.ts` e `src/context/AppContext.tsx`: Suporte a `agentId`, `agentFilterMode`, `sortBy`, `executionFilter`, `onlyWithDice`, `onlyWithPageRef` e `CompendiumSearchOptions` (mantendo retrocompatibilidade total).
- `src/app/(tabs)/index.tsx`: Separação da 3ª linha de chips em linhas independentes (`compendium-element-chips`, `compendium-power-type-chips`, `compendium-ritual-circle-chips`), badge numérico em `btn-compendium-advanced-filters`, banner `compendium-active-agent-banner` e modal responsivo (`maxWidth: 640`).
- Migração de **todos** os 52 `ScrollView horizontal` restantes em 22 arquivos (incluindo `characters.tsx`, `weapons.tsx`, `master.tsx`, `oracle.tsx`, `table.tsx`, `books.tsx`, `editor.tsx` e modais) para `HorizontalScrollView`, removendo travas de altura rígida que cortariam o indicador.

### 🐛 Correções de Bugs (Fixes)
- *(Nenhuma correção registrada neste ciclo ainda)*

### 🧪 Testes Automatizados
- `tests/horizontalScrollMetrics.test.ts` (5 testes) e `tests/compendiumAdvancedFilters.test.tsx` (5 testes): validação das métricas, separação de linhas no Compêndio, coleta completa de entidades do agente, fluxo do modal, novos filtros/ordenação e isolamento Hermes Android.
- Validação executada: `npm run typecheck` (exit 0), suíte direcionada (50/50) e `npm run test:front` (344/344 em 67 suítes).

---

## 🚀 Release v1.8.0-beta.9 (2026-12-21)

### Resumo de Usuário (GitHub Release Notes)
- **Evolução Assistida sem poderes repetidos**: Ao subir de NEX no modo assistido, poderes de classe, gerais e paranormais que seu agente já possui ficam ocultos automaticamente (mantendo visíveis os que permitem escolha repetida, como *Transcender*, *Treinamento em Perícia*, *Aprender Ritual*, *Foco em Perícia* e *\<Habilidade\> Aprimorada*).
- **Recálculo Interativo de Status**: O botão **Recalcular Status** (também acessível direto no card **Status Vital**) agora abre um popup detalhando como cada valor foi calculado — incluindo poderes paranormais adicionados manualmente, ajustes de transcendência na Sanidade, origens, trilhas, máscara e itens — permitindo selecionar todos ou apenas os atributos desejados e escolher se restaura os valores atuais.

### Detalhamento Técnico Consolidado
### ✨ Novas Funcionalidades (Features)
- `src/utils/progression.ts`: adiciona `isRepeatablePower` e `characterAlreadyHasPower` (checa `entityIds`, `abilities` manuais e sufixos entre parênteses, mantendo poderes canonicamente repetíveis selecionáveis).
- `src/components/LevelUpModal.tsx`: oculta poderes já possuídos em todas as listas de seleção (`classPowers`, `paranormalPowers`, `compatiblePowers`, `Expansão de Conhecimento` e `Ele Me Ensina`), atualizando contagens das abas e exibindo aviso com a quantidade oculta.
- `src/utils/recalculateStats.ts`: cria motor puro de diagnóstico e recálculo (`detectParanormalTranscendences`, `buildRecalculatePreview`, `applyRecalculateSelection`) com detalhamento linha a linha, suporte a *Cultista Arrependido* (1 paranormal inicial gratuito), exclusão de poderes vinculados a *Dedo Decepado*, preservação de bônus dinâmicos de itens/máscara, modo PD, Sobrevivente e aplicação seletiva.
- `src/components/RecalculateStatsModal.tsx`: cria popup responsivo (mobile/desktop) com base de cálculo, botões rápidos (*Selecionar Todos* / *Apenas Divergentes* / *Desmarcar*), cards selecionáveis com justificativa, stepper manual de transcendências no card de SAN e toggle para restaurar ou não valores atuais.
- `src/app/(tabs)/characters.tsx`: integra `RecalculateStatsModal` ao botão **Recalcular Status** da barra superior e adiciona atalho compacto **Recalcular** no cabeçalho de **Status Vital**.

### 🐛 Correções de Bugs (Fixes)
- Corrige cenários onde poderes paranormais adicionados manualmente ou redução manual de NEX seguida de evolução assistida duplicavam PV/PE/SAN ou deixavam de descontar Sanidade por Transcender.

### 🧪 Testes Automatizados
- `tests/recalculateStats.test.ts` (7 testes), `tests/recalculateStatsModal.test.tsx` (2 testes), extensão de `tests/levelUpModal.test.tsx` (+1 teste cobrindo ocultação e repetíveis) e atualização de `tests/e2e/tier1_features_p1_p2.test.tsx` (teste 1.5).
- Validação completa: `npm run test:all` (1211/1211 testes unitários/frontend + `tsc --noEmit` + `test:db`).

---

## 🚀 Release v1.8.0-beta.8 (2026-12-18)

### Resumo de Usuário (GitHub Release Notes)
- 🔐 **Login Google de Longa Duração (Android & PC/Web)**: Corrigida a perda da sessão ao reabrir o app ou ficar offline; agora a conexão com o Google Drive se renova automaticamente em segundo plano sem pedir login a cada acesso.

### Detalhamento Técnico Consolidado
### ✨ Novas Funcionalidades (Features)
- **Cofre Criptografado Web (`src/utils/secureStorage.ts`)**: Adiciona os modos `'vault'` e `'session_vault'` usando AES-GCM 256-bit (Web Crypto API) com chave não-exportável em IndexedDB (`ordo_companion_secure_vault_v1`), sobrevivendo ao fechamento de abas/janelas do PWA sem gravar tokens em `localStorage`.
- **Edge Function `google-oauth-broker` (`supabase/functions/google-oauth-broker/index.ts`)**: Broker OAuth2 seguro implantado no Supabase (`--no-verify-jwt`, CORS restritivo, criptografia AES-256-GCM de `session_handle`) para habilitar troca e renovação de `refresh_token` de longa duração também no Web/PC PWA assim que `GOOGLE_CLIENT_SECRET_WEB` estiver configurado.
- **Reconexão Assistida na UI (`src/components/UserProfileModal.tsx`)**: Exibe a conta lembrada (`Reconectar Conta Google`) e orientações sobre duração da sessão OAuth (modo Teste vs. Produção no Google Cloud).

### 🐛 Correções de Bugs (Fixes)
- **Preservação de `refresh_token` Offline/Transitório (`src/services/sync/GoogleDriveService.ts`)**: Falhas de rede ou abertura do APK offline com `access_token` expirado não apagam mais o `GOOGLE_REFRESH_TOKEN` do Keystore Android nem derrubam `isAuthenticated`. Apenas revogações permanentes (`invalid_grant`, `invalid_token`, etc.) encerram a sessão preservando o e-mail.
- **Renovação Proativa, Lock de Concorrência & Retry 401 (`src/services/sync/GoogleDriveService.ts`)**: Renova o token 5 minutos antes do vencimento, deduplica chamadas simultâneas (`refreshInFlight`) e faz retry automático após HTTP `401` nas chamadas à Drive API.
- **Renovação ao Retomar App/Conexão (`src/services/sync/CloudSyncManager.ts`)**: Escuta `AppState` (`active`) no Android e `online` / `visibilitychange` na Web (com rate-limit de 60s) além de propagar mudanças de autenticação reativamente, com prompt inteligente (`prompt: ''` + `login_hint`) no Web GIS.

### 🧪 Testes Automatizados
- **`tests/googleAuthPersistence.test.ts`**: 7 novos cenários validando boot offline no Android, janela preventiva de 5 min preservando `refresh_token`, revogação `invalid_grant`, retry automático em `401`, cofre IndexedDB AES-GCM (`vault`/`session_vault`), prompt inteligente Web GIS e Edge Function `google-oauth-broker`.
- **Validação Completa**: `npm run typecheck`, `npm run test:sync` (39/39), `tests/securityHardening.test.ts` + `tests/googleAuthPersistence.test.ts` + `tests/googleDriveService.test.ts` (24/24), `npm run test:all` (1201/1201 testes + `test:db`) e `npm run build:pc` aprovados sem erros.

---

## 🚀 Release v1.8.0-beta.7 (2026-12-16)

### Resumo de Usuário (GitHub Release Notes)
* **Símbolos Reais de Ordem Paranormal & Galeria Oficial nas Cartas**:
  * As Cartas de Rituais (impressão em lote A4 e exportação PNG/SVG/Preview) agora exibem automaticamente os **símbolos ocultistas reais** de cada ritual (55 rituais do compêndio mapeados + variantes) e, nos demais casos, o **símbolo real do Elemento Paranormal**, adaptando-se automaticamente ao Fundo Branco econômico (versão preta) e aos temas escuros.
  * Nova **Galeria de Símbolos (`RitualSymbolPickerModal`)** acessível na criação/edição de rituais, no Lote A4 e na exportação de carta individual: permite buscar e escolher qualquer um dos **75+ símbolos oficiais** (abas *Rituais*, *Elementos & Geral* e *Invocações*) com 1 toque mantendo adaptação automática claro/escuro, enviar imagem personalizada do aparelho ou voltar ao símbolo automático.
  * Os símbolos reais dos Elementos e Rituais também foram aplicados nos **Detalhes do Ritual**, nas miniaturas do **Lote A4**, nos chips do **Modal de Exportação** e nos ícones do **Seletor de Temas**.

### Detalhamento Técnico Consolidado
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

## 🚀 Release v1.8.0-beta.6 (2026-12-13)

### Resumo de Usuário (GitHub Release Notes)
* **Cartas de Rituais Padronizadas & Símbolos Personalizados**:
  * Novo modelo visual bipartido de **Carta de Ritual** (Nome e Descrição/Parâmetros à esquerda, Elemento e Símbolo em destaque à direita e Formas Avançadas Discente/Verdadeiro na base), disponível tanto com fundo branco econômico para impressão quanto nos temas escuros dos 5 elementos.
  * Agora você pode anexar a **imagem do símbolo do ritual** ao criar ou editar rituais no Compêndio/Homebrew (com compressão automática offline até `48KB`), ou usar automaticamente o sigilo vetorial do elemento paranormal.
* **Impressão em Lote de Cartas em Folhas A4**:
  * Novo construtor **"Imprimir Cartas de Rituais (A4)"** acessível direto da seção de Rituais da Ficha do Agente, do Compêndio e da aba Salvos/Homebrew: selecione quantos rituais quiser (inclusive múltiplas cópias), acompanhe o empilhamento automático nas folhas A4 (`2×2` com 4 cartas grandes, `2×3` com 6 cartas ou `3×3` estilo Poker com 9 cartas por A4) e imprima ou gere PDF com guias de recorte no celular Android e no PC.
* **Automação Centralizada de Operações Supabase (`supabase-ops-guardian`)**:
  * Novo especialista e skill dedicados para automatizar via CLI autenticada todas as sincronizações do projeto Supabase (migrações SQL, Edge Functions, packs curados + provas SHA-256, Secrets e Realtime VTT), incluindo resolução automática da chave `service_role` em memória no `scripts/upload_curated_packs.js`.

### Detalhamento Técnico Consolidado
### ✨ Novas Funcionalidades (Features)
- **`.agents/skills/supabase-ops-audit/SKILL.md`, `GEMINI.md`, `data/request_triage_questions.json`, `request-triage`, `screenshot-bug-triage` & `update-recorder`**: registro do agente **`supabase-ops-guardian`** com roteamento obrigatório em todas as demandas envolvendo Supabase (migrações `db push --yes`, Edge Functions `--no-verify-jwt`, upload de packs + `--sync-proofs`, Secrets, Realtime VTT e linter).
- **`scripts/upload_curated_packs.js`**: fallback automático que resolve a chave `service_role` em memória via `npx supabase projects api-keys` (`extractProjectRefFromSupabaseUrl`, `parseServiceRoleKeyFromCliOutput`, `resolveServiceRoleKeyFromSupabaseCli`) quando `SUPABASE_SERVICE_ROLE_KEY` não estiver no `.env`.
- **`src/utils/ritualSymbolImage.ts`, `src/types/compendium.ts` & `src/app/entity/editor.tsx`**: suporte a `CompendiumEntity.symbolImageUri` (`≤ 48KB` Data URI Base64 com compressão via `expo-image-manipulator` no Android e Canvas offscreen na Web, preservando transparência em PNG/WebP leves e blindando o `CursorWindow` do `AsyncStorage`), seletor visual no editor de entidades para rituais e gerador vetorial SVG 0KB de sigilos dos elementos (`renderElementalSigilSvgMarkup`).
- **`src/components/cardImage/RecordImageCard.tsx`, `src/services/cardImage/svgCardRenderer.ts` & `RecordImageExportModal.tsx`**: implementação do preset `ritual_card` fiel ao rascunho bipartido (em View nativa e SVG vetorial), modo `printFriendlyLight` (fundo branco econômico), suporte real a `customBgImageUri` Base64 e botão direto para abrir o lote A4.
- **`src/utils/ritualCardsPrinter.ts` & `src/components/RitualCardsBatchPrintModal.tsx`**: motor de paginação determinística A4 (`paginateRitualCardsForA4`) e geração HTML/CSS Grid `@page { size: A4 portrait }` (`generateRitualCardsA4Html`, `printRitualCardsA4`, `openRitualCardsA4Tab`) com tipografia adaptativa, guias de corte, conversão de rituais manuais da ficha (`buildPrintableRitualFromAbility`) e atalhos integrados em `characters.tsx`, `index.tsx`, `entity/[id].tsx` e `favorites.tsx`.

### 🐛 Correções de Bugs (Fixes)
- **`src/services/cardImage/cardExportService.ts` & `cardDataExtractor.ts`**: corrigido `normalizeRecordCardData` para preservar `avatarUri`, `symbolImageUri`, `customBgImageUri` e `ritualMeta`; corrigida extração de `Discente` e `Verdadeiro` (`extractRitualUpgradeSection`) para exibir o custo canônico real em PE presente no texto do ritual sem chumbamento contraditório.

### 🧪 Testes Automatizados
- Criada suíte `tests/ritualCardsAndBatchPrint.test.tsx` (5 cenários cobrindo teto `≤ 48KB` de símbolos, sigilos elementais, extração canônica de PE, layout SVG/RN de Carta de Ritual, paginação A4 `2×2`/`2×3`/`3×3` e interação nos modais), validada junto com `npm run typecheck` e todas as suítes de cards, impressão, navegação mobile, PWA desktop e sincronização.
- Ampliada suíte `tests/curatedBookPacks.test.ts` (teste 11 validando governança completa do `supabase-ops-guardian` e helpers de resolução CLI em `scripts/upload_curated_packs.js`).

---

## 🚀 Release v1.8.0-beta.5 (2026-12-13)

### Resumo de Usuário (GitHub Release Notes)
* **Leitor de PDFs Estável no PC e Web (PWA)**:
  * Corrigido o problema que fazia as páginas do leitor de PDFs piscarem em loop na versão Web e no aplicativo para PC (`SOL-ERR-002`).
  * Os modos de rolagem contínua, página única e leitor embutido do navegador agora permanecem estáveis e fluidos durante a navegação e o ajuste de zoom, priorizando o arquivo local salvo no aparelho.
* **Mesa Virtual (VTT) — Presença Corrigida, Troca de Agente e Ferramentas do Mestre**:
  * Corrigida a colisão de identidade entre dispositivos na Mesa Virtual (`SOL-ERR-004`): cada aparelho agora gera um ID único persistente e o painel exibe claramente se a sala está **Online (Realtime)** ou em **Simulação Local**.
  * Jogadores e Mestres podem trocar de ficha (ou entrar como Espectador) sem sair da sala (`SOL-MEL-004`).
  * O Mestre agora conta com ajuste rápido de PV, ocultação e remoção de combatentes, sussurros direcionados a jogadores específicos, revelar/ocultar pistas, limpeza de cena e o menu **Ferramentas do Mestre** dentro da própria mesa (`SOL-MEL-006`).
* **Armaria, Categorias Canônicas & Navegação Web na Ficha (`SOL-ERR-006`)**:
  * Corrigido o bug que devolvia para a lista de agentes (ou de campanhas) no navegador Web após salvar ou fechar modais na ficha e na Área do Mestre.
  * Corrigido o cálculo de categoria da 1ª maldição em armas (`+II` na 1ª, `+I` nas demais, *Livro Base* p. 154) e impedido que o poder *Remendão* reduzisse erroneamente a categoria de armas salvas como equipamento geral.
  * Edição de armas no Inventário agora abre diretamente a Oficina da Armaria, cards na aba **Ataques** exibem o badge **`Cat.`**, a pré-visualização de impressão acompanha a categoria efetiva da ficha e os cards da Armaria mostram os **agentes vinculados**.
* **Armadura dos Couraças (*Arquivos Secretos #03*) no Compêndio e Assistente de Proteções (`SOL-ERR-001` + `SOL-MEL-002`)**:
  * Incluída a *Armadura dos Couraças* (0 espaços, dispensa proficiência, Defesa `+10` a `+20` por semana, RD Balístico/Impacto/Perfuração `5` e `Sangue 10`, vulnerabilidade a `Morte`) no pack de *Arquivos Secretos #03* e no Assistente de Proteções quando o suplemento estiver desbloqueado.
* **Progressão NEX 35%/INT, Retrato do Agente com Compressão no Android & Consentimento LGPD (`SOL-ERR-005` + `SOL-MEL-005` + `SOL-MEL-003`)**:
  * A tela de avanço de NEX agora explica claramente que *Grau de Treinamento* (35%/70%) promove apenas perícias já Treinadas, avisa quando há menos perícias elegíveis do que a cota e passa a conceder a escolha de **+1 perícia treinada** ao aumentar **Intelecto (INT)** nos marcos 20/50/80/95%.
  * Imagens de retrato do agente agora são redimensionadas e comprimidas automaticamente também no **Android APK** até o novo teto seguro de **96KB** (`256×256` JPEG).
  * A Central de Suporte lembra o aceite de privacidade (LGPD) após a primeira confirmação para a versão vigente da Política, mantendo o interruptor sempre visível para revogação a qualquer momento.
* **G.L.I.T.C.H. — Respostas Curtas & Diálogo Curto entre 2 Personas (`SOL-MEL-001`)**:
  * Adicionado o botão rápido **`⚡ Curtas`** no Oráculo para respostas objetivas em qualquer provedor (`Gemini`, `Groq`, `OpenRouter`, `Ollama` e `Offline`).
  * Com o modo **Roleplay Livre** ativo, agora é possível escolher uma **2ª Persona** na barra compacta **`2ª:`** para gerar diálogos curtos em turnos coloridos entre duas Relíquias ou Personagens em uma única requisição.

### Detalhamento Técnico Consolidado
### ✨ Novas Funcionalidades (Features)
- **`src/app/(tabs)/table.tsx`, `VirtualTableManager.ts` & `AppContext.tsx` (`SOL-MEL-004` + `SOL-MEL-006`)**:
  - Modal **"Trocar Agente"** para alternar fichas ou modo Espectador (`null`) sem sair da mesa, com clonagem imutável de `currentParticipant` e sincronização de avatar.
  - Controles de Combate do Mestre (`updateCombatEntry`, `removeCombatEntry`, `toggleCombatEntryHidden` e importação de ameaças da campanha), filtro de combatentes ocultos para jogadores, seletor de sussurro direcionado (`whisperToUserId`) em Rolagens, revelar/ocultar pistas (`toggleTableSceneClue`) e limpar cena ativa (`clearTableScene`), além do menu **"Ferramentas do Mestre"** integrando Escudo do Mestre, Timer/Som, Cena de Horror (SH) e Mural de Investigação.
- **`scripts/parse_entities.py`, `src/utils/protections.ts`, `src/utils/proficiencies.ts` & `src/components/ProtectionModal.tsx` (`SOL-ERR-001` + `SOL-MEL-002`)**:
  - Extração canônica de `item__arquivos_secretos_03__armaduras_dos_couracas` (*AS #03* p. 115) + consolidação dos overrides de armas/itens especiais em `cursed_weapon_overrides` mantendo `src/data/seed/core_compendium_seed.json` em exatamente 68 entidades livres.
  - Suporte completo a `Armadura dos Couraças` (`spaces: 0`, `requiredProficiency: 'Nenhuma'`, `element: 'Sangue'`, `vulnerability: 'Morte'`, `weeklyDefenseScaling` `+10..+20`, RDs específicas `Balístico/Impacto/Perfuração 5` + `Sangue 10`) e exibição condicional ao desbloqueio de `arquivos_secretos_03`.
- **`src/app/(tabs)/characters.tsx` & `src/app/(tabs)/weapons.tsx` (`SOL-ERR-006`)**:
  - Badge de categoria efetiva (`Cat.`) nos cards da aba **Ataques** e chips compactos de agentes vinculados nos cards da **Armaria** (`linkedAgentsByWeaponId`).
- **`src/components/LevelUpModal.tsx` (`SOL-ERR-005`)**:
  - Seletor `attrIntExtraSkill` (`+1` perícia treinada via `applyCanonicalSkillGrant`) ao aumentar `INT` nos marcos NEX 20/50/80/95%, nota educativa da regra canônica de *Grau de Treinamento* e alerta de cota (`levelup-training-shortfall-notice`) quando `eligibleSkills.length < quota`.
- **`src/utils/agentAvatar.ts` & `package.json` (`SOL-MEL-005`)**:
  - Instalação de `expo-image-manipulator` (`~58.0.16`), elevação do teto seguro para `MAX_AVATAR_BYTES = 96 * 1024` (`256×256` JPEG) e novo helper `compressNativeAvatarUri` com compressão progressiva no Android APK, liberação de objetos nativos e limpeza de temporários.
- **`src/services/support/SupportService.ts`, `src/components/SupportCenterView.tsx`, `src/repositories/OfflineDataRepository.ts`, `src/data/legalDocs.ts`, `docs/PRIVACY.md` & `public/privacy/index.html` (`SOL-MEL-003`)**:
  - Persistência versionada (`SUPPORT_PRIVACY_CONSENT_KEY` vinculada a `LEGAL_DOCS_UPDATED_AT = '13 de dezembro de 2026'`) e revogável do consentimento LGPD no Suporte, remoção garantida em `clearAllLocalData()` e atualização dos textos legais.
- **`src/types/ai.ts`, `AiKnowledgeRetrieval.ts`, `AiClient.ts`, `AiOfflineEngine.ts`, `GlitchVoiceService.ts`, `src/app/(tabs)/oracle.tsx`, `AiChatMessageItem.tsx` & `AiConfigModal.tsx` (`SOL-MEL-001`)**:
  - Suporte a `shortResponses` (`SHORT_RESPONSE_MAX_TOKENS = 550` em Gemini, Groq, OpenRouter e Ollama `/api/chat` + `/v1/chat/completions`), `secondaryRelicPersona`, `AiDialogueTurn`, `resolveSecondaryRelicPersona`, `parseDualPersonaDialogue` em **1 única requisição**, `generateOfflineDualRoleplayResponse` via `specificTargets`, limpeza de marcadores `[FALA: ...]` em `cleanInternalTags` / `cleanTextForTts` (cópia, TTS e fallback visual), toggle compacto `⚡ Curtas`, seletor horizontal `2ª:` exclusivo do Roleplay Livre e balões por turnos coloridos.

### 🐛 Correções de Bugs (Fixes)
- **Hardening Pós-Revisão (Lotes 10–13)**:
  - `src/services/ai/AiClient.ts` & `GlitchVoiceService.ts`: conversão segura de `[FALA: ...]` para o nome da persona na cópia, TTS e fallback visual.
  - `src/utils/agentAvatar.ts`: `AVATAR_DIRECT_PASSTHROUGH_BYTES` em `40KB` (comprimindo imagens maiores até o teto seguro de `96KB`) e reajuste por altura para fotos verticais extremas na API OOP do `expo-image-manipulator`.
  - `src/utils/protections.ts`: regex estrita para `Defesa +N` nos Couraças evitando colisão com bônus anteriores em `details`.
  - `src/app/(tabs)/characters.tsx`: detecção ampliada de agentes vinculados (incluindo inventário e `sourceWeaponId`) no banner de arma compartilhada do `WeaponEditorModal`.
  - `src/app/(tabs)/table.tsx`: banner neutro `vtt-hidden-turn-banner` indicando aos jogadores quando o turno atual pertence a um combatente oculto pelo Mestre.
- **`src/components/LevelUpModal.tsx` (`SOL-ERR-005`)**: Adicionado optional chaining defensivo em `character.skills?.[sk.name]` na listagem de Grau de Treinamento e corrigida a omissão de `+1` perícia treinada ao aumentar `INT` nos marcos NEX 20/50/80/95%.
- **`src/utils/webHistoryGuard.ts`, `src/app/(tabs)/characters.tsx`, `src/app/(tabs)/master.tsx`, `src/utils/weapons.ts`, `src/utils/inventoryItems.ts`, `src/components/WeaponEditorModal.tsx` & `src/components/PrintSheetModal.tsx` (`SOL-ERR-006`)**:
  - Criado `shouldCloseScreenOnPopState` evitando fechamento acidental de fichas/campanhas via `popstate` assíncrono após `window.history.back()` de modais na Web.
  - Corrigida regra canônica de maldições em armas (`+2` na 1ª, `+1` nas subsequentes via `isWeaponCurseModification`), corrigido `isGeneralEquipmentInventoryItem` impedindo *Remendão* em armas/proteções, alinhado `PrintSheetModal.tsx` com `resolveEffectiveItemCategoryAndLoad` e `spaces: 0`, roteada edição de armas do Inventário para `WeaponEditorModal` e estendido `syncCharacterWithCustomWeapon` para `linkedAttackId` / `sourceWeaponId`.
- **`src/utils/userIdentity.ts`, `OfflineDataRepository.ts`, `SmartMergeEngine.ts` & `SupabaseTableConnector.ts` (`SOL-ERR-004`)**:
  - Substituição do ID compartilhado `'user_local_1'` por UUID único persistente por dispositivo (`usr_<uuid>`) com proteção contra regressão por backups antigos no `SmartMergeEngine` e correção de `processPresenceSync`, `join` e `processPresenceLeave` no `SupabaseTableConnector.ts` + badge de modo de conexão (`tableConnectionMode` / `tableFallbackNotice`).
- **`src/utils/pdfUrl.ts` (`SOL-ERR-002`)**: Adicionada guarda `isLocalWebDevServerOrigin()` em `isPdfServerConfigured()` e `getServerBaseUrl()` para evitar requisições 404 a `/api/pdf-page` em builds estáticos Web/PWA (`__DEV__ === false` ou domínio de produção) sem servidor explícito configurado.
- **`src/components/PdfViewerModal.tsx` (`SOL-ERR-002`)**:
  - Exportados helpers `shouldPreferClientPdfJsOnWeb` e `shouldUpdatePageAspect` (tolerância `0.02` evitando recálculos em cadeia do `FlatList`).
  - Deduplicado o carregamento assíncrono em `getOrLoadPdfJsDocument` (`pdfDocsLoadingPromises`) priorizando `objectUrl` local no IndexedDB.
  - Separados os estados de renderização (`useClientPdfJs` / `webSinglePageUsePdfJs`) e erro (`imageError` / `pdfJsError`), removendo o retorno cíclico a `<Image>` após renderização em `<canvas>`, ignorando `RenderingCancelledException` e mantendo `<canvas>` visível via desenho offscreen nas trocas de página/zoom em `pdf_scroll` e `pdf_page`.
  - Estabilizados callbacks de `PdfScrollPageItem` e chave fixa do `<iframe>` por livro (`pdf_native_iframe_${book.id}`) no modo `pdf_native`, preservando `src/components/pdf/NativePdfReader.native.tsx` intacto para o Android APK.

### 🧪 Testes Automatizados
- `npm run test:all` aprovado integralmente após todos os Lotes 9–13:
  - `npm run typecheck` (`tsc --noEmit` sem erros).
  - `npm run test` (`1.186/1.186` testes aprovados em `246` suítes, `0` falhas — incluindo regressões dos Lotes 9–13, os 5 ajustes pós-revisão e ajuste da contagem de `OFFICIAL_PROTECTIONS` em `tests/supportTicketsRegressions.test.tsx`).
  - `npm run test:db` (`11` packs / `1.389` páginas / `1.766` entidades únicas; núcleo livre em `68` entidades).
- `npm run build:pc` executado e validado com sucesso (bundle Web/PWA gerado sem `dist/pdfs/`).

---

## 🚀 Release v1.8.0-beta.4 (2026-12-13)

### Resumo de Usuário (GitHub Release Notes)
- **Compêndio Completo & Texto Oficial Restaurados**: corrigida a sincronização automática e manual dos packs curados (todos os 11 livros / 1.768 entidades), tanto após backup do Google Drive quanto na liberação via Senha Mestre ou em PDFs importados antes da atualização.
- **Proteção às Habilidades dos Agentes**: agentes com poderes, rituais, origens ou trilhas de suplementos cujo pack ainda não foi sincronizado no aparelho não perdem mais os cards na ficha — eles passam a aparecer com aviso claro e atalho direto para sincronizar o pack.
- **Contadores e Alertas Claros**: a tela do Compêndio, os filtros avançados e o gerenciador de PDFs exibem com precisão quantas entidades estão instaladas vs. pendentes, com botão único **"Sincronizar Packs Pendentes"**.

### Detalhamento Técnico Consolidado
### ✨ Novas Funcionalidades (Features)
- `src/utils/pendingPackEntities.ts`: parser puro `parseFallbackEntityRef` e `findUnresolvedCharacterEntityRefs` para exibir nomes legíveis de habilidades, origens e trilhas quando um pack ainda estiver pendente de hidratação.
- `supabase/functions/curated-book-pack/index.ts` e `src/services/pdf/CuratedBookPackService.ts`: suporte autenticado server-side opcional à Senha Mestre (`CURATED_PACK_MASTER_PASSWORD_HASHES` / `CURATED_PACK_MASTER_PASSWORD_HASH` com `constantTimeEqual` e rate-limit por IP) sem expor segredos nem conteúdo protegido no bundle público.
- `src/components/PdfUploadAccessModal.tsx` e `src/app/(tabs)/index.tsx`: botão `"Sincronizar Packs Pendentes"`, pill `"Pack Pendente"`, banner no Compêndio e contadores dinâmicos em `EXCLUDABLE_OPTIONS`.

### 🐛 Correções de Bugs (Fixes)
- **Hidratação Pós-Sync e Pré-Lote 6 (`SOL-ERR-003`)**:
  - `src/repositories/OfflineDataRepository.ts`: `getInstalledPackVersion()` deixa de fazer fallback para `unlockedBooksMap` (evitando falso `up_to_date` na Edge Function); adição de `getBooksNeedingCuratedPackSync()` e marcação de `pendingCuratedSync` em `getAllCatalogBooks()`.
  - `src/services/pdf/CuratedBookPackService.ts`: `savePack()` persiste antes de atualizar `metaMap` (com guarda `< 1.5MB` no fallback `AsyncStorage`), `initialize()` poda entradas órfãs de `metaMap` e `hasPack()` após init valida `memoryPacks`.
  - `src/services/pdf/PdfAccessService.ts` e `src/services/sync/CloudSyncManager.ts`: adição de `hasPhysicalPdfOffline()` / `getPdfBlob()`, remoção de `cacheUnlockedBooksOffline` prematuro em `syncPdfBinariesWithDrive()` que bloqueava downloads do Drive e adição de `hydrateMissingCuratedPacks()` em `syncNow()`.
  - `src/context/AppContext.tsx`: guarda contra `up_to_date` sem pack local, reatividade de `getBookPage`/`searchInBookPages` (`versionTick`), `syncAllPendingCuratedPacks()`, hidratação no `unlockWithMasterPassword()` e auto-hidratação silenciosa no boot.
- **Preservação de Habilidades na Ficha (`SOL-ERR-007`)**:
  - `src/app/(tabs)/characters.tsx`: preserva itens de `entityIds` não resolvidos na aba *Habilidades & Rituais* com cards e banner `sheet-pending-packs-banner` + fallback para origem/trilha no cabeçalho.

### 🧪 Testes Automatizados
- `tests/curatedBookPacks.test.ts`: adição dos testes 7 a 10 cobrindo `getInstalledPackVersion()`, poda de `metaMap` órfão, `hasPhysicalPdfOffline()`, `CloudSyncManager.hydrateMissingCuratedPacks()`, Edge Function com Senha Mestre (`503`/`403`/`200`) e `pendingPackEntities`.
- Validação executada: `npm run typecheck`, `npm run test:sync` (`38/38`), suíte de packs/PDF/frontend (`56/56`) e `npm run test:db` (`1.768` entidades em `11` packs / `68` livres no núcleo).

---

## 🚀 Release v1.8.0-beta.3 (2026-12-12)

### Resumo de Usuário (GitHub Release Notes)
- **Painel do Mestre — Balanceador de Encontros (`SOL-MEL-005`)**: Cálculo automático de equilíbrio tático comparando a soma de NEX dos agentes vinculados (incluindo Sobreviventes por Estágio 1–5) contra o VD das ameaças da campanha, com faixas de dificuldade, filtro de ameaças vivas e alertas de economia de ações/Dano Massivo.
- **Painel do Mestre — Escudo do Mestre 100% Offline (`SOL-MEL-005`)**: Modal de referência rápida com 6 seções canônicas (*DTs & Testes*, *Ações & Alcances*, *Manobras*, *Cobertura & Camuflagem*, *Medo/SAN* e *Interlúdio/Recuperação*), busca instantânea em todas as tabelas e layout responsivo para celular e PC.
- **Mesa Virtual VTT — Segurança, Sussurros & Handouts (`SOL-MEL-006`)**: Códigos de sala mais fortes (6–8 caracteres via `expo-crypto`), PIN opcional (SHA-256), trava de sala contra novos ingressos, expulsão de participantes, validação estrita de `masterId` em eventos privilegiados, modo de rolagem secreta/sussurro ao Mestre e envio rápido de handouts/pistas públicas ou privadas.
- **Direitos Autorais & Packs Curados Sob Demanda (`SOL-ERR-004`)**: Isolamento completo dos textos protegidos de terceiros fora do repositório e do bundle público (mantendo apenas 68 entidades essenciais livres + catálogo de 11 livros), explicitação de escopo da licença GPL-3.0 (código-fonte apenas) e entrega sob demanda de packs curados via prova criptográfica real de posse do PDF (chunks SHA-256 sem estourar RAM) com cache offline e fallback local.
- **Sobrevivendo ao Horror — Rastreador de Perseguição & Furtividade (`SOL-MEL-007`)**: Novo modal na Central do Mestre (com espelhamento ao vivo no VTT) para cenas de Perseguição (trilha de sucessos/falhas, distância, Criar Obstáculo -5 DT, Esforço Extra, Despistar e Tabela 2.3) e Furtividade (Visibilidade individual e do grupo ≥ 5, Distrair progressivo e Tabela 2.4).
- **Retrato do Agente & Diário de Sessões (`SOL-MEL-008`)**: Foto/Avatar personalizado de até 40KB (compressão automática Web/PC e seletor nativo sem permissões invasivas no Android) exibido na Ficha, listagem, VTT e Cards PNG/SVG, além de Diário de Sessões datado por agente e campanha com mesclagem offline sem perda de anotações.
- **Mural de Investigação, Timer de Tensão & Mesa de Som Enxuta (`SOL-MEL-009`)**: Mural de pistas, suspeitos e locais adaptativo (lista conectada no celular e quadro visual no Tablet/PC, com ocultação de segredos ao espelhar no VTT), Timer de Tensão sincronizável com contagem ao vivo na Mesa Virtual e 6 presets sonoros procedurais no PC/Web (zero `.mp3` embutidos no APK).
- **Qualidade de Vida — Onboarding & Atalhos PC (`SOL-MEL-010`)**: Boas-vindas inicial pulável de 3 passos (operação offline, LGPD/Termos e desbloqueio via PDF) e atalhos `Ctrl+K`/`Cmd+K` (Busca Rápida global com abertura direta de dossiês) e `Esc` (pilha de fechamento de modais) no Desktop/PWA.
- **Nova Identidade Visual Multiplataforma (`SOL-MEL-011`)**: Ícone renovado de alto contraste (sem texto ilegível em tamanho pequeno), Splash Screen com lockup vertical sobre fundo `#0A0A0C` unificado (eliminando o flash branco no Android), novo banner 16:9 no repositório/vídeo e atualização dos ícones do PWA Desktop (`sw.js` `v3`), APK Android e bloco *Sistema & Atualizações* do Perfil.

### Detalhamento Técnico Consolidado
### ✨ Novas Funcionalidades (Features)
- `src/utils/encounterBalancer.ts`: Motor canônico de balanceamento (`calculateEncounterBalance`, `buildEncounterAgentsFromLinks`, `buildEncounterMonstersFromCampaign`), tratando Sobreviventes de *Sobrevivendo ao Horror* e emitindo alertas táticos.
- `src/components/MasterScreenModal.tsx`: Modal offline `MasterScreenModal` com constante exportada `MASTER_SCREEN_SECTIONS`, busca normalizada sem acentos, `BackHandler` no Android e layout adaptativo 1/2 colunas.
- `src/app/(tabs)/master.tsx`: Integração do botão **Escudo** no cabeçalho, renderização de `<MasterScreenModal />` e card interativo **Balanceador de Encontro (NEX × VD)** na sub-aba *Ameaças & Monstros*.
- `src/types/virtualTable.ts`: `generateRoomCode(length = 8)` com `expo-crypto`, `computeRoomPinHash` (SHA-256), tipos `TableHandout`/`TableHandoutCategory`, campos `whisperToUserId`/`isLocked`/`hasPin`/`kickedUserIds` e helpers `isAuthorizedMasterEvent`, `canAdoptMasterFromSync`, `sanitizeRoomStateForBroadcast`, `canUserSeeRoll` e `canUserSeeHandout`.
- `src/services/virtualTable/` (`IVirtualTableConnector.ts`, `LocalSimTableConnector.ts`, `SupabaseTableConnector.ts`, `VirtualTableManager.ts`) e `src/context/AppContext.tsx`: Admissão por PIN/trava/expulsão, barramento multi-cliente em memória no `LocalSimTableConnector`, validação estrita de `masterId`, proteção contra escalação de papel, submissão segura de iniciativa de jogadores (`submitInitiative`) e transmissão de handouts/configurações de segurança.
- `src/app/(tabs)/table.tsx`: Campos de PIN no lobby, cópia segura do código via `copyToClipboard`, painel de trava/expulsão na aba *Equipe*, filtro + toggle de rolagem secreta/sussurro na aba *Rolagens* e envio rápido de handouts/atalho de campanha na aba *Cena & Pistas*.
- **Governança Autoral & Pipeline de Packs Curados (`SOL-ERR-004`)**:
  - `LICENSE`, `README.md`, `docs/TERMS.md`, `docs/PRIVACY.md`, `src/data/legalDocs.ts`, `.gitignore`, `.env.example` e `eas.json`: Declaração bilíngue de que a GPL-3.0 aplica-se exclusivamente ao código-fonte; exclusão dos seeds protegidos (`compendium_seed.json`, `books_pages_seed.json`) e de `data/packs/` do Git/bundle; variável `EXPO_PUBLIC_CURATED_PACK_URL`.
  - `scripts/build_curated_packs.py`, `scripts/upload_curated_packs.js`, `scripts/extract_all.py`, `scripts/parse_entities.py` e `package.json`: Particionamento dos 11 livros em `data/packs/<bookId>.pack.json` + `manifest.json` + `proofs_registry.json`, geração de `src/data/seed/core_compendium_seed.json` (68 entidades livres) e scripts `packs:build` / `packs:upload`.
  - `supabase/migrations/20261208_curated_book_packs.sql` e `supabase/functions/curated-book-pack/index.ts`: Bucket privado `curated-book-packs`, tabelas com RLS bloqueado para anônimos (`curated_book_proofs`, `curated_pack_rate_limits`), verificação de prova por 3 chunks SHA-256 + `fileSize` + `%PDF`, rate limit por IP e Signed URLs de 60s.
  - `src/data/compendiumRuntimeStore.ts`, `src/services/pdf/pdfPrimitives.ts`, `src/services/pdf/CuratedBookPackService.ts`, `src/services/pdf/PdfAccessService.ts`, `src/repositories/OfflineDataRepository.ts`, `src/repositories/IDataRepository.ts`, `src/services/sync/SmartMergeEngine.ts`, `src/context/AppContext.tsx` e `src/components/PdfUploadAccessModal.tsx`: Prova local por streaming (3×64KB sem OOM), validação prévia ao salvamento offline, checagem de `contentSha256`, armazenamento persistente de packs em disco/IndexedDB, sincronização de prova/versão no SmartMerge e botão `Sincronizar Pack` com fallback local offline.
- **Lote 7 — Sobrevivendo ao Horror, Avatar/Diário, Mural de Pistas, Timer/Som & QoL (`SOL-MEL-007` a `SOL-MEL-010`)**:
  - `src/utils/horrorScenes.ts`, `src/components/HorrorSceneTrackerModal.tsx`, `src/app/(tabs)/master.tsx` e `src/app/(tabs)/table.tsx`: Motor canônico de Perseguição/Furtividade (*SH* pp. 91–94) e espelhamento em tempo real no VTT.
  - `src/utils/agentAvatar.ts`, `src/components/AgentAvatar.tsx`, `src/utils/sessionJournal.ts`, `src/components/SessionJournalPanel.tsx`, `src/utils/agentSharing.ts`, `src/services/sync/SmartMergeEngine.ts`, `src/app/(tabs)/characters.tsx`, `src/components/RecordPreviewModal.tsx` e `src/components/cardImage/RecordImageCard.tsx` (+ `cardDataExtractor.ts` / `svgCardRenderer.ts` / `types.ts`): Retrato `≤ 40KB` (Canvas Web / DocumentPicker Android), envio dedicado `SYNC_AVATAR` no VTT, exclusão do código `ORDO-AG-v1:`, exibição nos cards PNG/SVG e Diário de Sessões datado com merge bidirecional.
  - `src/utils/investigationBoard.ts`, `src/components/InvestigationBoardModal.tsx`, `src/utils/tensionAudio.ts`, `src/components/TensionAndSoundModal.tsx` e conectores VTT (`IVirtualTableConnector.ts`, `LocalSimTableConnector.ts`, `SupabaseTableConnector.ts`, `VirtualTableManager.ts`, `src/types/virtualTable.ts`): Mural adaptativo lista/quadro com `filterBoardForPlayers`, Timer de Tensão ao vivo (`resolveLiveTensionRemainingSeconds` via `endsAtIso`) e Mesa de Som procedural Web Audio + importação local sem `.mp3` no APK.
  - `src/utils/onboarding.ts`, `src/components/OnboardingModal.tsx`, `src/utils/quickSearch.ts`, `src/components/QuickSearchModal.tsx`, `src/utils/webKeyboardShortcuts.ts`, `src/app/_layout.tsx`, `src/components/UserProfileModal.tsx` e modais (`AppManualModal`, `LegalDocumentModal`, `MasterScreenModal`, `MoreTabsModal`, `ThemeSelectorModal`): Onboarding de 3 passos, busca rápida `Ctrl+K`/`Cmd+K` com abertura direta do dossiê de agentes e fechamento `Esc` LIFO isolado em `Platform.OS === 'web'`.
- **Lote 8 — Nova Identidade Visual & Assets Multiplataforma (`SOL-MEL-011`)**:
  - `assets/` (`icon.png`, `adaptive-icon.png`, `splash-icon.png`, `favicon.png`, `banner.png`), `public/` (`icon.png`, `icon-512.png`, `favicon.png`) e `video/public/` (`icon.png`, `banner.png`): Ícone limpo sem texto em `1024×1024`, Adaptive Icon dentro da *safe zone* central de `66%`, lockup vertical para Splash e banner tático 16:9.
  - `android/app/src/main/res/` (`drawable-{mdpi..xxxhdpi}/splashscreen_logo.png`, `mipmap-{mdpi..xxxhdpi}/ic_launcher{,_round,_foreground}.webp` e `values/colors.xml`) + `app.json`: Regeneração dos 20 arquivos nativos e unificação do fundo para `#0A0A0C` (substituindo `#FFFFFF` em `splashscreen_background` e `#000000`).
  - `public/sw.js`, `README.md` e `src/components/UserProfileModal.tsx`: Bump de `CACHE_NAME` para `ordo-companion-pwa-v3`, exibição de `assets/banner.png` no README e uso do novo ícone no bloco *Sistema & Atualizações*.

### 🐛 Correções de Bugs (Fixes)
- Proteção contra escalação indevida de `role: 'master'` em conectores VTT e sanitização de `pinHash` antes de sincronizações `SYNC_FULL`.

### 🧪 Testes Automatizados
- `tests/encounterBalancer.test.ts`: 6 testes unitários cobrindo faixas de dificuldade, Sobreviventes, filtro `onlyAliveMonsters`, alertas táticos e seções do Escudo.
- `tests/masterScreenModal.test.tsx`: 2 testes isolados de UI validando renderização offline, troca de abas, filtro de busca e fechamento.
- `tests/virtualTable.test.ts`: Ampliação para 17 testes cobrindo códigos de 8/6 caracteres, hash SHA-256 de PIN, visibilidade de segredos/handouts, fluxo multi-cliente (PIN, trava, expulsão, escalação, iniciativa) no `LocalSimTableConnector` e rejeição de eventos forjados no `SupabaseTableConnector`.
- `tests/lote5MasterAndVtt.test.tsx`: Testes de integração de UI para `MasterScreen` e `TableScreen` validados integralmente junto ao `npm run typecheck` e `npm run test:front`.
- `tests/curatedBookPacks.test.ts`, `tests/packTestHelper.ts`, `tests/setup.ts` e `scripts/test_database_integrity.py`: Cobertura ponta a ponta da governança autoral, isolamento do bundle (`core_compendium_seed.json`), geração de prova 3×64KB (Web Blob, Android `fileUri` e Hermes sem `TextEncoder`), segurança da Edge Function `curated-book-pack`, integridade dos 11 packs (1.768 entidades / 1.389 páginas), preservação no `SmartMergeEngine` e limpeza LGPD.
- `tests/horrorScenes.test.ts`, `tests/agentAvatarAndJournal.test.ts`, `tests/investigationBoardAndTension.test.ts` e `tests/lote7Frontend.test.tsx`: Cobertura completa do Lote 7 (Perseguição/Furtividade e espelhamento VTT, Avatar `≤ 40KB` + exclusão de `ORDO-AG-v1:` + Cards + Diário + SmartMerge, Mural de Pistas + Timer ao vivo `resolveLiveTensionRemainingSeconds` + zero áudio pesado em `assets/` + Onboarding + atalhos `Ctrl+K`/`Esc` e renderização/interação dos modais e telas).
- `tests/desktopPwaSupport.test.ts`: Novo teste validando dimensões exatas, assinaturas PNG/RIFF-WEBP, *safe zone* e configurações `#0A0A0C` / `sw.js` `v3` de todos os assets do Lote 8 (`SOL-MEL-011`).

---

## 🚀 Release v1.8.0-beta.2 (2026-12-06)

### Resumo de Usuário (GitHub Release Notes)
* **Privacidade & LGPD**: Adicionada visualização completa da **Política de Privacidade (LGPD)** e dos **Termos de Serviço** dentro do aplicativo (e em `/privacy` e `/terms` na Web), consentimento explícito antes de enviar relatos de suporte, aviso de transparência para provedores externos de IA e botões com confirmação dupla para **Apagar Todos os Dados Locais** ou **Excluir Backup no Google Drive**.
* **Acessibilidade (WCAG 2.1 / eMAG)**: Liberado o zoom em navegadores móveis/Web, adicionado destaque visual para navegação por teclado (`:focus-visible`) e ampliado o suporte a leitores de tela nos modais de perfil, IA, temas e mesa virtual.
* **Segurança Mobile, Web & Nuvem**: Tokens de conexão do Google Drive e chaves de API da IA agora ficam protegidos no cofre nativo do sistema (`Keystore`/`Keychain` via `expo-secure-store`) e sessão isolada na Web com login Google Identity Services (GIS), além de endurecimento das políticas de rede/backup no Android e proteção CORS + rate-limit no serviço de suporte.
* **G.L.I.T.C.H. Multi-Conversas & Navegação Rápida**: Agora é possível manter até **8 conversas independentes** (com até 100 mensagens por conversa), criar, trocar, renomear inline e excluir threads no novo gerenciador de conversas, com migração automática do histórico anterior e botão flutuante **"Ir para o fim"** ao rolar mensagens antigas.
* **Temas Claro & Escuro para Todos os Elementos**: Todos os 6 temas (**Padrão**, **Sangue**, **Morte**, **Conhecimento**, **Energia** e **Medo**) agora contam com variantes dedicadas nos modos **Escuro** e **Claro** calibradas para alto contraste (WCAG AA) e alternador rápido no seletor de temas.
* **Assistente de Cena de Interlúdio & Descanso**: Novo botão **Interlúdio** na ficha de agente (`InterludeModal`) com limite de 2 ações, 4 condições de conforto (*Precário* a *Luxuoso*), suporte a Sobreviventes e **Modo PD (*Sobrevivendo ao Horror*)**, refeições (*Chef* com 2 pratos), relaxamento em grupo e detecção automática de modificadores (*Explorador*, *Mateiro*, *Notebook*, *Treinamento Militarizado*, *Turno Invertido*, *Dedo Decepado*, *Quadro de Investigação*).
* **Rastreadores Táticos de Sobrevivência na Ficha**: Seletor canônico de **Condições Ativas** (aplicando automaticamente penalidades de Defesa, Deslocamento, RD e dados nas rolagens + espelhamento na Mesa Virtual VTT), contadores contextuais `0/3` para **Morrendo** e **Enlouquecendo** (com Medicina/Diplomacia DT progressiva), alerta automático de **Dano Massivo** com DT de Fortitude, controle de **Munição por Cena** nas armas e botão **Desfazer (Undo)** rápido para PV/PE/SAN/PD.

### Detalhamento Técnico Consolidado
### ✨ Novas Funcionalidades (Features)
- **Central de Privacidade & Exclusão LGPD (`SOL-ERR-001`)**:
  - Criada SSOT legal em `src/data/legalDocs.ts`, componentes `src/components/LegalDocumentView.tsx` e `src/components/LegalDocumentModal.tsx`, rotas `/privacy` e `/terms` (`src/app/privacy.tsx`, `src/app/terms.tsx`, `src/app/_layout.tsx`) e páginas HTML estáticas `public/privacy/index.html` e `public/terms/index.html`.
  - Adicionados `GoogleDriveService.deleteDriveFile`/`deleteAllAppDataFiles`, `CloudSyncManager.cancelScheduledAutoSync`/`deleteCloudBackup`, `PdfCacheService.clearAllCachedPdfFiles`, `LocalPdfStorageManager.clearAllLocalPdfs`, `OfflineDataRepository.clearAllLocalData` e ações correspondentes em `AppContext.tsx`.
  - Integrada seção **Privacidade, Termos & Seus Dados (LGPD)** com confirmação dupla em `UserProfileModal.tsx`, aviso de transferência externa em `AiConfigModal.tsx` e consentimento obrigatório em `SupportCenterView.tsx`.
- **G.L.I.T.C.H. Multi-Conversas & Botão "Ir para o fim" (`SOL-MEL-001`)**:
  - Definidos `AiConversationThread`, `AiConversationsStore`, `MAX_CONVERSATIONS = 8`, `MAX_MESSAGES_PER_CONVERSATION = 100` e `AI_STORAGE_KEYS.CONVERSATIONS` em `src/types/ai.ts`.
  - Criado motor puro `src/utils/aiConversations.ts` (migração do histórico legado v1, clamp de 100 mensagens, auto-título, CRUD de threads e cálculo de visibilidade de scroll) e modal responsivo `src/components/AiConversationsModal.tsx` (contadores visíveis, renomeação inline sem `window.prompt`, confirmação via `confirmAction` e `BackHandler` Android).
  - Integrados barra compacta de conversa ativa, gerenciador de conversas e botão flutuante **"Ir para o fim"** (`onScroll` + `scrollToEnd`) em `src/app/(tabs)/oracle.tsx`.
- **Temas Claro/Escuro para Todos os 6 Temas (`SOL-MEL-002`)**:
  - Separados `BaseThemeId` × `ThemeColorMode` (`dark` | `light`) em `src/theme/themes.ts` com 12 paletas (convertendo `light` no modo claro do tema Padrão e criando `sangue_light`, `morte_light`, `conhecimento_light`, `energia_light` e `medo_light` calibradas com contraste WCAG AA >= 4.5:1) e helpers retrocompatíveis (`composeThemeId`, `resolveBaseThemeAndMode`, `getThemeVariant`, `getThemesByMode`).
  - Atualizado `src/theme/ThemeContext.tsx` (`baseThemeId`, `colorMode`, `setBaseThemeId`, `setColorMode`, `toggleColorMode`, cache composto `${base}:${mode}` em `useThemedStyles` e sincronização `<meta name="theme-color">` / `colorScheme` na Web) e adicionado seletor segmentado **Escuro / Claro** em `src/components/ThemeSelectorModal.tsx`.
- **Cena de Interlúdio & Rastreadores Táticos de Sobrevivência (`SOL-MEL-003` + `SOL-MEL-004` / Lote 4)**:
  - Adicionados campos opcionais em `CharacterSheet` (`src/types/compendium.ts`): `activeConditions`, `dyingTurns`, `insaneTurns`, `dyingStabilizeCount`, `insaneCalmCount`, `sceneAmmoByAttackId`, `interludeExerciseBonusCount` e `interludeReadBonusCount`.
  - Criado motor canônico `src/utils/interlude.ts` e modal `src/components/InterludeModal.tsx` integrados em `src/app/(tabs)/characters.tsx` (até 2 ações, 4 níveis de conforto, Sobrevivente base 1, Modo PD *SH* p. 105, pratos *Favorito*/*Nutritivo*/*Energético*/*Rápido*, *Chef*, *Explorador*/*Mateiro*, *Notebook*/*Computador de Bordo*, *Treinamento Militarizado*, *Turno Invertido*, *Dedo Decepado* e limpeza de cena).
  - Criado motor canônico `src/utils/conditionsEffects.ts` e modal `src/components/ConditionsModal.tsx` integrados em `characterEffectiveStats.ts` (Defesa, Deslocamento, RD), `rollPenalties.ts` (penalidades de rolagem sem acumulação intra-família), `virtualTable.ts` (`snapshotFromSheet`) e `characters.tsx` (contadores `0/3` de Morrendo/Enlouquecendo, Dano/Cura Rápida com alerta de Dano Massivo, Munição por Cena na aba Ataques e pilha de Undo de 10 passos).

### 🐛 Correções de Bugs (Fixes)
- **Hardening de Segurança Mobile/Web & Edge (`SOL-ERR-002`)**:
  - Instalado `expo-secure-store` (`@~58.0.3`, registrado em `app.json`) e criado `src/utils/secureStorage.ts` para armazenar tokens OAuth (`GoogleDriveService.ts`) e chave de API da IA (`src/app/(tabs)/oracle.tsx`) no Keystore/Keychain nativo ou `sessionStorage`/RAM na Web (nunca `localStorage`), com migração única transparente do `AsyncStorage` legado e remoção total em `OfflineDataRepository.clearAllLocalData()`.
  - Adicionado suporte ao Google Identity Services (`https://accounts.google.com/gsi/client` em `src/app/+html.tsx` e `public/index.html`) com fallback seguro para `AuthSession` e limpeza imediata de URL/histórico/`localStorage` em `public/oauthredirect.html` (+ `public/oauthredirect/index.html`).
  - Endurecida configuração Android com `android/app/src/main/res/xml/network_security_config.xml` (cleartext bloqueado globalmente e restrito a loopback local `localhost`/`127.0.0.1`/`10.0.2.2`/`10.0.3.2`), remoção de `SYSTEM_ALERT_WINDOW` no `AndroidManifest.xml` principal e `allowBackup: false` + `usesCleartextTraffic: false` em `app.json` e `AndroidManifest.xml`.
  - Endurecida Edge Function `supabase/functions/support-webhook/index.ts` com CORS restritivo (HTTP 403 em origens não confiáveis) e rate-limit persistente via `supabase/migrations/20261206_support_rate_limits.sql` armazenando exclusivamente hash SHA-256 com salt do IP (`ip_hash`) com fallback automático em memória.
- **Proteção de E-mail no Suporte (`SOL-ERR-001`)**: Removido o pré-preenchimento automático silencioso do e-mail Google no campo de contato da Central de Suporte (`SupportCenterView.tsx`), substituído por botão opt-in explícito.
- **Acessibilidade WCAG 2.1 / eMAG & Modais (`SOL-ERR-003`)**: Removido bloqueio de zoom (`maximum-scale=1, user-scalable=no`) em `src/app/+html.tsx`, adicionado `:focus-visible` em `+html.tsx` e `public/index.html`, corrigido ícone de `energia` em `ThemeSelectorModal.tsx`, adicionados `accessibilityRole`/`accessibilityLabel`/`onRequestClose` em `UserProfileModal.tsx`, `AiConfigModal.tsx`, `ThemeSelectorModal.tsx` e `src/app/(tabs)/table.tsx`, e desmontagem limpa de modais fechados em `LegalDocumentModal.tsx` e `UserProfileModal.tsx`.

### 🧪 Testes Automatizados
- Criadas suítes do Lote 4: `tests/interlude.test.ts` (regras de descanso, conforto, Sobrevivente, Modo PD e modificadores), `tests/conditionsEffects.test.ts` (condições, Dano Massivo, Defesa/Deslocamento/Rolagens e espelhamento VTT) e `tests/lote4InterludeAndSurvival.test.tsx` (testes frontend de `InterludeModal`, `ConditionsModal`, `0/3`, Dano Massivo, Munição por Cena e Undo). Validados `npm run typecheck` (0 erros), `npm run test:rules` (`164/164`), unitários Lote 4 (`35/35`) e `tests/*.test.tsx` (`299/299` com `--test-concurrency=4`).
- Criada suíte `tests/lgpdAndAccessibility.test.tsx` (8 testes cobrindo cláusulas LGPD, bloqueio de zoom/foco WCAG, exclusão no Google Drive e armazenamento local, confirmação dupla no `UserProfileModal`, consentimento no `SupportCenterView`, aviso em `AiConfigModal` e acessibilidade em `ThemeSelectorModal`).
- Criada suíte `tests/securityHardening.test.ts` (6 testes cobrindo isolamento Android/Web/RAM do `secureStorage`, migração e revogação OAuth no `GoogleDriveService`, fluxo Web GIS, migração/exclusão de API Key em `oracle.tsx` + `OfflineDataRepository`, limpeza de `oauthredirect` e CORS restritivo + rate-limit SHA-256 na `support-webhook`), atualizados `tests/setup.ts` (mock de `expo-secure-store`) e `tests/appJson.adversarial.test.ts`.
- Validados `npm run typecheck` (0 erros), testes unitários de temas/conversas (`tests/themes.test.ts` e `tests/aiConversations.test.ts`: 16/16), testes direcionados de segurança/regressão (82/82), `npm run test:sync` (38/38), `npm run test:front` (`npx tsx --test --test-concurrency=1 tests/*.test.tsx`: 299/299 em 59 suítes, incluindo `tests/frontendOracle.test.tsx`, `tests/frontendThemes.test.tsx` e `tests/lgpdAndAccessibility.test.tsx`) e `npm run test:db` (11 livros / 1.768 entidades).

### 🎬 Marketing, Docs & Tooling (Sem impacto na versão do app)
- Revisão completa dos vídeos promocionais em `video/` (`Promo16x9`, `Promo9x16`, `ordo-companion-discord.mp4` e `Thumbnail`) substituindo mockups simulados por capturas reais em 2x Retina geradas via `video/scripts/capture_web_screenshots.mjs`.
- Remoção da cena e referências à Área/Central do Mestre no vídeo comercial, na thumbnail e em `video/LEGENDAS_POSTS.md`, substituindo pelo showcase de **Armaria Tática & 7 Temas Paranormais** e card PiP de **Exportação PDF Oficial**.
- Adição de HUD tático contínuo (`TacticalHudOverlay`), transições variadas (`fade` + `slide`), flashes sincronizados aos drops da trilha sonora (`Sub_Clair`), movimento Ken Burns + reflexo especular nas molduras e CTA dual-link (`ordo-companion.expo.app` + GitHub Releases).

---

## 🚀 Release v1.8.0-beta.1 (2026-12-05)

### Resumo de Usuário (GitHub Release Notes)
- **✨ Resumo de Novidades por Livro / PDF ("O Que Traz")**: Cada livro oficial e qualquer PDF adicionado no aplicativo agora possui um painel completo de novidades (`Ver Resumo` na aba **Livros** e `O que traz` no gerenciador de PDFs), listando taglines, contadores por categoria, **Missões & Dossiês**, **Novas Mecânicas & Regras**, e listas resumidas clicáveis de Origens (nome, página, perícias e poder), Classes, Trilhas, Rituais, Poderes, Armas, Itens (Amaldiçoados, Regalias para Veículos, Aliados, Doenças/Venenos e Equipamentos), Condições e Ameaças — além de atalho direto após o upload de um PDF.
- **📚 Novo Livro Integrado — Arquivos Secretos #11 (v1.1)**: Extraídas e indexadas integralmente todas as **118 páginas** e **57 novas entidades** do suplemento *Arquivos Secretos #11* (totalizando **11 livros**, **1.389 páginas** e **1.768 entidades** no compêndio), incluindo **3 novas origens** (*Gaudério Abutre*, *Carancho do Asfalto* e *Ex-Carcaça Vermelha*), **2 poderes paranormais de Sangue** (*Carcaça Protetora* e *Corrente do Mal*), **11 novas regalias para veículos**, **3 aliados** (*Bruna Machado*, *Nicole Oliva da Silva* e *Rômulo Machado*), o item amaldiçoado único **Cria do Capiroto**, **5 fichas de ameaças** (*Bruna Machado*, *Rômulo Machado*, *Emanuel Schneider*, *Valentina Schneider* e *Carcaça Vermelha*) e todas as regras de *Mestrando nas Estradas*, *Ambientes Paranormais*, *Rituais e Dano em Testes Estendidos* e *Limite de Dados*.
- **🔐 Reconhecimento Automático de PDF e Regra de Sanidade**: Adicionada assinatura SHA-256 oficial de `Arquivos-Secretos-11-v1.1.pdf` no leitor/desbloqueio offline e aplicada a penalidade canônica permanente de `-2 SAN` da origem *Ex-Carcaça Vermelha* (*Metal e Sangue*) no cálculo de fichas.

### Detalhamento Técnico Consolidado
### ✨ Novas Funcionalidades (Features)
- `src/utils/bookWhatsNew.ts`: Motor puro (`buildBookWhatsNewReport`, `detectDynamicMissions`, `detectDynamicMechanics`) com destaques curados para todos os **11 livros oficiais** + detecção automática de missões, novas mecânicas e entidades para qualquer PDF inédito/personalizado extraído via `.py`.
- `src/components/BookWhatsNewModal.tsx`: Modal/painel responsivo (`BookWhatsNewContent` + `BookWhatsNewModal`) com filtro interno, chips por seção, paginação leve, `BackHandler` Android e atalhos para abrir diretamente a página no leitor de PDF ou a ficha da entidade no Compêndio.
- `src/types/compendium.ts` & `src/repositories/OfflineDataRepository.ts`: Campo `categoryCounts` em `CatalogBookInfo` para exibir prévia segura de contadores no catálogo mesmo para PDFs ainda bloqueados, sem vazar entidades bloqueadas.
- `src/app/(tabs)/books.tsx` & `src/components/PdfUploadAccessModal.tsx`: Faixa de badges rápidos nos cards de livros, botão **Ver Resumo** na aba Livros, botão **O que traz** em cada linha do catálogo e atalho pós-upload *"Ver o que [Livro] trouxe →"* usando `BookWhatsNewContent` inline (sem modais empilhados).
- `scripts/extract_raw_pages.py` & `scripts/extract_all.py`: Filtro `is_official_book_pdf` para impedir ingestão acidental de PDFs pessoais não-oficiais na pasta `pdfs/` e sincronização automática do hardlink em `public/pdfs/Arquivos-Secretos-11-v1.1.pdf`.
- `scripts/parse_entities.py`: Suporte completo de extração para `arquivos_secretos_11` (origens *Gaudério Abutre*, *Carancho do Asfalto*, *Ex-Carcaça Vermelha*; poderes *Carcaça Protetora* e *Corrente do Mal*; 11 regalias para veículos; 3 aliados; item amaldiçoado *Cria do Capiroto*; 5 fichas de ameaças com continuação multipágina; e regras *Ambientes Paranormais*, *Rituais e Dano em Testes Estendidos* e *Limite de Dados*).
- `data/compendium_seed.json`, `data/books_pages_seed.json`, `src/data/seed/compendium_seed.json`, `src/data/seed/books_pages_seed.json`: Base atualizada para **11 livros**, **1.389 páginas** e **1.768 entidades**, preservando integralmente as 1.711 entidades curadas dos 10 livros anteriores.
- `src/services/pdf/PdfAccessService.ts`: Adicionada assinatura oficial (`KNOWN_PDF_SIGNATURES`) de `arquivos_secretos_11` (`118` páginas, `80.612.059` bytes, SHA-256).
- `src/utils/progression.ts`: Adicionada regra canônica da origem *Ex-Carcaça Vermelha* (*Metal e Sangue*, AS #11 p. 111) aplicando `-2 SAN` permanente em `calculateMaxStats` (incluindo detecção por slug `originId` e poder *Metal e Sangue* em `detectVitalsModifiers`).
- `src/data/manualData.ts`, `src/types/compendium.ts`, `src/components/AiConfigModal.tsx`, `src/components/CreateAgentModal.tsx`, `src/context/AppContext.tsx`: Atualização dos contadores globais de catálogo no app (`11 livros`, `1.389 páginas`, `1.768 entidades`, `62 origens`).

### 🐛 Correções de Bugs (Fixes)
- `src/utils/bookWhatsNew.ts`, `src/components/BookWhatsNewModal.tsx`, `src/components/PdfUploadAccessModal.tsx`, `src/app/(tabs)/books.tsx`: Auditoria pré-release preservando contadores completos do catálogo na prévia do *Livro Base* bloqueado (sem limitar às 68 entidades do núcleo essencial), resetando subvista ao fechar o modal de acesso, evitando *click-bubbling* no pill de página na Web e memoizando relatórios na aba **Livros**.
- `src/utils/progression.ts`: Normalização de underscores em `normOrigin` e exposição de `hasExCarcacaVermelha` em `detectVitalsModifiers` para garantir `-2 SAN` mesmo quando a origem é referenciada apenas por `originId` ou habilidade.

### 🧪 Testes Automatizados
- `tests/bookWhatsNew.test.ts` & `tests/frontendBooks.test.tsx`: Cobertura para geração de resumos dos 11 livros oficiais, prévia segura de livros bloqueados, detecção dinâmica em PDFs personalizados `.py` e fluxos UI em `BooksScreen` e `PdfUploadAccessModal`.
- `scripts/test_database_integrity.py` & `tests/databaseIntegrity.test.ts`: Atualizados para validar **11 livros**, **62 origens** e presença obrigatória das novas entidades de *Arquivos Secretos #11*.
- `tests/pdfAccessAndUnlock.test.tsx`: Atualizado para validar catálogo e desbloqueio offline dos **11 livros**.
- `tests/progression.test.ts`: Atualizado para validar todas as **62 origens** e adicionado teste unitário para `-2 SAN` permanente de *Ex-Carcaça Vermelha*.

---

## 🚀 Release v1.7.0-beta.3 (2026-12-05)

### Resumo de Usuário (GitHub Release Notes)
- 🛡️ **Pontos de Determinação (PD) — *Sobrevivendo ao Horror***: Agora é possível ativar por ficha a regra opcional oficial *"Jogando sem Sanidade"* (p. 105–106), unificando PE e Sanidade em uma única barra de **PD** (mantendo PV separado) na criação do agente, subida de NEX, combates/rituais/habilidades, tela do Mestre, Mesa Virtual, impressão da ficha *Sobrevivendo ao Horror* e contexto da IA G.L.I.T.C.H.
- 🌐 **Versão Web sem Modal de Atualização Manual (`SOL-ERR-001`)**:
  - Suprime o popup de nova versão e a verificação estilo APK na versão Web (`https://ordo-companion.expo.app/`), mantendo as atualizações transparentes pelo servidor/Service Worker e preservando o aviso de nova versão exclusivamente no Android.
- 🚀 **Automação de Deploy Web & Guia Oficial de Acesso/Download (`SOL-MEL-001` / `SOL-MEL-002`)**:
  - Novo comando `npm run deploy:web` (`eas deploy --prod`) integrado ao build estático seguro e atualização do `README.md` com links diretos para acesso Web, instalação de aplicativo no PC (PWA) e download direto do `OrdoCompanion.apk`.
- 🥊 **Soqueira & Armas Especiais na Armaria (`#ORD-6553L7`)**:
  - A **Soqueira** agora pode ser selecionada na Oficina de Armas e receber modificações (*Cruel*, *Perigosa*, *Certeira*, *Discreta*, *Tática*) e maldições de armas corpo a corpo aplicadas aos ataques desarmados (Livro Base p. 68), além de mais 7 armas/itens amaldiçoados especiais dos suplementos (*Pistola Sinalizadora*, *Fuzil Alheio*, *Arpão do Pescador*, *Marreta Transtornada*, *Dupla Obsessiva*, *Cajado da Cruz de Sangue* e *Coletora*).
- 🖨️ **Impressão de Fichas PDF Calibrada & Tipografia Ordem (`#ORD-3902LE`, `#ORD-46569C`, `#ORD-19123H`, `#ORD-5112AB`)**:
  - Alinhamento pixel a pixel de todos os campos de *Sobrevivendo ao Horror* e *Livro Base* (atributos hexagonais, colunas de perícias, defesa, ataques e inventário), tipografia condensada/serifada estilo Ordem Paranormal 100% offline nos numerais e algarismos romanos, resumo completo de *Golpe Demolidor* e custo real em PE para poderes ativos.
- 🛠️ **Estabilidade da Armaria e Modais na Web (`#ORD-52534U`)**:
  - Corrige o fechamento involuntário ao abrir o seletor de Arma Base na versão Web/PC PWA.
- 🧬 **Modificadores Automáticos na Ficha (Auditoria de Modificadores — Fases 1–5)**:
  - **Ficha ao vivo = PDF**: bônus de itens (PV/PE/SAN/PD, atributos, deslocamento, resistências, crédito Magnata) e passivos de origens, classes, trilhas, poderes e itens amaldiçoados agora entram nos cálculos de Defesa, perícias, dano, DT e custo de PE.
  - **Penalidades pré-marcadas antes de rolar**: Proteção Pesada `-5`, Sobrecarga `-2d20` e falta de Kit `-5` (também exibidas no resultado), Rajada `-1d20` anulada por Compensador.
  - **Correções canônicas**: Universitário (+PE só em NEX ímpares), Sangue de Ferro com Afinidade (+2 PV/NEX, +5 Fortitude, imune a veneno/doença), Ninja Urbano (+2 em CC e Disparo), Energética (toggle de 2 PE), Consumidora sem +1d6, Dum Dum `+1x` (errata v1.2), Hell Hunters/Ferido por Ritual com escolhas condicionais e `+5` em Profissão (Meus Bebês / Laboratório de Campo).
  - **Novos seletores e controles**: Operário, Experimento, Exorcizado, Inventor Paranormal, Treinamento/Foco em Perícia, Aprender Ritual, Perito, Grimório, Lâmina Maldita (Ocultismo), Pontos de Possessão, Aliados, reduções de categoria `-I` e isenções de patente, armas versáteis, trocas de perícia de origem e toggles situacionais de trilhas/poderes.
  - **Compêndio**: 6 entidades OCR corrigidas (Treinado nas Telas, Grão-Mestre em Elemento, DMR, Skate Caótico, Piloto de Drones Complexos, Espingarda Serrada) e `maldicao_ligeira` sinalizada como ausente dos livros oficiais (1.711 entidades).
- 🛡️ **Blindagem Pré-Release v1.7.0-beta.3 (Regras, Ficha/PDF, APK Android & Web/PWA)**:
  - Corrigidos o corte de Afinidade (`NEX >= 50%`) em *Sangue de Ferro*/*Sangue Fervente*, isolamento da DT de rituais contra inflação por *Universitário*/*Encarar a Morte*, custos canônicos por círculo (`1/3/6/10 PE`), resumo de *Inquebrável* (`+5 Defesa`), *Elmo do Colosso* sem `+5` leve, empilhamento de RD (*Experimento* + itens), carga sem dupla contagem com *Sagacidade* + *Inventário Organizado*, proficiência de armas corpo a corpo (`getAttackWeaponInfo` priorizando Armaria), `-1d20` visível de *Experimento* em *Diplomacia*, alinhamento do modal de preparo de golpe (`AttackPreparationModal`) e bloqueio contra publicação acidental de PDFs em `--deploy`.
- 🕯️ **Revisão Canônica de Sobreviventes & Ocultistas (`SOL-ERR-001..004` / `SOL-MEL-001..002`)**:
  - **Sobrevivente Completo (*Sobrevivendo ao Horror* p. 31–33)**: Evolução fiel pelos **5 Estágios** (escolha de trilha *Durão*/*Esperto*/*Esotérico* no 2º Estágio, aumento de atributo até 3 no 3º Estágio, *Pancada Forte*/*Entendido*/*Iniciado* no 4º Estágio, *Cicatrizado* no 5º Estágio, limite fixo de 1 PE/rodada e patente `Civil`), além do fluxo assistido de **Treinamento Especial** para ingressar na Ordem em `NEX 5%` como Combatente, Especialista ou Ocultista.
  - **Ocultista Aprimorado (*Livro Base* p. 28, 42, 45)**: Novo ritual desbloqueado em **todos os avanços de NEX** (*Escolhido pelo Outro Lado*) + ritual extra da trilha *Graduado* (*Saber Ampliado*), kit inicial automático/opcional de **Componentes Ritualísticos (Cat. 0)** na criação, filtros por Elemento, bloqueio de rituais já conhecidos e Sanidade inicial exata na origem *Cultista Arrependido* (`10 SAN` para Ocultista, `4 SAN` para Sobrevivente).

### Detalhamento Técnico Consolidado
### ✨ Novas Funcionalidades (Features)
- **Modo Pontos de Determinação (PD) opt-in por ficha (`SOL-MEL-001`)**:
  - Tipagem retrocompatível (`useDeterminationPoints?`, `pdCurrent?`, `pdMax?`, `pdTemp?`) em `src/types/compendium.ts` e `src/types/virtualTable.ts`.
  - Fórmulas canônicas de *Sobrevivendo ao Horror* p. 105–106 em `src/utils/progression.ts` (Combatente `6+PRE` / `+3+PRE`, Especialista `8+PRE` / `+4+PRE`, Ocultista `10+PRE` / `+5+PRE`, Sobrevivente `4+PRE` / `+2` fixo, bônus de PE aplicados em PD e isenção numérica de *Vítima*/*Cultista Arrependido*) + helpers de recurso.
  - Seletor na criação (`CreateAgentModal.tsx`), ganhos de PD na subida de NEX (`LevelUpModal.tsx`), validação de custo de ataque/ritual em PD (`damageModifiers.ts`, `AttackPreparationModal.tsx`) e alternância segura com barra de PD + PD Temporários + aviso canônico de Determinação Baixa/Zerada em `src/app/(tabs)/characters.tsx`.
  - Paridade visual na tela do Mestre (`master.tsx`), Mesa Virtual (`table.tsx`, `tableSessionExportService.ts`), impressão PDF template SH (`sheetPrinter.ts`, `PrintSheetModal.tsx`), pré-visualização (`RecordPreviewModal.tsx`), compartilhamento (`agentSharing.ts`) e contexto da IA (`AiKnowledgeRetrieval.ts`).
- **[Build & Deploy Web]**: Adicionada flag `--deploy` em `scripts/build_web_pc.js` e script `npm run deploy:web` em `package.json` para exportar, higienizar `dist/pdfs/`, validar artefatos PWA/OAuth e publicar em produção no EAS Hosting (`https://ordo-companion.expo.app/`).
- **[Documentação]**: Atualizado `README.md` com badges interativas, tabela oficial de acesso e passo a passo completo para Web, PC (PWA Offline) e Android (`.apk` direto no GitHub Releases).
- **[Armaria / Compêndio (`#ORD-6553L7`)]**: Enriquecidos os metadados de arma de 8 entidades em `compendium_seed.json` (`Soqueira` `1d3+1` Corpo a corpo Leve Simples, `Pistola Sinalizadora`, `Fuzil Alheio`, `Arpão do Pescador`, `Marreta Transtornada`, `Dupla Obsessiva`, `Cajado da Cruz de Sangue` e `Coletora`) e refinados `calculateWeaponStats`, `resolveWeaponTypeFromEntity` e `detectDefaultAmmo` em `src/utils/weapons.ts`.
- **[Impressão PDF — Tipografia (`#ORD-5112AB`)]**: Adicionadas classes `.num-display` e `.skill-roman` em `src/utils/sheetPrinter.ts` com pilha tipográfica condensada (`Bahnschrift`/`Oswald`/`Roboto Condensed`, `tabular-nums`) nos numerais de destaque e serifada clássica nos romanos de treino (`I`/`II`/`III`), preservando funcionamento 100% offline no Android APK e PWA.
- **[Sobrevivente & Ocultista — Criação e Evolução (`SOL-ERR-001`, `SOL-MEL-001`, `SOL-MEL-002`)]**:
  - Adicionado `survivorStage?: number` em `CharacterSheet` (`src/types/compendium.ts`), parser `parseSurvivorTrackAbilities`, marcos `getSurvivorStageMilestone` (Estágios 2 a 5) e `getSpecialTrainingBenefits` (*Treinamento Especial* para Combatente/Especialista/Ocultista em NEX 5%) em `src/utils/progression.ts` e `src/components/LevelUpModal.tsx`, além de patente `Civil` e exibição dinâmica de estágios em `src/app/(tabs)/characters.tsx` e `src/components/CreateAgentModal.tsx`.
  - Adicionado kit inicial automático/opcional de *Componentes Ritualísticos* (Cat. 0 • 1 espaço por elemento único) no inventário do Ocultista, filtro rápido por Elemento nos rituais (`CreateAgentModal.tsx` e `LevelUpModal.tsx`) e destaque guiado de Poderes Paranormais para *Cultista Arrependido* na Etapa 6.

### 🐛 Correções de Bugs (Fixes)
- **[Armaria Web / Modais (`#ORD-52534U`)]**: Blindados os `useEffect` de `window.history.pushState` / `popstate` com `useRef` em `WeaponEditorModal.tsx`, `weapons.tsx` e `PdfViewerModal.tsx`, impedindo que a abertura de sub-modais ou re-renders inline acionem `window.history.back()` prematuramente na Web, além de aprimorar a inferência de `weaponType` em `handleSelectCompendiumWeapon`.
- **[Impressão PDF — Coordenadas (`#ORD-3902LE`)]**: Recalibradas por medição direta nos templates `1615x2166` todas as coordenadas de frente e verso de *Sobrevivendo ao Horror* e *Livro Base* em `src/utils/sheetPrinter.ts` (roseta de atributos SH deslocada `-1.7%`, colunas `BÔNUS`/`Treino`/`Outros` das 28 perícias, colchetes de cabeçalho, `Equip.`/`Outros` da Defesa, `LIMITE DE PE/PD` e colunas de inventário).
- **[Impressão PDF & Poderes (`#ORD-46569C` / `#ORD-19123H`)]**: Atualizado o resumo de *Golpe Demolidor* e de 6 habilidades truncadas em `src/utils/abilitySummarizer.ts` (`scripts/build_full_database_summaries.js`) e criado `src/utils/abilityCost.ts` (`inferAbilityCostFromText` / `resolveAbilityDisplayCost`) integrado a `sheetPrinter.ts`, `CreateAgentModal.tsx` e `LevelUpModal.tsx` para exibir o custo real em PE/PD/SAN em vez de `Passiva`.
- **Impressão PDF *Sobrevivendo ao Horror***: Corrigido o campo de **PD** em `src/utils/sheetPrinter.ts` (que anteriormente replicava `effectivePeMax`), passando a preencher `effectivePdMax` apenas quando o agente usa Modo PD e deixando PE/SAN em branco (e vice-versa no modo padrão).
- **[Regras Canônicas, Ficha Ao Vivo, PDF & IA — Auditoria Pré-Release (`v1.7.0-beta.3`)]**:
  - Travada Afinidade estrita a `NEX >= 50%` em *Sangue de Ferro* (`progression.ts`, impedindo disparo falso em textos com `"Afinidade:"`) e corrigida extração de *Sangue Fervente* e *Ritual Predileto*/*Operário* (`damageModifiers.ts`); separado `basePeRound` para evitar que *Universitário* e *Encarar a Morte* inflacionem a DT de rituais (`progression.ts`, `characterEffectiveStats.ts`, `LevelUpModal.tsx`); corrigidos `abilityCost.ts` (`1/3/6/10 PE` para círculos `1..4`), `abilitySummarizer.ts` (`Inquebrável` `+5 Defesa`), `protections.ts` (*Elmo do Colosso* fora de proteção leve), `inventoryItems.ts` (*A Antena*, *A Primeira Adaga*, *Labirinto*, `Fogo Amigo`, `Bateria Potente` em *Taser*), `weapons.ts`/`dice.ts` (ameaça crítica até `1`, preservação de tags de categoria/isenção/quantidade/vínculo paranormal) e carga sem dupla contagem de item `+INT` em `characterEffectiveStats.ts`.
  - Corrigidos em `src/app/(tabs)/characters.tsx`: `getAttackWeaponInfo` priorizando `customWeaponId` e inferência correta para armas corpo a corpo com alcance `'—'` (*Espada*), badge `-1d20` no botão de *Diplomacia* com *Experimento*, `hasOpenModalRef` cobrindo todos os modais no Android, preservação de `resistances`, deduplicação de poderes/entidades com suporte ao *Dedo Decepado*, contraste claro/escuro e `weaponChoiceCard` com `ScrollView`.
  - Corrigidos guardas contra `NaN%` nas barras de `table.tsx`, cabeçalho de Estágio Sobrevivente `0%` e soma `(degree + bonus)` em `AiKnowledgeRetrieval.ts`, paridade completa em `sheetPrinter.ts`/`PrintSheetModal.tsx`, `BackHandler` respeitando atualização obrigatória em `UpdateNotificationModal.tsx`, `useSafeAreaInsets` e rótulo dinâmico em `AttackPreparationModal.tsx`/`PreRollPenaltyModal.tsx`, `keyboardShouldPersistTaps` em `CreateAgentModal.tsx`, `<meta name="theme-color">` em `public/index.html` e bloqueio de `--deploy --include-local-pdfs` em `scripts/build_web_pc.js`.
- **[Atualizações / Web]**: Adicionado `shouldAutoPromptForUpdates()` em `UpdateCheckerService.ts`, guardas de plataforma em `AppContext.tsx`, `UpdateNotificationModal.tsx` e `UserProfileModal.tsx`, e renovação automática silenciosa de cache (`ordo-companion-pwa-v2`) em `public/sw.js`, `public/index.html` e `src/app/+html.tsx`, impedindo que a versão Web peça atualização manual ao usuário.
- **[Regras Canônicas — Ocultista, Sobrevivente e *Cultista Arrependido* (`SOL-ERR-002`, `SOL-ERR-003`, `SOL-ERR-004`)]**:
  - `getNexMilestone` (`src/utils/progression.ts`) agora habilita `needsRitualChoice = true` em todos os avanços de NEX do Ocultista (`10%` a `99%`) com `ritualChoicesCount = 2` para a trilha *Graduado* em `10%`, `25%`, `55%` e `85%`.
  - Penalidade de Sanidade de *Cultista Arrependido* corrigida de `-5` fixa para `-Math.floor(baseSan / 2)` (`-10` Ocultista, `-8` Especialista, `-6` Combatente, `-4` Sobrevivente).
  - Filtro estrito de 1º Círculo mantido durante buscas na criação assistida (`CreateAgentModal.tsx` com toggle opcional `Mostrar outros círculos`), bloqueio de rituais já conhecidos e ampliação para `.slice(0, 60)` no `LevelUpModal.tsx`, e suporte a Sobrevivente em `handleCreateNewAgent` (`characters.tsx`).

### 🧪 Testes Automatizados
- **Auditoria Final Pré-Release (2026-12-04)**: `npm run test:all` aprovado com **1.040/1.040 testes unitários** (227 suítes, `0` falhas), `npm run typecheck` sem erros, `test:db` íntegro (`10` livros, `1.711` entidades únicas) e **228/228 testes E2E aprovados** cobrindo todos os Tiers (`tier1_features_p1_p2`, `tier1_features_p3_p5`, `tier2_boundaries`, `tier3_combinations`, `tier4_scenarios`). Builds de produção validados via `npm run build:pc` (1.073 módulos Web/PWA higienizados) e `npx expo export --platform android` (1.432 módulos Hermes `.hbc`).
- **Auditoria de Modificadores (2026-11-29)**: `npm run test:all` com **1.035/1.035** testes, `typecheck` sem erros e `test:db` íntegro (`1.711` entidades). E2E Fases 1–2 (`tier1_features_p1_p2`) **55/55** e Fases 3–5 (`tier1_features_p3_p5`) **38/38**.
- Criada a suíte `tests/determinationPoints.test.ts` validando fórmulas das 4 classes, poderes/origens, helpers, `snapshotFromSheet`, compartilhamento `ORDO-AG-v1:` e impressão HTML SH (`typecheck`, `test:rules` 157/157, `test:sync` 38/38, `test:front` e `determinationPoints` + `sheetPrinter` aprovados).
- `npm run typecheck` aprovado com 0 erros e 43 testes aprovados em `tests/desktopPwaSupport.test.ts`, `tests/frontendUpdateNotification.test.tsx`, `tests/supportAndUpdates.test.ts` e `tests/updateChecker.test.ts`.
- Suíte completa `npm run test:all` aprovada com **1.018/1.018 testes passando** (`0` falhas em 224 suítes) e `test:db` íntegro (`10` livros, `1.708` entidades), incluindo novos casos de Sobrevivente (5 Estágios + Treinamento Especial), Ocultista/Graduado e *Cultista Arrependido* em `tests/progression.test.ts`, `tests/createAgentModal.test.tsx`, `tests/levelUpModal.test.tsx` e `tests/prerequisiteAlert.test.tsx`.

---

## 🚀 Release v1.7.0-beta.2 (2026-11-22)

### Resumo de Usuário (GitHub Release Notes)
- 🎭 **IA G.L.I.T.C.H. — Modo Roleplay Livre vs. Compromisso com a Realidade**: Novo alternador rápido na tela do Oráculo e nas configurações da IA (desativado por padrão) para escolher entre seguir o livro de regras à risca ou liberar interpretação fluida, conversas descontraídas e reações situacionais ao conversar com Personagens Canônicos (`Senhor Veríssimo`, `Arthur Cervero`, `Kian`) e Relíquias (`Anfitrião`, `Magistrada`, `Deus da Morte`, `Diabo`).
- 📚 **Base de Lore Expandida**: Prompts e respostas offline das Relíquias e Personagens enriquecidos com relações entre os Elementos, história canônica e diálogos situacionais autênticos.
- 🛡️ **Assistente de Proteções — Múltiplas Armaduras (`#ORD-83296E`)**: Agora é possível cadastrar, editar e alternar mais de uma armadura ou escudo no Assistente de Proteções, escolhendo quais ficam ativas na Defesa (somando Defesa e RD automaticamente) e quais permanecem guardadas na mochila.
- 🛠️ **Central de Suporte & Envio de Melhorias ao Discord (`SOL-ERR-002`)**: Corrige o botão **Abrir Discord** no Android APK (abre o convite direto sem acionar a folha de compartilhamento antes), preserva o texto digitado em caso de falha de envio e adiciona botão **Reenviar** em 1 clique no histórico, oculta **Salvar Informações** na aba Suporte do Perfil, ajusta o rótulo do botão por categoria e atualiza a Edge Function `support-webhook` para roteamento `#erros` vs `#melhorias`.
- 🖨️ **Impressão PDF & Ficha Ativa — Vestimentas Duplas e Bônus Extras (`SOL-ERR-001` / `SOL-ERR-002`)**: Corrige a impressão de fichas (`Livro Base` e `Sobrevivendo ao Horror`) e pré-visualização mobile para somar corretamente na coluna **Outros** e no **BÔNUS** total vestimentas com bônus em duas perícias (`Função Adicional` e `Amuleto Sagrado`), bônus passivos de poderes/origens/trilhas (`Vontade Inabalável`, `Reflexos Defensivos`, `Precognição`, `Policial`, `Especialista em Proteção Leve`, `Iniciativa Aprimorada`, `Gatuno`, `O Sorriso`, `Ser Escarificado`, `Diplomata`, `Profetizado`), maldições de acessórios/proteções (`Sombria`, `Lépida`, `Vitalidade`, `Esforço Adicional`, `Defesa`, `Potência`, custom SAN) e bônus da Forma Suprema da Máscara sem dupla contagem, além de aplicar bônus de itens nas rolagens de **Morrendo**, **Enlouquecendo** e reações de defesa na ficha ativa.
- 📘 **Núcleo Essencial do Livro Base Liberado por Padrão (Sem Expor PDF)**: O aplicativo passa a disponibilizar por padrão as informações essenciais do Livro Base (**3 Classes**, **28 Perícias** e **37 Condições** = **68 registros estruturais**) para permitir o uso imediato com qualquer *Arquivo Secreto*, mantendo bloqueados o arquivo PDF, o leitor de páginas, os demais 734 registros do Livro Base e os outros 9 livros até o envio do PDF ou Senha do Mestre.
- 🧹 **Padronização Visual & Eliminação de Botões Duplicados em Todas as Telas e Modais (`SOL-MEL-001`)**: Varredura completa nas 48 telas e modais do aplicativo eliminando controles redundantes e padronizando pontos únicos de ação: remoção de 7 botões locais `Manual`/`Regras` que duplicavam o `?` do cabeçalho global, ocultação do atalho da `G.L.I.T.C.H.` quando o Oráculo já está ativo, unificação de cabeçalhos/rodapés de modais (`CreateAgentModal`, `ItemEditorModal`, `ThreatCreatorModal`, `WeaponEditorModal`, `LevelUpModal`, `ProtectionModal`, `PdfViewerModal`, `PrintSheetModal`, `TableExportModal`, `CriticalModePromptModal`, `UserProfileModal`), centralização de **Temas**, **Backup JSON** e **Suporte** no modal de **Perfil do Usuário** e preservação integral dos botões `i` de pré-visualização para acessibilidade por mouse no PC.

### Detalhamento Técnico Consolidado
### ✨ Novas Funcionalidades (Features)
- **Alternância Compromisso com a Realidade (`roleplayMode: false` padrão) vs. Roleplay Livre (`roleplayMode: true`)** (`SOL-MEL-001`):
  - `src/types/ai.ts`: adiciona `roleplayMode` em `AiConfig` (padrão `false` em `DEFAULT_AI_CONFIG`), helper `isRoleplayCapablePersona` e metadados `roleplayQuickPrompts`, `roleplayWelcomeSubtitle` e `roleplayPlaceholder` para personas canônicas e Relíquias.
  - `src/services/ai/prompts/relicPrompts.ts`, `canonPrompts.ts`, `index.ts`: separa base compartilhada de lore expandida e variantes `*_ROLEPLAY_PROMPT`, mantendo `REGRA ABSOLUTA DE OURO` intacta quando `roleplayMode` está desativado.
  - `src/services/ai/AiKnowledgeRetrieval.ts` & `AiClient.ts`: adapta diretrizes do `systemPrompt`, temperatura (`>= 0.75` no roleplay) e supressão de citações automáticas de páginas durante diálogos situacionais.
  - `src/services/ai/AiOfflineEngine.ts`: sintetizador offline de diálogos in-character (`generateOfflineRoleplayResponse`) para conversas cotidianas, opiniões entre Relíquias, pactos, conflitos e filosofia sem mensagens de erro de busca mecânica.
  - `src/app/(tabs)/oracle.tsx` & `src/components/AiConfigModal.tsx`: exibe barra de alternância rápida `roleplay-mode-toggle` para Personas/Relíquias e `Switch` `config-roleplay-mode-switch` nas configurações.
- **Núcleo Essencial do Livro Base Liberado por Padrão (`SOL-MEL-001` / Exceção Controlada)**:
  - `src/types/compendium.ts`, `src/repositories/IDataRepository.ts`, `src/repositories/OfflineDataRepository.ts`: separa o acesso de dados (`isEntityUnlocked`, liberando exclusivamente `livro_base` + `class`/`skill`/`condition` = 68 entidades por padrão) do acesso ao livro/PDF (`isBookUnlocked`, `getBooks`, `getBookPage`, `searchInBookPages`, sem gravar `livro_base` no `unlockedBooksMap` nem afetar `CloudSyncManager`/`SmartMergeEngine`) e adiciona `unlockedEntityCount` / `hasDefaultUnlockedEntities` em `CatalogBookInfo`.
  - `src/app/(tabs)/index.tsx`, `src/app/entity/[id].tsx`, `src/app/(tabs)/oracle.tsx`: remove fallbacks que permitiam abrir o `PdfViewerModal` via `catalogBooks` ou `books[0]` para livros sem PDF enviado, exibe selo de fonte não clicável nos cards, card informativo `entity-locked-pdf-card` na tela de detalhe e filtro de origem incluindo `Livro Base (Núcleo)`.
  - `src/components/PdfUploadAccessModal.tsx`, `src/app/(tabs)/books.tsx`, `src/context/AppContext.tsx`: diferencia visualmente o estado `Núcleo Essencial Ativo • PDF Bloqueado` (68/802 itens ativos) e atualiza avisos de exclusão do PDF do Livro Base mantendo o núcleo ativo.
- **Varredura Geral e Eliminação de Botões/Controles Duplicados — Lotes 1 a 5 (`SOL-MEL-001`)**:
  - **Lote 1 (Cabeçalho Global & Navegação)**: `src/app/(tabs)/_layout.tsx` oculta o ícone `sparkles` quando `activeRouteName === 'oracle'` ou `'oracle'` está fixada; remove os 7 botões locais `Manual`/`Regras` duplicados em `index.tsx`, `characters.tsx`, `weapons.tsx`, `books.tsx`, `dice.tsx`, `favorites.tsx` e `master.tsx`; remove as barras locais de `Voltar`/`Cancelar` duplicadas do Stack Header em `src/app/entity/[id].tsx` e `src/app/entity/editor.tsx` mantendo seus botões locais de `Manual`.
  - **Lote 2 (Fichas, Compêndio, Armaria, Mestre e Mesa VTT)**: `src/app/(tabs)/characters.tsx` unifica a evolução de NEX em `+5% NEX (Assistido)`, oculta botões superiores de criação quando a lista está vazia, remove o botão manual `Gastar X PE` em rituais vinculados ao compêndio, remove `onPress` do container de habilidades/inventário (preservando `onLongPress` + botão `i`), condiciona `Recarregar` a itens com cargas zeradas (`qty > 0`) e remove `Abrir na Armaria` dos cards de ataque; `src/app/entity/[id].tsx` e `src/components/RecordPreviewModal.tsx` eliminam botões de PDF e chips de rolagem duplicados; `src/app/(tabs)/index.tsx`, `table.tsx`, `master.tsx` e `weapons.tsx` unificam ações de criação, exportação e limpeza de filtros.
  - **Lote 3 (Biblioteca PDF e IA G.L.I.T.C.H.)**: `src/app/(tabs)/books.tsx`, `src/components/PdfUploadAccessModal.tsx` e `src/components/PdfViewerModal.tsx` unificam gerenciamento de PDFs, botão `Bloquear`/`Excluir`, controles de fechar/maximizar/zoom (`0.5x–2.5x`, `A-/A+` restrito ao modo maximizado) e rodapés de páginas; `src/app/(tabs)/oracle.tsx`, `src/components/AiConfigModal.tsx` e `src/components/AiChatMessageItem.tsx` unificam o botão de configurações de IA, banner de voz STT, link de chave Gemini e filtragem de ações `open_book` já listadas nas citações.
  - **Lote 4 (Modais de Criação e Edição)**: `src/components/CreateAgentModal.tsx` separa `handleHardwareBack` (volta 1 etapa) do botão `×` (`handleCloseModal`, fecha em qualquer etapa); `src/components/ItemEditorModal.tsx` unifica o seletor de 2ª perícia e remove chips passivos duplicados da Etapa 6; `src/components/ThreatCreatorModal.tsx`, `WeaponEditorModal.tsx`, `LevelUpModal.tsx` e `ProtectionModal.tsx` eliminam botões `Salvar`/`Cancelar` duplicados de rodapé e condicionam a lista de poderes paranormais ao checkbox `Transcender`.
  - **Lote 5 (Perfil, Suporte, Favoritos e Modais Utilitários)**: `src/types/compendium.ts` inclui `'support'` em `DEFAULT_HIDDEN_TABS`; `src/components/UserProfileModal.tsx` e `src/app/(tabs)/favorites.tsx` centralizam Suporte, Temas e Backup JSON no Perfil do Usuário; `PrintSheetModal.tsx`, `CriticalModePromptModal.tsx`, `TableExportModal.tsx`, `UpdateNotificationModal.tsx`, `SupportCenterView.tsx` e `RecordImageExportModal.tsx` removem botões redundantes de fechamento e download.

### 🐛 Correções de Bugs (Fixes)
- **Múltiplas Armaduras e Proteções no Assistente de Proteções (`#ORD-83296E`)**:
  - `src/utils/protections.ts`: adiciona `calculateMultipleEquippedProtections`, `isProtectionInventoryEntry` e `resolveProtectionInventoryEntry` para somar Defesa/espaços, acumular RD (`Geral` somada e físicas/elementais por máximo), preservar penalidade `-5` de Proteção Pesada e recuperar Defesa/RD de armaduras customizadas no inventário.
  - `src/components/ProtectionModal.tsx`: permite guardar a proteção configurada na lista da ficha (`btn-add-extra-protection`), criar novas armaduras em sequência, sincronizar todas as proteções existentes no inventário, alternar cada slot entre `Ativa na Defesa` e `Na Mochila`, e calcular o resumo combinado em tempo real.
  - `src/app/(tabs)/characters.tsx`: atualiza `handleToggleEquipItem` e `handleApplyProtections` para recalcular Defesa, descrição e RD considerando todas as proteções marcadas como equipadas, evitando duplicação com `sourceInventoryId`.
- **Central de Suporte, Envio de Melhorias ao Discord e Compatibilidade Android APK (`SOL-ERR-002`)**:
  - `src/services/support/types.ts` & `src/services/support/SupportService.ts`: adiciona timeout compatível com Hermes (`AbortController`), captura de `remoteStatusCode`/`remoteError` e `routedChannel` (`errors`/`improvements`/`default`), método `resubmitLocalTicket` sem duplicar histórico e truncamento seguro de `buildGitHubIssueUrl`.
  - `supabase/functions/support-webhook/index.ts`: exporta handlers testáveis (`resolveSupportWebhookTarget`, `buildDiscordSupportPayload`, `handleSupportWebhookRequest`), valida payload/assinatura antes de contabilizar rate limit por IP (aumentado para 5/10min), evita fields vazios no embed do Discord e retorna `routedChannel` no JSON.
  - `src/components/SupportCenterView.tsx`: corrige `handleOpenDiscord` no Android para não chamar `Share.share` antes de `Linking.openURL`, exibe feedback claro quando links externos falharem, preserva rascunho em falhas com botão `Reenviar` (`support-retry-ticket-*`), diferencia rótulo do botão principal por categoria, remove o obsoleto Painel do Desenvolvedor (movendo `Exportar JSON` para o cabeçalho de `Meus Relatos Enviados`) e atualiza o banner de transparência (`#erros` e `#melhorias`).
  - `src/components/UserProfileModal.tsx` & `src/data/manualData.ts`: oculta o botão `Salvar Informações` no rodapé quando `activeTab === 'suporte'` e atualiza o guia da Central de Suporte no Manual.
- **Impressão PDF & Ficha Ativa — Vestimentas Duplas e Bônus Extras (`SOL-ERR-001` / `SOL-ERR-002`)**:
  - `src/utils/inventorySkills.ts`: exporta `CANONICAL_SKILL_NAMES`, `resolveCanonicalSkillName` e `extractPassiveItemSkillsFromText`; passa a considerar itens ativos quando `item.equipped !== false`, suporta valores multi-perícia (`Religião e Vontade`), fallback textual para itens como `Amuleto Sagrado`, `customModifications` e maldições de proteções equipadas (`Sombria` +5 Furtividade, `Lépida` +10 Atletismo).
  - `src/utils/inventoryItems.ts` & `src/components/ItemEditorModal.tsx`: adiciona template oficial do `Amuleto Sagrado` (Sobrevivendo ao Horror p. 40-41), reconhecimento de `"item vestido"` como vestimenta, propagação de `secondarySkill` / `secondaryBonus`, seletor direto de `Segunda Perícia (Opcional • Função Adicional)` e soma em `InventoryMechanicsSummary` de maldições de acessórios (`Vitalidade` +15 PV, `Esforço Adicional` +5 PE, `Defesa` +5, `Potência` +1 DT, `Destreza` +1 AGI, `Pujança` +1 FOR, `Sagacidade` +1 INT, `Carisma` +1 PRE, `Disposição` +1 VIG, `Escudo Mental`, `Proteção Elemental`), resistências de itens (`Jaqueta de Veríssimo`, `Joias da Mente`, `Traje de Mergulho`, `Traje Espacial`, `Escudo Balístico LED`), deslocamento (`Tênis Lépidos` +3m, `Chispa` +9m) e redução `0,5 ➔ 0,25` espaço quando `Inventário Organizado` está ativo.
  - `src/utils/progression.ts`: amplia `CharacterVitalsOptions`, `calculateMaxStats` (`defenseBonusFromPowers`) e `detectVitalsModifiers` para cobrir `Adaptação Climática`, `Reflexos Defensivos`, `Precognição`, `Visão do Oculto`, `Espreitar da Besta` (e Afinidade Sangue), `Sensitivo`, `Policial (Patrulha)`, `Especialista em Proteção Leve`, `Muito Sorrateiro` (+3 Furtividade) e `Tropa de Choque (Casca Grossa)` via `trackId`; exporta `extractPassiveAbilitySkillAndDefenseBonuses` (`PassiveAbilityBonusesResult`, incluindo `Diplomata`, `Profetizado`, `Iniciativa Aprimorada`, `Gatuno`, `O Sorriso`, `Ser Escarificado`, carga de `Inventário Organizado` e `Muambeiro/Mascate`, deslocamento de `Atlético` e `Correria Desesperada`, limite de crédito de `Magnata` e resistências de `Resistir a Elemento`) e `mergePassiveSkillBonus`.
  - `src/utils/sheetPrinter.ts` & `src/components/PrintSheetModal.tsx`: exporta `resolveSheetPrintSkillsAndStats` consolidando atributos efetivos, vitais (incluindo bônus de poderes/origens não recalculados previamente na ficha base), proteções/resistências deduplicadas, deslocamento, limite de crédito, carga, bônus de vestimentas/itens, poderes/origens/trilhas, maldições e Forma Suprema da Máscara sem dupla contagem; atualiza a geração HTML (`Livro Base` e `Sobrevivendo ao Horror`) e a pré-visualização mobile do `PrintSheetModal`.
  - `src/app/(tabs)/characters.tsx`: aplica `mergePassiveSkillBonus` e atributos efetivos de itens em tempo real nas linhas de perícias, **Iniciativa**, **Morrendo** (`Fortitude`), **Enlouquecendo** (`Vontade`) e reações (**Esquiva**, **Bloqueio RD** com `+VIG` de `Casca Grossa`, **Contra-ataque**); aplica bônus passivos de Defesa, Carga (`Inventário Organizado` / `Muambeiro`) e DT de itens na ficha; atualiza `handleRecalculateStats` e `applyPickerItem` (`origin`, `class`, `track` e `link_compendium`).

### 🧪 Testes Automatizados
- `tests/ai.test.ts` e `tests/frontendOracle.test.tsx`: cobertura adicionada para padrão `roleplayMode: false`, helper `isRoleplayCapablePersona`, prompts e RAG em modo Roleplay Livre, respostas situacionais offline e alternância na UI do `OracleScreen` e `AiConfigModal` (113 testes de IA/Oráculo/E2E/Android aprovados).
- `tests/defenseProtections.test.ts`, `tests/rulesProtections.test.ts`, `tests/supportTicketsRegressions.test.tsx`, `npm run typecheck`, `npm run test:front` (255 testes) e `npm run test:rules` (153 testes): 100% aprovados cobrindo soma multi-armadura, preservação de RD customizada e alternância Ativa vs. Na Mochila no `ProtectionModal`.
- `tests/supportService.test.ts`, `tests/frontendSupport.test.tsx`, `tests/discordRequests.test.ts`, `tests/supportAndUpdates.test.ts` e `npm run test:all` (**987/987** testes em **221** suítes + `test:db` **10** livros / **1.708** entidades): 100% aprovados cobrindo todas as 4 categorias, erros HTTP `429`/`403`/`502`/`503`, reenvio local, os 6 botões de contato direto, os 3 botões alternativos, Android `handleOpenDiscord`, `UserProfileModal` e integração ponta a ponta com a Edge Function `support-webhook`.
- `tests/rulesInventorySkills.test.ts` e `tests/sheetPrinter.test.ts`: novos testes para vestimentas de 2 perícias (`Amuleto Sagrado` e `Função Adicional`), acúmulo em `Outros` / `BÔNUS` (`+4` Outros / `9` total), maldições (`Sombria`, `Lépida`, `Vitalidade`, `Esforço Adicional`, `Defesa`, `Potência`, `Destreza`, `Pujança`, `Sagacidade`, `Carisma`, `Disposição`, `Escudo Mental`, custom SAN), poderes/origens/trilhas (`Vontade Inabalável`, `Reflexos Defensivos`, `Policial`, `Especialista em Proteção Leve` condicional, `Muito Sorrateiro`, `Tropa de Choque / Casca Grossa`, `Inventário Organizado`, `Muambeiro`, `Atlético`, `Magnata`, `Resistir a Elemento`, `Vítima`), itens especiais (`Jaqueta de Veríssimo`, `Tênis Lépidos`) e Forma Suprema da Máscara; validado em `npm run typecheck` e suíte direcionada (`151/151`).
- `tests/pdfAccessAndUnlock.test.tsx` e `tests/deletePdfBook.test.tsx`: atualizados e ampliados validando que apenas as 68 entidades essenciais do Livro Base (3 classes, 28 perícias e 37 condições) vêm ativas por padrão, que `getBooks()`, `getBookPage()`, `searchInBookPages()` e botões/leitor de PDF seguem bloqueados sem upload, e que excluir o PDF do Livro Base mantém o núcleo essencial ativo bloqueando o leitor.
- `tests/uiDeduplicationRegression.test.tsx` e atualização de 10 suítes de frontend/navegação (`tabNavigation.test.ts`, `frontendFavorites.test.tsx`, `frontendBooks.test.tsx`, `frontendDice.test.tsx`, `frontendWeapons.test.tsx`, `frontendSupport.test.tsx`, `frontendUpdateNotification.test.tsx`, `levelUpModal.test.tsx`, `recordPreviewModal.test.tsx`, `frontendOracle.test.tsx`): **1.002/1.002** testes aprovados em **223** suítes (`npm run test:all`) + `test:db` (**10** livros / **1.708** entidades).

### 🎬 Docs / Tooling & Vídeo Promocional Multiplataforma *(sem impacto na versão do app)*
- `video/src/components/DesktopFrame.tsx`, `video/src/Promo.tsx`, `video/src/copy.ts`, `video/src/components/EndCard.tsx`: evolui o projeto Remotion para alternar cenas entre **Celular (Android APK)** (Home, Fichas de Agentes, Rolador de Dados) e **PC (Desktop PWA Standalone widescreen)** (Acervo de Livros/PDF.js, Central do Mestre & Mesa VTT, G.L.I.T.C.H. Paranormal), além de **Duo Showcase (PC + Celular juntos)** na `Thumbnail` e CTA atualizado para Android & PC no GitHub Releases.
- `video/LEGENDAS_POSTS.md`, `video/README.md`, `docs/PLANO_VIDEO_PROMOCIONAL.md`: legendas para LinkedIn, Discord, Reels/TikTok/Shorts e X atualizadas com suporte Desktop Web/PWA e documentação do pipeline híbrido renderizado em `16:9`, `9:16`, `Discord (< 10 MB)` e `thumbnail.png`.

---

## 🚀 Release v1.7.0-beta.1 (2026-11-20)

### Resumo de Usuário (GitHub Release Notes)
* **Aplicativo para PC (Web App + PWA Instalável Offline — `SOL-MEL-001`)**:
  * O Ordo Companion agora pode ser instalado e executado como aplicativo standalone no computador (Windows, macOS e Linux) via Chrome/Edge com suporte offline (Service Worker + manifesto PWA), atualização direta pelo modal de novidades (`Atualizar Aplicativo no PC`), botão de instalação no Perfil e exportação/importação direta de arquivos `.json` de backup no disco.
* **Central de Suporte com Filas Separadas (Erros vs. Melhorias)**:
  * Chamados enviados pelo aplicativo (incluindo APK Android via Proxy Seguro Supabase ou Discord Webhook) agora identificam a fila de triagem (`🐛 ERROS` para bugs/erros de regra vs. `💡 MELHORIAS` para sugestões) e suportam roteamento automático para canais distintos no Discord (`#erros` e `#melhorias`), com fallback seguro para o webhook geral.
* **Login Google Drive OAuth (Android & PC/Web) + Política de Privacidade & Termos (`SOL-ERR-001`)**:
  * Suporte ao scheme reverso oficial do Google no Android APK, páginas estáticas de callback `/oauthredirect` para Web/PC, mensagens claras para erros OAuth (403/400) com painel de diagnóstico copiável na aba Nuvem e publicação oficial de Política de Privacidade e Termos de Serviço.

### Detalhamento Técnico Consolidado
### ✨ Novas Funcionalidades (Features)
- **Aplicativo para PC via Web App & PWA Instalável Offline (`SOL-MEL-001`)**:
  - Adicionados `public/manifest.json`, `public/sw.js` (Network-First em navegação e Stale-While-Revalidate em assets estáticos, preservando PDFs no IndexedDB), ícones `public/favicon.png` e `public/icon.png`, e tags PWA + registro de `beforeinstallprompt` / Service Worker em `src/app/+html.tsx` e `app.json` (`expo.web` standalone mantendo `expo.android` intacto).
  - Criado utilitário `src/utils/desktopPwa.ts` 100% isolado de APIs web no Hermes (`Platform.OS === 'web'`) para instalação PWA desktop e download/importação de arquivos `.json` no computador.
  - Adicionado suporte a atualização direta no PC (`UpdateCheckerService.applyWebOrDesktopUpdate`, `webUrl` em `src/services/updates/types.ts` e botão `Atualizar Aplicativo no PC` em `UpdateNotificationModal.tsx`).
  - Integrado botão de instalação PWA no PC (e card informativo no Android) além de `Baixar .JSON no PC` / `Abrir Arquivo .JSON do PC` em `UserProfileModal.tsx`, scripts `build:web` / `build:pc` em `package.json` e seção PC em `scripts/create_release.js`.
- **Especialista Web/Desktop PWA (`web-desktop-guardian`) & UI/UX Multiplataforma (`mobile-ui-expert`)**:
  - Criada a skill `.agents/skills/web-desktop-audit/SKILL.md` e registrado o agente `💻 web-desktop-guardian` em `GEMINI.md` (Padrão 7), `data/request_triage_questions.json`, `request-triage` e `screenshot-bug-triage`.
  - Atualizado o agente `📱 mobile-ui-expert` e `.agents/skills/mobile-ui-audit/SKILL.md` para auditar UI/UX multiplataforma com contraste em Tema Claro e Tema Escuro, mobile compacto (`360px` / paisagem), tablet (`2 colunas`) e Desktop PC (`1024px–1920px+` com `maxWidth` e janela PWA redimensionável).
- **Central de Solicitações & Triagem Crítica (`request-triage`, `docs/SOLICITACOES.md`)**:
  - Criada a Fonte Única da Verdade (SSOT) das perguntas de avaliação crítica em `data/request_triage_questions.json` (permitindo adicionar, editar ou desativar perguntas em um único arquivo).
  - Criado o leitor incremental do Discord `scripts/discord_requests.js` (`npm run requests:fetch`, `requests:ack`, `requests:test`, `requests:questions`) com suporte a canais de texto, canais de fórum e embeds da Central de Suporte, separando estritamente **🐛 Erros** e **💡 Melhorias** e evitando repetições via `docs/.discord_requests_state.json`.
  - Criada a skill `.agents/skills/request-triage/SKILL.md` e integrado o Padrão 6 em `GEMINI.md` exigindo postura crítica ("Anti-Sim-Senhor"), parecer dos agentes especializados (`rpg-rules-expert`, `mobile-ui-expert`, `android-apk-guardian`, `sync-offline-guardian`, `glitch-prompt-engineer`, `data-pipeline-architect`) e aprovação via questionário interativo (`ask_question`) tanto para demandas do Discord quanto diretas no chat.
- **Roteamento Separado no App & Compatibilidade APK (`SupportService.ts`, `SupportCenterView.tsx`, `support-webhook/index.ts`)**:
  - Adicionado suporte a Webhooks específicos por fila (`errors` vs. `improvements`) em `SupportService` (com persistência ofuscada `obf:v1:...` no `AsyncStorage` compatível com Hermes Android APK), no Proxy Seguro do Supabase (`DISCORD_BUGS_WEBHOOK_URL`, `DISCORD_SUGGESTIONS_WEBHOOK_URL`) e no painel de desenvolvedor do `SupportCenterView.tsx`.

### 🐛 Correções de Bugs (Fixes)
- **Instalação PWA Desktop no Build Estático Web/PC (`public/index.html`, `public/icon-512.png`, `public/manifest.json`, `public/sw.js`, `desktopPwa.ts`)**:
  - Criado template `public/index.html` com placeholders Expo (`output: "single"`), já que o `expo export -p web` em modo `single` ignorava `src/app/+html.tsx`, garantindo que `dist/index.html` inclua `<link rel="manifest">`, listener `beforeinstallprompt` e registro de `/sw.js`.
  - Gerado ícone real `public/icon-512.png` (`512x512`) e separadas as entradas `"any"` e `"maskable"` com dimensões exatas em `public/manifest.json`, além de instruções atualizadas para Chrome (`⋮ ➔ Transmitir, salvar e compartilhar ➔ Instalar página como app...`) e Edge.
- **Login Google OAuth no Android APK & Web/PC Estático (`GoogleDriveService.ts`, `UserProfileModal.tsx`, `AndroidManifest.xml`, `app.json`, `public/oauthredirect*`, `public/sw.js`)**:
  - Registrado o scheme reverso oficial do Client ID Android (`com.googleusercontent.apps.556485656355-grsjjk5ol3keimcnn905f5vrd7lk0jos`) no `AndroidManifest.xml` e `app.json` (`intentFilters`), além de suporte a `showInRecents: true` no Custom Tabs (`promptAsync`).
  - Implementado seletor persistido de modo de redirecionamento (`custom_scheme` vs. `reverse_client_id`), tradução clara de erros OAuth do Google (`access_denied` / modo Teste 403, `redirect_uri_mismatch` / `invalid_request` 400, `disallowed_useragent`, `org_internal`) e painel colapsável de solução e diagnóstico copiável na aba Nuvem do `UserProfileModal.tsx` (com instruções e controles adaptados para Android vs. Web/PC).
  - Criadas páginas estáticas de callback OAuth (`public/oauthredirect.html` e `public/oauthredirect/index.html`) compatíveis com `expo-web-browser` (`ExpoWebBrowserRedirectHandle`, `ExpoWebBrowser_OriginUrl_`, `postMessage`) evitando HTTP 404 em servidores estáticos (`localhost:3000`, GitHub Pages) e adicionado bypass de `/oauthredirect` + fallback SPA em `public/sw.js`.
- **Blindagem Pré-Release, SemVer Beta & Build Web/PC Seguro (`UpdateCheckerService.ts`, `scripts/build_web_pc.js`, `public/index.html`, `AndroidManifest.xml`, `scripts/create_release.js`, `.github/workflows/release-apk.yml`, `tests/frontendOracle.test.tsx`)**:
  - Corrigido `compareSemVer` em `UpdateCheckerService.ts` para comparar sufixos `-beta.N` / `-rc.N` quando ambos os lados possuem pré-lançamento, preservando compatibilidade com versões sem sufixo.
  - Criado `scripts/build_web_pc.js` para `npm run build:web` e `npm run build:pc`: remove `dist/pdfs/` (~764 MB de PDFs locais protegidos) antes de hospedar, valida artefatos PWA + `/oauthredirect` e alerta se `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPPORT_PROXY_URL` estiverem ausentes.
  - Atualizado `public/index.html` (`http-equiv`, `viewport-fit=cover`, `overscroll-behavior-y: none`, variáveis safe-area e scrollbars discretas para Desktop) e adicionado `android:usesCleartextTraffic="true"` em `<application>` no `android/app/src/main/AndroidManifest.xml` para builds release.
  - Adicionada trava de working tree limpa em `scripts/create_release.js` (com `--allow-dirty` opcional) e preservadas as notas completas de `docs/RELEASE_NOTES.md` (Android + PC/Web PWA) no workflow `.github/workflows/release-apk.yml`.
  - Eliminada condição de corrida no teste de ditado nativo em `tests/frontendOracle.test.tsx`.

### 🧪 Testes Automatizados
- Adicionada suíte `tests/desktopPwaSupport.test.ts` (9 testes validando manifesto PWA, Service Worker offline, tags HTML/`app.json`, blindagem no runtime Android Hermes, instalação PWA, download de backup `.json`, `applyWebOrDesktopUpdate`, `UpdateNotificationModal`, `UserProfileModal`, registro dos especialistas `web-desktop-guardian`/`mobile-ui-expert` e sanitização/validação do `scripts/build_web_pc.js`).
- Adicionada suíte `tests/discordRequests.test.ts` (5 testes cobrindo SSOT em `data/request_triage_questions.json`, classificação separada Erros vs. Melhorias, cursor incremental com BigInt Snowflake e roteamento de webhooks com compatibilidade Hermes APK).
- Expandida suíte `tests/googleDriveService.test.ts` cobrindo `getReverseClientIdScheme`, alternância e persistência de `setRedirectMode` no Android, `formatGoogleOAuthError`, `getOAuthDiagnostics` e páginas `/oauthredirect`.
- Expandida suíte `tests/updateChecker.test.ts` cobrindo comparação SemVer de versões `-beta.N` e `-rc.N`.
- Validação completa pós-edição via `npm run test:all` (`tsc --noEmit` + `tsx --test` + `npm run test:db`), `npm run build:pc` (bundle `dist/` sem `dist/pdfs/`) e `npx expo export --platform android`.

---

## 🚀 Release v1.6.0-beta.1 (2026-11-20)

### Resumo de Usuário (GitHub Release Notes)
* **Criador Completo de Ameaças Estilo C.R.I.S. (`#ORD-913969`)**:
  * Novo `ThreatCreatorModal` acessível tanto pela **Aba do Mestre** (campanhas) quanto pelo botão **Criar Ameaça (C.R.I.S.)** na tela inicial do **Compêndio**.
  * Presets automáticos de **VD 20 a 400** (PV, Defesa, Resistências Fort/Ref/Von, Atributos, Presença Perturbadora com imunidade canônica até VD 340, Ataque, Dano e RD), ataques e habilidades estruturadas com rolagem rápida em 1 toque (incluindo margem de ameaça crítica na rolagem de ataque), Enigma de Medo e opção de exportação ao Compêndio.
* **Mascarados & Forma Suprema (`#ORD-33762V` — Arquivos Secretos #02 p. 47, 94-97)**:
  * Novo painel interativo **Máscara & Forma Suprema** na ficha do agente com ativação (`-6 SAN`, `+20 PV`, `+10 PE`, `+10 Defesa`), contador e manutenção por rodada (`-2 SAN` com alerta ao zerar SAN/entrar em Morrendo), suporte a `+5` em testes/ataques/iniciativa/reações/atributos e DT de rituais, `+2d` de dano em armas (sem multiplicar no crítico) e rituais, além da opção **Discente/Verdadeiro Livre**.
  * Novo filtro **Mascarados & Aliados** no seletor do Compêndio da ficha.
* **Maldições para Proteções & Acessórios, Armaria Expandida & Compêndio (`#ORD-5322T7`, `#ORD-4017YV`, `#ORD-4662K3`)**:
  * Suporte completo às **10 Maldições Oficiais de Proteções & Escudos** e **13 Maldições Oficiais de Acessórios** em `ProtectionModal`, `ItemEditorModal` e **Armaria**, com progressão canônica (`+II` na 1ª maldição, `+I` nas seguintes) e bloqueio automático de elementos opressores (*Sangue ↔ Conhecimento ↔ Energia ↔ Morte*) inclusive contra o elemento base do item.
  * Sub-aba na **Armaria** expandida para **Proteções & Itens** com atalhos rápidos (`+ Proteção`, `+ Vestimenta`, `+ Utensílio`, `+ Item Geral`), escolha de proteções equipáveis múltiplas (`replaceExisting=false`) no `ProtectionModal`, recálculo automático de Defesa/RD ao equipar/desequipar no inventário e respeito estrito a `appliesTo` em Itens Gerais.
* **Correções de Regras na Evolução Assistida & Auditoria Mobile/APK (`#ORD-5322T7`)**:
  * Isolamento estrito de aumentos de atributo (somente 20/50/80/95%), promoções de perícias no NEX 35%/70% restritas a perícias já treinadas em degraus de `+5`, cota canônica `2 + Int` no Grau de Treinamento de Combatente Veterano, detecção de *Transcender* como Poder Paranormal, isolamento completo do modo *"Não aumentar NEX"* e limite de PE por rodada (`getPeRoundLimit`).
  * Auditoria completa de **UI Mobile/Web (360px & tema claro)** e **Android APK**: `BackHandler` exclusivo no Android e isolamento de `popstate` Web quando modais estão abertos, `onRequestClose`/`statusBarTranslucent`/`KeyboardAvoidingView` em modais, `keyboardShouldPersistTaps="handled"` em listas/modais e contrastes por tokens do tema.
* **Depósito de Itens & Importação do Compêndio na Ficha e na Armaria**:
  * Nova sub-aba dentro da tela **Armaria** funcionando como catálogo compartilhado entre todos os agentes e sincronizado offline, via Google Drive e Supabase, com botão **Compêndio / Importar do Compêndio** para trazer itens e itens amaldiçoados existentes com 1 toque.
  * Três fluxos diretos na aba **Inventário** do agente: **Novo Item**, **Do Depósito** (com escolha entre **Vincular / Usar o Mesmo** ou **Duplicar**) e **Do Compêndio** (158 itens curados entre comuns, paranormais e 60 itens amaldiçoados com atalho `+ Depósito`).
* **Editor Unificado e Modificações Oficiais de Acessórios**:
  * Novo `ItemEditorModal` com seleção opcional de base do Compêndio, tipos/subcategorias de equipamento, espaços decimais (`0,5`) ou nulos (`0`), cargas/usos, melhorias caseiras e modificações oficiais de acessórios (*Aprimorado*, *Discreto*, *Função Adicional* com 2º Aprimorado, *Instrumental*).
* **Mecânicas Interativas de Itens & Status Temporários**:
  * Botão **Usar / Ativar / Rolar** direto nos cards do inventário com suporte a cura de PV/PE/Sanidade, rolagem de dano/explosivos com cálculo automático de **DT** (`10 + PE/rodada + atributo`), gasto de PE e habilidades de perícias.
  * Itens de cura e pontos temporários oferecem escolha rápida **"Aplicar em Mim"** vs **"Aplicar em Aliado (Apenas Rolar)"**, além de badges exclusivos de **PV Temp.** e **PE Temp.** no Status Vital com absorção automática ao sofrer dano/gasto.
  * Consumíveis esgotados permanecem no inventário com badge **`0 usos`** e botão **Usar** bloqueado para preservar registro, oferecendo atalho rápido de **Recarregar / Repor**.
  * Bônus passivos automáticos aplicados quando equipados: carga máxima expandida (*Mochila Militar*), RD adicional de bloqueio (*Braçadeira Reforçada*) e bônus fixos em perícias.

### Detalhamento Técnico Consolidado
### ✨ Novas Funcionalidades (Features)
- **Modelagem, Catálogo Curado e Regras (`src/types/compendium.ts`, `src/utils/inventoryItems.ts`, `src/utils/inventorySkills.ts`, `src/utils/protections.ts`, `src/utils/damageModifiers.ts`, `src/utils/progression.ts`)**: `CharacterMaskConfig`, `ThreatAttackAction`/`ThreatAbilityAction` e campos estruturados de `CampaignMonster`/`CompendiumEntity`; `OFFICIAL_PROTECTION_CURSES` (10), `OFFICIAL_ACCESSORY_CURSES` (13), `areElementsIncompatible`, `calculateCurseCategoryIncrease`, suporte a escudo com `Reforçada` e `shieldCurses`; `+2d` da Forma Suprema sem multiplicar no crítico e bônus/dispensa em rituais; cota `2 + Int` em Combatente Veterano.
- **Criador de Ameaças & Rolagem (`ThreatCreatorModal.tsx`, `src/utils/dice.ts`, `src/context/AppContext.tsx`, `master.tsx`, `index.tsx`, `entity/editor.tsx`, `entity/[id].tsx`, `RecordPreviewModal.tsx`)**: Presets de VD 20–400 com `parseAttr` preservando `0`, geração/edição completa estilo C.R.I.S., inspeção unificada no `RecordPreviewModal` (correção de Defesa duplicada em personagens) e suporte a margem crítica opcional no `rollFormula`.
- **Persistência & Sincronização Híbrida (`IDataRepository.ts`, `OfflineDataRepository.ts`, `SmartMergeEngine.ts`, `AppContext.tsx`)**: Persistência local de `customItems`, `deletedCustomItemIds`, ameaças criadas exportáveis para o compêndio, merge LWW multi-dispositivo (Google Drive / Supabase) e propagação automática de edições para itens vinculados (`shared`).
- **Interface Mobile/Web & Compatibilidade Android APK (`ProtectionModal.tsx`, `ItemEditorModal.tsx`, `LevelUpModal.tsx`, `characters.tsx`, `master.tsx`, `weapons.tsx`, `sheetPrinter.ts`)**: Auditoria completa de 360px, temas claros (`colors.elements.*`), `KeyboardAvoidingView`, `SafeAreaView` insets em modais translúcidos, `BackHandler` isolado no Android, proteção contra stack exploit da Forma Suprema, recálculo automático de proteção/Defesa ao equipar/desequipar itens e correções de evolução assistida (`doNotIncreaseNex`, promoções treinadas `+5`, `Transcender`).

### 🧪 Testes Automatizados
- `npm run test:all` aprovado com **0 falhas**:
  - `npm run typecheck`: `tsc --noEmit` sem erros.
  - `npm run test`: **946** testes passando em **218** suítes (incluindo novas suítes `tests/supportTicketsRegressions.test.tsx` e `tests/threatCreator.test.tsx`, além de cobertura atualizada em `tests/damageModifiers.test.ts`, `tests/progression.test.ts`, `tests/rulesProtections.test.ts` e `tests/inventoryItems.test.ts`).
  - `npm run test:db`: 10 livros e **1.708** entidades verificadas com sucesso.

---

## 🚀 Release v1.5.1-beta.1 (2026-11-14)

### Resumo de Usuário (GitHub Release Notes)
* **Dano Dinâmico por Agente, Preparação de Golpe Tático e Conjuração de Rituais**:
  * Rolagens e cards de ataque agora calculam automaticamente os modificadores do **agente** sem alterar armas compartilhadas da Armaria: atributo correto (`FOR`, `AGI` em armas ágeis/Artista Marcial, `FOR+AGI` em Arco Composto com `Tiro Certeiro`, `INT` em fuzis com `Mira de Elite`), passos extras (`Golpe Pesado`, `Calibre Grosso`, `Máquina de Matar`) e bônus de origens/poderes (`Para Bellum`, `Mão Pesada`, `Ferramenta de Trabalho`, `Balística Avançada`, `Ninja Urbano`).
  * Novo botão **Preparar Golpe Tático** para ativar gastos de PE e buffs em tempo real (`Ataque Especial`, `Potência Máxima`, `Ataque Furtivo`, `Assassinar`, `Destruidor`, `Rajada`, `Amaldiçoar Arma`, `Ódio Incontrolável`, `Chamas do Caos`), com alertas de limite de PE/turno e dedução automática de PE ao rolar, respeitando estritamente o que multiplica no crítico (apenas dados base + `Lancinante`).
  * A aba **Habilidades & Rituais** passa a exibir a **DT** dinâmica, badges de poderes (`Ritual Potente` +INT, `Ritual Intenso` +PRE, catalisadores e `Cajado da Cruz de Sangue`), seletor de círculo (**Padrão**, **Discente**, **Verdadeiro**) e o botão direto **Conjurar & Rolar** com gasto automático de PE.
* **Armas Unificadas entre Agentes e Armaria**:
  * Toda arma de Agente agora é uma arma completa da Armaria (e vice-versa). Tocar em **Editar** ou **Nova Arma** na ficha do Agente abre o mesmo editor completo com arma base, modificações oficiais, maldições e munição.
  * Ao importar ou equipar uma arma da Armaria no Agente, agora é possível escolher entre **Usar a Mesma (Vinculada)** — onde qualquer alteração replica automaticamente para todos os vínculos — ou **Duplicar**, criando uma cópia independente na Armaria com o nome do agente naquele momento (`Nome (Agente)`).
  * Remoções seguras: excluir uma arma no Agente pergunta se deseja remover apenas da ficha ou também da Armaria; excluir na Armaria alerta sobre agentes vinculados antes de confirmar.
* **Botão `Crítico Máx` Sempre Disponível e Cálculo de Crítico Corrigido**:
  * O botão **Crítico Máx** agora aparece sempre junto aos ataques e armas (na Ficha de Agentes, na Armaria, no modal de inspeção e no `DiceToast`), sem depender de configuração oculta.
  * Removida a opção incorreta "Crítico Cheio" das configurações de usuário; o Perfil agora mantém os 3 modos válidos: **Multiplica Dados (Padrão)**, **Multiplica Resultado** e **Perguntar Sempre**.
  * No modo **Multiplica Resultado**, o multiplicador passa a incidir apenas sobre os dados rolados da arma, preservando bônus fixos sem multiplicá-los (ex.: `1d4+2` em `x2` → `(1d4 × 2) + 2`).
* **Importação em Lote de PDFs Mais Segura e Sem Travamentos por Memória**:
  * Aprimorado o envio de múltiplos arquivos PDF de uma só vez no celular, movendo os arquivos temporários diretamente no armazenamento do aparelho sem duplicação em disco e exibindo o progresso por arquivo.
  * Bloqueada qualquer tentativa acidental de download/leitura integral de PDFs em memória RAM no Android (`arrayBuffer`), prevenindo crashes por falta de memória (`OutOfMemoryError`) em livros grandes como *Sobrevivendo ao Horror* (~84 MB).
* **Imagens dos Cards Mais Compactas e Sem Estouro da Moldura**:
  * Corrigidas as caixas de estatísticas que ultrapassavam a borda do card e textos que ocupavam só metade da largura; valores longos agora são abreviados com reticências.
  * A altura da imagem passa a se ajustar ao conteúdo (sem grandes áreas vazias), e a resolução padrão foi otimizada para 800px de largura, gerando arquivos bem menores para Discord/WhatsApp.
* **Exportação e Compartilhamento de Cards em PNG Corrigidos no Android**:
  * Corrigido o erro `Property 'Buffer' doesn't exist` ao baixar ou compartilhar cards no celular, utilizando captura nativa real em PNG (`react-native-view-shot`) com salvamento direto via seletor de pastas do Android ou compartilhamento via `expo-sharing`.
  * Removido o botão de formato `SVG` da barra inferior do gerador de imagens, mantendo os botões diretos **Copiar**, **Compartilhar** e **Baixar**.

* **Reconhecimento de Voz Nativo (Microfone) no G.L.I.T.C.H.**:
  * Ativado o ditado direto pelo botão de microfone no Android e iOS via `expo-speech-recognition`, com solicitação automática de permissão de microfone, transcrição em tempo real e preservação de texto já digitado.
* **Maior Estabilidade Offline no APK Android (Chaves e PDFs)**:
  * Eliminadas falhas silenciosas e potenciais travamentos no Android ao decodificar segredos internos (`.env`), validar senha mestre de livros e extrair metadados/páginas de PDFs offline sem depender de APIs Web/Node ausentes no motor Hermes.
* **Compêndio Completo dos Mascarados, Agentes e Hexatombe (*Arquivos Secretos #02*) e Itens no Inventário**:
  * Corrigida a extração de *Arquivos Secretos #02* (além de aliados e armas de `#06` e `#09` e correção de VD do *Felino-infernal*), restaurando todos os **itens amaldiçoados dos Mascarados** (`Manoplas do Colosso`, `Elmo do Colosso`, `Machado do Mutilador`, `Punhal X`, `Sniper Fantasma`, `A Antena`, `Faca Predadora`), `Catalisador Sofisticado e Horrorizado`, a habilidade de arma `Acoplável`, os 10 recursos de sobrevivência do Hexatombe, os 11 aliados inline, os poderes gerais/de classe e os 5 **Poderes de Intenção**.
  * Armas amaldiçoadas com estatísticas de combate (incluindo `Manoplas do Colosso`, `Punhos Enraivecidos`, `Arcabuz dos Moretti`, `A Primeira Adaga`, `Sniper Fantasma`, etc.) agora aparecem também no filtro **Armas** do Compêndio, na **Armaria** e no seletor de ataques da Ficha, além de a aba **Inventário** da Ficha ganhar o botão **`Do Compêndio`** para adicionar itens diretamente.

### Detalhamento Técnico Consolidado
### ✨ Novas Funcionalidades (Features)
- **`src/utils/damageModifiers.ts`, `src/types/compendium.ts` e `src/utils/dice.ts`**: Criado o motor puro e compatível com Hermes (sem lookbehinds ou globais Web) de resolução dinâmica de dano por agente (`detectAgentDamageModifiers`, `resolveAgentAttackDamage`, `resolveAgentRitualDamage`, `extractRitualDiceFormula`, `getAtaqueEspecialBonus`), mantendo desacoplamento estrito da `CustomWeapon` compartilhada na Armaria (`linkMode: 'shared'`) e estendendo `rollWeaponDamage`/`WeaponAttackContext` para aceitar `normalFormula` e `criticalFormula` resolvidos.
- **`src/components/AttackPreparationModal.tsx`, `src/app/(tabs)/characters.tsx`, `src/components/RecordPreviewModal.tsx`, `src/components/DiceToast.tsx` e `src/types/recordPreview.ts`**: Implementado o modal `AttackPreparationModal` (com `BackHandler`, `onRequestClose`, alocação de `Ataque Especial`, toggles situacionais, buffs elementais, projeção normal/crítica e bloqueio por limite de PE/turno); integrados badges de modificadores, dano efetivo + base, botão **Preparar Golpe Tático**, dedução automática de PE e aba de rituais com DT dinâmica, seletor de círculo e botão **Conjurar & Rolar** via `rollFormula`.
- **`src/utils/weapons.ts`, `src/repositories/OfflineDataRepository.ts`, `src/components/WeaponEditorModal.tsx` e `src/app/(tabs)/characters.tsx`**: Adicionada a modificação oficial `Acoplável` (`Arquivos Secretos #02`, p. 71) em `OFFICIAL_WEAPON_MODS`; atualizado `resolveWeaponTypeFromEntity` para classificar corretamente armas balísticas (`Sniper Fantasma`) e armas corpo a corpo/arremessáveis amaldiçoadas (`Punhal X`, `Faca Predadora`, `A Primeira Adaga`, `Manoplas do Colosso`, etc.); incluídos itens com `damage` no filtro `category === 'weapon'`, em `WeaponEditorModal` e em `compendiumWeapons` da Ficha; adicionado botão **`Do Compêndio`** (`add_item_compendium`) na aba Inventário da Ficha e ampliada a aba de filtro `Poderes de Classe` para exibir também `Poder Geral` e `Poder de Intenção`.
- **`src/components/WeaponEditorModal.tsx`, `src/app/(tabs)/characters.tsx`, `src/app/(tabs)/weapons.tsx` e `src/utils/weapons.ts`**: Extraído o editor completo de armas para componente reutilizável `WeaponEditorModal`, unificando criação/edição entre Agentes e Armaria, com suporte a importação vinculada (`shared`) ou clonagem com sufixo do nome do agente (`duplicate` → `cloneCustomWeaponForAgent`), migração idempotente de ataques legados (`migrateCharacterLegacyAttacksToArmory`) e sincronização automática em cascata (`syncCharacterWithCustomWeapon`).
- **`src/components/CriticalModePromptModal.tsx` e `src/context/AppContext.tsx`**: Adicionados métodos unificados `equipWeaponToCharacter` e `removeAttackFromCharacter`, sincronização de tombstones `deletedCustomWeaponIds` em `SmartMergeEngine`/`OfflineDataRepository`, e modal multiplataforma de escolha para críticos no modo `ask_user` (Armaria, Ficha de Agente, `RecordPreviewModal` e `DiceToast`).
- **`src/services/ai/GlitchVoiceService.ts` e `src/app/(tabs)/oracle.tsx`**: Integrado `expo-speech-recognition` para Speech-to-Text (STT) nativo no Android/iOS via `startListeningAsync`, com gerenciamento de permissões (`requestPermissionsAsync`), limpeza de listeners nativos, mapeamento de erros em português e proteção contra toques duplicados.
- **`app.json`, `package.json` e `android/app/src/main/AndroidManifest.xml`**: Adicionado o plugin `expo-speech-recognition`, a permissão `android.permission.RECORD_AUDIO` e as declarações `<queries>` para `android.speech.RecognitionService` e pacotes de voz do Google.

### 🐛 Correções de Bugs (Fixes)
- **`scripts/parse_entities.py`, `data/compendium_seed.json`, `src/data/seed/compendium_seed.json`, `data/books_pages_seed.json` e `src/data/seed/books_pages_seed.json`**: Corrigido o parser de `PODER PARANORMAL` (impedindo `Pressão Atmosférica` e poderes similares de engolir os blocos seguintes de página), adicionada captura para poderes singulares (`PODER GERAL`, `PODER DE COMBATENTE/ESPECIALISTA/OCULTISTA`) e `Poderes de Intenção`, ajustada a extração de itens/armas/recursos/aliados de `Arquivos Secretos #02`, `#06` e `#09`, inseridos overrides de combate para 9 armas amaldiçoadas especiais (`cursed_weapon_overrides`), além da correção de VD do `Felino-infernal` (VD 120) e extração da `Pistola Taser` (`1.708` entidades únicas no seed).
- **`src/utils/dice.ts`, `src/components/UserProfileModal.tsx`, `src/components/RecordPreviewModal.tsx`, `src/components/DiceToast.tsx`, `src/app/(tabs)/weapons.tsx` e `src/app/(tabs)/characters.tsx`**: Removido `'max_damage'` (`Crítico Cheio`) do tipo `CriticalDamageMode` e das opções do Perfil do Usuário (normalizando perfis legados via `normalizeCriticalDamageMode`), tornando o botão **`Crítico Máx`** sempre visível nas ações de arma/ataque; ajustado o modo `multiply_damage` em `rollWeaponDamage` para multiplicar apenas os dados base da arma sem multiplicar bônus fixos (`(1d4 × 2) + 2`).
- **`src/services/sync/GoogleDriveService.ts`**: Adicionada trava explícita em `downloadPdfFromDrive` bloqueando execução em memória (`res.arrayBuffer()`) fora da plataforma Web, direcionando fluxos móveis exclusivamente para `downloadPdfFromDriveToFile` (streaming direto em disco).
- **`src/services/pdf/PdfCacheService.ts`**: Otimizado `savePdfFromUri` para mover arquivos temporários gerados pelo `DocumentPicker` via `FileSystem.moveAsync` (O(1) sem duplicar 85 MB+ em disco), com fallback para `copyAsync`.
- **`src/components/PdfUploadAccessModal.tsx`**: Corrigida a resolução de nome na importação múltipla (`targetBookFileNameRef` agora só sobrescreve quando `assets.length === 1`), adicionado progresso por arquivo no banner, limpeza de cache órfão (`cleanOrphanDocumentPickerPdfs`) ao concluir o lote e remoção garantida no bloco `finally`.
- **`src/services/pdf/PdfAccessService.ts`**: Simplificada `computeSha256Hex` eliminando ramificação duplicada.
- **`src/services/cardImage/cardExportService.ts` e `src/services/cardImage/types.ts`**: Removido `Buffer.from` (substituído por `utf8ToBase64`), adicionada captura nativa de view em PNG via `react-native-view-shot` (`captureCardViewToPng`) com fallback resiliente para `Print.printToFileAsync`, além de salvamento direto no Android via `StorageAccessFramework` (com fallback para `expo-sharing`).
- **`src/components/cardImage/RecordImageExportModal.tsx`**: Removido o seletor `SVG` do rodapé, acoplado `cardViewRef` (`collapsable={false}`) ao `RecordImageCard` e unificados os botões **Copiar**, **Compartilhar** e **Baixar** (PNG).
- **`src/utils/agentSharing.ts`, `src/utils/secretObfuscator.ts` e `src/services/pdf/PdfAccessService.ts`**: Auditoria geral de compatibilidade do APK no runtime Hermes (Android). Adicionados codecs puros `latin1BytesToString` e `utf8ByteArrayToStringLossy` (compatível com subparte maximal WHATWG sem lançar exceções) e exportados `stringToUtf8ByteArray`/`utf8ByteArrayToString`, substituindo chamadas a `new TextEncoder()` e `new TextDecoder()` que falhavam ou retornavam vazio silenciosamente no Android (`obfuscateSecret`, `deobfuscateSecret`, `estimatePdfPageCountFromBytes`, `computeMasterPasswordHash` e `extractPagesFromPdfBytesFallback`).

### 🧪 Testes Automatizados
- **`tests/pdfOutOfMemoryPrevention.test.tsx`**: Adicionados testes de regressão bloqueando `downloadPdfFromDrive` em RAM no Android e validando importação em lote com múltiplos PDFs grandes (~84 MB) sem chamadas a `fetch()`.
- **`tests/cardImage.test.ts`, `tests/recordImageModal.test.tsx`, `tests/e2e_issues_suite.test.ts` e `tests/setup.ts`**: Adicionados testes simulando Hermes (`Buffer === undefined`) no Android para validar exportação/compartilhamento PNG sem erros e confirmar a remoção do botão SVG (`npm run test:all`: 880/880 testes aprovados, `tsc --noEmit` sem erros e integridade da base Python validada).
- **`tests/glitchVoice.test.ts` e `tests/frontendOracle.test.tsx`**: Adicionados testes cobrindo STT nativo no Android (`ExpoSpeechRecognitionModule`), solicitação/negação de permissão, serviço indisponível e preenchimento automático do campo de entrada na tela do Oráculo.
- **`tests/supportService.test.ts` e `tests/pdfAccessAndUnlock.test.tsx`**: Adicionados testes simulando `TextEncoder = undefined` e `TextDecoder = undefined` no Hermes validando `obfuscateSecret`/`deobfuscateSecret`/`resolveEnvSecret`, decodificação Latin-1/UTF-8 lossy, contagem de páginas PDF e `computeMasterPasswordHash` (`npm run test:all`: 885/885 testes em 211 suítes aprovados, `tsc --noEmit` e `test:db` sem erros).
- **`tests/criticalDamageRules.test.ts`, `tests/dice.test.ts`, `tests/weapons.test.ts`, `tests/smartMerge.test.ts`, `tests/frontendWeapons.test.tsx` e `tests/frontendCharacters.test.tsx`**: Atualizados cenários de `multiply_damage` e remoção de `max_damage`, e adicionados testes de unificação Armaria <-> Agentes, sufixo de clonagem, tombstones de armas, `Crítico Máx` sempre visível e `WeaponEditorModal` na ficha do agente (`npm run test:all`: 895/895 testes em 212 suítes aprovados, `tsc --noEmit` sem erros e `test:db` válido para os 10 livros / 1.645 entidades).
- **`tests/damageModifiers.test.ts`, `tests/frontendDynamicDamageRolls.test.tsx` e `package.json`**: Adicionados 16 testes unitários canônicos de modificadores de dano por agente, crítico (`Lancinante` vs maldições elementais, `Calibre Grosso` `2d6 -> 3d6`, `Golpe Pesado`, `Artista Marcial`, `Ataque Especial`/`Potência Máxima`, `Infiltrador`/`Assassinar`, `Aniquilador`, rituais) integrados ao gate `npm run test:rules` (152/152 aprovados em 38 suítes), e 6 testes de integração UI cobrindo cards dinâmicos, `AttackPreparationModal`, dedução de PE, `BackHandler`/`onRequestClose`, rituais e imutabilidade de armas compartilhadas (`frontendDynamicDamageRolls + frontendCharacters + criticalDamageRules + dice + weapons`: 101/101 aprovados em 22 suítes; `backHandlerNavigation + recordPreviewModal + frontendWeapons`: 17/17; `tsc --noEmit`: 0 erros; `test:db`: 10 livros / 1.708 entidades).
- **`tests/databaseIntegrity.test.ts` e `tests/repository.test.ts`**: Adicionadas asserções validando todas as entidades dos Mascarados, Agentes, Hexatombe, `Acoplável`, `Felino-infernal` (VD 120), `Pistola Taser`, os 5 `Poderes de Intenção`, conversão `buildCustomWeaponFromCompendiumEntity` para `Manoplas do Colosso` e `Sniper Fantasma`, e filtro `category: 'weapon'` em `OfflineDataRepository` (`test:db` 10 livros / 1.708 entidades, `typecheck` 0 erros, `test:rules` 136/136, `databaseIntegrity + repository` 19/19 e `test:front` 234/234 aprovados).

---

## 🚀 Release v1.5.0-beta.2 (2026-11-11)

### Resumo de Usuário (GitHub Release Notes)
* **Estabilidade do Leitor de PDF Nativo no Celular**:
  * Corrigido o problema em que as páginas do PDF piscavam e a tela ficava toda preta por alguns segundos durante a rolagem contínua no Android/iOS.
* **Página Real do PDF nos Registros do Compêndio**:
  * Ao acessar um registro no Compêndio, a seção *"Página Original do PDF"* e o leitor integrado agora exibem diretamente a página real do documento PDF referente ao registro, sem substituir a visualização pelo texto extraído.

### Detalhamento Técnico Consolidado
### ✨ Novas Funcionalidades (Features)
- **`src/app/entity/[id].tsx`**: Integração do `NativePdfReader` na prévia *"Página Original do PDF"* dos registros do Compêndio no celular, exibindo diretamente a página real do PDF (`entity.pageNumber`) em vez do texto extraído.

### 🐛 Correções de Bugs (Fixes)
- **`src/components/pdf/NativePdfReader.native.tsx`**: Isolada a propriedade `page` enviada ao `<PdfComponent>` usando `initialPageRef.current` e `React.memo` com estilo memoizado. Antes, cada evento `onPageChanged` durante a rolagem atualizava a prop `page` no componente nativo, acionando `RCTPdfManager.onAfterUpdateTransaction` ➔ `pdfView.drawPdf()` no Android, o que reciclava o cache de bitmaps do Pdfium e deixava a tela preta por segundos a cada troca de página.
- **`src/components/PdfViewerModal.tsx`**: Removidas re-renderizações em cascata durante a rolagem nativa (buscas de anotações e estados de canvas/imagem desnecessários no modo nativo) e garantida a restauração/preservação do modo `pdf_scroll`/`pdf_page` assim que `resolveNativePdfUri` localiza o PDF no aparelho.
- **`src/services/pdf/PdfAccessService.ts` & `src/services/pdf/PdfCacheService.ts`**: Preservado `fileUri` em `markBookAvailableOffline`, normalizados sufixos compostos de versão (`-v1-3`) em `slugifyPdfName` e adicionada varredura no diretório `pdfs/` por prefixo de `bookId` em `getLocalPdfFileUri`.

### 🧪 Testes Automatizados
- **`tests/nativePdfReader.test.tsx` & `tests/frontendEntityScreens.test.tsx`**: Adicionados testes garantindo estabilidade da prop `page` no `NativePdfReader`, preservação de `fileUri` com resolução de nomes versionados (`livro-base-v1-3.pdf`) e renderização da página real do PDF (`entity-pdf-page-preview`) na tela de detalhes do registro do Compêndio.

---

## 🚀 Release v1.5.0-beta.1 (2026-11-08)

### Resumo de Usuário (GitHub Release Notes)
- **Leitor de PDF Nativo Offline no APK**: Livros PDF baixados ou importados agora são renderizados nativamente dentro do aplicativo Android/iOS sem precisar de conexão nem do servidor Metro, mantendo rolagem contínua, modo página única, zoom por pinça, busca por página, sumário e links "Ver no Livro".
- **Documentação e Manutenção**: Remoção do documento transitório de plano de compatibilidade Android APK, com todas as diretrizes e salvaguardas já incorporadas e ativas no código.
- **Mídia e Divulgação (Tooling)**: Implementação do estúdio de vídeo promocional em `video/` com Remotion (formatos `16:9`, `9:16`, Discord `< 10 MB`, `thumbnail.png` e legendas prontas).

### Detalhamento Técnico Consolidado
### ✨ Novas Funcionalidades (Features)
- **Leitor de PDF Nativo (`react-native-pdf` + `react-native-blob-util`)**:
  - Implementa `src/components/pdf/NativePdfReader.native.tsx` com streaming direto de disco (`cache: false`), zoom por pinça (`minScale: 1.0`, `maxScale: 4.0`) e suporte a rolagem contínua e página única.
  - Isola plataformas Web e Node com stubs dedicados (`NativePdfReader.web.tsx` e `NativePdfReader.tsx`), preservando intacto o motor PDF.js na Web e o runner de testes.
  - Cria `src/utils/nativePdfSource.ts` (`resolveNativePdfUri`, `normalizeFileUri`, `isLocalPdfUri`) para resolução determinística de URIs `file://` locais com verificação física em disco via `FileSystem.getInfoAsync`.
  - Integra o leitor nativo ao `src/components/PdfViewerModal.tsx` com sincronização bidirecional de páginas, sumário (TOC), deep links ("Ver no Livro"), `BackHandler` e fallback seguro para modo texto ou abertura externa via `FileSystem.getContentUriAsync` / `expo-sharing`.

### 🧹 Limpeza & Documentação (Chore / Docs)
- Remove `docs/PLANO_LEITOR_PDF_NATIVO.md` após conclusão integral da implementação.
- Remove `docs/PLANO_COMPATIBILIDADE_ANDROID_APK.md`: Todas as etapas planejadas já foram integralmente implementadas e testadas.
- Implementa projeto isolado `video/` em Remotion (`Promo16x9`, `Promo9x16`, `Thumbnail`, moldura 3D `PhoneFrame`, `AnimatedBackground`, `GlitchText`, `CtaBadge`, `EndCard`, scripts `capture.ps1` e `render.ps1`, e `LEGENDAS_POSTS.md`) conforme `docs/PLANO_VIDEO_PROMOCIONAL.md`.

### 🐛 Correções de Bugs (Fixes)
- Corrige sincronização de modo e página inicial no `PdfViewerModal.tsx` ao alternar entre leitura nativa de PDF e modo Texto Oficial.

### 🧪 Testes Automatizados
- Adiciona `tests/nativePdfReader.test.tsx` e mocks de `react-native-pdf` / `react-native-blob-util` em `tests/setup.ts`, validando resolução de URI local, renderização mobile, fallback para texto, Scoped Storage (`content://`) no Android, navegação TOC/input e isolamento Web.

---

## 🚀 Release v1.4.0-beta.1 (2026-11-07)

### Resumo de Usuário (GitHub Release Notes)
- **Leitor de Livros e PDFs Renovado**: Escolha entre leitura visual direta do PDF e modo texto oficial, com alternador para rolagem contínua (estilo feed) ou página única, além de fallback automático e priorização de PDFs locais.
- **Busca Ponderada no Compêndio**: Algoritmo de relevância aditiva que prioriza correspondências exatas de título, prefixos e subtítulos, eliminando resultados imprecisos.
- **Rolador Livre com Presets Salvos**: Crie botões com suas próprias fórmulas de dados personalizadas (ex.: `2d20+5`, `3d6+1d8+3`) salvas no aparelho.
- **Configurações de Dano Crítico**: Escolha como prefere calcular críticos (multiplicar dados, multiplicar dano final, crítico máximo ou perguntar a cada rolagem) e atalho direto para a Armaria a partir da ficha.
- **Cards de Registro Táticos**: Exportação real e compartilhamento nativo em PNG e vetor SVG no celular, com espaçamento corrigido de subtítulos e sem repetição de texto redundante.
- **Resiliência e Suporte Ordo Realitas**: Nova rota de retorno para login do Google OAuth (`/oauthredirect`), download inteligente de novas versões via GitHub Releases se o link direto falhar, convite permanente do Discord, transparência no status de chamados de suporte e melhorias de voz e estabilidade na IA G.L.I.T.C.H.

### Detalhamento Técnico Consolidado
### ✨ Novas Funcionalidades (Features)

#### 📚 Leitor de Livros e Suplementos (Features 11, 12, 13, 14)
- `src/components/PdfViewerModal.tsx`: implementado seletor duplo no cabeçalho permitindo alternar entre "Leitura Direta PDF" e "Texto Oficial".
- `src/components/PdfViewerModal.tsx`: adicionado botão alternador entre "Rolagem Contínua" (usando `FlatList` virtualizada com renderização contínua das páginas extraídas) e "Página Única".
- `src/components/PdfViewerModal.tsx` & `src/app/(tabs)/books.tsx`: adicionado fallback inteligente para modo texto caso o carregamento do PDF direto falhe.
- `src/services/pdf/PdfAccessService.ts`: aprimorada a verificação local de arquivos PDF antes de efetuar consultas ao Google Drive, eliminando erros 404 e requisições desnecessárias.

#### 🔍 Compêndio & Busca Ponderada (Feature 10)
- `src/repositories/OfflineDataRepository.ts` & `src/types/compendium.ts`: implementado algoritmo de pontuação aditiva por relevância em `searchEntities`:
  - Correspondência exata de título: **+1000 pontos**
  - Correspondência de prefixo de título: **+500 pontos**
  - Correspondência em subtítulo / elemento: **+200 pontos**
  - Correspondência em tags: **+100 pontos**
  - Ocorrências no corpo da descrição: **+10 pontos**
  - Garantia de que itens com correspondência no título (ex.: "Metralhadora") sempre apareçam no topo sem serem obscurecidos por menções indiretas.

#### 🎲 Rolador de Dados & Dano Crítico (Features 15, 16, 17)
- `src/utils/dice.ts` & `src/components/UserProfileModal.tsx`: adicionado suporte canônico aos 4 modos de dano crítico: `multiply_dice` (padrão v1.1), `multiply_damage` (multiplica dano total), `max_damage` (faces máximas sem rolagem) e `ask_user` (solicita confirmação).
- `src/app/(tabs)/characters.tsx`: adicionado botão de atalho direto no card de armas/ataques para inspecionar e editar a arma na aba Armaria (`weapons.tsx`).
- `src/app/(tabs)/dice.tsx`: implementado sistema de fórmulas customizadas salvas no `AsyncStorage` (`@ordo_dice_custom_presets`), com validação sintática em tempo real, adição dinâmica e remoção por pressão longa.

#### 📇 Exportação de Cards de Registro (Features 18, 19, 20)
- `src/services/cardImage/cardExportService.ts`: implementado download e compartilhamento nativo de imagens nos formatos PNG e SVG via `expo-sharing` no Android, eliminando despacho forçado como documento PDF.
- `src/services/cardImage/svgCardRenderer.ts`: corrigido o espaçamento vertical de `subCategory`, prevenindo sobreposição com divisores e caixas de pré-requisitos.
- `src/services/cardImage/cardDataExtractor.ts`: implementada desduplicação de texto, suprimindo o campo `summary` caso ele seja idêntico ou redundante ao corpo da `description`.

#### 🛡️ Central de Suporte, Atualizações & OAuth (Features 1, 2, 3, 4)
- `src/app/oauthredirect.tsx` & `src/app/_layout.tsx`: criada rota `/oauthredirect` com `maybeCompleteAuthSession()` do Expo WebBrowser, prevenindo tela de "Unmatched Route" ao retornar do login do Google.
- `src/services/updates/UpdateCheckerService.ts` & `src/components/UpdateNotificationModal.tsx`: implementada cadeia resiliente de download com fallback automático para a página de releases do GitHub caso o asset direto do APK retorne 404.
- `src/services/support/SupportService.ts`: atualizado convite do Discord para URL permanente ativa (`https://discord.gg/vPCZzr2wFR`).
- `src/services/support/SupportService.ts` & `src/components/SupportCenterView.tsx`: implementada geração de protocolos com prefixo `ORD-`, transparência visual do canal de entrega (remoto via proxy/webhook vs local offline) e fechamento do teclado com `Keyboard.dismiss()`.
- `src/utils/secretObfuscator.ts`, `scripts/obfuscate_secrets.js`, `supabase/functions/support-webhook/index.ts`: implementado proxy seguro Supabase com ofuscação `obf:v1:`, validação `X-Ordo-Signature` e blindagem anti-spam (`@everyone`/`@here`).

#### 🔮 IA Paranormal G.L.I.T.C.H. & Interface (Features 5, 6, 7, 8, 9)
- `src/services/ai/AiClient.ts` & `src/components/AiConfigModal.tsx`: sanitização permissiva de chaves do Gemini (remoção de espaços acidentais e aspas).
- `src/services/ai/AiClient.ts`: fallback automático do Groq para `llama-3.1-8b-instant` caso o modelo `llama-3.3-70b-versatile` retorne 404 ou limite de cota 429.
- `src/services/ai/GlitchVoiceService.ts`: síntese vocal (TTS) defensiva em português (`pt-BR`) no Android sem lançar exceções.
- `src/services/ai/GlitchVoiceService.ts` & `src/app/(tabs)/oracle.tsx`: reconhecimento de voz (STT) com feedback gracioso orientando o uso do ditado por voz do teclado virtual no Android Hermes.
- `src/app/(tabs)/oracle.tsx`: inclusão de `ScrollView` responsivo no topo da tela do Oráculo, eliminando sobreposição dos chips de relíquias com o card de boas-vindas.

---

### 🐛 Correções de Bugs & Usabilidade (Fixes)
- `docs/imagensDosProblemas/`: limpos e resolvidos 100% dos 18 problemas documentados nas capturas de tela.
- `src/utils/dice.ts`: corrigido cálculo de dano crítico para armas com dano estático numérico puro sem dados.
- `src/components/SupportCenterView.tsx`: painel do desenvolvedor mantido exclusivamente em `__DEV__`.

---

### 🧪 Testes Automatizados
- **7 Novas Suítes E2E Homologadas (133 testes, 100% de sucesso)**:
  - `tests/compendiumSearchRanking.test.ts`: 21 testes cobrindo relevância, correspondência exata, prefixos, tags e sanitização.
  - `tests/pdfViewerModes.test.tsx`: 19 testes cobrindo alternância de modos, rolagem contínua, fallback e resiliência de PDF.
  - `tests/criticalDamageRules.test.ts`: 20 testes cobrindo os 4 modos de cálculo de crítico e armas estáticas.
  - `tests/dicePresets.test.ts`: 19 testes cobrindo fórmulas customizadas, persistência no AsyncStorage e validação.
  - `tests/cardLayoutAlignment.test.ts`: 12 testes cobrindo layout de subtítulo, desduplicação e exportação real PNG/SVG.
  - `tests/supportAndUpdates.test.ts`: 24 testes cobrindo OAuth redirect, download resiliente de APK, Discord permanente e transparência de suporte.
  - `tests/glitchResilience.test.ts`: 18 testes cobrindo sanitização Gemini, fallback Groq 8B, TTS/STT e layout do Oráculo.
- **Suíte Completa do Projeto (`npm run test:all`)**:
  - `npm run typecheck`: 0 erros de diagnóstico TypeScript.
  - `tsx --test`: **866 testes passando** em 205 suítes (0 falhas).
  - `python scripts/test_database_integrity.py`: 1.645 entidades verificadas em 10 suplementos oficiais.

---

## 🚀 Release v1.3.0-beta.2 (2026-11-07)

### Resumo de Usuário (GitHub Release Notes)
- Relatos enviados pela Central de Suporte agora chegam automaticamente ao canal oficial de suporte no Discord.
- O painel de configuração de webhook do desenvolvedor não aparece mais para os usuários finais.
- Mesa Virtual online funciona direto, sem precisar configurar Supabase (servidor oficial embutido).
- G.L.I.T.C.H. ganha o Groq como segundo provedor gratuito padrão.
- Botão "Discord" do suporte agora leva ao servidor oficial do Ordo Companion.

### Detalhamento Técnico Consolidado
### ✨ Novas Funcionalidades (Features)
- `eas.json`: adicionada `EXPO_PUBLIC_SUPPORT_DISCORD_WEBHOOK_URL` nos perfis development, preview e production, consumida por `SupportService.getEffectiveWebhookUrl()` como webhook padrão embutido no APK.
- `SupportCenterView.tsx`: Bloco 4 (Painel do Desenvolvedor / Mestre) envolvido em `__DEV__`, ficando oculto em builds de release.
- `eas.json`: adicionadas `EXPO_PUBLIC_SUPPORT_DISCORD_INVITE`, `EXPO_PUBLIC_DEFAULT_GROQ_API_KEY`, `EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_ANON_KEY` nos 3 perfis; chave padrão do Gemini rotacionada.
- `SupabaseTableConnector.ts`: `DEFAULT_SUPABASE_CONFIG` lido das variáveis de ambiente (normaliza sufixo `/rest/v1/`).
- `VirtualTableManager.ts`: usa o Supabase oficial como padrão quando o mestre não informa credenciais próprias (antes caía no simulador local).
- `SupportService.ts`: fallback do convite do Discord atualizado para `https://discord.gg/vPCZzr2wFR`.
- `.env.example`: removida chave real do Gemini e documentadas as novas variáveis com placeholders.

### 🐛 Correções de Bugs (Fixes)
- `.vscode/settings.json`: substituídas as chaves depreciadas `typescript.tsdk` e `typescript.enablePromptUseWorkspaceTsdk` pelas novas `js/ts.tsdk.path` e `js/ts.tsdk.promptToUseWorkspaceVersion`.

### 🧪 Testes Automatizados
- *(Aguardando novos testes do ciclo)*

---

## 🚀 Release v1.3.0-beta.1 (2026-11-07)

### Resumo de Usuário (GitHub Release Notes)
* **Livro de Regras Base Atualizado para a Versão Oficial 1.3 (332 páginas)**:
  * **Índice e Regras Expandidos**: Compêndio ampliado para **1.645 entidades únicas** no total, incluindo **606 regras e mecânicas oficiais** indexadas diretamente do Sumário expandido da v1.3.
  * **28 Itens Amaldiçoados Especiais Catalogados**: Extração dedicada e indexação individual de todos os itens icônicos do Livro Base (p. 158-161): *Punhos Enraivecidos*, *Jaqueta de Veríssimo*, *Crânio Espiral*, *Relógio de Arnaldo*, *Arcabuz dos Moretti*, *Coração Pulsante*, *Coroa de Espinhos*, *Frasco de Vitalidade*, *Pérola de Sangue*, *Seringa de Transfiguração*, *Amarras Mortais*, *Casaco de Lodo*, *Coletora*, *Frasco de Lodo*, *Vislumbre do Fim*, *Anéis do Elo Mental*, *Lanterna Reveladora*, *Máscara das Pessoas nas Sombras*, *Munição Jurada*, *Pergaminho da Pertinácia*, *Bateria Reversa*, *Peitoral da Segunda Chance*, *Talismã da Sorte*, *Teclado de Conexão Neural*, *Tela do Pesadelo*, *Veículo Energizado*, *Dedo Decepado* e *Selos Paranormais*.
  * **Novas Condições Canônicas**: Adição oficial das condições `Enlouquecendo` e `Perturbado`, além da atualização do texto de `Sangrando` (estabilização com Medicina DT 20), `Morrendo`, `Asfixiado` e `Vulnerável`. Total de 39 condições no compêndio.
  * **Novo Item Paranormal**: Inclusão do `Medidor de Estabilidade da Membrana` (p. 67/77), equipamento oficial da Ordo Realitas.
  * **Novo Ritual Resgatado & Rituais Revisados**: Adição canônica do ritual `Flagelo de Sangue` (2º Círculo de Sangue, folha 143), elevando o total para 107 rituais. Atualização dos textos de `Transfusão Vital` (alvo/perda de vida), `Miasma Entrópico` (versão verdadeira inclui discente) e `Transfigurar Água`.
  * **Poderes e Habilidades Canônicos Revisados**:
    * `Artista Marcial`: Seus ataques desarmados "se tornam" armas ágeis e causam 1d6 de dano letal.
    * `Golpe Pesado`: Especificado para armas corpo a corpo ("Enquanto estiver empunhando uma arma corpo a corpo...").
    * `Disparo Impactante` (Atirador de Elite): Redefinido para gastar 2 PE para realizar manobras de derrubar, desarmar, empurrar ou quebrar com armas de fogo sem exigir modificações prévias.
    * `Lâmina Maldita` (Lâmina Paranormal): Permite gastar +1 PE para conjurar *Amaldiçoar Arma* como ação de movimento caso já conheça o ritual.
    * Nova regra de `Perda de Vida`: Redução direta de PV ignorando resistência a dano (RD).
  * **Balanceamento de Ameaças Oficiais**:
    * `Titã de Sangue`: Tamanho corrigido para *Enorme* (pág. 211).
    * `Aracnasita`: Ajustada imunidade a dano exceto dano de fogo (pág. 216).
    * `O Anfitrião`: Enigma de Medo atualizado para anular imunidades a dano com captura exata de VD (400).
    * `Nidere` e `Sempiternal`: Bônus de perícias e Percepção às Cegas sincronizados.
  * **"Ver no Livro" 100% Sincronizado**: Integração de leitura rápida de páginas atualizada para os 10 suplementos oficiais (1.271 páginas totais indexadas). Cópia do PDF oficial v1.3 (332 páginas) sincronizada em `pdfs/`, `public/pdfs/` e `dist/pdfs/`.

* **Anotações Desenhadas na Página do Livro (Tablet & Stylus)**:
  * **Ferramentas de Desenho em PDF**: Suporte a Caneta, Marca-Texto translúcido e Borracha inteligente diretamente sobre as páginas dos livros nos modos página única e rolagem contínua (`PdfViewerModal.tsx`).
  * **Paleta Tática dos 5 Elementos**: Cores temáticas de Sangue, Morte, Conhecimento, Energia e Medo, controle de espessura, Desfazer/Refazer (*Undo/Redo*) e persistência offline por página (`@ordo:annotations`).

* **Sistema Flexível de Dano Crítico de Armas (Dados vs Dano)**:
  * **Modo Canônico Padrão (Multiplicar Dados)**: Conforme o livro oficial de *Ordem Paranormal* (multiplica os dados rolados pelo crítico, ex: `1d8+3` vira `2d8+3`).
  * **Modo Alternativo (Multiplicar Dano)**: Rola o dano base da arma e multiplica o resultado obtido pelo multiplicador (ex: rola `1d8+3` = 7, multiplica por 2 ➔ 14).
  * **Configuração Global e por Agente**: Seletor global no perfil do usuário (`UserProfileModal.tsx`) e seletor rápido na aba de Ataques da ficha do agente (`characters.tsx`).

* **Botão de Crítico Máximo & Atalhos no DiceToast**:
  * **Botão "Crítico Máx"**: Calcula o valor máximo determinístico das faces dos dados nos cards da ficha, Armaria e prévias.
  * **Atalhos no Toast de Ataque**: Rolou teste de ataque? Os botões `[Dano]`, `[Crítico]` e `[Crítico Máx]` surgem diretamente no toast, com destaque dourado especial para 20 natural.

* **Resolução Completa dos 22 Problemas Mobile, UI, APK, PDF, Sync & IA**:
  * **IA G.L.I.T.C.H. & Voz Nativa (Problemas 5, 7, 21)**: Validação resiliente da chave padrão do Gemini com fallback automático para o motor offline, síntese de voz (TTS) nativa no Android/iOS via `expo-speech` com limpeza de tags e priorização de entidades do compêndio sobre o manual de ajuda.
  * **Leitor de Livros & PDF (Problemas 3, 4, 8, 16, 22)**: Download direto de PDFs específicos (sem abrir a pasta raiz do Drive), eliminação do carregamento infinito e do botão flutuante sobreposto, pré-visualização segura de capas/páginas no app e reformulação tipográfica do leitor em modo texto.
  * **Ficha de Agente & Impressão (Problemas 10, 11, 12, 18, 20)**: Rolagem horizontal na barra de ações superior da ficha, edição de armas diretamente na aba de Ataques do agente, correção de truncamento nas pílulas de busca de habilidades, ajuste do botão de Assistente de Proteção e pré-visualização de impressão de agente no celular.
  * **Exportação de Cards & Gerador de Imagem (Problemas 6, 9, 14, 15)**: Correção de sobreposição entre seletor PNG e botões de ação, compartilhamento nativo de arquivo de imagem via `expo-sharing`, destravamento das opções inferiores no modo paisagem e exportação em formato PNG (1080×1350) em vez de folha A4 gigante.
  * **Central de Suporte, Configurações Dev & Modo Paisagem Global (Problemas 1, 2, 17, 19)**: Link direto funcional para o Discord com cópia de usuário, modal de configurações e webhook para o desenvolvedor/dono, correção do cabeçalho de suporte e compactação responsiva de barras em modo paisagem em todo o app.
  * **Sincronização Google Drive sem Ressurreição de PDFs (Problema 13)**: Implementação de tombstones (`deletedDynamicBookIds`) no `SmartMergeEngine` e `OfflineDataRepository` para garantir que PDFs excluídos não retornem ao sincronizar com a nuvem.

### Detalhamento Técnico Consolidado
### ✨ Novas Funcionalidades (Features)
- `src/components/PageAnnotationOverlay.tsx` & `src/components/AnnotationToolbar.tsx`: Sistema de anotações desenhadas e manuscritas sobre páginas de livros no leitor de PDF (`PdfViewerModal.tsx`), com suporte avançado a tablets, stylus e toque, ferramentas de Caneta, Marca-Texto (translucidez multiplicativa), Borracha inteligente, paleta tática com os 5 Elementos Paranormais, espessuras selecionáveis, Desfazer/Refazer (Undo/Redo), limpeza rápida e overlay visível em modos de página única e rolagem contínua.
- `src/services/annotations/pageAnnotationsService.ts` & `src/utils/annotationGeometry.ts`: Persistência local no AsyncStorage por livro e página (`@ordo:annotations`), indexação de páginas anotadas com badges visuais, cache em memória síncrono para virada fluida de páginas e normalização de pontos [0, 1] garantindo fidelidade geométrica exata independente do zoom ou tamanho de tela.
- `data/compendium_seed.json` & `src/data/seed/compendium_seed.json`: Base de dados reconstruída com 1.645 entidades únicas do Livro Base v1.3 e 9 suplementos canônicos (incluindo 28 Itens Amaldiçoados Especiais).
- `data/books_pages_seed.json` & `src/data/seed/books_pages_seed.json`: 1.271 páginas mapeadas cobrindo os 10 livros oficiais da Jambô Editora.
- `scripts/extract_raw_pages.py`: Parser adaptado para sufixos de versão (`-v1-3`), preservação de livros cacheados quando apenas um PDF for fornecido e normalização contínua de metadados.
- `scripts/parse_entities.py`: Parser inteligente com detecção de versão (`is_v13`), suporte a 307 seções do sumário digital, 39 condições, 58 armas, 107 rituais e parser dedicado para os 28 Itens Amaldiçoados Especiais.

### ⚔️ Combate e Rolagem de Dados
- `src/types/compendium.ts`: Tipos `CriticalDamageMode`, `WeaponAttackContext` e suporte a modos de crítico em ficha e usuário.
- `src/utils/dice.ts`: Algoritmos `expandFormulaForCritical`, `calculateMaxDamageForFormula` e `rollWeaponDamage`.
- `src/context/AppContext.tsx`: Propagação de contexto de ataque e suporte à sincronização de dano na Mesa Virtual.
- `src/components/DiceToast.tsx`: Atalhos de dano rápido com realce de 20 natural.
- `src/app/(tabs)/characters.tsx` & `src/app/(tabs)/weapons.tsx`: Seletores de modo de crítico, botões de dano máximo e eliminação de truncamento de bônus.

### 🤖 Compatibilidade Android APK & Runtime Hermes
- `.agents/skills/android-apk-audit/SKILL.md`: Criação de skill especializada com auditoria de runtime, checklists de APIs nativas, BackHandler e manipulação de arquivos no Android.
- `.agents/skills/screenshot-bug-triage/SKILL.md`: Criação de skill e fluxo contínuo de triagem e resolução de prints de problemas em `docs/imagensDosProblemas/`.
- `GEMINI.md`: Registro do agente `android-apk-guardian` e regras de roteamento automatizado para o ecossistema Android APK.
- `app.json`: Configurações nativas essenciais para APK (`largeHeap: true`, `usesCleartextTraffic: true`, permissão `INTERNET` e `softwareKeyboardLayoutMode: "adjustPan"`).
- `src/services/ai/AiClient.ts`: Resolução dinâmica de host no Android (`10.0.2.2` / dev server IP) para conexão transparente com servidor de IA Ollama local.
- `src/utils/agentSharing.ts`: Reescrita de codificação/decodificação Base64 sem dependências de Node `Buffer` ou browser `btoa`/`atob`, com suporte estrito a UTF-8 e emojis no motor Hermes.
- `src/utils/clipboard.ts`: Utilitário centralizado universal de área de transferência (`copyToClipboard`, `readFromClipboard`) com fallback nativo para `Share.share` e isolamento total de APIs Web.
- `src/components/UserProfileModal.tsx`: Diálogo com `TextInput` nativo para restauração manual de backups JSON, eliminando `window.prompt`, e interceptação de `hardwareBackPress`.
- `src/components/CreateAgentModal.tsx` & `src/components/LevelUpModal.tsx`: Gestão de `BackHandler` com recuo de etapa (`step - 1`), prevenção de descarte acidental via `confirmAction` e consumo do evento.
- `src/app/(tabs)/master.tsx`: Navegação hierárquica por hardware com deseleção de campanha ativa ao tocar Voltar e fechamento em cascata de modais.
- Modais com `BackHandler`: `RecordPreviewModal`, `PrintSheetModal`, `ProtectionModal`, `MoreTabsModal`, `ThemeSelectorModal`, `AppManualModal`, `AiConfigModal`, `UpdateNotificationModal`, `PrerequisiteAlertModal`.
- `src/utils/sheetPrinter.ts` & `src/services/virtualTable/tableSessionExportService.ts`: Blindagem dupla contra vazamento de `window.open` e `document.createElement`, com impressão e compartilhamento via `expo-print`, `expo-sharing` e `Share.share`.
- `docs/PLANO_COMPATIBILIDADE_ANDROID_APK.md`: Registro de 100% de paridade, conclusão dos passos de BackHandler, Clipboard e PDF/Impressão e compilação de 1.392 módulos Hermes.

### 🧪 Testes Automatizados (690 testes passando em 151 suítes - 100% de sucesso)
- `tests/e2e_issues_suite.test.ts`: 39 testes E2E cobrindo todas as 22 correções de prints mobile, UI, APK, PDF, Sync Drive e Voz/IA.
- `tests/pageAnnotations.test.ts` & `tests/pageAnnotationOverlay.test.tsx`: Testes unitários e de componente para anotações desenhadas em páginas de livros (Tablet/Stylus).
- `tests/clipboard.test.ts`: 6 testes unitários cobrindo cópia e leitura Web, simulação de Hermes Android, Share.share nativo e tolerância a falhas.
- `tests/backHandlerNavigation.test.tsx`: 4 testes cobrindo consumo de evento de hardware, recuo de etapas em modais multi-passo e hierarquia de campanhas no Android.
- `tests/databaseIntegrity.test.ts` & `scripts/test_database_integrity.py`: Validação de 1.645 entidades únicas (incluindo os 28 Itens Amaldiçoados Especiais) e integridade referencial dos 10 suplementos.
- `tests/levelUpModal.test.tsx`: Asserção de habilidades de trilha de NEX 65% atualizada conforme progressão canônica.
- `tests/compendiumPdfIntegration.test.tsx`: Índice da seção "Mecânica Básica" atualizado para a folha 19 da v1.3.
- `tests/dice.test.ts`: 20 testes de cálculo de dano crítico determinístico e alternativo.
- `tests/agentSharing.adversarial.test.ts`: Validação de paridade bit-a-bit de codificação Base64 com payloads massivos (até 1 MB) e emojis para Hermes.
- `tests/aiOllama.adversarial.test.ts`: 10 testes de resolução de IP e loopback no Android para IA Ollama local.
- `tests/appJson.adversarial.test.ts`: Testes de estrutura e integridade sintática das configurações do Android APK.
- `tests/progression.test.ts`: 115 testes unitários cobrindo todas as fórmulas de progressão, vitais por NEX, bônus passivos de poderes e origens, alerta permissivo de pré-requisitos e concessão canônica de perícias (`132/132` em `npm run test:rules`).
- `tests/tableExport.test.tsx`: 6 testes automatizados cobrindo cálculo de métricas de sessão, danos sofridos, iniciativas e pistas em `buildTableSessionExportData`, compilação do HTML do PDF tático militar, geração/compartilhamento de JSON e PDF via Expo Sharing e renderização de botões do mestre no `TableScreen` e `TableExportModal`.
- `tests/rulesProtections.test.ts`: 17 testes cobrindo catálogo oficial de proteções, modificações (Reforçada, Blindada, Discreta), cálculo de Defesa e acúmulo com escudos.
- `tests/rulesProficiencies.test.ts`: 22 testes cobrindo proficiências de classe, upgrades cumulativos (Hell Hunters), poderes e penalidade de -2d20 por falta de proficiência.
- `tests/rulesInventorySkills.test.ts`: 15 testes cobrindo teto de 2 vestimentas equipadas, não-cumulatividade (maior bônus) e veto canônico a Luta/Pontaria.
- `tests/defenseProtections.test.ts`: 19 testes de integração do modal de proteção, cálculo e preenchimento de Defesa, RD e sincronização com inventário.
- `tests/proficienciesAndClothing.test.ts`: 20 testes de regras de proficiências, penalidades de -2d20 de ataque e proteção e vestimentas didáticas.
- `tests/frontendCharacters.test.tsx`: 11 testes de frontend validando renderização de banners de proficiência, cards de ataque, contador de vestimentas e reflexão de bônus em perícias.
- `tests/tabNavigation.test.ts`: 11 testes cobrindo navegação canônica, menu Mais e migração de perfis legados.
- `tests/pdfOutOfMemoryPrevention.test.tsx`: 3 testes cobrindo prevenção de OOM e streaming de disco.
- `tests/compendiumPdfIntegration.test.tsx`: 5 testes cobrindo badges de páginas referentes e visualizador in-app.
- Suíte completa verificada com `npm run test:all`: **690 testes aprovados em 151 suítes, 0 falhas, 0 pendências**, e **1.645 entidades** validadas em `test_database_integrity.py`.

---

## 🔮 Backlog de Pendências para v1.2.0-beta.2
- [x] **Mecanismo Unificado de Bônus Passivos e Escalonamento com NEX (`progression.ts`, `LevelUpModal.tsx`, `CreateAgentModal.tsx`, `characters.tsx`)**:
  - Automação de poderes e origens com escalonamento por NEX (*Vitalidade Reforçada*, *Sangue de Ferro*, *Potencial Aprimorado*, *Vontade Inabalável*, *Combatente Esforçado*, *Desgarrado*, *Universitário*, *Vítima*).
  - Bônus fixos de vitais (*Cultista Arrependido*, *Mergulhador*, *Personalidade Esotérica*).
  - Alerta permissivo de pré-requisitos não atendidos com opção de confirmação ("Adicionar mesmo assim").
- [x] Implementação de assistente de voz tático para o G.L.I.T.C.H.
- [x] Suporte a anotações desenhadas na página do livro no tablet (Concluído em PdfViewerModal, PageAnnotationOverlay, AnnotationToolbar e pageAnnotationsService com persistência offline e suporte completo a stylus e gestos).
- [x] Exportação completa de histórico da mesa virtual em formato JSON/PDF (Concluído em table.tsx via expo-sharing e expo-print).

---


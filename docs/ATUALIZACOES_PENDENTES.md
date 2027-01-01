# 📋 Atualizações Pendentes para o Próximo Release

> **Versão Atual Publicada**: `1.9.0-beta.3` (Android `versionCode: 28`)  
> **Versão Sugerida**: `1.9.0-beta.4` (Motivo: [Minor/Fixes de Ciclo] Auditoria completa com **32 correções (`ERR-01`..`ERR-32`)** e **22 melhorias (`MEL-01`..`MEL-22`)** em todos os domínios do app)  
> **Última Atualização**: 2027-01-01

> [!IMPORTANT]
> **Isolamento Estrito de Ciclo**: Este arquivo acumula **exclusivamente** o que foi desenvolvido após a release `v1.9.0-beta.3` para a futura versão (`1.9.0-beta.4`). Tudo o que pertenceu à `v1.9.0-beta.3` e anteriores permanece em `docs/RELEASE_NOTES.md` e `docs/HISTORICO_RELEASES.md`.

---

## 🚀 Resumo do Próximo Release v1.9.0-beta.4 (Changelog de Usuário)

- **Regras, Fichas e Combate mais fiéis ao livro**: correção de *Calibre Grosso*, *Escudo Mental*, *Máquina de Matar*, *Alquebrado*, *Indefeso*, `PD`/`PE`, *Transcender* (`Vítima`), seleção de origem duplicada e pré-checagem de condições e marcos pendentes ao subir de nível.
- **Sincronização, Compêndio e Login mais confiáveis**: tombstones para exclusões/edições/favoritos/listas/livros, merge `O(N)` via `Map`, correção de filtros de categoria, resync concorrente no Drive, endurecimento do broker OAuth e proteção de chaves no cofre Web.
- **Leitor de PDF e Anotações aprimorados**: fallback ESM local do PDF.js (`pdf.min.mjs`), correção de compartilhamento `file://` no Android, escala de traços e captura de pressão da caneta stylus na Web.
- **Mesa Virtual, Mestre, Horror, Dados e Áudio**: reconexão com backoff e `REQUEST_SYNC`, confirmações antes de limpar combate/iniciativa/cenas, ações completas de Perseguição e Furtividade, debounce nas notas secretas do Mestre, vibração nativa no timer de tensão e limpeza de nós de áudio.
- **IA G.L.I.T.C.H. & Voz**: timeouts reais em todas as chamadas HTTP, header `x-goog-api-key` no Gemini, filtros por categoria de persona, seletor rolável com todos os agentes, limpeza de citações no TTS e descarte de respostas obsoletas.
- **Exportação, Suporte, PWA e Segurança**: fallback `.svg` legítimo, sanitização HTML/SVG, SemVer 2.0.0 completo, cooldown anti-spam de 15s no suporte, `clipboard` resiliente em HTTP LAN, varredura ampliada de segredos e carimbo automático de versão no Service Worker.

---

## 📦 Detalhamento Técnico das Modificações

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

## 🛠️ Comando para Gerar o Próximo Release
```bash
npm run release 1.9.0-beta.4
```

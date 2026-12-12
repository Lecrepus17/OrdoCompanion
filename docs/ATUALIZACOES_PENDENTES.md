# 📋 Atualizações Pendentes para o Próximo Release

> **Versão Atual Publicada**: `1.8.0-beta.2` (Android `versionCode: 17`)  
> **Versão Sugerida**: `1.8.0-beta.3` (Motivo: **Minor/Beta Increment** — Painel do Mestre com Balanceador/Escudo/Cenas de Horror/Mural de Pistas/Timer & Som, VTT com segurança reforçada e espelhamento, Retrato + Diário de Sessões, Packs Curados via Prova de PDF, QoL Onboarding/Atalhos PC e Nova Identidade Visual Multiplataforma)  
> **Última Atualização**: 2026-12-12 00:40

> [!IMPORTANT]
> **Isolamento Estrito de Ciclo**: Este arquivo acumula **exclusivamente** o que for desenvolvido a partir de agora para a futura versão (`1.8.0-beta.3`). Tudo o que pertenceu à `v1.8.0-beta.2` e versões anteriores já foi exportado para `docs/RELEASE_NOTES.md` e arquivado em `docs/HISTORICO_RELEASES.md`.

---

## 🚀 Resumo do Próximo Release v1.8.0-beta.3 (Changelog de Usuário)
- **Painel do Mestre — Balanceador de Encontros (`SOL-MEL-005`)**: Cálculo automático de equilíbrio tático comparando a soma de NEX dos agentes vinculados (incluindo Sobreviventes por Estágio 1–5) contra o VD das ameaças da campanha, com faixas de dificuldade, filtro de ameaças vivas e alertas de economia de ações/Dano Massivo.
- **Painel do Mestre — Escudo do Mestre 100% Offline (`SOL-MEL-005`)**: Modal de referência rápida com 6 seções canônicas (*DTs & Testes*, *Ações & Alcances*, *Manobras*, *Cobertura & Camuflagem*, *Medo/SAN* e *Interlúdio/Recuperação*), busca instantânea em todas as tabelas e layout responsivo para celular e PC.
- **Mesa Virtual VTT — Segurança, Sussurros & Handouts (`SOL-MEL-006`)**: Códigos de sala mais fortes (6–8 caracteres via `expo-crypto`), PIN opcional (SHA-256), trava de sala contra novos ingressos, expulsão de participantes, validação estrita de `masterId` em eventos privilegiados, modo de rolagem secreta/sussurro ao Mestre e envio rápido de handouts/pistas públicas ou privadas.
- **Direitos Autorais & Packs Curados Sob Demanda (`SOL-ERR-004`)**: Isolamento completo dos textos protegidos de terceiros fora do repositório e do bundle público (mantendo apenas 68 entidades essenciais livres + catálogo de 11 livros), explicitação de escopo da licença GPL-3.0 (código-fonte apenas) e entrega sob demanda de packs curados via prova criptográfica real de posse do PDF (chunks SHA-256 sem estourar RAM) com cache offline e fallback local.
- **Sobrevivendo ao Horror — Rastreador de Perseguição & Furtividade (`SOL-MEL-007`)**: Novo modal na Central do Mestre (com espelhamento ao vivo no VTT) para cenas de Perseguição (trilha de sucessos/falhas, distância, Criar Obstáculo -5 DT, Esforço Extra, Despistar e Tabela 2.3) e Furtividade (Visibilidade individual e do grupo ≥ 5, Distrair progressivo e Tabela 2.4).
- **Retrato do Agente & Diário de Sessões (`SOL-MEL-008`)**: Foto/Avatar personalizado de até 40KB (compressão automática Web/PC e seletor nativo sem permissões invasivas no Android) exibido na Ficha, listagem, VTT e Cards PNG/SVG, além de Diário de Sessões datado por agente e campanha com mesclagem offline sem perda de anotações.
- **Mural de Investigação, Timer de Tensão & Mesa de Som Enxuta (`SOL-MEL-009`)**: Mural de pistas, suspeitos e locais adaptativo (lista conectada no celular e quadro visual no Tablet/PC, com ocultação de segredos ao espelhar no VTT), Timer de Tensão sincronizável com contagem ao vivo na Mesa Virtual e 6 presets sonoros procedurais no PC/Web (zero `.mp3` embutidos no APK).
- **Qualidade de Vida — Onboarding & Atalhos PC (`SOL-MEL-010`)**: Boas-vindas inicial pulável de 3 passos (operação offline, LGPD/Termos e desbloqueio via PDF) e atalhos `Ctrl+K`/`Cmd+K` (Busca Rápida global com abertura direta de dossiês) e `Esc` (pilha de fechamento de modais) no Desktop/PWA.
- **Nova Identidade Visual Multiplataforma (`SOL-MEL-011`)**: Ícone renovado de alto contraste (sem texto ilegível em tamanho pequeno), Splash Screen com lockup vertical sobre fundo `#0A0A0C` unificado (eliminando o flash branco no Android), novo banner 16:9 no repositório/vídeo e atualização dos ícones do PWA Desktop (`sw.js` `v3`), APK Android e bloco *Sistema & Atualizações* do Perfil.

---

## 📦 Detalhamento Técnico das Modificações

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

## 🛠️ Comando para Gerar o Próximo Release
```bash
npm run release 1.8.0-beta.3
```

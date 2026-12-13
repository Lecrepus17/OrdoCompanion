# 📋 Atualizações Pendentes para o Próximo Release

> **Versão Atual Publicada**: `1.8.0-beta.4` (Android `versionCode: 19`)  
> **Versão Sugerida**: `1.8.0-beta.5` (Motivo: Patch — correção do leitor PDF Web/PC, evolução da Mesa Virtual VTT, Armaria/categorias canônicas/navegação Web, Armadura dos Couraças, progressão NEX 35%/INT, compressão de avatar Android, consentimento LGPD memorizado e diálogo curto entre 2 personas no G.L.I.T.C.H.)  
> **Última Atualização**: 2026-12-13 17:03

> [!IMPORTANT]
> **Isolamento Estrito de Ciclo**: Este arquivo acumula **exclusivamente** o que for desenvolvido a partir de agora para a futura versão (`1.8.0-beta.5`). Tudo o que pertenceu à `v1.8.0-beta.4` e versões anteriores já foi exportado para `docs/RELEASE_NOTES.md` e arquivado em `docs/HISTORICO_RELEASES.md`.

---

## 🚀 Resumo do Próximo Release v1.8.0-beta.5 (Changelog de Usuário)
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

---

## 📦 Detalhamento Técnico das Modificações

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

## 🛠️ Comando para Gerar o Próximo Release
```bash
npm run release 1.8.0-beta.5
```

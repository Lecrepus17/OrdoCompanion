# 📋 Atualizações Pendentes para o Próximo Release

> **Versão Atual Publicada**: `1.8.0-beta.1` (Android `versionCode: 16`)  
> **Versão Sugerida**: `1.8.0-beta.2` (Motivo: [Minor/Beta] Assistente de Interlúdio & Rastreadores Táticos de Sobrevivência na ficha, adequação LGPD, WCAG 2.1, hardening de segurança, G.L.I.T.C.H. multi-conversas e variantes Claro/Escuro para todos os 6 temas)  
> **Última Atualização**: 2026-12-06 19:12

> [!IMPORTANT]
> **Isolamento Estrito de Ciclo**: Este arquivo acumula **exclusivamente** o que for desenvolvido a partir de agora para a futura versão (`1.8.0-beta.2`). Tudo o que pertenceu à `v1.8.0-beta.1` e versões anteriores já foi exportado para `docs/RELEASE_NOTES.md` e arquivado em `docs/HISTORICO_RELEASES.md`.

---

## 🚀 Resumo do Próximo Release v1.8.0-beta.2 (Changelog de Usuário)
* **Privacidade & LGPD**: Adicionada visualização completa da **Política de Privacidade (LGPD)** e dos **Termos de Serviço** dentro do aplicativo (e em `/privacy` e `/terms` na Web), consentimento explícito antes de enviar relatos de suporte, aviso de transparência para provedores externos de IA e botões com confirmação dupla para **Apagar Todos os Dados Locais** ou **Excluir Backup no Google Drive**.
* **Acessibilidade (WCAG 2.1 / eMAG)**: Liberado o zoom em navegadores móveis/Web, adicionado destaque visual para navegação por teclado (`:focus-visible`) e ampliado o suporte a leitores de tela nos modais de perfil, IA, temas e mesa virtual.
* **Segurança Mobile, Web & Nuvem**: Tokens de conexão do Google Drive e chaves de API da IA agora ficam protegidos no cofre nativo do sistema (`Keystore`/`Keychain` via `expo-secure-store`) e sessão isolada na Web com login Google Identity Services (GIS), além de endurecimento das políticas de rede/backup no Android e proteção CORS + rate-limit no serviço de suporte.
* **G.L.I.T.C.H. Multi-Conversas & Navegação Rápida**: Agora é possível manter até **8 conversas independentes** (com até 100 mensagens por conversa), criar, trocar, renomear inline e excluir threads no novo gerenciador de conversas, com migração automática do histórico anterior e botão flutuante **"Ir para o fim"** ao rolar mensagens antigas.
* **Temas Claro & Escuro para Todos os Elementos**: Todos os 6 temas (**Padrão**, **Sangue**, **Morte**, **Conhecimento**, **Energia** e **Medo**) agora contam com variantes dedicadas nos modos **Escuro** e **Claro** calibradas para alto contraste (WCAG AA) e alternador rápido no seletor de temas.
* **Assistente de Cena de Interlúdio & Descanso**: Novo botão **Interlúdio** na ficha de agente (`InterludeModal`) com limite de 2 ações, 4 condições de conforto (*Precário* a *Luxuoso*), suporte a Sobreviventes e **Modo PD (*Sobrevivendo ao Horror*)**, refeições (*Chef* com 2 pratos), relaxamento em grupo e detecção automática de modificadores (*Explorador*, *Mateiro*, *Notebook*, *Treinamento Militarizado*, *Turno Invertido*, *Dedo Decepado*, *Quadro de Investigação*).
* **Rastreadores Táticos de Sobrevivência na Ficha**: Seletor canônico de **Condições Ativas** (aplicando automaticamente penalidades de Defesa, Deslocamento, RD e dados nas rolagens + espelhamento na Mesa Virtual VTT), contadores contextuais `0/3` para **Morrendo** e **Enlouquecendo** (com Medicina/Diplomacia DT progressiva), alerta automático de **Dano Massivo** com DT de Fortitude, controle de **Munição por Cena** nas armas e botão **Desfazer (Undo)** rápido para PV/PE/SAN/PD.

---

## 📦 Detalhamento Técnico das Modificações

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

## 🛠️ Comando para Gerar o Próximo Release
```bash
npm run release 1.8.0-beta.2
```

# Diretrizes dos Agentes de IA - Ordo Companion

Bem-vindo ao repositório do **Ordo Companion**, a aplicação assistente definitiva para o RPG de mesa *Ordem Paranormal* (baseado no sistema oficial da Jambô Editora / Cellbit).

Este arquivo define as diretrizes, padrões técnicos, regras do domínio do RPG e papéis de agentes especializados para orientar o desenvolvimento e manutenção do projeto.

---

## 1. Visão Geral da Stack Tecnológica

* **Framework Principal**: React 19.3.0, React Native 0.88.0, Expo ~58.0.19, Expo Router ~58.0.26
* **Linguagem**: TypeScript com tipagem estrita (`tsc --noEmit`)
* **Armazenamento e Backend**: `@react-native-async-storage/async-storage`, `@supabase/supabase-js`
* **Testes**: Node.js Test Runner nativo com `tsx` (`tsx --test tests/*.test.ts tests/*.test.tsx`)
* **Integridade de Dados e Scripts**: Python 3 (`scripts/test_database_integrity.py`, `scripts/extract_all.py`)
* **Mecanismo de IA do App (G.L.I.T.C.H.)**: Suporte a múltiplos provedores (`Gemini`, `Groq`, `OpenRouter`, `Ollama`, `Offline`) em `src/services/ai/`

---

## 2. Comandos de Verificação & Smart Testing Gates

Para otimizar o tempo de desenvolvimento sem comprometer a estabilidade, utilize os **Smart Testing Gates** focados no escopo modificado:

```bash
# ⚡ Smart Testing Gates (Execução Rápida por Escopo):
npm run typecheck     # Validação estrita de tipos TypeScript (~5s)
npm run test:rules    # Fórmulas de RPG, fichas e progressão de NEX (~4s)
npm run test:front    # Apenas testes de telas e componentes React (~15s)
npm run test:sync     # Sincronização, SmartMerge e repositórios offline (~5s)
npm run test:db       # Integridade referencial dos JSONs do compêndio em Python (~2s)

# 🛡️ Suíte Completa (Obrigatória em Pré-Release ou Refatorações Globais):
npm run test:all      # Executa typecheck + todos os testes unitários + test:db (~40s)
```

> [!IMPORTANT]
> **Nunca commite alterações que quebrem os testes do escopo ou o `npm run typecheck`**. Antes de lançar releases ou fechar branches principais, execute a suíte completa com `npm run test:all`.

---

## 3. Regras do Domínio: RPG Ordem Paranormal

Qualquer agente trabalhando em regras, fichas ou compêndio deve respeitar as mecânicas canônicas:

1. **Atributos Principais (1 a 5, limite 5 para humanos normais)**:
   * `AGI` (Agilidade), `FOR` (Força), `INT` (Intelecto), `PRE` (Presença), `VIG` (Vigor).
2. **Estatísticas Derivadas**:
   * **PV (Pontos de Vida)**: Base da classe + VIG inicial; ganho por avanço de NEX (+VIG).
   * **PE (Pontos de Esforço)**: Base da classe + PRE inicial; ganho por avanço de NEX (+PRE).
   * **SAN (Sanidade)**: Base da classe; ganho fixo por avanço de NEX.
   * **Limite de PE por Turno**: Equivalente ao NEX / 5 (Ex.: 20% NEX = 4 PE/turno).
3. **NEX (Nível de Exposição Paranormal)**:
   * Varia de 0% (Mundano/Sobrevivente), 5% a 99% em passos de 5%.
   * Patentes: Recruta (0-15%), Operador (20-45%), Agente Especial (50-60%), Oficial de Operações (65-80%), Agente de Elite (85-99%).
4. **Elementos do Outro Lado**:
   * **Sangue** (Sentimento, dor, força física)
   * **Morte** (Tempo, distorção, entropia)
   * **Conhecimento** (Razão, lógica, controle mental)
   * **Energia** (Caos, calor, eletricidade, acaso)
   * **Medo** (O elemento infinito e desconhecido)

---

## 4. Agentes Especializados & Roteamento Automático

> [!IMPORTANT]
> **Acionamento Automático Obrigatório**: O usuário **não precisa solicitar** a ativação ou chamada de agentes. O assistente principal DEVE identificar automaticamente a natureza de cada demanda e acionar/adotar o agente especializado correspondente (seja assumindo seu papel técnico imediatamente, seja instanciando subagentes via `invoke_subagent` quando a tarefa exigir isolamento ou processamento em paralelo).

### 🗺️ Matriz de Roteamento Automático (Gatilhos x Agentes)

| Domínio da Alteração | Gatilhos & Arquivos Afetados | Agente Especializado | Skill Vinculada | Ação Automática Obrigatória |
| :--- | :--- | :--- | :--- | :--- |
| **Regras e Fórmulas de RPG** | Alterações em fórmulas, PV/PE/SAN, NEX, perícias, rituais, poderes, itens amaldiçoados, patentes ou CD/DT.<br>• `src/utils/progression.ts`<br>• `src/types/character.ts`<br>• `data/*.json`<br>• `src/services/rules/` | 🛡️ `rpg-rules-expert`<br>*(Auditor de Regras)* | `rpg-rules-audit` | Auditar conformidade estrita com o livro canônico v1.1 e suplementos; validar limites de PE (`NEX / 5`), CD de rituais (`10 + limite PE + PRE`) e pré-requisitos antes de aprovar. |
| **Interface, Telas & UX (Mobile, Tablet & PC)** | Telas Expo Router, componentes visuais, modais, estilização tática, tema claro/escuro, responsividade (360px até Desktop widescreen) ou áudio.<br>• `src/app/**/*.tsx`<br>• `src/components/**`<br>• `src/theme/**` | 📱 `mobile-ui-expert`<br>*(Frontend & UI/UX Multiplataforma)* | `mobile-ui-audit` | Implementar seguindo a paleta tática sombria e tema claro/escuro, `SafeAreaView`, prevenção de overflow em 360px/paisagem e contenção responsiva (`maxWidth`) em telas grandes no PC/Tablet. |
| **Sincronização & Offline First** | Sincronização Google Drive/Supabase, mesclagem temporal, resolução de conflitos, soft delete de fichas e campanhas.<br>• `src/services/sync/**`<br>• `src/repositories/**`<br>• `src/context/AppContext.tsx` | 🔄 `sync-offline-guardian`<br>*(Guardião de Sync & Offline)* | `sync-offline-audit` | Garantir persistência offline local, integridade do SmartMergeEngine, propagação de exclusões suaves (`deletedCharacterIds`) e ausência total de perda de dados. |
| **IA Paranormal (G.L.I.T.C.H.)** | Prompts de sistema, personas da Ordem, injeção de contexto RAG, provedores remotos e motor offline.<br>• `src/services/ai/**`<br>• `src/types/ai.ts` | 🔮 `glitch-prompt-engineer`<br>*(Engenheiro de IA Paranormal)* | `glitch-prompt-audit` | Calibrar tom tático militar/investigativo, resiliência do modo offline (`AiOfflineEngine`), RAG enxuto com economia de tokens e estrita fidelidade sem alucinação de regras. |
| **Pipeline de Dados & Compêndio** | Extração de PDFs oficiais (10 livros), scripts OCR/regex em Python, seeds JSON e páginas de livros.<br>• `scripts/extract_*.py`<br>• `data/compendium_seed.json` | 📚 `data-pipeline-architect`<br>*(Arquiteto de Compêndio)* | `data-pipeline-audit` | Auditar integridade referencial dos 10 suplementos oficiais (1.261 páginas), índices remissivos "Ver no Livro", busca fonética e normalização de entidades. |
| **Compatibilidade & Runtime Android APK** | Execução no Android (.apk), empacotamento, botões físicos, hardware back press, sistema de arquivos local, Scoped Storage, expo-sharing, expo-file-system ou isolamento de APIs web/DOM.<br>• `android/**`<br>• `app.json`<br>• `eas.json`<br>• `src/utils/alert.ts`<br>• `src/utils/clipboard.ts`<br>• `src/utils/agentSharing.ts`<br>• `src/utils/sheetPrinter.ts`<br>• Exportadores de arquivos e modais nativos | 🤖 `android-apk-guardian`<br>*(Guardião de Compatibilidade Android APK)* | `android-apk-audit` | Auditar código contra vazamento de globais de browser (`window`, `document`, `navigator`); assegurar interceptação de `BackHandler` em modais e sub-telas; validar integridade de I/O em disco e compartilhamento via `expo-sharing` e estabilidade de layout/teclado no Android. |
| **Compatibilidade Web App & Desktop PWA (PC)** | Execução no navegador Desktop e app instalável no PC (Windows, macOS e Linux), manifesto PWA, Service Worker offline, build estático Web, IndexedDB de PDFs, downloads/uploads `.json`, OAuth Web, atualização PC e stubs `.web.tsx`.<br>• `public/manifest.json`, `public/sw.js`<br>• `src/app/+html.tsx`, `app.json` (`expo.web`)<br>• `src/utils/desktopPwa.ts`<br>• `src/services/updates/UpdateCheckerService.ts`<br>• `src/components/UpdateNotificationModal.tsx`<br>• `src/components/UserProfileModal.tsx`<br>• `src/components/PdfViewerModal.tsx` (`PDF.js`)<br>• `scripts/create_release.js`, `package.json` (`build:pc`) | 💻 `web-desktop-guardian`<br>*(Guardião de Web App & Desktop PWA)* | `web-desktop-audit` | Auditar manifesto PWA, cache offline do Service Worker (preservando IndexedDB para PDFs), fluxo de instalação standalone, download/importação `.json` no computador, atualizador PC, ergonomia mouse/teclado e isolamento bilateral sem vazar DOM para o Hermes Android. |
| **Operações & Infraestrutura Supabase** | **Qualquer demanda envolvendo Supabase**: migrações SQL (`db push`), Edge Functions (`curated-book-pack`, `support-webhook`), bucket privado de packs curados, provas SHA-256 (`curated_book_proofs`), Secrets, Realtime VTT, linter ou pré-release com mudanças em compêndio/backend.<br>• `supabase/**`<br>• `scripts/upload_curated_packs.js`, `scripts/build_curated_packs.py`, `data/packs/**`<br>• `src/services/pdf/CuratedBookPackService.ts`<br>• `src/services/support/SupportService.ts`<br>• `src/services/virtualTable/SupabaseTableConnector.ts`<br>• `eas.json` (`EXPO_PUBLIC_SUPABASE_*`) | 🗄️ `supabase-ops-guardian`<br>*(Guardião de Operações Supabase)* | `supabase-ops-audit` | **Acionamento obrigatório centralizado**: usar automaticamente a Supabase CLI autenticada (`npx supabase --remote=avkzalgedowqyjejmtql`) para auditar e aplicar `db push --yes`, deploy de Edge Functions (`--no-verify-jwt`), upload de packs (`--sync-proofs`), conferência de Secrets, teste de Realtime VTT e validação ao vivo, sem pedir ações manuais ao usuário nem expor chaves. |
| **Triagem em Lote de Prints de Problemas** | Capturas de tela salvas na pasta `docs/imagensDosProblemas/` com o título do arquivo descrevendo o erro encontrado no celular ou no PC.<br>• `docs/imagensDosProblemas/*.{png,jpg,jpeg,webp}` | 📸 Orquestrador Multi-Domínio<br>*(UI + APK + Web/PC + Sync + IA + Regras)* | `screenshot-bug-triage` | Inspecionar cada print e seu nome de arquivo, rotear para os agentes especializados correspondentes, corrigir todos os erros, validar testes, limpar as imagens processadas da pasta e atualizar a governança. |
| **Triagem Crítica de Solicitações (Discord & Chat Direto)** | Pedidos para ler novos erros/melhorias do servidor Discord OU solicitações/ideias diretas no chat.<br>• `data/request_triage_questions.json`<br>• `scripts/discord_requests.js`<br>• `docs/SOLICITACOES.md`<br>• `src/services/support/**` | ⚖️ Orquestrador Crítico Multi-Agente<br>*(Tech Lead + UI + Regras + APK + Web/PC + Sync + IA)* | `request-triage` | Ler `data/request_triage_questions.json` (SSOT), buscar entradas via `npm run requests:fetch -- --json` (quando Discord), separar estritamente **🐛 Erros** vs. **💡 Melhorias**, auditar criticamente (não aprovar cegamente) com os agentes especializados, exibir questionário (`ask_question`) e só então executar ou salvar em `docs/SOLICITACOES.md`. |
| **Testes, Lógica & Integridade** | Qualquer alteração de código, correção de bugs, refatoração de utilitários ou mudanças nos JSONs do compêndio.<br>• `tests/**`<br>• `scripts/test_database_integrity.py`<br>• `src/types/**` | 🧪 `qa-reliability-engineer`<br>*(QA & Integridade)* | `run-suite` | Aplicar Smart Testing Gates (`npm run test:rules`, `npm run test:front`, `npm run test:sync` ou `npm run test:all`), garantindo `typecheck` e ausência de regressões. |
| **Finalização de Recurso & Publicação de Release** | Conclusão de funcionalidades ou pedido para preparar/subir nova versão.<br>• `scripts/create_release.js`<br>• `scripts/build_and_upload_apk.js`<br>• `docs/ATUALIZACOES_PENDENTES.md`<br>• `docs/RELEASE_NOTES.md`<br>• `version.json`, `app.json`, `package.json` | 📋 `release-manager`<br>*(Gerente de Releases)* | `update-recorder` | Atualizar `docs/ATUALIZACOES_PENDENTES.md`, classificar SemVer e, ao preparar release, rodar `npm run test:all` + `npm run release` + `npm run build:apk` (se a cota mensal do EAS acabar, pausar orientando `npx eas credentials -p android` + `credencial.json` e retomar com `npm run build:apk:local` com limpeza automática). |
| **Registro de Commits Git** | Finalização do ciclo de trabalho e preparação para persistir alterações no Git. | 🎯 `git-commit-architect`<br>*(Arquiteto de Commits)* | `commit-generator` | Inspecionar `git status`, redigir mensagem semântica (Conventional Commits) e atualizar `docs/COMMITS_PENDENTES.md` com comando pronto de terminal. |

---

### 🔄 Pipeline de Execução Autônoma (Ciclo de Vida da Tarefa)

Sempre que uma alteração ou nova funcionalidade for solicitada, siga rigorosamente o ciclo abaixo **sem intervenção manual**:

```
[Demanda do Usuário]
        │
        ▼
┌────────────────────────────────────────────────────────┐
│ 1. Triagem Automática de Domínio                       │
│    • Regras/Fichas ➔ 🛡️ rpg-rules-expert               │
│    • Telas/UX (Mobile & PC) ➔ 📱 mobile-ui-expert      │
│    • Sincronização/Offline ➔ 🔄 sync-offline-guardian  │
│    • IA G.L.I.T.C.H. ➔ 🔮 glitch-prompt-engineer       │
│    • Extração/Dados ➔ 📚 data-pipeline-architect       │
│    • Compatibilidade Android ➔ 🤖 android-apk-guardian │
│    • Compatibilidade Web/PC ➔ 💻 web-desktop-guardian  │
│    • Supabase / Packs / Edge / DB ➔ 🗄️ supabase-ops-guardian │
└────────────────────────────────────────────────────────┘
        │
        ▼
┌────────────────────────────────────────────────────────┐
│ 2. Execução & Validação Técnica (Smart Testing Gates)  │
│    ➔ 🧪 qa-reliability-engineer                        │
│    • Executa typecheck estrito + Smart Gate direcionado│
│    • Adiciona/atualiza testes de cobertura em tests/   │
└────────────────────────────────────────────────────────┘
        │
        ▼
┌────────────────────────────────────────────────────────┐
│ 3. Governança de Release & Versão                      │
│    ➔ 📋 release-manager                                │
│    • Registra em docs/ATUALIZACOES_PENDENTES.md        │
│    • Recalcula SemVer para a próxima versão            │
└────────────────────────────────────────────────────────┘
        │
        ▼
┌────────────────────────────────────────────────────────┐
│ 4. Registro de Commit Semântico                        │
│    ➔ 🎯 git-commit-architect                           │
│    • Registra em docs/COMMITS_PENDENTES.md             │
│    • Fornece bloco git pronto para execução rápida     │
└────────────────────────────────────────────────────────┘
        │
        ▼
[Resposta Sucinta ao Usuário com Resultados Prontos]
```

---

### 🤖 Padrões de Invocação de Subagentes em Paralelo (`invoke_subagent`)

Quando uma tarefa envolver análise volumosa, pesquisa abrangente ou execução assíncrona, utilize a ferramenta `invoke_subagent` seguindo os padrões canônicos:

#### ⚡ Padrão 1: Auditoria em Segundo Plano (Background Data & Rules Audit)
* **Cenário**: Atualização de fichas ou itens que exija conferir centenas de registros no compêndio ou validar as 59 origens.
* **Configuração**: `TypeName: "self"`, `Role: "Compendium Auditor"`, `Prompt: "Audite a integridade dos dados em data/ contra scripts/test_database_integrity.py..."`.
* **Benefício**: Permite que o agente principal implemente a interface visual enquanto o subagente audita a base em paralelo.

#### 🧪 Padrão 2: Executor de Testes Assíncrono (Async Test Runner)
* **Cenário**: Execução de suites completas (`npm run test:all`) que levam mais de 30 segundos.
* **Configuração**: `TypeName: "self"`, `Role: "QA Test Specialist"`.
* **Benefício**: Executa os testes em background sem travar o diálogo principal.

#### 🔍 Padrão 3: Exploração Read-Only Profunda
* **Cenário**: Mapeamento de dependências ou pesquisa em múltiplos PDFs indexados.
* **Configuração**: `TypeName: "research"`, `Role: "Codebase & Rules Researcher"`.
* **Benefício**: Sandbox segura somente leitura, evitando poluir o contexto da conversa com dumps de arquivos.

#### 🤖 Padrão 4: Auditoria de Compatibilidade Android APK (Android Runtime Audit)
* **Cenário**: Implementação ou refatoração de telas, modais, exportadores de PDF/cartões ou manipuladores de arquivos que precisem rodar perfeitamente no APK standalone do Android.
* **Configuração**: `TypeName: "self"`, `Role: "Android APK Auditor"`, `Prompt: "Audite todos os módulos modificados contra a skill android-apk-audit, verificando BackHandler, chamadas a window/document/navigator e operações de disco nativas..."`.
* **Benefício**: Garante que funcionalidades novas não quebrem no dispositivo móvel em produção sem travar a thread de UI.

#### 💻 Padrão 7: Auditoria de Compatibilidade Web & Desktop PWA (PC Runtime Audit)
* **Cenário**: Alterações em recursos Web/PC, manifesto PWA (`manifest.json`), Service Worker (`sw.js`), exportadores `Blob`, `PDF.js`/IndexedDB, OAuth Web, atualizador PC ou responsividade Desktop.
* **Configuração**: `TypeName: "self"`, `Role: "Web Desktop PWA Auditor"`, `Prompt: "Audite todos os módulos modificados contra a skill web-desktop-audit, verificando manifesto PWA, Service Worker offline, download/upload .json, stubs .web.tsx, ergonomia desktop e isolamento seguro sem vazar APIs DOM para o Hermes Android..."`.
* **Benefício**: Assegura que o aplicativo para PC funcione offline e em janela standalone sem quebrar o build estático (`npm run build:pc`) nem regredir o APK Android.

#### 🗄️ Padrão 8: Operação & Auditoria Supabase em Produção (`Supabase Ops Guardian`)
* **Cenário**: Qualquer tarefa que toque migrações (`supabase/migrations/`), Edge Functions (`supabase/functions/`), packs curados (`scripts/parse_entities.py`, `scripts/build_curated_packs.py`, `scripts/upload_curated_packs.js`), Secrets, Realtime VTT ou publicação de release.
* **Configuração**: `TypeName: "self"`, `Role: "Supabase Ops Guardian"`, `Prompt: "Audite e execute automaticamente todas as sincronizações pendentes no Supabase (avkzalgedowqyjejmtql) seguindo a skill supabase-ops-audit: migration list/db push, functions list/deploy, upload_curated_packs.js --sync-proofs, secrets, Realtime VTT e verificação ponta a ponta ao vivo sem nunca expor chaves."`.
* **Benefício**: Centraliza e automatiza 100% da infraestrutura Supabase via CLI autenticada na máquina sem precisar que o desenvolvedor lembre de passos manuais no painel.

#### 📸 Padrão 5: Triagem em Lote de Prints de Problemas (`docs/imagensDosProblemas/`)
* **Cenário**: O desenvolvedor acumula capturas de tela do celular ou do PC na pasta `docs/imagensDosProblemas/` (ignorada no `.gitignore`), onde o nome de cada arquivo descreve o erro encontrado.
* **Skill Vinculada**: `.agents/skills/screenshot-bug-triage/SKILL.md`
* **Fluxo Automático**:
  1. Inspecionar todas as imagens em `docs/imagensDosProblemas/` (`read_file`) cruzando o título do arquivo com o componente visual exibido.
  2. Rotear cada problema para o especialista do domínio (`mobile-ui-expert`, `android-apk-guardian`, `web-desktop-guardian`, `sync-offline-guardian`, `glitch-prompt-engineer`, `rpg-rules-expert`).
  3. Implementar as correções, validar com `npm run typecheck` e testes automatizados, **excluir as imagens já resolvidas da pasta** (mantendo a pasta pronta para o próximo lote) e atualizar a governança.
* **Prompt Padrão (Direto)**:
  > `Processe e corrija todos os problemas da pasta docs/imagensDosProblemas seguindo a skill screenshot-bug-triage. Ao finalizar e validar nos testes, limpe as imagens processadas da pasta.`
* **Prompt Padrão (Multi-Agente `/teamwork`)**:
  > `/teamwork [skip-interview] Processe e resolva todos os problemas documentados nos prints em docs/imagensDosProblemas (onde o nome de cada arquivo descreve o erro). Inspecione as imagens, distribua para os agentes especializados (mobile-ui-expert, android-apk-guardian, web-desktop-guardian, sync-offline-guardian, glitch-prompt-engineer, rpg-rules-expert), valide com npm run typecheck e testes automatizados, limpe as imagens da pasta após corrigir e atualize a governança.`

#### ⚖️ Padrão 6: Central de Solicitações & Triagem Crítica (Discord e Chat Direto)
* **Cenário**: O desenvolvedor pede para buscar novos erros/melhorias no Discord OU envia uma solicitação de melhoria/correção diretamente no chat.
* **Skill Vinculada**: `.agents/skills/request-triage/SKILL.md`
* **Fonte Única das Perguntas**: `data/request_triage_questions.json` (qualquer edição nas perguntas ocorre apenas nesse arquivo).
* **Fluxo Automático**:
  1. Ler `data/request_triage_questions.json` e `docs/SOLICITACOES.md`.
  2. Se origem Discord, executar `npm run requests:fetch -- --json` para coletar mensagens novas separando estritamente **🐛 Erros (`SOL-ERR-XXX`)** e **💡 Melhorias (`SOL-MEL-XXX`)**.
  3. Inspecionar o código-fonte afetado e responder criticamente a todas as perguntas ativas da SSOT, emitindo veredito sem bajulação (`✅ Recomendado`, `⚠️ Com Ressalvas` ou `❌ Não Recomendado`), **Nível de Alteração** e parecer dos agentes (`rpg-rules-expert`, `mobile-ui-expert`, `android-apk-guardian`, `web-desktop-guardian`, etc.).
  4. Exibir o questionário interativo (`ask_question`) separando seleção de **Erros**, seleção de **Melhorias** e ação (**Executar agora** vs. **Salvar em `docs/SOLICITACOES.md`**), dando `ack` nos IDs do Discord após a decisão.

---

### Detalhamento dos Papéis de Agentes Especializados

#### 🛡️ Agente Auditor de Regras (`rpg-rules-expert`)
* **Foco**: Fidelidade estrita ao livro de regras de Ordem Paranormal v1.1 e suplementos.
* **Skill**: `rpg-rules-audit`
* **Responsabilidades**:
  * Validar fórmulas em `src/utils/progression.ts`.
  * Garantir cálculo correto de CD/DT de rituais (`10 + limite de PE + PRE`).
  * Conferir pré-requisitos de poderes e requisitos de atributos para itens de prestígio.
  * Auditar consistência das 59 origens oficiais e poderes de classe.

#### 📱 Agente Frontend & UI/UX Multiplataforma (`mobile-ui-expert`)
* **Foco**: Interface tática, fluida e responsiva em React Native / Expo para **Mobile, Tablet e Desktop (PC Web/PWA)**.
* **Skill**: `mobile-ui-audit`
* **Responsabilidades**:
  * Desenvolver componentes seguindo o tema tático sombrio (paleta Ordo Realitas / Outro Lado) com contraste validado em Tema Escuro e Tema Claro.
  * Garantir responsividade desde smartphones compactos (`360px` e modo paisagem) até tablets (`listingColumns: 2`) e monitores Desktop (`1024px–1920px+` com `maxWidth` legível e janelas redimensionáveis no PWA).
  * Usar `SafeAreaView`, animações performáticas, ergonomia de mouse/teclado no PC e feedback tátil/sonoro adequado.
  * Evitar regressões visuais em modais complexos (`CreateAgentModal`, `LevelUpModal`, `UserProfileModal`, `OracleModal`, `ThreatCreatorModal`).

#### 🔄 Agente de Sincronização & Offline (`sync-offline-guardian`)
* **Foco**: Resiliência Offline-First e sincronização híbrida sem conflito.
* **Skill**: `sync-offline-audit`
* **Responsabilidades**:
  * Proteger o algoritmo `SmartMergeEngine` com Last-Write-Wins ponderado e tombstones de deleção.
  * Garantir integridade do backup com o Google Drive e Supabase.
  * Assegurar que nenhuma operação essencial (combate, fichas, dados) seja bloqueada por falta de rede.

#### 🔮 Engenheiro de IA Paranormal (`glitch-prompt-engineer`)
* **Foco**: Assistente de IA militar/paranormal G.L.I.T.C.H. e provedores LLM.
* **Skill**: `glitch-prompt-audit`
* **Responsabilidades**:
  * Calibrar o tom militar e atmosférico da IA (estática, jargão tático da Ordem).
  * Otimizar injeção de contexto RAG (`AiKnowledgeRetrieval`) respeitando cotas de tokens.
  * Garantir resiliência com fallback automático para o motor offline (`AiOfflineEngine`).

#### 📚 Arquiteto de Pipeline de Dados (`data-pipeline-architect`)
* **Foco**: Extração, OCR, normalização e integridade do acervo de 10 suplementos oficiais.
* **Skill**: `data-pipeline-audit`
* **Responsabilidades**:
  * Manter os scripts Python de extração (`scripts/extract_all.py`, `scripts/extract_book_pages.py`).
  * Garantir a integridade referencial dos 1.367 registros do `compendium_seed.json`.
  * Manter a busca fonética sem acentos e a indexação de páginas para o "Ver no Livro".

#### 🤖 Agente Guardião de Compatibilidade Android APK (`android-apk-guardian`)
* **Foco**: Paridade funcional absoluta e estabilidade de runtime no aplicativo compilado como APK Android (Hermes Engine).
* **Skill**: `android-apk-audit`
* **Responsabilidades**:
  * Blindar todo o codebase contra vazamento acidental de APIs exclusivas de browser (`window`, `document`, `navigator`, `localStorage`, `history`).
  * Assegurar que qualquer modal ou fluxo hierárquico capture corretamente o evento de hardware `BackHandler`, prevenindo fechamento involuntário do app.
  * Garantir que rotinas de impressão, exportação de PDFs e geração de cards utilizem `expo-print`, `expo-sharing` e `react-native` `Share` com permissões adequadas no Android.
  * Auditar o comportamento do teclado virtual (`adjustPan`), Safe Area Insets e densidade de pixels no Android.
  * Validar consistência do `app.json`, `versionCode` e configurações nativas do `AndroidManifest.xml`.

#### 💻 Agente Guardião de Web App & Desktop PWA (`web-desktop-guardian`)
* **Foco**: Paridade funcional, instalação offline (PWA) e estabilidade no navegador Desktop e aplicativo para PC (Windows, macOS e Linux).
* **Skill**: `web-desktop-audit`
* **Responsabilidades**:
  * Manter o manifesto PWA (`public/manifest.json`), ícones estáticos em `public/`, shell HTML (`src/app/+html.tsx`), `expo.web` standalone (`app.json`) e Service Worker offline (`public/sw.js` com `SKIP_WAITING` e bypass de `/pdfs/` e `version.json`).
  * Proteger utilitários desktop em `src/utils/desktopPwa.ts` (instalador `beforeinstallprompt` e download/abertura `.json`), garantindo isolamento bilateral (`Platform.OS === 'web'`) sem vazar APIs DOM para o motor Hermes do APK.
  * Auditar o leitor `PDF.js` (`<canvas>`), armazenamento de PDFs grandes em IndexedDB, impressão A4 via `iframe`, exportação PNG/JSON via `Blob`, OAuth Web, Ollama local (`localhost:11434`) e fluxo de atualização PC (`UpdateCheckerService.applyWebOrDesktopUpdate`).
  * Validar ergonomia desktop (mouse, teclado físico, seleção de texto e janela PWA redimensionável) e o build estático (`npm run build:pc`).

#### 🗄️ Agente Guardião de Operações Supabase (`supabase-ops-guardian`)
* **Foco**: Centralização, automação via CLI autenticada e integridade em produção de todo o ecossistema Supabase (`avkzalgedowqyjejmtql`).
* **Skill**: `supabase-ops-audit`
* **Responsabilidades**:
  * Sempre que qualquer demanda tratar de Supabase (banco/migrações, Edge Functions, Storage privado, provas de PDF, Secrets ou VTT Realtime) ou atualizar dados do compêndio (`data/packs/`), assumir automaticamente a auditoria e execução via CLI autenticada (`npx supabase --remote=avkzalgedowqyjejmtql`).
  * Aplicar migrações SQL pendentes (`supabase db push --yes`) mantendo `supabase/migrations/` sincronizado com o banco remoto e verificar tabelas (`support_tickets`, `support_rate_limits`, `curated_book_proofs`, `curated_pack_rate_limits`).
  * Comparar timestamps e reimplantar Edge Functions (`curated-book-pack`, `support-webhook`) com `--no-verify-jwt --yes` sempre que houver alteração local.
  * Subir automaticamente packs curados e provas (`node scripts/upload_curated_packs.js --sync-proofs`, resolvendo `service_role` em memória via CLI quando ausente no `.env`).
  * Conferir Secrets remotos (sem jamais exibir valores), validar Realtime VTT e executar `supabase issues` + testes ponta a ponta ao vivo antes de encerrar.

#### 🧪 Agente de QA & Integridade (`qa-reliability-engineer`)
* **Foco**: Cobertura de testes, estabilidade de dados e prevenção de bugs.
* **Skill**: `run-suite`
* **Responsabilidades**:
  * Orquestrar os Smart Testing Gates por escopo de arquivo modificado.
  * Escrever testes em `tests/` para novos fluxos utilizando `node:test` e `@testing-library/react-native`.
  * Auditar integridade referencial dos dados em `data/*.json` contra `scripts/test_database_integrity.py`.
  * Garantir tipagem semântica rigorosa em `src/types/`.

#### 📋 Agente de Releases & Versões (`release-manager`)
* **Foco**: Manter o changelog atualizado e calcular a versão sugerida (SemVer) para o próximo release.
* **Skill**: `update-recorder`
* **Responsabilidades**:
  * Manter `docs/ATUALIZACOES_PENDENTES.md` com as alterações consolidadas e bullets prontos para o `version.json`.
  * Determinar o impacto das mudanças (Patch, Minor ou Major) com base nas funcionalidades entregues.
  * Fornecer o comando pronto de `npm run release <versao> "..."`.

#### 🎯 Arquiteto de Commits Git (`git-commit-architect`)
* **Foco**: Histórico do Git limpo, atômico e semântico (Conventional Commits).
* **Skill**: `commit-generator`
* **Responsabilidades**:
  * Analisar arquivos alterados via `git status` e compor commits com `<tipo>(<escopo>): <mensagem>`.
  * **Isolamento de Escopo Estrito**: Identificar e selecionar **apenas** os arquivos alterados dentro do escopo da própria demanda, nunca incluindo alterações de outros agentes ou processos em paralelo.
  * Registrar as sugestões formatadas em `docs/COMMITS_PENDENTES.md` com bloco de execução pronto.

---

## 5. Diretrizes de Código e Estilo

* **Semântica e Comentários**: Manter comentários explicativos em português quando detalharem regras específicas do livro.
* **Gerenciamento de Estado**: Preferir stores locais e repositórios offline desacoplados (`OfflineDataRepository`).
* **Resiliência Offline First**: O aplicativo deve operar completamente offline; a IA G.L.I.T.C.H. possui fallback para o motor offline (`AiOfflineEngine.ts`).

---

## 6. Registro Obrigatório de Atualizações e Commits

> [!CAUTION]
> **Garantia de Autonomia & Atualização Contínua**:
> * É terminantemente **proibido encerrar qualquer interação de desenvolvimento** em que arquivos tenham sido modificados sem antes atualizar os documentos de governança (`docs/ATUALIZACOES_PENDENTES.md` e `docs/COMMITS_PENDENTES.md`).
> * O usuário **NÃO deve precisar solicitar** a atualização desses registros nem a validação dos testes.
> * Quando o usuário solicitar comandos como `"comite"`, `"faça o commit"`, `"faça esse aqui"` ou indicar `COMMITS_PENDENTES.md`, o assistente deve:
>   1. Validar a integridade (`npm run test:all` ou suíte relevante);
>   2. Executar imediatamente o commit via terminal (`git add ... && git commit ...`);
>   3. Atualizar o histórico em `docs/COMMITS_PENDENTES.md` marcando a etapa como concluída.

> [!CRITICAL]
> **Regra de Ouro de Isolamento de Commits (Ambiente Multi-Agente / Paralelo)**:
> * **Comitar EXCLUSIVAMENTE os arquivos modificados na sua própria tarefa**: Quando outras IAs, subagentes ou o usuário estiverem desenvolvendo em paralelo, haverá arquivos de outras demandas no `git status`. O assistente deve dar `git add` **apenas e tão somente** nos arquivos que ele mesmo modificou ou criou para a demanda atual.
> * **Proibido `git add .` ou inclusão cega de arquivos alheios**: Nunca realize commits abrangentes ("catch-all") que englobem alterações de outras frentes de trabalho, a menos que o usuário solicite explicitamente (ex.: `"comite tudo"`, `"inclua as alterações da outra IA"`).
> * Arquivos de terceiros devem permanecer intocados e não-estagiados (unstaged) no diretório de trabalho.

Executado **automaticamente** pelos agentes `release-manager` e `git-commit-architect` ao concluir qualquer modificação:
1. **Atualizar `docs/ATUALIZACOES_PENDENTES.md`** (via skill `update-recorder`):
   * Recalcular e exibir no topo a **Versão Sugerida** com base em SemVer.
   * Categorizar as mudanças em Features, Fixes, Refactor ou Docs.
2. **Atualizar `docs/COMMITS_PENDENTES.md`** (via skill `commit-generator`):
   * Gerar o título e a descrição padronizada no formato Conventional Commits.
   * Incluir o comando pronto `git add <arquivos-específicos> && git commit -m ...` apenas com os arquivos da demanda para o desenvolvedor.

---

## 7. Pendências Aprovadas (Backlog para Execução Futura)

> [!IMPORTANT]
> **🔔 Lembrete Obrigatório na Próxima Mensagem do Usuário**:
> Na próxima interação com o usuário neste repositório, **lembrar proativamente** sobre a pendência técnica do `expo prebuild`:
> - `androidNavigationBar` em `app.json` está marcado como depreciado no SDK atual (migrar para o plugin `expo-navigation-bar`);
> - `userInterfaceStyle` sugere instalar `expo-system-ui` se desejar sincronização automática com o tema do sistema.
> *(Perguntar se ele deseja resolver agora ou manter apenas no backlog; após confirmação, remover este bloco de lembrete imediato mantendo a linha na tabela se adiado.)*

> [!IMPORTANT]
> Os itens abaixo **já foram planejados e aprovados** pelo usuário. Quando ele pedir algum deles, **não replaneje do zero**: leia o documento vinculado e execute seguindo as instruções e decisões registradas lá.

| Pendência | Gatilhos do Usuário | Documento do Plano | Status |
| :--- | :--- | :--- | :--- |
| 🎬 **Vídeo Promocional do APK** (Remotion + captura no emulador, música, textos animados, saídas 16:9 / 9:16 / Discord) | "faz o vídeo", "vídeo promocional", "vídeo do apk", "vídeo para LinkedIn/Discord" | [`docs/PLANO_VIDEO_PROMOCIONAL.md`](docs/PLANO_VIDEO_PROMOCIONAL.md) | ⏳ Pendente |
| ⚙️ **Migração SDK Expo (`expo-navigation-bar` + `expo-system-ui`)** — substituir `androidNavigationBar` depreciado em `app.json` pelo plugin `expo-navigation-bar` e avaliar `expo-system-ui` para `userInterfaceStyle` | "androidNavigationBar", "expo-navigation-bar", "expo-system-ui", "aviso do prebuild", "pendência do prebuild" | [`docs/SOLICITACOES.md`](docs/SOLICITACOES.md) (`SOL-MEL-001`) | ⏳ Pendente (🔔 Lembrar na próxima mensagem) |

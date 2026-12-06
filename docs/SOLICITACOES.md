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

| ID | Origem / Protocolo | Resumo | Nível | Veredito IA | Agentes Envolvidos |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `SOL-ERR-004` | Chat Direto (`Auditoria Direitos Autorais + Ressalva`) | Governança de direitos autorais & download sob demanda da base curada via prova de posse do PDF: explicitar escopo GPL-3.0 (somente código-fonte) em `LICENSE`/`README.md`, retirar texto integral protegido do Git/bundle mantendo núcleo essencial + catálogo de assinaturas, e servir packs JSON curados/atualizados via Edge Function + Storage privado somente após validação real de posse do PDF (SHA-256 / chunks de bytes), salvando em cache offline local | 🔴 Arquitetural | ⚠️ Com Ressalvas | `data-pipeline-architect`, `sync-offline-guardian`, `android-apk-guardian`, `web-desktop-guardian`, `glitch-prompt-engineer` |

---

## 💡 Fila 2: Melhorias Aprovadas Aguardando Implementação (`SOL-MEL-XXX`)

| ID | Origem / Protocolo | Resumo | Nível | Veredito IA | Agentes Envolvidos |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `SOL-MEL-005` | Chat Direto (`Revisão de Produto`) | Central do Mestre: Balanceador automático de encontros (soma de NEX dos agentes vinculados vs. soma de VD das ameaças, contemplando Sobreviventes) + modal "Escudo do Mestre" 100% offline com tabelas rápidas (DTs, ações, manobras, cobertura/camuflagem, Medo/Loucura e recuperação) | 🟢 Baixo | ✅ Recomendado | `rpg-rules-expert`, `mobile-ui-expert`, `android-apk-guardian`, `web-desktop-guardian` |
| `SOL-MEL-006` | Chat Direto (`Auditoria VTT + Produto`) | Mesa Virtual (VTT): códigos de sala mais fortes (6–8 caracteres via `expo-crypto`), PIN opcional, trava de sala, expulsar participante, validação de `masterId` em eventos privilegiados, UI dedicada para rolagens secretas / sussurro ao Mestre e envio rápido de handouts/pistas | 🟡 Médio | ✅ Recomendado | `rpg-rules-expert`, `mobile-ui-expert`, `android-apk-guardian`, `web-desktop-guardian`, `sync-offline-guardian` |
| `SOL-MEL-007` | Chat Direto (`Revisão de Produto`) | Sobrevivendo ao Horror: rastreador dedicado na Central do Mestre (espelhável no VTT) para cenas de Perseguição (trilha de sucessos/falhas e distância) e Furtividade (marcador de Visibilidade por agente) | 🟡 Médio | ✅ Recomendado | `rpg-rules-expert`, `mobile-ui-expert`, `android-apk-guardian`, `web-desktop-guardian` |
| `SOL-MEL-008` | Chat Direto (`Revisão de Produto`) | Retrato/Avatar personalizado do agente (com redimensionamento/compressão estrita ≤ 40KB, Photo Picker nativo sem permissão invasiva, excluído de `ORDO-AG-v1:`, exibido na Ficha, VTT e Cards PNG) + Diário de Sessões datado por campanha/agente | 🟡 Médio | ⚠️ Com Ressalvas | `mobile-ui-expert`, `android-apk-guardian`, `web-desktop-guardian`, `sync-offline-guardian` |
| `SOL-MEL-009` | Chat Direto (`Revisão de Produto`) | Mural visual de investigação (vínculos de pistas/suspeitos/locais adaptativo: lista conectada em `360px` e quadro visual em Tablet/PC, espelhável no VTT) + Timer de Tensão e Mesa de Som opcional enxuta (áudio leve CC0 ≤ 1–2MB ou importado localmente pelo Mestre, nunca `.mp3` pesados embutidos no APK) | 🟠 Alto | ⚠️ Com Ressalvas | `mobile-ui-expert`, `android-apk-guardian`, `web-desktop-guardian` |
| `SOL-MEL-010` | Chat Direto (`Revisão de Produto`) | Qualidade de Vida (QoL): Onboarding inicial pulável de 3 passos (Offline-First, Privacidade/Termos e desbloqueio via PDF) + atalhos de teclado no Desktop/PWA (`Ctrl+K`/`Cmd+K` busca rápida global e `Esc` para fechar modais) | 🟢 Baixo | ✅ Recomendado | `mobile-ui-expert`, `android-apk-guardian`, `web-desktop-guardian` |
| `SOL-MEL-011` | Chat Direto (`Solicitação Dev — Identidade Visual`) | Redesign 100% original do logo e ícones do Ordo Companion (substituindo o emblema atual de terceiros por arte proprietária autêntica — ex.: Brasão Tático D20 + Olho/Sigilo da Ordem, sem texto miúdo no ícone e respeitando safe zone do Android Adaptive Icon), gerando todos os assets (`assets/`, `public/` e `android/app/src/main/res/mipmap-*`) | 🟡 Médio | ✅ Recomendado | `mobile-ui-expert`, `android-apk-guardian`, `web-desktop-guardian` |

---

## 🗓️ Roteiro de Execução por Sessão (Lotes de Produção)

Para economizar contexto/tokens e manter validação rigorosa (`npm run typecheck` + Smart Testing Gates) em cada etapa, execute **1 lote por conversa dedicada** *(os Lotes 1, 2, 3 e 4 já foram integralmente concluídos e arquivados no Histórico como `SOL-ERR-HIST-17`, `18`, `19`, `SOL-MEL-HIST-15`, `16`, `17` e `18`)*:

### Lote 5 — Central do Mestre & Mesa Virtual VTT (`SOL-MEL-005` + `SOL-MEL-006`)
* **Escopo & Arquivos Principais:**
  * `SOL-MEL-005`: Criar `src/utils/encounterBalancer.ts` (NEX do grupo × VD das ameaças, tratando Sobreviventes) e `src/components/MasterScreenModal.tsx` (Escudo do Mestre 100% offline com tabelas de referência rápida) em `src/app/(tabs)/master.tsx`.
  * `SOL-MEL-006`: Fortalecer `generateRoomCode()` (6–8 chars com `expo-crypto`) em `src/types/virtualTable.ts`, adicionar PIN opcional, trava de sala, expulsar participante e checagem de `masterId` em `src/services/virtualTable/SupabaseTableConnector.ts` e `LocalSimTableConnector.ts`, além de UI de rolagens secretas/sussurro e envio rápido de handouts em `src/app/(tabs)/table.tsx`.
* **Cuidados Obrigatórios:** Manter `LocalSimTableConnector` 100% compatível; fallback seguro de `expo-crypto` em ambiente de testes Node; layout responsivo das tabelas do Escudo em `360px` e Desktop widescreen.
* **Prompt para nova conversa:**
  > `Implemente o Lote 5 (SOL-MEL-005 e SOL-MEL-006) conforme especificado em docs/SOLICITACOES.md, validando com npm run typecheck e testes relacionados.`

### Lote 6 — Direitos Autorais & Download da Base Curada via Prova de Posse do PDF (`SOL-ERR-004`) *(Sessão Dedicada)*
* **Escopo & Arquivos Principais:**
  * Atualizar `LICENSE` e `README.md` explicitando que a GPL-3.0 aplica-se somente ao código-fonte (não a textos/imagens de terceiros).
  * Particionar dados protegidos em packs por livro (`data/packs/<bookId>.pack.json` com `packVersion`, fora do Git público) mantendo no bundle/Git apenas o núcleo essencial livre + catálogo de assinaturas.
  * Criar Edge Function `curated-book-pack` + Storage privado no Supabase que valida **prova real de posse do PDF** (SHA-256 / chunks de bytes reais, nunca apenas nome do arquivo) e entrega o pack curado atualizado; adaptar `src/services/pdf/PdfAccessService.ts`, `src/repositories/OfflineDataRepository.ts` e `scripts/test_database_integrity.py`.
* **Cuidados Obrigatórios:** Preservar streaming/amostragem sem carregar PDFs de 85MB inteiros na RAM no Android; suportar lista de hashes oficiais conhecidos + fallback para extrator local offline caso o usuário esteja sem internet ou com edição diferente; persistir pack baixado no `AsyncStorage`/`IndexedDB`.
* **Prompt para nova conversa:**
  > `Implemente o Lote 6 (SOL-ERR-004) conforme especificado em docs/SOLICITACOES.md, iniciando pelo mapeamento completo do pipeline de packs e validando com npm run test:all.`

### Lote 7 — Sobrevivendo ao Horror, Avatar/Diário, Mural de Pistas & QoL (`SOL-MEL-007` + `SOL-MEL-008` + `SOL-MEL-009` + `SOL-MEL-010`)
* **Escopo & Arquivos Principais:**
  * `SOL-MEL-007`: `src/components/HorrorSceneTrackerModal.tsx` para cenas de Perseguição e Furtividade (Visibilidade) em `master.tsx` + espelhamento VTT.
  * `SOL-MEL-008`: Diário de Sessões (`sessionLogs`) + Avatar do agente (compressão estrita ≤ 40KB via Photo Picker nativo / `<canvas>` Web, excluído de `ORDO-AG-v1:` e payloads repetitivos do VTT) na Ficha, VTT e `RecordImageCard.tsx`.
  * `SOL-MEL-009`: Mural de Investigação adaptativo (lista conectada em `360px` / quadro visual em Tablet+PC) + Timer de Tensão + Mesa de Som opcional enxuta (apenas SFX CC0 ≤ 1–2MB ou arquivos locais do Mestre).
  * `SOL-MEL-010`: `src/components/OnboardingModal.tsx` (3 passos puláveis ligados aos Termos/Privacidade) em `src/app/_layout.tsx` + atalhos PC/PWA (`Ctrl+K` busca rápida e `Esc` para fechar modais).
* **Cuidados Obrigatórios:** Teto de 40KB no avatar para proteger limite de ~6MB do `AsyncStorage` no Android; zero `.mp3` pesados no APK; listeners de teclado Web estritamente isolados com `Platform.OS === 'web'`.
* **Prompt para nova conversa:**
  > `Implemente o Lote 7 (SOL-MEL-007, SOL-MEL-008, SOL-MEL-009 e SOL-MEL-010) conforme especificado em docs/SOLICITACOES.md, validando com npm run typecheck e npm run test:all.`

### Lote 8 — Novo Logo Original & Identidade Visual (`SOL-MEL-011`)
* **Escopo & Arquivos Principais:**
  * Apresentar ao usuário 2–3 conceitos gerados (via `image-generator` / SVG vetorial) de um **logo 100% original** para o Ordo Companion, sem reutilizar artes de terceiros.
  * Após escolha do usuário, exportar SVG master + gerar PNGs otimizados para todas as plataformas: `assets/icon.png` (1024×1024), `assets/adaptive-icon.png` (com safe zone central de 66%), `assets/splash-icon.png`, `assets/favicon.png`, `public/icon.png`, `public/icon-512.png`, `public/favicon.png` e os `mipmap-*` em `android/app/src/main/res/`.
  * Atualizar também banner/logo completo (com tipografia **ORDO COMPANION**) para `README.md`, `UserProfileModal` / Splash e materiais promocionais (`video/`), mantendo o ícone do app limpo (apenas símbolo, sem texto ilegível em tamanho reduzido).
* **Cuidados Obrigatórios:** Evitar texto pequeno no ícone de app (`48dp` no Android fica ilegível); validar contraste do favicon em abas claras e escuras; rodar `desktopPwaSupport.test.ts` (`manifest.json` dimensões exatas) e `npm run test:front`.
* **Prompt para nova conversa:**
  > `Avalie comigo e implemente o Lote 8 (SOL-MEL-011 — Novo Logo Original do Ordo Companion) conforme docs/SOLICITACOES.md, gerando prévias para escolha antes de substituir os ícones.`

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

---

## ❌ Histórico de Solicitações Recusadas / Descartadas

| ID | Tipo | Origem / Protocolo | Título | Motivo Técnico / Crítico da Rejeição | Data |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `SOL-ERR-HIST-00` | 🐛 Ruído / Teste | Discord `#erros` (`#ORD-3923R0`, `#ORD-5686TZ`, `#ORD-8340DT`, `#ORD-6484JQ`) | Mensagens de teste de formulário e verificação de Proxy | Registros históricos de teste de fumaça / integração sem defeito real associado | `2026-11-07` |
| `SOL-TEST-HIST-01` | 🧪 Ruído / Teste | Discord `#erros` (`#ORD-656020`, `#ORD-4657H6`, `#ORD-17995W`, `#ORD-3981TI`) e `#melhorias` (`#ORD-7104SS`) | Mensagens de teste da Central de Suporte (`v1.7.0-beta.1`) | Testes manuais enviados pelo desenvolvedor (`teste` / `teste melhoria`) marcados como prontos (`done`) sem defeito ou melhoria real | `2026-11-23` |
| `SOL-MEL-REJ-01` | 💡 Melhoria | Chat Direto (`SOL-MEL-003`) | Liberar classe *Sobrevivente* e suas 3 trilhas por padrão sem upload do PDF de *Sobrevivendo ao Horror* | Recusado para preservar a política de desbloqueio de suplementos por PDF (`SOL-MEL-HIST-07`), mantendo apenas o núcleo essencial do *Livro Base* liberado por padrão | `2026-11-28` |

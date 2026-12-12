# 🩸 Ordo Companion v1.8.0-beta.3

## 🚀 Principais Novidades da v1.8.0-beta.3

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

## 📲 Instalação e Atualização (Android APK)
1. Baixe o arquivo **`OrdoCompanion.apk`** anexado abaixo na seção **Assets**.
2. Abra o arquivo no seu smartphone ou tablet Android para instalar ou atualizar mantendo todas as suas fichas, anotações e campanhas salvas.

## 💻 Instalação e Uso no PC (Windows, macOS e Linux)
1. Acesse a versão Web do **Ordo Companion** no navegador **Google Chrome** ou **Microsoft Edge** (ou gere localmente com `npm run build:pc`).
2. Clique no ícone de **Instalar Aplicativo** na barra de endereços (ou em **Perfil ➔ Instalar Aplicativo no PC**) para usar em janela dedicada e offline como aplicativo desktop (PWA).
3. Sincronize suas fichas, campanhas e PDFs entre o celular e o PC pelo **Google Drive** ou exportando/importando o arquivo **`.json`** na aba **Nuvem**.

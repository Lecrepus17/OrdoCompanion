# 🩸 Ordo Companion v1.9.0-beta.1

## 🚀 Principais Novidades da v1.9.0-beta.1

- **Segurança & Direitos Autorais Blindados**: Remoção de chaves de API padrão de `eas.json` e do link público hardcoded do Google Drive em `src/utils/pdfUrl.ts`, além de isolamento estrito de `.env` (`EXPO_NO_DOTENV=1` + allowlist + scanner pós-export) no build e deploy Web/PC.
- **Prévia Rica nas Redes Sociais (Open Graph & Twitter Cards)**: Adicionada capa `public/og-image.png` (`1200×630`) e meta tags de descrição, `og:*` e `twitter:card` em `public/index.html` e `src/app/+html.tsx` para previews perfeitos no LinkedIn, Discord, WhatsApp e X.
- **Agente de Demonstração em 1 Clique**: Novo botão **"Explorar Agente de Demonstração"** no estado vazio de Agentes que carrega a ficha pronta *Agente Verônica Dias (Demo)* (Combatente NEX 15%, Operador) para testar rolagens, combate, inventário, temas e exportação PDF/PNG sem precisar importar PDFs.
- **Integração Contínua (CI) & Documentação Atualizada**: Novo workflow `.github/workflows/ci.yml` (`typecheck`, `test` e `test:db`) com badge no `README.md`, remoção do relatório interno `TEST_READY.md`, números atualizados (`1.226` testes em `105` arquivos, `1.766` entidades, `6` temas / `12` paletas) e vídeo promocional/legendas atualizados.
- **14 Estilos Visuais Intercambiáveis + 10 Temas Base (280 combinações) + Grade Padronizada em 2 Colunas**: O modal *Aparência & Temas* agora exibe **Estilo da Interface** (14 estilos: **Dossiê & Livro Base**, **Tático C.R.I.S.**, **Arquivos Secretos**, **Grimório Ocultista**, **Foco & Mestre**, **Neo-Brutalismo**, **Terminal CRT**, **Industrial Suíço**, **HUD Tático**, **Caderno de Campo**, **Art Déco**, **E-Ink Leitura**, **Soft Craft** e **Clássico**) e **Cor do Tema** (10 temas Escuro/Claro, incluindo **Sobrevivendo ao Horror**, **Terminal C.R.I.S.**, **Tenebris** e **Santo Berço**) ambos no mesmo padrão compacto de **2 colunas** com header e `Escuro / Claro` fixos no topo, 6 fontes OFL offline embutidas (`Cinzel`, `Crimson Pro`, `Girassol`, `Oswald`, `Space Grotesk`, `Special Elite`), gradientes atmosféricos e padrões (`grain`, `scanlines`, `grid` na Web).
- **Correções de Empilhamento e Contraste**: Restaurada opacidade por cena (`sceneStyle` e containers raiz com `<AtmosphericBackground />` em cada tela de aba), adicionado token automático `onPrimary` (alto contraste em botões primários do tema `Morte` escuro) e adaptadas cores fixas de modo escuro para o modo Claro/Papel.

---

## 📲 Instalação e Atualização (Android APK)
1. Baixe o arquivo **`OrdoCompanion.apk`** anexado abaixo na seção **Assets**.
2. Abra o arquivo no seu smartphone ou tablet Android para instalar ou atualizar mantendo todas as suas fichas, anotações e campanhas salvas.

## 💻 Instalação e Uso no PC (Windows, macOS e Linux)
1. Acesse a versão Web do **Ordo Companion** no navegador **Google Chrome** ou **Microsoft Edge** (ou gere localmente com `npm run build:pc`).
2. Clique no ícone de **Instalar Aplicativo** na barra de endereços (ou em **Perfil ➔ Instalar Aplicativo no PC**) para usar em janela dedicada e offline como aplicativo desktop (PWA).
3. Sincronize suas fichas, campanhas e PDFs entre o celular e o PC pelo **Google Drive** ou exportando/importando o arquivo **`.json`** na aba **Nuvem**.

# 🩸 Ordo Companion v1.9.0-beta.4

## 🚀 Principais Novidades da v1.9.0-beta.4

- **Regras, Fichas e Combate mais fiéis ao livro**: correção de *Calibre Grosso*, *Escudo Mental*, *Máquina de Matar*, *Alquebrado*, *Indefeso*, `PD`/`PE`, *Transcender* (`Vítima`), seleção de origem duplicada e pré-checagem de condições e marcos pendentes ao subir de nível.
- **Sincronização, Compêndio e Login mais confiáveis**: tombstones para exclusões/edições/favoritos/listas/livros, merge `O(N)` via `Map`, correção de filtros de categoria, resync concorrente no Drive, endurecimento do broker OAuth e proteção de chaves no cofre Web.
- **Leitor de PDF e Anotações aprimorados**: fallback ESM local do PDF.js (`pdf.min.mjs`), correção de compartilhamento `file://` no Android, escala de traços e captura de pressão da caneta stylus na Web.
- **Mesa Virtual, Mestre, Horror, Dados e Áudio**: reconexão com backoff e `REQUEST_SYNC`, confirmações antes de limpar combate/iniciativa/cenas, ações completas de Perseguição e Furtividade, debounce nas notas secretas do Mestre, vibração nativa no timer de tensão e limpeza de nós de áudio.
- **IA G.L.I.T.C.H. & Voz**: timeouts reais em todas as chamadas HTTP, header `x-goog-api-key` no Gemini, filtros por categoria de persona, seletor rolável com todos os agentes, limpeza de citações no TTS e descarte de respostas obsoletas.
- **Exportação, Suporte, PWA e Segurança**: fallback `.svg` legítimo, sanitização HTML/SVG, SemVer 2.0.0 completo, cooldown anti-spam de 15s no suporte, `clipboard` resiliente em HTTP LAN, varredura ampliada de segredos e carimbo automático de versão no Service Worker.

---

## 📲 Instalação e Atualização (Android APK)
1. Baixe o arquivo **`OrdoCompanion.apk`** anexado abaixo na seção **Assets**.
2. Abra o arquivo no seu smartphone ou tablet Android para instalar ou atualizar mantendo todas as suas fichas, anotações e campanhas salvas.

## 💻 Instalação e Uso no PC (Windows, macOS e Linux)
1. Acesse a versão Web do **Ordo Companion** no navegador **Google Chrome** ou **Microsoft Edge** (ou gere localmente com `npm run build:pc`).
2. Clique no ícone de **Instalar Aplicativo** na barra de endereços (ou em **Perfil ➔ Instalar Aplicativo no PC**) para usar em janela dedicada e offline como aplicativo desktop (PWA).
3. Sincronize suas fichas, campanhas e PDFs entre o celular e o PC pelo **Google Drive** ou exportando/importando o arquivo **`.json`** na aba **Nuvem**.

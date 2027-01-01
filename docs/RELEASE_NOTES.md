# 🩸 Ordo Companion v1.9.0-beta.3

## 🚀 Principais Novidades da v1.9.0-beta.3

* **Contingência de Build Local Assinado do APK**:
  * Detecção automática de cota mensal atingida no EAS Cloud com instruções guiadas (`npx eas credentials -p android` + `credencial.json`), compilação `assembleRelease` assinada localmente (`npm run build:apk:local`), bloqueio de certificado `CN=Android Debug` e limpeza automática de arquivos temporários ao concluir.
* **Migração SDK Expo 58 (`expo-navigation-bar` + `expo-system-ui`)**:
  * Removidos os avisos do `expo prebuild` com migração da barra de navegação e sincronização dinâmica de barra/fundo no Android ao alternar entre temas claros e escuros.
* **Vídeos Promocionais, Prints e Documentação `v1.9.0`**:
  * Recapturadas as 19 telas (`video/public/screenshots/` e `docs/screenshots/`), atualizados roteiro, thumbnail, legendas e `README.md` para destacar os **10 temas × 14 estilos visuais (280 combinações)** e corrigir a contagem de páginas para **1.389 páginas**, com vídeos re-renderizados em `video/out/`.
* **Estruturação de Commits & Governança**:
  * Fila de commits higienizada com arquivamento imediato de entregas já commitadas e novas diretrizes em `commit-generator`, `update-recorder`, `GEMINI.md` e `docs/GUIA_ATUALIZACOES.md`.

---

## 📲 Instalação e Atualização (Android APK)
1. Baixe o arquivo **`OrdoCompanion.apk`** anexado abaixo na seção **Assets**.
2. Abra o arquivo no seu smartphone ou tablet Android para instalar ou atualizar mantendo todas as suas fichas, anotações e campanhas salvas.

## 💻 Instalação e Uso no PC (Windows, macOS e Linux)
1. Acesse a versão Web do **Ordo Companion** no navegador **Google Chrome** ou **Microsoft Edge** (ou gere localmente com `npm run build:pc`).
2. Clique no ícone de **Instalar Aplicativo** na barra de endereços (ou em **Perfil ➔ Instalar Aplicativo no PC**) para usar em janela dedicada e offline como aplicativo desktop (PWA).
3. Sincronize suas fichas, campanhas e PDFs entre o celular e o PC pelo **Google Drive** ou exportando/importando o arquivo **`.json`** na aba **Nuvem**.

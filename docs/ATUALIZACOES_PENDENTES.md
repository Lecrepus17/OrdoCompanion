# 📋 Atualizações Pendentes para o Próximo Release

> **Versão Atual Publicada**: `1.9.0-beta.2` (Android `versionCode: 27`)  
> **Versão Sugerida**: `1.9.0-beta.3` (Motivo: [Patch] - Automação de build local assinado em contingência à cota do EAS, migração `expo-navigation-bar` + `expo-system-ui` (`SOL-MEL-001`), higiene da fila de commits e atualização de vídeos/prints/README para `v1.9.0`)  
> **Última Atualização**: 2027-01-01 14:02

> [!IMPORTANT]
> **Isolamento Estrito de Ciclo**: Este arquivo acumula **exclusivamente** o que for desenvolvido a partir de agora para a futura versão (`1.9.0-beta.3`). Tudo o que pertenceu à `v1.9.0-beta.2` e versões anteriores já foi exportado para `docs/RELEASE_NOTES.md` e arquivado em `docs/HISTORICO_RELEASES.md`.

---

## 🚀 Resumo do Próximo Release v1.9.0-beta.3 (Changelog de Usuário)
* **Contingência de Build Local Assinado do APK**:
  * Detecção automática de cota mensal atingida no EAS Cloud com instruções guiadas (`npx eas credentials -p android` + `credencial.json`), compilação `assembleRelease` assinada localmente (`npm run build:apk:local`), bloqueio de certificado `CN=Android Debug` e limpeza automática de arquivos temporários ao concluir.
* **Migração SDK Expo 58 (`expo-navigation-bar` + `expo-system-ui`)**:
  * Removidos os avisos do `expo prebuild` com migração da barra de navegação e sincronização dinâmica de barra/fundo no Android ao alternar entre temas claros e escuros.
* **Vídeos Promocionais, Prints e Documentação `v1.9.0`**:
  * Recapturadas as 19 telas (`video/public/screenshots/` e `docs/screenshots/`), atualizados roteiro, thumbnail, legendas e `README.md` para destacar os **10 temas × 14 estilos visuais (280 combinações)** e corrigir a contagem de páginas para **1.389 páginas**, com vídeos re-renderizados em `video/out/`.
* **Estruturação de Commits & Governança**:
  * Fila de commits higienizada com arquivamento imediato de entregas já commitadas e novas diretrizes em `commit-generator`, `update-recorder`, `GEMINI.md` e `docs/GUIA_ATUALIZACOES.md`.

---

## 📦 Detalhamento Técnico das Modificações

### ✨ Novas Funcionalidades (Features)
- **Build APK & Fallback EAS** (`scripts/build_and_upload_apk.js`, `android/app/build.gradle`, `package.json`): adicionados scripts `build:apk:local` e `build:apk:clean`, assinatura dinâmica via variáveis `ORDO_UPLOAD_*`, detecção de cota EAS (código `2`), parsing multi-formato de `credencial.json`/`credentials.json`, isolamento de variáveis privadas (`EXPO_NO_DOTENV=1` + `eas.json` production env), validação `keytool` contra `CN=Android Debug` e limpeza segura automática preservando `android/app/debug.keystore`.
- **Segurança de Repositório** (`.gitignore`, `.easignore`): adicionados `credencial.json`, `credentials.json`, `*.keystore` (com exceção `!android/app/debug.keystore`) e `android/keystores/`.

### 📝 Documentação & Governança (Docs/Chore)
- **Marketing & Vídeos `v1.9.0`** (`video/src/copy.ts`, `video/src/Promo.tsx`, `video/LEGENDAS_POSTS.md`, `video/public/screenshots/*.png`, `docs/screenshots/*.png`, `docs/screenshots/README.md`, `docs/PLANO_VIDEO_PROMOCIONAL.md`, `README.md`): recapturados todos os 19 prints no build Web/PC atualizado (`cris_glass` + 11 packs curados), atualizados textos/thumbnail/legendas/`README.md` para 10 temas × 14 estilos visuais (280 combinações) e 1.389 páginas, e re-renderizados os formatos `16:9`, `9:16`, Discord (`2,92 MB`) e `thumbnail.png`.
- **Migração SDK Expo (`SOL-MEL-001` / `SOL-MEL-HIST-33`)** (`package.json`, `package-lock.json`, `app.json`, `android/app/src/main/res/values/styles.xml`, `android/app/src/main/res/values/strings.xml`, `src/theme/ThemeContext.tsx`, `GEMINI.md`, `docs/SOLICITACOES.md`): removida chave depreciada `androidNavigationBar`, instalados `expo-navigation-bar@~58.0.4` (`style: "light"`) e `expo-system-ui@~58.0.7` (`userInterfaceStyle: "automatic"`), adicionada sincronização dinâmica de barra/fundo raiz no Android em `ThemeContext.tsx` e removido lembrete imediato de `GEMINI.md`.
- **Pendência com Lembrete Obrigatório** (`GEMINI.md`, `docs/SOLICITACOES.md`): registrada pendência técnica `SOL-MEL-001` sobre aviso não bloqueante do `expo prebuild` (`androidNavigationBar` → `expo-navigation-bar` e `userInterfaceStyle` → `expo-system-ui`) com alerta de lembrete obrigatório na próxima mensagem.
- **Governança de Commits & Releases** (`docs/COMMITS_PENDENTES.md`, `.agents/skills/commit-generator/SKILL.md`, `.agents/skills/update-recorder/SKILL.md`, `scripts/create_release.js`, `docs/GUIA_ATUALIZACOES.md`): fila de commits higienizada (9 itens antigos arquivados em formato compacto), regras de higiene e protocolo de 2 fases do fallback de cota EAS documentados.

### 🧪 Testes Automatizados
- Adicionados mocks de `expo-navigation-bar` e `expo-system-ui` em `tests/setup.ts` e asserções estritas da migração em `tests/appJson.adversarial.test.ts`; validado com `npx expo config --type prebuild` (`0` warnings), `npm run typecheck` e `41/41` testes (`appJson.adversarial`, `buildAndUploadApk`, `desktopPwaSupport`, `themes` e `frontendThemes`).
- Criado `tests/buildAndUploadApk.test.ts` cobrindo detecção de cota EAS, parsing de flags CLI e credenciais, bloqueio de `debug.keystore`, ambiente Gradle limpo, validação `keytool`, limpeza segura e integridade de `.gitignore`, `.easignore`, `package.json` e `android/app/build.gradle`.
- Validado com `node --check`, `npm run typecheck` e `npx tsx --test tests/buildAndUploadApk.test.ts tests/appJson.adversarial.test.ts tests/desktopPwaSupport.test.ts` (`29/29` aprovados).

---

## 🛠️ Comando para Gerar o Próximo Release
```bash
npm run release 1.9.0-beta.3
```

# 📋 Atualizações Pendentes para o Próximo Release

> **Versão Atual Publicada**: `1.8.0-beta.10` (Android `versionCode: 25`)  
> **Versão Sugerida**: `1.8.0` (Motivo: [Minor / Estável] Preparação completa para publicação pública — hardening de segurança e direitos autorais, Open Graph/SEO na Web, Agente de Demonstração em 1 clique, CI no GitHub Actions e atualização do vídeo promocional/documentação)  
> **Última Atualização**: 2026-12-21

> [!IMPORTANT]
> **Isolamento Estrito de Ciclo**: Este arquivo acumula **exclusivamente** o que for desenvolvido a partir de agora para a futura versão (`1.8.0`). Tudo o que pertenceu à `v1.8.0-beta.10` e versões anteriores já foi exportado para `docs/RELEASE_NOTES.md` e arquivado em `docs/HISTORICO_RELEASES.md`.

---

## 🚀 Resumo do Próximo Release v1.8.0 (Changelog de Usuário)
- **Segurança & Direitos Autorais Blindados**: Remoção de chaves de API padrão de `eas.json` e do link público hardcoded do Google Drive em `src/utils/pdfUrl.ts`, além de isolamento estrito de `.env` (`EXPO_NO_DOTENV=1` + allowlist + scanner pós-export) no build e deploy Web/PC.
- **Prévia Rica nas Redes Sociais (Open Graph & Twitter Cards)**: Adicionada capa `public/og-image.png` (`1200×630`) e meta tags de descrição, `og:*` e `twitter:card` em `public/index.html` e `src/app/+html.tsx` para previews perfeitos no LinkedIn, Discord, WhatsApp e X.
- **Agente de Demonstração em 1 Clique**: Novo botão **"Explorar Agente de Demonstração"** no estado vazio de Agentes que carrega a ficha pronta *Agente Verônica Dias (Demo)* (Combatente NEX 15%, Operador) para testar rolagens, combate, inventário, temas e exportação PDF/PNG sem precisar importar PDFs.
- **Integração Contínua (CI) & Documentação Atualizada**: Novo workflow `.github/workflows/ci.yml` (`typecheck`, `test` e `test:db`) com badge no `README.md`, remoção do relatório interno `TEST_READY.md`, números atualizados (`1.226` testes em `105` arquivos, `1.766` entidades, `6` temas / `12` paletas) e vídeo promocional/legendas atualizados.

---

## 📦 Detalhamento Técnico das Modificações

### ✨ Novas Funcionalidades (Features)
- `src/utils/demoAgent.ts` + `src/app/(tabs)/characters.tsx`: `createDemoCharacterSheet` (100% fictício, cálculos canônicos via `calculateMaxStats` e `RANK_ITEM_LIMITS`, sem depender de packs pagos) e card/botão `load-demo-agent-btn` no estado vazio de Agentes.
- `public/og-image.png`, `public/index.html`, `src/app/+html.tsx` e `scripts/build_web_pc.js`: banner `1200×630` RGB `#0A0A0C`, meta tags SEO/Open Graph/Twitter Cards e validação obrigatória de `og-image.png` em `verifyWebDistArtifacts`.
- `.github/workflows/ci.yml`: workflow automático em `push`/`pull_request` para `main` executando `npm run typecheck`, `npm run test` e `npm run test:db`.

### 🔒 Segurança, Governança & Direitos Autorais
- `eas.json`: removidas `EXPO_PUBLIC_DEFAULT_GEMINI_API_KEY`, `EXPO_PUBLIC_DEFAULT_GROQ_API_KEY` e `EXPO_PUBLIC_GDRIVE_BOOKS_FOLDER_URL` dos 3 perfis (`development`, `preview`, `production`).
- `src/utils/pdfUrl.ts`: removidos os dois fallbacks hardcoded da pasta pública do Google Drive (`1OL9QXvphFLto...`), retornando `''` quando não configurada.
- `scripts/build_web_pc.js`: adicionados `SAFE_PUBLIC_WEB_ENV_KEYS`, `EXPO_NO_DOTENV=1` em `buildExportEnv()` e scanner pós-export `scanWebDistForLeakedSecrets()` bloqueando vazamentos de chaves/webhooks/Drive em `dist/`.
- `TEST_READY.md` removido da raiz; `README.md`, `video/src/copy.ts` e `video/LEGENDAS_POSTS.md` alinhados aos números reais e re-renderização dos vídeos promocionais em `video/out/`.

### 🐛 Correções de Bugs (Fixes)
- `src/app/(tabs)/_layout.tsx`: corrigido `headerTitle` da aba Livros de `'Acervo de Livros (10 PDFs)'` para `'Acervo de Livros (11 PDFs)'` (alinhado com `src/types/compendium.ts`).

### 🎨 Mídia, Galeria & Vídeo Promocional
- `docs/screenshots/01..10.png` + `docs/screenshots/README.md`: todos os 10 prints da galeria do `README.md` recapturados da build real com os 11 packs hidratados (`1.766` entidades, `1.389` páginas), novos símbolos oficiais, toggle Escuro/Claro, Combate VTT, Armaria modificada e `Acervo de Livros (11 PDFs)`.
- `video/public/screenshots/*.png`, `video/scripts/capture_web_screenshots.mjs` (suporte `--only=books` e hidratação IndexedDB dos 11 packs), `video/src/Promo.tsx` (`12 Paletas`) e `video/src/components/EndCard.tsx` (`1.766 ITENS`), com re-renderização completa de `video/out/`.

### 🧪 Testes Automatizados
- `tests/demoAgent.test.tsx` (novo): valida cálculos canônicos da ficha demo e abertura em 1 clique em `characters.tsx`.
- `tests/pdfUrl.test.ts` e `tests/compendiumPdfIntegration.test.tsx`: garantem ausência de chaves/Drive em `eas.json` e fallback seguro vazio em `pdfUrl.ts`.
- `tests/pdfViewerModes.test.tsx`: substituído ID mock com prefixo real por `mock_drive_file_id_test`.
- `tests/desktopPwaSupport.test.ts`: valida `public/og-image.png` (`1200×630`), meta tags Open Graph/Twitter, allowlist `EXPO_NO_DOTENV=1` e `scanWebDistForLeakedSecrets`.

---

## 🛠️ Comando para Gerar o Próximo Release Estável
```bash
npm run release 1.8.0
```

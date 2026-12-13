# 📋 Atualizações Pendentes para o Próximo Release

> **Versão Atual Publicada**: `1.8.0-beta.5` (Android `versionCode: 20`)  
> **Versão Sugerida**: `1.8.0-beta.6` (Motivo: [Minor/Beta] Cartas de Rituais padronizadas com imagem de símbolo e impressão em lote A4 — `SOL-MEL-007`)  
> **Última Atualização**: 2026-12-13 18:45

> [!IMPORTANT]
> **Isolamento Estrito de Ciclo**: Este arquivo acumula **exclusivamente** o que for desenvolvido a partir de agora para a futura versão (`1.8.0-beta.6`). Tudo o que pertenceu à `v1.8.0-beta.5` e versões anteriores já foi exportado para `docs/RELEASE_NOTES.md` e arquivado em `docs/HISTORICO_RELEASES.md`.

---

## 🚀 Resumo do Próximo Release v1.8.0-beta.6 (Changelog de Usuário)
* **Cartas de Rituais Padronizadas & Símbolos Personalizados**:
  * Novo modelo visual bipartido de **Carta de Ritual** (Nome e Descrição/Parâmetros à esquerda, Elemento e Símbolo em destaque à direita e Formas Avançadas Discente/Verdadeiro na base), disponível tanto com fundo branco econômico para impressão quanto nos temas escuros dos 5 elementos.
  * Agora você pode anexar a **imagem do símbolo do ritual** ao criar ou editar rituais no Compêndio/Homebrew (com compressão automática offline até `48KB`), ou usar automaticamente o sigilo vetorial do elemento paranormal.
* **Impressão em Lote de Cartas em Folhas A4**:
  * Novo construtor **"Imprimir Cartas de Rituais (A4)"** acessível direto da seção de Rituais da Ficha do Agente, do Compêndio e da aba Salvos/Homebrew: selecione quantos rituais quiser (inclusive múltiplas cópias), acompanhe o empilhamento automático nas folhas A4 (`2×2` com 4 cartas grandes, `2×3` com 6 cartas ou `3×3` estilo Poker com 9 cartas por A4) e imprima ou gere PDF com guias de recorte no celular Android e no PC.
* **Automação Centralizada de Operações Supabase (`supabase-ops-guardian`)**:
  * Novo especialista e skill dedicados para automatizar via CLI autenticada todas as sincronizações do projeto Supabase (migrações SQL, Edge Functions, packs curados + provas SHA-256, Secrets e Realtime VTT), incluindo resolução automática da chave `service_role` em memória no `scripts/upload_curated_packs.js`.

---

## 📦 Detalhamento Técnico das Modificações

### ✨ Novas Funcionalidades (Features)
- **`.agents/skills/supabase-ops-audit/SKILL.md`, `GEMINI.md`, `data/request_triage_questions.json`, `request-triage`, `screenshot-bug-triage` & `update-recorder`**: registro do agente **`supabase-ops-guardian`** com roteamento obrigatório em todas as demandas envolvendo Supabase (migrações `db push --yes`, Edge Functions `--no-verify-jwt`, upload de packs + `--sync-proofs`, Secrets, Realtime VTT e linter).
- **`scripts/upload_curated_packs.js`**: fallback automático que resolve a chave `service_role` em memória via `npx supabase projects api-keys` (`extractProjectRefFromSupabaseUrl`, `parseServiceRoleKeyFromCliOutput`, `resolveServiceRoleKeyFromSupabaseCli`) quando `SUPABASE_SERVICE_ROLE_KEY` não estiver no `.env`.
- **`src/utils/ritualSymbolImage.ts`, `src/types/compendium.ts` & `src/app/entity/editor.tsx`**: suporte a `CompendiumEntity.symbolImageUri` (`≤ 48KB` Data URI Base64 com compressão via `expo-image-manipulator` no Android e Canvas offscreen na Web, preservando transparência em PNG/WebP leves e blindando o `CursorWindow` do `AsyncStorage`), seletor visual no editor de entidades para rituais e gerador vetorial SVG 0KB de sigilos dos elementos (`renderElementalSigilSvgMarkup`).
- **`src/components/cardImage/RecordImageCard.tsx`, `src/services/cardImage/svgCardRenderer.ts` & `RecordImageExportModal.tsx`**: implementação do preset `ritual_card` fiel ao rascunho bipartido (em View nativa e SVG vetorial), modo `printFriendlyLight` (fundo branco econômico), suporte real a `customBgImageUri` Base64 e botão direto para abrir o lote A4.
- **`src/utils/ritualCardsPrinter.ts` & `src/components/RitualCardsBatchPrintModal.tsx`**: motor de paginação determinística A4 (`paginateRitualCardsForA4`) e geração HTML/CSS Grid `@page { size: A4 portrait }` (`generateRitualCardsA4Html`, `printRitualCardsA4`, `openRitualCardsA4Tab`) com tipografia adaptativa, guias de corte, conversão de rituais manuais da ficha (`buildPrintableRitualFromAbility`) e atalhos integrados em `characters.tsx`, `index.tsx`, `entity/[id].tsx` e `favorites.tsx`.

### 🐛 Correções de Bugs (Fixes)
- **`src/services/cardImage/cardExportService.ts` & `cardDataExtractor.ts`**: corrigido `normalizeRecordCardData` para preservar `avatarUri`, `symbolImageUri`, `customBgImageUri` e `ritualMeta`; corrigida extração de `Discente` e `Verdadeiro` (`extractRitualUpgradeSection`) para exibir o custo canônico real em PE presente no texto do ritual sem chumbamento contraditório.

### 🧪 Testes Automatizados
- Criada suíte `tests/ritualCardsAndBatchPrint.test.tsx` (5 cenários cobrindo teto `≤ 48KB` de símbolos, sigilos elementais, extração canônica de PE, layout SVG/RN de Carta de Ritual, paginação A4 `2×2`/`2×3`/`3×3` e interação nos modais), validada junto com `npm run typecheck` e todas as suítes de cards, impressão, navegação mobile, PWA desktop e sincronização.
- Ampliada suíte `tests/curatedBookPacks.test.ts` (teste 11 validando governança completa do `supabase-ops-guardian` e helpers de resolução CLI em `scripts/upload_curated_packs.js`).

---

## 🛠️ Comando para Gerar o Próximo Release
```bash
npm run release 1.8.0-beta.6
```

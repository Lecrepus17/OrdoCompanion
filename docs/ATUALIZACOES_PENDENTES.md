# 📋 Atualizações Pendentes para o Próximo Release

> **Versão Atual Publicada**: `1.8.0-beta.3` (Android `versionCode: 18`)  
> **Versão Sugerida**: `1.8.0-beta.4` (Motivo: **Correções Críticas (Patch)** de sincronização de packs curados, Texto Oficial no APK, acesso total via Senha Mestre e proteção de habilidades de agentes)  
> **Última Atualização**: 2026-12-12 23:20

> [!IMPORTANT]
> **Isolamento Estrito de Ciclo**: Este arquivo acumula **exclusivamente** o que for desenvolvido a partir de agora para a futura versão (`1.8.0-beta.4`). Tudo o que pertenceu à `v1.8.0-beta.3` e versões anteriores já foi exportado para `docs/RELEASE_NOTES.md` e arquivado em `docs/HISTORICO_RELEASES.md`.

---

## 🚀 Resumo do Próximo Release v1.8.0-beta.4 (Changelog de Usuário)
- **Compêndio Completo & Texto Oficial Restaurados**: corrigida a sincronização automática e manual dos packs curados (todos os 11 livros / 1.768 entidades), tanto após backup do Google Drive quanto na liberação via Senha Mestre ou em PDFs importados antes da atualização.
- **Proteção às Habilidades dos Agentes**: agentes com poderes, rituais, origens ou trilhas de suplementos cujo pack ainda não foi sincronizado no aparelho não perdem mais os cards na ficha — eles passam a aparecer com aviso claro e atalho direto para sincronizar o pack.
- **Contadores e Alertas Claros**: a tela do Compêndio, os filtros avançados e o gerenciador de PDFs exibem com precisão quantas entidades estão instaladas vs. pendentes, com botão único **"Sincronizar Packs Pendentes"**.

---

## 📦 Detalhamento Técnico das Modificações

### ✨ Novas Funcionalidades (Features)
- `src/utils/pendingPackEntities.ts`: parser puro `parseFallbackEntityRef` e `findUnresolvedCharacterEntityRefs` para exibir nomes legíveis de habilidades, origens e trilhas quando um pack ainda estiver pendente de hidratação.
- `supabase/functions/curated-book-pack/index.ts` e `src/services/pdf/CuratedBookPackService.ts`: suporte autenticado server-side opcional à Senha Mestre (`CURATED_PACK_MASTER_PASSWORD_HASHES` / `CURATED_PACK_MASTER_PASSWORD_HASH` com `constantTimeEqual` e rate-limit por IP) sem expor segredos nem conteúdo protegido no bundle público.
- `src/components/PdfUploadAccessModal.tsx` e `src/app/(tabs)/index.tsx`: botão `"Sincronizar Packs Pendentes"`, pill `"Pack Pendente"`, banner no Compêndio e contadores dinâmicos em `EXCLUDABLE_OPTIONS`.

### 🐛 Correções de Bugs (Fixes)
- **Hidratação Pós-Sync e Pré-Lote 6 (`SOL-ERR-003`)**:
  - `src/repositories/OfflineDataRepository.ts`: `getInstalledPackVersion()` deixa de fazer fallback para `unlockedBooksMap` (evitando falso `up_to_date` na Edge Function); adição de `getBooksNeedingCuratedPackSync()` e marcação de `pendingCuratedSync` em `getAllCatalogBooks()`.
  - `src/services/pdf/CuratedBookPackService.ts`: `savePack()` persiste antes de atualizar `metaMap` (com guarda `< 1.5MB` no fallback `AsyncStorage`), `initialize()` poda entradas órfãs de `metaMap` e `hasPack()` após init valida `memoryPacks`.
  - `src/services/pdf/PdfAccessService.ts` e `src/services/sync/CloudSyncManager.ts`: adição de `hasPhysicalPdfOffline()` / `getPdfBlob()`, remoção de `cacheUnlockedBooksOffline` prematuro em `syncPdfBinariesWithDrive()` que bloqueava downloads do Drive e adição de `hydrateMissingCuratedPacks()` em `syncNow()`.
  - `src/context/AppContext.tsx`: guarda contra `up_to_date` sem pack local, reatividade de `getBookPage`/`searchInBookPages` (`versionTick`), `syncAllPendingCuratedPacks()`, hidratação no `unlockWithMasterPassword()` e auto-hidratação silenciosa no boot.
- **Preservação de Habilidades na Ficha (`SOL-ERR-007`)**:
  - `src/app/(tabs)/characters.tsx`: preserva itens de `entityIds` não resolvidos na aba *Habilidades & Rituais* com cards e banner `sheet-pending-packs-banner` + fallback para origem/trilha no cabeçalho.

### 🧪 Testes Automatizados
- `tests/curatedBookPacks.test.ts`: adição dos testes 7 a 10 cobrindo `getInstalledPackVersion()`, poda de `metaMap` órfão, `hasPhysicalPdfOffline()`, `CloudSyncManager.hydrateMissingCuratedPacks()`, Edge Function com Senha Mestre (`503`/`403`/`200`) e `pendingPackEntities`.
- Validação executada: `npm run typecheck`, `npm run test:sync` (`38/38`), suíte de packs/PDF/frontend (`56/56`) e `npm run test:db` (`1.768` entidades em `11` packs / `68` livres no núcleo).

---

## 🛠️ Comando para Gerar o Próximo Release
```bash
npm run release 1.8.0-beta.4
```

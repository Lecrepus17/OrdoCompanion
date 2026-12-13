---
name: supabase-ops-audit
description: >-
  Centraliza, audita e executa automaticamente todas as operações do Supabase do Ordo Companion via CLI autenticada na máquina (migrações SQL db push, deploy de Edge Functions curated-book-pack e support-webhook, upload de packs curados no bucket privado + sincronização de provas em curated_book_proofs, conferência de Secrets, teste de Realtime VTT e linter de segurança).
---

# Guardião de Operações & Infraestrutura Supabase (`supabase-ops-guardian`)

Sempre que uma solicitação, correção, alteração de código ou preparação de release envolver **qualquer aspecto do Supabase**, este especialista deve ser **acionado automaticamente** para manter o pipeline centralizado, seguro e sincronizado sem depender de lembretes do usuário.

---

## 🎯 1. Identificação do Projeto & Regra de Autonomia Total

* **Projeto Oficial**: `ordo-companion`
* **Project Ref**: `avkzalgedowqyjejmtql` (`https://avkzalgedowqyjejmtql.supabase.co`, região `us-east-1`)
* **Regra de Ouro (Execução Direta via CLI Autenticada)**:
  * A máquina de desenvolvimento já mantém a Supabase CLI (`npx supabase`) autenticada.
  * **NUNCA** peça ao usuário para executar manualmente migrações, deploy de Edge Functions ou `npm run packs:upload` por falta de `SUPABASE_SERVICE_ROLE_KEY` no `.env` sem antes usar a Supabase CLI autenticada (`npx supabase ... --remote=avkzalgedowqyjejmtql`).
  * Em execuções automatizadas (agent mode), a Supabase CLI exige a flag `--yes` em comandos de mutação remota (`db push`, `functions deploy`) — utilize `--yes` sempre que a demanda já estiver autorizada ou fizer parte da publicação do ciclo.

---

## 📂 2. Arquivos e Recursos Chave do Ecossistema Supabase

* `supabase/migrations/20261107_support_tickets_security.sql`: Tabela `public.support_tickets` com constraints e política RLS de `INSERT` validado (`ORD-*` + `ordo_sig_v1_*`).
* `supabase/migrations/20261206_support_rate_limits.sql`: Tabela `public.support_rate_limits` com RLS ativo sem policies públicas (acesso exclusivo via `service_role` em `support-webhook`).
* `supabase/migrations/20261208_curated_book_packs.sql`: Bucket privado `curated-book-packs`, `public.curated_book_proofs` e `public.curated_pack_rate_limits` com RLS sem policies públicas (acesso exclusivo via `service_role` em `curated-book-pack`).
* `supabase/functions/curated-book-pack/index.ts`: Edge Function (`--no-verify-jwt`) que valida posse do PDF via 3 janelas SHA-256 (`head`/`mid`/`tail` + `fileSize` + `%PDF`) ou Senha Mestre (`CURATED_PACK_MASTER_PASSWORD_HASHES`) e retorna Signed URL (60s) ou payload inline.
* `supabase/functions/support-webhook/index.ts`: Edge Function (`--no-verify-jwt`) de proxy seguro do Discord (`#erros` vs `#melhorias`), validação `X-Ordo-Signature`, CORS restritivo e rate limit persistente por hash de IP.
* `scripts/build_curated_packs.py` & `scripts/upload_curated_packs.js`: Construção de `data/packs/*.pack.json`, `manifest.json` e `proofs_registry.json`, upload no bucket privado `curated-book-packs` e sincronização (`--sync-proofs`) em `public.curated_book_proofs`.
* `src/services/pdf/CuratedBookPackService.ts`: Cliente de prova criptográfica 3×64KB e download/hidratação dos packs curados.
* `src/services/support/SupportService.ts`: Cliente da Central de Suporte assinado (`X-Ordo-Signature`).
* `src/services/virtualTable/SupabaseTableConnector.ts`: Conector Realtime (Broadcast + Presence) da Mesa Virtual VTT.
* `eas.json`: Injeção em produção das variáveis públicas `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_SUPPORT_PROXY_URL` e `EXPO_PUBLIC_CURATED_PACK_URL`.

---

## ⚡ 3. Os 5 Pilares de Execução Automática

### Pilar 1 — Migrações SQL (`supabase db push`)
1. Sempre que um arquivo em `supabase/migrations/*.sql` for criado/editado (ou em auditorias completas do Supabase), compare o estado local e remoto:
   ```powershell
   npx supabase migration list --remote=avkzalgedowqyjejmtql
   ```
2. Se houver qualquer migração com `remote: ""`, valide primeiro em dry-run e aplique em seguida:
   ```powershell
   npx supabase db push --dry-run --remote=avkzalgedowqyjejmtql
   npx supabase db push --remote=avkzalgedowqyjejmtql --yes
   ```
3. Confirme após aplicar que `migration list` mostra versões idênticas em `local` e `remote`.

### Pilar 2 — Edge Functions (`curated-book-pack` e `support-webhook`)
1. Compare a data `updated_at` de `npx supabase functions list --remote=avkzalgedowqyjejmtql` com os commits mais recentes em `supabase/functions/`:
   ```powershell
   npx supabase functions list --remote=avkzalgedowqyjejmtql
   git log -n 5 --format="%h %ai %s" -- supabase/functions/
   ```
2. Sempre que houver edição local ou commit mais recente que o deploy remoto, reimplante preservando `--no-verify-jwt`:
   ```powershell
   npx supabase functions deploy curated-book-pack --no-verify-jwt --remote=avkzalgedowqyjejmtql --yes
   npx supabase functions deploy support-webhook --no-verify-jwt --remote=avkzalgedowqyjejmtql --yes
   ```

### Pilar 3 — Packs Curados (Storage Privado) & Provas (`public.curated_book_proofs`)
1. Sempre que houver alteração em `scripts/parse_entities.py`, `scripts/build_curated_packs.py`, `scripts/extract_*.py` ou `data/packs/`:
   * Atualize `DEFAULT_PACK_VERSION` (formato `AAAA.MM.DD-vN`) em `scripts/build_curated_packs.py`.
   * Regenere e valide os packs localmente:
     ```powershell
     npm run packs:build
     npm run test:db
     ```
2. Publique os 12 arquivos (`packs/manifest.json` + 11 `packs/*.pack.json`) e sincronize as 12 assinaturas em `public.curated_book_proofs`:
   ```powershell
   node scripts/upload_curated_packs.js --sync-proofs
   ```
   *(O script resolve `SUPABASE_SERVICE_ROLE_KEY` automaticamente em memória via `npx supabase projects api-keys` quando não estiver definida no `.env` ou ambiente.)*

### Pilar 4 — Secrets & Sigilo Absoluto
1. Confira os nomes dos secrets ativos sem nunca exibir seus valores:
   ```powershell
   npx supabase secrets list --remote=avkzalgedowqyjejmtql
   ```
2. Garanta presença de:
   * `CURATED_PACK_MASTER_PASSWORD_HASHES` (sincronizado com os hashes válidos de `PdfAccessService.ts` / `.env`)
   * `DISCORD_BUGS_WEBHOOK_URL`, `DISCORD_SUGGESTIONS_WEBHOOK_URL`, `DISCORD_SUPPORT_WEBHOOK_URL`
   * `SUPPORT_IP_HASH_SALT`
3. **Proibição de Vazamento**: **NUNCA** imprima, ecoe no terminal, grave em arquivos versionados ou exponha na resposta do chat o conteúdo de `service_role`, `anon` (se não público), tokens de CLI ou `EXPO_PUBLIC_MASTER_PASSWORD`. No PowerShell, ao inspecionar `api-keys`, processe em memória e imprima apenas metadados booleanos/prefixos.

### Pilar 5 — Realtime (VTT) & Linter de Segurança (`supabase issues`)
1. Garanta que `SupabaseTableConnector.ts` e `eas.json` utilizem exclusivamente `EXPO_PUBLIC_SUPABASE_ANON_KEY` (`sb_publishable_*`), jamais `service_role`.
2. Valide que a inscrição no canal Realtime (`ordo_table_*`) atinge `SUBSCRIBED` com `track()` funcional.
3. Execute a auditoria de lint do Supabase:
   ```powershell
   npx supabase issues --remote=avkzalgedowqyjejmtql
   ```
   * Confirme `0` erros e `0` warnings.
   * Os 3 avisos `info` (`rls_enabled_no_policy`) em `public.curated_book_proofs`, `public.curated_pack_rate_limits` e `public.support_rate_limits` são **intencionais** (tabelas privadas acessadas apenas via `service_role` dentro das Edge Functions).

---

## 🧪 4. Checklist de Verificação Ponta a Ponta Ao Vivo

Após qualquer alteração ou antes de concluir uma release envolvendo Supabase:

1. **Tabelas Postgres**: verificar retorno `HTTP 200` em `support_tickets`, `support_rate_limits`, `curated_book_proofs` (contagem esperada de provas) e `curated_pack_rate_limits`.
2. **Manifesto Remoto (`curated-book-packs/packs/manifest.json`)**: confirmar que `packVersion` e `totalEntities` no Storage batem 1:1 com `data/packs/manifest.json` local.
3. **Edge Function `curated-book-pack`**:
   * Testar `POST` com prova real de `proofs_registry.json` (`HTTP 200`, `packVersion` atualizada e download da Signed URL contendo as entidades novas).
   * Testar `POST` com Senha Mestre (`HTTP 200`, `hasDownloadUrl: true`).
4. **Edge Function `support-webhook`**:
   * Testar `OPTIONS` com `Origin: https://ordo-companion.expo.app` (`HTTP 200`).
   * Testar `POST` com `X-Ordo-Signature` inválida (`HTTP 403` sem disparar spam real no Discord).
5. **Suíte Automatizada Local**:
   ```powershell
   npx tsx --test tests/curatedBookPacks.test.ts tests/supportService.test.ts tests/virtualTable.test.ts
   ```

---

## 🔧 5. Diagnóstico & Resolução de Falhas Comuns

| Sintoma | Causa Provável | Ação Corretiva |
| :--- | :--- | :--- |
| `HostedMutationConsentRequiredError` na CLI | CLI rodando em modo agente sem `--yes` | Reexecutar comando adicionando `--yes` após validação em `--dry-run`. |
| `Packs Upload` falha com `SUPABASE_SERVICE_ROLE_KEY` ausente | Chave não está no `.env` local | Usar a resolução automática via Supabase CLI autenticada em `scripts/upload_curated_packs.js` (nunca gravar a chave no Git). |
| `PGRST205: Could not find the table 'public.support_tickets'` | Migração criada localmente sem `db push` remoto | Rodar `npx supabase migration list` e `npx supabase db push --remote=avkzalgedowqyjejmtql --yes`. |
| Pack baixado no app não traz entidades recém-adicionadas | `DEFAULT_PACK_VERSION` antiga ou Storage não atualizado | Subir `DEFAULT_PACK_VERSION`, rodar `npm run packs:build` e `node scripts/upload_curated_packs.js --sync-proofs`. |
| Edge Function retorna `401` antes do handler | Deploy feito sem `--no-verify-jwt` com publishable key moderna | Reimplantar com `npx supabase functions deploy <slug> --no-verify-jwt --remote=avkzalgedowqyjejmtql --yes`. |
| `403 MASTER_AUTH_REJECTED` no `curated-book-pack` | Divergência entre `CURATED_PACK_MASTER_PASSWORD_HASHES` e `PdfAccessService.ts` | Verificar alinhamento de `MASTER_PASSWORD_SALT` + hashes SHA-256 e atualizar o Secret via `npx supabase secrets set`. |

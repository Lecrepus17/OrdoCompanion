# 📋 Atualizações Pendentes para o Próximo Release

> **Versão Atual Publicada**: `1.8.0-beta.7` (Android `versionCode: 22`)  
> **Versão Sugerida**: `1.8.0-beta.8` (Motivo: **Patch / Fix** — Persistência de longa duração do login Google Drive no Android APK e Web/PC PWA com cofre cifrado, renovação proativa e broker OAuth2)  
> **Última Atualização**: 2026-12-18 13:57

> [!IMPORTANT]
> **Isolamento Estrito de Ciclo**: Este arquivo acumula **exclusivamente** o que for desenvolvido a partir de agora para a futura versão (`1.8.0-beta.8`). Tudo o que pertenceu à `v1.8.0-beta.7` e versões anteriores já foi exportado para `docs/RELEASE_NOTES.md` e arquivado em `docs/HISTORICO_RELEASES.md`.

---

## 🚀 Resumo do Próximo Release v1.8.0-beta.8 (Changelog de Usuário)
- 🔐 **Login Google de Longa Duração (Android & PC/Web)**: Corrigida a perda da sessão ao reabrir o app ou ficar offline; agora a conexão com o Google Drive se renova automaticamente em segundo plano sem pedir login a cada acesso.

---

## 📦 Detalhamento Técnico das Modificações

### ✨ Novas Funcionalidades (Features)
- **Cofre Criptografado Web (`src/utils/secureStorage.ts`)**: Adiciona os modos `'vault'` e `'session_vault'` usando AES-GCM 256-bit (Web Crypto API) com chave não-exportável em IndexedDB (`ordo_companion_secure_vault_v1`), sobrevivendo ao fechamento de abas/janelas do PWA sem gravar tokens em `localStorage`.
- **Edge Function `google-oauth-broker` (`supabase/functions/google-oauth-broker/index.ts`)**: Broker OAuth2 seguro implantado no Supabase (`--no-verify-jwt`, CORS restritivo, criptografia AES-256-GCM de `session_handle`) para habilitar troca e renovação de `refresh_token` de longa duração também no Web/PC PWA assim que `GOOGLE_CLIENT_SECRET_WEB` estiver configurado.
- **Reconexão Assistida na UI (`src/components/UserProfileModal.tsx`)**: Exibe a conta lembrada (`Reconectar Conta Google`) e orientações sobre duração da sessão OAuth (modo Teste vs. Produção no Google Cloud).

### 🐛 Correções de Bugs (Fixes)
- **Preservação de `refresh_token` Offline/Transitório (`src/services/sync/GoogleDriveService.ts`)**: Falhas de rede ou abertura do APK offline com `access_token` expirado não apagam mais o `GOOGLE_REFRESH_TOKEN` do Keystore Android nem derrubam `isAuthenticated`. Apenas revogações permanentes (`invalid_grant`, `invalid_token`, etc.) encerram a sessão preservando o e-mail.
- **Renovação Proativa, Lock de Concorrência & Retry 401 (`src/services/sync/GoogleDriveService.ts`)**: Renova o token 5 minutos antes do vencimento, deduplica chamadas simultâneas (`refreshInFlight`) e faz retry automático após HTTP `401` nas chamadas à Drive API.
- **Renovação ao Retomar App/Conexão (`src/services/sync/CloudSyncManager.ts`)**: Escuta `AppState` (`active`) no Android e `online` / `visibilitychange` na Web (com rate-limit de 60s) além de propagar mudanças de autenticação reativamente, com prompt inteligente (`prompt: ''` + `login_hint`) no Web GIS.

### 🧪 Testes Automatizados
- **`tests/googleAuthPersistence.test.ts`**: 7 novos cenários validando boot offline no Android, janela preventiva de 5 min preservando `refresh_token`, revogação `invalid_grant`, retry automático em `401`, cofre IndexedDB AES-GCM (`vault`/`session_vault`), prompt inteligente Web GIS e Edge Function `google-oauth-broker`.
- **Validação Completa**: `npm run typecheck`, `npm run test:sync` (39/39), `tests/securityHardening.test.ts` + `tests/googleAuthPersistence.test.ts` + `tests/googleDriveService.test.ts` (24/24), `npm run test:all` (1201/1201 testes + `test:db`) e `npm run build:pc` aprovados sem erros.

---

## 🛠️ Comando para Gerar o Próximo Release
```bash
npm run release 1.8.0-beta.8
```

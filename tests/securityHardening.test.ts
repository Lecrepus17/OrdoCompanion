import {
  getMockSecureStoreSnapshot,
  resetMockStorage,
  setMobilePlatform,
} from './setup';
import test, { afterEach, beforeEach, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import OracleScreen from '../src/app/(tabs)/oracle';
import { AI_STORAGE_KEYS } from '../src/types/ai';
import { OfflineDataRepository } from '../src/repositories/OfflineDataRepository';
import { GoogleDriveService } from '../src/services/sync/GoogleDriveService';
import {
  SECURE_STORAGE_KEYS,
  clearAllSecureItems,
  deleteSecureItem,
  getSecureItem,
  resetMemorySecureStorageForTest,
  sanitizeSecureKey,
  setSecureItem,
} from '../src/utils/secureStorage';
import {
  RATE_LIMIT_MAX_REQUESTS,
  computeExpectedSignature,
  handleSupportWebhookRequest,
  hashClientIp,
  resetIpRateLimitHistory,
} from '../supabase/functions/support-webhook/index';
import { cleanup, renderWithProviders } from './frontendTestUtils';

describe('Lote 2 — Hardening de Segurança Mobile / Web / Edge Function', () => {
  beforeEach(async () => {
    resetMockStorage();
    resetMemorySecureStorageForTest();
    resetIpRateLimitHistory();
    await cleanup();
  });

  afterEach(async () => {
    delete (globalThis as any).google;
    setMobilePlatform('web');
    await cleanup();
  });

  test('1. secureStorage: sanitiza chaves inválidas e isola segredos entre Android Keystore, sessionStorage Web e RAM', async () => {
    assert.equal(sanitizeSecureKey('@ordem_paranormal:key/v1'), '_ordem_paranormal_key_v1');

    // Android nativo usa expo-secure-store (nunca localStorage / AsyncStorage)
    setMobilePlatform('android');
    await setSecureItem('@ordem_paranormal:test/token', 'secret-android-123');
    assert.equal(
      await getSecureItem('@ordem_paranormal:test/token'),
      'secret-android-123'
    );
    const snapshot = getMockSecureStoreSnapshot();
    assert.equal(snapshot['_ordem_paranormal_test_token'], 'secret-android-123');
    assert.equal(globalThis.localStorage.getItem('_ordem_paranormal_test_token'), null);

    // Web modo 'session' usa sessionStorage e nunca localStorage
    setMobilePlatform('web');
    await setSecureItem(SECURE_STORAGE_KEYS.GOOGLE_ACCESS_TOKEN, 'web-access-tok', 'session');
    assert.equal(
      globalThis.sessionStorage.getItem(SECURE_STORAGE_KEYS.GOOGLE_ACCESS_TOKEN),
      'web-access-tok'
    );
    assert.equal(
      globalThis.localStorage.getItem(SECURE_STORAGE_KEYS.GOOGLE_ACCESS_TOKEN),
      null
    );

    // Web modo 'memory' fica estritamente em RAM (nem localStorage nem sessionStorage)
    await setSecureItem(SECURE_STORAGE_KEYS.GOOGLE_REFRESH_TOKEN, 'web-refresh-ram', 'memory');
    assert.equal(
      globalThis.sessionStorage.getItem(SECURE_STORAGE_KEYS.GOOGLE_REFRESH_TOKEN),
      null
    );
    assert.equal(
      globalThis.localStorage.getItem(SECURE_STORAGE_KEYS.GOOGLE_REFRESH_TOKEN),
      null
    );
    assert.equal(
      await getSecureItem(SECURE_STORAGE_KEYS.GOOGLE_REFRESH_TOKEN, 'memory'),
      'web-refresh-ram'
    );

    await clearAllSecureItems();
    assert.equal(
      await getSecureItem(SECURE_STORAGE_KEYS.GOOGLE_ACCESS_TOKEN, 'session'),
      null
    );
    assert.equal(
      await getSecureItem(SECURE_STORAGE_KEYS.GOOGLE_REFRESH_TOKEN, 'memory'),
      null
    );
  });

  test('2. GoogleDriveService: migra tokens legados plaintext do AsyncStorage para secureStorage e limpa tudo no signOut', async () => {
    setMobilePlatform('android');
    const authStorageKey = '@ordem_paranormal:gdrive_auth_session_v2';
    await AsyncStorage.setItem(
      authStorageKey,
      JSON.stringify({
        isAuthenticated: true,
        accessToken: 'legacy-access-xyz',
        refreshToken: 'legacy-refresh-xyz',
        expiresAt: Date.now() + 3600_000,
        userEmail: 'agente@ordem.org',
        userName: 'Veríssimo',
      })
    );

    const gdrive = GoogleDriveService.getInstance();
    const state = await gdrive.initialize();

    assert.equal(state.isAuthenticated, true);
    assert.equal(state.accessToken, 'legacy-access-xyz');
    assert.equal(state.refreshToken, 'legacy-refresh-xyz');

    // Tokens devem ter sido migrados para expo-secure-store e removidos do AsyncStorage
    const persistedRaw = await AsyncStorage.getItem(authStorageKey);
    assert.ok(persistedRaw);
    const persistedJson = JSON.parse(persistedRaw!);
    assert.equal(persistedJson.accessToken, undefined);
    assert.equal(persistedJson.refreshToken, undefined);
    assert.equal(persistedJson.userEmail, 'agente@ordem.org');

    const snapshot = getMockSecureStoreSnapshot();
    assert.equal(snapshot[SECURE_STORAGE_KEYS.GOOGLE_ACCESS_TOKEN], 'legacy-access-xyz');
    assert.equal(snapshot[SECURE_STORAGE_KEYS.GOOGLE_REFRESH_TOKEN], 'legacy-refresh-xyz');

    // Também garante limpeza de vestígios Web no signOut
    globalThis.localStorage.setItem('ExpoWebBrowserRedirectHandle', 'stale_handle');
    globalThis.localStorage.setItem('ExpoWebBrowser_OriginUrl_stale_handle', 'http://localhost/?code=abc');

    setMobilePlatform('web');
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async () => ({ ok: true, status: 200 } as Response)) as typeof fetch;
    try {
      await gdrive.signOut();
    } finally {
      globalThis.fetch = origFetch;
    }

    assert.equal(await AsyncStorage.getItem(authStorageKey), null);
    assert.equal(await getSecureItem(SECURE_STORAGE_KEYS.GOOGLE_ACCESS_TOKEN, 'session'), null);
    assert.equal(await getSecureItem(SECURE_STORAGE_KEYS.GOOGLE_REFRESH_TOKEN, 'memory'), null);
    assert.equal(globalThis.localStorage.getItem('ExpoWebBrowserRedirectHandle'), null);
    assert.equal(globalThis.localStorage.getItem('ExpoWebBrowser_OriginUrl_stale_handle'), null);
  });

  test('3. GoogleDriveService Web GIS: autentica via google.accounts.oauth2 sem gravar token em localStorage', async () => {
    setMobilePlatform('web');
    let capturedPrompt = '';
    (globalThis as any).google = {
      accounts: {
        oauth2: {
          initTokenClient: (cfg: any) => ({
            requestAccessToken: (opts: any) => {
              capturedPrompt = opts?.prompt || cfg.prompt;
              cfg.callback({ access_token: 'gis-token-999', expires_in: 3600 });
            },
          }),
        },
      },
    };

    const origFetch = globalThis.fetch;
    globalThis.fetch = (async () =>
      ({
        ok: true,
        status: 200,
        json: async () => ({
          email: 'agatha@ordem.org',
          name: 'Agatha Volkomenn',
          picture: 'https://example.com/agatha.png',
        }),
      } as unknown as Response)) as typeof fetch;

    try {
      const gdrive = GoogleDriveService.getInstance();
      await gdrive.initialize();
      const result = await gdrive.signIn();

      assert.equal(capturedPrompt, 'consent');
      assert.equal(result.isAuthenticated, true);
      assert.equal(result.accessToken, 'gis-token-999');
      assert.equal(result.userEmail, 'agatha@ordem.org');
      assert.equal(
        globalThis.sessionStorage.getItem(SECURE_STORAGE_KEYS.GOOGLE_ACCESS_TOKEN),
        'gis-token-999'
      );
      const authJson = JSON.parse(
        (await AsyncStorage.getItem('@ordem_paranormal:gdrive_auth_session_v2')) || '{}'
      );
      assert.equal(authJson.accessToken, undefined);
      assert.equal(authJson.refreshToken, undefined);
    } finally {
      globalThis.fetch = origFetch;
      await deleteSecureItem(SECURE_STORAGE_KEYS.GOOGLE_ACCESS_TOKEN);
    }
  });

  test('4. Oráculo G.L.I.T.C.H. + LGPD clearAllLocalData: migra apiKey legada para secureStorage e remove tudo ao limpar dados', async () => {
    setMobilePlatform('android');
    await AsyncStorage.setItem(
      AI_STORAGE_KEYS.CONFIG,
      JSON.stringify({
        provider: 'gemini',
        model: 'gemini-flash-lite-latest',
        apiKey: 'AIzaSecretUnitTestKey',
      })
    );

    await renderWithProviders(React.createElement(OracleScreen), { mobile: 'android' });

    const cleanConfigRaw = await AsyncStorage.getItem(AI_STORAGE_KEYS.CONFIG);
    assert.ok(cleanConfigRaw);
    const cleanConfig = JSON.parse(cleanConfigRaw!);
    assert.equal(cleanConfig.apiKey, undefined);
    assert.equal(
      await getSecureItem(SECURE_STORAGE_KEYS.AI_API_KEY),
      'AIzaSecretUnitTestKey'
    );

    await setSecureItem(SECURE_STORAGE_KEYS.GOOGLE_ACCESS_TOKEN, 'tok-to-wipe');
    const repo = new OfflineDataRepository();
    await repo.clearAllLocalData();

    assert.equal(await getSecureItem(SECURE_STORAGE_KEYS.AI_API_KEY), null);
    assert.equal(await getSecureItem(SECURE_STORAGE_KEYS.GOOGLE_ACCESS_TOKEN), null);
  });

  test('5. Web OAuth Redirect & GIS Script: +html.tsx, index.html e oauthredirect limpam URL e storage', () => {
    const plusHtml = fs.readFileSync(
      path.resolve(__dirname, '../src/app/+html.tsx'),
      'utf-8'
    );
    const indexHtml = fs.readFileSync(
      path.resolve(__dirname, '../public/index.html'),
      'utf-8'
    );
    const redirectHtml = fs.readFileSync(
      path.resolve(__dirname, '../public/oauthredirect.html'),
      'utf-8'
    );
    const redirectSubHtml = fs.readFileSync(
      path.resolve(__dirname, '../public/oauthredirect/index.html'),
      'utf-8'
    );

    assert.ok(plusHtml.includes('https://accounts.google.com/gsi/client'));
    assert.ok(indexHtml.includes('https://accounts.google.com/gsi/client'));
    assert.equal(redirectHtml, redirectSubHtml);
    assert.ok(redirectHtml.includes('window.history.replaceState'));
    assert.ok(redirectHtml.includes('cleanupRedirectStorage'));
    assert.ok(redirectHtml.includes("removeItem('ExpoWebBrowserRedirectHandle')"));
  });

  test('6. support-webhook: aplica CORS restritivo (403 em origem desconhecida) e rate-limit persistente com ip_hash SHA-256', async () => {
    const migrationPath = path.resolve(
      __dirname,
      '../supabase/migrations/20261206_support_rate_limits.sql'
    );
    assert.ok(fs.existsSync(migrationPath));
    const migrationSql = fs.readFileSync(migrationPath, 'utf-8');
    assert.ok(migrationSql.includes('public.support_rate_limits'));
    assert.ok(migrationSql.includes('ENABLE ROW LEVEL SECURITY'));
    assert.ok(migrationSql.includes('ip_hash'));

    const envMap: Record<string, string> = {
      DISCORD_BUGS_WEBHOOK_URL: 'https://discord.com/api/webhooks/mock/bugs',
      SUPABASE_URL: 'https://project.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'service-role-mock',
    };
    const getEnv = (k: string) => envMap[k];

    // 6a. Origem não autorizada deve falhar com HTTP 403 em OPTIONS e POST
    const rogueOptions = await handleSupportWebhookRequest(
      new Request('https://mock/support-webhook', {
        method: 'OPTIONS',
        headers: { Origin: 'https://evil-phishing.example.com' },
      }),
      { getEnv }
    );
    assert.equal(rogueOptions.status, 403);

    const roguePost = await handleSupportWebhookRequest(
      new Request('https://mock/support-webhook', {
        method: 'POST',
        headers: {
          Origin: 'https://evil-phishing.example.com',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ protocol: 'ORD-ABC123', title: 'X' }),
      }),
      { getEnv }
    );
    assert.equal(roguePost.status, 403);

    // 6b. Origem autorizada recebe CORS ecoado + Vary: Origin
    const trustedOptions = await handleSupportWebhookRequest(
      new Request('https://mock/support-webhook', {
        method: 'OPTIONS',
        headers: { Origin: 'https://ordo-companion.expo.app' },
      }),
      { getEnv }
    );
    assert.equal(trustedOptions.status, 200);
    assert.equal(
      trustedOptions.headers.get('Access-Control-Allow-Origin'),
      'https://ordo-companion.expo.app'
    );

    // 6c. Rate limit persistente grava ip_hash (nunca IP bruto) e bloqueia quando >= RATE_LIMIT_MAX_REQUESTS
    const insertedRows: Array<{ ip_hash: string; created_at: string }> = [];
    const expectedHash = await hashClientIp('203.0.113.42');
    assert.notEqual(expectedHash, '203.0.113.42');
    assert.ok(/^[a-f0-9]{64}$|^fnv_[a-f0-9]{8}$/.test(expectedHash));

    const mockFetch: typeof fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.startsWith('https://project.supabase.co/rest/v1/support_rate_limits')) {
        if ((init?.method || 'GET') === 'GET') {
          return new Response(JSON.stringify(insertedRows.map((_, i) => ({ id: i + 1 }))), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        const payload = JSON.parse(String(init?.body || '{}'));
        insertedRows.push(payload);
        return new Response(null, { status: 201 });
      }
      return new Response(null, { status: 204 });
    };

    const protocol = 'ORD-SEC001';
    const createdAt = '2026-12-06T15:00:00.000Z';
    const title = 'Teste Rate Limit Persistente';
    const sig = computeExpectedSignature(protocol, createdAt, title);

    for (let i = 0; i < RATE_LIMIT_MAX_REQUESTS; i++) {
      const res = await handleSupportWebhookRequest(
        new Request('https://mock/support-webhook', {
          method: 'POST',
          headers: {
            Origin: 'http://localhost:8081',
            'Content-Type': 'application/json',
            'x-forwarded-for': '203.0.113.42',
            'x-ordo-signature': sig,
          },
          body: JSON.stringify({
            protocol,
            category: 'bug',
            title,
            description: 'Descrição válida',
            createdAt,
          }),
        }),
        { getEnv, fetchImpl: mockFetch, now: () => 1765033200000 }
      );
      assert.equal(res.status, 200);
    }

    assert.equal(insertedRows.length, RATE_LIMIT_MAX_REQUESTS);
    assert.equal(insertedRows[0].ip_hash, expectedHash);

    const blockedRes = await handleSupportWebhookRequest(
      new Request('https://mock/support-webhook', {
        method: 'POST',
        headers: {
          Origin: 'http://localhost:8081',
          'Content-Type': 'application/json',
          'x-forwarded-for': '203.0.113.42',
          'x-ordo-signature': sig,
        },
        body: JSON.stringify({
          protocol,
          category: 'bug',
          title,
          description: 'Descrição excedente',
          createdAt,
        }),
      }),
      { getEnv, fetchImpl: mockFetch, now: () => 1765033200000 }
    );
    assert.equal(blockedRes.status, 429);
  });
});

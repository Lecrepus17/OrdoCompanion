import {
  getMockSecureStoreSnapshot,
  resetMockStorage,
  setMobilePlatform,
} from './setup';
import test, { afterEach, beforeEach, describe } from 'node:test';
import assert from 'node:assert/strict';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  GoogleDriveService,
  TOKEN_REFRESH_BUFFER_MS,
} from '../src/services/sync/GoogleDriveService';
import {
  SECURE_STORAGE_KEYS,
  clearAllSecureItems,
  getSecureItem,
  resetMemorySecureStorageForTest,
  setSecureItem,
} from '../src/utils/secureStorage';
import { handleGoogleOAuthBrokerRequest } from '../supabase/functions/google-oauth-broker/index';

const AUTH_STORAGE_KEY = '@ordem_paranormal:gdrive_auth_session_v2';

function installInMemoryIndexedDb(): () => void {
  const prevIndexedDb = (globalThis as any).indexedDB;
  const storesByDb = new Map<string, Map<string, Map<string, unknown>>>();

  const makeRequest = <T>(executor: () => T) => {
    const req: any = {
      result: undefined,
      error: null,
      onsuccess: null,
      onerror: null,
      onupgradeneeded: null,
    };
    queueMicrotask(() => {
      try {
        req.result = executor();
        req.onsuccess?.({ target: req });
      } catch (err) {
        req.error = err;
        req.onerror?.({ target: req });
      }
    });
    return req;
  };

  (globalThis as any).indexedDB = {
    open: (dbName: string) => {
      let dbStores = storesByDb.get(dbName);
      const needsUpgrade = !dbStores;
      if (!dbStores) {
        dbStores = new Map();
        storesByDb.set(dbName, dbStores);
      }
      const db: any = {
        objectStoreNames: {
          contains: (name: string) => dbStores!.has(name),
        },
        createObjectStore: (name: string) => {
          if (!dbStores!.has(name)) {
            dbStores!.set(name, new Map());
          }
          return {};
        },
        transaction: (storeName: string) => {
          const tx: any = { oncomplete: null, onerror: null };
          const map = dbStores!.get(storeName)!;
          return {
            ...tx,
            set oncomplete(fn: any) {
              tx._oncomplete = fn;
            },
            get oncomplete() {
              return tx._oncomplete;
            },
            objectStore: () => ({
              get: (key: string) => makeRequest(() => map.get(key) ?? undefined),
              put: (val: unknown, key: string) => {
                map.set(key, val);
                queueMicrotask(() => tx._oncomplete?.());
                return makeRequest(() => key);
              },
              delete: (key: string) => {
                map.delete(key);
                queueMicrotask(() => tx._oncomplete?.());
                return makeRequest(() => undefined);
              },
            }),
          };
        },
        close: () => {},
      };

      const req: any = {
        result: db,
        onsuccess: null,
        onerror: null,
        onupgradeneeded: null,
      };
      queueMicrotask(() => {
        if (needsUpgrade && typeof req.onupgradeneeded === 'function') {
          req.onupgradeneeded({ target: req });
        }
        req.onsuccess?.({ target: req });
      });
      return req;
    },
  };

  return () => {
    if (prevIndexedDb === undefined) {
      delete (globalThis as any).indexedDB;
    } else {
      (globalThis as any).indexedDB = prevIndexedDb;
    }
  };
}

describe('Persistência de Longa Duração do Login Google (Android APK + Web/PWA)', () => {
  const origFetch = globalThis.fetch;

  beforeEach(async () => {
    resetMockStorage();
    resetMemorySecureStorageForTest();
    GoogleDriveService.getInstance().disposeTimers();
    setMobilePlatform('web');
  });

  afterEach(async () => {
    globalThis.fetch = origFetch;
    delete (globalThis as any).google;
    GoogleDriveService.getInstance().disposeTimers();
    setMobilePlatform('web');
  });

  test('1. Android offline no boot: accessToken expirado + refreshToken válido NÃO apagam refreshToken e mantêm autenticado', async () => {
    setMobilePlatform('android');
    await setSecureItem(SECURE_STORAGE_KEYS.GOOGLE_ACCESS_TOKEN, 'expired-access-1');
    await setSecureItem(SECURE_STORAGE_KEYS.GOOGLE_REFRESH_TOKEN, 'valid-refresh-offline-1');
    await AsyncStorage.setItem(
      AUTH_STORAGE_KEY,
      JSON.stringify({
        isAuthenticated: true,
        expiresAt: Date.now() - 60_000,
        userEmail: 'verissimo@ordem.org',
        userName: 'Senhor Veríssimo',
      })
    );

    globalThis.fetch = (async () => {
      throw new TypeError('Network request failed');
    }) as typeof fetch;

    const gdrive = GoogleDriveService.getInstance();
    const state = await gdrive.initialize();

    assert.equal(state.isAuthenticated, true);
    assert.equal(state.refreshToken, 'valid-refresh-offline-1');
    assert.equal(state.userEmail, 'verissimo@ordem.org');

    const snapshot = getMockSecureStoreSnapshot();
    assert.equal(
      snapshot[SECURE_STORAGE_KEYS.GOOGLE_REFRESH_TOKEN],
      'valid-refresh-offline-1'
    );
  });

  test('2. Android renovação automática no boot e janela preventiva (5 min): preserva refresh_token se Google omitir rotação', async () => {
    setMobilePlatform('android');
    await setSecureItem(SECURE_STORAGE_KEYS.GOOGLE_ACCESS_TOKEN, 'expiring-soon-access');
    await setSecureItem(SECURE_STORAGE_KEYS.GOOGLE_REFRESH_TOKEN, 'android-refresh-keep');
    await AsyncStorage.setItem(
      AUTH_STORAGE_KEY,
      JSON.stringify({
        isAuthenticated: true,
        expiresAt: Date.now() + TOKEN_REFRESH_BUFFER_MS - 10_000, // dentro da janela de 5 min
        userEmail: 'dante@ordem.org',
      })
    );

    let refreshCallCount = 0;
    globalThis.fetch = (async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('oauth2.googleapis.com/token')) {
        refreshCallCount++;
        return new Response(
          JSON.stringify({
            access_token: 'fresh-access-token-2',
            expires_in: 3600,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('{}', { status: 404 });
    }) as typeof fetch;

    const gdrive = GoogleDriveService.getInstance();
    const state = await gdrive.initialize();

    assert.equal(refreshCallCount, 1);
    assert.equal(state.isAuthenticated, true);
    assert.equal(state.accessToken, 'fresh-access-token-2');
    assert.equal(state.refreshToken, 'android-refresh-keep');

    const snapshot = getMockSecureStoreSnapshot();
    assert.equal(snapshot[SECURE_STORAGE_KEYS.GOOGLE_ACCESS_TOKEN], 'fresh-access-token-2');
    assert.equal(snapshot[SECURE_STORAGE_KEYS.GOOGLE_REFRESH_TOKEN], 'android-refresh-keep');
  });

  test('3. Android revogação permanente (invalid_grant): desloga limpando tokens mas preserva e-mail para reconexão', async () => {
    setMobilePlatform('android');
    await setSecureItem(SECURE_STORAGE_KEYS.GOOGLE_ACCESS_TOKEN, 'stale-access');
    await setSecureItem(SECURE_STORAGE_KEYS.GOOGLE_REFRESH_TOKEN, 'revoked-refresh');
    await AsyncStorage.setItem(
      AUTH_STORAGE_KEY,
      JSON.stringify({
        isAuthenticated: true,
        expiresAt: Date.now() - 5_000,
        userEmail: 'arthur@ordem.org',
        userName: 'Arthur Cervero',
      })
    );

    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          error: 'invalid_grant',
          error_description: 'Token has been expired or revoked.',
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      )) as typeof fetch;

    const gdrive = GoogleDriveService.getInstance();
    const state = await gdrive.initialize();

    assert.equal(state.isAuthenticated, false);
    assert.equal(state.userEmail, 'arthur@ordem.org');
    assert.equal(state.userName, 'Arthur Cervero');
    assert.match(state.error || '', /expirada|revogada/i);

    const snapshot = getMockSecureStoreSnapshot();
    assert.equal(snapshot[SECURE_STORAGE_KEYS.GOOGLE_ACCESS_TOKEN], undefined);
    assert.equal(snapshot[SECURE_STORAGE_KEYS.GOOGLE_REFRESH_TOKEN], undefined);
  });

  test('4. Retry automático em HTTP 401 no Drive API: renova o token e conclui findBackupFile sem deslogar', async () => {
    setMobilePlatform('android');
    await setSecureItem(SECURE_STORAGE_KEYS.GOOGLE_ACCESS_TOKEN, 'access-rejected-401');
    await setSecureItem(SECURE_STORAGE_KEYS.GOOGLE_REFRESH_TOKEN, 'valid-refresh-401');
    await AsyncStorage.setItem(
      AUTH_STORAGE_KEY,
      JSON.stringify({
        isAuthenticated: true,
        expiresAt: Date.now() + 30 * 60_000,
        userEmail: 'joui@ordem.org',
      })
    );

    let driveCalls = 0;
    globalThis.fetch = (async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('oauth2.googleapis.com/token')) {
        return new Response(
          JSON.stringify({ access_token: 'access-renewed-ok', expires_in: 3600 }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('www.googleapis.com/drive/v3/files')) {
        driveCalls++;
        const authHeader = (init?.headers as Record<string, string>)?.Authorization || '';
        if (authHeader === 'Bearer access-rejected-401') {
          return new Response(JSON.stringify({ error: { code: 401 } }), { status: 401 });
        }
        if (authHeader === 'Bearer access-renewed-ok') {
          return new Response(
            JSON.stringify({
              files: [
                {
                  id: 'backup-file-id-1',
                  name: 'ordem_paranormal_backup_v1.json',
                  modifiedTime: '2026-12-18T12:00:00.000Z',
                },
              ],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
      }
      return new Response('{}', { status: 404 });
    }) as typeof fetch;

    const gdrive = GoogleDriveService.getInstance();
    await gdrive.initialize();
    const backup = await gdrive.findBackupFile();

    assert.equal(driveCalls, 2);
    assert.equal(backup?.id, 'backup-file-id-1');
    assert.equal(gdrive.getAuthState().isAuthenticated, true);
    assert.equal(gdrive.getAuthState().accessToken, 'access-renewed-ok');
  });

  test('5. Web cofre criptografado IndexedDB (vault / session_vault): sobrevive ao fechamento de aba (limpeza de sessionStorage e RAM) sem gravar em localStorage', async () => {
    setMobilePlatform('web');
    const restoreIdb = installInMemoryIndexedDb();
    try {
      await setSecureItem(SECURE_STORAGE_KEYS.GOOGLE_ACCESS_TOKEN, 'web-access-vaulted', 'session_vault');
      await setSecureItem(SECURE_STORAGE_KEYS.GOOGLE_SESSION_HANDLE, 'v1.sealed.handle', 'vault');

      // Nunca grava segredos em localStorage; modo 'vault' não grava nem em sessionStorage
      assert.equal(globalThis.localStorage.getItem(SECURE_STORAGE_KEYS.GOOGLE_ACCESS_TOKEN), null);
      assert.equal(globalThis.localStorage.getItem(SECURE_STORAGE_KEYS.GOOGLE_SESSION_HANDLE), null);
      assert.equal(globalThis.sessionStorage.getItem(SECURE_STORAGE_KEYS.GOOGLE_SESSION_HANDLE), null);
      assert.equal(
        globalThis.sessionStorage.getItem(SECURE_STORAGE_KEYS.GOOGLE_ACCESS_TOKEN),
        'web-access-vaulted'
      );

      // Simula fechamento da janela/aba do PWA (limpa RAM e sessionStorage)
      globalThis.sessionStorage.clear();
      resetMemorySecureStorageForTest();

      const recoveredAccess = await getSecureItem(
        SECURE_STORAGE_KEYS.GOOGLE_ACCESS_TOKEN,
        'session_vault'
      );
      const recoveredHandle = await getSecureItem(
        SECURE_STORAGE_KEYS.GOOGLE_SESSION_HANDLE,
        'vault'
      );

      assert.equal(recoveredAccess, 'web-access-vaulted');
      assert.equal(recoveredHandle, 'v1.sealed.handle');
      assert.equal(
        globalThis.sessionStorage.getItem(SECURE_STORAGE_KEYS.GOOGLE_ACCESS_TOKEN),
        'web-access-vaulted'
      );

      await clearAllSecureItems();
      resetMemorySecureStorageForTest();
      assert.equal(
        await getSecureItem(SECURE_STORAGE_KEYS.GOOGLE_ACCESS_TOKEN, 'session_vault'),
        null
      );
      assert.equal(
        await getSecureItem(SECURE_STORAGE_KEYS.GOOGLE_SESSION_HANDLE, 'vault'),
        null
      );
    } finally {
      restoreIdb();
    }
  });

  test('6. Web GIS prompt inteligente: primeiro login usa consent; reconexão com e-mail lembrado usa prompt vazio + login_hint', async () => {
    setMobilePlatform('web');
    const capturedConfigs: Array<{ prompt?: string; login_hint?: string }> = [];

    (globalThis as any).google = {
      accounts: {
        oauth2: {
          initTokenClient: (cfg: any) => ({
            requestAccessToken: (opts: any) => {
              capturedConfigs.push({
                prompt: opts?.prompt ?? cfg.prompt,
                login_hint: opts?.login_hint ?? cfg.login_hint,
              });
              cfg.callback({ access_token: 'gis-tok-1', expires_in: 3600 });
            },
          }),
        },
      },
    };

    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          email: 'kaiser@ordem.org',
          name: 'Cesar Cohen',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )) as typeof fetch;

    const gdrive = GoogleDriveService.getInstance();
    await gdrive.initialize();

    // Primeiro login: exige consent
    await gdrive.signIn();
    assert.equal(capturedConfigs[0].prompt, 'consent');
    assert.equal(capturedConfigs[0].login_hint, undefined);

    // Simula expiração na Web preservando userEmail
    await AsyncStorage.setItem(
      AUTH_STORAGE_KEY,
      JSON.stringify({
        isAuthenticated: true,
        expiresAt: Date.now() - 10_000,
        userEmail: 'kaiser@ordem.org',
        userName: 'Cesar Cohen',
      })
    );
    globalThis.sessionStorage.clear();
    resetMemorySecureStorageForTest();
    await gdrive.initialize();

    // Reconexão: pula consentimento e envia login_hint
    await gdrive.signIn();
    assert.equal(capturedConfigs[1].prompt, '');
    assert.equal(capturedConfigs[1].login_hint, 'kaiser@ordem.org');
  });

  test('7. Edge Function google-oauth-broker: CORS restritivo, sonda GET, exchange AES-GCM, refresh e revoke', async () => {
    const envMap: Record<string, string> = {
      GOOGLE_CLIENT_ID_WEB: '556485656355-ef063m1qrjff7g3g6i1j8kriuh2l1i7i.apps.googleusercontent.com',
      GOOGLE_CLIENT_SECRET_WEB: 'super-secret-web-for-test',
      GOOGLE_OAUTH_ALLOW_LOCALHOST: 'true',
    };
    const getEnv = (k: string) => envMap[k];

    // 7a. Origem não autorizada ou ausente retorna 403
    const missingOriginRes = await handleGoogleOAuthBrokerRequest(
      new Request('https://mock/google-oauth-broker', {
        method: 'GET',
      }),
      { getEnv }
    );
    assert.equal(missingOriginRes.status, 403);

    const evilRes = await handleGoogleOAuthBrokerRequest(
      new Request('https://mock/google-oauth-broker', {
        method: 'OPTIONS',
        headers: { Origin: 'https://evil-site.example.com' },
      }),
      { getEnv }
    );
    assert.equal(evilRes.status, 403);

    // 7b. GET com origem autorizada retorna configured: true e nunca vaza client_secret
    const probeRes = await handleGoogleOAuthBrokerRequest(
      new Request('https://mock/google-oauth-broker', {
        method: 'GET',
        headers: { Origin: 'https://ordo-companion.expo.app' },
      }),
      { getEnv }
    );
    assert.equal(probeRes.status, 200);
    const probeText = await probeRes.text();
    assert.equal(JSON.parse(probeText).configured, true);
    assert.equal(probeText.includes('super-secret-web-for-test'), false);

    // 7c. exchange -> session_handle cifrado -> refresh -> revoke
    const revokedTokens: string[] = [];
    const mockFetch: typeof fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.startsWith('https://oauth2.googleapis.com/token')) {
        const bodyStr = String(init?.body || '');
        if (bodyStr.includes('grant_type=authorization_code')) {
          return new Response(
            JSON.stringify({
              access_token: 'broker-access-1',
              refresh_token: 'google-refresh-secret-xyz',
              expires_in: 3600,
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        if (bodyStr.includes('grant_type=refresh_token')) {
          assert.ok(bodyStr.includes('google-refresh-secret-xyz'));
          return new Response(
            JSON.stringify({
              access_token: 'broker-access-2',
              expires_in: 3600,
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
      }
      if (url.startsWith('https://oauth2.googleapis.com/revoke')) {
        revokedTokens.push(url);
        return new Response(null, { status: 200 });
      }
      return new Response('{}', { status: 404 });
    };

    const exchangeRes = await handleGoogleOAuthBrokerRequest(
      new Request('https://mock/google-oauth-broker', {
        method: 'POST',
        headers: {
          Origin: 'http://localhost:8081',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action: 'exchange', code: 'auth-code-123' }),
      }),
      { getEnv, fetchImpl: mockFetch }
    );
    assert.equal(exchangeRes.status, 200);
    const exchangeJson = (await exchangeRes.json()) as any;
    assert.equal(exchangeJson.access_token, 'broker-access-1');
    assert.ok(String(exchangeJson.session_handle).startsWith('v1.'));
    assert.equal(
      String(exchangeJson.session_handle).includes('google-refresh-secret-xyz'),
      false
    );

    const refreshRes = await handleGoogleOAuthBrokerRequest(
      new Request('https://mock/google-oauth-broker', {
        method: 'POST',
        headers: {
          Origin: 'http://localhost:8081',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'refresh',
          session_handle: exchangeJson.session_handle,
        }),
      }),
      { getEnv, fetchImpl: mockFetch }
    );
    assert.equal(refreshRes.status, 200);
    const refreshJson = (await refreshRes.json()) as any;
    assert.equal(refreshJson.access_token, 'broker-access-2');

    const revokeRes = await handleGoogleOAuthBrokerRequest(
      new Request('https://mock/google-oauth-broker', {
        method: 'POST',
        headers: {
          Origin: 'http://localhost:8081',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'revoke',
          session_handle: exchangeJson.session_handle,
        }),
      }),
      { getEnv, fetchImpl: mockFetch }
    );
    assert.equal(revokeRes.status, 200);
    assert.equal(revokedTokens.length, 1);
    assert.ok(revokedTokens[0].includes('google-refresh-secret-xyz'));

    // 7d. invalid_grant retorna permanent: true e HTTP 401
    const invalidGrantRes = await handleGoogleOAuthBrokerRequest(
      new Request('https://mock/google-oauth-broker', {
        method: 'POST',
        headers: {
          Origin: 'http://localhost:8081',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'refresh',
          session_handle: exchangeJson.session_handle,
        }),
      }),
      {
        getEnv,
        fetchImpl: async () =>
          new Response(JSON.stringify({ error: 'invalid_grant' }), {
            status: 400,
            headers: { 'Content-Type': 'application/json' },
          }),
      }
    );
    assert.equal(invalidGrantRes.status, 401);
    const invalidGrantJson = (await invalidGrantRes.json()) as any;
    assert.equal(invalidGrantJson.permanent, true);
  });
});

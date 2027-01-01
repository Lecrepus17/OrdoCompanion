import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

export const SECURE_STORAGE_KEYS = {
  GOOGLE_ACCESS_TOKEN: 'ordo_google_access_token_v1',
  GOOGLE_REFRESH_TOKEN: 'ordo_google_refresh_token_v1',
  GOOGLE_SESSION_HANDLE: 'ordo_google_session_handle_v1',
  AI_API_KEY: 'ordo_ai_user_api_key_v1',
} as const;

export type WebSecureStorageMode = 'session' | 'memory' | 'vault' | 'session_vault';

const WEB_VAULT_DB_NAME = 'ordo_companion_secure_vault_v1';
const WEB_VAULT_KEYS_STORE = 'keys';
const WEB_VAULT_SECRETS_STORE = 'secrets';
const WEB_VAULT_MASTER_KEY_ID = 'master_v1';

// Cache em RAM usado para modo 'memory' na Web (ex.: refresh tokens) e como fallback seguro sem gravar em disco plaintext
const memorySecureMap = new Map<string, string>();
const trackedKeys = new Set<string>(Object.values(SECURE_STORAGE_KEYS));

interface EncryptedVaultRecord {
  iv: number[];
  ciphertext: number[];
}

function getWebCryptoSubtle(): SubtleCrypto | null {
  if (Platform.OS !== 'web') return null;
  try {
    const g = globalThis as unknown as { crypto?: Crypto };
    if (g && g.crypto && g.crypto.subtle && typeof g.crypto.getRandomValues === 'function') {
      return g.crypto.subtle;
    }
  } catch {}
  return null;
}

function getWebIndexedDb(): IDBFactory | null {
  if (Platform.OS !== 'web') return null;
  try {
    const g = globalThis as unknown as { indexedDB?: IDBFactory };
    if (g && g.indexedDB && typeof g.indexedDB.open === 'function') {
      return g.indexedDB;
    }
  } catch {}
  return null;
}

function openWebVaultDb(): Promise<IDBDatabase | null> {
  const idb = getWebIndexedDb();
  if (!idb) return Promise.resolve(null);

  return new Promise((resolve) => {
    try {
      const req = idb.open(WEB_VAULT_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(WEB_VAULT_KEYS_STORE)) {
          db.createObjectStore(WEB_VAULT_KEYS_STORE);
        }
        if (!db.objectStoreNames.contains(WEB_VAULT_SECRETS_STORE)) {
          db.createObjectStore(WEB_VAULT_SECRETS_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function idbGet<T>(db: IDBDatabase, storeName: string, key: string): Promise<T | null> {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function idbPut(db: IDBDatabase, storeName: string, key: string, value: unknown): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      store.put(value, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

function idbDelete(db: IDBDatabase, storeName: string, key: string): Promise<void> {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      store.delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

let masterKeyInitPromise: Promise<CryptoKey | null> | null = null;

async function getOrCreateWebVaultMasterKey(db: IDBDatabase, subtle: SubtleCrypto): Promise<CryptoKey | null> {
  if (masterKeyInitPromise) {
    return masterKeyInitPromise;
  }
  masterKeyInitPromise = (async () => {
    try {
      const existing = await idbGet<CryptoKey>(db, WEB_VAULT_KEYS_STORE, WEB_VAULT_MASTER_KEY_ID);
      if (existing) return existing;

      // Chave AES-GCM 256-bit não-exportável armazenada no IndexedDB (nunca em localStorage)
      const generated = await subtle.generateKey(
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt']
      );
      await idbPut(db, WEB_VAULT_KEYS_STORE, WEB_VAULT_MASTER_KEY_ID, generated);
      return generated;
    } catch {
      return null;
    } finally {
      masterKeyInitPromise = null;
    }
  })();
  return masterKeyInitPromise;
}

async function writeEncryptedWebVaultItem(safeKey: string, value: string): Promise<boolean> {
  const subtle = getWebCryptoSubtle();
  if (!subtle) return false;

  const db = await openWebVaultDb();
  if (!db) return false;

  try {
    const masterKey = await getOrCreateWebVaultMasterKey(db, subtle);
    if (!masterKey) return false;

    const iv = new Uint8Array(12);
    (globalThis as unknown as { crypto: Crypto }).crypto.getRandomValues(iv);
    const encoded = new TextEncoder().encode(value);
    const encryptedBuf = await subtle.encrypt(
      { name: 'AES-GCM', iv },
      masterKey,
      encoded
    );

    const record: EncryptedVaultRecord = {
      iv: Array.from(iv),
      ciphertext: Array.from(new Uint8Array(encryptedBuf)),
    };
    return await idbPut(db, WEB_VAULT_SECRETS_STORE, safeKey, record);
  } catch {
    return false;
  } finally {
    try {
      db.close();
    } catch {}
  }
}

async function readEncryptedWebVaultItem(safeKey: string): Promise<string | null> {
  const subtle = getWebCryptoSubtle();
  if (!subtle) return null;

  const db = await openWebVaultDb();
  if (!db) return null;

  try {
    const record = await idbGet<EncryptedVaultRecord>(db, WEB_VAULT_SECRETS_STORE, safeKey);
    if (!record || !Array.isArray(record.iv) || !Array.isArray(record.ciphertext)) {
      return null;
    }

    const masterKey = await idbGet<CryptoKey>(db, WEB_VAULT_KEYS_STORE, WEB_VAULT_MASTER_KEY_ID);
    if (!masterKey) return null;

    const iv = new Uint8Array(record.iv);
    const ciphertext = new Uint8Array(record.ciphertext);
    const decryptedBuf = await subtle.decrypt(
      { name: 'AES-GCM', iv },
      masterKey,
      ciphertext
    );
    return new TextDecoder().decode(decryptedBuf);
  } catch {
    return null;
  } finally {
    try {
      db.close();
    } catch {}
  }
}

async function deleteEncryptedWebVaultItem(safeKey: string): Promise<void> {
  const db = await openWebVaultDb();
  if (!db) return;
  try {
    await idbDelete(db, WEB_VAULT_SECRETS_STORE, safeKey);
  } finally {
    try {
      db.close();
    } catch {}
  }
}

/**
 * Sanitiza chaves para cumprir a restrição nativa do expo-secure-store: [A-Za-z0-9._-]+
 */
export function sanitizeSecureKey(rawKey: string): string {
  const sanitized = String(rawKey || '').replace(/[^A-Za-z0-9._-]/g, '_');
  return sanitized.length > 0 ? sanitized : 'ordo_secure_key';
}

function getWebSessionStorage(): Storage | null {
  if (Platform.OS !== 'web') return null;
  try {
    const g = globalThis as unknown as { sessionStorage?: Storage };
    if (g && g.sessionStorage && typeof g.sessionStorage.getItem === 'function') {
      return g.sessionStorage;
    }
  } catch {
    // sessionStorage indisponível (sandbox/CSP restritiva)
  }
  return null;
}

async function isNativeSecureStoreAvailable(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    if (typeof SecureStore.isAvailableAsync === 'function') {
      return await SecureStore.isAvailableAsync();
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Recupera um segredo do cofre seguro da plataforma:
 * - Android/iOS: Keystore / Keychain via expo-secure-store (fallback apenas em RAM)
 * - Web: sessionStorage ('session'), apenas RAM ('memory'), cofre IndexedDB cifrado AES-GCM ('vault')
 *        ou cache em sessionStorage + cofre IndexedDB cifrado ('session_vault') — nunca localStorage
 */
export async function getSecureItem(
  key: string,
  webMode: WebSecureStorageMode = 'session'
): Promise<string | null> {
  const safeKey = sanitizeSecureKey(key);
  trackedKeys.add(safeKey);

  if (Platform.OS === 'web') {
    if (webMode === 'memory') {
      return memorySecureMap.get(safeKey) ?? null;
    }

    if (webMode === 'vault') {
      const cached = memorySecureMap.get(safeKey);
      if (cached !== undefined) return cached;
      const fromVault = await readEncryptedWebVaultItem(safeKey);
      if (fromVault !== null) {
        memorySecureMap.set(safeKey, fromVault);
        return fromVault;
      }
      return null;
    }

    const ss = getWebSessionStorage();
    if (ss) {
      try {
        const val = ss.getItem(safeKey);
        if (val !== null) return val;
      } catch {
        // Fallback abaixo
      }
    }

    const memVal = memorySecureMap.get(safeKey);
    if (memVal !== undefined) {
      return memVal;
    }

    if (webMode === 'session_vault') {
      const fromVault = await readEncryptedWebVaultItem(safeKey);
      if (fromVault !== null) {
        memorySecureMap.set(safeKey, fromVault);
        if (ss) {
          try {
            ss.setItem(safeKey, fromVault);
          } catch {}
        }
        return fromVault;
      }
    }

    return null;
  }

  try {
    if (await isNativeSecureStoreAvailable()) {
      const value = await SecureStore.getItemAsync(safeKey);
      if (value !== null && value !== undefined) {
        return value;
      }
    }
  } catch {
    // Evita crash no Hermes; retorna fallback em RAM se houver
  }

  return memorySecureMap.get(safeKey) ?? null;
}

/**
 * Grava um segredo no cofre seguro da plataforma.
 * Em nenhuma hipótese grava em AsyncStorage ou localStorage plaintext.
 */
export async function setSecureItem(
  key: string,
  value: string,
  webMode: WebSecureStorageMode = 'session'
): Promise<void> {
  const safeKey = sanitizeSecureKey(key);
  trackedKeys.add(safeKey);

  if (!value) {
    await deleteSecureItem(safeKey);
    return;
  }

  if (Platform.OS === 'web') {
    if (webMode === 'memory') {
      memorySecureMap.set(safeKey, value);
      // Garante que não sobrou cópia em sessionStorage
      const ss = getWebSessionStorage();
      if (ss) {
        try {
          ss.removeItem(safeKey);
        } catch {}
      }
      return;
    }

    if (webMode === 'vault') {
      memorySecureMap.set(safeKey, value);
      const ss = getWebSessionStorage();
      if (ss) {
        try {
          ss.removeItem(safeKey);
        } catch {}
      }
      await writeEncryptedWebVaultItem(safeKey, value);
      return;
    }

    const ss = getWebSessionStorage();
    if (ss) {
      try {
        ss.setItem(safeKey, value);
      } catch {
        memorySecureMap.set(safeKey, value);
      }
    } else {
      memorySecureMap.set(safeKey, value);
    }

    if (webMode === 'session_vault') {
      memorySecureMap.set(safeKey, value);
      await writeEncryptedWebVaultItem(safeKey, value);
    }
    return;
  }

  try {
    if (await isNativeSecureStoreAvailable()) {
      await SecureStore.setItemAsync(safeKey, value);
      return;
    }
  } catch {
    // Fallback estrito para RAM apenas (nunca grava segredo plaintext em AsyncStorage)
  }
  memorySecureMap.set(safeKey, value);
}

/**
 * Remove um segredo do cofre seguro e da memória volátil.
 */
export async function deleteSecureItem(key: string): Promise<void> {
  const safeKey = sanitizeSecureKey(key);
  memorySecureMap.delete(safeKey);

  if (Platform.OS === 'web') {
    const ss = getWebSessionStorage();
    if (ss) {
      try {
        ss.removeItem(safeKey);
      } catch {}
    }
    await deleteEncryptedWebVaultItem(safeKey);
    return;
  }

  try {
    if (await isNativeSecureStoreAvailable()) {
      await SecureStore.deleteItemAsync(safeKey);
    }
  } catch {
    // Ignora se chave não existia ou hardware keystore indisponível
  }
}

/**
 * Remove todos os segredos conhecidos do cofre seguro (utilizado em reset total / LGPD Art. 18, VI).
 */
export async function clearAllSecureItems(extraKeys: string[] = []): Promise<void> {
  const allKeys = new Set<string>([...trackedKeys, ...extraKeys.map(sanitizeSecureKey)]);
  await Promise.all(Array.from(allKeys).map((k) => deleteSecureItem(k)));
}

export function resetMemorySecureStorageForTest(): void {
  memorySecureMap.clear();
}

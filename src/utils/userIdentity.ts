const LEGACY_SHARED_USER_IDS = new Set([
  '',
  'user_local_1',
  'user_merged',
  'master_local',
]);

/**
 * Identifica IDs compartilhados/legados que causam colisão de presença na Mesa Virtual (VTT).
 */
export function isLegacySharedUserId(id?: string | null): boolean {
  const clean = (id || '').trim();
  return LEGACY_SHARED_USER_IDS.has(clean);
}

function formatUuidV4FromBytes(bytes: Uint8Array): string {
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

/**
 * Gera um identificador único e persistente por dispositivo para o perfil do usuário (`usr_<uuid>`),
 * compatível com Hermes Android, iOS, Web e Node puro sem depender de globals de browser.
 */
export function generateUniqueUserId(): string {
  try {
    const webCrypto = (
      globalThis as {
        crypto?: {
          randomUUID?: () => string;
          getRandomValues?: (arr: Uint8Array) => Uint8Array;
        };
      }
    ).crypto;
    if (webCrypto && typeof webCrypto.randomUUID === 'function') {
      const uuid = webCrypto.randomUUID();
      if (uuid && uuid.trim().length > 0) {
        return `usr_${uuid.trim()}`;
      }
    }
    if (webCrypto && typeof webCrypto.getRandomValues === 'function') {
      const arr = new Uint8Array(16);
      webCrypto.getRandomValues(arr);
      return `usr_${formatUuidV4FromBytes(arr)}`;
    }
  } catch {
    // Fallback abaixo
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const ExpoCrypto = require('expo-crypto') as {
      randomUUID?: () => string;
      getRandomBytes?: (len: number) => Uint8Array;
    };
    if (typeof ExpoCrypto?.randomUUID === 'function') {
      const uuid = ExpoCrypto.randomUUID();
      if (uuid && uuid.trim().length > 0) {
        return `usr_${uuid.trim()}`;
      }
    }
    if (typeof ExpoCrypto?.getRandomBytes === 'function') {
      const bytes = ExpoCrypto.getRandomBytes(16);
      if (bytes && bytes.length >= 16) {
        return `usr_${formatUuidV4FromBytes(bytes)}`;
      }
    }
  } catch {
    // Fallback final abaixo
  }

  const fallback = new Uint8Array(16);
  for (let i = 0; i < 16; i++) {
    fallback[i] = Math.floor(Math.random() * 256);
  }
  return `usr_${formatUuidV4FromBytes(fallback)}`;
}

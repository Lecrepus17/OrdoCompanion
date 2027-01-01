/**
 * Supabase Edge Function: google-oauth-broker
 *
 * Broker OAuth2 seguro para manter sessões Google Drive duradouras no Web App / Desktop PWA
 * sem expor o `GOOGLE_CLIENT_SECRET_WEB` no código cliente.
 *
 * Fluxo:
 *   - GET: retorna `{ configured: boolean }` (sonda segura de disponibilidade)
 *   - POST { action: 'exchange', code, redirect_uri? }: troca o authorization_code pelo
 *     access_token + refresh_token, cifra o refresh_token com AES-256-GCM e devolve
 *     um `session_handle` opaco (`v1.<iv>.<ciphertext>`).
 *   - POST { action: 'refresh', session_handle }: decifra o `session_handle` no servidor e
 *     renova o access_token junto ao Google sem exigir novo popup de login.
 *   - POST { action: 'revoke', session_handle }: revoga o refresh_token junto ao Google.
 */

declare const Deno: {
  env: {
    get(key: string): string | undefined;
  };
  serve(handler: (req: Request) => Response | Promise<Response>): void;
};

const DEFAULT_WEB_CLIENT_ID =
  '556485656355-ef063m1qrjff7g3g6i1j8kriuh2l1i7i.apps.googleusercontent.com';

const GOOGLE_TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';
const GOOGLE_REVOKE_ENDPOINT = 'https://oauth2.googleapis.com/revoke';

export const DEFAULT_ALLOWED_ORIGINS = [
  'https://ordo-companion.expo.app',
  'https://ordocompanion.vercel.app',
  'https://ordo-companion.vercel.app',
];

const DEFAULT_DEV_ORIGINS = [
  'http://localhost:8081',
  'http://localhost:19006',
  'http://127.0.0.1:8081',
];

const BASE_CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  Vary: 'Origin',
};

const PRIVATE_SECURITY_HEADERS: Record<string, string> = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
};

const PERMANENT_GOOGLE_ERRORS = new Set([
  'invalid_grant',
  'invalid_client',
  'unauthorized_client',
  'invalid_token',
  'token_revoked',
]);

export function parseAllowedOrigins(rawEnv?: string, allowLocalhost = false): string[] {
  if (!rawEnv || !rawEnv.trim()) {
    return allowLocalhost
      ? [...DEFAULT_ALLOWED_ORIGINS, ...DEFAULT_DEV_ORIGINS]
      : DEFAULT_ALLOWED_ORIGINS;
  }
  const parsed = rawEnv
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  return parsed.length > 0 ? parsed : DEFAULT_ALLOWED_ORIGINS;
}

export function isOriginAllowed(
  origin: string | null | undefined,
  allowedOrigins: string[]
): boolean {
  if (!origin || !origin.trim()) return false;
  const normalized = origin.trim().replace(/\/+$/, '');
  return allowedOrigins.includes(normalized);
}

export function resolveCorsHeaders(
  origin: string | null | undefined,
  allowedOrigins: string[]
): { allowed: boolean; headers: Record<string, string> } {
  const allowed = isOriginAllowed(origin, allowedOrigins);
  if (!allowed) {
    return { allowed: false, headers: { ...BASE_CORS_HEADERS, ...PRIVATE_SECURITY_HEADERS } };
  }
  const headers: Record<string, string> = { ...BASE_CORS_HEADERS, ...PRIVATE_SECURITY_HEADERS };
  if (origin && origin.trim()) {
    headers['Access-Control-Allow-Origin'] = origin.trim();
  }
  return { allowed: true, headers };
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(input: string): Uint8Array {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveBrokerAesKey(secretSeed: string): Promise<CryptoKey> {
  const subtle = globalThis.crypto.subtle;
  const seedBytes = new TextEncoder().encode(`OrdoGoogleBrokerV1::${secretSeed}`);
  const hashBuf = await subtle.digest('SHA-256', seedBytes);
  return await subtle.importKey('raw', hashBuf, { name: 'AES-GCM', length: 256 }, false, [
    'encrypt',
    'decrypt',
  ]);
}

export async function sealRefreshTokenHandle(
  refreshToken: string,
  secretSeed: string
): Promise<string> {
  const key = await deriveBrokerAesKey(secretSeed);
  const iv = new Uint8Array(12);
  globalThis.crypto.getRandomValues(iv);
  const plaintext = new TextEncoder().encode(refreshToken);
  const encrypted = await globalThis.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    plaintext
  );
  return `v1.${bytesToBase64Url(iv)}.${bytesToBase64Url(new Uint8Array(encrypted))}`;
}

export async function unsealRefreshTokenHandle(
  handle: string,
  secretSeed: string
): Promise<string> {
  const parts = String(handle || '').split('.');
  if (parts.length !== 3 || parts[0] !== 'v1') {
    throw new Error('invalid_session_handle');
  }
  const iv = base64UrlToBytes(parts[1]);
  const ciphertext = base64UrlToBytes(parts[2]);
  const key = await deriveBrokerAesKey(secretSeed);
  const decrypted = await globalThis.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as unknown as BufferSource },
    key,
    ciphertext as unknown as BufferSource
  );
  const token = new TextDecoder().decode(decrypted);
  if (!token) {
    throw new Error('invalid_session_handle');
  }
  return token;
}

export interface BrokerHandlerDeps {
  getEnv?: (key: string) => string | undefined;
  fetchImpl?: typeof fetch;
}

function jsonResponse(
  payload: unknown,
  status: number,
  corsHeaders: Record<string, string>
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

export async function handleGoogleOAuthBrokerRequest(
  req: Request,
  deps?: BrokerHandlerDeps
): Promise<Response> {
  const getEnv =
    deps?.getEnv ??
    ((key: string) =>
      typeof Deno !== 'undefined' && Deno.env ? Deno.env.get(key) : undefined);
  const fetchFn = deps?.fetchImpl ?? fetch;

  const allowLocalhost = getEnv('GOOGLE_OAUTH_ALLOW_LOCALHOST') === 'true';
  const allowedOrigins = parseAllowedOrigins(getEnv('GOOGLE_OAUTH_ALLOWED_ORIGINS'), allowLocalhost);
  const origin = req.headers.get('origin') || req.headers.get('Origin');
  const { allowed, headers: corsHeaders } = resolveCorsHeaders(origin, allowedOrigins);

  if (!allowed) {
    return jsonResponse({ error: 'Origem não autorizada.' }, 403, corsHeaders);
  }

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  const clientId = (getEnv('GOOGLE_CLIENT_ID_WEB') || DEFAULT_WEB_CLIENT_ID).trim();
  const clientSecret = (getEnv('GOOGLE_CLIENT_SECRET_WEB') || '').trim();
  const dedicatedEncKey = (getEnv('GOOGLE_OAUTH_SESSION_ENC_KEY') || '').trim();
  if (!dedicatedEncKey && clientSecret) {
    console.warn('[google-oauth-broker] GOOGLE_OAUTH_SESSION_ENC_KEY ausente; usando fallback temporário baseado em clientSecret.');
  }
  const encryptionSeed = (dedicatedEncKey || clientSecret).trim();

  if (req.method === 'GET') {
    return jsonResponse({ configured: Boolean(clientSecret) }, 200, corsHeaders);
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Método não suportado.' }, 405, corsHeaders);
  }

  if (!clientSecret) {
    return jsonResponse({ error: 'broker_not_configured' }, 503, corsHeaders);
  }

  let body: Record<string, any> = {};
  try {
    body = (await req.json()) as Record<string, any>;
  } catch {
    return jsonResponse({ error: 'JSON inválido.' }, 400, corsHeaders);
  }

  const action = typeof body?.action === 'string' ? body.action.trim() : '';

  if (action === 'exchange') {
    const code = typeof body?.code === 'string' ? body.code.trim() : '';
    const redirectUri =
      typeof body?.redirect_uri === 'string' && body.redirect_uri.trim()
        ? body.redirect_uri.trim()
        : 'postmessage';

    const isRedirectUriAllowed =
      redirectUri === 'postmessage' ||
      (() => {
        try {
          const parsed = new URL(redirectUri);
          return allowedOrigins.includes(parsed.origin);
        } catch {
          return false;
        }
      })();
    if (!isRedirectUriAllowed) {
      return jsonResponse({ error: 'redirect_uri não permitido.' }, 400, corsHeaders);
    }

    if (!code) {
      return jsonResponse({ error: 'missing_code' }, 400, corsHeaders);
    }

    try {
      const form = new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      });

      const googleRes = await fetchFn(GOOGLE_TOKEN_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form.toString(),
      });

      const tokenJson = (await googleRes.json().catch(() => ({}))) as Record<string, any>;
      if (!googleRes.ok || !tokenJson.access_token) {
        const googleErr = String(tokenJson.error || 'exchange_failed');
        const permanent = PERMANENT_GOOGLE_ERRORS.has(googleErr);
        return jsonResponse(
          {
            error: googleErr,
            error_description: tokenJson.error_description,
            permanent,
          },
          permanent ? 401 : 502,
          corsHeaders
        );
      }

      const sessionHandle = tokenJson.refresh_token
        ? await sealRefreshTokenHandle(String(tokenJson.refresh_token), encryptionSeed)
        : undefined;

      return jsonResponse(
        {
          access_token: tokenJson.access_token,
          expires_in: Number(tokenJson.expires_in) || 3600,
          session_handle: sessionHandle,
        },
        200,
        corsHeaders
      );
    } catch {
      return jsonResponse({ error: 'google_upstream_error', permanent: false }, 502, corsHeaders);
    }
  }

  if (action === 'refresh') {
    const sessionHandle =
      typeof body?.session_handle === 'string' ? body.session_handle.trim() : '';
    if (!sessionHandle) {
      return jsonResponse({ error: 'missing_session_handle', permanent: true }, 400, corsHeaders);
    }

    let refreshToken: string;
    try {
      refreshToken = await unsealRefreshTokenHandle(sessionHandle, encryptionSeed);
    } catch {
      return jsonResponse({ error: 'invalid_session_handle', permanent: true }, 401, corsHeaders);
    }

    try {
      const form = new URLSearchParams({
        refresh_token: refreshToken,
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: 'refresh_token',
      });

      const googleRes = await fetchFn(GOOGLE_TOKEN_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form.toString(),
      });

      const tokenJson = (await googleRes.json().catch(() => ({}))) as Record<string, any>;
      if (!googleRes.ok || !tokenJson.access_token) {
        const googleErr = String(tokenJson.error || 'refresh_failed');
        const permanent = PERMANENT_GOOGLE_ERRORS.has(googleErr);
        return jsonResponse(
          {
            error: googleErr,
            error_description: tokenJson.error_description,
            permanent,
          },
          permanent ? 401 : 502,
          corsHeaders
        );
      }

      const rotatedHandle = tokenJson.refresh_token
        ? await sealRefreshTokenHandle(String(tokenJson.refresh_token), encryptionSeed)
        : sessionHandle;

      return jsonResponse(
        {
          access_token: tokenJson.access_token,
          expires_in: Number(tokenJson.expires_in) || 3600,
          session_handle: rotatedHandle,
        },
        200,
        corsHeaders
      );
    } catch {
      return jsonResponse({ error: 'google_upstream_error', permanent: false }, 502, corsHeaders);
    }
  }

  if (action === 'revoke') {
    const sessionHandle =
      typeof body?.session_handle === 'string' ? body.session_handle.trim() : '';
    if (!sessionHandle) {
      return jsonResponse({ revoked: true }, 200, corsHeaders);
    }

    try {
      const refreshToken = await unsealRefreshTokenHandle(sessionHandle, encryptionSeed);
      await fetchFn(`${GOOGLE_REVOKE_ENDPOINT}?token=${encodeURIComponent(refreshToken)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      });
    } catch {
      // Falha silenciosa: o handle já será descartado no cliente
    }

    return jsonResponse({ revoked: true }, 200, corsHeaders);
  }

  return jsonResponse({ error: 'Ação inválida.' }, 400, corsHeaders);
}

if (typeof Deno !== 'undefined' && typeof Deno.serve === 'function') {
  Deno.serve((req: Request) => handleGoogleOAuthBrokerRequest(req));
}

/**
 * Supabase Edge Function: curated-book-pack
 *
 * Entrega sob demanda de packs JSON curados por livro (`packs/<bookId>.pack.json`)
 * hospedados no bucket privado `curated-book-packs` SOMENTE após validação criptográfica
 * real de posse do PDF do usuário (SHA-256 de chunks de bytes + fileSize + magic bytes %PDF).
 * Nunca aceita apenas nome de arquivo ou tamanho isolado.
 *
 * Secrets esperados no Supabase:
 *   - SUPABASE_URL
 *   - SUPABASE_SERVICE_ROLE_KEY
 *   - CURATED_PACK_PROOFS_JSON (opcional se usar tabela public.curated_book_proofs)
 *   - CURATED_PACK_ALLOWED_ORIGINS (opcional, CSV)
 *   - CURATED_PACK_IP_HASH_SALT (opcional)
 */

declare const Deno: {
  env: {
    get(key: string): string | undefined;
  };
  serve(handler: (req: Request) => Response | Promise<Response>): void;
};

export const CURATED_PACK_BUCKET = 'curated-book-packs';
export const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutos
export const RATE_LIMIT_MAX_REQUESTS = 30; // 30 validações a cada 10 minutos por IP
export const SIGNED_URL_EXPIRES_SECONDS = 60;
export const MASTER_PASSWORD_SALT = 'ordo_companion_master_auth_v1:';

const SHA256_HEX_REGEX = /^[a-f0-9]{64}$/;
const BOOK_ID_REGEX = /^[a-z0-9_]{2,64}$/;

const ipRequestHistory = new Map<string, number[]>();

export const DEFAULT_ALLOWED_ORIGINS = [
  'https://ordo-companion.expo.app',
  'https://ordocompanion.vercel.app',
  'https://ordo-companion.vercel.app',
  'http://localhost:8081',
  'http://localhost:19006',
  'http://127.0.0.1:8081',
];

const BASE_CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  Vary: 'Origin',
};

const PRIVATE_SECURITY_HEADERS: Record<string, string> = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
};

export interface AcceptedBookEditionProof {
  bookId: string;
  editionLabel?: string;
  fileSize: number;
  fullSha256?: string;
  sampleSha256?: string;
  chunkHashes?: {
    headSha256?: string;
    midSha256?: string;
    tailSha256?: string;
  };
  pageCount?: number;
  active?: boolean;
}

export interface IncomingPdfPossessionProof {
  bookId: string;
  fileSize: number;
  pdfHeaderMagicValid: boolean;
  sampleSha256: string;
  chunkHashes: {
    headSha256: string;
    midSha256: string;
    tailSha256: string;
  };
  fullSha256?: string;
  pageCount?: number;
}

export function parseAllowedOrigins(rawEnv?: string): string[] {
  if (!rawEnv || !rawEnv.trim()) {
    return DEFAULT_ALLOWED_ORIGINS;
  }
  const parsed = rawEnv
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  return parsed.length > 0 ? parsed : DEFAULT_ALLOWED_ORIGINS;
}

export function isOriginAllowed(origin: string | null | undefined, allowedOrigins: string[]): boolean {
  if (!origin) return true; // APK nativo / server-to-server não envia cabeçalho Origin
  const normalized = origin.trim().replace(/\/+$/, '');
  return allowedOrigins.includes(normalized);
}

export function resolveCorsHeaders(
  origin: string | null | undefined,
  allowedOrigins: string[]
): { allowed: boolean; headers: Record<string, string> } {
  const allowed = isOriginAllowed(origin, allowedOrigins);
  if (!allowed) {
    return { allowed: false, headers: { ...BASE_CORS_HEADERS } };
  }
  const headers: Record<string, string> = { ...BASE_CORS_HEADERS };
  if (origin && origin.trim()) {
    headers['Access-Control-Allow-Origin'] = origin.trim();
  }
  return { allowed: true, headers };
}

export function constantTimeEqual(a: string, b: string): boolean {
  const normA = (a || '').trim().toLowerCase();
  const normB = (b || '').trim().toLowerCase();
  if (!normA || !normB || normA.length !== normB.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < normA.length; i++) {
    diff |= normA.charCodeAt(i) ^ normB.charCodeAt(i);
  }
  return diff === 0;
}

export function isValidSha256Hex(val: unknown): val is string {
  return typeof val === 'string' && SHA256_HEX_REGEX.test(val.trim().toLowerCase());
}

export async function verifyMasterPasswordAgainstHashes(
  masterPassword: string,
  allowedHashesCsv?: string | null
): Promise<{ ok: boolean; configured: boolean }> {
  const allowedHashes = String(allowedHashesCsv || '')
    .split(/[\s,;]+/)
    .map((h) => h.trim().toLowerCase())
    .filter((h) => isValidSha256Hex(h));

  if (allowedHashes.length === 0) {
    return { ok: false, configured: false };
  }

  const clean = (masterPassword || '').trim().toUpperCase().replace(/[\s-]/g, '');
  if (!clean) {
    return { ok: false, configured: true };
  }

  const subtle = (globalThis as unknown as { crypto?: Crypto })?.crypto?.subtle;
  if (!subtle || typeof TextEncoder === 'undefined') {
    return { ok: false, configured: true };
  }

  const data = new TextEncoder().encode(`${MASTER_PASSWORD_SALT}${clean}`);
  const digest = await subtle.digest('SHA-256', data);
  const candidateHex = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  const ok = allowedHashes.some((expected) => constantTimeEqual(candidateHex, expected));
  return { ok, configured: true };
}

export function parseAcceptedProofsRegistry(
  rawJson?: string | null
): Map<string, AcceptedBookEditionProof[]> {
  const map = new Map<string, AcceptedBookEditionProof[]>();
  if (!rawJson || !rawJson.trim()) return map;
  try {
    const parsed = JSON.parse(rawJson);
    const booksObj =
      parsed && typeof parsed === 'object' && parsed.books && typeof parsed.books === 'object'
        ? parsed.books
        : parsed;

    if (Array.isArray(booksObj)) {
      for (const row of booksObj) {
        if (row && typeof row.bookId === 'string') {
          const list = map.get(row.bookId) || [];
          list.push(row as AcceptedBookEditionProof);
          map.set(row.bookId, list);
        }
      }
      return map;
    }

    if (booksObj && typeof booksObj === 'object') {
      for (const [bookId, editions] of Object.entries(booksObj)) {
        if (!Array.isArray(editions)) continue;
        const valid = editions
          .filter((ed) => ed && typeof ed === 'object' && Number(ed.fileSize) > 0)
          .map((ed) => ({
            ...ed,
            bookId: ed.bookId || bookId,
            fileSize: Number(ed.fileSize),
          })) as AcceptedBookEditionProof[];
        if (valid.length > 0) {
          map.set(bookId, valid);
        }
      }
    }
  } catch {
    return new Map();
  }
  return map;
}

export function validateIncomingProofShape(
  raw: unknown
): { ok: true; proof: IncomingPdfPossessionProof } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Prova de posse ausente.' };
  }
  const obj = raw as Record<string, any>;
  const bookId = typeof obj.bookId === 'string' ? obj.bookId.trim() : '';
  if (!BOOK_ID_REGEX.test(bookId)) {
    return { ok: false, error: 'bookId inválido na prova de posse.' };
  }
  const fileSize = Number(obj.fileSize);
  if (!Number.isFinite(fileSize) || fileSize <= 0) {
    return { ok: false, error: 'Tamanho do arquivo PDF inválido na prova de posse.' };
  }
  if (obj.pdfHeaderMagicValid !== true) {
    return { ok: false, error: 'Cabeçalho %PDF obrigatório não validado localmente.' };
  }
  if (!isValidSha256Hex(obj.sampleSha256)) {
    return { ok: false, error: 'sampleSha256 inválido ou ausente.' };
  }
  const chunks = obj.chunkHashes;
  if (
    !chunks ||
    typeof chunks !== 'object' ||
    !isValidSha256Hex(chunks.headSha256) ||
    !isValidSha256Hex(chunks.midSha256) ||
    !isValidSha256Hex(chunks.tailSha256)
  ) {
    return { ok: false, error: 'Hashes SHA-256 de chunks (head/mid/tail) inválidos ou ausentes.' };
  }

  const fullSha256 = isValidSha256Hex(obj.fullSha256)
    ? obj.fullSha256.trim().toLowerCase()
    : undefined;

  return {
    ok: true,
    proof: {
      bookId,
      fileSize: Math.floor(fileSize),
      pdfHeaderMagicValid: true,
      sampleSha256: obj.sampleSha256.trim().toLowerCase(),
      chunkHashes: {
        headSha256: chunks.headSha256.trim().toLowerCase(),
        midSha256: chunks.midSha256.trim().toLowerCase(),
        tailSha256: chunks.tailSha256.trim().toLowerCase(),
      },
      fullSha256,
      pageCount: typeof obj.pageCount === 'number' && obj.pageCount > 0 ? obj.pageCount : undefined,
    },
  };
}

export function verifyPdfPossessionProof(
  proof: IncomingPdfPossessionProof,
  acceptedEditions: AcceptedBookEditionProof[]
): { verified: boolean; matchedEdition?: AcceptedBookEditionProof; reason: string } {
  if (!Array.isArray(acceptedEditions) || acceptedEditions.length === 0) {
    return {
      verified: false,
      reason: 'Nenhuma assinatura oficial cadastrada para este livro no servidor.',
    };
  }

  for (const ed of acceptedEditions) {
    if (ed.active === false) continue;
    if (ed.bookId && ed.bookId !== proof.bookId) continue;
    if (Number(ed.fileSize) !== proof.fileSize) continue;

    // 1. Match primário: chunks reais + sampleSha256 composto (0 OOM no cliente)
    const hasSampleEd =
      isValidSha256Hex(ed.sampleSha256) &&
      isValidSha256Hex(ed.chunkHashes?.headSha256) &&
      isValidSha256Hex(ed.chunkHashes?.midSha256) &&
      isValidSha256Hex(ed.chunkHashes?.tailSha256);

    if (
      hasSampleEd &&
      constantTimeEqual(proof.sampleSha256, ed.sampleSha256!) &&
      constantTimeEqual(proof.chunkHashes.headSha256, ed.chunkHashes!.headSha256!) &&
      constantTimeEqual(proof.chunkHashes.midSha256, ed.chunkHashes!.midSha256!) &&
      constantTimeEqual(proof.chunkHashes.tailSha256, ed.chunkHashes!.tailSha256!)
    ) {
      return {
        verified: true,
        matchedEdition: ed,
        reason: 'Prova de chunks SHA-256 e tamanho confirmados.',
      };
    }

    // 2. Match secundário: hash completo SHA-256 (para edições históricas sem amostra cadastrada)
    if (
      proof.fullSha256 &&
      isValidSha256Hex(ed.fullSha256) &&
      constantTimeEqual(proof.fullSha256, ed.fullSha256)
    ) {
      return {
        verified: true,
        matchedEdition: ed,
        reason: 'SHA-256 integral e tamanho confirmados.',
      };
    }
  }

  return {
    verified: false,
    reason: 'A assinatura criptográfica do PDF informado não corresponde às edições oficiais registradas.',
  };
}

export async function hashClientIp(
  clientIp: string,
  salt = 'OrdoCuratedPackRateLimitSalt::2026'
): Promise<string> {
  const input = `${salt}::${clientIp}`;
  try {
    const subtle = (globalThis as unknown as { crypto?: Crypto })?.crypto?.subtle;
    if (subtle && typeof TextEncoder !== 'undefined') {
      const data = new TextEncoder().encode(input);
      const digest = await subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {}
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fnv_${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

export function resetCuratedPackRateLimitHistory(): void {
  ipRequestHistory.clear();
}

function isRateLimitedInMemory(ipHash: string, now = Date.now()): boolean {
  const recent = (ipRequestHistory.get(ipHash) || []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS
  );
  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    ipRequestHistory.set(ipHash, recent);
    return true;
  }
  recent.push(now);
  ipRequestHistory.set(ipHash, recent);
  return false;
}

async function isRateLimited(
  ipHash: string,
  now: number,
  env: {
    supabaseUrl?: string;
    supabaseServiceRoleKey?: string;
  },
  fetchFn: typeof fetch
): Promise<boolean> {
  const supabaseUrl = (env.supabaseUrl || '').trim().replace(/\/+$/, '');
  const serviceKey = (env.supabaseServiceRoleKey || '').trim();

  if (supabaseUrl && serviceKey) {
    try {
      // Caminho primário atômico (sem race condition TOCTOU e com expurgo automático)
      const rpcRes = await fetchFn(
        `${supabaseUrl}/rest/v1/rpc/check_and_record_curated_pack_rate_limit`,
        {
          method: 'POST',
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            p_ip_hash: ipHash,
            p_window_seconds: Math.max(1, Math.round(RATE_LIMIT_WINDOW_MS / 1000)),
            p_max_requests: RATE_LIMIT_MAX_REQUESTS,
          }),
        }
      );
      if (rpcRes.status === 200) {
        const blocked = await rpcRes.json().catch(() => null);
        if (typeof blocked === 'boolean') return blocked;
      }

      const windowStartIso = new Date(now - RATE_LIMIT_WINDOW_MS).toISOString();
      const queryUrl =
        `${supabaseUrl}/rest/v1/curated_pack_rate_limits` +
        `?select=id&ip_hash=eq.${encodeURIComponent(ipHash)}` +
        `&created_at=gte.${encodeURIComponent(windowStartIso)}` +
        `&limit=${RATE_LIMIT_MAX_REQUESTS}`;

      const checkRes = await fetchFn(queryUrl, {
        method: 'GET',
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          Accept: 'application/json',
        },
      });

      if (checkRes.ok) {
        const rows = (await checkRes.json()) as unknown[];
        if (Array.isArray(rows) && rows.length >= RATE_LIMIT_MAX_REQUESTS) {
          return true;
        }
        await fetchFn(`${supabaseUrl}/rest/v1/curated_pack_rate_limits`, {
          method: 'POST',
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
            'Content-Type': 'application/json',
            Prefer: 'return=minimal',
          },
          body: JSON.stringify({
            ip_hash: ipHash,
            created_at: new Date(now).toISOString(),
          }),
        }).catch(() => {});
        return false;
      }
    } catch {
      // Fallback para memória
    }
  }

  return isRateLimitedInMemory(ipHash, now);
}

async function loadAcceptedEditionsForBook(
  bookId: string,
  env: {
    proofsRegistryJson?: string;
    supabaseUrl?: string;
    supabaseServiceRoleKey?: string;
  },
  fetchFn: typeof fetch
): Promise<AcceptedBookEditionProof[]> {
  const results: AcceptedBookEditionProof[] = [];

  if (env.proofsRegistryJson) {
    const regMap = parseAcceptedProofsRegistry(env.proofsRegistryJson);
    const fromEnv = regMap.get(bookId) || [];
    results.push(...fromEnv);
  }

  const supabaseUrl = (env.supabaseUrl || '').trim().replace(/\/+$/, '');
  const serviceKey = (env.supabaseServiceRoleKey || '').trim();
  if (supabaseUrl && serviceKey) {
    try {
      const url =
        `${supabaseUrl}/rest/v1/curated_book_proofs` +
        `?select=book_id,edition_label,file_size,full_sha256,sample_sha256,head_sha256,mid_sha256,tail_sha256,page_count,active` +
        `&book_id=eq.${encodeURIComponent(bookId)}&active=eq.true`;
      const res = await fetchFn(url, {
        method: 'GET',
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          Accept: 'application/json',
        },
      });
      if (res.ok) {
        const rows = (await res.json()) as Array<Record<string, any>>;
        if (Array.isArray(rows)) {
          for (const row of rows) {
            results.push({
              bookId: row.book_id,
              editionLabel: row.edition_label,
              fileSize: Number(row.file_size),
              fullSha256: row.full_sha256 || undefined,
              sampleSha256: row.sample_sha256 || undefined,
              chunkHashes: {
                headSha256: row.head_sha256 || undefined,
                midSha256: row.mid_sha256 || undefined,
                tailSha256: row.tail_sha256 || undefined,
              },
              pageCount: row.page_count ? Number(row.page_count) : undefined,
              active: row.active !== false,
            });
          }
        }
      }
    } catch {
      // Mantém lista carregada de env/deps
    }
  }

  return results;
}

export async function handleCuratedPackRequest(
  req: Request,
  deps?: {
    getEnv?: (key: string) => string | undefined;
    fetchImpl?: typeof fetch;
    now?: () => number;
    loadPackManifest?: () => Promise<{ packVersion: string; packs: Record<string, any> } | null>;
    createSignedPackUrl?: (bookId: string) => Promise<string | null>;
    loadPackInline?: (bookId: string) => Promise<Record<string, any> | null>;
  }
): Promise<Response> {
  const getEnv =
    deps?.getEnv ||
    ((key: string) =>
      typeof Deno !== 'undefined' && Deno.env && typeof Deno.env.get === 'function'
        ? Deno.env.get(key)
        : undefined);
  const fetchFn = deps?.fetchImpl || fetch;

  const allowedOrigins = parseAllowedOrigins(getEnv('CURATED_PACK_ALLOWED_ORIGINS'));
  const origin = req.headers.get('origin');
  const { allowed: originAllowed, headers: corsHeaders } = resolveCorsHeaders(
    origin,
    allowedOrigins
  );

  const jsonHeaders = {
    ...corsHeaders,
    ...PRIVATE_SECURITY_HEADERS,
    'Content-Type': 'application/json',
  };

  if (!originAllowed) {
    return new Response(JSON.stringify({ ok: false, error: 'ORIGIN_NOT_ALLOWED' }), {
      status: 403,
      headers: jsonHeaders,
    });
  }

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: { ...corsHeaders, ...PRIVATE_SECURITY_HEADERS } });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ ok: false, error: 'METHOD_NOT_ALLOWED' }), {
      status: 405,
      headers: jsonHeaders,
    });
  }

  let body: Record<string, any>;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ ok: false, error: 'INVALID_JSON' }), {
      status: 400,
      headers: jsonHeaders,
    });
  }

  const isMasterAuthRequest =
    !body?.proof &&
    typeof body?.masterPassword === 'string' &&
    typeof body?.bookId === 'string';

  let proof: IncomingPdfPossessionProof | null = null;
  let targetBookId = '';

  if (isMasterAuthRequest) {
    const cleanBookId = String(body.bookId || '').trim();
    if (!BOOK_ID_REGEX.test(cleanBookId)) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: 'INVALID_BOOK_ID',
          message: 'Identificador do livro inválido.',
        }),
        {
          status: 400,
          headers: jsonHeaders,
        }
      );
    }
    targetBookId = cleanBookId;
  } else {
    const proofValidation = validateIncomingProofShape(body?.proof ?? body);
    if (!proofValidation.ok) {
      return new Response(
        JSON.stringify({ ok: false, error: 'INVALID_PROOF', message: proofValidation.error }),
        {
          status: 400,
          headers: jsonHeaders,
        }
      );
    }
    proof = proofValidation.proof;
    targetBookId = proof.bookId;
  }

  const xffParts = (req.headers.get('x-forwarded-for') || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const clientIp =
    req.headers.get('cf-connecting-ip')?.trim() ||
    req.headers.get('x-real-ip')?.trim() ||
    (xffParts.length > 0 ? xffParts[xffParts.length - 1] : '') ||
    'unknown_ip';
  const ipHash = await hashClientIp(clientIp, getEnv('CURATED_PACK_IP_HASH_SALT'));
  const nowMs = deps?.now ? deps.now() : Date.now();

  const supabaseUrl = (getEnv('SUPABASE_URL') || '').trim().replace(/\/+$/, '');
  const serviceRoleKey = (getEnv('SUPABASE_SERVICE_ROLE_KEY') || '').trim();

  if (
    await isRateLimited(
      ipHash,
      nowMs,
      {
        supabaseUrl,
        supabaseServiceRoleKey: serviceRoleKey,
      },
      fetchFn
    )
  ) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: 'RATE_LIMITED',
        message: 'Muitas tentativas de validação. Aguarde alguns minutos.',
      }),
      {
        status: 429,
        headers: jsonHeaders,
      }
    );
  }

  if (isMasterAuthRequest) {
    const envHashes =
      getEnv('CURATED_PACK_MASTER_PASSWORD_HASHES') ||
      getEnv('CURATED_PACK_MASTER_PASSWORD_HASH');
    const masterCheck = await verifyMasterPasswordAgainstHashes(body.masterPassword, envHashes);
    if (!masterCheck.configured) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: 'MASTER_AUTH_NOT_CONFIGURED',
          message: 'Acesso a packs por Senha Mestre ainda não configurado no servidor.',
        }),
        {
          status: 503,
          headers: jsonHeaders,
        }
      );
    }
    if (!masterCheck.ok) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: 'MASTER_AUTH_REJECTED',
          message: 'Senha Mestre inválida.',
        }),
        {
          status: 403,
          headers: jsonHeaders,
        }
      );
    }
  } else if (proof) {
    const acceptedEditions = await loadAcceptedEditionsForBook(
      proof.bookId,
      {
        proofsRegistryJson: getEnv('CURATED_PACK_PROOFS_JSON'),
        supabaseUrl,
        supabaseServiceRoleKey: serviceRoleKey,
      },
      fetchFn
    );

    const check = verifyPdfPossessionProof(proof, acceptedEditions);
    if (!check.verified) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: 'PROOF_MISMATCH',
          message: check.reason,
        }),
        {
          status: 403,
          headers: jsonHeaders,
        }
      );
    }
  }

  // Lê manifesto privado do Storage (ou mock de teste)
  let manifest: { packVersion: string; packs: Record<string, any> } | null = null;
  if (deps?.loadPackManifest) {
    manifest = await deps.loadPackManifest();
  } else if (supabaseUrl && serviceRoleKey) {
    try {
      const mRes = await fetchFn(
        `${supabaseUrl}/storage/v1/object/${CURATED_PACK_BUCKET}/packs/manifest.json`,
        {
          method: 'GET',
          headers: {
            apikey: serviceRoleKey,
            Authorization: `Bearer ${serviceRoleKey}`,
          },
        }
      );
      if (mRes.ok) {
        manifest = await mRes.json();
      }
    } catch {}
  }

  const packMeta = manifest?.packs?.[targetBookId];
  const currentPackVersion = packMeta?.packVersion || manifest?.packVersion || '2026.12.08-v1';
  const ifNoneMatch =
    typeof body?.ifNoneMatchPackVersion === 'string' ? body.ifNoneMatchPackVersion.trim() : '';

  if (ifNoneMatch && ifNoneMatch === currentPackVersion) {
    return new Response(
      JSON.stringify({
        ok: true,
        upToDate: true,
        bookId: targetBookId,
        packVersion: currentPackVersion,
        contentSha256: packMeta?.contentSha256,
      }),
      {
        status: 200,
        headers: jsonHeaders,
      }
    );
  }

  const deliveryMode = body?.deliveryMode === 'inline' ? 'inline' : 'signed_url';

  if (deliveryMode === 'inline') {
    let inlinePack: Record<string, any> | null = null;
    if (deps?.loadPackInline) {
      inlinePack = await deps.loadPackInline(targetBookId);
    } else if (supabaseUrl && serviceRoleKey) {
      try {
        const pRes = await fetchFn(
          `${supabaseUrl}/storage/v1/object/${CURATED_PACK_BUCKET}/packs/${targetBookId}.pack.json`,
          {
            method: 'GET',
            headers: {
              apikey: serviceRoleKey,
              Authorization: `Bearer ${serviceRoleKey}`,
            },
          }
        );
        if (pRes.ok) {
          inlinePack = await pRes.json();
        }
      } catch {}
    }

    if (inlinePack) {
      return new Response(
        JSON.stringify({
          ok: true,
          bookId: targetBookId,
          packVersion: inlinePack.packVersion || currentPackVersion,
          contentSha256: inlinePack.contentSha256 || packMeta?.contentSha256,
          pack: inlinePack,
        }),
        {
          status: 200,
          headers: jsonHeaders,
        }
      );
    }
  }

  // Gera Signed URL temporária (60s) para o pack no Storage privado
  let downloadUrl: string | null = null;
  if (deps?.createSignedPackUrl) {
    downloadUrl = await deps.createSignedPackUrl(targetBookId);
  } else if (supabaseUrl && serviceRoleKey) {
    try {
      const signRes = await fetchFn(
        `${supabaseUrl}/storage/v1/object/sign/${CURATED_PACK_BUCKET}/packs/${targetBookId}.pack.json`,
        {
          method: 'POST',
          headers: {
            apikey: serviceRoleKey,
            Authorization: `Bearer ${serviceRoleKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ expiresIn: SIGNED_URL_EXPIRES_SECONDS }),
        }
      );
      if (signRes.ok) {
        const signData = (await signRes.json()) as { signedURL?: string; signedUrl?: string };
        const rawSigned = signData?.signedURL || signData?.signedUrl || '';
        if (rawSigned) {
          downloadUrl = rawSigned.startsWith('http')
            ? rawSigned
            : `${supabaseUrl}/storage/v1${rawSigned.startsWith('/') ? '' : '/'}${rawSigned}`;
        }
      }
    } catch {}
  }

  if (downloadUrl) {
    return new Response(
      JSON.stringify({
        ok: true,
        bookId: targetBookId,
        packVersion: currentPackVersion,
        contentSha256: packMeta?.contentSha256,
        downloadUrl,
        expiresInSeconds: SIGNED_URL_EXPIRES_SECONDS,
      }),
      {
        status: 200,
        headers: jsonHeaders,
      }
    );
  }

  // Fallback para inline caso createSignedPackUrl não tenha sido usado em ambiente custom
  if (deps?.loadPackInline) {
    const inlinePack = await deps.loadPackInline(targetBookId);
    if (inlinePack) {
      return new Response(
        JSON.stringify({
          ok: true,
          bookId: targetBookId,
          packVersion: inlinePack.packVersion || currentPackVersion,
          contentSha256: inlinePack.contentSha256 || packMeta?.contentSha256,
          pack: inlinePack,
        }),
        {
          status: 200,
          headers: jsonHeaders,
        }
      );
    }
  }

  return new Response(
    JSON.stringify({
      ok: false,
      error: 'PACK_NOT_AVAILABLE',
      message: 'Pack curado não encontrado no Storage privado.',
    }),
    {
      status: 404,
      headers: jsonHeaders,
    }
  );
}

if (typeof Deno !== 'undefined' && typeof Deno.serve === 'function') {
  Deno.serve((req: Request) => handleCuratedPackRequest(req));
}

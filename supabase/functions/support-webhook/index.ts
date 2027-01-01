/**
 * Supabase Edge Function: support-webhook
 *
 * Proxy seguro para recebimento de chamados do Ordo Companion e encaminhamento
 * ao Discord Webhook oficial sem nunca expor a URL do Webhook no cliente/APK.
 *
 * Como implantar no seu projeto Supabase:
 *   1. Defina os segredos dos Webhooks no Supabase (NUNCA vão para o código/APK):
 *      npx supabase secrets set DISCORD_SUPPORT_WEBHOOK_URL="https://discord.com/api/webhooks/SEU_ID_GERAL/SEU_TOKEN"
 *      npx supabase secrets set DISCORD_BUGS_WEBHOOK_URL="https://discord.com/api/webhooks/SEU_ID_ERROS/SEU_TOKEN"
 *      npx supabase secrets set DISCORD_SUGGESTIONS_WEBHOOK_URL="https://discord.com/api/webhooks/SEU_ID_MELHORIAS/SEU_TOKEN"
 *   2. Faça o deploy da função:
 *      npx supabase functions deploy support-webhook --no-verify-jwt
 */

declare const Deno: {
  env: {
    get(key: string): string | undefined;
  };
  serve(handler: (req: Request) => Response | Promise<Response>): void;
};

export type SupportRoutedChannel = 'errors' | 'improvements' | 'default';

const SIGNATURE_SECRET = 'OrdoRealitas::Verissimo::Membrana::2026';
export const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutos
export const RATE_LIMIT_MAX_REQUESTS = 5; // Máximo de 5 chamados a cada 10 minutos por IP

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
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-ordo-signature, x-ordo-timestamp',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  Vary: 'Origin',
};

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

export async function hashClientIp(
  clientIp: string,
  salt = 'OrdoSupportRateLimitSalt::2026'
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

export function computeExpectedSignature(protocol: string, timestampIso: string, title: string): string {
  const payload = `${protocol}|${timestampIso}|${(title || '').trim()}|${SIGNATURE_SECRET}`;
  let h1 = 0xdeadbeef ^ payload.length;
  let h2 = 0x41c6ce57 ^ payload.length;

  for (let i = 0; i < payload.length; i++) {
    const ch = payload.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }

  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);

  const part1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const part2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `ordo_sig_v1_${part1}${part2}`;
}

export function sanitizeText(input: unknown, maxLen = 1500): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/@(everyone|here)/gi, '＠$1')
    .replace(/<(@[!&]?|#)\d+>/g, '[menção removida]')
    .replace(/https?:\/\/(?:www\.)?(?:discord\.gg|discord(?:app)?\.com\/invite)\/[A-Za-z0-9_-]+/gi, '[convite-bloqueado]')
    .replace(/https?:\/\/(?:ptb\.|canary\.)?discord(?:app)?\.com\/api\/webhooks\/[^\s)]+/gi, '[webhook-oculto]')
    .trim()
    .slice(0, maxLen);
}

export function resetIpRateLimitHistory(): void {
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
        `${supabaseUrl}/rest/v1/rpc/check_and_record_support_rate_limit`,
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
        `${supabaseUrl}/rest/v1/support_rate_limits` +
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
        await fetchFn(`${supabaseUrl}/rest/v1/support_rate_limits`, {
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
      // Falha transitória no Postgres: aplica fallback em memória abaixo
    }
  }

  return isRateLimitedInMemory(ipHash, now);
}

export function resolveSupportWebhookTarget(
  category: unknown,
  env: {
    bugsWebhookUrl?: string;
    suggestionsWebhookUrl?: string;
    defaultWebhookUrl?: string;
  }
): { url: string; routedChannel: SupportRoutedChannel } {
  const isErrorCategory = category === 'bug' || category === 'rule_error';
  const isSuggestionCategory = category === 'suggestion';
  const bugsWebhookUrl = (env.bugsWebhookUrl || '').trim();
  const suggestionsWebhookUrl = (env.suggestionsWebhookUrl || '').trim();
  const defaultWebhookUrl = (env.defaultWebhookUrl || '').trim();

  if (isErrorCategory && bugsWebhookUrl) {
    return { url: bugsWebhookUrl, routedChannel: 'errors' };
  }
  if (isSuggestionCategory && suggestionsWebhookUrl) {
    return { url: suggestionsWebhookUrl, routedChannel: 'improvements' };
  }
  return { url: defaultWebhookUrl, routedChannel: 'default' };
}

export function buildDiscordSupportPayload(
  body: Record<string, any>,
  protocol: string,
  nowIso = new Date().toISOString()
): Record<string, any> {
  const isErrorCategory = body?.category === 'bug' || body?.category === 'rule_error';
  const isSuggestionCategory = body?.category === 'suggestion';
  const title = sanitizeText(body?.title, 200) || 'Relato via Ordo Companion';
  const description = sanitizeText(body?.description, 3500) || 'Sem descrição adicional.';

  const categoryMap: Record<string, { label: string; emoji: string; color: number }> = {
    bug: { label: 'Bug / Erro Técnico', emoji: '🐛', color: 0xef4444 },
    rule_error: { label: 'Erro de Regra / Compêndio', emoji: '📖', color: 0xf59e0b },
    suggestion: { label: 'Sugestão / Ideia', emoji: '💡', color: 0x3b82f6 },
    contact: { label: 'Dúvida / Falar com o Suporte', emoji: '💬', color: 0x10b981 },
  };

  const catInfo = categoryMap[String(body?.category || '')] || categoryMap.bug;
  const triageQueueLabel = isErrorCategory
    ? '🐛 ERROS'
    : isSuggestionCategory
    ? '💡 MELHORIAS'
    : '💬 DÚVIDA / CONTATO';

  const fields: Array<{ name: string; value: string; inline?: boolean }> = [
    { name: '🔖 Protocolo', value: `\`#${protocol}\``, inline: true },
    { name: '📂 Categoria', value: `${catInfo.emoji} ${catInfo.label}`, inline: true },
    { name: '🗂️ Fila de Triagem', value: triageQueueLabel, inline: true },
  ];

  const severityText = sanitizeText(body?.severity, 60);
  if (severityText && isErrorCategory) {
    fields.push({
      name: '⚠️ Severidade',
      value: severityText,
      inline: true,
    });
  }

  const senderText = sanitizeText(body?.senderName, 120);
  if (senderText) {
    fields.push({
      name: '👤 Jogador / Agente',
      value: senderText,
      inline: true,
    });
  }

  const contactText = sanitizeText(body?.contactReturn, 150);
  if (contactText) {
    fields.push({
      name: '📬 Contato para Retorno',
      value: contactText,
      inline: true,
    });
  }

  const stepsText = sanitizeText(body?.stepsToReproduce, 1000);
  if (stepsText) {
    fields.push({
      name: '🔄 Passos para Reproduzir',
      value: stepsText,
      inline: false,
    });
  }

  if (body?.includeDiagnostics && body?.diagnostics && typeof body.diagnostics === 'object') {
    const d = body.diagnostics;
    const appVersion = sanitizeText(d.appVersion, 20) || '1.0.0';
    const platform = (sanitizeText(d.platform, 20) || 'UNKNOWN').toUpperCase();
    const themeId = sanitizeText(d.themeId, 30) || 'ordem_padrao';
    fields.push({
      name: '🛠️ Diagnóstico Técnico',
      value: `**Versão:** v${appVersion} | **OS:** ${platform} | **Tema:** ${themeId}`,
      inline: false,
    });
  }

  return {
    username: 'Ordo Companion • Central de Suporte',
    allowed_mentions: { parse: [] }, // Bloqueia 100% menções @everyone, @here, cargos e usuários
    embeds: [
      {
        title: `${catInfo.emoji} [${protocol}] ${title}`,
        description,
        color: catInfo.color,
        fields,
        timestamp: nowIso,
        footer: {
          text: 'Ordo Companion • Verificado via Proxy Seguro',
        },
      },
    ],
  };
}

export async function handleSupportWebhookRequest(
  req: Request,
  deps?: {
    getEnv?: (key: string) => string | undefined;
    fetchImpl?: typeof fetch;
    now?: () => number;
  }
): Promise<Response> {
  const getEnv =
    deps?.getEnv ||
    ((key: string) =>
      typeof Deno !== 'undefined' && Deno.env && typeof Deno.env.get === 'function'
        ? Deno.env.get(key)
        : undefined);
  const fetchFn = deps?.fetchImpl || fetch;

  const allowedOrigins = parseAllowedOrigins(getEnv('SUPPORT_ALLOWED_ORIGINS'));
  const origin = req.headers.get('origin');
  const { allowed: originAllowed, headers: corsHeaders } = resolveCorsHeaders(
    origin,
    allowedOrigins
  );

  if (!originAllowed) {
    return new Response(JSON.stringify({ error: 'Origem não autorizada.' }), {
      status: 403,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Método não permitido' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    let body: Record<string, any>;
    try {
      body = await req.json();
    } catch {
      return new Response(JSON.stringify({ error: 'JSON inválido no corpo da requisição.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const protocol = sanitizeText(body?.protocol, 20);
    const title = sanitizeText(body?.title, 200);
    const description = sanitizeText(body?.description, 3500);
    const createdAt = sanitizeText(body?.createdAt, 40);

    if (!protocol || !/^ORD-[A-Z0-9]{4,12}$/.test(protocol) || (!title && !description)) {
      return new Response(JSON.stringify({ error: 'Payload de chamado inválido.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Valida assinatura do aplicativo antes de contabilizar rate limit por IP
    const signatureHeader = req.headers.get('x-ordo-signature') || '';
    const expectedSig = computeExpectedSignature(
      protocol,
      createdAt,
      typeof body?.title === 'string' ? body.title : ''
    );
    if (!signatureHeader || signatureHeader !== expectedSig) {
      return new Response(JSON.stringify({ error: 'Assinatura de cliente inválida.' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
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
    const ipHash = await hashClientIp(clientIp, getEnv('SUPPORT_IP_HASH_SALT'));
    const nowMs = deps?.now ? deps.now() : Date.now();

    if (
      await isRateLimited(
        ipHash,
        nowMs,
        {
          supabaseUrl: getEnv('SUPABASE_URL'),
          supabaseServiceRoleKey: getEnv('SUPABASE_SERVICE_ROLE_KEY'),
        },
        fetchFn
      )
    ) {
      return new Response(
        JSON.stringify({
          error: 'Limite de envios atingido. Aguarde alguns minutos antes de abrir um novo chamado.',
        }),
        {
          status: 429,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const { url: discordWebhookUrl, routedChannel } = resolveSupportWebhookTarget(body?.category, {
      bugsWebhookUrl: getEnv('DISCORD_BUGS_WEBHOOK_URL'),
      suggestionsWebhookUrl: getEnv('DISCORD_SUGGESTIONS_WEBHOOK_URL'),
      defaultWebhookUrl: getEnv('DISCORD_SUPPORT_WEBHOOK_URL'),
    });

    if (!discordWebhookUrl) {
      return new Response(
        JSON.stringify({ error: 'Webhook não configurado nos Secrets do servidor.' }),
        {
          status: 503,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const discordPayload = buildDiscordSupportPayload(body, protocol);

    const discordRes = await fetchFn(discordWebhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(discordPayload),
    });

    if (!discordRes.ok && discordRes.status !== 204) {
      return new Response(
        JSON.stringify({
          error: 'Falha ao encaminhar para o Discord.',
          discordStatus: discordRes.status,
        }),
        {
          status: 502,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    return new Response(JSON.stringify({ ok: true, protocol, routedChannel }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'Erro interno ao processar chamado.' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
}

if (typeof Deno !== 'undefined' && typeof Deno.serve === 'function') {
  Deno.serve((req: Request) => handleSupportWebhookRequest(req));
}

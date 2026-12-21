#!/usr/bin/env node

/**
 * Script de Build & Validação do Bundle Web / Desktop PWA (`npm run build:pc` / `build:web`).
 *
 * Responsabilidades:
 * 1. Executa `npx expo export -p web` gerando a saída estática (padrão: `dist/`).
 * 2. Remove `dist/pdfs/` automaticamente (evita subir ~764 MB de PDFs locais protegidos para
 *    Vercel/Netlify/GitHub Pages/Cloudflare e respeita os Termos de Serviço).
 * 3. Valida a presença dos artefatos obrigatórios de PWA e callback OAuth estático em `dist/`.
 * 4. Alerta quando variáveis `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPPORT_PROXY_URL`
 *    não estiverem presentes no ambiente local ou `.env`.
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const rootDir = path.resolve(__dirname, '..');

/**
 * Allowlist estrita de variáveis públicas `EXPO_PUBLIC_*` seguras para o bundle Web/PC.
 * Qualquer outra variável (como chaves de IA, senha mestre, webhook do Discord ou pasta
 * do Drive no `.env` local) é removida antes do export estático.
 */
const SAFE_PUBLIC_WEB_ENV_KEYS = new Set([
  'EXPO_PUBLIC_GOOGLE_CLIENT_ID',
  'EXPO_PUBLIC_GOOGLE_CLIENT_ID_WEB',
  'EXPO_PUBLIC_GOOGLE_CLIENT_ID_ANDROID',
  'EXPO_PUBLIC_SUPABASE_URL',
  'EXPO_PUBLIC_SUPABASE_ANON_KEY',
  'EXPO_PUBLIC_SUPPORT_PROXY_URL',
  'EXPO_PUBLIC_CURATED_PACK_URL',
  'EXPO_PUBLIC_GOOGLE_OAUTH_BROKER_URL',
  'EXPO_PUBLIC_SUPPORT_DISCORD_INVITE',
  'EXPO_PUBLIC_SUPPORT_EMAIL',
  'EXPO_PUBLIC_SUPPORT_DISCORD_HANDLE',
]);

const FORBIDDEN_DIST_PATTERNS = [
  { label: 'ID de pasta privada do Google Drive', regex: /1OL9QXvphFLto/ },
  {
    label: 'URL de Webhook do Discord',
    regex: /https?:\/\/(?:ptb\.|canary\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[A-Za-z0-9_-]{10,}/i,
  },
  { label: 'Chave de API do Google Gemini', regex: /AIzaSy[A-Za-z0-9_-]{20,}/ },
  { label: 'Chave de API do Groq', regex: /gsk_[A-Za-z0-9]{20,}/ },
  { label: 'Payload ofuscado (obf:v1:...)', regex: /obf:v1:[A-Za-z0-9+/=]{16,}/ },
];

/**
 * Varre os bundles JS em `dist/_expo/static/js/web/` e `dist/index.html` para garantir
 * que nenhum segredo, chave de IA, webhook ou link restrito vazou para o build público.
 */
function scanWebDistForLeakedSecrets(distDir) {
  const findings = [];
  const targets = [];

  const indexPath = path.join(distDir, 'index.html');
  if (fs.existsSync(indexPath)) {
    targets.push(indexPath);
  }

  const webJsDir = path.join(distDir, '_expo', 'static', 'js', 'web');
  if (fs.existsSync(webJsDir)) {
    const stack = [webJsDir];
    while (stack.length > 0) {
      const current = stack.pop();
      const entries = fs.readdirSync(current, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(current, entry.name);
        if (entry.isDirectory()) {
          stack.push(fullPath);
        } else if (entry.isFile() && entry.name.endsWith('.js')) {
          targets.push(fullPath);
        }
      }
    }
  }

  for (const filePath of targets) {
    const content = fs.readFileSync(filePath, 'utf8');
    const relPath = path.relative(distDir, filePath).replace(/\\/g, '/');
    for (const pattern of FORBIDDEN_DIST_PATTERNS) {
      if (pattern.regex.test(content)) {
        findings.push({ file: relPath, reason: pattern.label });
      }
    }
  }

  return {
    ok: findings.length === 0,
    scannedFiles: targets.length,
    findings,
  };
}

/**
 * Remove `dist/pdfs/` do bundle de publicação, salvo quando `includeLocalPdfs: true`.
 */
function sanitizeDistForHosting(distDir, options = {}) {
  const pdfsDir = path.join(distDir, 'pdfs');
  if (options.includeLocalPdfs) {
    return { removedPdfsDir: false, pdfsDir };
  }

  if (fs.existsSync(pdfsDir)) {
    fs.rmSync(pdfsDir, { recursive: true, force: true });
    return { removedPdfsDir: true, pdfsDir };
  }

  return { removedPdfsDir: false, pdfsDir };
}

/**
 * Verifica se o diretório `dist/` contém todos os artefatos obrigatórios do Web App,
 * Desktop PWA offline e callback Google OAuth estático.
 */
function verifyWebDistArtifacts(distDir) {
  const requiredFiles = [
    'index.html',
    'manifest.json',
    'sw.js',
    'favicon.png',
    'icon-512.png',
    'icon.png',
    'og-image.png',
    'oauthredirect.html',
    path.join('oauthredirect', 'index.html'),
  ];

  const missing = [];
  const invalid = [];

  for (const relPath of requiredFiles) {
    const fullPath = path.join(distDir, relPath);
    if (!fs.existsSync(fullPath)) {
      missing.push(relPath.replace(/\\/g, '/'));
    }
  }

  const indexPath = path.join(distDir, 'index.html');
  if (fs.existsSync(indexPath)) {
    const html = fs.readFileSync(indexPath, 'utf8');
    if (!html.includes('/manifest.json')) {
      invalid.push('index.html não referencia /manifest.json');
    }
    if (!html.includes('beforeinstallprompt')) {
      invalid.push('index.html não contém listener beforeinstallprompt');
    }
    if (!html.includes('/sw.js')) {
      invalid.push('index.html não registra /sw.js');
    }
  }

  return {
    ok: missing.length === 0 && invalid.length === 0,
    missing,
    invalid,
  };
}

/**
 * Resolve o diretório de saída a partir dos argumentos CLI (`--output-dir`).
 */
function resolveOutputDir(args) {
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--output-dir' && args[i + 1]) {
      return path.resolve(rootDir, args[i + 1]);
    }
    if (arg.startsWith('--output-dir=')) {
      return path.resolve(rootDir, arg.slice('--output-dir='.length));
    }
  }
  return path.join(rootDir, 'dist');
}

/**
 * Lê variáveis definidas no arquivo `.env` local (se existir) para checagem informativa.
 */
function readEnvKeysFromDotEnv(envPath) {
  const keys = new Set();
  if (!fs.existsSync(envPath)) return keys;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx > 0) {
      const k = trimmed.slice(0, eqIdx).trim();
      const v = trimmed.slice(eqIdx + 1).trim();
      if (v) keys.add(k);
    }
  }
  return keys;
}

/**
 * Constrói o ambiente isolado para export Web/PC de produção:
 * - Remove qualquer variável `EXPO_PUBLIC_*` fora da allowlist `SAFE_PUBLIC_WEB_ENV_KEYS`.
 * - Ativa `EXPO_NO_DOTENV=1` para impedir o Expo CLI de recarregar segredos do `.env` local.
 * - Preenche apenas variáveis públicas seguras ausentes a partir de `eas.json` (`build.production.env`).
 */
function buildExportEnv() {
  const mergedEnv = { ...process.env };
  for (const key of Object.keys(mergedEnv)) {
    if (key.startsWith('EXPO_PUBLIC_') && !SAFE_PUBLIC_WEB_ENV_KEYS.has(key)) {
      delete mergedEnv[key];
    }
  }
  mergedEnv.EXPO_NO_DOTENV = '1';

  const easPath = path.join(rootDir, 'eas.json');
  if (fs.existsSync(easPath)) {
    try {
      const easJson = JSON.parse(fs.readFileSync(easPath, 'utf8'));
      const prodEnv = easJson?.build?.production?.env || {};
      for (const [key, value] of Object.entries(prodEnv)) {
        if (
          SAFE_PUBLIC_WEB_ENV_KEYS.has(key) &&
          typeof value === 'string' &&
          value.trim() &&
          !mergedEnv[key]
        ) {
          mergedEnv[key] = value;
        }
      }
    } catch {}
  }

  const requiredPublicVars = [
    'EXPO_PUBLIC_SUPABASE_URL',
    'EXPO_PUBLIC_SUPPORT_PROXY_URL',
  ];

  const missing = requiredPublicVars.filter((key) => !mergedEnv[key]);

  if (missing.length > 0) {
    console.warn(
      `\n⚠️ [Web/PC Build] Variável(is) pública(s) ausente(s) no ambiente/eas.json: ${missing.join(', ')}.\n` +
        '   Configure-as no provedor de hospedagem caso faça deploy em nuvem.'
    );
  }

  return mergedEnv;
}

function runCli() {
  const rawArgs = process.argv.slice(2);
  const includeLocalPdfs = rawArgs.includes('--include-local-pdfs');
  const shouldDeploy = rawArgs.includes('--deploy');
  if (shouldDeploy && includeLocalPdfs) {
    console.error(
      '❌ [Web/PC Build] Não é permitido combinar `--deploy` com `--include-local-pdfs` (os PDFs locais protegidos não devem ser publicados em produção).'
    );
    process.exit(1);
  }
  const exportArgs = rawArgs.filter((a) => a !== '--include-local-pdfs' && a !== '--deploy');
  const distDir = resolveOutputDir(exportArgs);

  const exportEnv = buildExportEnv();

  console.log('\n⏳ [Web/PC Build] Exportando bundle estático Expo Web...');
  let exportRes;
  try {
    const expoCliPath = require.resolve('expo/bin/cli');
    exportRes = spawnSync(
      process.execPath,
      [expoCliPath, 'export', '-p', 'web', ...exportArgs],
      {
        cwd: rootDir,
        env: exportEnv,
        stdio: 'inherit',
      }
    );
  } catch {
    exportRes = spawnSync('npx', ['expo', 'export', '-p', 'web', ...exportArgs], {
      cwd: rootDir,
      env: exportEnv,
      stdio: 'inherit',
      shell: process.platform === 'win32',
    });
  }

  if (exportRes.status !== 0) {
    console.error('❌ [Web/PC Build] Falha ao executar `npx expo export -p web`.');
    process.exit(exportRes.status || 1);
  }

  const sanitizeResult = sanitizeDistForHosting(distDir, { includeLocalPdfs });
  if (sanitizeResult.removedPdfsDir) {
    console.log(
      '✔ [Web/PC Build] Pasta dist/pdfs/ removida do bundle de publicação (PDFs locais protegidos não são hospedados).'
    );
  }

  const verification = verifyWebDistArtifacts(distDir);
  if (!verification.ok) {
    if (verification.missing.length > 0) {
      console.error(`❌ [Web/PC Build] Artefatos obrigatórios ausentes em dist/: ${verification.missing.join(', ')}`);
    }
    if (verification.invalid.length > 0) {
      console.error(`❌ [Web/PC Build] Falhas de integridade em dist/: ${verification.invalid.join('; ')}`);
    }
    process.exit(1);
  }

  console.log('✔ [Web/PC Build] Todos os artefatos PWA Desktop e /oauthredirect validados com sucesso!');

  const secretScan = scanWebDistForLeakedSecrets(distDir);
  if (!secretScan.ok) {
    const details = secretScan.findings.map((f) => `${f.file}: ${f.reason}`).join('; ');
    console.error(`❌ [Web/PC Build] Vazamento potencial detectado em dist/: ${details}`);
    process.exit(1);
  }
  console.log(
    `✔ [Web/PC Build] Varredura de segredos aprovada (${secretScan.scannedFiles} arquivo(s) verificado(s), 0 vazamentos).`
  );

  if (shouldDeploy) {
    console.log('\n⏳ [EAS Hosting] Publicando bundle Web em produção (https://ordo-companion.expo.app/)...');
    const deployRes = spawnSync('npx', ['eas', 'deploy', '--prod', '--non-interactive'], {
      cwd: rootDir,
      stdio: 'inherit',
      shell: process.platform === 'win32',
    });
    if (deployRes.status !== 0) {
      console.error('❌ [EAS Hosting] Falha ao publicar no EAS Hosting (`npx eas deploy --prod`).');
      process.exit(deployRes.status || 1);
    }
    console.log('✔ [EAS Hosting] Versão Web publicada com sucesso em https://ordo-companion.expo.app/!');
  }
}

if (require.main === module) {
  runCli();
}

module.exports = {
  SAFE_PUBLIC_WEB_ENV_KEYS,
  buildExportEnv,
  sanitizeDistForHosting,
  scanWebDistForLeakedSecrets,
  verifyWebDistArtifacts,
};

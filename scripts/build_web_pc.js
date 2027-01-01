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
  { label: 'Chave secreta do Supabase', regex: /sb_secret_[A-Za-z0-9_-]{10,}/ },
  { label: 'Token service_role do Supabase', regex: /service_role["']?\s*[:=]\s*["']eyJ[A-Za-z0-9._-]{20,}/i },
  { label: 'Client Secret Google OAuth', regex: /GOCSPX-[A-Za-z0-9_-]{10,}/ },
  { label: 'Chave de API do OpenRouter', regex: /sk-or-v1-[A-Za-z0-9]{20,}/ },
  { label: 'Token pessoal do GitHub', regex: /ghp_[A-Za-z0-9]{20,}/ },
  { label: 'Token fine-grained do GitHub', regex: /github_pat_[A-Za-z0-9_]{20,}/ },
  { label: 'Payload ofuscado (obf:v1:...)', regex: /obf:v1:[A-Za-z0-9+/=]{16,}/ },
];

/**
 * Varre os bundles JS, HTML, Service Worker, manifest e sourcemaps em `dist/` para garantir
 * que nenhum segredo, chave de IA, webhook ou link restrito vazou para o build público.
 */
function scanWebDistForLeakedSecrets(distDir) {
  const findings = [];
  const targets = [];

  for (const rootFile of ['index.html', 'sw.js', 'manifest.json', 'oauthredirect.html']) {
    const filePath = path.join(distDir, rootFile);
    if (fs.existsSync(filePath)) {
      targets.push(filePath);
    }
  }

  // Inclui callbacks OAuth estáticos adicionais (ex.: oauthredirect/index.html)
  const oauthDir = path.join(distDir, 'oauthredirect');
  if (fs.existsSync(oauthDir)) {
    const oauthIndex = path.join(oauthDir, 'index.html');
    if (fs.existsSync(oauthIndex)) {
      targets.push(oauthIndex);
    }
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
        } else if (entry.isFile() && (entry.name.endsWith('.js') || entry.name.endsWith('.map'))) {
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
 * Copia os arquivos ESM locais do PDF.js (`pdf.min.mjs`, `pdf.worker.min.mjs`) para `dist/pdfjs/`
 * para leitura offline de PDFs no Web/PC sem depender de CDN.
 */
function copyLocalPdfJsAssets(distDir) {
  const pdfJsBuildDir = path.join(rootDir, 'node_modules', 'pdfjs-dist', 'build');
  const destDir = path.join(distDir, 'pdfjs');
  const copied = [];
  for (const fileName of ['pdf.min.mjs', 'pdf.worker.min.mjs']) {
    const src = path.join(pdfJsBuildDir, fileName);
    if (fs.existsSync(src)) {
      fs.mkdirSync(destDir, { recursive: true });
      fs.copyFileSync(src, path.join(destDir, fileName));
      copied.push(fileName);
    }
  }
  return copied;
}

/**
 * Injeta a versão atual (`version.json` + timestamp curto) no `CACHE_NAME` do `dist/sw.js`
 * para garantir invalidação automática de cache em novas publicações Web/PWA.
 */
function stampServiceWorkerCacheVersion(distDir) {
  const swPath = path.join(distDir, 'sw.js');
  if (!fs.existsSync(swPath)) return null;
  let versionTag = 'dev';
  try {
    const versionJsonPath = path.join(rootDir, 'version.json');
    if (fs.existsSync(versionJsonPath)) {
      const parsed = JSON.parse(fs.readFileSync(versionJsonPath, 'utf8'));
      if (parsed && parsed.version) {
        versionTag = String(parsed.version).replace(/[^A-Za-z0-9._-]/g, '');
      }
    }
  } catch {}
  const stamp = `${versionTag}-${Date.now().toString(36)}`;
  const raw = fs.readFileSync(swPath, 'utf8');
  const next = raw.replace(
    /const\s+CACHE_NAME\s*=\s*['"][^'"]+['"]\s*;/,
    `const CACHE_NAME = 'ordo-companion-pwa-${stamp}';`
  );
  if (next !== raw) {
    fs.writeFileSync(swPath, next, 'utf8');
    return stamp;
  }
  return null;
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

  const copiedPdfJs = copyLocalPdfJsAssets(distDir);
  if (copiedPdfJs.length > 0) {
    console.log(`✔ [Web/PC Build] Assets PDF.js locais copiados para dist/pdfjs/: ${copiedPdfJs.join(', ')}`);
  }

  const swStamp = stampServiceWorkerCacheVersion(distDir);
  if (swStamp) {
    console.log(`✔ [Web/PC Build] Cache do Service Worker carimbado: ordo-companion-pwa-${swStamp}`);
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
      env: exportEnv,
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
  copyLocalPdfJsAssets,
  sanitizeDistForHosting,
  scanWebDistForLeakedSecrets,
  stampServiceWorkerCacheVersion,
  verifyWebDistArtifacts,
};

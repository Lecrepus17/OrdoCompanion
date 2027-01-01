#!/usr/bin/env node

/**
 * Script de Automação de Build (EAS Cloud + Fallback Local Assinado) e Upload para o GitHub Release.
 *
 * Modos de execução:
 *   npm run build:apk                   -> Dispara EAS Cloud build, baixa o APK, sobe na Release e limpa o APK local.
 *   npm run build:apk -- <buildId>      -> Monitora uma build EAS existente, baixa, sobe na Release e limpa o APK local.
 *   npm run build:apk:local             -> Compila `assembleRelease` localmente com assinatura de produção via credencial.json,
 *                                          valida o certificado (bloqueia CN=Android Debug), sobe na Release e remove TODO o lixo temporário.
 *   npm run build:apk:clean             -> Remove credencial.json, credentials.json, keystores temporárias e OrdoCompanion.apk.
 *
 * Flags opcionais:
 *   --local                 Usa build local assinado (fallback quando a cota mensal do EAS acabar).
 *   --credentials <path>    Caminho explícito do JSON de credenciais.
 *   --prebuild              Executa `npx expo prebuild --platform android` (sem --clean) antes do Gradle local.
 *   --skip-upload           Não faz upload para o GitHub Releases (apenas compila e valida).
 *   --keep-apk              Mantém OrdoCompanion.apk na raiz após o upload/limpeza.
 *   --cleanup-only          Apenas remove arquivos temporários de credenciais/keystore/APK.
 */

const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');
const { spawnSync } = require('child_process');

const rootDir = path.resolve(__dirname, '..');

const EXIT_CODE_EAS_QUOTA = 2;
const EXIT_CODE_MISSING_CREDENTIALS = 2;

const EAS_QUOTA_ERROR_PATTERNS = [
  /quota/i,
  /maximum number of.*builds/i,
  /free plan/i,
  /monthly.*build.*limit/i,
  /usage limit/i,
  /build limit/i,
  /upgrade your plan/i,
  /billing.*limit/i,
];

const PRIVATE_ENV_KEY_BLOCKLIST = new Set([
  'EXPO_PUBLIC_DEFAULT_GEMINI_API_KEY',
  'EXPO_PUBLIC_DEFAULT_GROQ_API_KEY',
  'EXPO_PUBLIC_GDRIVE_BOOKS_FOLDER_URL',
  'DISCORD_BOT_TOKEN',
  'DISCORD_BUGS_WEBHOOK_URL',
  'DISCORD_SUGGESTIONS_WEBHOOK_URL',
  'DISCORD_GENERAL_SUPPORT_WEBHOOK_URL',
  'SUPABASE_SERVICE_ROLE_KEY',
  'CURATED_PACK_MASTER_PASSWORD_HASHES',
  'CURATED_PACK_MASTER_PASSWORD_HASH',
]);

function readVersionTag(baseDir) {
  const versionJsonPath = path.join(baseDir, 'version.json');
  const versionData = JSON.parse(fs.readFileSync(versionJsonPath, 'utf8'));
  return {
    version: versionData.version,
    versionTag: `v${versionData.version}`,
  };
}

function isEasQuotaError(outputText) {
  if (!outputText || typeof outputText !== 'string') return false;
  return EAS_QUOTA_ERROR_PATTERNS.some((pattern) => pattern.test(outputText));
}

function isPathInsideDir(targetPath, baseDir) {
  const rel = path.relative(path.resolve(baseDir), path.resolve(targetPath));
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
}

function isDebugKeystorePath(filePath) {
  const normalized = path.resolve(filePath).replace(/\\/g, '/').toLowerCase();
  return normalized.endsWith('/android/app/debug.keystore') || path.basename(normalized) === 'debug.keystore';
}

function findCredentialsFile(baseDir, explicitPath) {
  const resolvedBase = path.resolve(baseDir);
  if (explicitPath) {
    const candidate = path.isAbsolute(explicitPath)
      ? explicitPath
      : path.resolve(resolvedBase, explicitPath);
    return fs.existsSync(candidate) ? candidate : null;
  }

  for (const name of ['credencial.json', 'credentials.json']) {
    const candidate = path.join(resolvedBase, name);
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function detectSingleTemporaryKeystore(baseDir) {
  const candidates = [];
  const resolvedBase = path.resolve(baseDir);

  if (fs.existsSync(resolvedBase)) {
    for (const entry of fs.readdirSync(resolvedBase, { withFileTypes: true })) {
      if (entry.isFile() && /\.(jks|keystore)$/i.test(entry.name) && entry.name.toLowerCase() !== 'debug.keystore') {
        candidates.push(path.join(resolvedBase, entry.name));
      }
    }
  }

  const keystoresDir = path.join(resolvedBase, 'android', 'keystores');
  if (fs.existsSync(keystoresDir) && fs.statSync(keystoresDir).isDirectory()) {
    for (const entry of fs.readdirSync(keystoresDir, { withFileTypes: true })) {
      if (entry.isFile() && /\.(jks|keystore)$/i.test(entry.name) && entry.name.toLowerCase() !== 'debug.keystore') {
        candidates.push(path.join(keystoresDir, entry.name));
      }
    }
  }

  return candidates.length === 1 ? candidates[0] : null;
}

function parseAndroidCredentials(rawJson, baseDir) {
  let obj = rawJson;
  if (typeof rawJson === 'string') {
    obj = JSON.parse(rawJson);
  }
  if (!obj || typeof obj !== 'object') {
    throw new Error('Conteúdo de credenciais inválido (esperado um objeto JSON).');
  }

  // Aceita: (1) EAS oficial { android: { keystore: {...} } }, (2) { keystore: {...} }, (3) plano
  const source =
    obj.android && obj.android.keystore && typeof obj.android.keystore === 'object'
      ? obj.android.keystore
      : obj.keystore && typeof obj.keystore === 'object'
        ? obj.keystore
        : obj;

  const rawKeystorePath = source.keystorePath || source.storeFile || source.path || null;
  const keystorePassword = source.keystorePassword || source.storePassword || null;
  const keyAlias = source.keyAlias || source.alias || null;
  const keyPassword = source.keyPassword || null;

  const missing = [];
  if (!keystorePassword) missing.push('keystorePassword (ou storePassword)');
  if (!keyAlias) missing.push('keyAlias (ou alias)');
  if (!keyPassword) missing.push('keyPassword');

  let resolvedKeystorePath = null;
  if (rawKeystorePath && typeof rawKeystorePath === 'string' && rawKeystorePath.trim().length > 0) {
    resolvedKeystorePath = path.isAbsolute(rawKeystorePath)
      ? rawKeystorePath
      : path.resolve(baseDir, rawKeystorePath);
  } else {
    resolvedKeystorePath = detectSingleTemporaryKeystore(baseDir);
    if (!resolvedKeystorePath) {
      missing.push('keystorePath (ou storeFile / path)');
    }
  }

  if (missing.length > 0) {
    throw new Error(`Campos obrigatórios ausentes no arquivo de credenciais: ${missing.join(', ')}`);
  }

  if (isDebugKeystorePath(resolvedKeystorePath)) {
    throw new Error('Recusado: debug.keystore não pode ser usado para assinar uma release de produção.');
  }

  if (!fs.existsSync(resolvedKeystorePath)) {
    throw new Error(`Arquivo de keystore não encontrado: ${resolvedKeystorePath}`);
  }

  return {
    keystorePath: resolvedKeystorePath,
    keystorePassword: String(keystorePassword),
    keyAlias: String(keyAlias),
    keyPassword: String(keyPassword),
  };
}

function detectJavaHome(baseEnv = process.env) {
  if (baseEnv.JAVA_HOME && fs.existsSync(path.join(baseEnv.JAVA_HOME, 'bin', process.platform === 'win32' ? 'java.exe' : 'java'))) {
    return baseEnv.JAVA_HOME;
  }
  if (process.platform === 'win32') {
    const studioJbr = 'C:\\Program Files\\Android\\Android Studio\\jbr';
    if (fs.existsSync(path.join(studioJbr, 'bin', 'java.exe'))) {
      return studioJbr;
    }
  }
  return baseEnv.JAVA_HOME || '';
}

function detectAndroidHome(baseEnv = process.env) {
  const existing = baseEnv.ANDROID_HOME || baseEnv.ANDROID_SDK_ROOT;
  if (existing && fs.existsSync(existing)) {
    return existing;
  }
  if (process.platform === 'win32' && baseEnv.LOCALAPPDATA) {
    const defaultSdk = path.join(baseEnv.LOCALAPPDATA, 'Android', 'Sdk');
    if (fs.existsSync(defaultSdk)) {
      return defaultSdk;
    }
  }
  return existing || '';
}

function buildLocalGradleEnv(baseDir, creds, baseEnv = process.env) {
  const cleanEnv = {};
  for (const [key, value] of Object.entries(baseEnv)) {
    if (value === undefined) continue;
    if (PRIVATE_ENV_KEY_BLOCKLIST.has(key)) continue;
    if (key.startsWith('EXPO_PUBLIC_')) continue;
    cleanEnv[key] = value;
  }

  const easJsonPath = path.join(baseDir, 'eas.json');
  if (fs.existsSync(easJsonPath)) {
    const easJson = JSON.parse(fs.readFileSync(easJsonPath, 'utf8'));
    const prodEnv = easJson && easJson.build && easJson.build.production && easJson.build.production.env;
    if (prodEnv && typeof prodEnv === 'object') {
      for (const [key, value] of Object.entries(prodEnv)) {
        if (PRIVATE_ENV_KEY_BLOCKLIST.has(key)) continue;
        cleanEnv[key] = String(value);
      }
    }
  }

  cleanEnv.EXPO_NO_DOTENV = '1';
  cleanEnv.ORDO_UPLOAD_STORE_FILE = creds.keystorePath;
  cleanEnv.ORDO_UPLOAD_STORE_PASSWORD = creds.keystorePassword;
  cleanEnv.ORDO_UPLOAD_KEY_ALIAS = creds.keyAlias;
  cleanEnv.ORDO_UPLOAD_KEY_PASSWORD = creds.keyPassword;

  const javaHome = detectJavaHome(baseEnv);
  if (javaHome) {
    cleanEnv.JAVA_HOME = javaHome;
  }
  const androidHome = detectAndroidHome(baseEnv);
  if (androidHome) {
    cleanEnv.ANDROID_HOME = androidHome;
    cleanEnv.ANDROID_SDK_ROOT = androidHome;
  }

  const pathKey = Object.keys(cleanEnv).find((k) => k.toLowerCase() === 'path') || 'PATH';
  const extraPaths = [];
  if (javaHome) extraPaths.push(path.join(javaHome, 'bin'));
  if (androidHome) {
    extraPaths.push(path.join(androidHome, 'platform-tools'));
    extraPaths.push(path.join(androidHome, 'emulator'));
  }
  if (extraPaths.length > 0) {
    const sep = process.platform === 'win32' ? ';' : ':';
    cleanEnv[pathKey] = `${extraPaths.join(sep)}${sep}${cleanEnv[pathKey] || ''}`;
  }

  return cleanEnv;
}

function isDebugSignedCertOutput(keytoolOutput) {
  if (!keytoolOutput || typeof keytoolOutput !== 'string') return false;
  return /CN\s*=\s*Android Debug/i.test(keytoolOutput);
}

function cleanupLocalBuildArtifacts(baseDir, options = {}) {
  const resolvedBase = path.resolve(baseDir);
  const removed = [];
  const skipped = [];

  const recordSkip = (targetPath, reason) => {
    skipped.push({ path: targetPath, reason });
  };

  const safeRemoveFile = (targetPath) => {
    const resolved = path.resolve(targetPath);
    if (!fs.existsSync(resolved)) return;
    if (!isPathInsideDir(resolved, resolvedBase)) {
      recordSkip(resolved, 'fora do diretório do projeto');
      return;
    }
    if (isDebugKeystorePath(resolved)) {
      recordSkip(resolved, 'debug.keystore protegido');
      return;
    }
    fs.unlinkSync(resolved);
    removed.push(path.relative(resolvedBase, resolved).replace(/\\/g, '/'));
  };

  const safeRemoveDir = (targetDir) => {
    const resolved = path.resolve(targetDir);
    if (!fs.existsSync(resolved)) return;
    if (!isPathInsideDir(resolved, resolvedBase)) {
      recordSkip(resolved, 'fora do diretório do projeto');
      return;
    }
    fs.rmSync(resolved, { recursive: true, force: true });
    removed.push(path.relative(resolvedBase, resolved).replace(/\\/g, '/'));
  };

  // 1. Arquivos de credenciais
  safeRemoveFile(path.join(resolvedBase, 'credencial.json'));
  safeRemoveFile(path.join(resolvedBase, 'credentials.json'));
  if (options.credentialsFilePath) {
    safeRemoveFile(options.credentialsFilePath);
  }

  // 2. Keystore explícito e keystores soltos na raiz
  if (options.keystorePath) {
    safeRemoveFile(options.keystorePath);
  }
  if (fs.existsSync(resolvedBase)) {
    for (const entry of fs.readdirSync(resolvedBase, { withFileTypes: true })) {
      if (entry.isFile() && /\.(jks|keystore)$/i.test(entry.name)) {
        safeRemoveFile(path.join(resolvedBase, entry.name));
      }
    }
  }

  // 3. Pasta temporária android/keystores/
  safeRemoveDir(path.join(resolvedBase, 'android', 'keystores'));

  // 4. APK na raiz (exceto quando --keep-apk)
  if (!options.keepApk) {
    safeRemoveFile(path.join(resolvedBase, 'OrdoCompanion.apk'));
  }

  return { removed, skipped };
}

function printLocalFallbackInstructions(versionTag) {
  console.log('\n======================================================');
  console.log(`⚠️ FALLBACK NECESSÁRIO: BUILD LOCAL ASSINADO (${versionTag})`);
  console.log('======================================================');
  console.log('\nSiga estes 3 passos rápidos para continuar sem perder a assinatura de produção:\n');
  console.log('1. Baixe as credenciais Android do EAS no terminal:');
  console.log('     npx eas credentials -p android');
  console.log('   (Escolha: production -> Keystore -> Download existing keystore / credentials)\n');
  console.log('2. Crie o arquivo `credencial.json` (ou `credentials.json`) na raiz do projeto');
  console.log('   (ambos já estão protegidos no .gitignore e .easignore):');
  console.log('   {');
  console.log('     "android": {');
  console.log('       "keystore": {');
  console.log('         "keystorePath": "caminho/do/seu-upload.jks",');
  console.log('         "keystorePassword": "SUA_STORE_PASSWORD",');
  console.log('         "keyAlias": "SEU_KEY_ALIAS",');
  console.log('         "keyPassword": "SUA_KEY_PASSWORD"');
  console.log('       }');
  console.log('     }');
  console.log('   }\n');
  console.log('3. Avise a IA no chat (ou rode `npm run build:apk:local`).');
  console.log('   O script vai compilar o APK assinado, validar o certificado, subir na Release');
  console.log(`   ${versionTag} do GitHub e remover automaticamente credencial.json, keystore e APK temporários!\n`);
  console.log('Dica: se quiser limpar os temporários manualmente a qualquer momento:');
  console.log('     npm run build:apk:clean');
  console.log('======================================================\n');
}

function getGitHubToken() {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN;
  if (process.env.GH_TOKEN) return process.env.GH_TOKEN;
  try {
    const res = spawnSync('git', ['credential', 'fill'], {
      input: 'protocol=https\nhost=github.com\n\n',
      encoding: 'utf8',
    });
    if (res.status === 0 && res.stdout) {
      const match = res.stdout.match(/^password=(.+)$/m);
      if (match) return match[1].trim();
    }
  } catch {}
  return null;
}

function httpsRequest(options, body) {
  return new Promise((resolve, reject) => {
    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => resolve({ statusCode: res.statusCode, headers: res.headers, body: data }));
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

function downloadFile(url, destPath) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(destPath);
    let settled = false;
    const fail = (err) => {
      if (settled) return;
      settled = true;
      file.close(() => fs.unlink(destPath, () => {}));
      reject(err);
    };
    function get(u, redirectsLeft = 5) {
      if (redirectsLeft < 0) {
        return fail(new Error('Falha no download: limite de redirecionamentos excedido.'));
      }
      const client = u.startsWith('https') ? https : http;
      client.get(u, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          return get(res.headers.location, redirectsLeft - 1);
        }
        if (res.statusCode !== 200) {
          res.resume();
          return fail(new Error(`Falha no download: HTTP ${res.statusCode}`));
        }
        res.pipe(file);
        file.on('finish', () => {
          if (settled) return;
          settled = true;
          file.close(resolve);
        });
      }).on('error', fail);
    }
    get(url);
  });
}

async function getReleaseData(token, tag) {
  const res = await httpsRequest({
    hostname: 'api.github.com',
    path: `/repos/Lecrepus17/OrdoCompanion/releases/tags/${tag}`,
    headers: {
      'User-Agent': 'OrdoCompanion-Release-Builder',
      'Authorization': `Bearer ${token}`,
      'Accept': 'application/vnd.github+json',
    },
  });

  if (res.statusCode !== 200) {
    throw new Error(`Release ${tag} não encontrada no GitHub (HTTP ${res.statusCode}): ${res.body}`);
  }

  return JSON.parse(res.body);
}

async function deleteExistingAsset(token, assetId) {
  await httpsRequest({
    hostname: 'api.github.com',
    path: `/repos/Lecrepus17/OrdoCompanion/releases/assets/${assetId}`,
    method: 'DELETE',
    headers: {
      'User-Agent': 'OrdoCompanion-Release-Builder',
      'Authorization': `Bearer ${token}`,
      'Accept': 'application/vnd.github+json',
    },
  });
}

function uploadReleaseAsset(token, uploadUrlTemplate, filePath, fileName) {
  return new Promise((resolve, reject) => {
    const uploadUrl = uploadUrlTemplate.replace(/\{(\?.*)?\}$/, '') + `?name=${encodeURIComponent(fileName)}`;
    const urlObj = new URL(uploadUrl);
    const stats = fs.statSync(filePath);

    const req = https.request({
      hostname: urlObj.hostname,
      path: urlObj.pathname + urlObj.search,
      method: 'POST',
      headers: {
        'User-Agent': 'OrdoCompanion-Release-Builder',
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/vnd.android.package-archive',
        'Content-Length': stats.size,
      },
    }, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(JSON.parse(data));
        } else {
          reject(new Error(`Falha no upload do asset: HTTP ${res.statusCode} - ${data}`));
        }
      });
    });

    req.on('error', reject);
    const readStream = fs.createReadStream(filePath);
    readStream.pipe(req);
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseCliArgs(argv) {
  const options = {
    local: false,
    credentialsPath: null,
    prebuild: false,
    skipUpload: false,
    keepApk: false,
    cleanupOnly: false,
    buildId: null,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--local') {
      options.local = true;
    } else if (arg === '--credentials' && argv[i + 1]) {
      options.credentialsPath = argv[++i];
    } else if (arg.startsWith('--credentials=')) {
      options.credentialsPath = arg.slice('--credentials='.length);
    } else if (arg === '--prebuild') {
      options.prebuild = true;
    } else if (arg === '--skip-upload') {
      options.skipUpload = true;
    } else if (arg === '--keep-apk') {
      options.keepApk = true;
    } else if (arg === '--cleanup-only') {
      options.cleanupOnly = true;
    } else if (!arg.startsWith('-') && !options.buildId) {
      options.buildId = arg;
    }
  }

  return options;
}

function reportCleanup(result) {
  if (result.removed.length > 0) {
    console.log(`✔ [Limpeza] Arquivos temporários removidos: ${result.removed.join(', ')}`);
  } else {
    console.log('✔ [Limpeza] Nenhum arquivo temporário encontrado para remover.');
  }
  if (result.skipped.length > 0) {
    for (const s of result.skipped) {
      console.log(`   ℹ️ Ignorado (${s.reason}): ${s.path}`);
    }
  }
}

async function uploadApkToGitHubRelease(localApkPath, versionTag, version) {
  const token = getGitHubToken();
  if (!token) {
    throw new Error('Token do GitHub não encontrado via git credential fill (nem GITHUB_TOKEN/GH_TOKEN).');
  }

  console.log(`✔ [GitHub] Autenticado com sucesso. Localizando release ${versionTag}...`);
  const release = await getReleaseData(token, versionTag);
  console.log(`✔ [GitHub] Release identificada (ID: ${release.id})`);

  if (Array.isArray(release.assets)) {
    for (const asset of release.assets) {
      if (asset.name === 'OrdoCompanion.apk') {
        console.log(`⏳ [GitHub] Removendo asset anterior (ID ${asset.id})...`);
        await deleteExistingAsset(token, asset.id);
        console.log(`✔ [GitHub] Asset anterior removido.`);
      }
    }
  }

  console.log(`\n⏳ [GitHub] Fazendo upload do OrdoCompanion.apk para a release ${versionTag}...`);
  const uploaded = await uploadReleaseAsset(token, release.upload_url, localApkPath, 'OrdoCompanion.apk');
  console.log(`✔ [GitHub] Upload concluído com sucesso!`);
  console.log(`   👉 Asset: ${uploaded.name} (${(uploaded.size / (1024 * 1024)).toFixed(2)} MB)`);
  console.log(`   👉 Download direto: ${uploaded.browser_download_url}`);

  console.log(`\n======================================================`);
  console.log(`🎉 RELEASE v${version} COM APK OFICIAL PUBLICADA COM SUCESSO!`);
  console.log(`👉 https://github.com/Lecrepus17/OrdoCompanion/releases/tag/${versionTag}`);
  console.log(`======================================================\n`);
}

function ensureLocalProperties(baseDir, androidHome) {
  if (!androidHome) return;
  const localPropsPath = path.join(baseDir, 'android', 'local.properties');
  if (fs.existsSync(localPropsPath)) return;
  const escaped = androidHome.replace(/\\/g, '\\\\').replace(/:/g, '\\:');
  fs.writeFileSync(localPropsPath, `sdk.dir=${escaped}\n`, 'utf8');
  console.log(`✔ [Android] android/local.properties criado automaticamente.`);
}

function verifyApkSignatureNotDebug(apkPath, javaHome) {
  const keytoolBin = javaHome
    ? path.join(javaHome, 'bin', process.platform === 'win32' ? 'keytool.exe' : 'keytool')
    : 'keytool';

  const check = spawnSync(keytoolBin, ['-printcert', '-jarfile', apkPath], { encoding: 'utf8' });
  if (check.error && check.error.code === 'ENOENT') {
    throw new Error(
      'ABORTADO (fail-closed): keytool não encontrado no PATH/JAVA_HOME para validar certificado de produção.'
    );
  }
  const combined = `${check.stdout || ''}\n${check.stderr || ''}`;
  if (check.status !== 0) {
    throw new Error(`Falha ao inspecionar assinatura do APK via keytool: ${combined.trim()}`);
  }
  if (isDebugSignedCertOutput(combined)) {
    throw new Error(
      'ABORTADO: O APK gerado foi assinado com o certificado Android Debug (CN=Android Debug). ' +
      'Verifique credencial.json e as variáveis ORDO_UPLOAD_* em android/app/build.gradle.'
    );
  }
  console.log('✔ [Assinatura] Certificado de produção validado (não é Android Debug).');
}

async function runLocalBuild(options, version, versionTag) {
  console.log(`\n======================================================`);
  console.log(`🏗️ INICIANDO BUILD LOCAL ASSINADO DO APK (${versionTag})`);
  console.log(`======================================================\n`);

  // 1. Confere alinhamento app.json <-> version.json
  const appJsonPath = path.join(rootDir, 'app.json');
  const appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
  const expoVersion = appJson && appJson.expo && appJson.expo.version;
  if (expoVersion !== version) {
    console.error(`❌ Versão divergente entre app.json (${expoVersion}) e version.json (${version}). Execute npm run release antes.`);
    process.exit(1);
  }

  // 2. Localiza e valida credenciais
  const credentialsFilePath = findCredentialsFile(rootDir, options.credentialsPath);
  if (!credentialsFilePath) {
    console.error('❌ Arquivo de credenciais (credencial.json ou credentials.json) não encontrado na raiz do projeto.');
    printLocalFallbackInstructions(versionTag);
    process.exit(EXIT_CODE_MISSING_CREDENTIALS);
  }

  let creds;
  try {
    const raw = fs.readFileSync(credentialsFilePath, 'utf8');
    creds = parseAndroidCredentials(raw, rootDir);
  } catch (err) {
    console.error(`❌ Credenciais inválidas em ${path.relative(rootDir, credentialsFilePath)}: ${err.message}`);
    printLocalFallbackInstructions(versionTag);
    process.exit(EXIT_CODE_MISSING_CREDENTIALS);
  }
  console.log(`✔ [Credenciais] Arquivo validado: ${path.relative(rootDir, credentialsFilePath)} (alias: ${creds.keyAlias})`);

  // 3. Confere suporte a assinatura por env vars no build.gradle
  const buildGradlePath = path.join(rootDir, 'android', 'app', 'build.gradle');
  if (!fs.existsSync(buildGradlePath) || !fs.readFileSync(buildGradlePath, 'utf8').includes('ORDO_UPLOAD_STORE_FILE')) {
    console.error('❌ android/app/build.gradle não está configurado para ler ORDO_UPLOAD_STORE_FILE. Abortando para evitar APK assinado com debug.');
    process.exit(1);
  }

  // 4. Monta ambiente limpo (sem vazamento de chaves privadas)
  const gradleEnv = buildLocalGradleEnv(rootDir, creds, process.env);
  ensureLocalProperties(rootDir, gradleEnv.ANDROID_HOME);

  // 5. Prebuild opcional (sem --clean para preservar build.gradle e configurações nativas)
  if (options.prebuild) {
    console.log('\n⏳ [Expo] Executando npx expo prebuild --platform android...');
    const prebuildRes = spawnSync('npx', ['expo', 'prebuild', '--platform', 'android'], {
      cwd: rootDir,
      env: gradleEnv,
      stdio: 'inherit',
      shell: process.platform === 'win32',
    });
    if (prebuildRes.status !== 0) {
      console.error('❌ Falha no expo prebuild. As credenciais foram mantidas para nova tentativa (use `npm run build:apk:clean` para remover).');
      process.exit(prebuildRes.status || 1);
    }
  }

  // 6. Compila release via Gradle
  const androidDir = path.join(rootDir, 'android');
  const gradleCmd = process.platform === 'win32' ? 'gradlew.bat' : './gradlew';
  console.log(`\n⏳ [Gradle] Compilando APK de produção (${gradleCmd} assembleRelease)...`);
  const gradleRes = spawnSync(gradleCmd, ['assembleRelease'], {
    cwd: androidDir,
    env: gradleEnv,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  if (gradleRes.status !== 0) {
    console.error('❌ Falha na compilação local do APK. As credenciais foram mantidas para nova tentativa (use `npm run build:apk:clean` para remover).');
    process.exit(gradleRes.status || 1);
  }

  // 7. Verifica artefato e assinatura
  const builtApkPath = path.join(androidDir, 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
  if (!fs.existsSync(builtApkPath)) {
    console.error(`❌ APK compilado não encontrado em ${builtApkPath}`);
    process.exit(1);
  }

  verifyApkSignatureNotDebug(builtApkPath, gradleEnv.JAVA_HOME);

  const localApkPath = path.join(rootDir, 'OrdoCompanion.apk');
  fs.copyFileSync(builtApkPath, localApkPath);
  const fileSizeMb = (fs.statSync(localApkPath).size / (1024 * 1024)).toFixed(2);
  console.log(`✔ [APK] OrdoCompanion.apk pronto (${fileSizeMb} MB)`);

  // 8. Upload opcional para o GitHub Releases
  if (!options.skipUpload) {
    try {
      await uploadApkToGitHubRelease(localApkPath, versionTag, version);
    } catch (err) {
      console.error(`❌ Falha no upload para o GitHub Release: ${err.message}`);
      console.error('   As credenciais foram mantidas para nova tentativa. Rode `npm run build:apk:clean` quando desejar remover os temporários.');
      process.exit(1);
    }
  } else {
    console.log('ℹ️ [GitHub] Upload ignorado (--skip-upload).');
  }

  // 9. Limpeza automática de todo o lixo temporário após sucesso
  const cleanupResult = cleanupLocalBuildArtifacts(rootDir, {
    credentialsFilePath,
    keystorePath: creds.keystorePath,
    keepApk: options.keepApk,
  });
  reportCleanup(cleanupResult);
}

async function runCloudBuild(options, version, versionTag) {
  console.log(`\n======================================================`);
  console.log(`🚀 INICIANDO BUILD E UPLOAD DO APK (${versionTag})`);
  console.log(`======================================================\n`);

  let buildId = options.buildId;

  if (!buildId) {
    const token = getGitHubToken();
    if (!token) {
      console.error('❌ Token do GitHub não encontrado via git credential fill.');
      process.exit(1);
    }
    console.log(`✔ [GitHub] Autenticado com sucesso. Localizando release ${versionTag}...`);
    await getReleaseData(token, versionTag);

    console.log(`\n⏳ [EAS] Disparando compilação do APK de produção no Expo Cloud...`);
    const startBuildRes = spawnSync('npx', ['eas', 'build', '-p', 'android', '--profile', 'production', '--no-wait', '--json'], {
      cwd: rootDir,
      encoding: 'utf8',
      shell: true,
    });

    if (startBuildRes.status !== 0) {
      const combinedOutput = `${startBuildRes.stderr || ''}\n${startBuildRes.stdout || ''}`;
      if (isEasQuotaError(combinedOutput)) {
        console.error('❌ [EAS] Cota mensal de builds do Expo atingida!');
        printLocalFallbackInstructions(versionTag);
        process.exit(EXIT_CODE_EAS_QUOTA);
      }
      console.error('❌ Falha ao disparar eas build:', combinedOutput.trim());
      process.exit(1);
    }

    let buildInfo;
    try {
      const rawOut = startBuildRes.stdout.trim();
      const jsonStart = rawOut.indexOf('[');
      if (jsonStart !== -1) {
        buildInfo = JSON.parse(rawOut.slice(jsonStart))[0];
      } else {
        buildInfo = JSON.parse(rawOut);
      }
    } catch {
      console.error('❌ Falha ao analisar saída JSON do EAS:', startBuildRes.stdout);
      process.exit(1);
    }

    buildId = buildInfo.id;
    console.log(`✔ [EAS] Build enfileirada com sucesso!`);
  } else {
    console.log(`✔ [EAS] Utilizando Build existente: ${buildId}`);
  }
  console.log(`   👉 ID da Build: ${buildId}`);
  console.log(`   👉 Acompanhar no navegador: https://expo.dev/accounts/lecrepus17/projects/ordo-companion/builds/${buildId}`);

  console.log(`\n⏳ [EAS] Monitorando o progresso da build no Expo Cloud...`);
  if (!/^[a-f0-9-]{8,64}$/i.test(String(buildId || ''))) {
    console.error(`❌ [EAS] ID de build inválido: ${buildId}`);
    process.exit(1);
  }
  let finishedBuild = null;
  let consecutiveFailures = 0;
  const maxWaitMs = 45 * 60 * 1000;
  const startTime = Date.now();

  while (!finishedBuild) {
    if (Date.now() - startTime > maxWaitMs) {
      console.error('❌ [EAS] Tempo limite excedido (45 min) monitorando a build no Expo Cloud.');
      process.exit(1);
    }
    await sleep(25000);
    const npxBin = process.platform === 'win32' ? 'npx.cmd' : 'npx';
    const viewRes = spawnSync(npxBin, ['eas', 'build:view', buildId, '--json'], {
      cwd: rootDir,
      encoding: 'utf8',
      shell: false,
    });

    if (viewRes.status === 0 && viewRes.stdout) {
      consecutiveFailures = 0;
      try {
        const rawView = viewRes.stdout.trim();
        const jsonStart = rawView.indexOf('{');
        if (jsonStart !== -1) {
          const statusObj = JSON.parse(rawView.slice(jsonStart));
          const elapsedMin = ((Date.now() - startTime) / 60000).toFixed(1);
          console.log(`   [${new Date().toLocaleTimeString()}] Status: ${statusObj.status} (decorrido: ${elapsedMin} min)`);

          if (statusObj.status === 'FINISHED') {
            finishedBuild = statusObj;
            break;
          } else if (statusObj.status === 'ERRORED' || statusObj.status === 'CANCELED') {
            console.error(`❌ [EAS] A build falhou com status: ${statusObj.status}`);
            process.exit(1);
          }
        }
      } catch {
        // Ignora erros temporários de parse
      }
    } else {
      consecutiveFailures += 1;
      if (consecutiveFailures >= 8) {
        console.error('❌ [EAS] Muitas falhas consecutivas ao consultar o status da build.');
        process.exit(1);
      }
    }
  }

  const apkUrl = finishedBuild.artifacts && (finishedBuild.artifacts.buildUrl || finishedBuild.artifacts.applicationArchiveUrl);
  if (!apkUrl) {
    console.error('❌ [EAS] Build concluída mas URL do APK não foi encontrada nos artefatos.');
    process.exit(1);
  }

  console.log(`\n✔ [EAS] APK compilado com sucesso!`);
  console.log(`   👉 Download URL: ${apkUrl}`);

  const localApkPath = path.join(rootDir, 'OrdoCompanion.apk');
  console.log(`\n⏳ [Download] Baixando OrdoCompanion.apk...`);
  await downloadFile(apkUrl, localApkPath);
  const fileSizeMb = (fs.statSync(localApkPath).size / (1024 * 1024)).toFixed(2);
  console.log(`✔ [Download] Arquivo baixado com sucesso: ${fileSizeMb} MB`);

  if (!options.skipUpload) {
    await uploadApkToGitHubRelease(localApkPath, versionTag, version);
  }

  const cleanupResult = cleanupLocalBuildArtifacts(rootDir, { keepApk: options.keepApk });
  reportCleanup(cleanupResult);
}

async function runCli() {
  const options = parseCliArgs(process.argv.slice(2));

  if (options.cleanupOnly) {
    console.log('\n🧹 Limpando artefatos temporários de build/credenciais...');
    const cleanupResult = cleanupLocalBuildArtifacts(rootDir, {
      credentialsFilePath: options.credentialsPath ? path.resolve(rootDir, options.credentialsPath) : null,
      keepApk: options.keepApk,
    });
    reportCleanup(cleanupResult);
    return;
  }

  const { version, versionTag } = readVersionTag(rootDir);

  if (options.local) {
    await runLocalBuild(options, version, versionTag);
  } else {
    await runCloudBuild(options, version, versionTag);
  }
}

if (require.main === module) {
  runCli().catch((err) => {
    console.error(`❌ Erro fatal: ${err.message || err}`);
    process.exit(1);
  });
}

module.exports = {
  EXIT_CODE_EAS_QUOTA,
  EXIT_CODE_MISSING_CREDENTIALS,
  isEasQuotaError,
  findCredentialsFile,
  parseAndroidCredentials,
  buildLocalGradleEnv,
  isDebugSignedCertOutput,
  cleanupLocalBuildArtifacts,
  printLocalFallbackInstructions,
  parseCliArgs,
};

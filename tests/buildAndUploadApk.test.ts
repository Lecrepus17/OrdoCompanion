import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const rootDir = path.resolve(__dirname, '..');

const {
  EXIT_CODE_EAS_QUOTA,
  EXIT_CODE_MISSING_CREDENTIALS,
  isEasQuotaError,
  findCredentialsFile,
  parseAndroidCredentials,
  buildLocalGradleEnv,
  isDebugSignedCertOutput,
  cleanupLocalBuildArtifacts,
  parseCliArgs,
} = require(path.join(rootDir, 'scripts', 'build_and_upload_apk.js'));

function withTempDir(fn: (tmpDir: string) => void) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ordo-build-apk-test-'));
  try {
    fn(tmpDir);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

test('build_and_upload_apk — detecção de erro de cota EAS e parsing de flags CLI', async (t) => {
  await t.test('exit codes de fallback são 2', () => {
    assert.equal(EXIT_CODE_EAS_QUOTA, 2);
    assert.equal(EXIT_CODE_MISSING_CREDENTIALS, 2);
  });

  await t.test('isEasQuotaError detecta mensagens de limite mensal/plano gratuito e ignora erros genéricos', () => {
    assert.equal(isEasQuotaError('Error: You have exceeded your monthly build quota.'), true);
    assert.equal(isEasQuotaError('Maximum number of Android builds reached for this billing period.'), true);
    assert.equal(isEasQuotaError('Your free plan usage limit has been reached. Upgrade your plan.'), true);
    assert.equal(isEasQuotaError('EAS Build limit exceeded'), true);
    assert.equal(isEasQuotaError('Network error: ECONNRESET while connecting to Expo'), false);
    assert.equal(isEasQuotaError('Gradle compilation failed: Unresolved reference'), false);
    assert.equal(isEasQuotaError(''), false);
    assert.equal(isEasQuotaError(null), false);
  });

  await t.test('parseCliArgs interpreta --local, --credentials, --prebuild, --skip-upload, --keep-apk e --cleanup-only', () => {
    const opts = parseCliArgs([
      '--local',
      '--credentials',
      'custom/cred.json',
      '--prebuild',
      '--skip-upload',
      '--keep-apk',
    ]);
    assert.equal(opts.local, true);
    assert.equal(opts.credentialsPath, 'custom/cred.json');
    assert.equal(opts.prebuild, true);
    assert.equal(opts.skipUpload, true);
    assert.equal(opts.keepApk, true);
    assert.equal(opts.cleanupOnly, false);

    const optsEq = parseCliArgs(['--cleanup-only', '--credentials=other.json']);
    assert.equal(optsEq.cleanupOnly, true);
    assert.equal(optsEq.credentialsPath, 'other.json');

    const optsBuildId = parseCliArgs(['abc-123-def']);
    assert.equal(optsBuildId.buildId, 'abc-123-def');
  });
});

test('build_and_upload_apk — localização e parsing de credenciais Android', async (t) => {
  await t.test('findCredentialsFile prioriza caminho explícito, depois credencial.json, depois credentials.json', () => {
    withTempDir((tmpDir) => {
      assert.equal(findCredentialsFile(tmpDir), null);

      const englishPath = path.join(tmpDir, 'credentials.json');
      fs.writeFileSync(englishPath, '{}');
      assert.equal(findCredentialsFile(tmpDir), englishPath);

      const ptPath = path.join(tmpDir, 'credencial.json');
      fs.writeFileSync(ptPath, '{}');
      assert.equal(findCredentialsFile(tmpDir), ptPath);

      const customPath = path.join(tmpDir, 'minha-cred.json');
      fs.writeFileSync(customPath, '{}');
      assert.equal(findCredentialsFile(tmpDir, 'minha-cred.json'), customPath);
    });
  });

  await t.test('parseAndroidCredentials aceita formato EAS oficial, aninhado keystore e plano com aliases', () => {
    withTempDir((tmpDir) => {
      const ksPath = path.join(tmpDir, 'upload.jks');
      fs.writeFileSync(ksPath, 'fake-keystore');

      const easOfficial = parseAndroidCredentials(
        {
          android: {
            keystore: {
              keystorePath: 'upload.jks',
              keystorePassword: 'sp',
              keyAlias: 'ka',
              keyPassword: 'kp',
            },
          },
        },
        tmpDir
      );
      assert.equal(easOfficial.keystorePath, ksPath);
      assert.equal(easOfficial.keystorePassword, 'sp');
      assert.equal(easOfficial.keyAlias, 'ka');
      assert.equal(easOfficial.keyPassword, 'kp');

      const nested = parseAndroidCredentials(
        {
          keystore: {
            storeFile: 'upload.jks',
            storePassword: 'sp2',
            alias: 'ka2',
            keyPassword: 'kp2',
          },
        },
        tmpDir
      );
      assert.equal(nested.keystorePath, ksPath);
      assert.equal(nested.keystorePassword, 'sp2');
      assert.equal(nested.keyAlias, 'ka2');
      assert.equal(nested.keyPassword, 'kp2');

      const flatAutoDetect = parseAndroidCredentials(
        {
          storePassword: 'sp3',
          alias: 'ka3',
          keyPassword: 'kp3',
        },
        tmpDir
      );
      assert.equal(flatAutoDetect.keystorePath, ksPath);
      assert.equal(flatAutoDetect.keyAlias, 'ka3');
    });
  });

  await t.test('parseAndroidCredentials rejeita campos ausentes e bloqueia debug.keystore', () => {
    withTempDir((tmpDir) => {
      const debugDir = path.join(tmpDir, 'android', 'app');
      fs.mkdirSync(debugDir, { recursive: true });
      const debugKs = path.join(debugDir, 'debug.keystore');
      fs.writeFileSync(debugKs, 'debug');

      assert.throws(
        () =>
          parseAndroidCredentials(
            {
              keystorePath: 'android/app/debug.keystore',
              keystorePassword: 'android',
              keyAlias: 'androiddebugkey',
              keyPassword: 'android',
            },
            tmpDir
          ),
        /debug\.keystore/i
      );

      assert.throws(
        () => parseAndroidCredentials({ keyAlias: 'only-alias' }, tmpDir),
        /Campos obrigatórios ausentes/i
      );
    });
  });
});

test('build_and_upload_apk — ambiente Gradle limpo, verificação de certificado e limpeza segura', async (t) => {
  await t.test('buildLocalGradleEnv injeta eas.json production, EXPO_NO_DOTENV e remove segredos privados', () => {
    withTempDir((tmpDir) => {
      const easJson = {
        build: {
          production: {
            env: {
              EXPO_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
              EXPO_PUBLIC_SUPPORT_DISCORD_INVITE: 'https://discord.gg/test',
            },
          },
        },
      };
      fs.writeFileSync(path.join(tmpDir, 'eas.json'), JSON.stringify(easJson));

      const env = buildLocalGradleEnv(
        tmpDir,
        {
          keystorePath: path.join(tmpDir, 'upload.jks'),
          keystorePassword: 'secret-store-pass',
          keyAlias: 'upload-alias',
          keyPassword: 'secret-key-pass',
        },
        {
          PATH: '/usr/bin',
          EXPO_PUBLIC_DEFAULT_GEMINI_API_KEY: 'AIzaSyLEAKED',
          EXPO_PUBLIC_DEFAULT_GROQ_API_KEY: 'gsk_LEAKED',
          EXPO_PUBLIC_GDRIVE_BOOKS_FOLDER_URL: 'https://drive.google.com/secret',
          EXPO_PUBLIC_RANDOM_SECRET: 'should-be-stripped',
          DISCORD_BOT_TOKEN: 'secret-discord-token',
          SUPABASE_SERVICE_ROLE_KEY: 'secret-service-role',
        }
      );

      assert.equal(env.EXPO_NO_DOTENV, '1');
      assert.equal(env.EXPO_PUBLIC_SUPABASE_URL, 'https://example.supabase.co');
      assert.equal(env.ORDO_UPLOAD_STORE_PASSWORD, 'secret-store-pass');
      assert.equal(env.ORDO_UPLOAD_KEY_ALIAS, 'upload-alias');
      assert.equal(env.ORDO_UPLOAD_KEY_PASSWORD, 'secret-key-pass');
      assert.equal(env.EXPO_PUBLIC_DEFAULT_GEMINI_API_KEY, undefined);
      assert.equal(env.EXPO_PUBLIC_DEFAULT_GROQ_API_KEY, undefined);
      assert.equal(env.EXPO_PUBLIC_GDRIVE_BOOKS_FOLDER_URL, undefined);
      assert.equal(env.EXPO_PUBLIC_RANDOM_SECRET, undefined);
      assert.equal(env.DISCORD_BOT_TOKEN, undefined);
      assert.equal(env.SUPABASE_SERVICE_ROLE_KEY, undefined);
    });
  });

  await t.test('isDebugSignedCertOutput identifica CN=Android Debug e aceita certificado de produção', () => {
    assert.equal(
      isDebugSignedCertOutput('Owner: C=US, O=Android, CN=Android Debug\nIssuer: CN=Android Debug'),
      true
    );
    assert.equal(
      isDebugSignedCertOutput('Owner: CN=Ordo Companion Release, O=Lecrepus\nIssuer: CN=Ordo Companion Release'),
      false
    );
  });

  await t.test('cleanupLocalBuildArtifacts remove temporários, respeita keepApk e protege debug.keystore e arquivos externos', () => {
    withTempDir((tmpDir) => {
      const outsideDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ordo-outside-'));
      try {
        const outsideFile = path.join(outsideDir, 'keep-me.jks');
        fs.writeFileSync(outsideFile, 'outside');

        fs.writeFileSync(path.join(tmpDir, 'credencial.json'), '{}');
        fs.writeFileSync(path.join(tmpDir, 'credentials.json'), '{}');
        fs.writeFileSync(path.join(tmpDir, 'upload.jks'), 'ks');
        fs.writeFileSync(path.join(tmpDir, 'OrdoCompanion.apk'), 'apk');

        const keystoresDir = path.join(tmpDir, 'android', 'keystores');
        fs.mkdirSync(keystoresDir, { recursive: true });
        fs.writeFileSync(path.join(keystoresDir, 'extra.keystore'), 'extra');

        const debugDir = path.join(tmpDir, 'android', 'app');
        fs.mkdirSync(debugDir, { recursive: true });
        const debugKs = path.join(debugDir, 'debug.keystore');
        fs.writeFileSync(debugKs, 'debug');

        // Primeira passada preservando APK
        const first = cleanupLocalBuildArtifacts(tmpDir, {
          keystorePath: outsideFile,
          keepApk: true,
        });
        assert.ok(first.removed.includes('credencial.json'));
        assert.ok(first.removed.includes('credentials.json'));
        assert.ok(first.removed.includes('upload.jks'));
        assert.ok(first.removed.includes('android/keystores'));
        assert.equal(fs.existsSync(path.join(tmpDir, 'OrdoCompanion.apk')), true);
        assert.equal(fs.existsSync(debugKs), true);
        assert.equal(fs.existsSync(outsideFile), true);
        assert.ok(first.skipped.some((s: { path: string }) => s.path === outsideFile));

        // Segunda passada removendo APK e garantindo proteção ao debug.keystore
        const second = cleanupLocalBuildArtifacts(tmpDir, {
          keystorePath: debugKs,
          keepApk: false,
        });
        assert.ok(second.removed.includes('OrdoCompanion.apk'));
        assert.equal(fs.existsSync(path.join(tmpDir, 'OrdoCompanion.apk')), false);
        assert.equal(fs.existsSync(debugKs), true);
      } finally {
        fs.rmSync(outsideDir, { recursive: true, force: true });
      }
    });
  });
});

test('build_and_upload_apk — integridade estrutural de .gitignore, .easignore, package.json e build.gradle', () => {
  const gitignore = fs.readFileSync(path.join(rootDir, '.gitignore'), 'utf8');
  assert.ok(gitignore.includes('credencial.json'));
  assert.ok(gitignore.includes('credentials.json'));
  assert.ok(gitignore.includes('*.keystore'));
  assert.ok(gitignore.includes('!android/app/debug.keystore'));
  assert.ok(gitignore.indexOf('*.keystore') < gitignore.indexOf('!android/app/debug.keystore'));

  const easignore = fs.readFileSync(path.join(rootDir, '.easignore'), 'utf8');
  assert.ok(easignore.includes('credencial.json'));
  assert.ok(easignore.includes('credentials.json'));
  assert.ok(easignore.includes('*.keystore'));
  assert.ok(easignore.includes('!android/app/debug.keystore'));
  assert.ok(easignore.indexOf('*.keystore') < easignore.indexOf('!android/app/debug.keystore'));

  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
  assert.equal(pkg.scripts['build:apk'], 'node scripts/build_and_upload_apk.js');
  assert.equal(pkg.scripts['build:apk:local'], 'node scripts/build_and_upload_apk.js --local');
  assert.equal(pkg.scripts['build:apk:clean'], 'node scripts/build_and_upload_apk.js --cleanup-only');

  const buildGradle = fs.readFileSync(path.join(rootDir, 'android', 'app', 'build.gradle'), 'utf8');
  assert.ok(buildGradle.includes('ORDO_UPLOAD_STORE_FILE'));
  assert.ok(buildGradle.includes('ORDO_UPLOAD_STORE_PASSWORD'));
  assert.ok(buildGradle.includes('ORDO_UPLOAD_KEY_ALIAS'));
  assert.ok(buildGradle.includes('ORDO_UPLOAD_KEY_PASSWORD'));
  assert.ok(buildGradle.includes('hasReleaseSigning ? signingConfigs.release : signingConfigs.debug'));
});

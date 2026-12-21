import './setup';
import React from 'react';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { cleanup, renderWithProviders, fireClick } from './frontendTestUtils';
import { setMobilePlatform } from './setup';
import {
  isDesktopWebEnvironment,
  isRunningAsStandalonePwa,
  canTriggerNativePwaInstall,
  triggerPwaInstallPrompt,
  downloadTextFileOnWeb,
  pickJsonFileOnWeb,
} from '../src/utils/desktopPwa';
import { UpdateCheckerService } from '../src/services/updates/UpdateCheckerService';
import { UpdateNotificationModal } from '../src/components/UpdateNotificationModal';
import { UserProfileModal } from '../src/components/UserProfileModal';

describe('Desktop PC & PWA Support (SOL-MEL-001)', () => {
  const rootDir = process.cwd();
  const originalMatchMedia = (globalThis.window as any)?.matchMedia;
  const originalCreateObjectURL = globalThis.URL?.createObjectURL;
  const originalRevokeObjectURL = globalThis.URL?.revokeObjectURL;
  const originalCaches = (globalThis as any).caches;
  const originalServiceWorker = (globalThis.navigator as any)?.serviceWorker;

  beforeEach(async () => {
    await cleanup();
    setMobilePlatform('web');
    if (typeof globalThis.window !== 'undefined') {
      (globalThis.window as any).__ordoDeferredPwaPrompt = null;
    }
  });

  afterEach(async () => {
    await cleanup();
    setMobilePlatform('web');
    if (typeof globalThis.window !== 'undefined') {
      (globalThis.window as any).__ordoDeferredPwaPrompt = null;
      (globalThis.window as any).matchMedia = originalMatchMedia;
    }
    if (globalThis.URL) {
      globalThis.URL.createObjectURL = originalCreateObjectURL;
      globalThis.URL.revokeObjectURL = originalRevokeObjectURL;
    }
    (globalThis as any).caches = originalCaches;
    if (typeof globalThis.navigator !== 'undefined') {
      try {
        Object.defineProperty(globalThis.navigator, 'serviceWorker', {
          value: originalServiceWorker,
          configurable: true,
        });
      } catch {}
    }
  });

  it('deve possuir public/index.html, public/manifest.json válido com dimensões exatas e Service Worker offline (public/sw.js)', () => {
    const indexHtmlPath = path.join(rootDir, 'public', 'index.html');
    const manifestPath = path.join(rootDir, 'public', 'manifest.json');
    const swPath = path.join(rootDir, 'public', 'sw.js');
    const faviconPath = path.join(rootDir, 'public', 'favicon.png');
    const icon512Path = path.join(rootDir, 'public', 'icon-512.png');
    const iconPath = path.join(rootDir, 'public', 'icon.png');

    assert.ok(fs.existsSync(indexHtmlPath), 'public/index.html deve existir para o template single-page do Expo');
    assert.ok(fs.existsSync(manifestPath), 'public/manifest.json deve existir');
    assert.ok(fs.existsSync(swPath), 'public/sw.js deve existir');
    assert.ok(fs.existsSync(faviconPath), 'public/favicon.png deve existir');
    assert.ok(fs.existsSync(icon512Path), 'public/icon-512.png deve existir');
    assert.ok(fs.existsSync(iconPath), 'public/icon.png deve existir');

    const indexHtml = fs.readFileSync(indexHtmlPath, 'utf8');
    assert.ok(indexHtml.includes('href="/manifest.json"'));
    assert.ok(indexHtml.includes('beforeinstallprompt'));
    assert.ok(indexHtml.includes("serviceWorker.register('/sw.js')"));
    assert.ok(indexHtml.includes('%WEB_TITLE%'));

    const readPngDims = (file: string) => {
      const buf = fs.readFileSync(file);
      return `${buf.readUInt32BE(16)}x${buf.readUInt32BE(20)}`;
    };
    assert.equal(readPngDims(faviconPath), '192x192');
    assert.equal(readPngDims(icon512Path), '512x512');
    assert.equal(readPngDims(iconPath), '1024x1024');

    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    assert.equal(manifest.display, 'standalone');
    assert.equal(manifest.theme_color, '#0A0A0C');
    assert.equal(manifest.background_color, '#0A0A0C');
    assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 3);
    assert.ok(manifest.icons.some((i: any) => i.src === '/favicon.png' && i.sizes === '192x192' && i.purpose === 'any'));
    assert.ok(manifest.icons.some((i: any) => i.src === '/icon-512.png' && i.sizes === '512x512' && i.purpose === 'any'));
    assert.ok(manifest.icons.some((i: any) => i.src === '/icon-512.png' && i.sizes === '512x512' && i.purpose === 'maskable'));
    assert.ok(manifest.icons.some((i: any) => i.src === '/icon.png' && i.sizes === '1024x1024'));

    const swContent = fs.readFileSync(swPath, 'utf8');
    assert.ok(swContent.includes('SKIP_WAITING'));
    assert.ok(swContent.includes('/manifest.json'));
    assert.ok(swContent.includes('/icon-512.png'));
    assert.ok(swContent.includes('/pdfs/'), 'SW deve ignorar PDFs gigantes armazenados no IndexedDB');
  });

  it('deve configurar tags PWA no src/app/+html.tsx e expo.web standalone no app.json sem afetar Android', () => {
    const htmlContent = fs.readFileSync(path.join(rootDir, 'src', 'app', '+html.tsx'), 'utf8');
    assert.ok(htmlContent.includes('href="/manifest.json"'));
    assert.ok(htmlContent.includes('href="/favicon.png"'));
    assert.ok(htmlContent.includes('beforeinstallprompt'));
    assert.ok(htmlContent.includes("serviceWorker.register('/sw.js')"));

    const appJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'app.json'), 'utf8'));
    assert.equal(appJson.expo.web.display, 'standalone');
    assert.equal(appJson.expo.web.themeColor, '#0A0A0C');
    assert.equal(appJson.expo.web.output, 'single');
    assert.equal(appJson.expo.android.package, 'com.ordemparanormal.ordo');

    const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
    assert.ok(pkg.scripts['build:web']);
    assert.ok(pkg.scripts['build:pc']);

    const releaseScript = fs.readFileSync(path.join(rootDir, 'scripts', 'create_release.js'), 'utf8');
    assert.ok(releaseScript.includes('Instalação e Uso no PC'));
  });

  it('deve blindar utilitários Desktop PWA no runtime mobile Android/Hermes', async () => {
    setMobilePlatform('android');

    assert.equal(isDesktopWebEnvironment(), false);
    assert.equal(isRunningAsStandalonePwa(), false);
    assert.equal(canTriggerNativePwaInstall(), false);
    assert.equal(downloadTextFileOnWeb('backup.json', '{}'), false);
    assert.equal(await pickJsonFileOnWeb(), null);

    const promptRes = await triggerPwaInstallPrompt();
    assert.equal(promptRes.outcome, 'manual_instructions');
  });

  it('deve disparar instalador PWA nativo e download de arquivo .json no PC/Web', async () => {
    setMobilePlatform('web');
    assert.equal(isDesktopWebEnvironment(), true);

    let prompted = false;
    (globalThis.window as any).__ordoDeferredPwaPrompt = {
      prompt: async () => {
        prompted = true;
      },
      userChoice: Promise.resolve({ outcome: 'accepted', platform: 'web' }),
    };

    assert.equal(canTriggerNativePwaInstall(), true);
    const installRes = await triggerPwaInstallPrompt();
    assert.equal(prompted, true);
    assert.equal(installRes.outcome, 'accepted');
    assert.equal(canTriggerNativePwaInstall(), false);

    // Simula modo já instalado em janela standalone
    (globalThis.window as any).matchMedia = (q: string) => ({
      matches: q.includes('standalone'),
      media: q,
      addListener: () => {},
      removeListener: () => {},
    });
    assert.equal(isRunningAsStandalonePwa(), true);
    const alreadyRes = await triggerPwaInstallPrompt();
    assert.equal(alreadyRes.outcome, 'already_installed');

    // Simula download de backup .json no PC
    let createdBlobUrl = '';
    globalThis.URL.createObjectURL = () => {
      createdBlobUrl = 'blob:http://localhost:8081/ordo-backup';
      return createdBlobUrl;
    };
    globalThis.URL.revokeObjectURL = () => {};

    const downloaded = downloadTextFileOnWeb('ordo_backup.json', '{"version":1}');
    assert.equal(downloaded, true);
    assert.ok(createdBlobUrl.startsWith('blob:'));
  });

  it('UpdateCheckerService.applyWebOrDesktopUpdate deve ativar Service Worker pendente e limpar cache PWA no Web', async () => {
    const checker = new UpdateCheckerService();
    let skipWaitingSent = false;
    let deletedCacheKey = '';

    setMobilePlatform('web');
    Object.defineProperty(globalThis.navigator, 'serviceWorker', {
      value: {
        getRegistration: async () => ({
          update: async () => {},
          waiting: {
            postMessage: (msg: any) => {
              if (msg?.type === 'SKIP_WAITING') skipWaitingSent = true;
            },
          },
        }),
      },
      configurable: true,
    });
    (globalThis as any).caches = {
      keys: async () => ['ordo-companion-pwa-v1', 'unrelated-cache'],
      delete: async (key: string) => {
        deletedCacheKey = key;
        return true;
      },
    };

    const result = await checker.applyWebOrDesktopUpdate('https://github.com/Lecrepus17/OrdoCompanion/releases/latest');
    assert.equal(typeof result, 'boolean');
    assert.equal(skipWaitingSent, true);
    assert.equal(deletedCacheKey, 'ordo-companion-pwa-v1');
  });

  it('UpdateNotificationModal deve ser suprimido na Web (Platform.OS === "web") e exibido normalmente no Android', async () => {
    const checker = new UpdateCheckerService();
    assert.equal(checker.shouldAutoPromptForUpdates('web'), false);
    assert.equal(checker.shouldAutoPromptForUpdates('android'), true);
    assert.equal(checker.shouldAutoPromptForUpdates('ios'), true);

    const mockInfo = {
      hasUpdate: true,
      currentVersion: '1.7.0-beta.1',
      latestVersion: '1.7.0-beta.2',
      releaseName: 'Ordo Companion v1.7.0-beta.2',
      changelog: ['Suporte oficial a aplicativo para PC (PWA)'],
      downloadUrl: 'https://github.com/Lecrepus17/OrdoCompanion/releases/latest',
      apkUrl: 'https://github.com/Lecrepus17/OrdoCompanion/releases/download/v1.7.0-beta.2/OrdoCompanion.apk',
      isMandatory: false,
      isDismissed: false,
    };

    const webRender = await renderWithProviders(
      React.createElement(UpdateNotificationModal, {
        visible: true,
        updateInfo: mockInfo,
        onDismiss: () => {},
      })
    );
    assert.equal(webRender.queryByText(/NOVA VERSÃO DISPONÍVEL/i), null);

    await cleanup();

    const androidRender = await renderWithProviders(
      React.createElement(UpdateNotificationModal, {
        visible: true,
        updateInfo: mockInfo,
        onDismiss: () => {},
      }),
      { mobile: 'android' }
    );
    assert.ok(androidRender.getByText(/NOVA VERSÃO DISPONÍVEL/i));
    assert.ok(androidRender.getByText(/Baixar Nova Versão \(APK\)/i));
  });

  it('UserProfileModal deve oferecer instalação PWA e backup .json no PC/Web, e card informativo no Android', async () => {
    const webIdentity = await renderWithProviders(
      React.createElement(UserProfileModal, {
        visible: true,
        onClose: () => {},
        initialTab: 'identidade',
      })
    );
    const installBtn = webIdentity.getByTestId('profile-install-pc-pwa-btn');
    assert.ok(installBtn);
    await fireClick(installBtn);

    await cleanup();

    const webCloud = await renderWithProviders(
      React.createElement(UserProfileModal, {
        visible: true,
        onClose: () => {},
        initialTab: 'nuvem',
      })
    );
    assert.ok(webCloud.getByTestId('backup-download-json-pc-btn'));
    assert.ok(webCloud.getByTestId('backup-upload-json-pc-btn'));

    await cleanup();

    const androidIdentity = await renderWithProviders(
      React.createElement(UserProfileModal, {
        visible: true,
        onClose: () => {},
        initialTab: 'identidade',
      }),
      { mobile: 'android' }
    );
    assert.equal(androidIdentity.queryByTestId('profile-install-pc-pwa-btn'), null);
    assert.ok(androidIdentity.getByTestId('profile-pc-pwa-info-card'));
  });

  it('deve registrar especialista web-desktop-guardian e UI/UX multiplataforma nas skills, GEMINI.md e SSOT', () => {
    const webSkillPath = path.join(rootDir, '.agents', 'skills', 'web-desktop-audit', 'SKILL.md');
    const uiSkillPath = path.join(rootDir, '.agents', 'skills', 'mobile-ui-audit', 'SKILL.md');
    const geminiPath = path.join(rootDir, 'GEMINI.md');
    const triagePath = path.join(rootDir, 'data', 'request_triage_questions.json');

    assert.ok(fs.existsSync(webSkillPath), 'Skill web-desktop-audit deve existir');
    assert.ok(fs.existsSync(uiSkillPath), 'Skill mobile-ui-audit deve existir');

    const webSkill = fs.readFileSync(webSkillPath, 'utf8');
    assert.ok(webSkill.includes('name: web-desktop-audit'));
    assert.ok(webSkill.includes('public/manifest.json'));
    assert.ok(webSkill.includes('public/sw.js'));
    assert.ok(webSkill.includes('build:pc'));

    const uiSkill = fs.readFileSync(uiSkillPath, 'utf8');
    assert.ok(uiSkill.includes('name: mobile-ui-audit'));
    assert.ok(uiSkill.includes('360px'));
    assert.ok(uiSkill.includes('1024px'));
    assert.ok(uiSkill.includes('Tema Claro'));

    const gemini = fs.readFileSync(geminiPath, 'utf8');
    assert.ok(gemini.includes('web-desktop-guardian'));
    assert.ok(gemini.includes('web-desktop-audit'));
    assert.ok(gemini.includes('mobile-ui-expert'));

    const triage = JSON.parse(fs.readFileSync(triagePath, 'utf8'));
    const specialistIds = triage.specialists.map((s: any) => s.id);
    assert.ok(specialistIds.includes('web-desktop-guardian'));
    assert.ok(specialistIds.includes('mobile-ui-expert'));
    const uiSpec = triage.specialists.find((s: any) => s.id === 'mobile-ui-expert');
    assert.ok(uiSpec.label.includes('PC'));
  });

  it('scripts/build_web_pc.js deve remover dist/pdfs/ e validar artefatos obrigatórios PWA/OAuth', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { sanitizeDistForHosting, verifyWebDistArtifacts } = require('../scripts/build_web_pc.js');
    const tmpDist = fs.mkdtempSync(path.join(os.tmpdir(), 'ordo_dist_test_'));

    try {
      fs.mkdirSync(path.join(tmpDist, 'pdfs'), { recursive: true });
      fs.writeFileSync(path.join(tmpDist, 'pdfs', 'fake.pdf'), 'PDF');
      fs.mkdirSync(path.join(tmpDist, 'oauthredirect'), { recursive: true });

      fs.writeFileSync(
        path.join(tmpDist, 'index.html'),
        '<link rel="manifest" href="/manifest.json" /><script>beforeinstallprompt;serviceWorker.register("/sw.js")</script>'
      );
      fs.writeFileSync(path.join(tmpDist, 'manifest.json'), '{}');
      fs.writeFileSync(path.join(tmpDist, 'sw.js'), '');
      fs.writeFileSync(path.join(tmpDist, 'favicon.png'), '');
      fs.writeFileSync(path.join(tmpDist, 'icon-512.png'), '');
      fs.writeFileSync(path.join(tmpDist, 'icon.png'), '');
      fs.writeFileSync(path.join(tmpDist, 'og-image.png'), '');
      fs.writeFileSync(path.join(tmpDist, 'oauthredirect.html'), '<html></html>');
      fs.writeFileSync(path.join(tmpDist, 'oauthredirect', 'index.html'), '<html></html>');

      const sanitized = sanitizeDistForHosting(tmpDist);
      assert.equal(sanitized.removedPdfsDir, true);
      assert.equal(fs.existsSync(path.join(tmpDist, 'pdfs')), false);

      const okRes = verifyWebDistArtifacts(tmpDist);
      assert.equal(okRes.ok, true);
      assert.deepEqual(okRes.missing, []);
      assert.deepEqual(okRes.invalid, []);

      fs.unlinkSync(path.join(tmpDist, 'oauthredirect.html'));
      fs.unlinkSync(path.join(tmpDist, 'manifest.json'));
      const failRes = verifyWebDistArtifacts(tmpDist);
      assert.equal(failRes.ok, false);
      assert.ok(failRes.missing.includes('oauthredirect.html'));
      assert.ok(failRes.missing.includes('manifest.json'));
    } finally {
      fs.rmSync(tmpDist, { recursive: true, force: true });
    }
  });

  it('scripts/build_web_pc.js deve bloquear --deploy combinado com --include-local-pdfs e public/index.html deve declarar theme-color', () => {
    const res = spawnSync(
      process.execPath,
      [path.join(rootDir, 'scripts', 'build_web_pc.js'), '--deploy', '--include-local-pdfs'],
      { cwd: rootDir, encoding: 'utf8' }
    );
    assert.notEqual(res.status, 0);
    assert.match(res.stderr + res.stdout, /include-local-pdfs/i);

    const indexHtml = fs.readFileSync(path.join(rootDir, 'public', 'index.html'), 'utf8');
    assert.match(indexHtml, /<meta\s+name="theme-color"/i);
    assert.match(indexHtml, /<meta\s+name="description"/i);
    assert.match(indexHtml, /property="og:title"/i);
    assert.match(indexHtml, /property="og:description"/i);
    assert.match(indexHtml, /property="og:image"/i);
    assert.match(indexHtml, /name="twitter:card"/i);

    const plusHtml = fs.readFileSync(path.join(rootDir, 'src', 'app', '+html.tsx'), 'utf8');
    assert.match(plusHtml, /name="description"/i);
    assert.match(plusHtml, /property="og:title"/i);
    assert.match(plusHtml, /property="og:description"/i);
    assert.match(plusHtml, /property="og:image"/i);
    assert.match(plusHtml, /name="twitter:card"/i);

    const ogImgPath = path.join(rootDir, 'public', 'og-image.png');
    assert.ok(fs.existsSync(ogImgPath), 'public/og-image.png deve existir');
    const ogBuf = fs.readFileSync(ogImgPath);
    assert.equal(`${ogBuf.readUInt32BE(16)}x${ogBuf.readUInt32BE(20)}`, '1200x630');
  });

  it('deve validar todos os assets de identidade visual do Lote 8 (SOL-MEL-011) para Expo, Web/PWA, Android e vídeo', () => {
    const readPngDims = (relPath: string) => {
      const fullPath = path.join(rootDir, relPath);
      assert.ok(fs.existsSync(fullPath), `${relPath} deve existir`);
      const buf = fs.readFileSync(fullPath);
      return `${buf.readUInt32BE(16)}x${buf.readUInt32BE(20)}`;
    };

    // Assets Expo / App e Vídeo
    assert.equal(readPngDims('assets/icon.png'), '1024x1024');
    assert.equal(readPngDims('assets/adaptive-icon.png'), '1024x1024');
    assert.equal(readPngDims('assets/splash-icon.png'), '512x512');
    assert.equal(readPngDims('assets/favicon.png'), '192x192');
    assert.equal(readPngDims('assets/banner.png'), '1024x576');
    assert.equal(readPngDims('video/public/icon.png'), '1024x1024');
    assert.equal(readPngDims('video/public/banner.png'), '1024x576');

    // Splash logos nativos Android (mdpi -> xxxhdpi)
    const androidSplashDims: Array<[string, string]> = [
      ['mdpi', '288x288'],
      ['hdpi', '432x432'],
      ['xhdpi', '576x576'],
      ['xxhdpi', '864x864'],
      ['xxxhdpi', '1152x1152'],
    ];
    for (const [density, expectedDim] of androidSplashDims) {
      assert.equal(
        readPngDims(`android/app/src/main/res/drawable-${density}/splashscreen_logo.png`),
        expectedDim
      );
    }

    // Mipmaps WebP nativos Android (15 arquivos)
    for (const density of ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi']) {
      for (const variant of ['ic_launcher.webp', 'ic_launcher_round.webp', 'ic_launcher_foreground.webp']) {
        const relPath = `android/app/src/main/res/mipmap-${density}/${variant}`;
        const fullPath = path.join(rootDir, relPath);
        assert.ok(fs.existsSync(fullPath), `${relPath} deve existir`);
        const header = fs.readFileSync(fullPath).subarray(0, 12);
        assert.equal(header.subarray(0, 4).toString('ascii'), 'RIFF', `${relPath} deve ter header RIFF`);
        assert.equal(header.subarray(8, 12).toString('ascii'), 'WEBP', `${relPath} deve ter assinatura WEBP`);
      }
    }

    // Cores unificadas #0A0A0C no Android colors.xml e app.json
    const colorsXml = fs.readFileSync(
      path.join(rootDir, 'android', 'app', 'src', 'main', 'res', 'values', 'colors.xml'),
      'utf8'
    );
    assert.ok(colorsXml.includes('<color name="splashscreen_background">#0A0A0C</color>'));
    assert.ok(colorsXml.includes('<color name="iconBackground">#0A0A0C</color>'));

    const appJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'app.json'), 'utf8'));
    assert.equal(appJson.expo.splash.backgroundColor, '#0A0A0C');
    assert.equal(appJson.expo.android.adaptiveIcon.backgroundColor, '#0A0A0C');

    // README, Service Worker v3 e UserProfileModal atualizados
    const readme = fs.readFileSync(path.join(rootDir, 'README.md'), 'utf8');
    assert.ok(readme.includes('assets/banner.png'));

    const sw = fs.readFileSync(path.join(rootDir, 'public', 'sw.js'), 'utf8');
    assert.ok(sw.includes("CACHE_NAME = 'ordo-companion-pwa-v3'"));

    const userProfile = fs.readFileSync(path.join(rootDir, 'src', 'components', 'UserProfileModal.tsx'), 'utf8');
    assert.ok(userProfile.includes("require('../../assets/icon.png')"));
  });

  it('scripts/build_web_pc.js deve isolar variáveis sensíveis via allowlist + EXPO_NO_DOTENV e detectar segredos em dist/', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { buildExportEnv, scanWebDistForLeakedSecrets } = require('../scripts/build_web_pc.js');
    const sensitiveKeys = [
      'EXPO_PUBLIC_DEFAULT_GEMINI_API_KEY',
      'EXPO_PUBLIC_DEFAULT_GROQ_API_KEY',
      'EXPO_PUBLIC_MASTER_PASSWORD',
      'EXPO_PUBLIC_GDRIVE_BOOKS_FOLDER_URL',
      'EXPO_PUBLIC_SUPPORT_DISCORD_WEBHOOK_URL',
    ];
    const saved: Record<string, string | undefined> = {};
    for (const k of sensitiveKeys) {
      saved[k] = process.env[k];
      process.env[k] = 'should-be-stripped';
    }
    try {
      const env = buildExportEnv();
      assert.equal(env.EXPO_NO_DOTENV, '1');
      for (const k of sensitiveKeys) {
        assert.equal(env[k], undefined, `${k} não deve vazar para o export Web`);
      }
      assert.ok(env.EXPO_PUBLIC_SUPABASE_URL, 'EXPO_PUBLIC_SUPABASE_URL deve ser preservada');
      assert.ok(env.EXPO_PUBLIC_SUPPORT_PROXY_URL, 'EXPO_PUBLIC_SUPPORT_PROXY_URL deve ser preservada');
    } finally {
      for (const k of sensitiveKeys) {
        if (saved[k] === undefined) delete process.env[k];
        else process.env[k] = saved[k];
      }
    }

    const tmpDist = fs.mkdtempSync(path.join(os.tmpdir(), 'ordo_scan_test_'));
    try {
      const jsDir = path.join(tmpDist, '_expo', 'static', 'js', 'web');
      fs.mkdirSync(jsDir, { recursive: true });
      fs.writeFileSync(path.join(tmpDist, 'index.html'), '<html></html>');
      fs.writeFileSync(
        path.join(jsDir, 'clean.js'),
        "const prefix = 'obf:v1:'; export { prefix };"
      );
      assert.equal(scanWebDistForLeakedSecrets(tmpDist).ok, true);

      const cases: Array<[string, string]> = [
        ['obf.js', "const k = 'obf:v1:HxMFQL3x+MhWF2Fj+fzC0AkwBVwmxbLV';"],
        ['drive.js', "const u = 'https://drive.google.com/drive/folders/1OL9QXvphFLto-dPf';"],
        ['gemini.js', "const g = 'AIzaSyFakeKeyValue123456789012345';"],
        ['groq.js', "const q = 'gsk_FakeGroqKeyValue123456789012345';"],
        ['webhook.js', "const w = 'https://discord.com/api/webhooks/123456789/abcdefghijkl';"],
      ];
      for (const [name, code] of cases) {
        const file = path.join(jsDir, name);
        fs.writeFileSync(file, code);
        const res = scanWebDistForLeakedSecrets(tmpDist);
        assert.equal(res.ok, false, `Scanner deve detectar vazamento em ${name}`);
        fs.unlinkSync(file);
      }
    } finally {
      fs.rmSync(tmpDist, { recursive: true, force: true });
    }
  });
});

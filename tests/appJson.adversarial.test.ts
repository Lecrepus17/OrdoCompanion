import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('ADVERSARIAL CHALLENGE — app.json syntax, structure & Android APK configurations', async (t) => {
  const appJsonPath = path.resolve(__dirname, '../app.json');

  await t.test('1. app.json deve existir e ser um JSON sintaticamente estrito', () => {
    assert.ok(fs.existsSync(appJsonPath), 'app.json deve existir na raiz do projeto');
    const rawContent = fs.readFileSync(appJsonPath, 'utf-8');
    assert.doesNotThrow(() => JSON.parse(rawContent), 'app.json deve ser um JSON válido');
  });

  await t.test('2. Bloco "android" deve possuir as configurações de APK críticas (Cleartext & Internet)', () => {
    const rawContent = fs.readFileSync(appJsonPath, 'utf-8');
    const config = JSON.parse(rawContent);

    assert.ok(config.expo, 'Campo raiz "expo" deve existir');
    assert.ok(config.expo.android, 'Objeto "expo.android" deve existir');

    const android = config.expo.android;
    assert.equal(android.package, 'com.ordemparanormal.ordo', 'Pacote Android deve ser com.ordemparanormal.ordo');
    assert.equal(typeof android.versionCode, 'number', 'versionCode deve ser numérico');
    assert.ok(android.versionCode >= 1, 'versionCode deve ser >= 1');

    // Validação estrita de hardening de produção (Lote 2 / OWASP MASVS-NETWORK)
    assert.equal(
      android.usesCleartextTraffic,
      false,
      'android.usesCleartextTraffic DEVE ser false em produção (cleartext liberado apenas em loopback via network_security_config.xml)'
    );
    assert.equal(
      android.allowBackup,
      false,
      'android.allowBackup DEVE ser false para impedir extração via adb backup'
    );

    const nscPath = path.resolve(
      __dirname,
      '../android/app/src/main/res/xml/network_security_config.xml'
    );
    assert.ok(fs.existsSync(nscPath), 'network_security_config.xml deve existir no Android');
    const nscContent = fs.readFileSync(nscPath, 'utf-8');
    assert.ok(
      nscContent.includes('<base-config cleartextTrafficPermitted="false">'),
      'network_security_config.xml deve bloquear cleartext por padrão'
    );
    assert.ok(
      nscContent.includes('>localhost<') && nscContent.includes('>127.0.0.1<'),
      'network_security_config.xml deve liberar loopback local para Ollama/Metro'
    );

    const manifestPath = path.resolve(
      __dirname,
      '../android/app/src/main/AndroidManifest.xml'
    );
    const manifestContent = fs.readFileSync(manifestPath, 'utf-8');
    assert.ok(
      !manifestContent.includes('SYSTEM_ALERT_WINDOW'),
      'Manifest principal não deve declarar SYSTEM_ALERT_WINDOW'
    );
    assert.ok(
      manifestContent.includes('android:allowBackup="false"') &&
        manifestContent.includes('android:usesCleartextTraffic="false"') &&
        manifestContent.includes('android:networkSecurityConfig="@xml/network_security_config"'),
      'AndroidManifest.xml deve aplicar allowBackup=false, usesCleartextTraffic=false e networkSecurityConfig'
    );

    // Validação estrita de permissões de rede
    assert.ok(Array.isArray(android.permissions), 'android.permissions deve ser uma lista de strings');
    assert.ok(
      android.permissions.includes('android.permission.INTERNET'),
      'android.permissions deve conter android.permission.INTERNET'
    );
  });

  await t.test('3. Plugins, esquema e arquitetura devem estar consistentes com Expo 58 e Android', () => {
    const rawContent = fs.readFileSync(appJsonPath, 'utf-8');
    const config = JSON.parse(rawContent);
    const expo = config.expo;

    assert.equal(expo.slug, 'ordo-companion');
    assert.equal(expo.scheme, 'com.ordemparanormal.ordo');
    assert.equal(
      expo.androidNavigationBar,
      undefined,
      'androidNavigationBar raiz depreciado não deve existir em app.json'
    );
    assert.equal(
      expo.userInterfaceStyle,
      'automatic',
      'userInterfaceStyle deve ser automatic para suportar temas claros/escuros com expo-system-ui'
    );
    assert.ok(Array.isArray(expo.plugins), 'expo.plugins deve ser array');
    assert.ok(expo.plugins.includes('expo-router'), 'expo.plugins deve incluir expo-router');
    assert.ok(expo.plugins.includes('expo-secure-store'), 'expo.plugins deve incluir expo-secure-store');
    assert.ok(expo.plugins.includes('expo-sharing'), 'expo.plugins deve incluir expo-sharing');
    assert.ok(expo.plugins.includes('expo-system-ui'), 'expo.plugins deve incluir expo-system-ui');

    const navBarPlugin = expo.plugins.find(
      (entry: unknown) => Array.isArray(entry) && entry[0] === 'expo-navigation-bar'
    );
    assert.ok(navBarPlugin, 'expo.plugins deve incluir o plugin expo-navigation-bar');
    assert.deepEqual(navBarPlugin, ['expo-navigation-bar', { style: 'light' }]);

    const pkgPath = path.resolve(__dirname, '../package.json');
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
    assert.ok(pkg.dependencies['expo-navigation-bar'], 'package.json deve depender de expo-navigation-bar');
    assert.ok(pkg.dependencies['expo-system-ui'], 'package.json deve depender de expo-system-ui');
  });
});

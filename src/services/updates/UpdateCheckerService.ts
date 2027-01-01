import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Linking, Platform } from 'react-native';
import {
  GitHubReleaseResponse,
  RemoteVersionManifest,
  UpdateCheckResult,
} from './types';

export const DISMISSED_UPDATE_VERSION_KEY = '@ordo_dismissed_update_version';
export const DISMISSED_UPDATE_TIME_KEY = '@ordo_dismissed_update_time';
export const LAST_UPDATE_CHECK_KEY = '@ordo_last_update_check_time';

export const DEFAULT_MANIFEST_URL =
  'https://raw.githubusercontent.com/Lecrepus17/OrdoCompanion/main/version.json';
export const GITHUB_RELEASES_API_URL =
  'https://api.github.com/repos/Lecrepus17/OrdoCompanion/releases/latest';
export const GITHUB_RELEASES_PAGE_URL =
  'https://github.com/Lecrepus17/OrdoCompanion/releases';
export const GITHUB_RELEASES_LATEST_URL =
  'https://github.com/Lecrepus17/OrdoCompanion/releases/latest';

/**
 * Compara duas versões semânticas (ex: '1.0.0' vs '1.1.0', 'v1.0.1' vs '1.0.0', '1.6.0-beta.2' vs '1.6.0-beta.1').
 * Retorna:
 *  - 1 se v1 > v2
 *  - -1 se v1 < v2
 *  - 0 se v1 == v2
 */
export function compareSemVer(v1: string, v2: string): number {
  const clean1 = (v1 || '').trim().replace(/^v/i, '').split('+')[0];
  const clean2 = (v2 || '').trim().replace(/^v/i, '').split('+')[0];

  const dashIdx1 = clean1.indexOf('-');
  const dashIdx2 = clean2.indexOf('-');
  const core1 = dashIdx1 >= 0 ? clean1.slice(0, dashIdx1) : clean1;
  const core2 = dashIdx2 >= 0 ? clean2.slice(0, dashIdx2) : clean2;
  const pre1 = dashIdx1 >= 0 ? clean1.slice(dashIdx1 + 1).trim() : '';
  const pre2 = dashIdx2 >= 0 ? clean2.slice(dashIdx2 + 1).trim() : '';

  const parts1 = core1.split('.').map((n) => parseInt(n, 10) || 0);
  const parts2 = core2.split('.').map((n) => parseInt(n, 10) || 0);

  const maxLength = Math.max(parts1.length, parts2.length, 3);

  for (let i = 0; i < maxLength; i++) {
    const num1 = parts1[i] ?? 0;
    const num2 = parts2[i] ?? 0;
    if (num1 > num2) return 1;
    if (num1 < num2) return -1;
  }

  // SemVer 2.0.0 §11.3: versão estável tem precedência sobre pré-release (ex.: 1.9.0 > 1.9.0-beta.3)
  if (!pre1 && pre2) return 1;
  if (pre1 && !pre2) return -1;

  // Compara sufixos de pré-lançamento quando ambos existem (ex: beta.2 > beta.1, rc.1 > beta.9)
  if (pre1 && pre2) {
    const preParts1 = pre1.split('.');
    const preParts2 = pre2.split('.');
    const maxPreLength = Math.max(preParts1.length, preParts2.length);

    for (let i = 0; i < maxPreLength; i++) {
      const seg1 = preParts1[i];
      const seg2 = preParts2[i];
      if (seg1 === undefined) return -1;
      if (seg2 === undefined) return 1;

      const isNum1 = /^\d+$/.test(seg1);
      const isNum2 = /^\d+$/.test(seg2);
      if (isNum1 && isNum2) {
        const n1 = Number(seg1);
        const n2 = Number(seg2);
        if (n1 > n2) return 1;
        if (n1 < n2) return -1;
      } else {
        const lower1 = seg1.toLowerCase();
        const lower2 = seg2.toLowerCase();
        if (lower1 > lower2) return 1;
        if (lower1 < lower2) return -1;
      }
    }
  }

  return 0;
}

/**
 * Formata changelog vindo como string simples ou markdown em lista de itens limpos.
 */
export function normalizeChangelog(changelog: string[] | string | undefined): string[] {
  if (!changelog) return [];
  if (Array.isArray(changelog)) {
    return changelog.map((item) => item.replace(/^[•\-\*]\s*/, '').trim()).filter(Boolean);
  }

  return changelog
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('##') && !line.startsWith('#'))
    .map((line) => line.replace(/^[•\-\*]\s*/, '').trim())
    .filter(Boolean);
}

export class UpdateCheckerService {
  private manifestUrl: string;
  private githubApiUrl: string;

  constructor(
    manifestUrl: string = DEFAULT_MANIFEST_URL,
    githubApiUrl: string = GITHUB_RELEASES_API_URL
  ) {
    this.manifestUrl = manifestUrl;
    this.githubApiUrl = githubApiUrl;
  }

  /**
   * Indica se a plataforma atual deve exibir avisos/modais de atualização remota (APK/Nativo).
   * Na Web (`Platform.OS === 'web'`), atualizações são entregues automaticamente pelo servidor/SW,
   * não fazendo sentido pedir atualização manual ao usuário.
   */
  public shouldAutoPromptForUpdates(platformOs: string = Platform.OS): boolean {
    return platformOs !== 'web';
  }

  /**
   * Obtém a versão instalada atualmente no aplicativo.
   */
  public getCurrentVersion(): string {
    const expoVersion = Constants.expoConfig?.version;
    return expoVersion || '1.0.0';
  }

  /**
   * Verifica se o usuário dispensou uma versão específica recentemente (dentro de 24 horas).
   */
  public async isUpdateDismissed(targetVersion: string): Promise<boolean> {
    try {
      const dismissedVersion = await AsyncStorage.getItem(DISMISSED_UPDATE_VERSION_KEY);
      if (dismissedVersion !== targetVersion) {
        return false;
      }

      const dismissedTimeStr = await AsyncStorage.getItem(DISMISSED_UPDATE_TIME_KEY);
      if (!dismissedTimeStr) return false;

      const dismissedTime = parseInt(dismissedTimeStr, 10);
      const now = Date.now();
      const twentyFourHoursMs = 24 * 60 * 60 * 1000;

      // Se passou mais de 24 horas, permite notificar novamente
      return now - dismissedTime < twentyFourHoursMs;
    } catch {
      return false;
    }
  }

  /**
   * Marca a versão como dispensada ("Lembrar mais tarde") pelo usuário.
   */
  public async dismissUpdate(targetVersion: string): Promise<void> {
    try {
      await AsyncStorage.setItem(DISMISSED_UPDATE_VERSION_KEY, targetVersion);
      await AsyncStorage.setItem(DISMISSED_UPDATE_TIME_KEY, Date.now().toString());
    } catch (e) {
      console.warn('[UpdateCheckerService] Erro ao salvar dispensa de versão:', e);
    }
  }

  /**
   * Limpa qualquer dispensa salva (útil para testes ou verificação manual).
   */
  public async clearDismissedUpdate(): Promise<void> {
    try {
      await AsyncStorage.removeItem(DISMISSED_UPDATE_VERSION_KEY);
      await AsyncStorage.removeItem(DISMISSED_UPDATE_TIME_KEY);
    } catch {}
  }

  /**
   * Consulta a fonte remota (version.json ou GitHub Releases API).
   */
  public async fetchRemoteManifest(): Promise<RemoteVersionManifest | null> {
    // 1. Tentar version.json primeiro (rápido, sem rate limit e com controle customizado)
    try {
      const response = await fetch(`${this.manifestUrl}?t=${Date.now()}`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });

      if (response.ok) {
        const data = (await response.json()) as RemoteVersionManifest;
        if (data && data.version) {
          return data;
        }
      }
    } catch (err) {
      // Falha silenciosa, segue para o fallback do GitHub
    }

    // 2. Fallback para API pública do GitHub Releases
    try {
      const ghResponse = await fetch(this.githubApiUrl, {
        method: 'GET',
        headers: {
          Accept: 'application/vnd.github.v3+json',
          'User-Agent': 'OrdoCompanion-App',
        },
      });

      if (ghResponse.ok) {
        const ghData = (await ghResponse.json()) as GitHubReleaseResponse;
        if (ghData && ghData.tag_name) {
          const apkAsset = ghData.assets?.find(
            (a) => a.name.endsWith('.apk') || a.browser_download_url.endsWith('.apk')
          );

          return {
            version: ghData.tag_name.replace(/^v/i, ''),
            releaseName: ghData.name || `Ordo Companion ${ghData.tag_name}`,
            releaseDate: ghData.published_at,
            downloadUrl: ghData.html_url,
            apkUrl: apkAsset ? apkAsset.browser_download_url : undefined,
            changelog: ghData.body || 'Atualização com melhorias e correções no aplicativo.',
            forceUpdate: false,
          };
        }
      }
    } catch (err) {
      // Dispositivo offline ou sem rede
    }

    return null;
  }

  /**
   * Executa a checagem completa de atualização.
   * @param forceCheck Se true, ignora se o usuário já dispensou e sempre retorna os dados da atualização.
   */
  public async checkForAppUpdate(forceCheck = false): Promise<UpdateCheckResult | null> {
    const currentVersion = this.getCurrentVersion();
    const manifest = await this.fetchRemoteManifest();

    if (!manifest || !manifest.version) {
      return null;
    }

    const hasNewerVersion = compareSemVer(manifest.version, currentVersion) > 0;
    const isMandatory = Boolean(
      manifest.forceUpdate ||
      (manifest.minVersion && compareSemVer(manifest.minVersion, currentVersion) > 0)
    );

    const isDismissed = !forceCheck && !isMandatory && (await this.isUpdateDismissed(manifest.version));

    // Grava timestamp da última checagem
    try {
      await AsyncStorage.setItem(LAST_UPDATE_CHECK_KEY, Date.now().toString());
    } catch {}

    const result: UpdateCheckResult = {
      hasUpdate: hasNewerVersion,
      currentVersion,
      latestVersion: manifest.version,
      releaseName: manifest.releaseName || `Versão ${manifest.version}`,
      releaseDate: manifest.releaseDate,
      changelog: normalizeChangelog(manifest.changelog),
      downloadUrl: manifest.downloadUrl,
      apkUrl: manifest.apkUrl,
      webUrl: manifest.webUrl,
      isMandatory,
      isDismissed,
    };

    return result;
  }

  /**
   * Sonda leve para verificar se uma URL está acessível (não retorna 404 nem falha de rede).
   */
  public async verifyUrlReachable(url: string, timeoutMs = 3000): Promise<boolean> {
    const trimmed = (url || '').trim();
    if (!trimmed || !trimmed.startsWith('http')) {
      return false;
    }

    try {
      if (typeof AbortController !== 'undefined') {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
        try {
          const response = await fetch(trimmed, {
            method: 'HEAD',
            signal: controller.signal,
          });
          clearTimeout(timeoutId);
          return response.ok || (response.status >= 200 && response.status < 400) || response.status === 405;
        } catch {
          clearTimeout(timeoutId);
          return false;
        }
      } else {
        const response = await fetch(trimmed, { method: 'HEAD' });
        return response.ok || (response.status >= 200 && response.status < 400) || response.status === 405;
      }
    } catch {
      return false;
    }
  }

  /**
   * Abre o link de download/release no navegador do usuário com fallback resiliente.
   * Se a URL for nula, vazia ou inacessível (404), redireciona para a página de releases.
   */
  public async openDownloadUrl(url?: string): Promise<boolean> {
    const candidateUrl = (url || '').trim();
    let targetUrl = candidateUrl || GITHUB_RELEASES_PAGE_URL;

    // Se uma URL específica foi informada e não é a página geral de releases, verifica acessibilidade
    if (candidateUrl && candidateUrl !== GITHUB_RELEASES_PAGE_URL) {
      try {
        const isReachable = await this.verifyUrlReachable(candidateUrl);
        if (!isReachable) {
          console.warn(
            `[UpdateCheckerService] URL de download inacessível (404/offline): ${candidateUrl}. Acionando fallback para ${GITHUB_RELEASES_PAGE_URL}`
          );
          targetUrl = GITHUB_RELEASES_PAGE_URL;
        }
      } catch {
        targetUrl = GITHUB_RELEASES_PAGE_URL;
      }
    }

    try {
      const supported = await Linking.canOpenURL(targetUrl);
      if (supported) {
        await Linking.openURL(targetUrl);
        return true;
      }
      if (targetUrl !== GITHUB_RELEASES_PAGE_URL) {
        await Linking.openURL(GITHUB_RELEASES_PAGE_URL);
        return true;
      }
      return false;
    } catch (error) {
      console.warn('[UpdateCheckerService] Erro ao abrir URL de atualização:', error);
      try {
        if (targetUrl !== GITHUB_RELEASES_PAGE_URL) {
          await Linking.openURL(GITHUB_RELEASES_PAGE_URL);
          return true;
        }
      } catch {
        return false;
      }
      return false;
    }
  }

  /**
   * Abre download do APK de forma resiliente, tentando o APK direto, o link do release e finalmente a página de releases.
   */
  public async openResilientApkDownload(apkUrl?: string, downloadUrl?: string): Promise<boolean> {
    if (apkUrl?.trim()) {
      const isReachable = await this.verifyUrlReachable(apkUrl.trim());
      if (isReachable) {
        return this.openDownloadUrl(apkUrl.trim());
      }
    }
    if (downloadUrl?.trim()) {
      return this.openDownloadUrl(downloadUrl.trim());
    }
    return this.openDownloadUrl(GITHUB_RELEASES_PAGE_URL);
  }

  /**
   * Aplica atualização no ambiente PC / Web PWA (Service Worker SKIP_WAITING + limpeza de cache + recarregamento).
   * Fora do ambiente Web (Android/iOS), faz fallback seguro para abrir a URL da release.
   */
  public async applyWebOrDesktopUpdate(downloadUrl?: string): Promise<boolean> {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      try {
        if (typeof navigator !== 'undefined' && navigator.serviceWorker?.getRegistration) {
          const registration = await navigator.serviceWorker.getRegistration();
          if (registration) {
            await registration.update().catch(() => {});
            if (registration.waiting) {
              registration.waiting.postMessage({ type: 'SKIP_WAITING' });
            }
          }
        }
      } catch {}

      try {
        if (typeof caches !== 'undefined' && typeof caches.keys === 'function') {
          const cacheKeys = await caches.keys();
          await Promise.all(
            cacheKeys
              .filter((key) => key.startsWith('ordo-companion-pwa-'))
              .map((key) => caches.delete(key))
          );
        }
      } catch {}

      try {
        if (window.location && typeof window.location.reload === 'function') {
          window.location.reload();
          return true;
        }
      } catch {}
    }

    return this.openDownloadUrl(downloadUrl || GITHUB_RELEASES_PAGE_URL);
  }
}

export const updateCheckerService = new UpdateCheckerService();

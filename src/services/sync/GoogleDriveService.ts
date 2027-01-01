import AsyncStorage from '@react-native-async-storage/async-storage';
import * as WebBrowser from 'expo-web-browser';
import * as AuthSession from 'expo-auth-session';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { DriveFileInfo, SyncAuthState, UserDataBackupPayload } from './types';
import { downloadPdfToFile } from '../pdf/PdfCacheService';
import {
  SECURE_STORAGE_KEYS,
  deleteSecureItem,
  getSecureItem,
  setSecureItem,
} from '../../utils/secureStorage';

// Garante o fechamento do navegador in-app após autenticação OAuth
WebBrowser.maybeCompleteAuthSession();

const STORAGE_KEYS = {
  AUTH_STATE: '@ordem_paranormal:gdrive_auth_session_v2',
  CLIENT_ID: '@ordem_paranormal:google_client_id_v1',
  REMOTE_FILE_ID: '@ordem_paranormal:gdrive_remote_file_id_v1',
  REDIRECT_MODE: '@ordem_paranormal:google_redirect_mode_v1',
};

export type GoogleOAuthRedirectMode = 'custom_scheme' | 'reverse_client_id';

// Nome do arquivo protegido armazenado na pasta appDataFolder do Google Drive
export const BACKUP_FILE_NAME = 'ordem_paranormal_backup_v1.json';

// Escopos necessários: pasta oculta de dados do app e perfil do usuário
export const DRIVE_SCOPES = [
  'https://www.googleapis.com/auth/drive.appdata',
  'https://www.googleapis.com/auth/userinfo.profile',
  'https://www.googleapis.com/auth/userinfo.email',
];

const GOOGLE_DISCOVERY = {
  authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
  tokenEndpoint: 'https://oauth2.googleapis.com/token',
  revocationEndpoint: 'https://oauth2.googleapis.com/revoke',
};

// Client IDs padrão para Web e Mobile (podem ser sobrescritos por variáveis de ambiente ou pelo usuário)
const DEFAULT_CLIENT_ID_WEB =
  process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID_WEB ||
  process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID ||
  '556485656355-ef063m1qrjff7g3g6i1j8kriuh2l1i7i.apps.googleusercontent.com';

const DEFAULT_CLIENT_SECRET_WEB =
  process.env.EXPO_PUBLIC_GOOGLE_CLIENT_SECRET_WEB ||
  process.env.EXPO_PUBLIC_GOOGLE_CLIENT_SECRET ||
  '';

const DEFAULT_CLIENT_ID_MOBILE =
  process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID_ANDROID ||
  process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID_MOBILE ||
  '556485656355-grsjjk5ol3keimcnn905f5vrd7lk0jos.apps.googleusercontent.com';

const DEFAULT_OAUTH_BROKER_URL =
  process.env.EXPO_PUBLIC_GOOGLE_OAUTH_BROKER_URL ||
  (process.env.EXPO_PUBLIC_SUPABASE_URL
    ? `${process.env.EXPO_PUBLIC_SUPABASE_URL.replace(/\/+$/, '')}/functions/v1/google-oauth-broker`
    : 'https://avkzalgedowqyjejmtql.supabase.co/functions/v1/google-oauth-broker');

export const TOKEN_REFRESH_BUFFER_MS = 5 * 60 * 1000;
const MAX_REFRESH_TIMER_MS = 24 * 60 * 60 * 1000;

class OAuthRefreshError extends Error {
  public readonly permanent: boolean;
  constructor(message: string, permanent: boolean) {
    super(message);
    this.name = 'OAuthRefreshError';
    this.permanent = permanent;
  }
}

export class GoogleDriveService {
  private static instance: GoogleDriveService;
  private authState: SyncAuthState = { isAuthenticated: false };
  private customClientId: string = '';
  private redirectMode: GoogleOAuthRedirectMode = 'custom_scheme';
  private sessionHandle?: string;
  private refreshInFlight: Promise<string> | null = null;
  private proactiveRefreshTimer: ReturnType<typeof setTimeout> | null = null;
  private authStateListeners: Set<(state: SyncAuthState) => void> = new Set();
  private brokerAvailableCache: boolean | null = null;

  private constructor() {}

  public static getInstance(): GoogleDriveService {
    if (!GoogleDriveService.instance) {
      GoogleDriveService.instance = new GoogleDriveService();
    }
    return GoogleDriveService.instance;
  }

  public addAuthStateListener(listener: (state: SyncAuthState) => void): () => void {
    this.authStateListeners.add(listener);
    return () => this.authStateListeners.delete(listener);
  }

  private notifyAuthStateListeners(): void {
    const snapshot = this.getAuthState();
    for (const listener of this.authStateListeners) {
      try {
        listener(snapshot);
      } catch {}
    }
  }

  public disposeTimers(): void {
    if (this.proactiveRefreshTimer) {
      clearTimeout(this.proactiveRefreshTimer);
      this.proactiveRefreshTimer = null;
    }
  }

  public static isPermanentOAuthError(
    status?: number,
    errorCode?: string,
    message?: string
  ): boolean {
    const combined = `${errorCode || ''} ${message || ''}`.toLowerCase();
    if (
      combined.includes('invalid_grant') ||
      combined.includes('invalid_token') ||
      combined.includes('token_revoked') ||
      combined.includes('unauthorized_client') ||
      combined.includes('invalid_client')
    ) {
      return true;
    }
    if (status === 400 && combined.includes('expired or revoked')) {
      return true;
    }
    return false;
  }

  private getBrokerUrl(): string {
    return DEFAULT_OAUTH_BROKER_URL;
  }

  private async ensureBrokerAvailability(): Promise<boolean> {
    if (Platform.OS !== 'web' || this.hasCustomClientId()) return false;
    if (this.brokerAvailableCache !== null) return this.brokerAvailableCache;
    try {
      const res = await fetch(this.getBrokerUrl(), { method: 'GET' });
      if (!res.ok) return false;
      const data = await res.json();
      if (data && typeof data.configured === 'boolean') {
        this.brokerAvailableCache = data.configured;
        return data.configured;
      }
    } catch {}
    return false;
  }

  private probeBrokerAvailability(): void {
    if (Platform.OS !== 'web' || this.hasCustomClientId()) return;
    if (this.brokerAvailableCache !== null) return;
    const initCodeClient = (
      globalThis as unknown as {
        google?: { accounts?: { oauth2?: { initCodeClient?: unknown } } };
      }
    )?.google?.accounts?.oauth2?.initCodeClient;
    if (typeof initCodeClient !== 'function') return;
    void this.ensureBrokerAvailability();
  }

  /**
   * Inicializa o serviço carregando credenciais previamente salvas
   */
  public async initialize(): Promise<SyncAuthState> {
    this.disposeTimers();
    try {
      const [
        savedAuth,
        savedClientId,
        savedRedirectMode,
        secureAccessToken,
        secureRefreshToken,
        secureSessionHandle,
      ] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEYS.AUTH_STATE),
        AsyncStorage.getItem(STORAGE_KEYS.CLIENT_ID),
        AsyncStorage.getItem(STORAGE_KEYS.REDIRECT_MODE),
        getSecureItem(SECURE_STORAGE_KEYS.GOOGLE_ACCESS_TOKEN, 'session_vault'),
        getSecureItem(SECURE_STORAGE_KEYS.GOOGLE_REFRESH_TOKEN, 'vault'),
        getSecureItem(SECURE_STORAGE_KEYS.GOOGLE_SESSION_HANDLE, 'vault'),
      ]);

      this.sessionHandle = secureSessionHandle || undefined;

      if (savedRedirectMode === 'reverse_client_id' || savedRedirectMode === 'custom_scheme') {
        this.redirectMode = savedRedirectMode;
      }

      if (savedClientId && !savedClientId.includes('ordemparanormal.apps.googleusercontent.com')) {
        this.customClientId = savedClientId;
      } else {
        this.customClientId = '';
      }

      if (Platform.OS === 'web') {
        this.probeBrokerAvailability();
      }

      if (savedAuth) {
        const parsed: SyncAuthState = JSON.parse(savedAuth);
        const hadLegacyInlineTokens = Boolean(parsed.accessToken || parsed.refreshToken);
        const hydratedAuth: SyncAuthState = {
          ...parsed,
          accessToken: secureAccessToken || parsed.accessToken,
          refreshToken: secureRefreshToken || parsed.refreshToken,
        };

        // Migra tokens legados em plaintext do AsyncStorage para o cofre seguro
        if (hadLegacyInlineTokens) {
          this.authState = hydratedAuth;
          await this.persistAuthState();
        }

        const hasLongLivedCred = Boolean(hydratedAuth.refreshToken || this.sessionHandle);
        const needsRefresh =
          !hydratedAuth.accessToken ||
          !hydratedAuth.expiresAt ||
          Date.now() >= hydratedAuth.expiresAt - TOKEN_REFRESH_BUFFER_MS;

        if (hasLongLivedCred) {
          // Mantém sessão conectada mesmo se o token de acesso estiver expirado ou o aparelho estiver offline
          this.authState = {
            ...hydratedAuth,
            isAuthenticated: true,
            error: undefined,
          };

          if (needsRefresh) {
            try {
              await this.ensureValidToken();
            } catch {
              // Erros transitórios/offline mantêm isAuthenticated: true e preservam o refreshToken/sessionHandle.
              // Erros permanentes (invalid_grant) já limpam os tokens e marcam isAuthenticated: false dentro de ensureValidToken().
            }
          } else {
            this.scheduleProactiveRefresh();
          }
        } else if (
          hydratedAuth.accessToken &&
          (!hydratedAuth.expiresAt || Date.now() < hydratedAuth.expiresAt)
        ) {
          this.authState = {
            ...hydratedAuth,
            isAuthenticated: true,
            error: undefined,
          };
        } else if (hydratedAuth.userEmail || hydratedAuth.isAuthenticated) {
          // Sem refresh token/handle e access token ausente/expirado: limpa estado zumbi mantendo e-mail para 1-clique
          this.authState = {
            isAuthenticated: false,
            userEmail: hydratedAuth.userEmail,
            userName: hydratedAuth.userName,
            userPhoto: hydratedAuth.userPhoto,
            error: 'Sessão expirada. Toque em Reconectar para continuar com sua conta Google.',
          };
          await this.persistAuthState();
        } else {
          this.authState = { isAuthenticated: false };
        }
      } else {
        this.sessionHandle = undefined;
        this.authState = { isAuthenticated: false };
      }
    } catch (err) {
      console.warn('Erro ao restaurar sessão Google Drive:', err);
      this.authState = { isAuthenticated: false };
    }
    this.notifyAuthStateListeners();
    return this.authState;
  }

  public getAuthState(): SyncAuthState {
    return { ...this.authState };
  }

  public getClientId(): string {
    if (this.customClientId && !this.customClientId.includes('ordemparanormal.apps.googleusercontent.com')) {
      return this.customClientId;
    }
    return Platform.OS === 'web' ? DEFAULT_CLIENT_ID_WEB : DEFAULT_CLIENT_ID_MOBILE;
  }

  public getClientSecret(): string {
    return Platform.OS === 'web' ? DEFAULT_CLIENT_SECRET_WEB : '';
  }

  public getRedirectMode(): GoogleOAuthRedirectMode {
    return this.redirectMode;
  }

  public async setRedirectMode(mode: GoogleOAuthRedirectMode): Promise<void> {
    this.redirectMode = mode;
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.REDIRECT_MODE, mode);
    } catch {}
  }

  public getReverseClientIdScheme(clientId?: string): string {
    const cid = (clientId ?? this.getClientId()).trim();
    const suffix = '.apps.googleusercontent.com';
    if (cid.endsWith(suffix)) {
      const prefix = cid.slice(0, -suffix.length).trim();
      if (prefix) {
        return `com.googleusercontent.apps.${prefix}`;
      }
    }
    return 'com.ordemparanormal.ordo';
  }

  public getRedirectUri(): string {
    if (Platform.OS === 'web') {
      return AuthSession.makeRedirectUri({
        scheme: 'com.ordemparanormal.ordo',
        path: 'oauthredirect',
        preferLocalhost: true,
      });
    }
    if (this.redirectMode === 'reverse_client_id') {
      return `${this.getReverseClientIdScheme()}:/oauthredirect`;
    }
    return AuthSession.makeRedirectUri({
      native: 'com.ordemparanormal.ordo:/oauthredirect',
    });
  }

  public static formatGoogleOAuthError(rawError?: string): string {
    const raw = (rawError || '').trim();
    if (!raw) {
      return 'Falha na autenticação do Google.';
    }
    const lower = raw.toLowerCase();

    if (lower.includes('access_denied')) {
      return 'Acesso bloqueado pelo Google (Erro 403: access_denied). Sua conta Google ainda não está liberada na lista de testadores (OAuth em modo Teste no Google Cloud) ou você recusou a permissão do Drive.';
    }

    if (
      lower.includes('redirect_uri_mismatch') ||
      lower.includes('invalid_request') ||
      lower.includes('custom_scheme') ||
      lower.includes('custom scheme uris are not allowed')
    ) {
      return 'Falha de redirecionamento OAuth no Android (Erro 400). Ative o "Modo Compatibilidade (Scheme Reverso)" abaixo na aba Nuvem e tente conectar novamente.';
    }

    if (lower.includes('disallowed_useragent')) {
      return 'O navegador padrão do seu celular bloqueou o login seguro do Google (Erro 403). Defina o Google Chrome como navegador padrão do Android e tente novamente.';
    }

    if (lower.includes('org_internal')) {
      return 'Esta conta Google possui restrição de organização/escola (Erro 403: org_internal). Utilize uma conta Google pessoal (@gmail.com).';
    }

    return `Google OAuth: ${raw}`;
  }

  public getOAuthDiagnostics() {
    const tokenExpiresInSeconds = this.authState.expiresAt
      ? Math.max(0, Math.floor((this.authState.expiresAt - Date.now()) / 1000))
      : 0;
    return {
      platform: Platform.OS,
      clientId: this.getClientId(),
      redirectUri: this.getRedirectUri(),
      redirectMode: this.redirectMode,
      reverseScheme: this.getReverseClientIdScheme(),
      hasCustomClientId: this.hasCustomClientId(),
      isConfigured: this.isConfigured(),
      hasRefreshToken: Boolean(this.authState.refreshToken),
      hasSessionHandle: Boolean(this.sessionHandle),
      brokerAvailable: this.brokerAvailableCache,
      tokenExpiresInSeconds,
      lastError: this.authState.error,
    };
  }

  public isConfigured(): boolean {
    const cid = this.getClientId();
    return Boolean(
      cid &&
      !cid.includes('ordemparanormal.apps.googleusercontent.com') &&
      cid.endsWith('.apps.googleusercontent.com')
    );
  }

  /**
   * Retorna se um Client ID customizado pelo usuário está ativo atualmente.
   */
  public hasCustomClientId(): boolean {
    return Boolean(this.customClientId);
  }

  public async setCustomClientId(clientId: string): Promise<{ valid: boolean; message?: string }> {
    const cleaned = clientId.trim();
    if (!cleaned) {
      this.customClientId = '';
      await AsyncStorage.removeItem(STORAGE_KEYS.CLIENT_ID);
      return { valid: true };
    }

    if (cleaned.startsWith('http://') || cleaned.startsWith('https://') || cleaned.includes('/')) {
      return {
        valid: false,
        message: 'O Client ID não deve ser um link/URL. Ele deve terminar com .apps.googleusercontent.com',
      };
    }

    if (!cleaned.endsWith('.apps.googleusercontent.com')) {
      return {
        valid: false,
        message: 'Formato inválido. O Client ID do Google deve terminar com .apps.googleusercontent.com',
      };
    }

    this.customClientId = cleaned;
    await AsyncStorage.setItem(STORAGE_KEYS.CLIENT_ID, this.customClientId);
    return { valid: true };
  }

  /**
   * Dispara o fluxo de autenticação OAuth2 do Google
   * Em conformidade com a política moderna do Google (RFC 8252 / PKCE):
   * - Utiliza response_type=code com PKCE ativado (obrigatório pelo Google)
   * - Troca o código pelo access_token e refresh_token via exchangeCodeAsync
   */
  public async signIn(): Promise<SyncAuthState> {
    try {
      const clientId = this.getClientId();
      const redirectUri = this.getRedirectUri();
      const prevEmail = this.authState.userEmail;
      const prevRefreshToken = this.authState.refreshToken;

      if (!this.isConfigured()) {
        this.authState = {
          isAuthenticated: false,
          error: `Client ID do Google não configurado. Adicione seu Client ID do Google Cloud Console em "Configuração Avançada de Client ID". Redirect URI: ${redirectUri}`,
        };
        this.notifyAuthStateListeners();
        return this.authState;
      }

      if (Platform.OS !== 'web' && (Constants as any)?.appOwnership === 'expo') {
        this.authState = {
          isAuthenticated: false,
          error:
            'O Google OAuth não é suportado dentro do Expo Go no celular, pois o Expo Go não pode registrar esquemas nativos (com.ordemparanormal.ordo) no Android. Para testar no celular, instale o APK compilado ou use um Development Build. Para testar localmente agora, abra no navegador Web (npm run web) ou utilize o Backup JSON.',
        };
        this.notifyAuthStateListeners();
        return this.authState;
      }

      const isWeb = Platform.OS === 'web';
      const clientSecret = this.getClientSecret();

      // No Web com broker server-side ativo, prefere Authorization Code flow para obter refresh_token duradouro
      if (isWeb && !clientSecret && !this.hasCustomClientId()) {
        if (this.brokerAvailableCache === null) {
          const hasGisCode = Boolean(
            (
              globalThis as unknown as {
                google?: { accounts?: { oauth2?: { initCodeClient?: unknown } } };
              }
            )?.google?.accounts?.oauth2?.initCodeClient
          );
          if (hasGisCode) {
            await this.ensureBrokerAvailability();
          }
        }
      }
      if (isWeb && !clientSecret && !this.hasCustomClientId() && this.brokerAvailableCache === true) {
        const brokerResult = await this.tryWebBrokerCodeSignIn(clientId, prevEmail);
        if (brokerResult !== null) {
          return brokerResult;
        }
      }

      // No Web sem backend para client_secret, prefere Google Identity Services (GIS) quando disponível
      if (isWeb && !clientSecret) {
        const gisResult = await this.tryWebGisSignIn(clientId, prevEmail);
        if (gisResult !== null) {
          return gisResult;
        }
      }

      // Sem GIS disponível (ou com client_secret), usa expo-auth-session como fallback seguro
      const useTokenFlow = isWeb && !clientSecret;

      const request = new AuthSession.AuthRequest({
        clientId,
        scopes: DRIVE_SCOPES,
        responseType: useTokenFlow
          ? AuthSession.ResponseType.Token
          : AuthSession.ResponseType.Code,
        redirectUri,
        prompt: AuthSession.Prompt.Consent,
        usePKCE: !useTokenFlow,
        extraParams: useTokenFlow
          ? prevEmail
            ? { login_hint: prevEmail }
            : {}
          : {
              access_type: 'offline',
              include_granted_scopes: 'true',
              ...(prevEmail ? { login_hint: prevEmail } : {}),
            },
      });

      const result = await request.promptAsync(GOOGLE_DISCOVERY, {
        showInRecents: true,
      });

      if (isWeb) {
        this.cleanupWebOAuthResidualStorage();
      }

      if (result.type === 'success') {
        let accessToken = result.params.access_token;
        let refreshToken: string | undefined;
        let expiresIn = parseInt(result.params.expires_in || '3600', 10);

        // Se recebeu o código de autorização (Fluxo PKCE padrão), realiza a troca pelo token
        if (result.params.code) {
          const tokenResponse = await AuthSession.exchangeCodeAsync(
            {
              clientId,
              clientSecret: clientSecret || undefined,
              code: result.params.code,
              redirectUri,
              extraParams: {
                code_verifier: request.codeVerifier || '',
              },
            },
            GOOGLE_DISCOVERY
          );

          accessToken = tokenResponse.accessToken;
          refreshToken = tokenResponse.refreshToken;
          if (tokenResponse.expiresIn) {
            expiresIn = tokenResponse.expiresIn;
          }
        }

        if (!accessToken) {
          throw new Error('Nenhum token de acesso retornado pelo Google.');
        }

        const expiresAt = Date.now() + expiresIn * 1000;

        // Busca dados do perfil do usuário no Google
        const userInfo = await this.fetchUserInfo(accessToken);

        // Se o Google não devolveu um novo refresh_token em reconexão da mesma conta, preserva o existente
        if (!refreshToken && prevRefreshToken && (!prevEmail || !userInfo.email || prevEmail === userInfo.email)) {
          refreshToken = prevRefreshToken;
        }

        this.authState = {
          isAuthenticated: true,
          accessToken,
          refreshToken,
          expiresAt,
          userEmail: userInfo.email,
          userName: userInfo.name,
          userPhoto: userInfo.picture,
        };

        await this.persistAuthState();
        this.scheduleProactiveRefresh();
        this.notifyAuthStateListeners();
        return this.authState;
      } else if (result.type === 'cancel' || result.type === 'dismiss') {
        return {
          ...this.authState,
          error: 'Conexão cancelada pelo usuário.',
        };
      } else {
        const errorDetail =
          (result as any)?.error?.message ||
          (result as any)?.params?.error_description ||
          (result as any)?.params?.error;
        const formattedError = GoogleDriveService.formatGoogleOAuthError(errorDetail);
        this.authState = {
          ...this.authState,
          error: formattedError,
        };
        this.notifyAuthStateListeners();
        return this.authState;
      }
    } catch (err: any) {
      const errorMsg = err?.message
        ? GoogleDriveService.formatGoogleOAuthError(err.message)
        : 'Erro inesperado ao conectar ao Google Drive.';
      this.authState = {
        ...this.authState,
        error: errorMsg,
      };
      this.notifyAuthStateListeners();
      return this.authState;
    }
  }

  private async refreshTokenWithGoogle(refreshToken: string): Promise<{
    accessToken: string;
    refreshToken?: string;
    expiresIn: number;
  }> {
    const params = new URLSearchParams({
      client_id: this.getClientId(),
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    });
    const clientSecret = this.getClientSecret();
    if (clientSecret) {
      params.set('client_secret', clientSecret);
    }

    let res: Response;
    try {
      res = await fetch(GOOGLE_DISCOVERY.tokenEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params.toString(),
      });
    } catch (networkErr: any) {
      throw new OAuthRefreshError(
        networkErr?.message || 'Falha de rede ao renovar token Google.',
        false
      );
    }

    const body = (await res.json().catch(() => ({}))) as Record<string, any>;
    if (!res.ok || !body?.access_token) {
      const permanent = GoogleDriveService.isPermanentOAuthError(
        res.status,
        typeof body?.error === 'string' ? body.error : undefined,
        typeof body?.error_description === 'string' ? body.error_description : undefined
      );
      throw new OAuthRefreshError(
        String(body?.error_description || body?.error || `HTTP ${res.status}`),
        permanent
      );
    }

    return {
      accessToken: String(body.access_token),
      refreshToken: typeof body.refresh_token === 'string' ? body.refresh_token : undefined,
      expiresIn: Number(body.expires_in) || 3600,
    };
  }

  private async refreshViaOAuthBroker(sessionHandle: string): Promise<{
    accessToken: string;
    sessionHandle: string;
    expiresIn: number;
  }> {
    let res: Response;
    try {
      res = await fetch(this.getBrokerUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'refresh',
          session_handle: sessionHandle,
        }),
      });
    } catch (networkErr: any) {
      throw new OAuthRefreshError(
        networkErr?.message || 'Falha de rede ao contatar o broker OAuth.',
        false
      );
    }

    const body = (await res.json().catch(() => ({}))) as Record<string, any>;
    if (!res.ok || !body?.access_token) {
      const permanent =
        body?.permanent === true ||
        GoogleDriveService.isPermanentOAuthError(
          res.status,
          typeof body?.error === 'string' ? body.error : undefined,
          typeof body?.error_description === 'string' ? body.error_description : undefined
        );
      throw new OAuthRefreshError(
        String(body?.error_description || body?.error || `HTTP ${res.status}`),
        permanent
      );
    }

    return {
      accessToken: String(body.access_token),
      sessionHandle:
        typeof body.session_handle === 'string' && body.session_handle
          ? body.session_handle
          : sessionHandle,
      expiresIn: Number(body.expires_in) || 3600,
    };
  }

  private async performTokenRefresh(): Promise<string> {
    try {
      if (this.authState.refreshToken) {
        const refreshed = await this.refreshTokenWithGoogle(this.authState.refreshToken);
        this.authState.accessToken = refreshed.accessToken;
        if (refreshed.refreshToken) {
          this.authState.refreshToken = refreshed.refreshToken;
        }
        this.authState.expiresAt = Date.now() + refreshed.expiresIn * 1000;
        this.authState.isAuthenticated = true;
        this.authState.error = undefined;
        await this.persistAuthState();
        this.scheduleProactiveRefresh();
        this.notifyAuthStateListeners();
        return this.authState.accessToken;
      }

      if (this.sessionHandle) {
        const refreshed = await this.refreshViaOAuthBroker(this.sessionHandle);
        this.authState.accessToken = refreshed.accessToken;
        this.sessionHandle = refreshed.sessionHandle;
        this.authState.expiresAt = Date.now() + refreshed.expiresIn * 1000;
        this.authState.isAuthenticated = true;
        this.authState.error = undefined;
        await this.persistAuthState();
        this.scheduleProactiveRefresh();
        this.notifyAuthStateListeners();
        return this.authState.accessToken;
      }

      throw new OAuthRefreshError('Nenhuma credencial de renovação disponível.', true);
    } catch (err: any) {
      const permanent =
        err instanceof OAuthRefreshError
          ? err.permanent
          : GoogleDriveService.isPermanentOAuthError(undefined, undefined, err?.message);

      if (permanent) {
        console.warn('[GoogleDriveService] Sessão Google revogada ou expirada permanentemente:', err?.message);
        this.disposeTimers();
        this.sessionHandle = undefined;
        this.authState = {
          isAuthenticated: false,
          userEmail: this.authState.userEmail,
          userName: this.authState.userName,
          userPhoto: this.authState.userPhoto,
          error: 'Sessão Google expirada ou revogada. Reconecte sua conta.',
        };
        await this.persistAuthState();
        this.notifyAuthStateListeners();
        throw new Error('Sessão Google expirada ou revogada. Reconecte sua conta.');
      }

      // Falha transitória (offline / timeout / 5xx): NÃO apaga refreshToken nem sessionHandle!
      console.warn('[GoogleDriveService] Falha transitória ao renovar token Google (mantendo sessão):', err?.message);
      throw new Error('Sem conexão para renovar a sessão Google agora. Tentaremos novamente automaticamente.');
    }
  }

  /**
   * Garante a validade do token de acesso, renovando-o proativamente 5 min antes de expirar
   * ou sob demanda quando expirado. Nunca descarta refresh_token em falhas de rede/offline.
   */
  public async ensureValidToken(options?: { forceRefresh?: boolean }): Promise<string> {
    const hasRefreshCapability = Boolean(this.authState.refreshToken || this.sessionHandle);
    if (!this.authState.isAuthenticated || (!this.authState.accessToken && !hasRefreshCapability)) {
      throw new Error('Google Drive não está autenticado.');
    }

    const forceRefresh = Boolean(options?.forceRefresh);
    const isNearExpiry =
      !this.authState.accessToken ||
      (typeof this.authState.expiresAt === 'number' &&
        Date.now() >= this.authState.expiresAt - TOKEN_REFRESH_BUFFER_MS);

    if (!forceRefresh && !isNearExpiry && this.authState.accessToken) {
      return this.authState.accessToken;
    }

    if (!hasRefreshCapability) {
      if (
        !forceRefresh &&
        this.authState.accessToken &&
        (!this.authState.expiresAt || Date.now() < this.authState.expiresAt)
      ) {
        return this.authState.accessToken;
      }
      this.authState = {
        isAuthenticated: false,
        userEmail: this.authState.userEmail,
        userName: this.authState.userName,
        userPhoto: this.authState.userPhoto,
        error: 'Sessão expirada. Toque em Reconectar para continuar com sua conta Google.',
      };
      await this.persistAuthState();
      this.notifyAuthStateListeners();
      throw new Error('Sessão expirada. Reconecte o Google Drive.');
    }

    if (!this.refreshInFlight) {
      this.refreshInFlight = this.performTokenRefresh().finally(() => {
        this.refreshInFlight = null;
      });
    }

    try {
      return await this.refreshInFlight;
    } catch (err) {
      // Se falhou de forma transitória na janela preventiva, mas o token atual ainda não venceu, permite uso imediato
      if (
        !forceRefresh &&
        this.authState.isAuthenticated &&
        this.authState.accessToken &&
        this.authState.expiresAt &&
        Date.now() < this.authState.expiresAt
      ) {
        return this.authState.accessToken;
      }
      throw err;
    }
  }

  /**
   * Renova silenciosamente a sessão quando próximo de expirar (seguro para chamar ao voltar ao foreground/online).
   */
  public async refreshSessionIfNeeded(): Promise<boolean> {
    if (!this.authState.isAuthenticated) return false;
    if (!this.authState.refreshToken && !this.sessionHandle) return false;
    try {
      await this.ensureValidToken();
      return true;
    } catch {
      return false;
    }
  }

  private scheduleProactiveRefresh(): void {
    this.disposeTimers();
    if (!this.authState.isAuthenticated) return;
    if (!this.authState.refreshToken && !this.sessionHandle) return;
    if (!this.authState.expiresAt) return;

    const msUntilRefresh = Math.min(
      MAX_REFRESH_TIMER_MS,
      Math.max(30_000, this.authState.expiresAt - TOKEN_REFRESH_BUFFER_MS - Date.now())
    );

    this.proactiveRefreshTimer = setTimeout(() => {
      this.refreshSessionIfNeeded().catch(() => {});
    }, msUntilRefresh);

    // Evita manter processos Node.js de teste abertos por causa do timer em background
    (this.proactiveRefreshTimer as unknown as { unref?: () => void })?.unref?.();
  }

  /**
   * Desconecta e limpa as credenciais salvas
   */
  public async signOut(): Promise<void> {
    this.disposeTimers();
    const currentAccessToken = this.authState.accessToken;
    const currentRefreshToken = this.authState.refreshToken;
    const currentSessionHandle = this.sessionHandle;
    try {
      if (currentAccessToken) {
        try {
          await fetch(GOOGLE_DISCOVERY.revocationEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: `token=${encodeURIComponent(currentAccessToken)}`,
          });
        } catch {}
      }
      if (currentRefreshToken) {
        try {
          await fetch(GOOGLE_DISCOVERY.revocationEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: `token=${encodeURIComponent(currentRefreshToken)}`,
          });
        } catch {}
      }
      if (currentSessionHandle) {
        try {
          await fetch(this.getBrokerUrl(), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'revoke',
              session_handle: currentSessionHandle,
            }),
          });
        } catch {}
      }
    } finally {
      this.sessionHandle = undefined;
      this.authState = { isAuthenticated: false };
      await Promise.all([
        AsyncStorage.removeItem(STORAGE_KEYS.AUTH_STATE),
        AsyncStorage.removeItem(STORAGE_KEYS.REMOTE_FILE_ID),
        deleteSecureItem(SECURE_STORAGE_KEYS.GOOGLE_ACCESS_TOKEN),
        deleteSecureItem(SECURE_STORAGE_KEYS.GOOGLE_REFRESH_TOKEN),
        deleteSecureItem(SECURE_STORAGE_KEYS.GOOGLE_SESSION_HANDLE),
      ]);
      this.cleanupWebOAuthResidualStorage();
      this.notifyAuthStateListeners();
    }
  }

  private async fetchDriveAuthorized(url: string, init?: RequestInit): Promise<Response> {
    const token = await this.ensureValidToken();
    const buildHeaders = (bearer: string) => ({
      ...(init?.headers && !(init.headers instanceof Headers) ? (init.headers as Record<string, string>) : {}),
      Authorization: `Bearer ${bearer}`,
    });

    let res = await fetch(url, {
      ...init,
      headers: buildHeaders(token),
    });

    if (res.status === 401 && (this.authState.refreshToken || this.sessionHandle)) {
      const refreshedToken = await this.ensureValidToken({ forceRefresh: true });
      res = await fetch(url, {
        ...init,
        headers: buildHeaders(refreshedToken),
      });
    }

    if (res.status === 401) {
      this.sessionHandle = undefined;
      this.authState = {
        ...this.authState,
        isAuthenticated: false,
        accessToken: undefined,
        refreshToken: undefined,
        expiresAt: undefined,
        error: 'Sessão expirada. Por favor, conecte o Google Drive novamente.',
      };
      await Promise.all([
        this.persistAuthState(),
        deleteSecureItem(SECURE_STORAGE_KEYS.GOOGLE_ACCESS_TOKEN),
        deleteSecureItem(SECURE_STORAGE_KEYS.GOOGLE_REFRESH_TOKEN),
        deleteSecureItem(SECURE_STORAGE_KEYS.GOOGLE_SESSION_HANDLE),
      ]);
      this.notifyAuthStateListeners();
    }

    return res;
  }

  /**
   * Busca dados do perfil Google através da API OAuth2
   */
  private async fetchUserInfo(token: string): Promise<{ email?: string; name?: string; picture?: string }> {
    try {
      const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        return await res.json();
      }
    } catch {}
    return {};
  }

  /**
   * Localiza o arquivo de backup na pasta oculta do app (appDataFolder)
   */
  public async findBackupFile(): Promise<DriveFileInfo | null> {
    const query = encodeURIComponent(`name = '${BACKUP_FILE_NAME}' and trashed = false`);
    const url = `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&fields=files(id,name,modifiedTime,size)&q=${query}`;

    const res = await this.fetchDriveAuthorized(url);

    if (!res.ok) {
      if (res.status === 401) {
        throw new Error('Sessão expirada. Por favor, conecte o Google Drive novamente.');
      }
      throw new Error(`Falha ao consultar Google Drive: HTTP ${res.status}`);
    }

    const data = await res.json();
    if (data.files && data.files.length > 0) {
      const file = data.files[0];
      await AsyncStorage.setItem(STORAGE_KEYS.REMOTE_FILE_ID, file.id);
      return file;
    }
    return null;
  }

  /**
   * Baixa o conteúdo do backup remoto do Google Drive
   */
  public async downloadBackup(fileId: string): Promise<UserDataBackupPayload> {
    const url = `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`;

    const res = await this.fetchDriveAuthorized(url);

    if (!res.ok) {
      throw new Error(`Erro ao baixar backup do Drive: HTTP ${res.status}`);
    }

    const json = await res.json();
    return json;
  }

  /**
   * Envia ou atualiza o arquivo de backup no Google Drive (appDataFolder)
   */
  public async uploadBackup(
    payload: UserDataBackupPayload,
    existingFileId?: string
  ): Promise<DriveFileInfo> {
    const jsonStr = JSON.stringify(payload, null, 2);

    let targetFileId = existingFileId;
    if (!targetFileId) {
      const existing = await this.findBackupFile();
      if (existing) {
        targetFileId = existing.id;
      }
    }

    if (targetFileId) {
      // Atualiza arquivo existente via PATCH media
      const updateUrl = `https://www.googleapis.com/upload/drive/v3/files/${targetFileId}?uploadType=media`;
      const res = await this.fetchDriveAuthorized(updateUrl, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json; charset=UTF-8',
        },
        body: jsonStr,
      });

      if (!res.ok) {
        throw new Error(`Erro ao atualizar arquivo no Drive: HTTP ${res.status}`);
      }

      await res.json();
      return {
        id: targetFileId,
        name: BACKUP_FILE_NAME,
        modifiedTime: new Date().toISOString(),
        size: String(jsonStr.length),
      };
    } else {
      // Cria novo arquivo na pasta appDataFolder via multipart/related
      const boundary = 'ordem_paranormal_boundary_' + Date.now();
      const metadata = JSON.stringify({
        name: BACKUP_FILE_NAME,
        parents: ['appDataFolder'],
        description: 'Backup de Fichas e Compêndio do Guia Ordem Paranormal',
      });

      const multipartBody =
        `--${boundary}\r\n` +
        `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
        `${metadata}\r\n` +
        `--${boundary}\r\n` +
        `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
        `${jsonStr}\r\n` +
        `--${boundary}--`;

      const createUrl = 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart';
      const res = await this.fetchDriveAuthorized(createUrl, {
        method: 'POST',
        headers: {
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        body: multipartBody,
      });

      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(`Erro ao criar arquivo no Drive (HTTP ${res.status}): ${errorText}`);
      }

      const created = await res.json();
      await AsyncStorage.setItem(STORAGE_KEYS.REMOTE_FILE_ID, created.id);
      return {
        id: created.id,
        name: BACKUP_FILE_NAME,
        modifiedTime: new Date().toISOString(),
        size: String(jsonStr.length),
      };
    }
  }

  /**
   * Lista todos os arquivos PDF do acervo salvos na pasta oculta (appDataFolder) do Google Drive do usuário
   */
  public async listDrivePdfFiles(): Promise<DriveFileInfo[]> {
    const query = encodeURIComponent(`name contains 'ordo_pdf__' and trashed = false`);
    const url = `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&fields=files(id,name,modifiedTime,size)&q=${query}`;

    const res = await this.fetchDriveAuthorized(url);

    if (!res.ok) {
      return [];
    }

    const data = await res.json();
    return Array.isArray(data.files) ? data.files : [];
  }

  /**
   * Salva ou atualiza um arquivo PDF na pasta oculta (appDataFolder) do Google Drive do usuário
   */
  public async uploadPdfToDrive(
    bookId: string,
    fileName: string,
    pdfBytes: Uint8Array,
    existingFileId?: string
  ): Promise<DriveFileInfo> {
    const driveName = `ordo_pdf__${bookId}.pdf`;

    let targetFileId = existingFileId;
    if (!targetFileId) {
      const files = await this.listDrivePdfFiles();
      const found = files.find((f) => f.name === driveName);
      if (found) {
        targetFileId = found.id;
      }
    }

    if (targetFileId) {
      const updateUrl = `https://www.googleapis.com/upload/drive/v3/files/${targetFileId}?uploadType=media`;
      const res = await this.fetchDriveAuthorized(updateUrl, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/pdf',
        },
        body: pdfBytes as any,
      });

      if (!res.ok) {
        throw new Error(`Erro ao atualizar PDF no Google Drive: HTTP ${res.status}`);
      }

      return {
        id: targetFileId,
        name: driveName,
        modifiedTime: new Date().toISOString(),
        size: String(pdfBytes.length),
      };
    } else {
      // Cria metadados primeiro e envia o binário via PATCH media para suportar PDFs de qualquer tamanho
      const createMetaRes = await this.fetchDriveAuthorized('https://www.googleapis.com/drive/v3/files', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json; charset=UTF-8',
        },
        body: JSON.stringify({
          name: driveName,
          parents: ['appDataFolder'],
          mimeType: 'application/pdf',
          description: `PDF Oficial OrdoCompanion: ${fileName} (${bookId})`,
        }),
      });

      if (!createMetaRes.ok) {
        throw new Error(`Erro ao criar registro de PDF no Google Drive: HTTP ${createMetaRes.status}`);
      }

      const createdMeta = await createMetaRes.json();
      const newFileId = createdMeta.id;

      const uploadRes = await this.fetchDriveAuthorized(
        `https://www.googleapis.com/upload/drive/v3/files/${newFileId}?uploadType=media`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/pdf',
          },
          body: pdfBytes as any,
        }
      );

      if (!uploadRes.ok) {
        throw new Error(`Erro ao enviar conteúdo do PDF ao Google Drive: HTTP ${uploadRes.status}`);
      }

      return {
        id: newFileId,
        name: driveName,
        modifiedTime: new Date().toISOString(),
        size: String(pdfBytes.length),
      };
    }
  }

  /**
   * Baixa os bytes de um PDF salvo no Google Drive do usuário para disponibilizar offline no aparelho (apenas Web).
   * No Android/iOS, bloqueia a alocação em RAM via res.arrayBuffer() para evitar OutOfMemoryError.
   */
  public async downloadPdfFromDrive(fileId: string): Promise<Uint8Array> {
    if (Platform.OS !== 'web') {
      throw new Error(
        'downloadPdfFromDrive em memória não é permitido no celular; utilize downloadPdfFromDriveToFile para streaming direto em disco.'
      );
    }

    const url = `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`;

    const res = await this.fetchDriveAuthorized(url);

    if (!res.ok) {
      throw new Error(`Erro ao baixar PDF do Google Drive: HTTP ${res.status}`);
    }

    const buf = await res.arrayBuffer();
    return new Uint8Array(buf);
  }

  /**
   * Baixa um PDF do Google Drive diretamente para o arquivo em disco via streaming nativo do FileSystem.
   * Evita alocação na memória RAM (res.arrayBuffer()), impedindo OutOfMemoryError no Android com arquivos de 85MB+.
   */
  public async downloadPdfFromDriveToFile(
    fileId: string,
    bookId: string,
    fileName?: string
  ): Promise<string | null> {
    const token = await this.ensureValidToken();
    const url = `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`;
    return await downloadPdfToFile(url, bookId, fileName, {
      Authorization: `Bearer ${token}`,
    });
  }

  /**
   * Remove permanentemente um arquivo específico da pasta appDataFolder do Google Drive.
   */
  public async deleteDriveFile(fileId: string): Promise<boolean> {
    if (!fileId) return false;
    const res = await this.fetchDriveAuthorized(`https://www.googleapis.com/drive/v3/files/${fileId}`, {
      method: 'DELETE',
    });
    if (res.ok || res.status === 204 || res.status === 404) {
      return true;
    }
    throw new Error(`Falha ao excluir arquivo no Google Drive: HTTP ${res.status}`);
  }

  /**
   * Remove todos os arquivos de backup e PDFs salvos pelo Ordo Companion na pasta oculta (appDataFolder)
   * do Google Drive do usuário (conformidade com direito de eliminação da LGPD).
   */
  public async deleteAllAppDataFiles(): Promise<{ deletedCount: number; failedCount: number }> {
    const fileIds = new Set<string>();
    try {
      const backup = await this.findBackupFile();
      if (backup?.id) {
        fileIds.add(backup.id);
      }
    } catch {}

    try {
      const savedId = await AsyncStorage.getItem(STORAGE_KEYS.REMOTE_FILE_ID);
      if (savedId && savedId.trim()) {
        fileIds.add(savedId.trim());
      }
    } catch {}

    try {
      const pdfFiles = await this.listDrivePdfFiles();
      for (const f of pdfFiles) {
        if (f?.id) {
          fileIds.add(f.id);
        }
      }
    } catch {}

    let deletedCount = 0;
    let failedCount = 0;
    for (const id of fileIds) {
      try {
        const ok = await this.deleteDriveFile(id);
        if (ok) deletedCount++;
        else failedCount++;
      } catch {
        failedCount++;
      }
    }

    try {
      await AsyncStorage.removeItem(STORAGE_KEYS.REMOTE_FILE_ID);
    } catch {}

    return { deletedCount, failedCount };
  }

  private cleanupWebOAuthResidualStorage(): void {
    if (Platform.OS !== 'web') return;
    try {
      const ls = (globalThis as unknown as { localStorage?: Storage }).localStorage;
      if (!ls || typeof ls.removeItem !== 'function') return;
      ls.removeItem('ExpoWebBrowserRedirectHandle');
      const keysToDelete: string[] = [];
      for (let i = 0; i < ls.length; i++) {
        const key = ls.key(i);
        if (key && key.startsWith('ExpoWebBrowser_OriginUrl_')) {
          keysToDelete.push(key);
        }
      }
      keysToDelete.forEach((k) => ls.removeItem(k));
    } catch {}
  }

  private async tryWebBrokerCodeSignIn(
    clientId: string,
    prevEmail?: string
  ): Promise<SyncAuthState | null> {
    if (Platform.OS !== 'web') return null;

    type GisCodeResponse = {
      code?: string;
      error?: string;
      error_description?: string;
    };
    type GisInitCodeClient = (config: {
      client_id: string;
      scope: string;
      ux_mode?: 'popup' | 'redirect';
      access_type?: 'offline' | 'online';
      prompt?: string;
      login_hint?: string;
      callback: (resp: GisCodeResponse) => void;
      error_callback?: (err: { type?: string; message?: string }) => void;
    }) => { requestCode: () => void };

    const initCodeClient: GisInitCodeClient | undefined = (
      globalThis as unknown as {
        google?: { accounts?: { oauth2?: { initCodeClient?: GisInitCodeClient } } };
      }
    )?.google?.accounts?.oauth2?.initCodeClient;

    if (typeof initCodeClient !== 'function') {
      return null;
    }

    const effectivePrompt = prevEmail && this.sessionHandle ? '' : 'consent';
    const codeResp = await new Promise<{
      status: 'success' | 'cancel' | 'error';
      code?: string;
      error?: string;
    }>((resolve) => {
      let settled = false;
      const finish = (payload: {
        status: 'success' | 'cancel' | 'error';
        code?: string;
        error?: string;
      }) => {
        if (settled) return;
        settled = true;
        resolve(payload);
      };

      try {
        const client = initCodeClient({
          client_id: clientId,
          scope: DRIVE_SCOPES.join(' '),
          ux_mode: 'popup',
          access_type: 'offline',
          prompt: effectivePrompt,
          ...(prevEmail ? { login_hint: prevEmail } : {}),
          callback: (resp) => {
            if (resp?.error) {
              if (resp.error === 'access_denied') {
                finish({ status: 'cancel' });
              } else {
                finish({
                  status: 'error',
                  error: resp.error_description || resp.error,
                });
              }
              return;
            }
            if (!resp?.code) {
              finish({ status: 'error', error: 'Nenhum código OAuth retornado pelo Google.' });
              return;
            }
            finish({ status: 'success', code: resp.code });
          },
          error_callback: (err) => {
            if (err?.type === 'popup_closed') {
              finish({ status: 'cancel' });
            } else {
              finish({
                status: 'error',
                error: err?.message || err?.type || 'Falha no popup Google Identity Services.',
              });
            }
          },
        });
        client.requestCode();
      } catch (err: any) {
        finish({ status: 'error', error: err?.message || 'Erro ao iniciar Google Code Client.' });
      }
    });

    if (codeResp.status === 'cancel') {
      return {
        ...this.authState,
        error: 'Conexão cancelada pelo usuário.',
      };
    }

    if (codeResp.status === 'error' || !codeResp.code) {
      this.authState = {
        ...this.authState,
        error: GoogleDriveService.formatGoogleOAuthError(codeResp.error),
      };
      this.notifyAuthStateListeners();
      return this.authState;
    }

    try {
      const exchangeRes = await fetch(this.getBrokerUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'exchange',
          code: codeResp.code,
          redirect_uri: 'postmessage',
        }),
      });

      if (exchangeRes.status === 503) {
        this.brokerAvailableCache = false;
        return null;
      }

      const payload = (await exchangeRes.json().catch(() => ({}))) as Record<string, any>;
      if (!exchangeRes.ok || !payload?.access_token) {
        this.authState = {
          ...this.authState,
          error: GoogleDriveService.formatGoogleOAuthError(
            String(payload?.error_description || payload?.error || `HTTP ${exchangeRes.status}`)
          ),
        };
        this.notifyAuthStateListeners();
        return this.authState;
      }

      const expiresIn = Number(payload.expires_in) || 3600;
      const expiresAt = Date.now() + expiresIn * 1000;
      const accessToken = String(payload.access_token);
      if (typeof payload.session_handle === 'string' && payload.session_handle) {
        this.sessionHandle = payload.session_handle;
      }

      const userInfo = await this.fetchUserInfo(accessToken);
      this.authState = {
        isAuthenticated: true,
        accessToken,
        refreshToken: undefined,
        expiresAt,
        userEmail: userInfo.email,
        userName: userInfo.name,
        userPhoto: userInfo.picture,
      };
      await this.persistAuthState();
      this.scheduleProactiveRefresh();
      this.cleanupWebOAuthResidualStorage();
      this.notifyAuthStateListeners();
      return this.authState;
    } catch {
      return null;
    }
  }

  private async tryWebGisSignIn(
    clientId: string,
    prevEmail?: string
  ): Promise<SyncAuthState | null> {
    if (Platform.OS !== 'web') return null;
    type GisTokenResponse = {
      access_token?: string;
      expires_in?: number | string;
      error?: string;
      error_description?: string;
    };
    type GisInitTokenClient = (config: {
      client_id: string;
      scope: string;
      prompt?: string;
      login_hint?: string;
      callback: (resp: GisTokenResponse) => void;
      error_callback?: (err: { type?: string; message?: string }) => void;
    }) => {
      requestAccessToken: (overrideConfig?: { prompt?: string; login_hint?: string }) => void;
    };

    const initTokenClient: GisInitTokenClient | undefined = (
      globalThis as unknown as {
        google?: { accounts?: { oauth2?: { initTokenClient?: GisInitTokenClient } } };
      }
    )?.google?.accounts?.oauth2?.initTokenClient;

    if (typeof initTokenClient !== 'function') {
      return null;
    }

    const effectivePrompt = prevEmail ? '' : 'consent';

    const tokenResp = await new Promise<{
      status: 'success' | 'cancel' | 'error';
      accessToken?: string;
      expiresIn?: number;
      error?: string;
    }>((resolve) => {
      let settled = false;
      const finish = (payload: {
        status: 'success' | 'cancel' | 'error';
        accessToken?: string;
        expiresIn?: number;
        error?: string;
      }) => {
        if (settled) return;
        settled = true;
        resolve(payload);
      };

      try {
        const client = initTokenClient({
          client_id: clientId,
          scope: DRIVE_SCOPES.join(' '),
          prompt: effectivePrompt,
          ...(prevEmail ? { login_hint: prevEmail } : {}),
          callback: (resp) => {
            if (resp?.error) {
              if (resp.error === 'access_denied') {
                finish({ status: 'cancel' });
              } else {
                finish({
                  status: 'error',
                  error: resp.error_description || resp.error,
                });
              }
              return;
            }
            if (!resp?.access_token) {
              finish({ status: 'error', error: 'Nenhum token de acesso retornado pelo Google.' });
              return;
            }
            finish({
              status: 'success',
              accessToken: resp.access_token,
              expiresIn: Number(resp.expires_in) || 3600,
            });
          },
          error_callback: (err) => {
            if (err?.type === 'popup_closed') {
              finish({ status: 'cancel' });
            } else {
              finish({
                status: 'error',
                error: err?.message || err?.type || 'Falha no popup Google Identity Services.',
              });
            }
          },
        });
        client.requestAccessToken({
          prompt: effectivePrompt,
          ...(prevEmail ? { login_hint: prevEmail } : {}),
        });
      } catch (err: any) {
        finish({ status: 'error', error: err?.message || 'Erro ao iniciar Google GIS.' });
      }
    });

    if (tokenResp.status === 'cancel') {
      return {
        ...this.authState,
        error: 'Conexão cancelada pelo usuário.',
      };
    }

    if (tokenResp.status === 'error' || !tokenResp.accessToken) {
      this.authState = {
        ...this.authState,
        error: GoogleDriveService.formatGoogleOAuthError(tokenResp.error),
      };
      this.notifyAuthStateListeners();
      return this.authState;
    }

    const expiresAt = Date.now() + (tokenResp.expiresIn || 3600) * 1000;
    const userInfo = await this.fetchUserInfo(tokenResp.accessToken);
    this.authState = {
      isAuthenticated: true,
      accessToken: tokenResp.accessToken,
      refreshToken: undefined,
      expiresAt,
      userEmail: userInfo.email,
      userName: userInfo.name,
      userPhoto: userInfo.picture,
    };
    await this.persistAuthState();
    this.cleanupWebOAuthResidualStorage();
    this.notifyAuthStateListeners();
    return this.authState;
  }

  private async persistAuthState(): Promise<void> {
    try {
      const { accessToken, refreshToken, ...nonSecretState } = this.authState;
      await AsyncStorage.setItem(STORAGE_KEYS.AUTH_STATE, JSON.stringify(nonSecretState));
      if (accessToken) {
        await setSecureItem(SECURE_STORAGE_KEYS.GOOGLE_ACCESS_TOKEN, accessToken, 'session_vault');
      } else {
        await deleteSecureItem(SECURE_STORAGE_KEYS.GOOGLE_ACCESS_TOKEN);
      }
      if (refreshToken) {
        await setSecureItem(SECURE_STORAGE_KEYS.GOOGLE_REFRESH_TOKEN, refreshToken, 'vault');
      } else {
        await deleteSecureItem(SECURE_STORAGE_KEYS.GOOGLE_REFRESH_TOKEN);
      }
      if (this.sessionHandle) {
        await setSecureItem(SECURE_STORAGE_KEYS.GOOGLE_SESSION_HANDLE, this.sessionHandle, 'vault');
      } else {
        await deleteSecureItem(SECURE_STORAGE_KEYS.GOOGLE_SESSION_HANDLE);
      }
    } catch {}
  }
}

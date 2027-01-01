// Test setup to provide in-memory mocks for React Native / Web globals in Node.js test environment
import Module from 'module';
import { JSDOM } from 'jsdom';
import {
  registerRuntimePackEntities,
  resetRuntimeCompendiumStore,
} from '../src/data/compendiumRuntimeStore';
import type { CompendiumEntity } from '../src/types/compendium';

// Polyfill environment variables expected by Expo
process.env.EXPO_OS = 'web';
(globalThis as unknown as { __DEV__: boolean }).__DEV__ = true;
(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Polyfill ResizeObserver
if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}
// Setup JSDOM environment for frontend DOM and React 19 testing
const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
  url: 'http://localhost:8081/',
  pretendToBeVisual: true,
});
dom.window.ResizeObserver = globalThis.ResizeObserver as any;

const win = dom.window;
const globalsToSet: Array<[string, any]> = [
  ['window', win],
  ['document', win.document],
  ['navigator', win.navigator],
  ['location', win.location],
  ['sessionStorage', win.sessionStorage],
  ['HTMLElement', win.HTMLElement],
  ['Element', win.Element],
  ['Node', win.Node],
  ['CustomEvent', win.CustomEvent],
  ['Event', win.Event],
  ['MouseEvent', win.MouseEvent],
  ['PointerEvent', win.PointerEvent],
  ['KeyboardEvent', win.KeyboardEvent],
  ['HTMLInputElement', win.HTMLInputElement],
  ['HTMLTextAreaElement', win.HTMLTextAreaElement],
  ['ShadowRoot', win.ShadowRoot],
  ['MutationObserver', win.MutationObserver],
  ['CSSStyleSheet', win.CSSStyleSheet],
];

for (const [key, val] of globalsToSet) {
  if (val !== undefined) {
    try {
      Object.defineProperty(globalThis, key, {
        value: val,
        configurable: true,
        writable: true,
      });
    } catch {
      (globalThis as any)[key] = val;
    }
  }
}

if (win.history) {
  try {
    const origPush = win.history.pushState?.bind(win.history);
    win.history.pushState = (data: any, unused: string, url?: string | URL | null) => {
      try {
        return origPush ? origPush(data, unused, url) : undefined;
      } catch {
        return undefined;
      }
    };
  } catch {}
}

// Polyfill globalThis.expo for expo-modules-core / expo-constants
if (!(globalThis as unknown as { expo?: unknown }).expo) {
  (globalThis as unknown as { expo: unknown }).expo = {
    EventEmitter: class EventEmitter {
      addListener() {
        return { remove() {} };
      }
      removeListener() {}
      emit() {}
    },
    modules: {},
  };
}

// Storage Map & localStorage polyfill
const storageMap = new Map<string, string>();

export const mockSecureStoreMap = new Map<string, string>();
export function getMockSecureStoreSnapshot(): Record<string, string> {
  return Object.fromEntries(mockSecureStoreMap.entries());
}

// Mock FileSystem Map for native cache & storage tests
const mockFileSystemFiles = new Set<string>();
const mockFileSystemContents = new Map<string, string | Uint8Array>();

const mockFileSystemModule = {
  cacheDirectory: 'file:///mock-cache/',
  documentDirectory: 'file:///mock-documents/',
  getInfoAsync: async (uri: string) => {
    const cleanUri = uri.endsWith('/') ? uri : `${uri}/`;
    const isDir = uri.endsWith('/') || Array.from(mockFileSystemFiles).some((f) => f.startsWith(cleanUri));
    const exists = mockFileSystemFiles.has(uri) || isDir;
    const content = mockFileSystemContents.get(uri);
    const size =
      content instanceof Uint8Array
        ? content.length
        : typeof content === 'string'
        ? Buffer.byteLength(content, 'utf8')
        : 100;
    return { exists, isDirectory: isDir, size };
  },
  makeDirectoryAsync: async (_uri: string) => {},
  copyAsync: async ({ from, to }: { from: string; to: string }) => {
    mockFileSystemFiles.add(to);
    if (mockFileSystemContents.has(from)) {
      mockFileSystemContents.set(to, mockFileSystemContents.get(from)!);
    }
  },
  moveAsync: async ({ from, to }: { from: string; to: string }) => {
    mockFileSystemFiles.delete(from);
    mockFileSystemFiles.add(to);
    if (mockFileSystemContents.has(from)) {
      mockFileSystemContents.set(to, mockFileSystemContents.get(from)!);
      mockFileSystemContents.delete(from);
    }
  },
  downloadAsync: async (_url: string, fileUri: string) => {
    mockFileSystemFiles.add(fileUri);
    return { uri: fileUri, status: 200, headers: {} };
  },
  readAsStringAsync: async (
    uri: string,
    options?: { encoding?: string; position?: number; length?: number }
  ) => {
    const content = mockFileSystemContents.get(uri);
    if (content === undefined) return '';
    const buf =
      content instanceof Uint8Array ? Buffer.from(content) : Buffer.from(String(content), 'utf8');
    const start = typeof options?.position === 'number' ? Math.max(0, options.position) : 0;
    const end =
      typeof options?.length === 'number'
        ? Math.min(buf.length, start + Math.max(0, options.length))
        : buf.length;
    const slice = buf.subarray(start, end);
    if (options?.encoding === 'base64') {
      return slice.toString('base64');
    }
    return slice.toString('utf8');
  },
  writeAsStringAsync: async (uri: string, content: string) => {
    mockFileSystemFiles.add(uri);
    mockFileSystemContents.set(uri, String(content));
  },
  deleteAsync: async (uri: string) => {
    mockFileSystemFiles.delete(uri);
    mockFileSystemContents.delete(uri);
    const prefix = uri.endsWith('/') ? uri : `${uri}/`;
    for (const item of Array.from(mockFileSystemFiles)) {
      if (item === uri || item.startsWith(prefix)) {
        mockFileSystemFiles.delete(item);
        mockFileSystemContents.delete(item);
      }
    }
  },
  readDirectoryAsync: async (dirUri: string) => {
    const cleanDir = dirUri.endsWith('/') ? dirUri : `${dirUri}/`;
    const entries = new Set<string>();
    for (const f of mockFileSystemFiles) {
      if (f.startsWith(cleanDir)) {
        const rel = f.slice(cleanDir.length).split('/')[0];
        if (rel) entries.add(rel);
      }
    }
    return Array.from(entries);
  },
  getContentUriAsync: async (uri: string) => {
    mockContentUriCalls.push(uri);
    if (mockContentUriThrows) {
      throw new Error('Simulated SecurityException on Android');
    }
    return uri.startsWith('file://')
      ? uri.replace('file://', 'content://com.ordocompanion.fileprovider')
      : uri;
  },
};

export function addMockFileSystemFile(uri: string, content?: string | Uint8Array): void {
  mockFileSystemFiles.add(uri);
  if (content !== undefined) {
    mockFileSystemContents.set(uri, content);
  }
}

export function hasMockFileSystemFile(uri: string): boolean {
  return mockFileSystemFiles.has(uri);
}

export function clearMockFileSystem(): void {
  mockFileSystemFiles.clear();
  mockFileSystemContents.clear();
}

const DEFAULT_TEST_UNLOCKED_BOOKS = [
  'livro_base',
  'sobrevivendo_ao_horror',
  'arquivos_secretos_01',
  'arquivos_secretos_02',
  'arquivos_secretos_03',
  'arquivos_secretos_04',
  'arquivos_secretos_05',
  'arquivos_secretos_06',
  'arquivos_secretos_07',
  'arquivos_secretos_09',
  'arquivos_secretos_11',
];

let cachedLocalPacksRaw: Array<{
  bookId: string;
  rawJson: string;
  meta: any;
  entities: CompendiumEntity[];
}> | null = null;

function getLocalTestPacksRaw(): Array<{
  bookId: string;
  rawJson: string;
  meta: any;
  entities: CompendiumEntity[];
}> {
  if (cachedLocalPacksRaw !== null) return cachedLocalPacksRaw;
  cachedLocalPacksRaw = [];
  try {
    const nodeFs = require('node:fs');
    const nodePath = require('node:path');
    const packsDir = nodePath.resolve(__dirname, '../data/packs');
    const manifestPath = nodePath.join(packsDir, 'manifest.json');
    if (nodeFs.existsSync(manifestPath)) {
      const manifest = JSON.parse(nodeFs.readFileSync(manifestPath, 'utf8'));
      const packs = manifest?.packs || {};
      for (const entry of Object.values(packs) as any[]) {
        const packFile = nodePath.join(packsDir, entry.packFile || `${entry.bookId}.pack.json`);
        if (nodeFs.existsSync(packFile)) {
          const rawJson = nodeFs.readFileSync(packFile, 'utf8');
          let entities: CompendiumEntity[] = [];
          try {
            const parsedPack = JSON.parse(rawJson);
            if (Array.isArray(parsedPack?.entities)) {
              entities = parsedPack.entities;
            }
          } catch {}
          cachedLocalPacksRaw.push({
            bookId: entry.bookId,
            rawJson,
            entities,
            meta: {
              bookId: entry.bookId,
              packVersion: entry.packVersion || manifest.packVersion || '2026.12.08-v1',
              packSource: 'curated_pack',
              installedAt: '2026-12-08T00:00:00.000Z',
              entityCount: entry.entityCount || 0,
              pageCount: entry.pageCount || 0,
              contentSha256: entry.contentSha256,
            },
          });
        }
      }
    }
  } catch {}
  return cachedLocalPacksRaw;
}

function bumpTestStorageEpoch(): void {
  const g = globalThis as any;
  g.__ORDO_TEST_STORAGE_EPOCH__ = (g.__ORDO_TEST_STORAGE_EPOCH__ || 0) + 1;
}

export function seedDefaultUnlockedBooksForTest(): void {
  storageMap.set(
    '@ordem_paranormal:unlocked_books_v1',
    JSON.stringify(DEFAULT_TEST_UNLOCKED_BOOKS)
  );
  const localPacks = getLocalTestPacksRaw();
  if (localPacks.length > 0) {
    const metaObj: Record<string, any> = {};
    for (const item of localPacks) {
      metaObj[item.bookId] = item.meta;
      storageMap.set(`@ordem_paranormal:curated_pack_v1:${item.bookId}`, item.rawJson);
      const fsUri = `file:///mock-documents/curated_packs/${item.bookId}.pack.json`;
      mockFileSystemFiles.add(fsUri);
      mockFileSystemContents.set(fsUri, item.rawJson);
      if (item.entities.length > 0) {
        registerRuntimePackEntities(item.bookId, item.entities);
      }
    }
    storageMap.set('@ordem_paranormal:curated_packs_meta_v1', JSON.stringify(metaObj));
  }
  bumpTestStorageEpoch();
}

export function clearUnlockedBooksForTest(): void {
  storageMap.delete('@ordem_paranormal:unlocked_books_v1');
  storageMap.delete('@ordem_paranormal:curated_packs_meta_v1');
  for (const key of Array.from(storageMap.keys())) {
    if (key.startsWith('@ordem_paranormal:curated_pack_v1:')) {
      storageMap.delete(key);
    }
  }
  for (const uri of Array.from(mockFileSystemFiles)) {
    if (uri.includes('/curated_packs/')) {
      mockFileSystemFiles.delete(uri);
      mockFileSystemContents.delete(uri);
    }
  }
  resetRuntimeCompendiumStore();
  bumpTestStorageEpoch();
}

seedDefaultUnlockedBooksForTest();

const mockLocalStorage = {
  getItem: (key: string): string | null => {
    return storageMap.has(key) ? storageMap.get(key)! : null;
  },
  setItem: (key: string, value: string): void => {
    storageMap.set(key, String(value));
  },
  removeItem: (key: string): void => {
    storageMap.delete(key);
  },
  clear: (): void => {
    storageMap.clear();
  clearMockFileSystem();
  },
  key: (index: number): string | null => {
    const keys = Array.from(storageMap.keys());
    return keys[index] ?? null;
  },
  get length(): number {
    return storageMap.size;
  },
};

Object.defineProperty(dom.window, 'localStorage', {
  value: mockLocalStorage,
  configurable: true,
  writable: true,
});
(globalThis as unknown as { localStorage: unknown }).localStorage = mockLocalStorage;

export let mockWindowConfirmResult = true;
export const mockWindowAlerts: string[] = [];
export const mockShareCalls: Array<{ url: string; options?: any }> = [];
export function clearMockShareCalls() {
  mockShareCalls.length = 0;
}

export const mockContentUriCalls: string[] = [];
export let mockContentUriThrows = false;
export function setMockContentUriThrows(throwsError: boolean) {
  mockContentUriThrows = throwsError;
}
export function clearMockContentUriCalls() {
  mockContentUriCalls.length = 0;
  mockContentUriThrows = false;
}
dom.window.alert = (msg: string) => {
  mockWindowAlerts.push(String(msg));
};
dom.window.confirm = () => mockWindowConfirmResult;

export function setMockWindowConfirm(result: boolean) {
  mockWindowConfirmResult = result;
}

// Mock alerts and mobile alerts
export const mockAlertCalls: Array<{ title: string; message?: string; buttons?: any[] }> = [];
export function clearMockAlerts() {
  mockAlertCalls.length = 0;
  mockWindowAlerts.length = 0;
}

// Mock PDF Reader state for tests
export const mockPdfInstances: Array<{ props: any; ref: any }> = [];
export function clearMockPdfInstances(): void {
  mockPdfInstances.length = 0;
}

// Mock Router for Expo Router
export const mockRouter = {
  push: (href: any) => {
    mockRouter.history.push({ action: 'push', href });
  },
  replace: (href: any) => {
    mockRouter.history.push({ action: 'replace', href });
  },
  back: () => {
    mockRouter.history.push({ action: 'back' });
  },
  setParams: (params: any) => {
    Object.assign(mockRouter.params, params);
  },
  navigate: (href: any) => {
    mockRouter.history.push({ action: 'navigate', href });
  },
  history: [] as Array<{ action: string; href?: any }>,
  params: {} as Record<string, string>,
  reset: () => {
    mockRouter.history = [];
    mockRouter.params = {};
  },
};

// Safe Area Insets (Mobile simulation)
export let currentSafeAreaInsets = { top: 0, right: 0, bottom: 0, left: 0 };
export function setSafeAreaInsets(insets: { top: number; right: number; bottom: number; left: number }) {
  currentSafeAreaInsets = insets;
}

// Mobile Platform Switcher
export function setMobilePlatform(platform: 'android' | 'ios' | 'web') {
  const RN = require('react-native-web');
  if (RN && RN.Platform) {
    RN.Platform.OS = platform;
    RN.Platform.select = (obj: any) => obj[platform] ?? obj.default;
  }
  if (platform === 'android') {
    currentSafeAreaInsets = { top: 24, right: 0, bottom: 16, left: 0 };
  } else if (platform === 'ios') {
    currentSafeAreaInsets = { top: 47, right: 0, bottom: 34, left: 0 };
  } else {
    currentSafeAreaInsets = { top: 0, right: 0, bottom: 0, left: 0 };
  }
}

// Image and font asset extensions in Node
['.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.ttf', '.otf'].forEach((ext) => {
  require.extensions[ext] = (m: any, filename: string) => {
    m.exports = filename;
  };
});

// Redirect 'react-native' imports to 'react-native-web' in CommonJS resolution
const mod = Module as unknown as {
  _resolveFilename: (request: string, parent: unknown, isMain: boolean, options: unknown) => string;
};
const originalResolve = mod._resolveFilename;
mod._resolveFilename = function (request: string, parent: unknown, isMain: boolean, options: unknown) {
  if (request === 'react-native') {
    request = 'react-native-web';
  }
  return originalResolve.call(this, request, parent, isMain, options);
};

// Mock native-only packages like expo-print and expo-web-browser in Node.js
const originalRequire = Module.prototype.require;
Module.prototype.require = function (id: string) {
  if (id === 'expo-font') {
    return {
      loadAsync: async () => {},
      isLoaded: () => true,
      useFonts: () => [true, null],
    };
  }
  if (id === 'expo-linking') {
    return {
      openURL: async () => {},
      canOpenURL: async () => true,
      createURL: (path: string) => `ordo://${path}`,
      addEventListener: () => ({ remove: () => {} }),
    };
  }
  if (id === 'expo-constants') {
    return {
      default: {
        expoConfig: { extra: {} },
        manifest: {},
        platform: { web: {} },
      },
    };
  }
  if (id === 'expo-auth-session') {
    return {
      makeRedirectUri: () => 'http://localhost:8081',
      startAsync: async () => ({ type: 'success' }),
    };
  }
  if (id === 'expo-crypto') {
    const nodeCrypto = require('crypto');
    return {
      randomUUID: () => nodeCrypto.randomUUID(),
      getRandomBytes: (count: number) => nodeCrypto.randomBytes(count),
      digestStringAsync: async (_alg: string, str: string) =>
        nodeCrypto.createHash('sha256').update(str).digest('hex'),
      CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
    };
  }
  if (id === 'expo-secure-store') {
    const validateKey = (key: string) => {
      if (!key || !/^[A-Za-z0-9._-]+$/.test(key)) {
        throw new Error(
          `Invalid key provided to SecureStore (${key}). Keys must not be empty and contain only alphanumeric characters, ".", "-", and "_".`
        );
      }
    };
    return {
      isAvailableAsync: async () => true,
      getItemAsync: async (key: string) => {
        validateKey(key);
        return mockSecureStoreMap.has(key) ? mockSecureStoreMap.get(key)! : null;
      },
      setItemAsync: async (key: string, value: string) => {
        validateKey(key);
        mockSecureStoreMap.set(key, String(value));
      },
      deleteItemAsync: async (key: string) => {
        validateKey(key);
        mockSecureStoreMap.delete(key);
      },
    };
  }
  if (id === 'expo-file-system' || id === 'expo-file-system/legacy') {
    return mockFileSystemModule;
  }
  if (id === 'expo-document-picker') {
    return {
      getDocumentAsync: async () => ({ canceled: true, assets: null }),
    };
  }
  if (id === 'expo-image-manipulator') {
    const SaveFormat = { JPEG: 'jpeg', PNG: 'png', WEBP: 'webp' };
    const tinyJpegB64 = '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';
    return {
      SaveFormat,
      manipulateAsync: async () => ({
        uri: 'file:///mock-cache/manipulated_avatar.jpg',
        width: 256,
        height: 256,
        base64: tinyJpegB64,
      }),
      ImageManipulator: {
        manipulate: () => {
          const ctx = {
            resize: () => ctx,
            renderAsync: async () => ({
              width: 256,
              height: 256,
              saveAsync: async () => ({
                uri: 'file:///mock-cache/manipulated_avatar.jpg',
                width: 256,
                height: 256,
                base64: tinyJpegB64,
              }),
              release: () => {},
            }),
            release: () => {},
          };
          return ctx;
        },
      },
    };
  }
  if (id === 'expo-sharing') {
    return {
      isAvailableAsync: async () => true,
      shareAsync: async (url: string, options?: any) => {
        mockShareCalls.push({ url, options });
        return true;
      },
    };
  }
  if (id === 'expo-print') {
    return {
      printAsync: async () => {},
      printToFileAsync: async () => ({ uri: 'test.pdf' }),
    };
  }
  if (id === 'react-native-view-shot') {
    const captureRef = async () => 'file:///mock-cache/viewshot_card.png';
    return {
      __esModule: true,
      default: { captureRef },
      captureRef,
      releaseCapture: () => {},
    };
  }
  if (id === 'expo-web-browser') {
    return {
      openBrowserAsync: async () => ({ type: 'opened' }),
      WebBrowserPresentationStyle: { FULL_SCREEN: 'fullScreen' },
      maybeCompleteAuthSession: () => {},
    };
  }
  if (id === 'expo-asset') {
    return {
      Asset: {
        fromModule: () => ({ uri: 'mock' }),
      },
    };
  }
  if (id === 'expo-status-bar') {
    return {
      StatusBar: () => null,
    };
  }
  if (id === 'expo-navigation-bar') {
    return {
      __esModule: true,
      setStyle: () => {},
      setVisibilityAsync: async () => {},
    };
  }
  if (id === 'expo-system-ui') {
    return {
      __esModule: true,
      setBackgroundColorAsync: async () => {},
      getBackgroundColorAsync: async () => '#0A0A0C',
    };
  }
  if (id === 'expo-router') {
    return {
      useRouter: () => mockRouter,
      useLocalSearchParams: () => mockRouter.params,
      usePathname: () => '/',
      useSegments: () => [],
      Link: ({ children, ...props }: any) => children,
      Stack: Object.assign(({ children }: any) => children, { Screen: () => null }),
      Tabs: Object.assign(({ children }: any) => children, { Screen: () => null }),
      ThemeProvider: ({ children }: any) => children,
      DarkTheme: {
        dark: true,
        colors: {
          primary: '#DC2626',
          background: 'transparent',
          card: '#12151E',
          text: '#F3F4F6',
          border: '#262C3F',
          notification: '#DC2626',
        },
      },
      DefaultTheme: {
        dark: false,
        colors: {
          primary: '#C81E1E',
          background: 'transparent',
          card: '#FFFFFF',
          text: '#0F172A',
          border: '#CBD5E1',
          notification: '#C81E1E',
        },
      },
    };
  }
  if (id === 'react-native-safe-area-context') {
    const React = require('react');
    const { View } = require('react-native-web');
    return {
      useSafeAreaInsets: () => currentSafeAreaInsets,
      SafeAreaProvider: ({ children }: any) => children,
      SafeAreaView: ({ children, ...props }: any) => React.createElement(View, props, children),
    };
  }
  if (id === '@expo/vector-icons' || id.startsWith('@expo/vector-icons/')) {
    const React = require('react');
    const IconStub = (props: any) =>
      React.createElement('span', { 'data-testid': props.name, 'data-icon': props.name }, props.children);
    return {
      Ionicons: IconStub,
      MaterialIcons: IconStub,
      FontAwesome5: IconStub,
      Feather: IconStub,
      AntDesign: IconStub,
      MaterialCommunityIcons: IconStub,
    };
  }
  if (id === 'react-native-blob-util') {
    const mockBlobUtil = {
      fs: {
        dirs: {
          MainBundleDir: '/mock/main-bundle',
          CacheDir: 'file:///mock-cache/',
          DocumentDir: 'file:///mock-documents/',
          DownloadDir: 'file:///mock-downloads/',
        },
        exists: async (_path: string) => true,
        stat: async (_path: string) => ({ size: 1024 }),
        unlink: async (_path: string) => {},
        cp: async (_src: string, _dest: string) => {},
        mv: async (_src: string, _dest: string) => {},
        mkdir: async (_path: string) => {},
        readFile: async (_path: string, _encoding?: string) => '',
        writeFile: async (_path: string, _data: any, _encoding?: string) => {},
      },
      fetch: async () => ({
        info: () => ({ status: 200 }),
        path: () => 'file:///mock-cache/downloaded.pdf',
        readFile: async () => '',
      }),
      config: () => ({
        fetch: async () => ({
          info: () => ({ status: 200 }),
          path: () => 'file:///mock-cache/downloaded.pdf',
          readFile: async () => '',
        }),
      }),
      wrap: (path: string) => path,
    };
    (mockBlobUtil as any).default = mockBlobUtil;
    (mockBlobUtil as any).ReactNativeBlobUtil = mockBlobUtil;
    (mockBlobUtil as any).__esModule = true;
    return mockBlobUtil;
  }
  if (id === 'react-native-pdf') {
    const React = require('react');
    const { View } = require('react-native-web');
    const MockPdf = React.forwardRef((props: any, ref: any) => {
      React.useImperativeHandle(ref, () => ({
        setPage: (page: number) => {
          props.onPageChanged?.(page, props.numberOfPages || 100);
        },
      }));

      React.useEffect(() => {
        mockPdfInstances.push({ props, ref });
        const rawUri = props.source?.uri || (typeof props.source === 'string' ? props.source : props.uri);
        if (!rawUri) return;
        const uri = String(rawUri);
        if (uri.includes('invalid') || uri.includes('error') || uri.includes('fail')) {
          props.onError?.(new Error(`Mock PDF Load Error for uri: ${uri}`));
        } else if (props.onLoadComplete) {
          props.onLoadComplete(props.numberOfPages || 100, uri);
        }
      }, [props.source?.uri, props.uri]);

      return React.createElement(
        View,
        {
          testID: props.testID || 'native-pdf-reader',
          style: props.style,
          onError: props.onError,
          onPageChanged: props.onPageChanged,
          onLoadComplete: props.onLoadComplete,
          source: props.source,
          page: props.page,
          horizontal: props.horizontal,
          enablePaging: props.enablePaging,
        },
        props.children
      );
    });
    MockPdf.displayName = 'MockPdf';
    (MockPdf as any).default = MockPdf;
    (MockPdf as any).Pdf = MockPdf;
    (MockPdf as any).__esModule = true;
    return MockPdf;
  }
  // eslint-disable-next-line prefer-rest-params
  return originalRequire.apply(this, arguments as unknown as [id: string]);
};

// Polyfill Alert in react-native-web
try {
  const RN = require('react-native-web');
  if (RN) {
    if (!RN.Alert) RN.Alert = {};
    RN.Alert.alert = (title: string, message?: string, buttons?: any[]) => {
      mockAlertCalls.push({ title, message, buttons });
      if (buttons && buttons.length > 0) {
        const confirmBtn = buttons.find((b: any) => b.style !== 'cancel') || buttons[0];
        if (confirmBtn && typeof confirmBtn.onPress === 'function') {
          confirmBtn.onPress();
        }
      }
    };
  }
} catch {
  // Ignored if react-native-web is not yet loaded
}

export function resetMockStorage(): void {
  storageMap.clear();
  mockSecureStoreMap.clear();
  try {
    dom.window.sessionStorage?.clear();
  } catch {}
  clearMockFileSystem();
  seedDefaultUnlockedBooksForTest();
  clearMockAlerts();
  clearMockShareCalls();
  clearMockContentUriCalls();
  clearMockPdfInstances();
  mockRouter.reset();
}

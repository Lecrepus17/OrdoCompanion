function getPlatformOs(): string {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const rn = require('react-native');
    if (rn?.Platform?.OS) return String(rn.Platform.OS);
  } catch {}
  return typeof document !== 'undefined' ? 'web' : 'node';
}

/**
 * Teto seguro de 96KB por retrato de agente para equilibrar qualidade visual (256x256 JPEG)
 * e proteção ao AsyncStorage no Android, backup único JSON e SYNC_AVATAR no VTT.
 */
export const MAX_AVATAR_BYTES = 96 * 1024;
export const MAX_AVATAR_KB = Math.round(MAX_AVATAR_BYTES / 1024);
export const AVATAR_DIRECT_PASSTHROUGH_BYTES = 40 * 1024;
export const AVATAR_TARGET_DIMENSION = 256;
export const MAX_RAW_PICKED_AVATAR_BYTES = 15 * 1024 * 1024;

const ALLOWED_AVATAR_MIME_REGEX =
  /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\s]+)$/i;

export interface AvatarValidationResult {
  valid: boolean;
  bytes: number;
  reason?: string;
}

export interface PickAvatarResult {
  ok: boolean;
  cancelled?: boolean;
  dataUri?: string;
  bytes?: number;
  reason?: string;
}

/**
 * Calcula o tamanho exato em bytes de um Data URI Base64 (100% compatível com Hermes).
 */
export function estimateDataUriBytes(dataUri: string): number {
  if (!dataUri || typeof dataUri !== 'string') return 0;
  const commaIdx = dataUri.indexOf(',');
  if (commaIdx === -1) return 0;
  const b64 = dataUri.slice(commaIdx + 1).replace(/\s+/g, '');
  if (!b64) return 0;
  let padding = 0;
  if (b64.endsWith('==')) padding = 2;
  else if (b64.endsWith('=')) padding = 1;
  return Math.max(0, Math.floor((b64.length * 3) / 4) - padding);
}

/**
 * Valida formato MIME e teto estrito de 96KB para o retrato do agente.
 */
export function validateAvatarDataUri(uri?: string | null): AvatarValidationResult {
  if (!uri || typeof uri !== 'string') {
    return { valid: false, bytes: 0, reason: 'Imagem não informada.' };
  }
  const trimmed = uri.trim();
  if (!ALLOWED_AVATAR_MIME_REGEX.test(trimmed)) {
    return {
      valid: false,
      bytes: 0,
      reason: 'Formato inválido. Utilize JPEG, PNG ou WebP em Base64.',
    };
  }
  const bytes = estimateDataUriBytes(trimmed);
  if (bytes <= 0) {
    return { valid: false, bytes: 0, reason: 'Arquivo de imagem vazio.' };
  }
  if (bytes > MAX_AVATAR_BYTES) {
    const kb = Math.ceil(bytes / 1024);
    return {
      valid: false,
      bytes,
      reason: `A imagem possui ${kb}KB e excede o limite de ${MAX_AVATAR_KB}KB.`,
    };
  }
  return { valid: true, bytes };
}

export function formatAvatarSizeKb(uri?: string | null): string {
  const bytes = uri ? estimateDataUriBytes(uri) : 0;
  if (bytes <= 0) return '0 KB';
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function inferMimeFromFilename(name?: string | null, mime?: string | null): 'jpeg' | 'png' | 'webp' {
  const raw = `${mime || ''} ${name || ''}`.toLowerCase();
  if (raw.includes('png')) return 'png';
  if (raw.includes('webp')) return 'webp';
  return 'jpeg';
}

/**
 * Redimensiona e comprime imagem no navegador (Web/PC) usando Canvas offscreen até <= 96KB.
 */
async function pickAndCompressAvatarOnWeb(): Promise<PickAvatarResult> {
  if (getPlatformOs() !== 'web' || typeof document === 'undefined') {
    return { ok: false, reason: 'Seletor Web indisponível neste ambiente.' };
  }

  return new Promise((resolve) => {
    try {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/jpeg,image/png,image/webp';
      input.style.display = 'none';

      let settled = false;
      const cleanup = () => {
        try {
          if (input.parentNode) input.parentNode.removeChild(input);
        } catch {}
      };
      const finish = (res: PickAvatarResult) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(res);
      };

      input.onchange = async () => {
        const file = input.files?.[0];
        if (!file) {
          finish({ ok: false, cancelled: true });
          return;
        }
        try {
          const objectUrl =
            typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
              ? URL.createObjectURL(file)
              : null;

          if (!objectUrl || typeof Image === 'undefined') {
            // Fallback via FileReader sem redimensionamento se Canvas/Image indisponível
            if (typeof FileReader !== 'undefined') {
              const reader = new FileReader();
              reader.onload = () => {
                const uri = String(reader.result || '');
                const check = validateAvatarDataUri(uri);
                if (!check.valid) {
                  finish({ ok: false, reason: check.reason });
                } else {
                  finish({ ok: true, dataUri: uri, bytes: check.bytes });
                }
              };
              reader.onerror = () => finish({ ok: false, reason: 'Falha ao ler arquivo de imagem.' });
              reader.readAsDataURL(file);
              return;
            }
            finish({ ok: false, reason: 'Processamento de imagem indisponível.' });
            return;
          }

          const img = new Image();
          img.onload = () => {
            try {
              const dimensions = [AVATAR_TARGET_DIMENSION, 192, 144, 112];
              const qualities = [0.84, 0.72, 0.58, 0.44, 0.32];

              for (const dim of dimensions) {
                const canvas = document.createElement('canvas');
                canvas.width = dim;
                canvas.height = dim;
                const ctx = canvas.getContext('2d');
                if (!ctx) continue;

                const srcW = img.naturalWidth || img.width || dim;
                const srcH = img.naturalHeight || img.height || dim;
                const side = Math.min(srcW, srcH);
                const sx = Math.max(0, Math.floor((srcW - side) / 2));
                const sy = Math.max(0, Math.floor((srcH - side) / 2));

                ctx.clearRect(0, 0, dim, dim);
                ctx.drawImage(img, sx, sy, side, side, 0, 0, dim, dim);

                for (const q of qualities) {
                  const dataUri = canvas.toDataURL('image/jpeg', q);
                  const check = validateAvatarDataUri(dataUri);
                  if (check.valid) {
                    URL.revokeObjectURL(objectUrl);
                    finish({ ok: true, dataUri, bytes: check.bytes });
                    return;
                  }
                }
              }

              URL.revokeObjectURL(objectUrl);
              finish({
                ok: false,
                reason: `Não foi possível comprimir a imagem para até ${MAX_AVATAR_KB}KB. Escolha uma imagem menor.`,
              });
            } catch {
              try {
                URL.revokeObjectURL(objectUrl);
              } catch {}
              finish({ ok: false, reason: 'Erro ao comprimir imagem no navegador.' });
            }
          };
          img.onerror = () => {
            try {
              URL.revokeObjectURL(objectUrl);
            } catch {}
            finish({ ok: false, reason: 'Arquivo de imagem inválido ou corrompido.' });
          };
          img.src = objectUrl;
        } catch {
          finish({ ok: false, reason: 'Falha ao processar a imagem selecionada.' });
        }
      };

      input.oncancel = () => finish({ ok: false, cancelled: true });
      document.body.appendChild(input);
      input.click();
    } catch {
      resolve({ ok: false, reason: 'Não foi possível abrir o seletor de arquivos.' });
    }
  });
}

function loadImageManipulatorSafe(): any | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    return require('expo-image-manipulator');
  } catch {
    return null;
  }
}

function loadLegacyFileSystemSafe(): any | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    return require('expo-file-system/legacy');
  } catch {
    return null;
  }
}

/**
 * Redimensiona e comprime uma URI de imagem nativa (Android/iOS) usando expo-image-manipulator
 * em passos progressivos (256->192->144->112px, JPEG) até caber no teto seguro de MAX_AVATAR_BYTES.
 */
export async function compressNativeAvatarUri(
  uri: string,
  deps?: { manipulator?: any; fileSystem?: any }
): Promise<PickAvatarResult> {
  if (!uri || typeof uri !== 'string') {
    return { ok: false, reason: 'URI da imagem inválida.' };
  }

  const manipulator = deps?.manipulator ?? loadImageManipulatorSafe();
  if (!manipulator) {
    return {
      ok: false,
      reason: 'Compressor de imagem nativo indisponível neste dispositivo.',
    };
  }

  const fileSystem = deps?.fileSystem ?? loadLegacyFileSystemSafe();
  const jpegFormat = manipulator.SaveFormat?.JPEG || 'jpeg';
  const dimensions = [AVATAR_TARGET_DIMENSION, 192, 144, 112];
  const qualities = [0.82, 0.68, 0.54, 0.4, 0.28];
  let lastBytes = 0;

  try {
    for (const dim of dimensions) {
      for (const quality of qualities) {
        let result: { uri?: string; base64?: string } | null = null;

        if (typeof manipulator.ImageManipulator?.manipulate === 'function') {
          let context: any = null;
          let imageRef: any = null;
          try {
            context = manipulator.ImageManipulator.manipulate(uri, {
              maxWidth: dim * 2,
              maxHeight: dim * 2,
            });
            if (typeof context?.resize === 'function') {
              context = context.resize({ width: dim });
            }
            imageRef = await context.renderAsync();
            if (
              typeof imageRef?.height === 'number' &&
              typeof imageRef?.width === 'number' &&
              imageRef.height > dim * 1.5 &&
              imageRef.height > imageRef.width
            ) {
              try {
                imageRef?.release?.();
              } catch {}
              try {
                context?.release?.();
              } catch {}
              imageRef = null;
              context = manipulator.ImageManipulator.manipulate(uri, {
                maxWidth: dim * 2,
                maxHeight: dim * 2,
              });
              if (typeof context?.resize === 'function') {
                context = context.resize({ height: dim });
              }
              imageRef = await context.renderAsync();
            }
            result = await imageRef.saveAsync({
              compress: quality,
              format: jpegFormat,
              base64: true,
            });
          } finally {
            try {
              imageRef?.release?.();
            } catch {}
            try {
              context?.release?.();
            } catch {}
          }
        } else if (typeof manipulator.manipulateAsync === 'function') {
          result = await manipulator.manipulateAsync(
            uri,
            [{ resize: { width: dim } }],
            {
              compress: quality,
              format: jpegFormat,
              base64: true,
            }
          );
        } else {
          return {
            ok: false,
            reason: 'API de manipulação de imagem não suportada nesta versão.',
          };
        }

        let base64 = result?.base64 || '';
        const tempUri = result?.uri;

        try {
          if (!base64 && tempUri && typeof fileSystem?.readAsStringAsync === 'function') {
            base64 = await fileSystem.readAsStringAsync(tempUri, {
              encoding: fileSystem.EncodingType?.Base64 || 'base64',
            });
          }
        } finally {
          if (tempUri && tempUri !== uri && typeof fileSystem?.deleteAsync === 'function') {
            try {
              await fileSystem.deleteAsync(tempUri, { idempotent: true });
            } catch {}
          }
        }

        if (!base64) continue;

        const dataUri = `data:image/jpeg;base64,${base64}`;
        const check = validateAvatarDataUri(dataUri);
        lastBytes = check.bytes || lastBytes;
        if (check.valid) {
          return { ok: true, dataUri, bytes: check.bytes };
        }
      }
    }

    const lastKb = lastBytes > 0 ? Math.ceil(lastBytes / 1024) : 0;
    return {
      ok: false,
      reason: lastKb > 0
        ? `Mesmo após compressão automática (${lastKb}KB), a imagem excede o limite de ${MAX_AVATAR_KB}KB. Escolha outra imagem.`
        : `Não foi possível comprimir a imagem para até ${MAX_AVATAR_KB}KB. Escolha uma imagem menor.`,
    };
  } catch {
    return {
      ok: false,
      reason: 'Não foi possível comprimir a imagem selecionada no dispositivo.',
    };
  }
}

/**
 * Seleciona retrato no Android/iOS via Document Picker sem permissões invasivas de galeria,
 * comprimindo automaticamente imagens maiores quando necessário até o teto seguro de 96KB.
 */
async function pickAvatarOnNative(): Promise<PickAvatarResult> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const DocumentPicker = require('expo-document-picker');
    const FileSystem = loadLegacyFileSystemSafe();

    const res = await DocumentPicker.getDocumentAsync({
      type: ['image/jpeg', 'image/png', 'image/webp'],
      copyToCacheDirectory: true,
    });

    if (!res || res.canceled || !res.assets || res.assets.length === 0) {
      return { ok: false, cancelled: true };
    }

    const asset = res.assets[0];
    let rawSize: number | undefined = typeof asset.size === 'number' ? asset.size : undefined;

    if (rawSize === undefined && FileSystem?.getInfoAsync) {
      try {
        const info = await FileSystem.getInfoAsync(asset.uri);
        if (info?.exists && typeof info.size === 'number') {
          rawSize = info.size;
        }
      } catch {}
    }

    if (typeof rawSize === 'number' && rawSize > MAX_RAW_PICKED_AVATAR_BYTES) {
      const mb = (rawSize / (1024 * 1024)).toFixed(1);
      return {
        ok: false,
        reason: `A imagem escolhida tem ${mb}MB e excede o máximo bruto suportado (${Math.round(MAX_RAW_PICKED_AVATAR_BYTES / (1024 * 1024))}MB) para processamento seguro.`,
      };
    }

    // Apenas imagens já muito compactas (<= 40KB) pulam a recompressão; acima disso padroniza em JPEG <= 96KB
    if (
      typeof rawSize === 'number' &&
      rawSize > 0 &&
      rawSize <= AVATAR_DIRECT_PASSTHROUGH_BYTES &&
      FileSystem?.readAsStringAsync
    ) {
      const base64 = await FileSystem.readAsStringAsync(asset.uri, {
        encoding: FileSystem.EncodingType?.Base64 || 'base64',
      });
      const mime = inferMimeFromFilename(asset.name, asset.mimeType);
      const dataUri = `data:image/${mime};base64,${base64}`;
      const check = validateAvatarDataUri(dataUri);
      if (check.valid) {
        return { ok: true, dataUri, bytes: check.bytes };
      }
    }

    // Compressão automática no Android/iOS via expo-image-manipulator
    const compressed = await compressNativeAvatarUri(asset.uri, { fileSystem: FileSystem });
    if (compressed.ok) {
      return compressed;
    }

    // Fallback seguro caso o compressor não esteja disponível e a imagem não exceda o teto
    if ((rawSize === undefined || rawSize <= MAX_AVATAR_BYTES) && FileSystem?.readAsStringAsync) {
      const base64 = await FileSystem.readAsStringAsync(asset.uri, {
        encoding: FileSystem.EncodingType?.Base64 || 'base64',
      });
      const mime = inferMimeFromFilename(asset.name, asset.mimeType);
      const dataUri = `data:image/${mime};base64,${base64}`;
      const check = validateAvatarDataUri(dataUri);
      if (check.valid) {
        return { ok: true, dataUri, bytes: check.bytes };
      }
      return { ok: false, reason: check.reason || compressed.reason };
    }

    const kbHint = typeof rawSize === 'number' ? ` (${Math.ceil(rawSize / 1024)}KB)` : '';
    return {
      ok: false,
      reason:
        compressed.reason ||
        `A imagem escolhida${kbHint} excede o limite de ${MAX_AVATAR_KB}KB e não pôde ser comprimida.`,
    };
  } catch {
    return { ok: false, reason: 'Não foi possível selecionar o arquivo de imagem.' };
  }
}

/**
 * Seleciona o retrato do agente de forma segura por plataforma (Web Canvas <= 96KB ou Native Picker + Manipulator <= 96KB).
 */
export async function pickAgentAvatar(): Promise<PickAvatarResult> {
  if (getPlatformOs() === 'web') {
    return pickAndCompressAvatarOnWeb();
  }
  return pickAvatarOnNative();
}

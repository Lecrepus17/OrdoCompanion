function getPlatformOs(): string {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const rn = require('react-native');
    if (rn?.Platform?.OS) return String(rn.Platform.OS);
  } catch {}
  return typeof document !== 'undefined' ? 'web' : 'node';
}

/**
 * Teto estrito de 40KB por retrato de agente para proteger o limite de ~6MB do AsyncStorage no Android
 * e evitar payloads pesados na sincronização.
 */
export const MAX_AVATAR_BYTES = 40 * 1024;
export const AVATAR_TARGET_DIMENSION = 192;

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
 * Valida formato MIME e teto estrito de 40KB para o retrato do agente.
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
      reason: `A imagem possui ${kb}KB e excede o limite de 40KB.`,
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
 * Redimensiona e comprime imagem no navegador (Web/PC) usando Canvas offscreen até <= 40KB.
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
              const dimensions = [AVATAR_TARGET_DIMENSION, 144, 112];
              const qualities = [0.78, 0.62, 0.48, 0.34];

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
                reason: 'Não foi possível comprimir a imagem para até 40KB. Escolha uma imagem menor.',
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

/**
 * Seleciona retrato no Android/iOS via Photo/Document Picker sem permissões invasivas de galeria,
 * validando estritamente o teto de 40KB antes de persistir.
 */
async function pickAvatarOnNative(): Promise<PickAvatarResult> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const DocumentPicker = require('expo-document-picker');
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const FileSystem = require('expo-file-system/legacy');

    const res = await DocumentPicker.getDocumentAsync({
      type: ['image/jpeg', 'image/png', 'image/webp'],
      copyToCacheDirectory: true,
    });

    if (!res || res.canceled || !res.assets || res.assets.length === 0) {
      return { ok: false, cancelled: true };
    }

    const asset = res.assets[0];
    if (typeof asset.size === 'number' && asset.size > MAX_AVATAR_BYTES) {
      const kb = Math.ceil(asset.size / 1024);
      return {
        ok: false,
        reason: `A imagem escolhida tem ${kb}KB. No celular, selecione uma imagem otimizada de até 40KB.`,
      };
    }

    const info = await FileSystem.getInfoAsync(asset.uri);
    if (info?.exists && typeof info.size === 'number' && info.size > MAX_AVATAR_BYTES) {
      const kb = Math.ceil(info.size / 1024);
      return {
        ok: false,
        reason: `A imagem escolhida tem ${kb}KB e ultrapassa o limite de 40KB.`,
      };
    }

    const base64 = await FileSystem.readAsStringAsync(asset.uri, {
      encoding: FileSystem.EncodingType?.Base64 || 'base64',
    });
    const mime = inferMimeFromFilename(asset.name, asset.mimeType);
    const dataUri = `data:image/${mime};base64,${base64}`;
    const check = validateAvatarDataUri(dataUri);

    if (!check.valid) {
      return { ok: false, reason: check.reason };
    }
    return { ok: true, dataUri, bytes: check.bytes };
  } catch {
    return { ok: false, reason: 'Não foi possível selecionar o arquivo de imagem.' };
  }
}

/**
 * Seleciona o retrato do agente de forma segura por plataforma (Web Canvas <= 40KB ou Native Picker <= 40KB).
 */
export async function pickAgentAvatar(): Promise<PickAvatarResult> {
  if (getPlatformOs() === 'web') {
    return pickAndCompressAvatarOnWeb();
  }
  return pickAvatarOnNative();
}

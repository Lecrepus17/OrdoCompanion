import { estimateDataUriBytes } from './agentAvatar';

function getPlatformOs(): string {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const rn = require('react-native');
    if (rn?.Platform?.OS) return String(rn.Platform.OS);
  } catch {}
  return typeof document !== 'undefined' ? 'web' : 'node';
}

/**
 * Teto estrito de 48KB por símbolo de ritual (240x240) para permitir dezenas de rituais
 * autorais/editados sem risco de estourar o CursorWindow (~2MB) do AsyncStorage no Android
 * nem inflar backups no Google Drive.
 */
export const MAX_RITUAL_SYMBOL_BYTES = 48 * 1024;
export const MAX_RITUAL_SYMBOL_KB = Math.round(MAX_RITUAL_SYMBOL_BYTES / 1024);
export const RITUAL_SYMBOL_PASSTHROUGH_BYTES = 36 * 1024;
export const RITUAL_SYMBOL_TARGET_DIMENSION = 240;
export const MAX_RAW_PICKED_SYMBOL_BYTES = 15 * 1024 * 1024;

const ALLOWED_SYMBOL_MIME_REGEX =
  /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\s]+)$/i;

export interface RitualSymbolValidationResult {
  valid: boolean;
  bytes: number;
  reason?: string;
}

export interface PickRitualSymbolResult {
  ok: boolean;
  cancelled?: boolean;
  dataUri?: string;
  bytes?: number;
  reason?: string;
}

export function validateRitualSymbolDataUri(
  uri?: string | null
): RitualSymbolValidationResult {
  if (!uri || typeof uri !== 'string') {
    return { valid: false, bytes: 0, reason: 'Imagem do símbolo não informada.' };
  }
  const trimmed = uri.trim();
  if (!ALLOWED_SYMBOL_MIME_REGEX.test(trimmed)) {
    return {
      valid: false,
      bytes: 0,
      reason: 'Formato inválido. Utilize PNG, JPEG ou WebP em Base64.',
    };
  }
  const bytes = estimateDataUriBytes(trimmed);
  if (bytes <= 0) {
    return { valid: false, bytes: 0, reason: 'Arquivo de imagem vazio.' };
  }
  if (bytes > MAX_RITUAL_SYMBOL_BYTES) {
    const kb = Math.ceil(bytes / 1024);
    return {
      valid: false,
      bytes,
      reason: `O símbolo possui ${kb}KB e excede o limite seguro de ${MAX_RITUAL_SYMBOL_KB}KB.`,
    };
  }
  return { valid: true, bytes };
}

export function formatRitualSymbolSizeKb(uri?: string | null): string {
  const bytes = uri ? estimateDataUriBytes(uri) : 0;
  if (bytes <= 0) return '0 KB';
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function inferMimeFromFilename(
  name?: string | null,
  mime?: string | null
): 'jpeg' | 'png' | 'webp' {
  const raw = `${mime || ''} ${name || ''}`.toLowerCase();
  if (raw.includes('png')) return 'png';
  if (raw.includes('webp')) return 'webp';
  return 'jpeg';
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

async function pickAndCompressSymbolOnWeb(): Promise<PickRitualSymbolResult> {
  if (getPlatformOs() !== 'web' || typeof document === 'undefined') {
    return { ok: false, reason: 'Seletor Web indisponível neste ambiente.' };
  }

  return new Promise((resolve) => {
    try {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/png,image/jpeg,image/webp';
      input.style.display = 'none';

      let settled = false;
      const cleanup = () => {
        try {
          if (input.parentNode) input.parentNode.removeChild(input);
        } catch {}
      };
      const finish = (res: PickRitualSymbolResult) => {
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
            if (typeof FileReader !== 'undefined') {
              const reader = new FileReader();
              reader.onload = () => {
                const uri = String(reader.result || '');
                const check = validateRitualSymbolDataUri(uri);
                if (!check.valid) {
                  finish({ ok: false, reason: check.reason });
                } else {
                  finish({ ok: true, dataUri: uri, bytes: check.bytes });
                }
              };
              reader.onerror = () =>
                finish({ ok: false, reason: 'Falha ao ler arquivo do símbolo.' });
              reader.readAsDataURL(file);
              return;
            }
            finish({ ok: false, reason: 'Processamento de imagem indisponível.' });
            return;
          }

          const img = new Image();
          img.onload = () => {
            try {
              const dimensions = [RITUAL_SYMBOL_TARGET_DIMENSION, 192, 152, 120];
              const qualities = [0.84, 0.7, 0.56, 0.42, 0.3];
              const isPngOrWebp = /png|webp/i.test(file.type || file.name || '');

              for (const dim of dimensions) {
                const canvas = document.createElement('canvas');
                canvas.width = dim;
                canvas.height = dim;
                const ctx = canvas.getContext('2d');
                if (!ctx) continue;

                const srcW = img.naturalWidth || img.width || dim;
                const srcH = img.naturalHeight || img.height || dim;
                const scale = Math.min(dim / srcW, dim / srcH);
                const drawW = Math.max(1, Math.round(srcW * scale));
                const drawH = Math.max(1, Math.round(srcH * scale));
                const dx = Math.floor((dim - drawW) / 2);
                const dy = Math.floor((dim - drawH) / 2);

                // Tenta preservar transparência em WebP/PNG se couber em 48KB
                if (isPngOrWebp) {
                  ctx.clearRect(0, 0, dim, dim);
                  ctx.drawImage(img, 0, 0, srcW, srcH, dx, dy, drawW, drawH);
                  for (const q of [0.82, 0.65, 0.48]) {
                    const webpUri = canvas.toDataURL('image/webp', q);
                    if (webpUri.startsWith('data:image/webp')) {
                      const checkWebp = validateRitualSymbolDataUri(webpUri);
                      if (checkWebp.valid) {
                        URL.revokeObjectURL(objectUrl);
                        finish({ ok: true, dataUri: webpUri, bytes: checkWebp.bytes });
                        return;
                      }
                    }
                  }
                  const pngUri = canvas.toDataURL('image/png');
                  const checkPng = validateRitualSymbolDataUri(pngUri);
                  if (checkPng.valid) {
                    URL.revokeObjectURL(objectUrl);
                    finish({ ok: true, dataUri: pngUri, bytes: checkPng.bytes });
                    return;
                  }
                }

                // Fallback JPEG com fundo branco limpo (ótimo para símbolos escaneados e impressão A4)
                ctx.fillStyle = '#FFFFFF';
                ctx.fillRect(0, 0, dim, dim);
                ctx.drawImage(img, 0, 0, srcW, srcH, dx, dy, drawW, drawH);

                for (const q of qualities) {
                  const dataUri = canvas.toDataURL('image/jpeg', q);
                  const check = validateRitualSymbolDataUri(dataUri);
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
                reason: `Não foi possível comprimir o símbolo para até ${MAX_RITUAL_SYMBOL_KB}KB. Escolha uma imagem mais simples.`,
              });
            } catch {
              try {
                URL.revokeObjectURL(objectUrl);
              } catch {}
              finish({ ok: false, reason: 'Erro ao comprimir símbolo no navegador.' });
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
          finish({ ok: false, reason: 'Falha ao processar o símbolo selecionado.' });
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

export async function compressNativeRitualSymbolUri(
  uri: string,
  deps?: { manipulator?: any; fileSystem?: any }
): Promise<PickRitualSymbolResult> {
  if (!uri || typeof uri !== 'string') {
    return { ok: false, reason: 'URI do símbolo inválida.' };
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
  const dimensions = [RITUAL_SYMBOL_TARGET_DIMENSION, 184, 144, 112];
  const qualities = [0.8, 0.64, 0.5, 0.36, 0.26];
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
        const check = validateRitualSymbolDataUri(dataUri);
        lastBytes = check.bytes || lastBytes;
        if (check.valid) {
          return { ok: true, dataUri, bytes: check.bytes };
        }
      }
    }

    const lastKb = lastBytes > 0 ? Math.ceil(lastBytes / 1024) : 0;
    return {
      ok: false,
      reason:
        lastKb > 0
          ? `Mesmo após compressão (${lastKb}KB), o símbolo excede ${MAX_RITUAL_SYMBOL_KB}KB. Escolha outra imagem.`
          : `Não foi possível comprimir o símbolo para até ${MAX_RITUAL_SYMBOL_KB}KB.`,
    };
  } catch {
    return {
      ok: false,
      reason: 'Não foi possível comprimir o símbolo selecionado no dispositivo.',
    };
  }
}

async function pickSymbolOnNative(): Promise<PickRitualSymbolResult> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const DocumentPicker = require('expo-document-picker');
    const FileSystem = loadLegacyFileSystemSafe();

    const res = await DocumentPicker.getDocumentAsync({
      type: ['image/png', 'image/jpeg', 'image/webp'],
      copyToCacheDirectory: true,
    });

    if (!res || res.canceled || !res.assets || res.assets.length === 0) {
      return { ok: false, cancelled: true };
    }

    const asset = res.assets[0];
    let rawSize: number | undefined =
      typeof asset.size === 'number' ? asset.size : undefined;

    if (rawSize === undefined && FileSystem?.getInfoAsync) {
      try {
        const info = await FileSystem.getInfoAsync(asset.uri);
        if (info?.exists && typeof info.size === 'number') {
          rawSize = info.size;
        }
      } catch {}
    }

    if (typeof rawSize === 'number' && rawSize > MAX_RAW_PICKED_SYMBOL_BYTES) {
      const mb = (rawSize / (1024 * 1024)).toFixed(1);
      return {
        ok: false,
        reason: `A imagem escolhida tem ${mb}MB e excede o máximo bruto suportado (15MB).`,
      };
    }

    // Imagens já leves (<= 36KB, ex.: PNG transparente de sigilo) entram sem perder transparência
    if (
      typeof rawSize === 'number' &&
      rawSize > 0 &&
      rawSize <= RITUAL_SYMBOL_PASSTHROUGH_BYTES &&
      FileSystem?.readAsStringAsync
    ) {
      const base64 = await FileSystem.readAsStringAsync(asset.uri, {
        encoding: FileSystem.EncodingType?.Base64 || 'base64',
      });
      const mime = inferMimeFromFilename(asset.name, asset.mimeType);
      const dataUri = `data:image/${mime};base64,${base64}`;
      const check = validateRitualSymbolDataUri(dataUri);
      if (check.valid) {
        return { ok: true, dataUri, bytes: check.bytes };
      }
    }

    const compressed = await compressNativeRitualSymbolUri(asset.uri, {
      fileSystem: FileSystem,
    });
    if (compressed.ok) {
      return compressed;
    }

    if (
      (rawSize === undefined || rawSize <= MAX_RITUAL_SYMBOL_BYTES) &&
      FileSystem?.readAsStringAsync
    ) {
      const base64 = await FileSystem.readAsStringAsync(asset.uri, {
        encoding: FileSystem.EncodingType?.Base64 || 'base64',
      });
      const mime = inferMimeFromFilename(asset.name, asset.mimeType);
      const dataUri = `data:image/${mime};base64,${base64}`;
      const check = validateRitualSymbolDataUri(dataUri);
      if (check.valid) {
        return { ok: true, dataUri, bytes: check.bytes };
      }
      return { ok: false, reason: check.reason || compressed.reason };
    }

    return {
      ok: false,
      reason:
        compressed.reason ||
        `O símbolo escolhido excede o limite de ${MAX_RITUAL_SYMBOL_KB}KB.`,
    };
  } catch {
    return { ok: false, reason: 'Não foi possível selecionar o arquivo do símbolo.' };
  }
}

export async function pickRitualSymbolImage(): Promise<PickRitualSymbolResult> {
  if (getPlatformOs() === 'web') {
    return pickAndCompressSymbolOnWeb();
  }
  return pickSymbolOnNative();
}

/**
 * Gera um sigilo esotérico vetorial SVG (0 KB de armazenamento) baseado no Elemento Paranormal
 * quando o ritual não possui imagem própria anexada.
 */
export function renderElementalSigilSvgMarkup(
  element?: string | null,
  strokeColor = '#111827',
  accentColor = '#4B5563',
  cx = 100,
  cy = 100,
  radius = 74
): string {
  const el = (element || '').trim().toLowerCase();
  const r = radius;
  const rInner = Math.round(r * 0.72);
  const rCore = Math.round(r * 0.36);

  if (el.includes('sangue')) {
    // Sigilo visceral de Sangue: losango duplo espinhoso + gota/cálice central
    return `
      <g fill="none" stroke="${strokeColor}" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="${cx}" cy="${cy}" r="${r}" stroke-width="2.6" />
        <circle cx="${cx}" cy="${cy}" r="${rInner}" stroke="${accentColor}" stroke-width="1.5" stroke-dasharray="6 4" />
        <polygon points="${cx},${cy - r + 6} ${cx + r * 0.62},${cy} ${cx},${cy + r - 6} ${cx - r * 0.62},${cy}" stroke-width="2.5" />
        <path d="M${cx - r * 0.52},${cy - r * 0.52} L${cx + r * 0.52},${cy + r * 0.52} M${cx + r * 0.52},${cy - r * 0.52} L${cx - r * 0.52},${cy + r * 0.52}" stroke-width="1.8" opacity="0.8" />
        <path d="M${cx},${cy - rCore * 1.15} C${cx + rCore * 0.9},${cy - rCore * 0.1} ${cx + rCore * 0.85},${cy + rCore} ${cx},${cy + rCore} C${cx - rCore * 0.85},${cy + rCore} ${cx - rCore * 0.9},${cy - rCore * 0.1} ${cx},${cy - rCore * 1.15} Z" stroke-width="2.4" fill="${accentColor}" fill-opacity="0.16" />
      </g>
    `.trim();
  }

  if (el.includes('morte')) {
    // Sigilo de Morte: espiral hipnótica temporal + ampulheta entrópica
    return `
      <g fill="none" stroke="${strokeColor}" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="${cx}" cy="${cy}" r="${r}" stroke-width="2.6" />
        <circle cx="${cx}" cy="${cy}" r="${Math.round(r * 0.82)}" stroke="${accentColor}" stroke-width="1.6" stroke-dasharray="10 5" />
        <path d="M${cx},${cy} m0,-6 a6,6 0 1,1 -6,6 a14,14 0 1,1 14,14 a24,24 0 1,1 -24,-24 a36,36 0 1,1 36,36 a48,48 0 1,1 -48,-48" stroke-width="2.3" />
        <line x1="${cx}" y1="${cy - r}" x2="${cx}" y2="${cy - rInner}" stroke-width="2" />
        <line x1="${cx}" y1="${cy + rInner}" x2="${cx}" y2="${cy + r}" stroke-width="2" />
      </g>
    `.trim();
  }

  if (el.includes('conhecimento')) {
    // Sigilo de Conhecimento: hexagrama geométrico sagrado + olho da verdade
    const h = Math.round(r * 0.82);
    const w = Math.round(r * 0.71);
    return `
      <g fill="none" stroke="${strokeColor}" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="${cx}" cy="${cy}" r="${r}" stroke-width="2.5" />
        <circle cx="${cx}" cy="${cy}" r="${rInner}" stroke="${accentColor}" stroke-width="1.4" />
        <polygon points="${cx},${cy - h} ${cx + w},${cy + Math.round(h * 0.5)} ${cx - w},${cy + Math.round(h * 0.5)}" stroke-width="2.1" />
        <polygon points="${cx},${cy + h} ${cx + w},${cy - Math.round(h * 0.5)} ${cx - w},${cy - Math.round(h * 0.5)}" stroke-width="2.1" />
        <path d="M${cx - rCore * 1.25},${cy} Q${cx},${cy - rCore * 0.95} ${cx + rCore * 1.25},${cy} Q${cx},${cy + rCore * 0.95} ${cx - rCore * 1.25},${cy} Z" stroke-width="2.2" fill="${accentColor}" fill-opacity="0.14" />
        <circle cx="${cx}" cy="${cy}" r="${Math.max(4, Math.round(rCore * 0.34))}" fill="${strokeColor}" />
      </g>
    `.trim();
  }

  if (el.includes('energia')) {
    // Sigilo de Energia: anéis quebrados caóticos + fulgor elétrico central
    return `
      <g fill="none" stroke="${strokeColor}" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="${cx}" cy="${cy}" r="${r}" stroke-width="2.5" stroke-dasharray="22 7 8 7" />
        <circle cx="${cx}" cy="${cy}" r="${rInner}" stroke="${accentColor}" stroke-width="1.8" stroke-dasharray="12 6" />
        <polygon points="${cx + 6},${cy - r * 0.78} ${cx - r * 0.36},${cy + 4} ${cx + 4},${cy + 4} ${cx - 8},${cy + r * 0.78} ${cx + r * 0.38},${cy - 6} ${cx - 2},${cy - 6}" stroke-width="2.4" fill="${accentColor}" fill-opacity="0.16" />
        <line x1="${cx - r * 0.65}" y1="${cy}" x2="${cx - r * 0.95}" y2="${cy}" stroke-width="2" />
        <line x1="${cx + r * 0.65}" y1="${cy}" x2="${cx + r * 0.95}" y2="${cy}" stroke-width="2" />
      </g>
    `.trim();
  }

  if (el.includes('medo')) {
    // Sigilo de Medo: eclipse abissal + coroa de pontas do Outro Lado
    return `
      <g fill="none" stroke="${strokeColor}" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="${cx}" cy="${cy}" r="${r}" stroke-width="2.5" />
        <circle cx="${cx}" cy="${cy}" r="${Math.round(r * 0.56)}" stroke-width="2.4" />
        <circle cx="${cx + Math.round(r * 0.14)}" cy="${cy - Math.round(r * 0.06)}" r="${Math.round(r * 0.44)}" stroke="${accentColor}" stroke-width="1.8" />
        <path d="M${cx},${cy - r} L${cx},${cy + r} M${cx - r},${cy} L${cx + r},${cy}" stroke-width="1.4" stroke-dasharray="4 6" opacity="0.75" />
      </g>
    `.trim();
  }

  // Variável / Nenhum (Ordo Realitas)
  return `
    <g fill="none" stroke="${strokeColor}" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="${cx}" cy="${cy}" r="${r}" stroke-width="2.5" />
      <circle cx="${cx}" cy="${cy}" r="${rInner}" stroke="${accentColor}" stroke-width="1.6" stroke-dasharray="8 5" />
      <polygon points="${cx},${cy - rInner} ${cx + rInner},${cy} ${cx},${cy + rInner} ${cx - rInner},${cy}" stroke-width="2" />
      <circle cx="${cx}" cy="${cy}" r="${rCore}" stroke-width="2" />
    </g>
  `.trim();
}

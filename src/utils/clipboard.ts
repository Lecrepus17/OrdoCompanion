import { Platform, Share } from 'react-native';

/**
 * Utilitário unificado de área de transferência e compartilhamento de texto para o Ordo Companion.
 * Funciona de forma resiliente tanto no navegador (Web) quanto no runtime nativo Android APK (Hermes) e iOS.
 *
 * No Android/iOS: Como o Hermes nativo não possui a API `navigator.clipboard`,
 * utiliza a API nativa `Share.share` para permitir copiar/compartilhar o texto diretamente.
 */

export async function copyToClipboard(text: string, title?: string): Promise<boolean> {
  if (!text) return false;

  try {
    if (Platform.OS === 'web') {
      if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        try {
          await navigator.clipboard.writeText(text);
          return true;
        } catch {
          // Segue para fallback execCommand em contextos HTTP LAN ou sem permissão
        }
      }
      if (typeof document !== 'undefined' && document.body && typeof document.createElement === 'function') {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        textarea.style.left = '-9999px';
        document.body.appendChild(textarea);
        textarea.select();
        let copied = false;
        try {
          copied = typeof document.execCommand === 'function' && document.execCommand('copy');
        } catch {
          copied = false;
        } finally {
          document.body.removeChild(textarea);
        }
        if (copied) return true;
      }
    } else {
      // Tenta expo-clipboard dinamicamente caso esteja instalado no build nativo
      try {
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const expoClipboard = require('expo-clipboard');
        if (expoClipboard && typeof expoClipboard.setStringAsync === 'function') {
          await expoClipboard.setStringAsync(text);
          return true;
        }
      } catch {
        // Módulo opcional ausente no runtime; utiliza Share.share nativo abaixo
      }
    }

    // Ambiente móvel nativo (Android APK / iOS) ou fallback quando clipboard não está disponível
    await Share.share({
      message: text,
      title: title || 'Ordo Companion',
    });
    return true;
  } catch (error) {
    console.warn('[clipboard] Falha ao copiar ou compartilhar texto:', error);
    return false;
  }
}

/**
 * Lê texto da área de transferência com segurança, sem lançar exceções não tratadas no runtime Hermes nativo.
 */
export async function readFromClipboard(): Promise<string> {
  try {
    if (Platform.OS === 'web') {
      if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
        return await navigator.clipboard.readText();
      }
    }
  } catch (error) {
    console.warn('[clipboard] Falha ao ler da área de transferência:', error);
  }
  return '';
}

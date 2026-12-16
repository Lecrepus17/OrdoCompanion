import { slugifyPdfName } from './pdfPrimitives';

// Cache global em memória de documentos PDF.js já abertos na sessão Web
export const pdfDocsCache: Record<string, any> = {};
export const pdfDocsLoadingPromises: Record<string, Promise<any> | undefined> = {};

/**
 * Limpa instâncias de documentos PDF.js mantidas em cache na memória da aplicação,
 * garantindo liberação de memória RAM quando um PDF for excluído ou descarregado.
 */
export function clearPdfJsCache(bookId?: string, fileName?: string): void {
  const keysToDelete: string[] = [];
  if (bookId) keysToDelete.push(bookId);
  if (fileName) {
    keysToDelete.push(fileName);
    keysToDelete.push(slugifyPdfName(fileName));
  }
  if (!bookId && !fileName) {
    keysToDelete.push(...Object.keys(pdfDocsCache), ...Object.keys(pdfDocsLoadingPromises));
  }

  for (const key of Array.from(new Set(keysToDelete))) {
    delete pdfDocsLoadingPromises[key];
    if (pdfDocsCache[key]) {
      try {
        pdfDocsCache[key].destroy?.();
      } catch {}
      delete pdfDocsCache[key];
    }
  }
}

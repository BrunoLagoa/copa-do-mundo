/**
 * Compartilhar um link (e, opcionalmente, uma imagem) do jeito de cada aparelho:
 * no celular, a folha de compartilhamento do sistema (WhatsApp etc.); no
 * computador, copia o link. Sem servidor.
 */

export type ShareResult = 'shared' | 'copied' | 'cancelled' | 'failed';

const isTouch = () => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

export async function shareLink(data: { title: string; text: string; url: string }): Promise<ShareResult> {
  if (typeof navigator.share === 'function' && isTouch()) {
    try {
      await navigator.share(data);
      return 'shared';
    } catch (e) {
      return (e as Error).name === 'AbortError' ? 'cancelled' : 'failed';
    }
  }
  try {
    await navigator.clipboard.writeText(data.url);
    return 'copied';
  } catch {
    return 'failed';
  }
}

/** Compartilha um arquivo (imagem) quando o aparelho deixa; senão devolve 'failed' para o chamador baixar. */
export async function shareFile(file: File, data: { title: string; text: string }): Promise<ShareResult> {
  if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ ...data, files: [file] });
      return 'shared';
    } catch (e) {
      return (e as Error).name === 'AbortError' ? 'cancelled' : 'failed';
    }
  }
  return 'failed';
}

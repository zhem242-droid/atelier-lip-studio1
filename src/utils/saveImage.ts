import { Capacitor } from '@capacitor/core';

function dataUrlToBlob(dataUrl: string): Blob {
  const parts = dataUrl.split(',');
  const mimeMatch = parts[0]?.match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const binary = atob(parts[1] || '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

/**
 * Exports a PNG/JPEG result reliably across Desktop Browser, Electron, and Android/iOS mobile WebViews.
 * On mobile/native platforms, invokes the system Share Sheet ("保存到相册 / 微信 / 文件") when supported,
 * and falls back cleanly to a Blob object URL download.
 */
export async function saveOrShareImage(
  dataUrl: string,
  filename: string,
  shareTitle?: string
): Promise<void> {
  if (!dataUrl) return;

  try {
    const blob = dataUrl.startsWith('data:')
      ? dataUrlToBlob(dataUrl)
      : await fetch(dataUrl).then((r) => r.blob());

    const isMobileEnv =
      Capacitor.isNativePlatform() ||
      (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches);

    if (isMobileEnv && typeof navigator !== 'undefined' && typeof File !== 'undefined') {
      const file = new File([blob], filename, { type: blob.type || 'image/png' });
      const nav = navigator as Navigator & {
        canShare?: (data: ShareData) => boolean;
      };
      if (nav.share && (!nav.canShare || nav.canShare({ files: [file] }))) {
        try {
          await nav.share({
            files: [file],
            title: shareTitle || filename
          });
          return;
        } catch (err) {
          if (err instanceof Error && err.name === 'AbortError') return;
          // Fall through to Blob download on share rejection
        }
      }
    }

    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
  } catch {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    a.click();
  }
}

import { Capacitor, registerPlugin } from '@capacitor/core';

interface ImageSaverNativePlugin {
  saveImage(options: {
    base64Data?: string;
    dataUrl?: string;
    filename: string;
    mimeType?: string;
    album?: string;
  }): Promise<{
    saved: boolean;
    filename: string;
    relativePath: string;
    uri?: string;
  }>;
}

const ImageSaverNative = registerPlugin<ImageSaverNativePlugin>('ImageSaver');

export interface SaveImageResult {
  ok: boolean;
  method: 'native-gallery' | 'web-share' | 'download' | 'cancelled' | 'error';
  location?: string;
  message: string;
}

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

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to encode image blob'));
      }
    };
    reader.onerror = () => reject(reader.error || new Error('FileReader error'));
    reader.readAsDataURL(blob);
  });
}

function parseMimeFromDataUrl(dataUrl: string): string {
  const match = dataUrl.match(/^data:([^;]+);base64,/i);
  return match ? match[1] : 'image/png';
}

/**
 * Exports a PNG/JPEG result reliably across Android Capacitor APK, Desktop Browser, Electron, and Mobile Web.
 * - On Android Capacitor APK: calls the native ImageSaverPlugin (MediaStore Pictures/AtelierLip) so photos
 *   save directly into the phone's system Gallery without relying on WebView `<a download>` (which Android WebView ignores).
 * - On Mobile Web browsers: uses Web Share API when supported, with Blob download fallback.
 * - On Desktop Web / Electron: triggers a clean Blob object URL download.
 */
export async function saveOrShareImage(
  dataUrl: string,
  filename: string,
  shareTitle?: string
): Promise<SaveImageResult> {
  if (!dataUrl) {
    return { ok: false, method: 'error', message: '导出失败：画布图像为空' };
  }

  // 1. Native Android/iOS Capacitor path: save straight to system Gallery via MediaStore
  if (Capacitor.isNativePlatform()) {
    try {
      let resolvedDataUrl = dataUrl;
      if (!dataUrl.startsWith('data:')) {
        const resp = await fetch(dataUrl);
        if (!resp.ok) {
          throw new Error(`无法读取图像资源 (${resp.status})`);
        }
        const blob = await resp.blob();
        resolvedDataUrl = await blobToDataUrl(blob);
      }

      const mimeType = parseMimeFromDataUrl(resolvedDataUrl);
      const res = await ImageSaverNative.saveImage({
        dataUrl: resolvedDataUrl,
        filename,
        mimeType,
        album: 'AtelierLip'
      });

      const location = res.relativePath || `Pictures/AtelierLip/${res.filename || filename}`;
      return {
        ok: true,
        method: 'native-gallery',
        location,
        message: `已保存到手机相册（${location}）`
      };
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      return {
        ok: false,
        method: 'error',
        message: `保存到相册失败：${detail}`
      };
    }
  }

  // 2. Web / PWA / Desktop path
  try {
    const blob = dataUrl.startsWith('data:')
      ? dataUrlToBlob(dataUrl)
      : await fetch(dataUrl).then((r) => r.blob());

    const isMobileWeb =
      typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;

    if (isMobileWeb && typeof navigator !== 'undefined' && typeof File !== 'undefined') {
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
          return {
            ok: true,
            method: 'web-share',
            message: '已调起系统分享/保存面板'
          };
        } catch (err) {
          if (err instanceof Error && err.name === 'AbortError') {
            return { ok: false, method: 'cancelled', message: '已取消保存' };
          }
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
    return {
      ok: true,
      method: 'download',
      location: filename,
      message: `已开始下载图片：${filename}`
    };
  } catch {
    try {
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      return {
        ok: true,
        method: 'download',
        location: filename,
        message: `已开始下载图片：${filename}`
      };
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      return {
        ok: false,
        method: 'error',
        message: `导出失败：${detail}`
      };
    }
  }
}

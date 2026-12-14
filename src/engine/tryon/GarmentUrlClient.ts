import { Capacitor, CapacitorHttp, type HttpResponse } from '@capacitor/core';

export interface GarmentExtractResult {
  ok: boolean;
  blocked?: boolean;
  dataUrl?: string;
  title?: string;
  imageUrl?: string;
  sourceUrl?: string;
  error?: string;
}

const PRIVATE_IP_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^0\./,
  /^169\.254\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^::1$/,
  /^fc/i,
  /^fd/i,
  /^fe80:/i,
  /\.local$/i,
  /\.internal$/i
];

export const ANTI_BOT_MESSAGE =
  '该购物平台触发了登录或反爬人机验证（如淘宝/京东/拼多多等），系统遵循安全规范不绕过验证。请先在购物 App/浏览器中保存商品主图到手机相册，再点击“上传衣图”导入试穿。';

export function validatePublicHttpUrlClient(rawUrl: string): {
  ok: boolean;
  url?: string;
  error?: string;
} {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { ok: false, error: '请输入有效的商品或图片链接' };
  }
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { ok: false, error: '链接格式无效，请检查是否包含 http:// 或 https://' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: '仅支持 http 或 https 协议链接' };
  }
  const host = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (!host || PRIVATE_IP_PATTERNS.some((re) => re.test(host))) {
    return { ok: false, error: '出于安全限制，不允许抓取本地或内网地址' };
  }
  return { ok: true, url: parsed.toString() };
}

export function detectAntiBotBlockClient(status: number, html = '', finalUrl = ''): boolean {
  if (status === 401 || status === 403 || status === 429) return true;
  const urlLower = String(finalUrl || '').toLowerCase();
  if (
    /login\.taobao|login\.tmall|passport\.jd|mobile\.yangkeduo\.com\/login|baxia|punish|sec\.taobao|cf-challenge|challenge-platform/.test(
      urlLower
    )
  ) {
    return true;
  }
  const head = String(html || '').slice(0, 60000).toLowerCase();
  return /cf-challenge|challenge-platform|__cf_chl|baxia-dialog|punish|recaptcha|hcaptcha|turnstile|滑动验证|人机验证|安全验证/.test(
    head
  );
}

function decodeHtmlEntities(str: string): string {
  return String(str || '')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .trim();
}

function readMetaContent(html: string, key: string, attr = 'property'): string {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re1 = new RegExp(
    `<meta[^>]*${attr}=["']${escaped}["'][^>]*content=["']([^"']+)["'][^>]*>`,
    'i'
  );
  const m1 = html.match(re1);
  if (m1?.[1]) return decodeHtmlEntities(m1[1]);

  const re2 = new RegExp(
    `<meta[^>]*content=["']([^"']+)["'][^>]*${attr}=["']${escaped}["'][^>]*>`,
    'i'
  );
  const m2 = html.match(re2);
  if (m2?.[1]) return decodeHtmlEntities(m2[1]);
  return '';
}

function resolveMaybeRelative(candidate: string, baseUrl: string): string {
  if (!candidate || typeof candidate !== 'string') return '';
  const cleaned = decodeHtmlEntities(candidate).trim();
  if (!cleaned || cleaned.startsWith('data:')) return '';
  try {
    return new URL(cleaned, baseUrl).toString();
  } catch {
    return '';
  }
}

function extractProductFromJsonLd(
  node: unknown,
  results: { title: string; images: string[] }
): void {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) extractProductFromJsonLd(item, results);
    return;
  }
  const rec = node as Record<string, unknown>;
  const typeVal = rec['@type'];
  const typeStr = Array.isArray(typeVal) ? typeVal.join(' ') : String(typeVal || '');
  if (/product/i.test(typeStr)) {
    if (rec.name && !results.title) results.title = String(rec.name).trim();
    const img = rec.image;
    if (typeof img === 'string') results.images.push(img);
    else if (Array.isArray(img)) {
      for (const entry of img) {
        if (typeof entry === 'string') results.images.push(entry);
        else if (entry && typeof (entry as Record<string, unknown>).url === 'string') {
          results.images.push(String((entry as Record<string, unknown>).url));
        }
      }
    } else if (img && typeof (img as Record<string, unknown>).url === 'string') {
      results.images.push(String((img as Record<string, unknown>).url));
    }
  }
  if (Array.isArray(rec['@graph'])) {
    extractProductFromJsonLd(rec['@graph'], results);
  }
}

export function extractImageFromHtmlClient(
  html: string,
  baseUrl: string
): { imageUrl: string; title: string } {
  const source = String(html || '');
  let title =
    readMetaContent(source, 'og:title', 'property') ||
    readMetaContent(source, 'twitter:title', 'name') ||
    '';

  const candidates: string[] = [];
  const metaKeys: Array<[string, string]> = [
    ['og:image:secure_url', 'property'],
    ['og:image', 'property'],
    ['twitter:image:src', 'name'],
    ['twitter:image', 'name'],
    ['image', 'itemprop']
  ];
  for (const [k, attr] of metaKeys) {
    const val = readMetaContent(source, k, attr);
    if (val) candidates.push(val);
  }

  const jsonLdRe = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = jsonLdRe.exec(source)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim());
      const out = { title: '', images: [] as string[] };
      extractProductFromJsonLd(parsed, out);
      if (out.title && !title) title = out.title;
      candidates.push(...out.images);
    } catch {
      // ignore malformed JSON-LD
    }
  }

  if (!title) {
    const titleMatch = source.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    if (titleMatch?.[1]) title = decodeHtmlEntities(titleMatch[1]);
  }

  let imageUrl = '';
  for (const raw of candidates) {
    const resolved = resolveMaybeRelative(raw, baseUrl);
    if (resolved && /^https?:\/\//i.test(resolved)) {
      imageUrl = resolved;
      break;
    }
  }
  return { imageUrl, title: title.slice(0, 80) };
}

function getHeaderCI(headers: Record<string, string> | undefined, name: string): string {
  if (!headers) return '';
  const target = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === target) return String(v || '');
  }
  return '';
}

const NATIVE_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,image/*,*/*;q=0.8',
  'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8'
};

function nativeBlobResponseToDataUrl(res: HttpResponse): GarmentExtractResult {
  const ct = getHeaderCI(res.headers, 'content-type').split(';')[0].trim().toLowerCase();
  if (ct && !ct.startsWith('image/')) {
    return { ok: false, error: `链接返回的不是图片资源 (${ct})` };
  }
  const safeMime = /^image\/(png|jpeg|jpg|webp|gif|avif|svg\+xml)$/i.test(ct) ? ct : 'image/png';
  const rawData = typeof res.data === 'string' ? res.data : '';
  if (!rawData) return { ok: false, error: '图片数据为空' };
  const dataUrl = rawData.startsWith('data:')
    ? rawData
    : `data:${safeMime};base64,${rawData.replace(/^data:[^;]+;base64,/, '')}`;
  return { ok: true, dataUrl };
}

async function extractGarmentNativeAndroid(rawUrl: string): Promise<GarmentExtractResult> {
  const check = validatePublicHttpUrlClient(rawUrl);
  if (!check.ok || !check.url) return { ok: false, error: check.error };

  try {
    // 1. Probe lightweight HEAD to detect direct image URLs immediately
    let isDirectImage = /\.(png|jpe?g|webp|gif|avif)(\?.*)?$/i.test(check.url);
    try {
      const headRes = await CapacitorHttp.request({
        url: check.url,
        method: 'HEAD',
        headers: NATIVE_HEADERS,
        connectTimeout: 8000,
        readTimeout: 8000
      });
      const ct = getHeaderCI(headRes.headers, 'content-type').toLowerCase();
      if (ct.startsWith('image/')) isDirectImage = true;
    } catch {
      // Fall through to GET if server blocks HEAD
    }

    if (isDirectImage) {
      const imgRes = await CapacitorHttp.get({
        url: check.url,
        responseType: 'blob',
        headers: { ...NATIVE_HEADERS, Accept: 'image/*,*/*;q=0.8' },
        connectTimeout: 12000,
        readTimeout: 12000
      });
      const finalUrl = imgRes.url || check.url;
      if (imgRes.status < 400) {
        const parsed = nativeBlobResponseToDataUrl(imgRes);
        if (parsed.ok) {
          const filePart = decodeURIComponent(
            new URL(finalUrl).pathname.split('/').pop() || '链接服饰'
          ).replace(/\.[a-z0-9]+$/i, '');
          return {
            ok: true,
            dataUrl: parsed.dataUrl,
            title: filePart.slice(0, 50) || '网络图片单品',
            imageUrl: finalUrl,
            sourceUrl: check.url
          };
        }
      }
    }

    // 2. Fetch product HTML via native OkHttp (bypasses WebView CORS cleanly without touching local assets)
    const pageRes = await CapacitorHttp.get({
      url: check.url,
      responseType: 'text',
      headers: NATIVE_HEADERS,
      connectTimeout: 12000,
      readTimeout: 12000
    });
    const finalUrl = pageRes.url || check.url;
    const pageCt = getHeaderCI(pageRes.headers, 'content-type').toLowerCase();

    if (pageCt.startsWith('image/')) {
      const imgRes = await CapacitorHttp.get({
        url: finalUrl,
        responseType: 'blob',
        headers: { ...NATIVE_HEADERS, Accept: 'image/*,*/*;q=0.8' },
        connectTimeout: 12000,
        readTimeout: 12000
      });
      const parsed = nativeBlobResponseToDataUrl(imgRes);
      if (!parsed.ok) return parsed;
      return {
        ok: true,
        dataUrl: parsed.dataUrl,
        title: '网络图片单品',
        imageUrl: finalUrl,
        sourceUrl: check.url
      };
    }

    const html = typeof pageRes.data === 'string' ? pageRes.data : '';
    if (detectAntiBotBlockClient(pageRes.status, html, finalUrl)) {
      return { ok: false, blocked: true, error: ANTI_BOT_MESSAGE };
    }
    if (pageRes.status >= 400) {
      return {
        ok: false,
        error: `链接访问失败（HTTP ${pageRes.status}），可保存商品主图后直接上传。`
      };
    }

    const extracted = extractImageFromHtmlClient(html, finalUrl);
    if (!extracted.imageUrl) {
      return {
        ok: false,
        error: '未能从该网页自动识别商品主图，建议保存商品图片后点击“上传衣图”导入。'
      };
    }

    const imgCheck = validatePublicHttpUrlClient(extracted.imageUrl);
    if (!imgCheck.ok || !imgCheck.url) return { ok: false, error: imgCheck.error };

    const imgFetch = await CapacitorHttp.get({
      url: imgCheck.url,
      responseType: 'blob',
      headers: { ...NATIVE_HEADERS, Accept: 'image/*,*/*;q=0.8' },
      connectTimeout: 12000,
      readTimeout: 12000
    });
    if (imgFetch.status >= 400) {
      return {
        ok: false,
        error: `商品主图抓取受限（HTTP ${imgFetch.status}），请保存图片后上传。`
      };
    }
    const imgData = nativeBlobResponseToDataUrl(imgFetch);
    if (!imgData.ok) return imgData;

    return {
      ok: true,
      dataUrl: imgData.dataUrl,
      title: extracted.title || '网页提取单品',
      imageUrl: imgCheck.url,
      sourceUrl: check.url
    };
  } catch (err) {
    return {
      ok: false,
      error: `链接解析失败：${err instanceof Error ? err.message : '网络请求异常'}`
    };
  }
}

/**
 * Unified garment URL extractor working identically across PC Web, Electron, and Android native app.
 */
export async function extractGarmentFromUrlClient(rawUrl: string): Promise<GarmentExtractResult> {
  if (Capacitor.isNativePlatform()) {
    return extractGarmentNativeAndroid(rawUrl);
  }
  const res = await fetch(`/api/extract-garment?url=${encodeURIComponent(rawUrl)}`);
  return (await res.json()) as GarmentExtractResult;
}

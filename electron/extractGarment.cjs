const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 12000;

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

/**
 * Validates that target URL uses http/https and is not a private/loopback address.
 */
function validatePublicHttpUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { ok: false, error: '请输入有效的商品或图片链接' };
  }
  let parsed;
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

/**
 * Detects login gates, CAPTCHAs, or anti-bot challenge responses.
 * Never bypasses these checks.
 */
function detectAntiBotBlock(status, html = '', finalUrl = '') {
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
  if (
    /cf-challenge|challenge-platform|__cf_chl|baxia-dialog|punish|recaptcha|hcaptcha|turnstile|滑动验证|人机验证|安全验证/.test(
      head
    )
  ) {
    return true;
  }
  return false;
}

function decodeHtmlEntities(str) {
  return String(str || '')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .trim();
}

function readMetaContent(html, key, attr = 'property') {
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

function resolveMaybeRelative(candidate, baseUrl) {
  if (!candidate || typeof candidate !== 'string') return '';
  const cleaned = decodeHtmlEntities(candidate).trim();
  if (!cleaned || cleaned.startsWith('data:')) return '';
  try {
    return new URL(cleaned, baseUrl).toString();
  } catch {
    return '';
  }
}

function extractProductFromJsonLd(node, results) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) extractProductFromJsonLd(item, results);
    return;
  }
  const typeStr = Array.isArray(node['@type'])
    ? node['@type'].join(' ')
    : String(node['@type'] || '');
  if (/product/i.test(typeStr)) {
    if (node.name && !results.title) {
      results.title = String(node.name).trim();
    }
    const img = node.image;
    if (typeof img === 'string') {
      results.images.push(img);
    } else if (Array.isArray(img)) {
      for (const entry of img) {
        if (typeof entry === 'string') results.images.push(entry);
        else if (entry && typeof entry.url === 'string') results.images.push(entry.url);
      }
    } else if (img && typeof img.url === 'string') {
      results.images.push(img.url);
    }
  }
  if (Array.isArray(node['@graph'])) {
    extractProductFromJsonLd(node['@graph'], results);
  }
}

/**
 * Extracts primary product/OG image URL and title from public product HTML.
 */
function extractImageFromHtml(html, baseUrl) {
  const source = String(html || '');
  let title =
    readMetaContent(source, 'og:title', 'property') ||
    readMetaContent(source, 'twitter:title', 'name') ||
    '';

  const candidates = [];
  const metaKeys = [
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

  // Parse JSON-LD Product schemas
  const jsonLdRe = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = jsonLdRe.exec(source)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim());
      const out = { title: '', images: [] };
      extractProductFromJsonLd(parsed, out);
      if (out.title && !title) title = out.title;
      candidates.push(...out.images);
    } catch {
      // ignore malformed json-ld blocks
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

  return {
    imageUrl,
    title: title.slice(0, 80)
  };
}

async function fetchWithTimeout(url, options = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, {
      ...options,
      redirect: 'follow',
      signal: ctrl.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,image/*,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        ...(options.headers || {})
      }
    });
  } finally {
    clearTimeout(timer);
  }
}

async function responseToImageDataUrl(res) {
  const contentType = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (!contentType.startsWith('image/')) {
    return { ok: false, error: `链接返回的不是图片资源 (${contentType || 'unknown'})` };
  }
  const declaredLen = Number(res.headers.get('content-length') || 0);
  if (declaredLen > MAX_IMAGE_BYTES) {
    return { ok: false, error: '图片体积超过 10MB 限制' };
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length === 0) {
    return { ok: false, error: '图片内容为空' };
  }
  if (buf.length > MAX_IMAGE_BYTES) {
    return { ok: false, error: '图片体积超过 10MB 限制' };
  }
  const safeMime = /^image\/(png|jpeg|jpg|webp|gif|avif|svg\+xml)$/i.test(contentType)
    ? contentType
    : 'image/png';
  return {
    ok: true,
    dataUrl: `data:${safeMime};base64,${buf.toString('base64')}`
  };
}

const ANTI_BOT_MESSAGE =
  '该购物平台触发了登录或反爬人机验证（如淘宝/京东/拼多多等），系统遵循安全规范不绕过验证。请右键复制商品主图后在本页面直接按 Ctrl+V 粘贴，或保存截图上传。';

async function fetchGarmentFromUrl(rawUrl) {
  const check = validatePublicHttpUrl(rawUrl);
  if (!check.ok) return { ok: false, error: check.error };

  try {
    const res = await fetchWithTimeout(check.url);
    const finalUrl = res.url || check.url;
    const contentType = (res.headers.get('content-type') || '').toLowerCase();

    if (contentType.startsWith('image/')) {
      const imgRes = await responseToImageDataUrl(res);
      if (!imgRes.ok) return imgRes;
      const filePart = decodeURIComponent(
        new URL(finalUrl).pathname.split('/').pop() || '链接服饰'
      ).replace(/\.[a-z0-9]+$/i, '');
      return {
        ok: true,
        dataUrl: imgRes.dataUrl,
        title: filePart.slice(0, 50) || '网络图片单品',
        imageUrl: finalUrl,
        sourceUrl: check.url
      };
    }

    const html = await res.text();
    if (detectAntiBotBlock(res.status, html, finalUrl)) {
      return { ok: false, blocked: true, error: ANTI_BOT_MESSAGE };
    }
    if (!res.ok) {
      return { ok: false, error: `链接访问失败（HTTP ${res.status}），可尝试直接复制商品图片 Ctrl+V 粘贴。` };
    }

    const extracted = extractImageFromHtml(html, finalUrl);
    if (!extracted.imageUrl) {
      return {
        ok: false,
        error: '未能从该网页自动识别商品主图，建议直接复制商品图片地址或按 Ctrl+V 粘贴图片。'
      };
    }

    const imgCheck = validatePublicHttpUrl(extracted.imageUrl);
    if (!imgCheck.ok) return { ok: false, error: imgCheck.error };

    const imgFetch = await fetchWithTimeout(imgCheck.url, {
      headers: { Accept: 'image/*,*/*;q=0.8' }
    });
    if (!imgFetch.ok) {
      return {
        ok: false,
        error: `商品主图抓取受限（HTTP ${imgFetch.status}），建议右键复制图片后按 Ctrl+V 粘贴。`
      };
    }

    const imgData = await responseToImageDataUrl(imgFetch);
    if (!imgData.ok) return imgData;

    return {
      ok: true,
      dataUrl: imgData.dataUrl,
      title: extracted.title || '网页提取单品',
      imageUrl: imgCheck.url,
      sourceUrl: check.url
    };
  } catch (err) {
    const isAbort = err && err.name === 'AbortError';
    return {
      ok: false,
      error: isAbort
        ? '链接抓取超时，请检查网络或直接复制图片后按 Ctrl+V 粘贴。'
        : `链接解析失败: ${err?.message || '未知错误'}`
    };
  }
}

module.exports = {
  validatePublicHttpUrl,
  extractImageFromHtml,
  detectAntiBotBlock,
  fetchGarmentFromUrl
};

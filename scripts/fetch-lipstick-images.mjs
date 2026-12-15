/**
 * 为全库口红色号抓取「真实」产品实拍图与上嘴试色图（不使用生成图）。
 *
 * 优先级：
 *   1. 雅诗兰黛集团官网（MAC / 雅诗兰黛 / 芭比波朗）page_data 中每个 SKU 的官方单色号产品图
 *   2. 网络公开图片检索（按 品牌 + 系列 + 色号 + 色名 精确检索，标题/链接需命中色号或色名）
 *   3. 找不到时不写入，前端回退到程序绘制的外壳示意图
 *
 * 结果可断点续跑：scripts/.cache/lipstick-images-cache.json
 * 输出：src/data/lipstickImages.json  { [shadeId]: { p, t, s, st, o } }
 *   p  = 产品实拍原图 URL（https）
 *   t  = 产品图缩略图 URL（Bing 缩略图 CDN，原图失效时兜底）
 *   s  = 上嘴/手臂试色原图 URL
 *   st = 试色图缩略图
 *   o  = 1 表示官方 SKU 图
 *
 * 用法：node scripts/fetch-lipstick-images.mjs [--concurrency 6] [--limit N] [--retry-empty]
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  classifyImageSource,
  isMakeupApiCleanImage,
  isValidImageUrl,
  tierPriorityScore
} from './image-source-policy.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const LIP_JSON = path.join(ROOT, 'src', 'data', 'lipsticks.json');
const OUT_JSON = path.join(ROOT, 'src', 'data', 'lipstickImages.json');
const CACHE_DIR = path.join(__dirname, '.cache');
const CACHE_JSON = path.join(CACHE_DIR, 'lipstick-images-cache.json');

const argv = process.argv.slice(2);
const argVal = (name, def) => {
  const i = argv.indexOf(name);
  return i >= 0 && argv[i + 1] ? Number(argv[i + 1]) : def;
};
const CONCURRENCY = argVal('--concurrency', 6);
const LIMIT = argVal('--limit', Infinity);
const RETRY_EMPTY = argv.includes('--retry-empty');
const CLEAN_UNOFFICIAL = argv.includes('--clean-unofficial');

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const OFFICIAL_LIP_PAGES = [
  { brandId: 'mac', url: 'https://www.maccosmetics.ca/products/13854/products/makeup/lips/lipstick' },
  { brandId: 'mac', url: 'https://www.maccosmetics.ca/products/13853/products/makeup/lips/lip-glass' },
  { brandId: 'mac', url: 'https://www.maccosmetics.ca/products/13855/products/makeup/lips/lip-pencil' },
  { brandId: 'mac', url: 'https://www.maccosmetics.com.au/products/13854/products/makeup/lips/lipstick' },
  { brandId: 'mac', url: 'https://www.maccosmetics.jp/products/13854/products/makeup/lips/lipstick' },
  { brandId: 'esteelauder', url: 'https://www.esteelauder.ca/products/649/product-catalog/makeup/lips/lipsticks' },
  { brandId: 'esteelauder', url: 'https://www.esteelauder.jp/products/649/product-catalog/makeup/lips/lipsticks' },
  { brandId: 'bobbibrown', url: 'https://www.bobbibrowncosmetics.com/products/2342/makeup/lips/lip-color' },
  { brandId: 'bobbibrown', url: 'https://www.bobbibrowncosmetics.com/products/2341/makeup/lips/lip-gloss' },
  { brandId: 'bobbibrown', url: 'https://www.bobbibrown.co.uk/products/2342/makeup/lips/lip-color' },
  { brandId: 'bobbibrown', url: 'https://www.bobbibrown.jp/products/2342/makeup/lips/lip-color' },
  { brandId: 'clinique', url: 'https://www.clinique.ca/products/1605/makeup/lipsticks' },
  { brandId: 'toofaced', url: 'https://www.toofaced.com/products/23482/lip-makeup/lipstick' }
];

const MAKEUP_API_LIP_URLS = [
  'https://makeup-api.herokuapp.com/api/v1/products.json?product_type=lipstick',
  'https://makeup-api.herokuapp.com/api/v1/products.json?product_type=lip_liner'
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchText(url, timeoutMs = 15000, extraHeaders = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: { 'User-Agent': UA, 'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8', ...extraHeaders }
    });
    if (!res.ok) return { status: res.status, text: '' };
    return { status: res.status, text: await res.text() };
  } catch (err) {
    return { status: 0, text: '', error: err.message };
  } finally {
    clearTimeout(timer);
  }
}

function toHttps(u, origin) {
  if (!u || typeof u !== 'string') return null;
  let url = u.trim();
  if (url.startsWith('//')) url = `https:${url}`;
  else if (url.startsWith('/')) url = `${origin}${url}`;
  if (!/^https:\/\//i.test(url)) return null;
  if (/\.(heic|heif|svg|gif|bmp|tiff?)(\?|$)/i.test(url)) return null;
  return url;
}

/* ------------------------------ 1. 官方 SKU 图 & MakeupAPI 图 ------------------------------ */

async function collectOfficialSkuImages() {
  const exactMap = new Map(); // brandId|series|shadeName -> url
  const fuzzyMap = new Map(); // brandId|cleanShade -> url
  for (const page of OFFICIAL_LIP_PAGES) {
    const origin = new URL(page.url).origin;
    const { text, status } = await fetchText(page.url, 20000);
    if (!text) {
      console.warn(`[official] ${page.url} -> HTTP ${status}, skip`);
      continue;
    }
    const m =
      text.match(/var page_data = (\{[\s\S]*?\});\s*<\/script>/) ||
      text.match(/id="page_data"[^>]*>([\s\S]*?)<\/script>/);
    if (!m) continue;
    let data;
    try {
      data = JSON.parse(m[1]);
    } catch {
      continue;
    }
    let added = 0;
    const walk = (node) => {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node.skus) && (node.PROD_RGN_NAME || node.PRODUCT_NAME)) {
        const series = String(node.PROD_RGN_NAME || node.PRODUCT_NAME || '').trim();
        for (const sku of node.skus) {
          if (!sku || !sku.SHADENAME) continue;
          const shade = String(sku.SHADENAME).trim();
          const candidates = [
            sku.rs_sku_image,
            sku.IMAGE_RESPONSIVE,
            Array.isArray(sku.IMAGE_LARGE) ? sku.IMAGE_LARGE[0] : sku.IMAGE_LARGE,
            Array.isArray(sku.LARGE_IMAGE) ? sku.LARGE_IMAGE[0] : sku.LARGE_IMAGE
          ];
          const url = candidates.map((c) => toHttps(c, origin)).find(Boolean);
          if (!url) continue;
          const clean = url.replace(/\?.*$/, '');
          const finalUrl = clean.includes('sdcdn.io') ? `${clean}?width=640&height=640` : clean;
          const key = `${page.brandId}|${series.toLowerCase()}|${shade.toLowerCase()}`;
          if (!exactMap.has(key)) {
            exactMap.set(key, finalUrl);
            added++;
          }
          const fuzzyKey = `${page.brandId}|${shade.toLowerCase().replace(/[^a-z0-9]+/g, '')}`;
          if (fuzzyKey.length > page.brandId.length + 3 && !fuzzyMap.has(fuzzyKey)) {
            fuzzyMap.set(fuzzyKey, finalUrl);
          }
        }
      }
      for (const v of Object.values(node)) walk(v);
    };
    walk(data);
    console.log(`[official] ${page.url} -> ${added} SKU images`);
  }
  return { exactMap, fuzzyMap };
}

async function collectMakeupApiImages() {
  const bySeries = new Map(); // brandNorm|seriesNorm -> { feat, img }
  for (const url of MAKEUP_API_LIP_URLS) {
    const { text, status } = await fetchText(url, 25000);
    if (!text) {
      console.warn(`[makeup-api] ${url} -> HTTP ${status}`);
      continue;
    }
    let list;
    try {
      list = JSON.parse(text);
    } catch {
      continue;
    }
    if (!Array.isArray(list)) continue;
    let added = 0;
    for (const prod of list) {
      const b = String(prod.brand || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '');
      const s = String(prod.name || '').trim().toLowerCase();
      if (!b || !s) continue;
      const feat = toHttps(prod.api_featured_image, 'https://makeup-api.herokuapp.com');
      const img = toHttps(prod.image_link, 'https://makeup-api.herokuapp.com');
      if (!feat && !img) continue;
      const key = `${b}|${s}`;
      if (!bySeries.has(key)) {
        bySeries.set(key, { feat, img });
        added++;
      }
    }
    console.log(`[makeup-api] ${url} -> ${added} series images`);
  }
  return bySeries;
}

/* ------------------------------ 2. 网络公开图片 ------------------------------ */

const decodeEntities = (s) =>
  s
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

async function imageSearch(query) {
  const url =
    'https://www.bing.com/images/async?q=' +
    encodeURIComponent(query) +
    '&first=1&count=20&adlt=strict&mmasync=1';
  for (let attempt = 0; attempt < 3; attempt++) {
    const { text, status } = await fetchText(url, 15000);
    if (text) {
      const out = [];
      for (const m of text.matchAll(/class="iusc"[^>]*?\sm="([^"]+)"/g)) {
        try {
          const j = JSON.parse(decodeEntities(m[1]));
          if (j.murl || j.turl) out.push({ t: String(j.t || ''), murl: j.murl, turl: j.turl, purl: j.purl });
        } catch {
          /* ignore */
        }
      }
      return out;
    }
    await sleep(1500 * (attempt + 1) + (status === 429 ? 5000 : 0));
  }
  return null; // network failure (retry later)
}

const asciiPart = (s) =>
  String(s || '')
    .replace(/[^\x20-\x7E]+/g, ' ')
    .replace(/[()（）【】\[\]/&]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
const cjkPart = (s) =>
  String(s || '')
    .replace(/[\x20-\x7E]+/g, ' ')
    .replace(/[()（）【】]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]+/g, ' ').trim();

function brandTokens(shade) {
  const toks = new Set();
  const en = norm(shade.brandEn);
  if (en) toks.add(en.split(' ')[0]);
  if (shade.brandId) toks.add(shade.brandId.toLowerCase());
  const zh = cjkPart(shade.brandName);
  if (zh) toks.add(zh.split(' ')[0]);
  if (shade.brandId === 'ysl') ['yves', 'saint laurent', '圣罗兰'].forEach((t) => toks.add(t));
  if (shade.brandId === 'esteelauder') ['estee', 'estée', 'lauder'].forEach((t) => toks.add(t));
  if (shade.brandId === 'ct') ['charlotte', 'tilbury'].forEach((t) => toks.add(t));
  if (shade.brandId === 'mac') ['m.a.c', 'm·a·c', 'mac'].forEach((t) => toks.add(t));
  if (shade.brandId === 'armani') ['armani', '阿玛尼'].forEach((t) => toks.add(t));
  return [...toks].filter((t) => t && t.length >= 2);
}

function nameTokens(shade) {
  const ascii = norm(asciiPart(shade.name.split('·')[0]));
  return ascii
    .split(' ')
    .filter((w) => w.length >= 3 && !/^\d+$/.test(w) && !['the', 'and', 'lip', 'red'].includes(w));
}

function codeMatches(hay, code) {
  const c = norm(code);
  if (!c || c.length < 2) return false;
  if (/^[a-z]+$/.test(c) && c.length < 4) return false;
  const esc = c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '[\\s_-]*');
  return new RegExp(`(^|[^a-z0-9])(n[°o.]?\\s*|#\\s*)?${esc}($|[^a-z0-9])`, 'i').test(hay);
}

function safeDecodeUrl(u) {
  try {
    return decodeURIComponent(String(u || ''));
  } catch {
    return String(u || '');
  }
}

function scoreCandidate(c, shade) {
  const hay = norm(`${c.t} ${safeDecodeUrl(c.murl)}`);
  let score = 0;
  const hasCode = codeMatches(hay, shade.code);
  if (hasCode) score += 4;
  const brandHit = brandTokens(shade).some((t) => hay.includes(norm(t)));
  if (brandHit) score += 2;
  const nTok = nameTokens(shade);
  const nameHits = nTok.filter((w) => hay.includes(w)).length;
  if (nameHits > 0) score += Math.min(3, nameHits + 1);
  if (/\b(dupe|dupes|vs|versus|palette|set of|kit|bundle|swatches of all|collection of)\b/.test(hay)) score -= 2;
  if (/(仿|平替|对比)/.test(hay)) score -= 1;
  return { score, hasCode, brandHit, nameHits };
}

function pickImages(cands, shade) {
  if (!cands || cands.length === 0) return [];
  const ranked = cands
    .map((c) => {
      const tier = classifyImageSource(c.murl, c.purl);
      return { c, tier, ...scoreCandidate(c, shade) };
    })
    .filter((x) => {
      if (!x.tier) return false;
      if (!isValidImageUrl(x.c.murl)) return false;
      return x.brandHit && (x.hasCode || x.nameHits >= 1) && x.score >= 5;
    })
    .sort((a, b) => (tierPriorityScore(b.tier) + b.score) - (tierPriorityScore(a.tier) + a.score));

  const seen = new Set();
  const out = [];
  for (const r of ranked) {
    const murl = toHttps(r.c.murl, 'https://www.bing.com');
    const turl = toHttps(r.c.turl, 'https://www.bing.com');
    if (!murl) continue;
    const key = murl.replace(/\?.*$/, '');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ murl, turl, purl: r.c.purl || '', tier: r.tier });
    if (out.length >= 3) break;
  }
  return out;
}

function productQuery(shade) {
  const series = asciiPart(shade.series);
  const nameAscii = asciiPart(shade.name.split('·')[0]);
  const isLiquid = /tint|gloss|glass|lacquer|balm|唇釉|唇蜜|唇泥|水光/i.test(shade.series);
  const kind = isLiquid ? 'lip' : 'lipstick';
  const hasLatin = /[a-z]{3,}/i.test(`${series} ${nameAscii}`);
  if (hasLatin) {
    const codePart = nameAscii.toLowerCase().includes(shade.code.toLowerCase()) ? '' : shade.code;
    return `${shade.brandEn} ${series} ${codePart} ${nameAscii} ${kind} sephora OR temptalia OR official`
      .replace(/\s+/g, ' ')
      .trim();
  }
  return `${cjkPart(shade.brandName) || shade.brandEn} ${shade.series} ${shade.code} ${shade.name} 口红 官网 OR 实拍`
    .replace(/\s+/g, ' ')
    .trim();
}

function swatchQuery(shade) {
  const brandZh = cjkPart(shade.brandName) || shade.brandEn;
  const seriesZh = cjkPart(shade.series) || asciiPart(shade.series);
  return `${brandZh} ${seriesZh} ${shade.code} 试色 小红书 OR temptalia OR dcard`
    .replace(/\s+/g, ' ')
    .trim();
}

/* ------------------------------ main ------------------------------ */

async function loadCache() {
  try {
    return JSON.parse(await fs.readFile(CACHE_JSON, 'utf8'));
  } catch {
    return {};
  }
}

async function saveCache(cache) {
  await fs.mkdir(CACHE_DIR, { recursive: true });
  await fs.writeFile(CACHE_JSON, JSON.stringify(cache), 'utf8');
}

async function main() {
  const shades = JSON.parse(await fs.readFile(LIP_JSON, 'utf8'));
  const cache = await loadCache();

  console.log(`[images] ${shades.length} lipstick shades, cache entries: ${Object.keys(cache).length}`);

  if (CLEAN_UNOFFICIAL) {
    let purgedItems = 0;
    for (const [k, entry] of Object.entries(cache)) {
      if (k === '__series__' && entry && typeof entry === 'object') {
        for (const [sk, arr] of Object.entries(entry)) {
          const cleanArr = (Array.isArray(arr) ? arr : []).filter(
            (img) => isValidImageUrl(img.murl) && Boolean(classifyImageSource(img.murl, img.purl))
          );
          if (cleanArr.length === 0) delete entry[sk];
          else entry[sk] = cleanArr;
        }
        continue;
      }
      if (!entry || typeof entry !== 'object') continue;
      for (const field of ['product', 'swatch']) {
        if (Array.isArray(entry[field])) {
          const before = entry[field].length;
          entry[field] = entry[field].filter((img) => {
            if (!isValidImageUrl(img.murl)) return false;
            const tier = classifyImageSource(img.murl, img.purl);
            if (!tier) return false;
            img.tier = tier;
            return true;
          });
          if (entry[field].length < before) purgedItems += before - entry[field].length;
          if (entry[field].length === 0) delete entry[field];
        }
      }
    }
    console.log(`[images] --clean-unofficial purged ${purgedItems} unofficial store ad image entries from cache.`);
  }

  // 1. Official SKU images (exact + fuzzy match for curated MAC/EL/BB/Clinique shades)
  const { exactMap, fuzzyMap } = await collectOfficialSkuImages();
  let officialHits = 0;
  for (const s of shades) {
    const shadeName = s.name.split(' · ')[0].trim().toLowerCase();
    const key = `${s.brandId}|${s.series.toLowerCase()}|${shadeName}`;
    const asciiName = asciiPart(shadeName).toLowerCase().replace(/[^a-z0-9]+/g, '');
    const fuzzyKey = `${s.brandId}|${asciiName}`;
    const url = exactMap.get(key) || (asciiName.length >= 4 ? fuzzyMap.get(fuzzyKey) : null);
    if (url) {
      cache[s.id] = cache[s.id] || {};
      cache[s.id].official = url;
      officialHits++;
    }
  }
  console.log(`[images] official SKU images matched: ${officialHits}`);

  // 1b. MakeupAPI bulk series product photos (instant real photos for ~1,859 MakeupAPI shades)
  const makeupApiMap = await collectMakeupApiImages();
  let makeupApiHits = 0;
  for (const s of shades) {
    const bKey1 = s.brandId.toLowerCase();
    const bKey2 = s.brandEn.toLowerCase().replace(/[^a-z0-9]+/g, '');
    const sKey = s.series.toLowerCase();
    const hit = makeupApiMap.get(`${bKey1}|${sKey}`) || makeupApiMap.get(`${bKey2}|${sKey}`);
    if (hit) {
      cache[s.id] = cache[s.id] || {};
      cache[s.id].makeupApi = hit;
      makeupApiHits++;
    }
  }
  console.log(`[images] MakeupAPI series images matched: ${makeupApiHits}`);
  await saveCache(cache);

  // 2. Web image search queue
  // Per-shade product search for all curated/Ovilia/open-cielab/iconic shades + any shade lacking official or MakeupAPI photo
  const needsPerShadeProduct = (s, entry) => {
    if (s.isIconic || s.source === 'curated' || s.source === 'Ovilia/lipstick' || s.source === 'open-cielab-cosmetics') {
      return true;
    }
    return !entry.official && !entry.makeupApi;
  };
  const needsSwatch = (s) => s.isIconic || s.source === 'curated';
  const queue = [];
  for (const s of shades) {
    const entry = cache[s.id] || {};
    const productDone =
      !needsPerShadeProduct(s, entry) ||
      (Array.isArray(entry.product) && (entry.product.length > 0 || !RETRY_EMPTY));
    const swatchDone =
      !needsSwatch(s) || (Array.isArray(entry.swatch) && (entry.swatch.length > 0 || !RETRY_EMPTY));
    if (!productDone) queue.push({ s, kind: 'product' });
    if (!swatchDone) queue.push({ s, kind: 'swatch' });
  }
  // iconic first so the most-used shades finish earliest
  queue.sort((a, b) => Number(b.s.isIconic) - Number(a.s.isIconic));
  const work = queue.slice(0, LIMIT);
  console.log(`[images] web search tasks: ${work.length} (concurrency ${CONCURRENCY})`);

  let done = 0;
  let found = 0;
  let failures = 0;
  let idx = 0;
  let lastSave = Date.now();

  async function worker() {
    while (idx < work.length) {
      const task = work[idx++];
      const { s, kind } = task;
      const q = kind === 'product' ? productQuery(s) : swatchQuery(s);
      const cands = await imageSearch(q);
      if (cands === null) {
        failures++;
      } else {
        const picked = pickImages(cands, s);
        cache[s.id] = cache[s.id] || {};
        cache[s.id][kind] = picked;
        if (picked.length > 0) found++;
      }
      done++;
      if (done % 50 === 0) {
        console.log(`[images] ${done}/${work.length} done, found ${found}, network failures ${failures}`);
      }
      if (Date.now() - lastSave > 15000) {
        lastSave = Date.now();
        await saveCache(cache);
      }
      await sleep(160 + Math.random() * 220);
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  await saveCache(cache);

  // 2b. Series-level fallback search for any series whose shades still have 0 real photos
  const seriesCache = cache.__series__ || {};
  const missingSeriesMap = new Map();
  for (const s of shades) {
    const e = cache[s.id] || {};
    const hasPhoto = Boolean(
      e.official ||
        e.makeupApi ||
        (e.product && e.product.length > 0) ||
        (e.swatch && e.swatch.length > 0)
    );
    if (!hasPhoto) {
      const sk = `${s.brandId}|${s.series}`;
      if (!missingSeriesMap.has(sk) && !seriesCache[sk]) {
        missingSeriesMap.set(sk, s);
      }
    }
  }
  const missingSeriesList = [...missingSeriesMap.entries()];
  if (missingSeriesList.length > 0) {
    console.log(`[images] series-level fallback search for ${missingSeriesList.length} series...`);
    let sIdx = 0;
    async function seriesWorker() {
      while (sIdx < missingSeriesList.length) {
        const [sk, sampleShade] = missingSeriesList[sIdx++];
        const seriesText = asciiPart(sampleShade.series) || sampleShade.series;
        const q = `${sampleShade.brandEn} ${seriesText} lipstick sephora OR official OR temptalia`
          .replace(/\s+/g, ' ')
          .trim();
        const cands = await imageSearch(q);
        if (cands && cands.length > 0) {
          const bToks = brandTokens(sampleShade);
          const matched = cands
            .map((c) => ({ c, tier: classifyImageSource(c.murl, c.purl) }))
            .filter((x) => {
              if (!x.tier || !isValidImageUrl(x.c.murl)) return false;
              const hay = norm(`${x.c.t} ${safeDecodeUrl(x.c.murl)}`);
              return bToks.some((t) => hay.includes(norm(t)));
            })
            .sort((a, b) => tierPriorityScore(b.tier) - tierPriorityScore(a.tier));
          const best = matched
            .slice(0, 2)
            .map((x) => ({
              murl: toHttps(x.c.murl, 'https://www.bing.com'),
              turl: toHttps(x.c.turl, 'https://www.bing.com'),
              purl: x.c.purl || '',
              tier: x.tier
            }))
            .filter((x) => x.murl);
          seriesCache[sk] = best;
        } else if (cands !== null) {
          seriesCache[sk] = [];
        }
        await sleep(180 + Math.random() * 200);
      }
    }
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, 6) }, seriesWorker));
    cache.__series__ = seriesCache;
    await saveCache(cache);
  }

  // 3. Emit compact runtime JSON (ONLY allowlisted official/retailer/editorial or official MakeupAPI S3 cutouts!)
  const out = {};
  let withProduct = 0;
  let withSwatch = 0;
  let withAny = 0;
  for (const s of shades) {
    const e = cache[s.id] || {};
    const p = [];
    const t = [];
    let bestSrc = null;

    if (e.official && isValidImageUrl(e.official)) {
      p.push(e.official);
      bestSrc = 'official';
    }
    for (const img of e.product || []) {
      const tier = img.tier || classifyImageSource(img.murl, img.purl);
      if (!tier || !isValidImageUrl(img.murl)) continue;
      p.push(img.murl);
      if (img.turl) t.push(img.turl);
      if (!bestSrc) bestSrc = tier;
    }
    if (e.makeupApi) {
      if (e.makeupApi.feat && isMakeupApiCleanImage(e.makeupApi.feat)) {
        p.push(e.makeupApi.feat);
        if (!bestSrc) bestSrc = 'retailer';
      }
      if (
        e.makeupApi.img &&
        e.makeupApi.img !== e.makeupApi.feat &&
        classifyImageSource(e.makeupApi.img)
      ) {
        p.push(e.makeupApi.img);
        if (!bestSrc) bestSrc = classifyImageSource(e.makeupApi.img);
      }
    }
    if (p.length === 0 && t.length === 0) {
      const sk = `${s.brandId}|${s.series}`;
      for (const img of seriesCache[sk] || []) {
        const tier = img.tier || classifyImageSource(img.murl, img.purl);
        if (!tier || !isValidImageUrl(img.murl)) continue;
        p.push(img.murl);
        if (img.turl) t.push(img.turl);
        if (!bestSrc) bestSrc = tier;
      }
    }
    const sw = [];
    const st = [];
    for (const img of e.swatch || []) {
      const tier = img.tier || classifyImageSource(img.murl, img.purl);
      if (!tier || !isValidImageUrl(img.murl)) continue;
      sw.push(img.murl);
      if (img.turl) st.push(img.turl);
    }
    const dedup = (arr) => [...new Set(arr.filter(Boolean))].slice(0, 3);
    const pClean = dedup(p);
    const tClean = dedup(t);
    const swClean = dedup(sw);
    const stClean = dedup(st);
    if (pClean.length === 0 && tClean.length === 0 && swClean.length === 0 && stClean.length === 0) continue;
    const rec = {};
    if (pClean.length) rec.p = pClean;
    if (tClean.length) rec.t = tClean;
    if (swClean.length) rec.s = swClean;
    if (stClean.length) rec.st = stClean;
    if (e.official) rec.o = 1;
    if (bestSrc) rec.src = bestSrc;
    out[s.id] = rec;
    withAny++;
    if (rec.p || rec.t) withProduct++;
    if (rec.s || rec.st) withSwatch++;
  }
  await fs.writeFile(OUT_JSON, JSON.stringify(out), 'utf8');
  console.log(
    `[images] wrote ${path.relative(ROOT, OUT_JSON)}: ${withAny}/${shades.length} shades with real photos (product ${withProduct}, swatch ${withSwatch}); network failures ${failures}`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

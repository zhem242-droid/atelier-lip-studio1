import rawLipstickImages from './lipstickImages.json';
import rawEditionImages from './lipstickEditionImages.json';

export type PhotoSourceTier = 'official' | 'retailer' | 'editorial';

export interface LipstickImageRecord {
  /** Direct product photo URLs */
  p?: string[];
  /** Bing CDN thumbnail URLs corresponding to product photos */
  t?: string[];
  /** Direct swatch / on-lip photo URLs */
  s?: string[];
  /** Bing CDN thumbnail URLs corresponding to swatch photos */
  st?: string[];
  /** 1 if first product photo is from official brand SKU catalog */
  o?: number;
  /** Source trust tier */
  src?: PhotoSourceTier;
}

export interface EditionImageRecord {
  p?: string[];
  t?: string[];
  src?: PhotoSourceTier;
}

export interface RealPhotoSlide {
  id: string;
  kind: 'product' | 'swatch';
  label: string;
  sourceLabel: string;
  isOfficial?: boolean;
  candidates: string[];
}

const IMAGE_MAP = rawLipstickImages as Record<string, LipstickImageRecord>;
const EDITION_IMAGE_MAP = rawEditionImages as Record<string, EditionImageRecord>;

const FAST_CHINA_DIRECT_HOST =
  /(sdcdn\.io|selfimg\.com\.cn|keai\.com\.cn|smzdm\.com|zdmimg\.com|zhimg\.com|hdslb\.com|mm\.bing\.net|bing\.com|dior\.cn|chanel\.cn|lancome\.com\.cn|yslbeautycn\.com)/i;

function sourceTierToLabel(tier?: PhotoSourceTier, isOfficialFlag?: boolean): string {
  if (isOfficialFlag || tier === 'official') return '官网实拍';
  if (tier === 'retailer') return '专柜实拍';
  return '美妆实拍';
}

function orderPair(direct?: string, thumb?: string, preferDirect = false): string[] {
  const out: string[] = [];
  const d = direct?.trim();
  const t = thumb?.trim();
  const directIsFast = Boolean(d && (preferDirect || FAST_CHINA_DIRECT_HOST.test(d)));

  if (directIsFast) {
    if (d) out.push(d);
    if (t && t !== d) out.push(t);
  } else {
    // Prefer Bing's global/China-accessible CDN mirror of the verified official/editorial photo first so mobile loads instantaneously
    if (t) out.push(t);
    if (d && d !== t) out.push(d);
  }
  return out;
}

/**
 * Resolves verified real photos for a shade and (optionally) a specific reformulation/limited edition.
 *
 * CRITICAL GUARANTEE:
 * - When `editionId` is specified, ONLY photos specifically fetched for that exact `(shadeId, editionId)` or
 *   `edition::${editionId}` are used as product slides (never reusing another edition's photo!).
 * - If a specific edition has no verified official/editorial photo, returns `[]` so the UI cleanly renders
 *   that edition's themed casing illustration instead of showing a misleading duplicate or unofficial ad.
 */
export function getLipstickRealPhotoSlides(
  shadeId: string,
  editionId?: string | null,
  editionShortTag?: string | null
): RealPhotoSlide[] {
  const slides: RealPhotoSlide[] = [];
  const seenKeys = new Set<string>();

  const pushSlide = (
    id: string,
    kind: 'product' | 'swatch',
    label: string,
    sourceLabel: string,
    candidates: string[],
    isOfficial = false
  ) => {
    const clean = candidates.filter(Boolean);
    if (clean.length === 0) return;
    const key = clean[0];
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    slides.push({ id, kind, label, sourceLabel, isOfficial, candidates: clean });
  };

  if (editionId) {
    const exactRec = EDITION_IMAGE_MAP[`${shadeId}::${editionId}`];
    const editionRec = EDITION_IMAGE_MAP[`edition::${editionId}`];
    const primaryRec = exactRec || editionRec;

    if (!primaryRec) {
      // No verified photo for this specific edition -> let LipstickCaseVisual render the edition-specific fallback
      return [];
    }

    const srcLabel = sourceTierToLabel(primaryRec.src);
    const prefix = editionShortTag ? `${editionShortTag} · ` : '';

    // 1. Primary edition-specific photo(s)
    const addEditionRecSlides = (rec: EditionImageRecord, idPrefix: string, baseLabel: string) => {
      const pList = rec.p || [];
      const tList = rec.t || [];
      const maxLen = Math.max(pList.length, tList.length);
      const recSrcLabel = sourceTierToLabel(rec.src);
      for (let i = 0; i < maxLen && slides.length < 3; i++) {
        const pair = orderPair(pList[i], tList[i], rec.src === 'official' && !tList[i]);
        pushSlide(
          `${idPrefix}-${i}`,
          'product',
          i === 0 ? baseLabel : `${baseLabel} ${i + 1}`,
          recSrcLabel,
          pair,
          rec.src === 'official'
        );
      }
    };

    if (exactRec) {
      addEditionRecSlides(exactRec, 'ed-exact', `${prefix}实拍`);
      // Also offer edition casing overview photo as slide 2 if distinct
      if (editionRec && slides.length < 3) {
        addEditionRecSlides(editionRec, 'ed-case', `${prefix}外壳`);
      }
    } else if (editionRec) {
      addEditionRecSlides(editionRec, 'ed-case', `${prefix}${srcLabel}`);
    }

    // 2. Append clean community/official swatch photo if available (clearly labeled as shade swatch reference)
    const baseShadeRec = IMAGE_MAP[shadeId];
    if (baseShadeRec) {
      const sList = baseShadeRec.s || [];
      const stList = baseShadeRec.st || [];
      if (sList.length > 0 || stList.length > 0) {
        const pair = orderPair(sList[0], stList[0]);
        pushSlide('shade-swatch-0', 'swatch', '色号试色参考', '美妆实拍', pair);
      }
    }

    return slides;
  }

  // Non-edition (standard) shade photo lookup
  const rec = IMAGE_MAP[shadeId];
  if (!rec) return [];

  const srcLabel = sourceTierToLabel(rec.src, Boolean(rec.o));
  const pList = rec.p || [];
  const tList = rec.t || [];

  if (rec.o && pList[0]) {
    pushSlide(
      'official-0',
      'product',
      '官网实拍',
      '官网实拍',
      [pList[0], tList[0]].filter(Boolean),
      true
    );
    const startDirect = 1;
    const maxLen = Math.max(pList.length - startDirect, tList.length);
    for (let i = 0; i < maxLen && slides.length < 3; i++) {
      const pair = orderPair(pList[startDirect + i], tList[i]);
      pushSlide(`prod-${i}`, 'product', '实拍外观', srcLabel, pair);
    }
  } else {
    const maxLen = Math.max(pList.length, tList.length);
    for (let i = 0; i < maxLen && slides.length < 3; i++) {
      const pair = orderPair(pList[i], tList[i]);
      pushSlide(`prod-${i}`, 'product', i === 0 ? srcLabel : `实拍 ${i + 1}`, srcLabel, pair, rec.src === 'official');
    }
  }

  const sList = rec.s || [];
  const stList = rec.st || [];
  const swLen = Math.max(sList.length, stList.length);
  for (let i = 0; i < swLen && i < 2; i++) {
    const pair = orderPair(sList[i], stList[i]);
    pushSlide(`swatch-${i}`, 'swatch', i === 0 ? '上嘴试色' : `试色 ${i + 1}`, '美妆实拍', pair);
  }

  return slides;
}

export function hasRealLipstickPhoto(shadeId: string, editionId?: string | null): boolean {
  if (editionId) {
    return Boolean(
      EDITION_IMAGE_MAP[`${shadeId}::${editionId}`] || EDITION_IMAGE_MAP[`edition::${editionId}`]
    );
  }
  const rec = IMAGE_MAP[shadeId];
  if (!rec) return false;
  return Boolean(
    (rec.p && rec.p.length > 0) ||
      (rec.t && rec.t.length > 0) ||
      (rec.s && rec.s.length > 0) ||
      (rec.st && rec.st.length > 0)
  );
}

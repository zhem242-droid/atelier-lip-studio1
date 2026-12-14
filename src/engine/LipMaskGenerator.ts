import { rgbToLab, type RGBColor } from './colorScience';
import type { BoundingBox, Point2D } from './CosmeticRegistry';

/**
 * Closed centripetal Catmull-Rom spline interpolation (alpha = 0.5).
 * Avoids cusps and self-intersections at sharp Cupid's bow and lip corners.
 */
export function catmullRomClosedSpline(points: Point2D[], subdivisions = 8): Point2D[] {
  const n = points.length;
  if (n < 3) return points;

  const result: Point2D[] = [];
  const alpha = 0.5;

  const distPow = (a: Point2D, b: Point2D) => {
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    return Math.max(1e-4, Math.pow(d, alpha));
  };

  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];

    const t0 = 0;
    const t1 = t0 + distPow(p0, p1);
    const t2 = t1 + distPow(p1, p2);
    const t3 = t2 + distPow(p2, p3);

    for (let s = 0; s < subdivisions; s++) {
      const t = t1 + ((t2 - t1) * s) / subdivisions;

      const A1x = ((t1 - t) / (t1 - t0)) * p0.x + ((t - t0) / (t1 - t0)) * p1.x;
      const A1y = ((t1 - t) / (t1 - t0)) * p0.y + ((t - t0) / (t1 - t0)) * p1.y;

      const A2x = ((t2 - t) / (t2 - t1)) * p1.x + ((t - t1) / (t2 - t1)) * p2.x;
      const A2y = ((t2 - t) / (t2 - t1)) * p1.y + ((t - t1) / (t2 - t1)) * p2.y;

      const A3x = ((t3 - t) / (t3 - t2)) * p2.x + ((t - t2) / (t3 - t2)) * p3.x;
      const A3y = ((t3 - t) / (t3 - t2)) * p2.y + ((t - t2) / (t3 - t2)) * p3.y;

      const B1x = ((t2 - t) / (t2 - t0)) * A1x + ((t - t0) / (t2 - t0)) * A2x;
      const B1y = ((t2 - t) / (t2 - t0)) * A1y + ((t - t0) / (t2 - t0)) * A2y;

      const B2x = ((t3 - t) / (t3 - t1)) * A2x + ((t - t1) / (t3 - t1)) * A3x;
      const B2y = ((t3 - t) / (t3 - t1)) * A2y + ((t - t1) / (t3 - t1)) * A3y;

      const Cx = ((t2 - t) / (t2 - t1)) * B1x + ((t - t1) / (t2 - t1)) * B2x;
      const Cy = ((t2 - t) / (t2 - t1)) * B1y + ((t - t1) / (t2 - t1)) * B2y;

      result.push({ x: Cx, y: Cy });
    }
  }

  return result;
}

function drawPolygonPath(ctx: CanvasRenderingContext2D, pts: Point2D[], offsetX = 0, offsetY = 0) {
  if (pts.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x - offsetX, pts[0].y - offsetY);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x - offsetX, pts[i].y - offsetY);
  }
  ctx.closePath();
}

function pointToPolylineDist(px: number, py: number, poly: Point2D[]): number {
  let minD2 = Infinity;
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % n];
    const vx = b.x - a.x;
    const vy = b.y - a.y;
    const len2 = vx * vx + vy * vy;
    let t = 0;
    if (len2 > 1e-6) {
      t = Math.max(0, Math.min(1, ((px - a.x) * vx + (py - a.y) * vy) / len2));
    }
    const dx = px - (a.x + t * vx);
    const dy = py - (a.y + t * vy);
    const d2 = dx * dx + dy * dy;
    if (d2 < minD2) minD2 = d2;
  }
  return Math.sqrt(minD2);
}

/**
 * Generates a full-resolution RGBA mask canvas encoding 4 optical lip geometry channels:
 * - R: Precision lipAlpha (with spline smoothing, chroma boundary affinity, teeth/cavity guard, feathering)
 * - G: lipRegion (255 = upper lip, 0 = lower lip)
 * - B: innerDepth (255 = inner lip parting -> 0 = outer vermilion border, drives gradient/ombre lip)
 * - A: edgeDistance (0 = border, 255 = plump ridge center, drives 3D surface normals)
 */
export function generateLipMaskCanvas(params: {
  sourceCanvas: HTMLCanvasElement;
  outerLip: Point2D[];
  innerLip: Point2D[];
  lipBounds: BoundingBox;
  mouthOpenRatio: number;
  bareLipRgb: RGBColor;
  perioralSkinRgb: RGBColor;
  feathering: number;
  blurredHalo?: boolean;
}): HTMLCanvasElement {
  const {
    sourceCanvas,
    outerLip,
    innerLip,
    lipBounds,
    mouthOpenRatio,
    bareLipRgb,
    perioralSkinRgb,
    feathering,
    blurredHalo = false
  } = params;

  const width = sourceCanvas.width;
  const height = sourceCanvas.height;

  const smoothOuter = catmullRomClosedSpline(outerLip, 8);
  const smoothInner = catmullRomClosedSpline(innerLip, 8);

  // Restrict pixel-level computation to lip ROI + generous padding for massive speedup on 4K photos
  const pad = Math.max(24, Math.round(lipBounds.height * 0.45));
  const roiX = Math.max(0, Math.floor(lipBounds.minX - pad));
  const roiY = Math.max(0, Math.floor(lipBounds.minY - pad));
  const roiMaxX = Math.min(width, Math.ceil(lipBounds.maxX + pad));
  const roiMaxY = Math.min(height, Math.ceil(lipBounds.maxY + pad));
  const roiW = Math.max(1, roiMaxX - roiX);
  const roiH = Math.max(1, roiMaxY - roiY);

  // 1. Rasterize base outer and inner lip masks inside ROI
  const outerCanvas = document.createElement('canvas');
  outerCanvas.width = roiW;
  outerCanvas.height = roiH;
  const outerCtx = outerCanvas.getContext('2d', { willReadFrequently: true })!;
  outerCtx.fillStyle = '#FFFFFF';
  drawPolygonPath(outerCtx, smoothOuter, roiX, roiY);
  outerCtx.fill();

  const innerCanvas = document.createElement('canvas');
  innerCanvas.width = roiW;
  innerCanvas.height = roiH;
  const innerCtx = innerCanvas.getContext('2d', { willReadFrequently: true })!;
  innerCtx.fillStyle = '#FFFFFF';
  drawPolygonPath(innerCtx, smoothInner, roiX, roiY);
  innerCtx.fill();

  const outerData = outerCtx.getImageData(0, 0, roiW, roiH).data;
  const innerData = innerCtx.getImageData(0, 0, roiW, roiH).data;

  // Source pixels in ROI for chroma boundary refinement & teeth/cavity guard
  const srcCtx = sourceCanvas.getContext('2d', { willReadFrequently: true })!;
  const srcData = srcCtx.getImageData(roiX, roiY, roiW, roiH).data;

  const lipLab = rgbToLab(bareLipRgb.r, bareLipRgb.g, bareLipRgb.b);
  const skinLab = rgbToLab(perioralSkinRgb.r, perioralSkinRgb.g, perioralSkinRgb.b);
  const lipSkinRedDelta = Math.max(3, lipLab.a - skinLab.a);

  // Upper/Lower lip midline Y lookup along X from inner lip upper+lower averages
  // Indices in INNER_LIP_INDICES: 0..10 is upper inner (78..308), 10..19->0 is lower inner
  const upperInner = innerLip.slice(0, 11);
  const lowerInner = [innerLip[0], ...innerLip.slice(11).reverse(), innerLip[10]];
  const midlineLookup = (x: number): number => {
    const leftCorner = outerLip[0];
    const rightCorner = outerLip[10];
    const span = Math.max(1, rightCorner.x - leftCorner.x);
    const u = Math.max(0, Math.min(1, (x - leftCorner.x) / span));
    const idxFloat = u * (upperInner.length - 1);
    const i0 = Math.floor(idxFloat);
    const i1 = Math.min(upperInner.length - 1, i0 + 1);
    const frac = idxFloat - i0;
    const uy = upperInner[i0].y * (1 - frac) + upperInner[i1].y * frac;
    const ly = lowerInner[i0].y * (1 - frac) + lowerInner[i1].y * frac;
    return (uy + ly) * 0.5;
  };

  // Pre-build parting polyline (midline between upper & lower inner lip) for innerDepth gradient
  const partingLine: Point2D[] = upperInner.map((up, i) => ({
    x: (up.x + lowerInner[Math.min(lowerInner.length - 1, i)].x) * 0.5,
    y: (up.y + lowerInner[Math.min(lowerInner.length - 1, i)].y) * 0.5
  }));

  // Subsample outer contour for fast distance queries (every 4th spline vertex = 40 points)
  const outerQueryPts = smoothOuter.filter((_, i) => i % 4 === 0);
  const lipHalfHeight = Math.max(6, lipBounds.height * 0.35);
  const borderBandPx = Math.max(3.0, lipBounds.height * 0.068);
  const leftCornerX = outerLip[0].x;
  const lipWidthSpan = Math.max(1, outerLip[10].x - leftCornerX);

  const maskRoiCanvas = document.createElement('canvas');
  maskRoiCanvas.width = roiW;
  maskRoiCanvas.height = roiH;
  const maskRoiCtx = maskRoiCanvas.getContext('2d', { willReadFrequently: true })!;
  const maskImg = maskRoiCtx.createImageData(roiW, roiH);
  const out = maskImg.data;

  // Separate alpha buffer for feathering R channel without blurring G/B/A geometry
  const rawAlpha = new Float32Array(roiW * roiH);

  for (let y = 0; y < roiH; y++) {
    const absY = roiY + y;
    for (let x = 0; x < roiW; x++) {
      const absX = roiX + x;
      const pIdx = y * roiW + x;
      const rgbaIdx = pIdx * 4;

      const inOuter = outerData[rgbaIdx] > 127;
      const inInner = innerData[rgbaIdx] > 127;

      const r = srcData[rgbaIdx];
      const g = srcData[rgbaIdx + 1];
      const b = srcData[rgbaIdx + 2];
      const pxLab = rgbToLab(r, g, b);

      let alpha = inOuter ? 1.0 : 0.0;

      // Subtract open mouth / teeth / dark cavity
      if (inInner) {
        const isBrightTeeth = pxLab.L > 58 && pxLab.a < 15;
        const isDarkCavity = pxLab.L < 19;
        if (mouthOpenRatio > 0.042 || isBrightTeeth || isDarkCavity) {
          alpha = 0.0;
        }
      }

      // Chroma/luminance affinity refinement near outer vermilion border
      const distOuter = pointToPolylineDist(absX, absY, outerQueryPts);
      if (distOuter < borderBandPx && alpha > 0) {
        const rednessRatio = Math.max(
          0,
          Math.min(1.2, (pxLab.a - skinLab.a + lipSkinRedDelta * 0.35) / lipSkinRedDelta)
        );
        const edgeWeight = Math.max(0.35, Math.min(1.0, 0.55 + 0.45 * rednessRatio));
        const bandT = distOuter / borderBandPx;
        alpha *= bandT + (1 - bandT) * edgeWeight;
      }

      // Organic commissure (mouth corner) tapering so corners never look like hard pasted tips
      if (alpha > 0) {
        const uX = Math.max(0, Math.min(1, (absX - leftCornerX) / lipWidthSpan));
        const cornerProx = Math.min(uX, 1 - uX);
        if (cornerProx < 0.14) {
          const tCorner = cornerProx / 0.14;
          const smoothCorner = tCorner * tCorner * (3 - 2 * tCorner);
          alpha *= 0.34 + 0.66 * smoothCorner;
        }
      }

      rawAlpha[pIdx] = alpha;

      // G channel: upper lip = 1, lower lip = 0 with smooth 4px midline transition
      const midY = midlineLookup(absX);
      const regionNorm = Math.max(0, Math.min(1, 0.5 + (midY - absY) / 6.0));
      out[rgbaIdx + 1] = Math.round(regionNorm * 255);

      // B channel: innerDepth (1 at lip parting, 0 at outer border)
      let minPartD = Infinity;
      for (let k = 0; k < partingLine.length - 1; k++) {
        const a = partingLine[k];
        const bPt = partingLine[k + 1];
        const vx = bPt.x - a.x;
        const vy = bPt.y - a.y;
        const l2 = vx * vx + vy * vy;
        const t = l2 > 1e-6 ? Math.max(0, Math.min(1, ((absX - a.x) * vx + (absY - a.y) * vy) / l2)) : 0;
        const d = Math.hypot(absX - (a.x + t * vx), absY - (a.y + t * vy));
        if (d < minPartD) minPartD = d;
      }
      const totalSpan = Math.max(1e-3, distOuter + minPartD);
      const innerDepth = Math.max(0, Math.min(1, distOuter / totalSpan));
      out[rgbaIdx + 2] = Math.round(innerDepth * 255);

      // A channel: normalized distance from outer border (0 at border -> 1 at lip pillow center)
      const edgeDist = Math.max(0, Math.min(1, distOuter / (lipHalfHeight * 0.65)));
      out[rgbaIdx + 3] = Math.round(edgeDist * 255);
    }
  }

  // Blur/feather R channel cleanly via offscreen canvas filter
  const alphaCanvas = document.createElement('canvas');
  alphaCanvas.width = roiW;
  alphaCanvas.height = roiH;
  const alphaCtx = alphaCanvas.getContext('2d', { willReadFrequently: true })!;
  const alphaImg = alphaCtx.createImageData(roiW, roiH);
  for (let i = 0; i < rawAlpha.length; i++) {
    const v = Math.round(rawAlpha[i] * 255);
    alphaImg.data[i * 4] = v;
    alphaImg.data[i * 4 + 1] = v;
    alphaImg.data[i * 4 + 2] = v;
    alphaImg.data[i * 4 + 3] = 255;
  }
  alphaCtx.putImageData(alphaImg, 0, 0);

  const blurPx = Math.max(
    1.4,
    lipBounds.height * (0.024 + feathering * 0.048 + (blurredHalo ? 0.030 : 0))
  );
  const blurredAlphaCanvas = document.createElement('canvas');
  blurredAlphaCanvas.width = roiW;
  blurredAlphaCanvas.height = roiH;
  const bCtx = blurredAlphaCanvas.getContext('2d', { willReadFrequently: true })!;
  bCtx.filter = `blur(${blurPx.toFixed(1)}px)`;
  bCtx.drawImage(alphaCanvas, 0, 0);
  const blurredData = bCtx.getImageData(0, 0, roiW, roiH).data;

  for (let i = 0; i < rawAlpha.length; i++) {
    out[i * 4] = blurredData[i * 4];
  }
  maskRoiCtx.putImageData(maskImg, 0, 0);

  // Composite ROI mask into full-resolution mask canvas using putImageData
  // (avoids alpha-premultiplication from the A=edgeDistance channel!)
  const fullMask = document.createElement('canvas');
  fullMask.width = width;
  fullMask.height = height;
  const fullCtx = fullMask.getContext('2d')!;
  fullCtx.putImageData(maskImg, roiX, roiY);

  return fullMask;
}

/**
 * Generates frequency-separated low-pass photo canvas so the WebGL fragment shader
 * can compute Y_high = Y_orig - Y_low to preserve authentic vertical lip creases.
 */
export function createBlurredPhotoCanvas(
  sourceCanvas: HTMLCanvasElement,
  lipHeight: number
): HTMLCanvasElement {
  const blurRadius = Math.max(3, Math.min(18, Math.round(lipHeight * 0.085)));
  const out = document.createElement('canvas');
  out.width = sourceCanvas.width;
  out.height = sourceCanvas.height;
  const ctx = out.getContext('2d')!;
  ctx.filter = `blur(${blurRadius}px)`;
  ctx.drawImage(sourceCanvas, 0, 0);
  return out;
}

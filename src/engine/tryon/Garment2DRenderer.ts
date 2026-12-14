import type { Point2D } from '../CosmeticRegistry';
import {
  sortEquippedByLayer,
  type EquippedGarmentState,
  type GarmentFitConfig,
  type OutfitState
} from './GarmentRegistry';
import type { PoseAnalysisResult } from './PoseAnalyzer';

export interface RenderOutfit2DParams {
  sourceCanvas: HTMLCanvasElement;
  pose: PoseAnalysisResult;
  outfit: OutfitState;
  splitRatio?: number;
  targetCanvas?: HTMLCanvasElement | null;
}

interface GarmentZones {
  torsoULeft: number;
  torsoURight: number;
  hasLeftSleeve: boolean;
  hasRightSleeve: boolean;
  sleeveTopV: number;
  sleeveBotV: number;
}

const garmentImageCache = new Map<string, HTMLImageElement>();
const garmentZoneCache = new Map<string, GarmentZones>();

export function loadGarmentCutoutImage(dataUrl: string): Promise<HTMLImageElement> {
  const existing = garmentImageCache.get(dataUrl);
  if (existing && existing.complete && existing.naturalWidth > 0) {
    return Promise.resolve(existing);
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      garmentImageCache.set(dataUrl, img);
      resolve(img);
    };
    img.onerror = () => reject(new Error('Failed to load garment cutout image'));
    img.src = dataUrl;
  });
}

function getOrCreateCanvas(
  ref: { canvas: HTMLCanvasElement | null },
  w: number,
  h: number
): HTMLCanvasElement {
  if (!ref.canvas) {
    ref.canvas = document.createElement('canvas');
  }
  if (ref.canvas.width !== w || ref.canvas.height !== h) {
    ref.canvas.width = w;
    ref.canvas.height = h;
  }
  return ref.canvas;
}

const scratchLayerRef: { canvas: HTMLCanvasElement | null } = { canvas: null };
const scratchLightRef: { canvas: HTMLCanvasElement | null } = { canvas: null };
const scratchShadowRef: { canvas: HTMLCanvasElement | null } = { canvas: null };
const scratchMaskRef: { canvas: HTMLCanvasElement | null } = { canvas: null };
const scratchZoneRef: { canvas: HTMLCanvasElement | null } = { canvas: null };

function dist(a: Point2D, b: Point2D): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function lerpPt(a: Point2D, b: Point2D, t: number): Point2D {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function normalizeVec(dx: number, dy: number): Point2D {
  const l = Math.hypot(dx, dy);
  return l > 1e-4 ? { x: dx / l, y: dy / l } : { x: 1, y: 0 };
}

/**
 * Inspects a garment cutout's alpha raster to separate core torso vs left/right sleeves.
 */
function analyzeGarmentAlphaZones(img: HTMLImageElement): GarmentZones {
  const cached = garmentZoneCache.get(img.src);
  if (cached) return cached;

  const size = 64;
  const sc = getOrCreateCanvas(scratchZoneRef, size, size);
  const ctx = sc.getContext('2d', { willReadFrequently: true })!;
  ctx.clearRect(0, 0, size, size);
  ctx.drawImage(img, 0, 0, size, size);
  const data = ctx.getImageData(0, 0, size, size).data;

  // Find opaque horizontal span in lower-torso band (v in 0.45..0.75) where sleeves don't overlap torso
  let leftSum = 0;
  let rightSum = 0;
  let rows = 0;
  for (let y = Math.round(size * 0.46); y <= Math.round(size * 0.74); y++) {
    // Scan from center outward or find core torso body width
    let l = -1;
    let r = -1;
    const mid = Math.floor(size * 0.5);
    // Find contiguous/main central trunk span
    for (let x = mid; x >= 0; x--) {
      if (data[(y * size + x) * 4 + 3] > 40) l = x;
      else if (x < mid - size * 0.14) break;
    }
    for (let x = mid; x < size; x++) {
      if (data[(y * size + x) * 4 + 3] > 40) r = x;
      else if (x > mid + size * 0.14) break;
    }
    if (l >= 0 && r > l) {
      leftSum += l / size;
      rightSum += (r + 1) / size;
      rows++;
    }
  }

  let torsoULeft = rows > 0 ? Math.max(0.14, Math.min(0.32, leftSum / rows)) : 0.22;
  let torsoURight = rows > 0 ? Math.min(0.86, Math.max(0.68, rightSum / rows)) : 0.78;
  if (torsoURight - torsoULeft < 0.36) {
    torsoULeft = 0.22;
    torsoURight = 0.78;
  }

  // Check for outstretched sleeves on left/right wings
  let leftPixels = 0;
  let rightPixels = 0;
  let minSleeveY = size;
  let maxSleeveY = 0;
  const maxLeftX = Math.floor(torsoULeft * size) - 2;
  const minRightX = Math.ceil(torsoURight * size) + 2;

  for (let y = Math.round(size * 0.08); y < Math.round(size * 0.78); y++) {
    for (let x = 0; x < maxLeftX; x++) {
      if (data[(y * size + x) * 4 + 3] > 50) {
        leftPixels++;
        if (y < minSleeveY) minSleeveY = y;
        if (y > maxSleeveY) maxSleeveY = y;
      }
    }
    for (let x = minRightX; x < size; x++) {
      if (data[(y * size + x) * 4 + 3] > 50) {
        rightPixels++;
        if (y < minSleeveY) minSleeveY = y;
        if (y > maxSleeveY) maxSleeveY = y;
      }
    }
  }

  const zones: GarmentZones = {
    torsoULeft,
    torsoURight,
    hasLeftSleeve: leftPixels > 16,
    hasRightSleeve: rightPixels > 16,
    sleeveTopV: minSleeveY < size ? Math.max(0.05, minSleeveY / size) : 0.09,
    sleeveBotV: maxSleeveY > minSleeveY ? Math.min(0.76, (maxSleeveY + 1) / size) : 0.62
  };

  garmentZoneCache.set(img.src, zones);
  return zones;
}

/**
 * Renders one textured triangle via exact 2x3 affine matrix transform and tiny 0.7px padded clip.
 */
function drawTexturedTriangle(
  ctx: CanvasRenderingContext2D,
  img: CanvasImageSource,
  u0: number,
  v0: number,
  u1: number,
  v1: number,
  u2: number,
  v2: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
) {
  const du1 = u1 - u0;
  const dv1 = v1 - v0;
  const du2 = u2 - u0;
  const dv2 = v2 - v0;
  const den = du1 * dv2 - du2 * dv1;
  if (Math.abs(den) < 1e-3) return;

  const dx1 = x1 - x0;
  const dy1 = y1 - y0;
  const dx2 = x2 - x0;
  const dy2 = y2 - y0;

  // Reject degenerate destination triangles
  if (Math.abs(dx1 * dy2 - dx2 * dy1) < 0.2) return;

  const a = (dx1 * dv2 - dx2 * dv1) / den;
  const b = (dy1 * dv2 - dy2 * dv1) / den;
  const c = (dx2 * du1 - dx1 * du2) / den;
  const d = (dy2 * du1 - dy1 * du2) / den;
  const e = x0 - a * u0 - c * v0;
  const f = y0 - b * u0 - d * v0;

  // Expand clip path slightly outward from centroid to prevent subpixel seam hairlines
  const cx = (x0 + x1 + x2) / 3;
  const cy = (y0 + y1 + y2) / 3;
  const padPt = (px: number, py: number): [number, number] => {
    const vx = px - cx;
    const vy = py - cy;
    const l = Math.hypot(vx, vy);
    if (l < 1e-3) return [px, py];
    return [px + (vx / l) * 0.75, py + (vy / l) * 0.75];
  };
  const [p0x, p0y] = padPt(x0, y0);
  const [p1x, p1y] = padPt(x1, y1);
  const [p2x, p2y] = padPt(x2, y2);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(p0x, p0y);
  ctx.lineTo(p1x, p1y);
  ctx.lineTo(p2x, p2y);
  ctx.closePath();
  ctx.clip();
  ctx.transform(a, b, c, d, e, f);
  ctx.drawImage(img, 0, 0);
  ctx.restore();
}

/**
 * Draws a 2D curvilinear quad grid mapped smoothly from UV grid to target photo grid.
 */
function drawUVGridMesh(
  ctx: CanvasRenderingContext2D,
  img: CanvasImageSource,
  srcGrid: Point2D[][],
  dstGrid: Point2D[][]
) {
  const rows = srcGrid.length - 1;
  const cols = srcGrid[0].length - 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const s00 = srcGrid[r][c];
      const s10 = srcGrid[r][c + 1];
      const s01 = srcGrid[r + 1][c];
      const s11 = srcGrid[r + 1][c + 1];

      const d00 = dstGrid[r][c];
      const d10 = dstGrid[r][c + 1];
      const d01 = dstGrid[r + 1][c];
      const d11 = dstGrid[r + 1][c + 1];

      drawTexturedTriangle(
        ctx,
        img,
        s00.x,
        s00.y,
        s10.x,
        s10.y,
        s11.x,
        s11.y,
        d00.x,
        d00.y,
        d10.x,
        d10.y,
        d11.x,
        d11.y
      );
      drawTexturedTriangle(
        ctx,
        img,
        s00.x,
        s00.y,
        s11.x,
        s11.y,
        s01.x,
        s01.y,
        d00.x,
        d00.y,
        d11.x,
        d11.y,
        d01.x,
        d01.y
      );
    }
  }
}

function drawOrientedRect(
  ctx: CanvasRenderingContext2D,
  img: CanvasImageSource,
  srcRect: [number, number, number, number],
  cx: number,
  cy: number,
  targetW: number,
  targetH: number,
  angleRad: number,
  mirrorX = false
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angleRad);
  if (mirrorX) ctx.scale(-1, 1);
  ctx.drawImage(
    img,
    srcRect[0],
    srcRect[1],
    srcRect[2],
    srcRect[3],
    -targetW * 0.5,
    -targetH * 0.5,
    targetW,
    targetH
  );
  ctx.restore();
}

/**
 * Builds and draws an articulated bent-arm sleeve grid following Shoulder -> Elbow -> Wrist.
 */
function drawArticulatedSleeve(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  uStart: number,
  uEnd: number,
  vTop: number,
  vBot: number,
  shoulder: Point2D,
  elbow: Point2D,
  wrist: Point2D,
  radiusShoulder: number,
  radiusElbow: number,
  radiusWrist: number,
  offsetPx: Point2D
) {
  const imgW = img.naturalWidth || img.width;
  const imgH = img.naturalHeight || img.height;

  // Spine from shoulder cap through elbow bend to wrist cuff
  const cuffEnd = lerpPt(elbow, wrist, 0.96);
  const p0 = { x: shoulder.x + offsetPx.x, y: shoulder.y + offsetPx.y };
  const p2 = { x: elbow.x + offsetPx.x, y: elbow.y + offsetPx.y };
  const p4 = { x: cuffEnd.x + offsetPx.x, y: cuffEnd.y + offsetPx.y };
  const p1 = lerpPt(p0, p2, 0.5);
  const p3 = lerpPt(p2, p4, 0.5);

  const spine = [p0, p1, p2, p3, p4];
  const radii = [
    radiusShoulder,
    (radiusShoulder + radiusElbow) * 0.5,
    radiusElbow,
    (radiusElbow + radiusWrist) * 0.5,
    radiusWrist
  ];

  const srcGrid: Point2D[][] = [];
  const dstGrid: Point2D[][] = [];

  for (let r = 0; r < spine.length; r++) {
    const t = r / (spine.length - 1);
    const v = (vTop + (vBot - vTop) * t) * imgH;

    // Continuous tangent-normal frame along shoulder -> elbow -> wrist (zero flip/twist on bent arms)
    const prev = spine[Math.max(0, r - 1)];
    const next = spine[Math.min(spine.length - 1, r + 1)];
    const tan = normalizeVec(next.x - prev.x, next.y - prev.y);
    const perp = { x: -tan.y, y: tan.x };
    const rad = radii[r];

    const leftDest = { x: spine[r].x + perp.x * rad, y: spine[r].y + perp.y * rad };
    const rightDest = { x: spine[r].x - perp.x * rad, y: spine[r].y - perp.y * rad };

    const srcRow: Point2D[] = [];
    const dstRow: Point2D[] = [];
    for (let c = 0; c <= 2; c++) {
      const ct = c / 2;
      srcRow.push({ x: (uStart + (uEnd - uStart) * ct) * imgW, y: v });
      dstRow.push(lerpPt(leftDest, rightDest, ct));
    }
    srcGrid.push(srcRow);
    dstGrid.push(dstRow);
  }

  drawUVGridMesh(ctx, img, srcGrid, dstGrid);
}

/**
 * Draws top or outerwear using a curvilinear torso mesh + independent bent-arm sleeves.
 */
function drawArticulatedTorsoAndSleeves(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  pose: PoseAnalysisResult,
  fit: GarmentFitConfig,
  slot: 'top' | 'outerwear'
) {
  const { metrics } = pose;
  const imgW = img.naturalWidth || img.width;
  const imgH = img.naturalHeight || img.height;
  const zones = analyzeGarmentAlphaZones(img);

  const isOuter = slot === 'outerwear';
  const torsoWidthScale = (isOuter ? 1.54 : 1.38) * fit.scale;
  const heightMult = (isOuter ? 1.48 : 1.15) * fit.scale;

  const shCenter = lerpPt(metrics.shoulderRight, metrics.shoulderLeft, 0.5);
  const shVec = normalizeVec(
    metrics.shoulderLeft.x - metrics.shoulderRight.x,
    metrics.shoulderLeft.y - metrics.shoulderRight.y
  );
  const hipVec = normalizeVec(
    metrics.hipLeft.x - metrics.hipRight.x,
    metrics.hipLeft.y - metrics.hipRight.y
  );

  // Rotate slightly if user micro-adjusted angle
  const rotRad = (fit.rotationDeg * Math.PI) / 180;
  const rotateOffset = (pt: Point2D, origin: Point2D): Point2D => {
    if (Math.abs(rotRad) < 1e-4) return pt;
    const dx = pt.x - origin.x;
    const dy = pt.y - origin.y;
    return {
      x: origin.x + dx * Math.cos(rotRad) - dy * Math.sin(rotRad),
      y: origin.y + dx * Math.sin(rotRad) + dy * Math.cos(rotRad)
    };
  };

  const offX = fit.offsetX * metrics.shoulderWidth;
  const offY = fit.offsetY * metrics.torsoHeight;
  const offsetPx = { x: offX, y: offY };

  const shoulderSpan = metrics.shoulderWidth * torsoWidthScale;
  const waistSpan = Math.max(shoulderSpan * 0.72, metrics.hipWidth * (isOuter ? 1.38 : 1.18) * fit.scale);
  const hemSpan = Math.max(waistSpan * 1.04, metrics.hipWidth * (isOuter ? 1.54 : 1.24) * fit.scale);

  const topYAnchor = lerpPt(shCenter, metrics.neckCenter, 0.45);
  const waistAnchor = lerpPt(topYAnchor, metrics.hipCenter, 0.66);
  const torsoDownDir = normalizeVec(metrics.hipCenter.x - shCenter.x, metrics.hipCenter.y - shCenter.y);
  const hemLen = metrics.torsoHeight * heightMult;
  const hemAnchor = {
    x: topYAnchor.x + torsoDownDir.x * hemLen,
    y: topYAnchor.y + torsoDownDir.y * hemLen
  };

  // 1. Articulated Left & Right Sleeves drawn slightly behind torso edge seams
  const rSh = metrics.shoulderWidth * (isOuter ? 0.28 : 0.24) * fit.scale;
  const rEl = metrics.shoulderWidth * (isOuter ? 0.24 : 0.2) * fit.scale;
  const rWr = metrics.shoulderWidth * (isOuter ? 0.19 : 0.16) * fit.scale;

  const shCapRight = {
    x: metrics.shoulderRight.x - shVec.x * metrics.shoulderWidth * 0.06,
    y: metrics.shoulderRight.y - shVec.y * metrics.shoulderWidth * 0.06
  };
  const shCapLeft = {
    x: metrics.shoulderLeft.x + shVec.x * metrics.shoulderWidth * 0.06,
    y: metrics.shoulderLeft.y + shVec.y * metrics.shoulderWidth * 0.06
  };

  if (zones.hasLeftSleeve) {
    drawArticulatedSleeve(
      ctx,
      img,
      0.0,
      zones.torsoULeft + 0.03,
      zones.sleeveTopV,
      zones.sleeveBotV,
      shCapRight,
      metrics.elbowRight,
      metrics.wristRight,
      rSh,
      rEl,
      rWr,
      offsetPx
    );
  }
  if (zones.hasRightSleeve) {
    drawArticulatedSleeve(
      ctx,
      img,
      zones.torsoURight - 0.03,
      1.0,
      zones.sleeveTopV,
      zones.sleeveBotV,
      shCapLeft,
      metrics.elbowLeft,
      metrics.wristLeft,
      rSh,
      rEl,
      rWr,
      offsetPx
    );
  }

  // 2. Curved Core Torso Mesh (rows: collar/shoulder -> upper chest -> waist -> hip -> coat hem)
  const vRows = [0.0, 0.2, 0.45, 0.72, 1.0];
  const uCols = [0.0, 0.25, 0.5, 0.75, 1.0];
  const srcGrid: Point2D[][] = [];
  const dstGrid: Point2D[][] = [];

  for (let ri = 0; ri < vRows.length; ri++) {
    const t = vRows[ri];
    const v = t * imgH;
    // Interpolate vertical spine center
    const center =
      t < 0.65
        ? lerpPt(topYAnchor, waistAnchor, t / 0.65)
        : lerpPt(waistAnchor, hemAnchor, (t - 0.65) / 0.35);

    // Smooth torso width profile
    const halfW =
      t < 0.35
        ? shoulderSpan * 0.5 * (1 - t * 0.15)
        : t < 0.7
        ? (shoulderSpan * 0.46 + waistSpan * 0.5 * ((t - 0.35) / 0.35)) * 0.5
        : (waistSpan * 0.5 * (1 - (t - 0.7) / 0.3) + hemSpan * 0.5 * ((t - 0.7) / 0.3));

    const axis = {
      x: shVec.x * (1 - t) + hipVec.x * t,
      y: shVec.y * (1 - t) + hipVec.y * t
    };
    const normAxis = normalizeVec(axis.x, axis.y);

    const srcRow: Point2D[] = [];
    const dstRow: Point2D[] = [];
    for (let ci = 0; ci < uCols.length; ci++) {
      const cu = uCols[ci];
      const u = (zones.torsoULeft + (zones.torsoURight - zones.torsoULeft) * cu) * imgW;
      const lat = (cu - 0.5) * 2; // -1..1

      // Slight rounded shoulder slope on top row
      const collarCurve = ri === 0 ? -Math.cos(lat * Math.PI * 0.5) * metrics.torsoHeight * 0.04 : 0;
      const rawPt = {
        x: center.x + normAxis.x * lat * halfW + offsetPx.x,
        y: center.y + normAxis.y * lat * halfW + collarCurve + offsetPx.y
      };
      srcRow.push({ x: u, y: v });
      dstRow.push(rotateOffset(rawPt, { x: shCenter.x + offX, y: shCenter.y + offY }));
    }
    srcGrid.push(srcRow);
    dstGrid.push(dstRow);
  }

  drawUVGridMesh(ctx, img, srcGrid, dstGrid);
}

/**
 * Draws seamless curved mesh pants across pelvis -> thigh -> knee -> ankle for both legs.
 */
function drawMeshPants(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  pose: PoseAnalysisResult,
  fit: GarmentFitConfig
) {
  const { metrics } = pose;
  const imgW = img.naturalWidth || img.width;
  const imgH = img.naturalHeight || img.height;

  const offX = fit.offsetX * metrics.hipWidth;
  const offY = fit.offsetY * metrics.torsoHeight;
  const hipVec = normalizeVec(
    metrics.hipLeft.x - metrics.hipRight.x,
    metrics.hipLeft.y - metrics.hipRight.y
  );

  const hipSpan = Math.max(46, metrics.hipWidth * 1.66 * fit.scale);
  const waistCenter = {
    x: metrics.hipCenter.x + offX,
    y: metrics.hipCenter.y - metrics.torsoHeight * 0.16 + offY
  };
  const crotchCenter = {
    x: metrics.hipCenter.x + offX,
    y: metrics.hipCenter.y + metrics.torsoHeight * 0.15 + offY
  };

  // 1. Pelvis mesh (top 34% of garment) connecting cleanly into left & right leg tops
  const waistLeft = {
    x: waistCenter.x - hipVec.x * hipSpan * 0.5,
    y: waistCenter.y - hipVec.y * hipSpan * 0.5
  };
  const waistRight = {
    x: waistCenter.x + hipVec.x * hipSpan * 0.5,
    y: waistCenter.y + hipVec.y * hipSpan * 0.5
  };
  const hipOuterLeft = {
    x: metrics.hipRight.x - hipVec.x * hipSpan * 0.25 + offX,
    y: metrics.hipRight.y + metrics.torsoHeight * 0.08 + offY
  };
  const hipOuterRight = {
    x: metrics.hipLeft.x + hipVec.x * hipSpan * 0.25 + offX,
    y: metrics.hipLeft.y + metrics.torsoHeight * 0.08 + offY
  };

  const pelvisSrc: Point2D[][] = [];
  const pelvisDst: Point2D[][] = [];
  const pVs = [0, 0.18, 0.34];
  const pUs = [0, 0.25, 0.5, 0.75, 1.0];
  for (let ri = 0; ri < pVs.length; ri++) {
    const rt = ri / (pVs.length - 1);
    const leftEdge = lerpPt(waistLeft, hipOuterLeft, rt);
    const midEdge = lerpPt(waistCenter, crotchCenter, rt);
    const rightEdge = lerpPt(waistRight, hipOuterRight, rt);

    const sRow: Point2D[] = [];
    const dRow: Point2D[] = [];
    for (let ci = 0; ci < pUs.length; ci++) {
      const cu = pUs[ci];
      sRow.push({ x: cu * imgW, y: pVs[ri] * imgH });
      const pt =
        cu <= 0.5
          ? lerpPt(leftEdge, midEdge, cu * 2)
          : lerpPt(midEdge, rightEdge, (cu - 0.5) * 2);
      dRow.push(pt);
    }
    pelvisSrc.push(sRow);
    pelvisDst.push(dRow);
  }
  drawUVGridMesh(ctx, img, pelvisSrc, pelvisDst);

  // 2. Helper for continuous 5-row curved leg mesh (crotch -> mid-thigh -> knee -> calf -> ankle)
  const drawLegMesh = (
    uStart: number,
    uEnd: number,
    outerHip: Point2D,
    innerCrotch: Point2D,
    knee: Point2D,
    ankle: Point2D
  ) => {
    const kPt = { x: knee.x + offX, y: knee.y + offY };
    const aPt = { x: ankle.x + offX, y: ankle.y + offY };
    const topCenter = lerpPt(outerHip, innerCrotch, 0.5);
    const spine = [
      topCenter,
      lerpPt(topCenter, kPt, 0.5),
      kPt,
      lerpPt(kPt, aPt, 0.5),
      aPt
    ];
    const legTopHalf = Math.max(18, dist(outerHip, innerCrotch) * 0.54);
    const radii = [
      legTopHalf,
      legTopHalf * 0.9,
      legTopHalf * 0.76,
      legTopHalf * 0.71,
      legTopHalf * 0.66
    ];
    const vVals = [0.33, 0.5, 0.66, 0.83, 1.0];

    const sGrid: Point2D[][] = [];
    const dGrid: Point2D[][] = [];
    for (let r = 0; r < spine.length; r++) {
      const prev = spine[Math.max(0, r - 1)];
      const next = spine[Math.min(spine.length - 1, r + 1)];
      const tan = normalizeVec(next.x - prev.x, next.y - prev.y);
      const perp = { x: -tan.y, y: tan.x };
      const rad = radii[r];
      const pA = { x: spine[r].x + perp.x * rad, y: spine[r].y + perp.y * rad };
      const pB = { x: spine[r].x - perp.x * rad, y: spine[r].y - perp.y * rad };
      const leftPt = pA.x <= pB.x ? pA : pB;
      const rightPt = leftPt === pA ? pB : pA;

      const sRow: Point2D[] = [];
      const dRow: Point2D[] = [];
      for (let c = 0; c <= 2; c++) {
        const ct = c / 2;
        sRow.push({ x: (uStart + (uEnd - uStart) * ct) * imgW, y: vVals[r] * imgH });
        dRow.push(
          r === 0 ? lerpPt(outerHip.x <= innerCrotch.x ? outerHip : innerCrotch, outerHip.x <= innerCrotch.x ? innerCrotch : outerHip, ct) : lerpPt(leftPt, rightPt, ct)
        );
      }
      sGrid.push(sRow);
      dGrid.push(dRow);
    }
    drawUVGridMesh(ctx, img, sGrid, dGrid);
  };

  // Viewer-left leg (pose right side: 24 -> 26 -> 28)
  drawLegMesh(0.0, 0.5, hipOuterLeft, crotchCenter, metrics.kneeRight, metrics.ankleRight);
  // Viewer-right leg (pose left side: 23 -> 25 -> 27)
  drawLegMesh(0.5, 1.0, crotchCenter, hipOuterRight, metrics.kneeLeft, metrics.ankleLeft);
}

function drawPairedAccessory(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  pose: PoseAnalysisResult,
  fit: GarmentFitConfig,
  slot: 'socks' | 'shoes'
) {
  const { metrics } = pose;
  const imgW = img.naturalWidth || img.width;
  const imgH = img.naturalHeight || img.height;
  const isPairImage = imgW / Math.max(1, imgH) > 1.35;
  const offX = fit.offsetX * metrics.hipWidth * 0.6;
  const offY = fit.offsetY * metrics.torsoHeight * 0.4;
  const rotRad = (fit.rotationDeg * Math.PI) / 180;

  if (slot === 'socks') {
    const legSpan = Math.max(18, dist(metrics.kneeLeft, metrics.ankleLeft) * 0.36);
    const sockW = metrics.hipWidth * 0.36 * fit.scale;
    const sockH = legSpan * fit.scale;

    const drawSide = (knee: Point2D, ankle: Point2D, mirror: boolean, srcX: number, srcW: number) => {
      const cx = ankle.x + (knee.x - ankle.x) * 0.22 + offX;
      const cy = ankle.y + (knee.y - ankle.y) * 0.22 + offY;
      const ang = Math.atan2(ankle.y - knee.y, ankle.x - knee.x) - Math.PI * 0.5 + rotRad;
      drawOrientedRect(ctx, img, [srcX, 0, srcW, imgH], cx, cy, sockW, sockH, ang, mirror);
    };

    drawSide(metrics.kneeRight, metrics.ankleRight, false, 0, isPairImage ? imgW * 0.5 : imgW);
    drawSide(
      metrics.kneeLeft,
      metrics.ankleLeft,
      !isPairImage,
      isPairImage ? imgW * 0.5 : 0,
      isPairImage ? imgW * 0.5 : imgW
    );
    return;
  }

  const shoeW = Math.max(36, metrics.hipWidth * 0.56 * fit.scale);
  const shoeH = shoeW * (imgH / Math.max(1, isPairImage ? imgW * 0.5 : imgW));

  const drawShoe = (
    ankle: Point2D,
    heel: Point2D,
    toe: Point2D,
    mirror: boolean,
    srcX: number,
    srcW: number
  ) => {
    const cx = (heel.x + toe.x) * 0.5 + offX;
    const cy = Math.max(ankle.y, (heel.y + toe.y) * 0.5) + offY;
    const footDx = toe.x - heel.x;
    const footDy = toe.y - heel.y;
    let ang = Math.atan2(footDy, Math.abs(footDx) < 4 ? (mirror ? -16 : 16) : footDx);
    if (mirror) ang = Math.atan2(footDy, -(Math.abs(footDx) < 4 ? 16 : Math.abs(footDx)));
    const clampedAng = Math.max(-0.32, Math.min(0.32, ang * 0.4)) + rotRad;
    drawOrientedRect(
      ctx,
      img,
      [srcX, 0, srcW, imgH],
      cx,
      cy,
      shoeW,
      Math.max(shoeW * 0.55, Math.min(shoeW * 1.15, shoeH)),
      clampedAng,
      mirror
    );
  };

  drawShoe(
    metrics.ankleRight,
    metrics.heelRight,
    metrics.footIndexRight,
    true,
    0,
    isPairImage ? imgW * 0.5 : imgW
  );
  drawShoe(
    metrics.ankleLeft,
    metrics.heelLeft,
    metrics.footIndexLeft,
    false,
    isPairImage ? imgW * 0.5 : 0,
    isPairImage ? imgW * 0.5 : imgW
  );
}

function renderSingleGarmentLayer(
  layerCanvas: HTMLCanvasElement,
  img: HTMLImageElement,
  pose: PoseAnalysisResult,
  equipped: EquippedGarmentState
) {
  const { width: w, height: h, metrics, personMaskCanvas } = pose;
  const { item, fit } = equipped;
  const ctx = layerCanvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const imgW = img.naturalWidth || img.width;
  const imgH = img.naturalHeight || img.height;
  const aspect = imgH / Math.max(1, imgW);
  const rotRad = (fit.rotationDeg * Math.PI) / 180;

  if (item.slot === 'hat') {
    const targetW = metrics.headWidth * 1.58 * fit.scale;
    const targetH = targetW * aspect;
    const cx = metrics.headCenter.x + fit.offsetX * targetW;
    const cy = metrics.headCenter.y - metrics.headHeight * 0.44 + fit.offsetY * targetH;
    drawOrientedRect(ctx, img, [0, 0, imgW, imgH], cx, cy, targetW, targetH, metrics.headAngle + rotRad);
  } else if (item.slot === 'glasses') {
    const targetW = metrics.eyeSpan * 2.24 * fit.scale;
    const targetH = targetW * aspect;
    const eyeY = metrics.headCenter.y - metrics.headHeight * 0.1;
    const cx = metrics.headCenter.x + fit.offsetX * targetW;
    const cy = eyeY + fit.offsetY * targetH;
    drawOrientedRect(ctx, img, [0, 0, imgW, imgH], cx, cy, targetW, targetH, metrics.headAngle + rotRad);
  } else if (item.slot === 'scarf') {
    const targetW = metrics.shoulderWidth * 0.68 * fit.scale;
    const targetH = targetW * aspect;
    const cx = metrics.neckCenter.x + fit.offsetX * targetW;
    const cy = metrics.neckCenter.y + targetH * 0.24 + fit.offsetY * targetH;
    drawOrientedRect(
      ctx,
      img,
      [0, 0, imgW, imgH],
      cx,
      cy,
      targetW,
      targetH,
      metrics.shoulderAngle * 0.7 + rotRad
    );
  } else if (item.slot === 'top' || item.slot === 'outerwear') {
    drawArticulatedTorsoAndSleeves(ctx, img, pose, fit, item.slot);
  } else if (item.slot === 'belt') {
    const targetW = metrics.hipWidth * 1.38 * fit.scale;
    const targetH = Math.max(14, targetW * aspect);
    const cx = metrics.waistCenter.x + fit.offsetX * targetW;
    const cy = metrics.waistCenter.y + metrics.torsoHeight * 0.05 + fit.offsetY * metrics.torsoHeight * 0.3;
    drawOrientedRect(ctx, img, [0, 0, imgW, imgH], cx, cy, targetW, targetH, metrics.waistAngle + rotRad);
  } else if (item.slot === 'pants') {
    drawMeshPants(ctx, img, pose, fit);
  } else if (item.slot === 'socks') {
    drawPairedAccessory(ctx, img, pose, fit, 'socks');
  } else if (item.slot === 'shoes') {
    drawPairedAccessory(ctx, img, pose, fit, 'shoes');
  }

  // Crisp silhouette-aware clip (prevents wide blurry stubs around bent arms/body edges)
  if (fit.clipToBody && (item.slot === 'top' || item.slot === 'outerwear' || item.slot === 'pants')) {
    const maskScratch = getOrCreateCanvas(scratchMaskRef, w, h);
    const mCtx = maskScratch.getContext('2d')!;
    mCtx.clearRect(0, 0, w, h);
    const softPad = item.slot === 'outerwear' ? 3 : 1.5;
    mCtx.filter = `blur(${softPad}px)`;
    mCtx.drawImage(personMaskCanvas, 0, 0);
    mCtx.filter = 'none';
    mCtx.drawImage(personMaskCanvas, 0, 0);

    ctx.save();
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(maskScratch, 0, 0);
    ctx.restore();
  }
}

/**
 * Applies cylindrical 3D cross-section volume shading + grayscale photo lighting transfer
 * (no color bleed from underlying colorful clothing onto white/neutral garments).
 */
function applyVolumeAndGrayscaleRelighting(
  layerCanvas: HTMLCanvasElement,
  sourceCanvas: HTMLCanvasElement,
  pose: PoseAnalysisResult,
  relightStrength: number,
  slot: string
) {
  const { width: w, height: h, ambientLight, metrics } = pose;
  const lCtx = layerCanvas.getContext('2d')!;

  // 1. Subtle 3D cylindrical volume shading across torso/leg span
  if (slot === 'top' || slot === 'outerwear' || slot === 'pants' || slot === 'scarf') {
    const cx = slot === 'pants' ? metrics.hipCenter.x : (metrics.shoulderLeft.x + metrics.shoulderRight.x) * 0.5;
    const spanW = Math.max(40, metrics.shoulderWidth * 0.95);
    const cylGrad = lCtx.createLinearGradient(cx - spanW, 0, cx + spanW, 0);
    const bias = ambientLight.leftRightBias;
    const leftShade = Math.max(0.7, 0.84 + bias * 0.25);
    const rightShade = Math.max(0.7, 0.84 - bias * 0.25);
    cylGrad.addColorStop(0, `rgba(28, 26, 30, ${(1 - leftShade).toFixed(2)})`);
    cylGrad.addColorStop(0.5 - bias * 0.3, 'rgba(255, 255, 255, 0.04)');
    cylGrad.addColorStop(1, `rgba(28, 26, 30, ${(1 - rightShade).toFixed(2)})`);

    lCtx.save();
    lCtx.globalCompositeOperation = 'source-atop';
    lCtx.fillStyle = cylGrad;
    lCtx.fillRect(0, 0, w, h);
    lCtx.restore();
  }

  if (relightStrength <= 0.02) return;

  // 2. Pure GRAYSCALE underlying fold/shadow transfer (eliminates yellow/blue color tinting)
  const lightCanvas = getOrCreateCanvas(scratchLightRef, w, h);
  const sCtx = lightCanvas.getContext('2d')!;
  sCtx.clearRect(0, 0, w, h);

  sCtx.filter = 'grayscale(1) blur(5px)';
  sCtx.drawImage(sourceCanvas, 0, 0);
  sCtx.filter = 'none';

  const lift = Math.max(0.26, 0.62 - ambientLight.luminance * 0.42);
  sCtx.save();
  sCtx.globalCompositeOperation = 'screen';
  sCtx.fillStyle = `rgba(225, 225, 225, ${lift.toFixed(2)})`;
  sCtx.fillRect(0, 0, w, h);

  sCtx.globalCompositeOperation = 'destination-in';
  sCtx.drawImage(layerCanvas, 0, 0);
  sCtx.restore();

  lCtx.save();
  lCtx.globalCompositeOperation = 'multiply';
  lCtx.globalAlpha = Math.min(0.58, relightStrength * 0.62);
  lCtx.drawImage(lightCanvas, 0, 0);
  lCtx.restore();
}

/**
 * Restores foreground head/chin and raised hands from source photo so collars sit naturally behind them.
 */
function restoreForegroundBodyParts(
  ctx: CanvasRenderingContext2D,
  sourceCanvas: HTMLCanvasElement,
  pose: PoseAnalysisResult
) {
  const { headOval, leftHand, rightHand } = pose.occlusion;

  const paintSoftEllipse = (cx: number, cy: number, rx: number, ry: number, angle: number) => {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, angle, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(sourceCanvas, 0, 0);
    ctx.restore();
  };

  paintSoftEllipse(headOval.cx, headOval.cy, headOval.rx, headOval.ry, headOval.angle);

  if (leftHand.isForeground) {
    paintSoftEllipse(leftHand.cx, leftHand.cy, leftHand.r, leftHand.r, 0);
  }
  if (rightHand.isForeground) {
    paintSoftEllipse(rightHand.cx, rightHand.cy, rightHand.r, rightHand.r, 0);
  }
}

export async function renderOutfit2D({
  sourceCanvas,
  pose,
  outfit,
  splitRatio = 0,
  targetCanvas
}: RenderOutfit2DParams): Promise<HTMLCanvasElement> {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const out = targetCanvas || document.createElement('canvas');
  if (out.width !== w || out.height !== h) {
    out.width = w;
    out.height = h;
  }

  const ctx = out.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(sourceCanvas, 0, 0);

  const ordered = sortEquippedByLayer(outfit);
  if (ordered.length > 0) {
    const loadedPairs = await Promise.all(
      ordered.map(async (eq) => ({
        eq,
        img: await loadGarmentCutoutImage(eq.item.cutoutDataUrl)
      }))
    );

    const layerCanvas = getOrCreateCanvas(scratchLayerRef, w, h);
    const shadowCanvas = getOrCreateCanvas(scratchShadowRef, w, h);

    // Draw clothing layers (zIndex <= 80: socks, pants, shoes, top, belt, outerwear, scarf)
    const bodyLayers = loadedPairs.filter((p) => p.eq.item.slot !== 'glasses' && p.eq.item.slot !== 'hat');
    const headAccessories = loadedPairs.filter((p) => p.eq.item.slot === 'glasses' || p.eq.item.slot === 'hat');

    const drawPair = ({ eq, img }: { eq: EquippedGarmentState; img: HTMLImageElement }) => {
      renderSingleGarmentLayer(layerCanvas, img, pose, eq);
      applyVolumeAndGrayscaleRelighting(
        layerCanvas,
        sourceCanvas,
        pose,
        eq.fit.relightStrength,
        eq.item.slot
      );

      const shCtx = shadowCanvas.getContext('2d')!;
      shCtx.clearRect(0, 0, w, h);
      shCtx.save();
      shCtx.filter = 'blur(6px) brightness(0)';
      shCtx.globalAlpha = eq.item.slot === 'glasses' ? 0.14 : 0.22;
      shCtx.drawImage(
        layerCanvas,
        pose.ambientLight.leftRightBias * -10 + 2,
        eq.item.slot === 'hat' ? 5 : 3
      );
      shCtx.filter = 'none';
      shCtx.restore();

      ctx.save();
      ctx.globalAlpha = eq.fit.opacity;
      ctx.drawImage(shadowCanvas, 0, 0);
      ctx.drawImage(layerCanvas, 0, 0);
      ctx.restore();
    };

    for (const pair of bodyLayers) {
      drawPair(pair);
    }

    // Restore foreground chin/head + raised hands BEFORE drawing glasses & hats
    if (bodyLayers.length > 0) {
      restoreForegroundBodyParts(ctx, sourceCanvas, pose);
    }

    for (const pair of headAccessories) {
      drawPair(pair);
    }
  }

  if (splitRatio > 0 && splitRatio < 1) {
    const splitX = Math.round(w * splitRatio);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, splitX, h);
    ctx.clip();
    ctx.drawImage(sourceCanvas, 0, 0);
    ctx.restore();
  }

  return out;
}

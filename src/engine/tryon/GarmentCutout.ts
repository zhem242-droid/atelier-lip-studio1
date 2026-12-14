import { deltaE76, rgbToLab, type LabColor } from '../colorScience';

export interface CropBounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ImageDataLike {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

export interface CutoutImageResult {
  imageData: ImageDataLike;
  bounds: CropBounds;
  dominantHex: string;
  alreadyTransparent: boolean;
}

function makeImageData(data: Uint8ClampedArray, width: number, height: number): ImageDataLike {
  if (typeof ImageData !== 'undefined') {
    const arr = new Uint8ClampedArray(data.length);
    arr.set(data);
    return new ImageData(arr, width, height);
  }
  return { data, width, height };
}

export interface ProcessedGarmentResult {
  cutoutCanvas: HTMLCanvasElement;
  cutoutDataUrl: string;
  dominantHex: string;
  alreadyTransparent: boolean;
}

function toHexByte(n: number): string {
  return Math.max(0, Math.min(255, Math.round(n)))
    .toString(16)
    .padStart(2, '0')
    .toUpperCase();
}

/**
 * Estimates dominant garment color from opaque non-background pixels.
 */
export function computeDominantHex(data: Uint8ClampedArray): string {
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let weightSum = 0;

  const totalPixels = Math.floor(data.length / 4);
  const step = Math.max(1, Math.floor(totalPixels / 8000));

  for (let i = 0; i < totalPixels; i += step) {
    const idx = i * 4;
    const a = data[idx + 3];
    if (a < 140) continue;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    // Slightly downweight pure specular near-white highlights so fabric dye dominates
    const isNearWhite = r > 246 && g > 246 && b > 246;
    const w = isNearWhite ? 0.25 : 1.0;
    rSum += r * w;
    gSum += g * w;
    bSum += b * w;
    weightSum += w;
  }

  if (weightSum <= 0) return '#5C5452';
  return `#${toHexByte(rSum / weightSum)}${toHexByte(gSum / weightSum)}${toHexByte(
    bSum / weightSum
  )}`;
}

function findNonTransparentBounds(
  data: Uint8ClampedArray,
  width: number,
  height: number
): CropBounds {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const a = data[(y * width + x) * 4 + 3];
      if (a > 16) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return { x: 0, y: 0, w: width, h: height };
  }

  const pad = Math.max(2, Math.round(Math.min(width, height) * 0.015));
  const x = Math.max(0, minX - pad);
  const y = Math.max(0, minY - pad);
  const w = Math.min(width - x, maxX - minX + 1 + pad * 2);
  const h = Math.min(height - y, maxY - minY + 1 + pad * 2);
  return { x, y, w, h };
}

/**
 * Pure pixel-level border flood-fill + CIELAB color distance background removal.
 * Preserves images that already carry meaningful alpha transparency.
 */
export function removeBackgroundFromImageData(
  source: ImageDataLike,
  sensitivity = 0.42,
  enabled = true
): CutoutImageResult {
  const { width, height } = source;
  const out = new Uint8ClampedArray(source.data);

  const totalPixels = width * height;
  let transparentCount = 0;
  for (let i = 0; i < totalPixels; i++) {
    if (out[i * 4 + 3] < 20) transparentCount++;
  }
  const alreadyTransparent = transparentCount / Math.max(1, totalPixels) > 0.08;

  if (!enabled || alreadyTransparent || width < 4 || height < 4) {
    const outData = makeImageData(out, width, height);
    return {
      imageData: outData,
      bounds: findNonTransparentBounds(out, width, height),
      dominantHex: computeDominantHex(out),
      alreadyTransparent
    };
  }

  // Sample border reference clusters (4 corners + midpoints along top/left/right edges)
  const sampleCoords: Array<[number, number]> = [
    [1, 1],
    [width - 2, 1],
    [1, height - 2],
    [width - 2, height - 2],
    [Math.floor(width * 0.5), 1],
    [1, Math.floor(height * 0.5)],
    [width - 2, Math.floor(height * 0.5)]
  ];

  const bgLabs: LabColor[] = [];
  for (const [sx, sy] of sampleCoords) {
    const idx = (sy * width + sx) * 4;
    if (out[idx + 3] < 200) continue;
    const lab = rgbToLab(out[idx], out[idx + 1], out[idx + 2]);
    if (!bgLabs.some((existing) => deltaE76(existing, lab) < 8)) {
      bgLabs.push(lab);
    }
  }
  if (bgLabs.length === 0) {
    bgLabs.push(rgbToLab(255, 255, 255));
  }

  const sens = Math.max(0, Math.min(1, sensitivity));
  const hardThreshold = 11 + sens * 34;
  const softThreshold = hardThreshold + 10 + sens * 14;

  const minBgDelta = (pIdx: number): number => {
    const o = pIdx * 4;
    if (out[o + 3] < 20) return 0;
    const lab = rgbToLab(out[o], out[o + 1], out[o + 2]);
    let best = 999;
    for (let k = 0; k < bgLabs.length; k++) {
      const d = deltaE76(lab, bgLabs[k]);
      if (d < best) best = d;
    }
    return best;
  };

  // BFS flood fill from image perimeter so internal white details (buttons, stripes, prints) stay opaque
  const visited = new Uint8Array(totalPixels);
  const bgMask = new Uint8Array(totalPixels); // 2 = full background, 1 = soft transition
  const queue = new Int32Array(totalPixels);
  let head = 0;
  let tail = 0;

  const trySeed = (pIdx: number) => {
    if (visited[pIdx]) return;
    visited[pIdx] = 1;
    const d = minBgDelta(pIdx);
    if (d <= softThreshold) {
      bgMask[pIdx] = d <= hardThreshold ? 2 : 1;
      queue[tail++] = pIdx;
    }
  };

  for (let x = 0; x < width; x++) {
    trySeed(x);
    trySeed((height - 1) * width + x);
  }
  for (let y = 1; y < height - 1; y++) {
    trySeed(y * width);
    trySeed(y * width + (width - 1));
  }

  while (head < tail) {
    const pIdx = queue[head++];
    if (bgMask[pIdx] < 2) continue; // Only propagate aggressively through solid background pixels
    const px = pIdx % width;
    const py = (pIdx - px) / width;

    const neighbors = [
      px > 0 ? pIdx - 1 : -1,
      px + 1 < width ? pIdx + 1 : -1,
      py > 0 ? pIdx - width : -1,
      py + 1 < height ? pIdx + width : -1
    ];

    for (let n = 0; n < 4; n++) {
      const np = neighbors[n];
      if (np < 0 || visited[np]) continue;
      visited[np] = 1;
      const d = minBgDelta(np);
      if (d <= softThreshold) {
        bgMask[np] = d <= hardThreshold ? 2 : 1;
        queue[tail++] = np;
      }
    }
  }

  // Apply alpha cutout and 1px edge feather
  for (let i = 0; i < totalPixels; i++) {
    if (bgMask[i] === 2) {
      out[i * 4 + 3] = 0;
    } else if (bgMask[i] === 1) {
      const d = minBgDelta(i);
      const t = Math.max(0, Math.min(1, (d - hardThreshold) / Math.max(1, softThreshold - hardThreshold)));
      out[i * 4 + 3] = Math.round(out[i * 4 + 3] * t * 0.65);
    }
  }

  // Soften immediate 1px foreground perimeter adjacent to transparent background
  const alphaCopy = new Uint8ClampedArray(totalPixels);
  for (let i = 0; i < totalPixels; i++) alphaCopy[i] = out[i * 4 + 3];
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      if (alphaCopy[i] === 0) continue;
      const zeroCount =
        (alphaCopy[i - 1] === 0 ? 1 : 0) +
        (alphaCopy[i + 1] === 0 ? 1 : 0) +
        (alphaCopy[i - width] === 0 ? 1 : 0) +
        (alphaCopy[i + width] === 0 ? 1 : 0);
      if (zeroCount >= 2) {
        out[i * 4 + 3] = Math.round(out[i * 4 + 3] * 0.68);
      } else if (zeroCount === 1) {
        out[i * 4 + 3] = Math.round(out[i * 4 + 3] * 0.86);
      }
    }
  }

  const processed = makeImageData(out, width, height);
  const bounds = findNonTransparentBounds(out, width, height);
  const dominantHex = computeDominantHex(out);

  return {
    imageData: processed,
    bounds,
    dominantHex,
    alreadyTransparent: false
  };
}

const MAX_GARMENT_DIM = 720;

/**
 * Scales an HTML image/canvas, removes its solid studio background, crops tightly,
 * and returns a ready-to-composite cutout canvas & data URL.
 */
export function processGarmentImage(
  img: HTMLImageElement | HTMLCanvasElement,
  sensitivity = 0.42,
  enabled = true
): ProcessedGarmentResult {
  const srcW = img instanceof HTMLCanvasElement ? img.width : img.naturalWidth || img.width;
  const srcH = img instanceof HTMLCanvasElement ? img.height : img.naturalHeight || img.height;
  const scale = Math.min(1, MAX_GARMENT_DIM / Math.max(1, srcW, srcH));
  const w = Math.max(4, Math.round(srcW * scale));
  const h = Math.max(4, Math.round(srcH * scale));

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const wCtx = work.getContext('2d', { willReadFrequently: true })!;
  wCtx.drawImage(img, 0, 0, w, h);

  const imgData = wCtx.getImageData(0, 0, w, h);
  const result = removeBackgroundFromImageData(imgData, sensitivity, enabled);
  const canvasData = new ImageData(
    new Uint8ClampedArray(result.imageData.data),
    result.imageData.width,
    result.imageData.height
  );
  wCtx.putImageData(canvasData, 0, 0);

  const { x, y, w: cw, h: ch } = result.bounds;
  const cropped = document.createElement('canvas');
  cropped.width = Math.max(4, cw);
  cropped.height = Math.max(4, ch);
  const cCtx = cropped.getContext('2d')!;
  cCtx.drawImage(work, x, y, cw, ch, 0, 0, cw, ch);

  return {
    cutoutCanvas: cropped,
    cutoutDataUrl: cropped.toDataURL('image/png'),
    dominantHex: result.dominantHex,
    alreadyTransparent: result.alreadyTransparent
  };
}

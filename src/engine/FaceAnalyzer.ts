import { FilesetResolver, FaceLandmarker } from '@mediapipe/tasks-vision';
import {
  classifySkinUndertone,
  rgbToLab,
  type LabColor,
  type RGBColor,
  type SkinDiagnosis
} from './colorScience';
import type { BoundingBox, FaceRegions, Point2D } from './CosmeticRegistry';

// Verified MediaPipe Face Mesh 478 ordered contours
export const OUTER_LIP_INDICES = [
  61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146
];

export const INNER_LIP_INDICES = [
  78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95
];

// Extensible regional polygons for future cosmetics (blush, eyeshadow, brow, foundation)
const LEFT_CHEEK_INDICES = [116, 123, 147, 213, 192, 214, 207, 205, 36, 142, 126, 100, 101, 50];
const RIGHT_CHEEK_INDICES = [345, 352, 376, 433, 416, 434, 427, 425, 266, 371, 355, 329, 330, 280];
const LEFT_EYE_INDICES = [33, 246, 161, 160, 159, 158, 157, 173, 133, 155, 154, 153, 145, 144, 163, 7];
const RIGHT_EYE_INDICES = [362, 398, 384, 385, 386, 387, 388, 466, 263, 249, 390, 373, 374, 380, 381, 382];
const LEFT_BROW_INDICES = [70, 63, 105, 66, 107, 55, 65, 52, 53, 46];
const RIGHT_BROW_INDICES = [300, 293, 334, 296, 336, 285, 295, 282, 283, 276];
const FACE_OVAL_INDICES = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152,
  148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109
];
const NOSE_BRIDGE_INDICES = [168, 6, 197, 195, 5, 4];

export interface FaceAnalysisResult {
  width: number;
  height: number;
  landmarks: Point2D[];
  regions: FaceRegions;
  defaultOuterLip: Point2D[];
  defaultInnerLip: Point2D[];
  lipBounds: BoundingBox;
  mouthOpenRatio: number;
  bareLipRgb: RGBColor;
  bareLipLab: LabColor;
  bareLipMeanY: number;
  /** True mean CIELAB L* across the entire bare lip region (drives lightRatio = blurL / meanLipL) */
  bareLipMeanL: number;
  perioralSkinRgb: RGBColor;
  skinDiagnosis: SkinDiagnosis;
  sceneExposure: number;
  ambientTint: [number, number, number];
  /** Estimated CIELAB ambient color-temperature shift [dL, da, db] from perioral/cheek skin */
  envShiftLab: [number, number, number];
  lightDir: [number, number];
}

let landmarkerPromise: Promise<FaceLandmarker> | null = null;

export async function getFaceLandmarker(): Promise<FaceLandmarker> {
  if (!landmarkerPromise) {
    landmarkerPromise = (async () => {
      const baseUri = typeof document !== 'undefined' ? document.baseURI : '/';
      const wasmDir = new URL('wasm', baseUri).href.replace(/\/$/, '');
      const modelUrl = new URL('models/face_landmarker.task', baseUri).href;
      const vision = await FilesetResolver.forVisionTasks(wasmDir);
      try {
        return await FaceLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: modelUrl,
            delegate: 'GPU'
          },
          runningMode: 'IMAGE',
          numFaces: 1,
          minFaceDetectionConfidence: 0.45,
          minFacePresenceConfidence: 0.45
        });
      } catch {
        // Fallback cleanly to CPU delegate if WebGL delegate fails in sandboxed environments
        return await FaceLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: modelUrl,
            delegate: 'CPU'
          },
          runningMode: 'IMAGE',
          numFaces: 1,
          minFaceDetectionConfidence: 0.45,
          minFacePresenceConfidence: 0.45
        });
      }
    })();
  }
  return landmarkerPromise;
}

function mapIndices(landmarks: Point2D[], indices: number[]): Point2D[] {
  return indices.map((idx) => ({ ...landmarks[idx] }));
}

export function computeBoundingBox(points: Point2D[], padRatio = 0): BoundingBox {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  const w = Math.max(1, maxX - minX);
  const h = Math.max(1, maxY - minY);
  const padX = w * padRatio;
  const padY = h * padRatio;
  return {
    minX: minX - padX,
    minY: minY - padY,
    maxX: maxX + padX,
    maxY: maxY + padY,
    width: w + padX * 2,
    height: h + padY * 2
  };
}

function sampleMedianColor(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  points: Point2D[]
): RGBColor {
  const rs: number[] = [];
  const gs: number[] = [];
  const bs: number[] = [];

  for (const pt of points) {
    const cx = Math.round(pt.x);
    const cy = Math.round(pt.y);
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const x = cx + dx;
        const y = cy + dy;
        if (x < 0 || x >= width || y < 0 || y >= height) continue;
        const idx = (y * width + x) * 4;
        rs.push(data[idx]);
        gs.push(data[idx + 1]);
        bs.push(data[idx + 2]);
      }
    }
  }

  if (rs.length === 0) return { r: 196, g: 135, b: 128 };
  rs.sort((a, b) => a - b);
  gs.sort((a, b) => a - b);
  bs.sort((a, b) => a - b);
  const mid = Math.floor(rs.length / 2);
  return { r: rs[mid], g: gs[mid], b: bs[mid] };
}

function samplePatchLuminance(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  pt: Point2D,
  radius = 6
): number {
  let sum = 0;
  let count = 0;
  const cx = Math.round(pt.x);
  const cy = Math.round(pt.y);
  for (let dy = -radius; dy <= radius; dy += 2) {
    for (let dx = -radius; dx <= radius; dx += 2) {
      const x = cx + dx;
      const y = cy + dy;
      if (x < 0 || x >= width || y < 0 || y >= height) continue;
      const idx = (y * width + x) * 4;
      const luma = (0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]) / 255;
      sum += luma;
      count++;
    }
  }
  return count > 0 ? sum / count : 0.5;
}

export async function analyzeFaceImage(
  source: HTMLCanvasElement | HTMLImageElement
): Promise<FaceAnalysisResult> {
  const width =
    source instanceof HTMLCanvasElement ? source.width : source.naturalWidth || source.width;
  const height =
    source instanceof HTMLCanvasElement ? source.height : source.naturalHeight || source.height;

  const canvas =
    source instanceof HTMLCanvasElement
      ? source
      : (() => {
          const c = document.createElement('canvas');
          c.width = width;
          c.height = height;
          const ctx = c.getContext('2d');
          ctx?.drawImage(source, 0, 0, width, height);
          return c;
        })();

  const landmarker = await getFaceLandmarker();
  const result = landmarker.detect(canvas);

  if (!result.faceLandmarks || result.faceLandmarks.length === 0) {
    throw new Error('未能检测到清晰人脸，请上传正面或微侧面人像照片并确保嘴唇未被遮挡。');
  }

  const rawLandmarks = result.faceLandmarks[0];
  const landmarks: Point2D[] = rawLandmarks.map((lm) => ({
    x: lm.x * width,
    y: lm.y * height
  }));

  const outerLip = mapIndices(landmarks, OUTER_LIP_INDICES);
  const innerLip = mapIndices(landmarks, INNER_LIP_INDICES);
  const leftEye = mapIndices(landmarks, LEFT_EYE_INDICES);
  const rightEye = mapIndices(landmarks, RIGHT_EYE_INDICES);
  const leftBrow = mapIndices(landmarks, LEFT_BROW_INDICES);
  const rightBrow = mapIndices(landmarks, RIGHT_BROW_INDICES);

  // Construct anatomical upper-eyelid crescent polygons between upper eye margin and brow lower rim
  const buildUpperLid = (upperEyeIndices: number[], browLowerIndices: number[]): Point2D[] => {
    const lidLower = upperEyeIndices.map((idx) => ({ ...landmarks[idx] }));
    const browPts = browLowerIndices.map((idx) => ({ ...landmarks[idx] }));
    const lidCrease: Point2D[] = [];
    for (let i = lidLower.length - 1; i >= 0; i--) {
      const t = i / Math.max(1, lidLower.length - 1);
      const bIdx = Math.min(browPts.length - 1, Math.round(t * (browPts.length - 1)));
      const ePt = lidLower[i];
      const bPt = browPts[bIdx];
      // 62% toward brow bone creates a realistic upper eyelid shadow crease
      lidCrease.push({
        x: ePt.x + (bPt.x - ePt.x) * 0.58,
        y: ePt.y + (bPt.y - ePt.y) * 0.58
      });
    }
    return [...lidLower, ...lidCrease];
  };

  const leftUpperLid = buildUpperLid([33, 246, 161, 160, 159, 158, 157, 173, 133], [46, 53, 52, 65, 55]);
  const rightUpperLid = buildUpperLid([263, 466, 388, 387, 386, 385, 384, 398, 362], [276, 283, 282, 295, 285]);

  const regions: FaceRegions = {
    outerLip,
    innerLip,
    leftCheek: mapIndices(landmarks, LEFT_CHEEK_INDICES),
    rightCheek: mapIndices(landmarks, RIGHT_CHEEK_INDICES),
    leftEye,
    rightEye,
    leftUpperLid,
    rightUpperLid,
    leftBrow,
    rightBrow,
    faceOval: mapIndices(landmarks, FACE_OVAL_INDICES),
    noseBridge: mapIndices(landmarks, NOSE_BRIDGE_INDICES)
  };

  const lipBounds = computeBoundingBox(outerLip, 0.12);

  // Measure mouth opening ratio (inner upper #13 vs inner lower #14 relative to outer lip height #0 vs #17)
  const outerHeight = Math.max(1, Math.hypot(landmarks[17].x - landmarks[0].x, landmarks[17].y - landmarks[0].y));
  const innerGap = Math.hypot(landmarks[14].x - landmarks[13].x, landmarks[14].y - landmarks[13].y);
  const mouthOpenRatio = innerGap / outerHeight;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const imgData = ctx ? ctx.getImageData(0, 0, width, height).data : new Uint8ClampedArray(0);

  // Sample bare lip pixels across upper & lower lip body for accurate meanLab L* & bare lip tone
  const lipSamplePoints: Point2D[] = [
    { x: (landmarks[0].x + landmarks[13].x) * 0.5, y: (landmarks[0].y + landmarks[13].y) * 0.5 },
    { x: (landmarks[37].x + landmarks[82].x) * 0.5, y: (landmarks[37].y + landmarks[82].y) * 0.5 },
    { x: (landmarks[267].x + landmarks[312].x) * 0.5, y: (landmarks[267].y + landmarks[312].y) * 0.5 },
    { x: (landmarks[39].x + landmarks[81].x) * 0.5, y: (landmarks[39].y + landmarks[81].y) * 0.5 },
    { x: (landmarks[269].x + landmarks[311].x) * 0.5, y: (landmarks[269].y + landmarks[311].y) * 0.5 },
    { x: (landmarks[17].x + landmarks[14].x) * 0.5, y: (landmarks[17].y + landmarks[14].y) * 0.5 },
    { x: (landmarks[84].x + landmarks[87].x) * 0.5, y: (landmarks[84].y + landmarks[87].y) * 0.5 },
    { x: (landmarks[314].x + landmarks[317].x) * 0.5, y: (landmarks[314].y + landmarks[317].y) * 0.5 },
    { x: (landmarks[181].x + landmarks[178].x) * 0.5, y: (landmarks[181].y + landmarks[178].y) * 0.5 },
    { x: (landmarks[405].x + landmarks[402].x) * 0.5, y: (landmarks[405].y + landmarks[402].y) * 0.5 }
  ];
  const bareLipRgb = sampleMedianColor(imgData, width, height, lipSamplePoints);
  const bareLipLab = rgbToLab(bareLipRgb.r, bareLipRgb.g, bareLipRgb.b);
  const bareLipMeanY =
    (0.299 * bareLipRgb.r + 0.587 * bareLipRgb.g + 0.114 * bareLipRgb.b) / 255;

  // Compute mean CIELAB L* across all sampled bare-lip patches (robust reference for lightRatio = blurL / meanLipL)
  let sumLipL = 0;
  let lipLCount = 0;
  for (const pt of lipSamplePoints) {
    const cx = Math.round(pt.x);
    const cy = Math.round(pt.y);
    for (let dy = -3; dy <= 3; dy += 2) {
      for (let dx = -3; dx <= 3; dx += 2) {
        const px = cx + dx;
        const py = cy + dy;
        if (px < 0 || px >= width || py < 0 || py >= height) continue;
        const idx = (py * width + px) * 4;
        sumLipL += rgbToLab(imgData[idx], imgData[idx + 1], imgData[idx + 2]).L;
        lipLCount++;
      }
    }
  }
  const bareLipMeanL = Math.max(15.0, Math.min(88.0, lipLCount > 0 ? sumLipL / lipLCount : bareLipLab.L));

  // Sample perioral skin & cheeks around lips (expanded ring outside mouth + cheeks + chin)
  const skinSampleIndices = [50, 101, 205, 280, 330, 425, 199, 175, 164, 18, 200, 57, 287];
  const perioralSkinRgb = sampleMedianColor(
    imgData,
    width,
    height,
    mapIndices(landmarks, skinSampleIndices)
  );
  const skinDiagnosis = classifySkinUndertone(perioralSkinRgb);

  // Calibrate room illumination exposure & ambient color-temperature shift from surrounding skin
  // Neutral studio daylight reference: L* ≈ 68, a* ≈ 10.5, b* ≈ 14.5
  const skinLab = rgbToLab(perioralSkinRgb.r, perioralSkinRgb.g, perioralSkinRgb.b);
  const sceneExposure = Math.max(0.42, Math.min(1.12, skinLab.L / 68.0));
  const envShiftLab: [number, number, number] = [
    Math.max(-24, Math.min(10, (skinLab.L - 68.0) * 0.45)),
    Math.max(-8, Math.min(8, (skinLab.a - 10.5) * 0.38)),
    Math.max(-10, Math.min(10, (skinLab.b - 14.5) * 0.48))
  ];
  const skinSum = Math.max(1, (perioralSkinRgb.r + perioralSkinRgb.g + perioralSkinRgb.b) / 3);
  const ambientTint: [number, number, number] = [
    Math.max(0.85, Math.min(1.15, (perioralSkinRgb.r / skinSum) * 0.92)),
    Math.max(0.85, Math.min(1.15, (perioralSkinRgb.g / skinSum) * 1.03)),
    Math.max(0.85, Math.min(1.15, (perioralSkinRgb.b / skinSum) * 1.08 + (skinLab.b < 10 ? 0.04 : 0)))
  ];

  // Estimate dominant scene light direction from left/right cheek & forehead/chin luminance gradients
  const leftCheekY = samplePatchLuminance(imgData, width, height, landmarks[50]);
  const rightCheekY = samplePatchLuminance(imgData, width, height, landmarks[280]);
  const foreheadY = samplePatchLuminance(imgData, width, height, landmarks[10]);
  const chinY = samplePatchLuminance(imgData, width, height, landmarks[152]);
  const lx = (rightCheekY - leftCheekY) * 3.2;
  const ly = (chinY - foreheadY) * 1.8 - 0.58; // default slightly top-lit like natural window/studio portrait
  const len = Math.max(0.001, Math.hypot(lx, ly));
  const lightDir: [number, number] = [lx / len, ly / len];

  return {
    width,
    height,
    landmarks,
    regions,
    defaultOuterLip: outerLip.map((p) => ({ ...p })),
    defaultInnerLip: innerLip.map((p) => ({ ...p })),
    lipBounds,
    mouthOpenRatio,
    bareLipRgb,
    bareLipLab,
    bareLipMeanY,
    bareLipMeanL,
    perioralSkinRgb,
    skinDiagnosis,
    sceneExposure,
    ambientTint,
    envShiftLab,
    lightDir
  };
}

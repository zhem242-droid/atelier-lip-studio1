import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import type { Point2D } from '../CosmeticRegistry';

export interface PosePoint2D extends Point2D {
  z: number;
  visibility: number;
}

export interface PosePoint3D {
  x: number;
  y: number;
  z: number;
  visibility: number;
}

export interface BodyMetrics {
  headCenter: Point2D;
  headWidth: number;
  headHeight: number;
  headAngle: number;
  eyeSpan: number;
  neckCenter: Point2D;
  shoulderLeft: Point2D;
  shoulderRight: Point2D;
  shoulderWidth: number;
  shoulderAngle: number;
  elbowLeft: Point2D;
  elbowRight: Point2D;
  wristLeft: Point2D;
  wristRight: Point2D;
  waistCenter: Point2D;
  waistAngle: number;
  hipLeft: Point2D;
  hipRight: Point2D;
  hipCenter: Point2D;
  hipWidth: number;
  torsoHeight: number;
  kneeLeft: Point2D;
  kneeRight: Point2D;
  ankleLeft: Point2D;
  ankleRight: Point2D;
  heelLeft: Point2D;
  heelRight: Point2D;
  footIndexLeft: Point2D;
  footIndexRight: Point2D;
  bodyHeight: number;
}

export interface AmbientLightEstimate {
  r: number;
  g: number;
  b: number;
  luminance: number;
  leftRightBias: number;
}

export interface OcclusionRegions {
  headOval: { cx: number; cy: number; rx: number; ry: number; angle: number };
  leftHand: { cx: number; cy: number; r: number; isForeground: boolean };
  rightHand: { cx: number; cy: number; r: number; isForeground: boolean };
}

export interface PoseAnalysisResult {
  width: number;
  height: number;
  landmarks: PosePoint2D[];
  worldLandmarks: PosePoint3D[];
  metrics: BodyMetrics;
  coverage: 'full' | 'upper';
  personMaskCanvas: HTMLCanvasElement;
  ambientLight: AmbientLightEstimate;
  skinRgb: [number, number, number];
  faceCropCanvas: HTMLCanvasElement;
  occlusion: OcclusionRegions;
}

let poseLandmarkerPromise: Promise<PoseLandmarker> | null = null;

async function getPoseLandmarker(): Promise<PoseLandmarker> {
  if (!poseLandmarkerPromise) {
    poseLandmarkerPromise = (async () => {
      const baseUri = typeof document !== 'undefined' ? document.baseURI : '/';
      const wasmDir = new URL('wasm', baseUri).href.replace(/\/$/, '');
      const modelUrl = new URL('models/pose_landmarker_full.task', baseUri).href;
      const vision = await FilesetResolver.forVisionTasks(wasmDir);
      try {
        return await PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: modelUrl,
            delegate: 'GPU'
          },
          runningMode: 'IMAGE',
          numPoses: 1,
          minPoseDetectionConfidence: 0.45,
          minPosePresenceConfidence: 0.45,
          outputSegmentationMasks: true
        });
      } catch {
        return await PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: modelUrl,
            delegate: 'CPU'
          },
          runningMode: 'IMAGE',
          numPoses: 1,
          minPoseDetectionConfidence: 0.45,
          minPosePresenceConfidence: 0.45,
          outputSegmentationMasks: true
        });
      }
    })();
  }
  return poseLandmarkerPromise;
}

function dist(a: Point2D, b: Point2D): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function lerpPt(a: Point2D, b: Point2D, t: number): Point2D {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function midPt(a: Point2D, b: Point2D): Point2D {
  return { x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5 };
}

function buildFallbackMaskCanvas(w: number, h: number, m: BodyMetrics): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#FFFFFF';
  // Generous anatomical silhouette polygon fallback when segmentation mask is unavailable
  ctx.beginPath();
  ctx.ellipse(m.headCenter.x, m.headCenter.y, m.headWidth * 0.55, m.headHeight * 0.58, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(m.shoulderLeft.x - m.shoulderWidth * 0.16, m.shoulderLeft.y);
  ctx.lineTo(m.shoulderRight.x + m.shoulderWidth * 0.16, m.shoulderRight.y);
  ctx.lineTo(m.hipRight.x + m.hipWidth * 0.2, m.hipRight.y);
  ctx.lineTo(m.ankleRight.x + m.hipWidth * 0.16, m.ankleRight.y);
  ctx.lineTo(m.ankleLeft.x - m.hipWidth * 0.16, m.ankleLeft.y);
  ctx.lineTo(m.hipLeft.x - m.hipWidth * 0.2, m.hipLeft.y);
  ctx.closePath();
  ctx.fill();
  return c;
}

function createPersonMaskCanvas(
  floatMask: Float32Array,
  maskW: number,
  maskH: number,
  targetW: number,
  targetH: number
): HTMLCanvasElement {
  const raw = document.createElement('canvas');
  raw.width = maskW;
  raw.height = maskH;
  const rCtx = raw.getContext('2d')!;
  const imgData = rCtx.createImageData(maskW, maskH);
  const data = imgData.data;

  for (let i = 0; i < floatMask.length; i++) {
    // Smooth threshold around 0.48 so hair/cloth edges stay crisp without halo
    const v = Math.max(0, Math.min(1, (floatMask[i] - 0.3) / 0.45));
    const a = Math.round(v * 255);
    const o = i * 4;
    data[o] = 255;
    data[o + 1] = 255;
    data[o + 2] = 255;
    data[o + 3] = a;
  }
  rCtx.putImageData(imgData, 0, 0);

  const out = document.createElement('canvas');
  out.width = targetW;
  out.height = targetH;
  const oCtx = out.getContext('2d')!;
  oCtx.filter = 'blur(2px)';
  oCtx.drawImage(raw, 0, 0, targetW, targetH);
  oCtx.filter = 'none';
  return out;
}

function estimateAmbientAndSkin(
  photo: HTMLCanvasElement,
  mask: HTMLCanvasElement,
  metrics: BodyMetrics
): { ambient: AmbientLightEstimate; skinRgb: [number, number, number]; faceCrop: HTMLCanvasElement } {
  const w = photo.width;
  const h = photo.height;
  const pData = photo.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, w, h).data;
  const mData = mask.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, w, h).data;

  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let lumLeft = 0;
  let lumRight = 0;
  let leftCnt = 0;
  let rightCnt = 0;
  let cnt = 0;

  const minX = Math.max(0, Math.round(Math.min(metrics.shoulderLeft.x, metrics.shoulderRight.x) - 20));
  const maxX = Math.min(w - 1, Math.round(Math.max(metrics.shoulderLeft.x, metrics.shoulderRight.x) + 20));
  const minY = Math.max(0, Math.round(metrics.neckCenter.y));
  const maxY = Math.min(h - 1, Math.round(metrics.hipCenter.y));
  const midX = (minX + maxX) * 0.5;

  for (let y = minY; y <= maxY; y += 3) {
    for (let x = minX; x <= maxX; x += 3) {
      const idx = (y * w + x) * 4;
      if (mData[idx + 3] < 120) continue;
      const r = pData[idx];
      const g = pData[idx + 1];
      const b = pData[idx + 2];
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      rSum += r;
      gSum += g;
      bSum += b;
      cnt++;
      if (x < midX) {
        lumLeft += lum;
        leftCnt++;
      } else {
        lumRight += lum;
        rightCnt++;
      }
    }
  }

  const avgR = cnt > 0 ? rSum / cnt : 196;
  const avgG = cnt > 0 ? gSum / cnt : 190;
  const avgB = cnt > 0 ? bSum / cnt : 185;
  const luminance = (0.299 * avgR + 0.587 * avgG + 0.114 * avgB) / 255;
  const leftAvg = leftCnt > 0 ? lumLeft / leftCnt : luminance;
  const rightAvg = rightCnt > 0 ? lumRight / rightCnt : luminance;

  // Sample skin tone strictly inside inner face oval + foreground mask + YCbCr skin filter (median for stability)
  const rSamples: number[] = [];
  const gSamples: number[] = [];
  const bSamples: number[] = [];
  const fRx = Math.max(8, metrics.eyeSpan * 0.92);
  const fRy = Math.max(10, metrics.eyeSpan * 1.15);
  const fCx = metrics.headCenter.x;
  const fCy = metrics.headCenter.y + metrics.headHeight * 0.06;
  const hx0 = Math.max(0, Math.round(fCx - fRx));
  const hx1 = Math.min(w - 1, Math.round(fCx + fRx));
  const hy0 = Math.max(0, Math.round(fCy - fRy * 0.65));
  const hy1 = Math.min(h - 1, Math.round(fCy + fRy * 0.85));

  for (let y = hy0; y <= hy1; y += 2) {
    for (let x = hx0; x <= hx1; x += 2) {
      const dx = (x - fCx) / fRx;
      const dy = (y - fCy) / fRy;
      if (dx * dx + dy * dy > 1) continue;
      const idx = (y * w + x) * 4;
      if (mData[idx + 3] < 190) continue;
      const r = pData[idx];
      const g = pData[idx + 1];
      const b = pData[idx + 2];
      const yY = 0.299 * r + 0.587 * g + 0.114 * b;
      const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
      const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
      if (yY > 65 && cb >= 76 && cb <= 134 && cr >= 132 && cr <= 178) {
        rSamples.push(r);
        gSamples.push(g);
        bSamples.push(b);
      }
    }
  }

  let skinRgb: [number, number, number] = [226, 192, 168];
  if (rSamples.length >= 12) {
    rSamples.sort((a, b) => a - b);
    gSamples.sort((a, b) => a - b);
    bSamples.sort((a, b) => a - b);
    const mid = Math.floor(rSamples.length * 0.5);
    let sr = rSamples[mid];
    let sg = gSamples[mid];
    let sb = bSamples[mid];
    // Gently pull extreme warm saturation toward natural studio skin neutral
    const avg = (sr + sg + sb) / 3;
    sr = Math.round(Math.max(130, Math.min(242, sr * 0.88 + avg * 0.12)));
    sg = Math.round(Math.max(100, Math.min(220, sg * 0.92 + avg * 0.08)));
    sb = Math.round(Math.max(85, Math.min(205, sb * 0.9 + avg * 0.1)));
    skinRgb = [sr, sg, sb];
  }

  // Crop inner face region strictly masked by person foreground + smooth radial oval feather (NO sky halo)
  const cropW = 256;
  const cropH = 256;
  const rxSrc = Math.max(16, metrics.eyeSpan * 1.15);
  const rySrc = Math.max(20, metrics.eyeSpan * 1.48);
  const srcCx = metrics.headCenter.x;
  const srcCy = metrics.headCenter.y - metrics.headHeight * 0.02;

  const maskedPatch = document.createElement('canvas');
  maskedPatch.width = cropW;
  maskedPatch.height = cropH;
  const mpCtx = maskedPatch.getContext('2d')!;
  mpCtx.drawImage(
    photo,
    srcCx - rxSrc,
    srcCy - rySrc,
    rxSrc * 2,
    rySrc * 2,
    0,
    0,
    cropW,
    cropH
  );
  // Clip to person foreground segmentation mask first so background sky never leaks in
  mpCtx.save();
  mpCtx.globalCompositeOperation = 'destination-in';
  mpCtx.drawImage(
    mask,
    srcCx - rxSrc,
    srcCy - rySrc,
    rxSrc * 2,
    rySrc * 2,
    0,
    0,
    cropW,
    cropH
  );

  // Soft radial feathered oval mask inside inner face contour (66% core opaque -> 0% at edge)
  const ovalGrad = mpCtx.createRadialGradient(
    cropW * 0.5,
    cropH * 0.5,
    cropW * 0.27,
    cropW * 0.5,
    cropH * 0.5,
    cropW * 0.44
  );
  ovalGrad.addColorStop(0, 'rgba(255,255,255,1)');
  ovalGrad.addColorStop(0.55, 'rgba(255,255,255,0.88)');
  ovalGrad.addColorStop(1, 'rgba(255,255,255,0)');
  mpCtx.fillStyle = ovalGrad;
  mpCtx.fillRect(0, 0, cropW, cropH);
  mpCtx.restore();

  const faceCrop = document.createElement('canvas');
  faceCrop.width = cropW;
  faceCrop.height = cropH;
  const fCtx = faceCrop.getContext('2d')!;
  fCtx.fillStyle = `rgb(${skinRgb[0]},${skinRgb[1]},${skinRgb[2]})`;
  fCtx.fillRect(0, 0, cropW, cropH);
  fCtx.drawImage(maskedPatch, 0, 0);

  return {
    ambient: {
      r: avgR,
      g: avgG,
      b: avgB,
      luminance: Math.max(0.25, Math.min(0.88, luminance)),
      leftRightBias: Math.max(-0.25, Math.min(0.25, rightAvg - leftAvg))
    },
    skinRgb,
    faceCrop
  };
}

export async function analyzeFullBodyPose(photoCanvas: HTMLCanvasElement): Promise<PoseAnalysisResult> {
  const landmarker = await getPoseLandmarker();
  const result = landmarker.detect(photoCanvas);

  if (!result.landmarks || result.landmarks.length === 0) {
    throw new Error('未检测到完整人体姿态，请上传站立清晰、身体无大面积遮挡的全身照。');
  }

  const w = photoCanvas.width;
  const h = photoCanvas.height;
  const raw = result.landmarks[0];
  const landmarks: PosePoint2D[] = raw.map((lm) => ({
    x: lm.x * w,
    y: lm.y * h,
    z: lm.z ?? 0,
    visibility: lm.visibility ?? 1
  }));

  const worldLandmarks: PosePoint3D[] = (result.worldLandmarks?.[0] || raw).map((lm) => ({
    x: lm.x,
    y: lm.y,
    z: lm.z ?? 0,
    visibility: lm.visibility ?? 1
  }));

  // MediaPipe Pose landmark indices:
  // 0: nose, 2: left_eye, 5: right_eye, 7: left_ear, 8: right_ear
  // 11: left_shoulder, 12: right_shoulder, 13: left_elbow, 14: right_elbow
  // 15: left_wrist, 16: right_wrist, 23: left_hip, 24: right_hip
  // 25: left_knee, 26: right_knee, 27: left_ankle, 28: right_ankle
  // 29: left_heel, 30: right_heel, 31: left_foot_index, 32: right_foot_index
  const nose = landmarks[0];
  const eyeLeft = landmarks[2];
  const eyeRight = landmarks[5];
  const earLeft = landmarks[7];
  const earRight = landmarks[8];
  const shoulderLeft = landmarks[11];
  const shoulderRight = landmarks[12];
  const elbowLeft = landmarks[13];
  const elbowRight = landmarks[14];
  const wristLeft = landmarks[15];
  const wristRight = landmarks[16];
  const hipLeft = landmarks[23];
  const hipRight = landmarks[24];

  const shoulderWidth = Math.max(24, dist(shoulderLeft, shoulderRight));
  const shoulderCenter = midPt(shoulderLeft, shoulderRight);
  const hipCenter = midPt(hipLeft, hipRight);
  const hipWidth = Math.max(shoulderWidth * 0.56, dist(hipLeft, hipRight));
  const torsoHeight = Math.max(shoulderWidth * 0.9, dist(shoulderCenter, hipCenter));
  const neckCenter = lerpPt(shoulderCenter, nose, 0.26);

  const eyeSpan = Math.max(shoulderWidth * 0.18, dist(eyeLeft, eyeRight));
  const headWidth = Math.max(eyeSpan * 2.15, dist(earLeft, earRight) * 1.12, shoulderWidth * 0.42);
  const headHeight = headWidth * 1.32;
  const eyeMid = midPt(eyeLeft, eyeRight);
  const headCenter = { x: (eyeMid.x + nose.x) * 0.5, y: eyeMid.y + headHeight * 0.04 };

  // Note: eyeLeft is viewer-right, eyeRight is viewer-left in MediaPipe; compute upright tilt
  const eyeDx = eyeLeft.x - eyeRight.x;
  const eyeDy = eyeLeft.y - eyeRight.y;
  const headAngle = Math.atan2(eyeDy, Math.abs(eyeDx) < 1e-3 ? 1 : eyeDx);

  const shDx = shoulderLeft.x - shoulderRight.x;
  const shDy = shoulderLeft.y - shoulderRight.y;
  const shoulderAngle = Math.atan2(shDy, Math.abs(shDx) < 1e-3 ? 1 : shDx);

  const waistCenter = lerpPt(shoulderCenter, hipCenter, 0.72);
  const hipDx = hipLeft.x - hipRight.x;
  const hipDy = hipLeft.y - hipRight.y;
  const waistAngle = Math.atan2(hipDy, Math.abs(hipDx) < 1e-3 ? 1 : hipDx);

  const rawAnkleVis = Math.min(landmarks[27].visibility, landmarks[28].visibility);
  const hasLowerBody =
    rawAnkleVis > 0.35 &&
    landmarks[27].y <= h * 1.04 &&
    landmarks[28].y <= h * 1.04 &&
    landmarks[25].y > hipCenter.y + torsoHeight * 0.25;

  const kneeLeft = hasLowerBody
    ? landmarks[25]
    : { x: hipLeft.x, y: hipLeft.y + torsoHeight * 0.76, z: 0, visibility: 0.3 };
  const kneeRight = hasLowerBody
    ? landmarks[26]
    : { x: hipRight.x, y: hipRight.y + torsoHeight * 0.76, z: 0, visibility: 0.3 };
  const ankleLeft = hasLowerBody
    ? landmarks[27]
    : { x: kneeLeft.x, y: kneeLeft.y + torsoHeight * 0.72, z: 0, visibility: 0.2 };
  const ankleRight = hasLowerBody
    ? landmarks[28]
    : { x: kneeRight.x, y: kneeRight.y + torsoHeight * 0.72, z: 0, visibility: 0.2 };
  const heelLeft = hasLowerBody
    ? landmarks[29]
    : { x: ankleLeft.x, y: ankleLeft.y + torsoHeight * 0.08, z: 0, visibility: 0.2 };
  const heelRight = hasLowerBody
    ? landmarks[30]
    : { x: ankleRight.x, y: ankleRight.y + torsoHeight * 0.08, z: 0, visibility: 0.2 };
  const footIndexLeft = hasLowerBody
    ? landmarks[31]
    : { x: ankleLeft.x + hipWidth * 0.14, y: ankleLeft.y + torsoHeight * 0.14, z: 0, visibility: 0.2 };
  const footIndexRight = hasLowerBody
    ? landmarks[32]
    : { x: ankleRight.x - hipWidth * 0.14, y: ankleRight.y + torsoHeight * 0.14, z: 0, visibility: 0.2 };

  const bodyHeight = Math.max(
    torsoHeight * 2.5,
    Math.max(ankleLeft.y, ankleRight.y) - (headCenter.y - headHeight * 0.55)
  );

  const metrics: BodyMetrics = {
    headCenter,
    headWidth,
    headHeight,
    headAngle: Math.abs(headAngle) > 0.65 ? 0 : headAngle,
    eyeSpan,
    neckCenter,
    shoulderLeft,
    shoulderRight,
    shoulderWidth,
    shoulderAngle: Math.abs(shoulderAngle) > 0.65 ? 0 : shoulderAngle,
    elbowLeft,
    elbowRight,
    wristLeft,
    wristRight,
    waistCenter,
    waistAngle: Math.abs(waistAngle) > 0.65 ? 0 : waistAngle,
    hipLeft,
    hipRight,
    hipCenter,
    hipWidth,
    torsoHeight,
    kneeLeft,
    kneeRight,
    ankleLeft,
    ankleRight,
    heelLeft,
    heelRight,
    footIndexLeft,
    footIndexRight,
    bodyHeight
  };

  let personMaskCanvas: HTMLCanvasElement;
  const segMask = result.segmentationMasks?.[0];
  if (segMask) {
    try {
      const floatMask = segMask.getAsFloat32Array();
      personMaskCanvas = createPersonMaskCanvas(floatMask, segMask.width, segMask.height, w, h);
    } finally {
      segMask.close();
    }
  } else {
    personMaskCanvas = buildFallbackMaskCanvas(w, h, metrics);
  }

  const { ambient, skinRgb, faceCrop } = estimateAmbientAndSkin(photoCanvas, personMaskCanvas, metrics);

  const indexLeft = landmarks[19] || wristLeft;
  const indexRight = landmarks[20] || wristRight;
  const pinkyLeft = landmarks[17] || wristLeft;
  const pinkyRight = landmarks[18] || wristRight;
  const handRadius = Math.max(14, metrics.headWidth * 0.34);

  const leftHandCx = (wristLeft.x + indexLeft.x + pinkyLeft.x) / 3;
  const leftHandCy = (wristLeft.y + indexLeft.y + pinkyLeft.y) / 3;
  const rightHandCx = (wristRight.x + indexRight.x + pinkyRight.x) / 3;
  const rightHandCy = (wristRight.y + indexRight.y + pinkyRight.y) / 3;

  const occlusion: OcclusionRegions = {
    headOval: {
      cx: metrics.headCenter.x,
      cy: metrics.headCenter.y - metrics.headHeight * 0.04,
      rx: metrics.headWidth * 0.44,
      ry: metrics.headHeight * 0.48,
      angle: metrics.headAngle
    },
    leftHand: {
      cx: leftHandCx,
      cy: leftHandCy,
      r: handRadius,
      isForeground:
        wristLeft.visibility > 0.4 &&
        (wristLeft.y < hipCenter.y - torsoHeight * 0.14 ||
          wristLeft.z < shoulderLeft.z - 0.06)
    },
    rightHand: {
      cx: rightHandCx,
      cy: rightHandCy,
      r: handRadius,
      isForeground:
        wristRight.visibility > 0.4 &&
        (wristRight.y < hipCenter.y - torsoHeight * 0.14 ||
          wristRight.z < shoulderRight.z - 0.06)
    }
  };

  return {
    width: w,
    height: h,
    landmarks,
    worldLandmarks,
    metrics,
    coverage: hasLowerBody ? 'full' : 'upper',
    personMaskCanvas,
    ambientLight: ambient,
    skinRgb,
    faceCropCanvas: faceCrop,
    occlusion
  };
}

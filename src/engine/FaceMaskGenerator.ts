import type { BlushStyle, EyeshadowStyle, Point2D } from './CosmeticRegistry';
import type { FaceAnalysisResult } from './FaceAnalyzer';
import { catmullRomClosedSpline } from './LipMaskGenerator';

function drawPolygon(ctx: CanvasRenderingContext2D, pts: Point2D[]) {
  if (pts.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.closePath();
}

function polygonCenter(pts: Point2D[]): Point2D {
  let sx = 0;
  let sy = 0;
  for (const p of pts) {
    sx += p.x;
    sy += p.y;
  }
  const n = Math.max(1, pts.length);
  return { x: sx / n, y: sy / n };
}

/**
 * Generates a full-resolution 4-channel RGBA facial cosmetic geometry mask:
 * - R: foundationAlpha (faceOval minus eyes, brows, lips; softly feathered skin edge)
 * - G: blushAlpha (dual elliptical Gaussian cheek blush adapting to apple / draped / sunkissed)
 * - B: eyeshadowAlpha (upper eyelid crescent gradient strictly excluding eyeballs)
 * - A: browAlpha (brow polygon weighted by native brow-hair darkness for hair-stroke realism)
 */
export function generateFaceCosmeticMaskCanvas(params: {
  sourceCanvas: HTMLCanvasElement;
  analysis: FaceAnalysisResult;
  blushStyle: BlushStyle;
  eyeshadowStyle: EyeshadowStyle;
}): HTMLCanvasElement {
  const { sourceCanvas, analysis, blushStyle, eyeshadowStyle } = params;
  const { width, height, regions, landmarks, perioralSkinRgb } = analysis;

  const faceW = Math.max(
    40,
    Math.hypot(landmarks[454].x - landmarks[234].x, landmarks[454].y - landmarks[234].y)
  );
  const eyeW = Math.max(
    12,
    Math.hypot(landmarks[133].x - landmarks[33].x, landmarks[133].y - landmarks[33].y)
  );

  // 1. Foundation mask (R) — ultra-soft feathered oval + soft brow/eye/lip cutouts
  const foundCanvas = document.createElement('canvas');
  foundCanvas.width = width;
  foundCanvas.height = height;
  const fCtx = foundCanvas.getContext('2d', { willReadFrequently: true })!;
  fCtx.fillStyle = '#000000';
  fCtx.fillRect(0, 0, width, height);

  fCtx.save();
  fCtx.filter = `blur(${Math.max(12, Math.round(faceW * 0.085))}px)`;
  fCtx.fillStyle = '#FFFFFF';
  drawPolygon(fCtx, regions.faceOval);
  fCtx.fill();
  fCtx.restore();

  // Subtract eyes, brows, and lips with soft wide feathering so no halo ring forms around brows
  fCtx.save();
  fCtx.globalCompositeOperation = 'destination-out';
  fCtx.filter = `blur(${Math.max(4, Math.round(eyeW * 0.24))}px)`;
  fCtx.fillStyle = '#000000';
  for (const poly of [
    regions.leftEye,
    regions.rightEye,
    regions.leftBrow,
    regions.rightBrow,
    regions.outerLip
  ]) {
    drawPolygon(fCtx, poly);
    fCtx.fill();
  }
  fCtx.restore();

  // 2. Blush mask (G)
  const blushCanvas = document.createElement('canvas');
  blushCanvas.width = width;
  blushCanvas.height = height;
  const bCtx = blushCanvas.getContext('2d', { willReadFrequently: true })!;
  bCtx.fillStyle = '#000000';
  bCtx.fillRect(0, 0, width, height);

  const drawCheekBlush = (cheekPts: Point2D[], isLeft: boolean) => {
    const c = polygonCenter(cheekPts);
    let cx = c.x;
    let cy = c.y;
    let rx = faceW * 0.175;
    let ry = faceW * 0.125;
    let rot = isLeft ? -0.35 : 0.35;

    if (blushStyle === 'draped') {
      cx += (isLeft ? -1 : 1) * faceW * 0.045;
      cy -= faceW * 0.035;
      rx = faceW * 0.21;
      ry = faceW * 0.095;
      rot = isLeft ? 0.48 : -0.48;
    } else if (blushStyle === 'sunkissed') {
      cy -= faceW * 0.04;
      rx = faceW * 0.19;
      ry = faceW * 0.11;
      rot = 0;
    }

    bCtx.save();
    bCtx.translate(cx, cy);
    bCtx.rotate(rot);
    bCtx.scale(1, ry / rx);
    const grad = bCtx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
    grad.addColorStop(0, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.52, 'rgba(255,255,255,0.45)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    bCtx.fillStyle = grad;
    bCtx.beginPath();
    bCtx.arc(0, 0, rx, 0, Math.PI * 2);
    bCtx.fill();
    bCtx.restore();
  };

  drawCheekBlush(regions.leftCheek, true);
  drawCheekBlush(regions.rightCheek, false);

  if (blushStyle === 'sunkissed') {
    const nosePt = landmarks[6];
    const nr = faceW * 0.11;
    const grad = bCtx.createRadialGradient(nosePt.x, nosePt.y + faceW * 0.05, 2, nosePt.x, nosePt.y + faceW * 0.05, nr);
    grad.addColorStop(0, 'rgba(255,255,255,0.45)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    bCtx.fillStyle = grad;
    bCtx.beginPath();
    bCtx.arc(nosePt.x, nosePt.y + faceW * 0.05, nr, 0, Math.PI * 2);
    bCtx.fill();
  }

  // 3. Eyeshadow mask (B)
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = width;
  shadowCanvas.height = height;
  const sCtx = shadowCanvas.getContext('2d', { willReadFrequently: true })!;
  sCtx.fillStyle = '#000000';
  sCtx.fillRect(0, 0, width, height);

  const drawEyeShadow = (upperLid: Point2D[], eyePoly: Point2D[], outerCorner: Point2D, isLeft: boolean) => {
    const blurAmt =
      eyeshadowStyle === 'smoky'
        ? Math.max(4, Math.round(eyeW * 0.18))
        : Math.max(3, Math.round(eyeW * 0.13));

    sCtx.save();
    sCtx.filter = `blur(${blurAmt}px)`;
    sCtx.fillStyle = eyeshadowStyle === 'smoky' ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.86)';
    drawPolygon(sCtx, upperLid);
    sCtx.fill();

    // Subtle outer corner wing for smoky / cat style
    if (eyeshadowStyle === 'cat' || eyeshadowStyle === 'smoky') {
      const dir = isLeft ? -1 : 1;
      const wx = outerCorner.x + dir * eyeW * (eyeshadowStyle === 'cat' ? 0.28 : 0.18);
      const wy = outerCorner.y - eyeW * (eyeshadowStyle === 'cat' ? 0.14 : 0.06);
      sCtx.beginPath();
      sCtx.moveTo(outerCorner.x, outerCorner.y + eyeW * 0.04);
      sCtx.lineTo(wx, wy);
      sCtx.lineTo(outerCorner.x - dir * eyeW * 0.18, outerCorner.y - eyeW * 0.22);
      sCtx.closePath();
      sCtx.fill();
    }
    sCtx.restore();

    // Strictly subtract eyeball opening so sclera/iris never gets tinted
    sCtx.save();
    sCtx.globalCompositeOperation = 'destination-out';
    sCtx.filter = `blur(${Math.max(1.2, Math.round(eyeW * 0.05))}px)`;
    sCtx.fillStyle = '#000000';
    drawPolygon(sCtx, eyePoly);
    sCtx.fill();
    sCtx.restore();
  };

  drawEyeShadow(regions.leftUpperLid, regions.leftEye, landmarks[33], true);
  drawEyeShadow(regions.rightUpperLid, regions.rightEye, landmarks[263], false);

  // 4. Brow mask (A) — smooth curved brow spline + per-brow local skin contrast + head-to-tail ombré
  const browCanvas = document.createElement('canvas');
  browCanvas.width = width;
  browCanvas.height = height;
  const brCtx = browCanvas.getContext('2d', { willReadFrequently: true })!;
  brCtx.fillStyle = '#000000';
  brCtx.fillRect(0, 0, width, height);

  const smoothLeftBrow = catmullRomClosedSpline(regions.leftBrow, 6);
  const smoothRightBrow = catmullRomClosedSpline(regions.rightBrow, 6);

  brCtx.save();
  brCtx.filter = `blur(${Math.max(1.8, Math.round(eyeW * 0.075))}px)`;
  brCtx.fillStyle = '#FFFFFF';
  drawPolygon(brCtx, smoothLeftBrow);
  brCtx.fill();
  drawPolygon(brCtx, smoothRightBrow);
  brCtx.fill();
  brCtx.restore();

  // Pack all 4 masks via raw ImageData (NO alpha premultiplication!)
  const fData = fCtx.getImageData(0, 0, width, height).data;
  const bData = bCtx.getImageData(0, 0, width, height).data;
  const sData = sCtx.getImageData(0, 0, width, height).data;
  const brData = brCtx.getImageData(0, 0, width, height).data;
  const srcData = sourceCanvas.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, width, height).data;

  const skinY = (0.299 * perioralSkinRgb.r + 0.587 * perioralSkinRgb.g + 0.114 * perioralSkinRgb.b) / 255;

  const computeLocalPeribrowSkinY = (pts: Point2D[]): number => {
    let minX = width;
    let maxX = 0;
    let minY = height;
    let maxY = 0;
    for (const pt of pts) {
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxY) maxY = pt.y;
    }
    const padX = Math.max(4, Math.round(eyeW * 0.12));
    const bandY = Math.max(5, Math.round(eyeW * 0.22));
    const samples: number[] = [];
    const x0 = Math.max(0, Math.floor(minX - padX));
    const x1 = Math.min(width - 1, Math.ceil(maxX + padX));
    const topY0 = Math.max(0, Math.floor(minY - bandY));
    const topY1 = Math.max(0, Math.floor(minY - 2));
    const botY0 = Math.min(height - 1, Math.ceil(maxY + 2));
    const botY1 = Math.min(height - 1, Math.ceil(maxY + bandY));

    for (let y = topY0; y <= topY1; y += 2) {
      for (let x = x0; x <= x1; x += 2) {
        const idx = (y * width + x) * 4;
        samples.push((0.299 * srcData[idx] + 0.587 * srcData[idx + 1] + 0.114 * srcData[idx + 2]) / 255);
      }
    }
    for (let y = botY0; y <= botY1; y += 2) {
      for (let x = x0; x <= x1; x += 2) {
        const idx = (y * width + x) * 4;
        samples.push((0.299 * srcData[idx] + 0.587 * srcData[idx + 1] + 0.114 * srcData[idx + 2]) / 255);
      }
    }
    if (samples.length < 8) return skinY;
    samples.sort((a, b) => a - b);
    // Use 72nd percentile to capture true surrounding brow-bone/forehead skin without stray bangs
    return samples[Math.min(samples.length - 1, Math.floor(samples.length * 0.72))];
  };

  const buildBrowAxis = (headPts: Point2D[], tailPts: Point2D[]) => {
    const head = polygonCenter(headPts);
    const tail = polygonCenter(tailPts);
    const vx = tail.x - head.x;
    const vy = tail.y - head.y;
    const len2 = Math.max(1e-4, vx * vx + vy * vy);
    return { head, vx, vy, len2 };
  };

  const leftSkinY = computeLocalPeribrowSkinY(regions.leftBrow);
  const rightSkinY = computeLocalPeribrowSkinY(regions.rightBrow);
  const leftAxis = buildBrowAxis([landmarks[107], landmarks[55]], [landmarks[70], landmarks[46]]);
  const rightAxis = buildBrowAxis([landmarks[336], landmarks[285]], [landmarks[300], landmarks[276]]);
  const bridgeX = landmarks[168].x;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = width;
  outCanvas.height = height;
  const outCtx = outCanvas.getContext('2d')!;
  const outImg = outCtx.createImageData(width, height);
  const out = outImg.data;

  const totalPx = width * height;
  for (let i = 0; i < totalPx; i++) {
    const p = i * 4;
    // Foundation R: smooth ramp down on dark hair strands & deep shadow edges
    const pxY = (0.299 * srcData[p] + 0.587 * srcData[p + 1] + 0.114 * srcData[p + 2]) / 255;
    let foundAlpha = fData[p];
    if (foundAlpha > 0) {
      const lowY = skinY * 0.22;
      const highY = skinY * 0.62;
      const t = Math.max(0, Math.min(1, (pxY - lowY) / Math.max(0.05, highY - lowY)));
      const smoothHairGuard = t * t * (3 - 2 * t);
      foundAlpha = Math.round(foundAlpha * (0.12 + 0.88 * smoothHairGuard));
    }

    // Brow A: head-to-tail ombré + real hair-strand modulation vs surrounding peribrow skin
    let browAlpha = brData[p];
    if (browAlpha > 0) {
      const px = i % width;
      const py = (i - px) / width;
      const isLeftSide = px < bridgeX;
      const refSkinY = isLeftSide ? leftSkinY : rightSkinY;
      const axis = isLeftSide ? leftAxis : rightAxis;
      const u = Math.max(
        0,
        Math.min(1, ((px - axis.head.x) * axis.vx + (py - axis.head.y) * axis.vy) / axis.len2)
      );

      // Soft feathered brow head (0 -> 0.28), rich arch body (0.28 -> 0.78), tapered clean tail (0.78 -> 1)
      let ombreFactor = 1.0;
      if (u < 0.28) {
        const t = u / 0.28;
        ombreFactor = 0.24 + 0.68 * (t * t * (3 - 2 * t));
      } else if (u > 0.78) {
        const t = (u - 0.78) / 0.22;
        ombreFactor = 1.0 - 0.58 * (t * t);
      }

      const darkness = Math.max(0, Math.min(1, (refSkinY - pxY) / Math.max(0.09, refSkinY * 0.44)));
      const hairContrast = darkness * darkness * (3 - 2 * darkness);
      const coreFill = browAlpha > 180 ? 0.16 : 0.04;
      const hairWeight = coreFill + (0.98 - coreFill) * hairContrast;
      browAlpha = Math.round(browAlpha * ombreFactor * hairWeight);
    }

    out[p] = foundAlpha;
    out[p + 1] = bData[p];
    out[p + 2] = sData[p];
    out[p + 3] = browAlpha;
  }

  outCtx.putImageData(outImg, 0, 0);
  return outCanvas;
}

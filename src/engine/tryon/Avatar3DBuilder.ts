import * as THREE from 'three';
import type { GarmentSlot, OutfitState } from './GarmentRegistry';
import type { PoseAnalysisResult } from './PoseAnalyzer';

export type FaceRenderMode = 'photo' | 'sculpt';

export interface LoftRingSpec {
  y: number;
  rx: number;
  rz: number;
  cx?: number;
  cz?: number;
  chestContour?: number;
  hipSculpt?: number;
  pleatAmp?: number;
  pleatFreq?: number;
}

export type FabricTextureKind = 'twill' | 'knit' | 'denim' | 'leather' | 'skin';

/**
 * Generates procedural grayscale bump & roughness CanvasTextures for authentic PBR surface detail.
 */
export function createFabricTextures(kind: FabricTextureKind): {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 128;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = kind === 'leather' ? '#686868' : kind === 'skin' ? '#929292' : '#D0D0D0';
  rCtx.fillRect(0, 0, size, size);

  if (kind === 'twill' || kind === 'denim') {
    const step = kind === 'denim' ? 4 : 3;
    bCtx.strokeStyle = 'rgba(220,220,220,0.35)';
    bCtx.lineWidth = 1;
    for (let i = -size; i < size * 2; i += step) {
      bCtx.beginPath();
      bCtx.moveTo(i, 0);
      bCtx.lineTo(i + size, size);
      bCtx.stroke();
    }
    bCtx.strokeStyle = 'rgba(30,30,30,0.28)';
    for (let y = 0; y < size; y += step * 2) {
      bCtx.fillRect(0, y, size, 1);
    }
  } else if (kind === 'knit') {
    bCtx.strokeStyle = 'rgba(235,235,235,0.45)';
    bCtx.lineWidth = 2;
    for (let x = 0; x < size; x += 6) {
      bCtx.beginPath();
      bCtx.moveTo(x, 0);
      bCtx.lineTo(x, size);
      bCtx.stroke();
    }
  } else if (kind === 'leather') {
    for (let i = 0; i < 650; i++) {
      const gx = (i * 53) % size;
      const gy = (i * 97) % size;
      bCtx.fillStyle = i % 2 === 0 ? 'rgba(215,215,215,0.2)' : 'rgba(40,40,40,0.22)';
      bCtx.fillRect(gx, gy, 2, 2);
    }
  }

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(4, 4);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(4, 4);

  return { bumpMap, roughnessMap };
}

/**
 * Builds a watertight, smoothly shaded anatomical BufferGeometry loft across ordered cross-section rings
 * (ordered bottom-to-top). UV u=0.5 faces +Z (front camera); seam lies cleanly at -Z (u=0 / u=1).
 */
export function buildAnatomicalLoft(
  rings: LoftRingSpec[],
  radialSegments = 40,
  closeCaps = true
): THREE.BufferGeometry {
  const rowCount = rings.length;
  const cols = radialSegments + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const yMin = rings[0].y;
  const ySpan = Math.max(1e-4, rings[rowCount - 1].y - yMin);

  for (let r = 0; r < rowCount; r++) {
    const ring = rings[r];
    const v = 1 - (ring.y - yMin) / ySpan; // top=0..bottom=1 for image CanvasTexture orientation
    const cx = ring.cx ?? 0;
    const cz = ring.cz ?? 0;

    for (let c = 0; c < cols; c++) {
      const u = c / radialSegments;
      // theta = PI at u=0 (-Z back), 2*PI at u=0.5 (+Z front), 3*PI at u=1 (-Z back)
      const theta = Math.PI + u * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      let rx = Math.max(0.001, ring.rx);
      let rz = Math.max(0.001, ring.rz);

      // Subtle anatomical chest & sternum sculpting on front
      if (ring.chestContour && cosT > 0) {
        const frontPow = Math.pow(cosT, 1.8);
        const sidePeaks = 0.55 + 0.45 * (1 - Math.exp(-Math.pow(sinT * 2.4, 2)));
        rz += ring.chestContour * frontPow * sidePeaks;
      }

      // Subtle posterior glute / lower-back contour on rear
      if (ring.hipSculpt && cosT < 0) {
        const backPow = Math.pow(-cosT, 1.5);
        rz += ring.hipSculpt * backPow * (0.75 + 0.25 * (1 - Math.abs(sinT)));
      }

      // Vertical fabric drape folds
      if (ring.pleatAmp && ring.pleatFreq) {
        const wave = Math.cos(theta * ring.pleatFreq) * ring.pleatAmp;
        rx += wave;
        rz += wave;
      }

      const x = cx + rx * sinT;
      const z = cz + rz * cosT;
      positions.push(x, ring.y, z);
      uvs.push(u, 1 - v);
    }
  }

  for (let r = 0; r < rowCount - 1; r++) {
    for (let c = 0; c < radialSegments; c++) {
      const i00 = r * cols + c;
      const i01 = r * cols + (c + 1);
      const i10 = (r + 1) * cols + c;
      const i11 = (r + 1) * cols + (c + 1);
      indices.push(i00, i01, i11);
      indices.push(i00, i11, i10);
    }
  }

  if (closeCaps) {
    // Bottom cap
    const botRing = rings[0];
    const botCenterIdx = positions.length / 3;
    positions.push(botRing.cx ?? 0, botRing.y, botRing.cz ?? 0);
    uvs.push(0.5, 0);
    for (let c = 0; c < radialSegments; c++) {
      indices.push(botCenterIdx, c + 1, c);
    }

    // Top cap
    const topRing = rings[rowCount - 1];
    const topCenterIdx = positions.length / 3;
    const topStart = (rowCount - 1) * cols;
    positions.push(topRing.cx ?? 0, topRing.y, topRing.cz ?? 0);
    uvs.push(0.5, 1);
    for (let c = 0; c < radialSegments; c++) {
      indices.push(topCenterIdx, topStart + c, topStart + c + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a horizontal curved limb or foot loft along Z-axis (back heel -> arch -> forefoot -> toe).
 */
function buildFootLastGeometry(scaleW = 1.0, scaleL = 1.0, scaleH = 1.0, offsetY = 0): THREE.BufferGeometry {
  // Cross sections along Z from -0.045 (heel) to +0.165 (toe tip)
  const slices = [
    { z: -0.048, cy: 0.036, rx: 0.024, ry: 0.026 },
    { z: -0.02, cy: 0.042, rx: 0.034, ry: 0.038 },
    { z: 0.025, cy: 0.041, rx: 0.033, ry: 0.037 },
    { z: 0.075, cy: 0.033, rx: 0.041, ry: 0.03 },
    { z: 0.125, cy: 0.024, rx: 0.044, ry: 0.021 },
    { z: 0.158, cy: 0.019, rx: 0.033, ry: 0.015 },
    { z: 0.172, cy: 0.016, rx: 0.012, ry: 0.008 }
  ];
  const radialSegs = 24;
  const cols = radialSegs + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let s = 0; s < slices.length; s++) {
    const sl = slices[s];
    const v = s / (slices.length - 1);
    for (let c = 0; c < cols; c++) {
      const u = c / radialSegs;
      const a = u * Math.PI * 2;
      const x = Math.cos(a) * sl.rx * scaleW;
      // Flatten underside cleanly onto sole plane while arching upper instep
      const rawSin = Math.sin(a);
      const yBase = rawSin < 0 ? sl.cy + rawSin * sl.ry * 0.48 : sl.cy + rawSin * sl.ry;
      const y = Math.max(0.002, yBase * scaleH) + offsetY;
      positions.push(x, y, sl.z * scaleL);
      uvs.push(u, v);
    }
  }

  for (let s = 0; s < slices.length - 1; s++) {
    for (let c = 0; c < radialSegs; c++) {
      const i00 = s * cols + c;
      const i01 = s * cols + (c + 1);
      const i10 = (s + 1) * cols + c;
      const i11 = (s + 1) * cols + (c + 1);
      indices.push(i00, i01, i11);
      indices.push(i00, i11, i10);
    }
  }

  const heelCenter = positions.length / 3;
  positions.push(0, slices[0].cy * scaleH + offsetY, slices[0].z * scaleL - 0.004);
  uvs.push(0.5, 0);
  for (let c = 0; c < radialSegs; c++) indices.push(heelCenter, c + 1, c);

  const toeCenter = positions.length / 3;
  const lastStart = (slices.length - 1) * cols;
  const lastSl = slices[slices.length - 1];
  positions.push(0, lastSl.cy * scaleH + offsetY, lastSl.z * scaleL + 0.005);
  uvs.push(0.5, 1);
  for (let c = 0; c < radialSegs; c++) indices.push(toeCenter, lastStart + c, lastStart + c + 1);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a sculpted spline-swept tubular mesh (arms, legs, pants, sleeves) with smooth radius profile.
 */
function buildSweptLimbLoft(
  points: THREE.Vector3[],
  radii: Array<[number, number]>,
  radialSegs = 24,
  closeEnds = true
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const steps = Math.max(12, points.length * 4);
  const frames = curve.computeFrenetFrames(steps, false);

  const cols = radialSegs + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const center = curve.getPointAt(t);
    const tangent = frames.tangents[i];

    // Stabilized world-Z facing normal basis so cylindrical UVs remain twist-free
    const frontRef = new THREE.Vector3(0, 0, 1);
    let sideAxis = new THREE.Vector3().crossVectors(frontRef, tangent);
    if (sideAxis.lengthSq() < 1e-4) sideAxis = new THREE.Vector3(1, 0, 0);
    sideAxis.normalize();
    const depthAxis = new THREE.Vector3().crossVectors(tangent, sideAxis).normalize();

    const rIdx = t * (radii.length - 1);
    const r0 = Math.floor(rIdx);
    const r1 = Math.min(radii.length - 1, r0 + 1);
    const rf = rIdx - r0;
    const rx = radii[r0][0] * (1 - rf) + radii[r1][0] * rf;
    const rz = radii[r0][1] * (1 - rf) + radii[r1][1] * rf;

    for (let c = 0; c < cols; c++) {
      const u = c / radialSegs;
      const theta = Math.PI + u * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const pt = center
        .clone()
        .addScaledVector(sideAxis, rx * sinT)
        .addScaledVector(depthAxis, rz * cosT);
      positions.push(pt.x, pt.y, pt.z);
      uvs.push(u, 1 - t);
    }
  }

  for (let i = 0; i < steps; i++) {
    for (let c = 0; c < radialSegs; c++) {
      const i00 = i * cols + c;
      const i01 = i * cols + (c + 1);
      const i10 = (i + 1) * cols + c;
      const i11 = (i + 1) * cols + (c + 1);
      indices.push(i00, i11, i01);
      indices.push(i00, i10, i11);
    }
  }

  if (closeEnds) {
    const startPt = curve.getPointAt(0);
    const startIdx = positions.length / 3;
    positions.push(startPt.x, startPt.y, startPt.z);
    uvs.push(0.5, 1);
    for (let c = 0; c < radialSegs; c++) indices.push(startIdx, c, c + 1);

    const endPt = curve.getPointAt(1);
    const endIdx = positions.length / 3;
    const endStart = steps * cols;
    positions.push(endPt.x, endPt.y, endPt.z);
    uvs.push(0.5, 0);
    for (let c = 0; c < radialSegs; c++) indices.push(endIdx, endStart + c + 1, endStart + c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image load failed'));
    img.src = src;
  });
}

function shadeHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  const r = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(0, 2) || '60', 16) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(2, 4) || '60', 16) * factor)));
  const b = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(4, 6) || '60', 16) * factor)));
  return `rgb(${r}, ${g}, ${b})`;
}

function buildWrapTexture(
  img: HTMLImageElement,
  dominantHex: string,
  opts: { isOuterwear?: boolean; isPants?: boolean } = {}
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const backBase = shadeHex(dominantHex || '#4A4645', 0.9);
  ctx.fillStyle = backBase;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle rear tailoring panel & stitched back seam at u=0 / u=1
  ctx.save();
  ctx.globalAlpha = opts.isOuterwear ? 0.45 : 0.62;
  ctx.filter = 'brightness(0.86) contrast(0.95)';
  ctx.drawImage(img, -128, 12, 256, 488);
  ctx.drawImage(img, 384, 12, 256, 488);
  ctx.filter = 'none';
  ctx.restore();

  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 5]);
  ctx.beginPath();
  ctx.moveTo(2, 24);
  ctx.lineTo(2, 492);
  ctx.moveTo(510, 24);
  ctx.lineTo(510, 492);
  ctx.stroke();
  ctx.setLineDash([]);

  // Center crisp garment front across u=0.5 (+Z camera)
  const frontW = opts.isPants ? 276 : 272;
  const frontX = (512 - frontW) * 0.5;
  ctx.drawImage(img, frontX, 10, frontW, 492);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function buildPlainCutoutTexture(img: HTMLImageElement): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds clean background-free 3D head UV texture (`u=0.5` faces +Z).
 */
function buildSculptedHeadTexture(
  pose: PoseAnalysisResult | null,
  skinRgb: [number, number, number]
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = `rgb(${skinRgb[0]}, ${skinRgb[1]}, ${skinRgb[2]})`;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle side/ear hair fade so transition into 3D hair cap looks natural
  const hairBack = ctx.createLinearGradient(0, 0, 0, 420);
  hairBack.addColorStop(0, '#231D1A');
  hairBack.addColorStop(0.55, '#2E2622');
  hairBack.addColorStop(1, `rgba(${skinRgb[0]},${skinRgb[1]},${skinRgb[2]},0)`);
  ctx.fillStyle = hairBack;
  ctx.fillRect(0, 0, 168, 430);
  ctx.fillRect(344, 0, 168, 430);

  // Forehead hairline band
  ctx.fillStyle = '#231D1A';
  ctx.fillRect(0, 0, 512, 118);

  if (pose?.faceCropCanvas) {
    // Paint already-feathered, background-free face crop onto front center
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(256, 266, 86, 118, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(pose.faceCropCanvas, 152, 134, 208, 256);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export async function buildSculptedAvatarAndOutfit(
  group: THREE.Group,
  pose: PoseAnalysisResult | null,
  outfit: OutfitState,
  faceMode: FaceRenderMode
): Promise<void> {
  const equippedSlots: GarmentSlot[] = [
    'socks',
    'pants',
    'shoes',
    'top',
    'belt',
    'outerwear',
    'scarf',
    'glasses',
    'hat'
  ];
  const imageBySlot = new Map<GarmentSlot, HTMLImageElement>();
  await Promise.all(
    equippedSlots.map(async (slot) => {
      const eq = outfit[slot];
      if (!eq || !eq.visible) return;
      try {
        const img = await loadHtmlImage(eq.item.cutoutDataUrl);
        imageBySlot.set(slot, img);
      } catch {
        // ignore image error
      }
    })
  );

  // Anatomical fashion proportions calibrated from user's pose landmarks
  const shRatio = pose
    ? Math.max(0.86, Math.min(1.16, pose.metrics.shoulderWidth / Math.max(1, pose.metrics.torsoHeight * 0.78)))
    : 1.0;
  const hipRatio = pose
    ? Math.max(0.88, Math.min(1.18, pose.metrics.hipWidth / Math.max(1, pose.metrics.shoulderWidth * 0.76)))
    : 1.0;

  const shHalf = 0.19 * shRatio;
  const hipHalf = 0.148 * hipRatio;
  const footY = 0.03;

  const [sr, sg, sb] = pose?.skinRgb || [226, 192, 168];
  const skinHex =
    faceMode === 'sculpt'
      ? new THREE.Color('#E8DDD6')
      : new THREE.Color(`rgb(${sr},${sg},${sb})`);

  const skinTex = createFabricTextures('skin');
  const twillTex = createFabricTextures('twill');
  const knitTex = createFabricTextures('knit');
  const denimTex = createFabricTextures('denim');
  const leatherTex = createFabricTextures('leather');

  const skinMat = new THREE.MeshPhysicalMaterial({
    color: skinHex,
    roughness: faceMode === 'sculpt' ? 0.42 : 0.56,
    metalness: 0.02,
    sheen: 0.25,
    sheenRoughness: 0.75,
    bumpMap: skinTex.bumpMap,
    bumpScale: 0.0005
  });

  const addMesh = (obj: THREE.Object3D) => {
    obj.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
      }
    });
    group.add(obj);
  };

  // ==================== 1. SCULPTED ANATOMICAL HUMAN BODY ====================
  // Continuous lofted Pelvis -> Waist -> Chest -> Trapezius -> Neck
  const torsoRings: LoftRingSpec[] = [
    { y: footY + 0.78, rx: hipHalf * 0.88, rz: 0.095, hipSculpt: 0.015 },
    { y: footY + 0.85, rx: hipHalf * 0.99, rz: 0.106, hipSculpt: 0.024 },
    { y: footY + 0.94, rx: hipHalf * 0.88, rz: 0.096, hipSculpt: 0.01 },
    { y: footY + 1.04, rx: shHalf * 0.62, rz: 0.084 }, // sculpted waist
    { y: footY + 1.15, rx: shHalf * 0.74, rz: 0.096 },
    { y: footY + 1.26, rx: shHalf * 0.86, rz: 0.104, chestContour: 0.026 }, // chest
    { y: footY + 1.35, rx: shHalf * 0.91, rz: 0.095, chestContour: 0.012 },
    { y: footY + 1.4, rx: shHalf * 0.62, rz: 0.072 }, // collarbone/traps slope
    { y: footY + 1.44, rx: 0.056, rz: 0.054 },
    { y: footY + 1.51, rx: 0.046, rz: 0.048 } // upper neck
  ];
  const bodyUnderwearMat = new THREE.MeshPhysicalMaterial({
    color: faceMode === 'sculpt' ? '#DFD4CD' : '#CFC7C2',
    roughness: 0.65,
    sheen: 0.35
  });
  addMesh(
    new THREE.Mesh(
      buildAnatomicalLoft(torsoRings, 44, true),
      outfit.top?.visible ? bodyUnderwearMat : skinMat
    )
  );

  // Sculpted Anatomical Head (cranio-facial jawline contour)
  const headRings: LoftRingSpec[] = [
    { y: footY + 1.495, rx: 0.036, rz: 0.042, cz: 0.012 }, // chin base
    { y: footY + 1.525, rx: 0.064, rz: 0.078, cz: 0.008 }, // jaw
    { y: footY + 1.565, rx: 0.084, rz: 0.098, cz: 0.006 }, // cheekbones
    { y: footY + 1.615, rx: 0.088, rz: 0.102, cz: 0.002 }, // eyes/brow
    { y: footY + 1.665, rx: 0.082, rz: 0.096, cz: -0.004 }, // forehead
    { y: footY + 1.71, rx: 0.056, rz: 0.066, cz: -0.008 },
    { y: footY + 1.732, rx: 0.012, rz: 0.014, cz: -0.008 }
  ];

  const headMat =
    faceMode === 'photo'
      ? new THREE.MeshPhysicalMaterial({
          map: buildSculptedHeadTexture(pose, [sr, sg, sb]),
          roughness: 0.52,
          metalness: 0.02,
          sheen: 0.25
        })
      : skinMat;
  addMesh(new THREE.Mesh(buildAnatomicalLoft(headRings, 44, true), headMat));

  // Subtle sculpted nose bridge + ears + sleek 3D hair bun
  if (faceMode === 'sculpt') {
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.036, 12), skinMat);
    nose.rotation.x = 0.38;
    nose.position.set(0, footY + 1.585, 0.103);
    addMesh(nose);
  }

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.017, 14, 14), skinMat);
    ear.scale.set(0.42, 1.15, 0.72);
    ear.position.set(side * 0.086, footY + 1.588, -0.002);
    addMesh(ear);
  }

  // Sculpted 3D Hair Cap + Chic Low Bun (unless wearing bucket/baseball cap tightly)
  const hairMat = new THREE.MeshPhysicalMaterial({
    color: faceMode === 'sculpt' ? '#D6CAC2' : '#251E1B',
    roughness: 0.45,
    metalness: 0.04,
    sheen: 0.4,
    sheenColor: new THREE.Color('#5A4A42')
  });
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.096, 32, 24, -Math.PI / 2, Math.PI * 2, 0, Math.PI * 0.55),
    hairMat
  );
  hairCap.scale.set(0.95, 1.06, 1.08);
  hairCap.position.set(0, footY + 1.622, -0.006);
  addMesh(hairCap);

  if (!outfit.hat?.visible) {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.04, 20, 18), hairMat);
    bun.scale.set(0.95, 0.88, 1.0);
    bun.position.set(0, footY + 1.59, -0.106);
    addMesh(bun);
  }

  // Sculpted Arms (deltoid shoulder cap -> bicep -> relaxed elbow -> forearm -> sculpted palm/fingers)
  const armCurveForSide = (side: -1 | 1) => [
    new THREE.Vector3(side * (shHalf * 0.78), footY + 1.355, 0),
    new THREE.Vector3(side * (shHalf + 0.046), footY + 1.24, -0.006),
    new THREE.Vector3(side * (shHalf + 0.068), footY + 1.06, -0.002),
    new THREE.Vector3(side * (shHalf + 0.072), footY + 0.89, 0.028),
    new THREE.Vector3(side * (shHalf + 0.066), footY + 0.81, 0.042)
  ];

  for (const side of [-1, 1] as const) {
    const armPts = armCurveForSide(side);
    const armRadii: Array<[number, number]> = [
      [0.052, 0.05],
      [0.044, 0.044],
      [0.036, 0.036],
      [0.029, 0.026],
      [0.023, 0.019]
    ];
    addMesh(new THREE.Mesh(buildSweptLimbLoft(armPts, armRadii, 22, true), skinMat));

    // Smooth shoulder cap sphere bridging torso -> arm seamlessly
    const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.05, 18, 18), skinMat);
    deltoid.scale.set(1.02, 1.08, 0.92);
    deltoid.position.set(side * (shHalf * 0.84), footY + 1.352, 0);
    addMesh(deltoid);

    // Sculpted palm + tapered fingers + thumb
    const handRoot = new THREE.Group();
    handRoot.position.set(side * (shHalf + 0.066), footY + 0.805, 0.042);
    handRoot.rotation.set(0.18, 0, side * -0.06);

    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.024, 16, 16), skinMat);
    palm.scale.set(0.62, 1.45, 0.92);
    palm.position.set(0, -0.032, 0);
    handRoot.add(palm);

    const fingers = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.055, 14), skinMat);
    fingers.rotation.x = Math.PI;
    fingers.scale.set(0.65, 1, 1.15);
    fingers.position.set(0, -0.072, 0.002);
    handRoot.add(fingers);

    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.007, 0.024, 6, 10), skinMat);
    thumb.rotation.set(0.4, 0, side * 0.45);
    thumb.position.set(-side * 0.01, -0.03, 0.02);
    handRoot.add(thumb);
    addMesh(handRoot);
  }

  // Sculpted Legs (pelvis socket -> quadricep -> knee -> calf -> slim ankle) + Sculpted Anatomical Foot
  const legCurveForSide = (side: -1 | 1) => [
    new THREE.Vector3(side * (hipHalf * 0.52), footY + 0.81, 0),
    new THREE.Vector3(side * (hipHalf * 0.51), footY + 0.61, 0.012),
    new THREE.Vector3(side * (hipHalf * 0.49), footY + 0.44, 0.004),
    new THREE.Vector3(side * (hipHalf * 0.48), footY + 0.28, -0.008),
    new THREE.Vector3(side * (hipHalf * 0.47), footY + 0.072, -0.006)
  ];

  for (const side of [-1, 1] as const) {
    const legPts = legCurveForSide(side);
    const legRadii: Array<[number, number]> = [
      [0.078, 0.082],
      [0.068, 0.072],
      [0.05, 0.052],
      [0.054, 0.056],
      [0.034, 0.036]
    ];
    addMesh(new THREE.Mesh(buildSweptLimbLoft(legPts, legRadii, 24, true), skinMat));

    if (!outfit.shoes?.visible) {
      const foot = new THREE.Mesh(buildFootLastGeometry(0.88, 0.94, 0.85, footY), skinMat);
      foot.position.set(side * (hipHalf * 0.47), 0, 0);
      addMesh(foot);
    }
  }

  // ==================== 2. SCULPTED 9-SLOT GARMENT STACK ====================
  // TOP (Tailored +6mm lofted shell + closed collar + seamless sleeves)
  const topEq = outfit.top?.visible ? outfit.top : undefined;
  const topImg = topEq ? imageBySlot.get('top') : undefined;
  if (topEq && topImg) {
    const tex = buildWrapTexture(topImg, topEq.item.dominantHex);
    const topMat = new THREE.MeshPhysicalMaterial({
      map: tex,
      roughness: 0.78,
      metalness: 0.02,
      sheen: 0.5,
      sheenRoughness: 0.65,
      bumpMap: knitTex.bumpMap,
      bumpScale: 0.0025
    });
    const topRings: LoftRingSpec[] = torsoRings.slice(1, 9).map((r) => ({
      ...r,
      rx: r.rx + 0.008,
      rz: r.rz + 0.008,
      chestContour: r.chestContour ? r.chestContour + 0.002 : undefined
    }));
    addMesh(new THREE.Mesh(buildAnatomicalLoft(topRings, 44, true), topMat));

    const sleeveMat = new THREE.MeshPhysicalMaterial({
      color: topEq.item.dominantHex || '#EFECE6',
      roughness: 0.8,
      sheen: 0.45,
      bumpMap: knitTex.bumpMap,
      bumpScale: 0.0025
    });
    for (const side of [-1, 1] as const) {
      const sPts = armCurveForSide(side).slice(0, 4);
      const sRad: Array<[number, number]> = [
        [0.058, 0.056],
        [0.05, 0.05],
        [0.043, 0.043],
        [0.036, 0.034]
      ];
      addMesh(new THREE.Mesh(buildSweptLimbLoft(sPts, sRad, 22, true), sleeveMat));

      const topShoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.057, 18, 18), sleeveMat);
      topShoulderCap.scale.set(1.02, 1.05, 0.94);
      topShoulderCap.position.set(side * (shHalf * 0.84), footY + 1.355, 0);
      addMesh(topShoulderCap);
    }
  }

  // OUTERWEAR (Tailored +16mm coat/blazer shell, closed shoulder yoke, 3D lapels & collar!)
  const outerEq = outfit.outerwear?.visible ? outfit.outerwear : undefined;
  const outerImg = outerEq ? imageBySlot.get('outerwear') : undefined;
  if (outerEq && outerImg) {
    const tex = buildWrapTexture(outerImg, outerEq.item.dominantHex, { isOuterwear: true });
    const outerMat = new THREE.MeshPhysicalMaterial({
      map: tex,
      roughness: 0.72,
      metalness: 0.03,
      sheen: 0.45,
      sheenRoughness: 0.55,
      bumpMap: twillTex.bumpMap,
      bumpScale: 0.003
    });

    const isCoat = outerEq.item.name.includes('风衣');
    const hemY = isCoat ? footY + 0.58 : footY + 0.72;
    const outerRings: LoftRingSpec[] = [
      { y: hemY, rx: hipHalf * 1.24, rz: 0.146, pleatAmp: 0.004, pleatFreq: 5 },
      { y: footY + 0.78, rx: hipHalf * 1.2, rz: 0.144, hipSculpt: 0.022, pleatAmp: 0.003, pleatFreq: 5 },
      { y: footY + 0.9, rx: hipHalf * 1.14, rz: 0.136, hipSculpt: 0.018 },
      { y: footY + 1.04, rx: shHalf * 0.78, rz: 0.114 },
      { y: footY + 1.18, rx: shHalf * 0.92, rz: 0.124, chestContour: 0.022 },
      { y: footY + 1.32, rx: shHalf * 1.03, rz: 0.122, chestContour: 0.014 },
      { y: footY + 1.39, rx: shHalf * 0.95, rz: 0.108 },
      { y: footY + 1.428, rx: 0.076, rz: 0.072 }
    ];
    addMesh(new THREE.Mesh(buildAnatomicalLoft(outerRings, 48, true), outerMat));

    // Sculpted 3D standing collar wrap + left/right folded lapels
    const solidCoatMat = new THREE.MeshPhysicalMaterial({
      color: outerEq.item.dominantHex || '#C5A880',
      roughness: 0.74,
      sheen: 0.45,
      bumpMap: twillTex.bumpMap,
      bumpScale: 0.003,
      side: THREE.DoubleSide
    });
    const collarRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.076, 0.045, 28, 1, false, Math.PI * 1.18, Math.PI * 1.64),
      solidCoatMat
    );
    collarRing.position.set(0, footY + 1.428, -0.005);
    addMesh(collarRing);

    const lapelMat = new THREE.MeshPhysicalMaterial({
      color: shadeHex(outerEq.item.dominantHex || '#C5A880', 1.12),
      roughness: 0.68,
      sheen: 0.5,
      side: THREE.DoubleSide
    });
    for (const side of [-1, 1] as const) {
      const lapelShape = new THREE.Shape();
      lapelShape.moveTo(0, 0);
      lapelShape.lineTo(side * 0.068, -0.03);
      lapelShape.lineTo(side * 0.042, -0.17);
      lapelShape.lineTo(0, -0.21);
      lapelShape.closePath();

      const lapel = new THREE.Mesh(
        new THREE.ExtrudeGeometry(lapelShape, { depth: 0.007, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002 }),
        lapelMat
      );
      lapel.position.set(side * 0.018, footY + 1.41, 0.108);
      lapel.rotation.set(0.14, side * -0.18, 0);
      addMesh(lapel);

      // Outer coat sleeve + closed shoulder cap bridging yoke cleanly
      const oPts = armCurveForSide(side).slice(0, 4);
      const oRad: Array<[number, number]> = [
        [0.068, 0.066],
        [0.059, 0.057],
        [0.051, 0.049],
        [0.044, 0.042]
      ];
      addMesh(new THREE.Mesh(buildSweptLimbLoft(oPts, oRad, 24, true), solidCoatMat));

      const coatShoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.068, 20, 20), solidCoatMat);
      coatShoulderCap.scale.set(1.04, 1.06, 0.96);
      coatShoulderCap.position.set(side * (shHalf * 0.84), footY + 1.358, 0);
      addMesh(coatShoulderCap);
    }
  }

  // PANTS (Tailored pelvis + swept trouser legs with vertical crease drape)
  const pantsEq = outfit.pants?.visible ? outfit.pants : undefined;
  const pantsImg = pantsEq ? imageBySlot.get('pants') : undefined;
  if (pantsEq && pantsImg) {
    const tex = buildWrapTexture(pantsImg, pantsEq.item.dominantHex, { isPants: true });
    const pantsMat = new THREE.MeshPhysicalMaterial({
      map: tex,
      roughness: 0.82,
      metalness: 0.02,
      sheen: 0.3,
      bumpMap: denimTex.bumpMap,
      bumpScale: 0.003
    });
    const pelvisRings: LoftRingSpec[] = [
      { y: footY + 0.77, rx: hipHalf * 1.01, rz: 0.106, hipSculpt: 0.015 },
      { y: footY + 0.86, rx: hipHalf * 1.04, rz: 0.11, hipSculpt: 0.016 },
      { y: footY + 0.96, rx: hipHalf * 0.92, rz: 0.1 },
      { y: footY + 1.02, rx: shHalf * 0.67, rz: 0.09 }
    ];
    addMesh(new THREE.Mesh(buildAnatomicalLoft(pelvisRings, 44, true), pantsMat));

    const legMat = new THREE.MeshPhysicalMaterial({
      color: pantsEq.item.dominantHex || '#4E7096',
      roughness: 0.84,
      sheen: 0.28,
      bumpMap: denimTex.bumpMap,
      bumpScale: 0.003
    });
    const isWide = pantsEq.item.name.includes('阔腿');
    for (const side of [-1, 1] as const) {
      const pPts = legCurveForSide(side);
      const pRad: Array<[number, number]> = [
        [0.088, 0.092],
        [0.078, 0.082],
        [isWide ? 0.076 : 0.065, isWide ? 0.078 : 0.066],
        [isWide ? 0.076 : 0.064, isWide ? 0.078 : 0.065],
        [isWide ? 0.078 : 0.056, isWide ? 0.08 : 0.058]
      ];
      addMesh(new THREE.Mesh(buildSweptLimbLoft(pPts, pRad, 26, true), legMat));
    }
  }

  // BELT (Sculpted waist belt + 3D metallic buckle frame)
  const beltEq = outfit.belt?.visible ? outfit.belt : undefined;
  if (beltEq) {
    const beltMat = new THREE.MeshPhysicalMaterial({
      color: beltEq.item.dominantHex || '#8E532E',
      roughness: 0.38,
      metalness: 0.15,
      clearcoat: 0.35,
      bumpMap: leatherTex.bumpMap,
      bumpScale: 0.002
    });
    const beltRings: LoftRingSpec[] = [
      { y: footY + 0.97, rx: shHalf * 0.695, rz: 0.096 },
      { y: footY + 1.01, rx: shHalf * 0.695, rz: 0.096 }
    ];
    addMesh(new THREE.Mesh(buildAnatomicalLoft(beltRings, 40, true), beltMat));

    const buckleMat = new THREE.MeshStandardMaterial({
      color: beltEq.item.name.includes('金') ? '#DFBC6B' : '#CFD4DC',
      metalness: 0.86,
      roughness: 0.22
    });
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.042, 0.014), buckleMat);
    buckle.position.set(0, footY + 0.99, 0.098);
    addMesh(buckle);
  }

  // SCARF (Plush knit wrap + contoured front drape tail)
  const scarfEq = outfit.scarf?.visible ? outfit.scarf : undefined;
  const scarfImg = scarfEq ? imageBySlot.get('scarf') : undefined;
  if (scarfEq && scarfImg) {
    const scarfTex = buildWrapTexture(scarfImg, scarfEq.item.dominantHex);
    const scarfMat = new THREE.MeshPhysicalMaterial({
      map: scarfTex,
      roughness: 0.88,
      sheen: 0.65,
      bumpMap: knitTex.bumpMap,
      bumpScale: 0.004
    });
    const neckWrapRings: LoftRingSpec[] = [
      { y: footY + 1.38, rx: 0.088, rz: 0.088, cz: 0.005, pleatAmp: 0.003, pleatFreq: 8 },
      { y: footY + 1.43, rx: 0.078, rz: 0.08, cz: 0.004, pleatAmp: 0.003, pleatFreq: 8 },
      { y: footY + 1.47, rx: 0.068, rz: 0.07, cz: 0.003 }
    ];
    addMesh(new THREE.Mesh(buildAnatomicalLoft(neckWrapRings, 36, true), scarfMat));

    const tailPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.115, 0.25),
      new THREE.MeshPhysicalMaterial({
        map: buildPlainCutoutTexture(scarfImg),
        transparent: true,
        alphaTest: 0.15,
        side: THREE.DoubleSide,
        roughness: 0.86
      })
    );
    tailPlane.position.set(0.032, footY + 1.27, 0.125);
    tailPlane.rotation.x = -0.14;
    addMesh(tailPlane);
  }

  // SOCKS (Ribbed lower calf knit cuffs)
  const socksEq = outfit.socks?.visible ? outfit.socks : undefined;
  if (socksEq) {
    const sockMat = new THREE.MeshPhysicalMaterial({
      color: socksEq.item.dominantHex || '#EDE8DE',
      roughness: 0.88,
      sheen: 0.45,
      bumpMap: knitTex.bumpMap,
      bumpScale: 0.003
    });
    for (const side of [-1, 1] as const) {
      const sockPts = [
        new THREE.Vector3(side * (hipHalf * 0.48), footY + 0.21, -0.007),
        new THREE.Vector3(side * (hipHalf * 0.475), footY + 0.13, -0.007),
        new THREE.Vector3(side * (hipHalf * 0.47), footY + 0.05, -0.005)
      ];
      addMesh(
        new THREE.Mesh(
          buildSweptLimbLoft(
            sockPts,
            [
              [0.052, 0.054],
              [0.044, 0.046],
              [0.04, 0.042]
            ],
            22,
            true
          ),
          sockMat
        )
      );
    }
  }

  // SHOES (True Sculpted 3D Shoe Last + Outsole + Heel + Ankle Collar)
  const shoesEq = outfit.shoes?.visible ? outfit.shoes : undefined;
  if (shoesEq) {
    const isBoot = shoesEq.item.name.includes('靴');
    const upperMat = new THREE.MeshPhysicalMaterial({
      color: shoesEq.item.dominantHex || '#212124',
      roughness: isBoot ? 0.36 : 0.48,
      metalness: 0.08,
      clearcoat: 0.28,
      bumpMap: leatherTex.bumpMap,
      bumpScale: 0.002
    });
    const soleMat = new THREE.MeshPhysicalMaterial({
      color: isBoot ? '#17171A' : '#B9936C',
      roughness: 0.72
    });

    for (const side of [-1, 1] as const) {
      const fx = side * (hipHalf * 0.47);
      // Outsole last
      const sole = new THREE.Mesh(buildFootLastGeometry(1.06, 1.03, 0.38, footY), soleMat);
      sole.position.set(fx, 0, 0);
      addMesh(sole);

      // Sculpted shoe upper vamp
      const upper = new THREE.Mesh(buildFootLastGeometry(1.0, 1.0, 1.08, footY + 0.012), upperMat);
      upper.position.set(fx, 0, 0);
      addMesh(upper);

      // Padded ankle collar / Chelsea boot shaft
      const cuffH = isBoot ? 0.14 : 0.045;
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.044, 0.046, cuffH, 24),
        upperMat
      );
      shaft.position.set(fx, footY + 0.055 + cuffH * 0.5, -0.005);
      addMesh(shaft);
    }
  }

  // GLASSES (Glossy clearcoat lenses + 3D nose bridge + side temples)
  const glassesEq = outfit.glasses?.visible ? outfit.glasses : undefined;
  const glassesImg = glassesEq ? imageBySlot.get('glasses') : undefined;
  if (glassesEq && glassesImg) {
    const gMat = new THREE.MeshPhysicalMaterial({
      map: buildPlainCutoutTexture(glassesImg),
      transparent: true,
      alphaTest: 0.08,
      side: THREE.DoubleSide,
      roughness: 0.12,
      metalness: 0.25,
      clearcoat: 1.0
    });
    const frontFrame = new THREE.Mesh(new THREE.PlaneGeometry(0.158, 0.062), gMat);
    frontFrame.position.set(0, footY + 1.605, 0.112);
    addMesh(frontFrame);

    const templeMat = new THREE.MeshStandardMaterial({
      color: glassesEq.item.dominantHex || '#3B342E',
      roughness: 0.28,
      metalness: 0.5
    });
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.007, 0.105), templeMat);
      arm.position.set(side * 0.074, footY + 1.608, 0.058);
      addMesh(arm);
    }
  }

  // HAT (Tailored dome + curved visor / beret / bucket brim)
  const hatEq = outfit.hat?.visible ? outfit.hat : undefined;
  const hatImg = hatEq ? imageBySlot.get('hat') : undefined;
  if (hatEq && hatImg) {
    const hatTex = buildWrapTexture(hatImg, hatEq.item.dominantHex);
    const hatMat = new THREE.MeshPhysicalMaterial({
      map: hatTex,
      roughness: 0.72,
      sheen: 0.4,
      bumpMap: twillTex.bumpMap,
      bumpScale: 0.0025
    });
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(0.102, 32, 22, -Math.PI / 2, Math.PI * 2, 0, Math.PI * 0.54),
      hatMat
    );
    crown.scale.set(0.95, 0.98, 1.06);
    crown.position.set(0, footY + 1.648, -0.006);
    addMesh(crown);

    const brimMat = new THREE.MeshPhysicalMaterial({
      color: hatEq.item.dominantHex || '#242529',
      roughness: 0.7,
      side: THREE.DoubleSide
    });
    if (hatEq.item.name.includes('渔夫')) {
      const bucketBrim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.098, 0.148, 0.036, 36, 1, true),
        brimMat
      );
      bucketBrim.position.set(0, footY + 1.644, -0.004);
      addMesh(bucketBrim);
    } else if (hatEq.item.name.includes('棒球')) {
      const visor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.098, 0.105, 0.01, 24, 1, false, -0.78, 1.56),
        brimMat
      );
      visor.rotation.x = 0.15;
      visor.position.set(0, footY + 1.645, 0.075);
      addMesh(visor);
    }
  }
}

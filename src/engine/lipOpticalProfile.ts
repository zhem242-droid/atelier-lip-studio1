import { FINISH_PRESETS, hexToRgb, rgbToLab, type FinishType } from './colorScience';
import type { LipProductType } from './CosmeticRegistry';

/**
 * 标准化口红物理光学配置文件（兼容 SKU Optical Schema v1.2 + ANC-01..ANC-06 锚点校准体系）。
 * 将品类 (lipType)、质地 (finish)、色值 (hex) 与用户水光滑块 (glossOverride) 映射为
 * WebGL2 Optical Lip Shader v5 所需的完整物理光学参数。
 */
export interface LipOpticalProfile {
  /** 绑定的光学锚点编号 (ANC-01..ANC-06) */
  anchorRefId: string;
  /** 基础遮盖度 (0.0 - 1.0) */
  opacityBase: number;
  /** 深唇自适应补偿系数 (0.0 - 0.25)：素唇 L* < 45 时自动增加遮盖防止浅色发灰发紫 */
  darkLipBoost: number;
  /** 镜面高光强度 (0.0 - 1.0) */
  specularIntensity: number;
  /** GGX 微表面高光粗糙度 (0.08 - 0.92)：镜面水光 0.11-0.22，丝绒哑光 0.72-0.88 */
  specularRoughness: number;
  /** 原生唇部油光抑制强度 (0.0 - 1.0) */
  nativeShineSuppress: number;
  /** 丝绒掠射柔光强度 (0.0 - 0.35) */
  velvetSheen: number;
  /** 染唇液 / 水光釉内唇渗透染色权重 (0.0 - 0.50) */
  stainWeight: number;
  /** 内唇染唇目标 CIELAB 色度 [L*, a*, b*] */
  stainTintLab: [number, number, number];
  /** 微珠光细闪层开关 */
  shimmerEnabled: boolean;
  /** 细闪颗粒密度 (0.0 - 1.0) */
  particleDensity: number;
  /** 细闪在 CIELAB 空间的干涉偏光增量 [dL, da, db] */
  interferenceLab: [number, number, number];
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function resolveLipOpticalProfile(params: {
  hex: string;
  finish: FinishType;
  lipType?: LipProductType;
  glossOverride?: number;
}): LipOpticalProfile {
  const { hex, finish, lipType = 'lipstick', glossOverride = -1 } = params;
  const preset = FINISH_PRESETS[finish];
  const rgb = hexToRgb(hex);
  const lab = rgbToLab(rgb.r, rgb.g, rgb.b);

  // 1. Base optical properties derived from Finish + LipProductType anchor (ANC-01..ANC-06)
  let anchorRefId = 'ANC-03';
  let opacityBase = preset.coverage;
  let darkLipBoost = 0.14;
  let specularIntensity = preset.glossStrength;
  let specularRoughness = 0.55;
  let nativeShineSuppress = preset.nativeShineSuppress;
  let velvetSheen = preset.velvetSheen;
  let stainWeight = 0.10;
  let shimmerEnabled = finish === 'shimmer';
  let particleDensity = finish === 'shimmer' ? 0.42 : 0.0;

  // Finish defaults
  switch (finish) {
    case 'matte':
      anchorRefId = 'ANC-03';
      opacityBase = 0.90;
      darkLipBoost = 0.20;
      specularIntensity = 0.04;
      specularRoughness = 0.86;
      stainWeight = 0.08;
      break;
    case 'velvet':
      anchorRefId = 'ANC-03';
      opacityBase = 0.85;
      darkLipBoost = 0.16;
      specularIntensity = 0.12;
      specularRoughness = 0.74;
      stainWeight = 0.12;
      break;
    case 'satin':
      anchorRefId = 'ANC-02';
      opacityBase = 0.78;
      darkLipBoost = 0.13;
      specularIntensity = 0.38;
      specularRoughness = 0.42;
      stainWeight = 0.14;
      break;
    case 'gloss':
      anchorRefId = 'ANC-04';
      opacityBase = 0.64;
      darkLipBoost = 0.10;
      specularIntensity = 0.88;
      specularRoughness = 0.16;
      stainWeight = 0.24;
      break;
    case 'sheer':
      anchorRefId = 'ANC-02';
      opacityBase = 0.42;
      darkLipBoost = 0.08;
      specularIntensity = 0.54;
      specularRoughness = 0.34;
      stainWeight = 0.20;
      break;
    case 'shimmer':
      // ANC-01 calibrated directly from real MAC #207 Dare You 15/40/75/95% lip swatches
      anchorRefId = 'ANC-01';
      opacityBase = 0.78;
      darkLipBoost = 0.13;
      specularIntensity = 0.64;
      specularRoughness = 0.24;
      stainWeight = 0.18;
      shimmerEnabled = true;
      particleDensity = 0.44;
      break;
  }

  // Refine optical physics by LipProductType (唇釉 / 唇泥 / 染唇液 / 唇蜜 / 唇油 / 有色润唇膏)
  switch (lipType) {
    case 'liquid':
      anchorRefId = finish === 'gloss' ? 'ANC-04' : 'ANC-03';
      opacityBase = finish === 'gloss' ? 0.76 : 0.92;
      darkLipBoost = finish === 'gloss' ? 0.14 : 0.22;
      specularIntensity = finish === 'gloss' ? 0.90 : finish === 'velvet' ? 0.14 : 0.05;
      specularRoughness = finish === 'gloss' ? 0.15 : finish === 'velvet' ? 0.72 : 0.85;
      stainWeight = finish === 'gloss' ? 0.26 : 0.14;
      break;
    case 'mud':
      anchorRefId = 'ANC-03';
      opacityBase = 0.86;
      darkLipBoost = 0.18;
      specularIntensity = 0.04;
      specularRoughness = 0.88;
      nativeShineSuppress = 0.80;
      velvetSheen = 0.30;
      stainWeight = 0.14;
      break;
    case 'tint':
      anchorRefId = 'ANC-05';
      opacityBase = 0.54;
      darkLipBoost = 0.09;
      specularIntensity = finish === 'gloss' || finish === 'sheer' ? 0.64 : 0.24;
      specularRoughness = finish === 'gloss' ? 0.22 : 0.44;
      stainWeight = 0.38; // Strong inner-lip water-stain pooling
      break;
    case 'gloss':
      anchorRefId = 'ANC-04';
      opacityBase = 0.48;
      darkLipBoost = 0.08;
      specularIntensity = 0.94;
      specularRoughness = 0.13;
      nativeShineSuppress = 0.0;
      stainWeight = 0.22;
      break;
    case 'oil':
      anchorRefId = 'ANC-06';
      opacityBase = 0.36;
      darkLipBoost = 0.06;
      specularIntensity = 0.98;
      specularRoughness = 0.11;
      nativeShineSuppress = 0.0;
      stainWeight = 0.24;
      break;
    case 'balm':
      anchorRefId = 'ANC-06';
      opacityBase = 0.40;
      darkLipBoost = 0.08;
      specularIntensity = 0.52;
      specularRoughness = 0.36;
      nativeShineSuppress = 0.0;
      stainWeight = 0.18;
      break;
    case 'lipstick':
    default:
      break;
  }

  // Light / nude shades (higher L*) get slightly stronger dark-lip boost so they stay clean on deep lips
  if (lab.L > 54) {
    darkLipBoost = clamp(darkLipBoost + 0.05, 0.0, 0.25);
  }

  // User manual "水光" slider override couples BOTH specular intensity AND GGX roughness physically
  if (glossOverride >= 0) {
    const g = clamp(glossOverride, 0.0, 1.0);
    specularIntensity = g;
    specularRoughness = clamp(0.86 - g * 0.75, 0.11, 0.88);
    nativeShineSuppress = g > 0.25 ? 0.0 : clamp((0.25 - g) * 2.8, 0.0, 0.78);
    if (g > 0.55) {
      stainWeight = Math.max(stainWeight, 0.16 + (g - 0.55) * 0.22);
    }
  }

  // Compute physical inner-lip stain target in CIELAB:
  // slightly deeper L* and slightly purer red/rose chroma pooling along the moist inner seam
  const stainTintLab: [number, number, number] = [
    clamp(lab.L - 6.5, 12.0, 82.0),
    clamp(lab.a * 1.12, -90.0, 95.0),
    clamp(lab.b * 1.04, -90.0, 95.0)
  ];

  // Subtle pearlescent interference shift in CIELAB (warm champagne-rose pearl sheen)
  const isWarm = lab.b > lab.a * 0.45;
  const interferenceLab: [number, number, number] = isWarm
    ? [18.0, 4.0, 9.5]   // fine warm gold-champagne pearl
    : [19.0, 7.5, -2.5]; // fine cool ruby-rose pearl (e.g. MAC Dare You)

  return {
    anchorRefId,
    opacityBase: clamp(opacityBase, 0.15, 0.96),
    darkLipBoost: clamp(darkLipBoost, 0.0, 0.25),
    specularIntensity: clamp(specularIntensity, 0.0, 1.0),
    specularRoughness: clamp(specularRoughness, 0.08, 0.92),
    nativeShineSuppress: clamp(nativeShineSuppress, 0.0, 1.0),
    velvetSheen: clamp(velvetSheen, 0.0, 0.35),
    stainWeight: clamp(stainWeight, 0.0, 0.50),
    stainTintLab,
    shimmerEnabled,
    particleDensity: clamp(particleDensity, 0.0, 1.0),
    interferenceLab
  };
}

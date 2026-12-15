import { FINISH_PRESETS, hexToRgb, rgbToLab, type FinishType } from './colorScience';
import type { LipProductType, SkuOpticalOverrides } from './CosmeticRegistry';

/**
 * 标准化口红物理光学配置文件（兼容 Hex-only SKU 自动转换 + 可选 lab_d65 / opacity_base 等扩展标定字段）。
 */
export interface LipOpticalProfile {
  /** 绑定的光学锚点编号 (ANC-01..ANC-06) */
  anchorRefId: string;
  /** 目标色号在 D65 标准白卡下的绝对 CIELAB 基准 [L*, a*, b*] */
  targetLabD65: [number, number, number];
  /** 基础遮盖度上限 (0.0 - 1.0) */
  opacityBase: number;
  /** 深唇自适应补偿系数 (0.05 - 0.15)：素唇 L* < 45 时自动增加遮盖防止浅色发灰发紫 */
  darkLipBoost: number;
  /** 镜面高光强度 (0.0 - 1.0) */
  specularIntensity: number;
  /** 高光扩散粗糙度 (0.08 - 0.92)：镜面水光 0.10-0.22，丝绒哑光 0.72-0.88 */
  specularRoughness: number;
  /** 原生唇部油光抑制强度 (0.0 - 1.0) */
  nativeShineSuppress: number;
  /** 丝绒掠射柔光强度 (0.0 - 0.30) */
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
  skuOverrides?: SkuOpticalOverrides;
}): LipOpticalProfile {
  const { hex, finish, lipType = 'lipstick', glossOverride = -1, skuOverrides } = params;
  const preset = FINISH_PRESETS[finish];
  const rgb = hexToRgb(hex);
  const computedLab = rgbToLab(rgb.r, rgb.g, rgb.b);

  // Backward compatible: use explicit SKU lab_d65 if present, else Hex -> Linear RGB -> CIELAB (D65)
  const targetLabD65: [number, number, number] = skuOverrides?.lab_d65
    ? [
        clamp(skuOverrides.lab_d65[0], 0, 100),
        clamp(skuOverrides.lab_d65[1], -128, 127),
        clamp(skuOverrides.lab_d65[2], -128, 127)
      ]
    : [computedLab.L, computedLab.a, computedLab.b];

  let anchorRefId = 'ANC-03';
  let opacityBase = preset.coverage;
  let darkLipBoost = 0.10;
  let specularIntensity = preset.glossStrength;
  let specularRoughness = 0.55;
  let nativeShineSuppress = preset.nativeShineSuppress;
  let velvetSheen = preset.velvetSheen;
  let stainWeight = 0.08;
  let shimmerEnabled = finish === 'shimmer';
  let particleDensity = finish === 'shimmer' ? 0.52 : 0.0;

  switch (finish) {
    case 'matte':
      anchorRefId = 'ANC-03';
      opacityBase = 0.94;
      darkLipBoost = 0.14;
      specularIntensity = 0.0;
      specularRoughness = 0.88;
      stainWeight = 0.06;
      break;
    case 'velvet':
      anchorRefId = 'ANC-03';
      opacityBase = 0.90;
      darkLipBoost = 0.12;
      specularIntensity = 0.05;
      specularRoughness = 0.78;
      stainWeight = 0.08;
      break;
    case 'satin':
      anchorRefId = 'ANC-02';
      opacityBase = 0.86;
      darkLipBoost = 0.10;
      specularIntensity = 0.30;
      specularRoughness = 0.44;
      stainWeight = 0.10;
      break;
    case 'gloss':
      anchorRefId = 'ANC-04';
      opacityBase = 0.82;
      darkLipBoost = 0.08;
      specularIntensity = 0.85;
      specularRoughness = 0.14;
      stainWeight = 0.22;
      break;
    case 'sheer':
      anchorRefId = 'ANC-02';
      opacityBase = 0.72;
      darkLipBoost = 0.07;
      specularIntensity = 0.60;
      specularRoughness = 0.28;
      stainWeight = 0.18;
      break;
    case 'shimmer':
      anchorRefId = 'ANC-01';
      opacityBase = 0.85;
      darkLipBoost = 0.10;
      specularIntensity = 0.55;
      specularRoughness = 0.24;
      stainWeight = 0.14;
      shimmerEnabled = true;
      particleDensity = 0.54;
      break;
  }

  switch (lipType) {
    case 'liquid':
      anchorRefId = finish === 'gloss' ? 'ANC-04' : 'ANC-03';
      opacityBase = finish === 'gloss' ? 0.84 : 0.95;
      darkLipBoost = finish === 'gloss' ? 0.10 : 0.15;
      specularIntensity = finish === 'gloss' ? 0.88 : finish === 'velvet' ? 0.08 : 0.02;
      specularRoughness = finish === 'gloss' ? 0.13 : finish === 'velvet' ? 0.74 : 0.86;
      stainWeight = finish === 'gloss' ? 0.24 : 0.10;
      break;
    case 'mud':
      anchorRefId = 'ANC-03';
      opacityBase = 0.90;
      darkLipBoost = 0.14;
      specularIntensity = 0.02;
      specularRoughness = 0.88;
      nativeShineSuppress = 0.84;
      velvetSheen = 0.26;
      stainWeight = 0.10;
      break;
    case 'tint':
      anchorRefId = 'ANC-05';
      opacityBase = 0.78;
      darkLipBoost = 0.08;
      specularIntensity = finish === 'gloss' || finish === 'sheer' ? 0.65 : 0.22;
      specularRoughness = finish === 'gloss' ? 0.20 : 0.42;
      stainWeight = 0.36;
      break;
    case 'gloss':
      anchorRefId = 'ANC-04';
      opacityBase = 0.78;
      darkLipBoost = 0.07;
      specularIntensity = 0.88;
      specularRoughness = 0.12;
      nativeShineSuppress = 0.0;
      stainWeight = 0.20;
      break;
    case 'oil':
      anchorRefId = 'ANC-06';
      opacityBase = 0.70;
      darkLipBoost = 0.06;
      specularIntensity = 0.92;
      specularRoughness = 0.10;
      nativeShineSuppress = 0.0;
      stainWeight = 0.22;
      break;
    case 'balm':
      anchorRefId = 'ANC-06';
      opacityBase = 0.72;
      darkLipBoost = 0.07;
      specularIntensity = 0.58;
      specularRoughness = 0.30;
      nativeShineSuppress = 0.0;
      stainWeight = 0.16;
      break;
    case 'lipstick':
    default:
      break;
  }

  // Light/nude shades (L* > 52) get slightly stronger dark-lip boost within [0.05, 0.15]
  if (targetLabD65[0] > 52) {
    darkLipBoost = clamp(darkLipBoost + 0.03, 0.05, 0.15);
  }

  // Optional explicit SKU optical overrides take precedence over finish/lipType defaults
  if (typeof skuOverrides?.opacity_base === 'number') {
    opacityBase = skuOverrides.opacity_base;
  }
  if (typeof skuOverrides?.opacity_dark_lip_boost === 'number') {
    darkLipBoost = skuOverrides.opacity_dark_lip_boost;
  }
  if (typeof skuOverrides?.specular_intensity === 'number') {
    specularIntensity = skuOverrides.specular_intensity;
  }
  if (typeof skuOverrides?.specular_roughness === 'number') {
    specularRoughness = skuOverrides.specular_roughness;
  }
  if (typeof skuOverrides?.stain_weight === 'number') {
    stainWeight = skuOverrides.stain_weight;
  }

  // Manual "水光" slider override dynamically couples BOTH specular intensity & GGX roughness
  if (glossOverride >= 0) {
    const g = clamp(glossOverride, 0.0, 1.0);
    specularIntensity = g;
    specularRoughness = clamp(0.88 - g * 0.78, 0.10, 0.88);
    nativeShineSuppress = g > 0.22 ? 0.0 : clamp((0.22 - g) * 3.8, 0.0, 0.85);
    if (g > 0.55) {
      stainWeight = Math.max(stainWeight, 0.14 + (g - 0.55) * 0.22);
    }
  }

  // Inner-lip stain target in CIELAB: deeper L* and slightly richer red/berry chroma pooling
  const stainTintLab: [number, number, number] = [
    clamp(targetLabD65[0] - 7.0, 8.0, 80.0),
    clamp(targetLabD65[1] * 1.10, -90.0, 95.0),
    clamp(targetLabD65[2] * 1.03, -90.0, 95.0)
  ];

  // Fine pearlescent interference shift in CIELAB (controlled by highlight zone)
  const isWarm = targetLabD65[2] > targetLabD65[1] * 0.45;
  const interferenceLab: [number, number, number] = isWarm
    ? [20.0, 4.5, 10.5]
    : [21.0, 7.0, -2.0];

  return {
    anchorRefId,
    targetLabD65,
    opacityBase: clamp(opacityBase, 0.15, 0.98),
    darkLipBoost: clamp(darkLipBoost, 0.05, 0.15),
    specularIntensity: clamp(specularIntensity, 0.0, 1.0),
    specularRoughness: clamp(specularRoughness, 0.08, 0.92),
    nativeShineSuppress: clamp(nativeShineSuppress, 0.0, 1.0),
    velvetSheen: clamp(velvetSheen, 0.0, 0.30),
    stainWeight: clamp(stainWeight, 0.0, 0.50),
    stainTintLab,
    shimmerEnabled,
    particleDensity: clamp(particleDensity, 0.0, 1.0),
    interferenceLab
  };
}

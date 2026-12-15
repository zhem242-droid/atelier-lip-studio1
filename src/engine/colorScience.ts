export type FinishType = 'matte' | 'velvet' | 'satin' | 'gloss' | 'sheer' | 'shimmer';

export type SkinUndertone = 'warm' | 'cool' | 'neutral' | 'olive';

export type ColorFamily =
  | 'classic-red'
  | 'brick-orange'
  | 'rose-bean'
  | 'nude-tea'
  | 'berry-plum'
  | 'coral-pink';

export interface RGBColor {
  r: number; // 0..255
  g: number; // 0..255
  b: number; // 0..255
}

export interface LabColor {
  L: number; // 0..100
  a: number; // -128..127
  b: number; // -128..127
}

export interface FinishPreset {
  id: FinishType;
  labelZh: string;
  labelEn: string;
  descriptionZh: string;
  /** Default 浓淡 slider (0.15..1.0) when switching to this finish */
  defaultIntensity: number;
  /** Default 边缘羽化 slider (0.0..1.0) when switching to this finish */
  defaultFeathering: number;
  /** Default 环境光融合 slider (0.0..1.0) when switching to this finish */
  defaultAmbientMatch: number;
  /** Base optical opacity ceiling (0.0..1.0) */
  coverage: number;
  /** Default 唇纹保留 slider (0.0..1.0) */
  creaseRetention: number;
  /** Default 水光 slider (0.0..1.0) */
  glossStrength: number;
  specularPower: number;
  nativeShineSuppress: number;
  velvetSheen: number;
  shimmerStrength: number;
  edgeSoftness: number;
}

export const FINISH_PRESETS: Record<FinishType, FinishPreset> = {
  matte: {
    id: 'matte',
    labelZh: '极致哑光',
    labelEn: 'Matte',
    descriptionZh: '高饱和雾面显色，抑制油光，保留真实唇纹与立体口裂',
    defaultIntensity: 0.82,
    defaultFeathering: 0.15,
    defaultAmbientMatch: 0.80,
    coverage: 0.94,
    creaseRetention: 0.40,
    glossStrength: 0.0,
    specularPower: 12,
    nativeShineSuppress: 0.85,
    velvetSheen: 0.08,
    shimmerStrength: 0.0,
    edgeSoftness: 0.9
  },
  velvet: {
    id: 'velvet',
    labelZh: '雾面丝绒',
    labelEn: 'Velvet',
    descriptionZh: '绵密丝绒柔雾质感，边缘柔焦过渡，保留唇面立体起伏',
    defaultIntensity: 0.75,
    defaultFeathering: 0.28,
    defaultAmbientMatch: 0.78,
    coverage: 0.90,
    creaseRetention: 0.35,
    glossStrength: 0.05,
    specularPower: 16,
    nativeShineSuppress: 0.68,
    velvetSheen: 0.22,
    shimmerStrength: 0.0,
    edgeSoftness: 1.25
  },
  satin: {
    id: 'satin',
    labelZh: '奶油缎光',
    labelEn: 'Satin',
    descriptionZh: '顺滑缎面微光泽，兼顾浓郁显色与真实温润立体感',
    defaultIntensity: 0.72,
    defaultFeathering: 0.18,
    defaultAmbientMatch: 0.82,
    coverage: 0.86,
    creaseRetention: 0.50,
    glossStrength: 0.30,
    specularPower: 42,
    nativeShineSuppress: 0.15,
    velvetSheen: 0.0,
    shimmerStrength: 0.0,
    edgeSoftness: 1.0
  },
  gloss: {
    id: 'gloss',
    labelZh: '镜面水光',
    labelEn: 'Gloss',
    descriptionZh: '清透玻璃唇反光膜感，集中锐利湿润高光与果冻立体感',
    defaultIntensity: 0.58,
    defaultFeathering: 0.25,
    defaultAmbientMatch: 0.85,
    coverage: 0.82,
    creaseRetention: 0.65,
    glossStrength: 0.85,
    specularPower: 120,
    nativeShineSuppress: 0.0,
    velvetSheen: 0.0,
    shimmerStrength: 0.0,
    edgeSoftness: 0.95
  },
  sheer: {
    id: 'sheer',
    labelZh: '清透润唇',
    labelEn: 'Sheer',
    descriptionZh: '半透明水润显色，自然透出原生唇色与真实唇部肌理',
    defaultIntensity: 0.35,
    defaultFeathering: 0.30,
    defaultAmbientMatch: 0.90,
    coverage: 0.72,
    creaseRetention: 0.75,
    glossStrength: 0.60,
    specularPower: 76,
    nativeShineSuppress: 0.0,
    velvetSheen: 0.0,
    shimmerStrength: 0.0,
    edgeSoftness: 1.15
  },
  shimmer: {
    id: 'shimmer',
    labelZh: '细闪偏光',
    labelEn: 'Shimmer',
    descriptionZh: '细腻受光面高频微细闪随唇峰起伏闪烁，立体灵动',
    defaultIntensity: 0.65,
    defaultFeathering: 0.20,
    defaultAmbientMatch: 0.80,
    coverage: 0.85,
    creaseRetention: 0.50,
    glossStrength: 0.55,
    specularPower: 86,
    nativeShineSuppress: 0.05,
    velvetSheen: 0.0,
    shimmerStrength: 0.62,
    edgeSoftness: 1.0
  }
};

export const COLOR_FAMILY_META: Record<ColorFamily, { labelZh: string; swatch: string }> = {
  'classic-red': { labelZh: '正红', swatch: '#B31823' },
  'brick-orange': { labelZh: '烂番茄/橘棕', swatch: '#B9341F' },
  'rose-bean': { labelZh: '豆沙/玫瑰', swatch: '#A75053' },
  'nude-tea': { labelZh: '奶茶/裸色', swatch: '#B97365' },
  'berry-plum': { labelZh: '浆果/梅子', swatch: '#862038' },
  'coral-pink': { labelZh: '珊瑚/粉嫩', swatch: '#D65B64' }
};

export function hexToRgb(hex: string): RGBColor {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) {
    return { r: 180, g: 32, b: 48 };
  }
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clampByte = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clampByte(r), clampByte(g), clampByte(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

export function srgbToLinear(c: number): number {
  const n = Math.max(0, Math.min(1, c));
  return n <= 0.04045 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
}

export function linearToSrgb(c: number): number {
  const n = Math.max(0, Math.min(1, c));
  return n <= 0.0031308 ? 12.92 * n : 1.055 * Math.pow(n, 1 / 2.4) - 0.055;
}

export function rgbToLab(r: number, g: number, b: number): LabColor {
  const rl = srgbToLinear(r / 255);
  const gl = srgbToLinear(g / 255);
  const bl = srgbToLinear(b / 255);

  // sRGB D65 -> XYZ
  const x = (rl * 0.4124564 + gl * 0.3575761 + bl * 0.1804375) / 0.95047;
  const y = (rl * 0.2126729 + gl * 0.7151522 + bl * 0.0721750) / 1.0;
  const z = (rl * 0.0193339 + gl * 0.1191920 + bl * 0.9503041) / 1.08883;

  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);

  return {
    L: 116 * fy - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz)
  };
}

export function labToRgb(L: number, a: number, b: number): RGBColor {
  const fy = (L + 16) / 116;
  const fx = a / 500 + fy;
  const fz = fy - b / 200;

  const invF = (t: number) => {
    const t3 = t * t * t;
    return t3 > 0.008856 ? t3 : (t - 16 / 116) / 7.787;
  };

  const x = invF(fx) * 0.95047;
  const y = invF(fy) * 1.0;
  const z = invF(fz) * 1.08883;

  const rl = x * 3.2404542 - y * 1.5371385 - z * 0.4985314;
  const gl = -x * 0.9692660 + y * 1.8760108 + z * 0.0415560;
  const bl = x * 0.0556434 - y * 0.2040259 + z * 1.0572252;

  return {
    r: Math.round(linearToSrgb(rl) * 255),
    g: Math.round(linearToSrgb(gl) * 255),
    b: Math.round(linearToSrgb(bl) * 255)
  };
}

export function deltaE76(lab1: LabColor, lab2: LabColor): number {
  const dL = lab1.L - lab2.L;
  const da = lab1.a - lab2.a;
  const db = lab1.b - lab2.b;
  return Math.sqrt(dL * dL + da * da + db * db);
}

export interface SkinDiagnosis {
  undertone: SkinUndertone;
  labelZh: string;
  depthZh: string;
  ita: number;
  hex: string;
  rgb: RGBColor;
}

export function classifySkinUndertone(skinRgb: RGBColor): SkinDiagnosis {
  const lab = rgbToLab(skinRgb.r, skinRgb.g, skinRgb.b);
  // Individual Typology Angle (ITA°)
  const ita = (Math.atan2(lab.L - 50, Math.max(1e-4, lab.b)) * 180) / Math.PI;

  let depthZh = '自然肤色';
  if (ita > 48) depthZh = '冷白 / 一白透亮';
  else if (ita > 35) depthZh = '自然偏白';
  else if (ita > 20) depthZh = '健康小麦色';
  else depthZh = '深邃麦芽色';

  let undertone: SkinUndertone = 'neutral';
  let toneZh = '中性自然调';

  const ratio = lab.b / Math.max(1, Math.abs(lab.a));
  if (lab.b > 17 && lab.a < 8.5 && ratio > 2.1) {
    undertone = 'olive';
    toneZh = '橄榄调 (Olive)';
  } else if (lab.b - lab.a > 5.2 && lab.b > 13.5) {
    undertone = 'warm';
    toneZh = '暖黄调 (Warm)';
  } else if (lab.a >= lab.b - 2.2 || lab.b < 11.5) {
    undertone = 'cool';
    toneZh = '冷粉调 (Cool)';
  }

  return {
    undertone,
    labelZh: `${toneZh} · ${depthZh}`,
    depthZh,
    ita: Math.round(ita * 10) / 10,
    hex: rgbToHex(skinRgb.r, skinRgb.g, skinRgb.b),
    rgb: skinRgb
  };
}

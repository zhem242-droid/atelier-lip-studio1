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
  coverage: number;
  creaseRetention: number;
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
    descriptionZh: '高饱和雾面显色，抑制油光，保留真实唇纹细节',
    coverage: 0.90,
    creaseRetention: 0.92,
    glossStrength: 0.0,
    specularPower: 8,
    nativeShineSuppress: 0.78,
    velvetSheen: 0.10,
    shimmerStrength: 0.0,
    edgeSoftness: 1.0
  },
  velvet: {
    id: 'velvet',
    labelZh: '柔雾丝绒',
    labelEn: 'Velvet',
    descriptionZh: '绵密丝绒质感，边缘柔焦过渡，唇峰带有细腻漫反射光晕',
    coverage: 0.86,
    creaseRetention: 0.82,
    glossStrength: 0.08,
    specularPower: 6,
    nativeShineSuppress: 0.62,
    velvetSheen: 0.28,
    shimmerStrength: 0.0,
    edgeSoftness: 1.35
  },
  satin: {
    id: 'satin',
    labelZh: '奶油缎光',
    labelEn: 'Satin',
    descriptionZh: '顺滑缎面光泽，兼顾高显色度与温润奶油光感',
    coverage: 0.78,
    creaseRetention: 0.65,
    glossStrength: 0.35,
    specularPower: 22,
    nativeShineSuppress: 0.15,
    velvetSheen: 0.0,
    shimmerStrength: 0.0,
    edgeSoftness: 1.0
  },
  gloss: {
    id: 'gloss',
    labelZh: '镜面水光',
    labelEn: 'Gloss',
    descriptionZh: '玻璃唇清漆反光膜感，强镜面高光与果冻通透感',
    coverage: 0.68,
    creaseRetention: 0.38,
    glossStrength: 0.88,
    specularPower: 112,
    nativeShineSuppress: 0.0,
    velvetSheen: 0.0,
    shimmerStrength: 0.0,
    edgeSoftness: 0.85
  },
  sheer: {
    id: 'sheer',
    labelZh: '清透润唇',
    labelEn: 'Sheer',
    descriptionZh: '半透明水润显色，自然透出原生唇色与唇部纹理',
    coverage: 0.36,
    creaseRetention: 0.78,
    glossStrength: 0.55,
    specularPower: 36,
    nativeShineSuppress: 0.0,
    velvetSheen: 0.0,
    shimmerStrength: 0.0,
    edgeSoftness: 1.25
  },
  shimmer: {
    id: 'shimmer',
    labelZh: '细闪星钻',
    labelEn: 'Shimmer',
    descriptionZh: '细腻微珠光碎闪颗粒随高光起伏闪烁，打造星钻唇妆',
    coverage: 0.78,
    creaseRetention: 0.58,
    glossStrength: 0.62,
    specularPower: 82,
    nativeShineSuppress: 0.05,
    velvetSheen: 0.0,
    shimmerStrength: 0.48,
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

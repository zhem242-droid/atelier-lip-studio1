import type { ColorFamily, FinishType, SkinUndertone } from './colorScience';

export type CosmeticCategory = 'lipstick' | 'blush' | 'eyeshadow' | 'brow' | 'foundation';

export type LipApplicationStyle = 'full' | 'gradient' | 'blurred';
export type BlushStyle = 'apple' | 'draped' | 'sunkissed';
export type EyeshadowStyle = 'natural' | 'smoky' | 'cat';

export interface CosmeticProductShade {
  id: string;
  category?: CosmeticCategory;
  brandId: string;
  brandName: string;
  brandEn: string;
  series: string;
  code: string;
  name: string;
  hex: string;
  finish: FinishType;
  colorFamily: string;
  recommendedUndertones: SkinUndertone[];
  isIconic: boolean;
  source?: string;
}

export type LipstickShade = CosmeticProductShade;

export interface LipstickConfig {
  shadeId: string | null;
  hex: string;
  finish: FinishType;
  applicationStyle: LipApplicationStyle;
  /** 0.0 (sheer wash) to 1.0 (full pigment) */
  intensity: number;
  /** -1 uses finish preset; 0..1 overrides specular gloss intensity */
  glossOverride: number;
  /** 0..1 natural lip wrinkle preservation */
  creaseRetention: number;
  /** 0..1 border edge softness */
  feathering: number;
  /** 0..1 ambient lighting temperature match */
  ambientMatch: number;
}

export interface BlushConfig {
  shadeId: string | null;
  hex: string;
  finish: FinishType;
  intensity: number;
  style: BlushStyle;
}

export interface EyeshadowConfig {
  shadeId: string | null;
  hex: string;
  finish: FinishType;
  intensity: number;
  style: EyeshadowStyle;
}

export interface BrowConfig {
  shadeId: string | null;
  hex: string;
  intensity: number;
}

export interface FoundationConfig {
  shadeId: string | null;
  hex: string;
  finish: FinishType;
  intensity: number;
  smoothing: number;
}

export interface FullFaceMakeupConfig {
  lipstick: LipstickConfig;
  blush: BlushConfig;
  eyeshadow: EyeshadowConfig;
  brow: BrowConfig;
  foundation: FoundationConfig;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface BoundingBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

export interface FaceRegions {
  outerLip: Point2D[];
  innerLip: Point2D[];
  leftCheek: Point2D[];
  rightCheek: Point2D[];
  leftEye: Point2D[];
  rightEye: Point2D[];
  leftUpperLid: Point2D[];
  rightUpperLid: Point2D[];
  leftBrow: Point2D[];
  rightBrow: Point2D[];
  faceOval: Point2D[];
  noseBridge: Point2D[];
}

export interface CosmeticCategoryMeta {
  id: CosmeticCategory;
  shortLabelZh: string;
  labelZh: string;
  labelEn: string;
  status: 'ready' | 'coming_soon';
  descriptionZh: string;
  targetRegions: (keyof FaceRegions)[];
}

export const COSMETIC_CATEGORIES: CosmeticCategoryMeta[] = [
  {
    id: 'lipstick',
    shortLabelZh: '口红',
    labelZh: '口红唇釉',
    labelEn: 'Lipstick',
    status: 'ready',
    descriptionZh: '高精度唇形贴合、CIELAB显色迁移、唇纹保留与6大物理质感',
    targetRegions: ['outerLip', 'innerLip']
  },
  {
    id: 'blush',
    shortLabelZh: '腮红',
    labelZh: '腮红修容',
    labelEn: 'Blush',
    status: 'ready',
    descriptionZh: '苹果肌 / 氛围斜扫 / 微醺晒伤三模式高斯柔焦贴合，保留真实毛孔光影',
    targetRegions: ['leftCheek', 'rightCheek']
  },
  {
    id: 'eyeshadow',
    shortLabelZh: '眼影',
    labelZh: '眼影眼线',
    labelEn: 'Eyeshadow',
    status: 'ready',
    descriptionZh: '上眼睑月牙渐层着色，严格避让眼球并保留眼褶与珠光碎钻',
    targetRegions: ['leftUpperLid', 'rightUpperLid']
  },
  {
    id: 'brow',
    shortLabelZh: '眉妆',
    labelZh: '眉形眉粉',
    labelEn: 'Brows',
    status: 'ready',
    descriptionZh: '基于原生眉峰毛发暗度加权着色，保留根根分明毛流感',
    targetRegions: ['leftBrow', 'rightBrow']
  },
  {
    id: 'foundation',
    shortLabelZh: '底妆',
    labelZh: '底妆粉底',
    labelEn: 'Foundation',
    status: 'ready',
    descriptionZh: '高低频分离均匀肤色并柔滑细纹，保留90%真实肌肤纹理不假面',
    targetRegions: ['faceOval']
  }
];

export const CATEGORY_FAMILY_META: Record<
  CosmeticCategory,
  Record<string, { labelZh: string; swatch: string }>
> = {
  lipstick: {
    'classic-red': { labelZh: '正红', swatch: '#B31823' },
    'brick-orange': { labelZh: '烂番茄/橘棕', swatch: '#B9341F' },
    'rose-bean': { labelZh: '豆沙/玫瑰', swatch: '#A75053' },
    'nude-tea': { labelZh: '奶茶/裸色', swatch: '#B97365' },
    'berry-plum': { labelZh: '浆果/梅子', swatch: '#862038' },
    'coral-pink': { labelZh: '珊瑚/粉嫩', swatch: '#D65B64' }
  },
  blush: {
    'peach-pink': { labelZh: '蜜桃粉嫩', swatch: '#E28988' },
    'coral-orange': { labelZh: '元气珊瑚橘', swatch: '#E58872' },
    'rose-wine': { labelZh: '玫瑰微醺', swatch: '#BA656B' },
    'expanding-pink': { labelZh: '牛奶膨胀粉', swatch: '#F0AFC0' },
    'contour-bronze': { labelZh: '修容古铜', swatch: '#9F745A' }
  },
  eyeshadow: {
    'earth-brown': { labelZh: '消肿大地棕', swatch: '#8E6652' },
    'rose-plum': { labelZh: '粉紫玫瑰盘', swatch: '#A46874' },
    'champagne-gold': { labelZh: '香槟碎钻', swatch: '#C69D82' },
    'sunset-orange': { labelZh: '落日焦糖橘', swatch: '#B46546' },
    'smoky-charcoal': { labelZh: '烟熏灰黑', swatch: '#584B47' }
  },
  brow: {
    'ash-brown': { labelZh: '自然灰棕', swatch: '#64564E' },
    'dark-brown': { labelZh: '深棕百搭', swatch: '#4E3B33' },
    'warm-brown': { labelZh: '暖调浅栗', swatch: '#7C5D49' },
    'natural-black': { labelZh: '自然黑灰', swatch: '#363232' }
  },
  foundation: {
    'fair-cool': { labelZh: '冷调一白', swatch: '#F2DCD5' },
    'fair-warm': { labelZh: '黄调一白', swatch: '#F0DAC3' },
    'fair-neutral': { labelZh: '中性自然白', swatch: '#ECD4C4' },
    'medium-natural': { labelZh: '自然二白/米', swatch: '#DFBE9F' },
    'deep-tan': { labelZh: '小麦/深邃', swatch: '#BA8B67' }
  }
};

export const DEFAULT_LIPSTICK_CONFIG: LipstickConfig = {
  shadeId: null,
  hex: '#BA1B24',
  finish: 'velvet',
  applicationStyle: 'full',
  intensity: 0.78,
  glossOverride: -1,
  creaseRetention: 0.85,
  feathering: 0.48,
  ambientMatch: 0.62
};

export const DEFAULT_FULL_FACE_CONFIG: FullFaceMakeupConfig = {
  lipstick: DEFAULT_LIPSTICK_CONFIG,
  blush: {
    shadeId: null,
    hex: '#E27D7B',
    finish: 'satin',
    intensity: 0.55,
    style: 'apple'
  },
  eyeshadow: {
    shadeId: null,
    hex: '#8C6249',
    finish: 'satin',
    intensity: 0.58,
    style: 'natural'
  },
  brow: {
    shadeId: null,
    hex: '#5B4D45',
    intensity: 0.55
  },
  foundation: {
    shadeId: null,
    hex: '#F0D9C6',
    finish: 'satin',
    intensity: 0.42,
    smoothing: 0.45
  }
};

export type { ColorFamily };

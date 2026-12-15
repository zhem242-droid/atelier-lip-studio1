import { FINISH_PRESETS, type ColorFamily, type FinishType, type SkinUndertone } from './colorScience';

export type CosmeticCategory = 'lipstick' | 'blush' | 'eyeshadow' | 'brow' | 'foundation';

export type LipProductType =
  | 'lipstick'
  | 'liquid'
  | 'mud'
  | 'tint'
  | 'gloss'
  | 'oil'
  | 'balm';

export interface LipProductTypeMeta {
  id: LipProductType;
  labelZh: string;
  shortLabelZh: string;
  labelEn: string;
  opticalHintZh: string;
}

export const LIP_PRODUCT_TYPES: LipProductTypeMeta[] = [
  {
    id: 'lipstick',
    labelZh: '唇膏',
    shortLabelZh: '唇膏',
    labelEn: 'Lipstick',
    opticalHintZh: '均衡显色与柔和唇缘过渡'
  },
  {
    id: 'liquid',
    labelZh: '唇釉',
    shortLabelZh: '唇釉',
    labelEn: 'Liquid Lipstick',
    opticalHintZh: '高饱和液态成膜，唇线利落饱满'
  },
  {
    id: 'mud',
    labelZh: '唇泥',
    shortLabelZh: '唇泥',
    labelEn: 'Lip Mud',
    opticalHintZh: '云朵哑光微晕染，柔焦填平唇纹'
  },
  {
    id: 'tint',
    labelZh: '染唇液/唇露',
    shortLabelZh: '染唇液',
    labelEn: 'Lip Stain / Tint',
    opticalHintZh: '轻透水染服帖，透出原生唇肌理'
  },
  {
    id: 'gloss',
    labelZh: '唇蜜/唇彩',
    shortLabelZh: '唇蜜',
    labelEn: 'Lip Gloss',
    opticalHintZh: '高透丰盈玻璃高光，水润立体'
  },
  {
    id: 'oil',
    labelZh: '唇油',
    shortLabelZh: '唇油',
    labelEn: 'Lip Oil',
    opticalHintZh: '清透精华级镜面水油光膜'
  },
  {
    id: 'balm',
    labelZh: '有色润唇膏',
    shortLabelZh: '润唇膏',
    labelEn: 'Tinted Lip Balm',
    opticalHintZh: '伪素颜血色润泽，自然透唇色'
  }
];

export const LIP_PRODUCT_TYPE_MAP: Record<LipProductType, LipProductTypeMeta> =
  Object.fromEntries(LIP_PRODUCT_TYPES.map((t) => [t.id, t])) as Record<
    LipProductType,
    LipProductTypeMeta
  >;

export type LipApplicationStyle = 'full' | 'gradient' | 'blurred';
export type BlushStyle = 'apple' | 'draped' | 'sunkissed';
export type EyeshadowStyle = 'natural' | 'smoky' | 'cat';

export interface SkuOpticalOverrides {
  /** 可选：D65 标准白卡厚涂实测 CIELAB [L*, a*, b*] */
  lab_d65?: [number, number, number];
  /** 可选：基础遮盖度 (0.0 - 1.0) */
  opacity_base?: number;
  /** 可选：深唇补偿系数 (0.0 - 0.25) */
  opacity_dark_lip_boost?: number;
  /** 可选：镜面高光强度 (0.0 - 1.0) */
  specular_intensity?: number;
  /** 可选：高光粗糙度 (0.05 - 1.0) */
  specular_roughness?: number;
  /** 可选：染唇渗透权重 (0.0 - 0.5) */
  stain_weight?: number;
}

export interface CosmeticProductShade extends SkuOpticalOverrides {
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
  lipType?: LipProductType;
  editionId?: string;
  editionTag?: string;
}

export interface LipTypeOpticalDefaults {
  applicationStyle: LipApplicationStyle;
  intensity: number;
  glossOverride: number; // -1 means follow finish preset
  creaseRetention: number;
  feathering: number;
  ambientMatch: number;
}

/**
 * 根据口红细分品类（唇膏/唇釉/唇泥/染唇液/唇蜜/唇油/有色润唇膏）推断对应的物理光学默认参数，
 * 使不同质地品类的上脸模拟更具真实区分度。
 */
export function inferLipProductType(shade: CosmeticProductShade): LipProductType {
  if (shade.lipType) return shade.lipType;
  const text = `${shade.series} ${shade.name}`.toLowerCase();

  // 1. 唇油 (Lip Oil)
  if (/(lip oil|glow oil|comfort oil|plumping oil|tint-in-oil|唇油|美唇油|润唇油|蜂悦润唇油)/.test(text)) {
    return 'oil';
  }
  // 2. 唇泥 (Lip Mud / Whipped clay / Powder Kiss Liquid / Air Matte)
  if (/(lip mud|唇泥|空气唇霜|powder kiss liquid|air matte|cloud lip|柔雾唇泥|致哑雾面唇泥)/.test(text)) {
    return 'mud';
  }
  // 3. 有色润唇膏 (Tinted Lip Balm / Lip Glow / Baume / Almost Lipstick / Butterglow / Candy Glaze)
  if (
    /(lip balm|lip glow(?! oil)|almost lipstick|coco baume|rose perfecto|bee glow(?! oil)|butterglow|candy glaze|loveshine|extra lip tint|extra lip tinted|tendertalk|润唇膏|护唇膏|美唇膏|变色唇膏|润唇棒|水光唇冻|润唇系列)/.test(
      text
    )
  ) {
    return 'balm';
  }
  // 4. 染唇液 / 唇露 (Lip Stain / Lip Tint / Water Tint / Benetint / Rouge Allure Ink)
  if (
    /(lip stain|lip tint|water tint|juicy lasting|glasting water|benetint|lovetint|floratint|chachatint|rouge allure ink|tatouage|染唇|唇露|果汁镜面|水膜唇釉)/.test(
      text
    )
  ) {
    return 'tint';
  }
  // 5. 唇蜜 / 唇彩 (Lip Gloss / Lipglass / Maximizer / Gloss Bomb / Gloss Luxe / Collagen Lip Bath / 冰熨斗)
  if (
    /(lip gloss|lipglass|lip maximizer|gloss bomb|gloss luxe|coco gloss|lip bath|ultra-gloss|lip serum|oil-infused.*gloss|丰唇蜜|唇蜜|唇彩|冰熨斗)/.test(
      text
    )
  ) {
    return 'gloss';
  }
  // 6. 唇釉 (Liquid Lipstick / Lip Lacquer / Lip Maestro / Vernis / Laque / Duo Ultra Tenue / Liquirosso / Locked Kiss Ink)
  if (
    /(liquid lip|lip lacquer|lip maestro|vernis|ecstasy lacquer|rouge allure laque|duo ultra tenue|cream velvet|liquide mat|liquirosso|locked kiss ink|velvet lip tint|powermatte|唇釉|唇霜|唇颊霜)/.test(
      text
    )
  ) {
    return 'liquid';
  }
  return 'lipstick';
}

export function getLipTypeOpticalDefaults(
  lipType: LipProductType,
  finish: FinishType,
  presetCreaseRetention?: number
): LipTypeOpticalDefaults {
  const preset = FINISH_PRESETS[finish];
  const baseCrease = presetCreaseRetention ?? preset.creaseRetention;
  switch (lipType) {
    case 'liquid':
      return {
        applicationStyle: 'full',
        intensity: finish === 'gloss' ? 0.66 : 0.84,
        glossOverride: finish === 'gloss' ? 0.88 : finish === 'velvet' ? 0.08 : -1,
        creaseRetention: finish === 'gloss' ? 0.60 : Math.max(0.35, baseCrease),
        feathering: finish === 'gloss' ? 0.22 : 0.16,
        ambientMatch: preset.defaultAmbientMatch
      };
    case 'mud':
      return {
        applicationStyle: 'blurred',
        intensity: 0.78,
        glossOverride: 0.02,
        creaseRetention: 0.35,
        feathering: 0.32,
        ambientMatch: 0.78
      };
    case 'tint':
      return {
        applicationStyle: 'full',
        intensity: 0.56,
        glossOverride: finish === 'gloss' || finish === 'sheer' ? 0.65 : 0.22,
        creaseRetention: 0.68,
        feathering: 0.28,
        ambientMatch: 0.86
      };
    case 'gloss':
      return {
        applicationStyle: 'full',
        intensity: 0.54,
        glossOverride: 0.88,
        creaseRetention: 0.65,
        feathering: 0.25,
        ambientMatch: 0.85
      };
    case 'oil':
      return {
        applicationStyle: 'full',
        intensity: 0.38,
        glossOverride: 0.92,
        creaseRetention: 0.70,
        feathering: 0.28,
        ambientMatch: 0.88
      };
    case 'balm':
      return {
        applicationStyle: 'full',
        intensity: 0.38,
        glossOverride: 0.58,
        creaseRetention: 0.75,
        feathering: 0.30,
        ambientMatch: 0.90
      };
    case 'lipstick':
    default:
      return {
        applicationStyle: 'full',
        intensity: preset.defaultIntensity,
        glossOverride: -1,
        creaseRetention: baseCrease,
        feathering: preset.defaultFeathering,
        ambientMatch: preset.defaultAmbientMatch
      };
  }
}

export type LipstickShade = CosmeticProductShade;

export interface LipstickConfig {
  shadeId: string | null;
  hex: string;
  finish: FinishType;
  lipType?: LipProductType;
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
  /** Optional SKU-level calibrated optical overrides (backward compatible with Hex-only SKUs) */
  skuOpticalOverrides?: SkuOpticalOverrides;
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
  lipType: 'lipstick',
  applicationStyle: 'full',
  intensity: 0.75,
  glossOverride: -1,
  creaseRetention: 0.35,
  feathering: 0.28,
  ambientMatch: 0.78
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

import { deltaE76, hexToRgb, rgbToLab, type FinishType } from '../engine/colorScience';
import type { CosmeticProductShade } from '../engine/CosmeticRegistry';

export type LipstickCaseShape =
  | 'bullet'
  | 'slim-square'
  | 'square-gold'
  | 'waisted-rose'
  | 'gloss-red-cap'
  | 'gloss-black'
  | 'gloss-clear'
  | 'leather-stud'
  | 'velvet-suede'
  | 'heavy-square'
  | 'crayon'
  | 'jewel-mirror'
  | 'fluted-gold'
  | 'lacquer-block'
  | 'silver-tube'
  | 'lip-mud'
  | 'classic-cylinder';

export type CaseThemeOverride =
  | 'default'
  | 'classic-old'
  | 'upgraded-new'
  | 'holiday-gold'
  | 'valentine-pink'
  | 'qixi-leather'
  | 'cny-red';

export interface LipstickEditionVariant {
  id: string;
  tag: string;
  shortTag: string;
  kind: 'new' | 'old' | 'limited';
  releaseDate: string;
  netWeight: string;
  dimensions: string;
  packagingDesc: string;
  changeSummary: string;
  hex: string;
  finish: FinishType;
  intensityOverride?: number;
  glossOverride?: number;
  creaseRetention?: number;
  caseTheme: CaseThemeOverride;
}

export interface CasePalette {
  capBg: string;
  bodyBg: string;
  accent: string;
  bandText: string;
  isLiquid?: boolean;
}

export interface LipstickProductDetail {
  launchYear: string;
  originalLaunchDate: string;
  netWeight: string;
  dimensions: string;
  caseShape: LipstickCaseShape;
  casePalette: CasePalette;
  packagingDesc: string;
  highlights: string;
  hasReformulation: boolean;
  editions: LipstickEditionVariant[];
}

export interface SimilarShadeMatch {
  shade: CosmeticProductShade;
  deltaE: number;
  similarityPct: number;
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function toHexByte(n: number): string {
  return clampByte(n).toString(16).toUpperCase().padStart(2, '0');
}

/**
 * Calibrates a base #RRGGBB color for old/new formula lightness and saturation shifts.
 * Always returns a strictly valid uppercase 6-digit hex (#RRGGBB).
 */
export function shiftHex(hex: string, dL: number, dSat: number): string {
  const clean = /^#[0-9A-Fa-f]{6}$/.test(hex) ? hex : '#A91124';
  const r = parseInt(clean.slice(1, 3), 16);
  const g = parseInt(clean.slice(3, 5), 16);
  const b = parseInt(clean.slice(5, 7), 16);

  const luma = 0.299 * r + 0.587 * g + 0.114 * b;
  const satScale = 1 + dSat;
  const rs = luma + (r - luma) * satScale + dL;
  const gs = luma + (g - luma) * satScale + dL;
  const bs = luma + (b - luma) * satScale + dL;

  return `#${toHexByte(rs)}${toHexByte(gs)}${toHexByte(bs)}`;
}

function normalizeHex(hex: string): string {
  return /^#[0-9A-Fa-f]{6}$/.test(hex) ? hex.toUpperCase() : '#A91124';
}

interface BrandCaseProfile {
  caseShape: LipstickCaseShape;
  casePalette: CasePalette;
  launchYear: string;
  netWeight: string;
  dimensions: string;
  packagingDesc: string;
}

const BRAND_DEFAULT_PROFILE: Record<string, BrandCaseProfile> = {
  mac: {
    caseShape: 'bullet',
    casePalette: { capBg: '#19181A', bodyBg: '#232225', accent: '#C8C5C0', bandText: 'M·A·C' },
    launchYear: '2016年经典 / 2024年升级',
    netWeight: '3.0g - 3.5g',
    dimensions: '约 7.4 × 2.1 cm',
    packagingDesc: '经典黑色子弹头管身，银色内环搭配标志性香草气息膏体'
  },
  dior: {
    caseShape: 'heavy-square',
    casePalette: { capBg: '#151822', bodyBg: '#1B1F2E', accent: '#D6DDE6', bandText: 'CD' },
    launchYear: '2021年经典 / 2024年改版',
    netWeight: '3.5g',
    dimensions: '约 7.5 × 2.3 cm',
    packagingDesc: '标志性午夜蓝黑方管，藤格纹帽顶与银色 CD 束腰饰环'
  },
  ysl: {
    caseShape: 'square-gold',
    casePalette: { capBg: '#D4AF5A', bodyBg: '#C49A45', accent: '#1A1615', bandText: 'YSL' },
    launchYear: '2019年 - 2024年',
    netWeight: '3.8g',
    dimensions: '约 7.7 × 2.2 cm',
    packagingDesc: '圣罗兰标志性亮金镜面方管，管身浮雕 Cassandre 交织 Logo'
  },
  lancome: {
    caseShape: 'waisted-rose',
    casePalette: { capBg: '#181517', bodyBg: '#241F22', accent: '#D5AE64', bandText: 'LANCÔME' },
    launchYear: '2022年小蛮腰升级',
    netWeight: '3.4g',
    dimensions: '约 8.2 × 2.1 cm',
    packagingDesc: '流线型黑金「小蛮腰」按压弹盖管身，顶部金色玫瑰浮雕按扣'
  },
  armani: {
    caseShape: 'gloss-red-cap',
    casePalette: { capBg: '#B31922', bodyBg: '#E6DCD7', accent: '#C9B39B', bandText: 'ARMANI', isLiquid: true },
    launchYear: '2016年经典 / 2023年微调',
    netWeight: '6.5ml',
    dimensions: '约 11.3 × 1.8 cm',
    packagingDesc: '阿玛尼红管标志性漆红盖搭配磨砂透视瓶身与绒毛斜面刷头'
  },
  chanel: {
    caseShape: 'classic-cylinder',
    casePalette: { capBg: '#161618', bodyBg: '#1E1E21', accent: '#D7B76E', bandText: 'CHANEL' },
    launchYear: '2017年经典 / 2023年改版',
    netWeight: '3.5g',
    dimensions: '约 7.6 × 2.1 cm',
    packagingDesc: '香奈儿按压弹射黑金方圆管，顶部镌刻双 C 标志，漆面温润'
  },
  givenchy: {
    caseShape: 'leather-stud',
    casePalette: { capBg: '#1C1B1E', bodyBg: '#272529', accent: '#D0D3D8', bandText: 'GIVENCHY' },
    launchYear: '2019年经典 / 2024年升级',
    netWeight: '3.4g',
    dimensions: '约 8.1 × 2.2 cm',
    packagingDesc: '高定皮革/丝绒质感外壳，搭配双铆钉抽拉式金属内管'
  },
  esteelauder: {
    caseShape: 'square-gold',
    casePalette: { capBg: '#1A243B', bodyBg: '#D4B06A', accent: '#E8CF96', bandText: 'ESTÉE LAUDER' },
    launchYear: '2015年蓝金 / 2023年小金管',
    netWeight: '3.5g',
    dimensions: '约 7.9 × 2.2 cm',
    packagingDesc: '磁吸开合高定刻面管身，膏体切面呈现雕琢棱角'
  },
  tomford: {
    caseShape: 'heavy-square',
    casePalette: { capBg: '#2E1814', bodyBg: '#3A1F1A', accent: '#D8B467', bandText: 'TOM FORD' },
    launchYear: '2017年经典 / 2024年升级',
    netWeight: '3.0g',
    dimensions: '约 7.5 × 2.3 cm',
    packagingDesc: '深红棕黑漆配重方管，镶嵌金边框架与顶部 TF 刻印'
  },
  guerlain: {
    caseShape: 'jewel-mirror',
    casePalette: { capBg: '#C8A355', bodyBg: '#221E20', accent: '#E5CA84', bandText: 'GUERLAIN' },
    launchYear: '2018年经典 / 2024年改版',
    netWeight: '3.5g',
    dimensions: '约 8.6 × 2.5 cm',
    packagingDesc: '臻彩宝石双面补妆镜高定外壳，内配可替换式弧面膏体'
  },
  ct: {
    caseShape: 'fluted-gold',
    casePalette: { capBg: '#CFA169', bodyBg: '#D9AE78', accent: '#8C1D35', bandText: 'CT' },
    launchYear: '2015年 - 2024年',
    netWeight: '3.5g',
    dimensions: '约 7.6 × 2.1 cm',
    packagingDesc: '玫瑰金竖条纹复古圆柱管，独特斜方头膏体方便勾勒唇峰'
  },
  nars: {
    caseShape: 'heavy-square',
    casePalette: { capBg: '#1D1C1E', bodyBg: '#232225', accent: '#D8D4D0', bandText: 'NARS' },
    launchYear: '2016年 - 2024年',
    netWeight: '4.2g',
    dimensions: '约 7.5 × 2.1 cm',
    packagingDesc: '经典黑哑光磨砂磁吸方管，极简白色 NARS 浮雕字样'
  },
  romand: {
    caseShape: 'gloss-clear',
    casePalette: { capBg: '#E69AA2', bodyBg: '#F6E5E6', accent: '#B85A64', bandText: 'rom&nd', isLiquid: true },
    launchYear: '2019年1.0 / 2024年2.0',
    netWeight: '3.5g - 5.5g',
    dimensions: '约 10.4 × 1.7 cm',
    packagingDesc: '透明感渐变糖浆管身搭配同色系圆盖，内置斜面毛绒刷头'
  },
  shuuemura: {
    caseShape: 'heavy-square',
    casePalette: { capBg: '#161618', bodyBg: '#1E1E22', accent: '#C5222E', bandText: 'shu uemura' },
    launchYear: '2019年 - 2023年绢感',
    netWeight: '3.0g',
    dimensions: '约 7.7 × 2.1 cm',
    packagingDesc: '招牌日式黑方管「小黑方」，磁吸方盖与流线侧窗设计'
  },
  intoyou: {
    caseShape: 'lip-mud',
    casePalette: { capBg: '#D8CFC8', bodyBg: '#EFE7E1', accent: '#7D3C36', bandText: 'INTO YOU', isLiquid: true },
    launchYear: '2020年初代 / 2024年升级',
    netWeight: '2.0g',
    dimensions: '约 8.4 × 1.9 cm',
    packagingDesc: '磨砂裸色软管唇泥瓶身，搭配高密微绒唇泥挖棒刷头'
  },
  '3ce': {
    caseShape: 'gloss-clear',
    casePalette: { capBg: '#A6463D', bodyBg: '#C46C61', accent: '#F2E5DF', bandText: '3CE', isLiquid: true },
    launchYear: '2018年 - 2023年',
    netWeight: '4.0g',
    dimensions: '约 10.8 × 1.7 cm',
    packagingDesc: '哑光同色系圆柱长管，标志性极简 3CE 三角徽标'
  },
  bobbibrown: {
    caseShape: 'classic-cylinder',
    casePalette: { capBg: '#1C1B1A', bodyBg: '#C9A457', accent: '#EAE0D2', bandText: 'BOBBI BROWN' },
    launchYear: '2017年 - 2024年',
    netWeight: '3.4g',
    dimensions: '约 7.6 × 2.1 cm',
    packagingDesc: '黑管与金管经典圆润造型，中段透色腰环直观呼应膏体色号'
  },
  hermes: {
    caseShape: 'lacquer-block',
    casePalette: { capBg: '#F4F1EC', bodyBg: '#1E1D1D', accent: '#D2A653', bandText: 'HERMÈS' },
    launchYear: '2020年上市',
    netWeight: '3.5g',
    dimensions: '约 7.8 × 2.2 cm',
    packagingDesc: '黑白撞色漆木质感磁吸圆管，顶部镌刻爱马仕藏书章金属徽标'
  },
  prada: {
    caseShape: 'silver-tube',
    casePalette: { capBg: '#D4D6DA', bodyBg: '#BFC3C9', accent: '#1E1E20', bandText: 'PRADA' },
    launchYear: '2023年上市',
    netWeight: '3.8g',
    dimensions: '约 8.0 × 2.2 cm',
    packagingDesc: '银管质感可替换结构搭配标志性 Prada 三角切面膏体'
  },
  gucci: {
    caseShape: 'fluted-gold',
    casePalette: { capBg: '#D7B362', bodyBg: '#C9A250', accent: '#23201E', bandText: 'GUCCI' },
    launchYear: '2019年上市',
    netWeight: '3.5g',
    dimensions: '约 7.8 × 2.2 cm',
    packagingDesc: '复古竖纹鎏金雕花外壳（或碎花瓷管），华丽巴洛克握感'
  },
  valentino: {
    caseShape: 'leather-stud',
    casePalette: { capBg: '#B81C26', bodyBg: '#A61720', accent: '#D8B66B', bandText: 'VALENTINO' },
    launchYear: '2021年上市',
    netWeight: '3.4g',
    dimensions: '约 8.2 × 2.2 cm',
    packagingDesc: '高定罗素红铆钉方管搭配可替换金色 V 标内芯'
  },
  florasis: {
    caseShape: 'fluted-gold',
    casePalette: { capBg: '#274E47', bodyBg: '#1D3B35', accent: '#D5B56E', bandText: '花西子' },
    launchYear: '2020年 - 2024年',
    netWeight: '3.5g',
    dimensions: '约 8.0 × 2.2 cm',
    packagingDesc: '东方黛绿鎏金雕花外壳，膏体采用微雕工艺呈现东方画卷'
  },
  perfectdiary: {
    caseShape: 'slim-square',
    casePalette: { capBg: '#E6D6C8', bodyBg: '#D4B26C', accent: '#3B2C28', bandText: 'PERFECT DIARY' },
    launchYear: '2020年小细跟 / 2023年仿生膜',
    netWeight: '0.8g - 3.2g',
    dimensions: '约 11.2 × 1.4 cm',
    packagingDesc: '纤细高跟鞋细管造型搭配丝绒皮革拼接握柄'
  },
  judydoll: {
    caseShape: 'gloss-clear',
    casePalette: { capBg: '#DCDFE4', bodyBg: '#F4ECEB', accent: '#B4454B', bandText: 'JUDYDOLL', isLiquid: true },
    launchYear: '2023年上市',
    netWeight: '2.0g',
    dimensions: '约 9.8 × 1.6 cm',
    packagingDesc: '极简银色金属「冰熨斗」唇头与透明水光管身'
  },
  cpb: {
    caseShape: 'heavy-square',
    casePalette: { capBg: '#161A2B', bodyBg: '#1D2238', accent: '#D4B46A', bandText: 'Clé de Peau' },
    launchYear: '2021年钻光羊绒升级',
    netWeight: '4.0g',
    dimensions: '约 8.0 × 2.2 cm',
    packagingDesc: '深海蓝金钻面切角管身，花瓣切面膏体贴合双唇弧度'
  },
  shiseido: {
    caseShape: 'slim-square',
    casePalette: { capBg: '#161517', bodyBg: '#221F23', accent: '#C61F2C', bandText: 'SHISEIDO' },
    launchYear: '2018年小黑条 / 2023年缎光',
    netWeight: '4.0g',
    dimensions: '约 9.2 × 1.6 cm',
    packagingDesc: '极简黑红一线条形磁吸细管，利落精准描绘唇缘'
  },
  patmcgrath: {
    caseShape: 'classic-cylinder',
    casePalette: { capBg: '#151417', bodyBg: '#1E1C21', accent: '#D8B15C', bandText: 'PAT McGRATH' },
    launchYear: '2017年上市',
    netWeight: '4.0g',
    dimensions: '约 7.9 × 2.3 cm',
    packagingDesc: '标志性立体金色唇印浮雕黑漆管，显色浓郁丝绒'
  },
  clarins: {
    caseShape: 'gloss-clear',
    casePalette: { capBg: '#D6B265', bodyBg: '#F4EAE4', accent: '#C89B45', bandText: 'CLARINS', isLiquid: true },
    launchYear: '2015年首发 / 2022年升级',
    netWeight: '7.0ml',
    dimensions: '约 8.8 × 2.3 cm',
    packagingDesc: '经典透明棱角方瓶配鎏金旋盖与大号海绵植萃唇油刷头'
  }
};

function inferSeriesCaseProfile(shade: CosmeticProductShade, base: BrandCaseProfile): BrandCaseProfile {
  const s = shade.series.toLowerCase();
  const brand = shade.brandId;

  if (brand === 'ysl') {
    if (s.includes('slim') || s.includes('小金条') || s.includes('小黑条')) {
      const isBlack = s.includes('velvet') || s.includes('小黑条');
      return {
        ...base,
        caseShape: 'slim-square',
        casePalette: isBlack
          ? { capBg: '#18181A', bodyBg: '#242326', accent: '#D4B05D', bandText: 'YSL' }
          : { capBg: '#D8B55E', bodyBg: '#1A1819', accent: '#E5C675', bandText: 'YSL' },
        launchYear: isBlack ? '2021年上市' : '2018年上市 / 2023年升级',
        netWeight: '2.2g',
        dimensions: '约 11.8 × 1.3 cm',
        packagingDesc: isBlack
          ? '磨砂哑光全黑细方管「小黑条」，斜面菱形膏体精准勾勒唇峰'
          : '黑金拼色方管「小金条」，修长菱形膏体贴合唇角弧度'
      };
    }
    if (s.includes('loveshine') && s.includes('oil')) {
      return {
        ...base,
        caseShape: 'gloss-clear',
        casePalette: { capBg: '#D8DCE0', bodyBg: '#F5E7EA', accent: '#B8BFC8', bandText: 'YSL', isLiquid: true },
        launchYear: '2024年上市',
        netWeight: '6.0ml',
        dimensions: '约 10.6 × 1.9 cm',
        packagingDesc: 'YSL 银管镜面水光唇油瓶身，搭配高保湿无花果精萃与大绒头'
      };
    }
    if (s.includes('tatouage') || s.includes('黑盖丝绒')) {
      return {
        ...base,
        caseShape: 'gloss-black',
        casePalette: { capBg: '#151417', bodyBg: '#EDE3E1', accent: '#D8B55E', bandText: 'YSL', isLiquid: true },
        launchYear: '2020年3月上市',
        netWeight: '6.0ml',
        dimensions: '约 10.4 × 2.0 cm',
        packagingDesc: '哑光黑方盖搭配磨砂玻璃管身与斜角绒面奶油刷头'
      };
    }
    if (s.includes('vernis') || s.includes('唇釉') || s.includes('黑管') || s.includes('唇彩')) {
      return {
        ...base,
        caseShape: 'gloss-black',
        casePalette: { capBg: '#151417', bodyBg: '#1F1D22', accent: '#D8B55E', bandText: 'YSL', isLiquid: true },
        launchYear: '2016年黑管 / 2024年The Inks复刻',
        netWeight: '5.5ml',
        dimensions: '约 10.8 × 2.1 cm',
        packagingDesc: '经典黑漆方管搭配底部金色 YSL 透色窗口与尖头刷杆'
      };
    }
    if (s.includes('莹亮纯魅') || s.includes('candy') || s.includes('银管') || s.includes('圆管')) {
      const isSilver = s.includes('candy') || s.includes('银管');
      return {
        ...base,
        caseShape: 'classic-cylinder',
        casePalette: isSilver
          ? { capBg: '#D9DCE0', bodyBg: '#C8CCD2', accent: '#1C1B1E', bandText: 'YSL' }
          : { capBg: '#D9B664', bodyBg: '#CFA852', accent: '#B82B3A', bandText: 'YSL' },
        launchYear: isSilver ? '2022年上市 / 2024年扩色' : '2014年经典 / 2024年银管延续',
        netWeight: isSilver ? '3.2g' : '4.5g',
        dimensions: '约 8.2 × 2.0 cm',
        packagingDesc: isSilver
          ? '银色圆柱精钢质感管身搭配立体镂空 YSL 腰环'
          : '金色圆管镂空 Cassandre 腰封，内嵌呼应色号指示圈'
      };
    }
  }

  if (brand === 'dior') {
    if (s.includes('glow oil') || s.includes('润唇油')) {
      return {
        ...base,
        caseShape: 'gloss-clear',
        casePalette: { capBg: '#D6D9DF', bodyBg: '#F8E3E8', accent: '#C6CAD2', bandText: 'Dior', isLiquid: true },
        launchYear: '2020年1月上市',
        netWeight: '6.0ml',
        dimensions: '约 8.2 × 2.1 cm',
        packagingDesc: '标志性透明方柱唇油管搭配银色浮雕 DIOR 盖帽与胖头棉棒刷头'
      };
    }
    if (s.includes('maximizer') || s.includes('丰唇蜜')) {
      return {
        ...base,
        caseShape: 'gloss-clear',
        casePalette: { capBg: '#D8DBE0', bodyBg: '#F7E6EA', accent: '#C9CDD4', bandText: 'Dior', isLiquid: true },
        launchYear: '2023年90%天然成分升级',
        netWeight: '6.0ml',
        dimensions: '约 10.2 × 1.8 cm',
        packagingDesc: '晶透长方唇蜜管身嵌银色浮雕 DIOR 字母，含樱桃油与透明质酸'
      };
    }
    if (s.includes('lip tint') || s.includes('lip tattoo') || s.includes('染唇')) {
      return {
        ...base,
        caseShape: 'gloss-clear',
        casePalette: { capBg: '#D8DBE0', bodyBg: '#EEDCD9', accent: '#B8BDC6', bandText: 'Dior', isLiquid: true },
        launchYear: '2022年零沾染新配方改版',
        netWeight: '5.0ml',
        dimensions: '约 9.8 × 1.8 cm',
        packagingDesc: '磨砂同色系方管搭配银色圆珠顶盖，12H轻透水染不易沾杯'
      };
    }
    if (s.includes('forever liquid') || s.includes('锁色唇釉')) {
      return {
        ...base,
        caseShape: 'gloss-black',
        casePalette: { capBg: '#161A26', bodyBg: '#EADAD8', accent: '#D6DDE6', bandText: 'CD', isLiquid: true },
        launchYear: '2021年上市',
        netWeight: '6.0ml',
        dimensions: '约 10.6 × 1.8 cm',
        packagingDesc: '烈艳蓝金标志性午夜蓝盖配磨砂透色管身，超薄锁色不沾杯'
      };
    }
    if (s.includes('addict') || s.includes('漆光') || s.includes('润唇') || s.includes('lip glow')) {
      const isLiquid = shade.finish === 'gloss';
      return {
        ...base,
        caseShape: isLiquid ? 'gloss-clear' : 'classic-cylinder',
        casePalette: {
          capBg: '#F4C6CF',
          bodyBg: '#F9E4E8',
          accent: '#D5D8DC',
          bandText: 'Dior',
          isLiquid
        },
        launchYear: '2021年经典 / 2025年48H升级',
        netWeight: isLiquid ? '6ml' : '3.2g',
        dimensions: '约 7.8 × 2.0 cm',
        packagingDesc: '标志性樱花粉半透棱镜外壳，顶部银色小圆珠提手'
      };
    }
  }

  if (brand === 'mac') {
    if (s.includes('powder kiss liquid') || s.includes('柔雾唇泥')) {
      return {
        ...base,
        caseShape: 'lip-mud',
        casePalette: { capBg: '#222125', bodyBg: '#EAE0DD', accent: '#9B969A', bandText: 'M·A·C', isLiquid: true },
        launchYear: '2020年8月上市',
        netWeight: '5.0ml',
        dimensions: '约 9.6 × 1.9 cm',
        packagingDesc: '磨砂哑光黑子弹盖配半透雾面瓶身与沙漏型软绒唇泥刷头'
      };
    }
    if (s.includes('locked kiss ink') || s.includes('锁色持妆')) {
      return {
        ...base,
        caseShape: 'gloss-black',
        casePalette: { capBg: '#141416', bodyBg: '#E6DAD8', accent: '#C8C5C0', bandText: 'M·A·C', isLiquid: true },
        launchYear: '2023年上市',
        netWeight: '4.0ml',
        dimensions: '约 10.2 × 1.7 cm',
        packagingDesc: '金属银黑锁色细管搭配精准尖头锁色刷头，24H防水抗沾杯'
      };
    }
    if (s.includes('powder kiss') || s.includes('尤雾弹')) {
      return {
        ...base,
        caseShape: 'bullet',
        casePalette: { capBg: '#27262A', bodyBg: '#323035', accent: '#9B969A', bandText: 'M·A·C' },
        launchYear: '2018年初代 / 2023年柔滑升级',
        netWeight: '3.0g',
        dimensions: '约 7.4 × 2.1 cm',
        packagingDesc: '丝滑磨砂哑光黑子弹头管身，手感如柔雾羊绒般细腻'
      };
    }
    if (s.includes('lustreglass') || s.includes('水漾') || s.includes('glow play')) {
      return {
        ...base,
        caseShape: 'bullet',
        casePalette: { capBg: '#141416', bodyBg: '#1C1C20', accent: '#E2E4E8', bandText: 'M·A·C' },
        launchYear: '2021年水漾升级',
        netWeight: '3.0g',
        dimensions: '约 7.4 × 2.1 cm',
        packagingDesc: '亮面烤漆黑子弹头搭配冷银内环，富含荷荷巴与覆盆子籽油'
      };
    }
    if (s.includes('lipglass') || s.includes('唇蜜')) {
      return {
        ...base,
        caseShape: 'gloss-clear',
        casePalette: { capBg: '#19181A', bodyBg: '#F2E7E6', accent: '#D0D2D6', bandText: 'M·A·C', isLiquid: true },
        launchYear: '经典透明玻璃管',
        netWeight: '3.1ml',
        dimensions: '约 9.8 × 1.6 cm',
        packagingDesc: '晶莹透明圆柱唇蜜管配纯黑旋盖与海绵植绒刷头'
      };
    }
  }

  if (brand === 'armani') {
    if (s.includes('lip power') || s.includes('权力细管')) {
      return {
        ...base,
        caseShape: 'slim-square',
        casePalette: { capBg: '#B81B25', bodyBg: '#1A191B', accent: '#D8D6D2', bandText: 'ARMANI' },
        launchYear: '2021年上市',
        netWeight: '3.1g',
        dimensions: '约 11.4 × 1.5 cm',
        packagingDesc: '红黑撞色细管「权力细管」，水滴形切面膏体贴合唇弓'
      };
    }
    if (s.includes('ecstasy') || s.includes('黑管')) {
      return {
        ...base,
        caseShape: 'gloss-black',
        casePalette: { capBg: '#171618', bodyBg: '#232024', accent: '#D6D8DC', bandText: 'ARMANI', isLiquid: true },
        launchYear: '2016年经典漆光黑管',
        netWeight: '6.0ml',
        dimensions: '约 11.1 × 1.8 cm',
        packagingDesc: '亮黑弧形盖搭配玻璃漆光渐变瓶身，成膜如镜面琉璃'
      };
    }
  }

  if (brand === 'chanel') {
    if (s.includes('duo ultra tenue') || s.includes('双头持色')) {
      return {
        ...base,
        caseShape: 'gloss-black',
        casePalette: { capBg: '#151517', bodyBg: '#F0E4E1', accent: '#D8B86A', bandText: 'CHANEL', isLiquid: true },
        launchYear: '2016年首发 / 2021-2024年持续扩色',
        netWeight: '8.0ml（4.5ml显色+3.5ml透明镜光）',
        dimensions: '约 12.6 × 1.5 cm',
        packagingDesc: '标志性双头设计：一端高饱和持色哑光液，另一端锁色透明玻璃唇蜜'
      };
    }
    if (s.includes('coco gloss') || s.includes('水亮唇蜜')) {
      return {
        ...base,
        caseShape: 'gloss-clear',
        casePalette: { capBg: '#161618', bodyBg: '#F4E7E8', accent: '#D7B76E', bandText: 'CHANEL', isLiquid: true },
        launchYear: '2017年春季上市',
        netWeight: '5.5g',
        dimensions: '约 9.8 × 1.7 cm',
        packagingDesc: '黑盖透明长方唇蜜管身，蚕茧型柔软刷头打造水润嘟嘟唇'
      };
    }
    if (s.includes('coco baume') || s.includes('白管')) {
      return {
        ...base,
        caseShape: 'classic-cylinder',
        casePalette: { capBg: '#F5F2EE', bodyBg: '#FAF8F5', accent: '#D5B56A', bandText: 'CHANEL' },
        launchYear: '2022年1月上市',
        netWeight: '3.0g',
        dimensions: '约 7.5 × 2.1 cm',
        packagingDesc: '香奈儿标志性象牙白金管「白管润唇膏」，含橄榄精萃可叠涂显色'
      };
    }
    if (s.includes('ink') || s.includes('laque') || s.includes('唇釉')) {
      return {
        ...base,
        caseShape: 'gloss-black',
        casePalette: { capBg: '#151517', bodyBg: '#242126', accent: '#D8B86A', bandText: 'CHANEL', isLiquid: true },
        launchYear: '2016年磨砂 / 2023年漆光持色',
        netWeight: '5.5ml - 6.0ml',
        dimensions: '约 8.5 × 2.0 cm',
        packagingDesc: '黑盖磨砂/渐变方瓶设计，兼顾轻盈成膜与高持妆度'
      };
    }
  }

  if (brand === 'tomford') {
    if (s.includes('liquid patent') || s.includes('漆光唇釉')) {
      return {
        ...base,
        caseShape: 'gloss-black',
        casePalette: { capBg: '#2A1614', bodyBg: '#3C1E1B', accent: '#D8B467', bandText: 'TOM FORD', isLiquid: true },
        launchYear: '2018年上市',
        netWeight: '2.7ml (0.09 fl. oz.)',
        dimensions: '约 9.4 × 1.8 cm',
        packagingDesc: 'TF 标志性黑金方管按压/旋转细管漆光唇釉，高度浓缩镜面显色'
      };
    }
    if (s.includes('lip lacquer luxe') || s.includes('黑金')) {
      return {
        ...base,
        caseShape: 'gloss-black',
        casePalette: { capBg: '#2E1814', bodyBg: '#3A1F1A', accent: '#D8B467', bandText: 'TOM FORD', isLiquid: true },
        launchYear: '2019年2月上市',
        netWeight: '6.0ml',
        dimensions: '约 10.6 × 1.9 cm',
        packagingDesc: 'TF 黑金奢华方管唇釉，金框棱角瓶身搭配绒面斜头刷'
      };
    }
    if (s.includes('gloss luxe') || s.includes('唇蜜')) {
      return {
        ...base,
        caseShape: 'gloss-clear',
        casePalette: { capBg: '#2E1814', bodyBg: '#EFE3DF', accent: '#D8B467', bandText: 'TOM FORD', isLiquid: true },
        launchYear: '2020年上市',
        netWeight: '5.5ml',
        dimensions: '约 10.4 × 1.9 cm',
        packagingDesc: '黑金方盖配晶透水晶方瓶，富含鳄梨油与橄榄油镜光护唇'
      };
    }
  }

  if (brand === 'givenchy') {
    if (s.includes('cream velvet') || s.includes('丝绒唇霜')) {
      return {
        ...base,
        caseShape: 'lip-mud',
        casePalette: { capBg: '#19181B', bodyBg: '#EFE5E3', accent: '#D0D3D8', bandText: 'GIVENCHY', isLiquid: true },
        launchYear: '2023年上市',
        netWeight: '6.5ml',
        dimensions: '约 10.2 × 1.9 cm',
        packagingDesc: '高定黑色小羊皮顶盖配磨砂玻璃管身，乳霜慕斯质地丝绒唇霜'
      };
    }
    if (s.includes('rose perfecto liquid') || s.includes('液态润唇')) {
      return {
        ...base,
        caseShape: 'gloss-clear',
        casePalette: { capBg: '#D89AA6', bodyBg: '#F6E7EA', accent: '#D6D8DC', bandText: 'GIVENCHY', isLiquid: true },
        launchYear: '2021年上市',
        netWeight: '6.0ml',
        dimensions: '约 10.0 × 1.8 cm',
        packagingDesc: '樱花粉高定皮盖搭配大理石纹乳霜透明瓶身，润泽水光护唇'
      };
    }
    if (s.includes('sheer velvet') || s.includes('粉丝绒') || s.includes('rose perfecto')) {
      return {
        ...base,
        caseShape: 'velvet-suede',
        casePalette: { capBg: '#C87886', bodyBg: '#D48A97', accent: '#D6D8DC', bandText: 'GIVENCHY' },
        launchYear: '2021年上市 / 2024年仙雾升级',
        netWeight: '3.4g',
        dimensions: '约 8.1 × 2.2 cm',
        packagingDesc: '樱花粉绒面丝绒外壳配银色方铆钉，触感温润轻奢'
      };
    }
    if (s.includes('deep velvet') || s.includes('红丝绒')) {
      return {
        ...base,
        caseShape: 'velvet-suede',
        casePalette: { capBg: '#9B1B28', bodyBg: '#A61F2D', accent: '#D6D8DC', bandText: 'GIVENCHY' },
        launchYear: '2019年上市 / 2024年微调',
        netWeight: '3.4g',
        dimensions: '约 8.1 × 2.2 cm',
        packagingDesc: '高定暗红丝绒外壳配银质铆钉，极简高级雾面质感'
      };
    }
  }

  if (brand === 'nars' && (s.includes('pencil') || s.includes('唇膏笔') || s.includes('唇笔'))) {
    return {
      ...base,
      caseShape: 'crayon',
      casePalette: { capBg: '#1C1B1D', bodyBg: '#222124', accent: shade.hex, bandText: 'NARS' },
      launchYear: '2014年经典 / 2024年哑光升级',
      netWeight: '2.4g',
      dimensions: '约 11.5 × 1.1 cm',
      packagingDesc: '哑光黑经典蜡笔造型，尾端同色指示帽，便于精准描边'
    };
  }

  if (brand === 'nars' && (s.includes('air matte') || s.includes('powermatte') || s.includes('唇霜') || s.includes('唇釉'))) {
    return {
      ...base,
      caseShape: 'gloss-clear',
      casePalette: { capBg: '#1D1C1E', bodyBg: '#F0E4DF', accent: '#1D1C1E', bandText: 'NARS', isLiquid: true },
      launchYear: '2020年 - 2024年',
      netWeight: '5.5ml - 7.5ml',
      dimensions: '约 10.6 × 1.7 cm',
      packagingDesc: '磨砂雾面透色管身搭配黑盖，空气感软绒刷头'
    };
  }

  if (brand === 'lancome' && (s.includes('juicy tubes') || s.includes('果冻'))) {
    return {
      ...base,
      caseShape: 'gloss-clear',
      casePalette: { capBg: '#E6A0B2', bodyBg: '#F8E6EB', accent: '#D5AE64', bandText: 'LANCÔME', isLiquid: true },
      launchYear: '2000年经典首发 / 2020年复刻回归',
      netWeight: '15.0ml',
      dimensions: '约 10.5 × 2.2 cm',
      packagingDesc: '经典挤压式透明果冻唇蜜软管，斜口直涂打造千禧玻璃水光唇'
    };
  }

  if (brand === 'lancome' && s.includes('gloss')) {
    return {
      ...base,
      caseShape: 'gloss-black',
      casePalette: { capBg: '#1A1618', bodyBg: '#2B2226', accent: '#D5AE64', bandText: 'LANCÔME', isLiquid: true },
      launchYear: '2020年 - 2023年',
      netWeight: '8ml',
      dimensions: '约 9.8 × 2.0 cm',
      packagingDesc: '漆黑方盖搭配渐层透色唇釉管身，水润玻璃成膜'
    };
  }

  if (brand === 'gucci' && (s.includes('liquide mat') || s.includes('云雾'))) {
    return {
      ...base,
      caseShape: 'lip-mud',
      casePalette: { capBg: '#D7B362', bodyBg: '#EFE5E0', accent: '#C9A250', bandText: 'GUCCI', isLiquid: true },
      launchYear: '2022年上市',
      netWeight: '6.5ml',
      dimensions: '约 10.8 × 1.8 cm',
      packagingDesc: '复古竖纹金盖配磨砂透色长管，上唇由乳霜转为轻盈云雾粉感'
    };
  }

  if (brand === 'guerlain' && (s.includes('bee glow oil') || s.includes('润唇油'))) {
    return {
      ...base,
      caseShape: 'gloss-clear',
      casePalette: { capBg: '#D4B062', bodyBg: '#F6E8DE', accent: '#E5CA84', bandText: 'GUERLAIN', isLiquid: true },
      launchYear: '2024年初首发',
      netWeight: '9.5ml',
      dimensions: '约 9.2 × 2.2 cm',
      packagingDesc: '金色立体蜂巢盖帽配晶透蜂蜜玻璃瓶，92%天然蜂蜜植萃唇油'
    };
  }

  if (brand === 'clarins') {
    if (s.includes('water lip stain') || s.includes('染唇露')) {
      return {
        ...base,
        caseShape: 'gloss-clear',
        casePalette: { capBg: '#FFFFFF', bodyBg: '#F3E3E6', accent: '#C42B3A', bandText: 'CLARINS', isLiquid: true },
        launchYear: '2018年上市',
        netWeight: '7.0ml',
        dimensions: '约 9.6 × 1.7 cm',
        packagingDesc: '极简白盖透明染唇露管配毛笔水染刷头，轻盈水感抗接吻不掉色'
      };
    }
    return {
      ...base,
      caseShape: 'gloss-clear',
      casePalette: { capBg: '#D6B265', bodyBg: '#F4EAE4', accent: '#C89B45', bandText: 'CLARINS', isLiquid: true },
      launchYear: '2015年首发 / 2022年升级',
      netWeight: '7.0ml',
      dimensions: '约 8.8 × 2.3 cm',
      packagingDesc: '娇韵诗经典透明棱角唇油方瓶配鎏金旋盖与饱满大绒毛刷头'
    };
  }

  if (brand === 'benefit' && (s.includes('tint') || s.includes('染唇'))) {
    return {
      ...base,
      caseShape: 'gloss-clear',
      casePalette: { capBg: '#C83B52', bodyBg: '#F5E4E7', accent: '#D8B66B', bandText: 'benefit', isLiquid: true },
      launchYear: '1976年传奇首发',
      netWeight: '6.0ml',
      dimensions: '约 7.2 × 2.1 cm',
      packagingDesc: '贝玲妃经典指甲油造型透明小玻璃瓶，唇颊两用清透水染妆效'
    };
  }

  if (brand === 'rarebeauty' && s.includes('oil')) {
    return {
      ...base,
      caseShape: 'gloss-clear',
      casePalette: { capBg: '#D8B7A6', bodyBg: '#F2E4E1', accent: '#C49A8A', bandText: 'Rare Beauty', isLiquid: true },
      launchYear: '2023年4月首发',
      netWeight: '3.0ml',
      dimensions: '约 9.8 × 1.8 cm',
      packagingDesc: '莫兰迪裸粉圆球顶盖配透色管身，凝胶转水油质地兼具轻度染唇'
    };
  }

  if (brand === 'fenty' && s.includes('gloss bomb')) {
    return {
      ...base,
      caseShape: 'gloss-clear',
      casePalette: { capBg: '#D7C4BC', bodyBg: '#F3E5E1', accent: '#C8A596', bandText: 'FENTY BEAUTY', isLiquid: true },
      launchYear: '2017年9月首发',
      netWeight: '9.0ml',
      dimensions: '约 10.6 × 2.1 cm',
      packagingDesc: '标志性五边形棱面透明唇蜜管，超大号 XXL 柔软刷头一刷丰唇'
    };
  }

  if (brand === 'clinique' && s.includes('almost lipstick')) {
    return {
      ...base,
      caseShape: 'slim-square',
      casePalette: { capBg: '#CFD4DA', bodyBg: '#DCE0E5', accent: '#5A222C', bandText: 'CLINIQUE' },
      launchYear: '1971年经典首发',
      netWeight: '1.9g',
      dimensions: '约 10.4 × 1.1 cm',
      packagingDesc: '经典极简银色细长金属管身，标志性透感润唇质地「黑蜂蜜」'
    };
  }

  if (brand === 'prada' && (s.includes('balm') || s.includes('润唇'))) {
    return {
      ...base,
      caseShape: 'silver-tube',
      casePalette: { capBg: '#D4D6DA', bodyBg: '#C4C8CE', accent: '#8CC49E', bandText: 'PRADA' },
      launchYear: '2023年底首发',
      netWeight: '3.8g',
      dimensions: '约 8.0 × 2.2 cm',
      packagingDesc: '拉丝银质磁吸可替换管身，标志性三角形切面润唇膏体'
    };
  }

  if (brand === 'valentino' && s.includes('liquirosso')) {
    return {
      ...base,
      caseShape: 'lip-mud',
      casePalette: { capBg: '#B81C26', bodyBg: '#EFE3E1', accent: '#D8B66B', bandText: 'VALENTINO', isLiquid: true },
      launchYear: '2022年上市',
      netWeight: '6.5ml',
      dimensions: '约 10.5 × 1.9 cm',
      packagingDesc: '罗素红高定顶盖配磨砂透视瓶身，唇颊两用丝绒雾面慕斯质地'
    };
  }

  if (brand === 'nars' && (s.includes('afterglow') || s.includes('润唇'))) {
    return {
      ...base,
      caseShape: 'heavy-square',
      casePalette: { capBg: '#D9949E', bodyBg: '#E4ABB3', accent: '#FFFFFF', bandText: 'NARS' },
      launchYear: '2018年上市',
      netWeight: '3.0g',
      dimensions: '约 7.5 × 2.1 cm',
      packagingDesc: '金属质感珠光方管，蕴含大溪地栀子花油与天然抗氧化润泽成分'
    };
  }

  if (brand === 'hermes' && (s.includes('hermèsistible') || s.includes('唇油'))) {
    return {
      ...base,
      caseShape: 'gloss-clear',
      casePalette: { capBg: '#F4F1EC', bodyBg: '#F5E7E3', accent: '#D2A653', bandText: 'HERMÈS', isLiquid: true },
      launchYear: '2022年4月首发',
      netWeight: '8.5ml',
      dimensions: '约 9.8 × 2.0 cm',
      packagingDesc: '爱马仕圆润透明玻璃唇油瓶配标志性撞色漆盖，97%天然果香护理油'
    };
  }

  if (brand === 'ct' && (s.includes('lip bath') || s.includes('唇蜜'))) {
    return {
      ...base,
      caseShape: 'gloss-clear',
      casePalette: { capBg: '#CFA169', bodyBg: '#F4E5E5', accent: '#8C1D35', bandText: 'CT', isLiquid: true },
      launchYear: '2018年上市',
      netWeight: '7.9ml',
      dimensions: '约 10.2 × 1.9 cm',
      packagingDesc: '玫瑰金竖条纹顶盖配透明方管，爱心形刷头蕴含海洋胶原丰唇精萃'
    };
  }

  if (
    shade.finish === 'gloss' ||
    s.includes('唇釉') ||
    s.includes('tint') ||
    s.includes('gloss') ||
    s.includes('lacquer')
  ) {
    return {
      ...base,
      caseShape: 'gloss-clear',
      casePalette: { ...base.casePalette, isLiquid: true },
      netWeight: base.netWeight.includes('ml') ? base.netWeight : '4.5ml',
      dimensions: '约 10.2 × 1.7 cm'
    };
  }

  return base;
}

function buildCuratedEditions(shade: CosmeticProductShade): LipstickEditionVariant[] | null {
  const brand = shade.brandId;
  const code = shade.code.trim();
  const series = shade.series;
  const baseHex = normalizeHex(shade.hex);

  // 1. MAC 子弹头系列 (Matte / Retro Matte / MACximal)
  if (
    brand === 'mac' &&
    (series.includes('Retro Matte') ||
      series.includes('Matte 子弹头') ||
      series.includes('MACXIMAL') ||
      ['707', '602', '646', '617', '612', '603', '607'].includes(code))
  ) {
    const newHex = shiftHex(baseHex, 6, -0.02);
    const oldHex = shiftHex(baseHex, -5, 0.03);
    return [
      {
        id: 'mac-2024-macximal',
        tag: '2024年新版 · MACximal大子弹头',
        shortTag: '2024新版',
        kind: 'new',
        releaseDate: '2024年3月上市',
        netWeight: '3.5g（增容加量）',
        dimensions: '约 7.6 × 2.2 cm',
        packagingDesc: '磨砂哑光质感大子弹头，内含 M·A·C 立体浮雕膏体与环保再生外壳',
        changeSummary:
          '2024年全线升级为 Silky Matte 丝缎柔雾配方，添加有机乳木果油与可可脂，不再拔干卡纹；显色略微清透灵动，上唇顺滑度与12小时持妆明显提升。',
        hex: newHex,
        finish: 'velvet',
        glossOverride: 0.14,
        creaseRetention: 0.78,
        caseTheme: 'upgraded-new'
      },
      {
        id: 'mac-2016-classic',
        tag: '2016年旧版 · 经典哑光小黑管',
        shortTag: '2016旧版',
        kind: 'old',
        releaseDate: '2016年经典版本',
        netWeight: '3.0g',
        dimensions: '约 7.1 × 2.1 cm',
        packagingDesc: '经典微光泽小黑子弹头，无膏体浮雕压纹，纯正欧美复古硬核雾面',
        changeSummary:
          '初代纯哑光 / Retro Matte 配方，几乎零反光、饱和度更浓沉厚实；质地偏硬偏干但雾面绒感最极致，适合追求全哑零光泽妆效的唇部。',
        hex: oldHex,
        finish: 'matte',
        glossOverride: 0.04,
        creaseRetention: 0.92,
        caseTheme: 'classic-old'
      },
      {
        id: 'mac-2024-holiday',
        tag: '2024年圣诞限定版 · 鎏金星光壳',
        shortTag: '2024圣诞限定',
        kind: 'limited',
        releaseDate: '2024年11月圣诞限定',
        netWeight: '3.5g',
        dimensions: '约 7.6 × 2.2 cm',
        packagingDesc: '圣诞限定金箔鎏金子弹头外壳配黑色徽标环，礼盒收藏规格',
        changeSummary:
          '内芯采用 2024 MACximal 丝滑柔雾同源配方，仅外壳升级为圣诞鎏金星钻限量管身，兼具收藏与节日送礼仪式感。',
        hex: newHex,
        finish: 'velvet',
        glossOverride: 0.14,
        creaseRetention: 0.78,
        caseTheme: 'holiday-gold'
      }
    ];
  }

  // MAC Powder Kiss 尤雾弹（仅限固体子弹头，排除液态柔雾唇泥）
  if (brand === 'mac' && series.includes('Powder Kiss') && !series.includes('Liquid') && !series.includes('唇泥')) {
    return [
      {
        id: 'mac-pk-2023-new',
        tag: '2023年新版 · 柔滑升级尤雾弹',
        shortTag: '2023新版',
        kind: 'new',
        releaseDate: '2023年升级版',
        netWeight: '3.0g',
        dimensions: '约 7.4 × 2.1 cm',
        packagingDesc: '天鹅绒磨砂黑子弹头外壳，柔焦护唇微粒更细腻',
        changeSummary:
          '改善了初代尤雾弹容易起皮搓泥的问题，膏体更软糯云朵感，低饱和雾面晕染边界更自然。',
        hex: shiftHex(baseHex, 4, 0),
        finish: 'velvet',
        glossOverride: 0.1,
        creaseRetention: 0.72,
        caseTheme: 'upgraded-new'
      },
      {
        id: 'mac-pk-2018-old',
        tag: '2018年旧版 · 初代磨砂尤雾弹',
        shortTag: '2018旧版',
        kind: 'old',
        releaseDate: '2018年10月初代上市',
        netWeight: '3.0g',
        dimensions: '约 7.4 × 2.1 cm',
        packagingDesc: '初代雾面磨砂黑壳，轻薄粉雾质感',
        changeSummary:
          '初代干粉柔雾感更强，厚涂显色略微更深一度，晕染咬唇极具柔雾朦胧氛围。',
        hex: shiftHex(baseHex, -4, 0.02),
        finish: 'matte',
        glossOverride: 0.05,
        creaseRetention: 0.85,
        caseTheme: 'classic-old'
      },
      {
        id: 'mac-pk-2024-valentine',
        tag: '2024年情人节限定版 · 粉雾心意壳',
        shortTag: '2024情人节限定',
        kind: 'limited',
        releaseDate: '2024年2月情人节限定',
        netWeight: '3.0g',
        dimensions: '约 7.4 × 2.1 cm',
        packagingDesc: '柔雾裸粉漆面限定外壳，管身印刻爱心浮雕',
        changeSummary: '情人节限量浪漫包装，内芯为柔滑尤雾弹经典显白调色。',
        hex: baseHex,
        finish: 'velvet',
        caseTheme: 'valentine-pink'
      }
    ];
  }

  // 2. Dior 烈艳蓝金 (999 / 720 / 772 / 840 / 100，排除液态锁色唇釉)
  if (
    brand === 'dior' &&
    series.includes('Rouge Dior') &&
    !series.includes('Liquid') &&
    !series.includes('唇釉')
  ) {
    const newHex = shiftHex(baseHex, 3, 0.02);
    const oldHex = shiftHex(baseHex, -4, 0);
    return [
      {
        id: 'dior-2024-magnetic',
        tag: '2024年新版 · 烈艳蓝金磁吸版',
        shortTag: '2024新版',
        kind: 'new',
        releaseDate: '2024年1月重磅改版',
        netWeight: '3.5g（支持替换芯）',
        dimensions: '约 7.5 × 2.3 cm',
        packagingDesc: '全新磁吸式午夜蓝黑管，银色 CD 腰带环绕，膏体雕刻高定面料压纹',
        changeSummary:
          '2024年改版升级磁吸开合与环保可替换芯结构，蕴含双倍芍药与石榴花护唇精华，上嘴更轻盈润泽、细纹修饰感更好。',
        hex: newHex,
        finish: shade.finish,
        glossOverride: shade.finish === 'matte' ? 0.09 : undefined,
        creaseRetention: 0.76,
        caseTheme: 'upgraded-new'
      },
      {
        id: 'dior-2021-classic',
        tag: '2021年旧版 · 经典卡扣蓝金管',
        shortTag: '2021旧版',
        kind: 'old',
        releaseDate: '2021年经典版本',
        netWeight: '3.5g',
        dimensions: '约 7.3 × 2.2 cm',
        packagingDesc: '传统拔插卡扣式深蓝管，藤格纹金属银环腰封',
        changeSummary:
          '老版卡扣结构，哑光与丝绒版略显厚实浓墨、颜色饱和度微深，保留传统法式高级感。',
        hex: oldHex,
        finish: shade.finish === 'velvet' ? 'matte' : shade.finish,
        glossOverride: 0.05,
        creaseRetention: 0.88,
        caseTheme: 'classic-old'
      },
      {
        id: 'dior-2024-holiday',
        tag: '2024年圣诞限定版 · 凡尔赛鎏金壳',
        shortTag: '2024圣诞限定',
        kind: 'limited',
        releaseDate: '2024年11月圣诞限定',
        netWeight: '3.5g',
        dimensions: '约 7.5 × 2.3 cm',
        packagingDesc: '金色凡尔赛太阳神浮雕高定限定外壳，膏体刻有皇家宫廷图腾',
        changeSummary: '2024冬日圣诞高定全金外壳，采用新版花萃护唇同款经典色号膏体。',
        hex: newHex,
        finish: shade.finish,
        caseTheme: 'holiday-gold'
      }
    ];
  }

  // Dior 001 / 012 变色润唇膏（排除唇油与纯丰唇蜜系列）
  if (
    brand === 'dior' &&
    (series.includes('Lip Glow') || series.includes('润唇')) &&
    !series.includes('Oil') &&
    !series.includes('唇油') &&
    !series.includes('Dior Addict Lip Maximizer')
  ) {
    return [
      {
        id: 'dior-glow-2025',
        tag: '2025年新版 · 48H水润升级版',
        shortTag: '2025新版',
        kind: 'new',
        releaseDate: '2025年1月新一代上市',
        netWeight: '3.2g',
        dimensions: '约 7.8 × 2.0 cm',
        packagingDesc: '淡樱花粉晶透外壳，银色浮雕 Dior 徽标配金属珠提手',
        changeSummary:
          '2025年重磅升级 97% 天然花萃护唇配方，保湿力由 24H 延长至 48H，冷暖调 pH 显色更清透自然，减少旧版久涂泛荧光问题。',
        hex: shiftHex(baseHex, 6, -0.04),
        finish: 'sheer',
        glossOverride: 0.68,
        creaseRetention: 0.55,
        caseTheme: 'upgraded-new'
      },
      {
        id: 'dior-glow-2021',
        tag: '2021年旧版 · 24H樱桃油经典版',
        shortTag: '2021旧版',
        kind: 'old',
        releaseDate: '2021年经典版本',
        netWeight: '3.2g',
        dimensions: '约 7.8 × 2.0 cm',
        packagingDesc: '经典樱花粉半透明管身',
        changeSummary:
          '2021年樱桃油护唇版，24小时润泽，pH 温变后偏粉嫩元气感更明显。',
        hex: baseHex,
        finish: 'sheer',
        glossOverride: 0.58,
        creaseRetention: 0.65,
        caseTheme: 'classic-old'
      }
    ];
  }

  // 3. YSL 黑管唇釉 416 / 407 / 610 / 617
  if (brand === 'ysl' && (series.includes('Vernis') || series.includes('黑管'))) {
    const is407 = code === '407';
    return [
      {
        id: 'ysl-vinyl-2024',
        tag: '2024年新版 · The Inks漆亮复刻版',
        shortTag: '2024新版',
        kind: 'new',
        releaseDate: '2024年黑管漆亮复刻升级',
        netWeight: '5.5ml',
        dimensions: '约 10.8 × 2.1 cm',
        packagingDesc: '高定全黑亮漆方管配心形/金色透色视窗，升级精准刷头控量设计',
        changeSummary: is407
          ? '2024复刻新版添加晚香玉与仙人掌护唇精萃，镜面成膜更快更剔透；407 新版底色微偏清透玫瑰豆沙，灰紫感比老版柔和一丢丢。'
          : '2024复刻新版强化晚香玉锁水膜技术，玻璃镜面感更饱满持久、涂抹更易匀且不易积线。',
        hex: shiftHex(baseHex, 5, is407 ? 0.04 : 0.02),
        finish: shade.finish,
        glossOverride: 0.86,
        creaseRetention: 0.48,
        caseTheme: 'upgraded-new'
      },
      {
        id: 'ysl-vinyl-2016',
        tag: '2016年旧版 · 初代黑管唇釉',
        shortTag: '2016旧版',
        kind: 'old',
        releaseDate: '2016年初代经典版',
        netWeight: '5.5ml',
        dimensions: '约 10.6 × 2.0 cm',
        packagingDesc: '初代全黑方形漆管配侧边细长透色窗口',
        changeSummary: is407
          ? '绝版呼声极高的初代 407：灰调紫棕豆沙氛围更浓重冷冽，细闪存在感强，千人千色偏清冷干枯玫瑰。'
          : '初代经典黑管糖浆质感，遮盖力与浓郁度极高，成膜稍微偏粘但显色极浓。',
        hex: shiftHex(baseHex, -5, is407 ? -0.05 : 0),
        finish: shade.finish,
        glossOverride: 0.76,
        creaseRetention: 0.56,
        caseTheme: 'classic-old'
      },
      {
        id: 'ysl-vinyl-holiday',
        tag: '2023年圣诞限定版 · 鎏金大理石壳',
        shortTag: '2023圣诞限定',
        kind: 'limited',
        releaseDate: '2023年11月圣诞限定',
        netWeight: '5.5ml',
        dimensions: '约 10.8 × 2.1 cm',
        packagingDesc: '冰川金箔大理石纹限定顶盖搭配经典黑管瓶身',
        changeSummary: '圣诞限量高定外壳收藏版，内芯保持经典镜面成膜色调。',
        hex: baseHex,
        finish: shade.finish,
        caseTheme: 'holiday-gold'
      }
    ];
  }

  // YSL 小金条 / 小黑条（区分 2018 小金条 与 2021-2022 小黑条真实上市年份）
  if (brand === 'ysl' && (series.includes('Slim') || series.includes('小金条') || series.includes('小黑条'))) {
    const isVelvetBlack = series.includes('Velvet') || series.includes('小黑条');
    return [
      {
        id: 'ysl-slim-2023',
        tag: isVelvetBlack ? '2023年新版 · 小黑条丝绒常规版' : '2023年新版 · 柔顺升级小金条',
        shortTag: '2023新版',
        kind: 'new',
        releaseDate: isVelvetBlack ? '2023年持续在售升级批次' : '2023年柔顺配方升级',
        netWeight: '2.2g',
        dimensions: '约 11.8 × 1.3 cm',
        packagingDesc: isVelvetBlack
          ? '磨砂哑光全黑细方管「小黑条」，斜面菱形膏体顺滑贴唇'
          : '修长黑金拼色皮革哑光方管「小金条」，菱形斜切膏体方便勾勒唇峰',
        changeSummary: isVelvetBlack
          ? '小黑条主打半哑光丝绒配方，相比小金条更轻盈丝滑不拔干，显色饱和柔和。'
          : '新版降低了初代革面哑光的干涩拉扯感，微调滋润油脂比例，保持高冷雾面皮革感同时更顺滑不卡唇纹。',
        hex: shiftHex(baseHex, 3, 0),
        finish: shade.finish,
        glossOverride: isVelvetBlack ? 0.14 : 0.08,
        creaseRetention: 0.8,
        caseTheme: 'upgraded-new'
      },
      {
        id: 'ysl-slim-2018',
        tag: isVelvetBlack ? '2021年首发版 · 初代小黑条丝绒' : '2018年旧版 · 初代皮革小金条',
        shortTag: isVelvetBlack ? '2021首发版' : '2018旧版',
        kind: 'old',
        releaseDate: isVelvetBlack
          ? code === '314'
            ? '2022年3月新色首发'
            : '2021年8月系列首发'
          : '2018年9月初代上市',
        netWeight: '2.2g',
        dimensions: '约 11.8 × 1.3 cm',
        packagingDesc: isVelvetBlack ? '初代磨砂全黑细管' : '初代经典亮金盖配哑光黑底座方管',
        changeSummary: isVelvetBlack
          ? '初代小黑条半雾面丝绒质地，色彩层次浓郁沉稳。'
          : '初代极简纯哑光质地，色调略深沉锐利，持色抓唇极牢，需做好润唇打底。',
        hex: shiftHex(baseHex, -4, 0.02),
        finish: isVelvetBlack ? 'velvet' : 'matte',
        glossOverride: isVelvetBlack ? 0.1 : 0.04,
        creaseRetention: 0.88,
        caseTheme: 'classic-old'
      },
      {
        id: 'ysl-slim-valentine',
        tag: '2024年情人节限定版 · 粉金爱恋壳',
        shortTag: '2024情人节限定',
        kind: 'limited',
        releaseDate: '2024年2月情人节限定',
        netWeight: '2.2g',
        dimensions: '约 11.8 × 1.3 cm',
        packagingDesc: '粉银/粉金高定限定细管外壳，镶嵌立体爱心徽标',
        changeSummary: '情人节高定限定外观，色号延续经典不羁复古显白调性。',
        hex: baseHex,
        finish: shade.finish,
        caseTheme: 'valentine-pink'
      }
    ];
  }

  // YSL 圆管 12 / 49 / 52 & 方管
  if (brand === 'ysl' && (series.includes('莹亮纯魅') || series.includes('纯口红') || series.includes('Rouge Pur Couture'))) {
    const isRound = series.includes('莹亮纯魅');
    return [
      {
        id: 'ysl-2024-loveshine',
        tag: isRound ? '2024年新版 · 银管润唇升级版' : '2024年新版 · 静奢80%护唇方管',
        shortTag: '2024新版',
        kind: 'new',
        releaseDate: '2024年春季大改版',
        netWeight: isRound ? '3.2g' : '3.8g',
        dimensions: isRound ? '约 8.1 × 2.0 cm' : '约 7.7 × 2.2 cm',
        packagingDesc: isRound
          ? '2024升级冷银镜面圆管，保留镂空 YSL 金属腰环'
          : '2024全新金色方形外壳，注入80%晚香玉与神经酰胺精萃',
        changeSummary: isRound
          ? '原金圆管绝版后由银管 Loveshine 接棒：无花果精萃让膏体不易软化出汗，水光透润感更轻盈通透。'
          : '2024方管重磅改版注入80%保养精华，膏体宛如丝绸缎光唇蜜，低饱和静奢调更自然服帖。',
        hex: shiftHex(baseHex, 6, -0.04),
        finish: isRound ? 'sheer' : 'satin',
        glossOverride: isRound ? 0.72 : 0.42,
        creaseRetention: 0.6,
        caseTheme: 'upgraded-new'
      },
      {
        id: 'ysl-2016-classic-gold',
        tag: isRound ? '2014年旧版 · 经典金圆管(已停产)' : '2019年旧版 · 经典缎光金方管',
        shortTag: '经典旧版',
        kind: 'old',
        releaseDate: isRound ? '2014年经典版(部分色号已停产)' : '2019年经典版',
        netWeight: isRound ? '4.5g' : '3.8g',
        dimensions: isRound ? '约 8.3 × 2.1 cm' : '约 7.7 × 2.2 cm',
        packagingDesc: isRound ? '经典全金圆管配彩色腰封（65%护唇精油）' : '经典高显色金色方管',
        changeSummary: isRound
          ? '曾火爆全网的初代金圆管「斩男色」，奶油蜜桃清香与高精油融化感，色感略微更娇嫩显色。'
          : '老版方管着色力更浓厚饱满，缎面反光感略强。',
        hex: baseHex,
        finish: shade.finish,
        caseTheme: 'classic-old'
      }
    ];
  }

  // 4. Lancôme 兰蔻 196 / 274 / 888 / 505 / 295
  if (brand === 'lancome' && series.includes("L'Absolu Rouge")) {
    const is196 = code === '196';
    const is274 = code === '274';
    return [
      {
        id: 'lancome-2022-waisted',
        tag: '2022年新版 · 丝绒小蛮腰升级版',
        shortTag: '2022新版',
        kind: 'new',
        releaseDate: '2022年全线改版小蛮腰',
        netWeight: '3.4g',
        dimensions: '约 8.2 × 2.1 cm',
        packagingDesc: '流线型黑金/粉金「小蛮腰」管身，按压顶部玫瑰浮雕一键弹开',
        changeSummary: is196
          ? '从老版黑管升级为小蛮腰雾面：添加玫瑰精萃与玻色因，196 橘调略微收敛、转为更高级浓郁的朱砂胡萝卜红棕，显白度更高。'
          : is274
          ? '小蛮腰丝绒/雾面 274 粉质更匀细腻，从水润奶茶延伸出低饱和裸调伯爵茶感，上唇哑而不干。'
          : '小蛮腰版强化玫瑰润护成分，解决了旧版冬季略微拔干问题，雾面柔焦质感更均匀。',
        hex: shiftHex(baseHex, is196 ? -3 : 2, is196 ? 0.03 : -0.02),
        finish: shade.finish === 'gloss' ? 'gloss' : 'velvet',
        glossOverride: shade.finish === 'gloss' ? 0.78 : 0.1,
        creaseRetention: 0.76,
        caseTheme: 'upgraded-new'
      },
      {
        id: 'lancome-2018-straight',
        tag: '2018年旧版 · 老版黑金直筒管',
        shortTag: '2018旧版',
        kind: 'old',
        releaseDate: '2018年经典直管版本',
        netWeight: '3.4g',
        dimensions: '约 7.9 × 2.0 cm',
        packagingDesc: '传统直筒黑漆金属管身，顶部按压弹盖设计',
        changeSummary: is196
          ? '老版 196 橘调感更明艳跳跃，哑光版偏干但胡萝卜橘红极具辨识度。'
          : '老版直管设计，膏体微硬、显色浓郁，保留早年经典色调记忆。',
        hex: shiftHex(baseHex, is196 ? 5 : -3, 0.02),
        finish: shade.finish === 'gloss' ? 'gloss' : 'matte',
        glossOverride: shade.finish === 'gloss' ? 0.74 : 0.05,
        creaseRetention: 0.88,
        caseTheme: 'classic-old'
      },
      {
        id: 'lancome-2024-qixi',
        tag: '2024年七夕限定版 · 皮革小蛮腰',
        shortTag: '2024七夕限定',
        kind: 'limited',
        releaseDate: '2024年8月七夕限定',
        netWeight: '3.4g',
        dimensions: '约 8.2 × 2.1 cm',
        packagingDesc: '高定荔枝纹小羊皮拼接小蛮腰限定外壳，配精细法式缝线与鎏金刻字',
        changeSummary: '中国七夕限定皮革高定版本，外壳质感奢华独特，膏体与小蛮腰经典色号一致。',
        hex: baseHex,
        finish: shade.finish,
        caseTheme: 'qixi-leather'
      },
      {
        id: 'lancome-2024-holiday',
        tag: '2024年圣诞限定版 · 星河鎏金壳',
        shortTag: '2024圣诞限定',
        kind: 'limited',
        releaseDate: '2024年11月圣诞限定',
        netWeight: '3.4g',
        dimensions: '约 8.2 × 2.1 cm',
        packagingDesc: '璨金星河浮雕限定外壳，膏体刻有圣诞星辰立体图腾',
        changeSummary: '圣诞星辰限定收藏款，适合冬日送礼与聚会氛围。',
        hex: baseHex,
        finish: shade.finish,
        caseTheme: 'holiday-gold'
      }
    ];
  }

  // 5. Armani 阿玛尼红管 405 / 206 / 209 / 400
  if (brand === 'armani' && series.includes('Lip Maestro')) {
    return [
      {
        id: 'armani-2023-maestro',
        tag: '2023年新版 · 臻致红管(细腻升级)',
        shortTag: '2023新版',
        kind: 'new',
        releaseDate: '2023年批次及Logo微调版',
        netWeight: '6.5ml',
        dimensions: '约 11.3 × 1.8 cm',
        packagingDesc: '标志性亮漆红盖配新工艺银环，磨砂管身粉质细腻化升级',
        changeSummary:
          '微调凝胶基底比例后粉质更细滑绵密，减少边缘积线；像 405 经典番茄红核心显白调色高度稳定，温润感更佳。',
        hex: baseHex,
        finish: 'velvet',
        glossOverride: 0.16,
        creaseRetention: 0.74,
        caseTheme: 'upgraded-new'
      },
      {
        id: 'armani-2016-maestro-old',
        tag: '2016年旧版 · 初代经典红管',
        shortTag: '2016旧版',
        kind: 'old',
        releaseDate: '2016年早期经典批次',
        netWeight: '6.5ml',
        dimensions: '约 11.3 × 1.8 cm',
        packagingDesc: '老版粗字体底标红管，经典老工艺磨砂玻璃感管身',
        changeSummary:
          '早期红管色素密度极高，405 等热门色早期批次红调微浓厚实，丝绒微光泽极具年代滤镜感。',
        hex: shiftHex(baseHex, -5, 0.04),
        finish: 'velvet',
        glossOverride: 0.12,
        creaseRetention: 0.82,
        caseTheme: 'classic-old'
      },
      {
        id: 'armani-2024-cny',
        tag: '2024年新年限定版 · 鎏金红运壳',
        shortTag: '2024新年限定',
        kind: 'limited',
        releaseDate: '2024年1月新年限定',
        netWeight: '6.5ml',
        dimensions: '约 11.3 × 1.8 cm',
        packagingDesc: '全红金属光感限定瓶盖搭配鎏金龙纹/Logo 环，节日氛围感拉满',
        changeSummary: '新年红运限定版包装，内芯保留阿玛尼红管经典丝绒质地。',
        hex: baseHex,
        finish: 'velvet',
        caseTheme: 'cny-red'
      }
    ];
  }

  // 6. Chanel 香奈儿炫亮魅力丝绒 / 印记唇釉
  if (brand === 'chanel' && (series.includes('Velvet') || series.includes('丝绒'))) {
    return [
      {
        id: 'chanel-2023-velvet',
        tag: '2023年新版 · 柔亮丝绒升级版',
        shortTag: '2023新版',
        kind: 'new',
        releaseDate: '2023年配方升级版',
        netWeight: '3.5g',
        dimensions: '约 7.6 × 2.1 cm',
        packagingDesc: '经典黑金按压弹射管，新版膏体添加霍霍巴酯与乳木果精萃',
        changeSummary:
          '2023年全新升级为「柔亮哑光」配方，大幅改善老版偏干问题，保留 58/62 高级微雾质感同时更润泽贴唇。',
        hex: shiftHex(baseHex, 4, -0.02),
        finish: 'velvet',
        glossOverride: 0.16,
        creaseRetention: 0.74,
        caseTheme: 'upgraded-new'
      },
      {
        id: 'chanel-2017-velvet-old',
        tag: '2017年旧版 · 经典哑光黑金管',
        shortTag: '2017旧版',
        kind: 'old',
        releaseDate: '2017年经典旧版',
        netWeight: '3.5g',
        dimensions: '约 7.6 × 2.1 cm',
        packagingDesc: '经典按压式亮黑金管',
        changeSummary:
          '老版质地偏干硬哑光，显色沉稳扎实、色调比新版略深一度，复古感极强。',
        hex: shiftHex(baseHex, -4, 0.02),
        finish: 'matte',
        glossOverride: 0.06,
        creaseRetention: 0.88,
        caseTheme: 'classic-old'
      },
      {
        id: 'chanel-2024-holiday',
        tag: '2024年圣诞限定版 · 鎏金镶边壳',
        shortTag: '2024圣诞限定',
        kind: 'limited',
        releaseDate: '2024年11月圣诞限定',
        netWeight: '3.5g',
        dimensions: '约 7.6 × 2.1 cm',
        packagingDesc: '黑金镶边复古高定外壳，顶部浮雕精致双 C 礼盒装',
        changeSummary: '圣诞节日限量镶金管身设计，膏体延续新版柔亮丝绒质感。',
        hex: baseHex,
        finish: 'velvet',
        caseTheme: 'holiday-gold'
      }
    ];
  }

  if (brand === 'chanel' && (series.includes('Ink') || series.includes('Laque'))) {
    return [
      {
        id: 'chanel-2023-laque',
        tag: '2023年新版 · 炫亮持色版',
        shortTag: '2023新版',
        kind: 'new',
        releaseDate: '2023年新版',
        netWeight: '5.5ml',
        dimensions: '约 8.5 × 2.0 cm',
        packagingDesc: '渐变漆光透色黑管，成膜持久防沾杯',
        changeSummary: '由初代哑光印记衍生升级，加强成膜紧致感与均匀显色度。',
        hex: shiftHex(baseHex, 4, 0),
        finish: shade.finish,
        caseTheme: 'upgraded-new'
      },
      {
        id: 'chanel-2016-ink-old',
        tag: '2016年旧版 · 磨砂印记哑光版',
        shortTag: '2016旧版',
        kind: 'old',
        releaseDate: '2016年初代磨砂瓶',
        netWeight: '6.0ml',
        dimensions: '约 8.2 × 2.0 cm',
        packagingDesc: '矮胖磨砂玻璃小方瓶配金色双 C 亮黑盖',
        changeSummary: '经典磨砂瓶印记唇釉，如墨水般轻薄染唇，色调深邃浓烈。',
        hex: shiftHex(baseHex, -5, 0.02),
        finish: 'matte',
        caseTheme: 'classic-old'
      }
    ];
  }

  // 7. Givenchy 纪梵希 N37 / 37 / N27 / 315（排除丝绒唇霜与液态润唇蜜）
  if (
    brand === 'givenchy' &&
    !series.includes('Cream Velvet') &&
    !series.includes('唇霜') &&
    !series.includes('Liquid') &&
    !series.includes('液态')
  ) {
    return [
      {
        id: 'givenchy-2024-velvet',
        tag: '2024年新版 · 仙雾绒面升级版',
        shortTag: '2024新版',
        kind: 'new',
        releaseDate: '2024年配方与防尘绒壳升级',
        netWeight: '3.4g',
        dimensions: '约 8.1 × 2.2 cm',
        packagingDesc: '优化防尘耐磨细腻红/粉绒面外壳，银质双铆钉内管',
        changeSummary:
          '添加野生芒果果仁脂的仙润配方，改善旧版红丝绒偶尔拉扯结块的现象，柔焦滤镜妆效更轻盈贴唇。',
        hex: shiftHex(baseHex, 3, 0),
        finish: 'velvet',
        glossOverride: 0.11,
        creaseRetention: 0.76,
        caseTheme: 'upgraded-new'
      },
      {
        id: 'givenchy-2019-classic',
        tag: '2019年旧版 · 经典小羊皮/初代红丝绒',
        shortTag: '2019旧版',
        kind: 'old',
        releaseDate: '2019年经典版',
        netWeight: '3.4g',
        dimensions: '约 8.0 × 2.1 cm',
        packagingDesc: '初代小羊皮 / 初代深红绒外壳',
        changeSummary:
          '初代膏体着色浓度极高且更哑光，N37 蓝调牛血气场极其强烈浓厚。',
        hex: shiftHex(baseHex, -4, 0.03),
        finish: 'matte',
        glossOverride: 0.05,
        creaseRetention: 0.88,
        caseTheme: 'classic-old'
      },
      {
        id: 'givenchy-2024-cny',
        tag: '2024年新年限定版 · 鎏金星钻壳',
        shortTag: '2024新年限定',
        kind: 'limited',
        releaseDate: '2024年新春限定',
        netWeight: '3.4g',
        dimensions: '约 8.1 × 2.2 cm',
        packagingDesc: '节日红金高定限量外壳，点缀星钻徽标',
        changeSummary: '新年限定外观，膏体延续经典复古蓝调正红显白基因。',
        hex: baseHex,
        finish: 'velvet',
        caseTheme: 'cny-red'
      }
    ];
  }

  // 8. Estée Lauder 雅诗兰黛 420 / 333 / 557 / 520
  if (brand === 'esteelauder') {
    return [
      {
        id: 'el-2023-gold',
        tag: '2023年新版 · 绝色小金管',
        shortTag: '2023新版',
        kind: 'new',
        releaseDate: '2023年全线升级小金管',
        netWeight: '3.5g',
        dimensions: '约 7.9 × 2.2 cm',
        packagingDesc: '雕塑感流光全金磁吸管身，粉质压制更细腻贴合',
        changeSummary:
          '从经典蓝金倾慕升级为小金管绝色系列：粉质更轻薄细腻，持妆不沾杯感提升，420/333 显白豆沙与干枫叶还原度高且更不拔干。',
        hex: shiftHex(baseHex, 3, 0),
        finish: shade.finish,
        glossOverride: shade.finish === 'matte' ? 0.09 : 0.34,
        creaseRetention: 0.76,
        caseTheme: 'upgraded-new'
      },
      {
        id: 'el-2015-navy',
        tag: '2015年旧版 · 经典蓝金倾慕管',
        shortTag: '2015旧版',
        kind: 'old',
        releaseDate: '2015年经典蓝金版',
        netWeight: '3.5g',
        dimensions: '约 7.6 × 2.2 cm',
        packagingDesc: '经典深海军蓝配金色腰封磁吸方圆管',
        changeSummary:
          '初代大表姐色载体！蓝金管膏体略显润厚、奶油光泽更明显，420 豆沙偏温润大气。',
        hex: shiftHex(baseHex, -3, 0.02),
        finish: 'satin',
        glossOverride: 0.42,
        creaseRetention: 0.82,
        caseTheme: 'classic-old'
      },
      {
        id: 'el-2024-qixi',
        tag: '2024年七夕限定版 · 玫瑰金雕花壳',
        shortTag: '2024七夕限定',
        kind: 'limited',
        releaseDate: '2024年8月七夕限定',
        netWeight: '3.5g',
        dimensions: '约 7.9 × 2.2 cm',
        packagingDesc: '限定玫瑰金外壳，管帽浮雕繁花与七夕情诗礼盒',
        changeSummary: '七夕限定收藏外壳，膏体采用新版小金管绝色配方。',
        hex: baseHex,
        finish: shade.finish,
        caseTheme: 'valentine-pink'
      }
    ];
  }

  // 9. Guerlain 娇兰臻彩宝石 214 / 25
  if (brand === 'guerlain' && series.includes('Rouge G')) {
    return [
      {
        id: 'guerlain-2024-rg',
        tag: '2024年新版 · 89%护唇宝石芯',
        shortTag: '2024新版',
        kind: 'new',
        releaseDate: '2024年7月新一代升级',
        netWeight: '3.5g',
        dimensions: '约 8.6 × 2.5 cm',
        packagingDesc: '全新轻量化双面补妆镜外壳（注意：2024新版外壳与老版卡扣不通用）',
        changeSummary:
          '2024大改版将护唇配方提升至 89%（白百合油+蜂蜡），16小时舒适贴肤，丝绒款更轻若无物且不卡纹。',
        hex: shiftHex(baseHex, 3, 0),
        finish: shade.finish,
        creaseRetention: 0.72,
        caseTheme: 'upgraded-new'
      },
      {
        id: 'guerlain-2018-rg',
        tag: '2018年旧版 · 初代臻彩宝石',
        shortTag: '2018旧版',
        kind: 'old',
        releaseDate: '2018年经典版',
        netWeight: '3.5g',
        dimensions: '约 8.8 × 2.6 cm',
        packagingDesc: '初代较沉手双面镜金属宝石壳（配老版卡扣膏体芯）',
        changeSummary:
          '初代宝石膏体偏丰润饱满，厚涂浓郁感强，金属外壳分量感十足。',
        hex: shiftHex(baseHex, -4, 0.02),
        finish: shade.finish,
        caseTheme: 'classic-old'
      }
    ];
  }

  // 10. Tom Ford 黑金方管 16 / 80 / 15 / 03 / 100（排除唇釉与唇蜜系列）
  if (
    brand === 'tomford' &&
    !series.includes('Lacquer') &&
    !series.includes('Gloss') &&
    !series.includes('唇釉') &&
    !series.includes('唇蜜')
  ) {
    return [
      {
        id: 'tf-2024-new',
        tag: '2024年新版 · 润泽升级黑金方管',
        shortTag: '2024新版',
        kind: 'new',
        releaseDate: '2024年升级版',
        netWeight: '3.0g',
        dimensions: '约 7.5 × 2.3 cm',
        packagingDesc: '深红棕漆面镶金边磁吸方管，顶盖刻有经典 TF 标识',
        changeSummary:
          '优化热带植物精油基底，膏体遇唇温融化延展更均匀，16/80 等经典色保留高显色同时更清透不斑驳。',
        hex: shiftHex(baseHex, 3, 0),
        finish: shade.finish,
        caseTheme: 'upgraded-new'
      },
      {
        id: 'tf-2017-old',
        tag: '2017年旧版 · 经典黑金方管',
        shortTag: '2017旧版',
        kind: 'old',
        releaseDate: '2017年经典版',
        netWeight: '3.0g',
        dimensions: '约 7.5 × 2.3 cm',
        packagingDesc: '经典初版黑金配重方管',
        changeSummary:
          '老版遮盖力极强、带有浓厚奶油香草气息，80 牛血色偏厚重浓郁。',
        hex: shiftHex(baseHex, -4, 0.02),
        finish: shade.finish,
        caseTheme: 'classic-old'
      },
      {
        id: 'tf-2024-limited',
        tag: '2024年情人节限定版 · 红漆限量壳',
        shortTag: '2024情人节限定',
        kind: 'limited',
        releaseDate: '2024年2月限定上市',
        netWeight: '3.0g',
        dimensions: '约 7.5 × 2.3 cm',
        packagingDesc: '全漆红配鎏金镶边限定方管',
        changeSummary: '2024红金限定高颜值包装，膏体与经典正装色号完全一致。',
        hex: baseHex,
        finish: shade.finish,
        caseTheme: 'cny-red'
      }
    ];
  }

  // 11. Rom&nd 果汁唇釉 2.0 改版
  if (brand === 'romand' && series.includes('Juicy Lasting Tint')) {
    return [
      {
        id: 'romand-2024-jlt2',
        tag: '2024年新版 · 果汁2.0清透水光版',
        shortTag: '2024新版2.0',
        kind: 'new',
        releaseDate: '2024年下半年 2.0 全面改版',
        netWeight: '3.5g',
        dimensions: '约 10.4 × 1.7 cm',
        packagingDesc: '全新渐变半透圆管，优化管口防漏与精准控量刷头',
        changeSummary:
          '2.0大改版告别旧版粘腻糖浆感：成膜更轻薄水润、粘腻感大幅降低；色彩更清透纯欲（对深唇覆盖度略低于1.0，适合叠加渐层）。',
        hex: shiftHex(baseHex, 8, -0.05),
        finish: 'gloss',
        intensityOverride: 0.72,
        glossOverride: 0.88,
        creaseRetention: 0.45,
        caseTheme: 'upgraded-new'
      },
      {
        id: 'romand-2019-jlt1',
        tag: '2019年旧版 · 果汁1.0经典糖浆版',
        shortTag: '2019旧版1.0',
        kind: 'old',
        releaseDate: '2019年初代 1.0 经典版',
        netWeight: '5.5g',
        dimensions: '约 10.6 × 1.8 cm',
        packagingDesc: '初代纯色圆柱外壳，刷头蘸取量较充足',
        changeSummary:
          '1.0初代容量更大（5.5g），糖浆感偏厚但遮盖深唇能力更强、色调略浓郁，久涂偶有拔干积线。',
        hex: shiftHex(baseHex, -5, 0.04),
        finish: 'gloss',
        intensityOverride: 0.86,
        glossOverride: 0.78,
        creaseRetention: 0.56,
        caseTheme: 'classic-old'
      }
    ];
  }

  // 12. Shu Uemura 植村秀小黑方
  if (brand === 'shuuemura' && series.includes('小黑方')) {
    return [
      {
        id: 'shu-2023-silk',
        tag: '2023年新版 · 绢感小黑方',
        shortTag: '2023新版',
        kind: 'new',
        releaseDate: '2023年绢感配方升级',
        netWeight: '3.0g',
        dimensions: '约 7.7 × 2.1 cm',
        packagingDesc: '磁吸黑方管搭配侧边透色窗与日式山茶花润护膏体',
        changeSummary:
          '升级日本山茶花籽油精萃，哑光而不显干燥，如高定丝绢滑过双唇，BR784/RD163 更贴合亚洲黄皮。',
        hex: shiftHex(baseHex, 2, 0),
        finish: 'velvet',
        glossOverride: 0.12,
        creaseRetention: 0.76,
        caseTheme: 'upgraded-new'
      },
      {
        id: 'shu-2019-matte',
        tag: '2019年旧版 · 经典哑光小黑方',
        shortTag: '2019旧版',
        kind: 'old',
        releaseDate: '2019年初代小黑方',
        netWeight: '3.0g',
        dimensions: '约 7.7 × 2.1 cm',
        packagingDesc: '初代小黑方全黑烤漆磁吸管',
        changeSummary: '初代偏高显色硬哑光质地，色调微深，雾面效果更利落。',
        hex: shiftHex(baseHex, -4, 0.02),
        finish: 'matte',
        glossOverride: 0.05,
        creaseRetention: 0.88,
        caseTheme: 'classic-old'
      }
    ];
  }

  // 13. Charlotte Tilbury CT Pillow Talk / Walk of No Shame（排除胶原唇蜜）
  if (brand === 'ct' && !series.includes('Lip Bath') && !series.includes('唇蜜')) {
    return [
      {
        id: 'ct-2024-regular',
        tag: '2024年常规版 · 玫瑰金竖纹管',
        shortTag: '常规经典版',
        kind: 'new',
        releaseDate: '经典持续热销款',
        netWeight: '3.5g',
        dimensions: '约 7.6 × 2.1 cm',
        packagingDesc: '复古玫瑰金竖纹管身搭配经典斜方切面膏体',
        changeSummary:
          '经典摩登雾感配方，富含兰花与胭脂树提取物，柔焦修饰唇纹同时保有温柔奶油感。',
        hex: baseHex,
        finish: shade.finish,
        caseTheme: 'default'
      },
      {
        id: 'ct-2024-valentine',
        tag: '2024年情人节限定版 · 钻石爱心壳',
        shortTag: '2024情人节限定',
        kind: 'limited',
        releaseDate: '2024年情人节限定',
        netWeight: '3.5g',
        dimensions: '约 7.6 × 2.1 cm',
        packagingDesc: '粉色宝石切面限定外壳，顶盖嵌有璀璨爱心水钻装饰',
        changeSummary: '限定高颜值收藏款外壳，膏体延续原版 Pillow Talk 经典裸玫瑰/红棕调。',
        hex: baseHex,
        finish: shade.finish,
        caseTheme: 'valentine-pink'
      }
    ];
  }

  // 14. NARS Mona / Dragon Girl / Dolce Vita / Aragon（排除 Afterglow 润唇棒）
  if (brand === 'nars' && !series.includes('Afterglow') && !series.includes('润唇')) {
    return [
      {
        id: 'nars-2024-new',
        tag: '2024年新版 · 持色柔雾升级版',
        shortTag: '2024新版',
        kind: 'new',
        releaseDate: '2023-2024年配方整合升级',
        netWeight: series.includes('Pencil') ? '2.4g' : '4.2g',
        dimensions: series.includes('Pencil') ? '约 11.5 × 1.1 cm' : '约 7.5 × 2.1 cm',
        packagingDesc: '升级质感黑哑光磁吸/环保包装，抗沾杯显色粒子更细腻',
        changeSummary:
          '新版顺滑延展度提升且不易积线，维持标志性浓郁红棕或蓝调浆果显白优势。',
        hex: shiftHex(baseHex, 3, 0),
        finish: shade.finish,
        caseTheme: 'upgraded-new'
      },
      {
        id: 'nars-2016-old',
        tag: '2016年旧版 · 初代经典版',
        shortTag: '2016旧版',
        kind: 'old',
        releaseDate: '2016年经典版',
        netWeight: series.includes('Pencil') ? '2.4g' : '4.2g',
        dimensions: series.includes('Pencil') ? '约 11.5 × 1.1 cm' : '约 7.5 × 2.1 cm',
        packagingDesc: '初代哑光橡胶感黑壳',
        changeSummary: '初代浓郁膏体色彩张力更重，质地略偏干爽厚实。',
        hex: shiftHex(baseHex, -4, 0.02),
        finish: shade.finish,
        caseTheme: 'classic-old'
      }
    ];
  }

  // 15. Into You 女主角唇泥
  if (brand === 'intoyou' && series.includes('女主角')) {
    return [
      {
        id: 'intoyou-2024-new',
        tag: '2024年新版 · 柔滑抗结块升级版',
        shortTag: '2024新版',
        kind: 'new',
        releaseDate: '2024年配方升级',
        netWeight: '2.0g',
        dimensions: '约 8.4 × 1.9 cm',
        packagingDesc: '磨砂奶油管配升级版精准硅胶微绒刷头',
        changeSummary:
          '优化泥状弹性基底，减少旧版久涂干裂和嘴角结块，哑而不干更好晕染成雾感唇妆。',
        hex: shiftHex(baseHex, 3, -0.02),
        finish: 'matte',
        glossOverride: 0.04,
        creaseRetention: 0.78,
        caseTheme: 'upgraded-new'
      },
      {
        id: 'intoyou-2020-old',
        tag: '2020年旧版 · 初代女主角唇泥',
        shortTag: '2020旧版',
        kind: 'old',
        releaseDate: '2020年初代爆款版',
        netWeight: '2.0g',
        dimensions: '约 8.4 × 1.9 cm',
        packagingDesc: '初代经典哑光圆管唇泥',
        changeSummary: '初代软泥质地遮盖力极强、色调更浓郁干爽，EM08 赤陶土色经典代表。',
        hex: shiftHex(baseHex, -4, 0.03),
        finish: 'matte',
        glossOverride: 0.02,
        creaseRetention: 0.88,
        caseTheme: 'classic-old'
      }
    ];
  }

  // 16. 3CE 丝绒唇釉 / 云朵唇釉
  if (brand === '3ce') {
    return [
      {
        id: '3ce-2023-new',
        tag: '2023年新版 · 轻薄柔雾升级版',
        shortTag: '2023新版',
        kind: 'new',
        releaseDate: '2023年升级版',
        netWeight: '4.0g',
        dimensions: '约 10.8 × 1.7 cm',
        packagingDesc: '雾面同色管身配斜角细节刷头',
        changeSummary:
          '把初代偏厚重的丝绒膏体调校得更轻薄透气，边缘晕染更呈韩系柔雾氛围感。',
        hex: shiftHex(baseHex, 4, -0.03),
        finish: 'velvet',
        caseTheme: 'upgraded-new'
      },
      {
        id: '3ce-2018-old',
        tag: '2018年旧版 · 初代丝绒唇釉',
        shortTag: '2018旧版',
        kind: 'old',
        releaseDate: '2018年经典爆款版',
        netWeight: '4.0g',
        dimensions: '约 10.8 × 1.7 cm',
        packagingDesc: '初代同色磨砂圆柱唇釉管',
        changeSummary: '初代饱和度极高、成膜偏厚实显色，Taupe/Daffodil 复古氛围浓郁。',
        hex: shiftHex(baseHex, -4, 0.03),
        finish: 'velvet',
        caseTheme: 'classic-old'
      }
    ];
  }

  return null;
}

export function hasCuratedEditions(shade: CosmeticProductShade): boolean {
  return buildCuratedEditions(shade) !== null;
}

/**
 * 经官网与美妆年鉴核验的单色号首次上市时间表（key: `${brandId}|${code}`）
 */
const VERIFIED_SHADE_LAUNCH_DATES: Record<string, string> = {
  // MAC
  'mac|707': '1999年首发（2024年3月升级MACximal）',
  'mac|602': '1990年代经典（2015年爆红 · 2024年3月改版）',
  'mac|646': '2018年常态回归（2024年3月改版）',
  'mac|617': '2012年上市（2024年3月改版）',
  'mac|612': '1987年经典首发（2024年3月改版）',
  'mac|603': '1990年代经典（2024年3月改版）',
  'mac|607': '2006年常态上市（2024年3月改版）',
  'mac|316': '2018年10月首发（尤雾弹）',
  'mac|314': '2018年10月首发（尤雾弹）',
  'mac|923': '2020年春季上市（尤雾弹新色）',
  'mac|921': '2020年春季上市（尤雾弹新色）',
  'mac|925': '2020年秋季上市（尤雾弹新色）',
  'mac|544': '2021年8月上市（水漾润泽）',
  'mac|543': '2021年8月上市（水漾润泽）',
  'mac|520': '2009年上市（2021年8月升级水漾）',
  'mac|549': '2021年8月上市（水漾润泽）',
  'mac|502': '2008年经典（2021年8月升级水漾）',
  'mac|813': '1990年代经典（2024年升级缎光）',
  'mac|108': '1990年代经典（2024年升级缎光）',
  'mac|106': '2008年经典（2024年升级缎光）',
  'mac|207': '2009年经典首发（Cremesheen润泽细闪 · 2024年停产绝版）',

  // Dior
  'dior|999V': '1953年初代传奇红唇 · 2021年1月丝绒版（2024年1月磁吸改版）',
  'dior|999M': '1953年初代传奇红唇 · 2016年9月哑光版（2024年1月磁吸改版）',
  'dior|999': '1953年初代传奇红唇（2013年定名999 · 2024年1月改版）',
  'dior|720': '2021年1月首发（2024年1月磁吸改版）',
  'dior|840': '2021年1月首发（2024年1月磁吸改版）',
  'dior|100': '2021年1月首发（2024年1月磁吸改版）',
  'dior|772': '2016年9月首发（2024年1月磁吸改版）',
  'dior|740': '2017年3月首发（魅惑漆光）',
  'dior|001': '2009年首发（2025年1月48H改版）',
  'dior|012': '2020年1月上市（2025年1月48H改版）',

  // YSL
  'ysl|21': '2018年9月首发（小金条初代）',
  'ysl|1966': '2020年秋季首发（致敬1966高定）',
  'ysl|314': '2022年3月首发（小黑条冷茶新色）',
  'ysl|302': '2021年8月首发（小黑条初代）',
  'ysl|416': '2017年秋季首发（2024年The Inks复刻）',
  'ysl|407': '2016年9月首发（2024年The Inks复刻）',
  'ysl|610': '2019年7月首发（水光唇釉）',
  'ysl|617': '2019年7月首发（水光唇釉）',
  'ysl|12': '2013年首发（2024年银管延续）',
  'ysl|49': '2016年1月上市（金圆管）',
  'ysl|52': '2013年上市（2014年星你色爆红）',

  // Lancôme
  'lancome|196': '2018年9月首发（2022年升级小蛮腰）',
  'lancome|274': '2019年春季首发（2022年升级小蛮腰）',
  'lancome|888': '2020年秋季首发（2022年升级小蛮腰）',
  'lancome|505': '2018年9月首发（2022年升级小蛮腰）',
  'lancome|295': '2021年8月首发（丝绒小蛮腰）',
  'lancome|264': '2016年9月首发（鬼怪豆沙色）',

  // Armani
  'armani|405': '2014年冬季首发（2016年常态化）',
  'armani|400': '2012年红管初代首发',
  'armani|206': '2019年10月首发（红棕系列）',
  'armani|209': '2019年10月首发（红棕系列）',
  'armani|200': '2014年上市（经典红棕）',
  'armani|415': '2019年10月首发（红棕系列）',
  'armani|208': '2020年秋季首发',
  'armani|214': '2022年春季首发（半熟奶杏）',
  'armani|524': '2020年春季上市',
  'armani|402': '2015年上市（黑管漆光）',
  'armani|302': '2015年上市（黑管漆光）',
  'armani|500': '2015年上市（黑管人鱼姬）',

  // Chanel
  'chanel|58': '2016年9月首发（2023年柔亮升级）',
  'chanel|62': '2017年春季首发（2023年柔亮升级）',
  'chanel|43': '2013年春季首发（2023年柔亮升级）',
  'chanel|42': '2013年春季首发',
  'chanel|154': '2016年9月首发（印记唇釉初代）',
  'chanel|63': '2020年10月首发（炫亮漆光唇釉）',
  'chanel|75': '2020年10月首发（炫亮漆光唇釉）',

  // Givenchy
  'givenchy|N37': '2021年8月首发（高定粉丝绒）',
  'givenchy|N27': '2021年8月首发（高定粉丝绒）',
  'givenchy|37': '2019年9月首发（红丝绒初代）',
  'givenchy|315': '2013年首发（经典小羊皮）',
  'givenchy|117': '2021年5月上市（粉丝绒润唇膏）',

  // Estée Lauder
  'esteelauder|420': '2014年3月首发（2023年升级小金管）',
  'esteelauder|333': '2018年春季首发（2023年升级小金管）',
  'esteelauder|520': '2014年3月首发（2023年升级小金管）',
  'esteelauder|557': '2020年秋季首发（2023年升级小金管）',
  'esteelauder|669': '2022年春季首发',

  // Tom Ford
  'tomford|16': '2011年首发（TF黑管初代）',
  'tomford|80': '2018年春季首发',
  'tomford|15': '2011年首发（TF黑管初代）',
  'tomford|03': '2011年首发（TF黑管初代）',
  'tomford|100': '2019年秋季上市',
  'tomford|07': '2014年秋季首发（黑管哑光）',
  'tomford|50': '2019年秋季上市',
  'tomford|24': '2020年秋季上市',
  'tomford|20': '2020年春季上市（白细管）',

  // NARS
  'nars|Mona': '2016年9月首发（惹火唇膏）',
  'nars|Rita': '2014年9月首发（惹火唇膏初代）',
  'nars|Anita': '2014年9月首发（惹火唇膏初代）',
  'nars|Dragon Girl': '2011年经典上市（丝绒唇膏笔）',
  'nars|Dolce Vita': '2010年经典上市（丝绒唇膏笔）',
  'nars|Cruella': '2005年经典上市（丝绒唇膏笔）',
  'nars|American Woman': '2017年7月首发（Powermatte）',
  'nars|Slow Ride': '2017年7月首发（Powermatte）',
  'nars|Aragon': '2020年10月首发（空气唇霜）',
  'nars|Morocco': '2020年10月首发（空气唇霜）',

  // Charlotte Tilbury
  'ct|Pillow Talk': '2017年1月唇膏首发（2014年同名唇线笔）',
  'ct|Pillow Talk Medium': '2020年2月首发',
  'ct|Walk of No Shame': '2015年首发（2020年更名）',
  'ct|Red Carpet Red': '2014年10月首发',
  'ct|Bond Girl': '2014年10月首发（现名M.I. Kiss）',
  'ct|Stoned Rose': '2014年10月首发',

  // Gucci / Hermès / Shu Uemura / Guerlain / Bobbi Brown
  'gucci|505': '2019年5月首发（Gucci彩妆重塑初代）',
  'gucci|25': '2019年5月首发（Gucci经典正红）',
  'gucci|208': '2019年5月首发',
  'hermes|64': '2020年3月首发（Rouge Hermès初代）',
  'hermes|75': '2020年3月首发',
  'hermes|85': '2020年3月首发',
  'hermes|21': '2020年3月首发',
  'hermes|33': '2020年3月首发',
  'shuuemura|AM BR784': '2019年9月首发（2023年绢感升级）',
  'shuuemura|AM RD163': '2019年1月首发（2023年绢感升级）',
  'shuuemura|AM OR570': '2019年9月首发',
  'guerlain|214': '2018年4月首发（2024年7月新配方改版）',
  'guerlain|25': '2018年4月首发（2024年7月新配方改版）',
  'bobbibrown|Cranberry': '2017年9月首发（迷恋轻吻）',
  'bobbibrown|Ruby': '2017年9月首发（迷恋轻吻）',
  'bobbibrown|Blackberry': '2017年9月首发（迷恋轻吻）',
  'bobbibrown|Claret': '2018年上市（奢金唇膏）',
  'bobbibrown|Afternoon Tea': '2019年上市（奢金唇膏）',

  // Asian & Designer
  'romand|06': '2018年上市（2024年11月升级2.0）',
  'romand|07': '2018年上市（2024年11月升级2.0）',
  'romand|13': '2019年秋季上市（2024年升级2.0）',
  'romand|20': '2020年秋季上市（2024年升级2.0）',
  'romand|22': '2021年3月上市（2024年升级2.0）',
  'romand|23': '2021年3月上市（2024年升级2.0）',
  'romand|25': '2021年3月上市（2024年升级2.0）',
  '3ce|Taupe': '2017年10月首发（丝绒唇釉初代）',
  '3ce|Daffodil': '2017年10月首发（丝绒唇釉初代）',
  '3ce|Going Right': '2017年10月首发（丝绒唇釉初代）',
  '3ce|Speak Up': '2019年秋季上市',
  '3ce|Needful': '2019年8月首发（云朵唇釉）',
  '3ce|Laydown': '2021年4月首发（水雾唇露）',
  '3ce|Sepia': '2021年4月首发（水雾唇露）',
  'intoyou|EM05': '2020年5月首发（女主角唇泥）',
  'intoyou|EM08': '2020年5月首发（女主角唇泥）',
  'intoyou|EM12': '2020年5月首发（女主角唇泥）',
  'intoyou|W1': '2021年春季上市（冷雾新色）',
  'prada|B03': '2023年8月首发（Prada Beauty彩妆初代）',
  'prada|B101': '2023年8月首发',
  'prada|R27': '2023年8月首发',
  'prada|B103': '2023年8月首发',
  'valentino|111A': '2021年5月首发（Rosso Valentino）',
  'patmcgrath|Elson': '2017年7月首发（MatteTrance初代）',
  'patmcgrath|Flesh 3': '2017年7月首发',
  'patmcgrath|Omi': '2017年7月首发',
  'patmcgrath|Flesh 5': '2018年上市',
  'patmcgrath|Divine Rose': '2020年上市',
  'cpb|103': '2018年7月首发（2021年7月钻光升级）',
  'cpb|116': '2021年7月首发',
  'cpb|5': '2018年7月首发',
  'shiseido|516': '2018年9月首发（ModernMatte）',
  'shiseido|512': '2018年9月首发（ModernMatte）',
  'shiseido|405': '2023年3月首发（TechnoSatin）',
  'florasis|M1314': '2019年10月首发（东方雕花）',
  'florasis|M117': '2019年10月首发',
  'florasis|M406': '2020年上市',
  'perfectdiary|L04': '2020年10月首发（小细跟初代）',
  'perfectdiary|L02': '2020年10月首发',
  'perfectdiary|L06': '2020年10月首发',
  'perfectdiary|703': '2023年9月首发（仿生膜精华）',
  'judydoll|02': '2023年5月首发（冰熨斗唇釉）',
  'judydoll|04': '2023年5月首发（冰熨斗唇釉）',
  'judydoll|06': '2023年5月首发（冰熨斗唇釉）',

  // Newly added verified official lip subtypes (series-scoped keys where codes overlap)
  'tomford|Lip Lacquer Liquid Patent 漆光唇釉|01': '2018年首发（TF漆光唇釉 2.7ml）',
  'tomford|Lip Lacquer Liquid Patent 漆光唇釉|02': '2018年首发（TF漆光唇釉 2.7ml）',
  'tomford|Lip Lacquer Liquid Patent 漆光唇釉|03': '2018年首发（TF漆光唇釉 2.7ml）',
  'tomford|Lip Lacquer Liquid Patent 漆光唇釉|04': '2018年首发（TF漆光唇釉 2.7ml）',
  'tomford|Lip Lacquer Liquid Patent 漆光唇釉|05': '2018年首发（TF漆光唇釉 2.7ml）',
  'tomford|Lip Lacquer Luxe Vinyl 黑金镜面唇釉|01': '2019年2月首发（黑金镜面唇釉 6ml）',
  'tomford|Lip Lacquer Luxe Vinyl 黑金镜面唇釉|03': '2019年2月首发（黑金镜面唇釉 6ml）',
  'tomford|Lip Lacquer Luxe Vinyl 黑金镜面唇釉|06': '2019年2月首发（黑金镜面唇釉 6ml）',
  'tomford|Lip Lacquer Luxe Matte 黑金丝绒哑光唇釉|10M': '2019年2月首发（黑金丝绒唇釉 6ml）',
  'tomford|Gloss Luxe 奢耀镜光唇蜜|04': '2020年首发（奢耀镜光唇蜜 5.5ml）',
  'tomford|Gloss Luxe 奢耀镜光唇蜜|08': '2020年首发（奢耀镜光唇蜜 5.5ml）',
  'chanel|Le Rouge Duo Ultra Tenue 双头持色唇釉|154': '2019年上市（双头持色 8ml）',
  'chanel|Le Rouge Duo Ultra Tenue 双头持色唇釉|40': '2016年经典首发（双头持色 8ml）',
  'chanel|Le Rouge Duo Ultra Tenue 双头持色唇釉|69': '2016年经典首发（双头持色 8ml）',
  'chanel|Le Rouge Duo Ultra Tenue 双头持色唇釉|174': '2021年上市（双头持色热门色）',
  'chanel|Le Rouge Duo Ultra Tenue 双头持色唇釉|182': '2022年上市（双头持色热门色）',
  'chanel|Rouge Coco Baume 白管有色润唇膏|914': '2022年1月首发（白管润唇膏）',
  'chanel|Rouge Coco Baume 白管有色润唇膏|918': '2022年1月首发（白管润唇膏）',
  'chanel|Rouge Coco Baume 白管有色润唇膏|920': '2022年1月首发（白管润唇膏）',
  'chanel|Rouge Coco Flash 可可小姐炫光唇膏|152': '2020年5月首发（Rouge Coco Flash 水光砖红）',
  'dior|Addict Lip Glow Oil 魅惑润唇油|001': '2020年1月首发（魅惑润唇油 6ml）',
  'dior|Addict Lip Glow Oil 魅惑润唇油|015': '2020年1月首发（魅惑润唇油 6ml）',
  'dior|Dior Addict Lip Maximizer 魅惑丰唇蜜|009': '2023年1月升级上市（丰唇蜜 6ml）',
  'dior|Dior Addict Lip Maximizer 魅惑丰唇蜜|018': '2023年1月升级上市（丰唇蜜 6ml）',
  'dior|Dior Addict Lip Maximizer 魅惑丰唇蜜|024': '2023年1月升级上市（丰唇蜜 6ml）',
  'dior|Dior Addict Lip Maximizer 魅惑丰唇蜜|038': '2023年1月升级上市（丰唇蜜 6ml）',
  'dior|Addict Lip Tint 魅惑染唇蜜|541': '2022年4月首发（零沾染染唇蜜）',
  'dior|Addict Lip Tint 魅惑染唇蜜|351': '2022年4月改版上市（零沾染染唇蜜）',
  'dior|Addict Lip Tint 魅惑染唇蜜|421': '2017年首发（2022年4月零沾染改版）',
  'dior|Addict Lip Tint 魅惑染唇蜜|771': '2017年首发（2022年4月零沾染改版）',
  'dior|Rouge Dior Forever Liquid 烈艳蓝金锁色唇釉|200': '2021年4月首发（烈艳蓝金锁色唇釉）',
  'dior|Rouge Dior Forever Liquid 烈艳蓝金锁色唇釉|558': '2021年4月首发（烈艳蓝金锁色唇釉）',
  'dior|Rouge Dior Forever Liquid 烈艳蓝金锁色唇釉|820': '2021年4月首发（烈艳蓝金锁色唇釉）',
  'givenchy|Le Rouge Interdit Cream Velvet 高定禁忌丝绒唇霜|37': '2023年8月首发（高定禁忌丝绒唇霜）',
  'givenchy|Le Rouge Interdit Cream Velvet 高定禁忌丝绒唇霜|27': '2023年8月首发（高定禁忌丝绒唇霜）',
  'givenchy|Le Rouge Interdit Cream Velvet 高定禁忌丝绒唇霜|15': '2023年8月首发（高定禁忌丝绒唇霜）',
  'givenchy|Rose Perfecto Liquid Balm 高定粉丝绒液态润唇蜜|011': '2021年8月首发（粉丝绒液态润唇）',
  'ysl|Tatouage Couture Velvet Cream 黑盖丝绒唇釉|216': '2020年3月首发（黑盖丝绒唇釉）',
  'ysl|Tatouage Couture Velvet Cream 黑盖丝绒唇釉|204': '2020年3月首发（黑盖丝绒唇釉）',
  'ysl|Tatouage Couture Velvet Cream 黑盖丝绒唇釉|212': '2020年3月首发（黑盖丝绒唇釉）',
  'ysl|Loveshine Plumping Lip Oil 银管水光唇油|44': '2024年秋季首发（银管水光唇油）',
  'gucci|Rouge à Lèvres Liquide Mat 倾色云雾丝绒唇釉|505': '2022年5月首发（倾色云雾唇釉）',
  'gucci|Rouge à Lèvres Liquide Mat 倾色云雾丝绒唇釉|208': '2022年5月首发（倾色云雾唇釉）',
  'gucci|Rouge à Lèvres Liquide Mat 倾色云雾丝绒唇釉|25': '2022年5月首发（倾色云雾唇釉）',
  'mac|Powder Kiss Liquid Lipcolour 尤雾弹柔雾唇泥|991': '2020年8月首发（尤雾弹唇泥）',
  'mac|Powder Kiss Liquid Lipcolour 尤雾弹柔雾唇泥|989': '2020年8月首发（尤雾弹唇泥）',
  'mac|Powder Kiss Liquid Lipcolour 尤雾弹柔雾唇泥|997': '2020年8月首发（尤雾弹唇泥）',
  'mac|Powder Kiss Liquid Lipcolour 尤雾弹柔雾唇泥|982': '2020年8月首发（尤雾弹唇泥）',
  'mac|Locked Kiss Ink 24HR 锁色持妆唇釉|67': '2023年1月首发（锁色唇釉）',
  'mac|Locked Kiss Ink 24HR 锁色持妆唇釉|88': '2023年1月首发（锁色唇釉）',
  'mac|Locked Kiss Ink 24HR 锁色持妆唇釉|99': '2023年1月首发（锁色唇釉）',
  'guerlain|KissKiss Bee Glow Oil 亲亲蜂蜜润唇油|258': '2024年2月首发（亲亲蜂蜜唇油）',
  'guerlain|KissKiss Bee Glow Oil 亲亲蜂蜜润唇油|309': '2024年2月首发（亲亲蜂蜜唇油）',
  'guerlain|KissKiss Bee Glow Oil 亲亲蜂蜜润唇油|775': '2024年2月首发（亲亲蜂蜜唇油）',
  'clarins|Lip Comfort Oil 弹润植萃美唇油|01': '2015年首发（2022年3月新瓶升级）',
  'clarins|Lip Comfort Oil 弹润植萃美唇油|03': '2022年3月新配方首发（弹润美唇油）',
  'clarins|Lip Comfort Oil 弹润植萃美唇油|04': '2022年3月新配方首发（弹润美唇油）',
  'clarins|Lip Comfort Oil 弹润植萃美唇油|08': '2022年3月新配方首发（弹润美唇油）',
  'clarins|Lip Comfort Oil 弹润植萃美唇油|09': '2022年3月新配方首发（弹润美唇油）',
  'clarins|Water Lip Stain 植萃亲亲染唇露|01': '2018年5月首发（亲亲染唇露）',
  'clarins|Water Lip Stain 植萃亲亲染唇露|03': '2018年5月首发（亲亲染唇露）',
  'benefit|Benetint': '1976年传奇首发（玫瑰胭脂水）',
  'benefit|Lovetint': '2019年上市（火热樱桃染唇液）',
  'benefit|Floratint': '2022年上市（沙漠玫瑰染唇液）',
  'benefit|Chachatint': '2011年上市（芒果珊瑚染唇液）',
  'rarebeauty|Hope': '2023年4月首发（Soft Pinch唇油）',
  'rarebeauty|Joy': '2023年4月首发（Soft Pinch唇油）',
  'rarebeauty|Happy': '2023年4月首发（Soft Pinch唇油）',
  'rarebeauty|Affection': '2023年4月首发（Soft Pinch唇油）',
  'clinique|Black Honey': '1971年经典首发（Almost Lipstick）',
  'clinique|Pink Honey': '2022年回归上市（Almost Lipstick）',
  'prada|U000': '2023年8月首发（Prada绿管润唇膏）',
  'prada|U001': '2024年3月首发（Prada蓝管温变润唇）',
  'prada|U010': '2024年秋季上市（枫糖润唇）',
  'valentino|Liquirosso 2-in-1 丝绒雾面唇釉|111A': '2022年6月首发（Liquirosso）',
  'valentino|Liquirosso 2-in-1 丝绒雾面唇釉|22R': '2022年6月首发（Liquirosso）',
  'hermes|Hermèsistible 润泽果香唇油|01': '2022年4月首发（爱马仕果香唇油）',
  'hermes|Hermèsistible 润泽果香唇油|03': '2022年4月首发（爱马仕果香唇油）',
  'hermes|Hermèsistible 润泽果香唇油|04': '2022年4月首发（爱马仕果香唇油）',
  'ct|Collagen Lip Bath 胶原丰盈唇蜜|Pillow Talk': '2020年2月首发（Pillow Talk唇蜜）',
  'ct|Collagen Lip Bath 胶原丰盈唇蜜|Walk of No Shame': '2020年8月首发（胶原唇蜜）',
  'lancome|Juicy Tubes 经典果冻亮唇蜜|01': '2000年经典首发（2020年复刻回归）',
  'lancome|Juicy Tubes 经典果冻亮唇蜜|02': '2000年经典首发（2020年复刻回归）'
};

export function getLipstickProductDetail(shade: CosmeticProductShade): LipstickProductDetail {
  const baseBrand = BRAND_DEFAULT_PROFILE[shade.brandId] ?? {
    caseShape: 'classic-cylinder' as LipstickCaseShape,
    casePalette: { capBg: '#231F20', bodyBg: '#322C2D', accent: '#D4B270', bandText: shade.brandEn.slice(0, 12) },
    launchYear: '经典在售系列',
    netWeight: '3.5g',
    dimensions: '约 7.6 × 2.1 cm',
    packagingDesc: `${shade.brandName}经典工艺管身，兼顾优雅握持手感与精准涂抹体验`
  };

  const profile = inferSeriesCaseProfile(shade, baseBrand);
  const editions = buildCuratedEditions(shade) || [];
  const trimmedCode = shade.code.trim();
  const exactLaunch =
    VERIFIED_SHADE_LAUNCH_DATES[`${shade.brandId}|${shade.series}|${trimmedCode}`] ||
    VERIFIED_SHADE_LAUNCH_DATES[`${shade.brandId}|${trimmedCode}`];
  const originalLaunchDate = exactLaunch || profile.launchYear;
  const highlights = `${shade.brandName} · ${shade.series}经典人气色「${shade.name}」，呈现高辨识度显色层次与柔和唇部过渡。`;

  return {
    launchYear: originalLaunchDate,
    originalLaunchDate,
    netWeight: editions.length > 0 ? editions[0].netWeight : profile.netWeight,
    dimensions: editions.length > 0 ? editions[0].dimensions : profile.dimensions,
    caseShape: profile.caseShape,
    casePalette: profile.casePalette,
    packagingDesc: editions.length > 0 ? editions[0].packagingDesc : profile.packagingDesc,
    highlights,
    hasReformulation: editions.length > 0,
    editions
  };
}

/**
 * 基于 CIELAB 感知色差 (ΔE) 推荐跨品牌相似口红色号（每个相似品牌取最接近的 1 支，默认不设 6 个上限，
 * 返回全部视觉相近色号 ΔE ≤ maxDeltaE，若极罕见色号不足 6 款则自动补足最接近款）。
 */
export function findSimilarCrossBrandShades(
  targetShade: CosmeticProductShade,
  targetHex: string,
  targetFinish: FinishType,
  allShades: CosmeticProductShade[],
  limit = Infinity,
  maxDeltaE = 16
): SimilarShadeMatch[] {
  const cleanHex = normalizeHex(targetHex);
  const tRgb = hexToRgb(cleanHex);
  const tLab = rgbToLab(tRgb.r, tRgb.g, tRgb.b);

  const scored: Array<{ shade: CosmeticProductShade; deltaE: number; rankScore: number }> = [];
  for (const cand of allShades) {
    if (cand.brandId === targetShade.brandId) continue;
    const cRgb = hexToRgb(cand.hex);
    const cLab = rgbToLab(cRgb.r, cRgb.g, cRgb.b);
    const de = deltaE76(tLab, cLab);
    // Slight preference for matching finish and iconic shades when perceptual color is nearly identical
    const finishBonus = cand.finish === targetFinish ? -0.9 : 0;
    const iconicBonus = cand.isIconic ? -0.8 : 0;
    scored.push({ shade: cand, deltaE: de, rankScore: de + finishBonus + iconicBonus });
  }

  scored.sort((a, b) => a.rankScore - b.rankScore);

  const result: SimilarShadeMatch[] = [];
  const seenBrands = new Set<string>();
  const effectiveLimit = limit > 0 ? limit : Infinity;

  for (const item of scored) {
    if (seenBrands.has(item.shade.brandId)) continue;
    // Once we have at least 6 matches, stop adding perceptually distant colors beyond maxDeltaE
    if (result.length >= 6 && item.deltaE > maxDeltaE) continue;
    seenBrands.add(item.shade.brandId);
    const similarityPct = Math.max(70, Math.min(99, Math.round(100 - item.deltaE * 1.45)));
    result.push({
      shade: item.shade,
      deltaE: Math.round(item.deltaE * 10) / 10,
      similarityPct
    });
    if (result.length >= effectiveLimit) break;
  }

  return result;
}

export function applyEditionToShade(
  shade: CosmeticProductShade,
  edition: LipstickEditionVariant | null
): CosmeticProductShade {
  if (!edition) return shade;
  return {
    ...shade,
    hex: normalizeHex(edition.hex),
    finish: edition.finish,
    editionId: edition.id,
    editionTag: edition.shortTag
  };
}

import rawChannelPrices from './channelPrices.json';
import type { CosmeticProductShade } from '../engine/CosmeticRegistry';
import type { LipstickEditionVariant } from './lipstickMetadata';

export const CONTACT_WECHAT_ID = 'pipizhe66';
export const CONTACT_WECHAT_IDS = [
  { id: 'pipizhe66', label: '管理员微信号 1' },
  { id: '_wyc23333', label: '管理员微信号 2' }
] as const;
export const CONTACT_ADMIN_QR_SRC = './wechat-admin-qr.png';
export const CONTACT_GROUP_QR_SRC = CONTACT_ADMIN_QR_SRC;

export interface OfficialPriceInfo {
  priceCny: number;
  priceText: string;
  note: string;
}

interface ChannelPriceTable {
  byShadeEdition?: Record<string, number>;
  byShade?: Record<string, number>;
  byBrandSeries?: Record<string, number>;
  byBrand?: Record<string, number>;
}

const CHANNEL_PRICES = rawChannelPrices as ChannelPriceTable;

/**
 * 中国大陆官方专柜 / 官网常规参考售价（人民币元）
 */
const BRAND_OFFICIAL_PRICE_CNY: Record<string, { price: number; note?: string }> = {
  dior: { price: 420 },
  ysl: { price: 400 },
  chanel: { price: 400 },
  armani: { price: 390 },
  mac: { price: 220 },
  lancome: { price: 380 },
  esteelauder: { price: 320 },
  bobbibrown: { price: 330 },
  tomford: { price: 430 },
  nars: { price: 320 },
  ct: { price: 315 },
  givenchy: { price: 370 },
  guerlain: { price: 580, note: '官配唇膏芯+双镜壳参考价（单芯约 ¥330）' },
  gucci: { price: 410 },
  hermes: { price: 580 },
  prada: { price: 410 },
  valentino: { price: 420 },
  cpb: { price: 480 },
  shiseido: { price: 290 },
  shuuemura: { price: 300 },
  patmcgrath: { price: 340, note: '海外官网折算参考价' },
  hourglass: { price: 320 },
  rarebeauty: { price: 185, note: '海外官网折算参考价' },
  fenty: { price: 210 },
  clinique: { price: 195 },
  urbandecay: { price: 190 },
  rhode: { price: 165, note: '海外官网折算参考价' },
  glossier: { price: 155, note: '海外官网折算参考价' },
  abh: { price: 180 },
  benefit: { price: 210 },
  toofaced: { price: 215 },
  tarte: { price: 195 },
  hudabeauty: { price: 215 },
  smashbox: { price: 205 },
  mufe: { price: 240 },
  lauramercier: { price: 270 },
  kvd: { price: 195 },
  kate: { price: 119 },
  maogeping: { price: 260 },
  '3ce': { price: 125 },
  romand: { price: 69 },
  intoyou: { price: 59 },
  flowerknows: { price: 139 },
  florasis: { price: 169 },
  perfectdiary: { price: 99 },
  judydoll: { price: 59 },
  nyx: { price: 79 },
  colourpop: { price: 69 },
  maybelline: { price: 89 },
  loreal: { price: 119 },
  revlon: { price: 69 },
  milani: { price: 79 },
  elf: { price: 55 },
  wetnwild: { price: 45 },
  covergirl: { price: 69 },
  annasui: { price: 240 },
  burtsbees: { price: 69 },
  clarins: { price: 260 }
};

export function getOfficialReferencePrice(
  shade: CosmeticProductShade,
  edition?: LipstickEditionVariant | null
): OfficialPriceInfo {
  const b = shade.brandId;
  const s = shade.series.toLowerCase();

  let price = BRAND_OFFICIAL_PRICE_CNY[b]?.price ?? 180;
  let note = BRAND_OFFICIAL_PRICE_CNY[b]?.note ?? '品牌官网/专柜参考价';

  // Series-specific refinements based on official China retail pricing
  if (b === 'mac') {
    if (s.includes('powder kiss liquid') || s.includes('柔雾唇泥')) price = 240;
    else if (s.includes('locked kiss') || s.includes('锁色')) price = 260;
    else if (s.includes('lipglass') || s.includes('唇蜜')) price = 200;
    else if (s.includes('pencil') || s.includes('唇线')) price = 195;
    else if (edition?.id === 'mac-2016-classic') price = 210;
    else if (edition?.kind === 'limited') price = 230;
    else price = 220;
  } else if (b === 'dior') {
    if (s.includes('lip glow oil') || s.includes('润唇油') || s.includes('maximizer') || s.includes('丰唇') || s.includes('lip tint') || s.includes('染唇')) price = 390;
    else if (s.includes('lip glow') || s.includes('润唇')) price = 380;
    else if (s.includes('forever liquid') || s.includes('锁色')) price = 400;
    else if (s.includes('addict') || s.includes('漆光')) price = 400;
    else if (edition?.kind === 'limited') price = 440;
    else price = 420;
  } else if (b === 'ysl') {
    if (s.includes('tatouage') || s.includes('黑盖丝绒')) price = 385;
    else if (s.includes('loveshine') && s.includes('oil')) price = 390;
    else if (s.includes('vernis') || s.includes('黑管') || s.includes('唇釉')) price = 390;
    else if (s.includes('candy') || s.includes('银管') || s.includes('莹亮纯魅')) price = 390;
    else if (edition?.kind === 'limited') price = 420;
    else price = 400;
  } else if (b === 'lancome') {
    if (s.includes('juicy tubes') || s.includes('果冻')) price = 220;
    else if (s.includes('gloss') || s.includes('唇釉')) price = 340;
    else if (edition?.kind === 'limited') price = 400;
    else price = 380;
  } else if (b === 'armani') {
    if (s.includes('lip power') || s.includes('权力细管')) price = 390;
    else if (edition?.kind === 'limited') price = 410;
    else price = 390;
  } else if (b === 'chanel') {
    if (s.includes('duo ultra tenue') || s.includes('双头持色')) price = 420;
    else if (s.includes('coco gloss') || s.includes('水亮唇蜜')) price = 330;
    else if (s.includes('coco baume') || s.includes('白管')) price = 390;
    else if (s.includes('laque') || s.includes('ink') || s.includes('唇釉')) price = 390;
    else if (edition?.kind === 'limited') price = 430;
    else price = 400;
  } else if (b === 'givenchy') {
    if (s.includes('cream velvet') || s.includes('丝绒唇霜')) price = 360;
    else if (s.includes('rose perfecto')) price = 350;
    else if (edition?.kind === 'limited') price = 390;
    else price = 370;
  } else if (b === 'guerlain') {
    if (s.includes('bee glow oil') || s.includes('润唇油')) {
      price = 390;
      note = '品牌官网/专柜参考价';
    } else if (s.includes('kisskiss')) {
      price = 340;
      note = '品牌官网/专柜参考价';
    }
  } else if (b === 'tomford') {
    if (s.includes('gloss luxe') || s.includes('唇蜜')) price = 450;
    else if (s.includes('lip lacquer') || s.includes('唇釉')) price = 430;
    else price = 430;
  } else if (b === 'clarins') {
    if (s.includes('water lip stain') || s.includes('染唇露')) price = 230;
    else price = 260;
  } else if (b === 'benefit') {
    if (s.includes('tint') || s.includes('染唇')) price = 220;
  } else if (b === 'fenty') {
    if (s.includes('gloss bomb')) price = 190;
  } else if (b === 'clinique') {
    if (s.includes('almost lipstick')) price = 240;
  } else if (b === 'nars') {
    if (s.includes('afterglow') || s.includes('润唇')) price = 280;
  } else if (b === 'hermes') {
    if (s.includes('hermèsistible') || s.includes('唇油')) price = 490;
  } else if (b === 'ct') {
    if (s.includes('lip bath') || s.includes('唇蜜')) price = 290;
  } else if (b === 'valentino') {
    if (s.includes('liquirosso')) price = 410;
  } else if (b === 'perfectdiary') {
    if (shade.code === '703' || s.includes('仿生膜')) price = 149;
    else price = 99;
  }

  return {
    priceCny: price,
    priceText: `¥${price}`,
    note
  };
}

/**
 * 获取渠道价（仅当 channelPrices.json 中人工配置了有效正数时返回数值，否则返回 null）
 */
export function getChannelPrice(
  shade: CosmeticProductShade,
  edition?: LipstickEditionVariant | null
): number | null {
  const pickPositive = (val: unknown): number | null =>
    typeof val === 'number' && Number.isFinite(val) && val > 0 ? val : null;

  if (edition) {
    const edHit = pickPositive(CHANNEL_PRICES.byShadeEdition?.[`${shade.id}::${edition.id}`]);
    if (edHit !== null) return edHit;
  }

  const shadeHit = pickPositive(CHANNEL_PRICES.byShade?.[shade.id]);
  if (shadeHit !== null) return shadeHit;

  const seriesHit = pickPositive(
    CHANNEL_PRICES.byBrandSeries?.[`${shade.brandId}||${shade.series}`]
  );
  if (seriesHit !== null) return seriesHit;

  const brandHit = pickPositive(CHANNEL_PRICES.byBrand?.[shade.brandId]);
  if (brandHit !== null) return brandHit;

  return null;
}

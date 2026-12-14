import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CURATED_SHADES } from './curated-shades.mjs';
import {
  CURATED_BLUSHES,
  CURATED_BROWS,
  CURATED_EYESHADOWS,
  CURATED_FOUNDATIONS
} from './curated-cosmetics.mjs';
import { fetchTryOnAssets } from './fetch-tryon-assets.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const MEDIAPIPE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
const OVILIA_DATASET_URL =
  'https://raw.githubusercontent.com/Ovilia/lipstick/gh-pages/src/lipstick.json';
const OPEN_CIELAB_URL =
  'https://raw.githubusercontent.com/mulak1/open-cielab-cosmetics-dataset/main/data/cosmetics-cielab-d65.json';
const TIDY_SHADES_CSV_URL =
  'https://raw.githubusercontent.com/rfordatascience/tidytuesday/master/data/2021/2021-03-30/allShades.csv';

// Global multi-region official Estée Lauder Companies storefronts (embedded var page_data JSON)
const OFFICIAL_ELC_PAGES = [
  // Lipstick / Lipgloss / Lipliner across CA, AU, JP, US, UK
  { category: 'lipstick', brandId: 'mac', brandName: '魅可 MAC', brandEn: 'MAC', url: 'https://www.maccosmetics.ca/products/13854/products/makeup/lips/lipstick', label: 'MAC CA Lipsticks' },
  { category: 'lipstick', brandId: 'mac', brandName: '魅可 MAC', brandEn: 'MAC', url: 'https://www.maccosmetics.ca/products/13853/products/makeup/lips/lip-glass', label: 'MAC CA Lipglass' },
  { category: 'lipstick', brandId: 'mac', brandName: '魅可 MAC', brandEn: 'MAC', url: 'https://www.maccosmetics.ca/products/13855/products/makeup/lips/lip-pencil', label: 'MAC CA Lip Pencil' },
  { category: 'lipstick', brandId: 'mac', brandName: '魅可 MAC', brandEn: 'MAC', url: 'https://www.maccosmetics.com.au/products/13854/products/makeup/lips/lipstick', label: 'MAC AU Lipsticks' },
  { category: 'lipstick', brandId: 'mac', brandName: '魅可 MAC', brandEn: 'MAC', url: 'https://www.maccosmetics.jp/products/13854/products/makeup/lips/lipstick', label: 'MAC JP Lipsticks' },
  { category: 'lipstick', brandId: 'esteelauder', brandName: '雅诗兰黛 Estée Lauder', brandEn: 'Estee Lauder', url: 'https://www.esteelauder.ca/products/649/product-catalog/makeup/lips/lipsticks', label: 'EL CA Lipsticks' },
  { category: 'lipstick', brandId: 'esteelauder', brandName: '雅诗兰黛 Estée Lauder', brandEn: 'Estee Lauder', url: 'https://www.esteelauder.jp/products/649/product-catalog/makeup/lips/lipsticks', label: 'EL JP Lipsticks' },
  { category: 'lipstick', brandId: 'bobbibrown', brandName: '芭比波朗 Bobbi Brown', brandEn: 'Bobbi Brown', url: 'https://www.bobbibrowncosmetics.com/products/2342/makeup/lips/lip-color', label: 'BB US Lipsticks' },
  { category: 'lipstick', brandId: 'bobbibrown', brandName: '芭比波朗 Bobbi Brown', brandEn: 'Bobbi Brown', url: 'https://www.bobbibrowncosmetics.com/products/2341/makeup/lips/lip-gloss', label: 'BB US Gloss' },
  { category: 'lipstick', brandId: 'bobbibrown', brandName: '芭比波朗 Bobbi Brown', brandEn: 'Bobbi Brown', url: 'https://www.bobbibrown.co.uk/products/2342/makeup/lips/lip-color', label: 'BB UK Lipsticks' },
  { category: 'lipstick', brandId: 'bobbibrown', brandName: '芭比波朗 Bobbi Brown', brandEn: 'Bobbi Brown', url: 'https://www.bobbibrown.jp/products/2342/makeup/lips/lip-color', label: 'BB JP Lipsticks' },
  { category: 'lipstick', brandId: 'toofaced', brandName: 'Too Faced', brandEn: 'Too Faced', url: 'https://www.toofaced.com/products/23482/lip-makeup/lipstick', label: 'Too Faced US Lipsticks' },

  // Blush
  { category: 'blush', brandId: 'mac', brandName: '魅可 MAC', brandEn: 'MAC', url: 'https://www.maccosmetics.ca/products/13842/products/makeup/face/blush', label: 'MAC CA Blush' },
  { category: 'blush', brandId: 'bobbibrown', brandName: '芭比波朗 Bobbi Brown', brandEn: 'Bobbi Brown', url: 'https://www.bobbibrowncosmetics.com/products/14021/makeup/face/blush', label: 'BB US Blush' },
  { category: 'blush', brandId: 'esteelauder', brandName: '雅诗兰黛 Estée Lauder', brandEn: 'Estee Lauder', url: 'https://www.esteelauder.ca/products/639/product-catalog/makeup/face/blush', label: 'EL CA Blush' },

  // Eyeshadow
  { category: 'eyeshadow', brandId: 'mac', brandName: '魅可 MAC', brandEn: 'MAC', url: 'https://www.maccosmetics.ca/products/13840/products/makeup/eyes/shadow', label: 'MAC CA Eyeshadow' },
  { category: 'eyeshadow', brandId: 'bobbibrown', brandName: '芭比波朗 Bobbi Brown', brandEn: 'Bobbi Brown', url: 'https://www.bobbibrowncosmetics.com/products/2330/makeup/eyes/eye-shadow', label: 'BB US Eyeshadow' },
  { category: 'eyeshadow', brandId: 'esteelauder', brandName: '雅诗兰黛 Estée Lauder', brandEn: 'Estee Lauder', url: 'https://www.esteelauder.ca/products/636/product-catalog/makeup/eyes/eyeshadow', label: 'EL CA Eyeshadow' },

  // Brow
  { category: 'brow', brandId: 'mac', brandName: '魅可 MAC', brandEn: 'MAC', url: 'https://www.maccosmetics.ca/products/13834/products/makeup/eyes/brow', label: 'MAC CA Brow' },
  { category: 'brow', brandId: 'bobbibrown', brandName: '芭比波朗 Bobbi Brown', brandEn: 'Bobbi Brown', url: 'https://www.bobbibrowncosmetics.com/products/2327/makeup/eyes/brows', label: 'BB US Brow' },
  { category: 'brow', brandId: 'esteelauder', brandName: '雅诗兰黛 Estée Lauder', brandEn: 'Estee Lauder', url: 'https://www.esteelauder.ca/products/634/product-catalog/makeup/eyes/brows', label: 'EL CA Brow' },

  // Foundation
  { category: 'foundation', brandId: 'mac', brandName: '魅可 MAC', brandEn: 'MAC', url: 'https://www.maccosmetics.ca/products/13847/products/makeup/face/foundation', label: 'MAC CA Foundation' },
  { category: 'foundation', brandId: 'bobbibrown', brandName: '芭比波朗 Bobbi Brown', brandEn: 'Bobbi Brown', url: 'https://www.bobbibrowncosmetics.com/products/14017/makeup/face/foundation', label: 'BB US Foundation' },
  { category: 'foundation', brandId: 'esteelauder', brandName: '雅诗兰黛 Estée Lauder', brandEn: 'Estee Lauder', url: 'https://www.esteelauder.ca/products/643/product-catalog/makeup/face/foundation', label: 'EL CA Foundation' }
];

const MAKEUP_API_ENDPOINTS = [
  { category: 'lipstick', type: 'lipstick' },
  { category: 'lipstick', type: 'lip_liner' },
  { category: 'blush', type: 'blush' },
  { category: 'blush', type: 'bronzer' },
  { category: 'eyeshadow', type: 'eyeshadow' },
  { category: 'eyeshadow', type: 'eyeliner' },
  { category: 'brow', type: 'eyebrow' },
  { category: 'foundation', type: 'foundation' }
];

const OVILIA_BRAND_MAP = {
  '圣罗兰': { brandId: 'ysl', brandName: '圣罗兰 YSL', brandEn: 'YSL' },
  '香奈儿可可小姐': { brandId: 'chanel', brandName: '香奈儿 Chanel', brandEn: 'Chanel' },
  '迪奥': { brandId: 'dior', brandName: '迪奥 Dior', brandEn: 'Dior' },
  '美宝莲': { brandId: 'maybelline', brandName: '美宝莲 Maybelline', brandEn: 'Maybelline' },
  '纪梵希': { brandId: 'givenchy', brandName: '纪梵希 Givenchy', brandEn: 'Givenchy' }
};

const EXTERNAL_BRAND_MAP = {
  'nyx': { brandId: 'nyx', brandName: 'NYX', brandEn: 'NYX' },
  'clinique': { brandId: 'clinique', brandName: '倩碧 Clinique', brandEn: 'Clinique' },
  'dior': { brandId: 'dior', brandName: '迪奥 Dior', brandEn: 'Dior' },
  'smashbox': { brandId: 'smashbox', brandName: 'Smashbox', brandEn: 'Smashbox' },
  'revlon': { brandId: 'revlon', brandName: '露华浓 Revlon', brandEn: 'Revlon' },
  'colourpop': { brandId: 'colourpop', brandName: 'ColourPop', brandEn: 'ColourPop' },
  'maybelline': { brandId: 'maybelline', brandName: '美宝莲 Maybelline', brandEn: 'Maybelline' },
  'milani': { brandId: 'milani', brandName: 'Milani', brandEn: 'Milani' },
  "l'oreal": { brandId: 'loreal', brandName: "欧莱雅 L'Oréal", brandEn: "L'Oreal" },
  "l'oréal paris": { brandId: 'loreal', brandName: "欧莱雅 L'Oréal", brandEn: "L'Oreal" },
  'fenty': { brandId: 'fenty', brandName: 'Fenty Beauty', brandEn: 'Fenty Beauty' },
  'fenty beauty': { brandId: 'fenty', brandName: 'Fenty Beauty', brandEn: 'Fenty Beauty' },
  'rare beauty': { brandId: 'rarebeauty', brandName: 'Rare Beauty', brandEn: 'Rare Beauty' },
  'charlotte tilbury': { brandId: 'ct', brandName: 'Charlotte Tilbury', brandEn: 'Charlotte Tilbury' },
  'mac': { brandId: 'mac', brandName: '魅可 MAC', brandEn: 'MAC' },
  'm·a·c': { brandId: 'mac', brandName: '魅可 MAC', brandEn: 'MAC' },
  'nars': { brandId: 'nars', brandName: '娜斯 NARS', brandEn: 'NARS' },
  'giorgio armani': { brandId: 'armani', brandName: '阿玛尼 Armani', brandEn: 'Giorgio Armani' },
  'armani beauty': { brandId: 'armani', brandName: '阿玛尼 Armani', brandEn: 'Giorgio Armani' },
  'yves saint laurent': { brandId: 'ysl', brandName: '圣罗兰 YSL', brandEn: 'YSL' },
  'ysl': { brandId: 'ysl', brandName: '圣罗兰 YSL', brandEn: 'YSL' },
  'lancôme': { brandId: 'lancome', brandName: '兰蔻 Lancôme', brandEn: 'Lancome' },
  'lancome': { brandId: 'lancome', brandName: '兰蔻 Lancôme', brandEn: 'Lancome' },
  'estée lauder': { brandId: 'esteelauder', brandName: '雅诗兰黛 Estée Lauder', brandEn: 'Estee Lauder' },
  'estee lauder': { brandId: 'esteelauder', brandName: '雅诗兰黛 Estée Lauder', brandEn: 'Estee Lauder' },
  'bobbi brown': { brandId: 'bobbibrown', brandName: '芭比波朗 Bobbi Brown', brandEn: 'Bobbi Brown' },
  'tom ford': { brandId: 'tomford', brandName: '汤姆福特 Tom Ford', brandEn: 'Tom Ford' },
  'chanel': { brandId: 'chanel', brandName: '香奈儿 Chanel', brandEn: 'Chanel' },
  'shiseido': { brandId: 'shiseido', brandName: '资生堂 Shiseido', brandEn: 'Shiseido' },
  'shu uemura': { brandId: 'shuuemura', brandName: '植村秀 Shu Uemura', brandEn: 'Shu Uemura' },
  'guerlain': { brandId: 'guerlain', brandName: '娇兰 Guerlain', brandEn: 'Guerlain' },
  'givenchy': { brandId: 'givenchy', brandName: '纪梵希 Givenchy', brandEn: 'Givenchy' },
  'benefit': { brandId: 'benefit', brandName: '贝玲妃 Benefit', brandEn: 'Benefit' },
  'benefit cosmetics': { brandId: 'benefit', brandName: '贝玲妃 Benefit', brandEn: 'Benefit' },
  'glossier': { brandId: 'glossier', brandName: 'Glossier', brandEn: 'Glossier' },
  'urban decay': { brandId: 'urbandecay', brandName: 'Urban Decay 衰败城市', brandEn: 'Urban Decay' },
  'anastasia beverly hills': { brandId: 'abh', brandName: 'Anastasia Beverly Hills', brandEn: 'ABH' },
  'hourglass': { brandId: 'hourglass', brandName: 'Hourglass', brandEn: 'Hourglass' },
  'too faced': { brandId: 'toofaced', brandName: 'Too Faced', brandEn: 'Too Faced' },
  'tarte': { brandId: 'tarte', brandName: 'Tarte', brandEn: 'Tarte' },
  'huda beauty': { brandId: 'hudabeauty', brandName: 'Huda Beauty', brandEn: 'Huda Beauty' },
  'pat mcgrath labs': { brandId: 'patmcgrath', brandName: 'Pat McGrath Labs', brandEn: 'Pat McGrath' },
  'rhode skin': { brandId: 'rhode', brandName: 'Rhode Skin', brandEn: 'Rhode' },
  'summer fridays': { brandId: 'summerfridays', brandName: 'Summer Fridays', brandEn: 'Summer Fridays' },
  'tower 28 beauty': { brandId: 'tower28', brandName: 'Tower 28', brandEn: 'Tower 28' },
  'merit beauty': { brandId: 'merit', brandName: 'Merit Beauty', brandEn: 'Merit' },
  'haus labs by lady gaga': { brandId: 'hauslabs', brandName: 'Haus Labs', brandEn: 'Haus Labs' },
  'makeup by mario': { brandId: 'mario', brandName: 'Makeup by Mario', brandEn: 'Makeup by Mario' },
  'e.l.f.': { brandId: 'elf', brandName: 'e.l.f. Cosmetics', brandEn: 'e.l.f.' },
  'e.l.f. cosmetics': { brandId: 'elf', brandName: 'e.l.f. Cosmetics', brandEn: 'e.l.f.' },
  'covergirl': { brandId: 'covergirl', brandName: 'CoverGirl', brandEn: 'CoverGirl' },
  'wet n wild': { brandId: 'wetnwild', brandName: 'Wet n Wild 湿又野', brandEn: 'Wet n Wild' },
  'anna sui': { brandId: 'annasui', brandName: '安娜苏 Anna Sui', brandEn: 'Anna Sui' },
  "burt's bees": { brandId: 'burtsbees', brandName: "Burt's Bees 小蜜蜂", brandEn: "Burt's Bees" },
  'almay': { brandId: 'almay', brandName: 'Almay', brandEn: 'Almay' },
  'marcelle': { brandId: 'marcelle', brandName: 'Marcelle', brandEn: 'Marcelle' },
  'iman': { brandId: 'iman', brandName: 'Iman Cosmetics', brandEn: 'Iman' },
  'cargo cosmetics': { brandId: 'cargo', brandName: 'Cargo Cosmetics', brandEn: 'Cargo' },
  'nudus': { brandId: 'nudus', brandName: 'Nudus', brandEn: 'Nudus' },
  'boosh': { brandId: 'boosh', brandName: 'Boosh', brandEn: 'Boosh' },
  'mineral fusion': { brandId: 'mineralfusion', brandName: 'Mineral Fusion', brandEn: 'Mineral Fusion' },
  'saie beauty': { brandId: 'saie', brandName: 'Saie Beauty', brandEn: 'Saie' },
  'westman atelier': { brandId: 'westman', brandName: 'Westman Atelier', brandEn: 'Westman Atelier' },
  'it cosmetics': { brandId: 'itcosmetics', brandName: 'IT Cosmetics', brandEn: 'IT Cosmetics' },
  'make up for ever': { brandId: 'mufe', brandName: 'Make Up For Ever 玫珂菲', brandEn: 'Make Up For Ever' },
  'laura mercier': { brandId: 'lauramercier', brandName: 'Laura Mercier 罗拉', brandEn: 'Laura Mercier' },
  'bareminerals': { brandId: 'bareminerals', brandName: 'bareMinerals', brandEn: 'bareMinerals' },
  'kvd beauty': { brandId: 'kvd', brandName: 'KVD Beauty', brandEn: 'KVD' }
};

function inferFinish(text, category = 'lipstick') {
  const s = String(text || '').toLowerCase();
  if (s.includes('shimmer') || s.includes('glitter') || s.includes('metallic') || s.includes('sparkle') || s.includes('frost') || s.includes('dazzle') || s.includes('pearl') || s.includes('碎闪') || s.includes('星钻')) {
    return 'shimmer';
  }
  if (s.includes('velvet') || s.includes('powder') || s.includes('suede') || s.includes('hazy') || s.includes('cloud') || s.includes('天鹅绒') || s.includes('丝绒') || s.includes('小羊皮') || s.includes('唇泥')) {
    return 'velvet';
  }
  if (s.includes('matte') || s.includes('silky matte') || s.includes('哑光') || s.includes('雾')) {
    return 'matte';
  }
  if (s.includes('lip oil') || s.includes('balm') || s.includes('sheer') || s.includes('lustreglass') || s.includes('butter') || s.includes('润唇') || s.includes('唇蜜') || s.includes('美唇')) {
    return 'sheer';
  }
  if (s.includes('gloss') || s.includes('lipglass') || s.includes('lacquer') || s.includes('vinyl') || s.includes('shine') || s.includes('plump') || s.includes('luminous') || s.includes('glow') || s.includes('水亮') || s.includes('釉') || s.includes('莹亮') || s.includes('镜面')) {
    return category === 'foundation' ? 'satin' : 'gloss';
  }
  if (s.includes('satin') || s.includes('cream') || s.includes('creme') || s.includes('amplified') || s.includes('炫亮') || s.includes('蓝金') || s.includes('纯口红') || s.includes('禁忌')) {
    return 'satin';
  }
  if (category === 'brow') return 'matte';
  if (category === 'blush' || category === 'eyeshadow') return 'satin';
  return 'satin';
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16)
  };
}

function srgbToLinear(c) {
  const n = Math.max(0, Math.min(1, c));
  return n <= 0.04045 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
}

function rgbToLab(r, g, b) {
  const rl = srgbToLinear(r / 255);
  const gl = srgbToLinear(g / 255);
  const bl = srgbToLinear(b / 255);

  const x = (rl * 0.4124564 + gl * 0.3575761 + bl * 0.1804375) / 0.95047;
  const y = rl * 0.2126729 + gl * 0.7151522 + bl * 0.0721750;
  const z = (rl * 0.0193339 + gl * 0.1191920 + bl * 0.9503041) / 1.08883;

  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);

  return {
    L: 116 * fy - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz)
  };
}

function classifyColorFamilyByCategory(category, hex, textHint = '') {
  const lower = String(textHint || '').toLowerCase();
  const { r, g, b } = hexToRgb(hex);
  const lab = rgbToLab(r, g, b);
  const chroma = Math.hypot(lab.a, lab.b);
  const hueLab = (Math.atan2(lab.b, lab.a) * 180) / Math.PI;

  if (category === 'blush') {
    if (/contour|bronzer|hoola|laguna|sculpt|修容|古铜|shadow/.test(lower) || (hueLab > 32 && lab.L < 58 && chroma < 38)) {
      return 'contour-bronze';
    }
    if (lab.L > 72 || /lavender|lilac|pansy|ballerina|expanding|膨胀|牛奶|薰衣草/.test(lower)) {
      return 'expanding-pink';
    }
    if (/berry|wine|plum|rosewood|mauve|fig|dolce|梅子|豆沙|玫瑰|微醺/.test(lower) || hueLab < 18 || lab.L < 54) {
      return 'rose-wine';
    }
    if (hueLab >= 27) return 'coral-orange';
    return 'peach-pink';
  }

  if (category === 'eyeshadow') {
    if (lab.L < 38 && chroma < 24) return 'smoky-charcoal';
    if (lab.L > 65 || /champagne|gold|pearl|space|shimmer|glitter|香槟|碎钻|鎏金/.test(lower)) {
      return 'champagne-gold';
    }
    if (/rose|plum|berry|mauve|pink|violet|lavender|粉|紫|玫瑰/.test(lower) || hueLab < 22) {
      return 'rose-plum';
    }
    if (hueLab >= 34 && chroma >= 30) return 'sunset-orange';
    return 'earth-brown';
  }

  if (category === 'brow') {
    if (lab.L < 28 || /black|ebony|granite|黑/.test(lower)) return 'natural-black';
    if (/taupe|ash|grey|gray|stone|灰|亚麻/.test(lower) || lab.b < 11) return 'ash-brown';
    if (lab.L > 44 || /blonde|warm|auburn|walnut|浅|暖|栗/.test(lower)) return 'warm-brown';
    return 'dark-brown';
  }

  if (category === 'foundation') {
    if (lab.L < 56) return 'deep-tan';
    if (lab.L < 74) return 'medium-natural';
    if (/cool|pink|rose|c0|cr|oslo|粉|冷/.test(lower) || lab.a > lab.b * 0.72) return 'fair-cool';
    if (/warm|gold|yellow|bone|w1|bo-|gobi|黄|暖/.test(lower) || lab.b > lab.a * 1.8) return 'fair-warm';
    return 'fair-neutral';
  }

  // Lipstick classification
  if (/番茄|砖红|橘棕|脏橘|胡萝卜|南瓜|赤茶|红棕|铁锈|枫叶|chili|terracotta|brick|rust|spice|cinnamon|sultan|ginger|tangerine|orange|copper|mahogany|cedar|amber/.test(lower)) {
    if (chroma >= 18) return 'brick-orange';
  }
  if (/浆果|梅子|车厘子|姨妈|酒红|葡萄酒|黑莓|berry|plum|wine|burgundy|merlot|raisin|violet|grape|bordeaux|cherry|blackberry|mulberry/.test(lower)) {
    if (hueLab < 24 || lab.L < 38) return 'berry-plum';
  }
  if (/奶茶|裸色|吃土|摩卡|可可|杏仁|燕麦|乌龙|nude|taupe|beige|mocha|latte|teddy|caramel|honey|sand|tan|chai|cocoa|brown/.test(lower)) {
    if (chroma < 38 || lab.L > 52) return 'nude-tea';
  }
  if (/豆沙|干枯玫瑰|玫瑰|rose|mauve|fig|petal|dusty/.test(lower)) {
    if (hueLab < 32 && chroma < 46) return 'rose-bean';
  }

  if (chroma < 26 || (lab.L > 56 && chroma < 40 && hueLab > 12)) {
    return 'nude-tea';
  }
  if (hueLab <= 10 || (lab.L < 31 && hueLab < 18)) {
    return 'berry-plum';
  }
  if (hueLab >= 27 && chroma >= 26) {
    if (lab.L > 62 && hueLab < 44 && chroma < 55) return 'coral-pink';
    return 'brick-orange';
  }
  if (lab.L >= 54 && chroma >= 34) {
    return 'coral-pink';
  }
  if (chroma < 46 && lab.L >= 38) {
    return 'rose-bean';
  }
  return 'classic-red';
}

function recommendUndertones(category, colorFamily, hex) {
  if (category === 'foundation') {
    if (colorFamily === 'fair-cool') return ['cool', 'neutral'];
    if (colorFamily === 'fair-warm') return ['warm', 'olive', 'neutral'];
    if (colorFamily === 'deep-tan') return ['warm', 'olive', 'neutral'];
    return ['neutral', 'warm', 'cool', 'olive'];
  }
  if (category === 'brow') {
    return colorFamily === 'warm-brown' ? ['warm', 'neutral'] : ['cool', 'neutral', 'warm', 'olive'];
  }
  if (category === 'blush' || category === 'eyeshadow') {
    if (colorFamily === 'coral-orange' || colorFamily === 'sunset-orange') return ['warm', 'neutral', 'olive'];
    if (colorFamily === 'expanding-pink' || colorFamily === 'rose-plum') return ['cool', 'neutral'];
    return ['warm', 'cool', 'neutral', 'olive'];
  }

  const { r, g, b } = hexToRgb(hex);
  const lab = rgbToLab(r, g, b);
  const hueLab = (Math.atan2(lab.b, lab.a) * 180) / Math.PI;
  switch (colorFamily) {
    case 'brick-orange':
      return lab.L < 48 ? ['warm', 'neutral', 'olive', 'cool'] : ['warm', 'neutral', 'olive'];
    case 'classic-red':
      return ['cool', 'neutral', 'warm', 'olive'];
    case 'berry-plum':
      return ['cool', 'olive', 'neutral'];
    case 'rose-bean':
      return hueLab > 18 ? ['warm', 'neutral', 'cool', 'olive'] : ['cool', 'neutral', 'olive'];
    case 'nude-tea':
      return hueLab > 24 ? ['warm', 'neutral', 'olive'] : ['neutral', 'cool', 'warm'];
    case 'coral-pink':
      return hueLab > 24 ? ['warm', 'neutral'] : ['cool', 'neutral'];
    default:
      return ['neutral', 'warm', 'cool'];
  }
}

function normalizeHex(hex) {
  let cleaned = String(hex || '').trim().toUpperCase();
  if (!cleaned.startsWith('#')) cleaned = `#${cleaned}`;
  if (/^#[0-9A-F]{6}$/.test(cleaned)) return cleaned;
  if (/^#[0-9A-F]{3}$/.test(cleaned)) {
    return `#${cleaned[1]}${cleaned[1]}${cleaned[2]}${cleaned[2]}${cleaned[3]}${cleaned[3]}`;
  }
  return null;
}

function makeSlug(category, brandId, series, code, name, seenIds) {
  const raw = `${category}-${brandId}-${code}-${name}-${series}`
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
  let candidate = raw || `${category}-${brandId}-shade`;
  let idx = 2;
  while (seenIds.has(candidate)) {
    candidate = `${raw}-${idx++}`;
  }
  seenIds.add(candidate);
  return candidate;
}

async function ensureDir(dir) {
  await fs.mkdir(dir, { recursive: true });
}

async function downloadFaceLandmarkerModel() {
  const targetDir = path.join(ROOT, 'public', 'models');
  const targetFile = path.join(targetDir, 'face_landmarker.task');
  await ensureDir(targetDir);

  try {
    const stat = await fs.stat(targetFile);
    if (stat.size > 1_000_000) {
      console.log(`[assets] face_landmarker.task already cached (${(stat.size / 1e6).toFixed(2)} MB)`);
      return;
    }
  } catch {
    // download
  }

  console.log('[assets] Downloading MediaPipe face_landmarker.task...');
  const res = await fetch(MEDIAPIPE_MODEL_URL);
  if (!res.ok) throw new Error(`Failed to fetch face_landmarker.task: ${res.status}`);
  const buffer = Buffer.from(await res.arrayBuffer());
  await fs.writeFile(targetFile, buffer);
  console.log(`[assets] Saved face_landmarker.task (${(buffer.length / 1e6).toFixed(2)} MB)`);
}

async function copyMediaPipeWasm() {
  const srcDir = path.join(ROOT, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');
  const destDir = path.join(ROOT, 'public', 'wasm');
  await ensureDir(destDir);

  const entries = await fs.readdir(srcDir, { withFileTypes: true });
  let count = 0;
  for (const entry of entries) {
    if (entry.isFile()) {
      await fs.copyFile(path.join(srcDir, entry.name), path.join(destDir, entry.name));
      count++;
    }
  }
  console.log(`[assets] Copied ${count} MediaPipe WASM runtime files to public/wasm/`);
}

async function fetchTextSafe(url, label) {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 16000);
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
      }
    });
    clearTimeout(timer);
    if (!res.ok) {
      console.warn(`[assets] ${label} HTTP ${res.status}, skipping`);
      return null;
    }
    return await res.text();
  } catch (err) {
    console.warn(`[assets] ${label} fetch error: ${err.message}, skipping`);
    return null;
  }
}

async function fetchJsonSafe(url, label) {
  const txt = await fetchTextSafe(url, label);
  if (!txt) return null;
  try {
    return JSON.parse(txt);
  } catch {
    return null;
  }
}

async function fetchOfficialElcPageShades(pageSpec) {
  const html = await fetchTextSafe(pageSpec.url, pageSpec.label);
  if (!html) return [];
  const m =
    html.match(/var page_data = (\{[\s\S]*?\});\s*<\/script>/) ||
    html.match(/id="page_data"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) {
    console.warn(`[assets] ${pageSpec.label} no page_data JSON found`);
    return [];
  }
  try {
    const data = JSON.parse(m[1]);
    const extracted = [];

    const walk = (node) => {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node.skus) && (node.PROD_RGN_NAME || node.PRODUCT_NAME)) {
        const series = String(node.PROD_RGN_NAME || node.PRODUCT_NAME || '').trim();
        for (const sku of node.skus) {
          if (!sku || !sku.HEX_VALUE_STRING || !sku.SHADENAME) continue;
          const rawShade = String(sku.SHADENAME).trim();
          const desc = String(sku.SHADE_DESCRIPTION || sku.FINISH || '').trim();
          const parenCode = rawShade.match(/\((\w{1,8})\)\s*$/);
          const leadCode = rawShade.match(/^([A-Z]{0,3}\d{1,4}[A-Z]?)\b/i);
          const code = parenCode ? parenCode[1] : leadCode ? leadCode[1] : rawShade.slice(0, 18);
          const name = desc ? `${rawShade} · ${desc}` : rawShade;
          extracted.push({
            category: pageSpec.category,
            brandId: pageSpec.brandId,
            brandName: pageSpec.brandName,
            brandEn: pageSpec.brandEn,
            series,
            code,
            name,
            hex: sku.HEX_VALUE_STRING,
            finish: inferFinish(`${series} ${sku.FINISH || ''} ${desc} ${rawShade}`, pageSpec.category),
            isIconic: /best seller|top rated/i.test(String(sku.MISC_FLAG_TEXT || '')),
            source: pageSpec.label
          });
        }
      }
      for (const val of Object.values(node)) {
        walk(val);
      }
    };

    walk(data);
    return extracted;
  } catch (err) {
    console.warn(`[assets] ${pageSpec.label} parse error: ${err.message}`);
    return [];
  }
}

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function resolveExternalBrand(rawBrand) {
  const key = String(rawBrand || '').trim().toLowerCase();
  if (!key) return null;
  if (EXTERNAL_BRAND_MAP[key]) return EXTERNAL_BRAND_MAP[key];
  const cleanId = key.replace(/[^a-z0-9]+/g, '');
  const title = String(rawBrand)
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
  return { brandId: cleanId || 'other', brandName: title, brandEn: title };
}

async function buildAllCosmeticDatasets() {
  const buckets = {
    lipstick: [],
    blush: [],
    eyeshadow: [],
    brow: [],
    foundation: []
  };

  const seenIds = new Set();
  const seenKeysByCat = {
    lipstick: new Set(),
    blush: new Set(),
    eyeshadow: new Set(),
    brow: new Set(),
    foundation: new Set()
  };

  const pushItem = (rawItem) => {
    const cat = rawItem.category || 'lipstick';
    if (!buckets[cat]) return;
    const hex = normalizeHex(rawItem.hex);
    if (!hex) return;
    const code = String(rawItem.code || '').trim() || 'Classic';
    const name = String(rawItem.name || '').trim() || code;
    const series = String(rawItem.series || '').trim() || 'Signature Collection';
    const finish = rawItem.finish || inferFinish(`${series} ${name}`, cat);

    const baseName = name.split('·')[0].trim().toLowerCase();
    const dedupName = `${rawItem.brandId}::${code.toLowerCase()}::${baseName}::${finish}`;
    const dedupHex = `${rawItem.brandId}::${series.toLowerCase()}::${hex}`;
    const seen = seenKeysByCat[cat];
    if (seen.has(dedupName) || seen.has(dedupHex)) return;
    seen.add(dedupName);
    seen.add(dedupHex);

    const colorFamily =
      rawItem.colorFamily || classifyColorFamilyByCategory(cat, hex, `${name} ${series}`);
    const id = makeSlug(cat, rawItem.brandId, series, code, name, seenIds);

    buckets[cat].push({
      id,
      category: cat,
      brandId: rawItem.brandId,
      brandName: rawItem.brandName,
      brandEn: rawItem.brandEn,
      series,
      code,
      name,
      hex,
      finish,
      colorFamily,
      recommendedUndertones: recommendUndertones(cat, colorFamily, hex),
      isIconic: Boolean(rawItem.isIconic),
      source: rawItem.source || 'curated'
    });
  };

  // 1. Curated flagship luxury & Asian lines across all 5 categories
  for (const item of CURATED_SHADES) pushItem({ ...item, category: 'lipstick', source: 'curated' });
  for (const item of CURATED_BLUSHES) pushItem({ ...item, source: 'curated' });
  for (const item of CURATED_EYESHADOWS) pushItem({ ...item, source: 'curated' });
  for (const item of CURATED_BROWS) pushItem({ ...item, source: 'curated' });
  for (const item of CURATED_FOUNDATIONS) pushItem({ ...item, source: 'curated' });
  console.log(
    `[assets] Source 1 (curated): lip=${buckets.lipstick.length}, blush=${buckets.blush.length}, shadow=${buckets.eyeshadow.length}, brow=${buckets.brow.length}, found=${buckets.foundation.length}`
  );

  // 2. Global Multi-Region Official Storefronts (MAC CA/AU/JP, BB US/UK/JP, EL CA/JP, Too Faced US)
  const officialResults = await Promise.all(OFFICIAL_ELC_PAGES.map(fetchOfficialElcPageShades));
  for (const list of officialResults) {
    for (const item of list) pushItem(item);
  }
  console.log(
    `[assets] After Source 2 (Global Official Storefronts): lip=${buckets.lipstick.length}, blush=${buckets.blush.length}, shadow=${buckets.eyeshadow.length}, brow=${buckets.brow.length}, found=${buckets.foundation.length}`
  );

  // 3. Ovilia/lipstick (287 shades)
  const ovilia = await fetchJsonSafe(OVILIA_DATASET_URL, 'Ovilia/lipstick');
  if (ovilia?.brands) {
    const iconicCodes = new Set(['999', '52', '12', '49', '43', '42', '304', '306', '315']);
    for (const brand of ovilia.brands) {
      const mapped = OVILIA_BRAND_MAP[brand.name] || resolveExternalBrand(brand.name);
      if (!mapped) continue;
      for (const series of brand.series || []) {
        const finish = inferFinish(series.name, 'lipstick');
        for (const lip of series.lipsticks || []) {
          const code = String(lip.id || '').trim();
          pushItem({
            category: 'lipstick',
            ...mapped,
            series: series.name,
            code,
            name: String(lip.name || '').trim() || `色号 ${code}`,
            hex: lip.color,
            finish,
            isIconic: iconicCodes.has(code),
            source: 'Ovilia/lipstick'
          });
        }
      }
    }
  }

  // 4. Open-CIELAB Cosmetics Dataset (lipstick, lip_oil, blush, bronzer, eyeshadow, foundation)
  const cielabData = await fetchJsonSafe(OPEN_CIELAB_URL, 'open-cielab-cosmetics-dataset');
  if (Array.isArray(cielabData)) {
    const catMap = {
      lipstick: 'lipstick',
      lip_oil: 'lipstick',
      blush: 'blush',
      bronzer: 'blush',
      eyeshadow: 'eyeshadow',
      foundation: 'foundation'
    };
    for (const entry of cielabData) {
      const cat = catMap[entry.category];
      if (!cat) continue;
      const mapped = resolveExternalBrand(entry.brand);
      if (!mapped) continue;
      const series = entry.productName || 'Signature Collection';
      const shadeName = String(entry.shadeName || '').trim();
      const codeMatch = shadeName.match(/^(\d+[A-Z]?)\b/);
      const code = codeMatch ? codeMatch[1] : shadeName.slice(0, 14);
      pushItem({
        category: cat,
        ...mapped,
        series,
        code,
        name: shadeName,
        hex: entry.hex,
        finish: entry.category === 'lip_oil' ? 'gloss' : inferFinish(`${series} ${shadeName}`, cat),
        isIconic: false,
        source: 'open-cielab-cosmetics'
      });
    }
  }

  // 5. Makeup API across ALL 8 cosmetic types
  const makeupResults = await Promise.all(
    MAKEUP_API_ENDPOINTS.map(async (ep) => ({
      category: ep.category,
      data: await fetchJsonSafe(
        `https://makeup-api.herokuapp.com/api/v1/products.json?product_type=${ep.type}`,
        `MakeupAPI-${ep.type}`
      )
    }))
  );
  for (const { category, data } of makeupResults) {
    if (!Array.isArray(data)) continue;
    for (const product of data) {
      const mapped = resolveExternalBrand(product.brand);
      if (!mapped) continue;
      const series = String(product.name || 'Classic').trim();
      const productFinish = inferFinish(`${series} ${product.description || ''}`, category);
      for (const color of product.product_colors || []) {
        if (!color.hex_value) continue;
        const rawName = String(color.colour_name || '').trim();
        if (!rawName) continue;
        const codeMatch = rawName.match(/^([A-Z]{0,3}\d{1,4}[A-Z]?)\b/i);
        const code = codeMatch ? codeMatch[1] : rawName.split(/[\s-]+/).slice(0, 2).join(' ');
        pushItem({
          category,
          ...mapped,
          series,
          code,
          name: rawName,
          hex: color.hex_value,
          finish: inferFinish(`${series} ${rawName}`, category) || productFinish,
          isIconic: false,
          source: 'MakeupAPI'
        });
      }
    }
  }

  // 6. TidyTuesday / The Pudding Sephora + Ulta Foundation Shades (cap at 1,800 diverse shades across top brands)
  const tidyCsv = await fetchTextSafe(TIDY_SHADES_CSV_URL, 'TidyTuesday-allShades');
  if (tidyCsv) {
    const lines = tidyCsv.split(/\r?\n/).slice(1);
    let addedFoundations = 0;
    for (const line of lines) {
      if (addedFoundations >= 1800) break;
      if (!line.trim()) continue;
      const cols = parseCsvLine(line);
      if (cols.length < 10) continue;
      const [brandRaw, productRaw, , descRaw, , , nameRaw, specificRaw, , hexRaw] = cols;
      const mapped = resolveExternalBrand(brandRaw);
      if (!mapped) continue;
      const code = specificRaw && specificRaw !== 'NA' ? specificRaw : (nameRaw !== 'NA' ? nameRaw : 'Shade');
      const label =
        descRaw && descRaw !== 'NA'
          ? descRaw.replace(/\s+selected\s*$/i, '').trim()
          : `${code}`;
      const beforeLen = buckets.foundation.length;
      pushItem({
        category: 'foundation',
        ...mapped,
        series: productRaw || 'Foundation',
        code: code.slice(0, 18),
        name: label.slice(0, 60),
        hex: hexRaw,
        finish: inferFinish(productRaw, 'foundation'),
        isIconic: false,
        source: 'Sephora/Ulta-allShades'
      });
      if (buckets.foundation.length > beforeLen) addedFoundations++;
    }
  }

  const dataDir = path.join(ROOT, 'src', 'data');
  await ensureDir(dataDir);

  const fileMap = {
    lipstick: 'lipsticks.json',
    blush: 'blushes.json',
    eyeshadow: 'eyeshadows.json',
    brow: 'brows.json',
    foundation: 'foundations.json'
  };

  let grandTotal = 0;
  for (const [cat, filename] of Object.entries(fileMap)) {
    const outPath = path.join(dataDir, filename);
    await fs.writeFile(outPath, JSON.stringify(buckets[cat], null, 2), 'utf8');
    const brandCnt = new Set(buckets[cat].map((s) => s.brandId)).size;
    grandTotal += buckets[cat].length;
    console.log(`[assets] Wrote ${filename}: ${buckets[cat].length} shades across ${brandCnt} brands.`);
  }
  console.log(`[assets] Grand Total across 5 cosmetic categories: ${grandTotal} shades!`);
}

async function main() {
  await downloadFaceLandmarkerModel();
  await fetchTryOnAssets();
  await copyMediaPipeWasm();
  await buildAllCosmeticDatasets();
}

main().catch((err) => {
  console.error('[assets] Setup failed:', err);
  process.exit(1);
});

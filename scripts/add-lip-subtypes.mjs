import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LIPSTICKS_PATH = path.resolve(__dirname, '../src/data/lipsticks.json');

function slugify(str) {
  return String(str)
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * 经官网核验的各品类补全色号：
 * - liquid : 唇釉（Liquid Lipstick / Lip Lacquer）
 * - mud    : 唇泥（Lip Mud / Cream Velvet / Powder Kiss Liquid）
 * - tint   : 染唇液 / 唇露（Lip Stain / Lip Tint）
 * - gloss  : 唇蜜 / 唇彩（Lip Gloss / Maximizer / Lip Bath）
 * - oil    : 唇油（Lip Oil）
 * - balm   : 有色润唇膏（Tinted Lip Balm）
 */
const NEW_SUBTYPE_GROUPS = [
  // ==================== 1. Tom Ford 汤姆福特 ====================
  {
    brandId: 'tomford',
    brandName: '汤姆福特 Tom Ford',
    brandEn: 'Tom Ford',
    series: 'Lip Lacquer Liquid Patent 漆光唇釉',
    lipType: 'liquid',
    shades: [
      {
        code: '01',
        name: 'Ravageur 炽焰莓红',
        hex: '#8F1627',
        finish: 'gloss',
        colorFamily: 'classic-red',
        recommendedUndertones: ['cool', 'neutral', 'olive', 'warm'],
        isIconic: true
      },
      {
        code: '02',
        name: 'Exposed 裸粉奶昔',
        hex: '#BC7572',
        finish: 'gloss',
        colorFamily: 'nude-tea',
        recommendedUndertones: ['neutral', 'cool', 'warm'],
        isIconic: true
      },
      {
        code: '03',
        name: 'Stolen Cherry 车厘子漆红',
        hex: '#A81734',
        finish: 'gloss',
        colorFamily: 'classic-red',
        recommendedUndertones: ['cool', 'neutral', 'olive'],
        isIconic: true
      },
      {
        code: '04',
        name: 'Infatuated 复古黑莓浆果',
        hex: '#7A1B38',
        finish: 'gloss',
        colorFamily: 'berry-plum',
        recommendedUndertones: ['cool', 'olive', 'neutral'],
        isIconic: false
      },
      {
        code: '05',
        name: 'No Vacancy 炽烈橘红',
        hex: '#C93024',
        finish: 'gloss',
        colorFamily: 'brick-orange',
        recommendedUndertones: ['warm', 'neutral'],
        isIconic: false
      }
    ]
  },
  {
    brandId: 'tomford',
    brandName: '汤姆福特 Tom Ford',
    brandEn: 'Tom Ford',
    series: 'Lip Lacquer Luxe Vinyl 黑金镜面唇釉',
    lipType: 'liquid',
    shades: [
      {
        code: '01',
        name: 'Insinuate 柔粉裸杏',
        hex: '#C48178',
        finish: 'gloss',
        colorFamily: 'nude-tea',
        recommendedUndertones: ['warm', 'neutral'],
        isIconic: true
      },
      {
        code: '02',
        name: 'Softcore 奶咖粉棕',
        hex: '#B36C68',
        finish: 'gloss',
        colorFamily: 'rose-bean',
        recommendedUndertones: ['neutral', 'cool', 'warm'],
        isIconic: false
      },
      {
        code: '03',
        name: 'Lark 烟熏玫瑰木',
        hex: '#9E5456',
        finish: 'gloss',
        colorFamily: 'rose-bean',
        recommendedUndertones: ['cool', 'olive', 'neutral'],
        isIconic: true
      },
      {
        code: '06',
        name: 'Knockout 浓郁复古正红',
        hex: '#A11824',
        finish: 'gloss',
        colorFamily: 'classic-red',
        recommendedUndertones: ['cool', 'neutral', 'warm', 'olive'],
        isIconic: true
      },
      {
        code: '07',
        name: 'Intimate 玫瑰栗棕',
        hex: '#984B49',
        finish: 'gloss',
        colorFamily: 'brick-orange',
        recommendedUndertones: ['warm', 'olive', 'neutral'],
        isIconic: false
      }
    ]
  },
  {
    brandId: 'tomford',
    brandName: '汤姆福特 Tom Ford',
    brandEn: 'Tom Ford',
    series: 'Lip Lacquer Luxe Matte 黑金丝绒哑光唇釉',
    lipType: 'liquid',
    shades: [
      {
        code: '01M',
        name: 'Darling 柔雾蜜桃玫瑰',
        hex: '#BC6F6C',
        finish: 'velvet',
        colorFamily: 'rose-bean',
        recommendedUndertones: ['neutral', 'warm', 'cool'],
        isIconic: false
      },
      {
        code: '06M',
        name: 'Flame 烈焰橘红',
        hex: '#C43225',
        finish: 'matte',
        colorFamily: 'brick-orange',
        recommendedUndertones: ['warm', 'neutral'],
        isIconic: false
      },
      {
        code: '10M',
        name: 'Pussycat 干枯玫瑰',
        hex: '#A35461',
        finish: 'velvet',
        colorFamily: 'rose-bean',
        recommendedUndertones: ['cool', 'olive', 'neutral'],
        isIconic: true
      }
    ]
  },
  {
    brandId: 'tomford',
    brandName: '汤姆福特 Tom Ford',
    brandEn: 'Tom Ford',
    series: 'Gloss Luxe 奢耀镜光唇蜜',
    lipType: 'gloss',
    shades: [
      {
        code: '02',
        name: 'Aura 晶透桃粉',
        hex: '#D48A92',
        finish: 'gloss',
        colorFamily: 'coral-pink',
        recommendedUndertones: ['cool', 'neutral'],
        isIconic: false
      },
      {
        code: '04',
        name: 'Exquise 烟熏玫瑰蜜',
        hex: '#AE6166',
        finish: 'gloss',
        colorFamily: 'rose-bean',
        recommendedUndertones: ['cool', 'neutral', 'olive'],
        isIconic: true
      },
      {
        code: '08',
        name: 'Inhibition 焦糖奶咖',
        hex: '#A86B5E',
        finish: 'gloss',
        colorFamily: 'nude-tea',
        recommendedUndertones: ['warm', 'neutral', 'olive'],
        isIconic: true
      },
      {
        code: '20',
        name: 'Phantome 清透碎钻粉',
        hex: '#DFB6BC',
        finish: 'shimmer',
        colorFamily: 'coral-pink',
        recommendedUndertones: ['cool', 'neutral', 'warm'],
        isIconic: false
      }
    ]
  },

  // ==================== 2. Chanel 香奈儿 ====================
  {
    brandId: 'chanel',
    brandName: '香奈儿 Chanel',
    brandEn: 'Chanel',
    series: 'Le Rouge Duo Ultra Tenue 双头持色唇釉',
    lipType: 'liquid',
    shades: [
      {
        code: '154',
        name: 'Intense Caramel 焦糖玫瑰红棕',
        hex: '#9A4842',
        finish: 'gloss',
        colorFamily: 'brick-orange',
        recommendedUndertones: ['warm', 'neutral', 'olive'],
        isIconic: true
      },
      {
        code: '40',
        name: 'Light Rose 温柔浅玫瑰',
        hex: '#C46F75',
        finish: 'gloss',
        colorFamily: 'rose-bean',
        recommendedUndertones: ['cool', 'neutral'],
        isIconic: true
      },
      {
        code: '69',
        name: 'Tender Beige 肉桂奶茶裸',
        hex: '#BA7E71',
        finish: 'gloss',
        colorFamily: 'nude-tea',
        recommendedUndertones: ['warm', 'neutral'],
        isIconic: true
      },
      {
        code: '174',
        name: 'Endless Pink 干枯桃粉豆沙',
        hex: '#BD787C',
        finish: 'gloss',
        colorFamily: 'rose-bean',
        recommendedUndertones: ['cool', 'neutral', 'olive'],
        isIconic: true
      },
      {
        code: '182',
        name: 'Light Brown 冰糖肉桂棕',
        hex: '#A46458',
        finish: 'gloss',
        colorFamily: 'nude-tea',
        recommendedUndertones: ['warm', 'olive', 'neutral'],
        isIconic: true
      },
      {
        code: '166',
        name: 'Timeless Beige 烤奶杏裸',
        hex: '#B77B69',
        finish: 'gloss',
        colorFamily: 'nude-tea',
        recommendedUndertones: ['warm', 'neutral'],
        isIconic: false
      },
      {
        code: '48',
        name: 'Soft Rose 经典玫瑰豆沙',
        hex: '#B35762',
        finish: 'gloss',
        colorFamily: 'rose-bean',
        recommendedUndertones: ['cool', 'neutral', 'warm'],
        isIconic: false
      }
    ]
  },
  {
    brandId: 'chanel',
    brandName: '香奈儿 Chanel',
    brandEn: 'Chanel',
    series: 'Rouge Coco Gloss 可可小姐水亮唇蜜',
    lipType: 'gloss',
    shades: [
      {
        code: '722',
        name: 'Noce Moscata 肉桂奶棕蜜',
        hex: '#B67B6B',
        finish: 'gloss',
        colorFamily: 'nude-tea',
        recommendedUndertones: ['warm', 'neutral'],
        isIconic: true
      },
      {
        code: '728',
        name: 'Rose Pulpe 甜嫩果冻玫瑰',
        hex: '#D47A8C',
        finish: 'gloss',
        colorFamily: 'coral-pink',
        recommendedUndertones: ['cool', 'neutral'],
        isIconic: false
      },
      {
        code: '752',
        name: 'Bitter Orange 甜橙琉璃橘',
        hex: '#D65A38',
        finish: 'gloss',
        colorFamily: 'brick-orange',
        recommendedUndertones: ['warm', 'neutral'],
        isIconic: false
      },
      {
        code: '119',
        name: 'Bourgeoisie 细闪玫瑰豆沙',
        hex: '#B86270',
        finish: 'shimmer',
        colorFamily: 'rose-bean',
        recommendedUndertones: ['cool', 'neutral', 'olive'],
        isIconic: true
      }
    ]
  },
  {
    brandId: 'chanel',
    brandName: '香奈儿 Chanel',
    brandEn: 'Chanel',
    series: 'Rouge Coco Baume 白管有色润唇膏',
    lipType: 'balm',
    shades: [
      {
        code: '914',
        name: 'Natural Charm 焦糖奶茶润唇',
        hex: '#B67A68',
        finish: 'sheer',
        colorFamily: 'nude-tea',
        recommendedUndertones: ['warm', 'neutral', 'olive'],
        isIconic: true
      },
      {
        code: '918',
        name: 'My Rose 樱花玫瑰润唇',
        hex: '#CE7884',
        finish: 'sheer',
        colorFamily: 'rose-bean',
        recommendedUndertones: ['cool', 'neutral'],
        isIconic: true
      },
      {
        code: '928',
        name: 'Pink Delight 元气嫩粉润唇',
        hex: '#D87E95',
        finish: 'sheer',
        colorFamily: 'coral-pink',
        recommendedUndertones: ['cool', 'neutral'],
        isIconic: false
      },
      {
        code: '920',
        name: 'In Love 草莓果冻红润唇',
        hex: '#C4454E',
        finish: 'sheer',
        colorFamily: 'classic-red',
        recommendedUndertones: ['warm', 'neutral', 'cool'],
        isIconic: true
      }
    ]
  },

  // ==================== 3. Dior 迪奥 ====================
  {
    brandId: 'dior',
    brandName: '迪奥 Dior',
    brandEn: 'Dior',
    series: 'Addict Lip Glow Oil 魅惑润唇油',
    lipType: 'oil',
    shades: [
      {
        code: '001',
        name: 'Pink 经典冰透樱花粉',
        hex: '#E4A8B8',
        finish: 'gloss',
        colorFamily: 'coral-pink',
        recommendedUndertones: ['cool', 'neutral', 'warm'],
        isIconic: true
      },
      {
        code: '015',
        name: 'Cherry 樱桃果冻水油',
        hex: '#C83B4B',
        finish: 'gloss',
        colorFamily: 'classic-red',
        recommendedUndertones: ['cool', 'neutral', 'warm', 'olive'],
        isIconic: true
      }
    ]
  },
  {
    brandId: 'dior',
    brandName: '迪奥 Dior',
    brandEn: 'Dior',
    series: 'Dior Addict Lip Maximizer 魅惑丰唇蜜',
    lipType: 'gloss',
    shades: [
      {
        code: '009',
        name: 'Intense Rosewood 玫瑰木丰唇蜜',
        hex: '#B3676B',
        finish: 'gloss',
        colorFamily: 'rose-bean',
        recommendedUndertones: ['neutral', 'cool', 'olive'],
        isIconic: true
      },
      {
        code: '018',
        name: 'Intense Spice 肉桂奶咖丰唇蜜',
        hex: '#A8675A',
        finish: 'gloss',
        colorFamily: 'nude-tea',
        recommendedUndertones: ['warm', 'neutral', 'olive'],
        isIconic: true
      },
      {
        code: '024',
        name: 'Intense Brick 冰透砖红丰唇蜜',
        hex: '#AE473E',
        finish: 'gloss',
        colorFamily: 'brick-orange',
        recommendedUndertones: ['warm', 'neutral'],
        isIconic: true
      },
      {
        code: '038',
        name: 'Rose Nude 柔粉奶茶丰唇蜜',
        hex: '#C78A88',
        finish: 'gloss',
        colorFamily: 'nude-tea',
        recommendedUndertones: ['cool', 'neutral', 'warm'],
        isIconic: true
      }
    ]
  },
  {
    brandId: 'dior',
    brandName: '迪奥 Dior',
    brandEn: 'Dior',
    series: 'Addict Lip Tint 魅惑染唇蜜',
    lipType: 'tint',
    shades: [
      {
        code: '541',
        name: 'Natural Sienna 焦糖赤陶染唇蜜',
        hex: '#9E463B',
        finish: 'sheer',
        colorFamily: 'brick-orange',
        recommendedUndertones: ['warm', 'olive', 'neutral'],
        isIconic: true
      },
      {
        code: '351',
        name: 'Natural Nude 裸调玫瑰染唇蜜',
        hex: '#BA7675',
        finish: 'sheer',
        colorFamily: 'nude-tea',
        recommendedUndertones: ['neutral', 'cool', 'warm'],
        isIconic: true
      },
      {
        code: '421',
        name: 'Natural Tea 焦糖乌龙奶茶染唇蜜',
        hex: '#AE6358',
        finish: 'sheer',
        colorFamily: 'nude-tea',
        recommendedUndertones: ['warm', 'neutral', 'olive'],
        isIconic: true
      },
      {
        code: '771',
        name: 'Natural Berry 浆果莓红染唇蜜',
        hex: '#8C2F47',
        finish: 'sheer',
        colorFamily: 'berry-plum',
        recommendedUndertones: ['cool', 'olive', 'neutral'],
        isIconic: true
      }
    ]
  },
  {
    brandId: 'dior',
    brandName: '迪奥 Dior',
    brandEn: 'Dior',
    series: 'Rouge Dior Forever Liquid 烈艳蓝金锁色唇釉',
    lipType: 'liquid',
    shades: [
      {
        code: '200',
        name: 'Forever Dream 锁色奶杏裸棕',
        hex: '#B37364',
        finish: 'matte',
        colorFamily: 'nude-tea',
        recommendedUndertones: ['warm', 'neutral'],
        isIconic: true
      },
      {
        code: '558',
        name: 'Forever Grace 干枯玫瑰豆沙',
        hex: '#A7555D',
        finish: 'matte',
        colorFamily: 'rose-bean',
        recommendedUndertones: ['cool', 'neutral', 'olive'],
        isIconic: true
      },
      {
        code: '637',
        name: 'Forever Sublime 陶土红棕',
        hex: '#9E4034',
        finish: 'matte',
        colorFamily: 'brick-orange',
        recommendedUndertones: ['warm', 'olive', 'neutral'],
        isIconic: false
      },
      {
        code: '741',
        name: 'Forever Star 枫叶砖红',
        hex: '#B5382B',
        finish: 'matte',
        colorFamily: 'brick-orange',
        recommendedUndertones: ['warm', 'neutral'],
        isIconic: true
      },
      {
        code: '820',
        name: 'Forever Unique 复古浓郁红棕',
        hex: '#842E2D',
        finish: 'matte',
        colorFamily: 'brick-orange',
        recommendedUndertones: ['warm', 'olive', 'neutral'],
        isIconic: true
      }
    ]
  },

  // ==================== 4. Givenchy 纪梵希 ====================
  {
    brandId: 'givenchy',
    brandName: '纪梵希 Givenchy',
    brandEn: 'Givenchy',
    series: 'Le Rouge Interdit Cream Velvet 高定禁忌丝绒唇霜',
    lipType: 'mud',
    shades: [
      {
        code: '37',
        name: 'Rouge Grainé 丝绒复古正红',
        hex: '#9B1926',
        finish: 'velvet',
        colorFamily: 'classic-red',
        recommendedUndertones: ['cool', 'neutral', 'olive', 'warm'],
        isIconic: true
      },
      {
        code: '27',
        name: 'Rouge Infusé 树莓红棕唇霜',
        hex: '#9B3A49',
        finish: 'velvet',
        colorFamily: 'rose-bean',
        recommendedUndertones: ['cool', 'olive', 'neutral'],
        isIconic: true
      },
      {
        code: '15',
        name: 'Nude Ambré 琥珀奶杏裸',
        hex: '#B57363',
        finish: 'velvet',
        colorFamily: 'nude-tea',
        recommendedUndertones: ['warm', 'neutral'],
        isIconic: true
      },
      {
        code: '34',
        name: 'Safran Envoûtant 焦糖番红橘棕',
        hex: '#AF432F',
        finish: 'velvet',
        colorFamily: 'brick-orange',
        recommendedUndertones: ['warm', 'olive', 'neutral'],
        isIconic: false
      },
      {
        code: '42',
        name: 'Violet Velours 丝绒浆果梅子',
        hex: '#7A2541',
        finish: 'velvet',
        colorFamily: 'berry-plum',
        recommendedUndertones: ['cool', 'olive'],
        isIconic: false
      }
    ]
  },
  {
    brandId: 'givenchy',
    brandName: '纪梵希 Givenchy',
    brandEn: 'Givenchy',
    series: 'Rose Perfecto Liquid Balm 高定粉丝绒液态润唇蜜',
    lipType: 'balm',
    shades: [
      {
        code: '011',
        name: 'Black Pink 黑粉温变润唇蜜',
        hex: '#B35D73',
        finish: 'gloss',
        colorFamily: 'berry-plum',
        recommendedUndertones: ['cool', 'neutral', 'olive'],
        isIconic: true
      },
      {
        code: '110',
        name: 'Milky Nude 牛奶裸杏润唇蜜',
        hex: '#C48A7E',
        finish: 'gloss',
        colorFamily: 'nude-tea',
        recommendedUndertones: ['warm', 'neutral'],
        isIconic: true
      },
      {
        code: '210',
        name: 'Pink Nude 嫩粉豆沙润唇蜜',
        hex: '#CC7D8A',
        finish: 'gloss',
        colorFamily: 'coral-pink',
        recommendedUndertones: ['cool', 'neutral'],
        isIconic: false
      },
      {
        code: '37L',
        name: 'Rouge Grainé 晶透车厘子润唇蜜',
        hex: '#A82636',
        finish: 'gloss',
        colorFamily: 'classic-red',
        recommendedUndertones: ['cool', 'neutral', 'warm'],
        isIconic: true
      }
    ]
  },

  // ==================== 5. YSL 圣罗兰 ====================
  {
    brandId: 'ysl',
    brandName: '圣罗兰 YSL',
    brandEn: 'YSL',
    series: 'Tatouage Couture Velvet Cream 黑盖丝绒唇釉',
    lipType: 'liquid',
    shades: [
      {
        code: '216',
        name: 'Nude Emblem 烟熏玫瑰豆沙',
        hex: '#A85C62',
        finish: 'velvet',
        colorFamily: 'rose-bean',
        recommendedUndertones: ['cool', 'neutral', 'olive'],
        isIconic: true
      },
      {
        code: '204',
        name: 'Beige Underground 温柔白桃奶杏',
        hex: '#BD7970',
        finish: 'velvet',
        colorFamily: 'nude-tea',
        recommendedUndertones: ['warm', 'neutral'],
        isIconic: true
      },
      {
        code: '212',
        name: 'Rouge Rebel 复古焦糖烂番茄',
        hex: '#B1322B',
        finish: 'velvet',
        colorFamily: 'brick-orange',
        recommendedUndertones: ['warm', 'olive', 'neutral'],
        isIconic: true
      },
      {
        code: '201',
        name: 'Rouge Tatouage 丝绒蓝调正红',
        hex: '#A71728',
        finish: 'velvet',
        colorFamily: 'classic-red',
        recommendedUndertones: ['cool', 'neutral', 'olive'],
        isIconic: false
      }
    ]
  },
  {
    brandId: 'ysl',
    brandName: '圣罗兰 YSL',
    brandEn: 'YSL',
    series: 'Loveshine Plumping Lip Oil 银管水光唇油',
    lipType: 'oil',
    shades: [
      {
        code: '44',
        name: 'Nude Lavallière 冰透裸玫瑰唇油',
        hex: '#C47E84',
        finish: 'gloss',
        colorFamily: 'rose-bean',
        recommendedUndertones: ['cool', 'neutral', 'warm'],
        isIconic: true
      },
      {
        code: '201',
        name: 'Rosewood Blush 玫瑰木水光唇油',
        hex: '#B36667',
        finish: 'gloss',
        colorFamily: 'rose-bean',
        recommendedUndertones: ['warm', 'neutral', 'olive'],
        isIconic: true
      },
      {
        code: '01',
        name: 'Thunder Stealer 冰透星钻唇油',
        hex: '#DFB9C4',
        finish: 'shimmer',
        colorFamily: 'coral-pink',
        recommendedUndertones: ['cool', 'neutral', 'warm'],
        isIconic: false
      }
    ]
  },

  // ==================== 6. Gucci 古驰 ====================
  {
    brandId: 'gucci',
    brandName: '古驰 Gucci',
    brandEn: 'Gucci',
    series: 'Rouge à Lèvres Liquide Mat 倾色云雾丝绒唇釉',
    lipType: 'mud',
    shades: [
      {
        code: '505',
        name: 'Janet Rust 锈红焦糖云雾',
        hex: '#A13A2D',
        finish: 'velvet',
        colorFamily: 'brick-orange',
        recommendedUndertones: ['warm', 'olive', 'neutral'],
        isIconic: true
      },
      {
        code: '208',
        name: 'They Met in Argentina 暖调玫瑰木',
        hex: '#B86A66',
        finish: 'velvet',
        colorFamily: 'rose-bean',
        recommendedUndertones: ['warm', 'neutral', 'cool'],
        isIconic: true
      },
      {
        code: '25',
        name: 'Goldie Red 复古高定正红',
        hex: '#AD1C25',
        finish: 'velvet',
        colorFamily: 'classic-red',
        recommendedUndertones: ['cool', 'neutral', 'warm', 'olive'],
        isIconic: true
      },
      {
        code: '203',
        name: 'Mildred Rosewood 烟熏玫瑰棕',
        hex: '#A15B5C',
        finish: 'velvet',
        colorFamily: 'rose-bean',
        recommendedUndertones: ['cool', 'olive', 'neutral'],
        isIconic: false
      }
    ]
  },

  // ==================== 7. MAC 魅可 ====================
  {
    brandId: 'mac',
    brandName: '魅可 MAC',
    brandEn: 'MAC',
    series: 'Powder Kiss Liquid Lipcolour 尤雾弹柔雾唇泥',
    lipType: 'mud',
    shades: [
      {
        code: '991',
        name: 'Devoted To Chili 柔雾小辣椒唇泥',
        hex: '#AE3229',
        finish: 'velvet',
        colorFamily: 'brick-orange',
        recommendedUndertones: ['warm', 'olive', 'neutral'],
        isIconic: true
      },
      {
        code: '989',
        name: 'Mull It Over 白桃蜜茶唇泥',
        hex: '#BA766B',
        finish: 'velvet',
        colorFamily: 'nude-tea',
        recommendedUndertones: ['warm', 'neutral'],
        isIconic: true
      },
      {
        code: '997',
        name: 'Over The Taupe 奶咖土棕唇泥',
        hex: '#9E6E61',
        finish: 'velvet',
        colorFamily: 'nude-tea',
        recommendedUndertones: ['warm', 'olive', 'neutral'],
        isIconic: true
      },
      {
        code: '982',
        name: 'Marrakesh-mere 焦糖脏橘棕唇泥',
        hex: '#963A29',
        finish: 'velvet',
        colorFamily: 'brick-orange',
        recommendedUndertones: ['warm', 'olive'],
        isIconic: true
      },
      {
        code: '998',
        name: 'Sorry Not Sorry 暖橘南瓜唇泥',
        hex: '#C45335',
        finish: 'velvet',
        colorFamily: 'brick-orange',
        recommendedUndertones: ['warm', 'neutral'],
        isIconic: false
      }
    ]
  },
  {
    brandId: 'mac',
    brandName: '魅可 MAC',
    brandEn: 'MAC',
    series: 'Locked Kiss Ink 24HR 锁色持妆唇釉',
    lipType: 'liquid',
    shades: [
      {
        code: '67',
        name: 'Meticulous 奶杏玫瑰锁色唇釉',
        hex: '#B97872',
        finish: 'matte',
        colorFamily: 'nude-tea',
        recommendedUndertones: ['neutral', 'warm', 'cool'],
        isIconic: true
      },
      {
        code: '88',
        name: 'Ruby True 锁色复古正红',
        hex: '#A81526',
        finish: 'matte',
        colorFamily: 'classic-red',
        recommendedUndertones: ['cool', 'neutral', 'olive'],
        isIconic: true
      },
      {
        code: '99',
        name: 'Extra Chili 持色小辣椒',
        hex: '#AE3126',
        finish: 'matte',
        colorFamily: 'brick-orange',
        recommendedUndertones: ['warm', 'olive', 'neutral'],
        isIconic: true
      },
      {
        code: '61',
        name: 'Mischief 焦糖红茶',
        hex: '#A75E50',
        finish: 'matte',
        colorFamily: 'nude-tea',
        recommendedUndertones: ['warm', 'neutral'],
        isIconic: false
      }
    ]
  },

  // ==================== 8. Guerlain 娇兰 ====================
  {
    brandId: 'guerlain',
    brandName: '娇兰 Guerlain',
    brandEn: 'Guerlain',
    series: 'KissKiss Bee Glow Oil 亲亲蜂蜜润唇油',
    lipType: 'oil',
    shades: [
      {
        code: '258',
        name: 'Rose Glow 玫瑰蜂蜜唇油',
        hex: '#D6899A',
        finish: 'gloss',
        colorFamily: 'coral-pink',
        recommendedUndertones: ['cool', 'neutral'],
        isIconic: true
      },
      {
        code: '309',
        name: 'Honey Glow 蜂蜜裸金唇油',
        hex: '#CFA084',
        finish: 'gloss',
        colorFamily: 'nude-tea',
        recommendedUndertones: ['warm', 'neutral'],
        isIconic: true
      },
      {
        code: '775',
        name: 'Poppy Glow 虞美人果红唇油',
        hex: '#C43949',
        finish: 'gloss',
        colorFamily: 'classic-red',
        recommendedUndertones: ['cool', 'neutral', 'warm'],
        isIconic: true
      },
      {
        code: '809',
        name: 'Lavender Glow 冰透浆果唇油',
        hex: '#9B486A',
        finish: 'gloss',
        colorFamily: 'berry-plum',
        recommendedUndertones: ['cool', 'olive'],
        isIconic: false
      }
    ]
  },

  // ==================== 9. Clarins 娇韵诗 (NEW BRAND) ====================
  {
    brandId: 'clarins',
    brandName: '娇韵诗 Clarins',
    brandEn: 'Clarins',
    series: 'Lip Comfort Oil 弹润植萃美唇油',
    lipType: 'oil',
    shades: [
      {
        code: '01',
        name: 'Honey 经典蜂蜜原色唇油',
        hex: '#E2B488',
        finish: 'gloss',
        colorFamily: 'nude-tea',
        recommendedUndertones: ['warm', 'neutral', 'cool', 'olive'],
        isIconic: true
      },
      {
        code: '03',
        name: 'Cherry 樱桃果冻红唇油',
        hex: '#C43242',
        finish: 'gloss',
        colorFamily: 'classic-red',
        recommendedUndertones: ['cool', 'neutral', 'warm', 'olive'],
        isIconic: true
      },
      {
        code: '04',
        name: 'Pitaya 火龙果甜粉唇油',
        hex: '#D4577A',
        finish: 'gloss',
        colorFamily: 'coral-pink',
        recommendedUndertones: ['cool', 'neutral'],
        isIconic: true
      },
      {
        code: '08',
        name: 'Strawberry 草莓水光唇油',
        hex: '#D64855',
        finish: 'gloss',
        colorFamily: 'coral-pink',
        recommendedUndertones: ['warm', 'neutral', 'cool'],
        isIconic: true
      },
      {
        code: '09',
        name: 'Chocolate 冰透巧克力唇油',
        hex: '#8C4E41',
        finish: 'gloss',
        colorFamily: 'nude-tea',
        recommendedUndertones: ['warm', 'olive', 'neutral'],
        isIconic: true
      }
    ]
  },
  {
    brandId: 'clarins',
    brandName: '娇韵诗 Clarins',
    brandEn: 'Clarins',
    series: 'Water Lip Stain 植萃亲亲染唇露',
    lipType: 'tint',
    shades: [
      {
        code: '01',
        name: 'Rose Water 玫瑰水染唇露',
        hex: '#C95A6E',
        finish: 'sheer',
        colorFamily: 'rose-bean',
        recommendedUndertones: ['cool', 'neutral'],
        isIconic: true
      },
      {
        code: '03',
        name: 'Red Water 樱桃水红染唇露',
        hex: '#C22B3A',
        finish: 'sheer',
        colorFamily: 'classic-red',
        recommendedUndertones: ['cool', 'neutral', 'warm'],
        isIconic: true
      },
      {
        code: '04',
        name: 'Violet Water 浆果梅子染唇露',
        hex: '#923057',
        finish: 'sheer',
        colorFamily: 'berry-plum',
        recommendedUndertones: ['cool', 'olive'],
        isIconic: false
      },
      {
        code: '07',
        name: 'Sparkling Rose 细闪玫瑰露',
        hex: '#CC6B7D',
        finish: 'shimmer',
        colorFamily: 'coral-pink',
        recommendedUndertones: ['cool', 'neutral'],
        isIconic: false
      }
    ]
  },

  // ==================== 10. Benefit 贝玲妃 ====================
  {
    brandId: 'benefit',
    brandName: '贝玲妃 Benefit',
    brandEn: 'Benefit',
    series: 'Benetint 玫瑰胭脂水染唇液',
    lipType: 'tint',
    shades: [
      {
        code: 'Benetint',
        name: 'Rose 经典玫瑰胭脂染唇液',
        hex: '#C63D55',
        finish: 'sheer',
        colorFamily: 'classic-red',
        recommendedUndertones: ['cool', 'neutral', 'warm', 'olive'],
        isIconic: true
      },
      {
        code: 'Lovetint',
        name: 'Fiery Red 炽热樱桃染唇液',
        hex: '#C92834',
        finish: 'sheer',
        colorFamily: 'classic-red',
        recommendedUndertones: ['warm', 'neutral', 'cool'],
        isIconic: true
      },
      {
        code: 'Floratint',
        name: 'Desert Rose 沙漠玫瑰豆沙染唇液',
        hex: '#B35D63',
        finish: 'sheer',
        colorFamily: 'rose-bean',
        recommendedUndertones: ['neutral', 'olive', 'warm'],
        isIconic: true
      },
      {
        code: 'Chachatint',
        name: 'Mango 芒果珊瑚橘染唇液',
        hex: '#DC6B54',
        finish: 'sheer',
        colorFamily: 'coral-pink',
        recommendedUndertones: ['warm', 'neutral'],
        isIconic: false
      }
    ]
  },

  // ==================== 11. Rare Beauty ====================
  {
    brandId: 'rarebeauty',
    brandName: 'Rare Beauty',
    brandEn: 'Rare Beauty',
    series: 'Soft Pinch Tinted Lip Oil 轻盈染唇油',
    lipType: 'oil',
    shades: [
      {
        code: 'Hope',
        name: 'Hope 裸调玫瑰木唇油',
        hex: '#B86E70',
        finish: 'gloss',
        colorFamily: 'rose-bean',
        recommendedUndertones: ['neutral', 'cool', 'warm'],
        isIconic: true
      },
      {
        code: 'Joy',
        name: 'Joy 蜜桃暖橘唇油',
        hex: '#D46E59',
        finish: 'gloss',
        colorFamily: 'coral-pink',
        recommendedUndertones: ['warm', 'neutral'],
        isIconic: true
      },
      {
        code: 'Happy',
        name: 'Happy 嫩粉甜莓唇油',
        hex: '#CE627C',
        finish: 'gloss',
        colorFamily: 'coral-pink',
        recommendedUndertones: ['cool', 'neutral'],
        isIconic: true
      },
      {
        code: 'Affection',
        name: 'Affection 浆果玫瑰唇油',
        hex: '#963A4E',
        finish: 'gloss',
        colorFamily: 'berry-plum',
        recommendedUndertones: ['cool', 'olive', 'neutral'],
        isIconic: true
      }
    ]
  },

  // ==================== 12. Fenty Beauty ====================
  {
    brandId: 'fenty',
    brandName: 'Fenty Beauty',
    brandEn: 'Fenty Beauty',
    series: 'Gloss Bomb Universal Lip Luminizer 星尘炸弹唇蜜',
    lipType: 'gloss',
    shades: [
      {
        code: 'Glass Slipper',
        name: 'Glass Slipper 透明镜面玻璃唇蜜',
        hex: '#EBD3D6',
        finish: 'gloss',
        colorFamily: 'nude-tea',
        recommendedUndertones: ['cool', 'neutral', 'warm', 'olive'],
        isIconic: true
      },
      {
        code: 'Fenty Glow',
        name: 'Fenty Glow 玫瑰裸金细闪唇蜜',
        hex: '#BA786D',
        finish: 'shimmer',
        colorFamily: 'nude-tea',
        recommendedUndertones: ['warm', 'neutral', 'olive'],
        isIconic: true
      }
    ]
  },

  // ==================== 13. Prada Beauty 普拉达 ====================
  {
    brandId: 'prada',
    brandName: '普拉达 Prada Beauty',
    brandEn: 'Prada',
    series: 'Balm Optimizing Care 普拉达高定润唇膏',
    lipType: 'balm',
    shades: [
      {
        code: 'U000',
        name: 'Prada Green 经典绿管哑光润唇膏',
        hex: '#D8A6A8',
        finish: 'sheer',
        colorFamily: 'nude-tea',
        recommendedUndertones: ['cool', 'neutral', 'warm', 'olive'],
        isIconic: true
      },
      {
        code: 'U001',
        name: 'Astral Pink 蓝管温变樱花粉润唇膏',
        hex: '#D97B97',
        finish: 'sheer',
        colorFamily: 'coral-pink',
        recommendedUndertones: ['cool', 'neutral', 'warm'],
        isIconic: true
      },
      {
        code: 'U010',
        name: 'Maple 枫糖红棕润唇膏',
        hex: '#A5574D',
        finish: 'sheer',
        colorFamily: 'brick-orange',
        recommendedUndertones: ['warm', 'olive', 'neutral'],
        isIconic: true
      },
      {
        code: 'U013',
        name: 'Guava 番石榴清透粉润唇膏',
        hex: '#CF747C',
        finish: 'sheer',
        colorFamily: 'coral-pink',
        recommendedUndertones: ['cool', 'neutral', 'warm'],
        isIconic: false
      }
    ]
  },

  // ==================== 14. Valentino 华伦天奴 ====================
  {
    brandId: 'valentino',
    brandName: '华伦天奴 Valentino',
    brandEn: 'Valentino',
    series: 'Liquirosso 2-in-1 丝绒雾面唇釉',
    lipType: 'mud',
    shades: [
      {
        code: '111A',
        name: 'Undressed Velvet 焦糖红棕唇釉',
        hex: '#9A443C',
        finish: 'velvet',
        colorFamily: 'brick-orange',
        recommendedUndertones: ['warm', 'olive', 'neutral'],
        isIconic: true
      },
      {
        code: '22R',
        name: 'Rosso Valentino 高定正红唇釉',
        hex: '#AD1A27',
        finish: 'velvet',
        colorFamily: 'classic-red',
        recommendedUndertones: ['cool', 'neutral', 'warm', 'olive'],
        isIconic: true
      },
      {
        code: '109R',
        name: 'Soft Rebel 温柔豆沙粉唇釉',
        hex: '#B7686D',
        finish: 'velvet',
        colorFamily: 'rose-bean',
        recommendedUndertones: ['cool', 'neutral'],
        isIconic: false
      }
    ]
  },

  // ==================== 15. Hermès 爱马仕 ====================
  {
    brandId: 'hermes',
    brandName: '爱马仕 Hermès',
    brandEn: 'Hermes',
    series: 'Hermèsistible 润泽果香唇油',
    lipType: 'oil',
    shades: [
      {
        code: '01',
        name: 'Beige Sapotille 人心果奶杏唇油',
        hex: '#C68D79',
        finish: 'gloss',
        colorFamily: 'nude-tea',
        recommendedUndertones: ['warm', 'neutral'],
        isIconic: true
      },
      {
        code: '03',
        name: 'Rose Pitaya 火龙果玫瑰唇油',
        hex: '#CF6B84',
        finish: 'gloss',
        colorFamily: 'coral-pink',
        recommendedUndertones: ['cool', 'neutral'],
        isIconic: true
      },
      {
        code: '04',
        name: 'Rouge Amarelle 酸樱桃红唇油',
        hex: '#C43845',
        finish: 'gloss',
        colorFamily: 'classic-red',
        recommendedUndertones: ['cool', 'neutral', 'warm'],
        isIconic: true
      }
    ]
  },

  // ==================== 16. Charlotte Tilbury ====================
  {
    brandId: 'ct',
    brandName: 'Charlotte Tilbury',
    brandEn: 'Charlotte Tilbury',
    series: 'Collagen Lip Bath 胶原丰盈唇蜜',
    lipType: 'gloss',
    shades: [
      {
        code: 'Pillow Talk',
        name: 'Pillow Talk 裸粉玫瑰丰盈唇蜜',
        hex: '#C48182',
        finish: 'gloss',
        colorFamily: 'rose-bean',
        recommendedUndertones: ['neutral', 'cool', 'warm'],
        isIconic: true
      },
      {
        code: 'Walk of No Shame',
        name: 'Walk of No Shame 浆果玫瑰红唇蜜',
        hex: '#A94651',
        finish: 'gloss',
        colorFamily: 'rose-bean',
        recommendedUndertones: ['warm', 'olive', 'neutral'],
        isIconic: true
      },
      {
        code: 'Refresh Rose',
        name: 'Refresh Rose 清透冰粉唇蜜',
        hex: '#DFB1B7',
        finish: 'gloss',
        colorFamily: 'coral-pink',
        recommendedUndertones: ['cool', 'neutral', 'warm'],
        isIconic: false
      }
    ]
  },

  // ==================== 17. Lancôme 兰蔻 ====================
  {
    brandId: 'lancome',
    brandName: '兰蔻 Lancôme',
    brandEn: 'Lancome',
    series: 'Juicy Tubes 经典果冻亮唇蜜',
    lipType: 'gloss',
    shades: [
      {
        code: '01',
        name: 'Pure 透明水晶果冻唇蜜',
        hex: '#ECCFD4',
        finish: 'gloss',
        colorFamily: 'coral-pink',
        recommendedUndertones: ['cool', 'neutral', 'warm', 'olive'],
        isIconic: true
      },
      {
        code: '02',
        name: 'Spring Fling 樱花嫩粉唇蜜',
        hex: '#DB8A9E',
        finish: 'gloss',
        colorFamily: 'coral-pink',
        recommendedUndertones: ['cool', 'neutral'],
        isIconic: true
      },
      {
        code: '05',
        name: 'Marshmallow Electro 糖霜玫瑰唇蜜',
        hex: '#CA798B',
        finish: 'shimmer',
        colorFamily: 'rose-bean',
        recommendedUndertones: ['cool', 'neutral'],
        isIconic: false
      },
      {
        code: '07',
        name: 'Magic Spell 浆果细闪唇蜜',
        hex: '#9D3E59',
        finish: 'shimmer',
        colorFamily: 'berry-plum',
        recommendedUndertones: ['cool', 'olive', 'neutral'],
        isIconic: false
      }
    ]
  }
];

function main() {
  const existing = JSON.parse(fs.readFileSync(LIPSTICKS_PATH, 'utf8'));
  const existingIds = new Set(existing.map((s) => s.id));
  const existingKey = new Set(
    existing.map((s) => `${s.brandId}||${s.series.toLowerCase()}||${String(s.code).toLowerCase()}`)
  );

  let addedCount = 0;
  let updatedTypeCount = 0;
  const toInsert = [];

  for (const group of NEW_SUBTYPE_GROUPS) {
    for (const item of group.shades) {
      const id = `lipstick-${group.brandId}-${slugify(item.code)}-${slugify(item.name)}-${slugify(group.series)}`;
      const key = `${group.brandId}||${group.series.toLowerCase()}||${String(item.code).toLowerCase()}`;

      if (existingIds.has(id) || existingKey.has(key)) {
        // Ensure lipType is set if already present
        const found = existing.find(
          (s) =>
            s.id === id ||
            `${s.brandId}||${s.series.toLowerCase()}||${String(s.code).toLowerCase()}` === key
        );
        if (found && !found.lipType) {
          found.lipType = group.lipType;
          updatedTypeCount++;
        }
        continue;
      }

      const shadeObj = {
        id,
        category: 'lipstick',
        brandId: group.brandId,
        brandName: group.brandName,
        brandEn: group.brandEn,
        series: group.series,
        code: item.code,
        name: item.name,
        hex: item.hex.toUpperCase(),
        finish: item.finish,
        colorFamily: item.colorFamily,
        recommendedUndertones: item.recommendedUndertones,
        isIconic: item.isIconic,
        source: 'curated',
        lipType: group.lipType
      };
      toInsert.push(shadeObj);
      existingIds.add(id);
      existingKey.add(key);
      addedCount++;
    }
  }

  // Append newly added shades cleanly
  const merged = [...existing, ...toInsert];
  fs.writeFileSync(LIPSTICKS_PATH, JSON.stringify(merged, null, 2) + '\n', 'utf8');

  // Print distribution by lipType
  const byType = {};
  for (const s of toInsert) {
    byType[s.lipType] = (byType[s.lipType] || 0) + 1;
  }
  console.log(`Added ${addedCount} official subtype shades (updated ${updatedTypeCount} existing). Total shades: ${merged.length}`);
  console.log('Added breakdown by lipType:', byType);
}

main();

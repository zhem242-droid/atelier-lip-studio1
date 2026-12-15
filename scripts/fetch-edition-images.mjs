/**
 * 专门为「新旧改版 / 节日限定版」抓取彼此独立对应的真实官方与小红书/美妆实拍图：
 *   - 严格只允许：品牌官网 > 官方授权专柜 > 小红书/美妆实拍社区（严禁淘宝/京东/Shopee/eBay等非官方网店广告图）
 *   - 同一色号或同一系列的新版 / 旧版 / 限定版强制去重，绝不共用同一张图！
 *   - 实在找不到对应版本干净实拍图时不强行凑数，前端回退为该版本专属外壳示意图。
 *
 * 输出：src/data/lipstickEditionImages.json
 *   key 格式：
 *     1) `${shadeId}::${editionId}`  — 热门主打色号针对特定版本的单色号实拍
 *     2) `edition::${editionId}`      — 该改版/限定版官方或实拍外壳图（同系列其他色号共用对应版本外观）
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  classifyImageSource,
  isValidImageUrl,
  tierPriorityScore
} from './image-source-policy.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const LIP_JSON = path.join(ROOT, 'src', 'data', 'lipsticks.json');
const OUT_JSON = path.join(ROOT, 'src', 'data', 'lipstickEditionImages.json');
const CACHE_DIR = path.join(__dirname, '.cache');
const CACHE_JSON = path.join(CACHE_DIR, 'edition-images-cache.json');
const LIP_CACHE_JSON = path.join(CACHE_DIR, 'lipstick-images-cache.json');

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const decodeEntities = (s) =>
  s
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

function safeDecode(u) {
  try {
    return decodeURIComponent(String(u || ''));
  } catch {
    return String(u || '');
  }
}

async function fetchBingImages(query) {
  const url =
    'https://www.bing.com/images/async?q=' +
    encodeURIComponent(query) +
    '&first=1&count=35&adlt=strict&mmasync=1';
  for (let attempt = 0; attempt < 3; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    try {
      const res = await fetch(url, {
        signal: ctrl.signal,
        headers: { 'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9,zh-CN;q=0.8' }
      });
      clearTimeout(timer);
      if (res.ok) {
        const html = await res.text();
        const out = [];
        for (const m of html.matchAll(/class="iusc"[^>]*?\sm="([^"]+)"/g)) {
          try {
            const j = JSON.parse(decodeEntities(m[1]));
            if (j.murl || j.turl) {
              out.push({
                t: String(j.t || ''),
                murl: String(j.murl || ''),
                turl: String(j.turl || ''),
                purl: String(j.purl || '')
              });
            }
          } catch {
            /* ignore */
          }
        }
        return out;
      }
    } catch {
      clearTimeout(timer);
    }
    await sleep(1000 * (attempt + 1));
  }
  return [];
}

/**
 * 54 个版本各自的精准官方 + 小红书/美妆评测查询词与必须命中的版本关键词
 */
const EDITION_SPECS = [
  // 1. MAC 子弹头
  {
    editionId: 'mac-2024-macximal',
    group: 'mac-matte',
    queries: [
      'MAC MACximal Silky Matte Lipstick Chili sephora OR ulta OR maccosmetics',
      'MACximal Silky Matte Lipstick 2024 embossed bullet official'
    ],
    mustTerms: ['macximal', 'silky', '2024'],
    avoidTerms: ['holiday', 'gold', 'gift of gold', 'powder kiss']
  },
  {
    editionId: 'mac-2016-classic',
    group: 'mac-matte',
    queries: [
      'MAC Retro Matte Lipstick Ruby Woo temptalia',
      'MAC Matte Lipstick Chili temptalia review swatch'
    ],
    mustTerms: ['mac', 'matte'],
    avoidTerms: ['macximal', 'holiday', 'gold', '2024', 'powder kiss']
  },
  {
    editionId: 'mac-2024-holiday',
    group: 'mac-matte',
    queries: [
      'MAC Holiday 2024 Gift of Gold lipstick limited edition',
      'MAC Gift of Gold MACximal Silky Matte Lipstick gold packaging'
    ],
    mustTerms: ['gold', 'holiday', 'gift', 'limited', '圣诞'],
    avoidTerms: []
  },
  {
    editionId: 'mac-pk-2023-new',
    group: 'mac-pk',
    queries: [
      'MAC Powder Kiss Velvet Blur Slim Stick OR Powder Kiss Lipstick sephora OR ulta',
      'MAC Powder Kiss Lipstick Devoted to Chili ulta OR sephora'
    ],
    mustTerms: ['powder', 'kiss'],
    avoidTerms: ['valentine', 'holiday', 'lunar', 'pink']
  },
  {
    editionId: 'mac-pk-2018-old',
    group: 'mac-pk',
    queries: [
      'MAC Powder Kiss Lipstick 2018 temptalia review',
      'MAC Powder Kiss Mull It Over temptalia'
    ],
    mustTerms: ['powder', 'kiss'],
    avoidTerms: ['valentine', 'holiday', 'lunar']
  },
  {
    editionId: 'mac-pk-2024-valentine',
    group: 'mac-pk',
    queries: [
      'MAC Powder Kiss Lipstick limited edition pink packaging',
      'MAC Valentine limited edition lipstick pink case'
    ],
    mustTerms: ['limited', 'pink', 'valentine', 'love', 'petal', '限定'],
    avoidTerms: []
  },

  // 2. Dior 烈艳蓝金 & Lip Glow
  {
    editionId: 'dior-2024-magnetic',
    group: 'dior-rouge',
    queries: [
      'Dior Rouge Dior 2024 999 Velvet dior OR ulta OR sephora',
      'Rouge Dior 2024 magnetic refillable CD band lipstick dior'
    ],
    mustTerms: ['dior', 'rouge'],
    avoidTerms: ['holiday', 'gold', 'christmas', 'sequin', '2021', '2019']
  },
  {
    editionId: 'dior-2021-classic',
    group: 'dior-rouge',
    queries: [
      'Dior Rouge Dior 999 2021 refillable temptalia review',
      'Dior Rouge Dior 999 Velvet 2021 temptalia'
    ],
    mustTerms: ['dior', 'rouge'],
    avoidTerms: ['holiday', 'gold', 'christmas', '2024', '2025']
  },
  {
    editionId: 'dior-2024-holiday',
    group: 'dior-rouge',
    queries: [
      'Dior Rouge Dior 999 Holiday 2024 gold limited edition case',
      'Dior Holiday 2024 Ball of Dreams gold lipstick limited edition'
    ],
    mustTerms: ['holiday', 'gold', 'limited', 'christmas', 'ball', 'dreams', '圣诞', '限定'],
    avoidTerms: []
  },
  {
    editionId: 'dior-glow-2025',
    group: 'dior-glow',
    queries: [
      'Dior Addict Lip Glow 2025 new balm 001 pink dior OR sephora',
      'Dior Addict Lip Glow 2025 48h reformulated'
    ],
    mustTerms: ['lip', 'glow'],
    avoidTerms: ['2019', '2020', '2021']
  },
  {
    editionId: 'dior-glow-2021',
    group: 'dior-glow',
    queries: [
      'Dior Addict Lip Glow 001 Pink temptalia review',
      'Dior Addict Lip Glow 2021 cherry oil balm sephora'
    ],
    mustTerms: ['lip', 'glow'],
    avoidTerms: ['2025']
  },

  // 3. YSL
  {
    editionId: 'ysl-vinyl-2024',
    group: 'ysl-vinyl',
    queries: [
      'YSL The Inks Vinyl Cream 416 lipstick yslbeauty OR sephora OR nordstrom',
      'Yves Saint Laurent The Inks Vinyl Cream 2024'
    ],
    mustTerms: ['ysl', 'saint', 'laurent', 'vinyl', 'inks'],
    avoidTerms: ['holiday', 'gold', 'marble']
  },
  {
    editionId: 'ysl-vinyl-2016',
    group: 'ysl-vinyl',
    queries: [
      'YSL Vinyl Cream Lip Stain 416 407 temptalia review',
      'YSL Vernis a Levres Vinyl Cream 407 Carmin Session temptalia'
    ],
    mustTerms: ['vinyl', '407', '416', 'carmin', 'chili'],
    avoidTerms: ['the inks', '2024', 'holiday']
  },
  {
    editionId: 'ysl-vinyl-holiday',
    group: 'ysl-vinyl',
    queries: [
      'YSL Holiday 2023 limited edition gold marble lipstick',
      'YSL 圣诞限定 鎏金 口红 小红书 OR 实拍'
    ],
    mustTerms: ['holiday', 'gold', 'limited', 'christmas', '圣诞', '限定'],
    avoidTerms: []
  },
  {
    editionId: 'ysl-slim-2023',
    group: 'ysl-slim',
    queries: [
      'YSL Rouge Pur Couture The Slim 21 Rouge Paradoxe sephora OR yslbeauty',
      'YSL The Slim Velvet Radical 314 sephora OR nordstrom'
    ],
    mustTerms: ['slim'],
    avoidTerms: ['valentine', 'pink', 'limited', 'heart']
  },
  {
    editionId: 'ysl-slim-2018',
    group: 'ysl-slim',
    queries: [
      'YSL Rouge Pur Couture The Slim 2018 temptalia review',
      'YSL The Slim 21 Rouge Paradoxe temptalia swatch'
    ],
    mustTerms: ['slim'],
    avoidTerms: ['valentine', 'pink', 'limited', '2023', '2024']
  },
  {
    editionId: 'ysl-slim-valentine',
    group: 'ysl-slim',
    queries: [
      'YSL Valentine Day limited edition lipstick pink case',
      'YSL 情人节限定 粉银 小金条 小红书 OR 实拍'
    ],
    mustTerms: ['valentine', 'pink', 'limited', 'love', '情人节', '限定'],
    avoidTerms: []
  },
  {
    editionId: 'ysl-2024-loveshine',
    group: 'ysl-round',
    queries: [
      'YSL Loveshine Lip Oil Stick 2024 silver tube sephora OR yslbeauty',
      'YSL Rouge Pur Couture 2024 reformulated lipstick yslbeauty'
    ],
    mustTerms: ['loveshine', '2024', 'silver', 'ysl'],
    avoidTerms: ['volupte']
  },
  {
    editionId: 'ysl-2016-classic-gold',
    group: 'ysl-round',
    queries: [
      'YSL Rouge Volupte Shine 12 Corail Dolman temptalia',
      'YSL Rouge Volupte Shine gold tube temptalia review'
    ],
    mustTerms: ['volupte', 'shine', 'ysl'],
    avoidTerms: ['loveshine', '2024', 'silver']
  },

  // 4. Lancôme 兰蔻
  {
    editionId: 'lancome-2022-waisted',
    group: 'lancome-ar',
    queries: [
      'Lancome L Absolu Rouge Drama Matte 196 sephora OR lancome OR selfridges',
      '兰蔻 小蛮腰 196 官网 OR 实拍'
    ],
    mustTerms: ['lancome', 'absolu', '196', '兰蔻'],
    avoidTerms: ['qixi', 'leather', 'holiday', '七夕', '皮革', '圣诞']
  },
  {
    editionId: 'lancome-2018-straight',
    group: 'lancome-ar',
    queries: [
      'Lancome L Absolu Rouge Drama Matte 2018 temptalia review',
      'Lancome L Absolu Rouge 196 Orange Sanguine 2018'
    ],
    mustTerms: ['lancome', 'absolu'],
    avoidTerms: ['qixi', 'leather', 'holiday', '2022', '2023', '2024']
  },
  {
    editionId: 'lancome-2024-qixi',
    group: 'lancome-ar',
    queries: [
      '兰蔻 七夕限定 皮革小蛮腰 196 实拍',
      'Lancome Qixi leather limited edition lipstick'
    ],
    mustTerms: ['七夕', '皮革', 'qixi', 'leather', '限定'],
    avoidTerms: []
  },
  {
    editionId: 'lancome-2024-holiday',
    group: 'lancome-ar',
    queries: [
      'Lancome Holiday 2024 limited edition L Absolu Rouge gold case',
      '兰蔻 圣诞限定 星河 鎏金 小蛮腰'
    ],
    mustTerms: ['holiday', 'gold', 'limited', 'christmas', '圣诞', '限定', 'star'],
    avoidTerms: ['qixi', '七夕', '皮革']
  },

  // 5. Armani 阿玛尼红管
  {
    editionId: 'armani-2023-maestro',
    group: 'armani-lm',
    queries: [
      'Giorgio Armani Lip Maestro 405 Sultan sephora OR nordstrom OR armani',
      'Armani Beauty Lip Maestro 405 official'
    ],
    mustTerms: ['armani', 'maestro'],
    avoidTerms: ['lunar', 'new year', 'gold', 'limited', '新年']
  },
  {
    editionId: 'armani-2016-maestro-old',
    group: 'armani-lm',
    queries: [
      'Giorgio Armani Lip Maestro 405 temptalia review',
      'Giorgio Armani Lip Maestro 400 temptalia swatch'
    ],
    mustTerms: ['armani', 'maestro'],
    avoidTerms: ['lunar', 'new year', '2023', '2024', 'limited']
  },
  {
    editionId: 'armani-2024-cny',
    group: 'armani-lm',
    queries: [
      'Armani Lip Maestro 405 Lunar New Year gold cap limited edition',
      '阿玛尼 红管 405 新年限定 鎏金盖 实拍'
    ],
    mustTerms: ['lunar', 'year', 'gold', 'limited', 'holiday', '新年', '限定'],
    avoidTerms: []
  },

  // 6. Chanel 香奈儿
  {
    editionId: 'chanel-2023-velvet',
    group: 'chanel-v',
    queries: [
      'Chanel Rouge Allure Velvet 58 Rouge Vie chanel OR nordstrom OR selfridges',
      'Chanel Rouge Allure Velvet 2023 luminous matte official'
    ],
    mustTerms: ['chanel', 'velvet'],
    avoidTerms: ['holiday', 'nuit', 'gold', 'limited', '圣诞']
  },
  {
    editionId: 'chanel-2017-velvet-old',
    group: 'chanel-v',
    queries: [
      'Chanel Rouge Allure Velvet 58 Rouge Vie temptalia review',
      'Chanel Rouge Allure Velvet 62 Libre temptalia'
    ],
    mustTerms: ['chanel', 'velvet'],
    avoidTerms: ['holiday', '2023', '2024', 'limited']
  },
  {
    editionId: 'chanel-2024-holiday',
    group: 'chanel-v',
    queries: [
      'Chanel Rouge Allure L Extrait Holiday limited edition gold trim case',
      'Chanel Holiday 2023 2024 Rouge Allure Velvet gold trim limited edition'
    ],
    mustTerms: ['holiday', 'gold', 'limited', 'christmas', '圣诞', '限定'],
    avoidTerms: []
  },
  {
    editionId: 'chanel-2023-laque',
    group: 'chanel-ink',
    queries: [
      'Chanel Rouge Allure Laque chanel OR nordstrom OR selfridges',
      'Chanel Rouge Allure Laque 63 Ultimate 75 Fidelite'
    ],
    mustTerms: ['chanel', 'laque'],
    avoidTerms: ['ink']
  },
  {
    editionId: 'chanel-2016-ink-old',
    group: 'chanel-ink',
    queries: [
      'Chanel Rouge Allure Ink 154 Experimente temptalia review',
      'Chanel Rouge Allure Ink matte liquid lip colour frosted bottle'
    ],
    mustTerms: ['chanel', 'ink'],
    avoidTerms: ['laque']
  },

  // 7. Givenchy 纪梵希
  {
    editionId: 'givenchy-2024-velvet',
    group: 'givenchy-lr',
    queries: [
      'Givenchy Le Rouge Sheer Velvet N37 pink velvet sephora OR neimanmarcus OR harrods',
      'Givenchy Le Rouge Deep Velvet N37 sephora OR neimanmarcus'
    ],
    mustTerms: ['givenchy', 'velvet'],
    avoidTerms: ['lunar', 'new year', 'holiday', 'limited', '新年']
  },
  {
    editionId: 'givenchy-2019-classic',
    group: 'givenchy-lr',
    queries: [
      'Givenchy Le Rouge Deep Velvet 37 temptalia review',
      'Givenchy Le Rouge leather lipstick 315 temptalia'
    ],
    mustTerms: ['givenchy', 'rouge'],
    avoidTerms: ['lunar', 'new year', '2024', 'limited']
  },
  {
    editionId: 'givenchy-2024-cny',
    group: 'givenchy-lr',
    queries: [
      'Givenchy Le Rouge Deep Velvet N37 Lunar New Year red gold limited edition',
      '纪梵希 N37 新年限定 鎏金壳 实拍'
    ],
    mustTerms: ['lunar', 'year', 'holiday', 'limited', 'gold', '新年', '限定'],
    avoidTerms: []
  },

  // 8. Estée Lauder 雅诗兰黛
  {
    editionId: 'el-2023-gold',
    group: 'el-pc',
    queries: [
      'Estee Lauder Pure Color Lipstick 420 Rebellious Rose gold tube ulta OR sephora',
      'Estee Lauder Pure Color 2023 new gold case lipstick'
    ],
    mustTerms: ['lauder', 'pure', 'color'],
    avoidTerms: ['envy', 'navy', 'qixi', 'holiday', '七夕']
  },
  {
    editionId: 'el-2015-navy',
    group: 'el-pc',
    queries: [
      'Estee Lauder Pure Color Envy 420 Rebellious Rose temptalia OR lookfantastic',
      'Estee Lauder Pure Color Envy Sculpting Lipstick navy blue case'
    ],
    mustTerms: ['envy'],
    avoidTerms: ['2023', '2024', 'qixi', 'holiday']
  },
  {
    editionId: 'el-2024-qixi',
    group: 'el-pc',
    queries: [
      'Estee Lauder Pure Color lipstick limited edition floral rose gold case',
      '雅诗兰黛 七夕限定 玫瑰金 口红 实拍'
    ],
    mustTerms: ['limited', 'qixi', 'valentine', 'floral', '七夕', '限定'],
    avoidTerms: []
  },

  // 9. Guerlain 娇兰臻彩宝石
  {
    editionId: 'guerlain-2024-rg',
    group: 'guerlain-rg',
    queries: [
      'Guerlain Rouge G 2024 new formula velvet lipstick guerlain OR sephora OR fashiongonerogue',
      'Guerlain Rouge G 2024 redesign double mirror case'
    ],
    mustTerms: ['guerlain', 'rouge'],
    avoidTerms: ['2018', '2019']
  },
  {
    editionId: 'guerlain-2018-rg',
    group: 'guerlain-rg',
    queries: [
      'Guerlain Rouge G 25 Garconne 214 temptalia review',
      'Guerlain Rouge G 2018 lipstick temptalia'
    ],
    mustTerms: ['guerlain', 'rouge'],
    avoidTerms: ['2024', '2025']
  },

  // 10. Tom Ford
  {
    editionId: 'tf-2024-new',
    group: 'tf-lc',
    queries: [
      'Tom Ford Lip Color 16 Scarlet Rouge sephora OR nordstrom OR neimanmarcus',
      'Tom Ford Lip Color 80 Impassioned sephora OR selfridges'
    ],
    mustTerms: ['tom', 'ford'],
    avoidTerms: ['red', 'case', 'limited', 'valentine', 'cherry']
  },
  {
    editionId: 'tf-2017-old',
    group: 'tf-lc',
    queries: [
      'Tom Ford Lip Color 16 Scarlet Rouge temptalia review',
      'Tom Ford Lip Color 80 Impassioned temptalia'
    ],
    mustTerms: ['tom', 'ford'],
    avoidTerms: ['2024', 'limited', 'cherry']
  },
  {
    editionId: 'tf-2024-limited',
    group: 'tf-lc',
    queries: [
      'Tom Ford Lip Color red lacquer limited edition case Scarlet Rouge',
      'Tom Ford Lost Cherry OR Valentine red case lipstick sephora OR nordstrom'
    ],
    mustTerms: ['limited', 'cherry', 'red', 'valentine', 'holiday', '限定'],
    avoidTerms: []
  },

  // 11. Rom&nd 果汁唇釉 2.0 vs 1.0
  {
    editionId: 'romand-2024-jlt2',
    group: 'romand-jlt',
    queries: [
      'Romand The Juicy Lasting Tint 2024 renewal 2.0 oliveyoung OR dcard OR beauty321',
      'Romand 果汁唇釉 2.0 新版 实拍 dcard OR popdaily'
    ],
    mustTerms: ['romand', 'juicy', '2.0', 'renewal', '果汁'],
    avoidTerms: []
  },
  {
    editionId: 'romand-2019-jlt1',
    group: 'romand-jlt',
    queries: [
      'Romand Juicy Lasting Tint 06 Figfig yesstyle OR stylevana OR oliveyoung',
      'Romand Juicy Lasting Tint 07 Jujube 23 Nucadamia stylevana'
    ],
    mustTerms: ['romand', 'juicy'],
    avoidTerms: ['2.0', 'renewal', '2024', '2025']
  },

  // 12. Shu Uemura 植村秀小黑方
  {
    editionId: 'shu-2023-silk',
    group: 'shu-ru',
    queries: [
      'Shu Uemura Rouge Unlimited Kinu Matte BR784 shuuemura OR selfridges OR beauty321',
      '植村秀 绢感 小黑方 BR784 实拍 cosme OR vogue'
    ],
    mustTerms: ['shu', 'uemura', 'kinu', '植村秀'],
    avoidTerms: []
  },
  {
    editionId: 'shu-2019-matte',
    group: 'shu-ru',
    queries: [
      'Shu Uemura Rouge Unlimited Amplified Matte RD163 BR784 temptalia OR yesstyle',
      'Shu Uemura Rouge Unlimited Matte black square tube 2019'
    ],
    mustTerms: ['shu', 'uemura'],
    avoidTerms: ['kinu', '2023', '2024']
  },

  // 13. Charlotte Tilbury
  {
    editionId: 'ct-2024-regular',
    group: 'ct-mr',
    queries: [
      'Charlotte Tilbury Matte Revolution Pillow Talk sephora OR nordstrom OR charlottetilbury',
      'Charlotte Tilbury Pillow Talk lipstick official'
    ],
    mustTerms: ['charlotte', 'tilbury', 'pillow'],
    avoidTerms: ['heart', 'diamond', 'limited', 'valentine', 'holiday']
  },
  {
    editionId: 'ct-2024-valentine',
    group: 'ct-mr',
    queries: [
      'Charlotte Tilbury Pillow Talk limited edition heart case lipstick',
      'Charlotte Tilbury Matte Revolution limited edition crystal case'
    ],
    mustTerms: ['limited', 'heart', 'crystal', 'holiday', 'valentine'],
    avoidTerms: []
  },

  // 14. NARS
  {
    editionId: 'nars-2024-new',
    group: 'nars-lip',
    queries: [
      'NARS Explicit Lipstick OR Powermatte Lipstick sephora OR narscosmetics OR nordstrom',
      'NARS Powermatte High Intensity Lip Pencil Dragon Girl sephora'
    ],
    mustTerms: ['nars'],
    avoidTerms: ['2016', '2017']
  },
  {
    editionId: 'nars-2016-old',
    group: 'nars-lip',
    queries: [
      'NARS Audacious Lipstick Mona temptalia review',
      'NARS Velvet Matte Lip Pencil Dragon Girl temptalia'
    ],
    mustTerms: ['nars'],
    avoidTerms: ['explicit', '2024']
  },

  // 15. Into You
  {
    editionId: 'intoyou-2024-new',
    group: 'intoyou-em',
    queries: [
      'INTO YOU 女主角唇泥 EM08 升级 实拍 smzdm OR dcard OR keai',
      'INTO YOU Shero Super Matte Lip Cheek Mud EM08'
    ],
    mustTerms: ['into', 'you', 'em08', '唇泥'],
    avoidTerms: []
  },
  {
    editionId: 'intoyou-2020-old',
    group: 'intoyou-em',
    queries: [
      'INTO YOU 女主角致雾唇泥 EM08 试色 keai OR smzdm OR zhihu',
      'INTO YOU lip mud EM05 EM08 swatch beauty321 OR popdaily'
    ],
    mustTerms: ['into', 'you', '唇泥'],
    avoidTerms: []
  },

  // 16. 3CE
  {
    editionId: '3ce-2023-new',
    group: '3ce-vlt',
    queries: [
      '3CE Velvet Lip Tint Taupe stylenanda OR oliveyoung OR yesstyle',
      '3CE Blur Water Tint Laydown oliveyoung OR stylevana'
    ],
    mustTerms: ['3ce'],
    avoidTerms: []
  },
  {
    editionId: '3ce-2018-old',
    group: '3ce-vlt',
    queries: [
      '3CE Velvet Lip Tint Daffodil Taupe swatch beauty321 OR popdaily OR dcard',
      '3CE 丝绒唇釉 Taupe 试色 smzdm OR keai'
    ],
    mustTerms: ['3ce'],
    avoidTerms: []
  }
];

/**
 * 重点热门单色号：同时为其「新版 / 旧版 / 限定版」抓取单色号级对应实拍（避免同系列不同色号共用一张）
 */
const FLAGSHIP_SHADE_TARGETS = [
  { brandId: 'mac', code: '602', enName: 'Chili', zhName: '小辣椒' },
  { brandId: 'mac', code: '707', enName: 'Ruby Woo', zhName: '复古正红' },
  { brandId: 'mac', code: '646', enName: 'Marrakesh', zhName: '摩洛哥红棕' },
  { brandId: 'mac', code: '617', enName: 'Velvet Teddy', zhName: '泰迪裸棕' },
  { brandId: 'mac', code: '316', enName: 'Devoted to Chili', zhName: '柔雾小辣椒' },
  { brandId: 'dior', code: '999V', enName: '999 Velvet', zhName: '999丝绒' },
  { brandId: 'dior', code: '999M', enName: '999 Matte', zhName: '999哑光' },
  { brandId: 'dior', code: '720', enName: '720 Icone', zhName: '720豆沙红棕' },
  { brandId: 'dior', code: '772', enName: '772 Classic', zhName: '772干枯玫瑰' },
  { brandId: 'dior', code: '840', enName: '840 Rayonnante', zhName: '840枫叶砖红' },
  { brandId: 'dior', code: '001', enName: '001 Pink', zhName: '001变色润唇' },
  { brandId: 'ysl', code: '21', enName: '21 Rouge Paradoxe', zhName: '小金条21' },
  { brandId: 'ysl', code: '1966', enName: '1966 Rouge Libre', zhName: '小金条1966' },
  { brandId: 'ysl', code: '314', enName: '314 Limitless Cinnabar', zhName: '小黑条314' },
  { brandId: 'ysl', code: '416', enName: '416 Psychedelic Chili', zhName: '黑管416' },
  { brandId: 'ysl', code: '407', enName: '407 Carmin Session', zhName: '黑管407' },
  { brandId: 'ysl', code: '12', enName: '12 Corail Dolman', zhName: '圆管12' },
  { brandId: 'lancome', code: '196', enName: '196 Orange Sanguine', zhName: '196朱砂橘' },
  { brandId: 'lancome', code: '274', enName: '274 French Tea', zhName: '274奶茶' },
  { brandId: 'lancome', code: '888', enName: '888 French Idol', zhName: '888小野莓' },
  { brandId: 'armani', code: '405', enName: '405 Sultan', zhName: '红管405' },
  { brandId: 'armani', code: '206', enName: '206 Cedar', zhName: '红管206' },
  { brandId: 'armani', code: '400', enName: '400 Four Hundred', zhName: '红管400' },
  { brandId: 'chanel', code: '58', enName: '58 Rouge Vie', zhName: '58铁锈红' },
  { brandId: 'chanel', code: '62', enName: '62 Libre', zhName: '62奶茶裸' },
  { brandId: 'chanel', code: '154', enName: '154 Experimente', zhName: '154姨妈红' },
  { brandId: 'givenchy', code: 'N37', enName: 'N37 Rouge Graine', zhName: '粉丝绒N37' },
  { brandId: 'givenchy', code: '37', enName: '37 Rouge Graine', zhName: '红丝绒37' },
  { brandId: 'esteelauder', code: '420', enName: '420 Rebellious Rose', zhName: '420大表姐' },
  { brandId: 'esteelauder', code: '333', enName: '333 Persuasive', zhName: '333干枫叶' },
  { brandId: 'esteelauder', code: '557', enName: '557 Fragile Ego', zhName: '557烤栗子' },
  { brandId: 'tomford', code: '16', enName: '16 Scarlet Rouge', zhName: 'TF16斯嘉丽' },
  { brandId: 'tomford', code: '80', enName: '80 Impassioned', zhName: 'TF80牛血红' },
  { brandId: 'guerlain', code: '214', enName: '214 Flame Red', zhName: '娇兰214' },
  { brandId: 'romand', code: '06', enName: '06 Figfig', zhName: '06无花果' },
  { brandId: 'romand', code: '07', enName: '07 Jujube', zhName: '07冰糖红枣' },
  { brandId: 'romand', code: '23', enName: '23 Nucadamia', zhName: '23坚果奶茶' },
  { brandId: 'romand', code: '25', enName: '25 Bare Grape', zhName: '25蜜葡萄' },
  { brandId: 'shuuemura', code: 'AM BR784', enName: 'BR784', zhName: '小黑方BR784' },
  { brandId: 'shuuemura', code: 'AM RD163', enName: 'RD163', zhName: '小黑方RD163' },
  { brandId: 'ct', code: 'Pillow Talk', enName: 'Pillow Talk', zhName: '枕边话' },
  { brandId: 'nars', code: 'Mona', enName: 'Mona', zhName: '莫娜红棕' },
  { brandId: 'nars', code: 'Dragon Girl', enName: 'Dragon Girl', zhName: '龙女正红' },
  { brandId: 'intoyou', code: 'EM08', enName: 'EM08', zhName: 'EM08赤陶土' },
  { brandId: '3ce', code: 'Taupe', enName: 'Taupe', zhName: 'Taupe砖红' }
];

function rankCleanCandidates(cands, mustTerms, avoidTerms, excludeKeys) {
  const scored = [];
  for (const c of cands) {
    if (!isValidImageUrl(c.murl)) continue;
    const tier = classifyImageSource(c.murl, c.purl);
    if (!tier) continue;
    const mKey = c.murl.replace(/\?.*$/, '');
    const tKey = (c.turl || '').replace(/&pid=.*$/, '');
    if (excludeKeys.has(mKey) || (tKey && excludeKeys.has(tKey))) continue;

    const hay = `${c.t} ${safeDecode(c.murl)} ${safeDecode(c.purl)}`.toLowerCase();
    let score = tierPriorityScore(tier);
    const mustHits = mustTerms.filter((w) => hay.includes(w.toLowerCase())).length;
    if (mustTerms.length > 0 && mustHits === 0) continue;
    score += mustHits * 3;
    for (const bad of avoidTerms) {
      if (hay.includes(bad.toLowerCase())) score -= 5;
    }
    if (/(dupe|vs\.?|versus|fake|counterfeit|平替|真假)/i.test(hay)) score -= 6;
    scored.push({ c, tier, score, mKey, tKey });
  }
  scored.sort((a, b) => b.score - a.score);

  const picked = [];
  const localSeen = new Set();
  for (const item of scored) {
    if (item.score < 5) continue;
    if (localSeen.has(item.mKey)) continue;
    localSeen.add(item.mKey);
    picked.push(item);
    if (picked.length >= 2) break;
  }
  return picked;
}

function getEditionIdsForShade(shade) {
  const b = shade.brandId;
  const s = shade.series;
  const c = shade.code;
  if (b === 'mac' && (s.includes('Matte') || ['707', '602', '646', '617'].includes(c))) {
    return ['mac-2024-macximal', 'mac-2016-classic', 'mac-2024-holiday'];
  }
  if (b === 'mac' && s.includes('Powder Kiss')) {
    return ['mac-pk-2023-new', 'mac-pk-2018-old', 'mac-pk-2024-valentine'];
  }
  if (b === 'dior' && s.includes('Rouge Dior')) {
    return ['dior-2024-magnetic', 'dior-2021-classic', 'dior-2024-holiday'];
  }
  if (b === 'dior' && (s.includes('Lip Glow') || s.includes('润唇'))) {
    return ['dior-glow-2025', 'dior-glow-2021'];
  }
  if (b === 'ysl' && (s.includes('Vernis') || s.includes('黑管'))) {
    return ['ysl-vinyl-2024', 'ysl-vinyl-2016', 'ysl-vinyl-holiday'];
  }
  if (b === 'ysl' && (s.includes('Slim') || s.includes('小金条') || s.includes('小黑条'))) {
    return ['ysl-slim-2023', 'ysl-slim-2018', 'ysl-slim-valentine'];
  }
  if (b === 'ysl' && s.includes('莹亮纯魅')) {
    return ['ysl-2024-loveshine', 'ysl-2016-classic-gold'];
  }
  if (b === 'lancome' && s.includes("L'Absolu Rouge")) {
    return ['lancome-2022-waisted', 'lancome-2018-straight', 'lancome-2024-qixi', 'lancome-2024-holiday'];
  }
  if (b === 'armani' && s.includes('Lip Maestro')) {
    return ['armani-2023-maestro', 'armani-2016-maestro-old', 'armani-2024-cny'];
  }
  if (b === 'chanel' && (s.includes('Velvet') || s.includes('丝绒'))) {
    return ['chanel-2023-velvet', 'chanel-2017-velvet-old', 'chanel-2024-holiday'];
  }
  if (b === 'chanel' && (s.includes('Ink') || s.includes('Laque'))) {
    return ['chanel-2023-laque', 'chanel-2016-ink-old'];
  }
  if (b === 'givenchy') {
    return ['givenchy-2024-velvet', 'givenchy-2019-classic', 'givenchy-2024-cny'];
  }
  if (b === 'esteelauder') {
    return ['el-2023-gold', 'el-2015-navy', 'el-2024-qixi'];
  }
  if (b === 'guerlain') {
    return ['guerlain-2024-rg', 'guerlain-2018-rg'];
  }
  if (b === 'tomford') {
    return ['tf-2024-new', 'tf-2017-old', 'tf-2024-limited'];
  }
  if (b === 'romand' && s.includes('Juicy')) {
    return ['romand-2024-jlt2', 'romand-2019-jlt1'];
  }
  if (b === 'shuuemura') {
    return ['shu-2023-silk', 'shu-2019-matte'];
  }
  if (b === 'ct') {
    return ['ct-2024-regular', 'ct-2024-valentine'];
  }
  if (b === 'nars') {
    return ['nars-2024-new', 'nars-2016-old'];
  }
  if (b === 'intoyou') {
    return ['intoyou-2024-new', 'intoyou-2020-old'];
  }
  if (b === '3ce') {
    return ['3ce-2023-new', '3ce-2018-old'];
  }
  return [];
}

function buildShadeEditionQuery(target, shade, editionId) {
  const brand = shade.brandEn;
  const code = target.enName;
  if (editionId.includes('macximal')) return `MAC MACximal Silky Matte ${code} sephora OR ulta OR maccosmetics`;
  if (editionId === 'mac-2016-classic') return `MAC Matte Lipstick ${code} temptalia review`;
  if (editionId === 'mac-2024-holiday') return `MAC Gift of Gold Holiday 2024 ${code} lipstick`;
  if (editionId === 'mac-pk-2023-new') return `MAC Powder Kiss ${code} ulta OR sephora`;
  if (editionId === 'mac-pk-2018-old') return `MAC Powder Kiss ${code} temptalia review`;
  if (editionId === 'mac-pk-2024-valentine') return `MAC Powder Kiss ${code} limited edition pink case`;
  if (editionId === 'dior-2024-magnetic') return `Dior Rouge Dior 2024 ${code} dior OR ulta OR sephora`;
  if (editionId === 'dior-2021-classic') return `Dior Rouge Dior ${code} 2021 temptalia review`;
  if (editionId === 'dior-2024-holiday') return `Dior Rouge Dior ${code} Holiday 2024 gold limited edition`;
  if (editionId === 'dior-glow-2025') return `Dior Addict Lip Glow 2025 ${code} dior OR sephora`;
  if (editionId === 'dior-glow-2021') return `Dior Addict Lip Glow ${code} temptalia review`;
  if (editionId === 'ysl-vinyl-2024') return `YSL The Inks Vinyl Cream ${code} sephora OR yslbeauty`;
  if (editionId === 'ysl-vinyl-2016') return `YSL Vinyl Cream Lip Stain ${code} temptalia review`;
  if (editionId === 'ysl-vinyl-holiday') return `YSL ${code} Holiday gold limited edition lipstick`;
  if (editionId === 'ysl-slim-2023') return `YSL The Slim ${code} sephora OR nordstrom OR yslbeauty`;
  if (editionId === 'ysl-slim-2018') return `YSL The Slim ${code} temptalia review`;
  if (editionId === 'ysl-slim-valentine') return `YSL ${target.zhName} 情人节限定 粉银壳 实拍`;
  if (editionId === 'ysl-2024-loveshine') return `YSL Loveshine ${code} silver tube sephora OR yslbeauty`;
  if (editionId === 'ysl-2016-classic-gold') return `YSL Rouge Volupte Shine ${code} temptalia review`;
  if (editionId === 'lancome-2022-waisted') return `Lancome L Absolu Rouge Drama Matte ${code} sephora OR lancome`;
  if (editionId === 'lancome-2018-straight') return `Lancome L Absolu Rouge ${code} 2018 temptalia review`;
  if (editionId === 'lancome-2024-qixi') return `兰蔻 ${target.zhName} 七夕限定 皮革小蛮腰 实拍`;
  if (editionId === 'lancome-2024-holiday') return `Lancome L Absolu Rouge ${code} Holiday gold limited edition`;
  if (editionId === 'armani-2023-maestro') return `Giorgio Armani Lip Maestro ${code} sephora OR nordstrom OR armani`;
  if (editionId === 'armani-2016-maestro-old') return `Giorgio Armani Lip Maestro ${code} temptalia review`;
  if (editionId === 'armani-2024-cny') return `Armani Lip Maestro ${code} Lunar New Year gold limited edition`;
  if (editionId === 'chanel-2023-velvet') return `Chanel Rouge Allure Velvet ${code} chanel OR selfridges OR nordstrom`;
  if (editionId === 'chanel-2017-velvet-old') return `Chanel Rouge Allure Velvet ${code} temptalia review`;
  if (editionId === 'chanel-2024-holiday') return `Chanel Rouge Allure ${code} Holiday gold trim limited edition`;
  if (editionId === 'chanel-2023-laque') return `Chanel Rouge Allure Laque ${code} chanel OR nordstrom`;
  if (editionId === 'chanel-2016-ink-old') return `Chanel Rouge Allure Ink ${code} temptalia review`;
  if (editionId === 'givenchy-2024-velvet') return `Givenchy Le Rouge Velvet ${code} sephora OR neimanmarcus OR harrods`;
  if (editionId === 'givenchy-2019-classic') return `Givenchy Le Rouge ${code} temptalia review`;
  if (editionId === 'givenchy-2024-cny') return `Givenchy Le Rouge ${code} Lunar New Year limited edition`;
  if (editionId === 'el-2023-gold') return `Estee Lauder Pure Color ${code} gold tube ulta OR sephora`;
  if (editionId === 'el-2015-navy') return `Estee Lauder Pure Color Envy ${code} temptalia OR lookfantastic`;
  if (editionId === 'el-2024-qixi') return `Estee Lauder ${code} limited edition floral case`;
  if (editionId === 'guerlain-2024-rg') return `Guerlain Rouge G 2024 ${code} guerlain OR sephora`;
  if (editionId === 'guerlain-2018-rg') return `Guerlain Rouge G ${code} temptalia review`;
  if (editionId === 'tf-2024-new') return `Tom Ford Lip Color ${code} sephora OR nordstrom OR neimanmarcus`;
  if (editionId === 'tf-2017-old') return `Tom Ford Lip Color ${code} temptalia review`;
  if (editionId === 'tf-2024-limited') return `Tom Ford ${code} red case limited edition lipstick`;
  if (editionId === 'romand-2024-jlt2') return `Romand The Juicy Lasting Tint 2024 2.0 ${code} oliveyoung OR dcard`;
  if (editionId === 'romand-2019-jlt1') return `Romand Juicy Lasting Tint ${code} yesstyle OR stylevana`;
  if (editionId === 'shu-2023-silk') return `Shu Uemura Rouge Unlimited Kinu ${code} shuuemura OR selfridges`;
  if (editionId === 'shu-2019-matte') return `Shu Uemura Rouge Unlimited ${code} temptalia OR yesstyle`;
  if (editionId === 'ct-2024-regular') return `Charlotte Tilbury Matte Revolution ${code} sephora OR charlottetilbury`;
  if (editionId === 'ct-2024-valentine') return `Charlotte Tilbury ${code} limited edition heart case`;
  if (editionId === 'nars-2024-new') return `NARS ${code} lipstick sephora OR narscosmetics`;
  if (editionId === 'nars-2016-old') return `NARS ${code} temptalia review`;
  if (editionId === 'intoyou-2024-new') return `INTO YOU ${target.zhName} 升级 实拍 smzdm OR dcard`;
  if (editionId === 'intoyou-2020-old') return `INTO YOU ${target.zhName} 唇泥 试色 keai OR smzdm`;
  if (editionId === '3ce-2023-new') return `3CE Velvet Lip Tint ${code} stylenanda OR oliveyoung`;
  if (editionId === '3ce-2018-old') return `3CE Velvet Lip Tint ${code} swatch dcard OR popdaily`;
  return `${brand} ${code} lipstick official`;
}

async function main() {
  const shades = JSON.parse(await fs.readFile(LIP_JSON, 'utf8'));
  let lipCache = {};
  try {
    lipCache = JSON.parse(await fs.readFile(LIP_CACHE_JSON, 'utf8'));
  } catch {
    /* ignore */
  }
  let cache = {};
  try {
    cache = JSON.parse(await fs.readFile(CACHE_JSON, 'utf8'));
  } catch {
    /* ignore */
  }

  const out = {};
  const usedByGroup = new Map(); // group -> Set of URLs already assigned to an earlier edition in same group

  console.log(`[edition-img] Phase 1: Fetching distinct official/editorial photos for ${EDITION_SPECS.length} curated editions...`);
  for (const spec of EDITION_SPECS) {
    if (!usedByGroup.has(spec.group)) usedByGroup.set(spec.group, new Set());
    const used = usedByGroup.get(spec.group);

    let picked = null;
    if (cache[`edition::${spec.editionId}`]) {
      // Re-validate cached entries against current group used set
      const cached = cache[`edition::${spec.editionId}`];
      const valid = cached.filter((x) => {
        const tier = classifyImageSource(x.murl, x.purl);
        const mk = x.murl.replace(/\?.*$/, '');
        return tier && !used.has(mk);
      });
      if (valid.length > 0) picked = valid;
    }

    if (!picked) {
      const allCands = [];
      for (const q of spec.queries) {
        const res = await fetchBingImages(q);
        allCands.push(...res);
        await sleep(160);
      }
      const ranked = rankCleanCandidates(allCands, spec.mustTerms, spec.avoidTerms, used);
      picked = ranked.map((r) => ({
        murl: r.c.murl,
        turl: r.c.turl,
        purl: r.c.purl,
        tier: r.tier
      }));
      cache[`edition::${spec.editionId}`] = picked;
    }

    if (picked.length > 0) {
      for (const item of picked) {
        used.add(item.murl.replace(/\?.*$/, ''));
        if (item.turl) used.add(item.turl.replace(/&pid=.*$/, ''));
      }
      out[`edition::${spec.editionId}`] = {
        p: picked.map((x) => x.murl).filter(Boolean),
        t: picked.map((x) => x.turl).filter(Boolean),
        src: picked[0].tier
      };
      console.log(`  [ok] edition::${spec.editionId} (${picked[0].tier}) -> ${picked[0].murl.slice(0, 80)}`);
    } else {
      console.log(`  [--] edition::${spec.editionId} -> no clean official/editorial photo found (will fallback to SVG)`);
    }
  }

  await fs.mkdir(CACHE_DIR, { recursive: true });
  await fs.writeFile(CACHE_JSON, JSON.stringify(cache), 'utf8');

  console.log(`\n[edition-img] Phase 2: Fetching per-shade edition photos for ${FLAGSHIP_SHADE_TARGETS.length} flagship shades...`);
  for (const target of FLAGSHIP_SHADE_TARGETS) {
    const shade = shades.find((s) => s.brandId === target.brandId && s.code === target.code);
    if (!shade) continue;
    const editionIds = getEditionIdsForShade(shade);
    const usedForShade = new Set();

    for (const edId of editionIds) {
      const key = `${shade.id}::${edId}`;

      // For MAC 2024 MACximal & Estee Lauder 2023 Gold: use official sdcdn.io SKU photo directly if matched!
      const officialUrl = lipCache[shade.id]?.official;
      if (
        officialUrl &&
        isValidImageUrl(officialUrl) &&
        (edId === 'mac-2024-macximal' || edId === 'el-2023-gold')
      ) {
        usedForShade.add(officialUrl.replace(/\?.*$/, ''));
        out[key] = { p: [officialUrl], t: [], src: 'official' };
        continue;
      }

      let picked = null;
      if (cache[key]) {
        const valid = cache[key].filter((x) => {
          const tier = classifyImageSource(x.murl, x.purl);
          const mk = x.murl.replace(/\?.*$/, '');
          return tier && !usedForShade.has(mk);
        });
        if (valid.length > 0) picked = valid;
      }

      if (!picked) {
        const q = buildShadeEditionQuery(target, shade, edId);
        const cands = await fetchBingImages(q);
        const spec = EDITION_SPECS.find((e) => e.editionId === edId);
        const codeToken = target.code.replace(/^AM\s+/i, '').toLowerCase();
        const mustTerms = [codeToken, target.enName.split(' ')[0].toLowerCase()].filter((x) => x.length >= 2);
        const ranked = rankCleanCandidates(
          cands,
          mustTerms,
          spec?.avoidTerms || [],
          usedForShade
        );
        picked = ranked.map((r) => ({
          murl: r.c.murl,
          turl: r.c.turl,
          purl: r.c.purl,
          tier: r.tier
        }));
        cache[key] = picked;
        await sleep(140);
      }

      if (picked.length > 0) {
        for (const item of picked) {
          usedForShade.add(item.murl.replace(/\?.*$/, ''));
          if (item.turl) usedForShade.add(item.turl.replace(/&pid=.*$/, ''));
        }
        out[key] = {
          p: picked.map((x) => x.murl).filter(Boolean),
          t: picked.map((x) => x.turl).filter(Boolean),
          src: picked[0].tier
        };
      }
    }
  }

  await fs.writeFile(CACHE_JSON, JSON.stringify(cache), 'utf8');
  await fs.writeFile(OUT_JSON, JSON.stringify(out), 'utf8');
  const edKeys = Object.keys(out).filter((k) => k.startsWith('edition::')).length;
  const shadeEdKeys = Object.keys(out).length - edKeys;
  console.log(
    `[edition-img] Done! Wrote ${path.relative(ROOT, OUT_JSON)}: ${edKeys}/${EDITION_SPECS.length} edition profiles + ${shadeEdKeys} flagship shade-edition entries.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

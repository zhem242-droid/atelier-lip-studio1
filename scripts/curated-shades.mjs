// Comprehensive curated lipstick catalog covering full lines of luxury, K-beauty, and C-beauty brands.
// Merged with Ovilia/lipstick, open-cielab-cosmetics-dataset, and Makeup API in scripts/fetch-assets.mjs.

const B = {
  mac: { brandId: 'mac', brandName: '魅可 MAC', brandEn: 'MAC' },
  armani: { brandId: 'armani', brandName: '阿玛尼 Armani', brandEn: 'Giorgio Armani' },
  lancome: { brandId: 'lancome', brandName: '兰蔻 Lancôme', brandEn: 'Lancome' },
  ysl: { brandId: 'ysl', brandName: '圣罗兰 YSL', brandEn: 'YSL' },
  dior: { brandId: 'dior', brandName: '迪奥 Dior', brandEn: 'Dior' },
  chanel: { brandId: 'chanel', brandName: '香奈儿 Chanel', brandEn: 'Chanel' },
  givenchy: { brandId: 'givenchy', brandName: '纪梵希 Givenchy', brandEn: 'Givenchy' },
  tomford: { brandId: 'tomford', brandName: '汤姆福特 Tom Ford', brandEn: 'Tom Ford' },
  nars: { brandId: 'nars', brandName: '娜斯 NARS', brandEn: 'NARS' },
  ct: { brandId: 'ct', brandName: 'Charlotte Tilbury', brandEn: 'Charlotte Tilbury' },
  esteelauder: { brandId: 'esteelauder', brandName: '雅诗兰黛 Estée Lauder', brandEn: 'Estee Lauder' },
  gucci: { brandId: 'gucci', brandName: '古驰 Gucci', brandEn: 'Gucci' },
  hermes: { brandId: 'hermes', brandName: '爱马仕 Hermès', brandEn: 'Hermes' },
  shuuemura: { brandId: 'shuuemura', brandName: '植村秀 Shu Uemura', brandEn: 'Shu Uemura' },
  guerlain: { brandId: 'guerlain', brandName: '娇兰 Guerlain', brandEn: 'Guerlain' },
  bobbibrown: { brandId: 'bobbibrown', brandName: '芭比波朗 Bobbi Brown', brandEn: 'Bobbi Brown' },
  '3ce': { brandId: '3ce', brandName: '3CE 三熹玉', brandEn: '3CE' },
  romand: { brandId: 'romand', brandName: 'Rom&nd 墨水唇釉', brandEn: 'Rom&nd' },
  intoyou: { brandId: 'intoyou', brandName: 'Into You 心慕与你', brandEn: 'Into You' },
  florasis: { brandId: 'florasis', brandName: '花西子 Florasis', brandEn: 'Florasis' },
  perfectdiary: { brandId: 'perfectdiary', brandName: '完美日记 Perfect Diary', brandEn: 'Perfect Diary' },
  judydoll: { brandId: 'judydoll', brandName: '橘朵 Judydoll', brandEn: 'Judydoll' },
  cpb: { brandId: 'cpb', brandName: '肌肤之钥 CPB', brandEn: 'Clé de Peau Beauté' },
  shiseido: { brandId: 'shiseido', brandName: '资生堂 Shiseido', brandEn: 'Shiseido' },
  patmcgrath: { brandId: 'patmcgrath', brandName: 'Pat McGrath Labs', brandEn: 'Pat McGrath' },
  prada: { brandId: 'prada', brandName: '普拉达 Prada Beauty', brandEn: 'Prada' },
  valentino: { brandId: 'valentino', brandName: '华伦天奴 Valentino', brandEn: 'Valentino' }
};

function items(brandKey, series, finish, rows) {
  const meta = B[brandKey];
  return rows.map(([code, name, hex, isIconic = false, colorFamily]) => ({
    ...meta,
    series,
    finish,
    code: String(code),
    name,
    hex,
    isIconic,
    ...(colorFamily ? { colorFamily } : {})
  }));
}

export const CURATED_SHADES = [
  // ==================== 1. MAC 魅可 (65+ shades) ====================
  ...items('mac', 'Retro Matte 子弹头复古哑光', 'matte', [
    ['707', 'Ruby Woo 复古蓝调正红', '#A91124', true, 'classic-red'],
    ['706', 'Relentlessly Red 珊瑚玫红', '#D23453', false, 'coral-pink'],
    ['705', 'All Fired Up 复古玫红', '#B82654', false, 'berry-plum'],
    ['702', 'Dangerous 亮橘红', '#D93B2B', false, 'brick-orange'],
    ['704', 'Flat Out Fabulous 紫调梅子', '#A52767', false, 'berry-plum'],
    ['701', 'Steady Going 浅玫粉', '#E193A9', false, 'coral-pink'],
    ['703', 'Runway Hit 复古裸橘', '#CE7B6D', false, 'nude-tea'],
    ['991', 'Ruby New 柔雾蓝调红', '#A6172A', false, 'classic-red']
  ]),
  ...items('mac', 'Matte 子弹头经典哑光', 'matte', [
    ['602', 'Chili 小辣椒砖红', '#A73222', true, 'brick-orange'],
    ['646', 'Marrakesh 摩洛哥脏橘棕', '#8F3424', true, 'brick-orange'],
    ['617', 'Velvet Teddy 泰迪裸棕', '#A86B5B', true, 'nude-tea'],
    ['612', 'Russian Red 俄罗斯正红', '#9B1422', true, 'classic-red'],
    ['603', 'Diva 姨妈暗红', '#691926', true, 'berry-plum'],
    ['607', 'Lady Danger 亮胡萝卜橘', '#DA3524', true, 'brick-orange'],
    ['616', 'Taupe 吃土泰迪棕', '#925B4E', false, 'nude-tea'],
    ['649', 'Down To An Art 蜜桃柔棕', '#BD7665', false, 'nude-tea'],
    ['630', 'D For Danger 勃艮第梅红', '#8C2342', false, 'berry-plum'],
    ['614', 'Kinda Sexy 肉桂裸粉', '#C88072', false, 'nude-tea'],
    ['618', 'Whirl 吃土玫瑰棕', '#8F5852', false, 'nude-tea'],
    ['606', 'So Chaud 炽热暖橘红', '#C93822', false, 'brick-orange'],
    ['626', 'Mehr 烟熏玫瑰豆沙', '#B5666D', false, 'rose-bean'],
    ['608', 'Persistence 肉桂焦糖', '#9B6554', false, 'nude-tea'],
    ['613', 'Sin 深酿红酒', '#5A1622', false, 'berry-plum'],
    ['628', 'Please Me 嫩粉玫瑰', '#CA7B86', false, 'coral-pink'],
    ['652', 'Chili\'s Crew 肉桂辣椒', '#9D3B2C', false, 'brick-orange'],
    ['669', 'Warm Teddy 暖调泰迪', '#A86452', false, 'nude-tea'],
    ['665', 'Cafe Mocha 摩卡拿铁', '#8A5247', false, 'nude-tea'],
    ['682', 'Go Retro 复古蜜桃红', '#B8545B', false, 'rose-bean']
  ]),
  ...items('mac', 'Powder Kiss 尤雾弹柔雾', 'velvet', [
    ['316', 'Devoted to Chili 柔雾小辣椒', '#B33B2E', true, 'brick-orange'],
    ['314', 'Mull It Over 白桃蜜茶', '#C4776B', true, 'nude-tea'],
    ['923', 'Stay Curious 糖渍草莓玫瑰', '#BD585F', true, 'rose-bean'],
    ['921', 'Sultry Move 红茶焦糖', '#AC5A4B', true, 'nude-tea'],
    ['925', 'Marrakesh-mere 柔雾脏橘棕', '#8D3326', true, 'brick-orange'],
    ['301', 'A Little Tamed 柔粉豆沙', '#C76D77', false, 'rose-bean'],
    ['305', 'Burning Love 醉酒黑莓', '#7D263E', false, 'berry-plum'],
    ['306', 'Shocking Revelation 覆盆子红', '#A92443', false, 'classic-red'],
    ['312', 'Impulsive 焦糖肉桂', '#A76A58', false, 'nude-tea'],
    ['315', 'Lasting Passion 草莓亮红', '#C62B3A', false, 'classic-red'],
    ['922', 'Werk Werk Werk 苹果樱桃红', '#B52B37', false, 'classic-red'],
    ['926', 'Dubonnet Buzz 雾感牛血红', '#7F232B', false, 'berry-plum'],
    ['930', 'Brickthrough 温柔陶土粉', '#BA6E67', false, 'rose-bean'],
    ['935', 'Ruby New 柔雾复古红', '#A9192D', false, 'classic-red'],
    ['997', 'Over the Taupe 柔雾奶茶棕', '#9C645A', false, 'nude-tea']
  ]),
  ...items('mac', 'Lustreglass 水漾润泽', 'gloss', [
    ['544', 'Business Casual 冻顶红茶', '#9E3E3B', true, 'brick-orange'],
    ['543', 'Posh Pit 肉桂琥珀棕', '#8D493F', true, 'nude-tea'],
    ['520', 'See Sheer 西柚水润', '#C96662', true, 'coral-pink'],
    ['510', 'Lady Bug 番茄水红', '#C42F30', false, 'classic-red'],
    ['508', 'Hug Me 裸粉白桃', '#BA766E', false, 'nude-tea'],
    ['549', 'PDA 焦糖可可红棕', '#88342F', true, 'brick-orange'],
    ['540', 'Thanks It\'s MAC 浅粉玻璃唇', '#C98987', false, 'nude-tea'],
    ['531', 'Spice It Up 浆果肉桂', '#8C323B', false, 'berry-plum'],
    ['522', 'Syrup 甜梅豆沙', '#A85C6C', false, 'rose-bean'],
    ['562', 'Well Well Well 杏桃奶露', '#D48078', false, 'coral-pink']
  ]),
  ...items('mac', 'Lustreglass 细闪水光', 'shimmer', [
    ['502', 'Cockney 草莓碎金闪', '#C2353E', true, 'classic-red'],
    ['516', 'Bated Breath 糖渍红糖棕', '#8F4644', false, 'nude-tea']
  ]),
  ...items('mac', 'Satin & Amplified 缎光显色', 'satin', [
    ['813', 'Mocha 摩卡奶茶', '#9D6557', true, 'nude-tea'],
    ['808', 'Twig 灰粉玫瑰豆沙', '#A76368', false, 'rose-bean'],
    ['815', 'Brave 甜粉裸玫瑰', '#BA747A', false, 'rose-bean'],
    ['824', 'MAC Red 经典蓝调缎光红', '#B31929', false, 'classic-red'],
    ['809', 'Paramount 巧克力红棕', '#7D3B37', false, 'brick-orange'],
    ['811', 'Captive 梅子李子红', '#8A3E53', false, 'berry-plum'],
    ['108', 'Dubonnet 牛血车厘子', '#7C1D24', true, 'berry-plum'],
    ['106', 'Brick-O-La 浆果豆沙红', '#9C4246', true, 'rose-bean'],
    ['104', 'Craving 玫瑰覆盆子', '#A64A5B', false, 'rose-bean'],
    ['111', 'Vegas Volt 珊瑚亮橘粉', '#DF6258', false, 'coral-pink']
  ]),

  // ==================== 2. Armani 阿玛尼 (42 shades) ====================
  ...items('armani', 'Lip Maestro 臻致丝绒哑光唇釉 (红管)', 'velvet', [
    ['405', 'Sultan 烂番茄传奇', '#B9341F', true, 'brick-orange'],
    ['400', 'Four Hundred 阿玛尼正红', '#A81524', true, 'classic-red'],
    ['206', 'Cedar 陶土红棕', '#8C352B', true, 'brick-orange'],
    ['209', '暖茶红梨焦糖', '#872D26', true, 'brick-orange'],
    ['200', 'Terra 吃土红棕', '#7B342D', true, 'brick-orange'],
    ['415', 'Redwood 山楂冰糖红', '#A42325', true, 'classic-red'],
    ['208', 'Venetian Red 焦糖南瓜砖红', '#AA3E26', true, 'brick-orange'],
    ['214', '半熟日杂奶杏', '#BA7364', true, 'nude-tea'],
    ['321', '落日胡萝卜橘', '#C84829', false, 'brick-orange'],
    ['401', 'Tibetan Orange 亮橘红', '#D93B25', false, 'brick-orange'],
    ['402', 'Chinese Lacquer 中国漆正红', '#BA1D25', false, 'classic-red'],
    ['406', 'Orient 深邃浆果酒红', '#7D192B', false, 'berry-plum'],
    ['414', 'Red Fusion 日落红柿', '#B62D24', false, 'brick-orange'],
    ['500', 'Blush 温柔豆沙粉', '#C46C6E', false, 'rose-bean'],
    ['501', 'Casual Pink 玫瑰豆沙', '#AC525D', false, 'rose-bean'],
    ['509', '人鱼姬细闪豆沙', '#B55767', false, 'rose-bean'],
    ['523', '暖阳玫瑰粉棕', '#B8696A', false, 'rose-bean'],
    ['524', 'Rose Nomad 枯木玫瑰', '#9E4D55', true, 'rose-bean'],
    ['525', '烟熏粉樱玫瑰', '#B6636C', false, 'rose-bean'],
    ['201', 'Dark Velvet 丝绒姨妈红', '#681A22', false, 'berry-plum'],
    ['202', 'Dolci 柔棕裸奶茶', '#A86E61', false, 'nude-tea'],
    ['205', '脏橘红茶棕', '#9B432C', false, 'brick-orange'],
    ['210', '甜茶栗子棕', '#8E493C', false, 'nude-tea'],
    ['212', '烟木茶棕', '#935247', false, 'nude-tea'],
    ['102', '冷萃奶咖裸色', '#BB8276', false, 'nude-tea'],
    ['103', 'Tadzio 乌龙杏仁', '#B9786B', false, 'nude-tea'],
    ['300', 'Play 元气西柚橘', '#DC5035', false, 'coral-pink'],
    ['503', 'Eccentrico 玫调桃红', '#C73E6B', false, 'coral-pink']
  ]),
  ...items('armani', 'Lip Power 权力细管缎光', 'satin', [
    ['400', 'Four Hundred 权力正红', '#AD1927', true, 'classic-red'],
    ['405', 'Sultan 细管烂番茄', '#BA3823', true, 'brick-orange'],
    ['202', '焦糖烤栗红棕', '#8B3E31', false, 'brick-orange'],
    ['206', '木质玫瑰红棕', '#923A32', false, 'brick-orange'],
    ['104', 'Selfless 温柔乌龙豆沙', '#B66F68', false, 'nude-tea'],
    ['109', '茶棕裸玫瑰', '#A8675F', false, 'nude-tea'],
    ['504', '肉桂樱花豆沙', '#BA686B', false, 'rose-bean'],
    ['302', '日落橘珊瑚', '#D25740', false, 'coral-pink']
  ]),
  ...items('armani', 'Ecstasy Lacquer 漆光迷情唇釉 (黑管)', 'gloss', [
    ['402', '草莓漆光正红', '#C41B29', true, 'classic-red'],
    ['400', '正宫漆光红', '#AA1724', false, 'classic-red'],
    ['302', '锦鲤细闪橘红', '#D44A2D', true, 'brick-orange'],
    ['500', '人鱼姬碎金粉', '#D45E73', true, 'coral-pink'],
    ['501', '水润甜粉豆沙', '#C76D77', false, 'rose-bean'],
    ['502', '浆果碎闪梅子', '#A64663', false, 'berry-plum']
  ]),

  // ==================== 3. Lancôme 兰蔻 (36 shades) ====================
  ...items('lancome', 'L\'Absolu Rouge Drama Matte 菁纯柔雾哑光', 'matte', [
    ['196', 'Orange Sanguine 朱砂胡萝卜', '#B83924', true, 'brick-orange'],
    ['888', 'French Idol 小野莓浆果', '#92263A', true, 'berry-plum'],
    ['505', 'Attrape Coeur 朱砂正红', '#BD2429', true, 'classic-red'],
    ['274', 'Killing Me Softly 杏仁奶茶', '#B87264', true, 'nude-tea'],
    ['295', 'French Rendez-Vous 微醺甜茶', '#A75053', true, 'rose-bean'],
    ['157', 'Obsessive Red 血橙亮橘', '#D2422A', false, 'brick-orange'],
    ['507', 'Dram\'Atic 烟熏牛血红', '#781D29', false, 'berry-plum'],
    ['388', 'Rose Lancôme 玫瑰甜粉', '#C83B68', false, 'coral-pink'],
    ['193', '复古红梨棕', '#8F2D27', false, 'brick-orange'],
    ['278', '蜜桃红茶豆沙', '#B96465', false, 'rose-bean'],
    ['348', '蜜桃浅乌龙', '#C77A74', false, 'nude-tea'],
    ['510', 'Ardent Sand 肉桂吃土色', '#9D6256', false, 'nude-tea'],
    ['417', 'Berry 浆果葡萄酒', '#7D223B', false, 'berry-plum'],
    ['82', 'Rouge Pigalle 复古正红', '#B31D28', false, 'classic-red']
  ]),
  ...items('lancome', 'L\'Absolu Rouge Intimatte 菁纯柔雾', 'velvet', [
    ['274', 'French Tea 杏仁奶茶(柔雾)', '#B97365', true, 'nude-tea'],
    ['295', '微醺甜茶玫瑰', '#A75053', true, 'rose-bean'],
    ['196', '柔雾胡萝卜橘棕', '#B83D28', true, 'brick-orange'],
    ['888', '柔雾微醺浆果', '#982B3F', false, 'berry-plum'],
    ['289', '羊绒暖棕栗子', '#965146', false, 'nude-tea'],
    ['330', '赤茶橘棕', '#AB4731', false, 'brick-orange'],
    ['226', '玫瑰乌龙茶', '#AF6865', false, 'rose-bean'],
    ['525', '法式樱桃红', '#B82B37', false, 'classic-red'],
    ['169', '橘调红柿', '#BD3A28', false, 'brick-orange'],
    ['404', '肉桂豆沙棕', '#A25B54', false, 'nude-tea']
  ]),
  ...items('lancome', 'L\'Absolu Rouge Cream 菁纯滋润缎光', 'satin', [
    ['196', '滋润朱砂橘红', '#BC3B25', false, 'brick-orange'],
    ['274', '奶油杏仁奶茶', '#BA7567', false, 'nude-tea'],
    ['132', 'Caprice 经典水润正红', '#B91D29', false, 'classic-red'],
    ['264', 'Peut-Être 鬼怪豆沙粉', '#BC6F77', true, 'rose-bean'],
    ['368', 'Rose Lancôme 玫瑰粉', '#C83B68', false, 'coral-pink'],
    ['120', '赤茶细闪红棕', '#A84237', false, 'brick-orange']
  ]),
  ...items('lancome', 'L\'Absolu Gloss 菁纯漆光唇釉', 'gloss', [
    ['196', '镜面朱砂胡萝卜', '#C43E27', true, 'brick-orange'],
    ['274', '冰透杏仁奶茶', '#BF7A6C', true, 'nude-tea'],
    ['134', '冰糖正红', '#C2222C', false, 'classic-red'],
    ['356', '甜粉草莓冰', '#D6647B', false, 'coral-pink'],
    ['378', '玫瑰粉水晶', '#C8426F', false, 'coral-pink'],
    ['422', '粉紫葡萄冰', '#A3486A', false, 'berry-plum']
  ]),

  // ==================== 4. YSL 圣罗兰补充全系列 (merged with Ovilia 109) ====================
  ...items('ysl', 'The Slim 小金条细管哑光', 'matte', [
    ['21', 'Rouge Paradoxe 不羁复古红', '#A71928', true, 'classic-red'],
    ['1966', 'Rouge Libre 无法复刻红棕', '#A62822', true, 'brick-orange'],
    ['18', 'Reverse Red 暗夜浆果红', '#781D31', false, 'berry-plum'],
    ['23', 'Mystery Red 番茄橘红', '#C23526', false, 'brick-orange'],
    ['11', 'Ambiguous Beige 暧昧肉桂杏', '#C57B6E', false, 'nude-tea'],
    ['12', 'Nu Incongru 甜茶干枯玫瑰', '#B66368', false, 'rose-bean'],
    ['01', 'Rouge Extravagant 蓝调正红', '#AE1A2A', false, 'classic-red'],
    ['09', 'Red Enigma 复古酒红', '#8A1C2A', false, 'berry-plum'],
    ['35', '赤茶柿红', '#B33F2A', false, 'brick-orange'],
    ['37', '明艳正宫红', '#B8212A', false, 'classic-red']
  ]),
  ...items('ysl', 'The Slim Velvet Radical 小黑条丝绒', 'velvet', [
    ['314', 'Limitless Cinnabar 冷茶肉桂', '#9C5B52', true, 'nude-tea'],
    ['302', 'Brown No Way Back 赤豆沙红', '#A54F52', true, 'rose-bean'],
    ['301', 'Nude Pulsion 蜜桃肉桂裸', '#BA766B', false, 'nude-tea'],
    ['305', 'Orange Surge 焦糖柿子红', '#B63E26', false, 'brick-orange'],
    ['307', 'Fiery Spice 火热辣椒棕', '#9E3225', false, 'brick-orange'],
    ['311', '绯红玫瑰', '#AF3646', false, 'classic-red']
  ]),
  ...items('ysl', 'Vernis À Lèvres 黑管/水光唇釉', 'gloss', [
    ['416', 'Psychedelic Chili 辣椒番茄', '#B52F24', true, 'brick-orange'],
    ['610', 'Nude Underwater 冰乌龙奶茶', '#B97364', true, 'nude-tea'],
    ['617', 'Dive In The Nude 葡萄冰豆沙', '#A85764', true, 'rose-bean'],
    ['613', 'Cascade Bordeaux 车厘子酒红', '#7E1E2E', false, 'berry-plum'],
    ['602', 'Vague De Rouge 冰糖草莓红', '#C42838', false, 'classic-red'],
    ['409', 'Burgundy Vibes 姨妈车厘子', '#701828', false, 'berry-plum'],
    ['432', '蜜桃奶茶冰', '#C4776E', false, 'nude-tea']
  ]),
  ...items('ysl', 'Vernis À Lèvres 细闪黑管唇釉', 'shimmer', [
    ['407', 'Carmin Session 豆沙玫瑰冰', '#9A545E', true, 'rose-bean']
  ]),
  ...items('ysl', 'Candy Glaze 银管水光唇冻', 'sheer', [
    ['02', 'Healthy Glow Plumper 冰透粉樱', '#E3A1AB', false, 'coral-pink'],
    ['04', 'Nude Pleasure 肉桂蜜茶冻', '#B56E63', false, 'nude-tea'],
    ['12', 'Coral Excitement 西柚糖浆', '#D4625A', false, 'coral-pink'],
    ['15', 'Showcasing Nude 烤杏仁奶茶', '#BE7D70', false, 'nude-tea']
  ]),

  // ==================== 5. Dior 迪奥补充全系列 (merged with Ovilia 66 + MakeupAPI) ====================
  ...items('dior', 'Rouge Dior 烈艳蓝金丝绒/哑光', 'velvet', [
    ['999V', '999 Velvet 传奇丝绒正红', '#BA1B24', true, 'classic-red'],
    ['720', 'Icône 豆沙红棕', '#995253', true, 'rose-bean'],
    ['840', 'Rayonnement 枫叶砖红', '#9E3829', true, 'brick-orange'],
    ['777', 'Fahrenheit 亮橘红柿', '#CA3B25', false, 'brick-orange'],
    ['100', 'Nude Look 杏仁柔雾裸', '#BD8276', true, 'nude-tea'],
    ['200', 'Terra Bella 焦糖烤栗棕', '#9C5949', false, 'nude-tea'],
    ['888', 'Strong Matte 橘调大红', '#C73226', false, 'brick-orange'],
    ['760', 'Favorite 丝绒正红', '#B51D2B', false, 'classic-red'],
    ['728', 'Nu Rose 温柔玫瑰', '#B6686C', false, 'rose-bean']
  ]),
  ...items('dior', 'Rouge Dior 烈艳蓝金哑光', 'matte', [
    ['999M', '999 Matte 传奇哑光正红', '#B41720', true, 'classic-red'],
    ['772', 'Classic 干枯玫瑰', '#AF5E63', true, 'rose-bean'],
    ['999S', '999 Satin 传奇缎光正红', '#BE1E28', false, 'classic-red']
  ]),
  ...items('dior', 'Dior Addict 魅惑漆光 / 丰唇蜜', 'gloss', [
    ['740', 'Club 枫糖脏橘', '#B34329', true, 'brick-orange'],
    ['524', 'Coolista 肉桂奶茶', '#B87263', false, 'nude-tea'],
    ['527', 'Atelier 烤杏仁橘棕', '#AE6657', false, 'nude-tea'],
    ['667', 'Diormania 甜美玫瑰豆沙', '#C26770', false, 'rose-bean'],
    ['744', 'Diorama 橘调珊瑚红', '#CE4432', false, 'brick-orange'],
    ['877', 'Turn Me Dior 玫红浆果', '#B32450', false, 'berry-plum']
  ]),
  ...items('dior', 'Lip Maximizer / Lip Glow 润唇系列', 'sheer', [
    ['001', 'Pink 经典冰透粉', '#E69CA8', true, 'coral-pink'],
    ['004', 'Coral 西柚甜橘润唇', '#E07D6B', false, 'coral-pink'],
    ['012', 'Rosewood 玫瑰木冰透', '#B86E6F', true, 'rose-bean'],
    ['024', 'Intense Brick 冰透砖红', '#B04A3B', false, 'brick-orange'],
    ['038', 'Rose Nude 柔粉奶茶蜜', '#C6827B', false, 'nude-tea']
  ]),

  // ==================== 6. Chanel 香奈儿补充爆款 (merged with Ovilia 60) ====================
  ...items('chanel', 'Rouge Allure Velvet 炫亮魅力丝绒', 'velvet', [
    ['58', 'Rouge Vie 宝石铁锈红', '#9E3130', true, 'brick-orange'],
    ['62', 'Libre 奶茶裸豆沙', '#B47266', true, 'nude-tea'],
    ['63', 'Nightfall 浓郁酒红', '#78222F', false, 'berry-plum'],
    ['69', 'Abstrait 暖调玫瑰豆沙', '#B66368', false, 'rose-bean'],
    ['51', 'Légendaire 复古玫瑰红', '#A9414C', false, 'rose-bean'],
    ['54', 'Paradoxale 莓果玫瑰', '#9E3D52', false, 'berry-plum'],
    ['43', 'La Favorite 珊瑚粉橘', '#D95D62', true, 'coral-pink'],
    ['57', 'Rouge Feu 暖调正红', '#C2282B', false, 'classic-red']
  ]),
  ...items('chanel', 'Rouge Allure Ink / Laque 印记哑光与漆光', 'matte', [
    ['154', 'Expérimenté 姨妈酒红棕', '#7D202A', true, 'berry-plum'],
    ['196', 'Précieux 陶土红茶棕', '#9C5045', false, 'brick-orange'],
    ['224', 'Harmonie 暖玫瑰豆沙', '#B56364', false, 'rose-bean'],
    ['140', 'Amoureux 肉桂裸粉', '#C47C74', false, 'nude-tea']
  ]),
  ...items('chanel', 'Rouge Allure Laque 炫亮魅力唇釉', 'gloss', [
    ['63', 'Ultimate 山楂草莓红', '#AC2834', true, 'classic-red'],
    ['75', 'Fidélité 焦糖奶茶棕', '#9C5548', true, 'nude-tea'],
    ['80', 'Timeless 浓郁酒红棕', '#822830', false, 'berry-plum'],
    ['62', 'Still 温柔白桃豆沙', '#C37C75', false, 'nude-tea'],
    ['83', 'Beige Secret 烤奶杏仁', '#B37063', false, 'nude-tea']
  ]),
  ...items('chanel', 'Rouge Coco Bloom / Flash 水润透光', 'sheer', [
    ['116', 'Dream 甜茶裸玫瑰', '#BC7170', false, 'rose-bean'],
    ['134', 'Sunlight 蜜桃肉桂', '#C46858', false, 'coral-pink'],
    ['140', 'Alive 樱桃冰红', '#BE2C3A', false, 'classic-red'],
    ['106', 'Dominant 冰透车厘子', '#9C273A', false, 'berry-plum']
  ]),

  // ==================== 7. Givenchy 纪梵希补充爆款 (merged with Ovilia 46) ====================
  ...items('givenchy', 'Le Rouge Sheer Velvet 细绒小粉皮', 'velvet', [
    ['N37', 'Rouge Grainé 细绒红丝绒', '#9D1D2B', true, 'classic-red'],
    ['N16', 'Nude Boisé 木质肉桂', '#AD6D61', false, 'nude-tea'],
    ['N27', 'Rouge Infusé 干枯玫瑰茶', '#A74D55', true, 'rose-bean'],
    ['N34', 'Rouge Safran 焦糖脏橘红', '#AC3B2B', false, 'brick-orange'],
    ['N18', 'Nude Fumé 烟熏杏仁', '#B87B72', false, 'nude-tea']
  ]),
  ...items('givenchy', 'Le Rouge Deep Velvet 红丝绒', 'velvet', [
    ['37', 'Rouge Grainé 经典红丝绒', '#9A1A29', true, 'classic-red'],
    ['33', 'Orange Sable 亮橘胡萝卜', '#C93D28', false, 'brick-orange'],
    ['25', 'Fuchsia Vibrant 莓果玫瑰', '#B62751', false, 'berry-plum'],
    ['14', 'Rose Boisé 木调干枯玫瑰', '#AE6166', false, 'rose-bean'],
    ['35', 'Rouge Initie 番茄红砖', '#B23328', false, 'brick-orange'],
    ['42', 'Violet Velours 暗紫浆果', '#6D213B', false, 'berry-plum']
  ]),
  ...items('givenchy', 'Rose Perfecto 粉丝绒润唇膏', 'sheer', [
    ['304', 'Coral 珊瑚水润橘', '#D26058', false, 'coral-pink'],
    ['333', 'Interdit 冰透樱桃红', '#B82C38', false, 'classic-red'],
    ['117', 'Chilled Brown 冰透黑糖棕', '#8F4E46', true, 'nude-tea']
  ]),

  // ==================== 8. Tom Ford 汤姆福特 (30 shades) ====================
  ...items('tomford', 'Lip Color 黑管经典缎光', 'satin', [
    ['16', 'Scarlet Rouge 斯嘉丽正红', '#B31823', true, 'classic-red'],
    ['80', 'Impassioned 燃情宝石红棕', '#841D26', true, 'berry-plum'],
    ['15', 'Wild Ginger 姜汁橘红', '#C63E26', true, 'brick-orange'],
    ['03', 'Casablanca 卡萨布兰卡豆沙', '#9E4D57', true, 'rose-bean'],
    ['09', 'True Coral 纯正珊瑚', '#D64D4A', false, 'coral-pink'],
    ['04', 'Indian Rose 印第安玫瑰', '#B4686B', false, 'rose-bean'],
    ['07', 'Pink Dusk 粉调裸杏', '#CA8282', false, 'nude-tea'],
    ['08', 'Velvet Cherry 丝绒车厘子', '#7E1B2B', false, 'berry-plum'],
    ['10', 'Cherry Lush 樱桃红', '#B81C33', false, 'classic-red'],
    ['69', 'Night Mauve 夜色玫瑰豆沙', '#A85763', false, 'rose-bean'],
    ['27', 'Shameless 焦糖红棕', '#9C3B2D', false, 'brick-orange'],
    ['52', 'Naked Rose 裸粉玫瑰', '#B96B6E', false, 'rose-bean'],
    ['90', 'Fête 元气珊瑚红', '#CC443D', false, 'coral-pink'],
    ['38', 'Night Porter 复古暗红', '#8C1B28', false, 'berry-plum']
  ]),
  ...items('tomford', 'Lip Color Matte 黑管哑光', 'matte', [
    ['100', 'Equus 伯爵奶茶', '#A36153', true, 'nude-tea'],
    ['07', 'Ruby Rush 蓝调哑光红', '#B31727', true, 'classic-red'],
    ['08', 'Velvet Cherry 哑光车厘子', '#7B1A2B', false, 'berry-plum'],
    ['09', 'First Time 温柔裸杏粉', '#C28179', false, 'nude-tea'],
    ['31', '100% 蜜桃裸粉', '#BF7770', false, 'nude-tea'],
    ['33', 'Universal Appeal 烟熏焦糖棕', '#945348', false, 'nude-tea'],
    ['38', 'Velvet Violet 暗夜紫红', '#78223C', false, 'berry-plum'],
    ['510', 'Fascinator 复古酒红', '#8C2330', false, 'berry-plum']
  ]),
  ...items('tomford', 'Lip Color Satin Matte 红细管 / 黑管柔雾', 'velvet', [
    ['50', 'Adored 肉桂玫瑰棕', '#9E4B49', true, 'rose-bean'],
    ['52', 'Naked Rose 柔雾玫瑰', '#B8696B', false, 'rose-bean'],
    ['24', 'Marocain 摩洛哥赤茶棕', '#8F3C30', true, 'brick-orange'],
    ['26', 'To Die For 焦糖烤杏仁', '#B37366', false, 'nude-tea'],
    ['01', 'Insatiable 桃木裸粉', '#BE7D75', false, 'nude-tea'],
    ['20', 'La Notte 紫调红酒', '#7E2133', false, 'berry-plum']
  ]),
  ...items('tomford', 'Ultra-Shine 白细管水光', 'gloss', [
    ['20', 'Nubile 肉桂白桃冻', '#B97367', true, 'nude-tea'],
    ['22', 'Sunrise Pink 日出浅粉', '#CF7C80', false, 'coral-pink']
  ]),

  // ==================== 9. NARS 娜斯 (32 shades) ====================
  ...items('nars', 'Audacious 惹火唇膏', 'satin', [
    ['Mona', 'Mona 桃花心木红棕', '#8C2A24', true, 'brick-orange'],
    ['Rita', 'Rita 经典惹火正红', '#B21927', true, 'classic-red'],
    ['Anita', 'Anita 温柔玫瑰豆沙', '#B66C6F', true, 'rose-bean'],
    ['Jane', 'Jane 焦糖泰迪橘棕', '#AE5644', false, 'brick-orange'],
    ['Bette', 'Bette 深酿浆果红酒', '#6D1A2B', false, 'berry-plum'],
    ['Charlotte', 'Charlotte 暗调牛血红', '#751B27', false, 'berry-plum'],
    ['Deborah', 'Deborah 巧克力摩卡棕', '#73443C', false, 'nude-tea'],
    ['Brigitte', 'Brigitte 裸调珊瑚杏', '#C97B72', false, 'nude-tea'],
    ['Shirley', 'Shirley 苹果樱桃红', '#A91F2D', false, 'classic-red'],
    ['Barbara', 'Barbara 肉桂裸奶茶', '#B8766A', false, 'nude-tea']
  ]),
  ...items('nars', 'Velvet Matte Lip Pencil 丝绒唇膏笔', 'velvet', [
    ['Dragon Girl', 'Dragon Girl 龙女正红', '#C22236', true, 'classic-red'],
    ['Dolce Vita', 'Dolce Vita 经典豆沙', '#B36B69', true, 'rose-bean'],
    ['Cruella', 'Cruella 复古勃艮第', '#961928', true, 'classic-red'],
    ['Walkyrie', 'Walkyrie 吃土砖红', '#965147', false, 'brick-orange'],
    ['Do Me Baby', 'Do Me Baby 烟熏灰粉', '#A5636E', false, 'rose-bean'],
    ['Consuming Red', 'Consuming Red 复古车厘子', '#892736', false, 'berry-plum'],
    ['Bahama', 'Bahama 乌龙玫瑰棕', '#9E5C5B', false, 'rose-bean'],
    ['Red Square', 'Red Square 明亮橘红', '#D63D29', false, 'brick-orange']
  ]),
  ...items('nars', 'Air Matte / Powermatte 空气唇霜与哑光唇釉', 'velvet', [
    ['Aragon', 'Aragon 焦糖红茶', '#9B402D', true, 'brick-orange'],
    ['Morocco', 'Morocco 肉桂脏橘棕', '#A24933', true, 'brick-orange'],
    ['Pin Up', 'Pin Up 复古草莓红', '#BA3437', false, 'classic-red'],
    ['Chaser', 'Chaser 烟木玫瑰茶', '#9E5B5D', false, 'rose-bean'],
    ['Thrust', 'Thrust 烤奶焦糖棕', '#9D5D4E', false, 'nude-tea'],
    ['Mogador', 'Mogador 落日红砖', '#A62D2A', false, 'brick-orange'],
    ['American Woman', 'American Woman 灰调玫瑰豆沙', '#A85F63', true, 'rose-bean'],
    ['Starwoman', 'Starwoman 蓝调复古大红', '#A51629', false, 'classic-red'],
    ['Slow Ride', 'Slow Ride 吃土赤茶棕', '#8B4A3E', true, 'nude-tea'],
    ['133', 'Too Hot To Hold 炙热红柿', '#B33224', false, 'brick-orange'],
    ['112', 'American Woman 细管豆沙', '#A85E63', false, 'rose-bean']
  ]),
  ...items('nars', 'Afterglow 水光润唇棒', 'sheer', [
    ['Dolce Vita', '水光蜜桃豆沙', '#BA7070', false, 'rose-bean'],
    ['Orgasm', '高潮细闪桃粉', '#D46E7B', false, 'coral-pink'],
    ['Laguna', '冰透肉桂奶咖', '#9F665B', false, 'nude-tea']
  ]),

  // ==================== 10. Charlotte Tilbury (26 shades) ====================
  ...items('ct', 'Matte Revolution 摩登雾感', 'velvet', [
    ['Pillow Talk', 'Pillow Talk 枕边话裸粉', '#BC776F', true, 'nude-tea'],
    ['Pillow Talk Medium', 'Pillow Talk Medium 玫瑰豆沙', '#A85A5D', true, 'rose-bean'],
    ['Walk of No Shame', 'Walk of No Shame 吻痕红棕', '#9B383B', true, 'brick-orange'],
    ['Red Carpet Red', 'Red Carpet Red 红毯女王红', '#A71C28', true, 'classic-red'],
    ['Bond Girl', 'M.I. Kiss 浆果红茶', '#8F3C46', true, 'berry-plum'],
    ['Mrs Kisses', 'Mrs Kisses 蜜桃焦糖杏', '#B86A5B', false, 'nude-tea'],
    ['First Dance', 'First Dance 糖渍覆盆子', '#AC3B4E', false, 'rose-bean'],
    ['Super Fabulous', 'Super Fabulous 玫瑰木棕', '#964C4F', false, 'rose-bean'],
    ['Amazing Grace', 'Amazing Grace 亮珊瑚粉', '#CE5C6C', false, 'coral-pink'],
    ['Lost Cherry', 'Lost Cherry 樱桃玫粉', '#C4385B', false, 'coral-pink'],
    ['Very Victoria', 'Very Victoria 肉桂奶咖', '#A36B62', false, 'nude-tea'],
    ['Sexy Sienna', 'Sexy Sienna 肉桂珊瑚橘', '#C46858', false, 'coral-pink'],
    ['Birkin Brown', 'Birkin Brown 巧克力吃土棕', '#78463F', false, 'nude-tea'],
    ['Scarlet Spell', 'Scarlet Spell 复古蓝调红', '#AC1C29', false, 'classic-red'],
    ['Glowing Jen', 'Glowing Jen 红茶玫瑰棕', '#A25757', false, 'rose-bean']
  ]),
  ...items('ct', 'K.I.S.S.I.N.G 轻吻缎光', 'satin', [
    ['Stoned Rose', 'Stoned Rose 奶茶玫瑰', '#B36355', true, 'nude-tea'],
    ['Bitch Perfect', 'Bitch Perfect 蜜桃杏仁裸', '#C68478', false, 'nude-tea'],
    ['So Marilyn', 'So Marilyn 玛丽莲正红', '#A41E2B', false, 'classic-red'],
    ['Nude Kate', 'Nude Kate 奶油杏色', '#C98F82', false, 'nude-tea'],
    ['Penelope Pink', 'Penelope Pink 柔粉奶茶', '#CA8B88', false, 'nude-tea'],
    ['Love Bite', 'Love Bite 浓郁正红', '#B3242E', false, 'classic-red'],
    ['Yes Honey', 'Yes Honey 蜂蜜白桃', '#C98374', false, 'nude-tea']
  ]),
  ...items('ct', 'Hollywood Beauty / Hyaluronic 晶冻水光', 'gloss', [
    ['Pillow Talk', '晶冻水光枕边话', '#C47D77', false, 'nude-tea'],
    ['Walk of No Shame', '晶冻吻痕红茶', '#A44245', false, 'brick-orange'],
    ['90s Pink', '90年代甜茶玫瑰', '#BC6F78', false, 'rose-bean'],
    ['Icon Baby', '碎金微闪白桃', '#D18D87', false, 'coral-pink']
  ]),

  // ==================== 11. 雅诗兰黛 Estée Lauder (20 shades) ====================
  ...items('esteelauder', 'Pure Color Envy 倾慕哑光/缎光', 'satin', [
    ['420', 'Rebellious Rose 大表姐豆沙', '#AE5860', true, 'rose-bean'],
    ['333', 'Persuasive 干枫叶砖红', '#A93827', true, 'brick-orange'],
    ['520', 'Carnal 番茄红苹果', '#C22A2A', true, 'classic-red'],
    ['557', 'Fragile Ego 烤栗子红棕', '#8F3C30', true, 'brick-orange'],
    ['540', 'Immortal 浓郁深红酒', '#871C29', false, 'berry-plum'],
    ['130', 'Intense Nude 焦糖肉桂棕', '#A45F53', false, 'nude-tea'],
    ['260', 'Eccentric 甜桃樱花', '#CF767E', false, 'coral-pink'],
    ['340', 'Envious 复古正宫红', '#B51F2C', false, 'classic-red'],
    ['440', 'Irresistible 烟熏梅子粉', '#A85269', false, 'rose-bean'],
    ['320', 'Defiant Coral 活力珊瑚橘', '#D65548', false, 'coral-pink']
  ]),
  ...items('esteelauder', 'Pure Color Matte / Whipped 绝色丝绒哑光', 'matte', [
    ['333', 'Persuasive 绝色哑光枫叶', '#A63626', true, 'brick-orange'],
    ['669', 'Stolen Heart 柔雾杏仁奶茶', '#B56E66', true, 'nude-tea'],
    ['914', 'Unpredictable 焦糖赤茶', '#984436', false, 'brick-orange'],
    ['569', 'Fearless 暗夜车厘子', '#7F1D2C', false, 'berry-plum'],
    ['626', 'Next Romance 玫瑰豆沙', '#B36368', false, 'rose-bean'],
    ['699', 'Thrill Me 蓝调草莓红', '#BA2436', false, 'classic-red']
  ]),
  ...items('esteelauder', 'Pure Color Revitalizing 水光润唇', 'gloss', [
    ['007', 'Sun Crystal 蜜桃冻', '#D37E78', false, 'coral-pink'],
    ['005', 'Careless Coral 西柚冰', '#D86A5C', false, 'coral-pink'],
    ['003', 'Garnet Desire 车厘子冰', '#A33443', false, 'berry-plum'],
    ['001', 'Rose Quartz 玫瑰水晶', '#C97B85', false, 'rose-bean']
  ]),

  // ==================== 12. 古驰 Gucci (18 shades) ====================
  ...items('gucci', 'Rouge à Lèvres Mat 倾色绒雾黑管/金管', 'velvet', [
    ['505', 'Janet Rust 复古铁锈红', '#9C342B', true, 'brick-orange'],
    ['25', 'Goldie Red 复古正红', '#BA1D2A', true, 'classic-red'],
    ['509', 'Janie Scarlet 蓝调正红', '#A3192B', false, 'classic-red'],
    ['208', 'They Met in Argentina 肉桂玫瑰', '#BA7068', true, 'nude-tea'],
    ['204', 'Peggy Taupe 灰调豆沙', '#A86668', false, 'rose-bean'],
    ['308', 'Lucy Dark Orange 脏橘柿红', '#B8482C', false, 'brick-orange'],
    ['500', 'Odalie Red 暖番茄红', '#C43227', false, 'brick-orange'],
    ['519', 'Pauline Red 暗调勃艮第', '#80222E', false, 'berry-plum'],
    ['106', 'Tacey Hazel 烤榛果奶茶', '#9B5F52', false, 'nude-tea']
  ]),
  ...items('gucci', 'Rouge à Lèvres Satin & Voile 碎花缎光/清透', 'satin', [
    ['25', 'Goldie Red 金管正红', '#BE202D', true, 'classic-red'],
    ['505', 'Janet Rust 碎花铁锈红', '#A0392E', false, 'brick-orange'],
    ['203', 'Mildred Rosewood 温柔豆沙', '#AC6062', false, 'rose-bean'],
    ['302', 'Agatha Orange 明亮橘红', '#D3452A', false, 'brick-orange'],
    ['502', 'Eadie Scarlet 草莓正红', '#BD2939', false, 'classic-red'],
    ['402', 'Vantine Fuchsia 桃粉玫瑰', '#C84770', false, 'coral-pink'],
    ['201', 'The Painted Veil 乌龙杏仁', '#BD7D70', false, 'nude-tea'],
    ['508', 'Diana Amber 琥珀赤茶', '#9A4035', false, 'brick-orange'],
    ['406', 'Millicent Rose 甜粉豆沙', '#C6747D', false, 'rose-bean']
  ]),

  // ==================== 13. 爱马仕 Hermès (16 shades) ====================
  ...items('hermes', 'Rouge Hermès 缎光 & 哑光', 'matte', [
    ['64', 'Rouge Casaque 爱马仕正红', '#B81C26', true, 'classic-red'],
    ['75', 'Rouge Amazone 橘调砖红', '#BA3424', true, 'brick-orange'],
    ['85', 'Rouge H 经典爱马仕酒红', '#7D222C', true, 'berry-plum'],
    ['68', 'Rouge Bleu 蓝调樱桃红', '#A81C32', false, 'classic-red'],
    ['53', 'Rouge Orange 亮爱马仕橘', '#D94B27', false, 'brick-orange'],
    ['48', 'Rose Boisé 干枯木玫瑰', '#AF6267', false, 'rose-bean'],
    ['46', 'Rouge Exotique 石榴红', '#C23446', false, 'classic-red'],
    ['21', 'Rose Épicé 肉桂烟熏粉', '#BA7370', true, 'rose-bean'],
    ['18', 'Rose Encens 温柔白桃豆沙', '#C47D7A', false, 'nude-tea'],
    ['33', 'Orange Boîte 爱马仕经典橘', '#DF5426', true, 'brick-orange'],
    ['66', 'Rouge Piment 辣椒红', '#BA272B', false, 'classic-red'],
    ['70', 'Rose Indien 玫瑰亮粉', '#C8456A', false, 'coral-pink']
  ]),
  ...items('hermes', 'Rouge Hermès 润泽缎光', 'satin', [
    ['40', 'Rose Lipstick 少女粉玫瑰', '#D46E7F', false, 'coral-pink'],
    ['16', 'Beige Tadelakt 裸色甜杏', '#C58577', false, 'nude-tea'],
    ['50', 'Rose Zinzolin 紫调梅粉', '#A9416B', false, 'berry-plum'],
    ['59', 'Rose Dakar 草莓果酱红', '#BA2F4B', false, 'classic-red']
  ]),

  // ==================== 14. 植村秀 Shu Uemura (18 shades) ====================
  ...items('shuuemura', 'Rouge Unlimited Amplified 小黑方绢感哑光', 'matte', [
    ['AM BR784', '赤茶木棕红', '#983329', true, 'brick-orange'],
    ['AM RD163', '亚洲显白正红', '#B81C26', true, 'classic-red'],
    ['AM OR570', '胡萝卜元气橘', '#D24227', true, 'brick-orange'],
    ['AM BG964', '玫瑰奶茶豆沙', '#B66A69', false, 'rose-bean'],
    ['AM BR781', '烟熏摩卡棕', '#8F4D42', false, 'nude-tea'],
    ['AM RD193', '复古勃艮第红', '#861E2B', false, 'berry-plum'],
    ['AM OR590', '焦糖柿子红', '#BB4328', false, 'brick-orange'],
    ['AM BG955', '乌龙白桃裸粉', '#BF7672', false, 'nude-tea'],
    ['AM BR793', '枯木红梨棕', '#88342E', false, 'brick-orange'],
    ['M RD144', '草莓苹果红', '#C42934', false, 'classic-red'],
    ['M CR342', '珊瑚橘粉', '#D4645B', false, 'coral-pink'],
    ['M WN285', '暗紫浆果梅', '#7B233D', false, 'berry-plum']
  ]),
  ...items('shuuemura', 'Rouge Unlimited 漆光唇釉', 'gloss', [
    ['BG04', '肉桂冰乌龙', '#AE6A60', true, 'nude-tea'],
    ['RD03', '冰糖红柿', '#BA3428', false, 'brick-orange'],
    ['BR01', '镜面赤茶棕', '#923B2F', true, 'brick-orange'],
    ['OR01', '橘子汽水冰', '#D64C2A', false, 'brick-orange'],
    ['PK07', '粉樱糖浆', '#D46C7E', false, 'coral-pink'],
    ['WN02', '浆果车厘子冰', '#822034', false, 'berry-plum']
  ]),

  // ==================== 15. 娇兰 Guerlain (15 shades) ====================
  ...items('guerlain', 'Rouge G 臻彩宝石丝绒/缎光', 'velvet', [
    ['214', 'Flame Red 宝石橘红', '#C23125', true, 'brick-orange'],
    ['25', 'Garçon 宝石正宫红', '#B51A28', true, 'classic-red'],
    ['03', 'Light Rosewood 裸调木玫瑰', '#B6726D', false, 'nude-tea'],
    ['62', 'Skin Rose 豆沙粉棕', '#B8696B', false, 'rose-bean'],
    ['910', 'Black Red 暗黑车厘子', '#731A26', false, 'berry-plum'],
    ['880', 'Ruby Red 蓝调宝石红', '#A9192F', false, 'classic-red'],
    ['777', '肉桂砖红', '#9C3B2D', false, 'brick-orange'],
    ['530', 'Majestic Rose 烟熏玫瑰', '#AC525D', false, 'rose-bean'],
    ['360', '糖渍杏仁红', '#B65852', false, 'rose-bean'],
    ['258', '丝绒赤茶棕', '#96473C', false, 'brick-orange']
  ]),
  ...items('guerlain', 'KissKiss Bee Glow 亲亲水光润唇', 'sheer', [
    ['319', 'Peach Glow 蜂蜜白桃', '#D67B72', false, 'coral-pink'],
    ['775', 'Poppy Glow 冰透红柿', '#C63E3A', false, 'brick-orange'],
    ['258', 'Rose Glow 冰透玫瑰', '#C97A82', false, 'rose-bean'],
    ['809', 'Lavender Glow 浆果紫冰', '#9F4D6C', false, 'berry-plum'],
    ['129', 'Blossom Glow 嫩粉蜜露', '#DA8D96', false, 'coral-pink']
  ]),

  // ==================== 16. 芭比波朗 Bobbi Brown (15 shades) ====================
  ...items('bobbibrown', 'Crushed Lip Color 迷恋轻吻精油唇膏', 'satin', [
    ['Cranberry', 'Cranberry 蔓越莓红棕', '#96383E', true, 'rose-bean'],
    ['Ruby', 'Ruby 宝石樱桃红', '#A52734', true, 'classic-red'],
    ['Blackberry', 'Blackberry 黑莓红茶棕', '#7C393B', true, 'berry-plum'],
    ['Telluride', 'Telluride 烟熏葡萄棕', '#88434A', false, 'berry-plum'],
    ['Babe', 'Babe 复古玫红', '#B83453', false, 'berry-plum'],
    ['Watermelon', 'Watermelon 西瓜亮红', '#CE4555', false, 'coral-pink'],
    ['Cabana', 'Cabana 暖珊瑚杏', '#C96A5D', false, 'coral-pink'],
    ['Bare', 'Bare 裸调杏仁', '#BF7F71', false, 'nude-tea'],
    ['Cocoa', 'Cocoa 浓郁可可棕', '#854D42', false, 'nude-tea'],
    ['Sunset', 'Sunset 日落胡萝卜', '#CA4B2E', false, 'brick-orange']
  ]),
  ...items('bobbibrown', 'Luxe Lip Color 金管纯色', 'velvet', [
    ['Claret', 'Claret 枣泥玫瑰棕', '#9B4243', true, 'rose-bean'],
    ['Afternoon Tea', 'Afternoon Tea 烤杏仁奶茶', '#AE6655', true, 'nude-tea'],
    ['Parisian Red', 'Parisian Red 巴黎正红', '#B5212B', false, 'classic-red'],
    ['Burnt Rose', 'Burnt Rose 烟熏焦糖玫瑰', '#994E4F', false, 'rose-bean'],
    ['Neutral Rose', 'Neutral Rose 干枯豆沙', '#B3696B', false, 'rose-bean']
  ]),

  // ==================== 17. 3CE 三熹玉 (24 shades) ====================
  ...items('3ce', 'Velvet Lip Tint 丝绒唇釉', 'velvet', [
    ['Taupe', 'Taupe 砖红脏橘', '#93392A', true, 'brick-orange'],
    ['Daffodil', 'Daffodil 灰调豆沙红', '#B2524D', true, 'rose-bean'],
    ['Going Right', 'Going Right 蜜桃乌龙', '#C46C59', true, 'nude-tea'],
    ['Speak Up', 'Speak Up 复古铁锈红', '#892728', true, 'brick-orange'],
    ['Private', 'Private 冷调复古正红', '#AA1F2B', false, 'classic-red'],
    ['Childlike', 'Childlike 明亮胡萝卜橘', '#D24227', false, 'brick-orange'],
    ['Know Better', 'Know Better 紫调浆果豆沙', '#9B4457', false, 'berry-plum'],
    ['Near And Dear', 'Near And Dear 温柔杏桃裸', '#C6827B', false, 'nude-tea'],
    ['Save Me', 'Save Me 珊瑚粉橘', '#D45E5D', false, 'coral-pink'],
    ['New Nude', 'New Nude 焦糖裸橘', '#BA6857', false, 'nude-tea'],
    ['Pink Break', 'Pink Break 玫瑰粉嫩', '#CE6877', false, 'coral-pink'],
    ['Definition', 'Definition 浓郁姨妈酒红', '#781E2B', false, 'berry-plum']
  ]),
  ...items('3ce', 'Blur Water Tint 水雾唇露', 'sheer', [
    ['Laydown', 'Laydown 乌龙奶茶', '#B86F66', true, 'nude-tea'],
    ['Sepia', 'Sepia 焦糖栗子', '#8D3A2E', true, 'brick-orange'],
    ['Early Hour', 'Early Hour 灰粉玫瑰', '#AC5A64', false, 'rose-bean'],
    ['Breeze Way', 'Breeze Way 珊瑚西柚', '#CC5A4B', false, 'coral-pink'],
    ['Coral Moon', 'Coral Moon 蜜桃粉橘', '#CD6E68', false, 'coral-pink'],
    ['Double Wind', 'Double Wind 玫瑰浆果', '#983A4E', false, 'berry-plum']
  ]),
  ...items('3ce', 'Cloud Lip Tint 云朵唇釉', 'velvet', [
    ['Needful', 'Needful 烂番茄橘棕', '#AE3A2B', true, 'brick-orange'],
    ['Immanence', 'Immanence 复古车厘子', '#8E202C', false, 'berry-plum'],
    ['Macaron Red', 'Macaron Red 马卡龙正红', '#C22737', false, 'classic-red'],
    ['Peach Tease', 'Peach Tease 橘调珊瑚', '#CF5848', false, 'coral-pink'],
    ['Beige Avenue', 'Beige Avenue 燕麦奶咖', '#B57266', false, 'nude-tea'],
    ['Blossom Day', 'Blossom Day 樱花豆沙粉', '#C77179', false, 'rose-bean']
  ]),

  // ==================== 18. Rom&nd (18 shades) ====================
  ...items('romand', 'Juicy Lasting Tint 果汁镜面唇釉', 'gloss', [
    ['06', 'Figfig 无花果冰沙', '#A84E57', true, 'rose-bean'],
    ['07', 'Jujube 冰糖红枣', '#AD4242', true, 'brick-orange'],
    ['12', 'Cherry Bomb 冰透车厘子', '#992132', false, 'berry-plum'],
    ['13', 'Eat Dotori 糖炒栗子红棕', '#9C3E31', true, 'brick-orange'],
    ['20', 'Dark Coconut 黑糖椰子棕', '#883B33', true, 'brick-orange'],
    ['22', 'Pomelo Skin 冰透白桃柚', '#C67A6E', true, 'nude-tea'],
    ['23', 'Nucadamia 澳洲坚果奶茶', '#B36760', true, 'nude-tea'],
    ['24', 'Peeling Angdoo 甜心红樱桃', '#B63E4D', false, 'classic-red'],
    ['25', 'Bare Grape 冰透蜜葡萄', '#B76873', true, 'rose-bean']
  ]),
  ...items('romand', 'Zero Velvet Tint 空气丝绒唇釉', 'velvet', [
    ['02', 'Joyful 南瓜砖红', '#B84635', true, 'brick-orange'],
    ['06', 'Deepsoul 浓郁红茶棕', '#872B2C', true, 'brick-orange'],
    ['16', 'Burny Nude 烟熏杏仁裸', '#BE7872', false, 'nude-tea'],
    ['17', 'Toasty Nude 烤面包奶咖', '#B46C5E', false, 'nude-tea'],
    ['21', 'Villain Vest 复古冷调正红', '#A61D2C', false, 'classic-red']
  ]),
  ...items('romand', 'Glasting Water Tint 水膜唇釉', 'sheer', [
    ['04', 'Vintage Ocean 复古落日红', '#AA3832', true, 'brick-orange'],
    ['05', 'Rose Splash 玫瑰水膜', '#B65963', false, 'rose-bean'],
    ['08', 'Rose Stream 烟熏玫瑰水', '#A8575F', false, 'rose-bean'],
    ['14', 'Mauve Moon 粉紫冷茶冻', '#B46F81', false, 'rose-bean']
  ]),

  // ==================== 19. 热门国货彩妆 (52 shades) ====================
  ...items('intoyou', '女主角致哑雾面唇泥', 'matte', [
    ['EM05', '浅茶杏色', '#BD7667', true, 'nude-tea'],
    ['EM08', '赤陶土色(爆款)', '#9B3E31', true, 'brick-orange'],
    ['EM10', '甘草玫棕', '#A2575B', false, 'rose-bean'],
    ['EM11', '奶冻樱桃', '#B33540', false, 'classic-red'],
    ['EM12', '糖渍山楂', '#9E312B', true, 'brick-orange'],
    ['EM17', '乌木玫瑰', '#94474B', false, 'rose-bean'],
    ['EM19', '烟熏无花果', '#A44F5A', false, 'rose-bean'],
    ['EM21', '落日胡萝卜', '#BF442C', false, 'brick-orange'],
    ['EM25', '黑糖红梨', '#852B2D', false, 'brick-orange'],
    ['W1', '杏仁奶杏(打底)', '#C98F81', true, 'nude-tea'],
    ['W4', '日晒无花果', '#B36163', false, 'rose-bean'],
    ['W6', '干枯野玫瑰', '#9E5358', false, 'rose-bean']
  ]),
  ...items('intoyou', '空气感柔雾/镜光唇釉', 'gloss', [
    ['G01', '冰透山楂冻', '#B6373B', false, 'classic-red'],
    ['G03', '烤杏仁冰茶', '#B67264', false, 'nude-tea'],
    ['G06', '冰糖红柿', '#BD432E', false, 'brick-orange'],
    ['G08', '蜜瓜葡萄冰', '#B86A74', false, 'rose-bean']
  ]),
  ...items('florasis', '花西子雕花 & 洛神绒雾', 'velvet', [
    ['M1314', '朝露红(复古正红)', '#B21E29', true, 'classic-red'],
    ['M117', '红鸾(橘调柿红)', '#B83D28', true, 'brick-orange'],
    ['M406', '醉赤(焦糖红棕)', '#92352C', true, 'brick-orange'],
    ['M214', '落花(肉桂杏仁)', '#BA7266', false, 'nude-tea'],
    ['M308', '素锦(玫瑰豆沙)', '#AE5B60', false, 'rose-bean'],
    ['M509', '惊鸿(山楂冰糖)', '#A52732', false, 'classic-red'],
    ['L102', '赤焰(胡萝卜砖红)', '#B63F29', false, 'brick-orange'],
    ['L204', '绛紫(车厘子梅)', '#7E2133', false, 'berry-plum'],
    ['M606', '藕粉(烟熏桃粉)', '#C4777C', false, 'coral-pink'],
    ['M411', '绯红(蜜桃红茶)', '#B35B57', false, 'rose-bean'],
    ['M702', '檀棕(吃土奶咖)', '#8E5348', false, 'nude-tea'],
    ['M122', '朱砂(正宫朱红)', '#BA2227', false, 'classic-red']
  ]),
  ...items('perfectdiary', '完美日记仿生膜精华 & 小细跟', 'velvet', [
    ['L04', '复古正红(小细跟)', '#AC1D2A', true, 'classic-red'],
    ['L02', '糖霜玫瑰豆沙', '#B36368', true, 'rose-bean'],
    ['L06', '玛丽莲红棕', '#922E2B', true, 'brick-orange'],
    ['L08', '摩登烂番茄', '#B83925', false, 'brick-orange'],
    ['703', '赤裸白桃(仿生膜)', '#BF776C', true, 'nude-tea'],
    ['705', '白月光石榴', '#B63442', false, 'classic-red'],
    ['707', '乌木烤奶', '#9D5C51', false, 'nude-tea'],
    ['908', '暗夜红酒(天鹅绒)', '#80202C', false, 'berry-plum'],
    ['V01', '红梨丝绒', '#A32D2E', false, 'classic-red'],
    ['V07', '甜茶蜜桃', '#C26C69', false, 'rose-bean'],
    ['909', '复古小辣椒', '#A63426', false, 'brick-orange'],
    ['905', '烟熏梅子', '#8F3147', false, 'berry-plum']
  ]),
  ...items('judydoll', '橘朵冰熨斗唇釉 & 哑光唇霜', 'gloss', [
    ['02', '白桃冰露', '#C97B78', true, 'nude-tea'],
    ['04', '冰糖红梨', '#B33B34', true, 'brick-orange'],
    ['06', '微醺葡萄冰', '#9F4A5C', true, 'berry-plum'],
    ['08', '热恋山楂冻', '#B62C37', false, 'classic-red'],
    ['09', '烤糖乌龙', '#AD675B', false, 'nude-tea'],
    ['11', '冻顶茶棕', '#964C42', false, 'brick-orange'],
    ['P03', '粉雾白桃(唇霜)', '#C47775', false, 'rose-bean'],
    ['P05', '半熟番茄(唇霜)', '#BA3E2A', false, 'brick-orange'],
    ['P08', '干枯蔷薇(唇霜)', '#AA565D', false, 'rose-bean'],
    ['P11', '炙烤红棕(唇霜)', '#8F362C', false, 'brick-orange'],
    ['N02', '奶杏燕麦(唇霜)', '#BE8276', false, 'nude-tea'],
    ['R01', '正宫草莓(唇霜)', '#B82130', false, 'classic-red']
  ]),

  // ==================== 20. 补充顶奢与全系列官方热门色号 ====================
  ...items('cpb', 'Clé de Peau 羊绒雾面 & 钻光唇膏', 'velvet', [
    ['103', 'Legend 传奇正红', '#B51A28', true, 'classic-red'],
    ['104', 'Decadent 酒渍车厘子', '#7F1D2E', false, 'berry-plum'],
    ['105', 'Flower Power 樱花蜜粉', '#C86371', false, 'coral-pink'],
    ['106', 'Wild Geranium 珊瑚橘红', '#CE4538', false, 'brick-orange'],
    ['108', 'Enticing 干枯豆沙玫瑰', '#AD5A62', false, 'rose-bean'],
    ['115', 'Sweetest Song 温柔浅乌龙', '#BF7B72', false, 'nude-tea'],
    ['116', 'Uncompromising 焦糖赤茶棕', '#943E32', true, 'brick-orange'],
    ['5', 'Camellia 经典山茶花红', '#B82534', true, 'classic-red'],
    ['13', 'Positively Playful 玫瑰蜜桃', '#C96E72', false, 'rose-bean'],
    ['22', 'Bitten Berry 浆果莓红', '#9C2643', false, 'berry-plum'],
    ['211', 'Rosewood 肉桂豆沙棕', '#A45E58', false, 'nude-tea'],
    ['23', 'Crimson Passion 朱砂红柿', '#C2352A', false, 'brick-orange']
  ]),
  ...items('shiseido', 'ModernMatte & TechnoSatin 资生堂雾面/缎光', 'matte', [
    ['516', 'Exotic Red 异域正红', '#B51D29', true, 'classic-red'],
    ['512', 'Sling Back 烟熏玫瑰豆沙', '#AD5E64', true, 'rose-bean'],
    ['506', 'Disrobed 温柔裸杏奶茶', '#BC7B71', false, 'nude-tea'],
    ['510', 'Night Life 浓郁暗红酒', '#7E1E2E', false, 'berry-plum'],
    ['514', 'Hyper Red 明艳血橙红', '#CA3228', false, 'brick-orange'],
    ['517', 'Rose Hip 珊瑚玫瑰粉', '#C85662', false, 'coral-pink'],
    ['524', 'Dark Fantasy 暗夜梅子紫', '#74223B', false, 'berry-plum'],
    ['408', 'Voltage Rose 电光樱桃玫瑰', '#BA2F4B', false, 'classic-red'],
    ['405', 'Playback 焦糖泰迪棕', '#9C594B', true, 'nude-tea'],
    ['415', 'Short Circuit 赤茶红柿', '#B33B2A', false, 'brick-orange'],
    ['409', 'Harmonious 豆沙奶茶', '#B36863', false, 'rose-bean'],
    ['416', 'Redshift 番茄正红', '#BF292B', false, 'classic-red']
  ]),
  ...items('patmcgrath', 'MatteTrance 雾面传奇黑管', 'matte', [
    ['Elson', 'Elson 标志性蓝调正红', '#AD1222', true, 'classic-red'],
    ['Flesh 3', 'Flesh 3 浓郁棕调红梨', '#85312D', true, 'brick-orange'],
    ['Flesh 5', 'Flesh 5 肉桂玫瑰棕', '#9E5552', true, 'rose-bean'],
    ['Omi', 'Omi 烟熏豆沙玫瑰', '#A85F63', true, 'rose-bean'],
    ['Divine Rose', 'Divine Rose 神圣玫瑰豆沙', '#B4696C', true, 'rose-bean'],
    ['1995', '1995 复古90s吃土裸棕', '#9E6458', false, 'nude-tea'],
    ['Vendetta', 'Vendetta 暗调深红酒', '#781A27', false, 'berry-plum'],
    ['Obsessed!', 'Obsessed! 明亮血橙红', '#CF3528', false, 'brick-orange'],
    ['McMenamy', 'McMenamy 浓郁车厘子棕', '#6E222B', false, 'berry-plum'],
    ['Guinevere', 'Guinevere 猩红暗玫瑰', '#8C1D2A', false, 'berry-plum'],
    ['Fever Dream', 'Fever Dream 焦糖珊瑚棕', '#B35344', false, 'brick-orange'],
    ['Christy', 'Christy 蜂蜜浅裸粉', '#C68579', false, 'nude-tea']
  ]),
  ...items('prada', 'Monochrome 银管革面柔雾/原生哑光', 'velvet', [
    ['B03', 'Mahogany 桃花心木赤茶', '#8F3C32', true, 'brick-orange'],
    ['B101', 'Tiepolo 铁波罗肉桂粉棕', '#BA766E', true, 'nude-tea'],
    ['B107', 'Sedona 塞多纳干枯玫瑰', '#AC595E', false, 'rose-bean'],
    ['R27', 'Rubino 宝石蓝调正红', '#A9192A', true, 'classic-red'],
    ['O77', 'Arancio 落日橘柿红', '#CA4128', false, 'brick-orange'],
    ['B05', 'Faux-Pas 焦糖吃土棕', '#925247', false, 'nude-tea'],
    ['P55', 'Fuchsia 浆果桃红', '#B53358', false, 'berry-plum'],
    ['B103', 'Auburn 烤栗子红棕', '#994335', true, 'brick-orange'],
    ['R28', 'Fuoco 火烈正红', '#BC242A', false, 'classic-red'],
    ['P158', 'Merlot 梅洛醇红酒', '#7D202F', false, 'berry-plum']
  ]),
  ...items('valentino', 'Rosso Valentino 铆钉雾面/缎光', 'velvet', [
    ['111A', 'Undressed Velvet 肉桂豆沙', '#A85757', true, 'rose-bean'],
    ['22A', 'Rosso Valentino 经典高定红', '#BA1B26', true, 'classic-red'],
    ['100R', 'Roman Grace 罗马裸粉茶', '#BD7A74', false, 'nude-tea'],
    ['219A', 'Star Studded 赤茶红棕', '#96392E', true, 'brick-orange'],
    ['302R', 'Rockstud Orange 摇滚橘红', '#D24228', false, 'brick-orange'],
    ['409A', 'Copper Crush 焦糖铁锈棕', '#923E30', false, 'brick-orange'],
    ['107A', 'Ode to Natural 烟熏杏仁', '#B36C62', false, 'nude-tea'],
    ['202R', 'Speak Red 蓝调樱桃红', '#AD1D32', false, 'classic-red'],
    ['503R', 'Violet Whisper 暗夜紫梅', '#7B2542', false, 'berry-plum'],
    ['113R', 'Mellow Rose 温柔干玫瑰', '#B66368', false, 'rose-bean']
  ]),
  // 补充阿玛尼红管/黑管/权力全线缺失热门色号
  ...items('armani', 'Lip Maestro 红管丝绒补全系列', 'velvet', [
    ['100', 'Granita 奶油乌龙裸', '#C68D80', false, 'nude-tea'],
    ['101', 'Granita 柔粉白桃茶', '#C8847D', false, 'nude-tea'],
    ['107', '温柔焦糖肉桂', '#A9675B', false, 'nude-tea'],
    ['204', '肉桂太妃糖棕', '#9C5B4D', false, 'nude-tea'],
    ['207', 'Acajou 红木栗子棕', '#84342B', false, 'brick-orange'],
    ['211', '红梨茶棕', '#8F3B33', false, 'brick-orange'],
    ['213', '焦糖烤栗子', '#9A4638', false, 'brick-orange'],
    ['301', 'Amber 珊瑚橙柿', '#D94D32', false, 'brick-orange'],
    ['308', '日落金橘冻', '#D45435', false, 'brick-orange'],
    ['407', '粉调草莓正红', '#BD2A3C', false, 'classic-red'],
    ['408', '复古正宫红', '#B21D29', false, 'classic-red'],
    ['416', '冷调宝石酒红', '#8E1C2D', false, 'berry-plum'],
    ['502', 'Artdeco 玫瑰梅子红', '#A93855', false, 'berry-plum'],
    ['504', 'Ecstasy 浓郁玫瑰紫', '#A5325B', false, 'berry-plum'],
    ['512', '烟熏浅粉豆沙', '#C67B83', false, 'rose-bean'],
    ['516', '温柔奶杏玫瑰', '#C27477', false, 'rose-bean'],
    ['526', '细闪干枯玫瑰', '#AC5A64', false, 'rose-bean'],
    ['529', '碎钻冷茶粉', '#BA6F7B', false, 'rose-bean']
  ]),
  // 补充 YSL 小金条/方管/圆管/黑管经典缺失色号
  ...items('ysl', 'Rouge Pur Couture 方管与粉管补全', 'satin', [
    ['1966', '方管1966 无法复刻棕红', '#A42721', true, 'brick-orange'],
    ['01', 'Le Rouge 方管正宫红', '#B51724', true, 'classic-red'],
    ['52', 'Rosy Coral 星星色珊瑚粉', '#DF5E6C', true, 'coral-pink'],
    ['13', 'Le Orange 范爷橘红', '#D94226', false, 'brick-orange'],
    ['83', 'Fiery Red 烂番茄铁锈红', '#A62D24', true, 'brick-orange'],
    ['80', 'Chili Tunique 辣椒枫叶红', '#B33B2A', true, 'brick-orange'],
    ['70', 'Le Nu 裸粉奶茶', '#C37F76', false, 'nude-tea'],
    ['154', '粉管冷萃蜜桃', '#C97B76', false, 'nude-tea'],
    ['150', '粉管蜜桃乌龙', '#C4756F', false, 'nude-tea'],
    ['202', '粉管玫瑰甜茶', '#B85A62', false, 'rose-bean'],
    ['122', '小黑条122 赤茶乌龙', '#AE564B', false, 'brick-orange'],
    ['161', '圆管水光肉桂茶', '#B66C61', false, 'nude-tea'],
    ['162', '圆管冰透玫瑰', '#BE636B', false, 'rose-bean'],
    ['129', '圆管焦糖奶茶', '#B4695D', false, 'nude-tea'],
    ['85', '圆管Burgundy Love 勃艮第', '#8C2535', false, 'berry-plum']
  ]),
  // 补充 Dior 烈艳蓝金与魅惑瘾诱补全
  ...items('dior', 'Rouge Dior & Addict 补全热门色号', 'satin', [
    ['525', 'Chérie 金属细闪豆沙', '#B86A6A', false, 'rose-bean'],
    ['634', 'Strong Matte 强效橘红', '#CC3B2A', false, 'brick-orange'],
    ['888', 'Strong Matte 橘调大红', '#C73226', false, 'brick-orange'],
    ['520', 'Feel Good 玫瑰樱桃粉', '#C84463', false, 'coral-pink'],
    ['080', 'Red Smile 微笑正红', '#C42230', true, 'classic-red'],
    ['434', 'Promenade 柔棕奶茶', '#BA7368', false, 'nude-tea'],
    ['766', 'Rose Harpers 玫瑰树莓', '#AF314E', false, 'berry-plum'],
    ['860', 'Rouge Tokyo 东京复古红', '#B22234', false, 'classic-red'],
    ['994', 'Masquerade 暗调红梨', '#7C2330', false, 'berry-plum'],
    ['661', 'Dioriviera 珊瑚亮红', '#CE4146', false, 'coral-pink'],
    ['567', 'Rose Bobo 甜粉玫瑰', '#C95E71', false, 'coral-pink'],
    ['716', 'Diorcannage 肉桂红茶', '#A3483B', false, 'brick-orange']
  ]),
  // 补充兰蔻菁纯与粉管全线补全 (75+ 完整常规+限定色号)
  ...items('lancome', 'L\'Absolu Rouge Drama Matte 完整常规补全', 'matte', [
    ['118', 'French Coeur 赤茶柿子', '#AA3F2E', false, 'brick-orange'],
    ['121', 'Lucky Destiny 幸运红棕', '#9E3D31', false, 'brick-orange'],
    ['276', 'Timeless Romance 温柔微醺豆沙', '#AE5F63', false, 'rose-bean'],
    ['290', 'Poème 诗意干玫瑰', '#AE6168', false, 'rose-bean'],
    ['336', 'Orange Pulse 元气胡萝卜', '#CF462B', false, 'brick-orange'],
    ['382', 'Red Flame 烈焰樱桃红', '#B52432', false, 'classic-red'],
    ['481', 'Pigeon Blood 姨妈车厘子', '#7B1C2D', false, 'berry-plum'],
    ['506', 'Caprice De Rouge 暗调车厘子', '#88212E', false, 'berry-plum'],
    ['253', 'Mademoiselle 浅粉杏仁', '#C78079', false, 'nude-tea'],
    ['307', '粉金碎闪豆沙', '#BC6872', false, 'rose-bean'],
    ['100', '100%裸调肉桂茶', '#B9786C', false, 'nude-tea'],
    ['158', 'Red Is More 正宫复古红', '#AD1A27', false, 'classic-red'],
    ['190', 'French Touch 摩登砖红', '#A93829', false, 'brick-orange'],
    ['198', 'Flamme D\'Orange 炽热血橙', '#D14527', false, 'brick-orange'],
    ['202', 'Nuit & Jour 白桃裸杏', '#C98982', false, 'nude-tea'],
    ['271', '微醺杏仁茶棕', '#AF6D61', false, 'nude-tea'],
    ['280', '裸调太妃糖', '#A86659', false, 'nude-tea'],
    ['299', 'French Cashmere 羊绒红棕', '#943E35', false, 'brick-orange'],
    ['315', 'Frambourgeoise 树莓梅红', '#B3274D', false, 'berry-plum'],
    ['340', 'French Bisou 樱花浅玫瑰', '#CF7682', false, 'coral-pink'],
    ['354', '玫瑰冰茶豆沙', '#BA6871', false, 'rose-bean'],
    ['360', 'Rose Mystère 神秘玫红', '#BE3962', false, 'coral-pink'],
    ['371', 'Passionnement 热情草莓红', '#C42F42', false, 'classic-red'],
    ['381', 'Rose Mellie 甜美蔷薇粉', '#CC687A', false, 'coral-pink'],
    ['391', 'Exotic Orchid 兰花紫梅', '#8E3259', false, 'berry-plum'],
    ['418', 'Bordeaux 浓郁波尔多红酒', '#741C2B', false, 'berry-plum'],
    ['508', 'Carmin 胭脂深正红', '#9F1A2A', false, 'classic-red'],
    ['512', 'Idole Nude 偶像乌龙裸', '#BD766D', false, 'nude-tea']
  ]),
  ...items('lancome', 'Lip Idôle Butterglow & JuicyTreat 水光润唇全线', 'sheer', [
    ['10', 'Keep It Glowy 冰透浅粉', '#E39FA8', false, 'coral-pink'],
    ['21', 'Don\'t Be Shy 西柚珊瑚蜜', '#DA7A72', false, 'coral-pink'],
    ['28', 'Million Dollar Berry 浆果冰露', '#9E3D53', false, 'berry-plum'],
    ['30', 'Lisa\'s Coral Glow 珊瑚蜜橘', '#D86A5B', false, 'coral-pink'],
    ['42', 'Rosewood Vibe 玫瑰木润唇', '#B56B6C', false, 'rose-bean'],
    ['47', 'Mahogany Glaze 红茶冰茶', '#934B42', false, 'brick-orange'],
    ['50', 'Sheer Love 樱桃水光冻', '#C23A4A', false, 'classic-red'],
    ['60', 'Nude Balm 燕麦乌龙冻', '#BD7D72', false, 'nude-tea']
  ]),
  // 补充阿玛尼、Dior、YSL 国际常规系列
  ...items('armani', 'Lip Power & Lip Maestro 国际线补全', 'velvet', [
    ['105', 'In The Mood 灰调豆沙粉', '#BC7478', false, 'rose-bean'],
    ['106', 'Silky 丝滑肉桂裸', '#BA7A6F', false, 'nude-tea'],
    ['110', 'Mystery 神秘乌龙棕', '#A26458', false, 'nude-tea'],
    ['112', 'Warm 暖调太妃糖', '#B46F5C', false, 'nude-tea'],
    ['203', 'Naked Red 裸调赤茶', '#9E4C43', false, 'brick-orange'],
    ['303', 'Vibrant Coral 亮珊瑚橘', '#DB5740', false, 'coral-pink'],
    ['304', 'Pop 橘调草莓红', '#D24236', false, 'brick-orange'],
    ['403', 'Vibrante 浓郁暗樱桃', '#8C1D2D', false, 'berry-plum'],
    ['404', 'Three Alarm 火热番茄红', '#C22826', false, 'classic-red'],
    ['409', 'Plum 酒红车厘子', '#781D2E', false, 'berry-plum'],
    ['505', 'Bubblegum 泡泡糖甜粉', '#D86787', false, 'coral-pink'],
    ['506', 'Maharajah 玫瑰亮玫粉', '#C83B6C', false, 'coral-pink'],
    ['507', 'Boudoir 烟熏紫罗兰豆沙', '#A35E6F', false, 'rose-bean'],
    ['510', 'Magnetic 烟熏暗玫瑰', '#9E4B57', false, 'rose-bean'],
    ['511', 'Drama Pink 复古玫瑰粉', '#BE5C6E', false, 'rose-bean'],
    ['514', 'Dolcezza 蜜桃糖霜粉', '#D2828A', false, 'coral-pink']
  ]),
  // 补充 Into You 热门全系列
  ...items('intoyou', '心慕与你水雾 & 空气唇泥补全', 'velvet', [
    ['EM01', '赤裸白桃', '#C9837C', false, 'nude-tea'],
    ['EM02', '日落蜜桃', '#C96D5D', false, 'coral-pink'],
    ['EM03', '奶油柿子', '#C4533C', false, 'brick-orange'],
    ['EM04', '红茶玫瑰', '#AE585D', false, 'rose-bean'],
    ['EM06', '番茄辣椒', '#B83628', false, 'brick-orange'],
    ['EM07', '微醺车厘子', '#8F2432', false, 'berry-plum'],
    ['EM09', '肉桂茶棕', '#A45F53', false, 'nude-tea'],
    ['EM14', '烟熏梅子', '#883449', false, 'berry-plum'],
    ['EM15', '浅杏裸桃', '#C6897D', false, 'nude-tea'],
    ['EM22', '正宫正红', '#B31E2B', false, 'classic-red']
  ])
];

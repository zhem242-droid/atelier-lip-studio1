// Curated luxury, K-beauty, and C-beauty shades for Blush, Eyeshadow, Brow, and Foundation.
// Merged with global official ELC catalogs, MakeupAPI, Open-CIELAB, and TidyTuesday in scripts/fetch-assets.mjs.

const CB = {
  nars: { brandId: 'nars', brandName: '娜斯 NARS', brandEn: 'NARS' },
  dior: { brandId: 'dior', brandName: '迪奥 Dior', brandEn: 'Dior' },
  rarebeauty: { brandId: 'rarebeauty', brandName: 'Rare Beauty', brandEn: 'Rare Beauty' },
  clinique: { brandId: 'clinique', brandName: '倩碧 Clinique', brandEn: 'Clinique' },
  chanel: { brandId: 'chanel', brandName: '香奈儿 Chanel', brandEn: 'Chanel' },
  ct: { brandId: 'ct', brandName: 'Charlotte Tilbury', brandEn: 'Charlotte Tilbury' },
  hourglass: { brandId: 'hourglass', brandName: 'Hourglass', brandEn: 'Hourglass' },
  benefit: { brandId: 'benefit', brandName: '贝玲妃 Benefit', brandEn: 'Benefit' },
  '3ce': { brandId: '3ce', brandName: '3CE 三熹玉', brandEn: '3CE' },
  judydoll: { brandId: 'judydoll', brandName: '橘朵 Judydoll', brandEn: 'Judydoll' },
  maogeping: { brandId: 'maogeping', brandName: '毛戈平 MAOGEPING', brandEn: 'MAOGEPING' },
  tomford: { brandId: 'tomford', brandName: '汤姆福特 Tom Ford', brandEn: 'Tom Ford' },
  urbandecay: { brandId: 'urbandecay', brandName: 'Urban Decay 衰败城市', brandEn: 'Urban Decay' },
  romand: { brandId: 'romand', brandName: 'Rom&nd', brandEn: 'Rom&nd' },
  flowerknows: { brandId: 'flowerknows', brandName: '花知晓 Flower Knows', brandEn: 'Flower Knows' },
  perfectdiary: { brandId: 'perfectdiary', brandName: '完美日记 Perfect Diary', brandEn: 'Perfect Diary' },
  shuuemura: { brandId: 'shuuemura', brandName: '植村秀 Shu Uemura', brandEn: 'Shu Uemura' },
  abh: { brandId: 'abh', brandName: 'Anastasia Beverly Hills', brandEn: 'ABH' },
  kate: { brandId: 'kate', brandName: 'KATE 凯朵', brandEn: 'KATE' },
  shiseido: { brandId: 'shiseido', brandName: '资生堂 Shiseido', brandEn: 'Shiseido' },
  esteelauder: { brandId: 'esteelauder', brandName: '雅诗兰黛 Estée Lauder', brandEn: 'Estee Lauder' },
  armani: { brandId: 'armani', brandName: '阿玛尼 Armani', brandEn: 'Giorgio Armani' },
  lancome: { brandId: 'lancome', brandName: '兰蔻 Lancôme', brandEn: 'Lancome' },
  ysl: { brandId: 'ysl', brandName: '圣罗兰 YSL', brandEn: 'YSL' },
  cpb: { brandId: 'cpb', brandName: '肌肤之钥 CPB', brandEn: 'CPB' },
  fenty: { brandId: 'fenty', brandName: 'Fenty Beauty', brandEn: 'Fenty Beauty' }
};

function catItems(category, brandKey, series, finish, rows) {
  const meta = CB[brandKey];
  return rows.map(([code, name, hex, colorFamily, isIconic = false]) => ({
    category,
    ...meta,
    series,
    finish,
    code: String(code),
    name,
    hex,
    colorFamily,
    isIconic
  }));
}

export const CURATED_BLUSHES = [
  ...catItems('blush', 'nars', 'Blush 炫色腮红', 'shimmer', [
    ['Orgasm', 'Orgasm 高潮蜜桃金闪', '#E27D7B', 'peach-pink', true],
    ['Orgasm X', 'Orgasm X 炽热珊瑚粉', '#DB5E63', 'coral-orange', true],
    ['Deep Throat', 'Deep Throat 深喉杏桃粉', '#E38D87', 'peach-pink', false]
  ]),
  ...catItems('blush', 'nars', 'Blush 柔雾腮红 & Laguna 修容', 'matte', [
    ['Behave', 'Behave 杏仁裸粉', '#C88480', 'rose-wine', true],
    ['Dolce Vita', 'Dolce Vita 经典玫瑰豆沙', '#B96469', 'rose-wine', true],
    ['Impassioned', 'Impassioned 温柔烟熏粉', '#D89AA2', 'expanding-pink', false],
    ['Sex Appeal', 'Sex Appeal 柔嫩蜜桃杏', '#ECA89B', 'peach-pink', true],
    ['Tempted', 'Tempted 微醺肉桂杏', '#CE8C7B', 'contour-bronze', false],
    ['Laguna 02', 'Laguna 经典古铜修容', '#9B6B4F', 'contour-bronze', true]
  ]),
  ...catItems('blush', 'dior', 'Rosy Glow 后台玫瑰腮红', 'satin', [
    ['001', 'Pink 经典牛奶膨胀粉', '#F1A6BD', 'expanding-pink', true],
    ['004', 'Coral 活力元气珊瑚橘', '#EC8D78', 'coral-orange', true],
    ['006', 'Berry 微醺浆果梅子', '#B14B72', 'rose-wine', false],
    ['012', 'Rosewood 肉桂玫瑰木', '#CB7E78', 'rose-wine', true],
    ['015', 'Cherry 樱桃血色感', '#DE5264', 'peach-pink', false]
  ]),
  ...catItems('blush', 'rarebeauty', 'Soft Pinch 液体腮红', 'satin', [
    ['Hope', 'Hope 裸粉白桃(爆款)', '#D58486', 'peach-pink', true],
    ['Happy', 'Happy 冷调草莓粉', '#E3718A', 'peach-pink', true],
    ['Joy', 'Joy 元气蜜桃橘', '#DF755E', 'coral-orange', true],
    ['Bliss', 'Bliss 雾感浅裸粉', '#E0978B', 'expanding-pink', false],
    ['Worth', 'Worth 温柔玫瑰红茶', '#C86D73', 'rose-wine', false],
    ['Encourage', 'Encourage 灰粉梅子豆沙', '#B87179', 'rose-wine', false],
    ['Believe', 'Believe 烟熏莓果紫', '#B45D78', 'rose-wine', false],
    ['Virtue', 'Virtue 焦糖赤陶橘', '#C46C55', 'contour-bronze', false]
  ]),
  ...catItems('blush', 'clinique', 'Cheek Pop 小雏菊腮红', 'satin', [
    ['05', 'Nude Pop 奶油杏子', '#D99E8E', 'peach-pink', true],
    ['08', 'Melon Pop 蜜瓜甜杏橘', '#EA937F', 'coral-orange', true],
    ['15', 'Pansy Pop 薰衣草膨胀紫', '#D79BBF', 'expanding-pink', true],
    ['21', 'Ballerina Pop 芭蕾牛奶粉', '#F0B5C2', 'expanding-pink', true],
    ['17', 'Black Honey Pop 黑蜂蜜红茶', '#A95559', 'rose-wine', false],
    ['01', 'Ginger Pop 生姜珊瑚红', '#DB7A6F', 'coral-orange', false]
  ]),
  ...catItems('blush', 'chanel', 'Joues Contraste 炫色腮红', 'satin', [
    ['72', 'Rose Initial 玫瑰初恋粉', '#E4909D', 'peach-pink', true],
    ['370', 'Élégance 气质肉桂奶茶', '#C78A7C', 'contour-bronze', false],
    ['440', 'Quintessence 珊瑚蜜桃', '#E38377', 'coral-orange', false],
    ['320', 'Rouge Profond 微醺酒红', '#AE4752', 'rose-wine', false]
  ]),
  ...catItems('blush', 'ct', 'Pillow Talk & Cheek to Chic 腮红', 'shimmer', [
    ['Pillow Talk', 'Pillow Talk 枕边话粉棕', '#D48A86', 'peach-pink', true],
    ['Ecstasy', 'Ecstasy 桃粉珍珠光', '#DF8B90', 'peach-pink', false],
    ['Walk of No Shame', 'Walk of No Shame 玫瑰红茶', '#B85A5C', 'rose-wine', false]
  ]),
  ...catItems('blush', 'hourglass', 'Ambient Lighting 柔光五花肉腮红', 'shimmer', [
    ['Mood Exposure', 'Mood Exposure 梅子微醺五花肉', '#BA767F', 'rose-wine', true],
    ['Dim Infusion', 'Dim Infusion 柔雾暖杏仁', '#D99686', 'peach-pink', true],
    ['Luminous Flush', 'Luminous Flush 粉嫩香槟玫瑰', '#DE8493', 'peach-pink', false]
  ]),
  ...catItems('blush', 'benefit', '蒲公英 & Hoola 修容腮红', 'matte', [
    ['Dandelion', 'Dandelion 蒲公英浅樱粉', '#EFA8B2', 'expanding-pink', true],
    ['Shellie', 'Shellie 贝壳珊瑚粉', '#E38B82', 'coral-orange', false],
    ['Hoola', 'Hoola 经典哑光修容棕', '#A27557', 'contour-bronze', true]
  ]),
  ...catItems('blush', '3ce', 'Mood Recipe 单色腮红', 'matte', [
    ['Mono Pink', 'Mono Pink 牛奶甜粉', '#E59CA4', 'expanding-pink', true],
    ['Nude Peach', 'Nude Peach 裸调白桃杏', '#E2A391', 'peach-pink', true],
    ['Rose Beige', 'Rose Beige 玫瑰土杏仁', '#CE877E', 'rose-wine', true],
    ['City Mauve', 'City Mauve 烟熏冷紫粉', '#C88E9B', 'rose-wine', false]
  ]),
  ...catItems('blush', 'judydoll', '橘朵单色腮红 & 膨胀修容', 'matte', [
    ['35', '烤奶茶杏色', '#CE8E7D', 'peach-pink', true],
    ['43', '奶蓝膨胀牛奶粉', '#F0B6C6', 'expanding-pink', true],
    ['06', '杏子甜橘', '#E58D76', 'coral-orange', false],
    ['09', '双拼灰调鼻影修容', '#9B8275', 'contour-bronze', true]
  ]),
  ...catItems('blush', 'maogeping', '毛戈平高光膏 & 腮红修容', 'satin', [
    ['M01', '哑光高光提亮米白', '#F4E4D7', 'expanding-pink', true],
    ['801', '东方气色杏桃红', '#D97C72', 'peach-pink', true],
    ['803', '光影立体修容棕', '#9C755E', 'contour-bronze', true]
  ])
];

export const CURATED_EYESHADOWS = [
  ...catItems('eyeshadow', 'tomford', 'Eye Color Quad 四色眼影代表色', 'shimmer', [
    ['04', 'Honeymoon 蜜月红棕酒', '#7E3C3B', 'rose-plum', true],
    ['20', 'Disco Dust 蜜桃香槟碎钻', '#B98772', 'champagne-gold', true],
    ['01', 'Golden Mink 金貂大地棕', '#8C6249', 'earth-brown', true],
    ['03', 'Nude Dip 裸调微光珍珠', '#B69B8C', 'champagne-gold', true],
    ['30', 'Insolent Rose 樱花烟熏粉棕', '#A96B72', 'rose-plum', true],
    ['31', 'Sous Le Sable 沙漠玫瑰奶茶', '#9E7368', 'earth-brown', false]
  ]),
  ...catItems('eyeshadow', 'ct', 'Luxury Palette 四色眼影代表色', 'shimmer', [
    ['Pillow Talk', 'Pillow Talk 枕边话粉棕', '#B87B78', 'rose-plum', true],
    ['Exaggereyes', 'Exaggereyes 放大双眼大地', '#9E7866', 'earth-brown', true],
    ['Walk of No Shame', 'Walk of No Shame 干枯玫瑰红棕', '#91484B', 'rose-plum', false],
    ['Bella Sofia', 'Bella Sofia 古铜落日金棕', '#9C6245', 'sunset-orange', false]
  ]),
  ...catItems('eyeshadow', 'chanel', 'Les 4 Ombres 四色眼影', 'matte', [
    ['268', 'Candeur et Expérience 纯真赤茶红棕', '#84463C', 'earth-brown', true],
    ['308', 'Clair-Obscur 明暗冷调水泥棕', '#7B675E', 'smoky-charcoal', true],
    ['354', 'Warm Memories 温柔蜜桃粉棕', '#AD7570', 'rose-plum', true],
    ['204', 'Tissé Vendôme 琥珀焦糖橘棕', '#A56345', 'sunset-orange', false]
  ]),
  ...catItems('eyeshadow', 'dior', 'Backstage 后台九色眼影盘主色调', 'satin', [
    ['001', 'Warm Neutrals 暖调消肿大地', '#9D715B', 'earth-brown', true],
    ['002', 'Cool Neutrals 冷调烟熏灰粉', '#8E6D76', 'rose-plum', true],
    ['003', 'Amber Neutrals 琥珀落日枫叶', '#A85B3C', 'sunset-orange', true],
    ['004', 'Rosewood Neutrals 玫瑰木豆沙', '#9B6567', 'rose-plum', false]
  ]),
  ...catItems('eyeshadow', 'urbandecay', 'Moondust & Naked 单色/经典色', 'shimmer', [
    ['Space Cowboy', 'Space Cowboy 牛郎织女碎钻', '#C9A58C', 'champagne-gold', true],
    ['Half Baked', 'Half Baked 复古鎏金棕', '#B88B4E', 'champagne-gold', false],
    ['Buck', 'Buck 哑光消肿杏仁棕', '#8F6A56', 'earth-brown', false],
    ['Blackout', 'Blackout 深邃炭黑眼线色', '#2C2626', 'smoky-charcoal', false]
  ]),
  ...catItems('eyeshadow', 'nars', '双色眼影 & 吉隆坡代表色', 'satin', [
    ['Kuala Lumpur', 'Kuala Lumpur 吉隆坡人鱼粉紫', '#9A546C', 'rose-plum', true],
    ['St-Paul-de-Vence', '圣保罗焦糖奶茶', '#A97964', 'earth-brown', true],
    ['Alhambra', 'Alhambra 香槟玫瑰金', '#C99E88', 'champagne-gold', false]
  ]),
  ...catItems('eyeshadow', '3ce', 'Multi Eye Color 九宫格主色调', 'matte', [
    ['Overtake', 'Overtake 橘棕粉金经典盘', '#A56758', 'sunset-orange', true],
    ['Smoother', 'Smoother 全哑光消肿大地', '#886554', 'earth-brown', true],
    ['Dear Nude', 'Dear Nude 浅燕麦白桃裸', '#BF9688', 'champagne-gold', false],
    ['Dry Bouquet', 'Dry Bouquet 干枯玫瑰粉紫', '#9D666D', 'rose-plum', false]
  ]),
  ...catItems('eyeshadow', 'romand', 'Better Than Palette 十色盘主调', 'matte', [
    ['02', 'Mahogany Garden 桃花心木大地', '#865A48', 'earth-brown', true],
    ['06', 'Peony Nude Garden 牡丹冷粉灰', '#B48490', 'rose-plum', true],
    ['01', 'Pampas Garden 暖调杏子橘', '#B8785B', 'sunset-orange', false]
  ]),
  ...catItems('eyeshadow', 'flowerknows', '花知晓月光人鱼 & 小天使主调', 'satin', [
    ['01', '月光石冷粉碎钻', '#B68A9A', 'rose-plum', true],
    ['02', '焦糖杏仁消肿棕', '#9C725D', 'earth-brown', true]
  ]),
  ...catItems('eyeshadow', 'judydoll', '橘朵七巧板 & 玩趣眼线', 'matte', [
    ['16', '冷萃生椰灰棕', '#7C655B', 'smoky-charcoal', true],
    ['18', '蜜桃甜茶大地', '#AD7767', 'earth-brown', false]
  ])
];

export const CURATED_BROWS = [
  ...catItems('brow', 'shuuemura', 'Hard Formula 砍刀眉笔全线', 'matte', [
    ['02', 'Seal Brown 经典灰棕(百搭)', '#5B4D45', 'ash-brown', true],
    ['05', 'Stone Grey 石灰冷灰黑', '#4B4A4A', 'natural-black', true],
    ['06', 'Acorn 橡木自然深棕', '#6A4E3E', 'dark-brown', true],
    ['07', 'Walnut Brown 胡桃暖栗棕', '#7C5A43', 'warm-brown', true],
    ['09', 'Acorns 浅金栗棕(染发适用)', '#9A785B', 'warm-brown', false],
    ['01', 'Sound Black 自然纯黑', '#332E2D', 'natural-black', false]
  ]),
  ...catItems('brow', 'abh', 'Brow Wiz 极细眉笔全线', 'matte', [
    ['Taupe', 'Taupe 灰调浅棕', '#827164', 'ash-brown', true],
    ['Soft Brown', 'Soft Brown 柔和暖棕', '#765745', 'warm-brown', true],
    ['Medium Brown', 'Medium Brown 冷调中灰棕', '#5D4E46', 'ash-brown', true],
    ['Dark Brown', 'Dark Brown 浓郁深棕', '#4A3932', 'dark-brown', true],
    ['Ebony', 'Ebony 乌木自然黑', '#373130', 'natural-black', false],
    ['Granite', 'Granite 冷调岩石灰黑', '#464546', 'natural-black', false],
    ['Auburn', 'Auburn 红棕栗子', '#7B4A3A', 'warm-brown', false]
  ]),
  ...catItems('brow', 'benefit', 'Precisely, My Brow 根根分明眉笔', 'matte', [
    ['2', '2 Warm Golden Blonde 浅暖棕', '#9C7E62', 'warm-brown', false],
    ['2.5', '2.5 Neutral Blonde 中性浅棕', '#88725F', 'ash-brown', false],
    ['3', '3 Warm Light Brown 暖浅棕', '#7A5B47', 'warm-brown', true],
    ['3.5', '3.5 Neutral Medium Brown 自然灰棕', '#645247', 'ash-brown', true],
    ['4', '4 Warm Deep Brown 深暖棕', '#533E33', 'dark-brown', true],
    ['4.5', '4.5 Neutral Deep Brown 冷深棕', '#483D38', 'dark-brown', true],
    ['5', '5 Warm Black-Brown 浓黑棕', '#3B322E', 'natural-black', false],
    ['6', '6 Cool Soft Black 冷调自然黑', '#343233', 'natural-black', false]
  ]),
  ...catItems('brow', 'kate', 'Designing Eyebrow 3D 三色眉粉', 'matte', [
    ['EX-4', 'EX-4 浅棕卡其(黄皮)', '#7A6351', 'warm-brown', true],
    ['EX-5', 'EX-5 深棕自然(黑发)', '#55453C', 'dark-brown', true],
    ['EX-7', 'EX-7 橄榄灰棕(冷调)', '#625D56', 'ash-brown', false]
  ]),
  ...catItems('brow', 'shiseido', '六角立体眉笔全线', 'matte', [
    ['01', 'Black 自然黑', '#343030', 'natural-black', true],
    ['02', 'Dark Brown 深棕', '#4E3B33', 'dark-brown', true],
    ['03', 'Brown 柔和浅棕', '#765947', 'warm-brown', false],
    ['04', 'Grey 烟熏冷灰', '#5A5858', 'ash-brown', true]
  ])
];

export const CURATED_FOUNDATIONS = [
  ...catItems('foundation', 'esteelauder', 'Double Wear 持妆粉底液', 'matte', [
    ['1C0', 'Shell 冷调一白', '#F2DCD4', 'fair-cool', true],
    ['1W1', 'Bone 黄调一白(亚洲热门)', '#F0DBC5', 'fair-warm', true],
    ['1N1', 'Ivory Nude 中性一白', '#EED7C7', 'fair-neutral', true],
    ['1N2', 'Ecru 中性一白偏粉', '#E9CEBE', 'fair-neutral', false],
    ['1W2', 'Sand 黄调自然白', '#E4C4A8', 'medium-natural', true],
    ['2C0', 'Cool Vanilla 冷调二白', '#E5C6B8', 'fair-cool', false],
    ['2W0', 'Warm Vanilla 暖调自然色', '#DFBE9F', 'medium-natural', false],
    ['3W1', 'Tawny 健康小麦暖色', '#C99E7B', 'deep-tan', false]
  ]),
  ...catItems('foundation', 'armani', 'Luminous Silk 权力 & 蓝标大师粉底', 'satin', [
    ['2', '2 Fair 粉调一白', '#F1DACF', 'fair-cool', true],
    ['3', '3 Very Fair 黄调一白', '#EFD9C3', 'fair-warm', true],
    ['3.5', '3.5 Fair 中性偏粉白', '#ECD1C2', 'fair-neutral', false],
    ['4', '4 Light Sand 自然黄二白', '#E6C7AC', 'medium-natural', true],
    ['4.5', '4.5 中性自然米色', '#DFC0A7', 'medium-natural', false],
    ['5', '5 Warm Beige 自然偏暖', '#D6B296', 'medium-natural', false]
  ]),
  ...catItems('foundation', 'lancome', 'Teint Idole 持妆粉底液', 'matte', [
    ['PO-01', 'PO-01 粉调一白(热门)', '#F3DDD6', 'fair-cool', true],
    ['BO-01', 'BO-01 黄调一白(热门)', '#F0DAC4', 'fair-warm', true],
    ['B-01', 'B-01 中性自然白', '#EBD3BF', 'fair-neutral', true],
    ['BO-02', 'BO-02 自然黄二白', '#E2C3A6', 'medium-natural', false],
    ['P-01', 'P-01 象牙冷粉白', '#F4DFDA', 'fair-cool', false]
  ]),
  ...catItems('foundation', 'ysl', 'All Hours 恒久粉底液', 'matte', [
    ['LC1', 'LC1 粉调最白', '#F4DFD8', 'fair-cool', true],
    ['LN1', 'LN1 中性一白', '#EFE0D0', 'fair-neutral', true],
    ['LN4', 'LN4 自然象牙白', '#E8CCB7', 'fair-neutral', true],
    ['LW1', 'LW1 暖调一白', '#EED7BF', 'fair-warm', false]
  ]),
  ...catItems('foundation', 'dior', 'Forever 锁妆柔雾/亮泽粉底', 'satin', [
    ['0N', '0N 中性最白', '#F2DFD1', 'fair-neutral', true],
    ['0CR', '0CR 粉调冷一白', '#F4DDD8', 'fair-cool', true],
    ['1N', '1N 中性自然白', '#ECD3C1', 'fair-neutral', true],
    ['1W', '1W 暖调黄一白', '#EAD0B6', 'fair-warm', true],
    ['2N', '2N 自然健康米', '#DFBFAA', 'medium-natural', false]
  ]),
  ...catItems('foundation', 'nars', 'Light Reflecting 超方瓶粉底', 'satin', [
    ['Oslo', 'Oslo 粉调一白', '#F3DED8', 'fair-cool', true],
    ['Mont Blanc', 'Mont Blanc 中性一白', '#EED8C8', 'fair-neutral', true],
    ['Gobi', 'Gobi 暖调黄一白', '#EEDAC2', 'fair-warm', true],
    ['Deauville', 'Deauville 自然偏白', '#E6C9B2', 'medium-natural', false],
    ['Fiji', 'Fiji 自然黄二白', '#DFBD9E', 'medium-natural', false]
  ]),
  ...catItems('foundation', 'cpb', '钻光晶致粉底液', 'satin', [
    ['I10', 'I10 象牙最白', '#F3E0D4', 'fair-neutral', true],
    ['OC00', 'OC00 亚洲热门一白', '#F0D9C6', 'fair-warm', true],
    ['O10', 'O10 自然偏白', '#E8CCB5', 'fair-neutral', false],
    ['OC10', 'OC10 自然肤色', '#DFBFAA', 'medium-natural', false]
  ]),
  ...catItems('foundation', 'maogeping', '毛戈平光感滋润粉底液', 'satin', [
    ['801', '801 东方瓷白', '#F0DBD0', 'fair-neutral', true],
    ['802', '802 柔光自然黄一白', '#EAD2BC', 'fair-warm', true],
    ['803', '803 自然健康色', '#DEC1A8', 'medium-natural', false]
  ])
];

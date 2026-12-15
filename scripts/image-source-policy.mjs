/**
 * 严格的图片来源分级与白名单（仅校验 hostname，绝不校验 URL 路径，彻底杜绝非官方网店广告图）。
 *
 * 优先级：
 *   Tier 1 ('official')  : 品牌官网与官方 CDN
 *   Tier 2 ('retailer')  : 国际官方授权高端美妆专柜 / 百货（直接分发品牌官方 packshot，无广告牛皮癣）
 *   Tier 3 ('editorial') : 小红书、美妆评测社区与权威时尚杂志实拍（无电商促销贴片）
 *   Rejected (null)      : 淘宝/天猫/京东/苏宁/拼多多/Shopee/eBay/Walmart/Amazon 及一切非官方代购小店
 */

const OFFICIAL_HOST_PATTERNS = [
  /(^|\.)sdcdn\.io$/i,
  /(^|\.)maccosmetics\.[a-z.]+$/i,
  /(^|\.)esteelauder\.[a-z.]+$/i,
  /(^|\.)bobbibrowncosmetics\.[a-z.]+$/i,
  /(^|\.)bobbibrown\.[a-z.]+$/i,
  /(^|\.)clinique\.[a-z.]+$/i,
  /(^|\.)tomfordbeauty\.[a-z.]+$/i,
  /(^|\.)tomford\.[a-z.]+$/i,
  /(^|\.)toofaced\.[a-z.]+$/i,
  /(^|\.)dior\.[a-z.]+$/i,
  /(^|\.)chanel\.[a-z.]+$/i,
  /(^|\.)yslbeauty[a-z0-9.-]*\.[a-z]+$/i,
  /(^|\.)ysl\.[a-z.]+$/i,
  /(^|\.)armani\.[a-z.]+$/i,
  /(^|\.)armanibeauty[a-z0-9.-]*\.[a-z]+$/i,
  /(^|\.)giorgioarmanibeauty[a-z0-9.-]*\.[a-z]+$/i,
  /(^|\.)lancome[a-z0-9.-]*\.[a-z]+$/i,
  /(^|\.)givenchybeauty\.[a-z.]+$/i,
  /(^|\.)givenchy\.[a-z.]+$/i,
  /(^|\.)guerlain\.[a-z.]+$/i,
  /(^|\.)charlottetilbury\.[a-z.]+$/i,
  /(^|\.)narscosmetics\.[a-z.]+$/i,
  /(^|\.)shuuemura[a-z0-9.-]*\.[a-z]+$/i,
  /(^|\.)gucci\.[a-z.]+$/i,
  /(^|\.)hermes\.[a-z.]+$/i,
  /(^|\.)prada-beauty\.[a-z.]+$/i,
  /(^|\.)prada\.[a-z.]+$/i,
  /(^|\.)valentino-beauty\.[a-z.]+$/i,
  /(^|\.)valentino\.[a-z.]+$/i,
  /(^|\.)shiseido\.[a-z.]+$/i,
  /(^|\.)cledepeaubeaute\.[a-z.]+$/i,
  /(^|\.)patmcgrath\.[a-z.]+$/i,
  /(^|\.)romand\.[a-z.]+$/i,
  /(^|\.)stylenanda\.[a-z.]+$/i,
  /(^|\.)florasis\.[a-z.]+$/i,
  /(^|\.)flowerknows\.[a-z.]+$/i,
  /(^|\.)fentybeauty\.[a-z.]+$/i,
  /(^|\.)rarebeauty\.[a-z.]+$/i,
  /(^|\.)glossier\.[a-z.]+$/i,
  /(^|\.)hourglasscosmetics\.[a-z.]+$/i,
  /(^|\.)nyxcosmetics\.[a-z.]+$/i,
  /(^|\.)maybelline\.[a-z.]+$/i,
  /(^|\.)lorealparis[a-z0-9.-]*\.[a-z]+$/i,
  /(^|\.)loreal\.[a-z.]+$/i,
  /(^|\.)colourpop\.[a-z.]+$/i,
  /(^|\.)urbandecay\.[a-z.]+$/i,
  /(^|\.)rhodeskin\.[a-z.]+$/i,
  /(^|\.)intoyou[a-z0-9.-]*\.[a-z]+$/i,
  /(^|\.)judydoll\.[a-z.]+$/i,
  /(^|\.)perfectdiary\.[a-z.]+$/i,
  /(^|\.)anastasiabeverlyhills\.[a-z.]+$/i,
  /(^|\.)benefitcosmetics\.[a-z.]+$/i,
  /(^|\.)hudabeauty\.[a-z.]+$/i,
  /(^|\.)tartecosmetics\.[a-z.]+$/i,
  /(^|\.)revlon\.[a-z.]+$/i,
  /(^|\.)milanicosmetics\.[a-z.]+$/i,
  /(^|\.)elfcosmetics\.[a-z.]+$/i,
  /(^|\.)wetnwildbeauty\.[a-z.]+$/i,
  /(^|\.)smashbox\.[a-z.]+$/i,
  /(^|\.)covergirl\.[a-z.]+$/i,
  /(^|\.)lauramercier\.[a-z.]+$/i,
  /(^|\.)makeupforever\.[a-z.]+$/i,
  /(^|\.)clarins\.[a-z.]+$/i
];

const RETAILER_HOST_PATTERNS = [
  /(^|\.)sephora\.[a-z.]+$/i,
  /(^|\.)sephora-asia\.net$/i,
  /(^|\.)ulta\.com$/i,
  /(^|\.)nordstrommedia\.com$/i,
  /(^|\.)nordstrom\.com$/i,
  /(^|\.)neimanmarcus\.com$/i,
  /(^|\.)selfridges\.com$/i,
  /(^|\.)harrods\.com$/i,
  /(^|\.)saksfifthavenue\.com$/i,
  /(^|\.)bloomingdalesassets\.com$/i,
  /(^|\.)bloomingdales\.com$/i,
  /(^|\.)spacenk\.com$/i,
  /(^|\.)cultbeauty\.[a-z.]+$/i,
  /(^|\.)mecca\.com(\.au)?$/i,
  /(^|\.)douglas\.[a-z.]+$/i,
  /(^|\.)davidjones\.com$/i,
  /(^|\.)myer\.com\.au$/i,
  /(^|\.)holtrenfrew\.com$/i,
  /(^|\.)thcdn\.com$/i,
  /(^|\.)lookfantastic\.[a-z.]+$/i,
  /(^|\.)boots\.com$/i,
  /(^|\.)johnlewis\.com$/i,
  /(^|\.)matas\.dk$/i,
  /(^|\.)marionnaud\.[a-z.]+$/i,
  /(^|\.)nocibe\.[a-z.]+$/i,
  /(^|\.)debenhams\.com$/i,
  /(^|\.)allbeauty\.com$/i,
  /(^|\.)feelunique\.com$/i,
  /(^|\.)fynd\.com$/i,
  /(^|\.)galaxus\.[a-z.]+$/i,
  /(^|\.)beymen\.com$/i,
  /(^|\.)beautylish\.com$/i,
  /(^|\.)oliveyoung\.[a-z.]+$/i,
  /(^|\.)yesstyle\.com$/i,
  /(^|\.)stylevana\.com$/i
];

const EDITORIAL_HOST_PATTERNS = [
  /(^|\.)xiaohongshu\.com$/i,
  /(^|\.)xhscdn\.com$/i,
  /(^|\.)temptalia\.com$/i,
  /(^|\.)dcard\.tw$/i,
  /(^|\.)vogue\.[a-z.]+$/i,
  /(^|\.)selfimg\.com\.cn$/i,
  /(^|\.)elle\.[a-z.]+$/i,
  /(^|\.)harpersbazaar\.[a-z.]+$/i,
  /(^|\.)cosmopolitan[a-z0-9.-]*\.[a-z]+$/i,
  /(^|\.)marieclaire\.[a-z.]+$/i,
  /(^|\.)cosme\.net(\.tw)?$/i,
  /(^|\.)beauty321\.com$/i,
  /(^|\.)popdaily\.com\.tw$/i,
  /(^|\.)girlstyle\.com$/i,
  /(^|\.)socialbeta\.com$/i,
  /(^|\.)dealmoon\.com$/i,
  /(^|\.)deutao\.com$/i,
  /(^|\.)keai\.com\.cn$/i,
  /(^|\.)smzdm\.com$/i,
  /(^|\.)zdmimg\.com$/i,
  /(^|\.)zhimg\.com$/i,
  /(^|\.)zhihu\.com$/i,
  /(^|\.)hdslb\.com$/i,
  /(^|\.)fashiongonerogue\.com$/i,
  /(^|\.)nuvoledibellezza\.com$/i,
  /(^|\.)allure\.com$/i,
  /(^|\.)byrdie\.com$/i,
  /(^|\.)refinery29\.com$/i,
  /(^|\.)popsugar\.[a-z.]+$/i,
  /(^|\.)glam-junkies\.com$/i,
  /(^|\.)chicprofile\.com$/i,
  /(^|\.)reallyree\.com$/i,
  /(^|\.)thebeautylookbook\.com$/i,
  /(^|\.)musings-of-a-muse\.com$/i,
  /(^|\.)musingsofamuse\.com$/i,
  /(^|\.)britishbeautyblogger\.com$/i,
  /(^|\.)lipglossiping\.com$/i
];

/**
 * 严禁收录的非官方网店 / 电商广告域名（即使在 purl 中命中也一票否决）
 */
const BLOCKED_SHOP_PATTERNS = [
  /alicdn\.com$/i,
  /taobao\.com$/i,
  /tmall\.com$/i,
  /1688\.com$/i,
  /360buyimg\.com$/i,
  /jd\.com$/i,
  /jd\.hk$/i,
  /suning\.(cn|com)$/i,
  /pinduoduo\.com$/i,
  /yangkeduo\.com$/i,
  /susercontent\.com$/i,
  /shopee\.[a-z.]+$/i,
  /lazada\.[a-z.]+$/i,
  /ebay(img)?\.[a-z.]+$/i,
  /amazon\.[a-z.]+$/i,
  /media-amazon\.com$/i,
  /walmart(images)?\.[a-z.]+$/i,
  /aliexpress\.[a-z.]+$/i,
  /dhgate\.com$/i,
  /ubuy\.[a-z.]+$/i,
  /karousell\.[a-z.]+$/i,
  /poshmark\.com$/i,
  /mercari\.[a-z.]+$/i,
  /fril\.jp$/i,
  /ecrater\.com$/i,
  /ozone\.ru$/i,
  /ozon\.ru$/i,
  /wildberries\.ru$/i,
  /mydeal\.com\.au$/i,
  /naheed\.pk$/i,
  /alfatah\.pk$/i,
  /tejar\.com$/i,
  /jomashop\.com$/i,
  /bigamart\.com$/i,
  /ltwebstatic\.com$/i,
  /shein\.com$/i,
  /temu\.com$/i,
  /vuahanghieu\.com$/i,
  /hasaki\.vn$/i,
  /hcdn\.vn$/i,
  /beautybooth\.qa$/i,
  /tamurad\.com$/i,
  /sondior\.net$/i,
  /lipstick\.vn$/i,
  /mypham/i,
  /caostore\.vn$/i,
  /apaniche\.vn$/i,
  /leafcosmetic\.vn$/i,
  /bearzstore\.com$/i,
  /bonboncosmetics\.com$/i,
  /hstatic\.net$/i,
  /dktcdn\.net$/i,
  /kallos\.co$/i,
  /cosmeticworld\.ca$/i,
  /cdnsbn\.com$/i,
  /static-src\.com$/i,
  /shoplineapp\.com$/i,
  /yamibuy\.net$/i,
  /ymatou\.com$/i,
  /shop2cn\.cn$/i,
  /meituan\.com$/i,
  /hktvmall\.com$/i,
  /hooos\.com$/i,
  /bol\.com$/i,
  /s-bol\.com$/i,
  /zalora\.[a-z.]+$/i,
  /zacdn\.com$/i,
  /heinemann-shop\.com$/i,
  /swimsuitsforall\.com$/i,
  /yohohongkong\.com$/i,
  /shop\.com$/i,
  /goodjibuy\.com$/i,
  /wm18\.com$/i,
  /qcloud\.com$/i,
  /myqcloud\.com$/i,
  /aliyuncs\.com$/i,
  /pinimg\.com$/i,
  /pinterest\.[a-z.]+$/i,
  /huaban\.com$/i
];

export function extractHostname(url) {
  try {
    return new URL(String(url || '')).hostname.toLowerCase();
  } catch {
    return '';
  }
}

export function isBlockedShopHost(url) {
  const host = extractHostname(url);
  if (!host) return true;
  return BLOCKED_SHOP_PATTERNS.some((re) => re.test(host));
}

/**
 * 分类单个候选图片（同时参考原图 murl 和来源页 purl 的 hostname）。
 * 返回 'official' | 'retailer' | 'editorial' | null
 */
export function classifyImageSource(murl, purl = '') {
  const mHost = extractHostname(murl);
  const pHost = extractHostname(purl);
  if (!mHost) return null;
  if (BLOCKED_SHOP_PATTERNS.some((re) => re.test(mHost))) return null;
  if (pHost && BLOCKED_SHOP_PATTERNS.some((re) => re.test(pHost))) return null;

  if (
    OFFICIAL_HOST_PATTERNS.some((re) => re.test(mHost)) ||
    (pHost && OFFICIAL_HOST_PATTERNS.some((re) => re.test(pHost)))
  ) {
    return 'official';
  }
  if (
    RETAILER_HOST_PATTERNS.some((re) => re.test(mHost)) ||
    (pHost && RETAILER_HOST_PATTERNS.some((re) => re.test(pHost)))
  ) {
    return 'retailer';
  }
  if (
    EDITORIAL_HOST_PATTERNS.some((re) => re.test(mHost)) ||
    (pHost && EDITORIAL_HOST_PATTERNS.some((re) => re.test(pHost)))
  ) {
    return 'editorial';
  }
  return null;
}

/**
 * 仅用于 MakeupAPI 官方 S3 干净商品白底图镜像
 */
export function isMakeupApiCleanImage(url) {
  const host = extractHostname(url);
  return host === 's3.amazonaws.com' && String(url).includes('donovanbailey/products/api_featured_images');
}

export function tierPriorityScore(tier) {
  if (tier === 'official') return 12;
  if (tier === 'retailer') return 8;
  if (tier === 'editorial') return 5;
  return -100;
}

export function isValidImageUrl(url) {
  if (!url || typeof url !== 'string') return false;
  if (!/^https:\/\//i.test(url)) return false;
  if (/\.(heic|heif|svg|gif|bmp|tiff?)(\?|$)/i.test(url)) return false;
  return true;
}

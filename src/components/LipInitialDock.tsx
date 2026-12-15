import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Copy,
  Download,
  Eraser,
  Flame,
  Heart,
  History,
  ImagePlus,
  KeyRound,
  MessageCircle,
  Palette,
  Plus,
  RotateCcw,
  Ruler,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Tag,
  X
} from 'lucide-react';
import {
  CONTACT_ADMIN_QR_SRC,
  CONTACT_WECHAT_ID,
  CONTACT_WECHAT_IDS,
  getChannelPrice,
  getOfficialReferencePrice
} from '../data/channelPricing';
import {
  applyEditionToShade,
  findSimilarCrossBrandShades,
  getLipstickProductDetail,
  hasCuratedEditions,
  type LipstickEditionVariant
} from '../data/lipstickMetadata';
import { saveOrShareImage } from '../utils/saveImage';
import { FINISH_PRESETS, type FinishType, type SkinDiagnosis } from '../engine/colorScience';
import {
  CATEGORY_FAMILY_META,
  LIP_PRODUCT_TYPES,
  LIP_PRODUCT_TYPE_MAP,
  inferLipProductType,
  type CosmeticProductShade,
  type LipApplicationStyle,
  type LipProductType,
  type LipstickConfig
} from '../engine/CosmeticRegistry';
import { getOrCreateDeviceId, type LocalLicenseCheck } from '../engine/license/LicenseClient';
import { LipstickCaseVisual } from './LipstickCaseVisual';

export type InitialDockTab = 'shades' | 'account' | 'adjust' | null;
type ShadeSheetView = 'brands' | 'shades' | 'detail';
type BrandQuickFilter = 'all' | 'iconic' | 'reformulated' | 'favorites' | 'undertone';

const PRIORITY_BRAND_ORDER = [
  'ysl',
  'dior',
  'chanel',
  'armani',
  'mac',
  'lancome',
  'esteelauder',
  'bobbibrown',
  'tomford',
  'nars',
  'ct',
  'givenchy',
  'rarebeauty',
  'hourglass',
  'cpb',
  'shiseido',
  'shuuemura',
  'patmcgrath',
  'prada',
  'valentino',
  'gucci',
  'hermes',
  'guerlain',
  'clarins',
  'abh',
  'benefit',
  'kate',
  'maogeping',
  '3ce',
  'romand',
  'intoyou',
  'flowerknows',
  'florasis',
  'perfectdiary',
  'judydoll',
  'fenty',
  'clinique',
  'urbandecay',
  'rhode',
  'glossier',
  'nyx',
  'smashbox',
  'revlon',
  'colourpop',
  'maybelline',
  'loreal'
];

const LIP_STYLES: { id: LipApplicationStyle; label: string; hint: string }[] = [
  { id: 'full', label: '全涂', hint: '饱满显色' },
  { id: 'gradient', label: '咬唇', hint: '渐变微醺' },
  { id: 'blurred', label: '晕染', hint: '柔雾边界' }
];

const FINISH_LIST: FinishType[] = ['matte', 'velvet', 'satin', 'gloss', 'sheer', 'shimmer'];
const INITIAL_SHADE_LIMIT = 120;

const LIP_TYPE_BADGE_STYLES: Record<LipProductType, string> = {
  lipstick: 'bg-[#F3EEE9] text-[#5C514E]',
  liquid: 'bg-rose-500/12 text-rose-800',
  mud: 'bg-orange-500/12 text-orange-800',
  tint: 'bg-pink-500/12 text-pink-800',
  gloss: 'bg-sky-500/12 text-sky-800',
  oil: 'bg-amber-500/15 text-amber-800',
  balm: 'bg-emerald-500/12 text-emerald-800'
};

interface LipInitialDockProps {
  shades: CosmeticProductShade[];
  activeLipShade: CosmeticProductShade | null;
  lipstickConfig: LipstickConfig;
  hasPhoto: boolean;
  favorites: Set<string>;
  compareIds: Set<string>;
  skinDiagnosis: SkinDiagnosis | null;
  licenseState: LocalLicenseCheck;
  canInstallPwa: boolean;
  showIosAddGuide: boolean;
  onSelectShadeWithEdition: (
    shade: CosmeticProductShade,
    edition: LipstickEditionVariant | null
  ) => void;
  onApplyCustomShade: (hex: string, finish: FinishType) => void;
  onChangeLipstick: (patch: Partial<LipstickConfig>) => void;
  onResetLipstickOfficial: () => void;
  onClearLipstick: () => void;
  onToggleFavorite: (shadeId: string) => void;
  onToggleCompare: (shade: CosmeticProductShade) => void;
  onOpenLicenseGate: () => void;
  onExportPng: () => void;
  onUploadPhoto: () => void;
  onOpenCamera: () => void;
  onInstallPwa: () => void;
  onOpenIosGuide: () => void;
}

export const LipInitialDock: React.FC<LipInitialDockProps> = ({
  shades,
  activeLipShade,
  lipstickConfig,
  hasPhoto,
  favorites,
  compareIds,
  skinDiagnosis,
  licenseState,
  canInstallPwa,
  showIosAddGuide,
  onSelectShadeWithEdition,
  onApplyCustomShade,
  onChangeLipstick,
  onResetLipstickOfficial,
  onClearLipstick,
  onToggleFavorite,
  onToggleCompare,
  onOpenLicenseGate,
  onExportPng,
  onUploadPhoto,
  onOpenCamera,
  onInstallPwa,
  onOpenIosGuide
}) => {
  const [activeTab, setActiveTab] = useState<InitialDockTab>(null);
  const [shadeView, setShadeView] = useState<ShadeSheetView>('brands');
  const [selectedBrandId, setSelectedBrandId] = useState<string | null>(null);
  const [quickFilter, setQuickFilter] = useState<BrandQuickFilter>('all');
  const [lipTypeFilter, setLipTypeFilter] = useState<LipProductType | 'all'>('all');
  const [brandSearch, setBrandSearch] = useState('');
  const [shadeSearch, setShadeSearch] = useState('');
  const [familyFilter, setFamilyFilter] = useState<string>('all');
  const [shadeLimit, setShadeLimit] = useState(INITIAL_SHADE_LIMIT);

  const [detailShade, setDetailShade] = useState<CosmeticProductShade | null>(null);
  const [selectedEditionId, setSelectedEditionId] = useState<string | null>(null);
  const [detailHistory, setDetailHistory] = useState<CosmeticProductShade[]>([]);
  const [showAllSimilar, setShowAllSimilar] = useState(false);
  const [copiedDeviceId, setCopiedDeviceId] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [copiedWechatId, setCopiedWechatId] = useState<string | null>(null);
  const [qrSaveNotice, setQrSaveNotice] = useState<string | null>(null);
  const detailScrollRef = useRef<HTMLDivElement | null>(null);

  const [showAdvancedAdjust, setShowAdvancedAdjust] = useState(false);
  const [showCustomColor, setShowCustomColor] = useState(false);
  const [customHex, setCustomHex] = useState('#B9341F');
  const [customFinish, setCustomFinish] = useState<FinishType>('velvet');

  const deviceId = useMemo(() => getOrCreateDeviceId(), []);
  const familyMeta = CATEGORY_FAMILY_META.lipstick;

  // Global count per lip product type (for quick switcher pills)
  const globalLipTypeCounts = useMemo(() => {
    const counts: Record<LipProductType, number> = {
      lipstick: 0,
      liquid: 0,
      mud: 0,
      tint: 0,
      gloss: 0,
      oil: 0,
      balm: 0
    };
    for (const s of shades) {
      counts[inferLipProductType(s)]++;
    }
    return counts;
  }, [shades]);

  // Build sorted brand directory with iconic, reformulation & lip-type breakdown
  const brandDirectory = useMemo(() => {
    const map = new Map<
      string,
      {
        id: string;
        name: string;
        en: string;
        count: number;
        iconicCount: number;
        hasReformulated: boolean;
        typeCounts: Record<LipProductType, number>;
      }
    >();
    for (const s of shades) {
      const existing = map.get(s.brandId);
      const reformulated = hasCuratedEditions(s);
      const lt = inferLipProductType(s);
      if (existing) {
        existing.count++;
        if (s.isIconic) existing.iconicCount++;
        if (reformulated) existing.hasReformulated = true;
        existing.typeCounts[lt]++;
      } else {
        const typeCounts: Record<LipProductType, number> = {
          lipstick: 0,
          liquid: 0,
          mud: 0,
          tint: 0,
          gloss: 0,
          oil: 0,
          balm: 0
        };
        typeCounts[lt] = 1;
        map.set(s.brandId, {
          id: s.brandId,
          name: s.brandName,
          en: s.brandEn,
          count: 1,
          iconicCount: s.isIconic ? 1 : 0,
          hasReformulated: reformulated,
          typeCounts
        });
      }
    }
    const orderIdx = new Map(PRIORITY_BRAND_ORDER.map((id, i) => [id, i]));
    return Array.from(map.values()).sort((a, b) => {
      const ia = orderIdx.has(a.id) ? orderIdx.get(a.id)! : 999;
      const ib = orderIdx.has(b.id) ? orderIdx.get(b.id)! : 999;
      if (ia !== ib) return ia - ib;
      return b.iconicCount - a.iconicCount || b.count - a.count;
    });
  }, [shades]);

  const filteredBrands = useMemo(() => {
    const q = brandSearch.trim().toLowerCase();
    return brandDirectory.filter((b) => {
      if (lipTypeFilter !== 'all' && b.typeCounts[lipTypeFilter] === 0) return false;
      if (quickFilter === 'iconic' && b.iconicCount === 0) return false;
      if (quickFilter === 'reformulated' && !b.hasReformulated) return false;
      if (!q) return true;
      return `${b.name} ${b.en} ${b.id}`.toLowerCase().includes(q);
    });
  }, [brandDirectory, brandSearch, quickFilter, lipTypeFilter]);

  // Direct shade matches when searching, picking a lip subtype, or viewing favorites/undertone/reformulated
  const quickGlobalShades = useMemo(() => {
    const q = brandSearch.trim().toLowerCase();
    const shouldListShades =
      Boolean(q) ||
      lipTypeFilter !== 'all' ||
      quickFilter === 'favorites' ||
      quickFilter === 'reformulated' ||
      quickFilter === 'undertone' ||
      quickFilter === 'iconic';

    if (!shouldListShades) return [];

    return shades
      .filter((s) => {
        if (lipTypeFilter !== 'all' && inferLipProductType(s) !== lipTypeFilter) return false;
        if (quickFilter === 'iconic' && !s.isIconic) return false;
        if (quickFilter === 'reformulated' && !hasCuratedEditions(s)) return false;
        if (quickFilter === 'favorites' && !favorites.has(s.id)) return false;
        if (
          quickFilter === 'undertone' &&
          skinDiagnosis &&
          !s.recommendedUndertones.includes(skinDiagnosis.undertone)
        ) {
          return false;
        }
        if (q) {
          const ltMeta = LIP_PRODUCT_TYPE_MAP[inferLipProductType(s)];
          const hay = `${s.brandName} ${s.brandEn} ${s.series} ${s.code} ${s.name} ${ltMeta.labelZh} ${ltMeta.labelEn}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const iconDiff = Number(b.isIconic) - Number(a.isIconic);
        if (iconDiff !== 0) return iconDiff;
        return Number(hasCuratedEditions(b)) - Number(hasCuratedEditions(a));
      });
  }, [shades, brandSearch, quickFilter, lipTypeFilter, favorites, skinDiagnosis]);

  const selectedBrandInfo = useMemo(
    () => brandDirectory.find((b) => b.id === selectedBrandId) || null,
    [brandDirectory, selectedBrandId]
  );

  // Lip product types available under the currently selected brand
  const selectedBrandTypeTabs = useMemo(() => {
    if (!selectedBrandInfo) return [] as Array<{ id: LipProductType; label: string; count: number }>;
    return LIP_PRODUCT_TYPES.map((t) => ({
      id: t.id,
      label: t.shortLabelZh,
      count: selectedBrandInfo.typeCounts[t.id] || 0
    })).filter((t) => t.count > 0);
  }, [selectedBrandInfo]);

  // Shades for selected brand, strictly placing iconic / hot shades at the VERY TOP
  // and grouping remaining shades by lip product type when viewing "全部"
  const brandShadesSorted = useMemo(() => {
    if (!selectedBrandId) {
      return {
        hot: [] as CosmeticProductShade[],
        regular: [] as CosmeticProductShade[],
        regularByType: [] as Array<{ type: LipProductType; shades: CosmeticProductShade[] }>
      };
    }
    const q = shadeSearch.trim().toLowerCase();
    const list = shades.filter((s) => {
      if (s.brandId !== selectedBrandId) return false;
      if (lipTypeFilter !== 'all' && inferLipProductType(s) !== lipTypeFilter) return false;
      if (familyFilter !== 'all' && s.colorFamily !== familyFilter) return false;
      if (q) {
        const ltMeta = LIP_PRODUCT_TYPE_MAP[inferLipProductType(s)];
        const hay = `${s.series} ${s.code} ${s.name} ${ltMeta.labelZh} ${ltMeta.labelEn}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const hot = list
      .filter((s) => s.isIconic)
      .sort((a, b) => Number(hasCuratedEditions(b)) - Number(hasCuratedEditions(a)));
    const regular = list.filter((s) => !s.isIconic);

    // Group non-iconic shades by lip type (non-lipstick subtypes shown clearly alongside lipstick)
    const groupedMap = new Map<LipProductType, CosmeticProductShade[]>();
    for (const s of regular) {
      const lt = inferLipProductType(s);
      const arr = groupedMap.get(lt);
      if (arr) arr.push(s);
      else groupedMap.set(lt, [s]);
    }
    const typeDisplayOrder: LipProductType[] = [
      'liquid',
      'mud',
      'tint',
      'gloss',
      'oil',
      'balm',
      'lipstick'
    ];
    const regularByType = typeDisplayOrder
      .filter((t) => (groupedMap.get(t)?.length || 0) > 0)
      .map((t) => ({ type: t, shades: groupedMap.get(t)! }));

    return { hot, regular, regularByType };
  }, [shades, selectedBrandId, lipTypeFilter, familyFilter, shadeSearch]);

  const detailInfo = useMemo(
    () => (detailShade ? getLipstickProductDetail(detailShade) : null),
    [detailShade]
  );

  const activeEdition = useMemo(() => {
    if (!detailInfo || detailInfo.editions.length === 0) return null;
    return (
      detailInfo.editions.find((e) => e.id === selectedEditionId) || detailInfo.editions[0]
    );
  }, [detailInfo, selectedEditionId]);

  const officialPrice = useMemo(
    () => (detailShade ? getOfficialReferencePrice(detailShade, activeEdition) : null),
    [detailShade, activeEdition]
  );

  const channelPrice = useMemo(
    () => (detailShade ? getChannelPrice(detailShade, activeEdition) : null),
    [detailShade, activeEdition]
  );

  const similarShades = useMemo(() => {
    if (!detailShade) return [];
    return findSimilarCrossBrandShades(
      detailShade,
      activeEdition?.hex || detailShade.hex,
      activeEdition?.finish || detailShade.finish,
      shades
    );
  }, [detailShade, activeEdition, shades]);

  const openShadeDetail = (shade: CosmeticProductShade, pushHistory = false) => {
    const info = getLipstickProductDetail(shade);
    if (pushHistory && detailShade && detailShade.id !== shade.id) {
      setDetailHistory((prev) => [...prev.slice(-8), detailShade]);
    } else if (!pushHistory) {
      setDetailHistory([]);
    }
    setDetailShade(shade);
    setSelectedEditionId(info.editions[0]?.id ?? null);
    setShowAllSimilar(false);
    setShadeView('detail');
    requestAnimationFrame(() => {
      detailScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  const openBrandShades = (brandId: string) => {
    setSelectedBrandId(brandId);
    setShadeSearch('');
    setFamilyFilter('all');
    setShadeLimit(INITIAL_SHADE_LIMIT);
    const bInfo = brandDirectory.find((b) => b.id === brandId);
    if (lipTypeFilter !== 'all' && (!bInfo || bInfo.typeCounts[lipTypeFilter] === 0)) {
      setLipTypeFilter('all');
    }
    setShadeView('shades');
  };

  const toggleTab = (tab: Exclude<InitialDockTab, null>) => {
    setActiveTab((prev) => (prev === tab ? null : tab));
  };

  const currentGlossPct = Math.round(
    (lipstickConfig.glossOverride >= 0
      ? lipstickConfig.glossOverride
      : FINISH_PRESETS[lipstickConfig.finish].glossStrength) * 100
  );
  const currentIntensityPct = Math.round(lipstickConfig.intensity * 100);
  const currentCreasePct = Math.round(lipstickConfig.creaseRetention * 100);

  const renderShadeListItem = (shade: CosmeticProductShade, showBrandBadge = false) => {
    const finishInfo = FINISH_PRESETS[shade.finish];
    const lipType = inferLipProductType(shade);
    const lipTypeMeta = LIP_PRODUCT_TYPE_MAP[lipType];
    const isApplied = activeLipShade?.id === shade.id;
    const isReformulated = hasCuratedEditions(shade);
    const isFav = favorites.has(shade.id);
    const isUndertoneFit =
      skinDiagnosis && shade.recommendedUndertones.includes(skinDiagnosis.undertone);

    return (
      <button
        key={shade.id}
        type="button"
        data-testid={`initial-shade-item-${shade.id}`}
        onClick={() => openShadeDetail(shade)}
        className={`w-full flex items-center gap-2.5 rounded-2xl border p-2.5 text-left transition-colors cursor-pointer ${
          isApplied
            ? 'border-[#8C1D35] bg-[#FFF5F6] ring-1 ring-[#8C1D35]/25'
            : 'border-[#E7E0D9] bg-white hover:border-[#C7B8B0]'
        }`}
      >
        <div
          className="relative h-10 w-10 shrink-0 rounded-xl shadow-inner ring-1 ring-black/10"
          style={{ backgroundColor: shade.hex }}
        >
          {isApplied && (
            <span className="absolute inset-0 flex items-center justify-center rounded-xl bg-black/20">
              <Check className="h-4 w-4 text-white" />
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1 flex-wrap">
            {showBrandBadge && (
              <span className="rounded bg-[#F3EEE9] px-1.5 py-0.5 text-[10px] font-semibold text-[#4E4441]">
                {shade.brandEn}
              </span>
            )}
            <span className="text-xs font-bold text-[#1A1615] tabular-nums">#{shade.code}</span>
            <span
              className={`rounded-md px-1.5 py-0.5 text-[9px] font-semibold ${LIP_TYPE_BADGE_STYLES[lipType]}`}
            >
              {lipTypeMeta.shortLabelZh}
            </span>
            {shade.isIconic && (
              <span className="inline-flex items-center gap-0.5 rounded-md bg-[#8C1D35]/10 px-1.5 py-0.5 text-[9px] font-semibold text-[#8C1D35]">
                热门
              </span>
            )}
            {isReformulated && (
              <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-amber-800">
                新旧/限定
              </span>
            )}
            {isUndertoneFit && (
              <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-800">
                显白
              </span>
            )}
          </div>
          <p className="truncate text-[11px] font-medium text-[#1A1615] mt-0.5">{shade.name}</p>
          <p className="truncate text-[10px] text-[#6E625E]">
            {shade.series} · {finishInfo.labelZh}
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {isFav && <Heart className="h-3.5 w-3.5 fill-[#8C1D35] text-[#8C1D35]" />}
          <ChevronRight className="h-4 w-4 text-[#9A8E8A]" />
        </div>
      </button>
    );
  };

  return (
    <div className="relative z-30 shrink-0">
      {/* Semi-transparent backdrop for Shades & Account sheets (NOT for Adjust sheet so user sees face live) */}
      {(activeTab === 'shades' || activeTab === 'account') && (
        <div
          onClick={() => setActiveTab(null)}
          className="fixed inset-0 z-30 bg-black/30 backdrop-blur-[1px]"
        />
      )}

      {/* SHEET 1: Brand Picker -> Shade List (Hot on top) -> Casing & Reformulation Detail -> Apply */}
      {activeTab === 'shades' && (
        <div
          role="dialog"
          aria-label="口红品牌与色号选择"
          className="fixed inset-x-0 bottom-[62px] z-40 mx-auto max-w-2xl rounded-t-3xl border border-b-0 border-[#E7E0D9] bg-[#FAF7F5] shadow-[0_-12px_36px_rgba(26,22,21,0.16)] flex flex-col max-h-[78dvh] overflow-hidden"
        >
          {/* Sheet Header */}
          <div className="shrink-0 flex items-center justify-between gap-2 border-b border-[#E7E0D9] bg-white px-4 py-3">
            <div className="flex items-center gap-2 min-w-0">
              {shadeView !== 'brands' && (
                <button
                  type="button"
                  aria-label="返回"
                  onClick={() => {
                    if (shadeView === 'detail') {
                      if (detailHistory.length > 0) {
                        const prevShade = detailHistory[detailHistory.length - 1];
                        const prevInfo = getLipstickProductDetail(prevShade);
                        setDetailHistory((h) => h.slice(0, -1));
                        setDetailShade(prevShade);
                        setSelectedEditionId(prevInfo.editions[0]?.id ?? null);
                        requestAnimationFrame(() => {
                          detailScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
                        });
                      } else {
                        setShadeView(selectedBrandId ? 'shades' : 'brands');
                      }
                    } else {
                      setShadeView('brands');
                    }
                  }}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#E7E0D9] bg-[#FAF7F5] text-[#1A1615] hover:bg-[#EFE9E3] cursor-pointer shrink-0"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
              )}
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-[#1A1615] truncate">
                  {shadeView === 'brands' && `选择口红品牌（${brandDirectory.length} 品牌）`}
                  {shadeView === 'shades' &&
                    `${selectedBrandInfo?.name || '品牌色号'}（${
                      brandShadesSorted.hot.length + brandShadesSorted.regular.length
                    } 款）`}
                  {shadeView === 'detail' &&
                    detailShade &&
                    `${detailShade.brandEn} #${detailShade.code} · 详情与外壳`}
                </h2>
                <p className="text-[10px] text-[#6E625E] truncate">
                  {shadeView === 'brands' && '先选品牌再挑色号，或直接搜索色号名称'}
                  {shadeView === 'shades' && '热门款式置顶显示 · 点击色号查看外壳与改版详情'}
                  {shadeView === 'detail' && detailShade?.series}
                </p>
              </div>
            </div>

            <button
              type="button"
              aria-label="收起选色面板"
              onClick={() => setActiveTab(null)}
              className="rounded-xl p-1.5 text-[#6E625E] hover:bg-[#F3EEE9] cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* VIEW A: BRAND PICKER */}
          {shadeView === 'brands' && (
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <div className="shrink-0 bg-white px-4 pt-2.5 pb-2.5 border-b border-[#E7E0D9] space-y-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#8C7F7B]" />
                  <input
                    type="text"
                    value={brandSearch}
                    onChange={(e) => setBrandSearch(e.target.value)}
                    placeholder="搜索品牌/色号/品类（如 TF 01、唇釉、唇油、999）"
                    className="w-full rounded-xl border border-[#E7E0D9] bg-[#FAF7F5] pl-8 pr-8 py-2 text-xs text-[#1A1615] placeholder:text-[#9A8E8A] focus:border-[#8C1D35] focus:bg-white focus:outline-none"
                  />
                  {brandSearch && (
                    <button
                      type="button"
                      onClick={() => setBrandSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8C7F7B] hover:text-[#1A1615]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {/* Quick Lip Product Type Switcher: 全部 / 唇膏 / 唇釉 / 唇泥 / 染唇液 / 唇蜜 / 唇油 / 润唇膏 */}
                <div
                  data-testid="global-lip-type-tabs"
                  className="flex items-center gap-1.5 overflow-x-auto pb-0.5 studio-scroll"
                >
                  <button
                    type="button"
                    data-testid="lip-type-pill-all"
                    onClick={() => setLipTypeFilter('all')}
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                      lipTypeFilter === 'all'
                        ? 'bg-[#8C1D35] text-white shadow-xs'
                        : 'bg-[#F3EEE9] text-[#5C514E] hover:bg-[#E7E0D9]'
                    }`}
                  >
                    全部
                  </button>
                  {LIP_PRODUCT_TYPES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      data-testid={`lip-type-pill-${t.id}`}
                      onClick={() => setLipTypeFilter(lipTypeFilter === t.id ? 'all' : t.id)}
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                        lipTypeFilter === t.id
                          ? 'bg-[#8C1D35] text-white shadow-xs'
                          : 'bg-[#F3EEE9] text-[#5C514E] hover:bg-[#E7E0D9]'
                      }`}
                    >
                      {t.shortLabelZh}
                      <span className="ml-1 opacity-70 text-[10px] tabular-nums">
                        {globalLipTypeCounts[t.id]}
                      </span>
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 studio-scroll">
                  {(
                    [
                      { id: 'all', label: '全部品牌' },
                      { id: 'iconic', label: '热门爆款' },
                      { id: 'reformulated', label: '新旧改版对比' },
                      { id: 'favorites', label: `收藏 (${favorites.size})` },
                      ...(skinDiagnosis ? [{ id: 'undertone', label: '适合当前肤色' }] : [])
                    ] as { id: BrandQuickFilter; label: string }[]
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setQuickFilter(tab.id)}
                      className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                        quickFilter === tab.id
                          ? 'bg-[#1A1615] text-white'
                          : 'bg-[#F3EEE9] text-[#5C514E] hover:bg-[#E7E0D9]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto studio-scroll p-3 space-y-4">
                {/* Brand Grid */}
                {(quickFilter === 'all' ||
                  quickFilter === 'iconic' ||
                  quickFilter === 'reformulated') &&
                  filteredBrands.length > 0 && (
                    <div>
                      <div className="flex items-center justify-between px-1 mb-2">
                        <span className="text-[11px] font-bold text-[#4E4441]">
                          {brandSearch ? '匹配品牌' : '热门与全线口红品牌'}
                        </span>
                        <span className="text-[10px] text-[#8C7F7B]">
                          点击品牌查看色号
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {filteredBrands.map((b) => {
                          const activeTypeCount =
                            lipTypeFilter === 'all' ? b.count : b.typeCounts[lipTypeFilter];
                          const activeTypeLabel =
                            lipTypeFilter === 'all'
                              ? '款色号'
                              : `款${LIP_PRODUCT_TYPE_MAP[lipTypeFilter].shortLabelZh}`;
                          const availableSubtypes = LIP_PRODUCT_TYPES.filter(
                            (t) => t.id !== 'lipstick' && b.typeCounts[t.id] > 0
                          );
                          return (
                            <button
                              key={b.id}
                              type="button"
                              data-testid={`brand-card-${b.id}`}
                              onClick={() => openBrandShades(b.id)}
                              className="flex flex-col justify-between rounded-2xl border border-[#E7E0D9] bg-white p-2.5 text-left hover:border-[#8C1D35] hover:shadow-xs transition-colors cursor-pointer"
                            >
                              <div className="flex items-start justify-between gap-1">
                                <span className="text-xs font-bold text-[#1A1615] line-clamp-1">
                                  {b.name}
                                </span>
                                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#9A8E8A]" />
                              </div>
                              {availableSubtypes.length > 0 && (
                                <div className="mt-1 flex items-center gap-1 flex-wrap">
                                  {availableSubtypes.slice(0, 3).map((t) => (
                                    <span
                                      key={t.id}
                                      className={`rounded px-1 py-0.2 text-[8.5px] font-semibold ${LIP_TYPE_BADGE_STYLES[t.id]}`}
                                    >
                                      {t.shortLabelZh}
                                    </span>
                                  ))}
                                  {availableSubtypes.length > 3 && (
                                    <span className="text-[8.5px] text-[#8C7F7B]">
                                      +{availableSubtypes.length - 3}
                                    </span>
                                  )}
                                </div>
                              )}
                              <div className="mt-1.5 flex items-center justify-between gap-1">
                                <span className="text-[10px] text-[#6E625E] tabular-nums">
                                  {activeTypeCount} {activeTypeLabel}
                                </span>
                                <div className="flex items-center gap-1">
                                  {b.iconicCount > 0 && (
                                    <span className="rounded bg-[#8C1D35]/10 px-1.5 py-0.5 text-[9px] font-semibold text-[#8C1D35]">
                                      热门{b.iconicCount}
                                    </span>
                                  )}
                                  {b.hasReformulated && (
                                    <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-amber-800">
                                      改版
                                    </span>
                                  )}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                {/* Direct Global Shade Results (when searching or filtering) */}
                {quickGlobalShades.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-[11px] font-bold text-[#4E4441]">
                        {brandSearch
                          ? `匹配的色号（${quickGlobalShades.length}）`
                          : lipTypeFilter !== 'all'
                          ? `全品牌「${LIP_PRODUCT_TYPE_MAP[lipTypeFilter].labelZh}」热门直选（${quickGlobalShades.length}）`
                          : quickFilter === 'reformulated'
                          ? `经历改版 / 含限定款的热门色号（${quickGlobalShades.length}）`
                          : `筛选色号（${quickGlobalShades.length}）`}
                      </span>
                      <span className="text-[10px] text-[#8C7F7B]">热门已置顶</span>
                    </div>
                    <div className="space-y-2">
                      {quickGlobalShades.slice(0, 60).map((s) => renderShadeListItem(s, true))}
                    </div>
                  </div>
                )}

                {filteredBrands.length === 0 && quickGlobalShades.length === 0 && (
                  <div className="py-12 text-center text-xs text-[#6E625E]">
                    暂无符合条件的品牌或色号，请换个关键词试试
                  </div>
                )}
              </div>
            </div>
          )}

          {/* VIEW B: BRAND SHADES (Hot/Iconic Shades MUST be at the VERY TOP) */}
          {shadeView === 'shades' && (
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <div className="shrink-0 bg-white px-4 pt-2.5 pb-2.5 border-b border-[#E7E0D9] space-y-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#8C7F7B]" />
                  <input
                    type="text"
                    value={shadeSearch}
                    onChange={(e) => setShadeSearch(e.target.value)}
                    placeholder={`在 ${selectedBrandInfo?.name || ''} 中搜索色号 / 颜色名…`}
                    className="w-full rounded-xl border border-[#E7E0D9] bg-[#FAF7F5] pl-8 pr-8 py-2 text-xs text-[#1A1615] placeholder:text-[#9A8E8A] focus:border-[#8C1D35] focus:bg-white focus:outline-none"
                  />
                  {shadeSearch && (
                    <button
                      type="button"
                      onClick={() => setShadeSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8C7F7B]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {/* Brand-level Lip Product Type Switcher: 全部 / 唇膏 / 唇釉 / 唇泥 / 染唇液 / 唇蜜 / 唇油 / 润唇膏 */}
                {selectedBrandTypeTabs.length > 0 && (
                  <div
                    data-testid="brand-lip-type-tabs"
                    className="flex items-center gap-1.5 overflow-x-auto pb-0.5 studio-scroll"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setLipTypeFilter('all');
                        setShadeLimit(INITIAL_SHADE_LIMIT);
                      }}
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                        lipTypeFilter === 'all'
                          ? 'bg-[#8C1D35] text-white shadow-xs'
                          : 'bg-[#F3EEE9] text-[#5C514E] hover:bg-[#E7E0D9]'
                      }`}
                    >
                      全部 ({selectedBrandInfo?.count || 0})
                    </button>
                    {selectedBrandTypeTabs.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        data-testid={`brand-lip-type-${t.id}`}
                        onClick={() => {
                          setLipTypeFilter(lipTypeFilter === t.id ? 'all' : t.id);
                          setShadeLimit(INITIAL_SHADE_LIMIT);
                        }}
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                          lipTypeFilter === t.id
                            ? 'bg-[#8C1D35] text-white shadow-xs'
                            : 'bg-[#F3EEE9] text-[#5C514E] hover:bg-[#E7E0D9]'
                        }`}
                      >
                        {t.label} ({t.count})
                      </button>
                    ))}
                  </div>
                )}

                {/* Color Family Chips */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 studio-scroll">
                  <button
                    type="button"
                    onClick={() => setFamilyFilter('all')}
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-medium cursor-pointer ${
                      familyFilter === 'all'
                        ? 'bg-[#1A1615] text-white'
                        : 'bg-[#F3EEE9] text-[#5C514E]'
                    }`}
                  >
                    全部色系
                  </button>
                  {Object.entries(familyMeta).map(([key, meta]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setFamilyFilter(familyFilter === key ? 'all' : key)}
                      className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-medium cursor-pointer ${
                        familyFilter === key
                          ? 'bg-[#8C1D35] text-white'
                          : 'bg-[#F3EEE9] text-[#5C514E]'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full border border-black/15"
                        style={{ backgroundColor: meta.swatch }}
                      />
                      {meta.labelZh}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto studio-scroll p-3 space-y-4">
                {/* Hot / Iconic Shades Section ALWAYS FIRST */}
                {brandShadesSorted.hot.length > 0 && (
                  <div data-testid="hot-shades-section" className="space-y-2">
                    <div className="flex items-center gap-1.5 px-1">
                      <Flame className="h-3.5 w-3.5 text-[#8C1D35]" />
                      <span className="text-xs font-bold text-[#8C1D35]">
                        热门爆款（{brandShadesSorted.hot.length}）
                      </span>
                      <span className="text-[10px] text-[#8C7F7B]">· 点击查看外壳与版本</span>
                    </div>
                    <div className="space-y-2">
                      {brandShadesSorted.hot.map((s) => renderShadeListItem(s))}
                    </div>
                  </div>
                )}

                {/* Regular Shades Section (Grouped by Lip Type when viewing "全部" under multi-type brands) */}
                {brandShadesSorted.regular.length > 0 && (
                  lipTypeFilter === 'all' && brandShadesSorted.regularByType.length > 1 ? (
                    <div className="space-y-4">
                      {brandShadesSorted.regularByType.map((group) => {
                        const meta = LIP_PRODUCT_TYPE_MAP[group.type];
                        const visibleCount = group.type === 'lipstick' ? shadeLimit : 60;
                        return (
                          <div key={group.type} className="space-y-2">
                            <div className="flex items-center justify-between px-1">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${LIP_TYPE_BADGE_STYLES[group.type]}`}
                                >
                                  {meta.labelZh}
                                </span>
                                <span className="text-[11px] font-bold text-[#4E4441]">
                                  {meta.labelEn}（{group.shades.length}）
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setLipTypeFilter(group.type);
                                  setShadeLimit(INITIAL_SHADE_LIMIT);
                                }}
                                className="text-[10px] font-semibold text-[#8C1D35] hover:underline cursor-pointer"
                              >
                                只看{meta.shortLabelZh} →
                              </button>
                            </div>
                            <div className="space-y-2">
                              {group.shades
                                .slice(0, visibleCount)
                                .map((s) => renderShadeListItem(s))}
                            </div>
                            {group.shades.length > visibleCount && (
                              <button
                                type="button"
                                onClick={() => setShadeLimit((n) => n + 120)}
                                className="w-full rounded-xl border border-[#E7E0D9] bg-white py-2 text-xs font-medium text-[#4E4441] hover:bg-[#F3EEE9] cursor-pointer"
                              >
                                加载更多{meta.shortLabelZh}（还有 {group.shades.length - visibleCount} 款）
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between px-1">
                        <span className="text-xs font-bold text-[#4E4441]">
                          {lipTypeFilter === 'all'
                            ? `全部常规色号（${brandShadesSorted.regular.length}）`
                            : `更多${LIP_PRODUCT_TYPE_MAP[lipTypeFilter].labelZh}色号（${brandShadesSorted.regular.length}）`}
                        </span>
                      </div>
                      <div className="space-y-2">
                        {brandShadesSorted.regular
                          .slice(0, shadeLimit)
                          .map((s) => renderShadeListItem(s))}
                      </div>
                      {brandShadesSorted.regular.length > shadeLimit && (
                        <button
                          type="button"
                          onClick={() => setShadeLimit((n) => n + 120)}
                          className="w-full rounded-xl border border-[#E7E0D9] bg-white py-2 text-xs font-medium text-[#4E4441] hover:bg-[#F3EEE9] cursor-pointer"
                        >
                          加载更多色号（还有 {brandShadesSorted.regular.length - shadeLimit} 款）
                        </button>
                      )}
                    </div>
                  )
                )}

                {brandShadesSorted.hot.length === 0 && brandShadesSorted.regular.length === 0 && (
                  <div className="py-12 text-center text-xs text-[#6E625E]">
                    该筛选条件下暂无色号，请调整搜索词或色系筛选
                  </div>
                )}
              </div>
            </div>
          )}

          {/* VIEW C: SHADE DETAIL, CASING SHOWCASE, REFORMULATION SWITCHER & EXPLICIT APPLY BUTTON */}
          {shadeView === 'detail' && detailShade && detailInfo && (
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <div
                ref={detailScrollRef}
                className="flex-1 min-h-0 overflow-y-auto studio-scroll p-3.5 space-y-3.5"
              >
                {/* Real Photo & Casing Showcase */}
                <LipstickCaseVisual
                  shadeId={detailShade.id}
                  editionId={activeEdition?.id}
                  caseShape={detailInfo.caseShape}
                  casePalette={detailInfo.casePalette}
                  caseTheme={activeEdition?.caseTheme || 'default'}
                  hex={activeEdition?.hex || detailShade.hex}
                  finish={activeEdition?.finish || detailShade.finish}
                  editionShortTag={activeEdition?.shortTag}
                  brandEn={detailShade.brandEn}
                  code={detailShade.code}
                />

                {/* Title, Favorite & Compare Row */}
                <div className="flex items-start justify-between gap-2 rounded-2xl border border-[#E7E0D9] bg-white p-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-sm font-bold text-[#1A1615]">
                        {detailShade.brandName} #{detailShade.code}
                      </span>
                      {(() => {
                        const lt = inferLipProductType(detailShade);
                        const ltMeta = LIP_PRODUCT_TYPE_MAP[lt];
                        return (
                          <span
                            data-testid="detail-lip-type-badge"
                            className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${LIP_TYPE_BADGE_STYLES[lt]}`}
                          >
                            {ltMeta.labelZh}
                          </span>
                        );
                      })()}
                      {detailShade.isIconic && (
                        <span className="rounded-md bg-[#8C1D35]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#8C1D35]">
                          热门爆款
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-semibold text-[#4E4441] mt-0.5">
                      {detailShade.name}
                    </p>
                    <p className="text-[11px] text-[#6E625E] mt-1 leading-relaxed">
                      {detailInfo.highlights}
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(detailShade.id)}
                      className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                        favorites.has(detailShade.id)
                          ? 'border-[#8C1D35] bg-[#FFF5F6] text-[#8C1D35]'
                          : 'border-[#E7E0D9] bg-[#FAF7F5] text-[#4E4441]'
                      }`}
                    >
                      <Heart
                        className={`h-3.5 w-3.5 ${
                          favorites.has(detailShade.id) ? 'fill-current' : ''
                        }`}
                      />
                      {favorites.has(detailShade.id) ? '已收藏' : '收藏'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onToggleCompare(applyEditionToShade(detailShade, activeEdition))
                      }
                      className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                        compareIds.has(detailShade.id)
                          ? 'border-[#1A1615] bg-[#1A1615] text-white'
                          : 'border-[#E7E0D9] bg-[#FAF7F5] text-[#4E4441]'
                      }`}
                    >
                      {compareIds.has(detailShade.id) ? (
                        <Check className="h-3 w-3" />
                      ) : (
                        <Plus className="h-3 w-3" />
                      )}
                      四色对比
                    </button>
                  </div>
                </div>

                {/* Spec Grid: Verified Launch Time, Weight/Dimensions */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-2xl border border-[#E7E0D9] bg-white p-2.5">
                    <div className="flex items-center gap-1 text-[10px] font-semibold text-[#8C7F7B]">
                      <Calendar className="h-3 w-3 text-[#8C1D35]" />
                      上市时间
                    </div>
                    <p className="mt-1 text-xs font-bold text-[#1A1615] leading-snug">
                      {detailInfo.originalLaunchDate}
                    </p>
                    {activeEdition && (
                      <p className="mt-0.5 text-[10px] text-[#6E625E]">
                        当前版本：{activeEdition.releaseDate}
                      </p>
                    )}
                  </div>

                  <div className="rounded-2xl border border-[#E7E0D9] bg-white p-2.5">
                    <div className="flex items-center gap-1 text-[10px] font-semibold text-[#8C7F7B]">
                      <Ruler className="h-3 w-3 text-[#8C1D35]" />
                      口红大小与净重
                    </div>
                    <p className="mt-1 text-xs font-bold text-[#1A1615]">
                      {activeEdition?.netWeight || detailInfo.netWeight}
                    </p>
                    <p className="text-[10px] text-[#6E625E]">
                      {activeEdition?.dimensions || detailInfo.dimensions}
                    </p>
                  </div>
                </div>

                {/* Official Reference Price & Channel Price + Contact Us */}
                {officialPrice && (
                  <div
                    data-testid="price-contact-card"
                    className="rounded-2xl border border-[#E7E0D9] bg-white p-3 space-y-2.5"
                  >
                    <div className="flex items-center gap-1.5">
                      <Tag className="h-3.5 w-3.5 text-[#8C1D35]" />
                      <span className="text-xs font-bold text-[#1A1615]">参考价格与渠道价</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded-xl bg-[#FAF7F5] border border-[#F0E9E2] p-2.5">
                        <div className="text-[10px] font-medium text-[#8C7F7B]">官网参考价</div>
                        <div className="mt-0.5 text-sm font-bold text-[#1A1615] tabular-nums">
                          {officialPrice.priceText}
                        </div>
                        <div className="text-[9px] text-[#8C7F7B] truncate" title={officialPrice.note}>
                          {officialPrice.note}
                        </div>
                      </div>

                      <div className="rounded-xl bg-[#FFF5F6] border border-[#8C1D35]/20 p-2.5">
                        <div className="text-[10px] font-medium text-[#8C1D35]">渠道价</div>
                        <div
                          data-testid="channel-price-value"
                          className="mt-0.5 text-sm font-bold text-[#8C1D35] tabular-nums"
                        >
                          {channelPrice !== null ? `¥${channelPrice}` : '待定价'}
                        </div>
                        <div className="text-[9px] text-[#8C1D35]/80">
                          {channelPrice !== null ? '专属渠道优惠价' : '加管理员微信询渠道价'}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      data-testid="contact-us-btn"
                      onClick={() => setContactOpen(true)}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#8C1D35]/30 bg-[#FFF5F6] py-2 text-xs font-bold text-[#8C1D35] hover:bg-[#8C1D35] hover:text-white transition-colors cursor-pointer"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>联系我们 · 加管理员微信 ({CONTACT_WECHAT_ID} / _wyc23333)</span>
                    </button>
                  </div>
                )}

                <div className="rounded-2xl border border-[#E7E0D9] bg-white p-3 space-y-1.5 text-[11px] text-[#4E4441]">
                  <div className="flex items-center justify-between">
                    <span className="text-[#8C7F7B]">唇部品类与试色优化：</span>
                    <span className="font-medium text-right max-w-[70%] text-[#8C1D35]">
                      {(() => {
                        const ltMeta = LIP_PRODUCT_TYPE_MAP[inferLipProductType(detailShade)];
                        return `${ltMeta.labelZh}（${ltMeta.opticalHintZh}）`;
                      })()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-[#F3EEE9]">
                    <span className="text-[#8C7F7B]">外壳工艺：</span>
                    <span className="font-medium text-right max-w-[72%]">
                      {activeEdition?.packagingDesc || detailInfo.packagingDesc}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-[#F3EEE9]">
                    <span className="text-[#8C7F7B]">适合肤色：</span>
                    <span className="font-medium">
                      {detailShade.recommendedUndertones
                        .map((u) =>
                          u === 'warm'
                            ? '暖黄皮'
                            : u === 'cool'
                            ? '冷白皮'
                            : u === 'olive'
                            ? '橄榄皮'
                            : '中性皮'
                        )
                        .join(' / ')}
                    </span>
                  </div>
                </div>

                {/* Reformulation & Limited Edition Selector */}
                {detailInfo.editions.length > 0 && (
                  <div
                    data-testid="reformulation-section"
                    className="rounded-2xl border border-[#E7E0D9] bg-white p-3 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <History className="h-3.5 w-3.5 text-[#8C1D35]" />
                        <span className="text-xs font-bold text-[#1A1615]">
                          改版前后 / 限定版本选择
                        </span>
                      </div>
                      <span className="text-[10px] text-[#8C7F7B]">切换可预览不同版本试色</span>
                    </div>

                    <div className="space-y-2">
                      {detailInfo.editions.map((ed) => {
                        const isPicked = activeEdition?.id === ed.id;
                        const kindBadge =
                          ed.kind === 'new'
                            ? '新版'
                            : ed.kind === 'old'
                            ? '旧版'
                            : '限定版';
                        return (
                          <button
                            key={ed.id}
                            type="button"
                            data-testid={`edition-option-${ed.id}`}
                            onClick={() => setSelectedEditionId(ed.id)}
                            className={`w-full rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                              isPicked
                                ? 'border-[#8C1D35] bg-[#FFF5F6] ring-1 ring-[#8C1D35]/25'
                                : 'border-[#E7E0D9] bg-[#FAF7F5] hover:border-[#C7B8B0]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className="h-4 w-4 shrink-0 rounded-full border border-black/15"
                                  style={{ backgroundColor: ed.hex }}
                                />
                                <span className="text-xs font-bold text-[#1A1615] truncate">
                                  {ed.tag}
                                </span>
                              </div>
                              <span
                                className={`shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-semibold ${
                                  ed.kind === 'new'
                                    ? 'bg-emerald-500/15 text-emerald-800'
                                    : ed.kind === 'old'
                                    ? 'bg-[#6E625E]/15 text-[#4E4441]'
                                    : 'bg-amber-500/15 text-amber-800'
                                }`}
                              >
                                {kindBadge}
                              </span>
                            </div>
                            <p className="mt-1 text-[10px] text-[#6E625E] leading-relaxed">
                              {ed.changeSummary}
                            </p>
                            <div className="mt-1.5 flex items-center gap-3 text-[10px] text-[#8C7F7B]">
                              <span>{ed.releaseDate}</span>
                              <span>· {ed.netWeight}</span>
                              <span>· {FINISH_PRESETS[ed.finish].labelZh}</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Cross-Brand Similar Shades (Click to jump to that lipstick detail) */}
                {similarShades.length > 0 && (
                  <div
                    data-testid="similar-shades-section"
                    className="rounded-2xl border border-[#E7E0D9] bg-white p-3 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <Palette className="h-3.5 w-3.5 text-[#8C1D35]" />
                        <span className="text-xs font-bold text-[#1A1615]">
                          其他品牌相似色推荐（{similarShades.length}）
                        </span>
                      </div>
                      <span className="text-[10px] text-[#8C7F7B]">点击直达对比详情</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {(showAllSimilar ? similarShades : similarShades.slice(0, 12)).map((item) => {
                        const s = item.shade;
                        return (
                          <button
                            key={s.id}
                            type="button"
                            data-testid={`similar-shade-${s.id}`}
                            onClick={() => openShadeDetail(s, true)}
                            className="flex items-center gap-2 rounded-xl border border-[#E7E0D9] bg-[#FAF7F5] p-2 text-left hover:border-[#8C1D35] hover:bg-[#FFF5F6] transition-colors cursor-pointer"
                          >
                            <span
                              className="h-8 w-8 shrink-0 rounded-lg border border-black/10 shadow-inner"
                              style={{ backgroundColor: s.hex }}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-1">
                                <span className="truncate text-[10px] font-bold text-[#1A1615]">
                                  {s.brandEn} #{s.code}
                                </span>
                                <span className="shrink-0 rounded bg-[#8C1D35]/10 px-1 py-0.2 text-[9px] font-semibold text-[#8C1D35] tabular-nums">
                                  {item.similarityPct}%
                                </span>
                              </div>
                              <p className="truncate text-[10px] text-[#5C514E] mt-0.5">
                                {s.name}
                              </p>
                              <p className="truncate text-[9px] text-[#8C7F7B]">
                                {LIP_PRODUCT_TYPE_MAP[inferLipProductType(s)].shortLabelZh} ·{' '}
                                {FINISH_PRESETS[s.finish].labelZh}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {similarShades.length > 12 && (
                      <button
                        type="button"
                        data-testid="toggle-all-similar-btn"
                        onClick={() => setShowAllSimilar((v) => !v)}
                        className="w-full inline-flex items-center justify-center gap-1 rounded-xl border border-[#E7E0D9] bg-[#FAF7F5] py-2 text-[11px] font-semibold text-[#4E4441] hover:border-[#8C1D35] hover:text-[#8C1D35] transition-colors cursor-pointer"
                      >
                        {showAllSimilar ? (
                          <>
                            <ChevronUp className="h-3.5 w-3.5" />
                            <span>收起部分相似色</span>
                          </>
                        ) : (
                          <>
                            <ChevronDown className="h-3.5 w-3.5" />
                            <span>展开全部 {similarShades.length} 款相似色（还有 {similarShades.length - 12} 款）</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Sticky Primary Apply CTA: Only applies to face when clicked! */}
              <div className="shrink-0 border-t border-[#E7E0D9] bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                <button
                  type="button"
                  data-testid="apply-shade-confirm-btn"
                  onClick={() => {
                    onSelectShadeWithEdition(detailShade, activeEdition);
                    setActiveTab(null);
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#8C1D35] px-4 py-3 text-xs font-bold text-white shadow-sm hover:bg-[#701529] active:scale-[0.99] transition-all cursor-pointer"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>
                    选择试色 · 上脸模拟
                    {activeEdition ? `（${activeEdition.shortTag}）` : ''}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SHEET 2: License Validity, Export Image, Photo Upload/Camera (Moved from Top Header) */}
      {activeTab === 'account' && (
        <div
          role="dialog"
          aria-label="卡密有效期与导出功能"
          className="fixed inset-x-0 bottom-[62px] z-40 mx-auto max-w-2xl rounded-t-3xl border border-b-0 border-[#E7E0D9] bg-[#FAF7F5] shadow-[0_-12px_36px_rgba(26,22,21,0.16)] flex flex-col max-h-[76dvh] overflow-hidden"
        >
          <div className="shrink-0 flex items-center justify-between border-b border-[#E7E0D9] bg-white px-4 py-3">
            <div>
              <h2 className="text-sm font-bold text-[#1A1615]">卡密有效期与功能中心</h2>
              <p className="text-[10px] text-[#6E625E]">查看授权有效期、更换照片与导出高清试妆图</p>
            </div>
            <button
              type="button"
              aria-label="关闭功能中心"
              onClick={() => setActiveTab(null)}
              className="rounded-xl p-1.5 text-[#6E625E] hover:bg-[#F3EEE9] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto studio-scroll p-3.5 space-y-3">
            {/* License Status & Validity Card */}
            <div className="rounded-2xl border border-[#E7E0D9] bg-white p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                      licenseState.valid
                        ? 'bg-emerald-50 text-emerald-600'
                        : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {licenseState.valid ? (
                      <ShieldCheck className="h-4 w-4" />
                    ) : (
                      <KeyRound className="h-4 w-4" />
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-[#1A1615]">授权状态</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          licenseState.valid
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {licenseState.valid ? '已激活' : '未激活'}
                      </span>
                    </div>
                    <p className="text-[10px] text-[#6E625E]">{licenseState.tierLabel}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab(null);
                    onOpenLicenseGate();
                  }}
                  className="rounded-xl border border-[#8C1D35]/30 bg-[#FFF5F6] px-3 py-1.5 text-[11px] font-semibold text-[#8C1D35] hover:bg-[#8C1D35] hover:text-white transition-colors cursor-pointer"
                >
                  {licenseState.valid ? '更换卡密' : '立即激活'}
                </button>
              </div>

              <div className="rounded-xl bg-[#FAF7F5] border border-[#F0E9E2] p-2.5 space-y-1.5 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="text-[#6E625E]">卡密有效期</span>
                  <span
                    className={`font-bold ${
                      licenseState.valid ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {licenseState.remainingText}
                  </span>
                </div>
                {licenseState.lease && (
                  <div className="flex items-center justify-between">
                    <span className="text-[#6E625E]">卡密编号</span>
                    <span className="font-mono text-[#1A1615]">{licenseState.lease.keyMask}</span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#6E625E] shrink-0">设备码</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(deviceId);
                      setCopiedDeviceId(true);
                      setTimeout(() => setCopiedDeviceId(false), 1800);
                    }}
                    className="inline-flex items-center gap-1 font-mono text-[10px] text-[#1A1615] hover:text-[#8C1D35] cursor-pointer truncate"
                  >
                    <span className="truncate max-w-[165px]">{deviceId}</span>
                    {copiedDeviceId ? (
                      <Check className="h-3 w-3 text-emerald-600 shrink-0" />
                    ) : (
                      <Copy className="h-3 w-3 shrink-0" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Export & Photo Actions */}
            <div className="rounded-2xl border border-[#E7E0D9] bg-white p-3.5 space-y-2.5">
              <div className="text-xs font-bold text-[#1A1615]">试妆操作与图片导出</div>

              <button
                type="button"
                data-testid="dock-export-btn"
                disabled={!hasPhoto}
                onClick={() => {
                  onExportPng();
                  setActiveTab(null);
                }}
                className="w-full flex items-center justify-between rounded-2xl bg-[#8C1D35] px-4 py-3 text-white shadow-xs hover:bg-[#701529] disabled:opacity-45 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <Download className="h-4 w-4 shrink-0" />
                  <div className="text-left">
                    <div className="text-xs font-bold">导出高清试妆图</div>
                    <div className="text-[10px] text-white/80">
                      {hasPhoto
                        ? activeLipShade
                          ? `${activeLipShade.brandEn} #${activeLipShade.code}${
                              activeLipShade.editionTag ? ` · ${activeLipShade.editionTag}` : ''
                            }`
                          : '导出当前人像画布 PNG'
                        : '请先上传人像照片或使用模特图'}
                    </div>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-white/80" />
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab(null);
                    onUploadPhoto();
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-[#E7E0D9] bg-[#FAF7F5] py-2.5 text-xs font-semibold text-[#1A1615] hover:bg-[#F3EEE9] cursor-pointer"
                >
                  <ImagePlus className="h-4 w-4 text-[#8C1D35]" />
                  {hasPhoto ? '更换照片' : '上传照片'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab(null);
                    onOpenCamera();
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-[#E7E0D9] bg-[#FAF7F5] py-2.5 text-xs font-semibold text-[#1A1615] hover:bg-[#F3EEE9] cursor-pointer"
                >
                  <Camera className="h-4 w-4 text-[#8C1D35]" />
                  拍照试色
                </button>
              </div>

              <div
                data-testid="dock-camera-tips"
                className="rounded-xl border border-amber-200/75 bg-amber-50/80 px-3 py-2 space-y-1 text-[10.5px] leading-snug text-amber-900"
              >
                <div>• 拍照请尽量正面打光或自然光下拍摄，避免嘴唇阴影影响试色</div>
                <div>• 可以化妆拍摄，以选择适合自己妆造的口红</div>
              </div>

              {activeLipShade && (
                <button
                  type="button"
                  onClick={() => {
                    onClearLipstick();
                    setActiveTab(null);
                  }}
                  className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-[#E7E0D9] bg-white py-2 text-xs font-medium text-[#8C1D35] hover:bg-[#FFF5F6] cursor-pointer"
                >
                  <Eraser className="h-3.5 w-3.5" />
                  卸除当前口红（保留人像照片）
                </button>
              )}

              {(canInstallPwa || showIosAddGuide) && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab(null);
                    if (canInstallPwa) onInstallPwa();
                    else onOpenIosGuide();
                  }}
                  className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-[#8C1D35]/25 bg-[#FFF5F6] py-2 text-xs font-semibold text-[#8C1D35] cursor-pointer"
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  {canInstallPwa ? '安装独立 App 到桌面' : '添加到 iPhone 主屏幕'}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setActiveTab(null);
                  setContactOpen(true);
                }}
                className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 py-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
              >
                <MessageCircle className="h-4 w-4 text-emerald-600" />
                联系我们 · 管理员微信 ({CONTACT_WECHAT_ID} / _wyc23333)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SHEET 3: Real-time Makeup Effect Controls (No dark face-blocking backdrop) */}
      {activeTab === 'adjust' && (
        <div
          role="dialog"
          aria-label="妆效实时微调"
          className="fixed inset-x-0 bottom-[62px] z-40 mx-auto max-w-2xl rounded-t-3xl border border-b-0 border-[#E7E0D9] bg-white/96 backdrop-blur-md shadow-[0_-12px_36px_rgba(26,22,21,0.16)] flex flex-col max-h-[46dvh] overflow-hidden"
        >
          <div className="shrink-0 flex items-center justify-between border-b border-[#F0E9E2] px-4 py-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="h-4 w-4 rounded-full border border-black/15 shrink-0"
                style={{ backgroundColor: lipstickConfig.hex }}
              />
              <span className="text-xs font-bold text-[#1A1615] truncate">
                {activeLipShade
                  ? `${activeLipShade.brandEn} #${activeLipShade.code}${
                      activeLipShade.editionTag ? ` · ${activeLipShade.editionTag}` : ''
                    }`
                  : '实时妆效调节（请先选色号或自由调色）'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {activeLipShade && (
                <button
                  type="button"
                  onClick={onResetLipstickOfficial}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E7E0D9] px-2 py-1 text-[10px] font-medium text-[#4E4441] hover:bg-[#FAF7F5] cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" /> 复原
                </button>
              )}
              <button
                type="button"
                aria-label="收起调妆"
                onClick={() => setActiveTab(null)}
                className="rounded-lg p-1 text-[#6E625E] hover:bg-[#F3EEE9] cursor-pointer"
              >
                <ChevronDown className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto studio-scroll px-4 py-3 space-y-3">
            {/* Application Styles: 全涂 / 咬唇 / 晕染 */}
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[#4E4441] shrink-0">涂抹方式</span>
              <div className="grid grid-cols-3 gap-1.5 flex-1 max-w-[260px]">
                {LIP_STYLES.map((st) => {
                  const active = lipstickConfig.applicationStyle === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      data-testid={`style-btn-${st.id}`}
                      onClick={() => onChangeLipstick({ applicationStyle: st.id })}
                      className={`rounded-xl py-1.5 text-center transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#8C1D35] text-white shadow-2xs'
                          : 'bg-[#F3EEE9] text-[#4E4441] hover:bg-[#E7E0D9]'
                      }`}
                    >
                      <div className="text-[11px] font-bold leading-tight">{st.label}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3 Core Sliders: 浓淡 / 水光 / 唇纹 */}
            <div className="space-y-2.5">
              <label className="block">
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="font-semibold text-[#1A1615]">浓淡 · 显色饱和度</span>
                  <span className="font-semibold text-[#8C1D35] tabular-nums">
                    {currentIntensityPct}% ·{' '}
                    {lipstickConfig.intensity < 0.45
                      ? '薄涂'
                      : lipstickConfig.intensity < 0.78
                      ? '适中'
                      : '厚涂'}
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="浓淡"
                  min={0.15}
                  max={1}
                  step={0.01}
                  value={lipstickConfig.intensity}
                  onChange={(e) =>
                    onChangeLipstick({ intensity: parseFloat(e.target.value) })
                  }
                  className="atelier-slider w-full"
                />
              </label>

              <label className="block">
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="font-semibold text-[#1A1615]">水光 · 镜面光泽度</span>
                  <span className="font-semibold text-[#8C1D35] tabular-nums">
                    {currentGlossPct}%
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="水光"
                  min={0}
                  max={1}
                  step={0.01}
                  value={currentGlossPct / 100}
                  onChange={(e) =>
                    onChangeLipstick({ glossOverride: parseFloat(e.target.value) })
                  }
                  className="atelier-slider w-full"
                />
              </label>

              <label className="block">
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="font-semibold text-[#1A1615]">唇纹 · 原生肌理保留</span>
                  <span className="font-semibold text-[#8C1D35] tabular-nums">
                    {currentCreasePct}%
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="唇纹"
                  min={0}
                  max={1}
                  step={0.01}
                  value={lipstickConfig.creaseRetention}
                  onChange={(e) =>
                    onChangeLipstick({ creaseRetention: parseFloat(e.target.value) })
                  }
                  className="atelier-slider w-full"
                />
              </label>
            </div>

            {/* Expandable Finish / Feathering / Ambient / Custom Color */}
            <div className="pt-1 border-t border-[#F3EEE9]">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setShowAdvancedAdjust((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4E4441] hover:text-[#1A1615] cursor-pointer"
                >
                  <span>质地切换与羽化光温</span>
                  {showAdvancedAdjust ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setShowCustomColor((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold cursor-pointer ${
                    showCustomColor
                      ? 'bg-[#8C1D35] text-white'
                      : 'bg-[#F3EEE9] text-[#4E4441]'
                  }`}
                >
                  <Palette className="h-3 w-3" /> 自由调色
                </button>
              </div>

              {showAdvancedAdjust && (
                <div className="mt-2.5 space-y-2.5">
                  <div className="flex items-center gap-1 overflow-x-auto pb-0.5 studio-scroll">
                    {FINISH_LIST.map((f) => {
                      const p = FINISH_PRESETS[f];
                      const active = lipstickConfig.finish === f;
                      return (
                        <button
                          key={f}
                          type="button"
                          onClick={() =>
                            onChangeLipstick({
                              finish: f,
                              intensity: p.defaultIntensity,
                              glossOverride: p.glossStrength,
                              creaseRetention: p.creaseRetention,
                              feathering: p.defaultFeathering,
                              ambientMatch: p.defaultAmbientMatch
                            })
                          }
                          className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] cursor-pointer ${
                            active
                              ? 'bg-[#1A1615] text-white font-semibold'
                              : 'bg-[#F3EEE9] text-[#5C514E]'
                          }`}
                        >
                          {p.labelZh}
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-[10px]">
                    <label className="space-y-1">
                      <div className="flex justify-between text-[#6E625E]">
                        <span>边缘羽化</span>
                        <span className="tabular-nums text-[#1A1615]">
                          {Math.round(lipstickConfig.feathering * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.01}
                        value={lipstickConfig.feathering}
                        onChange={(e) =>
                          onChangeLipstick({ feathering: parseFloat(e.target.value) })
                        }
                        className="atelier-slider w-full"
                      />
                    </label>
                    <label className="space-y-1">
                      <div className="flex justify-between text-[#6E625E]">
                        <span>环境光融合</span>
                        <span className="tabular-nums text-[#1A1615]">
                          {Math.round(lipstickConfig.ambientMatch * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.01}
                        value={lipstickConfig.ambientMatch}
                        onChange={(e) =>
                          onChangeLipstick({ ambientMatch: parseFloat(e.target.value) })
                        }
                        className="atelier-slider w-full"
                      />
                    </label>
                  </div>
                </div>
              )}

              {showCustomColor && (
                <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-[#E7E0D9] bg-[#FAF7F5] p-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={customHex}
                      onChange={(e) => setCustomHex(e.target.value.toUpperCase())}
                      className="h-7 w-9 cursor-pointer rounded border border-[#E7E0D9] bg-transparent p-0"
                    />
                    <select
                      value={customFinish}
                      onChange={(e) => setCustomFinish(e.target.value as FinishType)}
                      className="rounded-lg border border-[#E7E0D9] bg-white px-2 py-1 text-[11px] text-[#1A1615]"
                    >
                      {FINISH_LIST.map((f) => (
                        <option key={f} value={f}>
                          {FINISH_PRESETS[f].labelZh}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => onApplyCustomShade(customHex, customFinish)}
                    className="rounded-lg bg-[#8C1D35] px-3 py-1.5 text-[11px] font-semibold text-white cursor-pointer"
                  >
                    应用调色
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Compact 3-Button Bottom Dock Bar */}
      <nav
        aria-label="口红试色快捷功能栏"
        className="relative z-40 border-t border-[#E7E0D9] bg-white/95 backdrop-blur-md px-2.5 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] shadow-[0_-4px_20px_rgba(26,22,21,0.06)]"
      >
        <div className="mx-auto grid max-w-2xl grid-cols-3 gap-2">
          {/* Button 1: Brand & Shade Picker */}
          <button
            type="button"
            data-testid="dock-btn-shades"
            onClick={() => toggleTab('shades')}
            className={`flex items-center justify-center gap-1.5 rounded-2xl px-2 py-2.5 text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'shades'
                ? 'bg-[#8C1D35] text-white shadow-xs'
                : 'bg-[#F7F4F0] text-[#1A1615] hover:bg-[#EFE9E3]'
            }`}
          >
            {activeLipShade ? (
              <span
                className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/70 shadow-2xs"
                style={{ backgroundColor: lipstickConfig.hex }}
              />
            ) : (
              <Palette className="h-4 w-4 shrink-0 text-[#8C1D35]" />
            )}
            <span className="truncate">
              {activeLipShade ? `#${activeLipShade.code}` : '选色号'}
            </span>
          </button>

          {/* Button 2: License Validity, Export & Photo Tools */}
          <button
            type="button"
            data-testid="dock-btn-account"
            onClick={() => toggleTab('account')}
            className={`flex items-center justify-center gap-1.5 rounded-2xl px-2 py-2.5 text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'account'
                ? 'bg-[#1A1615] text-white shadow-xs'
                : 'bg-[#F7F4F0] text-[#1A1615] hover:bg-[#EFE9E3]'
            }`}
          >
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                licenseState.valid ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
            />
            <span className="truncate">卡密/导出</span>
          </button>

          {/* Button 3: Makeup Adjust (Intensity, Gloss, Crease, Full/Gradient/Blurred) */}
          <button
            type="button"
            data-testid="dock-btn-adjust"
            onClick={() => toggleTab('adjust')}
            className={`flex items-center justify-center gap-1.5 rounded-2xl px-2 py-2.5 text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'adjust'
                ? 'bg-[#8C1D35] text-white shadow-xs'
                : 'bg-[#F7F4F0] text-[#1A1615] hover:bg-[#EFE9E3]'
            }`}
          >
            <SlidersHorizontal
              className={`h-4 w-4 shrink-0 ${
                activeTab === 'adjust' ? 'text-white' : 'text-[#8C1D35]'
              }`}
            />
            <span className="truncate">调妆效果</span>
          </button>
        </div>
      </nav>

      {/* Contact Us Modal: Admin WeChat QR Code + Admin WeChat IDs */}
      {contactOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="联系我们 · 管理员微信"
          onClick={() => setContactOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-sm rounded-3xl border border-[#E7E0D9] bg-white p-5 shadow-2xl space-y-3.5 max-h-[90dvh] overflow-y-auto studio-scroll"
          >
            <button
              type="button"
              aria-label="关闭联系我们弹窗"
              onClick={() => setContactOpen(false)}
              className="absolute top-3.5 right-3.5 rounded-xl p-1.5 text-[#6E625E] hover:bg-[#F3EEE9] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-600 text-white">
                <MessageCircle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#1A1615]">联系我们 · 管理员微信</h3>
                <p className="text-[11px] text-[#6E625E]">扫码或复制管理员微信号（长期有效，欢迎咨询渠道价）</p>
              </div>
            </div>

            {/* Admin WeChat QR Code (never expires unlike group QR) */}
            <div className="flex flex-col items-center rounded-2xl border border-[#E7E0D9] bg-[#FAF7F5] p-3">
              <img
                src={CONTACT_ADMIN_QR_SRC}
                alt="管理员微信二维码"
                className="h-48 w-48 rounded-xl bg-white object-contain border border-[#E7E0D9] p-1.5 shadow-2xs"
              />
              <button
                type="button"
                onClick={async () => {
                  const res = await saveOrShareImage(
                    CONTACT_ADMIN_QR_SRC,
                    'atelier-lip-admin-wechat-qr.png',
                    '管理员微信二维码'
                  );
                  if (res.method !== 'cancelled') {
                    setQrSaveNotice(res.message);
                    setTimeout(() => setQrSaveNotice(null), 3500);
                  }
                }}
                className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl border border-[#E7E0D9] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#1A1615] hover:bg-[#F3EEE9] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 text-[#8C1D35]" />
                保存管理员二维码（微信扫一扫添加）
              </button>
              {qrSaveNotice && (
                <div className="mt-1.5 text-[10.5px] font-medium text-emerald-700 text-center">
                  {qrSaveNotice}
                </div>
              )}
            </div>

            {/* Admin WeChat IDs with One-Tap Copy */}
            <div className="space-y-2">
              {CONTACT_WECHAT_IDS.map((item) => {
                const isCopied = copiedWechatId === item.id;
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5"
                  >
                    <div>
                      <div className="text-[10px] font-medium text-emerald-800">{item.label}</div>
                      <div className="font-mono text-sm font-bold text-[#1A1615] select-all">
                        {item.id}
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid={`copy-wechat-btn-${item.id}`}
                      onClick={() => {
                        navigator.clipboard?.writeText(item.id);
                        setCopiedWechatId(item.id);
                        setTimeout(() => {
                          setCopiedWechatId((curr) => (curr === item.id ? null : curr));
                        }, 2000);
                      }}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer shrink-0"
                    >
                      {isCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{isCopied ? '已复制' : '复制微信号'}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

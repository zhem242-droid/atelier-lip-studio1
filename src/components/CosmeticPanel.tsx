import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  GripHorizontal,
  Heart,
  Move,
  Palette,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  X
} from 'lucide-react';
import { IS_LIP_ONLY_EDITION } from '../config/edition';
import {
  deltaE76,
  FINISH_PRESETS,
  hexToRgb,
  rgbToLab,
  type FinishType,
  type SkinDiagnosis
} from '../engine/colorScience';
import {
  CATEGORY_FAMILY_META,
  COSMETIC_CATEGORIES,
  type BlushStyle,
  type CosmeticCategory,
  type CosmeticProductShade,
  type EyeshadowStyle,
  type FullFaceMakeupConfig,
  type LipApplicationStyle
} from '../engine/CosmeticRegistry';
import { FineTuneDrawer } from './FineTuneDrawer';
import { ShadeSwatchCard } from './ShadeSwatchCard';
import { VerticalSlider } from './VerticalSlider';

interface CosmeticPanelProps {
  shades: CosmeticProductShade[];
  isLoadingCatalog: boolean;
  activeCategory: CosmeticCategory;
  activeShades: Partial<Record<CosmeticCategory, CosmeticProductShade>>;
  makeupConfig: FullFaceMakeupConfig;
  favorites: Set<string>;
  compareIds: Set<string>;
  skinDiagnosis: SkinDiagnosis | null;
  filterByUndertone: boolean;
  onChangeCategory: (cat: CosmeticCategory) => void;
  onSelectShade: (shade: CosmeticProductShade) => void;
  onApplyCustomShade: (hex: string, finish: FinishType) => void;
  onChangeLipstick: (patch: Partial<FullFaceMakeupConfig['lipstick']>) => void;
  onChangeBlush: (patch: Partial<FullFaceMakeupConfig['blush']>) => void;
  onChangeEyeshadow: (patch: Partial<FullFaceMakeupConfig['eyeshadow']>) => void;
  onChangeBrow: (patch: Partial<FullFaceMakeupConfig['brow']>) => void;
  onChangeFoundation: (patch: Partial<FullFaceMakeupConfig['foundation']>) => void;
  onResetLipstickOfficial: () => void;
  onClearCategory: (cat: CosmeticCategory) => void;
  onClearAllMakeup: () => void;
  onToggleFavorite: (shadeId: string) => void;
  onToggleCompare: (shade: CosmeticProductShade) => void;
  onToggleUndertoneFilter: () => void;
  mobileSheetPct?: number;
  isMobileSheetCollapsed?: boolean;
  onMobileSheetPreset?: (pct: number) => void;
  onMobileSheetDragStart?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onMobileSheetDragMove?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onMobileSheetDragEnd?: () => void;
}

type QuickTab = 'all' | 'iconic' | 'favorites';
type LipSliderMode = 'intensity' | 'gloss' | 'crease';
type FoundSliderMode = 'intensity' | 'smoothing';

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

const INITIAL_RENDER_LIMIT = 120;

const LIP_STYLES: { id: LipApplicationStyle; shortLabel: string }[] = [
  { id: 'full', shortLabel: '全涂' },
  { id: 'gradient', shortLabel: '咬唇' },
  { id: 'blurred', shortLabel: '晕染' }
];

const BLUSH_STYLES: { id: BlushStyle; shortLabel: string }[] = [
  { id: 'apple', shortLabel: '苹果' },
  { id: 'draped', shortLabel: '微醺' },
  { id: 'sunkissed', shortLabel: '晒伤' }
];

const EYESHADOW_STYLES: { id: EyeshadowStyle; shortLabel: string }[] = [
  { id: 'natural', shortLabel: '日常' },
  { id: 'smoky', shortLabel: '烟熏' },
  { id: 'cat', shortLabel: '眼尾' }
];

export const CosmeticPanel: React.FC<CosmeticPanelProps> = ({
  shades,
  isLoadingCatalog,
  activeCategory,
  activeShades,
  makeupConfig,
  favorites,
  compareIds,
  skinDiagnosis,
  filterByUndertone,
  onChangeCategory,
  onSelectShade,
  onApplyCustomShade,
  onChangeLipstick,
  onChangeBlush,
  onChangeEyeshadow,
  onChangeBrow,
  onChangeFoundation,
  onResetLipstickOfficial,
  onClearCategory,
  onClearAllMakeup,
  onToggleFavorite,
  onToggleCompare,
  onToggleUndertoneFilter,
  mobileSheetPct,
  isMobileSheetCollapsed = false,
  onMobileSheetPreset,
  onMobileSheetDragStart,
  onMobileSheetDragMove,
  onMobileSheetDragEnd
}) => {
  const [search, setSearch] = useState('');
  const [selectedBrand, setSelectedBrand] = useState<string>('all');
  const [selectedFamily, setSelectedFamily] = useState<string>('all');
  const [selectedFinish, setSelectedFinish] = useState<FinishType | 'all'>('all');
  const [quickTab, setQuickTab] = useState<QuickTab>('all');
  const [visibleLimit, setVisibleLimit] = useState(INITIAL_RENDER_LIMIT);

  const [showFamilyRail, setShowFamilyRail] = useState(true);
  const [showFinishRail, setShowFinishRail] = useState(false);

  const [lipSliderMode, setLipSliderMode] = useState<LipSliderMode>('intensity');
  const [foundSliderMode, setFoundSliderMode] = useState<FoundSliderMode>('intensity');

  const [showCustomPicker, setShowCustomPicker] = useState(false);
  const [customHex, setCustomHex] = useState('#B9341F');
  const [customFinish, setCustomFinish] = useState<FinishType>('velvet');
  const [showMobileBrands, setShowMobileBrands] = useState(true);
  const [floatingAdjustOpen, setFloatingAdjustOpen] = useState(false);
  const [floatingPos, setFloatingPos] = useState<{ x: number; y: number }>({ x: 12, y: 84 });
  const floatingDragRef = useRef<{ offsetX: number; offsetY: number } | null>(null);

  const handleFloatingDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    window.getSelection?.()?.removeAllRanges();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    floatingDragRef.current = {
      offsetX: e.clientX - floatingPos.x,
      offsetY: e.clientY - floatingPos.y
    };
  };

  const handleFloatingDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = floatingDragRef.current;
    if (!drag) return;
    const maxX = Math.max(8, window.innerWidth - 244);
    const maxY = Math.max(8, window.innerHeight - 190);
    setFloatingPos({
      x: Math.round(Math.max(8, Math.min(maxX, e.clientX - drag.offsetX))),
      y: Math.round(Math.max(8, Math.min(maxY, e.clientY - drag.offsetY)))
    });
  };

  const handleFloatingDragEnd = () => {
    floatingDragRef.current = null;
  };

  // Reset category-specific subfilters when switching cosmetic category
  useEffect(() => {
    setSearch('');
    setSelectedBrand('all');
    setSelectedFamily('all');
    setSelectedFinish('all');
    setVisibleLimit(INITIAL_RENDER_LIMIT);
  }, [activeCategory]);

  useEffect(() => {
    setVisibleLimit(INITIAL_RENDER_LIMIT);
  }, [search, selectedBrand, selectedFamily, selectedFinish, quickTab, filterByUndertone]);

  const familyMeta = CATEGORY_FAMILY_META[activeCategory];

  const brands = useMemo(() => {
    const map = new Map<string, { id: string; name: string; count: number }>();
    for (const s of shades) {
      const existing = map.get(s.brandId);
      if (existing) {
        existing.count++;
      } else {
        map.set(s.brandId, { id: s.brandId, name: s.brandName, count: 1 });
      }
    }
    const orderIndex = new Map(PRIORITY_BRAND_ORDER.map((id, i) => [id, i]));
    return Array.from(map.values()).sort((a, b) => {
      const ia = orderIndex.has(a.id) ? orderIndex.get(a.id)! : 999;
      const ib = orderIndex.has(b.id) ? orderIndex.get(b.id)! : 999;
      if (ia !== ib) return ia - ib;
      return b.count - a.count;
    });
  }, [shades]);

  const baseMatchingShades = useMemo(() => {
    const q = search.trim().toLowerCase();
    return shades.filter((s) => {
      if (selectedBrand !== 'all' && s.brandId !== selectedBrand) return false;
      if (quickTab === 'iconic' && !s.isIconic) return false;
      if (quickTab === 'favorites' && !favorites.has(s.id)) return false;
      if (
        filterByUndertone &&
        skinDiagnosis &&
        !s.recommendedUndertones.includes(skinDiagnosis.undertone)
      ) {
        return false;
      }
      if (q) {
        const hay = `${s.brandName} ${s.brandEn} ${s.series} ${s.code} ${s.name}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [shades, selectedBrand, quickTab, favorites, filterByUndertone, skinDiagnosis, search]);

  const familyCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const key of Object.keys(familyMeta)) {
      counts[key] = 0;
    }
    for (const s of baseMatchingShades) {
      if (selectedFinish !== 'all' && s.finish !== selectedFinish) continue;
      counts[s.colorFamily] = (counts[s.colorFamily] || 0) + 1;
    }
    return counts;
  }, [baseMatchingShades, selectedFinish, familyMeta]);

  const finishCounts = useMemo(() => {
    const counts: Record<FinishType, number> = {
      matte: 0,
      velvet: 0,
      satin: 0,
      gloss: 0,
      sheer: 0,
      shimmer: 0
    };
    for (const s of baseMatchingShades) {
      if (selectedFamily !== 'all' && s.colorFamily !== selectedFamily) continue;
      counts[s.finish]++;
    }
    return counts;
  }, [baseMatchingShades, selectedFamily]);

  const filteredShades = useMemo(() => {
    return baseMatchingShades.filter((s) => {
      if (selectedFamily !== 'all' && s.colorFamily !== selectedFamily) return false;
      if (selectedFinish !== 'all' && s.finish !== selectedFinish) return false;
      return true;
    });
  }, [baseMatchingShades, selectedFamily, selectedFinish]);

  const fallbackRecommendations = useMemo(() => {
    if (filteredShades.length > 0 || shades.length === 0) return [];
    const targetHex =
      selectedFamily !== 'all' && familyMeta[selectedFamily]
        ? familyMeta[selectedFamily].swatch
        : shades[0].hex;
    const targetRgb = hexToRgb(targetHex);
    const targetLab = rgbToLab(targetRgb.r, targetRgb.g, targetRgb.b);

    const sameBrandPool =
      selectedBrand !== 'all' ? shades.filter((s) => s.brandId === selectedBrand) : shades;

    const rankedBrand = [...sameBrandPool]
      .sort((a, b) => {
        const ra = hexToRgb(a.hex);
        const rb = hexToRgb(b.hex);
        return (
          deltaE76(rgbToLab(ra.r, ra.g, ra.b), targetLab) -
          deltaE76(rgbToLab(rb.r, rb.g, rb.b), targetLab)
        );
      })
      .slice(0, 6);

    const crossBrand =
      selectedBrand !== 'all'
        ? shades
            .filter((s) => {
              if (s.brandId === selectedBrand) return false;
              if (selectedFamily !== 'all' && s.colorFamily !== selectedFamily) return false;
              if (selectedFinish !== 'all' && s.finish !== selectedFinish) return false;
              return true;
            })
            .sort((a, b) => Number(b.isIconic) - Number(a.isIconic))
            .slice(0, 6)
        : [];

    const seen = new Set<string>();
    const combined: CosmeticProductShade[] = [];
    for (const s of [...rankedBrand, ...crossBrand]) {
      if (!seen.has(s.id)) {
        seen.add(s.id);
        combined.push(s);
      }
    }
    return combined;
  }, [filteredShades.length, shades, selectedBrand, selectedFamily, selectedFinish, familyMeta]);

  const effectiveShades = useMemo(() => {
    if (selectedBrand !== 'all' || search.trim().length > 0) {
      return filteredShades;
    }
    return filteredShades.slice(0, visibleLimit);
  }, [filteredShades, selectedBrand, search, visibleLimit]);

  const hasMoreShades = effectiveShades.length < filteredShades.length;

  const groupedSeries = useMemo(() => {
    const groups = new Map<
      string,
      { title: string; brandName: string; items: CosmeticProductShade[] }
    >();
    for (const s of effectiveShades) {
      const key = `${s.brandId}::${s.series}`;
      let g = groups.get(key);
      if (!g) {
        g = { title: s.series, brandName: s.brandName, items: [] };
        groups.set(key, g);
      }
      g.items.push(s);
    }
    return Array.from(groups.values());
  }, [effectiveShades]);

  const handleResetFilters = () => {
    setSearch('');
    setSelectedBrand('all');
    setSelectedFamily('all');
    setSelectedFinish('all');
    setQuickTab('all');
    if (filterByUndertone) onToggleUndertoneFilter();
  };

  const activeCategoryShade = activeShades[activeCategory] || null;

  // Dynamic Vertical Slider props per active cosmetic category
  const getVerticalSliderConfig = () => {
    if (activeCategory === 'lipstick') {
      const preset = FINISH_PRESETS[makeupConfig.lipstick.finish];
      const effectiveGloss =
        makeupConfig.lipstick.glossOverride >= 0
          ? makeupConfig.lipstick.glossOverride
          : preset.glossStrength;
      if (lipSliderMode === 'gloss') {
        return {
          value: effectiveGloss,
          min: 0,
          max: 1,
          topLabel: '强光',
          bottomLabel: '哑光',
          accentColor: makeupConfig.lipstick.hex,
          onChange: (v: number) => onChangeLipstick({ glossOverride: v })
        };
      }
      if (lipSliderMode === 'crease') {
        return {
          value: makeupConfig.lipstick.creaseRetention,
          min: 0,
          max: 1,
          topLabel: '真实',
          bottomLabel: '柔滑',
          accentColor: makeupConfig.lipstick.hex,
          onChange: (v: number) => onChangeLipstick({ creaseRetention: v })
        };
      }
      return {
        value: makeupConfig.lipstick.intensity,
        min: 0.15,
        max: 1,
        topLabel: '厚涂',
        bottomLabel: '薄涂',
        accentColor: makeupConfig.lipstick.hex,
        onChange: (v: number) => onChangeLipstick({ intensity: v })
      };
    }

    if (activeCategory === 'blush') {
      return {
        value: makeupConfig.blush.intensity,
        min: 0.1,
        max: 1,
        topLabel: '浓郁',
        bottomLabel: '清淡',
        accentColor: makeupConfig.blush.hex,
        onChange: (v: number) => onChangeBlush({ intensity: v })
      };
    }

    if (activeCategory === 'eyeshadow') {
      return {
        value: makeupConfig.eyeshadow.intensity,
        min: 0.1,
        max: 1,
        topLabel: '深邃',
        bottomLabel: '打底',
        accentColor: makeupConfig.eyeshadow.hex,
        onChange: (v: number) => onChangeEyeshadow({ intensity: v })
      };
    }

    if (activeCategory === 'brow') {
      return {
        value: makeupConfig.brow.intensity,
        min: 0.1,
        max: 1,
        topLabel: '浓眉',
        bottomLabel: '自然',
        accentColor: makeupConfig.brow.hex,
        onChange: (v: number) => onChangeBrow({ intensity: v })
      };
    }

    // Foundation
    if (foundSliderMode === 'smoothing') {
      return {
        value: makeupConfig.foundation.smoothing,
        min: 0,
        max: 1,
        topLabel: '柔焦',
        bottomLabel: '原生',
        accentColor: '#C59A84',
        onChange: (v: number) => onChangeFoundation({ smoothing: v })
      };
    }
    return {
      value: makeupConfig.foundation.intensity,
      min: 0.1,
      max: 0.9,
      topLabel: '遮瑕',
      bottomLabel: '轻薄',
      accentColor: '#C59A84',
      onChange: (v: number) => onChangeFoundation({ intensity: v })
    };
  };

  const sliderProps = getVerticalSliderConfig();
  const activeCatMeta = COSMETIC_CATEGORIES.find((c) => c.id === activeCategory)!;
  const sheetPct = mobileSheetPct ?? 52;
  const activePreset = sheetPct <= 25 ? 17 : sheetPct >= 66 ? 80 : 52;

  return (
    <div className="flex h-full min-h-0 flex-col rounded-2xl border border-[#E7E0D9] bg-white shadow-xs overflow-hidden">
      {/* Mobile Draggable Sheet Handle + Size Presets + Floating Adjust Toggle */}
      <div
        data-testid="mobile-sheet-handle"
        onPointerDown={onMobileSheetDragStart}
        onPointerMove={onMobileSheetDragMove}
        onPointerUp={onMobileSheetDragEnd}
        onPointerCancel={onMobileSheetDragEnd}
        className="lg:hidden shrink-0 touch-none select-none cursor-ns-resize border-b border-[#E7E0D9] bg-[#F7F4F0] px-2.5 pt-1.5 pb-1.5 flex flex-col items-center gap-1"
      >
        <div className="flex items-center justify-center gap-1 text-[#7D706C]">
          <span className="h-1 w-10 rounded-full bg-[#CFC0BA]" />
        </div>
        <div className="w-full flex items-center justify-between gap-1.5">
          <div className="inline-flex items-center gap-1 text-[10px] text-[#6E625E] font-medium">
            <GripHorizontal className="h-3.5 w-3.5 text-[#8C1D35]" />
            <span>上下拖动选色区</span>
          </div>

          <div
            className="flex items-center gap-1"
            onPointerDown={(e) => e.stopPropagation()}
          >
            {(
              [
                { pct: 17, label: '看大图' },
                { pct: 52, label: '适中' },
                { pct: 80, label: '展开' }
              ] as const
            ).map((preset) => (
              <button
                key={preset.pct}
                type="button"
                data-testid={`sheet-preset-${preset.pct}`}
                onClick={() => onMobileSheetPreset?.(preset.pct)}
                className={`rounded-md px-1.5 py-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
                  activePreset === preset.pct
                    ? 'bg-[#1A1615] text-white'
                    : 'bg-white border border-[#E7E0D9] text-[#5C514E] hover:text-[#1A1615]'
                }`}
              >
                {preset.label}
              </button>
            ))}

            <button
              type="button"
              data-testid="toggle-floating-adjust"
              onClick={() => setFloatingAdjustOpen((v) => !v)}
              className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
                floatingAdjustOpen
                  ? 'bg-[#8C1D35] text-white'
                  : 'bg-white border border-[#E7E0D9] text-[#8C1D35] hover:bg-[#FFF5F6]'
              }`}
            >
              <SlidersHorizontal className="h-2.5 w-2.5" />
              <span>浮动调妆</span>
            </button>
          </div>
        </div>
      </div>

      {/* Top Category Switcher (Full Edition) or Pure Lipstick Header (Initial Edition) */}
      <div className="flex items-center justify-between gap-2 border-b border-[#E7E0D9] bg-[#F7F4F0] px-2.5 sm:px-3 py-2 shrink-0">
        {IS_LIP_ONLY_EDITION ? (
          <div
            data-testid="lip-only-panel-header"
            className="flex items-center gap-2 min-w-0"
          >
            <span className="inline-flex h-2.5 w-2.5 shrink-0 rounded-full bg-[#8C1D35]" />
            <span className="truncate text-xs font-semibold text-[#1A1615]">
              口红试色专版 · 全品牌全球色号
            </span>
          </div>
        ) : (
          <div
            data-testid="category-tab-grid"
            className="grid grid-cols-5 gap-1 flex-1 min-w-0"
          >
            {COSMETIC_CATEGORIES.map((cat) => {
              const isCurrent = cat.id === activeCategory;
              const appliedShade = activeShades[cat.id];
              return (
                <button
                  key={cat.id}
                  type="button"
                  data-testid={`category-tab-${cat.id}`}
                  onClick={() => {
                    onChangeCategory(cat.id);
                    if (isMobileSheetCollapsed) {
                      onMobileSheetPreset?.(56);
                    }
                  }}
                  className={`relative flex items-center justify-center gap-1 rounded-xl px-1 sm:px-2 py-1.5 text-[11px] sm:text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    isCurrent
                      ? 'bg-[#1A1615] text-white shadow-xs'
                      : 'bg-white/75 text-[#6E625E] hover:bg-white hover:text-[#1A1615]'
                  }`}
                >
                  {appliedShade && (
                    <span
                      className="h-2 w-2 shrink-0 rounded-full ring-1 ring-white/80"
                      style={{ backgroundColor: appliedShade.hex }}
                    />
                  )}
                  <span>{cat.shortLabelZh}</span>
                </button>
              );
            })}
          </div>
        )}

        <button
          type="button"
          data-testid="toggle-custom-picker"
          title="自由调色"
          onClick={() => setShowCustomPicker((v) => !v)}
          className={`shrink-0 inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
            showCustomPicker
              ? 'bg-[#8C1D35] text-white'
              : 'border border-[#E7E0D9] bg-white text-[#4E4441] hover:border-[#8C1D35]/50'
          }`}
        >
          <Palette className="h-3.5 w-3.5" />
          <span className={IS_LIP_ONLY_EDITION ? 'inline' : 'hidden xl:inline'}>调色</span>
        </button>
      </div>

      {/* Optional Custom Free Color Picker */}
      {showCustomPicker && (
        <div
          className={`${
            isMobileSheetCollapsed ? 'hidden lg:flex' : 'flex'
          } shrink-0 border-b border-[#EAE2DD] bg-[#FFF8F7] px-3 sm:px-4 py-2 flex-wrap items-center justify-between gap-2`}
        >
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={customHex}
              onChange={(e) => {
                const next = e.target.value.toUpperCase();
                setCustomHex(next);
                onApplyCustomShade(next, customFinish);
              }}
              className="h-7 w-9 rounded cursor-pointer border border-[#EAE2DD] bg-white p-0.5"
            />
            <input
              type="text"
              value={customHex}
              onChange={(e) => {
                const v = e.target.value.toUpperCase();
                setCustomHex(v);
                if (/^#[0-9A-F]{6}$/.test(v)) {
                  onApplyCustomShade(v, customFinish);
                }
              }}
              className="w-20 rounded-lg border border-[#EAE2DD] bg-white px-2 py-1 text-xs font-mono text-[#1C1817]"
            />
            <select
              value={customFinish}
              onChange={(e) => {
                const fin = e.target.value as FinishType;
                setCustomFinish(fin);
                onApplyCustomShade(customHex, fin);
              }}
              className="rounded-lg border border-[#EAE2DD] bg-white px-2 py-1 text-xs text-[#1C1817]"
            >
              {(Object.keys(FINISH_PRESETS) as FinishType[]).map((f) => (
                <option key={f} value={f}>
                  {FINISH_PRESETS[f].labelZh}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            data-testid="apply-custom-color-btn"
            onClick={() => onApplyCustomShade(customHex, customFinish)}
            className="rounded-lg bg-[#9E2A3B] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#821E2D] cursor-pointer"
          >
            试色{activeCatMeta.shortLabelZh}
          </button>
        </div>
      )}

      {/* Compact Search + Quick Tabs Bar */}
      <div
        className={`${
          isMobileSheetCollapsed ? 'hidden lg:block' : 'block'
        } shrink-0 border-b border-[#F4EEEC] px-3 py-2 space-y-1.5`}
      >
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#756863]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`搜索 ${brands.length} 个品牌 / ${shades.length} 款${activeCatMeta.shortLabelZh}色号`}
            className="w-full rounded-xl border border-[#EAE2DD] bg-[#FAF7F5] pl-8 pr-8 py-1.5 text-xs text-[#1A1615] placeholder:text-[#756863] focus:border-[#8C1D35] focus:bg-white focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#A69A96] hover:text-[#1C1817]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-1.5 flex-wrap">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setQuickTab('all')}
              className={`rounded-lg px-2 py-0.5 text-[11px] font-medium transition-colors ${
                quickTab === 'all'
                  ? 'bg-[#1C1817] text-white'
                  : 'bg-[#F6F1EE] text-[#6E625F] hover:text-[#1C1817]'
              }`}
            >
              全部 ({shades.length})
            </button>
            <button
              type="button"
              onClick={() => setQuickTab('iconic')}
              className={`rounded-lg px-2 py-0.5 text-[11px] font-medium transition-colors ${
                quickTab === 'iconic'
                  ? 'bg-[#9E2A3B] text-white'
                  : 'bg-[#F6F1EE] text-[#6E625F] hover:text-[#1C1817]'
              }`}
            >
              经典爆款
            </button>
            <button
              type="button"
              onClick={() => setQuickTab('favorites')}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-medium transition-colors ${
                quickTab === 'favorites'
                  ? 'bg-[#9E2A3B] text-white'
                  : 'bg-[#F6F1EE] text-[#6E625F] hover:text-[#1C1817]'
              }`}
            >
              <Heart className="h-3 w-3" />
              收藏 ({favorites.size})
            </button>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              data-testid="toggle-mobile-brands"
              onClick={() => setShowMobileBrands((v) => !v)}
              className={`sm:hidden rounded-lg px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                showMobileBrands
                  ? 'bg-[#F6F1EE] text-[#4E4441]'
                  : 'bg-[#1C1817] text-white'
              }`}
            >
              {showMobileBrands ? '收起品牌' : '品牌栏'}
            </button>
            {skinDiagnosis && (
              <button
                type="button"
                onClick={onToggleUndertoneFilter}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-medium transition-colors ${
                  filterByUndertone
                    ? 'bg-amber-600 text-white'
                    : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                }`}
              >
                <Sparkles className="h-3 w-3" />
                {filterByUndertone ? '契合肤色 ✓' : '肤色匹配'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 3-Column Vertical Studio Body */}
      <div
        className={`${
          isMobileSheetCollapsed ? 'hidden lg:flex' : 'flex'
        } flex-1 min-h-0 flex-row overflow-hidden`}
      >
        {/* LEFT VERTICAL RAIL: Category Color Family + Finish + Vertical Brand List */}
        <aside
          data-testid="vertical-selection-rail"
          className={`${
            showMobileBrands ? 'flex' : 'hidden sm:flex'
          } w-[108px] sm:w-[144px] shrink-0 border-r border-[#E7E0D9] bg-[#F7F4F0] flex-col min-h-0 overflow-y-auto studio-scroll`}
        >
          <div className="border-b border-[#EAE2DD]">
            <button
              type="button"
              onClick={() => setShowFamilyRail((v) => !v)}
              className="w-full flex items-center justify-between px-2.5 py-2 text-[11px] font-bold text-[#4E4441] hover:bg-white/60"
            >
              <span>色系筛选</span>
              {showFamilyRail ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
            </button>
            {showFamilyRail && (
              <div className="px-1.5 pb-2 space-y-0.5">
                <button
                  type="button"
                  onClick={() => setSelectedFamily('all')}
                  className={`w-full flex items-center justify-between rounded-lg px-2 py-1 text-[11px] text-left transition-colors ${
                    selectedFamily === 'all'
                      ? 'bg-[#1C1817] text-white font-medium'
                      : 'text-[#4E4441] hover:bg-white'
                  }`}
                >
                  <span>全色系</span>
                </button>
                {Object.entries(familyMeta).map(([famKey, meta]) => {
                  const active = selectedFamily === famKey;
                  const count = familyCounts[famKey] || 0;
                  return (
                    <button
                      key={famKey}
                      type="button"
                      data-testid={`family-chip-${famKey}`}
                      onClick={() => setSelectedFamily(active ? 'all' : famKey)}
                      className={`w-full flex items-center justify-between gap-1 rounded-lg px-2 py-1 text-[11px] text-left transition-colors ${
                        active
                          ? 'bg-[#1C1817] text-white font-medium'
                          : count === 0
                          ? 'text-[#B4A9A6] hover:bg-white/70'
                          : 'text-[#4E4441] hover:bg-white'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full border border-black/10"
                          style={{ backgroundColor: meta.swatch }}
                        />
                        <span className="truncate">{meta.labelZh}</span>
                      </span>
                      <span className="text-[9px] opacity-70 tabular-nums shrink-0">{count}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="border-b border-[#EAE2DD]">
            <button
              type="button"
              onClick={() => setShowFinishRail((v) => !v)}
              className="w-full flex items-center justify-between px-2.5 py-2 text-[11px] font-bold text-[#4E4441] hover:bg-white/60"
            >
              <span>质地筛选</span>
              {showFinishRail ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
            </button>
            {showFinishRail && (
              <div className="px-1.5 pb-2 space-y-0.5">
                <button
                  type="button"
                  onClick={() => setSelectedFinish('all')}
                  className={`w-full flex items-center justify-between rounded-lg px-2 py-1 text-[11px] text-left transition-colors ${
                    selectedFinish === 'all'
                      ? 'bg-[#9E2A3B] text-white font-medium'
                      : 'text-[#4E4441] hover:bg-white'
                  }`}
                >
                  <span>全部质地</span>
                </button>
                {(Object.keys(FINISH_PRESETS) as FinishType[]).map((fin) => {
                  const active = selectedFinish === fin;
                  const count = finishCounts[fin];
                  return (
                    <button
                      key={fin}
                      type="button"
                      onClick={() => setSelectedFinish(active ? 'all' : fin)}
                      className={`w-full flex items-center justify-between gap-1 rounded-lg px-2 py-1 text-[11px] text-left transition-colors ${
                        active
                          ? 'bg-[#9E2A3B] text-white font-medium'
                          : count === 0
                          ? 'text-[#B4A9A6] hover:bg-white/70'
                          : 'text-[#4E4441] hover:bg-white'
                      }`}
                    >
                      <span className="truncate">{FINISH_PRESETS[fin].labelZh}</span>
                      <span className="text-[9px] opacity-70 tabular-nums shrink-0">{count}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Vertical Brand List */}
          <div className="px-2.5 pt-2 pb-1 text-[10px] font-bold tracking-wider text-[#6E625E]">
            品牌 ({brands.length})
          </div>
          <div className="px-1.5 pb-3 space-y-0.5">
            <button
              type="button"
              onClick={() => setSelectedBrand('all')}
              className={`relative w-full flex items-center justify-between rounded-lg border px-2 py-1.5 text-[11px] text-left transition-colors ${
                selectedBrand === 'all'
                  ? 'border-[#8C1D35]/35 bg-white text-[#8C1D35] font-bold shadow-xs'
                  : 'border-transparent text-[#4E4441] hover:bg-white/80'
              }`}
            >
              <span className="truncate">全部品牌</span>
              <span className="text-[9px] opacity-75 tabular-nums">{shades.length}</span>
            </button>
            {brands.map((b) => {
              const active = selectedBrand === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  data-testid={`brand-tab-${b.id}`}
                  onClick={() => setSelectedBrand(b.id)}
                  className={`relative w-full flex items-center justify-between gap-1 rounded-lg border px-2 py-1.5 text-[11px] text-left transition-colors ${
                    active
                      ? 'border-[#8C1D35]/35 bg-white text-[#8C1D35] font-bold shadow-xs'
                      : 'border-transparent text-[#4E4441] hover:bg-white/80'
                  }`}
                >
                  <span className="truncate">{b.name}</span>
                  <span className="text-[9px] opacity-75 tabular-nums shrink-0">{b.count}</span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* CENTER VERTICAL SWATCH GRID */}
        <div className="flex-1 min-w-0 min-h-0 overflow-y-auto px-2.5 sm:px-3 py-2.5 space-y-3.5 studio-scroll">
          {isLoadingCatalog ? (
            <div className="flex h-full items-center justify-center py-12">
              <div className="text-center space-y-2">
                <div className="mx-auto h-7 w-7 rounded-full border-2 border-[#EAE2DD] border-t-[#9E2A3B] animate-spin" />
                <p className="text-xs text-[#6E625F]">正在加载 {activeCatMeta.labelZh} 全球色号库...</p>
              </div>
            </div>
          ) : groupedSeries.length === 0 ? (
            <div className="space-y-3" data-testid="smart-fallback-box">
              <div className="rounded-xl border border-[#EAE2DD] bg-[#FAF7F5] p-3 space-y-2">
                <p className="text-[11px] text-[#4E4441] leading-relaxed">
                  当前条件暂无完全匹配色号，已为您智能推荐相近可试色色号：
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  {selectedBrand !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setSelectedBrand('all')}
                      className="rounded-lg border border-[#EAE2DD] bg-white px-2 py-1 text-[11px] font-medium text-[#1C1817] hover:bg-[#F6F1EE]"
                    >
                      放宽至全品牌
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#9E2A3B] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#821E2D]"
                  >
                    <RotateCcw className="h-3 w-3" />
                    重置筛选
                  </button>
                </div>
              </div>

              <div className={`grid ${showMobileBrands ? 'grid-cols-1' : 'grid-cols-2'} sm:grid-cols-2 gap-2`}>
                {fallbackRecommendations.map((shade) => (
                  <ShadeSwatchCard
                    key={shade.id}
                    shade={shade}
                    isSelected={activeCategoryShade?.id === shade.id}
                    isFavorite={favorites.has(shade.id)}
                    isCompared={compareIds.has(shade.id)}
                    isRecommended={Boolean(
                      skinDiagnosis &&
                        shade.recommendedUndertones.includes(skinDiagnosis.undertone)
                    )}
                    onSelect={onSelectShade}
                    onToggleFavorite={onToggleFavorite}
                    onToggleCompare={onToggleCompare}
                  />
                ))}
              </div>
            </div>
          ) : (
            <>
              {groupedSeries.map((group) => (
                <section key={`${group.brandName}-${group.title}`}>
                  <div className="flex items-center justify-between mb-1.5 sticky top-0 bg-white/95 backdrop-blur-xs py-1 z-10">
                    <div className="flex items-center gap-1 min-w-0">
                      <span className="text-[11px] font-bold text-[#9E2A3B] shrink-0">
                        {group.brandName}
                      </span>
                      <span className="text-[11px] text-[#6E625F] truncate">· {group.title}</span>
                    </div>
                    <span className="text-[10px] text-[#A69A96] shrink-0">
                      {group.items.length} 色
                    </span>
                  </div>

                  <div className={`grid ${showMobileBrands ? 'grid-cols-1' : 'grid-cols-2'} sm:grid-cols-2 gap-2`}>
                    {group.items.map((shade) => (
                      <ShadeSwatchCard
                        key={shade.id}
                        shade={shade}
                        isSelected={activeCategoryShade?.id === shade.id}
                        isFavorite={favorites.has(shade.id)}
                        isCompared={compareIds.has(shade.id)}
                        isRecommended={Boolean(
                          skinDiagnosis &&
                            shade.recommendedUndertones.includes(skinDiagnosis.undertone)
                        )}
                        onSelect={onSelectShade}
                        onToggleFavorite={onToggleFavorite}
                        onToggleCompare={onToggleCompare}
                      />
                    ))}
                  </div>
                </section>
              ))}

              {hasMoreShades && (
                <div className="pt-1 pb-3 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setVisibleLimit((n) => n + 150)}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#EAE2DD] bg-[#FAF7F5] px-3.5 py-1.5 text-[11px] font-medium text-[#4E4441] hover:bg-[#F4EEEC] cursor-pointer"
                  >
                    <ChevronDown className="h-3.5 w-3.5" />
                    加载更多 ({filteredShades.length - effectiveShades.length})
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* RIGHT VERTICAL SLIDER RAIL */}
        <aside
          data-testid="vertical-slider-rail"
          className={`${
            floatingAdjustOpen ? 'hidden lg:flex' : 'flex'
          } w-[52px] sm:w-[62px] shrink-0 border-l border-[#E7E0D9] bg-[#F7F4F0] flex-col items-center py-1.5 sm:py-2 px-1 gap-1 sm:gap-2 min-h-0 overflow-y-auto studio-scroll`}
        >
          {/* Category-specific vertical mode buttons */}
          {activeCategory === 'lipstick' && (
            <div className="shrink-0 flex flex-col gap-0.5 sm:gap-1 w-full">
              {(
                [
                  { id: 'intensity', label: '浓淡' },
                  { id: 'gloss', label: '水光' },
                  { id: 'crease', label: '唇纹' }
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setLipSliderMode(m.id)}
                  className={`w-full rounded-md py-0.5 sm:py-1 text-[9px] sm:text-[10px] font-medium transition-colors ${
                    lipSliderMode === m.id
                      ? 'bg-[#1C1817] text-white'
                      : 'bg-white text-[#6E625F] hover:text-[#1C1817]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}

          {activeCategory === 'foundation' && (
            <div className="shrink-0 flex flex-col gap-0.5 sm:gap-1 w-full">
              {(
                [
                  { id: 'intensity', label: '遮瑕' },
                  { id: 'smoothing', label: '柔焦' }
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setFoundSliderMode(m.id)}
                  className={`w-full rounded-md py-0.5 sm:py-1 text-[9px] sm:text-[10px] font-medium transition-colors ${
                    foundSliderMode === m.id
                      ? 'bg-[#1C1817] text-white'
                      : 'bg-white text-[#6E625F] hover:text-[#1C1817]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}

          {(activeCategory === 'blush' ||
            activeCategory === 'eyeshadow' ||
            activeCategory === 'brow') && (
            <span className="shrink-0 rounded-md bg-[#1C1817] px-1.5 py-0.5 text-[9px] font-medium text-white">
              显色
            </span>
          )}

          {/* Tall Vertical Draggable Slider */}
          <div className="flex-1 min-h-[78px] w-full flex items-center justify-center py-0.5 overflow-hidden">
            <VerticalSlider
              value={sliderProps.value}
              min={sliderProps.min}
              max={sliderProps.max}
              topLabel={sliderProps.topLabel}
              bottomLabel={sliderProps.bottomLabel}
              accentColor={activeCategoryShade ? sliderProps.accentColor : '#9E2A3B'}
              disabled={!activeCategoryShade}
              onChange={sliderProps.onChange}
              testId="vertical-lipstick-slider"
            />
          </div>

          {/* Category-specific vertical style buttons */}
          {activeCategory === 'lipstick' && (
            <div className="shrink-0 flex flex-col gap-0.5 sm:gap-1 w-full border-t border-[#EAE2DD] pt-1 sm:pt-1.5">
              {LIP_STYLES.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  disabled={!activeCategoryShade}
                  onClick={() => onChangeLipstick({ applicationStyle: st.id })}
                  className={`w-full rounded-md py-0.5 sm:py-1 text-[9px] sm:text-[10px] font-medium transition-colors disabled:opacity-45 ${
                    makeupConfig.lipstick.applicationStyle === st.id
                      ? 'bg-[#9E2A3B] text-white'
                      : 'bg-white text-[#6E625F] hover:text-[#1C1817]'
                  }`}
                >
                  {st.shortLabel}
                </button>
              ))}
            </div>
          )}

          {activeCategory === 'blush' && (
            <div className="shrink-0 flex flex-col gap-0.5 sm:gap-1 w-full border-t border-[#EAE2DD] pt-1 sm:pt-1.5">
              {BLUSH_STYLES.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  disabled={!activeCategoryShade}
                  onClick={() => onChangeBlush({ style: st.id })}
                  className={`w-full rounded-md py-0.5 sm:py-1 text-[9px] sm:text-[10px] font-medium transition-colors disabled:opacity-45 ${
                    makeupConfig.blush.style === st.id
                      ? 'bg-[#9E2A3B] text-white'
                      : 'bg-white text-[#6E625F] hover:text-[#1C1817]'
                  }`}
                >
                  {st.shortLabel}
                </button>
              ))}
            </div>
          )}

          {activeCategory === 'eyeshadow' && (
            <div className="shrink-0 flex flex-col gap-0.5 sm:gap-1 w-full border-t border-[#EAE2DD] pt-1 sm:pt-1.5">
              {EYESHADOW_STYLES.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  disabled={!activeCategoryShade}
                  onClick={() => onChangeEyeshadow({ style: st.id })}
                  className={`w-full rounded-md py-0.5 sm:py-1 text-[9px] sm:text-[10px] font-medium transition-colors disabled:opacity-45 ${
                    makeupConfig.eyeshadow.style === st.id
                      ? 'bg-[#9E2A3B] text-white'
                      : 'bg-white text-[#6E625F] hover:text-[#1C1817]'
                  }`}
                >
                  {st.shortLabel}
                </button>
              ))}
            </div>
          )}
        </aside>
      </div>

      {/* Compact Fine Tune Footer */}
      <div
        className={`${
          isMobileSheetCollapsed ? 'hidden lg:block' : 'block'
        } pb-[env(safe-area-inset-bottom)] shrink-0`}
      >
        <FineTuneDrawer
          activeCategory={activeCategory}
          activeShades={activeShades}
          makeupConfig={makeupConfig}
          skinDiagnosis={skinDiagnosis}
          onChangeLipstick={onChangeLipstick}
          onResetLipstickOfficial={onResetLipstickOfficial}
          onClearCategory={onClearCategory}
          onClearAllMakeup={onClearAllMakeup}
        />
      </div>

      {/* Freely Movable Floating Application Adjustment Box */}
      {floatingAdjustOpen && (
        <div
          data-testid="floating-adjust-panel"
          style={{ left: floatingPos.x, top: floatingPos.y }}
          className="fixed z-40 w-[236px] select-none rounded-2xl border border-[#EAE2DD] bg-white/95 backdrop-blur-md shadow-xl overflow-hidden"
        >
          <div
            data-testid="floating-adjust-drag-handle"
            onPointerDown={handleFloatingDragStart}
            onPointerMove={handleFloatingDragMove}
            onPointerUp={handleFloatingDragEnd}
            onPointerCancel={handleFloatingDragEnd}
            className="touch-none select-none cursor-move flex items-center justify-between border-b border-[#EAE2DD] bg-[#FAF7F5] px-3 py-2"
          >
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#1C1817]">
              <Move className="h-3.5 w-3.5 text-[#9E2A3B]" />
              <span>拖动移动 · {activeCatMeta.shortLabelZh}涂抹调整</span>
            </span>
            <button
              type="button"
              aria-label="关闭浮动调妆"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => setFloatingAdjustOpen(false)}
              className="rounded-md p-0.5 text-[#6E625F] hover:bg-white hover:text-[#1C1817] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="p-3 space-y-2.5">
            {activeCategory === 'lipstick' && (
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'intensity', label: '浓淡' },
                    { id: 'gloss', label: '水光' },
                    { id: 'crease', label: '唇纹' }
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setLipSliderMode(m.id)}
                    className={`rounded-lg py-1 text-[10px] font-medium transition-colors cursor-pointer ${
                      lipSliderMode === m.id
                        ? 'bg-[#1C1817] text-white'
                        : 'bg-[#FAF7F5] text-[#6E625F] hover:text-[#1C1817]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            )}

            {activeCategory === 'foundation' && (
              <div className="grid grid-cols-2 gap-1">
                {(
                  [
                    { id: 'intensity', label: '遮瑕' },
                    { id: 'smoothing', label: '柔焦' }
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setFoundSliderMode(m.id)}
                    className={`rounded-lg py-1 text-[10px] font-medium transition-colors cursor-pointer ${
                      foundSliderMode === m.id
                        ? 'bg-[#1C1817] text-white'
                        : 'bg-[#FAF7F5] text-[#6E625F] hover:text-[#1C1817]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            )}

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-[#4E4441]">
                  {sliderProps.bottomLabel} ↔ {sliderProps.topLabel}
                </span>
                <span className="font-bold tabular-nums text-[#1C1817]">
                  {Math.round(sliderProps.value * 100)}%
                </span>
              </div>
              <input
                type="range"
                data-testid="floating-adjust-range"
                min={sliderProps.min}
                max={sliderProps.max}
                step={0.01}
                disabled={!activeCategoryShade}
                value={sliderProps.value}
                onChange={(e) => sliderProps.onChange(Number(e.target.value))}
                style={{ accentColor: activeCategoryShade ? sliderProps.accentColor : '#9E2A3B' }}
                className="w-full h-2 rounded-lg cursor-pointer disabled:opacity-45"
              />
            </div>

            {activeCategory === 'lipstick' && (
              <div className="grid grid-cols-3 gap-1 pt-1 border-t border-[#F4EEEC]">
                {LIP_STYLES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    disabled={!activeCategoryShade}
                    onClick={() => onChangeLipstick({ applicationStyle: st.id })}
                    className={`rounded-lg py-1 text-[10px] font-medium transition-colors disabled:opacity-45 cursor-pointer ${
                      makeupConfig.lipstick.applicationStyle === st.id
                        ? 'bg-[#9E2A3B] text-white'
                        : 'bg-[#FAF7F5] text-[#6E625F] hover:text-[#1C1817]'
                    }`}
                  >
                    {st.shortLabel}
                  </button>
                ))}
              </div>
            )}

            {activeCategory === 'blush' && (
              <div className="grid grid-cols-3 gap-1 pt-1 border-t border-[#F4EEEC]">
                {BLUSH_STYLES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    disabled={!activeCategoryShade}
                    onClick={() => onChangeBlush({ style: st.id })}
                    className={`rounded-lg py-1 text-[10px] font-medium transition-colors disabled:opacity-45 cursor-pointer ${
                      makeupConfig.blush.style === st.id
                        ? 'bg-[#9E2A3B] text-white'
                        : 'bg-[#FAF7F5] text-[#6E625F] hover:text-[#1C1817]'
                    }`}
                  >
                    {st.shortLabel}
                  </button>
                ))}
              </div>
            )}

            {activeCategory === 'eyeshadow' && (
              <div className="grid grid-cols-3 gap-1 pt-1 border-t border-[#F4EEEC]">
                {EYESHADOW_STYLES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    disabled={!activeCategoryShade}
                    onClick={() => onChangeEyeshadow({ style: st.id })}
                    className={`rounded-lg py-1 text-[10px] font-medium transition-colors disabled:opacity-45 cursor-pointer ${
                      makeupConfig.eyeshadow.style === st.id
                        ? 'bg-[#9E2A3B] text-white'
                        : 'bg-[#FAF7F5] text-[#6E625F] hover:text-[#1C1817]'
                    }`}
                  >
                    {st.shortLabel}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

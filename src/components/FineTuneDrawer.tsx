import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Eraser, RotateCcw, Sparkles, X } from 'lucide-react';
import { IS_LIP_ONLY_EDITION } from '../config/edition';
import { FINISH_PRESETS, type FinishType, type SkinDiagnosis } from '../engine/colorScience';
import {
  COSMETIC_CATEGORIES,
  type CosmeticCategory,
  type CosmeticProductShade,
  type FullFaceMakeupConfig
} from '../engine/CosmeticRegistry';

interface FineTuneDrawerProps {
  activeCategory: CosmeticCategory;
  activeShades: Partial<Record<CosmeticCategory, CosmeticProductShade>>;
  makeupConfig: FullFaceMakeupConfig;
  skinDiagnosis: SkinDiagnosis | null;
  onChangeLipstick: (patch: Partial<FullFaceMakeupConfig['lipstick']>) => void;
  onResetLipstickOfficial: () => void;
  onClearCategory: (cat: CosmeticCategory) => void;
  onClearAllMakeup: () => void;
}

const FINISH_LIST: FinishType[] = ['matte', 'velvet', 'satin', 'gloss', 'sheer', 'shimmer'];

export const FineTuneDrawer: React.FC<FineTuneDrawerProps> = ({
  activeCategory,
  activeShades,
  makeupConfig,
  skinDiagnosis,
  onChangeLipstick,
  onResetLipstickOfficial,
  onClearCategory,
  onClearAllMakeup
}) => {
  const [showAdvanced, setShowAdvanced] = useState(false);

  const currentShade = activeShades[activeCategory] || null;
  const activeCategoryEntries = COSMETIC_CATEGORIES.filter((c) => Boolean(activeShades[c.id]));

  if (!currentShade && activeCategoryEntries.length === 0) {
    return (
      <div className="border-t border-[#E7E0D9] bg-[#F7F4F0] px-3 sm:px-4 py-2 text-[11px] text-[#6E625E] flex items-center justify-between">
        <span>
          {IS_LIP_ONLY_EDITION
            ? '全品牌全球口红色号 · 右侧竖向滑杆实时调节浓淡 / 水光 / 唇纹'
            : '支持口红、腮红、眼影、眉妆、底妆五层叠加试妆 · 右侧竖向滑杆实时调节浓淡'}
        </span>
      </div>
    );
  }

  const activeHex =
    activeCategory === 'lipstick'
      ? makeupConfig.lipstick.hex
      : currentShade?.hex || '#9E2A3B';

  const officialFinish = currentShade ? FINISH_PRESETS[currentShade.finish] : null;
  const isUndertoneMatch =
    currentShade &&
    skinDiagnosis &&
    currentShade.recommendedUndertones.includes(skinDiagnosis.undertone);

  return (
    <div className="border-t border-[#E7E0D9] bg-white px-3 py-2 sm:px-4 sm:py-2.5 shadow-[0_-4px_16px_rgba(26,22,21,0.03)] space-y-1.5">
      {/* Applied Full-Face Look Strip when multiple layers are active */}
      {!IS_LIP_ONLY_EDITION && activeCategoryEntries.length > 0 && (
        <div className="flex items-center justify-between gap-2 overflow-x-auto pb-0.5">
          <div className="flex items-center gap-1 overflow-x-auto">
            {activeCategoryEntries.map((cat) => {
              const s = activeShades[cat.id]!;
              return (
                <span
                  key={cat.id}
                  className="shrink-0 inline-flex items-center gap-1 rounded-full border border-[#EAE2DD] bg-[#FAF7F5] pl-1.5 pr-1 py-0.5 text-[10px] text-[#4E4441]"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-black/15"
                    style={{ backgroundColor: s.hex }}
                  />
                  <span className="font-medium">{cat.shortLabelZh}</span>
                  <button
                    type="button"
                    title={`卸除${cat.shortLabelZh}`}
                    onClick={() => onClearCategory(cat.id)}
                    className="rounded-full p-0.5 text-[#8C7F7B] hover:text-[#9E2A3B]"
                  >
                    <X className="h-2.5 w-2.5" />
                  </button>
                </span>
              );
            })}
          </div>
          {activeCategoryEntries.length > 1 && (
            <button
              type="button"
              onClick={onClearAllMakeup}
              className="shrink-0 text-[10px] font-medium text-[#9E2A3B] hover:underline"
            >
              卸除全妆
            </button>
          )}
        </div>
      )}

      {/* Active Category Shade Summary */}
      {currentShade && (
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="h-7 w-7 sm:h-8 sm:w-8 shrink-0 rounded-lg border border-black/10 shadow-sm"
              style={{ backgroundColor: activeHex }}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-bold text-[#1C1817]">
                  {currentShade.brandEn} #{currentShade.code}
                </span>
                <span className="text-xs font-medium text-[#4E4441] truncate">
                  {currentShade.name}
                </span>
                {isUndertoneMatch && (
                  <span className="hidden sm:inline-flex items-center gap-0.5 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                    <Sparkles className="h-2.5 w-2.5" /> 契合肤色
                  </span>
                )}
              </div>
              <p className="hidden sm:block text-[10px] text-[#6E625F] truncate">
                {currentShade.series}
                {officialFinish ? ` · ${officialFinish.labelZh}` : ''} ({currentShade.hex})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {activeCategory === 'lipstick' && (
              <>
                <button
                  type="button"
                  onClick={() => setShowAdvanced((v) => !v)}
                  className="inline-flex items-center gap-0.5 rounded-lg border border-[#EAE2DD] px-2 py-1 text-[11px] font-medium text-[#4E4441] hover:bg-[#FAF7F5]"
                >
                  质地/光学
                  {showAdvanced ? (
                    <ChevronDown className="h-3 w-3" />
                  ) : (
                    <ChevronUp className="h-3 w-3" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={onResetLipstickOfficial}
                  title="恢复该色号官方默认质感"
                  className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-[#EAE2DD] px-2 py-1 text-[11px] text-[#4E4441] hover:bg-[#FAF7F5]"
                >
                  <RotateCcw className="h-3 w-3" />
                  复原
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => onClearCategory(activeCategory)}
              title="卸除当前品类"
              className="inline-flex items-center gap-1 rounded-lg border border-[#EAE2DD] px-2 py-1 text-[11px] text-[#9E2A3B] hover:bg-[#FFF5F5]"
            >
              <Eraser className="h-3 w-3" />
              <span className="hidden sm:inline">卸除</span>
            </button>
          </div>
        </div>
      )}

      {/* Expandable Lipstick Finish Switcher + Feathering / Ambient Match */}
      {activeCategory === 'lipstick' && currentShade && showAdvanced && (
        <div className="mt-2 pt-2 border-t border-[#F4EEEC] space-y-2">
          <div className="flex items-center gap-1 overflow-x-auto py-0.5">
            {FINISH_LIST.map((f) => {
              const p = FINISH_PRESETS[f];
              const active = makeupConfig.lipstick.finish === f;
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
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] transition-colors ${
                    active
                      ? 'bg-[#1C1817] text-white font-medium'
                      : 'bg-[#F6F1EE] text-[#6E625F] hover:bg-[#EAE2DD]'
                  }`}
                >
                  {p.labelZh}
                  {f === currentShade.finish ? ' · 原版' : ''}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-x-4 text-[11px]">
            <label className="flex flex-col gap-1">
              <div className="flex justify-between text-[#6E625F]">
                <span>边缘柔焦羽化</span>
                <span className="tabular-nums text-[#1C1817]">
                  {Math.round(makeupConfig.lipstick.feathering * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={makeupConfig.lipstick.feathering}
                onChange={(e) => onChangeLipstick({ feathering: parseFloat(e.target.value) })}
                className="atelier-slider"
              />
            </label>

            <label className="flex flex-col gap-1">
              <div className="flex justify-between text-[#6E625F]">
                <span>环境光色温融合</span>
                <span className="tabular-nums text-[#1C1817]">
                  {Math.round(makeupConfig.lipstick.ambientMatch * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={makeupConfig.lipstick.ambientMatch}
                onChange={(e) => onChangeLipstick({ ambientMatch: parseFloat(e.target.value) })}
                className="atelier-slider"
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
};

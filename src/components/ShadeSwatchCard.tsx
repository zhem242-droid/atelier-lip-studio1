import React from 'react';
import { Heart, Plus, Check } from 'lucide-react';
import { FINISH_PRESETS } from '../engine/colorScience';
import type { LipstickShade } from '../engine/CosmeticRegistry';

interface ShadeSwatchCardProps {
  shade: LipstickShade;
  isSelected: boolean;
  isFavorite: boolean;
  isCompared: boolean;
  isRecommended: boolean;
  onSelect: (shade: LipstickShade) => void;
  onToggleFavorite: (shadeId: string) => void;
  onToggleCompare: (shade: LipstickShade) => void;
}

export const ShadeSwatchCard: React.FC<ShadeSwatchCardProps> = ({
  shade,
  isSelected,
  isFavorite,
  isCompared,
  isRecommended,
  onSelect,
  onToggleFavorite,
  onToggleCompare
}) => {
  const finishInfo = FINISH_PRESETS[shade.finish];

  // Tactile visual finish simulation on the lipstick swatch chip
  const getSwatchOverlayStyle = (): React.CSSProperties => {
    switch (shade.finish) {
      case 'gloss':
        return {
          backgroundImage:
            'linear-gradient(125deg, rgba(255,255,255,0.62) 0%, rgba(255,255,255,0.12) 28%, rgba(255,255,255,0) 48%, rgba(0,0,0,0.16) 100%)'
        };
      case 'satin':
        return {
          backgroundImage:
            'linear-gradient(135deg, rgba(255,255,255,0.32) 0%, rgba(255,255,255,0) 55%, rgba(0,0,0,0.14) 100%)'
        };
      case 'sheer':
        return {
          opacity: 0.78,
          backgroundImage:
            'radial-gradient(circle at 30% 25%, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 60%)'
        };
      case 'shimmer':
        return {
          backgroundImage:
            'radial-gradient(circle at 28% 30%, rgba(255,244,214,0.85) 0%, transparent 12%), radial-gradient(circle at 65% 58%, rgba(255,244,214,0.75) 0%, transparent 10%), radial-gradient(circle at 46% 72%, rgba(255,255,255,0.7) 0%, transparent 9%), linear-gradient(135deg, rgba(255,255,255,0.28) 0%, transparent 55%)'
        };
      case 'velvet':
        return {
          backgroundImage:
            'radial-gradient(circle at 50% 45%, rgba(255,255,255,0.12) 0%, rgba(0,0,0,0.18) 100%)'
        };
      case 'matte':
      default:
        return {
          backgroundImage:
            'linear-gradient(180deg, rgba(255,255,255,0.06) 0%, rgba(0,0,0,0.12) 100%)'
        };
    }
  };

  return (
    <div
      onClick={() => onSelect(shade)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(shade);
        }
      }}
      data-testid={`shade-card-${shade.id}`}
      className={`group relative flex flex-col rounded-xl border p-2.5 text-left transition-colors cursor-pointer select-none ${
        isSelected
          ? 'border-[#8C1D35] bg-[#FFF7F8] shadow-xs ring-1 ring-[#8C1D35]/35'
          : 'border-[#E7E0D9] bg-white hover:border-[#C7B8B0] hover:shadow-xs'
      }`}
    >
      {/* Top Swatch Visual */}
      <div className="relative mb-2 flex items-center gap-2">
        <div
          className="relative h-9 w-9 shrink-0 rounded-lg shadow-inner ring-1 ring-black/10 overflow-hidden"
          style={{ backgroundColor: shade.hex }}
        >
          <div className="absolute inset-0 pointer-events-none" style={getSwatchOverlayStyle()} />
          {isSelected && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/15">
              <Check className="h-4 w-4 text-white drop-shadow" />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1 overflow-hidden">
            <span className="truncate min-w-0 text-xs font-semibold text-[#1A1615] tabular-nums">
              #{shade.code}
            </span>
            {shade.isIconic && (
              <span className="shrink-0 rounded-md bg-[#8C1D35]/10 px-1.5 py-0.5 text-[9px] font-semibold text-[#8C1D35] whitespace-nowrap">
                热门
              </span>
            )}
            {isRecommended && (
              <span className="shrink-0 rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-amber-800 whitespace-nowrap">
                显白
              </span>
            )}
          </div>
          <p className="truncate text-[11px] text-[#5C514E] mt-0.5" title={shade.name}>
            {shade.name}
          </p>
        </div>
      </div>

      {/* Bottom Meta & Quick Actions */}
      <div className="flex items-center justify-between gap-1 pt-1.5 border-t border-[#F3EEE9]">
        <span className="inline-flex items-center rounded-md bg-[#F3EEE9] px-1.5 py-0.5 text-[10px] font-medium text-[#6E625E] whitespace-nowrap shrink-0">
          {finishInfo.labelZh}
        </span>

        <div className="flex items-center gap-0.5 shrink-0">
          {(!shade.category || shade.category === 'lipstick') && (
            <button
              type="button"
              title={isCompared ? '移出四色对比' : '加入四色对比'}
              onClick={(e) => {
                e.stopPropagation();
                onToggleCompare(shade);
              }}
              className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap transition-colors ${
                isCompared
                  ? 'bg-[#1C1817] text-white'
                  : 'bg-[#F6F1EE] text-[#6E625F] hover:bg-[#EAE2DD] hover:text-[#1C1817]'
              }`}
            >
              {isCompared ? <Check className="h-2.5 w-2.5" /> : <Plus className="h-2.5 w-2.5" />}
              对比
            </button>
          )}

          <button
            type="button"
            aria-label={isFavorite ? '取消收藏色号' : '收藏色号'}
            title={isFavorite ? '取消收藏' : '收藏色号'}
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(shade.id);
            }}
            className={`rounded p-1 transition-colors ${
              isFavorite ? 'text-[#8C1D35]' : 'text-[#9A8E8A] hover:text-[#8C1D35]'
            }`}
          >
            <Heart className={`h-3.5 w-3.5 ${isFavorite ? 'fill-current' : ''}`} />
          </button>
        </div>
      </div>
    </div>
  );
};

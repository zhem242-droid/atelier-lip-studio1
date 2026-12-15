import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, ImageOff } from 'lucide-react';
import { FINISH_PRESETS, type FinishType } from '../engine/colorScience';
import type {
  CasePalette,
  CaseThemeOverride,
  LipstickCaseShape
} from '../data/lipstickMetadata';
import { getLipstickRealPhotoSlides } from '../data/lipstickPhotoResolver';

interface LipstickCaseVisualProps {
  shadeId: string;
  editionId?: string;
  caseShape: LipstickCaseShape;
  casePalette: CasePalette;
  caseTheme?: CaseThemeOverride;
  hex: string;
  finish: FinishType;
  editionShortTag?: string;
  brandEn: string;
  code: string;
}

function resolveThemedPalette(
  base: CasePalette,
  theme: CaseThemeOverride = 'default'
): CasePalette {
  switch (theme) {
    case 'holiday-gold':
      return {
        ...base,
        capBg: '#D8B15A',
        bodyBg: base.isLiquid ? base.bodyBg : '#C29843',
        accent: '#FFF2C6'
      };
    case 'valentine-pink':
      return {
        ...base,
        capBg: '#E69FB0',
        bodyBg: base.isLiquid ? '#F8E3E8' : '#D47B92',
        accent: '#FFE8EE'
      };
    case 'qixi-leather':
      return {
        ...base,
        capBg: '#6B222C',
        bodyBg: '#4C171E',
        accent: '#E2BA74'
      };
    case 'cny-red':
      return {
        ...base,
        capBg: '#B81823',
        bodyBg: base.isLiquid ? base.bodyBg : '#9A111B',
        accent: '#E8C471'
      };
    case 'classic-old':
      return {
        ...base,
        accent: '#C6BDB4'
      };
    case 'upgraded-new':
    case 'default':
    default:
      return base;
  }
}

export const LipstickCaseVisual: React.FC<LipstickCaseVisualProps> = ({
  shadeId,
  editionId,
  caseShape,
  casePalette,
  caseTheme = 'default',
  hex,
  finish,
  editionShortTag,
  brandEn,
  code
}) => {
  const slides = useMemo(
    () => getLipstickRealPhotoSlides(shadeId, editionId, editionShortTag),
    [shadeId, editionId, editionShortTag]
  );
  const [slideIdx, setSlideIdx] = useState(0);
  const [candIdx, setCandIdx] = useState(0);
  const [failedSlides, setFailedSlides] = useState<Set<number>>(new Set());
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);

  // Reset gallery state whenever shade OR selected edition changes
  useEffect(() => {
    setSlideIdx(0);
    setCandIdx(0);
    setFailedSlides(new Set());
    setLoadedUrl(null);
  }, [shadeId, editionId]);

  const currentSlide = slides[slideIdx] || null;
  const currentUrl = currentSlide?.candidates[candIdx] || null;
  const allRealPhotosFailed =
    slides.length === 0 || failedSlides.size >= slides.length || !currentUrl;

  // Advance to next candidate or next working slide on error/timeout
  const advanceFallback = React.useCallback(() => {
    if (!currentSlide) return;
    if (candIdx + 1 < currentSlide.candidates.length) {
      setCandIdx((c) => c + 1);
      return;
    }
    const nextFailed = new Set(failedSlides);
    nextFailed.add(slideIdx);
    setFailedSlides(nextFailed);

    const nextGood = slides.findIndex((_, i) => !nextFailed.has(i));
    if (nextGood >= 0) {
      setSlideIdx(nextGood);
      setCandIdx(0);
    }
  }, [currentSlide, candIdx, failedSlides, slideIdx, slides]);

  // 5-second timeout guard for slow/blocked remote hosts
  useEffect(() => {
    if (!currentUrl || loadedUrl === currentUrl || allRealPhotosFailed) return;
    const timer = setTimeout(() => {
      advanceFallback();
    }, 5500);
    return () => clearTimeout(timer);
  }, [currentUrl, loadedUrl, allRealPhotosFailed, advanceFallback]);

  const palette = resolveThemedPalette(casePalette, caseTheme);
  const finishInfo = FINISH_PRESETS[finish];
  const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const isLiquid = Boolean(palette.isLiquid);
  const isGlossyBullet = finish === 'gloss' || finish === 'sheer' || finish === 'satin';
  const isShimmer = finish === 'shimmer';

  const getBodyDimensions = () => {
    switch (caseShape) {
      case 'slim-square':
        return { w: 26, h: 86, rx: 4 };
      case 'waisted-rose':
        return { w: 38, h: 78, rx: 10 };
      case 'heavy-square':
      case 'square-gold':
        return { w: 42, h: 74, rx: 5 };
      case 'jewel-mirror':
        return { w: 46, h: 76, rx: 18 };
      case 'crayon':
        return { w: 24, h: 88, rx: 10 };
      case 'lip-mud':
        return { w: 42, h: 66, rx: 12 };
      case 'bullet':
        return { w: 38, h: 76, rx: 16 };
      default:
        return { w: 38, h: 76, rx: 8 };
    }
  };

  const dims = getBodyDimensions();
  const cx = 100;
  const themeBadge =
    caseTheme === 'holiday-gold'
      ? '圣诞限定壳'
      : caseTheme === 'valentine-pink'
      ? '情人节限定壳'
      : caseTheme === 'qixi-leather'
      ? '七夕皮革壳'
      : caseTheme === 'cny-red'
      ? '红金限定壳'
      : null;

  const workingSlides = slides
    .map((s, idx) => ({ s, idx }))
    .filter(({ idx }) => !failedSlides.has(idx));

  return (
    <div className="relative flex flex-col items-center justify-center rounded-2xl border border-[#E7E0D9] bg-gradient-to-b from-[#FAF6F2] via-[#F3ECE6] to-[#EAE1D8] p-3 overflow-hidden">
      {/* Subtle studio ambient glow */}
      <div
        className="pointer-events-none absolute -top-6 h-28 w-28 rounded-full blur-2xl opacity-30"
        style={{ backgroundColor: hex }}
      />

      {/* Top badges */}
      <div className="relative z-10 flex w-full items-center justify-between gap-1 mb-2">
        <span className="rounded-full bg-white/90 border border-[#E7E0D9] px-2.5 py-0.5 text-[10px] font-semibold text-[#4E4441] truncate max-w-[140px]">
          {brandEn} #{code}
        </span>

        <div className="flex items-center gap-1 shrink-0">
          {!allRealPhotosFailed && currentSlide && (
            <span className="rounded-full bg-[#1A1615]/80 px-2 py-0.5 text-[10px] font-medium text-white whitespace-nowrap">
              {currentSlide.sourceLabel}
            </span>
          )}
          {(editionShortTag || themeBadge) && (
            <span className="rounded-full bg-[#8C1D35]/10 border border-[#8C1D35]/20 px-2 py-0.5 text-[10px] font-semibold text-[#8C1D35] whitespace-nowrap">
              {editionShortTag || themeBadge}
            </span>
          )}
        </div>
      </div>

      {/* PRIMARY: Real Product / Swatch Photo Showcase */}
      {!allRealPhotosFailed && currentUrl ? (
        <div className="relative z-10 w-full flex flex-col items-center">
          <div className="relative w-full h-52 sm:h-56 rounded-xl bg-white border border-[#E7E0D9] overflow-hidden flex items-center justify-center shadow-2xs">
            {loadedUrl !== currentUrl && (
              <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-[#F7F4F0] to-[#EAE2DA]" />
            )}
            <img
              key={currentUrl}
              src={currentUrl}
              alt={`${brandEn} #${code} ${currentSlide?.label || '实拍图'}`}
              referrerPolicy="no-referrer"
              loading="eager"
              onLoad={() => setLoadedUrl(currentUrl)}
              onError={advanceFallback}
              className={`relative z-10 h-full w-full transition-opacity duration-200 ${
                currentSlide?.kind === 'swatch' ? 'object-cover' : 'object-contain p-1.5'
              } ${loadedUrl === currentUrl ? 'opacity-100' : 'opacity-0'}`}
            />

            {/* Left / Right Gallery Controls when multiple real photos exist */}
            {workingSlides.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="上一张实拍图"
                  onClick={() => {
                    const pos = workingSlides.findIndex((w) => w.idx === slideIdx);
                    const prev =
                      workingSlides[(pos - 1 + workingSlides.length) % workingSlides.length];
                    setSlideIdx(prev.idx);
                    setCandIdx(0);
                  }}
                  className="absolute left-2 top-1/2 -translate-y-1/2 z-20 flex h-7 w-7 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-xs hover:bg-black/65 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="下一张实拍图"
                  onClick={() => {
                    const pos = workingSlides.findIndex((w) => w.idx === slideIdx);
                    const next = workingSlides[(pos + 1) % workingSlides.length];
                    setSlideIdx(next.idx);
                    setCandIdx(0);
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 z-20 flex h-7 w-7 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-xs hover:bg-black/65 cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </>
            )}
          </div>

          {/* Photo Category / Slide Switcher Pills */}
          {workingSlides.length > 1 && (
            <div className="mt-2 flex items-center justify-center gap-1.5 flex-wrap">
              {workingSlides.map(({ s, idx }) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setSlideIdx(idx);
                    setCandIdx(0);
                  }}
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold transition-colors cursor-pointer ${
                    idx === slideIdx
                      ? 'bg-[#8C1D35] text-white'
                      : 'bg-white/90 text-[#4E4441] border border-[#E7E0D9] hover:bg-white'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* FALLBACK: Procedural Luxury Casing SVG (only used when no real photo is available) */
        <div className="relative z-10 flex flex-col items-center">
          <svg
            viewBox="0 0 200 185"
            className="h-36 w-44 drop-shadow-[0_8px_14px_rgba(26,22,21,0.16)]"
            aria-label={`${brandEn} #${code} 口红外壳示意图`}
          >
            <defs>
              <linearGradient id={`cap-${uid}`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor={palette.capBg} />
                <stop offset="32%" stopColor="#FFFFFF" stopOpacity="0.22" />
                <stop offset="68%" stopColor={palette.capBg} />
                <stop offset="100%" stopColor="#000000" stopOpacity="0.28" />
              </linearGradient>
              <linearGradient id={`body-${uid}`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor={palette.bodyBg} />
                <stop offset="35%" stopColor="#FFFFFF" stopOpacity="0.18" />
                <stop offset="70%" stopColor={palette.bodyBg} />
                <stop offset="100%" stopColor="#000000" stopOpacity="0.24" />
              </linearGradient>
              <linearGradient id={`metal-${uid}`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor={palette.accent} stopOpacity="0.75" />
                <stop offset="40%" stopColor="#FFFFFF" stopOpacity="0.92" />
                <stop offset="100%" stopColor={palette.accent} />
              </linearGradient>
              <linearGradient id={`shade-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={hex} />
                <stop
                  offset="42%"
                  stopColor="#FFFFFF"
                  stopOpacity={isGlossyBullet ? '0.45' : '0.14'}
                />
                <stop offset="100%" stopColor="#000000" stopOpacity="0.25" />
              </linearGradient>
            </defs>

            <ellipse cx="100" cy="172" rx="48" ry="6" fill="rgba(26,22,21,0.12)" />

            {isLiquid ? (
              <g>
                <g transform="translate(-28, 6)">
                  <rect
                    x={cx - 14}
                    y="24"
                    width="28"
                    height="42"
                    rx={caseShape === 'lip-mud' ? 8 : 5}
                    fill={palette.capBg}
                  />
                  <rect
                    x={cx - 14}
                    y="24"
                    width="28"
                    height="42"
                    rx={caseShape === 'lip-mud' ? 8 : 5}
                    fill={`url(#cap-${uid})`}
                  />
                  <rect x={cx - 2} y="66" width="4" height="58" fill="#D8D4D0" />
                  <path
                    d={`M ${cx - 4} 124 Q ${cx} 139 ${cx + 4} 124 L ${cx + 3} 118 L ${cx - 3} 118 Z`}
                    fill={hex}
                  />
                </g>

                <g transform="translate(22, 0)">
                  <rect x={cx - 11} y="56" width="22" height="12" rx="2" fill={`url(#metal-${uid})`} />
                  <rect
                    x={cx - dims.w / 2}
                    y="68"
                    width={dims.w}
                    height="96"
                    rx={dims.rx}
                    fill={palette.bodyBg}
                    stroke="rgba(26,22,21,0.12)"
                    strokeWidth="1"
                  />
                  <rect
                    x={cx - dims.w / 2 + 4}
                    y="74"
                    width={dims.w - 8}
                    height="82"
                    rx={Math.max(4, dims.rx - 3)}
                    fill={hex}
                    opacity={caseShape === 'gloss-black' ? 0.85 : 0.92}
                  />
                  {caseShape === 'gloss-black' && (
                    <path
                      d={`M ${cx - dims.w / 2} 68 H ${cx + dims.w / 2} V 164 H ${cx - dims.w / 2} Z M ${
                        cx - 7
                      } 98 V 142 H ${cx + 7} V 98 Z`}
                      fill={palette.bodyBg}
                      fillRule="evenodd"
                    />
                  )}
                  <rect
                    x={cx - dims.w / 2 + 6}
                    y="76"
                    width="5"
                    height="76"
                    rx="2.5"
                    fill="rgba(255,255,255,0.34)"
                  />
                  <rect
                    x={cx - dims.w / 2}
                    y="32"
                    width={dims.w}
                    height="30"
                    rx={dims.rx}
                    fill={palette.capBg}
                  />
                  <rect
                    x={cx - dims.w / 2}
                    y="32"
                    width={dims.w}
                    height="30"
                    rx={dims.rx}
                    fill={`url(#cap-${uid})`}
                  />
                  <text
                    x={cx}
                    y="156"
                    textAnchor="middle"
                    fontSize="6.5"
                    fontWeight="700"
                    letterSpacing="1"
                    fill={caseShape === 'gloss-black' ? palette.accent : '#FFFFFF'}
                  >
                    {palette.bandText.slice(0, 10)}
                  </text>
                </g>
              </g>
            ) : (
              <g>
                <g transform="translate(-32, 20)">
                  {caseShape === 'bullet' ? (
                    <path
                      d={`M ${cx - 16} 142 V 74 Q ${cx - 16} 46 ${cx} 46 Q ${cx + 16} 46 ${
                        cx + 16
                      } 74 V 142 Z`}
                      fill={palette.capBg}
                    />
                  ) : (
                    <rect
                      x={cx - dims.w / 2}
                      y="62"
                      width={dims.w}
                      height="80"
                      rx={dims.rx}
                      fill={palette.capBg}
                    />
                  )}
                  <rect
                    x={cx - dims.w / 2}
                    y="62"
                    width={dims.w}
                    height="80"
                    rx={dims.rx}
                    fill={`url(#cap-${uid})`}
                    opacity={caseShape === 'bullet' ? 0 : 1}
                  />
                  <rect
                    x={cx - dims.w / 2}
                    y="126"
                    width={dims.w}
                    height="7"
                    fill={`url(#metal-${uid})`}
                  />
                </g>

                <g transform="translate(24, 0)">
                  <g>
                    <path
                      d={`M ${cx - 11} 74 L ${cx - 11} 34 Q ${cx - 9} 16 ${cx + 7} 23 L ${
                        cx + 11
                      } 34 L ${cx + 11} 74 Z`}
                      fill={hex}
                    />
                    <path
                      d={`M ${cx - 11} 74 L ${cx - 11} 34 Q ${cx - 9} 16 ${cx + 7} 23 L ${
                        cx + 11
                      } 34 L ${cx + 11} 74 Z`}
                      fill={`url(#shade-${uid})`}
                    />
                    <ellipse
                      cx={cx + 1}
                      cy="27"
                      rx="7.5"
                      ry="4"
                      transform={`rotate(-18 ${cx + 1} 27)`}
                      fill="rgba(255,255,255,0.2)"
                    />
                    {isGlossyBullet && (
                      <path
                        d={`M ${cx - 6} 36 L ${cx - 6} 66`}
                        stroke="rgba(255,255,255,0.52)"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                      />
                    )}
                    {isShimmer && (
                      <g fill="#FFF5D6" opacity="0.9">
                        <circle cx={cx - 3} cy="42" r="1.2" />
                        <circle cx={cx + 4} cy="52" r="1.1" />
                        <circle cx={cx - 1} cy="60" r="0.9" />
                      </g>
                    )}
                  </g>

                  <rect
                    x={cx - 14}
                    y="68"
                    width="28"
                    height="24"
                    rx="2"
                    fill={`url(#metal-${uid})`}
                  />

                  {caseShape === 'waisted-rose' ? (
                    <path
                      d={`M ${cx - 19} 90 Q ${cx - 14} 126 ${cx - 18} 162 H ${cx + 18} Q ${
                        cx + 14
                      } 126 ${cx + 19} 90 Z`}
                      fill={palette.bodyBg}
                    />
                  ) : (
                    <rect
                      x={cx - dims.w / 2}
                      y="90"
                      width={dims.w}
                      height="72"
                      rx={dims.rx}
                      fill={palette.bodyBg}
                    />
                  )}
                  {caseShape !== 'waisted-rose' && (
                    <rect
                      x={cx - dims.w / 2}
                      y="90"
                      width={dims.w}
                      height="72"
                      rx={dims.rx}
                      fill={`url(#body-${uid})`}
                    />
                  )}

                  <rect
                    x={cx - dims.w / 2}
                    y="90"
                    width={dims.w}
                    height="8"
                    fill={`url(#metal-${uid})`}
                  />
                  <text
                    x={cx}
                    y="153"
                    textAnchor="middle"
                    fontSize="6.5"
                    fontWeight="700"
                    letterSpacing="0.8"
                    fill={palette.accent}
                  >
                    {palette.bandText.slice(0, 12)}
                  </text>
                </g>
              </g>
            )}
          </svg>
          <span className="inline-flex items-center gap-1 text-[10px] text-[#8C7F7B]">
            <ImageOff className="h-3 w-3" /> 暂无实拍图，已展示外壳示意图
          </span>
        </div>
      )}

      {/* Bottom swatch & finish label */}
      <div className="relative z-10 mt-2 flex items-center gap-2 rounded-full bg-white/92 border border-[#E7E0D9] px-3 py-1 shadow-2xs">
        <span
          className="h-3 w-3 rounded-full border border-black/15 shrink-0"
          style={{ backgroundColor: hex }}
        />
        <span className="text-[11px] font-semibold text-[#1A1615] tabular-nums">{hex}</span>
        <span className="text-[10px] text-[#6E625E]">· {finishInfo.labelZh}</span>
      </div>
    </div>
  );
};

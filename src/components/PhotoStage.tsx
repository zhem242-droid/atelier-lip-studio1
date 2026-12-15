import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Eye,
  Grid2x2,
  ImagePlus,
  Minus,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  SplitSquareHorizontal,
  Sun,
  X,
  ZoomIn,
  ZoomOut
} from 'lucide-react';
import { IS_LIP_ONLY_EDITION } from '../config/edition';
import { FINISH_PRESETS, type SkinDiagnosis } from '../engine/colorScience';
import {
  COSMETIC_CATEGORIES,
  type CosmeticCategory,
  type CosmeticProductShade,
  type FullFaceMakeupConfig,
  type LipstickShade,
  type Point2D
} from '../engine/CosmeticRegistry';
import type { FaceAnalysisResult } from '../engine/FaceAnalyzer';
import { CompareGrid } from './CompareGrid';

export type StageViewMode = 'tryon' | 'split' | 'grid';

interface PhotoStageProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  hasPhoto: boolean;
  isAnalyzing: boolean;
  error: string | null;
  analysis: FaceAnalysisResult | null;
  activeShades: Partial<Record<CosmeticCategory, CosmeticProductShade>>;
  makeupConfig: FullFaceMakeupConfig;
  activeCategory: CosmeticCategory;
  viewMode: StageViewMode;
  splitRatio: number;
  zoomToLips: boolean;
  holdingOriginal: boolean;
  adjustingContour: boolean;
  outerLip: Point2D[];
  innerLip: Point2D[];
  compareShades: LipstickShade[];
  sourceCanvas: HTMLCanvasElement | null;
  blurCanvas: HTMLCanvasElement | null;
  maskCanvas: HTMLCanvasElement | null;
  filterByUndertone: boolean;
  onUploadFile: (file: File) => void;
  onUseDemoPortrait: () => void;
  onOpenCamera: () => void;
  onChangeViewMode: (mode: StageViewMode) => void;
  onChangeSplitRatio: (ratio: number) => void;
  onToggleZoom: () => void;
  onHoldOriginal: (holding: boolean) => void;
  onToggleAdjustContour: () => void;
  onUpdateContourPoint: (type: 'outer' | 'inner', index: number, pt: Point2D) => void;
  onResetContour: () => void;
  onToggleUndertoneFilter: () => void;
  onRemoveCompareShade: (shadeId: string) => void;
  onApplyShade: (shade: LipstickShade) => void;
  onClearPhoto?: () => void;
}

export const PhotoStage: React.FC<PhotoStageProps> = ({
  canvasRef,
  hasPhoto,
  isAnalyzing,
  error,
  analysis,
  activeShades,
  makeupConfig,
  activeCategory,
  viewMode,
  splitRatio,
  zoomToLips,
  holdingOriginal,
  adjustingContour,
  outerLip,
  innerLip,
  compareShades,
  sourceCanvas,
  blurCanvas,
  maskCanvas,
  filterByUndertone,
  onUploadFile,
  onUseDemoPortrait,
  onOpenCamera,
  onChangeViewMode,
  onChangeSplitRatio,
  onToggleZoom,
  onHoldOriginal,
  onToggleAdjustContour,
  onUpdateContourPoint,
  onResetContour,
  onToggleUndertoneFilter,
  onRemoveCompareShade,
  onApplyShade,
  onClearPhoto
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const stageBoxRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [draggingOver, setDraggingOver] = useState(false);
  const [draggingSplit, setDraggingSplit] = useState(false);
  const [dragHandle, setDragHandle] = useState<{ type: 'outer' | 'inner'; index: number } | null>(
    null
  );
  const [diagExpanded, setDiagExpanded] = useState(
    typeof window !== 'undefined' ? window.innerWidth >= 640 : true
  );
  const [zoomScale, setZoomScale] = useState(1);
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [focusTarget, setFocusTarget] = useState<'none' | 'lips' | 'brows'>('none');

  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{ dist: number; scale: number } | null>(null);
  const panStartRef = useRef<{ clientX: number; clientY: number; panX: number; panY: number } | null>(
    null
  );

  const clampPan = useCallback(
    (px: number, py: number, scale: number) => {
      if (scale <= 1.01) return { x: 0, y: 0 };
      const box = stageBoxRef.current;
      const w = box ? box.clientWidth : 360;
      const h = box ? box.clientHeight : 440;
      const maxX = Math.max(0, (scale - 1) * w * 0.48);
      const maxY = Math.max(0, (scale - 1) * h * 0.48);
      return {
        x: Math.max(-maxX, Math.min(maxX, px)),
        y: Math.max(-maxY, Math.min(maxY, py))
      };
    },
    []
  );

  const applyZoom = useCallback(
    (nextScale: number, focusNorm?: { fx: number; fy: number }) => {
      const clampedScale = Math.max(1, Math.min(4, Math.round(nextScale * 100) / 100));
      setZoomScale(clampedScale);
      if (clampedScale <= 1.01) {
        setPanOffset({ x: 0, y: 0 });
        setFocusTarget('none');
        return;
      }
      if (focusNorm && stageBoxRef.current) {
        const w = stageBoxRef.current.clientWidth || 360;
        const h = stageBoxRef.current.clientHeight || 440;
        const targetPan = clampPan(
          -(focusNorm.fx - 0.5) * w * clampedScale,
          -(focusNorm.fy - 0.5) * h * clampedScale,
          clampedScale
        );
        setPanOffset(targetPan);
      } else {
        setPanOffset((prev) => clampPan(prev.x, prev.y, clampedScale));
      }
    },
    [clampPan]
  );

  const focusOnRegion = useCallback(
    (target: 'lips' | 'brows') => {
      if (!analysis) {
        applyZoom(target === 'lips' ? 2.45 : 2.2);
        setFocusTarget(target);
        return;
      }
      if (target === 'lips') {
        const fx = ((analysis.lipBounds.minX + analysis.lipBounds.maxX) * 0.5) / analysis.width;
        const fy = ((analysis.lipBounds.minY + analysis.lipBounds.maxY) * 0.5) / analysis.height;
        setFocusTarget('lips');
        applyZoom(2.45, { fx, fy });
      } else {
        const browPts = [...analysis.regions.leftBrow, ...analysis.regions.rightBrow];
        let sx = 0;
        let sy = 0;
        for (const p of browPts) {
          sx += p.x;
          sy += p.y;
        }
        const n = Math.max(1, browPts.length);
        const fx = sx / n / analysis.width;
        const fy = (sy / n + analysis.lipBounds.height * 0.15) / analysis.height;
        setFocusTarget('brows');
        applyZoom(2.2, { fx, fy });
      }
    },
    [analysis, applyZoom]
  );

  const resetZoom = useCallback(() => {
    setZoomScale(1);
    setPanOffset({ x: 0, y: 0 });
    setFocusTarget('none');
    if (zoomToLips) onToggleZoom();
  }, [zoomToLips, onToggleZoom]);

  useEffect(() => {
    if (zoomToLips) {
      focusOnRegion('lips');
    } else if (focusTarget === 'lips') {
      setZoomScale(1);
      setPanOffset({ x: 0, y: 0 });
      setFocusTarget('none');
    }
  }, [zoomToLips, focusOnRegion, focusTarget]);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const f = files[0];
    if (f.type.startsWith('image/')) {
      onUploadFile(f);
    }
  };

  const getZoomStyle = (): React.CSSProperties => {
    return {
      transformOrigin: '50% 50%',
      transform: `translate(${panOffset.x.toFixed(1)}px, ${panOffset.y.toFixed(1)}px) scale(${zoomScale.toFixed(3)})`
    };
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingSplit || dragHandle || adjustingContour) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchStartRef.current = { dist: Math.max(10, dist), scale: zoomScale };
      panStartRef.current = null;
      setIsPanning(true);
      return;
    }

    if (zoomScale > 1.02 && activePointersRef.current.size === 1) {
      e.currentTarget.setPointerCapture?.(e.pointerId);
      panStartRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        panX: panOffset.x,
        panY: panOffset.y
      };
      setIsPanning(true);
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = stageBoxRef.current;
    if (box) {
      const rect = box.getBoundingClientRect();

      if (draggingSplit) {
        const ratio = Math.max(0.04, Math.min(0.96, (e.clientX - rect.left) / rect.width));
        onChangeSplitRatio(ratio);
        return;
      }

      if (dragHandle && analysis) {
        const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
        onUpdateContourPoint(dragHandle.type, dragHandle.index, {
          x: nx * analysis.width,
          y: ny * analysis.height
        });
        return;
      }
    }

    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (activePointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const nextScale = pinchStartRef.current.scale * (dist / pinchStartRef.current.dist);
      applyZoom(nextScale);
      return;
    }

    if (panStartRef.current && zoomScale > 1.02) {
      const dx = e.clientX - panStartRef.current.clientX;
      const dy = e.clientY - panStartRef.current.clientY;
      setPanOffset(clampPan(panStartRef.current.panX + dx, panStartRef.current.panY + dy, zoomScale));
    }
  };

  const stopDragging = (e?: React.PointerEvent<HTMLDivElement>) => {
    if (e) {
      activePointersRef.current.delete(e.pointerId);
    } else {
      activePointersRef.current.clear();
    }
    if (activePointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
    if (activePointersRef.current.size === 0) {
      panStartRef.current = null;
      setIsPanning(false);
    }
    setDraggingSplit(false);
    setDragHandle(null);
  };

  const handleStageWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!hasPhoto || viewMode === 'grid') return;
    const step = e.deltaY < 0 ? 0.25 : -0.25;
    applyZoom(zoomScale + step);
  };

  const handleStageDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!hasPhoto || viewMode === 'grid' || adjustingContour) return;
    if (zoomScale > 1.2) {
      resetZoom();
    } else if (stageBoxRef.current) {
      const rect = stageBoxRef.current.getBoundingClientRect();
      const fx = Math.max(0.1, Math.min(0.9, (e.clientX - rect.left) / Math.max(1, rect.width)));
      const fy = Math.max(0.1, Math.min(0.9, (e.clientY - rect.top) / Math.max(1, rect.height)));
      applyZoom(2.2, { fx, fy });
    }
  };

  const activeCatShade = activeShades[activeCategory] || null;
  const activeLayers = COSMETIC_CATEGORIES.filter((c) => Boolean(activeShades[c.id]));
  const skinDiag: SkinDiagnosis | null = analysis?.skinDiagnosis ?? null;

  return (
    <div className="relative flex flex-col h-full bg-[#EFE9E3] rounded-2xl border border-[#E7E0D9] overflow-hidden shadow-xs">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />

      {/* Sleek Single-Row Stage Toolbar */}
      {hasPhoto && (
        <div className="z-20 flex items-center justify-between gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 bg-white/92 backdrop-blur-md border-b border-[#E7E0D9] overflow-x-auto studio-scroll">
          <div className="flex items-center gap-0.5 rounded-xl bg-[#F3EEE9] p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => onChangeViewMode('tryon')}
              className={`inline-flex items-center gap-1 rounded-[10px] px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'tryon'
                  ? 'bg-white text-[#1A1615] shadow-xs'
                  : 'text-[#6E625E] hover:text-[#1A1615]'
              }`}
            >
              <span className="sm:hidden">试色</span>
              <span className="hidden sm:inline">试色效果</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('split')}
              className={`inline-flex items-center gap-1 rounded-[10px] px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'split'
                  ? 'bg-white text-[#1A1615] shadow-xs'
                  : 'text-[#6E625E] hover:text-[#1A1615]'
              }`}
            >
              <SplitSquareHorizontal className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              <span className="sm:hidden">对比</span>
              <span className="hidden sm:inline">对比拉杆</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('grid')}
              className={`inline-flex items-center gap-1 rounded-[10px] px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-white text-[#1A1615] shadow-xs'
                  : 'text-[#6E625E] hover:text-[#1A1615]'
              }`}
            >
              <Grid2x2 className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              <span className="sm:hidden">四色</span>
              <span className="hidden sm:inline">四色对比</span>
              {compareShades.length > 0 && (
                <span className="rounded-full bg-[#8C1D35] px-1.5 text-[10px] text-white tabular-nums">
                  {compareShades.length}
                </span>
              )}
            </button>
          </div>

          {viewMode !== 'grid' && (
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={onToggleZoom}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  zoomToLips
                    ? 'border-[#8C1D35] bg-[#FFF5F6] text-[#8C1D35]'
                    : 'border-[#E7E0D9] bg-white text-[#4E4441] hover:bg-[#F7F4F0]'
                }`}
              >
                {zoomToLips ? (
                  <ZoomOut className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                ) : (
                  <ZoomIn className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                )}
                <span className="sm:hidden">特写</span>
                <span className="hidden sm:inline">唇部特写</span>
              </button>

              <button
                type="button"
                onPointerDown={() => onHoldOriginal(true)}
                onPointerUp={() => onHoldOriginal(false)}
                onPointerLeave={() => onHoldOriginal(false)}
                onPointerCancel={() => onHoldOriginal(false)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-medium select-none transition-colors whitespace-nowrap cursor-pointer ${
                  holdingOriginal
                    ? 'border-[#1A1615] bg-[#1A1615] text-white'
                    : 'border-[#E7E0D9] bg-white text-[#4E4441] hover:bg-[#F7F4F0]'
                }`}
              >
                <Eye className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                <span className="sm:hidden">原图</span>
                <span className="hidden sm:inline">按住看原图</span>
              </button>

              <button
                type="button"
                onClick={onToggleAdjustContour}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  adjustingContour
                    ? 'border-[#8C1D35] bg-[#8C1D35] text-white'
                    : 'border-[#E7E0D9] bg-white text-[#4E4441] hover:bg-[#F7F4F0]'
                }`}
              >
                <SlidersHorizontal className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                <span className="sm:hidden">唇形</span>
                <span className="hidden sm:inline">微调唇形</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Main Stage Body */}
      <div
        className="relative flex-1 min-h-0 flex items-center justify-center overflow-hidden"
        onDragOver={(e) => {
          e.preventDefault();
          setDraggingOver(true);
        }}
        onDragLeave={() => setDraggingOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDraggingOver(false);
          handleFiles(e.dataTransfer.files);
        }}
      >
        {!hasPhoto ? (
          /* Empty Upload Dropzone */
          <div
            className={`m-3 sm:m-6 flex w-full max-w-md flex-col items-center justify-center rounded-2xl border-2 border-dashed p-4 sm:p-8 text-center transition-all ${
              draggingOver
                ? 'border-[#9E2A3B] bg-[#FFF8F7] scale-[1.01]'
                : 'border-[#D8CAC5] bg-white/85 shadow-sm'
            }`}
          >
            <div className="mb-2.5 sm:mb-4 flex h-11 w-11 sm:h-14 sm:w-14 items-center justify-center rounded-2xl bg-[#9E2A3B]/10 text-[#9E2A3B]">
              <ImagePlus className="h-5 w-5 sm:h-7 sm:w-7" />
            </div>
            <h2 className="text-sm sm:text-base font-bold text-[#1C1817] mb-1">
              上传人像照片，开启拟真试色
            </h2>
            <p className="hidden sm:block text-xs text-[#6E625F] leading-relaxed mb-5">
              全本地 AI 478点唇部精确定位与 WebGL 物理光学着色，保留原生唇纹与真实环境光影，照片不会离开您的设备。
            </p>

            <div className="mt-2 sm:mt-0 flex flex-wrap items-center justify-center gap-2 w-full">
              <button
                type="button"
                data-testid="upload-photo-btn"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#9E2A3B] px-3.5 sm:px-4 py-2 sm:py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#821E2D] transition-colors cursor-pointer"
              >
                <ImagePlus className="h-4 w-4" />
                上传本地照片
              </button>
              <button
                type="button"
                onClick={onOpenCamera}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAE2DD] bg-white px-3.5 sm:px-4 py-2 sm:py-2.5 text-xs font-semibold text-[#1C1817] hover:bg-[#FAF7F5] transition-colors cursor-pointer"
              >
                <Camera className="h-4 w-4 text-[#9E2A3B]" />
                拍照试色
              </button>
            </div>

            <button
              type="button"
              data-testid="demo-portrait-btn"
              onClick={onUseDemoPortrait}
              className="mt-2.5 sm:mt-4 inline-flex items-center gap-1 text-xs font-medium text-[#9E2A3B] hover:underline cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              先用内置演示模特照体验试色
            </button>

            <div
              data-testid="photo-lighting-tip"
              className="mt-2.5 sm:mt-3.5 flex flex-col gap-1.5 rounded-xl border border-amber-200/80 bg-amber-50/90 px-3 py-2 text-left text-[10.5px] leading-snug text-amber-900 max-w-xs"
            >
              <div className="flex items-start gap-1.5">
                <Sun className="h-3.5 w-3.5 shrink-0 text-amber-600 mt-0.5" />
                <span>拍照试色提醒：请尽量正面打光或在自然光下拍摄，避免嘴唇阴影影响试色效果</span>
              </div>
              <div data-testid="photo-makeup-tip" className="flex items-start gap-1.5">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#9E2A3B] mt-0.5" />
                <span>可以化妆拍摄，以选择适合自己妆造的口红</span>
              </div>
            </div>
          </div>
        ) : (
          <>
            {viewMode === 'grid' && (
              <div className="h-full w-full">
                <CompareGrid
                  shades={compareShades}
                  baseConfig={makeupConfig.lipstick}
                  sourceCanvas={sourceCanvas}
                  blurCanvas={blurCanvas}
                  maskCanvas={maskCanvas}
                  analysis={analysis}
                  onRemoveShade={onRemoveCompareShade}
                  onApplyShade={(shade) => {
                    onApplyShade(shade);
                    onChangeViewMode('tryon');
                  }}
                />
              </div>
            )}

            {/* Live WebGL Canvas Viewport (kept mounted to preserve WebGL2 context) */}
            <div
              ref={viewportRef}
              onWheel={handleStageWheel}
              onDoubleClick={handleStageDoubleClick}
              onPointerDown={handleStagePointerDown}
              onPointerMove={handleStagePointerMove}
              onPointerUp={stopDragging}
              onPointerCancel={stopDragging}
              onPointerLeave={(e) => {
                if (!e.buttons) stopDragging(e);
              }}
              className={`relative h-full w-full items-center justify-center p-2 sm:p-3 overflow-hidden touch-none select-none ${
                viewMode === 'grid' ? 'hidden' : 'flex'
              } ${zoomScale > 1.02 ? (isPanning ? 'cursor-grabbing' : 'cursor-grab') : ''}`}
            >
            <div
              ref={stageBoxRef}
              style={{
                ...getZoomStyle(),
                aspectRatio: analysis ? `${analysis.width} / ${analysis.height}` : undefined
              }}
              className={`relative max-h-full max-w-full ${
                isPanning ? '' : 'transition-transform duration-200 ease-out'
              } shadow-lg rounded-xl overflow-hidden bg-[#1C1817]/5`}
            >
              <canvas
                ref={canvasRef}
                data-testid="tryon-canvas"
                className={`block h-full w-full object-contain ${
                  IS_LIP_ONLY_EDITION
                    ? 'max-h-[calc(100dvh-125px)]'
                    : 'max-h-[calc(100vh-195px)]'
                }`}
              />

              {/* Contour Adjust Draggable Handles */}
              {analysis && adjustingContour && (
                <svg
                  viewBox={`0 0 ${analysis.width} ${analysis.height}`}
                  className="absolute inset-0 h-full w-full"
                >
                      <polygon
                        points={outerLip.map((p) => `${p.x},${p.y}`).join(' ')}
                        fill="none"
                        stroke="#FFFFFF"
                        strokeWidth={Math.max(1.2, analysis.width * 0.0022)}
                        strokeDasharray="4 3"
                      />
                      <polygon
                        points={innerLip.map((p) => `${p.x},${p.y}`).join(' ')}
                        fill="none"
                        stroke="#FDE68A"
                        strokeWidth={Math.max(1, analysis.width * 0.0018)}
                        strokeDasharray="3 3"
                      />
                      {outerLip.map((pt, idx) => (
                        <circle
                          key={`o-${idx}`}
                          cx={pt.x}
                          cy={pt.y}
                          r={Math.max(4, analysis.width * 0.0065)}
                          fill="#9E2A3B"
                          stroke="#FFFFFF"
                          strokeWidth={Math.max(1.2, analysis.width * 0.002)}
                          className="cursor-grab active:cursor-grabbing"
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            (e.target as Element).setPointerCapture?.(e.pointerId);
                            setDragHandle({ type: 'outer', index: idx });
                          }}
                        />
                      ))}
                      {innerLip.map((pt, idx) => (
                        <circle
                          key={`i-${idx}`}
                          cx={pt.x}
                          cy={pt.y}
                          r={Math.max(3.2, analysis.width * 0.005)}
                          fill="#F59E0B"
                          stroke="#FFFFFF"
                          strokeWidth={Math.max(1, analysis.width * 0.0016)}
                          className="cursor-grab active:cursor-grabbing"
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            (e.target as Element).setPointerCapture?.(e.pointerId);
                            setDragHandle({ type: 'inner', index: idx });
                          }}
                        />
                      ))}
                </svg>
              )}

              {/* Split Curtain Divider */}
              {viewMode === 'split' && !holdingOriginal && (
                <div
                  style={{ left: `${splitRatio * 100}%` }}
                  className="absolute inset-y-0 z-10 w-0.5 bg-white shadow-[0_0_8px_rgba(0,0,0,0.45)] cursor-ew-resize"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setDraggingSplit(true);
                  }}
                >
                  <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#1C1817] shadow-md border border-[#EAE2DD]">
                    <SplitSquareHorizontal className="h-4 w-4 text-[#9E2A3B]" />
                  </div>
                  <span className="pointer-events-none absolute top-3 right-2 rounded bg-black/55 px-1.5 py-0.5 text-[10px] text-white whitespace-nowrap">
                    原图
                  </span>
                  <span className="pointer-events-none absolute top-3 left-2 rounded bg-[#9E2A3B]/85 px-1.5 py-0.5 text-[10px] text-white whitespace-nowrap">
                    试色
                  </span>
                </div>
              )}

              {/* Clear Uploaded Photo Button (top-right corner of the photo when unzoomed) */}
              {onClearPhoto && zoomScale <= 1.05 && (
                <button
                  type="button"
                  data-testid="clear-photo-btn"
                  aria-label="清除照片"
                  title="清除照片"
                  onPointerDown={(e) => e.stopPropagation()}
                  onDoubleClick={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onClearPhoto();
                  }}
                  className="absolute top-2.5 right-2.5 z-30 inline-flex items-center gap-1 rounded-full bg-black/60 backdrop-blur-xs border border-white/25 px-2.5 py-1 text-[11px] font-semibold text-white shadow-md hover:bg-black/80 active:scale-95 transition-all cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>清除</span>
                </button>
              )}
            </div>

            {/* Clear Uploaded Photo Button fallback when zoomed in */}
            {onClearPhoto && zoomScale > 1.05 && (
              <button
                type="button"
                data-testid="clear-photo-btn"
                aria-label="清除照片"
                title="清除照片"
                onPointerDown={(e) => e.stopPropagation()}
                onDoubleClick={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onClearPhoto();
                }}
                className="absolute top-3 right-3 z-30 inline-flex items-center gap-1 rounded-full bg-black/65 backdrop-blur-xs border border-white/25 px-2.5 py-1 text-[11px] font-semibold text-white shadow-md hover:bg-black/80 active:scale-95 transition-all cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
                <span>清除</span>
              </button>
            )}

            {/* Active Full-Face Look Floating Pill (hidden in split mode to avoid overlapping split labels) */}
            {(activeCatShade || activeLayers.length > 0) && !holdingOriginal && viewMode !== 'split' && (
              <div className="pointer-events-none absolute top-3 left-4 z-10 flex flex-wrap items-center gap-1.5 max-w-[85%]">
                {activeCatShade && (
                  <div className="flex items-center gap-2 rounded-full bg-black/65 backdrop-blur-xs px-3 py-1.5 text-white shadow-md">
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-white/60"
                      style={{
                        backgroundColor:
                          activeCategory === 'lipstick'
                            ? makeupConfig.lipstick.hex
                            : activeCatShade.hex
                      }}
                    />
                    <span className="text-[11px] font-medium">
                      {activeCatShade.brandEn} #{activeCatShade.code}
                      {activeCatShade.editionTag ? ` · ${activeCatShade.editionTag}` : ''} ·{' '}
                      {activeCategory === 'lipstick'
                        ? FINISH_PRESETS[makeupConfig.lipstick.finish].labelZh
                        : FINISH_PRESETS[activeCatShade.finish].labelZh}
                    </span>
                  </div>
                )}
                {activeLayers.length > 1 && !IS_LIP_ONLY_EDITION && (
                  <div className="rounded-full bg-black/55 backdrop-blur-xs px-2.5 py-1 text-[10px] text-white/90">
                    全脸叠加：{activeLayers.map((c) => c.shortLabelZh).join(' + ')}
                  </div>
                )}
              </div>
            )}

            {holdingOriginal && (
              <div className="pointer-events-none absolute top-3 left-4 z-10 rounded-full bg-[#1C1817]/85 px-3 py-1.5 text-[11px] font-medium text-white">
                正在预览未上妆素颜原图
              </div>
            )}

            {adjustingContour && (
              <div
                className={`absolute ${
                  onClearPhoto ? 'top-12 right-3' : 'top-3 right-4'
                } z-10 flex items-center gap-2 rounded-full bg-white/95 border border-[#EAE2DD] px-3 py-1 text-[11px] shadow-sm`}
              >
                <span className="text-[#4E4441]">拖拽红/黄点微调唇线</span>
                <button
                  type="button"
                  onClick={onResetContour}
                  className="inline-flex items-center gap-0.5 font-semibold text-[#9E2A3B] hover:underline"
                >
                  <RotateCcw className="h-3 w-3" /> 复原
                </button>
              </div>
            )}

            {/* Skin Tone & Bare Lip Diagnosis Card */}
            {skinDiag && (
              <div className="absolute bottom-3 left-3 z-10 max-w-[205px] sm:max-w-[260px] rounded-xl bg-white/92 backdrop-blur-md border border-[#E7E0D9] shadow-md overflow-hidden">
                <div
                  onClick={() => setDiagExpanded((v) => !v)}
                  className="flex items-center justify-between gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 cursor-pointer"
                >
                  <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                    <span
                      className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 rounded-full border border-black/15"
                      style={{ backgroundColor: skinDiag.hex }}
                    />
                    <span className="truncate text-[10px] sm:text-[11px] font-semibold text-[#1A1615]">
                      <span className="sm:hidden">{skinDiag.labelZh}</span>
                      <span className="hidden sm:inline">肤色诊断：{skinDiag.labelZh}</span>
                    </span>
                  </div>
                </div>
                {diagExpanded && (
                  <div className="hidden sm:flex px-3 pb-2.5 pt-0.5 border-t border-[#F4EEEC] items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[10px] text-[#6E625F]">
                      <span>裸唇参考</span>
                      <span
                        className="inline-block h-3 w-3 rounded-full border border-black/15"
                        style={{
                          backgroundColor: `rgb(${analysis!.bareLipRgb.r},${analysis!.bareLipRgb.g},${analysis!.bareLipRgb.b})`
                        }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={onToggleUndertoneFilter}
                      className={`rounded-lg px-2 py-1 text-[10px] font-medium transition-colors ${
                        filterByUndertone
                          ? 'bg-[#9E2A3B] text-white'
                          : 'bg-[#FFF5F5] text-[#9E2A3B] hover:bg-[#9E2A3B] hover:text-white'
                      }`}
                    >
                      {filterByUndertone ? '已筛选显白色号 ✓' : '筛选显白色号'}
                    </button>
                  </div>
                )}
              </div>
            )}
            {/* Floating Portrait Zoom & Region Focus Controls */}
            <div
              data-testid="portrait-zoom-controls"
              onPointerDown={(e) => e.stopPropagation()}
              onDoubleClick={(e) => e.stopPropagation()}
              className="absolute bottom-3 right-3 z-20 flex items-center gap-1 rounded-full bg-white/92 backdrop-blur-md border border-[#E7E0D9] px-1.5 py-1 shadow-md"
            >
              {analysis && !IS_LIP_ONLY_EDITION && (
                <button
                  type="button"
                  data-testid="focus-brow-btn"
                  title="聚焦眼眉"
                  onClick={() => {
                    if (focusTarget === 'brows' && zoomScale > 1.2) {
                      resetZoom();
                    } else {
                      focusOnRegion('brows');
                    }
                  }}
                  className={`rounded-full px-2 py-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
                    focusTarget === 'brows' && zoomScale > 1.2
                      ? 'bg-[#8C1D35] text-white'
                      : 'text-[#5C514E] hover:bg-[#F5F0EC] hover:text-[#1A1615]'
                  }`}
                >
                  眼眉
                </button>
              )}
              <button
                type="button"
                data-testid="zoom-out-btn"
                aria-label="缩小人像"
                disabled={zoomScale <= 1.01}
                onClick={() => {
                  const next = Math.max(1, zoomScale - 0.5);
                  applyZoom(next);
                  if (next <= 1.01 && zoomToLips) onToggleZoom();
                }}
                className="flex h-6 w-6 items-center justify-center rounded-full text-[#4E4441] hover:bg-[#F5F0EC] disabled:opacity-35 cursor-pointer"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                data-testid="zoom-reset-btn"
                title="点击恢复 100% 原始大小"
                onClick={resetZoom}
                className="min-w-[40px] rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-[#1A1615] hover:bg-[#F5F0EC] cursor-pointer"
              >
                {Math.round(zoomScale * 100)}%
              </button>
              <button
                type="button"
                data-testid="zoom-in-btn"
                aria-label="放大人像"
                disabled={zoomScale >= 4}
                onClick={() => applyZoom(zoomScale + 0.5)}
                className="flex h-6 w-6 items-center justify-center rounded-full text-[#4E4441] hover:bg-[#F5F0EC] disabled:opacity-35 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          </>
        )}

        {/* Loading Overlay */}
        {isAnalyzing && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-white/75 backdrop-blur-xs">
            <div className="h-9 w-9 rounded-full border-3 border-[#EAE2DD] border-t-[#9E2A3B] animate-spin mb-3" />
            <p className="text-xs font-semibold text-[#1C1817]">
              正在高精度识别 478 点面部轮廓与唇部纹理...
            </p>
          </div>
        )}

        {/* Error Banner */}
        {error && (
          <div className="absolute bottom-4 inset-x-4 z-30 mx-auto max-w-md rounded-xl bg-[#1C1817] text-white px-4 py-3 text-xs shadow-lg flex items-center justify-between gap-3">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="shrink-0 rounded-lg bg-[#9E2A3B] px-2.5 py-1 text-[11px] font-medium"
            >
              重选照片
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

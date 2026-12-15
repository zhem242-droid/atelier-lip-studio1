import React, { useEffect, useState } from 'react';
import { Download, X, ZoomIn, ZoomOut } from 'lucide-react';
import { FINISH_PRESETS } from '../engine/colorScience';
import { IS_LIP_ONLY_EDITION } from '../config/edition';
import { inferLipProductType, type LipstickConfig, type LipstickShade } from '../engine/CosmeticRegistry';
import type { FaceAnalysisResult } from '../engine/FaceAnalyzer';
import { LipstickWebGLRenderer } from '../engine/LipstickWebGLRenderer';

interface CompareGridProps {
  shades: LipstickShade[];
  baseConfig: LipstickConfig;
  sourceCanvas: HTMLCanvasElement | null;
  blurCanvas: HTMLCanvasElement | null;
  maskCanvas: HTMLCanvasElement | null;
  analysis: FaceAnalysisResult | null;
  onRemoveShade: (shadeId: string) => void;
  onApplyShade: (shade: LipstickShade) => void;
}

interface RenderedTile {
  shade: LipstickShade;
  dataUrl: string;
}

export const CompareGrid: React.FC<CompareGridProps> = ({
  shades,
  baseConfig,
  sourceCanvas,
  blurCanvas,
  maskCanvas,
  analysis,
  onRemoveShade,
  onApplyShade
}) => {
  const [tiles, setTiles] = useState<RenderedTile[]>([]);
  const [lipZoom, setLipZoom] = useState(true);

  useEffect(() => {
    if (!sourceCanvas || !blurCanvas || !maskCanvas || !analysis || shades.length === 0) {
      setTiles([]);
      return;
    }

    const renderer = new LipstickWebGLRenderer();
    renderer.setPhotoTextures(sourceCanvas, blurCanvas);
    renderer.setMaskTexture(maskCanvas);

    // Prepare optional lip-centered crop canvas for crisp side-by-side comparison
    const { lipBounds, width, height } = analysis;
    const cropPad = Math.max(lipBounds.width * 0.75, lipBounds.height * 1.4);
    const cx = (lipBounds.minX + lipBounds.maxX) * 0.5;
    const cy = (lipBounds.minY + lipBounds.maxY) * 0.5;
    const cropW = Math.min(width, Math.max(220, lipBounds.width + cropPad * 1.4));
    const cropH = Math.min(height, Math.round(cropW * 0.75));
    const sx = Math.max(0, Math.min(width - cropW, cx - cropW / 2));
    const sy = Math.max(0, Math.min(height - cropH, cy - cropH / 2));

    const cropCanvas = document.createElement('canvas');
    cropCanvas.width = 640;
    cropCanvas.height = 480;
    const cCtx = cropCanvas.getContext('2d')!;

    const nextTiles: RenderedTile[] = shades.map((shade) => {
      const preset = FINISH_PRESETS[shade.finish];
      const cfg: LipstickConfig = {
        ...baseConfig,
        shadeId: shade.id,
        hex: shade.hex,
        finish: shade.finish,
        lipType: inferLipProductType(shade),
        glossOverride: -1,
        creaseRetention: IS_LIP_ONLY_EDITION ? baseConfig.creaseRetention : preset.creaseRetention
      };
      renderer.render(cfg, analysis, 0);

      if (lipZoom) {
        cCtx.clearRect(0, 0, cropCanvas.width, cropCanvas.height);
        cCtx.drawImage(
          renderer.getCanvas(),
          sx,
          sy,
          cropW,
          cropH,
          0,
          0,
          cropCanvas.width,
          cropCanvas.height
        );
        return { shade, dataUrl: cropCanvas.toDataURL('image/png', 0.94) };
      }

      return { shade, dataUrl: renderer.exportDataUrl() };
    });

    setTiles(nextTiles);

    return () => {
      renderer.dispose();
    };
  }, [shades, baseConfig, sourceCanvas, blurCanvas, maskCanvas, analysis, lipZoom]);

  const handleExportLookbook = async () => {
    if (tiles.length === 0) return;
    const cols = tiles.length === 1 ? 1 : 2;
    const rows = Math.ceil(tiles.length / 2);
    const tileW = 640;
    const tileH = 480;
    const footerH = 74;
    const gap = 16;

    const out = document.createElement('canvas');
    out.width = cols * tileW + (cols + 1) * gap;
    out.height = rows * (tileH + footerH) + (rows + 1) * gap + 56;
    const ctx = out.getContext('2d')!;
    ctx.fillStyle = '#FAF7F5';
    ctx.fillRect(0, 0, out.width, out.height);

    ctx.fillStyle = '#1C1817';
    ctx.font = '600 24px sans-serif';
    ctx.fillText('ATELIER LIP · 多色号试色对比', gap, 38);

    await Promise.all(
      tiles.map(
        (tile, idx) =>
          new Promise<void>((resolve) => {
            const img = new Image();
            img.onload = () => {
              const col = idx % 2;
              const row = Math.floor(idx / 2);
              const x = gap + col * (tileW + gap);
              const y = 56 + gap + row * (tileH + footerH + gap);

              ctx.fillStyle = '#FFFFFF';
              ctx.fillRect(x, y, tileW, tileH + footerH);
              ctx.drawImage(img, x, y, tileW, tileH);

              ctx.fillStyle = tile.shade.hex;
              ctx.fillRect(x + 16, y + tileH + 18, 36, 36);

              ctx.fillStyle = '#1C1817';
              ctx.font = '600 18px sans-serif';
              ctx.fillText(
                `${tile.shade.brandEn} #${tile.shade.code} ${tile.shade.name}`,
                x + 64,
                y + tileH + 34
              );
              ctx.fillStyle = '#6E625F';
              ctx.font = '14px sans-serif';
              ctx.fillText(
                `${tile.shade.series} · ${FINISH_PRESETS[tile.shade.finish].labelZh} (${tile.shade.hex})`,
                x + 64,
                y + tileH + 56
              );
              resolve();
            };
            img.src = tile.dataUrl;
          })
      )
    );

    const a = document.createElement('a');
    a.href = out.toDataURL('image/png', 0.95);
    a.download = `atelier-lip-compare-${tiles.length}shades.png`;
    a.click();
  };

  if (shades.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-8 text-center">
        <div className="max-w-sm rounded-2xl border border-dashed border-[#D8CAC5] bg-white/80 p-6">
          <p className="text-sm font-semibold text-[#1C1817] mb-1.5">尚未添加对比色号</p>
          <p className="text-xs text-[#6E625F] leading-relaxed">
            请在右侧色号卡片右下角点击 <span className="font-semibold text-[#1C1817]">+ 对比</span>
            ，最多可同时将 4 支热门色号在同一张嘴唇上同框对比。
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col p-4 overflow-y-auto studio-scroll">
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="text-xs font-medium text-[#6E625F]">
          已选择 {tiles.length} / 4 个色号进行同框对比（点击卡片可设为主试色）
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLipZoom((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-[#EAE2DD] bg-white px-2.5 py-1.5 text-xs text-[#4E4441] hover:bg-[#F6F1EE]"
          >
            {lipZoom ? <ZoomOut className="h-3.5 w-3.5" /> : <ZoomIn className="h-3.5 w-3.5" />}
            {lipZoom ? '切换全脸视图' : '切换唇部特写'}
          </button>
          <button
            type="button"
            onClick={handleExportLookbook}
            className="inline-flex items-center gap-1 rounded-lg bg-[#1C1817] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#362F2D]"
          >
            <Download className="h-3.5 w-3.5" />
            导出对比图
          </button>
        </div>
      </div>

      <div
        className={`grid gap-3 flex-1 ${
          tiles.length === 1 ? 'grid-cols-1 max-w-xl mx-auto w-full' : 'grid-cols-1 sm:grid-cols-2'
        }`}
      >
        {tiles.map(({ shade, dataUrl }) => (
          <div
            key={shade.id}
            onClick={() => onApplyShade(shade)}
            className="group relative flex flex-col rounded-xl border border-[#EAE2DD] bg-white overflow-hidden shadow-xs hover:border-[#9E2A3B] cursor-pointer transition-all"
          >
            <div className="relative aspect-[4/3] bg-[#F4EEEC] overflow-hidden">
              <img
                src={dataUrl}
                alt={shade.name}
                className="h-full w-full object-contain"
              />
              <button
                type="button"
                title="移出对比"
                onClick={(e) => {
                  e.stopPropagation();
                  onRemoveShade(shade.id);
                }}
                className="absolute top-2 right-2 rounded-full bg-black/50 p-1 text-white opacity-80 hover:opacity-100 hover:bg-[#9E2A3B]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="flex items-center gap-2.5 p-2.5 border-t border-[#F4EEEC]">
              <span
                className="h-7 w-7 shrink-0 rounded-md border border-black/10"
                style={{ backgroundColor: shade.hex }}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-[#1C1817]">
                  {shade.brandEn} #{shade.code} · {shade.name}
                </p>
                <p className="truncate text-[11px] text-[#6E625F]">
                  {FINISH_PRESETS[shade.finish].labelZh} · {shade.series}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

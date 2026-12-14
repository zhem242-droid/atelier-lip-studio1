import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Box,
  Camera,
  Check,
  ClipboardPaste,
  Crown,
  Download,
  Eye,
  Footprints,
  Glasses,
  ImagePlus,
  KeyRound,
  Link2,
  Loader2,
  Minus,
  RotateCcw,
  Shirt,
  Sparkles,
  SplitSquareHorizontal,
  Trash2,
  Upload,
  Wand2,
  Wind
} from 'lucide-react';
import {
  enhanceTryOnWithAI,
  generateMultiViewWithAI,
  loadAiTryOnConfig,
  saveAiTryOnConfig,
  type AiTryOnConfig
} from '../engine/tryon/AiTryOnClient';
import { renderOutfit2D } from '../engine/tryon/Garment2DRenderer';
import { processGarmentImage } from '../engine/tryon/GarmentCutout';
import { extractGarmentFromUrlClient } from '../engine/tryon/GarmentUrlClient';
import {
  createDefaultFitConfig,
  GARMENT_SLOT_MAP,
  GARMENT_SLOTS,
  type GarmentFitConfig,
  type GarmentItem,
  type GarmentSlot,
  type GarmentSource,
  type OutfitState
} from '../engine/tryon/GarmentRegistry';
import { analyzeFullBodyPose, type PoseAnalysisResult } from '../engine/tryon/PoseAnalyzer';
import { getStarterWardrobe } from '../engine/tryon/StarterWardrobe';
import { saveOrShareImage } from '../utils/saveImage';
import { AiSettingsModal } from './AiSettingsModal';
import { TryOn3DStage } from './TryOn3DStage';
import { VerticalSlider } from './VerticalSlider';

export type WardrobeStageMode = '2d' | 'split' | '3d';
type FitSliderMode = 'scale' | 'relight' | 'rotate' | 'opacity' | 'cutout';

interface WardrobeStudioProps {
  isActive: boolean;
  onOpenCameraForFullBody: (handler: (canvas: HTMLCanvasElement) => void) => void;
}

const MAX_BODY_DIM = 1400;

const SLOT_ICONS: Record<GarmentSlot, React.ComponentType<{ className?: string }>> = {
  hat: Crown,
  glasses: Glasses,
  scarf: Wind,
  top: Shirt,
  outerwear: Sparkles,
  belt: Minus,
  pants: Box,
  socks: Footprints,
  shoes: Footprints
};

function scaleBodyImageToCanvas(img: HTMLImageElement | HTMLCanvasElement): HTMLCanvasElement {
  const srcW = img instanceof HTMLCanvasElement ? img.width : img.naturalWidth || img.width;
  const srcH = img instanceof HTMLCanvasElement ? img.height : img.naturalHeight || img.height;
  const scale = Math.min(1, MAX_BODY_DIM / Math.max(1, srcW, srcH));
  const w = Math.max(1, Math.round(srcW * scale));
  const h = Math.max(1, Math.round(srcH * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0, w, h);
  return canvas;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('图片解码失败，请确认链接或文件为有效图片'));
    img.src = src;
  });
}

export const WardrobeStudio: React.FC<WardrobeStudioProps> = ({
  isActive,
  onOpenCameraForFullBody
}) => {
  const bodyInputRef = useRef<HTMLInputElement | null>(null);
  const garmentInputRef = useRef<HTMLInputElement | null>(null);
  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageBoxRef = useRef<HTMLDivElement | null>(null);

  const [bodyCanvas, setBodyCanvas] = useState<HTMLCanvasElement | null>(null);
  const [pose, setPose] = useState<PoseAnalysisResult | null>(null);
  const [isAnalyzingPose, setIsAnalyzingPose] = useState(false);
  const [poseError, setPoseError] = useState<string | null>(null);

  const [stageMode, setStageMode] = useState<WardrobeStageMode>('2d');
  const [splitRatio, setSplitRatio] = useState(0.5);
  const [holdingOriginal, setHoldingOriginal] = useState(false);

  const [activeSlot, setActiveSlot] = useState<GarmentSlot>('outerwear');
  const [customGarments, setCustomGarments] = useState<GarmentItem[]>([]);
  const [outfit, setOutfit] = useState<OutfitState>({});

  const [urlInput, setUrlInput] = useState('');
  const [isExtractingUrl, setIsExtractingUrl] = useState(false);
  const [importNotice, setImportNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  const [sliderMode, setSliderMode] = useState<FitSliderMode>('scale');
  const [aiConfig, setAiConfig] = useState<AiTryOnConfig>(() => loadAiTryOnConfig());
  const [aiSettingsOpen, setAiSettingsOpen] = useState(false);
  const [isAiBusy, setIsAiBusy] = useState(false);
  const [aiPreviewUrl, setAiPreviewUrl] = useState<string | null>(null);

  const starterWardrobe = useMemo(() => getStarterWardrobe(), []);
  const slotCatalog = useMemo(() => {
    const customForSlot = customGarments.filter((g) => g.slot === activeSlot);
    const starterForSlot = starterWardrobe.filter((g) => g.slot === activeSlot);
    return [...customForSlot, ...starterForSlot];
  }, [customGarments, starterWardrobe, activeSlot]);

  const equippedList = useMemo(
    () => GARMENT_SLOTS.map((s) => outfit[s.id]).filter(Boolean),
    [outfit]
  );

  // Process full-body photo via MediaPipe PoseLandmarker + Segmentation
  const processFullBodyCanvas = useCallback(async (rawCanvas: HTMLCanvasElement) => {
    const scaled = scaleBodyImageToCanvas(rawCanvas);
    setIsAnalyzingPose(true);
    setPoseError(null);
    setAiPreviewUrl(null);
    try {
      const result = await analyzeFullBodyPose(scaled);
      setBodyCanvas(scaled);
      setPose(result);
    } catch (err) {
      setPoseError(
        err instanceof Error
          ? err.message
          : '人体姿态识别失败，请更换光线清晰、人物站立完整的全身照片。'
      );
    } finally {
      setIsAnalyzingPose(false);
    }
  }, []);

  const handleUploadBodyFile = useCallback(
    (file: File) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        processFullBodyCanvas(scaleBodyImageToCanvas(img));
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        setPoseError('全身照加载失败，请确认格式为 JPG / PNG / WebP。');
      };
      img.src = url;
    },
    [processFullBodyCanvas]
  );

  const handleUseDemoFullBody = useCallback(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => processFullBodyCanvas(scaleBodyImageToCanvas(img));
    img.onerror = () => setPoseError('演示全身模特照加载失败，请直接上传您的全身照片。');
    img.src = './samples/demo-fullbody.jpg';
  }, [processFullBodyCanvas]);

  // Add a garment from raw image data URL/src into the current active slot with auto-cutout
  const importGarmentFromSrc = useCallback(
    async (
      src: string,
      opts: { name: string; source: GarmentSource; sourceUrl?: string; slot?: GarmentSlot }
    ) => {
      const targetSlot = opts.slot || activeSlot;
      const img = await loadImageElement(src);
      const defaultFit = createDefaultFitConfig(targetSlot);
      const processed = processGarmentImage(img, defaultFit.cutoutSensitivity, true);

      // Normalize original snapshot to canvas dataUrl so cutout threshold can be tuned live later
      const normCanvas = document.createElement('canvas');
      const maxOrig = 720;
      const sc = Math.min(1, maxOrig / Math.max(1, img.naturalWidth || img.width, img.naturalHeight || img.height));
      normCanvas.width = Math.max(4, Math.round((img.naturalWidth || img.width) * sc));
      normCanvas.height = Math.max(4, Math.round((img.naturalHeight || img.height) * sc));
      normCanvas.getContext('2d')!.drawImage(img, 0, 0, normCanvas.width, normCanvas.height);

      const item: GarmentItem = {
        id: `custom-${targetSlot}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        slot: targetSlot,
        name: opts.name.slice(0, 40) || `${GARMENT_SLOT_MAP[targetSlot].label}单品`,
        brand: opts.source === 'url' ? '网页导入' : opts.source === 'paste' ? '剪贴板粘贴' : '本地上传',
        source: opts.source,
        sourceUrl: opts.sourceUrl,
        originalDataUrl: normCanvas.toDataURL('image/png'),
        cutoutDataUrl: processed.cutoutDataUrl,
        dominantHex: processed.dominantHex,
        alreadyTransparent: processed.alreadyTransparent,
        fabricNote: processed.alreadyTransparent ? '原生透明底图' : '已自动智能抠图'
      };

      setCustomGarments((prev) => [item, ...prev]);
      setOutfit((prev) => ({
        ...prev,
        [targetSlot]: {
          item,
          fit: defaultFit,
          visible: true
        }
      }));
      setAiPreviewUrl(null);
    },
    [activeSlot]
  );

  const handleUploadGarmentFile = useCallback(
    async (file: File) => {
      setImportNotice(null);
      const url = URL.createObjectURL(file);
      try {
        await importGarmentFromSrc(url, {
          name: file.name.replace(/\.[a-z0-9]+$/i, '') || '本地服饰',
          source: 'upload'
        });
        setImportNotice({
          type: 'ok',
          text: `已导入并穿戴到「${GARMENT_SLOT_MAP[activeSlot].label}」`
        });
      } catch (err) {
        setImportNotice({
          type: 'err',
          text: err instanceof Error ? err.message : '服饰图片导入失败'
        });
      } finally {
        URL.revokeObjectURL(url);
      }
    },
    [activeSlot, importGarmentFromSrc]
  );

  // Global Ctrl+V clipboard image paste while Wardrobe Studio is active
  useEffect(() => {
    if (!isActive) return;
    const onPaste = async (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const entry of Array.from(items)) {
        if (entry.type.startsWith('image/')) {
          const blob = entry.getAsFile();
          if (!blob) continue;
          e.preventDefault();
          const url = URL.createObjectURL(blob);
          try {
            await importGarmentFromSrc(url, {
              name: `粘贴${GARMENT_SLOT_MAP[activeSlot].label}`,
              source: 'paste'
            });
            setImportNotice({
              type: 'ok',
              text: `已从剪贴板智能抠图并试穿至「${GARMENT_SLOT_MAP[activeSlot].label}」`
            });
          } catch (err) {
            setImportNotice({
              type: 'err',
              text: err instanceof Error ? err.message : '粘贴图片解析失败'
            });
          } finally {
            URL.revokeObjectURL(url);
          }
          break;
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [isActive, activeSlot, importGarmentFromSrc]);

  const handleExtractFromUrl = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const raw = urlInput.trim();
    if (!raw) return;
    setIsExtractingUrl(true);
    setImportNotice(null);
    try {
      const data = await extractGarmentFromUrlClient(raw);
      if (!data.ok || !data.dataUrl) {
        setImportNotice({
          type: 'err',
          text: data.error || '未能从该链接提取服饰主图，请复制商品图后按 Ctrl+V 粘贴。'
        });
        return;
      }
      await importGarmentFromSrc(data.dataUrl, {
        name: data.title || '链接导入服饰',
        source: 'url',
        sourceUrl: raw
      });
      setUrlInput('');
      setImportNotice({
        type: 'ok',
        text: `已成功提取并试穿「${data.title || GARMENT_SLOT_MAP[activeSlot].label}」`
      });
    } catch (err) {
      setImportNotice({
        type: 'err',
        text:
          err instanceof Error
            ? `链接解析失败：${err.message}`
            : '当前环境不支持跨站抓图，请直接复制商品图后按 Ctrl+V 粘贴。'
      });
    } finally {
      setIsExtractingUrl(false);
    }
  };

  // Re-render 2D outfit onto display canvas whenever pose, outfit, or split state changes
  useEffect(() => {
    if (!bodyCanvas || !pose || !displayCanvasRef.current || stageMode === '3d') return;
    let cancelled = false;
    const renderCfg: OutfitState = holdingOriginal ? {} : outfit;
    const split = stageMode === 'split' && !holdingOriginal ? splitRatio : 0;

    renderOutfit2D({
      sourceCanvas: bodyCanvas,
      pose,
      outfit: renderCfg,
      splitRatio: split,
      targetCanvas: displayCanvasRef.current
    }).catch((err) => {
      if (!cancelled) console.error('Outfit 2D render failed:', err);
    });

    return () => {
      cancelled = true;
    };
  }, [bodyCanvas, pose, outfit, stageMode, splitRatio, holdingOriginal]);

  const activeEquipped = outfit[activeSlot];

  const handleSelectGarment = (item: GarmentItem) => {
    setAiPreviewUrl(null);
    setOutfit((prev) => {
      const current = prev[item.slot];
      if (current && current.item.id === item.id) {
        const next = { ...prev };
        delete next[item.slot];
        return next;
      }
      return {
        ...prev,
        [item.slot]: {
          item,
          fit: createDefaultFitConfig(item.slot),
          visible: true
        }
      };
    });
  };

  const updateActiveFit = (patch: Partial<GarmentFitConfig>) => {
    setAiPreviewUrl(null);
    setOutfit((prev) => {
      const curr = prev[activeSlot];
      if (!curr) return prev;
      return {
        ...prev,
        [activeSlot]: {
          ...curr,
          fit: { ...curr.fit, ...patch }
        }
      };
    });
  };

  const handleSensitivityChange = async (nextSens: number) => {
    const curr = outfit[activeSlot];
    if (!curr) return;
    updateActiveFit({ cutoutSensitivity: nextSens });

    if (curr.item.source === 'starter' || curr.item.alreadyTransparent) return;
    try {
      const img = await loadImageElement(curr.item.originalDataUrl);
      const processed = processGarmentImage(img, nextSens, true);
      const updatedItem: GarmentItem = {
        ...curr.item,
        cutoutDataUrl: processed.cutoutDataUrl,
        dominantHex: processed.dominantHex
      };
      setCustomGarments((prev) => prev.map((g) => (g.id === updatedItem.id ? updatedItem : g)));
      setOutfit((prev) => {
        const latest = prev[activeSlot];
        if (!latest || latest.item.id !== updatedItem.id) return prev;
        return {
          ...prev,
          [activeSlot]: {
            ...latest,
            item: updatedItem
          }
        };
      });
    } catch {
      // ignore cutout re-run failure
    }
  };

  const handleExport2D = () => {
    if (aiPreviewUrl) {
      void saveOrShareImage(aiPreviewUrl, 'atelier-wardrobe-ai-tryon.png', 'AI 虚拟试穿效果图');
      return;
    }
    if (!displayCanvasRef.current) return;
    void saveOrShareImage(
      displayCanvasRef.current.toDataURL('image/png'),
      'atelier-wardrobe-tryon.png',
      '全身穿搭试衣效果图'
    );
  };

  const handleRunAiEnhance = async (mode: 'enhance' | 'multiview') => {
    if (!aiConfig.apiKey.trim()) {
      setAiSettingsOpen(true);
      return;
    }
    if (!bodyCanvas || !pose || !displayCanvasRef.current) return;
    setIsAiBusy(true);
    setImportNotice(null);
    try {
      const rendered = await renderOutfit2D({
        sourceCanvas: bodyCanvas,
        pose,
        outfit
      });
      const outUrl =
        mode === 'multiview'
          ? await generateMultiViewWithAI(aiConfig, bodyCanvas, rendered, outfit)
          : await enhanceTryOnWithAI(aiConfig, bodyCanvas, rendered, outfit);
      setAiPreviewUrl(outUrl);
      setImportNotice({
        type: 'ok',
        text: mode === 'multiview' ? 'AI 360° 四视角图生成完成' : 'AI 超写实光影褶皱精修完成'
      });
    } catch (err) {
      setImportNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'AI 精修请求失败'
      });
    } finally {
      setIsAiBusy(false);
    }
  };

  const handleSplitDrag = (clientX: number) => {
    const box = stageBoxRef.current?.getBoundingClientRect();
    if (!box || box.width <= 0) return;
    const r = Math.max(0.06, Math.min(0.94, (clientX - box.left) / box.width));
    setSplitRatio(r);
  };

  const sliderValue = (() => {
    if (!activeEquipped) return 0.5;
    if (sliderMode === 'scale') return (activeEquipped.fit.scale - 0.5) / 1.1; // 0.5..1.6 -> 0..1
    if (sliderMode === 'relight') return activeEquipped.fit.relightStrength;
    if (sliderMode === 'rotate') return (activeEquipped.fit.rotationDeg + 25) / 50; // -25..25 -> 0..1
    if (sliderMode === 'opacity') return activeEquipped.fit.opacity;
    return activeEquipped.fit.cutoutSensitivity;
  })();

  const handleSliderChange = (v: number) => {
    if (!activeEquipped) return;
    if (sliderMode === 'scale') updateActiveFit({ scale: Number((0.5 + v * 1.1).toFixed(3)) });
    else if (sliderMode === 'relight') updateActiveFit({ relightStrength: v });
    else if (sliderMode === 'rotate') updateActiveFit({ rotationDeg: Math.round(v * 50 - 25) });
    else if (sliderMode === 'opacity') updateActiveFit({ opacity: Math.max(0.25, v) });
    else handleSensitivityChange(v);
  };

  return (
    <div className="mx-auto w-full max-w-[1600px] flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-12 lg:grid-rows-[minmax(0,1fr)] gap-2 sm:gap-4 p-2 sm:p-5 overflow-hidden">
      <input
        ref={bodyInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleUploadBodyFile(f);
          e.target.value = '';
        }}
      />
      <input
        ref={garmentInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleUploadGarmentFile(f);
          e.target.value = '';
        }}
      />

      {/* LEFT / TOP: Interactive Full-Body 2D & 3D 360° Stage */}
      <section className="h-[43dvh] shrink-0 lg:shrink lg:h-full lg:col-span-7 min-h-0 overflow-hidden">
        <div
          className="relative flex flex-col h-full rounded-2xl border border-[#EAE2DD] bg-white shadow-sm overflow-hidden"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0];
            if (f && f.type.startsWith('image/')) handleUploadBodyFile(f);
          }}
        >
          {!bodyCanvas ? (
            <div className="flex-1 flex flex-col items-center justify-center p-5 sm:p-8 text-center bg-gradient-to-b from-[#FAF7F5] to-white">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#9E2A3B]/10 text-[#9E2A3B]">
                <Shirt className="h-6 w-6" />
              </div>
              <h2 className="text-base sm:text-lg font-bold text-[#1C1817]">
                上传全身人像照片，开启 9 部位试衣与 3D 360° 试穿
              </h2>
              <p className="mt-1.5 max-w-md text-xs text-[#6E625F] leading-relaxed">
                支持帽子、眼镜、围巾、上衣、外套、腰带、裤子、袜子、鞋子自由叠穿；可直接上传/粘贴服饰图或贴入官网链接，并支持 3D 全身旋转效果。
              </p>

              {poseError && (
                <div className="mt-3 max-w-full sm:max-w-md rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 break-words overflow-hidden">
                  {poseError}
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => bodyInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#9E2A3B] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#821E2D] cursor-pointer"
                >
                  <ImagePlus className="h-4 w-4" />
                  上传全身照
                </button>
                <button
                  type="button"
                  onClick={handleUseDemoFullBody}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#1C1817] bg-[#1C1817] px-4 py-2 text-xs font-semibold text-white hover:bg-[#332D2B] cursor-pointer"
                >
                  <Sparkles className="h-4 w-4" />
                  使用内置全身模特
                </button>
                <button
                  type="button"
                  onClick={() => onOpenCameraForFullBody(processFullBodyCanvas)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAE2DD] bg-white px-4 py-2 text-xs font-medium text-[#1C1817] hover:bg-[#FAF7F5] cursor-pointer"
                >
                  <Camera className="h-4 w-4 text-[#9E2A3B]" />
                  拍照试衣
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Stage Toolbar */}
              <div className="shrink-0 flex flex-wrap items-center justify-between gap-1.5 border-b border-[#EAE2DD] bg-white/95 px-2.5 sm:px-3.5 py-2">
                <div className="flex items-center gap-1 rounded-xl bg-[#F6F1EE] p-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setStageMode('2d');
                      setAiPreviewUrl(null);
                    }}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                      stageMode === '2d' && !aiPreviewUrl
                        ? 'bg-[#1C1817] text-white shadow-xs'
                        : 'text-[#6E625F] hover:text-[#1C1817]'
                    }`}
                  >
                    2D 拟真试穿
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStageMode('split');
                      setAiPreviewUrl(null);
                    }}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                      stageMode === 'split'
                        ? 'bg-[#1C1817] text-white shadow-xs'
                        : 'text-[#6E625F] hover:text-[#1C1817]'
                    }`}
                  >
                    <SplitSquareHorizontal className="h-3 w-3" />
                    对比拉杆
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStageMode('3d');
                      setAiPreviewUrl(null);
                    }}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                      stageMode === '3d'
                        ? 'bg-[#9E2A3B] text-white shadow-xs'
                        : 'text-[#6E625F] hover:text-[#1C1817]'
                    }`}
                  >
                    <Box className="h-3 w-3" />
                    3D 360° 旋转
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  {stageMode !== '3d' && (
                    <button
                      type="button"
                      onPointerDown={() => setHoldingOriginal(true)}
                      onPointerUp={() => setHoldingOriginal(false)}
                      onPointerLeave={() => setHoldingOriginal(false)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#EAE2DD] bg-white px-2 py-1 text-[11px] font-medium text-[#1C1817] hover:bg-[#FAF7F5] cursor-pointer select-none"
                    >
                      <Eye className="h-3 w-3 text-[#9E2A3B]" />
                      <span>按住看原图</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleRunAiEnhance('enhance')}
                    disabled={isAiBusy}
                    title="使用可选 AI 图像引擎精修服装光影与真实褶皱"
                    className="inline-flex items-center gap-1 rounded-lg border border-[#EAE2DD] bg-[#FFF8F6] px-2 py-1 text-[11px] font-medium text-[#9E2A3B] hover:bg-[#9E2A3B] hover:text-white transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {isAiBusy ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Wand2 className="h-3 w-3" />
                    )}
                    <span className="hidden sm:inline">AI 超写实</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAiSettingsOpen(true)}
                    title="配置 AI Key（本地 2D/3D 免费可用，无需配置）"
                    className="rounded-lg border border-[#EAE2DD] bg-white p-1 text-[#6E625F] hover:text-[#1C1817] cursor-pointer"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => bodyInputRef.current?.click()}
                    title="更换全身照"
                    className="inline-flex items-center gap-1 rounded-lg border border-[#EAE2DD] bg-white px-2 py-1 text-[11px] font-medium text-[#1C1817] hover:bg-[#FAF7F5] cursor-pointer"
                  >
                    <ImagePlus className="h-3 w-3 text-[#9E2A3B]" />
                    <span className="hidden sm:inline">换全身照</span>
                  </button>

                  {stageMode !== '3d' && (
                    <button
                      type="button"
                      onClick={handleExport2D}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#9E2A3B] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#821E2D] cursor-pointer"
                    >
                      <Download className="h-3 w-3" />
                      <span className="hidden sm:inline">导出图</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setBodyCanvas(null);
                      setPose(null);
                      setAiPreviewUrl(null);
                    }}
                    title="重置全身照片"
                    className="rounded-lg border border-[#EAE2DD] bg-white p-1 text-[#6E625F] hover:text-[#1C1817] cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Stage Canvas / 3D Viewport */}
              <div className="relative flex-1 min-h-0 flex flex-col p-2 sm:p-3 bg-[#FAF7F5]/60">
                {stageMode === '3d' && isActive ? (
                  <TryOn3DStage
                    pose={pose}
                    outfit={outfit}
                    onExportLookbook={(dataUrl, label) => {
                      void saveOrShareImage(
                        dataUrl,
                        `atelier-wardrobe-${label}.png`,
                        '3D 360° 全身穿搭四视角图'
                      );
                    }}
                  />
                ) : (
                  <div
                    ref={stageBoxRef}
                    className="relative flex-1 min-h-0 flex items-center justify-center rounded-xl overflow-hidden bg-[#EFE8E3]"
                  >
                    {aiPreviewUrl ? (
                      <div className="relative h-full w-full flex items-center justify-center">
                        <img
                          src={aiPreviewUrl}
                          alt="AI 超写实试穿结果"
                          className="max-h-full max-w-full object-contain"
                        />
                        <button
                          type="button"
                          onClick={() => setAiPreviewUrl(null)}
                          className="absolute top-3 right-3 rounded-full bg-black/75 px-3 py-1 text-[11px] font-medium text-white cursor-pointer"
                        >
                          返回实时 2D 试穿
                        </button>
                      </div>
                    ) : (
                      <>
                        <canvas
                          ref={displayCanvasRef}
                          data-testid="wardrobe-2d-canvas"
                          className="max-h-full max-w-full object-contain shadow-sm"
                        />
                        {stageMode === 'split' && !holdingOriginal && (
                          <div
                            onPointerDown={(e) => {
                              e.currentTarget.setPointerCapture?.(e.pointerId);
                              handleSplitDrag(e.clientX);
                            }}
                            onPointerMove={(e) => {
                              if (e.buttons > 0) handleSplitDrag(e.clientX);
                            }}
                            style={{ left: `${splitRatio * 100}%` }}
                            className="absolute inset-y-0 -ml-3 w-6 flex items-center justify-center cursor-ew-resize touch-none"
                          >
                            <div className="h-full w-0.5 bg-white shadow" />
                            <div className="absolute rounded-full bg-[#1C1817] px-1.5 py-1 text-[9px] font-bold text-white shadow-md whitespace-nowrap">
                              对比
                            </div>
                          </div>
                        )}
                      </>
                    )}

                    {/* Pose coverage badge */}
                    {pose && (
                      <div className="pointer-events-none absolute top-2.5 left-2.5 flex items-center gap-1.5 rounded-full bg-white/88 backdrop-blur-md px-2.5 py-1 text-[10px] font-medium text-[#1C1817] shadow-xs border border-[#EAE2DD]">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        <span>
                          {pose.coverage === 'full'
                            ? '33 关节全身骨架已锁定'
                            : '上半身骨架已锁定（下肢智能推算）'}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {/* Bottom Active Outfit Summary Bar */}
                <div className="shrink-0 mt-2 flex items-center justify-between gap-2 rounded-xl border border-[#EAE2DD] bg-white px-2.5 py-1.5">
                  <div className="flex flex-wrap items-center gap-1 min-w-0">
                    {equippedList.length === 0 ? (
                      <span className="text-[11px] text-[#6E625F]">
                        点击右侧「9 部位」选单，一键试穿或上传/粘贴任意服装图片
                      </span>
                    ) : (
                      equippedList.map((eq) => (
                        <button
                          key={eq!.item.id}
                          type="button"
                          onClick={() => {
                            setActiveSlot(eq!.item.slot);
                          }}
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium cursor-pointer ${
                            activeSlot === eq!.item.slot
                              ? 'border-[#9E2A3B] bg-[#FFF5F5] text-[#9E2A3B]'
                              : 'border-[#EAE2DD] bg-[#FAF7F5] text-[#473E3C]'
                          }`}
                        >
                          <span
                            className="h-2 w-2 rounded-full border border-black/15"
                            style={{ backgroundColor: eq!.item.dominantHex }}
                          />
                          <span>{GARMENT_SLOT_MAP[eq!.item.slot].shortLabel}</span>
                          <span
                            role="button"
                            aria-label={`脱下${GARMENT_SLOT_MAP[eq!.item.slot].label}`}
                            onClick={(ev) => {
                              ev.stopPropagation();
                              setOutfit((prev) => {
                                const next = { ...prev };
                                delete next[eq!.item.slot];
                                return next;
                              });
                            }}
                            className="ml-0.5 text-[#8A7D7A] hover:text-red-600"
                          >
                            ×
                          </span>
                        </button>
                      ))
                    )}
                  </div>

                  {equippedList.length > 0 && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      {aiConfig.apiKey.trim() && (
                        <button
                          type="button"
                          onClick={() => handleRunAiEnhance('multiview')}
                          disabled={isAiBusy}
                          className="rounded-lg border border-[#EAE2DD] px-2 py-0.5 text-[10px] font-medium text-[#9E2A3B] hover:bg-[#FFF5F5] cursor-pointer"
                        >
                          AI 360°图
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setOutfit({});
                          setAiPreviewUrl(null);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#EAE2DD] px-2 py-0.5 text-[10px] font-medium text-[#6E625F] hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                        清空
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {isAnalyzingPose && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-white/82 backdrop-blur-xs">
              <Loader2 className="h-7 w-7 animate-spin text-[#9E2A3B]" />
              <p className="mt-2 text-xs font-medium text-[#1C1817]">
                正在本地识别全身 33 个骨骼点与人物抠像轮廓…
              </p>
            </div>
          )}
        </div>
      </section>

      {/* RIGHT / BOTTOM: Vertical 3-Column Wardrobe Panel */}
      <section className="flex-1 min-h-0 lg:h-full lg:col-span-5 overflow-hidden">
        <div className="flex flex-col h-full rounded-2xl border border-[#EAE2DD] bg-white shadow-sm overflow-hidden">
          <div className="flex flex-1 min-h-0">
            {/* COLUMN 1: Left Vertical 9-Slot Rail */}
            <nav
              aria-label="全身试穿部位导航"
              className="w-[70px] sm:w-[78px] shrink-0 border-r border-[#EAE2DD] bg-[#FAF7F5] p-1.5 flex flex-col gap-1 overflow-y-auto"
            >
              <p className="px-1 pt-0.5 text-[9px] font-semibold text-[#8A7D7A] uppercase tracking-wider">
                试穿部位
              </p>
              {GARMENT_SLOTS.map((slot) => {
                const Icon = SLOT_ICONS[slot.id];
                const isSelected = activeSlot === slot.id;
                const isEquipped = Boolean(outfit[slot.id]?.visible);
                return (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => setActiveSlot(slot.id)}
                    className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-2 text-center transition-all cursor-pointer shrink-0 ${
                      isSelected
                        ? 'bg-[#1C1817] text-white shadow-xs'
                        : 'bg-white/70 text-[#473E3C] hover:bg-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span className="text-[11px] font-semibold leading-tight">{slot.shortLabel}</span>
                    {isEquipped && (
                      <span
                        className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full border border-white"
                        style={{ backgroundColor: outfit[slot.id]?.item.dominantHex || '#9E2A3B' }}
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            {/* COLUMN 2: Garment Import + Gallery */}
            <div className="flex-1 min-w-0 flex flex-col overflow-hidden bg-white">
              {/* Compact Import Header */}
              <div className="shrink-0 border-b border-[#EAE2DD] p-2.5 space-y-2 bg-white">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold text-[#1C1817]">
                      {GARMENT_SLOT_MAP[activeSlot].label} · 单品库
                    </h3>
                    <p className="text-[10px] text-[#6E625F] truncate">
                      {GARMENT_SLOT_MAP[activeSlot].description}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => garmentInputRef.current?.click()}
                    className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-[#9E2A3B] px-2 sm:px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#821E2D] cursor-pointer whitespace-nowrap"
                  >
                    <Upload className="h-3 w-3 shrink-0" />
                    <span>上传衣图</span>
                  </button>
                </div>

                {/* URL Extractor Form */}
                <form onSubmit={handleExtractFromUrl} className="flex items-center gap-1.5">
                  <div className="relative flex-1 min-w-0">
                    <Link2 className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#8A7D7A]" />
                    <input
                      type="url"
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      placeholder="贴入官网/商品链接或图片直链…"
                      className="w-full rounded-lg border border-[#EAE2DD] bg-[#FAF7F5] pl-7 pr-2 py-1.5 text-[11px] text-[#1C1817] placeholder:text-[#9A8E8B] focus:border-[#9E2A3B] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isExtractingUrl || !urlInput.trim()}
                    className="shrink-0 rounded-lg border border-[#1C1817] bg-[#1C1817] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#332D2B] disabled:opacity-40 cursor-pointer"
                  >
                    {isExtractingUrl ? '提取中' : '提取'}
                  </button>
                </form>

                <div className="flex items-center justify-between gap-2 text-[10px] text-[#6E625F]">
                  <span className="inline-flex items-center gap-1">
                    <ClipboardPaste className="h-3 w-3 text-[#9E2A3B]" />
                    <span>提示：复制商品主图后直接按 Ctrl+V 自动抠图上身</span>
                  </span>
                </div>

                {importNotice && (
                  <div
                    className={`rounded-lg px-2.5 py-1.5 text-[10px] leading-snug ${
                      importNotice.type === 'ok'
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-amber-50 text-amber-900 border border-amber-200'
                    }`}
                  >
                    {importNotice.text}
                  </div>
                )}
              </div>

              {/* Vertical Garment Grid */}
              <div className="flex-1 min-h-0 overflow-y-auto p-2.5">
                <div className="grid grid-cols-2 gap-2">
                  {slotCatalog.map((item) => {
                    const selected = outfit[item.slot]?.item.id === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectGarment(item)}
                        className={`group relative flex flex-col rounded-xl border p-2 text-left transition-all cursor-pointer ${
                          selected
                            ? 'border-[#9E2A3B] bg-[#FFF8F7] ring-1 ring-[#9E2A3B]/40'
                            : 'border-[#EAE2DD] bg-white hover:border-[#C9B8AE]'
                        }`}
                      >
                        <div className="relative h-24 w-full rounded-lg bg-[#F6F1EE] flex items-center justify-center overflow-hidden p-1.5">
                          <img
                            src={item.cutoutDataUrl}
                            alt={item.name}
                            className="max-h-full max-w-full object-contain drop-shadow-xs transition-transform group-hover:scale-105"
                          />
                          {selected && (
                            <span className="absolute top-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#9E2A3B] text-white">
                              <Check className="h-2.5 w-2.5" />
                            </span>
                          )}
                          <span className="absolute bottom-1 left-1 rounded bg-white/85 px-1 py-0.5 text-[9px] font-medium text-[#6E625F]">
                            {item.source === 'starter' ? '内置示范' : '已导入'}
                          </span>
                        </div>

                        <div className="mt-1.5 min-w-0">
                          <p className="text-[11px] font-semibold text-[#1C1817] truncate">
                            {item.name}
                          </p>
                          <p className="text-[9px] text-[#6E625F] truncate">
                            {item.brand || 'Atelier'} · {item.fabricNote || '拟真织物'}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* COLUMN 3: Right Vertical Slider & Micro-Adjust Rail */}
            <aside className="w-[66px] sm:w-[72px] shrink-0 border-l border-[#EAE2DD] bg-[#FAF7F5] p-1.5 flex flex-col items-center gap-1.5 overflow-hidden">
              <div className="w-full grid grid-cols-1 gap-1 shrink-0">
                {(
                  [
                    { id: 'scale', label: '缩放' },
                    { id: 'relight', label: '光影' },
                    { id: 'rotate', label: '角度' },
                    { id: 'opacity', label: '显色' },
                    { id: 'cutout', label: '抠图' }
                  ] as { id: FitSliderMode; label: string }[]
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSliderMode(m.id)}
                    className={`rounded-lg py-1 text-[10px] font-semibold cursor-pointer ${
                      sliderMode === m.id
                        ? 'bg-[#1C1817] text-white'
                        : 'bg-white text-[#473E3C] border border-[#EAE2DD]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="flex-1 min-h-0 w-full flex items-center justify-center py-0.5">
                <VerticalSlider
                  value={sliderValue}
                  disabled={!activeEquipped}
                  accentColor="#9E2A3B"
                  topLabel="大"
                  bottomLabel="小"
                  onChange={handleSliderChange}
                  testId="wardrobe-vertical-slider"
                />
              </div>

              {/* Directional Micro-Nudge Pad + Body Clip + Reset */}
              <div className="shrink-0 w-full space-y-1">
                <div className="grid grid-cols-3 gap-0.5">
                  <div />
                  <button
                    type="button"
                    disabled={!activeEquipped}
                    onClick={() =>
                      updateActiveFit({ offsetY: (activeEquipped?.fit.offsetY || 0) - 0.03 })
                    }
                    className="rounded border border-[#EAE2DD] bg-white p-1 flex justify-center text-[#1C1817] disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowUp className="h-2.5 w-2.5" />
                  </button>
                  <div />
                  <button
                    type="button"
                    disabled={!activeEquipped}
                    onClick={() =>
                      updateActiveFit({ offsetX: (activeEquipped?.fit.offsetX || 0) - 0.03 })
                    }
                    className="rounded border border-[#EAE2DD] bg-white p-1 flex justify-center text-[#1C1817] disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowLeft className="h-2.5 w-2.5" />
                  </button>
                  <button
                    type="button"
                    disabled={!activeEquipped}
                    onClick={() => updateActiveFit(createDefaultFitConfig(activeSlot))}
                    title="重置当前单品微调"
                    className="rounded border border-[#EAE2DD] bg-white p-1 flex justify-center text-[#9E2A3B] disabled:opacity-35 cursor-pointer"
                  >
                    <RotateCcw className="h-2.5 w-2.5" />
                  </button>
                  <button
                    type="button"
                    disabled={!activeEquipped}
                    onClick={() =>
                      updateActiveFit({ offsetX: (activeEquipped?.fit.offsetX || 0) + 0.03 })
                    }
                    className="rounded border border-[#EAE2DD] bg-white p-1 flex justify-center text-[#1C1817] disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowRight className="h-2.5 w-2.5" />
                  </button>
                  <div />
                  <button
                    type="button"
                    disabled={!activeEquipped}
                    onClick={() =>
                      updateActiveFit({ offsetY: (activeEquipped?.fit.offsetY || 0) + 0.03 })
                    }
                    className="rounded border border-[#EAE2DD] bg-white p-1 flex justify-center text-[#1C1817] disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowDown className="h-2.5 w-2.5" />
                  </button>
                  <div />
                </div>

                <button
                  type="button"
                  disabled={!activeEquipped}
                  onClick={() =>
                    updateActiveFit({ clipToBody: !(activeEquipped?.fit.clipToBody ?? true) })
                  }
                  className={`w-full rounded-lg py-1 text-[9px] font-semibold border cursor-pointer disabled:opacity-35 ${
                    activeEquipped?.fit.clipToBody
                      ? 'border-[#9E2A3B] bg-[#FFF5F5] text-[#9E2A3B]'
                      : 'border-[#EAE2DD] bg-white text-[#6E625F]'
                  }`}
                >
                  {activeEquipped?.fit.clipToBody ? '贴合:开' : '贴合:关'}
                </button>
              </div>
            </aside>
          </div>
        </div>
      </section>

      <AiSettingsModal
        open={aiSettingsOpen}
        config={aiConfig}
        onSave={(next) => {
          setAiConfig(next);
          saveAiTryOnConfig(next);
        }}
        onClose={() => setAiSettingsOpen(false)}
      />
    </div>
  );
};

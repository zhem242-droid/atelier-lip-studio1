import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { Capacitor } from '@capacitor/core';
import { Camera, Download, ImagePlus, RotateCcw, Share, Shirt, Smartphone, Sparkles, X } from 'lucide-react';
import rawLipsticks from './data/lipsticks.json';
import { CameraModal } from './components/CameraModal';
import { CosmeticPanel } from './components/CosmeticPanel';
import { LicenseGate, LicenseStatusBadge } from './components/LicenseGate';
import { LipInitialDock } from './components/LipInitialDock';
import { PhotoStage, type StageViewMode } from './components/PhotoStage';
import { IS_LIP_ONLY_EDITION } from './config/edition';
import {
  applyEditionToShade,
  type LipstickEditionVariant
} from './data/lipstickMetadata';
import { FINISH_PRESETS, type FinishType } from './engine/colorScience';
import {
  checkStoredLicenseLocal,
  shouldRequireMobileLicenseGate,
  type LocalLicenseCheck
} from './engine/license/LicenseClient';
import {
  DEFAULT_FULL_FACE_CONFIG,
  getLipTypeOpticalDefaults,
  inferLipProductType,
  type CosmeticCategory,
  type CosmeticProductShade,
  type FullFaceMakeupConfig,
  type LipstickShade,
  type Point2D
} from './engine/CosmeticRegistry';
import { analyzeFaceImage, type FaceAnalysisResult } from './engine/FaceAnalyzer';
import { generateFaceCosmeticMaskCanvas } from './engine/FaceMaskGenerator';
import { createBlurredPhotoCanvas, generateLipMaskCanvas } from './engine/LipMaskGenerator';
import { LipstickWebGLRenderer } from './engine/LipstickWebGLRenderer';
import { saveOrShareImage } from './utils/saveImage';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const INITIAL_LIPSTICKS = rawLipsticks as CosmeticProductShade[];
const MAX_DIMENSION = 1600;
const FAVORITES_KEY = 'atelier-lip-favorites-v1';

const LazyWardrobeStudio = lazy(() =>
  import('./components/WardrobeStudio').then((m) => ({ default: m.WardrobeStudio }))
);

function scaleImageToCanvas(img: HTMLImageElement | HTMLCanvasElement): HTMLCanvasElement {
  const srcW = img instanceof HTMLCanvasElement ? img.width : img.naturalWidth || img.width;
  const srcH = img instanceof HTMLCanvasElement ? img.height : img.naturalHeight || img.height;
  const scale = Math.min(1, MAX_DIMENSION / Math.max(srcW, srcH));
  const w = Math.max(1, Math.round(srcW * scale));
  const h = Math.max(1, Math.round(srcH * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0, w, h);
  return canvas;
}

export function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const headerFileInputRef = useRef<HTMLInputElement | null>(null);
  const mainStageRef = useRef<HTMLElement | null>(null);
  const rendererRef = useRef<LipstickWebGLRenderer | null>(null);
  const sheetDragRef = useRef<{ startY: number; startPct: number } | null>(null);

  const [catalogs, setCatalogs] = useState<
    Partial<Record<CosmeticCategory, CosmeticProductShade[]>>
  >({
    lipstick: INITIAL_LIPSTICKS
  });
  const [loadingCategory, setLoadingCategory] = useState<CosmeticCategory | null>(null);

  const [sourceCanvas, setSourceCanvas] = useState<HTMLCanvasElement | null>(null);
  const [blurCanvas, setBlurCanvas] = useState<HTMLCanvasElement | null>(null);
  const [maskCanvas, setMaskCanvas] = useState<HTMLCanvasElement | null>(null);
  const [faceMaskCanvas, setFaceMaskCanvas] = useState<HTMLCanvasElement | null>(null);
  const [analysis, setAnalysis] = useState<FaceAnalysisResult | null>(null);
  const [outerLip, setOuterLip] = useState<Point2D[]>([]);
  const [innerLip, setInnerLip] = useState<Point2D[]>([]);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [activeCategory, setActiveCategory] = useState<CosmeticCategory>('lipstick');
  const [activeShades, setActiveShades] = useState<
    Partial<Record<CosmeticCategory, CosmeticProductShade>>
  >({});
  const [makeupConfig, setMakeupConfig] = useState<FullFaceMakeupConfig>(DEFAULT_FULL_FACE_CONFIG);

  const [viewMode, setViewMode] = useState<StageViewMode>('tryon');
  const [splitRatio, setSplitRatio] = useState(0.5);
  const [zoomToLips, setZoomToLips] = useState(false);
  const [holdingOriginal, setHoldingOriginal] = useState(false);
  const [adjustingContour, setAdjustingContour] = useState(false);
  const [filterByUndertone, setFilterByUndertone] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [studioMode, setStudioMode] = useState<'makeup' | 'wardrobe'>('makeup');
  const [wardrobeMounted, setWardrobeMounted] = useState(false);
  const [cameraCaptureHandler, setCameraCaptureHandler] = useState<
    ((canvas: HTMLCanvasElement) => void) | null
  >(null);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  const [gateRequired] = useState<boolean>(() => shouldRequireMobileLicenseGate());
  const [licenseState, setLicenseState] = useState<LocalLicenseCheck>(() =>
    checkStoredLicenseLocal()
  );
  const [licenseModalOpen, setLicenseModalOpen] = useState(false);
  const [iosInstallGuideOpen, setIosInstallGuideOpen] = useState(false);
  const [exportToast, setExportToast] = useState<{ ok: boolean; message: string } | null>(null);
  const exportToastTimerRef = useRef<number | null>(null);

  const showExportToast = useCallback((ok: boolean, message: string) => {
    setExportToast({ ok, message });
    if (exportToastTimerRef.current !== null) {
      window.clearTimeout(exportToastTimerRef.current);
    }
    exportToastTimerRef.current = window.setTimeout(() => {
      setExportToast(null);
      exportToastTimerRef.current = null;
    }, 3600);
  }, []);

  const isIosWebNotStandalone = useMemo(() => {
    if (typeof window === 'undefined' || Capacitor.isNativePlatform()) return false;
    const ua = navigator.userAgent || '';
    const isIos = /iPhone|iPad|iPod/i.test(ua);
    const isStandalone =
      (window.navigator as unknown as { standalone?: boolean }).standalone === true ||
      window.matchMedia?.('(display-mode: standalone)').matches;
    return isIos && !isStandalone;
  }, []);

  const [mobileSheetPct, setMobileSheetPct] = useState<number>(52);
  const [isDraggingSheet, setIsDraggingSheet] = useState<boolean>(false);

  const handleMobileSheetDragStart = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      sheetDragRef.current = { startY: e.clientY, startPct: mobileSheetPct };
      setIsDraggingSheet(true);
    },
    [mobileSheetPct]
  );

  const handleMobileSheetDragMove = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = sheetDragRef.current;
    const container = mainStageRef.current;
    if (!drag || !container) return;
    const rect = container.getBoundingClientRect();
    if (rect.height <= 0) return;
    const deltaPct = ((drag.startY - e.clientY) / rect.height) * 100;
    const nextPct = Math.max(16, Math.min(84, drag.startPct + deltaPct));
    setMobileSheetPct(Math.round(nextPct * 10) / 10);
  }, []);

  const handleMobileSheetDragEnd = useCallback(() => {
    sheetDragRef.current = null;
    setIsDraggingSheet(false);
    setMobileSheetPct((curr) => (curr <= 22 ? 17 : curr));
  }, []);

  const handleSetMobileSheetPreset = useCallback((pct: number) => {
    setMobileSheetPct(Math.max(16, Math.min(84, pct)));
  }, []);

  // Periodic local Ed25519 & expiry verification (zero network dependency)
  useEffect(() => {
    setLicenseState(checkStoredLicenseLocal());
    const localTimer = setInterval(() => {
      setLicenseState(checkStoredLicenseLocal());
    }, 15_000);
    return () => {
      clearInterval(localTimer);
    };
  }, []);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  // Lazy-load additional cosmetic category catalogs on tab switch (Full edition only)
  const handleChangeCategory = useCallback(
    async (cat: CosmeticCategory) => {
      if (IS_LIP_ONLY_EDITION) {
        setActiveCategory('lipstick');
        return;
      }
      setActiveCategory(cat);
      if (catalogs[cat]) return;

      setLoadingCategory(cat);
      try {
        let loaded: CosmeticProductShade[] = [];
        if (cat === 'blush') loaded = (await import('./data/blushes.json')).default as CosmeticProductShade[];
        else if (cat === 'eyeshadow') loaded = (await import('./data/eyeshadows.json')).default as CosmeticProductShade[];
        else if (cat === 'brow') loaded = (await import('./data/brows.json')).default as CosmeticProductShade[];
        else if (cat === 'foundation') loaded = (await import('./data/foundations.json')).default as CosmeticProductShade[];
        else return;

        setCatalogs((prev) => ({ ...prev, [cat]: loaded }));
      } catch (err) {
        console.error('Failed to load catalog:', cat, err);
      } finally {
        setLoadingCategory((curr) => (curr === cat ? null : curr));
      }
    },
    [catalogs]
  );

  const currentCatalog = catalogs[activeCategory] || [];
  const brandCount = useMemo(
    () => new Set(currentCatalog.map((s) => s.brandId)).size,
    [currentCatalog]
  );

  const [favorites, setFavorites] = useState<Set<string>>(() => {
    try {
      const saved = localStorage.getItem(FAVORITES_KEY);
      return saved ? new Set(JSON.parse(saved) as string[]) : new Set();
    } catch {
      return new Set();
    }
  });

  const [compareShades, setCompareShades] = useState<LipstickShade[]>([]);
  const compareIds = useMemo(() => new Set(compareShades.map((s) => s.id)), [compareShades]);

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(Array.from(favorites)));
    } catch {
      // ignore storage quota errors
    }
  }, [favorites]);

  const processPortraitCanvas = useCallback(async (rawCanvas: HTMLCanvasElement) => {
    const scaled = scaleImageToCanvas(rawCanvas);
    setIsAnalyzing(true);
    setError(null);
    setZoomToLips(false);
    setAdjustingContour(false);

    try {
      const faceResult = await analyzeFaceImage(scaled);
      const blurred = createBlurredPhotoCanvas(scaled, faceResult.lipBounds.height);
      setSourceCanvas(scaled);
      setBlurCanvas(blurred);
      setAnalysis(faceResult);
      setOuterLip(faceResult.defaultOuterLip.map((p) => ({ ...p })));
      setInnerLip(faceResult.defaultInnerLip.map((p) => ({ ...p })));
    } catch (err) {
      setError(err instanceof Error ? err.message : '人脸分析失败，请换一张清晰正面人像照片。');
    } finally {
      setIsAnalyzing(false);
    }
  }, []);

  const handleUploadFile = useCallback(
    (file: File) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        processPortraitCanvas(scaleImageToCanvas(img));
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        setError('图片加载失败，请确认文件格式为 JPG / PNG / WebP。');
      };
      img.src = url;
    },
    [processPortraitCanvas]
  );

  const handleUseDemoPortrait = useCallback(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      processPortraitCanvas(scaleImageToCanvas(img));
    };
    img.onerror = () => {
      setError('演示模特照加载失败，请直接上传您的照片。');
    };
    img.src = './samples/demo-portrait.jpg';
  }, [processPortraitCanvas]);

  // Attach WebGL2 renderer to canvasRef
  useEffect(() => {
    if (!sourceCanvas || !blurCanvas || !canvasRef.current) return;
    if (!rendererRef.current || rendererRef.current.getCanvas() !== canvasRef.current) {
      rendererRef.current?.dispose();
      rendererRef.current = new LipstickWebGLRenderer(canvasRef.current);
    }
    rendererRef.current.setPhotoTextures(sourceCanvas, blurCanvas);
  }, [sourceCanvas, blurCanvas]);

  // Regenerate lip mask when contour, feathering, or lip style changes
  useEffect(() => {
    if (!sourceCanvas || !analysis || outerLip.length === 0 || innerLip.length === 0) return;
    const mask = generateLipMaskCanvas({
      sourceCanvas,
      outerLip,
      innerLip,
      lipBounds: analysis.lipBounds,
      mouthOpenRatio: analysis.mouthOpenRatio,
      bareLipRgb: analysis.bareLipRgb,
      perioralSkinRgb: analysis.perioralSkinRgb,
      feathering: makeupConfig.lipstick.feathering,
      blurredHalo: makeupConfig.lipstick.applicationStyle === 'blurred'
    });
    setMaskCanvas(mask);
    rendererRef.current?.setMaskTexture(mask);
  }, [
    sourceCanvas,
    analysis,
    outerLip,
    innerLip,
    makeupConfig.lipstick.feathering,
    makeupConfig.lipstick.applicationStyle
  ]);

  // Regenerate full-face cosmetic mask when photo, blush style, or eyeshadow style changes
  useEffect(() => {
    if (!sourceCanvas || !analysis) return;
    if (IS_LIP_ONLY_EDITION) {
      const blank = document.createElement('canvas');
      blank.width = 2;
      blank.height = 2;
      setFaceMaskCanvas(blank);
      rendererRef.current?.setFaceMaskTexture(blank);
      return;
    }
    const faceMask = generateFaceCosmeticMaskCanvas({
      sourceCanvas,
      analysis,
      blushStyle: makeupConfig.blush.style,
      eyeshadowStyle: makeupConfig.eyeshadow.style
    });
    setFaceMaskCanvas(faceMask);
    rendererRef.current?.setFaceMaskTexture(faceMask);
  }, [sourceCanvas, analysis, makeupConfig.blush.style, makeupConfig.eyeshadow.style]);

  // Render live 5-layer full-face makeup frame
  useEffect(() => {
    if (!rendererRef.current || !analysis || !maskCanvas || !faceMaskCanvas) return;
    const renderCfg: FullFaceMakeupConfig = holdingOriginal
      ? {
          lipstick: { ...makeupConfig.lipstick, shadeId: null },
          blush: { ...makeupConfig.blush, shadeId: null },
          eyeshadow: { ...makeupConfig.eyeshadow, shadeId: null },
          brow: { ...makeupConfig.brow, shadeId: null },
          foundation: { ...makeupConfig.foundation, shadeId: null }
        }
      : makeupConfig;

    const splitX = viewMode === 'split' && !holdingOriginal ? splitRatio : 0;
    rendererRef.current.render(renderCfg, analysis, splitX);
  }, [makeupConfig, analysis, maskCanvas, faceMaskCanvas, viewMode, splitRatio, holdingOriginal]);

  useEffect(() => {
    return () => {
      rendererRef.current?.dispose();
    };
  }, []);

  const handleClearCategory = useCallback((cat: CosmeticCategory) => {
    setActiveShades((prev) => {
      const next = { ...prev };
      delete next[cat];
      return next;
    });
    setMakeupConfig((prev) => ({
      ...prev,
      [cat]: { ...prev[cat], shadeId: null }
    }));
  }, []);

  const handleClearAllMakeup = useCallback(() => {
    setActiveShades({});
    setMakeupConfig(DEFAULT_FULL_FACE_CONFIG);
  }, []);

  const handleSelectShade = useCallback(
    (shade: CosmeticProductShade) => {
      const cat = shade.category || activeCategory;
      if (activeShades[cat]?.id === shade.id) {
        handleClearCategory(cat);
        return;
      }

      setActiveShades((prev) => ({ ...prev, [cat]: shade }));

      if (cat === 'lipstick') {
        const preset = FINISH_PRESETS[shade.finish];
        const lipType = inferLipProductType(shade);
        const opt = getLipTypeOpticalDefaults(lipType, shade.finish, preset.creaseRetention);
        const skuOpticalOverrides = {
          lab_d65: shade.lab_d65,
          opacity_base: shade.opacity_base,
          opacity_dark_lip_boost: shade.opacity_dark_lip_boost,
          specular_intensity: shade.specular_intensity,
          specular_roughness: shade.specular_roughness,
          stain_weight: shade.stain_weight
        };
        setMakeupConfig((prev) => ({
          ...prev,
          lipstick: {
            ...prev.lipstick,
            shadeId: shade.id,
            hex: shade.hex,
            finish: shade.finish,
            lipType,
            applicationStyle: opt.applicationStyle,
            intensity: opt.intensity,
            glossOverride: opt.glossOverride,
            creaseRetention: opt.creaseRetention,
            feathering: opt.feathering,
            ambientMatch: opt.ambientMatch,
            skuOpticalOverrides
          }
        }));
      } else if (cat === 'blush') {
        setMakeupConfig((prev) => ({
          ...prev,
          blush: { ...prev.blush, shadeId: shade.id, hex: shade.hex, finish: shade.finish }
        }));
      } else if (cat === 'eyeshadow') {
        setMakeupConfig((prev) => ({
          ...prev,
          eyeshadow: {
            ...prev.eyeshadow,
            shadeId: shade.id,
            hex: shade.hex,
            finish: shade.finish
          }
        }));
      } else if (cat === 'brow') {
        setMakeupConfig((prev) => ({
          ...prev,
          brow: { ...prev.brow, shadeId: shade.id, hex: shade.hex }
        }));
      } else if (cat === 'foundation') {
        setMakeupConfig((prev) => ({
          ...prev,
          foundation: {
            ...prev.foundation,
            shadeId: shade.id,
            hex: shade.hex,
            finish: shade.finish
          }
        }));
      }
    },
    [activeCategory, activeShades, handleClearCategory]
  );

  const handleApplyShadeWithEdition = useCallback(
    (shade: CosmeticProductShade, edition: LipstickEditionVariant | null) => {
      const resolved = applyEditionToShade(shade, edition);
      const preset = FINISH_PRESETS[resolved.finish];
      const lipType = inferLipProductType(resolved);
      const opt = getLipTypeOpticalDefaults(lipType, resolved.finish, preset.creaseRetention);
      const skuOpticalOverrides = {
        lab_d65: resolved.lab_d65,
        opacity_base: resolved.opacity_base,
        opacity_dark_lip_boost: resolved.opacity_dark_lip_boost,
        specular_intensity: resolved.specular_intensity,
        specular_roughness: resolved.specular_roughness,
        stain_weight: resolved.stain_weight
      };
      setActiveShades((prev) => ({ ...prev, lipstick: resolved }));
      setMakeupConfig((prev) => ({
        ...prev,
        lipstick: {
          ...prev.lipstick,
          shadeId: resolved.id,
          hex: resolved.hex,
          finish: resolved.finish,
          lipType,
          applicationStyle: opt.applicationStyle,
          intensity: edition?.intensityOverride ?? opt.intensity,
          glossOverride:
            edition?.glossOverride !== undefined ? edition.glossOverride : opt.glossOverride,
          creaseRetention: opt.creaseRetention,
          feathering: opt.feathering,
          ambientMatch: opt.ambientMatch,
          skuOpticalOverrides
        }
      }));
    },
    []
  );

  const handleApplyCustomShade = useCallback(
    (hex: string, finish: FinishType) => {
      const customShade: CosmeticProductShade = {
        id: `custom-${activeCategory}-${hex.replace('#', '')}-${finish}`,
        category: activeCategory,
        brandId: 'custom',
        brandName: '自由调色 Studio',
        brandEn: 'Custom',
        series: 'Custom Lab 定制色号',
        code: hex.replace('#', ''),
        name: `定制色 ${hex}`,
        hex,
        finish,
        colorFamily: 'classic-red',
        recommendedUndertones: ['warm', 'cool', 'neutral', 'olive'],
        isIconic: false
      };
      setActiveShades((prev) => ({ ...prev, [activeCategory]: customShade }));

      if (activeCategory === 'lipstick') {
        const preset = FINISH_PRESETS[finish];
        setMakeupConfig((prev) => ({
          ...prev,
          lipstick: {
            ...prev.lipstick,
            shadeId: customShade.id,
            hex,
            finish,
            lipType: 'lipstick',
            intensity: preset.defaultIntensity,
            glossOverride: -1,
            creaseRetention: preset.creaseRetention,
            feathering: preset.defaultFeathering,
            ambientMatch: preset.defaultAmbientMatch,
            skuOpticalOverrides: undefined
          }
        }));
      } else if (activeCategory === 'blush') {
        setMakeupConfig((prev) => ({
          ...prev,
          blush: { ...prev.blush, shadeId: customShade.id, hex, finish }
        }));
      } else if (activeCategory === 'eyeshadow') {
        setMakeupConfig((prev) => ({
          ...prev,
          eyeshadow: { ...prev.eyeshadow, shadeId: customShade.id, hex, finish }
        }));
      } else if (activeCategory === 'brow') {
        setMakeupConfig((prev) => ({
          ...prev,
          brow: { ...prev.brow, shadeId: customShade.id, hex }
        }));
      } else if (activeCategory === 'foundation') {
        setMakeupConfig((prev) => ({
          ...prev,
          foundation: { ...prev.foundation, shadeId: customShade.id, hex, finish }
        }));
      }
    },
    [activeCategory]
  );

  const handleResetLipstickOfficial = useCallback(() => {
    const lip = activeShades.lipstick;
    if (!lip) return;
    const preset = FINISH_PRESETS[lip.finish];
    const lipType = inferLipProductType(lip);
    const opt = getLipTypeOpticalDefaults(lipType, lip.finish, preset.creaseRetention);
    setMakeupConfig((prev) => ({
      ...prev,
      lipstick: {
        ...prev.lipstick,
        hex: lip.hex,
        finish: lip.finish,
        lipType,
        applicationStyle: opt.applicationStyle,
        intensity: opt.intensity,
        glossOverride: opt.glossOverride,
        creaseRetention: opt.creaseRetention,
        feathering: opt.feathering,
        ambientMatch: opt.ambientMatch
      }
    }));
  }, [activeShades.lipstick]);

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  const handleToggleFavorite = useCallback((shadeId: string) => {
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(shadeId)) next.delete(shadeId);
      else next.add(shadeId);
      return next;
    });
  }, []);

  const handleToggleCompare = useCallback((shade: CosmeticProductShade) => {
    setCompareShades((prev) => {
      if (prev.some((s) => s.id === shade.id)) {
        return prev.filter((s) => s.id !== shade.id);
      }
      if (prev.length >= 4) {
        return [...prev.slice(1), shade];
      }
      return [...prev, shade];
    });
  }, []);

  const handleUpdateContourPoint = useCallback(
    (type: 'outer' | 'inner', index: number, pt: Point2D) => {
      if (type === 'outer') {
        setOuterLip((prev) => prev.map((p, i) => (i === index ? pt : p)));
      } else {
        setInnerLip((prev) => prev.map((p, i) => (i === index ? pt : p)));
      }
    },
    []
  );

  const handleResetContour = useCallback(() => {
    if (!analysis) return;
    setOuterLip(analysis.defaultOuterLip.map((p) => ({ ...p })));
    setInnerLip(analysis.defaultInnerLip.map((p) => ({ ...p })));
  }, [analysis]);

  const handleExportPng = async () => {
    if (!rendererRef.current || !sourceCanvas) {
      showExportToast(false, '请先上传人像照片或加载模特图后再导出');
      return;
    }
    try {
      const url = rendererRef.current.exportDataUrl();
      const lip = activeShades.lipstick;
      const safeBrand = (lip?.brandEn || 'look').replace(/[^a-zA-Z0-9_-]/g, '');
      const safeCode = (lip?.code || '').replace(/[^a-zA-Z0-9_-]/g, '');
      const filename = lip
        ? `atelier-lip-${safeBrand}-${safeCode}.png`
        : 'atelier-lip-look.png';
      const res = await saveOrShareImage(url, filename, 'Atelier Lip 拟真试妆效果');
      if (res.method !== 'cancelled') {
        showExportToast(res.ok, res.message);
      }
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      showExportToast(false, `导出图片失败：${detail}`);
    }
  };

  const handleResetAll = () => {
    setSourceCanvas(null);
    setBlurCanvas(null);
    setMaskCanvas(null);
    setFaceMaskCanvas(null);
    setAnalysis(null);
    setOuterLip([]);
    setInnerLip([]);
    setActiveShades({});
    setMakeupConfig(DEFAULT_FULL_FACE_CONFIG);
    setError(null);
    setZoomToLips(false);
    setAdjustingContour(false);
    setFilterByUndertone(false);
  };

  return (
    <div className="h-[100dvh] overflow-hidden flex flex-col bg-[#F7F4F0] text-[#1A1615]">
      <input
        ref={headerFileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleUploadFile(f);
          e.target.value = '';
        }}
      />

      {/* Top Studio Header (Hidden in Lip-Only Initial Edition to prevent status bar overlap; actions live in Bottom Dock) */}
      {!IS_LIP_ONLY_EDITION && (
        <header className="shrink-0 z-30 border-b border-[#E7E0D9] bg-white/92 backdrop-blur-md pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-1.5 sm:gap-3 px-2 sm:px-6 py-1.5 sm:py-2.5">
          <div className="flex items-center gap-1.5 sm:gap-3 min-w-0 shrink-0">
            <div className="flex h-7 w-7 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#8C1D35] to-[#5E1122] text-white shadow-xs">
              <Sparkles className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </div>
            <div className="hidden sm:block min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-editorial text-sm sm:text-base font-bold tracking-wider text-[#1A1615] whitespace-nowrap">
                  {IS_LIP_ONLY_EDITION ? 'ATELIER LIP' : 'ATELIER STUDIO'}
                </h1>
                <span className="hidden lg:inline-block rounded-full border border-[#E7E0D9] bg-[#F7F4F0] px-2.5 py-0.5 text-[10px] font-medium text-[#6E625E]">
                  {IS_LIP_ONLY_EDITION
                    ? '初版 · 拟真口红试色实验室'
                    : studioMode === 'makeup'
                    ? '全脸拟真彩妆实验室'
                    : '全身 3D 穿搭试衣间'}
                </span>
              </div>
              <p className="text-[11px] text-[#6E625E] hidden xl:block">
                {IS_LIP_ONLY_EDITION
                  ? `全品牌全球口红色号 · ${brandCount} 品牌 ${currentCatalog.length} 款色号实时光学试色`
                  : studioMode === 'makeup'
                  ? `全脸 5 大彩妆品类 · ${brandCount} 品牌 ${currentCatalog.length} 色号（全库 8,944 全球色号）`
                  : '支持全身 9 大部位上传/链接提取与 360° 3D 立体旋转试穿'}
              </p>
            </div>
          </div>

          {/* Mobile compact edition title when wardrobe switcher is absent */}
          {IS_LIP_ONLY_EDITION && (
            <div className="sm:hidden min-w-0 flex-1 px-1">
              <span className="block truncate font-editorial text-xs font-bold tracking-wider text-[#1A1615]">
                ATELIER LIP · 初版
              </span>
            </div>
          )}

          {/* Top-Level Mode Switcher (Full Edition only) */}
          {!IS_LIP_ONLY_EDITION && (
            <div className="flex items-center rounded-xl bg-[#F3EEE9] p-0.5 sm:p-1 border border-[#E7E0D9] shrink-0">
              <button
                type="button"
                onClick={() => setStudioMode('makeup')}
                className={`inline-flex items-center gap-1 rounded-[10px] px-2 sm:px-3 py-1 text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  studioMode === 'makeup'
                    ? 'bg-[#8C1D35] text-white shadow-xs'
                    : 'text-[#5C514E] hover:text-[#1A1615]'
                }`}
              >
                <Sparkles className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                <span className="sm:hidden">美妆</span>
                <span className="hidden sm:inline">美妆试色</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setWardrobeMounted(true);
                  setStudioMode('wardrobe');
                }}
                className={`inline-flex items-center gap-1 rounded-[10px] px-2 sm:px-3 py-1 text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  studioMode === 'wardrobe'
                    ? 'bg-[#1A1615] text-white shadow-xs'
                    : 'text-[#5C514E] hover:text-[#1A1615]'
                }`}
              >
                <Shirt className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                <span className="hidden sm:inline">全身穿搭 &amp; 3D</span>
                <span className="sm:hidden">穿搭</span>
              </button>
            </div>
          )}

          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <LicenseStatusBadge
              licenseState={licenseState}
              onOpenGate={() => setLicenseModalOpen(true)}
              onStateChange={(next) => setLicenseState(next)}
            />

            {installPrompt && (
              <button
                type="button"
                aria-label="安装 App"
                onClick={handleInstallPwa}
                className="inline-flex items-center gap-1 rounded-xl border border-[#8C1D35]/30 bg-[#FFF5F6] p-1.5 sm:px-2.5 sm:py-2 text-xs font-medium text-[#8C1D35] hover:bg-[#8C1D35] hover:text-white transition-colors cursor-pointer"
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">安装 App</span>
              </button>
            )}

            {!installPrompt && isIosWebNotStandalone && (
              <button
                type="button"
                aria-label="添加到桌面"
                onClick={() => setIosInstallGuideOpen(true)}
                className="inline-flex items-center gap-1 rounded-xl border border-[#8C1D35]/30 bg-[#FFF5F6] px-2 py-1.5 text-[11px] font-medium text-[#8C1D35] hover:bg-[#8C1D35] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span>添加到桌面</span>
              </button>
            )}

            {studioMode === 'makeup' && (
              <>
                <button
                  type="button"
                  aria-label={sourceCanvas ? '更换照片' : '上传照片'}
                  onClick={() => headerFileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7E0D9] bg-white p-1.5 sm:px-3 sm:py-2 text-xs font-medium text-[#1A1615] hover:bg-[#F7F4F0] transition-colors cursor-pointer"
                >
                  <ImagePlus className="h-3.5 w-3.5 text-[#8C1D35]" />
                  <span className="hidden sm:inline">{sourceCanvas ? '更换照片' : '上传照片'}</span>
                </button>

                <button
                  type="button"
                  aria-label="拍照试色"
                  onClick={() => {
                    setCameraCaptureHandler(null);
                    setCameraOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7E0D9] bg-white p-1.5 sm:px-3 sm:py-2 text-xs font-medium text-[#1A1615] hover:bg-[#F7F4F0] transition-colors cursor-pointer"
                >
                  <Camera className="h-3.5 w-3.5 text-[#8C1D35]" />
                  <span className="hidden sm:inline">拍照试色</span>
                </button>

                {sourceCanvas && (
                  <>
                    <button
                      type="button"
                      aria-label="导出试妆图"
                      onClick={handleExportPng}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#8C1D35] p-1.5 sm:px-3.5 sm:py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#701529] transition-colors cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">导出试妆图</span>
                    </button>
                    <button
                      type="button"
                      aria-label="清空照片重新开始"
                      onClick={handleResetAll}
                      title="清空照片重新开始"
                      className="rounded-xl border border-[#E7E0D9] bg-white p-1.5 sm:p-2 text-[#6E625E] hover:text-[#1A1615] hover:bg-[#F7F4F0] transition-colors cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </header>
      )}

      {/* Main Responsive App Workspace */}
      <main
        ref={mainStageRef}
        style={{ '--sheet-pct': `${mobileSheetPct}%` } as CSSProperties}
        className={`mx-auto w-full max-w-[1600px] flex-1 min-h-0 flex-col ${
          IS_LIP_ONLY_EDITION
            ? 'gap-1.5 p-1.5 sm:p-4'
            : 'lg:grid-cols-12 lg:grid-rows-[minmax(0,1fr)] gap-1.5 sm:gap-4 p-1.5 sm:p-5'
        } overflow-hidden ${
          IS_LIP_ONLY_EDITION || studioMode === 'makeup'
            ? IS_LIP_ONLY_EDITION
              ? 'flex'
              : 'flex lg:grid'
            : 'hidden'
        }`}
      >
        {/* Left / Top: Interactive Photo Stage */}
        <section
          className={
            IS_LIP_ONLY_EDITION
              ? 'flex-1 min-h-0 overflow-hidden'
              : 'flex-1 min-h-0 lg:flex-none lg:h-full lg:col-span-7 overflow-hidden'
          }
        >
          <PhotoStage
            canvasRef={canvasRef}
            hasPhoto={Boolean(sourceCanvas)}
            isAnalyzing={isAnalyzing}
            error={error}
            analysis={analysis}
            activeShades={activeShades}
            makeupConfig={makeupConfig}
            activeCategory={activeCategory}
            viewMode={viewMode}
            splitRatio={splitRatio}
            zoomToLips={zoomToLips}
            holdingOriginal={holdingOriginal}
            adjustingContour={adjustingContour}
            outerLip={outerLip}
            innerLip={innerLip}
            compareShades={compareShades}
            sourceCanvas={sourceCanvas}
            blurCanvas={blurCanvas}
            maskCanvas={maskCanvas}
            filterByUndertone={filterByUndertone}
            onUploadFile={handleUploadFile}
            onUseDemoPortrait={handleUseDemoPortrait}
            onOpenCamera={() => setCameraOpen(true)}
            onChangeViewMode={setViewMode}
            onChangeSplitRatio={setSplitRatio}
            onToggleZoom={() => setZoomToLips((v) => !v)}
            onHoldOriginal={setHoldingOriginal}
            onToggleAdjustContour={() => setAdjustingContour((v) => !v)}
            onUpdateContourPoint={handleUpdateContourPoint}
            onResetContour={handleResetContour}
            onToggleUndertoneFilter={() => setFilterByUndertone((v) => !v)}
            onRemoveCompareShade={(id) =>
              setCompareShades((prev) => prev.filter((s) => s.id !== id))
            }
            onApplyShade={handleSelectShade}
            onClearPhoto={IS_LIP_ONLY_EDITION ? handleResetAll : undefined}
          />
        </section>

        {/* Right / Bottom: Full Edition 3-Column Cosmetic Panel */}
        {!IS_LIP_ONLY_EDITION && (
        <section
          className={`h-[var(--sheet-pct)] shrink-0 lg:shrink lg:h-full lg:col-span-5 min-h-0 overflow-hidden ${
            isDraggingSheet ? '' : 'transition-[height] duration-200 ease-out lg:transition-none'
          }`}
        >
          <CosmeticPanel
            shades={currentCatalog}
            isLoadingCatalog={loadingCategory === activeCategory}
            activeCategory={activeCategory}
            activeShades={activeShades}
            makeupConfig={makeupConfig}
            favorites={favorites}
            compareIds={compareIds}
            skinDiagnosis={analysis?.skinDiagnosis ?? null}
            filterByUndertone={filterByUndertone}
            mobileSheetPct={mobileSheetPct}
            isMobileSheetCollapsed={mobileSheetPct <= 22}
            onMobileSheetPreset={handleSetMobileSheetPreset}
            onMobileSheetDragStart={handleMobileSheetDragStart}
            onMobileSheetDragMove={handleMobileSheetDragMove}
            onMobileSheetDragEnd={handleMobileSheetDragEnd}
            onChangeCategory={handleChangeCategory}
            onSelectShade={handleSelectShade}
            onApplyCustomShade={handleApplyCustomShade}
            onChangeLipstick={(patch) =>
              setMakeupConfig((prev) => ({
                ...prev,
                lipstick: { ...prev.lipstick, ...patch }
              }))
            }
            onChangeBlush={(patch) =>
              setMakeupConfig((prev) => ({ ...prev, blush: { ...prev.blush, ...patch } }))
            }
            onChangeEyeshadow={(patch) =>
              setMakeupConfig((prev) => ({
                ...prev,
                eyeshadow: { ...prev.eyeshadow, ...patch }
              }))
            }
            onChangeBrow={(patch) =>
              setMakeupConfig((prev) => ({ ...prev, brow: { ...prev.brow, ...patch } }))
            }
            onChangeFoundation={(patch) =>
              setMakeupConfig((prev) => ({
                ...prev,
                foundation: { ...prev.foundation, ...patch }
              }))
            }
            onResetLipstickOfficial={handleResetLipstickOfficial}
            onClearCategory={handleClearCategory}
            onClearAllMakeup={handleClearAllMakeup}
            onToggleFavorite={handleToggleFavorite}
            onToggleCompare={handleToggleCompare}
            onToggleUndertoneFilter={() => setFilterByUndertone((v) => !v)}
          />
        </section>
        )}
      </main>

      {/* Initial Lip-Only Edition: Compact 3-Button Collapsible Dock */}
      {IS_LIP_ONLY_EDITION && (
        <LipInitialDock
          shades={catalogs.lipstick || INITIAL_LIPSTICKS}
          activeLipShade={activeShades.lipstick || null}
          lipstickConfig={makeupConfig.lipstick}
          hasPhoto={Boolean(sourceCanvas)}
          favorites={favorites}
          compareIds={compareIds}
          skinDiagnosis={analysis?.skinDiagnosis ?? null}
          licenseState={licenseState}
          canInstallPwa={Boolean(installPrompt)}
          showIosAddGuide={!installPrompt && isIosWebNotStandalone}
          onSelectShadeWithEdition={handleApplyShadeWithEdition}
          onApplyCustomShade={handleApplyCustomShade}
          onChangeLipstick={(patch) =>
            setMakeupConfig((prev) => ({
              ...prev,
              lipstick: { ...prev.lipstick, ...patch }
            }))
          }
          onResetLipstickOfficial={handleResetLipstickOfficial}
          onClearLipstick={() => handleClearCategory('lipstick')}
          onToggleFavorite={handleToggleFavorite}
          onToggleCompare={handleToggleCompare}
          onOpenLicenseGate={() => setLicenseModalOpen(true)}
          onExportPng={handleExportPng}
          onUploadPhoto={() => headerFileInputRef.current?.click()}
          onOpenCamera={() => {
            setCameraCaptureHandler(null);
            setCameraOpen(true);
          }}
          onInstallPwa={handleInstallPwa}
          onOpenIosGuide={() => setIosInstallGuideOpen(true)}
        />
      )}

      {/* Main Responsive App Workspace: Full-Body Wardrobe Try-On & 3D 360° (Full Edition only) */}
      {!IS_LIP_ONLY_EDITION && wardrobeMounted && (
        <div
          className={
            studioMode === 'wardrobe' ? 'flex-1 min-h-0 flex flex-col overflow-hidden' : 'hidden'
          }
        >
          <Suspense
            fallback={
              <div className="flex-1 flex items-center justify-center text-xs text-[#6E625E]">
                正在加载 3D 穿搭实验室...
              </div>
            }
          >
            <LazyWardrobeStudio
              isActive={studioMode === 'wardrobe'}
              onOpenCameraForFullBody={(handler) => {
                setCameraCaptureHandler(() => handler);
                setCameraOpen(true);
              }}
            />
          </Suspense>
        </div>
      )}

      <CameraModal
        open={cameraOpen}
        onClose={() => {
          setCameraOpen(false);
          setCameraCaptureHandler(null);
        }}
        onCapture={(c) => {
          if (cameraCaptureHandler) {
            cameraCaptureHandler(c);
          } else {
            processPortraitCanvas(c);
          }
        }}
      />

      {/* Mobile / Android Encrypted Card-Key License Gate */}
      {((gateRequired && !licenseState.valid) || licenseModalOpen) && (
        <LicenseGate
          licenseState={licenseState}
          dismissible={!gateRequired || licenseState.valid}
          onActivated={(next) => {
            setLicenseState(next);
            setLicenseModalOpen(false);
          }}
          onClose={() => setLicenseModalOpen(false)}
        />
      )}

      {/* iPhone Safari Add-to-Home-Screen Guide */}
      {iosInstallGuideOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="iPhone 添加到主屏幕教程"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] overscroll-contain"
        >
          <div className="relative w-full max-w-sm rounded-3xl border border-[#E7E0D9] bg-white p-5 shadow-xl">
            <button
              type="button"
              aria-label="关闭安装说明"
              onClick={() => setIosInstallGuideOpen(false)}
              className="absolute top-3.5 right-3.5 rounded-xl p-1.5 text-[#6E625E] hover:bg-[#F7F4F0] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#8C1D35] text-white">
                <Smartphone className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#1A1615]">iPhone 添加成独立全屏 App</h2>
                <p className="text-[11px] text-[#6E625E]">免苹果签名 · 永不掉签 · 支持离线与相机</p>
              </div>
            </div>
            <ol className="mt-4 space-y-2.5 text-xs text-[#4E4441] leading-relaxed">
              <li className="flex items-start gap-2 rounded-xl border border-[#E7E0D9] bg-[#FAF7F5] p-2.5">
                <span className="shrink-0 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#8C1D35] text-[11px] font-bold text-white">
                  1
                </span>
                <span>
                  点击 Safari 浏览器底部工具栏中间的{' '}
                  <span className="inline-flex items-center gap-0.5 font-semibold text-[#1A1615]">
                    <Share className="h-3.5 w-3.5 text-[#8C1D35]" /> 分享
                  </span>{' '}
                  按钮。
                </span>
              </li>
              <li className="flex items-start gap-2 rounded-xl border border-[#E7E0D9] bg-[#FAF7F5] p-2.5">
                <span className="shrink-0 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#8C1D35] text-[11px] font-bold text-white">
                  2
                </span>
                <span>
                  向下滑动菜单，点击 <strong className="text-[#1A1615]">「添加到主屏幕」</strong>，即可在桌面像原生 App 一样全屏打开使用。
                </span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setIosInstallGuideOpen(false)}
              className="mt-4 w-full rounded-xl bg-[#1A1615] py-2.5 text-xs font-semibold text-white hover:bg-[#332C2A] cursor-pointer"
            >
              知道了
            </button>
          </div>
        </div>
      )}
      {exportToast && (
        <div
          role="status"
          data-testid="export-toast"
          className={`fixed top-4 left-1/2 -translate-x-1/2 z-[60] max-w-[90vw] rounded-2xl px-4 py-2.5 text-xs font-semibold shadow-lg border backdrop-blur-md transition-all ${
            exportToast.ok
              ? 'bg-[#1A1615]/92 text-white border-white/15'
              : 'bg-rose-700/95 text-white border-rose-400/40'
          }`}
        >
          {exportToast.message}
        </div>
      )}
    </div>
  );
}

export default App;

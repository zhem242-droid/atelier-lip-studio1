import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Camera, Pause, Play, RotateCw, Sun, User } from 'lucide-react';
import {
  buildSculptedAvatarAndOutfit,
  type FaceRenderMode
} from '../engine/tryon/Avatar3DBuilder';
import type { OutfitState } from '../engine/tryon/GarmentRegistry';
import type { PoseAnalysisResult } from '../engine/tryon/PoseAnalyzer';

export type StudioLightingPreset = 'studio' | 'daylight' | 'fitting';

interface TryOn3DStageProps {
  pose: PoseAnalysisResult | null;
  outfit: OutfitState;
  onExportLookbook?: (dataUrl: string, label: string) => void;
}

const ANGLE_PRESETS = [
  { deg: 0, label: '0° 正面' },
  { deg: 90, label: '90° 左侧' },
  { deg: 180, label: '180° 背面' },
  { deg: 270, label: '270° 右侧' }
] as const;

const LIGHTING_PRESETS: { id: StudioLightingPreset; label: string }[] = [
  { id: 'studio', label: '摄影棚柔光' },
  { id: 'daylight', label: '自然日光' },
  { id: 'fitting', label: '暖调试衣间' }
];

function createFloorContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 118);
  grad.addColorStop(0, 'rgba(38, 30, 28, 0.34)');
  grad.addColorStop(0.45, 'rgba(38, 30, 28, 0.14)');
  grad.addColorStop(1, 'rgba(38, 30, 28, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function disposeObjectSubtree(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (!m) continue;
      const std = m as THREE.MeshPhysicalMaterial;
      std.map?.dispose();
      std.bumpMap?.dispose();
      std.roughnessMap?.dispose();
      m.dispose();
    }
  });
}

export const TryOn3DStage: React.FC<TryOn3DStageProps> = ({
  pose,
  outfit,
  onExportLookbook
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const avatarGroupRef = useRef<THREE.Group | null>(null);
  const lightsRef = useRef<{
    ambient: THREE.HemisphereLight;
    key: THREE.DirectionalLight;
    rim: THREE.DirectionalLight;
    backdrop: THREE.Mesh;
  } | null>(null);

  const [autoSpin, setAutoSpin] = useState(true);
  const [lighting, setLighting] = useState<StudioLightingPreset>('studio');
  const [faceMode, setFaceMode] = useState<FaceRenderMode>('photo');
  const [activeDeg, setActiveDeg] = useState<number>(0);

  const autoSpinRef = useRef(autoSpin);
  autoSpinRef.current = autoSpin;
  const targetAzimuthRef = useRef<number | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(300, container.clientWidth);
    const height = Math.max(240, container.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      preserveDrawingBuffer: true,
      alpha: false
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#F2ECE8');
    sceneRef.current = scene;

    // PMREM RoomEnvironment for subtle realistic fabric sheen, leather & buckle specular reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.45;

    const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 30);
    camera.position.set(0, 1.0, 3.45);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.9, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 1.65;
    controls.maxDistance = 4.6;
    controls.minPolarAngle = 0.38;
    controls.maxPolarAngle = 1.88;
    controls.autoRotate = autoSpinRef.current;
    controls.autoRotateSpeed = 1.25;
    controls.update();
    controlsRef.current = controls;

    // Studio cyclorama floor + turntable pedestal + soft AO floor contact shadow
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(4.5, 48),
      new THREE.MeshStandardMaterial({ color: '#EAE1DB', roughness: 0.94, metalness: 0.02 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.02;
    floor.receiveShadow = true;
    scene.add(floor);

    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.54, 0.58, 0.05, 56),
      new THREE.MeshStandardMaterial({ color: '#FAF7F4', roughness: 0.48, metalness: 0.06 })
    );
    pedestal.position.y = 0.005;
    pedestal.receiveShadow = true;
    pedestal.castShadow = true;
    scene.add(pedestal);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.545, 0.56, 64),
      new THREE.MeshBasicMaterial({
        color: '#C7B6AC',
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.032;
    scene.add(ring);

    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.68, 0.68),
      new THREE.MeshBasicMaterial({
        map: createFloorContactShadowTexture(),
        transparent: true,
        depthWrite: false
      })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.033;
    scene.add(contactShadow);

    const backdrop = new THREE.Mesh(
      new THREE.SphereGeometry(9, 24, 16),
      new THREE.MeshBasicMaterial({ color: '#F2ECE8', side: THREE.BackSide })
    );
    scene.add(backdrop);

    // Three-point editorial lighting rig
    const ambient = new THREE.HemisphereLight('#FFFDF9', '#B9AAA2', 0.95);
    scene.add(ambient);

    const key = new THREE.DirectionalLight('#FFF6ED', 1.65);
    key.position.set(1.9, 3.3, 2.5);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = 9;
    key.shadow.bias = -0.0005;
    scene.add(key);

    const rim = new THREE.DirectionalLight('#DCE6FF', 0.95);
    rim.position.set(-2.2, 2.1, -2.2);
    scene.add(rim);

    lightsRef.current = { ambient, key, rim, backdrop };

    const avatarGroup = new THREE.Group();
    scene.add(avatarGroup);
    avatarGroupRef.current = avatarGroup;

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      controls.autoRotate = autoSpinRef.current && targetAzimuthRef.current === null;

      if (targetAzimuthRef.current !== null) {
        const curAz = controls.getAzimuthalAngle();
        let diff = targetAzimuthRef.current - curAz;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;

        const offset = camera.position.clone().sub(controls.target);
        const spherical = new THREE.Spherical().setFromVector3(offset);
        if (Math.abs(diff) < 0.025) {
          spherical.theta = targetAzimuthRef.current;
          targetAzimuthRef.current = null;
        } else {
          spherical.theta += diff * 0.16;
        }
        offset.setFromSpherical(spherical);
        camera.position.copy(controls.target).add(offset);
        camera.lookAt(controls.target);
      }

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const resizeObs = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const nw = Math.max(240, Math.round(entry.contentRect.width));
        const nh = Math.max(200, Math.round(entry.contentRect.height));
        camera.aspect = nw / nh;
        camera.updateProjectionMatrix();
        renderer.setSize(nw, nh);
      }
    });
    resizeObs.observe(container);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObs.disconnect();
      controls.dispose();
      envRT.dispose();
      roomEnv.dispose();
      pmremGenerator.dispose();
      disposeObjectSubtree(scene);
      renderer.dispose();
      rendererRef.current = null;
    };
  }, []);

  useEffect(() => {
    const lights = lightsRef.current;
    const scene = sceneRef.current;
    if (!lights || !scene) return;
    if (lighting === 'daylight') {
      scene.background = new THREE.Color('#EDF0F3');
      (lights.backdrop.material as THREE.MeshBasicMaterial).color.set('#EDF0F3');
      lights.ambient.intensity = 1.05;
      lights.key.color.set('#FFFFFF');
      lights.key.intensity = 1.8;
      lights.rim.color.set('#CFE2FF');
      lights.rim.intensity = 1.05;
    } else if (lighting === 'fitting') {
      scene.background = new THREE.Color('#EFE7DF');
      (lights.backdrop.material as THREE.MeshBasicMaterial).color.set('#EFE7DF');
      lights.ambient.intensity = 0.92;
      lights.key.color.set('#FFE3BE');
      lights.key.intensity = 1.7;
      lights.rim.color.set('#FFD8B8');
      lights.rim.intensity = 0.8;
    } else {
      scene.background = new THREE.Color('#F2ECE8');
      (lights.backdrop.material as THREE.MeshBasicMaterial).color.set('#F2ECE8');
      lights.ambient.intensity = 0.95;
      lights.key.color.set('#FFF6ED');
      lights.key.intensity = 1.65;
      lights.rim.color.set('#DCE6FF');
      lights.rim.intensity = 0.95;
    }
  }, [lighting]);

  // Rebuild sculpted anatomical 3D body & 9-slot tailored garment shells
  useEffect(() => {
    let cancelled = false;
    const group = avatarGroupRef.current;
    if (!group) return;

    const rebuild = async () => {
      const staging = new THREE.Group();
      await buildSculptedAvatarAndOutfit(staging, pose, outfit, faceMode);
      if (cancelled) {
        disposeObjectSubtree(staging);
        return;
      }
      while (group.children.length > 0) {
        const old = group.children.pop()!;
        disposeObjectSubtree(old);
      }
      while (staging.children.length > 0) {
        group.add(staging.children[0]);
      }
    };

    rebuild();
    return () => {
      cancelled = true;
    };
  }, [pose, outfit, faceMode]);

  const jumpToAngle = (deg: number) => {
    setAutoSpin(false);
    setActiveDeg(deg);
    targetAzimuthRef.current = (deg * Math.PI) / 180;
  };

  const handleExport4View = () => {
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!renderer || !scene || !camera || !controls || !onExportLookbook) return;

    const prevAuto = autoSpinRef.current;
    autoSpinRef.current = false;
    controls.autoRotate = false;

    const prevPos = camera.position.clone();
    const sheet = document.createElement('canvas');
    const panelW = 480;
    const panelH = 640;
    sheet.width = panelW * 4;
    sheet.height = panelH;
    const ctx = sheet.getContext('2d')!;
    ctx.fillStyle = '#FAF7F5';
    ctx.fillRect(0, 0, sheet.width, sheet.height);

    const prevAspect = camera.aspect;
    const sizeVec = new THREE.Vector2();
    renderer.getSize(sizeVec);
    renderer.setSize(panelW, panelH, false);
    camera.aspect = panelW / panelH;
    camera.updateProjectionMatrix();

    const distToTarget = prevPos.distanceTo(controls.target);

    ANGLE_PRESETS.forEach((preset, idx) => {
      const rad = (preset.deg * Math.PI) / 180;
      camera.position.set(
        controls.target.x + Math.sin(rad) * distToTarget,
        1.0,
        controls.target.z + Math.cos(rad) * distToTarget
      );
      camera.lookAt(controls.target);
      renderer.render(scene, camera);
      ctx.drawImage(renderer.domElement, idx * panelW, 0, panelW, panelH);

      ctx.fillStyle = 'rgba(28,24,23,0.78)';
      ctx.fillRect(idx * panelW + 18, panelH - 46, 118, 28);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(preset.label, idx * panelW + 30, panelH - 27);
    });

    renderer.setSize(sizeVec.x, sizeVec.y, false);
    camera.aspect = prevAspect;
    camera.position.copy(prevPos);
    camera.updateProjectionMatrix();
    camera.lookAt(controls.target);
    renderer.render(scene, camera);
    autoSpinRef.current = prevAuto;

    onExportLookbook(sheet.toDataURL('image/png'), '360-lookbook');
  };

  return (
    <div className="relative flex-1 min-h-0 w-full rounded-xl overflow-hidden bg-[#F2ECE8] border border-[#EAE2DD]">
      <div
        ref={mountRef}
        data-testid="tryon-3d-canvas-wrap"
        className="w-full h-full cursor-grab active:cursor-grabbing"
      />

      {/* Top-Left Status Hint */}
      <div className="pointer-events-none hidden sm:flex absolute top-2.5 left-2.5 items-center gap-1.5 rounded-full bg-white/88 backdrop-blur-md px-2.5 py-1 text-[10px] font-medium text-[#1C1817] shadow-sm border border-[#EAE2DD]">
        <RotateCw className={`h-3 w-3 text-[#9E2A3B] ${autoSpin ? 'animate-spin' : ''}`} />
        <span>拖拽 360° 旋转</span>
      </div>

      {/* Top-Right Face Mode, Lighting & 4-Angle Export */}
      <div className="absolute top-2 right-2 sm:top-2.5 sm:right-2.5 flex flex-wrap items-center justify-end gap-1 max-w-[94%] sm:max-w-[78%]">
        <div className="flex items-center gap-0.5 rounded-full bg-white/90 backdrop-blur-md p-0.5 sm:p-1 shadow-sm border border-[#EAE2DD]">
          <User className="h-3 w-3 text-[#9E2A3B] ml-1.5 mr-0.5 hidden sm:inline" />
          <button
            type="button"
            onClick={() => setFaceMode('photo')}
            className={`rounded-full px-1.5 sm:px-2 py-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
              faceMode === 'photo'
                ? 'bg-[#1C1817] text-white'
                : 'text-[#6E625F] hover:text-[#1C1817]'
            }`}
          >
            真人面容
          </button>
          <button
            type="button"
            onClick={() => setFaceMode('sculpt')}
            className={`rounded-full px-1.5 sm:px-2 py-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
              faceMode === 'sculpt'
                ? 'bg-[#1C1817] text-white'
                : 'text-[#6E625F] hover:text-[#1C1817]'
            }`}
          >
            雕塑人台
          </button>
        </div>

        {/* Desktop: 3-button lighting selector */}
        <div className="hidden sm:flex items-center gap-0.5 rounded-full bg-white/90 backdrop-blur-md p-1 shadow-sm border border-[#EAE2DD]">
          <Sun className="h-3 w-3 text-[#9E2A3B] ml-1.5 mr-0.5" />
          {LIGHTING_PRESETS.map((lp) => (
            <button
              key={lp.id}
              type="button"
              onClick={() => setLighting(lp.id)}
              className={`rounded-full px-2 py-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
                lighting === lp.id
                  ? 'bg-[#1C1817] text-white'
                  : 'text-[#6E625F] hover:text-[#1C1817]'
              }`}
            >
              {lp.label}
            </button>
          ))}
        </div>

        {/* Mobile: single compact lighting cycle button */}
        <button
          type="button"
          onClick={() => {
            const idx = LIGHTING_PRESETS.findIndex((p) => p.id === lighting);
            setLighting(LIGHTING_PRESETS[(idx + 1) % LIGHTING_PRESETS.length].id);
          }}
          className="flex sm:hidden items-center gap-1 rounded-full bg-white/90 backdrop-blur-md px-2 py-1 text-[10px] font-medium text-[#1C1817] shadow-sm border border-[#EAE2DD] cursor-pointer"
        >
          <Sun className="h-3 w-3 text-[#9E2A3B]" />
          <span>{LIGHTING_PRESETS.find((p) => p.id === lighting)?.label.slice(0, 2) || '柔光'}</span>
        </button>

        {onExportLookbook && (
          <button
            type="button"
            onClick={handleExport4View}
            className="inline-flex items-center gap-1 rounded-full bg-[#9E2A3B] px-2 sm:px-2.5 py-1 text-[10px] font-semibold text-white shadow-sm hover:bg-[#821E2D] cursor-pointer"
          >
            <Camera className="h-3 w-3" />
            <span className="hidden sm:inline">导出 360° 四视角图</span>
            <span className="sm:hidden">四视角</span>
          </button>
        )}
      </div>

      {/* Bottom Quick-Angle Turntable Bar */}
      <div className="absolute bottom-2 sm:bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-0.5 sm:gap-1 rounded-full bg-white/92 backdrop-blur-md p-0.5 sm:p-1 shadow-md border border-[#EAE2DD] max-w-[96%]">
        {ANGLE_PRESETS.map((p) => (
          <button
            key={p.deg}
            type="button"
            onClick={() => jumpToAngle(p.deg)}
            className={`rounded-full px-1.5 sm:px-2.5 py-0.5 sm:py-1 text-[10px] sm:text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
              !autoSpin && activeDeg === p.deg
                ? 'bg-[#9E2A3B] text-white'
                : 'text-[#473E3C] hover:bg-[#FAF7F5]'
            }`}
          >
            <span className="hidden sm:inline">{p.label}</span>
            <span className="sm:hidden">{p.deg}°</span>
          </button>
        ))}

        <div className="h-3.5 w-px bg-[#EAE2DD] mx-0.5" />

        <button
          type="button"
          onClick={() => setAutoSpin((s) => !s)}
          className={`inline-flex items-center gap-1 rounded-full px-2 sm:px-2.5 py-0.5 sm:py-1 text-[10px] sm:text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
            autoSpin
              ? 'bg-[#1C1817] text-white'
              : 'text-[#473E3C] hover:bg-[#FAF7F5]'
          }`}
        >
          {autoSpin ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
          <span className="hidden sm:inline">{autoSpin ? '暂停旋转' : '自动 360°'}</span>
          <span className="sm:hidden">{autoSpin ? '暂停' : '旋转'}</span>
        </button>
      </div>
    </div>
  );
};

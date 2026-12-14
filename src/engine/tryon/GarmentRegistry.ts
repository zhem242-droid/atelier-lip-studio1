export type GarmentSlot =
  | 'hat'
  | 'glasses'
  | 'scarf'
  | 'top'
  | 'outerwear'
  | 'belt'
  | 'pants'
  | 'socks'
  | 'shoes';

export type GarmentSource = 'starter' | 'upload' | 'paste' | 'url';

export interface GarmentSlotMeta {
  id: GarmentSlot;
  label: string;
  shortLabel: string;
  zIndex: number;
  defaultClipToBody: boolean;
  defaultScale: number;
  description: string;
}

export const GARMENT_SLOTS: GarmentSlotMeta[] = [
  {
    id: 'hat',
    label: '帽子',
    shortLabel: '帽子',
    zIndex: 90,
    defaultClipToBody: false,
    defaultScale: 1.0,
    description: '鸭舌帽、贝雷帽、渔夫帽等头部配饰'
  },
  {
    id: 'glasses',
    label: '眼镜',
    shortLabel: '眼镜',
    zIndex: 85,
    defaultClipToBody: false,
    defaultScale: 1.0,
    description: '光学框镜、墨镜、猫眼太阳镜'
  },
  {
    id: 'scarf',
    label: '围巾',
    shortLabel: '围巾',
    zIndex: 80,
    defaultClipToBody: false,
    defaultScale: 1.0,
    description: '羊绒围巾、针织围脖、丝巾'
  },
  {
    id: 'top',
    label: '上衣',
    shortLabel: '上衣',
    zIndex: 40,
    defaultClipToBody: true,
    defaultScale: 1.0,
    description: '针织衫、衬衫、T恤、卫衣打底'
  },
  {
    id: 'outerwear',
    label: '外套',
    shortLabel: '外套',
    zIndex: 65,
    defaultClipToBody: true,
    defaultScale: 1.0,
    description: '风衣、西装、夹克、大衣（叠穿上衣外层）'
  },
  {
    id: 'belt',
    label: '腰带',
    shortLabel: '腰带',
    zIndex: 55,
    defaultClipToBody: false,
    defaultScale: 1.0,
    description: '皮带、编织腰带、金属扣腰饰'
  },
  {
    id: 'pants',
    label: '裤子',
    shortLabel: '裤子',
    zIndex: 25,
    defaultClipToBody: true,
    defaultScale: 1.0,
    description: '双腿骨骼贴合牛仔裤、阔腿裤、工装裤'
  },
  {
    id: 'socks',
    label: '袜子',
    shortLabel: '袜子',
    zIndex: 15,
    defaultClipToBody: false,
    defaultScale: 1.0,
    description: '中筒袜、罗纹长袜、船袜'
  },
  {
    id: 'shoes',
    label: '鞋子',
    shortLabel: '鞋子',
    zIndex: 30,
    defaultClipToBody: false,
    defaultScale: 1.0,
    description: '运动鞋、德训鞋、短靴、乐福鞋'
  }
];

export const GARMENT_SLOT_MAP: Record<GarmentSlot, GarmentSlotMeta> = Object.fromEntries(
  GARMENT_SLOTS.map((s) => [s.id, s])
) as Record<GarmentSlot, GarmentSlotMeta>;

export interface GarmentFitConfig {
  scale: number; // 0.6..1.5
  offsetX: number; // normalized fraction of slot anchor width (-0.5..0.5)
  offsetY: number; // normalized fraction of slot anchor height (-0.5..0.5)
  rotationDeg: number; // -25..25
  opacity: number; // 0.3..1.0
  relightStrength: number; // 0..1
  cutoutSensitivity: number; // 0..1
  clipToBody: boolean;
}

export const DEFAULT_FIT_CONFIG: GarmentFitConfig = {
  scale: 1.0,
  offsetX: 0,
  offsetY: 0,
  rotationDeg: 0,
  opacity: 0.96,
  relightStrength: 0.58,
  cutoutSensitivity: 0.42,
  clipToBody: true
};

export function createDefaultFitConfig(slot: GarmentSlot): GarmentFitConfig {
  const meta = GARMENT_SLOT_MAP[slot];
  return {
    ...DEFAULT_FIT_CONFIG,
    scale: meta.defaultScale,
    clipToBody: meta.defaultClipToBody
  };
}

export interface GarmentItem {
  id: string;
  slot: GarmentSlot;
  name: string;
  brand?: string;
  source: GarmentSource;
  sourceUrl?: string;
  originalDataUrl: string;
  cutoutDataUrl: string;
  dominantHex: string;
  alreadyTransparent: boolean;
  fabricNote?: string;
}

export interface EquippedGarmentState {
  item: GarmentItem;
  fit: GarmentFitConfig;
  visible: boolean;
}

export type OutfitState = Partial<Record<GarmentSlot, EquippedGarmentState>>;

export function sortEquippedByLayer(outfit: OutfitState): EquippedGarmentState[] {
  const list: EquippedGarmentState[] = [];
  for (const state of Object.values(outfit)) {
    if (state && state.visible) {
      list.push(state);
    }
  }
  return list.sort((a, b) => {
    const za = GARMENT_SLOT_MAP[a.item.slot]?.zIndex ?? 50;
    const zb = GARMENT_SLOT_MAP[b.item.slot]?.zIndex ?? 50;
    return za - zb;
  });
}

import { sortEquippedByLayer, type OutfitState } from './GarmentRegistry';

export type AiProviderType = 'gemini' | 'openai-compatible';

export interface AiTryOnConfig {
  provider: AiProviderType;
  apiKey: string;
  baseUrl: string;
  model: string;
}

const STORAGE_KEY = 'atelier-tryon-ai-config-v1';

export const DEFAULT_AI_CONFIG: AiTryOnConfig = {
  provider: 'gemini',
  apiKey: '',
  baseUrl: '',
  model: 'gemini-2.0-flash-exp-image-generation'
};

export function loadAiTryOnConfig(): AiTryOnConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_AI_CONFIG;
    const parsed = JSON.parse(raw) as Partial<AiTryOnConfig>;
    return {
      provider: parsed.provider === 'openai-compatible' ? 'openai-compatible' : 'gemini',
      apiKey: String(parsed.apiKey || ''),
      baseUrl: String(parsed.baseUrl || ''),
      model: String(parsed.model || DEFAULT_AI_CONFIG.model)
    };
  } catch {
    return DEFAULT_AI_CONFIG;
  }
}

export function saveAiTryOnConfig(cfg: AiTryOnConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore storage errors
  }
}

function summarizeOutfit(outfit: OutfitState): string {
  const list = sortEquippedByLayer(outfit);
  if (list.length === 0) return 'casual outfit';
  return list
    .map((e) => `${e.item.slot}: ${e.item.name}${e.item.fabricNote ? ` (${e.item.fabricNote})` : ''}`)
    .join('; ');
}

function canvasToBase64(canvas: HTMLCanvasElement): string {
  return canvas.toDataURL('image/jpeg', 0.9).split(',')[1];
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Canvas encoding failed'))),
      'image/png'
    );
  });
}

async function callGeminiImageEdit(
  cfg: AiTryOnConfig,
  images: HTMLCanvasElement[],
  prompt: string
): Promise<string> {
  if (!cfg.apiKey.trim()) {
    throw new Error('请先在 AI 精修设置中填写 API Key（本地试穿和 3D 360°旋转无需 Key 即可免费使用）。');
  }
  const base = (cfg.baseUrl.trim() || 'https://generativelanguage.googleapis.com').replace(/\/$/, '');
  const model = cfg.model.trim() || 'gemini-2.0-flash-exp-image-generation';
  const endpoint = `${base}/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(cfg.apiKey.trim())}`;

  const parts: Array<Record<string, unknown>> = images.map((c) => ({
    inline_data: {
      mime_type: 'image/jpeg',
      data: canvasToBase64(c)
    }
  }));
  parts.push({ text: prompt });

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts }],
      generationConfig: {
        responseModalities: ['IMAGE', 'TEXT']
      }
    })
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`AI 服务请求失败 (${res.status}): ${errText.slice(0, 160)}`);
  }

  const json = await res.json();
  const candidates = json?.candidates?.[0]?.content?.parts || [];
  for (const part of candidates) {
    const inline = part.inlineData || part.inline_data;
    if (inline?.data) {
      const mime = inline.mimeType || inline.mime_type || 'image/png';
      return `data:${mime};base64,${inline.data}`;
    }
  }
  throw new Error('AI 模型未返回生成图片，请确认所选模型支持图像输出。');
}

async function callOpenAiCompatibleEdit(
  cfg: AiTryOnConfig,
  compositeCanvas: HTMLCanvasElement,
  prompt: string
): Promise<string> {
  if (!cfg.apiKey.trim()) {
    throw new Error('请先在 AI 精修设置中填写 API Key。');
  }
  const base = (cfg.baseUrl.trim() || 'https://api.openai.com/v1').replace(/\/$/, '');
  const form = new FormData();
  form.append('model', cfg.model.trim() || 'gpt-image-1');
  form.append('image', await canvasToBlob(compositeCanvas), 'tryon.png');
  form.append('prompt', prompt);
  form.append('response_format', 'b64_json');

  const res = await fetch(`${base}/images/edits`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.apiKey.trim()}`
    },
    body: form
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`OpenAI 兼容接口失败 (${res.status}): ${errText.slice(0, 160)}`);
  }
  const data = await res.json();
  const first = data?.data?.[0];
  if (first?.b64_json) return `data:image/png;base64,${first.b64_json}`;
  if (first?.url) return String(first.url);
  throw new Error('接口未返回有效图片。');
}

export async function enhanceTryOnWithAI(
  cfg: AiTryOnConfig,
  personCanvas: HTMLCanvasElement,
  compositeCanvas: HTMLCanvasElement,
  outfit: OutfitState
): Promise<string> {
  const summary = summarizeOutfit(outfit);
  const prompt = `Photorealistic virtual try-on refinement. Image 1 is the original person; Image 2 shows the exact outfit alignment layout (${summary}). Preserve the person's exact identity, face, pose, hands, hair, and background from Image 1 while synthesizing realistic fabric drape, natural creases, seam shadows, sleeve/pant contact occlusion, and scene-matched lighting for the garments positioned in Image 2.`;

  if (cfg.provider === 'openai-compatible') {
    return callOpenAiCompatibleEdit(cfg, compositeCanvas, prompt);
  }
  return callGeminiImageEdit(cfg, [personCanvas, compositeCanvas], prompt);
}

export async function generateMultiViewWithAI(
  cfg: AiTryOnConfig,
  personCanvas: HTMLCanvasElement,
  compositeCanvas: HTMLCanvasElement,
  outfit: OutfitState
): Promise<string> {
  const summary = summarizeOutfit(outfit);
  const prompt = `Create a clean studio fashion turnaround sheet with 4 full-body panels side by side (Front 0°, Left Profile 90°, Back 180°, Right Profile 270°) of the exact same person from Image 1 wearing the complete outfit from Image 2 (${summary}) on a minimal warm cream studio backdrop (#F4EFEA). Keep identity, proportions, garment colors, textures, hat, glasses, scarf, shoes consistent across all 4 angles.`;

  if (cfg.provider === 'openai-compatible') {
    return callOpenAiCompatibleEdit(cfg, compositeCanvas, prompt);
  }
  return callGeminiImageEdit(cfg, [personCanvas, compositeCanvas], prompt);
}

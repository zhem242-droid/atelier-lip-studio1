import React, { useState } from 'react';
import { KeyRound, ShieldCheck, X } from 'lucide-react';
import type { AiProviderType, AiTryOnConfig } from '../engine/tryon/AiTryOnClient';

interface AiSettingsModalProps {
  open: boolean;
  config: AiTryOnConfig;
  onSave: (cfg: AiTryOnConfig) => void;
  onClose: () => void;
}

export const AiSettingsModal: React.FC<AiSettingsModalProps> = ({
  open,
  config,
  onSave,
  onClose
}) => {
  const [provider, setProvider] = useState<AiProviderType>(config.provider);
  const [apiKey, setApiKey] = useState(config.apiKey);
  const [baseUrl, setBaseUrl] = useState(config.baseUrl);
  const [model, setModel] = useState(config.model);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-md rounded-2xl border border-[#EAE2DD] bg-white p-5 shadow-xl">
        <div className="flex items-center justify-between border-b border-[#EAE2DD] pb-3">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#9E2A3B]" />
            <h3 className="text-sm font-bold text-[#1C1817]">AI 超写实褶皱精修设置（可选）</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[#6E625F] hover:bg-[#FAF7F5] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 rounded-xl border border-[#EAE2DD] bg-[#FAF7F5] p-3 text-[11px] leading-relaxed text-[#6E625F] flex gap-2">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#9E2A3B] mt-0.5" />
          <span>
            本地 2D 骨骼贴合试穿与 3D 360° 旋转完全离线免费可用；仅当需要云端 AI 重绘布料褶皱与多视角生成时，才使用您自备的 API Key（仅保存在本地浏览器）。
          </span>
        </div>

        <div className="mt-4 space-y-3">
          <div>
            <label className="block text-xs font-medium text-[#1C1817] mb-1">接口类型</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setProvider('gemini');
                  if (!model || model === 'gpt-image-1') {
                    setModel('gemini-2.0-flash-exp-image-generation');
                  }
                }}
                className={`rounded-xl border px-3 py-2 text-xs font-medium cursor-pointer ${
                  provider === 'gemini'
                    ? 'border-[#9E2A3B] bg-[#9E2A3B] text-white'
                    : 'border-[#EAE2DD] bg-white text-[#473E3C]'
                }`}
              >
                Gemini 图像生成
              </button>
              <button
                type="button"
                onClick={() => {
                  setProvider('openai-compatible');
                  if (!model || model.startsWith('gemini')) {
                    setModel('gpt-image-1');
                  }
                }}
                className={`rounded-xl border px-3 py-2 text-xs font-medium cursor-pointer ${
                  provider === 'openai-compatible'
                    ? 'border-[#9E2A3B] bg-[#9E2A3B] text-white'
                    : 'border-[#EAE2DD] bg-white text-[#473E3C]'
                }`}
              >
                OpenAI 兼容接口
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1C1817] mb-1">API Key</label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="输入您的 Gemini / API Key"
              className="w-full rounded-xl border border-[#EAE2DD] bg-[#FAF7F5] px-3 py-2 text-xs text-[#1C1817] focus:border-[#9E2A3B] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1C1817] mb-1">
              自定义 Base URL（选填）
            </label>
            <input
              type="text"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder={
                provider === 'gemini'
                  ? 'https://generativelanguage.googleapis.com'
                  : 'https://api.openai.com/v1'
              }
              className="w-full rounded-xl border border-[#EAE2DD] bg-[#FAF7F5] px-3 py-2 text-xs text-[#1C1817] focus:border-[#9E2A3B] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1C1817] mb-1">模型名称</label>
            <input
              type="text"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="w-full rounded-xl border border-[#EAE2DD] bg-[#FAF7F5] px-3 py-2 text-xs text-[#1C1817] focus:border-[#9E2A3B] focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#EAE2DD] px-3.5 py-2 text-xs font-medium text-[#6E625F] hover:bg-[#FAF7F5] cursor-pointer"
          >
            取消
          </button>
          <button
            type="button"
            onClick={() => {
              onSave({ provider, apiKey, baseUrl, model });
              onClose();
            }}
            className="rounded-xl bg-[#9E2A3B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#821E2D] cursor-pointer"
          >
            保存配置
          </button>
        </div>
      </div>
    </div>
  );
};

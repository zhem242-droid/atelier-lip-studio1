import React, { useState } from 'react';
import {
  Check,
  ClipboardPaste,
  Copy,
  KeyRound,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X
} from 'lucide-react';
import { IS_LIP_ONLY_EDITION } from '../config/edition';
import {
  clearStoredLicense,
  getOrCreateDeviceId,
  redeemLicenseKey,
  type LocalLicenseCheck
} from '../engine/license/LicenseClient';

interface LicenseGateProps {
  licenseState: LocalLicenseCheck;
  dismissible: boolean;
  onActivated: (nextState: LocalLicenseCheck) => void;
  onClose?: () => void;
}

export const LicenseGate: React.FC<LicenseGateProps> = ({
  licenseState,
  dismissible,
  onActivated,
  onClose
}) => {
  const [keyInput, setKeyInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(licenseState.errorMessage || null);
  const [copiedDev, setCopiedDev] = useState(false);

  const deviceId = getOrCreateDeviceId();

  const handleFormatInput = (val: string) => {
    const cleanOffline = val.replace(/\s+/g, '').replace(/[^A-Za-z0-9._-]/g, '');
    setKeyInput(cleanOffline);
  };

  const handlePasteKey = async () => {
    try {
      const txt = await navigator.clipboard.readText();
      if (txt) handleFormatInput(txt.trim());
    } catch {
      // clipboard permission unavailable
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyInput.trim()) {
      setErrorMsg('请输入管理员签发的设备专属卡密');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    const res = await redeemLicenseKey(keyInput.trim());
    setSubmitting(false);

    if (!res.ok || !res.check) {
      setErrorMsg(res.error || '卡密验证失败');
      return;
    }
    onActivated(res.check);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#FAF7F5]/95 backdrop-blur-md p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] overflow-y-auto overscroll-contain">
      <div className="relative w-full max-w-md rounded-3xl border border-[#EAE2DD] bg-white p-6 shadow-xl">
        {dismissible && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭激活窗口"
            className="absolute top-4 right-4 rounded-xl p-1.5 text-[#6E625F] hover:bg-[#FAF7F5] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#9E2A3B] to-[#6B1523] text-white shadow-sm">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#1C1817]">
              {IS_LIP_ONLY_EDITION ? 'Atelier Lip 初版 · 授权激活' : 'Atelier Studio · 授权激活'}
            </h2>
            <p className="text-[11px] text-[#6E625F]">一机一码 · 离线加密授权验证（无需联网）</p>
          </div>
        </div>

        <div className="mt-4 rounded-2xl border border-[#EAE2DD] bg-[#FAF7F5] p-3 text-[11px] text-[#5C514E] space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[#1C1817]">当前设备码</span>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(deviceId);
                setCopiedDev(true);
                setTimeout(() => setCopiedDev(false), 1800);
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-white border border-[#EAE2DD] px-2 py-0.5 text-[10px] font-medium text-[#9E2A3B] cursor-pointer"
            >
              {copiedDev ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              <span>{copiedDev ? '已复制' : '复制设备码'}</span>
            </button>
          </div>
          <div className="font-mono text-[11px] text-[#1C1817] break-all">{deviceId}</div>
          <div className="text-[10px] text-[#8A7D7A]">
            请复制设备码发给管理员 · 支持 5分钟 / 1小时 / 周卡 / 月卡 / 季卡 / 年卡 / 永久卡
          </div>
        </div>

        {errorMsg && (
          <div
            data-testid="license-error-msg"
            className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700"
          >
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label className="block text-xs font-semibold text-[#1C1817] mb-1.5">
              请输入管理员发放的设备专属卡密
            </label>
            <div className="relative flex items-center gap-1.5">
              <div className="relative flex-1">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9E2A3B]" />
                <input
                  type="text"
                  data-testid="license-key-input"
                  value={keyInput}
                  onChange={(e) => handleFormatInput(e.target.value)}
                  placeholder="粘贴 ATEL1.xxx 设备专属离线卡密"
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                  className="w-full rounded-xl border border-[#EAE2DD] bg-[#FAF7F5] pl-9 pr-3 py-2.5 font-mono text-xs sm:text-sm font-semibold tracking-wide text-[#1C1817] focus:border-[#9E2A3B] focus:bg-white focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={handlePasteKey}
                title="粘贴剪贴板卡密"
                className="rounded-xl border border-[#EAE2DD] bg-white px-2.5 py-2.5 text-[#473E3C] hover:bg-[#FAF7F5] cursor-pointer"
              >
                <ClipboardPaste className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1.5 text-[10px] text-[#6E625E]">
              一机一码 · 无需联网即可 1 秒激活
            </p>
          </div>

          <button
            type="submit"
            disabled={submitting}
            data-testid="license-submit-btn"
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#9E2A3B] px-4 py-3 text-xs font-bold text-white shadow-sm hover:bg-[#821E2D] disabled:opacity-50 cursor-pointer"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
            <span>{submitting ? '正在校验加密签名…' : '立即激活授权'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};

interface LicenseStatusBadgeProps {
  licenseState: LocalLicenseCheck;
  onOpenGate: () => void;
  onStateChange: (next: LocalLicenseCheck) => void;
}

export const LicenseStatusBadge: React.FC<LicenseStatusBadgeProps> = ({
  licenseState,
  onOpenGate,
  onStateChange
}) => {
  const [popoverOpen, setPopoverOpen] = useState(false);

  if (!licenseState.valid || !licenseState.lease) {
    return (
      <button
        type="button"
        onClick={onOpenGate}
        className="inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer whitespace-nowrap"
      >
        <KeyRound className="h-3 w-3" />
        <span className="hidden sm:inline">卡密授权</span>
      </button>
    );
  }

  return (
    <div className="relative">
      <button
        type="button"
        data-testid="license-status-badge"
        onClick={() => setPopoverOpen((v) => !v)}
        className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-1.5 sm:px-2 py-1 text-[10px] sm:text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer whitespace-nowrap"
      >
        <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
        <span className="hidden md:inline">{licenseState.tierLabel} · </span>
        <span className="hidden sm:inline">{licenseState.remainingText}</span>
        <span className="sm:hidden">
          {licenseState.lease.tier === 'lifetime' ? '永久' : '已激活'}
        </span>
      </button>

      {popoverOpen && (
        <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-[#EAE2DD] bg-white p-3.5 shadow-xl z-40 text-xs">
          <div className="flex items-center justify-between border-b border-[#EAE2DD] pb-2">
            <span className="font-bold text-[#1C1817]">当前授权详情</span>
            <button
              type="button"
              onClick={() => setPopoverOpen(false)}
              className="rounded p-0.5 text-[#6E625F] hover:bg-[#FAF7F5] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-2.5 space-y-1.5 text-[11px] text-[#5C514E]">
            <div className="flex justify-between">
              <span>授权档位：</span>
              <span className="font-semibold text-[#1C1817]">{licenseState.tierLabel}</span>
            </div>
            <div className="flex justify-between">
              <span>有效期：</span>
              <span className="font-semibold text-emerald-700">{licenseState.remainingText}</span>
            </div>
            <div className="flex justify-between">
              <span>卡密编号：</span>
              <span className="font-mono text-[#1C1817]">{licenseState.lease.keyMask}</span>
            </div>
            <div className="flex justify-between">
              <span>绑定设备：</span>
              <span className="font-mono text-[#1C1817]">{licenseState.lease.deviceId.slice(0, 14)}…</span>
            </div>
          </div>
          <div className="mt-3 flex">
            <button
              type="button"
              onClick={() => {
                clearStoredLicense();
                setPopoverOpen(false);
                onStateChange({
                  valid: false,
                  reason: 'missing',
                  lease: null,
                  remainingText: '未激活',
                  tierLabel: '未激活'
                });
              }}
              className="w-full rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
            >
              更换卡密
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

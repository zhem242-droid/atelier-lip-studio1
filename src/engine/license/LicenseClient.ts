import { Capacitor } from '@capacitor/core';
import nacl from 'tweetnacl';
import { LICENSE_PUBLIC_KEY_B64 } from '../../config/licensePublicKey';

export type LicenseTier = '5m' | '1h' | '7d' | '30d' | '90d' | '365d' | 'lifetime' | 'custom';

export interface LicenseLeasePayload {
  keyId: string;
  keyMask: string;
  tier: LicenseTier;
  durationDays: number | null;
  deviceId: string;
  activatedAt: number;
  expiresAt: number | null;
  issuedAt: number;
}

export type LicenseVerifyReason =
  | 'ok'
  | 'missing'
  | 'malformed'
  | 'tampered'
  | 'device_mismatch'
  | 'clock_tampered'
  | 'expired'
  | 'revoked';

export interface LocalLicenseCheck {
  valid: boolean;
  reason: LicenseVerifyReason;
  lease: LicenseLeasePayload | null;
  remainingText: string;
  tierLabel: string;
  errorMessage?: string;
}

const TOKEN_STORAGE_KEY = 'atelier-license-token-v1';
const DEVICE_STORAGE_KEY = 'atelier-device-id-v1';
const TRUSTED_TIME_KEY = 'atelier-trusted-server-time-v1';
const CLOCK_SKEW_TOLERANCE_MS = 5 * 60 * 1000;

function decodeBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function decodeBase64Url(b64u: string): Uint8Array {
  const b64 = String(b64u || '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = (4 - (b64.length % 4)) % 4;
  return decodeBase64(b64 + '='.repeat(pad));
}

export function formatTierLabel(tier: LicenseTier, durationDays: number | null): string {
  switch (tier) {
    case '5m':
      return '5分钟体验卡';
    case '1h':
      return '1小时体验卡';
    case '7d':
      return '体验周卡 (7天)';
    case '30d':
      return '月卡 (30天)';
    case '90d':
      return '季卡 (90天)';
    case '365d':
      return '年卡 (365天)';
    case 'lifetime':
      return '永久卡';
    default:
      return durationDays ? `定制卡 (${durationDays}天)` : '授权卡';
  }
}

export function formatRemainingTime(expiresAt: number | null, nowMs = Date.now()): string {
  if (expiresAt === null) return '永久有效';
  const diff = expiresAt - nowMs;
  if (diff <= 0) return '已过期';
  const days = Math.floor(diff / (86400 * 1000));
  const hours = Math.floor((diff % (86400 * 1000)) / (3600 * 1000));
  if (days >= 1) return `剩余 ${days} 天 ${hours} 小时`;
  if (hours >= 1) return `剩余 ${hours} 小时`;
  if (diff < 5 * 60 * 1000) {
    const mins = Math.floor(diff / 60000);
    const secs = Math.max(1, Math.floor((diff % 60000) / 1000));
    return mins >= 1 ? `剩余 ${mins} 分 ${secs} 秒` : `剩余 ${secs} 秒`;
  }
  const mins = Math.max(1, Math.floor(diff / 60000));
  return `剩余 ${mins} 分钟`;
}

export function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_STORAGE_KEY);
    if (existing && existing.length >= 12) return existing;
    const bytes = new Uint8Array(12);
    crypto.getRandomValues(bytes);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
    const platform = Capacitor.isNativePlatform() ? Capacitor.getPlatform() : 'web';
    const prefix = platform === 'ios' ? 'IOS' : platform === 'android' ? 'AND' : 'WEB';
    const id = `${prefix}-${hex.slice(0, 8)}-${hex.slice(8, 16)}-${hex.slice(16, 24)}`;
    localStorage.setItem(DEVICE_STORAGE_KEY, id);
    return id;
  } catch {
    return 'DEV-FALLBACK-0001';
  }
}

export function getLastTrustedServerTime(): number {
  try {
    return Number(localStorage.getItem(TRUSTED_TIME_KEY) || 0);
  } catch {
    return 0;
  }
}

export function recordTrustedServerTime(serverTime: number): void {
  if (!Number.isFinite(serverTime) || serverTime <= 0) return;
  try {
    const prev = getLastTrustedServerTime();
    localStorage.setItem(TRUSTED_TIME_KEY, String(Math.max(prev, serverTime)));
  } catch {
    // ignore
  }
}

export function getStoredLicenseToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveLicenseToken(token: string, serverTime?: number): void {
  try {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
    if (serverTime) recordTrustedServerTime(serverTime);
  } catch {
    // ignore
  }
}

export function clearStoredLicense(): void {
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore
  }
}

/**
 * Verifies an Ed25519-signed license token strictly against the embedded public key,
 * current device ID, monotonic clock guard, and server-issued expiry timestamp.
 */
export function verifySignedLicenseToken(
  token: string | null,
  expectedDeviceId: string,
  nowMs = Date.now(),
  lastTrustedServerTime = 0,
  publicKeyB64 = LICENSE_PUBLIC_KEY_B64
): LocalLicenseCheck {
  if (!token) {
    return {
      valid: false,
      reason: 'missing',
      lease: null,
      remainingText: '未激活',
      tierLabel: '未激活'
    };
  }

  const parts = String(token).split('.');
  if (parts.length !== 2) {
    return {
      valid: false,
      reason: 'malformed',
      lease: null,
      remainingText: '凭证格式错误',
      tierLabel: '无效凭证',
      errorMessage: '本地授权凭证损坏，请重新输入卡密激活。'
    };
  }

  const [payloadB64, sigB64] = parts;
  try {
    const pubBytes = decodeBase64(publicKeyB64);
    const sigBytes = decodeBase64Url(sigB64);
    const msgBytes = new TextEncoder().encode(payloadB64);

    if (pubBytes.length !== 32 || sigBytes.length !== 64) {
      return {
        valid: false,
        reason: 'tampered',
        lease: null,
        remainingText: '签名无效',
        tierLabel: '异常',
        errorMessage: '授权密钥校验异常，请重新激活。'
      };
    }

    const sigValid = nacl.sign.detached.verify(msgBytes, sigBytes, pubBytes);
    if (!sigValid) {
      return {
        valid: false,
        reason: 'tampered',
        lease: null,
        remainingText: '签名验证失败',
        tierLabel: '无效凭证',
        errorMessage: '检测到授权凭证被篡改，已阻止使用。'
      };
    }

    const jsonStr = new TextDecoder().decode(decodeBase64Url(payloadB64));
    const lease = JSON.parse(jsonStr) as LicenseLeasePayload;

    if (!lease || !lease.keyId || lease.deviceId !== expectedDeviceId) {
      return {
        valid: false,
        reason: 'device_mismatch',
        lease: null,
        remainingText: '设备不匹配',
        tierLabel: '未绑定本机',
        errorMessage: '该授权属于其他设备，本设备需要单独卡密激活。'
      };
    }

    // Anti-clock-rollback defense
    if (lastTrustedServerTime > 0 && nowMs < lastTrustedServerTime - CLOCK_SKEW_TOLERANCE_MS) {
      return {
        valid: false,
        reason: 'clock_tampered',
        lease,
        remainingText: '系统时间异常',
        tierLabel: formatTierLabel(lease.tier, lease.durationDays),
        errorMessage: '检测到手机系统时间被回调，请校正时间并联网校验授权。'
      };
    }

    if (lease.expiresAt !== null && nowMs >= lease.expiresAt) {
      return {
        valid: false,
        reason: 'expired',
        lease,
        remainingText: '已过期',
        tierLabel: formatTierLabel(lease.tier, lease.durationDays),
        errorMessage: '您的卡密授权已到期，请向管理员购买续期新卡密。'
      };
    }

    return {
      valid: true,
      reason: 'ok',
      lease,
      remainingText: formatRemainingTime(lease.expiresAt, nowMs),
      tierLabel: formatTierLabel(lease.tier, lease.durationDays)
    };
  } catch {
    return {
      valid: false,
      reason: 'malformed',
      lease: null,
      remainingText: '解析异常',
      tierLabel: '无效凭证',
      errorMessage: '授权信息读取失败，请重新激活。'
    };
  }
}

export function checkStoredLicenseLocal(publicKeyB64 = LICENSE_PUBLIC_KEY_B64): LocalLicenseCheck {
  return verifySignedLicenseToken(
    getStoredLicenseToken(),
    getOrCreateDeviceId(),
    Date.now(),
    getLastTrustedServerTime(),
    publicKeyB64
  );
}

export function isDeviceIdLike(input: string): boolean {
  return /^(AND|IOS|WEB|DEV)-[A-Z0-9]{6,}(-[A-Z0-9]{4,})+$/i.test(input.replace(/\s+/g, ''));
}

export function extractOfflineLicenseToken(rawInput: string): string | null {
  const cleaned = String(rawInput || '').replace(/\s+/g, '');
  if (/^ATEL1\./i.test(cleaned)) {
    return cleaned.slice(6);
  }
  if (/^[A-Za-z0-9_-]{24,}\.[A-Za-z0-9_-]{60,}$/.test(cleaned)) {
    return cleaned;
  }
  return null;
}

export async function redeemLicenseKey(
  rawKey: string,
  overridePublicKeyB64 = LICENSE_PUBLIC_KEY_B64
): Promise<{ ok: boolean; check?: LocalLicenseCheck; error?: string }> {
  const cleanedKey = String(rawKey || '').replace(/\s+/g, '');
  const deviceId = getOrCreateDeviceId();

  if (isDeviceIdLike(cleanedKey)) {
    return {
      ok: false,
      error:
        '您粘贴的是本机【设备码】，请先点击上方「复制设备码」发给管理员，再在此处粘贴管理员生成的设备专属卡密（ATEL1.xxx）。'
    };
  }

  const offlineToken = extractOfflineLicenseToken(cleanedKey);
  if (!offlineToken) {
    return {
      ok: false,
      error: '卡密格式无效，请粘贴管理员为您当前设备码签发的专属离线卡密（以 ATEL1. 开头）。'
    };
  }

  const now = Date.now();
  const localCheck = verifySignedLicenseToken(
    offlineToken,
    deviceId,
    now,
    getLastTrustedServerTime(),
    overridePublicKeyB64
  );
  if (!localCheck.valid || !localCheck.lease) {
    return {
      ok: false,
      error:
        localCheck.errorMessage ||
        '离线激活码无效或与本设备不匹配，请核对手机设备码与卡密内容后重试。'
    };
  }
  const trustedNow = Math.max(now, localCheck.lease.issuedAt || now);
  saveLicenseToken(offlineToken, trustedNow);
  return { ok: true, check: checkStoredLicenseLocal(overridePublicKeyB64) };
}

/**
 * Enforces mandatory card-key activation on Android/iOS native builds, mobile viewports,
 * or whenever ?gate=1 / VITE_FORCE_LICENSE_GATE=true is active.
 */
export function shouldRequireMobileLicenseGate(): boolean {
  if (Capacitor.isNativePlatform()) return true;
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  if (params.get('gate') === '1') return true;
  if (params.get('gate') === '0') return false;
  const envForce = (import.meta as unknown as { env?: Record<string, string> }).env
    ?.VITE_FORCE_LICENSE_GATE;
  if (envForce === 'true') return true;
  const isCoarseMobile =
    window.matchMedia?.('(pointer: coarse)').matches && window.innerWidth <= 900;
  return Boolean(isCoarseMobile);
}

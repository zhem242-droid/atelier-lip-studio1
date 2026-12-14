import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error ESM server helper module tested in Vitest Node environment
import { ensureCryptoKeys, signLicenseLease } from '../../../license-server/crypto.mjs';
// @ts-expect-error ESM SQLite database module tested in Vitest Node environment
import { openLicenseDatabase } from '../../../license-server/db.mjs';
// @ts-expect-error ESM Cloudflare Worker Web Crypto module tested in Vitest Node environment
import { createAdminSessionToken, hashLicenseKey as workerHashLicenseKey, hashPassword as workerHashPassword, importEd25519KeypairFromPem, signLicenseLease as workerSignLicenseLease, verifyAdminSessionToken, verifyLicenseLease as workerVerifyLicenseLease, verifyPassword as workerVerifyPassword } from '../../../license-worker/src/crypto.mjs';
import {
  checkStoredLicenseLocal,
  extractOfflineLicenseToken,
  formatRemainingTime,
  formatTierLabel,
  getOrCreateDeviceId,
  isDeviceIdLike,
  redeemLicenseKey,
  verifySignedLicenseToken
} from '../license/LicenseClient';

describe('Ed25519 License Token & Single-Use SQLite Enforcement', () => {
  it('signs on server with Ed25519 and rejects tampering, device mismatch, and clock rollback', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-lic-crypto-'));
    try {
      const keys = ensureCryptoKeys(tmpDir);
      const now = Date.now();
      const lease = {
        keyId: 'LIC-TEST0001',
        keyMask: 'ATEL-TEST-****-****-0001',
        tier: '30d',
        durationDays: 30,
        deviceId: 'AND-DEVICE-AAA111',
        activatedAt: now,
        expiresAt: now + 30 * 86400 * 1000,
        issuedAt: now
      };

      const token = signLicenseLease(lease, keys.privateKey);
      const validRes = verifySignedLicenseToken(
        token,
        'AND-DEVICE-AAA111',
        now + 1000,
        now,
        keys.publicKeyBase64
      );
      expect(validRes.valid).toBe(true);
      expect(validRes.reason).toBe('ok');

      // Wrong device fails
      const devMismatch = verifySignedLicenseToken(
        token,
        'AND-DEVICE-BBB222',
        now + 1000,
        now,
        keys.publicKeyBase64
      );
      expect(devMismatch.valid).toBe(false);
      expect(devMismatch.reason).toBe('device_mismatch');

      // Tampering with payload breaks Ed25519 signature immediately
      const [, sigPart] = token.split('.');
      const forgedPayload = Buffer.from(
        JSON.stringify({ ...lease, tier: 'lifetime', expiresAt: null }),
        'utf8'
      )
        .toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/g, '');
      const tamperedRes = verifySignedLicenseToken(
        `${forgedPayload}.${sigPart}`,
        'AND-DEVICE-AAA111',
        now + 1000,
        now,
        keys.publicKeyBase64
      );
      expect(tamperedRes.valid).toBe(false);
      expect(tamperedRes.reason).toBe('tampered');

      // Rolling phone clock backward fails anti-rollback guard
      const rollbackRes = verifySignedLicenseToken(
        token,
        'AND-DEVICE-AAA111',
        now - 15 * 60 * 1000,
        now,
        keys.publicKeyBase64
      );
      expect(rollbackRes.valid).toBe(false);
      expect(rollbackRes.reason).toBe('clock_tampered');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('enforces single-use redemption, tier expiry calculation, and instant admin revocation in SQLite', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-lic-db-'));
    try {
      const keys = ensureCryptoKeys(tmpDir);
      const db = openLicenseDatabase(tmpDir, 'StrongPass123!');

      const monthBatch = db.createKeyBatch({
        tier: '30d',
        count: 1,
        note: '月卡测试',
        pepper: keys.pepper
      });
      const lifeBatch = db.createKeyBatch({
        tier: 'lifetime',
        count: 1,
        note: '永久卡测试',
        pepper: keys.pepper
      });

      const monthKey = monthBatch.keys[0].key;
      const lifeKey = lifeBatch.keys[0].key;

      // 1st redeem succeeds
      const first = db.redeemKeyAtomic({
        rawKey: monthKey,
        pepper: keys.pepper,
        deviceId: 'AND-PHONE-01',
        ip: '127.0.0.1'
      });
      expect(first.ok).toBe(true);
      expect(first.lease.tier).toBe('30d');
      expect(first.lease.expiresAt).toBeGreaterThan(Date.now() + 29 * 86400 * 1000);

      // 2nd redeem of SAME key on another phone MUST fail (strictly single-use)
      const second = db.redeemKeyAtomic({
        rawKey: monthKey,
        pepper: keys.pepper,
        deviceId: 'AND-PHONE-02',
        ip: '127.0.0.1'
      });
      expect(second.ok).toBe(false);
      expect(second.code).toBe('KEY_ALREADY_USED');

      // Lifetime key has null expiresAt
      const lifeRedeem = db.redeemKeyAtomic({
        rawKey: lifeKey,
        pepper: keys.pepper,
        deviceId: 'AND-PHONE-02'
      });
      expect(lifeRedeem.ok).toBe(true);
      expect(lifeRedeem.lease.expiresAt).toBeNull();

      // Revoking invalidates online verify immediately
      expect(db.revokeKey(first.lease.keyId).ok).toBe(true);
      const verifyAfterRevoke = db.verifyActiveLicense({
        keyId: first.lease.keyId,
        deviceId: 'AND-PHONE-01'
      });
      expect(verifyAfterRevoke.ok).toBe(false);
      expect(verifyAfterRevoke.code).toBe('KEY_REVOKED');

      db.close();
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('supports 5m and 1h short-term license tiers with exact expiration and countdown formatting', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-lic-short-'));
    try {
      const keys = ensureCryptoKeys(tmpDir);
      const db = openLicenseDatabase(tmpDir, 'StrongPass123!');

      const fiveMinBatch = db.createKeyBatch({
        tier: '5m',
        count: 1,
        note: '5分钟试玩',
        pepper: keys.pepper
      });
      const oneHourBatch = db.createKeyBatch({
        tier: '1h',
        count: 1,
        note: '1小时体验',
        pepper: keys.pepper
      });

      expect(fiveMinBatch.tier).toBe('5m');
      expect(oneHourBatch.tier).toBe('1h');

      const redeem5m = db.redeemKeyAtomic({
        rawKey: fiveMinBatch.keys[0].key,
        pepper: keys.pepper,
        deviceId: 'AND-SHORT-01'
      });
      expect(redeem5m.ok).toBe(true);
      const diff5m = Number(redeem5m.lease.expiresAt) - Number(redeem5m.lease.activatedAt);
      expect(diff5m).toBe(5 * 60 * 1000);

      const redeem1h = db.redeemKeyAtomic({
        rawKey: oneHourBatch.keys[0].key,
        pepper: keys.pepper,
        deviceId: 'AND-SHORT-02'
      });
      expect(redeem1h.ok).toBe(true);
      const diff1h = Number(redeem1h.lease.expiresAt) - Number(redeem1h.lease.activatedAt);
      expect(diff1h).toBe(60 * 60 * 1000);

      const token5m = signLicenseLease(redeem5m.lease, keys.privateKey);
      const checkBefore = verifySignedLicenseToken(
        token5m,
        'AND-SHORT-01',
        Number(redeem5m.lease.activatedAt) + 2 * 60 * 1000,
        Number(redeem5m.lease.activatedAt),
        keys.publicKeyBase64
      );
      expect(checkBefore.valid).toBe(true);
      expect(checkBefore.tierLabel).toBe('5分钟体验卡');
      expect(checkBefore.remainingText).toContain('3 分');

      const checkAfter = verifySignedLicenseToken(
        token5m,
        'AND-SHORT-01',
        Number(redeem5m.lease.expiresAt),
        Number(redeem5m.lease.activatedAt),
        keys.publicKeyBase64
      );
      expect(checkAfter.valid).toBe(false);
      expect(checkAfter.reason).toBe('expired');

      expect(formatTierLabel('1h', 0)).toBe('1小时体验卡');
      expect(formatRemainingTime(1000 + 95_000, 1000)).toBe('剩余 1 分 35 秒');
      expect(formatRemainingTime(1000 + 30_000, 1000)).toBe('剩余 30 秒');

      db.close();
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('produces identical fingerprints and tweetnacl-compatible Ed25519 tokens from Worker Web Crypto', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-lic-worker-'));
    try {
      const nodeKeys = ensureCryptoKeys(tmpDir);
      const privPem = fs.readFileSync(path.join(tmpDir, 'keys', 'ed25519-private.pem'), 'utf8');
      const pubPem = fs.readFileSync(path.join(tmpDir, 'keys', 'ed25519-public.pem'), 'utf8');
      const pepperHex = fs.readFileSync(path.join(tmpDir, 'keys', 'server-pepper.key'), 'utf8').trim();
      const sessionHex = fs.readFileSync(path.join(tmpDir, 'keys', 'session-secret.key'), 'utf8').trim();

      const workerKeys = await importEd25519KeypairFromPem(privPem, pubPem);
      expect(workerKeys.publicKeyBase64).toBe(nodeKeys.publicKeyBase64);
      expect(workerKeys.publicKeyFingerprint).toBe(nodeKeys.publicKeyFingerprint);

      const now = Date.now();
      const lease5m = {
        keyId: 'LIC-WORKER5M',
        keyMask: 'ATEL-TEST-****-****-5M01',
        tier: '5m' as const,
        durationDays: 0,
        deviceId: 'AND-WORKER-TEST01',
        activatedAt: now,
        expiresAt: now + 5 * 60 * 1000,
        issuedAt: now
      };

      const workerToken = await workerSignLicenseLease(lease5m, workerKeys.privateKey);
      const workerVerify = await workerVerifyLicenseLease(workerToken, workerKeys.publicKey);
      expect(workerVerify.ok).toBe(true);
      expect(workerVerify.payload.keyId).toBe('LIC-WORKER5M');

      // Mobile tweetnacl client MUST verify the Cloudflare Worker signature identically
      const clientCheck = verifySignedLicenseToken(
        workerToken,
        'AND-WORKER-TEST01',
        now + 60_000,
        now,
        workerKeys.publicKeyBase64
      );
      expect(clientCheck.valid).toBe(true);
      expect(clientCheck.tierLabel).toBe('5分钟体验卡');
      expect(clientCheck.remainingText).toContain('4 分');

      // Key hash, PBKDF2 password hash, and admin session HMAC round-trips
      const hashA = await workerHashLicenseKey('atel-abcd-efgh-ijkl-mnop', pepperHex);
      const hashB = await workerHashLicenseKey('ATELABCDEFGHJIKLMNOP'.replace('JIKL', 'IJKL'), pepperHex);
      expect(hashA).toHaveLength(64);
      expect(hashB).toBe(hashA);

      const pwdHash = await workerHashPassword('WorkerPass#2026');
      expect(await workerVerifyPassword('WorkerPass#2026', pwdHash)).toBe(true);
      expect(await workerVerifyPassword('WrongPass', pwdHash)).toBe(false);

      const sessTok = await createAdminSessionToken('admin', sessionHex);
      const sessParsed = await verifyAdminSessionToken(sessTok, sessionHex);
      expect(sessParsed?.u).toBe('admin');
      expect(await verifyAdminSessionToken(`${sessTok}x`, sessionHex)).toBeNull();
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('issues device-bound ATEL1 offline codes, redeems with zero network, and rejects device-ID paste', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-lic-offline-'));
    const origStorage = (globalThis as Record<string, unknown>).localStorage;
    const origFetch = globalThis.fetch;
    const store = new Map<string, string>();
    (globalThis as Record<string, unknown>).localStorage = {
      getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
      setItem: (k: string, v: string) => void store.set(k, String(v)),
      removeItem: (k: string) => void store.delete(k)
    };
    let fetchCalled = 0;
    globalThis.fetch = (async () => {
      fetchCalled += 1;
      throw new Error('Network should NOT be called for offline activation');
    }) as unknown as typeof fetch;

    try {
      const keys = ensureCryptoKeys(tmpDir);
      const db = openLicenseDatabase(tmpDir, 'StrongPass123!');
      const deviceId = getOrCreateDeviceId();

      expect(isDeviceIdLike('AND-08447FE6-BD72DD8C-23192D50')).toBe(true);
      expect(isDeviceIdLike('ATEL-1234-ABCD-5678-EFGH')).toBe(false);

      // Pasting own device ID gives instant Chinese guidance without hitting network
      const devPasteRes = await redeemLicenseKey('AND-08447FE6-BD72DD8C-23192D50', keys.publicKeyBase64);
      expect(devPasteRes.ok).toBe(false);
      expect(devPasteRes.error).toContain('设备码');
      expect(fetchCalled).toBe(0);

      // Old online key format ATEL-XXXX is rejected immediately in pure-offline mode
      const onlineRejected = await redeemLicenseKey('ATEL-1234-ABCD-5678-EFGH', keys.publicKeyBase64);
      expect(onlineRejected.ok).toBe(false);
      expect(onlineRejected.error).toContain('ATEL1.');
      expect(fetchCalled).toBe(0);

      // Admin issues device-bound offline code for THIS device
      const issued = db.issueDeviceCode({
        deviceId,
        tier: '5m',
        note: '5G离线直签',
        signFn: (lease: unknown) => signLicenseLease(lease, keys.privateKey),
        pepper: keys.pepper
      });
      expect(issued.ok).toBe(true);
      expect(issued.offlineCode.startsWith('ATEL1.')).toBe(true);

      const extracted = extractOfflineLicenseToken(`  ${issued.offlineCode} \n`);
      expect(extracted).toBe(issued.offlineCode.slice(6));

      // Offline redemption succeeds locally with zero fetch() calls
      const redeemRes = await redeemLicenseKey(issued.offlineCode, keys.publicKeyBase64);
      expect(redeemRes.ok).toBe(true);
      expect(redeemRes.check?.valid).toBe(true);
      expect(redeemRes.check?.tierLabel).toBe('5分钟体验卡');
      expect(checkStoredLicenseLocal(keys.publicKeyBase64).valid).toBe(true);
      expect(fetchCalled).toBe(0);

      // Code signed for a DIFFERENT phone is rejected cleanly
      const otherIssued = db.issueDeviceCode({
        deviceId: 'AND-OTHER999-88887777-66665555',
        tier: 'lifetime',
        signFn: (lease: unknown) => signLicenseLease(lease, keys.privateKey),
        pepper: keys.pepper
      });
      const mismatchRes = await redeemLicenseKey(
        otherIssued.offlineCode,
        keys.publicKeyBase64
      );
      expect(mismatchRes.ok).toBe(false);
      expect(mismatchRes.error).toContain('其他设备');
      expect(fetchCalled).toBe(0);

      db.close();
    } finally {
      (globalThis as Record<string, unknown>).localStorage = origStorage;
      globalThis.fetch = origFetch;
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

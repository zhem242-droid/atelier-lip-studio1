import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  generateRawLicenseKey,
  hashLicenseKey,
  hashPassword,
  maskLicenseKey,
  normalizeLicenseKey,
  verifyPassword
} from './crypto.mjs';

const TIER_DAYS = {
  '7d': 7,
  '30d': 30,
  '90d': 90,
  '365d': 365,
  lifetime: null
};

const TIER_DURATION_MS = {
  '5m': 5 * 60 * 1000,
  '1h': 60 * 60 * 1000,
  '7d': 7 * 86400 * 1000,
  '30d': 30 * 86400 * 1000,
  '90d': 90 * 86400 * 1000,
  '365d': 365 * 86400 * 1000,
  lifetime: null
};

export function resolveTierDuration(tier, customDays) {
  if (tier === 'lifetime') return { tier: 'lifetime', durationDays: null, durationMs: null };
  if (tier === '5m' || tier === '1h') {
    return { tier, durationDays: 0, durationMs: TIER_DURATION_MS[tier] };
  }
  if (tier in TIER_DAYS && TIER_DAYS[tier] !== null) {
    return { tier, durationDays: TIER_DAYS[tier], durationMs: TIER_DURATION_MS[tier] };
  }
  const days = Math.max(1, Math.min(3650, Math.round(Number(customDays) || 30)));
  return { tier: 'custom', durationDays: days, durationMs: days * 86400 * 1000 };
}

export function openLicenseDatabase(dataDir, initialAdminPassword) {
  fs.mkdirSync(dataDir, { recursive: true });
  const dbPath = path.join(dataDir, 'licenses.sqlite');
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA busy_timeout = 5000;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS admin_users (
      username TEXT PRIMARY KEY,
      password_hash TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS license_keys (
      id TEXT PRIMARY KEY,
      key_hash TEXT UNIQUE NOT NULL,
      key_mask TEXT NOT NULL,
      tier TEXT NOT NULL,
      duration_days INTEGER,
      status TEXT NOT NULL DEFAULT 'unused',
      note TEXT DEFAULT '',
      batch_id TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      activated_at INTEGER,
      expires_at INTEGER,
      device_id TEXT,
      device_info TEXT,
      last_verified_at INTEGER
    );

    CREATE INDEX IF NOT EXISTS idx_license_status ON license_keys(status);
    CREATE INDEX IF NOT EXISTS idx_license_created ON license_keys(created_at DESC);

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_type TEXT NOT NULL,
      key_id TEXT,
      device_id TEXT,
      ip TEXT,
      detail TEXT,
      created_at INTEGER NOT NULL
    );
  `);

  // Seed default admin account once
  const existingAdmin = db.prepare('SELECT username FROM admin_users WHERE username = ?').get('admin');
  let generatedInitialPassword = null;
  if (!existingAdmin) {
    const pwd =
      initialAdminPassword && initialAdminPassword.trim().length >= 6
        ? initialAdminPassword.trim()
        : crypto.randomBytes(9).toString('base64url');
    generatedInitialPassword = initialAdminPassword ? null : pwd;
    db.prepare('INSERT INTO admin_users (username, password_hash, created_at) VALUES (?, ?, ?)').run(
      'admin',
      hashPassword(pwd),
      Date.now()
    );
    if (generatedInitialPassword) {
      fs.writeFileSync(
        path.join(dataDir, 'initial-admin-password.txt'),
        `username: admin\npassword: ${pwd}\n`,
        { encoding: 'utf8', mode: 0o600 }
      );
    }
  } else if (process.env.ADMIN_RESET_PASSWORD && process.env.ADMIN_RESET_PASSWORD.trim().length >= 6) {
    db.prepare('UPDATE admin_users SET password_hash = ? WHERE username = ?').run(
      hashPassword(process.env.ADMIN_RESET_PASSWORD.trim()),
      'admin'
    );
  }

  const logStmt = db.prepare(
    'INSERT INTO audit_logs (event_type, key_id, device_id, ip, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  );

  function addAudit(eventType, keyId, deviceId, ip, detail) {
    logStmt.run(eventType, keyId || null, deviceId || null, ip || null, detail || '', Date.now());
  }

  function withImmediateTx(fn) {
    db.exec('BEGIN IMMEDIATE;');
    try {
      const res = fn();
      db.exec('COMMIT;');
      return res;
    } catch (err) {
      try {
        db.exec('ROLLBACK;');
      } catch {
        // ignore rollback error
      }
      throw err;
    }
  }

  return {
    generatedInitialPassword,

    authenticateAdmin(username, password, ip = '') {
      const row = db
        .prepare('SELECT username, password_hash FROM admin_users WHERE username = ?')
        .get(String(username || '').trim());
      if (!row || !verifyPassword(password, row.password_hash)) {
        addAudit('ADMIN_LOGIN_FAIL', null, null, ip, `user=${username}`);
        return false;
      }
      addAudit('ADMIN_LOGIN_OK', null, null, ip, `user=${row.username}`);
      return true;
    },

    updateAdminPassword(username, newPassword, ip = '') {
      if (!newPassword || String(newPassword).length < 8) {
        return { ok: false, error: '新密码长度至少 8 位' };
      }
      db.prepare('UPDATE admin_users SET password_hash = ? WHERE username = ?').run(
        hashPassword(String(newPassword)),
        username
      );
      addAudit('ADMIN_PASSWORD_CHANGE', null, null, ip, `user=${username}`);
      return { ok: true };
    },

    createKeyBatch({ tier, durationDays, count, note = '', pepper, ip = '' }) {
      const qty = Math.max(1, Math.min(200, Math.round(Number(count) || 1)));
      const resolved = resolveTierDuration(tier, durationDays);
      const batchId = `B${Date.now().toString(36).toUpperCase()}-${crypto
        .randomBytes(2)
        .toString('hex')
        .toUpperCase()}`;
      const now = Date.now();
      const safeNote = String(note || '').trim().slice(0, 120);

      const insertStmt = db.prepare(`
        INSERT INTO license_keys (
          id, key_hash, key_mask, tier, duration_days, status, note, batch_id, created_at
        ) VALUES (?, ?, ?, ?, ?, 'unused', ?, ?, ?)
      `);

      const issued = withImmediateTx(() => {
        const list = [];
        for (let i = 0; i < qty; i++) {
          const rawKey = generateRawLicenseKey();
          const keyHash = hashLicenseKey(rawKey, pepper);
          const keyMask = maskLicenseKey(rawKey);
          const id = `LIC-${crypto.randomUUID().slice(0, 12).toUpperCase()}`;
          insertStmt.run(
            id,
            keyHash,
            keyMask,
            resolved.tier,
            resolved.durationDays,
            safeNote,
            batchId,
            now
          );
          list.push({
            id,
            key: rawKey,
            keyMask,
            tier: resolved.tier,
            durationDays: resolved.durationDays,
            note: safeNote,
            batchId,
            createdAt: now
          });
        }
        addAudit(
          'CREATE_BATCH',
          batchId,
          null,
          ip,
          `tier=${resolved.tier}, days=${resolved.durationDays ?? 'lifetime'}, count=${qty}`
        );
        return list;
      });

      return { batchId, tier: resolved.tier, durationDays: resolved.durationDays, keys: issued };
    },

    issueDeviceCode({ deviceId, tier, durationDays, note = '', signFn, pepper, ip = '' }) {
      const cleanDev = String(deviceId || '').replace(/\s+/g, '').toUpperCase();
      if (!/^[A-Z0-9-]{8,64}$/.test(cleanDev)) {
        return { ok: false, error: '请输入有效的手机设备码（如 AND-xxxx 或 IOS-xxxx）' };
      }
      const resolved = resolveTierDuration(tier || '30d', durationDays);
      const now = Date.now();
      const id = `LIC-${crypto.randomUUID().slice(0, 12).toUpperCase()}`;
      const expiresAt = resolved.durationMs === null ? null : now + resolved.durationMs;
      const safeNote = String(note || '').trim().slice(0, 120) || '设备直签离线卡';
      const batchId = `DEV-${now.toString(36).toUpperCase()}`;

      const lease = {
        keyId: id,
        keyMask: `DEV-${cleanDev.slice(-8)}`,
        tier: resolved.tier,
        durationDays: resolved.durationDays,
        deviceId: cleanDev,
        activatedAt: now,
        expiresAt,
        issuedAt: now
      };
      const token = signFn(lease);
      const offlineCode = `ATEL1.${token}`;
      const keyHash = hashLicenseKey(offlineCode, pepper);

      withImmediateTx(() => {
        db.prepare(`
          INSERT INTO license_keys (
            id, key_hash, key_mask, tier, duration_days, status, note, batch_id,
            created_at, activated_at, expires_at, device_id, device_info, last_verified_at
          ) VALUES (?, ?, ?, ?, ?, 'redeemed', ?, ?, ?, ?, ?, ?, 'offline-signed', ?)
        `).run(
          id,
          keyHash,
          lease.keyMask,
          resolved.tier,
          resolved.durationDays,
          safeNote,
          batchId,
          now,
          now,
          expiresAt,
          cleanDev,
          now
        );
        addAudit('ISSUE_DEVICE_CODE', id, cleanDev, ip, `tier=${resolved.tier}, note=${safeNote}`);
      });

      return {
        ok: true,
        id,
        deviceId: cleanDev,
        tier: resolved.tier,
        durationDays: resolved.durationDays,
        expiresAt,
        offlineCode,
        serverTime: now
      };
    },

    redeemKeyAtomic({ rawKey, pepper, deviceId, deviceInfo = '', ip = '' }) {
      const normalized = normalizeLicenseKey(rawKey);
      if (!normalized || normalized.length < 16) {
        addAudit('REDEEM_INVALID', null, deviceId, ip, 'format invalid');
        return { ok: false, code: 'INVALID_KEY', error: '卡密格式无效，请核对后重新输入。' };
      }
      if (!deviceId || String(deviceId).trim().length < 6) {
        return { ok: false, code: 'INVALID_DEVICE', error: '设备标识异常，请重启应用后重试。' };
      }

      const cleanDeviceId = String(deviceId).trim().slice(0, 96);
      const cleanInfo = String(deviceInfo || '').trim().slice(0, 120);
      const keyHash = hashLicenseKey(normalized, pepper);
      const now = Date.now();

      return withImmediateTx(() => {
        const row = db
          .prepare('SELECT * FROM license_keys WHERE key_hash = ?')
          .get(keyHash);

        if (!row) {
          addAudit('REDEEM_INVALID', null, cleanDeviceId, ip, maskLicenseKey(normalized));
          return { ok: false, code: 'INVALID_KEY', error: '卡密不存在或输入有误，请向发卡管理员核对。' };
        }

        if (row.status === 'revoked') {
          addAudit('REDEEM_REVOKED', row.id, cleanDeviceId, ip, row.key_mask);
          return { ok: false, code: 'KEY_REVOKED', error: '该卡密已被管理员吊销停用。' };
        }

        if (row.status === 'redeemed') {
          addAudit('REDEEM_DUPLICATE', row.id, cleanDeviceId, ip, `owner=${row.device_id}`);
          return {
            ok: false,
            code: 'KEY_ALREADY_USED',
            error: '该卡密已被激活使用（每张卡密仅限激活一次）。'
          };
        }

        const expiresAt =
          row.tier === 'lifetime' || (row.duration_days === null && !(row.tier in TIER_DURATION_MS))
            ? null
            : row.tier in TIER_DURATION_MS && TIER_DURATION_MS[row.tier] !== null
            ? now + TIER_DURATION_MS[row.tier]
            : now + Number(row.duration_days) * 86400 * 1000;

        db.prepare(`
          UPDATE license_keys
          SET status = 'redeemed',
              activated_at = ?,
              expires_at = ?,
              device_id = ?,
              device_info = ?,
              last_verified_at = ?
          WHERE id = ? AND status = 'unused'
        `).run(now, expiresAt, cleanDeviceId, cleanInfo, now, row.id);

        addAudit('REDEEM_OK', row.id, cleanDeviceId, ip, `tier=${row.tier}`);

        return {
          ok: true,
          lease: {
            keyId: row.id,
            keyMask: row.key_mask,
            tier: row.tier,
            durationDays: row.duration_days,
            deviceId: cleanDeviceId,
            activatedAt: now,
            expiresAt,
            issuedAt: now
          }
        };
      });
    },

    verifyActiveLicense({ keyId, deviceId, ip = '' }) {
      const now = Date.now();
      const row = db.prepare('SELECT * FROM license_keys WHERE id = ?').get(String(keyId || ''));
      if (!row) {
        addAudit('VERIFY_FAIL', keyId, deviceId, ip, 'missing key');
        return { ok: false, code: 'INVALID_KEY', error: '授权记录不存在，请重新激活。' };
      }
      if (row.status === 'revoked') {
        addAudit('VERIFY_REVOKED', row.id, deviceId, ip, row.key_mask);
        return { ok: false, code: 'KEY_REVOKED', error: '您的卡密已被管理员吊销，无法继续使用。' };
      }
      if (row.status !== 'redeemed') {
        addAudit('VERIFY_UNBOUND', row.id, deviceId, ip, `status=${row.status}`);
        return { ok: false, code: 'NOT_ACTIVE', error: '该卡密已被解绑或尚未激活，请重新输入卡密。' };
      }
      if (row.device_id !== deviceId) {
        addAudit('VERIFY_DEVICE_MISMATCH', row.id, deviceId, ip, `bound=${row.device_id}`);
        return { ok: false, code: 'DEVICE_MISMATCH', error: '该授权已绑定其他设备，本设备无法继续使用。' };
      }
      if (row.expires_at !== null && Number(row.expires_at) <= now) {
        addAudit('VERIFY_EXPIRED', row.id, deviceId, ip, `expired=${row.expires_at}`);
        return { ok: false, code: 'EXPIRED', error: '您的卡密授权已到期，请联系管理员续费新卡密。' };
      }

      db.prepare('UPDATE license_keys SET last_verified_at = ? WHERE id = ?').run(now, row.id);
      return {
        ok: true,
        lease: {
          keyId: row.id,
          keyMask: row.key_mask,
          tier: row.tier,
          durationDays: row.duration_days,
          deviceId: row.device_id,
          activatedAt: row.activated_at,
          expiresAt: row.expires_at,
          issuedAt: now
        }
      };
    },

    getStats() {
      const now = Date.now();
      const total = db.prepare('SELECT COUNT(*) AS c FROM license_keys').get().c;
      const unused = db
        .prepare("SELECT COUNT(*) AS c FROM license_keys WHERE status = 'unused'")
        .get().c;
      const revoked = db
        .prepare("SELECT COUNT(*) AS c FROM license_keys WHERE status = 'revoked'")
        .get().c;
      const expired = db
        .prepare(
          "SELECT COUNT(*) AS c FROM license_keys WHERE status = 'redeemed' AND expires_at IS NOT NULL AND expires_at <= ?"
        )
        .get(now).c;
      const active = db
        .prepare(
          "SELECT COUNT(*) AS c FROM license_keys WHERE status = 'redeemed' AND (expires_at IS NULL OR expires_at > ?)"
        )
        .get(now).c;
      return { total, unused, active, revoked, expired };
    },

    listKeys({ status = '', tier = '', q = '', limit = 150 } = {}) {
      const clauses = [];
      const params = [];
      if (status && status !== 'all') {
        clauses.push('status = ?');
        params.push(status);
      }
      if (tier && tier !== 'all') {
        clauses.push('tier = ?');
        params.push(tier);
      }
      if (q && q.trim()) {
        clauses.push('(id LIKE ? OR key_mask LIKE ? OR note LIKE ? OR device_id LIKE ?)');
        const pat = `%${q.trim()}%`;
        params.push(pat, pat, pat, pat);
      }
      const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
      params.push(Math.max(1, Math.min(500, Number(limit) || 150)));
      return db
        .prepare(
          `SELECT id, key_mask, tier, duration_days, status, note, batch_id, created_at, activated_at, expires_at, device_id, device_info, last_verified_at
           FROM license_keys ${where} ORDER BY created_at DESC LIMIT ?`
        )
        .all(...params);
    },

    revokeKey(id, ip = '') {
      const info = db
        .prepare("UPDATE license_keys SET status = 'revoked' WHERE id = ?")
        .run(id);
      if (info.changes === 0) return { ok: false, error: '卡密不存在' };
      addAudit('REVOKE_KEY', id, null, ip, 'admin revoked');
      return { ok: true };
    },

    extendKey(id, addDays = 30, ip = '') {
      const row = db.prepare('SELECT * FROM license_keys WHERE id = ?').get(id);
      if (!row) return { ok: false, error: '卡密不存在' };
      if (row.tier === 'lifetime' || row.expires_at === null && row.duration_days === null) {
        return { ok: false, error: '永久卡无需延期' };
      }
      const days = Math.max(1, Math.min(3650, Math.round(Number(addDays) || 30)));
      if (row.status === 'unused') {
        const nextDays = (Number(row.duration_days) || 0) + days;
        const nextTier = row.tier === '5m' || row.tier === '1h' ? 'custom' : row.tier;
        db.prepare('UPDATE license_keys SET tier = ?, duration_days = ? WHERE id = ?').run(
          nextTier,
          nextDays,
          id
        );
      } else {
        const base = Math.max(Date.now(), Number(row.expires_at) || Date.now());
        const nextExp = base + days * 86400 * 1000;
        db.prepare("UPDATE license_keys SET expires_at = ?, status = 'redeemed' WHERE id = ?").run(
          nextExp,
          id
        );
      }
      addAudit('EXTEND_KEY', id, row.device_id, ip, `+${days}d`);
      return { ok: true };
    },

    unbindKey(id, ip = '') {
      const row = db.prepare('SELECT * FROM license_keys WHERE id = ?').get(id);
      if (!row) return { ok: false, error: '卡密不存在' };
      // Preserve remaining duration on day-based tiers, or keep 0 for short 5m/1h tiers
      let remainDays = row.duration_days;
      if (row.tier === '5m' || row.tier === '1h') {
        remainDays = 0;
      } else if (row.expires_at !== null) {
        const leftMs = Math.max(86400 * 1000, Number(row.expires_at) - Date.now());
        remainDays = Math.ceil(leftMs / (86400 * 1000));
      }
      db.prepare(
        "UPDATE license_keys SET status = 'unused', device_id = NULL, device_info = NULL, activated_at = NULL, expires_at = NULL, duration_days = ? WHERE id = ?"
      ).run(remainDays, id);
      addAudit('UNBIND_KEY', id, row.device_id, ip, `remainDays=${remainDays ?? 'lifetime'}`);
      return { ok: true };
    },

    listAuditLogs(limit = 80) {
      return db
        .prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT ?')
        .all(Math.max(1, Math.min(200, Number(limit) || 80)));
    },

    close() {
      db.close();
    }
  };
}

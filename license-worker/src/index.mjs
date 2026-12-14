import ADMIN_HTML from './admin.html';
import {
  createAdminSessionToken,
  generateRawLicenseKey,
  hashLicenseKey,
  hashPassword,
  importEd25519KeypairFromPem,
  maskLicenseKey,
  normalizeLicenseKey,
  signLicenseLease,
  verifyAdminSessionToken,
  verifyLicenseLease,
  verifyPassword
} from './crypto.mjs';

const ADMIN_COOKIE = 'atelier_admin_sid';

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

let cachedKeysPemTag = '';
let cachedKeysPromise = null;

function getWorkerKeys(env) {
  const privPem = String(env.ED25519_PRIVATE_KEY_PEM || '').trim();
  const pubPem = String(env.ED25519_PUBLIC_KEY_PEM || '').trim();
  const pepper = String(env.KEY_PEPPER || '').trim();
  const sessionSecret = String(env.SESSION_SECRET || '').trim();

  if (!privPem || !pubPem || !pepper || !sessionSecret) {
    throw new Error(
      'Missing required Worker secrets (ED25519_PRIVATE_KEY_PEM, ED25519_PUBLIC_KEY_PEM, KEY_PEPPER, SESSION_SECRET).'
    );
  }
  const tag = `${pubPem.length}:${privPem.length}:${pubPem.slice(-32)}`;
  if (!cachedKeysPromise || cachedKeysPemTag !== tag) {
    cachedKeysPemTag = tag;
    cachedKeysPromise = importEd25519KeypairFromPem(privPem, pubPem).then((kp) => ({
      ...kp,
      pepper,
      sessionSecret
    }));
  }
  return cachedKeysPromise;
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

function sendJson(obj, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...CORS_HEADERS,
      ...extraHeaders
    }
  });
}

function getClientIp(request) {
  return (
    request.headers.get('CF-Connecting-IP') ||
    String(request.headers.get('X-Forwarded-For') || '').split(',')[0].trim() ||
    'unknown'
  );
}

function parseCookies(request) {
  const raw = String(request.headers.get('Cookie') || '');
  const out = {};
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    try {
      out[k] = decodeURIComponent(v);
    } catch {
      out[k] = v;
    }
  }
  return out;
}

async function readJsonBody(request, maxBytes = 64 * 1024) {
  const txt = (await request.text()).trim();
  if (txt.length > maxBytes) {
    throw new Error('Payload too large');
  }
  if (!txt) return {};
  try {
    return JSON.parse(txt);
  } catch {
    throw new Error('Invalid JSON body');
  }
}

async function addAudit(db, eventType, keyId, deviceId, ip, detail) {
  await db
    .prepare(
      'INSERT INTO audit_logs (event_type, key_id, device_id, ip, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .bind(eventType, keyId || null, deviceId || null, ip || null, detail || '', Date.now())
    .run();
}

async function ensureAdminSeeded(env) {
  const existing = await env.DB.prepare('SELECT username FROM admin_users WHERE username = ?')
    .bind('admin')
    .first();
  if (existing) return;

  const initialPwd = String(env.ADMIN_PASSWORD || '').trim();
  if (initialPwd.length < 6) {
    throw new Error('首次启动请在 Cloudflare Worker Secrets 中设置至少 6 位的 ADMIN_PASSWORD。');
  }
  const hashed = await hashPassword(initialPwd);
  await env.DB.prepare(
    'INSERT OR IGNORE INTO admin_users (username, password_hash, created_at) VALUES (?, ?, ?)'
  )
    .bind('admin', hashed, Date.now())
    .run();
}

async function requireAdminSession(request, keys) {
  const cookies = parseCookies(request);
  const tok = cookies[ADMIN_COOKIE];
  if (!tok) return null;
  return verifyAdminSessionToken(tok, keys.sessionSecret);
}

function randomHex(byteCount) {
  const arr = new Uint8Array(byteCount);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const reqUrl = new URL(request.url);
    const pathname = reqUrl.pathname;
    const ip = getClientIp(request);
    const isHttps = reqUrl.protocol === 'https:';

    try {
      // Serve Admin UI HTML directly
      if (request.method === 'GET' && (pathname === '/' || pathname === '/admin')) {
        return new Response(ADMIN_HTML, {
          status: 200,
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'no-store'
          }
        });
      }

      if (!env.DB) {
        return sendJson({ ok: false, error: 'D1 database binding "DB" is not configured.' }, 500);
      }

      const keys = await getWorkerKeys(env);

      // ==================== PUBLIC CLIENT APIs ====================
      if (request.method === 'GET' && pathname === '/api/v1/health') {
        return sendJson({
          ok: true,
          serverTime: Date.now(),
          publicKeyFingerprint: keys.publicKeyFingerprint
        });
      }

      if (request.method === 'POST' && pathname === '/api/v1/redeem') {
        const body = await readJsonBody(request);
        const normalized = normalizeLicenseKey(body.key);
        const deviceId = String(body.deviceId || '').trim();
        const deviceInfo = String(body.deviceInfo || '').trim().slice(0, 120);

        if (!normalized || normalized.length < 16) {
          await addAudit(env.DB, 'REDEEM_INVALID', null, deviceId, ip, 'format invalid');
          return sendJson(
            { ok: false, code: 'INVALID_KEY', error: '卡密格式无效，请核对后重新输入。' },
            400
          );
        }
        if (deviceId.length < 6) {
          return sendJson(
            { ok: false, code: 'INVALID_DEVICE', error: '设备标识异常，请重启应用后重试。' },
            400
          );
        }

        const cleanDeviceId = deviceId.slice(0, 96);
        const keyHash = await hashLicenseKey(normalized, keys.pepper);
        const now = Date.now();

        const row = await env.DB.prepare('SELECT * FROM license_keys WHERE key_hash = ?')
          .bind(keyHash)
          .first();

        if (!row) {
          await addAudit(env.DB, 'REDEEM_INVALID', null, cleanDeviceId, ip, maskLicenseKey(normalized));
          return sendJson(
            { ok: false, code: 'INVALID_KEY', error: '卡密不存在或输入有误，请向发卡管理员核对。' },
            400
          );
        }

        if (row.status === 'revoked') {
          await addAudit(env.DB, 'REDEEM_REVOKED', row.id, cleanDeviceId, ip, row.key_mask);
          return sendJson(
            { ok: false, code: 'KEY_REVOKED', error: '该卡密已被管理员吊销停用。' },
            400
          );
        }

        if (row.status === 'redeemed') {
          await addAudit(env.DB, 'REDEEM_DUPLICATE', row.id, cleanDeviceId, ip, `owner=${row.device_id}`);
          return sendJson(
            {
              ok: false,
              code: 'KEY_ALREADY_USED',
              error: '该卡密已被激活使用（每张卡密仅限激活一次）。'
            },
            400
          );
        }

        const expiresAt =
          row.tier === 'lifetime' || (row.duration_days === null && !(row.tier in TIER_DURATION_MS))
            ? null
            : row.tier in TIER_DURATION_MS && TIER_DURATION_MS[row.tier] !== null
            ? now + TIER_DURATION_MS[row.tier]
            : now + Number(row.duration_days) * 86400 * 1000;

        // Atomic conditional update enforces single-use even under concurrent Worker calls
        const upd = await env.DB.prepare(`
          UPDATE license_keys
          SET status = 'redeemed',
              activated_at = ?,
              expires_at = ?,
              device_id = ?,
              device_info = ?,
              last_verified_at = ?
          WHERE id = ? AND status = 'unused'
        `)
          .bind(now, expiresAt, cleanDeviceId, deviceInfo, now, row.id)
          .run();

        if (!upd.meta || upd.meta.changes !== 1) {
          await addAudit(env.DB, 'REDEEM_DUPLICATE', row.id, cleanDeviceId, ip, 'concurrent race');
          return sendJson(
            {
              ok: false,
              code: 'KEY_ALREADY_USED',
              error: '该卡密已被激活使用（每张卡密仅限激活一次）。'
            },
            400
          );
        }

        await addAudit(env.DB, 'REDEEM_OK', row.id, cleanDeviceId, ip, `tier=${row.tier}`);

        const lease = {
          keyId: row.id,
          keyMask: row.key_mask,
          tier: row.tier,
          durationDays: row.duration_days,
          deviceId: cleanDeviceId,
          activatedAt: now,
          expiresAt,
          issuedAt: now
        };
        const token = await signLicenseLease(lease, keys.privateKey);
        return sendJson({ ok: true, token, lease, serverTime: Date.now() }, 200);
      }

      if (request.method === 'POST' && pathname === '/api/v1/verify') {
        const body = await readJsonBody(request);
        const sigCheck = await verifyLicenseLease(body.token, keys.publicKey);
        if (!sigCheck.ok) {
          return sendJson(
            { ok: false, code: 'INVALID_TOKEN', error: '本地授权签名无效，请重新激活。' },
            401
          );
        }

        const payload = sigCheck.payload;
        if (payload.deviceId !== String(body.deviceId || '').trim()) {
          return sendJson(
            { ok: false, code: 'DEVICE_MISMATCH', error: '设备指纹不匹配，请使用新卡密激活。' },
            403
          );
        }

        const now = Date.now();
        const row = await env.DB.prepare('SELECT * FROM license_keys WHERE id = ?')
          .bind(String(payload.keyId || ''))
          .first();

        if (!row) {
          await addAudit(env.DB, 'VERIFY_FAIL', payload.keyId, payload.deviceId, ip, 'missing key');
          return sendJson(
            { ok: false, code: 'INVALID_KEY', error: '授权记录不存在，请重新激活。' },
            403
          );
        }
        if (row.status === 'revoked') {
          await addAudit(env.DB, 'VERIFY_REVOKED', row.id, payload.deviceId, ip, row.key_mask);
          return sendJson(
            { ok: false, code: 'KEY_REVOKED', error: '您的卡密已被管理员吊销，无法继续使用。' },
            403
          );
        }
        if (row.status !== 'redeemed') {
          await addAudit(env.DB, 'VERIFY_UNBOUND', row.id, payload.deviceId, ip, `status=${row.status}`);
          return sendJson(
            { ok: false, code: 'NOT_ACTIVE', error: '该卡密已被解绑或尚未激活，请重新输入卡密。' },
            403
          );
        }
        if (row.device_id !== payload.deviceId) {
          await addAudit(env.DB, 'VERIFY_DEVICE_MISMATCH', row.id, payload.deviceId, ip, `bound=${row.device_id}`);
          return sendJson(
            { ok: false, code: 'DEVICE_MISMATCH', error: '该授权已绑定其他设备，本设备无法继续使用。' },
            403
          );
        }
        if (row.expires_at !== null && Number(row.expires_at) <= now) {
          await addAudit(env.DB, 'VERIFY_EXPIRED', row.id, payload.deviceId, ip, `expired=${row.expires_at}`);
          return sendJson(
            { ok: false, code: 'EXPIRED', error: '您的卡密授权已到期，请联系管理员续费新卡密。' },
            403
          );
        }

        await env.DB.prepare('UPDATE license_keys SET last_verified_at = ? WHERE id = ?')
          .bind(now, row.id)
          .run();

        const lease = {
          keyId: row.id,
          keyMask: row.key_mask,
          tier: row.tier,
          durationDays: row.duration_days,
          deviceId: row.device_id,
          activatedAt: row.activated_at,
          expiresAt: row.expires_at,
          issuedAt: now
        };
        const freshToken = await signLicenseLease(lease, keys.privateKey);
        return sendJson({ ok: true, token: freshToken, lease, serverTime: Date.now() }, 200);
      }

      // ==================== ADMIN PLATFORM APIs ====================
      if (request.method === 'POST' && pathname === '/api/admin/login') {
        await ensureAdminSeeded(env);
        const body = await readJsonBody(request);
        const username = String(body.username || 'admin').trim();
        const password = String(body.password || '');

        const row = await env.DB.prepare('SELECT username, password_hash FROM admin_users WHERE username = ?')
          .bind(username)
          .first();

        const valid = row ? await verifyPassword(password, row.password_hash) : false;
        if (!valid) {
          await addAudit(env.DB, 'ADMIN_LOGIN_FAIL', null, null, ip, `user=${username}`);
          return sendJson({ ok: false, error: '管理员账号或密码错误' }, 401);
        }

        await addAudit(env.DB, 'ADMIN_LOGIN_OK', null, null, ip, `user=${row.username}`);
        const sid = await createAdminSessionToken(row.username, keys.sessionSecret);
        const cookieFlags = `HttpOnly; SameSite=Strict; Path=/; Max-Age=43200${isHttps ? '; Secure' : ''}`;
        return sendJson(
          { ok: true, username: row.username },
          200,
          { 'Set-Cookie': `${ADMIN_COOKIE}=${encodeURIComponent(sid)}; ${cookieFlags}` }
        );
      }

      if (request.method === 'POST' && pathname === '/api/admin/logout') {
        return sendJson(
          { ok: true },
          200,
          { 'Set-Cookie': `${ADMIN_COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0` }
        );
      }

      if (request.method === 'GET' && pathname === '/api/admin/me') {
        const sess = await requireAdminSession(request, keys);
        if (!sess) return sendJson({ ok: false, error: '请先登录发卡管理后台' }, 401);
        return sendJson({
          ok: true,
          username: sess.u,
          publicKeyFingerprint: keys.publicKeyFingerprint
        });
      }

      if (request.method === 'GET' && pathname === '/api/admin/stats') {
        const sess = await requireAdminSession(request, keys);
        if (!sess) return sendJson({ ok: false, error: '请先登录发卡管理后台' }, 401);
        const now = Date.now();
        const [totalRow, unusedRow, revokedRow, expiredRow, activeRow] = await Promise.all([
          env.DB.prepare('SELECT COUNT(*) AS c FROM license_keys').first(),
          env.DB.prepare("SELECT COUNT(*) AS c FROM license_keys WHERE status = 'unused'").first(),
          env.DB.prepare("SELECT COUNT(*) AS c FROM license_keys WHERE status = 'revoked'").first(),
          env.DB.prepare(
            "SELECT COUNT(*) AS c FROM license_keys WHERE status = 'redeemed' AND expires_at IS NOT NULL AND expires_at <= ?"
          )
            .bind(now)
            .first(),
          env.DB.prepare(
            "SELECT COUNT(*) AS c FROM license_keys WHERE status = 'redeemed' AND (expires_at IS NULL OR expires_at > ?)"
          )
            .bind(now)
            .first()
        ]);
        return sendJson({
          ok: true,
          stats: {
            total: totalRow?.c || 0,
            unused: unusedRow?.c || 0,
            active: activeRow?.c || 0,
            revoked: revokedRow?.c || 0,
            expired: expiredRow?.c || 0
          },
          publicKeyFingerprint: keys.publicKeyFingerprint
        });
      }

      if (request.method === 'POST' && pathname === '/api/admin/keys/generate') {
        const sess = await requireAdminSession(request, keys);
        if (!sess) return sendJson({ ok: false, error: '请先登录发卡管理后台' }, 401);
        const body = await readJsonBody(request);
        const qty = Math.max(1, Math.min(200, Math.round(Number(body.count) || 1)));
        const resolved = resolveTierDuration(body.tier || '30d', body.durationDays);
        const batchId = `B${Date.now().toString(36).toUpperCase()}-${randomHex(2)}`;
        const now = Date.now();
        const safeNote = String(body.note || '').trim().slice(0, 120);

        const issued = [];
        const stmts = [];
        const insertSql = `
          INSERT INTO license_keys (
            id, key_hash, key_mask, tier, duration_days, status, note, batch_id, created_at
          ) VALUES (?, ?, ?, ?, ?, 'unused', ?, ?, ?)
        `;

        for (let i = 0; i < qty; i++) {
          const rawKey = generateRawLicenseKey();
          const keyHash = await hashLicenseKey(rawKey, keys.pepper);
          const keyMask = maskLicenseKey(rawKey);
          const id = `LIC-${randomHex(6)}`;
          stmts.push(
            env.DB.prepare(insertSql).bind(
              id,
              keyHash,
              keyMask,
              resolved.tier,
              resolved.durationDays,
              safeNote,
              batchId,
              now
            )
          );
          issued.push({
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

        stmts.push(
          env.DB.prepare(
            'INSERT INTO audit_logs (event_type, key_id, device_id, ip, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)'
          ).bind(
            'CREATE_BATCH',
            batchId,
            null,
            ip,
            `tier=${resolved.tier}, days=${resolved.durationDays ?? 'lifetime'}, count=${qty}`,
            now
          )
        );

        await env.DB.batch(stmts);
        return sendJson({
          ok: true,
          batchId,
          tier: resolved.tier,
          durationDays: resolved.durationDays,
          keys: issued
        });
      }

      if (request.method === 'POST' && pathname === '/api/admin/keys/issue-device') {
        const sess = await requireAdminSession(request, keys);
        if (!sess) return sendJson({ ok: false, error: '请先登录发卡管理后台' }, 401);
        const body = await readJsonBody(request);
        const deviceId = String(body.deviceId || '').replace(/\s+/g, '').toUpperCase();
        if (!/^[A-Z0-9-]{8,64}$/.test(deviceId)) {
          return sendJson(
            { ok: false, error: '请输入有效的手机设备码（如 AND-xxxx 或 IOS-xxxx）' },
            400
          );
        }

        const resolved = resolveTierDuration(body.tier || '30d', body.durationDays);
        const now = Date.now();
        const id = `LIC-${randomHex(6)}`;
        const expiresAt = resolved.durationMs === null ? null : now + resolved.durationMs;
        const safeNote = String(body.note || '').trim().slice(0, 120) || '设备直签离线卡';
        const batchId = `DEV-${now.toString(36).toUpperCase()}`;

        const lease = {
          keyId: id,
          keyMask: `DEV-${deviceId.slice(-8)}`,
          tier: resolved.tier,
          durationDays: resolved.durationDays,
          deviceId,
          activatedAt: now,
          expiresAt,
          issuedAt: now
        };

        const token = await signLicenseLease(lease, keys.privateKey);
        const offlineCode = `ATEL1.${token}`;
        const keyHash = await hashLicenseKey(offlineCode, keys.pepper);

        await env.DB.batch([
          env.DB.prepare(
            `INSERT INTO license_keys (
              id, key_hash, key_mask, tier, duration_days, status, note, batch_id,
              created_at, activated_at, expires_at, device_id, device_info, last_verified_at
            ) VALUES (?, ?, ?, ?, ?, 'redeemed', ?, ?, ?, ?, ?, ?, 'offline-signed', ?)`
          ).bind(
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
            deviceId,
            now
          ),
          env.DB.prepare(
            'INSERT INTO audit_logs (event_type, key_id, device_id, ip, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)'
          ).bind(
            'ISSUE_DEVICE_CODE',
            id,
            deviceId,
            ip,
            `tier=${resolved.tier}, note=${safeNote}`,
            now
          )
        ]);

        return sendJson({
          ok: true,
          id,
          deviceId,
          tier: resolved.tier,
          durationDays: resolved.durationDays,
          expiresAt,
          offlineCode,
          serverTime: now
        });
      }

      if (request.method === 'GET' && pathname === '/api/admin/keys') {
        const sess = await requireAdminSession(request, keys);
        if (!sess) return sendJson({ ok: false, error: '请先登录发卡管理后台' }, 401);
        const status = reqUrl.searchParams.get('status') || '';
        const tier = reqUrl.searchParams.get('tier') || '';
        const q = reqUrl.searchParams.get('q') || '';
        const limit = Math.max(1, Math.min(500, Number(reqUrl.searchParams.get('limit')) || 200));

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
        if (q.trim()) {
          clauses.push('(id LIKE ? OR key_mask LIKE ? OR note LIKE ? OR device_id LIKE ?)');
          const pat = `%${q.trim()}%`;
          params.push(pat, pat, pat, pat);
        }
        const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
        params.push(limit);

        const res = await env.DB.prepare(
          `SELECT id, key_mask, tier, duration_days, status, note, batch_id, created_at, activated_at, expires_at, device_id, device_info, last_verified_at
           FROM license_keys ${where} ORDER BY created_at DESC LIMIT ?`
        )
          .bind(...params)
          .all();

        return sendJson({ ok: true, keys: res.results || [] });
      }

      const actionMatch = pathname.match(/^\/api\/admin\/keys\/([^/]+)\/(revoke|extend|unbind)$/);
      if (request.method === 'POST' && actionMatch) {
        const sess = await requireAdminSession(request, keys);
        if (!sess) return sendJson({ ok: false, error: '请先登录发卡管理后台' }, 401);
        const keyId = decodeURIComponent(actionMatch[1]);
        const action = actionMatch[2];
        const body = await readJsonBody(request);

        if (action === 'revoke') {
          const info = await env.DB.prepare("UPDATE license_keys SET status = 'revoked' WHERE id = ?")
            .bind(keyId)
            .run();
          if (!info.meta || info.meta.changes === 0) {
            return sendJson({ ok: false, error: '卡密不存在' }, 400);
          }
          await addAudit(env.DB, 'REVOKE_KEY', keyId, null, ip, 'admin revoked');
          return sendJson({ ok: true });
        }

        const row = await env.DB.prepare('SELECT * FROM license_keys WHERE id = ?')
          .bind(keyId)
          .first();
        if (!row) return sendJson({ ok: false, error: '卡密不存在' }, 400);

        if (action === 'extend') {
          if (row.tier === 'lifetime' || (row.expires_at === null && row.duration_days === null)) {
            return sendJson({ ok: false, error: '永久卡无需延期' }, 400);
          }
          const days = Math.max(1, Math.min(3650, Math.round(Number(body.addDays) || 30)));
          if (row.status === 'unused') {
            const nextDays = (Number(row.duration_days) || 0) + days;
            const nextTier = row.tier === '5m' || row.tier === '1h' ? 'custom' : row.tier;
            await env.DB.prepare('UPDATE license_keys SET tier = ?, duration_days = ? WHERE id = ?')
              .bind(nextTier, nextDays, keyId)
              .run();
          } else {
            const base = Math.max(Date.now(), Number(row.expires_at) || Date.now());
            const nextExp = base + days * 86400 * 1000;
            await env.DB.prepare("UPDATE license_keys SET expires_at = ?, status = 'redeemed' WHERE id = ?")
              .bind(nextExp, keyId)
              .run();
          }
          await addAudit(env.DB, 'EXTEND_KEY', keyId, row.device_id, ip, `+${days}d`);
          return sendJson({ ok: true });
        }

        // unbind
        let remainDays = row.duration_days;
        if (row.tier === '5m' || row.tier === '1h') {
          remainDays = 0;
        } else if (row.expires_at !== null) {
          const leftMs = Math.max(86400 * 1000, Number(row.expires_at) - Date.now());
          remainDays = Math.ceil(leftMs / (86400 * 1000));
        }
        await env.DB.prepare(
          "UPDATE license_keys SET status = 'unused', device_id = NULL, device_info = NULL, activated_at = NULL, expires_at = NULL, duration_days = ? WHERE id = ?"
        )
          .bind(remainDays, keyId)
          .run();
        await addAudit(env.DB, 'UNBIND_KEY', keyId, row.device_id, ip, `remainDays=${remainDays ?? 'lifetime'}`);
        return sendJson({ ok: true });
      }

      if (request.method === 'GET' && pathname === '/api/admin/logs') {
        const sess = await requireAdminSession(request, keys);
        if (!sess) return sendJson({ ok: false, error: '请先登录发卡管理后台' }, 401);
        const res = await env.DB.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 100').all();
        return sendJson({ ok: true, logs: res.results || [] });
      }

      if (request.method === 'POST' && pathname === '/api/admin/password') {
        const sess = await requireAdminSession(request, keys);
        if (!sess) return sendJson({ ok: false, error: '请先登录发卡管理后台' }, 401);
        const body = await readJsonBody(request);
        const newPassword = String(body.newPassword || '');
        if (newPassword.length < 8) {
          return sendJson({ ok: false, error: '新密码长度至少 8 位' }, 400);
        }
        const newHash = await hashPassword(newPassword);
        await env.DB.prepare('UPDATE admin_users SET password_hash = ? WHERE username = ?')
          .bind(newHash, sess.u)
          .run();
        await addAudit(env.DB, 'ADMIN_PASSWORD_CHANGE', null, null, ip, `user=${sess.u}`);
        return sendJson({ ok: true });
      }

      return sendJson({ ok: false, error: 'Not Found' }, 404);
    } catch (err) {
      return sendJson(
        { ok: false, error: err instanceof Error ? err.message : 'Internal Server Error' },
        500
      );
    }
  }
};

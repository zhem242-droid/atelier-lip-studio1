import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createAdminSessionToken,
  ensureCryptoKeys,
  signLicenseLease,
  verifyAdminSessionToken,
  verifyLicenseLeaseNode
} from './crypto.mjs';
import { openLicenseDatabase } from './db.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(__dirname, 'data');
const ADMIN_HTML_PATH = path.join(__dirname, 'admin.html');

const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || '0.0.0.0';
const ADMIN_COOKIE = 'atelier_admin_sid';

const keys = ensureCryptoKeys(DATA_DIR);
const db = openLicenseDatabase(DATA_DIR, process.env.ADMIN_PASSWORD);

// Sliding-window in-memory rate limiters
const rateBuckets = new Map();
function allowRate(bucketKey, maxRequests, windowMs) {
  const now = Date.now();
  const list = (rateBuckets.get(bucketKey) || []).filter((ts) => ts > now - windowMs);
  if (list.length >= maxRequests) {
    rateBuckets.set(bucketKey, list);
    return false;
  }
  list.push(now);
  rateBuckets.set(bucketKey, list);
  return true;
}

function getClientIp(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return fwd || req.socket?.remoteAddress || 'unknown';
}

function parseCookies(req) {
  const raw = String(req.headers.cookie || '');
  const out = {};
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    out[k] = decodeURIComponent(v);
  }
  return out;
}

function readJsonBody(req, maxBytes = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const txt = Buffer.concat(chunks).toString('utf8').trim();
      if (!txt) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(txt));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  res.end(body);
}

function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function requireAdminSession(req, res) {
  const cookies = parseCookies(req);
  const session = verifyAdminSessionToken(cookies[ADMIN_COOKIE], keys.sessionSecret);
  if (!session) {
    sendJson(res, 401, { ok: false, error: '未登录或会话已过期' });
    return null;
  }
  return session;
}

const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`);
  const pathname = reqUrl.pathname;
  const ip = getClientIp(req);

  // CORS preflight for mobile/web client endpoints
  if (pathname.startsWith('/api/v1/')) {
    setCorsHeaders(res);
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }
  }

  try {
    // ==================== ADMIN CONSOLE HTML ====================
    if (req.method === 'GET' && (pathname === '/' || pathname === '/admin')) {
      const html = fs.readFileSync(ADMIN_HTML_PATH, 'utf8');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
      res.end(html);
      return;
    }

    // ==================== PUBLIC CLIENT APIs ====================
    if (req.method === 'GET' && pathname === '/api/v1/health') {
      sendJson(res, 200, {
        ok: true,
        serverTime: Date.now(),
        publicKeyFingerprint: keys.publicKeyFingerprint
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/v1/redeem') {
      if (!allowRate(`redeem:${ip}`, 15, 15 * 60 * 1000)) {
        sendJson(res, 429, { ok: false, code: 'RATE_LIMITED', error: '尝试次数过多，请 15 分钟后再试。' });
        return;
      }
      const body = await readJsonBody(req);
      const result = db.redeemKeyAtomic({
        rawKey: body.key,
        pepper: keys.pepper,
        deviceId: body.deviceId,
        deviceInfo: body.deviceInfo,
        ip
      });
      if (!result.ok) {
        sendJson(res, 400, result);
        return;
      }
      const token = signLicenseLease(result.lease, keys.privateKey);
      sendJson(res, 200, {
        ok: true,
        token,
        lease: result.lease,
        serverTime: Date.now()
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/v1/verify') {
      if (!allowRate(`verify:${ip}`, 60, 5 * 60 * 1000)) {
        sendJson(res, 429, { ok: false, code: 'RATE_LIMITED', error: '校验请求过于频繁。' });
        return;
      }
      const body = await readJsonBody(req);
      const sigCheck = verifyLicenseLeaseNode(body.token, keys.publicKey);
      if (!sigCheck.ok) {
        sendJson(res, 401, { ok: false, code: 'INVALID_TOKEN', error: '本地授权签名无效，请重新激活。' });
        return;
      }
      const payload = sigCheck.payload;
      if (payload.deviceId !== String(body.deviceId || '').trim()) {
        sendJson(res, 403, { ok: false, code: 'DEVICE_MISMATCH', error: '设备指纹不匹配，请使用新卡密激活。' });
        return;
      }
      const verifyRes = db.verifyActiveLicense({
        keyId: payload.keyId,
        deviceId: payload.deviceId,
        ip
      });
      if (!verifyRes.ok) {
        sendJson(res, 403, verifyRes);
        return;
      }
      const freshToken = signLicenseLease(verifyRes.lease, keys.privateKey);
      sendJson(res, 200, {
        ok: true,
        token: freshToken,
        lease: verifyRes.lease,
        serverTime: Date.now()
      });
      return;
    }

    // ==================== ADMIN PLATFORM APIs ====================
    if (req.method === 'POST' && pathname === '/api/admin/login') {
      if (!allowRate(`login:${ip}`, 10, 15 * 60 * 1000)) {
        sendJson(res, 429, { ok: false, error: '登录尝试过多，请稍后再试' });
        return;
      }
      const body = await readJsonBody(req);
      if (!db.authenticateAdmin(body.username || 'admin', body.password || '', ip)) {
        sendJson(res, 401, { ok: false, error: '管理员账号或密码错误' });
        return;
      }
      const sid = createAdminSessionToken('admin', keys.sessionSecret);
      sendJson(
        res,
        200,
        { ok: true, username: 'admin' },
        {
          'Set-Cookie': `${ADMIN_COOKIE}=${encodeURIComponent(
            sid
          )}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200`
        }
      );
      return;
    }

    if (req.method === 'POST' && pathname === '/api/admin/logout') {
      sendJson(
        res,
        200,
        { ok: true },
        { 'Set-Cookie': `${ADMIN_COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0` }
      );
      return;
    }

    if (req.method === 'GET' && pathname === '/api/admin/me') {
      const sess = requireAdminSession(req, res);
      if (!sess) return;
      sendJson(res, 200, {
        ok: true,
        username: sess.u,
        publicKeyFingerprint: keys.publicKeyFingerprint
      });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/admin/stats') {
      if (!requireAdminSession(req, res)) return;
      sendJson(res, 200, {
        ok: true,
        stats: db.getStats(),
        publicKeyFingerprint: keys.publicKeyFingerprint
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/admin/keys/generate') {
      if (!requireAdminSession(req, res)) return;
      const body = await readJsonBody(req);
      const batch = db.createKeyBatch({
        tier: body.tier || '30d',
        durationDays: body.durationDays,
        count: body.count || 1,
        note: body.note || '',
        pepper: keys.pepper,
        ip
      });
      sendJson(res, 200, { ok: true, ...batch });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/admin/keys/issue-device') {
      if (!requireAdminSession(req, res)) return;
      const body = await readJsonBody(req);
      const out = db.issueDeviceCode({
        deviceId: body.deviceId,
        tier: body.tier || '30d',
        durationDays: body.durationDays,
        note: body.note || '',
        signFn: (lease) => signLicenseLease(lease, keys.privateKey),
        pepper: keys.pepper,
        ip
      });
      sendJson(res, out.ok ? 200 : 400, out);
      return;
    }

    if (req.method === 'GET' && pathname === '/api/admin/keys') {
      if (!requireAdminSession(req, res)) return;
      const rows = db.listKeys({
        status: reqUrl.searchParams.get('status') || '',
        tier: reqUrl.searchParams.get('tier') || '',
        q: reqUrl.searchParams.get('q') || '',
        limit: reqUrl.searchParams.get('limit') || 200
      });
      sendJson(res, 200, { ok: true, keys: rows });
      return;
    }

    const actionMatch = pathname.match(/^\/api\/admin\/keys\/([^/]+)\/(revoke|extend|unbind)$/);
    if (req.method === 'POST' && actionMatch) {
      if (!requireAdminSession(req, res)) return;
      const keyId = decodeURIComponent(actionMatch[1]);
      const action = actionMatch[2];
      const body = await readJsonBody(req);
      let out;
      if (action === 'revoke') out = db.revokeKey(keyId, ip);
      else if (action === 'extend') out = db.extendKey(keyId, body.addDays || 30, ip);
      else out = db.unbindKey(keyId, ip);
      sendJson(res, out.ok ? 200 : 400, out);
      return;
    }

    if (req.method === 'GET' && pathname === '/api/admin/logs') {
      if (!requireAdminSession(req, res)) return;
      sendJson(res, 200, { ok: true, logs: db.listAuditLogs(100) });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/admin/password') {
      const sess = requireAdminSession(req, res);
      if (!sess) return;
      const body = await readJsonBody(req);
      const out = db.updateAdminPassword(sess.u, body.newPassword, ip);
      sendJson(res, out.ok ? 200 : 400, out);
      return;
    }

    sendJson(res, 404, { ok: false, error: 'Not Found' });
  } catch (err) {
    sendJson(res, 500, { ok: false, error: err instanceof Error ? err.message : 'Internal Error' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`[license-server] Listening on http://${HOST}:${PORT} (Admin UI: http://127.0.0.1:${PORT}/admin)`);
  console.log(`[license-server] Ed25519 Public Key Fingerprint: ${keys.publicKeyFingerprint}`);
  if (db.generatedInitialPassword) {
    console.log(
      `[license-server] Initial admin credentials saved to license-server/data/initial-admin-password.txt -> admin / ${db.generatedInitialPassword}`
    );
  }
});

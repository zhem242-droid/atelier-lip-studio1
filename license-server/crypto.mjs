import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const KEY_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // 32 unambiguous chars (5 bits/char)

/**
 * Ensures Ed25519 asymmetric keypair, irreversible key-hashing pepper, and admin session secret exist.
 * Private keys NEVER leave the license server directory.
 */
export function ensureCryptoKeys(dataDir) {
  const keysDir = path.join(dataDir, 'keys');
  fs.mkdirSync(keysDir, { recursive: true });

  const privPath = path.join(keysDir, 'ed25519-private.pem');
  const pubPath = path.join(keysDir, 'ed25519-public.pem');
  const pepperPath = path.join(keysDir, 'server-pepper.key');
  const sessionPath = path.join(keysDir, 'session-secret.key');

  let privatePem;
  let publicPem;

  if (fs.existsSync(privPath) && fs.existsSync(pubPath)) {
    privatePem = fs.readFileSync(privPath, 'utf8');
    publicPem = fs.readFileSync(pubPath, 'utf8');
  } else {
    const pair = crypto.generateKeyPairSync('ed25519', {
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
      publicKeyEncoding: { type: 'spki', format: 'pem' }
    });
    privatePem = pair.privateKey;
    publicPem = pair.publicKey;
    fs.writeFileSync(privPath, privatePem, { encoding: 'utf8', mode: 0o600 });
    fs.writeFileSync(pubPath, publicPem, 'utf8');
  }

  let pepper;
  if (fs.existsSync(pepperPath)) {
    pepper = Buffer.from(fs.readFileSync(pepperPath, 'utf8').trim(), 'hex');
  } else {
    pepper = crypto.randomBytes(32);
    fs.writeFileSync(pepperPath, pepper.toString('hex'), { encoding: 'utf8', mode: 0o600 });
  }

  let sessionSecret;
  if (fs.existsSync(sessionPath)) {
    sessionSecret = Buffer.from(fs.readFileSync(sessionPath, 'utf8').trim(), 'hex');
  } else {
    sessionSecret = crypto.randomBytes(32);
    fs.writeFileSync(sessionPath, sessionSecret.toString('hex'), { encoding: 'utf8', mode: 0o600 });
  }

  const privateKey = crypto.createPrivateKey(privatePem);
  const publicKey = crypto.createPublicKey(publicPem);

  // Extract raw 32-byte Ed25519 public key from SPKI DER (44 bytes total, last 32 bytes are raw key)
  const spkiDer = publicKey.export({ type: 'spki', format: 'der' });
  const rawPub32 = spkiDer.subarray(spkiDer.length - 32);
  const publicKeyBase64 = rawPub32.toString('base64');
  const publicKeyFingerprint = crypto
    .createHash('sha256')
    .update(rawPub32)
    .digest('hex')
    .slice(0, 16)
    .toUpperCase();

  return {
    privateKey,
    publicKey,
    publicKeyBase64,
    publicKeyFingerprint,
    pepper,
    sessionSecret
  };
}

/**
 * Generates an unguessable single-use license key with 100-bit CSPRNG entropy:
 * Format: ATEL-XXXX-XXXX-XXXX-XXXX
 */
export function generateRawLicenseKey() {
  const bytes = crypto.randomBytes(20);
  let raw = '';
  for (let i = 0; i < 16; i++) {
    raw += KEY_ALPHABET[bytes[i] % KEY_ALPHABET.length];
  }
  return `ATEL-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}-${raw.slice(12, 16)}`;
}

export function normalizeLicenseKey(raw) {
  const stripped = String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  if (!stripped) return '';
  if (stripped.startsWith('ATEL') && stripped.length === 20) {
    const body = stripped.slice(4);
    return `ATEL-${body.slice(0, 4)}-${body.slice(4, 8)}-${body.slice(8, 12)}-${body.slice(12, 16)}`;
  }
  if (stripped.length === 16) {
    return `ATEL-${stripped.slice(0, 4)}-${stripped.slice(4, 8)}-${stripped.slice(8, 12)}-${stripped.slice(12, 16)}`;
  }
  return String(raw || '').trim().toUpperCase();
}

export function maskLicenseKey(normalized) {
  const norm = normalizeLicenseKey(normalized);
  const parts = norm.split('-');
  if (parts.length === 5) {
    return `${parts[0]}-${parts[1]}-****-****-${parts[4]}`;
  }
  return `${norm.slice(0, 4)}****${norm.slice(-4)}`;
}

/**
 * Computes irreversible salted HMAC-SHA256 digest stored in SQLite (no plaintext key ever saved).
 */
export function hashLicenseKey(normalized, pepper) {
  return crypto.createHmac('sha256', pepper).update(normalizeLicenseKey(normalized)).digest('hex');
}

export function base64UrlEncode(buf) {
  return Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function base64UrlDecode(str) {
  const b64 = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = (4 - (b64.length % 4)) % 4;
  return Buffer.from(b64 + '='.repeat(pad), 'base64');
}

/**
 * Signs an authorized license lease payload using Ed25519 private key.
 * Format: "<base64url(JSON)>.<base64url(64-byte-Ed25519-sig)>"
 */
export function signLicenseLease(payloadObj, privateKey) {
  const payloadBytes = Buffer.from(JSON.stringify(payloadObj), 'utf8');
  const payloadB64 = base64UrlEncode(payloadBytes);
  const signature = crypto.sign(null, Buffer.from(payloadB64, 'utf8'), privateKey);
  const sigB64 = base64UrlEncode(signature);
  return `${payloadB64}.${sigB64}`;
}

export function verifyLicenseLeaseNode(token, publicKey) {
  if (!token || typeof token !== 'string') return { ok: false, error: 'Missing token' };
  const parts = token.split('.');
  if (parts.length !== 2) return { ok: false, error: 'Malformed token' };
  const [payloadB64, sigB64] = parts;
  try {
    const sigBuf = base64UrlDecode(sigB64);
    if (sigBuf.length !== 64) return { ok: false, error: 'Invalid signature length' };
    const valid = crypto.verify(null, Buffer.from(payloadB64, 'utf8'), publicKey, sigBuf);
    if (!valid) return { ok: false, error: 'Invalid Ed25519 signature' };
    const payload = JSON.parse(base64UrlDecode(payloadB64).toString('utf8'));
    return { ok: true, payload };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Token verify failed' };
  }
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, stored) {
  const [salt, hexHash] = String(stored || '').split(':');
  if (!salt || !hexHash) return false;
  const expected = Buffer.from(hexHash, 'hex');
  const actual = crypto.scryptSync(String(password), salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

export function createAdminSessionToken(username, sessionSecret, ttlMs = 12 * 3600 * 1000) {
  const payload = {
    u: username,
    exp: Date.now() + ttlMs,
    nonce: crypto.randomBytes(8).toString('hex')
  };
  const body = base64UrlEncode(Buffer.from(JSON.stringify(payload), 'utf8'));
  const mac = base64UrlEncode(crypto.createHmac('sha256', sessionSecret).update(body).digest());
  return `${body}.${mac}`;
}

export function verifyAdminSessionToken(token, sessionSecret) {
  const [body, mac] = String(token || '').split('.');
  if (!body || !mac) return null;
  const expectedMac = base64UrlEncode(
    crypto.createHmac('sha256', sessionSecret).update(body).digest()
  );
  const a = Buffer.from(mac, 'utf8');
  const b = Buffer.from(expectedMac, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(base64UrlDecode(body).toString('utf8'));
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

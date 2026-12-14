const KEY_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // 32 unambiguous chars (5 bits/char)
const TEXT_ENCODER = new TextEncoder();
const TEXT_DECODER = new TextDecoder();

export function bytesToHex(bytes) {
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

export function hexToBytes(hex) {
  const clean = String(hex || '').trim().replace(/^0x/i, '');
  if (!clean || clean.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(clean)) {
    throw new Error('Invalid hex string');
  }
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function bytesToBase64(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

export function base64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

export function base64UrlEncode(bytes) {
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function base64UrlDecode(str) {
  const b64 = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = (4 - (b64.length % 4)) % 4;
  return base64ToBytes(b64 + '='.repeat(pad));
}

export function timingSafeEqualBytes(a, b) {
  if (!(a instanceof Uint8Array) || !(b instanceof Uint8Array) || a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

function pemToDer(pem) {
  const stripped = String(pem || '')
    .replace(/-----BEGIN [^-]+-----/g, '')
    .replace(/-----END [^-]+-----/g, '')
    .replace(/\s+/g, '');
  return base64ToBytes(stripped);
}

/**
 * Imports Ed25519 PKCS8 private & SPKI public PEM keys into Web Crypto and derives
 * the raw 32-byte public key + 16-char uppercase SHA-256 fingerprint matching Node crypto.
 */
export async function importEd25519KeypairFromPem(privatePem, publicPem) {
  const privateKey = await crypto.subtle.importKey(
    'pkcs8',
    pemToDer(privatePem),
    { name: 'Ed25519' },
    false,
    ['sign']
  );
  const publicKey = await crypto.subtle.importKey(
    'spki',
    pemToDer(publicPem),
    { name: 'Ed25519' },
    true,
    ['verify']
  );

  const spkiDer = new Uint8Array(await crypto.subtle.exportKey('spki', publicKey));
  const rawPub32 = spkiDer.subarray(spkiDer.length - 32);
  const publicKeyBase64 = bytesToBase64(rawPub32);
  const fpDigest = new Uint8Array(await crypto.subtle.digest('SHA-256', rawPub32));
  const publicKeyFingerprint = bytesToHex(fpDigest).slice(0, 16).toUpperCase();

  return {
    privateKey,
    publicKey,
    publicKeyBase64,
    publicKeyFingerprint
  };
}

export function generateRawLicenseKey() {
  const bytes = new Uint8Array(20);
  crypto.getRandomValues(bytes);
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

function secretToKeyBytes(secret) {
  const s = String(secret || '').trim();
  if (/^[0-9a-fA-F]{32,}$/.test(s) && s.length % 2 === 0) {
    return hexToBytes(s);
  }
  return TEXT_ENCODER.encode(s);
}

export async function hashLicenseKey(normalized, pepperSecret) {
  const key = await crypto.subtle.importKey(
    'raw',
    secretToKeyBytes(pepperSecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = new Uint8Array(
    await crypto.subtle.sign('HMAC', key, TEXT_ENCODER.encode(normalizeLicenseKey(normalized)))
  );
  return bytesToHex(sig);
}

export async function signLicenseLease(payloadObj, privateKey) {
  const payloadBytes = TEXT_ENCODER.encode(JSON.stringify(payloadObj));
  const payloadB64 = base64UrlEncode(payloadBytes);
  const sigBuf = new Uint8Array(
    await crypto.subtle.sign('Ed25519', privateKey, TEXT_ENCODER.encode(payloadB64))
  );
  return `${payloadB64}.${base64UrlEncode(sigBuf)}`;
}

export async function verifyLicenseLease(token, publicKey) {
  if (!token || typeof token !== 'string') return { ok: false, error: 'Missing token' };
  const parts = token.split('.');
  if (parts.length !== 2) return { ok: false, error: 'Malformed token' };
  const [payloadB64, sigB64] = parts;
  try {
    const sigBuf = base64UrlDecode(sigB64);
    if (sigBuf.length !== 64) return { ok: false, error: 'Invalid signature length' };
    const valid = await crypto.subtle.verify(
      'Ed25519',
      publicKey,
      sigBuf,
      TEXT_ENCODER.encode(payloadB64)
    );
    if (!valid) return { ok: false, error: 'Invalid Ed25519 signature' };
    const payload = JSON.parse(TEXT_DECODER.decode(base64UrlDecode(payloadB64)));
    return { ok: true, payload };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Token verify failed' };
  }
}

export async function hashPassword(password) {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    TEXT_ENCODER.encode(String(password)),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
      keyMaterial,
      256
    )
  );
  return `pbkdf2$${bytesToHex(salt)}$${bytesToHex(bits)}`;
}

export async function verifyPassword(password, stored) {
  const parts = String(stored || '').split('$');
  if (parts.length !== 3 || parts[0] !== 'pbkdf2') return false;
  try {
    const salt = hexToBytes(parts[1]);
    const expected = hexToBytes(parts[2]);
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      TEXT_ENCODER.encode(String(password)),
      'PBKDF2',
      false,
      ['deriveBits']
    );
    const actual = new Uint8Array(
      await crypto.subtle.deriveBits(
        { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
        keyMaterial,
        expected.length * 8
      )
    );
    return timingSafeEqualBytes(expected, actual);
  } catch {
    return false;
  }
}

export async function createAdminSessionToken(username, sessionSecret, ttlMs = 12 * 3600 * 1000) {
  const nonce = new Uint8Array(8);
  crypto.getRandomValues(nonce);
  const payload = {
    u: username,
    exp: Date.now() + ttlMs,
    nonce: bytesToHex(nonce)
  };
  const body = base64UrlEncode(TEXT_ENCODER.encode(JSON.stringify(payload)));
  const hmacKey = await crypto.subtle.importKey(
    'raw',
    secretToKeyBytes(sessionSecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const mac = base64UrlEncode(
    new Uint8Array(await crypto.subtle.sign('HMAC', hmacKey, TEXT_ENCODER.encode(body)))
  );
  return `${body}.${mac}`;
}

export async function verifyAdminSessionToken(token, sessionSecret) {
  const [body, mac] = String(token || '').split('.');
  if (!body || !mac) return null;
  try {
    const hmacKey = await crypto.subtle.importKey(
      'raw',
      secretToKeyBytes(sessionSecret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );
    const expectedMac = base64UrlEncode(
      new Uint8Array(await crypto.subtle.sign('HMAC', hmacKey, TEXT_ENCODER.encode(body)))
    );
    if (!timingSafeEqualBytes(TEXT_ENCODER.encode(mac), TEXT_ENCODER.encode(expectedMac))) {
      return null;
    }
    const parsed = JSON.parse(TEXT_DECODER.decode(base64UrlDecode(body)));
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

// Passcode storage (PBKDF2-SHA256, hash only), session cookies, recovery codes.

const enc = new TextEncoder();
const ITERATIONS = 10000;

export function b64url(bytes) {
  let s = '';
  const arr = new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i++) s += String.fromCharCode(arr[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromB64url(text) {
  const s = atob(String(text).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

export function randomToken(bytes = 24) {
  return b64url(crypto.getRandomValues(new Uint8Array(bytes)));
}

// Readable recovery code: groups of four, no look-alike characters.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function recoveryCode() {
  const raw = crypto.getRandomValues(new Uint8Array(12));
  let out = '';
  for (let i = 0; i < 12; i++) {
    out += ALPHABET[raw[i] % ALPHABET.length];
    if (i % 4 === 3 && i !== 11) out += '-';
  }
  return out;
}

async function derive(passcode, saltBytes, iterations) {
  const key = await crypto.subtle.importKey('raw', enc.encode(passcode), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations, hash: 'SHA-256' },
    key,
    256
  );
  return new Uint8Array(bits);
}

export async function hashSecret(secret) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derive(secret, salt, ITERATIONS);
  return { salt: b64url(salt), hash: b64url(hash), iter: ITERATIONS };
}

export async function checkSecret(secret, record) {
  if (!record || !record.salt || !record.hash) return false;
  const hash = await derive(secret, fromB64url(record.salt), record.iter || ITERATIONS);
  const expected = fromB64url(record.hash);
  if (expected.length !== hash.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected[i] ^ hash[i];
  return diff === 0;
}

async function hmacKey(secret) {
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function signSession(secret, ttlSeconds = 60 * 60 * 24 * 90) {
  const payload = b64url(enc.encode(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + ttlSeconds })));
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(payload));
  return `${payload}.${b64url(sig)}`;
}

export async function verifySession(secret, value) {
  if (!value || !value.includes('.')) return false;
  const [payload, sig] = value.split('.');
  try {
    const ok = await crypto.subtle.verify('HMAC', await hmacKey(secret), fromB64url(sig), enc.encode(payload));
    if (!ok) return false;
    const data = JSON.parse(new TextDecoder().decode(fromB64url(payload)));
    return typeof data.exp === 'number' && data.exp > Math.floor(Date.now() / 1000);
  } catch (e) {
    return false;
  }
}

export function readCookie(request, name) {
  const raw = request.headers.get('cookie') || '';
  for (const part of raw.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) return decodeURIComponent(rest.join('='));
  }
  return '';
}

export function sessionCookie(name, value, path, maxAge) {
  const bits = [
    `${name}=${encodeURIComponent(value)}`,
    `Path=${path}`,
    'HttpOnly',
    'Secure',
    'SameSite=Lax',
    `Max-Age=${maxAge}`
  ];
  return bits.join('; ');
}

export function clearCookie(name, path) {
  return `${name}=; Path=${path}; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

export async function getSetting(env, key) {
  const row = await env.DB.prepare('SELECT v FROM settings WHERE k = ?').bind(key).first();
  if (!row) return null;
  try {
    return JSON.parse(row.v);
  } catch (e) {
    return null;
  }
}

export async function setSetting(env, key, value) {
  await env.DB.prepare('INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v')
    .bind(key, JSON.stringify(value))
    .run();
}

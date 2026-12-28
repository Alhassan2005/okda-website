// Shared constants, small helpers, and the D1 schema bootstrap check.
export const SIZES = ['80x120', '120x180', '160x240', '2x3', '250x350', '3x4'];

// A visit stays open while the visitor moves between pages and closes after
// this many minutes without a page. The dashboard derives visits from the
// page log with this same rule.
export const SESSION_IDLE_MIN = 30;

// The site's own collection names, in both languages. The form reads its list
// from the site's collection grid; this map only lets a lead saved in English
// show up in Arabic on the dashboard and in the sheet.
export const CATEGORY_MAP = [
  { ar: 'سجاد صوف', en: 'Wool Rugs' },
  { ar: 'سجاد صوف على حرير', en: 'Wool-on-Silk Rugs' },
  { ar: 'سجاد حرير', en: 'Silk Rugs' },
  { ar: 'سجاد حرير طبيعي 100%', en: '100% Natural Silk Rugs' },
  { ar: 'سجاد خان محمدي أفغاني', en: 'Khan Mohammadi Afghani Rugs' },
  { ar: 'سجاد بخارة باكستاني', en: 'Bukhara Pakistani Rugs' },
  { ar: 'سجاد مودرن', en: 'Modern Rugs' }
];

export function canonicalType(label) {
  const value = String(label || '').trim();
  if (!value) return '';
  const lower = value.toLowerCase();
  const hit = CATEGORY_MAP.find((c) => c.ar === value || c.en.toLowerCase() === lower);
  return (hit ? hit.ar : value).slice(0, 40);
}

export const SIZE_LABELS = {
  '80x120': '80×120',
  '120x180': '120×180',
  '160x240': '160×240',
  '2x3': '2×3',
  '250x350': '250×350',
  '3x4': '3×4'
};

export function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...extra
    }
  });
}

export function noContent(status = 204) {
  return new Response(null, { status, headers: { 'cache-control': 'no-store' } });
}

export async function readJson(request) {
  try {
    const text = await request.text();
    if (!text || text.length > 4000) return null;
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch (e) {
    return null;
  }
}

export function clip(value, max) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
}

// Africa/Cairo calendar day as YYYY-MM-DD.
export function cairoDay(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Cairo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(date);
  const get = (t) => parts.find((p) => p.type === t)?.value || '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function cairoDayOffset(days) {
  return cairoDay(new Date(Date.now() - days * 86400000));
}

export function deviceOf(ua = '') {
  const s = ua.toLowerCase();
  if (/ipad|tablet|playbook|silk/.test(s)) return 'tablet';
  if (/mobi|android|iphone|ipod/.test(s)) return 'mobile';
  if (!s) return 'unknown';
  return 'desktop';
}

const BOT_RE = /bot|crawl|spider|slurp|headless|phantom|python-requests|curl\/|wget|scrapy|facebookexternalhit|preview|monitor|uptime|pingdom|lighthouse|ahrefs|semrush|bingpreview|yandex|baidu|applebot|gptbot|chatgpt|claude|ccbot|perplexity/i;

export function isBot(ua = '') {
  return BOT_RE.test(ua);
}

export async function sha256Hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function ipHash(request, env) {
  const ip = request.headers.get('cf-connecting-ip') || '';
  const salt = env.IP_SALT || 'okda-static-salt';
  return (await sha256Hex(`${salt}:${ip}`)).slice(0, 32);
}

// Fixed-window counter. Returns false when the caller is over the limit.
export async function rateLimit(env, key, max, windowSec) {
  const now = Math.floor(Date.now() / 1000);
  const row = await env.DB.prepare('SELECT n, exp FROM rl WHERE k = ?').bind(key).first();
  if (!row || row.exp < now) {
    await env.DB.prepare('INSERT INTO rl (k, n, exp) VALUES (?, 1, ?) ON CONFLICT(k) DO UPDATE SET n = 1, exp = excluded.exp')
      .bind(key, now + windowSec)
      .run();
    return true;
  }
  if (row.n >= max) return false;
  await env.DB.prepare('UPDATE rl SET n = n + 1 WHERE k = ?').bind(key).run();
  return true;
}

export async function ensureSchema(env) {
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS visitors (
      vid TEXT PRIMARY KEY,
      first_ts TEXT NOT NULL,
      first_day TEXT NOT NULL,
      last_ts TEXT NOT NULL,
      last_day TEXT NOT NULL,
      sessions INTEGER NOT NULL DEFAULT 1,
      views INTEGER NOT NULL DEFAULT 1
    )`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS views (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ts TEXT NOT NULL,
      day TEXT NOT NULL,
      vid TEXT NOT NULL,
      sid TEXT NOT NULL,
      new_session INTEGER NOT NULL DEFAULT 0,
      page TEXT,
      referrer TEXT,
      device TEXT,
      country TEXT,
      region TEXT,
      city TEXT,
      lat REAL,
      lon REAL,
      tz TEXT,
      asn INTEGER,
      colo TEXT
    )`),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS views_day ON views(day)'),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS views_vid ON views(vid)'),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS views_vid_ts ON views(vid, ts)'),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS views_sid ON views(sid)'),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS views_region ON views(region, city)'),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS leads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ts TEXT NOT NULL,
      day TEXT NOT NULL,
      name TEXT,
      phone TEXT NOT NULL,
      carpet_type TEXT,
      size TEXT,
      note TEXT,
      vid TEXT,
      page TEXT,
      country TEXT,
      region TEXT,
      city TEXT,
      lat REAL,
      lon REAL,
      ip_hash TEXT
    )`),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS leads_day ON leads(day)'),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS wheel (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nonce TEXT UNIQUE,
      percent INTEGER NOT NULL,
      code TEXT UNIQUE,
      phone TEXT,
      name TEXT,
      ts TEXT NOT NULL,
      day TEXT NOT NULL,
      claimed_ts TEXT,
      expires_at TEXT,
      used_at TEXT,
      vid TEXT,
      region TEXT,
      city TEXT,
      ip_hash TEXT
    )`),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS wheel_phone ON wheel(phone)'),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS wheel_day ON wheel(day)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT NOT NULL)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS rl (k TEXT PRIMARY KEY, n INTEGER NOT NULL, exp INTEGER NOT NULL)')
  ]);

  /* Older databases get the multi-piece column. This runs after the CREATEs so
     a brand-new database gets it too; the ALTER is a no-op once it exists. */
  try { await env.DB.prepare('ALTER TABLE leads ADD COLUMN items TEXT').run(); } catch (e) {}
}

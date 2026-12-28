// عجلة عُقدة: كل قواعد الخصم في مكان واحد.
//
// النسبة بتتحدد هنا على السيرفر، والعجلة في المتصفح بتوقف على النتيجة دي.
// لو عايز تغيّر النسب أو تكرارها أو مدة الكود، ده الملف الوحيد اللي تتغيّر فيه.

// ١٢ خانة. ٣٥٪ مرة واحدة بس في العجلة (نادرة)، و١٠٪ هي الأكثر تكرارًا.
export const SEGMENTS = [10, 15, 20, 15, 25, 10, 30, 15, 20, 10, 35, 15];

export const MAX_PERCENT = 35;

// الكود صالح كام يوم من لحظة ما العميل يسيب رقمه.
export const VALID_DAYS = 7;

// أساس حساب الخصم: 'original' = على السعر الأصلي للقطعة،
// 'net' = على السعر بعد خصم القطعة نفسها.
// مستني رد صاحب البراند على السؤال ده؛ لما يرد، غيّر السطر ده وبس.
// الموقع مش بيحسب أسعار ولا بيجمع خصومات: الكود بيتأكد على واتساب.
export const DISCOUNT_BASIS = 'original';

// السحبة نفسها (قبل ما يسيب رقمه) بتنتهي بعد كام دقيقة.
export const SPIN_TTL_MIN = 30;

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function pickPercent() {
  return SEGMENTS[Math.floor(Math.random() * SEGMENTS.length)];
}

export function randomNonce() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function makeCode(percent) {
  const bytes = new Uint8Array(3);
  crypto.getRandomValues(bytes);
  let tail = '';
  for (const b of bytes) tail += ALPHABET[b % ALPHABET.length];
  return `OKDA-${percent}-${tail}`;
}

export function expiryDate(days = VALID_DAYS) {
  const d = new Date(Date.now() + days * 86400000);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(d);
  const get = (t) => parts.find((p) => p.type === t)?.value || '';
  return `${get('day')}/${get('month')}/${get('year')}`;
}

export async function ensureWheel(env) {
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS wheel (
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
  )`).run();
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS wheel_phone ON wheel(phone)').run();
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS wheel_day ON wheel(day)').run();
}

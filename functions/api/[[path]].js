// Public write endpoints: page-view tracking and the optional lead form.
import {
  json, noContent, readJson, clip, cairoDay, deviceOf, isBot, ipHash, rateLimit, ensureSchema, SIZES, canonicalType
} from '../_lib/db.js';

export async function onRequestPost({ request, env, params }) {
  const route = (params.path || []).join('/');
  if (!env.DB) return noContent();
  try {
    if (route === 'v') return await track(request, env);
    if (route === 'lead') return await lead(request, env);
  } catch (e) {
    return noContent();
  }
  return noContent(404);
}

export async function onRequestGet({ request, env, params }) {
  const route = (params.path || []).join('/');
  if (route === 'init') {
    const url = new URL(request.url);
    if (!env.ADMIN_KEY || url.searchParams.get('key') !== env.ADMIN_KEY) return json({ ok: false }, 403);
    await ensureSchema(env);
    return json({ ok: true, ready: true });
  }
  return noContent(204);
}

const ID_RE = /^[A-Za-z0-9_-]{8,64}$/;

async function track(request, env) {
  const body = await readJson(request);
  if (!body) return noContent();
  const vid = clip(body.vid, 64);
  const sid = clip(body.sid, 64);
  if (!ID_RE.test(vid) || !ID_RE.test(sid)) return noContent();

  const ua = request.headers.get('user-agent') || '';
  if (isBot(ua)) return noContent();

  const hash = await ipHash(request, env);
  const allowed = await rateLimit(env, `v:${hash}`, 240, 60);
  if (!allowed) return noContent();

  const cf = request.cf || {};
  const now = new Date();
  const ts = now.toISOString();
  const day = cairoDay(now);
  const page = clip(body.page, 200) || '/';
  if (page.startsWith('/d/')) return noContent();

  // Precise coordinates only arrive when the visitor agreed to the banner.
  const vLat = Number(body.lat);
  const vLon = Number(body.lon);
  const hasPin = Number.isFinite(vLat) && Number.isFinite(vLon) && Math.abs(vLat) <= 90 && Math.abs(vLon) <= 180;

  const seen = await env.DB.prepare('SELECT 1 AS x FROM views WHERE sid = ? LIMIT 1').bind(sid).first();
  const newSession = seen ? 0 : 1;

  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO views (ts, day, vid, sid, new_session, page, referrer, device, country, region, city, lat, lon, tz, asn, colo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      ts,
      day,
      vid,
      sid,
      newSession,
      page,
      clip(body.ref, 300),
      deviceOf(ua),
      clip(cf.country, 8),
      clip(cf.region, 80),
      clip(cf.city, 80),
      hasPin ? vLat : (typeof cf.latitude === 'number' ? cf.latitude : null),
      hasPin ? vLon : (typeof cf.longitude === 'number' ? cf.longitude : null),
      clip(cf.timezone, 60),
      typeof cf.asn === 'number' ? cf.asn : null,
      clip(cf.colo, 12)
    ),
    env.DB.prepare(
      `INSERT INTO visitors (vid, first_ts, first_day, last_ts, last_day, sessions, views) VALUES (?, ?, ?, ?, ?, 1, 1)
       ON CONFLICT(vid) DO UPDATE SET
         last_ts = excluded.last_ts,
         last_day = excluded.last_day,
         views = visitors.views + 1,
         sessions = visitors.sessions + ?`
    ).bind(vid, ts, day, ts, day, newSession)
  ]);

  return noContent();
}

function normalizePhone(raw) {
  let digits = String(raw || '').replace(/[^\d+]/g, '');
  if (digits.startsWith('+')) digits = digits.slice(1);
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('20') && digits.length >= 12) digits = '0' + digits.slice(2);
  if (/^1[0-9]{9}$/.test(digits)) digits = '0' + digits;
  if (!/^01[0-9]{9}$/.test(digits)) return null;
  return digits;
}

async function lead(request, env) {
  const body = await readJson(request);
  if (!body) return json({ ok: false, error: 'bad_request' }, 400);

  const ua = request.headers.get('user-agent') || '';
  if (isBot(ua)) return json({ ok: false, error: 'bad_request' }, 400);

  const hash = await ipHash(request, env);
  const allowed = await rateLimit(env, `l:${hash}`, 5, 3600);
  if (!allowed) return json({ ok: false, error: 'too_many' }, 429);

  const phone = normalizePhone(body.phone);
  if (!phone) return json({ ok: false, error: 'phone' }, 400);

  const name = clip(body.name, 80);
  if (name.length < 2) return json({ ok: false, error: 'name' }, 400);

  const type = canonicalType(clip(body.carpet_type, 40));
  if (type.length < 2) return json({ ok: false, error: 'type' }, 400);

  const size = SIZES.includes(clip(body.size, 20)) ? clip(body.size, 20) : '';
  const note = clip(body.note, 300);
  const lat = Number(body.lat);
  const lon = Number(body.lon);
  const hasPin = Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;

  const cf = request.cf || {};
  const now = new Date();

  await env.DB.prepare(
    `INSERT INTO leads (ts, day, name, phone, carpet_type, size, note, vid, page, country, region, city, lat, lon, ip_hash)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    now.toISOString(),
    cairoDay(now),
    name,
    phone,
    type,
    size,
    note,
    clip(body.vid, 64),
    clip(body.page, 200),
    clip(cf.country, 8),
    clip(cf.region, 80),
    clip(cf.city, 80),
    hasPin ? lat : (typeof cf.latitude === 'number' ? cf.latitude : null),
    hasPin ? lon : (typeof cf.longitude === 'number' ? cf.longitude : null),
    hash
  ).run();

  return json({ ok: true });
}

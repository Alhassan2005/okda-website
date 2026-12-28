// Public write endpoints: page-view tracking and the optional lead form.
import {
  json, noContent, readJson, clip, cairoDay, deviceOf, isBot, ipHash, rateLimit, ensureSchema,
  SIZES, canonicalType, SESSION_IDLE_MIN
} from '../_lib/db.js';
import { pickPercent, randomNonce, makeCode, expiryDate, SPIN_TTL_MIN, VALID_DAYS } from '../_lib/wheel.js';

export async function onRequestPost({ request, env, params }) {
  const route = (params.path || []).join('/');
  if (!env.DB) return noContent();
  try {
    if (route === 'admin/purge') return await adminPurge(request, env);
    if (route === 'v') return await track(request, env);
    if (route === 'lead') return await lead(request, env);
    if (route === 'wheel/spin') return await wheelSpin(request, env);
    if (route === 'wheel/claim') return await wheelClaim(request, env);
  } catch (e) {
    console.error('api error', e && e.message);
    return noContent();
  }
  return noContent(404);
}

export async function onRequestGet({ request, env, params }) {
  const route = (params.path || []).join('/');
  if (route === 'admin/visitors') return await adminVisitors(request, env);
  if (route === 'admin/leads') return await adminLeads(request, env);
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

  /* One visit per visitor, not per page: the visit that is already open for
     this visitor continues until SESSION_IDLE_MIN passes without a page. A
     browser tab closing, a new tab or a shared link all stay inside the same
     visit, which is what the dashboard reports. */
  const lastRow = await env.DB.prepare('SELECT MAX(ts) AS last_ts FROM views WHERE vid = ?').bind(vid).first();
  const lastTs = lastRow && lastRow.last_ts ? Date.parse(lastRow.last_ts) : NaN;
  const idleMin = isNaN(lastTs) ? Infinity : (now.getTime() - lastTs) / 60000;
  const newSession = idleMin > SESSION_IDLE_MIN ? 1 : 0;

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
      // Governorate and city come from the network (Cloudflare), never from the
      // browser: no location prompt and no coordinates are collected.
      clip(cf.region, 80),
      clip(cf.city, 80),
      null,
      null,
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

let schemaReady = false;

async function lead(request, env) {
  if (!schemaReady) { await ensureSchema(env); schemaReady = true; }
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

  /* A lead can carry more than one piece: a list of {type, size}. A single
     carpet_type/size pair is still accepted for older clients. */
  const rawItems = Array.isArray(body.items) ? body.items.slice(0, 10) : [];
  const items = [];
  if (rawItems.length) {
    for (const it of rawItems) {
      const t = canonicalType(clip(it && it.type, 40));
      const sz = SIZES.includes(clip(it && it.size, 20)) ? clip(it.size, 20) : '';
      if (t.length < 2) return json({ ok: false, error: 'items', field: 'type' }, 400);
      if (!sz) return json({ ok: false, error: 'items', field: 'size' }, 400);
      items.push({ type: t, size: sz });
    }
  } else {
    const t = canonicalType(clip(body.carpet_type, 40));
    if (t.length < 2) return json({ ok: false, error: 'type' }, 400);
    const sz = SIZES.includes(clip(body.size, 20)) ? clip(body.size, 20) : '';
    items.push({ type: t, size: sz });
  }
  if (!items.length) return json({ ok: false, error: 'items', field: 'type' }, 400);

  const type = items[0].type;
  const size = items[0].size;
  const itemsJson = JSON.stringify(items);
  const note = clip(body.note, 300);
  const cf = request.cf || {};
  const now = new Date();

  await env.DB.prepare(
    `INSERT INTO leads (ts, day, name, phone, carpet_type, size, items, note, vid, page, country, region, city, lat, lon, ip_hash)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    now.toISOString(),
    cairoDay(now),
    name,
    phone,
    type,
    size,
    itemsJson,
    note,
    clip(body.vid, 64),
    clip(body.page, 200),
    clip(cf.country, 8),
    clip(cf.region, 80),
    clip(cf.city, 80),
    null,
    null,
    hash
  ).run();

  return json({ ok: true });
}

/* ---------- عجلة الخصم ---------- */

let wheelReady = false;

async function wheelSpin(request, env) {
  if (!wheelReady) { await ensureSchema(env); wheelReady = true; }
  const ua = request.headers.get('user-agent') || '';
  if (isBot(ua)) return json({ ok: false, error: 'bad_request' }, 400);

  const hash = await ipHash(request, env);
  if (!(await rateLimit(env, `ws:${hash}`, 20, 3600))) return json({ ok: false, error: 'too_many' }, 429);

  const body = (await readJson(request)) || {};
  const cf = request.cf || {};
  const now = new Date();
  const percent = pickPercent();
  const nonce = randomNonce();

  await env.DB.prepare(
    `INSERT INTO wheel (nonce, percent, ts, day, vid, region, city, ip_hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(nonce, percent, now.toISOString(), cairoDay(now), clip(body.vid, 64), clip(cf.region, 80), clip(cf.city, 80), hash).run();

  return json({ ok: true, percent, nonce });
}

async function wheelClaim(request, env) {
  if (!wheelReady) { await ensureSchema(env); wheelReady = true; }
  const ua = request.headers.get('user-agent') || '';
  if (isBot(ua)) return json({ ok: false, error: 'bad_request' }, 400);

  const hash = await ipHash(request, env);
  if (!(await rateLimit(env, `wc:${hash}`, 10, 3600))) return json({ ok: false, error: 'too_many' }, 429);

  const body = await readJson(request);
  if (!body) return json({ ok: false, error: 'bad_request' }, 400);

  const phone = normalizePhone(body.phone);
  if (!phone) return json({ ok: false, error: 'phone' }, 400);

  const now = new Date();

  /* رقم واحد = كود واحد. لو سحب تاني بنفس الرقم ولسه في المدة، بنرجّعهوله
     بدل ما نبعتله كود جديد؛ عشان مايبقاش معاه عشر أكواد ويفتكر إنهم بيتجمعوا. */
  const existing = await env.DB.prepare(
    `SELECT code, percent, expires_at, claimed_ts FROM wheel WHERE phone = ? AND code IS NOT NULL ORDER BY id DESC LIMIT 1`
  ).bind(phone).first();
  if (existing && existing.code && existing.claimed_ts) {
    const ageDays = (now.getTime() - Date.parse(existing.claimed_ts)) / 86400000;
    if (ageDays >= 0 && ageDays < VALID_DAYS) {
      return json({ ok: true, code: existing.code, percent: existing.percent, expires: existing.expires_at, repeat: true });
    }
  }

  const nonce = clip(body.nonce, 64);
  if (!nonce) return json({ ok: false, error: 'expired' }, 400);
  const row = await env.DB.prepare('SELECT id, percent, ts FROM wheel WHERE nonce = ? AND phone IS NULL').bind(nonce).first();
  if (!row) return json({ ok: false, error: 'expired' }, 400);
  const ageMin = (now.getTime() - Date.parse(row.ts)) / 60000;
  if (!(ageMin >= 0 && ageMin <= SPIN_TTL_MIN)) return json({ ok: false, error: 'expired' }, 400);

  let code = null;
  for (let i = 0; i < 6; i++) {
    const candidate = makeCode(row.percent);
    const clash = await env.DB.prepare('SELECT 1 AS x FROM wheel WHERE code = ?').bind(candidate).first();
    if (!clash) { code = candidate; break; }
  }
  if (!code) return json({ ok: false, error: 'fail' }, 500);

  const expires = expiryDate(VALID_DAYS);
  await env.DB.prepare(
    `UPDATE wheel SET phone = ?, name = ?, code = ?, claimed_ts = ?, expires_at = ?, vid = ? WHERE id = ?`
  ).bind(phone, clip(body.name, 60), code, now.toISOString(), expires, clip(body.vid, 64), row.id).run();

  return json({ ok: true, code, percent: row.percent, expires });
}

/* ---------- owner-only helpers (keyed by ADMIN_KEY) ---------- */

function keyOk(env, value) {
  return !!env.ADMIN_KEY && String(value || '') === env.ADMIN_KEY;
}

async function adminVisitors(request, env) {
  const url = new URL(request.url);
  if (!keyOk(env, url.searchParams.get('key'))) return json({ ok: false }, 403);
  const rows = await env.DB.prepare(
    `SELECT v.vid, v.views, v.sessions, v.first_ts, v.last_ts,
            (SELECT COUNT(*) FROM views WHERE vid = v.vid) AS view_rows,
            (SELECT device FROM views WHERE vid = v.vid ORDER BY id DESC LIMIT 1) AS device,
            (SELECT region FROM views WHERE vid = v.vid ORDER BY id DESC LIMIT 1) AS region,
            (SELECT city FROM views WHERE vid = v.vid ORDER BY id DESC LIMIT 1) AS city,
            (SELECT country FROM views WHERE vid = v.vid ORDER BY id DESC LIMIT 1) AS country,
            (SELECT asn FROM views WHERE vid = v.vid ORDER BY id DESC LIMIT 1) AS asn,
            (SELECT colo FROM views WHERE vid = v.vid ORDER BY id DESC LIMIT 1) AS colo,
            (SELECT COUNT(*) FROM leads WHERE vid = v.vid) AS leads
     FROM visitors v ORDER BY v.views DESC LIMIT 200`
  ).all();
  const totals = await env.DB.prepare(
    `SELECT (SELECT COUNT(*) FROM views) AS views, (SELECT COUNT(*) FROM visitors) AS visitors, (SELECT COUNT(*) FROM leads) AS leads`
  ).first();
  return json({ ok: true, totals, rows: rows.results || [] });
}

async function adminPurge(request, env) {
  const body = await readJson(request);
  if (!body) return json({ ok: false }, 400);
  if (!keyOk(env, body.key)) return json({ ok: false }, 403);
  const vids = Array.isArray(body.vids) ? body.vids.filter((v) => typeof v === 'string' && ID_RE.test(v)) : [];
  const visitsOnly = !!body.visits_only;
  if (!vids.length) return json({ ok: false, error: 'no_vids' }, 400);
  let views = 0;
  let visitors = 0;
  for (const vid of vids) {
    const before = await env.DB.prepare('SELECT COUNT(*) AS n FROM views WHERE vid = ?').bind(vid).first();
    views += (before && before.n) || 0;
    await env.DB.prepare('DELETE FROM views WHERE vid = ?').bind(vid).run();
    if (!visitsOnly) await env.DB.prepare('DELETE FROM leads WHERE vid = ?').bind(vid).run();
    const gone = await env.DB.prepare('DELETE FROM visitors WHERE vid = ?').bind(vid).run();
    visitors += (gone && gone.meta && gone.meta.changes) || 0;
  }
  const totals = await env.DB.prepare(
    `SELECT (SELECT COUNT(*) FROM views) AS views, (SELECT COUNT(*) FROM visitors) AS visitors, (SELECT COUNT(*) FROM leads) AS leads`
  ).first();
  return json({ ok: true, removed: { views, visitors, vids: vids.length }, totals });
}

async function adminLeads(request, env) {
  const url = new URL(request.url);
  if (!keyOk(env, url.searchParams.get('key'))) return json({ ok: false }, 403);
  const rows = await env.DB.prepare(
    `SELECT id, ts, name, phone, carpet_type, size, items, vid, page, region, city FROM leads ORDER BY id DESC LIMIT 50`
  ).all();
  const out = (rows.results || []).map((r) => {
    let items = [];
    try { items = JSON.parse(r.items || '[]'); } catch (e) { items = []; }
    if (!Array.isArray(items)) items = [];
    if (!items.length && r.carpet_type) items = [{ type: r.carpet_type, size: r.size || '' }];
    return { ...r, items };
  });
  return json({ ok: true, count: out.length, rows: out });
}

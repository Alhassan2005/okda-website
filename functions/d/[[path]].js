// Private dashboard: /d/<ADMIN_KEY>. Passcode gate, numbers, and the .xlsx export.
import { json, noContent, cairoDay, ensureSchema } from '../_lib/db.js';
import {
  hashSecret, checkSecret, signSession, verifySession, readCookie, sessionCookie, clearCookie,
  randomToken, recoveryCode, getSetting, setSetting
} from '../_lib/auth.js';
import { collect } from '../_lib/stats.js';
import { gatePage, recoveryPage, appPage } from '../_lib/dashboard.js';
import { buildXlsx } from '../_lib/xlsx.js';

const COOKIE = 'okda_dash';
let schemaChecked = false;

function html(body, status = 200, headers = {}) {
  return new Response(body, {
    status,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', ...headers }
  });
}

function keyMatches(env, candidate) {
  const expected = env.ADMIN_KEY || '';
  if (!expected || !candidate) return false;
  if (expected.length !== candidate.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ candidate.charCodeAt(i);
  return diff === 0;
}

async function authed(request, env, key) {
  const secret = env.SESSION_SECRET || '';
  if (!secret) return false;
  return verifySession(secret, readCookie(request, COOKIE));
}

function cairoTime(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  if (isNaN(d.getTime())) return String(ts);
  const p = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false
  }).formatToParts(d);
  const g = (t) => p.find((x) => x.type === t)?.value || '';
  return `${g('year')}-${g('month')}-${g('day')} ${g('hour')}:${g('minute')}`;
}

const REGION_AR = {
  cairo: 'القاهرة', giza: 'الجيزة', alexandria: 'الإسكندرية', menoufia: 'المنوفية', monufia: 'المنوفية',
  gharbia: 'الغربية', dakahlia: 'الدقهلية', daqahlia: 'الدقهلية', sharqia: 'الشرقية', beheira: 'البحيرة',
  qalyubia: 'القليوبية', kalyoubia: 'القليوبية', fayoum: 'الفيوم', 'beni suef': 'بني سويف', minya: 'المنيا',
  asyut: 'أسيوط', sohag: 'سوهاج', qena: 'قنا', luxor: 'الأقصر', aswan: 'أسوان', 'red sea': 'البحر الأحمر',
  'new valley': 'الوادي الجديد', matrouh: 'مطروح', 'north sinai': 'شمال سيناء', 'south sinai': 'جنوب سيناء',
  ismailia: 'الإسماعيلية', suez: 'السويس', 'port said': 'بورسعيد', 'kafr el sheikh': 'كفر الشيخ', damietta: 'دمياط'
};

function regionAr(r) {
  if (!r) return 'غير معروف';
  return REGION_AR[String(r).toLowerCase().trim()] || r;
}

export async function onRequestGet({ request, env, params }) {
  if (!env.DB) return html('قاعدة البيانات مش متظبطة لسه.', 503);
  const segs = params.path || [];
  const key = segs[0] || '';
  if (!keyMatches(env, key)) return html('الصفحة مش موجودة.', 404);
  const rest = segs.slice(1).join('/');
  const url = new URL(request.url);
  const base = `/d/${key}`;

  if (rest === 'data') {
    if (!(await authed(request, env, key))) return json({ ok: false }, 401);
    if (!schemaChecked) { await ensureSchema(env); schemaChecked = true; }
    const data = await collect(env, url.searchParams.get('days'));
    return json({ ok: true, ...data });
  }

  if (rest === 'export.xlsx') {
    if (!(await authed(request, env, key))) return html('مش مسموح.', 401);
    if (!schemaChecked) { await ensureSchema(env); schemaChecked = true; }
    const data = await collect(env, url.searchParams.get('days') || '0');
    return exportXlsx(data, key);
  }

  if (rest) return html('الصفحة مش موجودة.', 404);

  const pass = await getSetting(env, 'pass');
  const isAuthed = pass ? await authed(request, env, key) : false;

  if (!pass) return html(gatePage({ key, mode: 'setup' }));
  if (url.searchParams.get('reset') === '1') return html(gatePage({ key, mode: 'reset' }));
  if (!isAuthed) return html(gatePage({ key, mode: 'login' }));
  return html(appPage({ key }));
}

export async function onRequestPost({ request, env, params }) {
  if (!env.DB) return html('قاعدة البيانات مش متظبطة لسه.', 503);
  const segs = params.path || [];
  const key = segs[0] || '';
  if (!keyMatches(env, key)) return html('الصفحة مش موجودة.', 404);
  const base = `/d/${key}`;
  const cookiePath = base;

  const form = await request.formData();
  const action = String(form.get('action') || '');
  const ip = request.headers.get('cf-connecting-ip') || 'local';
  const attempts = await env.DB.prepare('SELECT n, exp FROM rl WHERE k = ?').bind(`d:${ip}`).first();
  const nowSec = Math.floor(Date.now() / 1000);
  const tooMany = attempts && attempts.exp > nowSec && attempts.n >= 12;

  const bump = async () => {
    await env.DB.prepare('INSERT INTO rl (k, n, exp) VALUES (?, 1, ?) ON CONFLICT(k) DO UPDATE SET n = rl.n + 1, exp = excluded.exp')
      .bind(`d:${ip}`, nowSec + 900)
      .run();
  };

  if (action === 'wheel_use') {
    if (!(await authed(request, env, key))) return html('مش مسموح.', 401);
    const id = Number(form.get('id') || 0);
    if (id > 0) {
      await env.DB.prepare('UPDATE wheel SET used_at = ? WHERE id = ? AND used_at IS NULL')
        .bind(new Date().toISOString(), id)
        .run();
    }
    return html('', 303, { location: base });
  }

  if (action === 'logout') {
    return html('', 303, { location: base, 'set-cookie': clearCookie(COOKIE, cookiePath) });
  }

  const secret = env.SESSION_SECRET || '';
  if (!secret) return html('الإعداد ناقص.', 503);

  if (action === 'setup') {
    const existing = await getSetting(env, 'pass');
    if (existing) return html(gatePage({ key, mode: 'login', error: 'الباسورد متظبط بالفعل.' }));
    const passcode = String(form.get('passcode') || '');
    const confirm = String(form.get('confirm') || '');
    if (passcode.length < 6) return html(gatePage({ key, mode: 'setup', error: 'الباسورد لازم 6 حروف أو أرقام على الأقل.' }));
    if (passcode !== confirm) return html(gatePage({ key, mode: 'setup', error: 'الباسورد والتأكيد مش زي بعض.' }));
    const record = await hashSecret(passcode);
    const code = recoveryCode();
    const codeRecord = await hashSecret(code.replace(/-/g, ''));
    await setSetting(env, 'pass', record);
    await setSetting(env, 'recovery', codeRecord);
    const session = await signSession(secret);
    return html(recoveryPage({ key, code }), 200, { 'set-cookie': sessionCookie(COOKIE, session, cookiePath, 60 * 60 * 24 * 90) });
  }

  if (action === 'login') {
    if (tooMany) return html(gatePage({ key, mode: 'login', error: 'محاولات كتير. استنى ربع ساعة وجرّب تاني.' }));
    const passcode = String(form.get('passcode') || '');
    const record = await getSetting(env, 'pass');
    if (!record) return html(gatePage({ key, mode: 'setup' }));
    const ok = await checkSecret(passcode, record);
    if (!ok) {
      await bump();
      return html(gatePage({ key, mode: 'login', error: 'الباسورد غلط.' }));
    }
    const session = await signSession(secret);
    return html('', 303, { location: base, 'set-cookie': sessionCookie(COOKIE, session, cookiePath, 60 * 60 * 24 * 90) });
  }

  if (action === 'reset') {
    if (tooMany) return html(gatePage({ key, mode: 'reset', error: 'محاولات كتير. استنى ربع ساعة وجرّب تاني.' }));
    const code = String(form.get('recovery') || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const passcode = String(form.get('passcode') || '');
    const confirm = String(form.get('confirm') || '');
    const record = await getSetting(env, 'recovery');
    if (!record) return html(gatePage({ key, mode: 'reset', error: 'مفيش كود استرجاع متسجل.' }));
    const ok = await checkSecret(code, record);
    if (!ok) {
      await bump();
      return html(gatePage({ key, mode: 'reset', error: 'كود الاسترجاع غلط.' }));
    }
    if (passcode.length < 6) return html(gatePage({ key, mode: 'reset', error: 'الباسورد لازم 6 حروف أو أرقام على الأقل.' }));
    if (passcode !== confirm) return html(gatePage({ key, mode: 'reset', error: 'الباسورد والتأكيد مش زي بعض.' }));
    const fresh = await hashSecret(passcode);
    const newCode = recoveryCode();
    const newCodeRecord = await hashSecret(newCode.replace(/-/g, ''));
    await setSetting(env, 'pass', fresh);
    await setSetting(env, 'recovery', newCodeRecord);
    const session = await signSession(secret);
    return html(recoveryPage({ key, code: newCode }), 200, { 'set-cookie': sessionCookie(COOKIE, session, cookiePath, 60 * 60 * 24 * 90) });
  }

  return noContent(400);
}

function exportXlsx(data, key) {
  const leadRows = [
    ['التاريخ', 'الاسم', 'الموبايل', 'النوع', 'المقاس', 'المحافظة', 'المدينة', 'ملاحظات', 'الصفحة', 'خط العرض', 'خط الطول']
  ];
  for (const l of data.leads) {
    leadRows.push([
      cairoTime(l.ts),
      l.name || '',
      l.phone || '',
      l.carpet_type || '',
      l.size ? String(l.size).replace('x', '×') : '',
      regionAr(l.region),
      l.city || '',
      l.note || '',
      l.page || '',
      typeof l.lat === 'number' ? l.lat : '',
      typeof l.lon === 'number' ? l.lon : ''
    ]);
  }
  if (leadRows.length === 1) leadRows.push(['مفيش عملاء مسجلين في الفترة دي', '', '', '', '', '', '', '', '', '', '']);

  // الزيارة = جلسة الزائر، والصفحات رقم منفصل (مش كل صفحة زيارة).
  const visitRows = [
    ['المحافظة', 'المدينة', 'الزيارات (جلسات)', 'الزوار المختلفين', 'الصفحات اللي اتفتحت']
  ];
  for (const c of data.cities) {
    visitRows.push([regionAr(c.region), c.city || 'غير معروف', c.sessions || 0, c.visitors || 0, c.views || 0]);
  }
  if (visitRows.length === 1) visitRows.push(['مفيش زيارات في الفترة دي', '', 0, 0, 0]);
  visitRows.push(['', '', '', '', '']);
  visitRows.push(['الإجمالي', '', data.totals.sessions, data.totals.visitors, data.totals.views]);
  visitRows.push(['العملاء اللي سابوا رقمهم', '', data.totals.leads, '', '']);
  visitRows.push(['', '', '', '', '']);
  visitRows.push(['الزيارة بتتقفل بعد ' + (data.sessionIdleMinutes || 30) + ' دقيقة من غير ما الزائر يفتح صفحة', '', '', '', '']);

  const wheelRows = [
    ['التاريخ', 'الموبايل', 'الاسم', 'نسبة الخصم', 'الكود', 'ينتهي في', 'الحالة', 'المحافظة', 'المدينة']
  ];
  for (const w of data.wheel || []) {
    wheelRows.push([
      cairoTime(w.ts),
      w.phone || '',
      w.name || '',
      w.percent ? String(w.percent) + '%' : '',
      w.code || '',
      w.expires_at || '',
      w.used_at ? 'اتستخدم' : 'لسه مستخدمش',
      regionAr(w.region),
      w.city || ''
    ]);
  }
  if (wheelRows.length === 1) wheelRows.push(['مفيش أكواد خصم في الفترة دي', '', '', '', '', '', '', '', '']);

  const bytes = buildXlsx([
    { name: 'العملاء', rows: leadRows, widths: [17, 18, 15, 16, 10, 14, 16, 26, 22, 12, 12] },
    { name: 'أكواد العجلة', rows: wheelRows, widths: [17, 15, 18, 12, 16, 13, 14, 14, 16] },
    { name: 'الزيارات', rows: visitRows, widths: [16, 18, 10, 14, 14] }
  ]);

  const today = cairoDay();
  return new Response(bytes, {
    status: 200,
    headers: {
      'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'content-disposition': `attachment; filename="okda-${today}.xlsx"`,
      'cache-control': 'no-store'
    }
  });
}

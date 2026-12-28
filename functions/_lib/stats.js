// Aggregations behind the dashboard and the spreadsheet export.
//
// A "visit" (زيارة) is one visitor's session, not one page: it starts with the
// first page of the visit, stays open while the visitor moves between pages,
// and closes after SESSION_IDLE_MIN of silence. Page views are counted
// separately. Sessions are derived from the page-view log itself, so visits
// recorded before this rule existed are recounted by the same rule and the
// old numbers correct themselves.
import { cairoDayOffset, SESSION_IDLE_MIN } from './db.js';

const SESS_CTE = `
  base AS (
    SELECT id, vid, ts, day, region, city, device, page, referrer,
           LAG(ts) OVER (PARTITION BY vid ORDER BY ts) AS prev_ts
      FROM views
  ),
  sess AS (
    SELECT id, vid, ts, day, region, city, device, page, referrer
      FROM base
     WHERE prev_ts IS NULL
        OR (julianday(ts) - julianday(prev_ts)) * 1440.0 > ${SESSION_IDLE_MIN}
  )`;

export async function collect(env, days) {
  const windowDays = [7, 30, 90, 0].includes(Number(days)) ? Number(days) : 30;
  const since = windowDays > 0 ? cairoDayOffset(windowDays) : '0000-01-01';

  const totalsStmt = env.DB.prepare(
    `WITH ${SESS_CTE}
     SELECT (SELECT COUNT(*) FROM views WHERE day >= ?) AS views,
            (SELECT COUNT(DISTINCT vid) FROM views WHERE day >= ?) AS visitors,
            (SELECT COUNT(*) FROM sess WHERE day >= ?) AS sessions`
  ).bind(since, since, since);

  const visitorStmt = env.DB.prepare(
    `WITH ${SESS_CTE}, per AS (SELECT vid, COUNT(*) AS n FROM sess GROUP BY vid)
     SELECT
       (SELECT COUNT(*) FROM visitors WHERE first_day >= ?) AS new_visitors,
       (SELECT COUNT(*) FROM visitors WHERE first_day < ? AND last_day >= ?) AS returning_visitors,
       (SELECT COUNT(*) FROM per WHERE n > 1) AS repeat_visitors,
       (SELECT COUNT(*) FROM visitors) AS all_visitors`
  ).bind(since, since, since);

  const leadsStmt = env.DB.prepare(
    `SELECT COUNT(*) AS n FROM leads WHERE day >= ?`
  ).bind(since);

  const daysStmt = env.DB.prepare(
    `WITH ${SESS_CTE}
     SELECT v.day AS day,
            v.views AS views,
            COALESCE(s.sessions, 0) AS sessions,
            v.visitors AS visitors
       FROM (SELECT day, COUNT(*) AS views, COUNT(DISTINCT vid) AS visitors
               FROM views WHERE day >= ? GROUP BY day) v
       LEFT JOIN (SELECT day, COUNT(*) AS sessions FROM sess WHERE day >= ? GROUP BY day) s
         ON s.day = v.day
      ORDER BY v.day`
  ).bind(since, since);

  const regionSessStmt = env.DB.prepare(
    `WITH ${SESS_CTE}
     SELECT COALESCE(NULLIF(region, ''), '') AS region,
            COUNT(*) AS sessions,
            COUNT(DISTINCT vid) AS visitors
       FROM sess WHERE day >= ?
       GROUP BY 1 ORDER BY sessions DESC LIMIT 25`
  ).bind(since);

  const regionViewsStmt = env.DB.prepare(
    `SELECT COALESCE(NULLIF(region, ''), '') AS region, COUNT(*) AS views
       FROM views WHERE day >= ? GROUP BY 1`
  ).bind(since);

  const citySessStmt = env.DB.prepare(
    `WITH ${SESS_CTE}
     SELECT COALESCE(NULLIF(region, ''), '') AS region,
            COALESCE(NULLIF(city, ''), '') AS city,
            COUNT(*) AS sessions,
            COUNT(DISTINCT vid) AS visitors
       FROM sess WHERE day >= ?
       GROUP BY 1, 2 ORDER BY sessions DESC LIMIT 40`
  ).bind(since);

  const cityViewsStmt = env.DB.prepare(
    `SELECT COALESCE(NULLIF(region, ''), '') AS region,
            COALESCE(NULLIF(city, ''), '') AS city,
            COUNT(*) AS views
       FROM views WHERE day >= ? GROUP BY 1, 2`
  ).bind(since);

  const pagesStmt = env.DB.prepare(
    `SELECT page, COUNT(*) AS views FROM views WHERE day >= ? GROUP BY 1 ORDER BY views DESC LIMIT 15`
  ).bind(since);

  const devicesStmt = env.DB.prepare(
    `SELECT COALESCE(NULLIF(device, ''), 'unknown') AS device, COUNT(*) AS views
       FROM views WHERE day >= ? GROUP BY 1 ORDER BY views DESC`
  ).bind(since);

  // A visit's source is the page it started from, so this counts sessions.
  const referrersStmt = env.DB.prepare(
    `WITH ${SESS_CTE}
     SELECT COALESCE(referrer, '') AS referrer, COUNT(*) AS visits
       FROM sess WHERE day >= ? GROUP BY 1 ORDER BY visits DESC LIMIT 60`
  ).bind(since);

  const repeatStmt = env.DB.prepare(
    `WITH ${SESS_CTE}, per AS (SELECT vid, COUNT(*) AS n FROM sess GROUP BY vid)
     SELECT CASE
              WHEN n <= 1 THEN '1'
              WHEN n = 2 THEN '2'
              WHEN n BETWEEN 3 AND 5 THEN '3-5'
              ELSE '6+'
            END AS bucket,
            COUNT(*) AS n
       FROM per GROUP BY 1`
  );

  const topVisitorsStmt = env.DB.prepare(
    `WITH ${SESS_CTE},
          per AS (SELECT vid, COUNT(*) AS sessions FROM sess GROUP BY vid),
          vw AS (SELECT vid, COUNT(*) AS views FROM views GROUP BY vid)
     SELECT v.vid, v.first_day, v.last_day,
            COALESCE(p.sessions, 0) AS sessions,
            COALESCE(w.views, 0) AS views
       FROM visitors v
       LEFT JOIN per p ON p.vid = v.vid
       LEFT JOIN vw w ON w.vid = v.vid
      ORDER BY sessions DESC, views DESC LIMIT 25`
  );

  const leadsStmt2 = env.DB.prepare(
    `SELECT id, ts, day, name, phone, carpet_type, size, items, note, page, region, city, lat, lon
       FROM leads WHERE day >= ? ORDER BY id DESC LIMIT 500`
  ).bind(since);

  const wheelStmt = env.DB.prepare(
    `SELECT id, ts, day, percent, code, phone, name, expires_at, used_at, region, city
       FROM wheel WHERE day >= ? AND code IS NOT NULL ORDER BY id DESC LIMIT 300`
  ).bind(since);

  const recentStmt = env.DB.prepare(
    `WITH ${SESS_CTE}
     SELECT v.ts, v.page, v.region, v.city, v.device,
            CASE WHEN s.id IS NULL THEN 0 ELSE 1 END AS new_session
       FROM views v
       LEFT JOIN sess s ON s.id = v.id
      WHERE v.day >= ? ORDER BY v.id DESC LIMIT 30`
  ).bind(since);

  const [
    totals, visitorRow, leadsCount, daysRows, regionSess, regionViews, citySess,
    cityViews, pages, devices, referrers, repeat, topVisitors, leads, recent, wheel
  ] = await env.DB.batch([
    totalsStmt, visitorStmt, leadsStmt, daysStmt, regionSessStmt, regionViewsStmt,
    citySessStmt, cityViewsStmt, pagesStmt, devicesStmt, referrersStmt, repeatStmt,
    topVisitorsStmt, leadsStmt2, recentStmt, wheelStmt
  ]);

  const total = totals.results?.[0] || { views: 0, sessions: 0, visitors: 0 };
  const vis = visitorRow.results?.[0] || {};

  /* Governorates and cities: visits (sessions), visitors and page views side by
     side, so a visitor reading three pages never shows up as three visits. */
  const viewsByRegion = new Map();
  for (const row of regionViews.results || []) viewsByRegion.set(row.region, row.views || 0);
  const regions = (regionSess.results || []).map((r) => ({
    region: r.region,
    sessions: r.sessions || 0,
    visitors: r.visitors || 0,
    views: viewsByRegion.get(r.region) || 0
  }));

  const viewsByCity = new Map();
  for (const row of cityViews.results || []) viewsByCity.set(`${row.region}\u0000${row.city}`, row.views || 0);
  const cities = (citySess.results || []).map((r) => ({
    region: r.region,
    city: r.city,
    sessions: r.sessions || 0,
    visitors: r.visitors || 0,
    views: viewsByCity.get(`${r.region}\u0000${r.city}`) || 0
  }));

  // Referrers: group by host so a hundred query strings collapse to one source.
  const hosts = new Map();
  for (const row of referrers.results || []) {
    let host = '';
    const raw = row.referrer || '';
    if (raw) {
      try {
        host = new URL(raw).hostname.replace(/^www\./, '');
      } catch (e) {
        host = raw.slice(0, 40);
      }
      if (host === 'okda-carpets.pages.dev') host = 'داخل الموقع';
    }
    const key = host || 'مباشر';
    hosts.set(key, (hosts.get(key) || 0) + row.visits);
  }
  const referrerList = [...hosts.entries()]
    .map(([name, visits]) => ({ name, visits }))
    .sort((a, b) => b.visits - a.visits)
    .slice(0, 10);

  const repeatMap = {};
  for (const row of repeat.results || []) repeatMap[row.bucket] = row.n;

  return {
    days: windowDays,
    since,
    sessionIdleMinutes: SESSION_IDLE_MIN,
    totals: {
      views: total.views || 0,
      sessions: total.sessions || 0,
      visitors: total.visitors || 0,
      leads: leadsCount.results?.[0]?.n || 0,
      wheel: (wheel.results || []).length,
      newVisitors: vis.new_visitors || 0,
      returningVisitors: vis.returning_visitors || 0,
      repeatVisitors: vis.repeat_visitors || 0,
      allVisitors: vis.all_visitors || 0
    },
    repeat: {
      one: repeatMap['1'] || 0,
      two: repeatMap['2'] || 0,
      threeToFive: repeatMap['3-5'] || 0,
      sixPlus: repeatMap['6+'] || 0
    },
    series: daysRows.results || [],
    regions,
    cities,
    pages: pages.results || [],
    devices: devices.results || [],
    referrers: referrerList,
    topVisitors: topVisitors.results || [],
    leads: leads.results || [],
    wheel: wheel.results || [],
    recent: recent.results || []
  };
}

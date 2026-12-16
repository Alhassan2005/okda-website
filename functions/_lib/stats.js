// Aggregations behind the dashboard and the spreadsheet export.
import { cairoDayOffset } from './db.js';

export async function collect(env, days) {
  const windowDays = [7, 30, 90, 0].includes(Number(days)) ? Number(days) : 30;
  const since = windowDays > 0 ? cairoDayOffset(windowDays) : '0000-01-01';

  const totalsStmt = env.DB.prepare(
    `SELECT COUNT(*) AS views,
            COUNT(DISTINCT sid) AS sessions,
            COUNT(DISTINCT vid) AS visitors
       FROM views WHERE day >= ?`
  ).bind(since);

  const visitorStmt = env.DB.prepare(
    `SELECT
       SUM(CASE WHEN first_day >= ? THEN 1 ELSE 0 END) AS new_visitors,
       SUM(CASE WHEN first_day < ? AND last_day >= ? THEN 1 ELSE 0 END) AS returning_visitors,
       SUM(CASE WHEN sessions > 1 THEN 1 ELSE 0 END) AS repeat_visitors,
       COUNT(*) AS all_visitors
     FROM visitors`
  ).bind(since, since, since);

  const leadsStmt = env.DB.prepare(
    `SELECT COUNT(*) AS n FROM leads WHERE day >= ?`
  ).bind(since);

  const daysStmt = env.DB.prepare(
    `SELECT day, COUNT(*) AS views, COUNT(DISTINCT vid) AS visitors
       FROM views WHERE day >= ? GROUP BY day ORDER BY day`
  ).bind(since);

  const regionsStmt = env.DB.prepare(
    `SELECT COALESCE(NULLIF(region, ''), '') AS region,
            COUNT(*) AS views,
            COUNT(DISTINCT vid) AS visitors
       FROM views WHERE day >= ?
       GROUP BY 1 ORDER BY views DESC LIMIT 25`
  ).bind(since);

  const citiesStmt = env.DB.prepare(
    `SELECT COALESCE(NULLIF(region, ''), '') AS region,
            COALESCE(NULLIF(city, ''), '') AS city,
            COUNT(*) AS views,
            COUNT(DISTINCT vid) AS visitors
       FROM views WHERE day >= ?
       GROUP BY 1, 2 ORDER BY views DESC LIMIT 40`
  ).bind(since);

  const pagesStmt = env.DB.prepare(
    `SELECT page, COUNT(*) AS views FROM views WHERE day >= ? GROUP BY 1 ORDER BY views DESC LIMIT 15`
  ).bind(since);

  const devicesStmt = env.DB.prepare(
    `SELECT COALESCE(NULLIF(device, ''), 'unknown') AS device, COUNT(*) AS views
       FROM views WHERE day >= ? GROUP BY 1 ORDER BY views DESC`
  ).bind(since);

  const referrersStmt = env.DB.prepare(
    `SELECT COALESCE(referrer, '') AS referrer, COUNT(*) AS views
       FROM views WHERE day >= ? GROUP BY 1 ORDER BY views DESC LIMIT 60`
  ).bind(since);

  const repeatStmt = env.DB.prepare(
    `SELECT CASE
              WHEN sessions <= 1 THEN '1'
              WHEN sessions = 2 THEN '2'
              WHEN sessions BETWEEN 3 AND 5 THEN '3-5'
              ELSE '6+'
            END AS bucket,
            COUNT(*) AS n
       FROM visitors GROUP BY 1`
  );

  const topVisitorsStmt = env.DB.prepare(
    `SELECT vid, first_day, last_day, sessions, views FROM visitors
      ORDER BY sessions DESC, views DESC LIMIT 25`
  );

  const leadsStmt2 = env.DB.prepare(
    `SELECT id, ts, day, name, phone, carpet_type, size, items, note, page, region, city, lat, lon
       FROM leads WHERE day >= ? ORDER BY id DESC LIMIT 500`
  ).bind(since);

  const recentStmt = env.DB.prepare(
    `SELECT ts, page, region, city, device FROM views WHERE day >= ? ORDER BY id DESC LIMIT 30`
  ).bind(since);

  const [
    totals, visitorRow, leadsCount, daysRows, regions, cities, pages, devices, referrers,
    repeat, topVisitors, leads, recent
  ] = await env.DB.batch([
    totalsStmt, visitorStmt, leadsStmt, daysStmt, regionsStmt, citiesStmt, pagesStmt,
    devicesStmt, referrersStmt, repeatStmt, topVisitorsStmt, leadsStmt2, recentStmt
  ]);

  const total = totals.results?.[0] || { views: 0, sessions: 0, visitors: 0 };
  const vis = visitorRow.results?.[0] || {};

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
    hosts.set(key, (hosts.get(key) || 0) + row.views);
  }
  const referrerList = [...hosts.entries()]
    .map(([name, views]) => ({ name, views }))
    .sort((a, b) => b.views - a.views)
    .slice(0, 10);

  const repeatMap = {};
  for (const row of repeat.results || []) repeatMap[row.bucket] = row.n;

  return {
    days: windowDays,
    since,
    totals: {
      views: total.views || 0,
      sessions: total.sessions || 0,
      visitors: total.visitors || 0,
      leads: leadsCount.results?.[0]?.n || 0,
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
    regions: regions.results || [],
    cities: cities.results || [],
    pages: pages.results || [],
    devices: devices.results || [],
    referrers: referrerList,
    topVisitors: topVisitors.results || [],
    leads: leads.results || [],
    recent: recent.results || []
  };
}

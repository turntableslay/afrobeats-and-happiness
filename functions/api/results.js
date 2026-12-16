// Cloudflare Pages Function: GET /api/results  (admin only)
// Header: Authorization: Bearer <ADMIN_TOKEN>   (set ADMIN_TOKEN as an encrypted environment variable, 24+ characters)
//   /api/results                       -> JSON summary (list size, signups by city, SMS opt-ins, birthdays, sources, referrers, landing pages + ads)
//   /api/results?format=csv            -> every signup as CSV (HubSpot / Airtable / email or SMS platform import)
//   /api/results?format=csv&type=inquiries -> every section & birthday request as CSV

const json = (body, status = 200) =>
  new Response(JSON.stringify(body, null, 2), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

const SIGNUP_COLS = ['created_at', 'updated_at', 'email', 'first_name', 'phone', 'sms_opt_in', 'sms_opt_in_at', 'city', 'write_in', 'birthday_month',
  'heard', 'signups_count', 'code', 'ref_by', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'fbclid', 'landing', 'geo_country', 'geo_region'];
const INQUIRY_COLS = ['created_at', 'name', 'email', 'phone', 'occasion', 'group_size', 'preferred_date', 'notes', 'utm_source', 'utm_campaign'];

function authorized(request, env) {
  const h = request.headers.get('authorization') || '';
  return env.ADMIN_TOKEN && env.ADMIN_TOKEN.length >= 24 && h === `Bearer ${env.ADMIN_TOKEN}`;
}
function toCsv(cols, rows) {
  const esc = (v) => {
    let s = v == null ? '' : String(v);
    if (/^[=+\-@]/.test(s)) s = "'" + s; // guard against spreadsheet formula injection
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n');
}

export async function onRequestGet({ request, env }) {
  if (!authorized(request, env)) return json({ error: 'Unauthorized' }, 401);
  const url = new URL(request.url);

  if (url.searchParams.get('format') === 'csv') {
    const inquiries = url.searchParams.get('type') === 'inquiries';
    const cols = inquiries ? INQUIRY_COLS : SIGNUP_COLS;
    const { results } = await env.DB.prepare(`SELECT ${cols.join(', ')} FROM ${inquiries ? 'inquiries' : 'signups'} ORDER BY created_at`).all();
    return new Response(toCsv(cols, results), { headers: {
      'content-type': 'text/csv; charset=utf-8', 'cache-control': 'no-store',
      'content-disposition': `attachment; filename="aah-${inquiries ? 'inquiries' : 'signups'}.csv"` } });
  }

  const q = (sql) => env.DB.prepare(sql);
  const [totals, last7, cities, months, heard, sources, referrers, inquiries, landings] = await Promise.all([
    q(`SELECT COUNT(*) AS signups, SUM(sms_opt_in) AS sms_opt_ins, SUM(CASE WHEN phone IS NOT NULL OR heard IS NOT NULL OR birthday_month IS NOT NULL THEN 1 ELSE 0 END) AS answered_details FROM signups`).first(),
    q(`SELECT COUNT(*) AS signups_last_7_days FROM signups WHERE created_at >= datetime('now', '-7 days')`).first(),
    q(`SELECT CASE WHEN city = 'Write-in' THEN 'Write-in: ' || COALESCE(write_in, '?') ELSE city END AS city,
         COUNT(*) AS signups, SUM(sms_opt_in) AS sms_opt_ins,
         SUM(CASE WHEN created_at >= datetime('now', '-7 days') THEN 1 ELSE 0 END) AS last_7_days,
         SUM(CASE WHEN ref_by IS NOT NULL THEN 1 ELSE 0 END) AS from_referrals
       FROM signups GROUP BY 1 ORDER BY signups DESC`).all(),
    q(`SELECT birthday_month AS month, COUNT(*) AS people FROM signups WHERE birthday_month IS NOT NULL GROUP BY 1 ORDER BY 1`).all(),
    q(`SELECT heard, COUNT(*) AS people FROM signups WHERE heard IS NOT NULL GROUP BY 1 ORDER BY 2 DESC`).all(),
    q(`SELECT COALESCE(utm_source, '(direct)') AS source, COALESCE(utm_campaign, '') AS campaign, COUNT(*) AS signups FROM signups GROUP BY 1, 2 ORDER BY 3 DESC LIMIT 25`).all(),
    q(`SELECT s.code, s.first_name, COUNT(r.id) AS referred FROM signups s JOIN signups r ON r.ref_by = s.code GROUP BY s.code ORDER BY referred DESC LIMIT 20`).all(),
    q(`SELECT occasion, COUNT(*) AS requests FROM inquiries GROUP BY 1 ORDER BY 2 DESC`).all(),
    // Signups per landing page and ad (city ad pages). Falls back to empty if the newer columns aren't there.
    q(`SELECT COALESCE(landing, '(before tracking)') AS landing, COALESCE(utm_campaign, '') AS campaign, COALESCE(utm_content, '') AS ad,
         COUNT(*) AS signups, SUM(CASE WHEN fbclid IS NOT NULL THEN 1 ELSE 0 END) AS from_meta_clicks
       FROM signups GROUP BY 1, 2, 3 ORDER BY 4 DESC LIMIT 100`).all().catch(() => ({ results: [] }))
  ]);
  return json({
    generated_at: new Date().toISOString(),
    totals: { ...totals, ...last7 },
    cities: cities.results, birthday_months: months.results, heard_about_us: heard.results,
    utm_sources: sources.results, landing_pages_and_ads: landings.results, top_referrers: referrers.results, section_and_birthday_requests: inquiries.results
  });
}

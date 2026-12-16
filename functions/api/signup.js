// Cloudflare Pages Function: POST /api/signup
// Stage "signup" adds someone to the Happy List with their city (one row per email; signing up again just refreshes it).
// Stage "details" adds the optional answers, keyed by the private token returned from stage "signup".
// Requires a D1 binding named DB (see schema.sql and README.md).

const HEARD = ['Instagram', 'TikTok', 'A friend', 'Been to a party', 'A DJ or artist', 'An ad', 'Somewhere else'];
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, max);
const randomCode = (len) => Array.from(crypto.getRandomValues(new Uint8Array(len)), (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: 'Signups are not set up yet. Please try again soon.' }, 503);
  let body;
  try { body = await request.json(); } catch { return json({ error: 'Invalid request.' }, 400); }

  // Honeypot: bots fill hidden fields. Pretend success, store nothing.
  if (clean(body.website, 200)) return json({ ok: true, token: null, code: randomCode(6) });

  if (body.stage === 'details') return saveDetails(body, env);

  const email = clean(body.email, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ error: 'Enter a valid email.' }, 400);
  if (body.ageOk !== true) return json({ error: 'Confirm you are 21 or older.' }, 400);

  const city = clean(body.city, 60);
  const writeIn = clean(body.writeIn, 60);
  if (!/^[A-Za-z][A-Za-z .,'-]{1,59}$/.test(city)) return json({ error: 'Pick your city.' }, 400);
  if (city === 'Write-in' && !/^[A-Za-z][A-Za-z .,'-]{1,59}$/.test(writeIn)) return json({ error: 'Type your city.' }, 400);

  const ref = /^[A-Z0-9]{6}$/.test(String(body.ref || '')) ? String(body.ref) : null;
  const utm = body.utm || {};
  const fbclid = clean(body.fbclid, 200) || null;
  const landing = /^[a-z0-9-]{1,40}$/.test(String(body.landing || '')) ? String(body.landing) : null;
  const base = [
    crypto.randomUUID(), randomCode(6), email, clean(body.firstName, 60) || null, ref,
    clean(utm.source, 80) || null, clean(utm.medium, 80) || null, clean(utm.campaign, 120) || null,
    request.cf?.country || null, request.cf?.regionCode || null, city, city === 'Write-in' ? writeIn : null
  ];
  const upsert = `ON CONFLICT(email) DO UPDATE SET
       first_name = COALESCE(NULLIF(excluded.first_name, ''), signups.first_name),
       city = excluded.city,
       write_in = excluded.write_in,
       signups_count = signups.signups_count + 1,
       updated_at = datetime('now')
     RETURNING token, code`;
  let row;
  try {
    // utm_content / fbclid / landing keep the FIRST ad and page that brought this person in (not overwritten on repeat signups).
    row = await env.DB.prepare(
      `INSERT INTO signups (token, code, email, first_name, age_ok, ref_by, utm_source, utm_medium, utm_campaign, geo_country, geo_region, city, write_in, utm_content, fbclid, landing)
       VALUES (?1, ?2, ?3, ?4, 1, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15) ${upsert}`
    ).bind(...base, clean(utm.content, 120) || null, fbclid, landing).first();
  } catch (err) {
    if (!/no column|has no column/i.test(String(err && err.message))) throw err;
    row = await env.DB.prepare(
      `INSERT INTO signups (token, code, email, first_name, age_ok, ref_by, utm_source, utm_medium, utm_campaign, geo_country, geo_region, city, write_in)
       VALUES (?1, ?2, ?3, ?4, 1, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12) ${upsert}`
    ).bind(...base).first();
  }

  return json({ ok: true, token: row.token, code: row.code });
}

async function saveDetails(body, env) {
  const token = clean(body.token, 64);
  if (!/^[0-9a-f-]{36}$/.test(token)) return json({ error: 'Your session expired. Please sign up again.' }, 400);
  const digits = clean(body.phone, 20).replace(/\D/g, '');
  if (digits && (digits.length < 10 || digits.length > 15)) return json({ error: 'Enter a full mobile number, or leave it blank.' }, 400);
  const smsOptIn = body.smsOptIn === true && digits.length >= 10;
  const month = Number(body.birthdayMonth);

  const res = await env.DB.prepare(
    `UPDATE signups SET
       phone = COALESCE(?2, phone),
       sms_opt_in = CASE WHEN ?3 = 1 THEN 1 ELSE sms_opt_in END,
       sms_opt_in_at = CASE WHEN ?3 = 1 THEN datetime('now') ELSE sms_opt_in_at END,
       birthday_month = ?4, heard = ?5,
       updated_at = datetime('now')
     WHERE token = ?1`
  ).bind(
    token, digits || null, smsOptIn ? 1 : 0,
    Number.isInteger(month) && month >= 1 && month <= 12 ? month : null,
    HEARD.includes(body.heard) ? body.heard : null
  ).run();

  if (!res.meta || res.meta.changes === 0) return json({ error: 'We could not find your signup. Please sign up again.' }, 404);
  return json({ ok: true });
}

export const onRequest = () => json({ error: 'Method not allowed.' }, 405);

// Cloudflare Pages Function: POST /api/inquiry — section & birthday requests.
// Optional: set NOTIFY_WEBHOOK (e.g. a Slack/Discord/Zapier webhook URL) to get pinged for each new request.

const OCCASIONS = ['Birthday', 'Section with friends', 'Bachelorette / bachelor', 'Company or group outing', 'Something else'];
const SIZES = ['2-5', '6-10', '11-20', '20+'];
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, max);

export async function onRequestPost({ request, env, waitUntil }) {
  if (!env.DB) return json({ error: 'Requests are not set up yet. Please DM us on Instagram.' }, 503);
  let b;
  try { b = await request.json(); } catch { return json({ error: 'Invalid request.' }, 400); }
  if (clean(b.website, 200)) return json({ ok: true });

  const name = clean(b.name, 80);
  const email = clean(b.email, 254).toLowerCase();
  const phone = clean(b.phone, 20).replace(/\D/g, '');
  if (name.length < 2) return json({ error: 'Add your name.' }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ error: 'Enter a valid email.' }, 400);
  if (phone.length < 10 || phone.length > 15) return json({ error: 'Add a mobile number so a host can text you.' }, 400);
  const occasion = OCCASIONS.includes(b.occasion) ? b.occasion : 'Something else';
  const size = SIZES.includes(b.groupSize) ? b.groupSize : null;
  const utm = b.utm || {};

  await env.DB.prepare(
    `INSERT INTO inquiries (name, email, phone, occasion, group_size, preferred_date, notes, utm_source, utm_campaign)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)`
  ).bind(name, email, phone, occasion, size, clean(b.date, 80) || null, clean(b.notes, 1000) || null,
    clean(utm.source, 80) || null, clean(utm.campaign, 120) || null).run();

  if (env.NOTIFY_WEBHOOK) {
    const text = `New ${occasion} request: ${name}, group ${size || '?'}, ${clean(b.date, 80) || 'no date'} · ${email} · ${phone}`;
    waitUntil(fetch(env.NOTIFY_WEBHOOK, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, content: text }) }).catch(() => {}));
  }
  return json({ ok: true });
}

export const onRequest = () => json({ error: 'Method not allowed.' }, 405);

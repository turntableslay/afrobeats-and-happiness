// Cloudflare Worker entry.
// - /api/* goes to the handlers in functions/api/ (kept Pages-compatible).
// - Everything else is served from public/ (static assets). Text files carry the token __SITE_URL__ in canonical,
//   Open Graph, sitemap, robots and structured data; it is replaced with SITE_URL (if set) or the request's origin,
//   so the same build works on workers.dev and on the custom domain.
// - With SITE_URL set (e.g. https://afrobeatsandhappiness.com), visits on *.workers.dev or www are redirected there.
// - /lander (GoDaddy's old parked page) redirects to the homepage.
// - __META_PIXEL_ID__ in pages is filled from the META_PIXEL_ID variable, so the Meta Pixel turns on without a code change.
import * as signup from '../functions/api/signup.js';
import * as inquiry from '../functions/api/inquiry.js';
import * as results from '../functions/api/results.js';

const routes = { '/api/signup': signup, '/api/inquiry': inquiry, '/api/results': results };
const TOKEN = '__SITE_URL__';
const PIXEL_TOKEN = '__META_PIXEL_ID__'; // replaced with env.META_PIXEL_ID (digits only), or blank
const TEXT = /^(text\/(html|plain|xml|css)|application\/(xml|json|manifest\+json|javascript)|image\/svg\+xml)/;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const site = (env.SITE_URL || url.origin).replace(/\/+$/, '');

    // GoDaddy's old parked page lived at /lander; send anyone with it cached or bookmarked home.
    if (/^\/lander\/?$/i.test(url.pathname)) {
      return Response.redirect(site + '/', 301);
    }

    const mod = routes[url.pathname.replace(/\/+$/, '')];
    if (mod) {
      const m = request.method.toUpperCase();
      const handler = mod['onRequest' + m.charAt(0) + m.slice(1).toLowerCase()] || mod.onRequest;
      const res = handler
        ? await handler({ request, env, params: {}, waitUntil: (p) => ctx.waitUntil(p) })
        : new Response(JSON.stringify({ error: 'Method not allowed.' }), { status: 405, headers: { 'content-type': 'application/json' } });
      const out = new Response(res.body, res);
      out.headers.set('X-Robots-Tag', 'noindex');
      return out;
    }

    // Send workers.dev and www visits to the one main address (SITE_URL).
    if (env.SITE_URL && url.origin !== site && (request.method === 'GET' || request.method === 'HEAD')) {
      return Response.redirect(site + url.pathname + url.search, 301);
    }

    const res = await env.ASSETS.fetch(request);
    const type = res.headers.get('content-type') || '';
    if (!TEXT.test(type) || res.status === 204 || res.status === 304 || request.method === 'HEAD') return res;
    const text = await res.text();
    if (!text.includes(TOKEN) && !text.includes(PIXEL_TOKEN)) return new Response(text, res);
    const pixel = /^\d{6,20}$/.test(String(env.META_PIXEL_ID || '').trim()) ? String(env.META_PIXEL_ID).trim() : '';
    const headers = new Headers(res.headers);
    headers.delete('content-length');
    headers.delete('etag');
    return new Response(text.split(TOKEN).join(site).split(PIXEL_TOKEN).join(pixel), { status: res.status, statusText: res.statusText, headers });
  }
};

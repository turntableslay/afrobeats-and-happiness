// Cloudflare Worker entry: serves the static site from public/ and routes /api/* to the handlers in functions/api/.
import * as signup from '../functions/api/signup.js';
import * as inquiry from '../functions/api/inquiry.js';
import * as results from '../functions/api/results.js';

const routes = { '/api/signup': signup, '/api/inquiry': inquiry, '/api/results': results };

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const mod = routes[url.pathname.replace(/\/+$/, '')];
    if (mod) {
      const m = request.method.toUpperCase();
      const handler = mod['onRequest' + m.charAt(0) + m.slice(1).toLowerCase()] || mod.onRequest;
      if (!handler) return new Response(JSON.stringify({ error: 'Method not allowed.' }), { status: 405, headers: { 'content-type': 'application/json' } });
      return handler({ request, env, params: {}, waitUntil: (p) => ctx.waitUntil(p) });
    }
    return env.ASSETS.fetch(request);
  }
};

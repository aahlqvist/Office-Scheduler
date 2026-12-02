/**
 * Office Scheduler: Cloudflare Worker + D1
 *
 * Routes:
 *   GET    /bookings?since=YYYY-MM-DD   list bookings from that date on
 *   POST   /bookings  {date, name}       book a seat (409 if full or name taken)
 *   DELETE /bookings/:id                 cancel a booking made by this browser,
 *                                        or any booking with a valid X-Admin-Key
 *   GET    /admin                        200 if X-Admin-Key is the admin password
 *
 * Each browser sends a random id in the X-Client header. Its SHA-256 hash is
 * stored with the bookings it makes, so only that browser can cancel them.
 * The 7-seat limit is checked inside the INSERT itself, so two people booking
 * the last seat at once can't both get it.
 */

const CAP = 7;
const ALLOWED_ORIGINS = [
  'https://aahlqvist.github.io',
  'http://localhost:8000',
  'http://127.0.0.1:8000',
];

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const cors = {
      'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
      'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, X-Client, X-Admin-Key',
      'Access-Control-Max-Age': '86400',
      'Vary': 'Origin',
    };
    const json = (body, status = 200) =>
      new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });

    const url = new URL(request.url);
    const client = request.headers.get('X-Client') || '';
    const owner = /^[\w-]{16,64}$/.test(client) ? await sha256(client) : null;
    // Admin: the X-Admin-Key header must match the ADMIN_KEY secret
    // (set with `wrangler secret put ADMIN_KEY`, at least 12 characters).
    const adminKey = request.headers.get('X-Admin-Key') || '';
    const isAdmin = !!adminKey && typeof env.ADMIN_KEY === 'string' && env.ADMIN_KEY.length >= 12
      && await sameSecret(adminKey, env.ADMIN_KEY);

    try {
      // ── admin check ──────────────────────────────────────────────────────
      if (url.pathname === '/admin' && request.method === 'GET') {
        return isAdmin ? json({ admin: true }) : json({ error: 'Wrong admin password.' }, 401);
      }

      // ── list ─────────────────────────────────────────────────────────────
      if (url.pathname === '/bookings' && request.method === 'GET') {
        const since = url.searchParams.get('since') || '';
        if (!isDate(since)) return json({ error: 'since must be YYYY-MM-DD' }, 400);
        const { results } = await env.DB
          .prepare('SELECT id, date, name, owner FROM bookings WHERE date >= ? ORDER BY date, created')
          .bind(since).all();
        return json(results.map(r => ({ id: r.id, date: r.date, name: r.name, mine: !!owner && r.owner === owner })));
      }

      // ── book ─────────────────────────────────────────────────────────────
      if (url.pathname === '/bookings' && request.method === 'POST') {
        if (!owner) return json({ error: 'Missing client id.' }, 400);
        let body;
        try { body = await request.json(); } catch { return json({ error: 'Body must be JSON.' }, 400); }
        const date = String(body.date || '');
        const name = String(body.name || '').trim().replace(/\s+/g, ' ').slice(0, 60);
        if (!isDate(date)) return json({ error: 'Invalid date.' }, 400);
        if (!name) return json({ error: 'Enter a name.' }, 400);
        if (date < daysFromToday(-1)) return json({ error: 'That day has passed.' }, 400);
        if (date > daysFromToday(366)) return json({ error: 'You can book up to a year ahead.' }, 400);

        const id = crypto.randomUUID();
        let res;
        try {
          res = await env.DB.prepare(
            `INSERT INTO bookings (id, date, name, name_key, owner, created)
             SELECT ?1, ?2, ?3, ?4, ?5, ?6
             WHERE (SELECT COUNT(*) FROM bookings WHERE date = ?2) < ${CAP}`
          ).bind(id, date, name, name.toLowerCase(), owner, new Date().toISOString()).run();
        } catch (e) {
          if (String(e).includes('UNIQUE')) return json({ error: `${name} is already booked that day.` }, 409);
          throw e;
        }
        if (!res.meta.changes) return json({ error: 'Sorry, that day just filled up.' }, 409);
        return json({ id, date, name, mine: true }, 201);
      }

      // ── cancel ───────────────────────────────────────────────────────────
      const m = url.pathname.match(/^\/bookings\/([0-9a-f-]{36})$/);
      if (m && request.method === 'DELETE') {
        if (isAdmin) {
          const res = await env.DB.prepare('DELETE FROM bookings WHERE id = ?').bind(m[1]).run();
          if (!res.meta.changes) return json({ error: 'Booking not found.' }, 404);
          return json({ ok: true });
        }
        if (adminKey) return json({ error: 'Wrong admin password.' }, 401);
        if (!owner) return json({ error: 'Missing client id.' }, 400);
        const res = await env.DB.prepare('DELETE FROM bookings WHERE id = ? AND owner = ?').bind(m[1], owner).run();
        if (!res.meta.changes) return json({ error: 'Booking not found, or it was made from another browser.' }, 404);
        return json({ ok: true });
      }

      return json({ error: 'Not found.' }, 404);
    } catch (e) {
      return json({ error: 'Server error.' }, 500);
    }
  },
};

const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s);

function daysFromToday(n) {
  const d = new Date(Date.now() + n * 86400000);
  return d.toISOString().slice(0, 10);
}

// Compare two secrets without leaking how much of them matched: hash both to
// the same length, then compare every byte.
async function sameSecret(a, b) {
  const [x, y] = await Promise.all([sha256(a), sha256(b)]);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}

async function sha256(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

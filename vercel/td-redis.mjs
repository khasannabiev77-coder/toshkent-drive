// Toshkent Drive server logic for Vercel, on a Redis database (Upstash, added from the Vercel Marketplace).
// Same API and answers as the Netlify version (netlify/td-core.mjs), stored as Redis sets and sorted sets:
//   td:d:<day>:<event>  set of device ids that did <event> that day (Tashkent date), kept 40 days
//   td:lb:<board>       sorted set device → best score;  td:lbn:<board>  hash device → name
import { EVENTS, BOARDS, cleanName, statsPage } from '../netlify/td-core.mjs';
export { statsPage };
const DEV = /^[a-f0-9]{16,32}$/, KEEP = 40 * 86400;
const day = (t = Date.now()) => new Date(t + 5 * 3600e3).toISOString().slice(0, 10);
export const json = (o, status = 200, cache = 'no-store') => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cache } });

// one round trip: [[cmd, ...args], ...] → results (Upstash REST "pipeline")
export function upstash(env = process.env) {
  const url = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL, token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return async cmds => {
    const r = await fetch(url.replace(/\/$/, '') + '/pipeline', { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify(cmds) });
    if (!r.ok) throw new Error('redis http ' + r.status);
    return (await r.json()).map(x => { if (x.error) throw new Error(x.error); return x.result; });
  };
}

// at most 60 writes a minute from one address (the Netlify site had the same limit)
export async function limited(redis, ip) {
  const k = `td:rl:${String(ip || 'x').slice(0, 64)}:${Math.floor(Date.now() / 60e3)}`;
  const [n] = await redis([['INCR', k], ['EXPIRE', k, 120]]);
  return n > 60;
}

export async function hit(redis, body) {
  const d = String(body && body.d || ''), e = String(body && body.e || '');
  if (!DEV.test(d) || !EVENTS.includes(e)) return json({ ok: false }, 400);
  const k = `td:d:${day()}:${e}`;
  await redis([['SADD', k, d], ['EXPIRE', k, KEEP]]);
  return json({ ok: true });
}

export async function stats(redis, days = 14) {
  const ds = [...Array(days)].map((_, i) => day(Date.now() - i * 86400e3));
  const n = await redis(ds.flatMap(k => EVENTS.map(e => ['SCARD', `td:d:${k}:${e}`])));
  return ds.map((k, i) => ({ day: k, ...Object.fromEntries(EVENTS.map((e, j) => [e, Number(n[i * EVENTS.length + j]) || 0])) }));
}

export async function submit(redis, body) {
  const b = String(body && body.b || ''), d = String(body && body.d || ''), n = cleanName(body && body.n), v = Number(body && body.v);
  if (!BOARDS[b] || !DEV.test(d) || !n || !Number.isFinite(v) || v <= 0 || v > BOARDS[b].max) return json({ ok: false }, 400);
  // GT: the stored score only ever goes up; the name always follows the latest submit
  await redis([['ZADD', `td:lb:${b}`, 'GT', Math.round(v), d], ['HSET', `td:lbn:${b}`, d, n]]);
  return json({ ok: true });
}

export async function top(redis, b, limit = 20) {
  if (!BOARDS[b]) return json({ ok: false }, 400);
  const [z] = await redis([['ZRANGE', `td:lb:${b}`, 0, limit - 1, 'REV', 'WITHSCORES']]);
  const ids = [], vs = [];
  for (let i = 0; i + 1 < (z || []).length; i += 2) { ids.push(z[i]); vs.push(Number(z[i + 1])); }
  const names = ids.length ? (await redis([['HMGET', `td:lbn:${b}`, ...ids]]))[0] : [];
  const rows = ids.map((d, i) => ({ v: vs[i], n: names[i] || '', me: d.slice(0, 6) }));
  // the CDN keeps the list for 30 s, so a busy moment costs one database read, not one per player
  return json({ ok: true, b, rows }, 200, 'public, max-age=30, s-maxage=30');
}

export const ipOf = req => (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || req.headers.get('x-real-ip') || '';
export const noStore = () => json({ ok: false, error: 'storage not connected' }, 503);

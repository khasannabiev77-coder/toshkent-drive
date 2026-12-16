// GET /api/lb?b=drift|earned — top 20;  POST /api/lb {b, d, n, v} — submit a score
import { upstash, limited, submit, top, ipOf, json, noStore } from '../vercel/td-redis.mjs';
export async function GET(req) {
  const redis = upstash(); if (!redis) return noStore();
  try { return await top(redis, new URL(req.url).searchParams.get('b') || ''); }
  catch (err) { console.error(err); return json({ ok: false }, 500); }
}
export async function POST(req) {
  const redis = upstash(); if (!redis) return noStore();
  try {
    if (await limited(redis, ipOf(req))) return json({ ok: false }, 429);
    return await submit(redis, await req.json().catch(() => null));
  } catch (err) { console.error(err); return json({ ok: false }, 500); }
}

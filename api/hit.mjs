// POST /api/hit — anonymous usage event (open, play, install, bonus, promo)
import { upstash, limited, hit, ipOf, json, noStore } from '../vercel/td-redis.mjs';
export async function POST(req) {
  const redis = upstash(); if (!redis) return noStore();
  try {
    if (await limited(redis, ipOf(req))) return json({ ok: false }, 429);
    return await hit(redis, await req.json().catch(() => null));
  } catch (err) { console.error(err); return json({ ok: false }, 500); }
}

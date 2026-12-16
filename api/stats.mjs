// GET /stats (rewritten here by vercel.json) — daily usage table
import { upstash, stats, statsPage } from '../vercel/td-redis.mjs';
const html = (body, status = 200) => new Response(body, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
export async function GET() {
  const redis = upstash();
  if (!redis) return html('<!doctype html><meta charset="utf-8"><title>Toshkent Drive</title><p style="font:16px system-ui;padding:20px">Statistika bazasi ulanmagan: Vercel → Storage → Upstash Redis ni shu loyihaga ulang va qayta deploy qiling.</p>', 503);
  try { return html(statsPage(await stats(redis))); }
  catch (err) { console.error(err); return html('Xato', 500); }
}

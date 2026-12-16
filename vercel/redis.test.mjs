// Offline check of vercel/td-redis.mjs with a tiny in-memory Redis:  node vercel/redis.test.mjs
import * as R from './td-redis.mjs';
const db = new Map();
const S = k => db.get(k) || (db.set(k, new Map()), db.get(k));
const redis = async cmds => cmds.map(([c, k, ...a]) => {
  switch (c) {
    case 'SADD': S(k).set(a[0], 1); return 1;
    case 'SCARD': return db.has(k) ? db.get(k).size : 0;
    case 'EXPIRE': return 1;
    case 'INCR': { const m = S(k), v = (m.get('n') || 0) + 1; m.set('n', v); return v; }
    case 'ZADD': { const [gt, sc, mem] = a; if (gt !== 'GT') throw new Error('GT expected'); const m = S(k), o = m.get(mem); if (o === undefined || sc > o) m.set(mem, sc); return 1; }
    case 'HSET': S(k).set(a[0], a[1]); return 1;
    case 'HMGET': return a.map(f => db.has(k) && db.get(k).has(f) ? db.get(k).get(f) : null);
    case 'ZRANGE': { const [s, e, rev, ws] = a; if (rev !== 'REV' || ws !== 'WITHSCORES') throw new Error('REV WITHSCORES expected');
      return [...(db.get(k) || new Map())].sort((p, q) => q[1] - p[1]).slice(s, e + 1).flatMap(([m, v]) => [m, String(v)]); }
    default: throw new Error('unknown ' + c);
  } });
const j = async r => ({ s: r.status, b: await r.json(), c: r.headers.get('cache-control') });
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const d1 = 'a'.repeat(16), d2 = 'b'.repeat(16), d3 = 'c'.repeat(16);
ok((await j(await R.hit(redis, { d: d1, e: 'open' }))).s === 200, 'hit accepted');
await R.hit(redis, { d: d1, e: 'open' }); await R.hit(redis, { d: d2, e: 'play' });
ok((await j(await R.hit(redis, { d: 'x', e: 'open' }))).s === 400, 'bad device rejected');
ok((await j(await R.hit(redis, { d: d1, e: 'hack' }))).s === 400, 'unknown event rejected');
const today = (await R.stats(redis, 1))[0];
ok(today.open === 1 && today.play === 1 && today.install === 0, 'stats count unique devices per day');
await R.submit(redis, { b: 'drift', d: d1, n: 'Sardor', v: 3200 });
await R.submit(redis, { b: 'drift', d: d2, n: 'Ali <b>', v: 5100 });
await R.submit(redis, { b: 'drift', d: d1, n: 'Sardor', v: 2000 });
await R.submit(redis, { b: 'drift', d: d1, n: 'Sardor', v: 6000 });
await R.submit(redis, { b: 'drift', d: d3, n: 'Олим', v: 4000 });
const t = await j(await R.top(redis, 'drift'));
ok(t.b.rows.map(r => r.v).join() === '6000,5100,4000', 'ranked best-first, one row per device');
ok(t.b.rows[1].n === 'Ali b' && t.b.rows[2].n === 'Олим' && t.b.rows[0].me === 'aaaaaa', 'names cleaned, Cyrillic kept, short device id');
ok(/s-maxage=30/.test(t.c), 'leaderboard cached at the CDN for 30 s');
ok((await j(await R.top(redis, 'earned'))).b.rows.length === 0, 'empty board');
ok((await j(await R.top(redis, 'nope'))).s === 400, 'unknown board rejected');
ok((await j(await R.submit(redis, { b: 'drift', d: d1, n: '', v: 5 }))).s === 400, 'empty name rejected');
ok((await j(await R.submit(redis, { b: 'earned', d: d1, n: 'a', v: 2e9 }))).s === 400, 'impossible score rejected');
let lim = false; for (let i = 0; i < 61; i++) lim = await R.limited(redis, '1.2.3.4');
ok(lim && !(await R.limited(redis, '5.6.7.8')), '61st write in a minute from one address is refused');
ok(R.statsPage(await R.stats(redis, 2)).includes('<table>'), 'stats page renders');
ok(R.upstash({}) === null && typeof R.upstash({ KV_REST_API_URL: 'https://x', KV_REST_API_TOKEN: 't' }) === 'function', 'storage found from Vercel env names');
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);

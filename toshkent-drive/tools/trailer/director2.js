// Renders the themed ad shots (shots2.js). dom:true shots are screenshots of the whole page, so the HUD, phone,
// map, subtitles and salon UI appear exactly as players see them; the desktop key-hint button row is hidden.
//   node director2.js <gameRoot> <outDir> <port> <W> <H> shot1,shot2,...      (PREVIEW=1 → 3 frames per shot)
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const [ROOT, OUT, PORT, W, H, LIST] = process.argv.slice(2);
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const p = path.join(ROOT, u.replace(/^\/+/, '') || 'index.html');
  fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': p.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream' }); r.end(d); }); });
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  await new Promise(r => srv.listen(+PORT, r));
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', protocolTimeout: 1800000,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const name of LIST.split(',')) {
    if (!process.env.PREVIEW && fs.existsSync(path.join(OUT, name, 'audio.json'))) { console.log(name, 'already rendered'); continue; }
    const pg = await b.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
    await pg.setViewport({ width: +W, height: +H, deviceScaleFactor: 1 });
    await pg.evaluateOnNewDocument(() => { window.__TD_TEST = 1; window.__TD_ANIM = 1; window.requestAnimationFrame = () => 0;
      try { localStorage.clear(); localStorage.setItem('toshkent-drive-v1', JSON.stringify({ gfx: 'pc', gfxAuto: false, sound: false, sub: { on: true, size: 1.1, bg: .6, cyr: false } })); } catch (e) {} });
    await pg.goto(`http://localhost:${PORT}/index.html`, { waitUntil: 'load', timeout: 180000 }); await sleep(1500);
    await pg.addStyleTag({ content: '#actions,#fps,.toast.dev{display:none!important}' });
    await pg.evaluate(() => document.getElementById('play').click()); await sleep(300);
    await pg.addScriptTag({ content: fs.readFileSync(path.join(__dirname, 'shots2.js'), 'utf8') });
    await pg.evaluate(n => SHOTS[n].init(), name);
    for (let i = 0; i < 1200; i++) { if (await pg.evaluate(n => SHOTS.ready(n), name)) break; await sleep(1000); }
    await pg.evaluate(n => SHOTS.after(n), name); await sleep(400);
    const n = await pg.evaluate(nm => Math.round(SHOTS[nm].len * 24), name), dom = await pg.evaluate(nm => !!SHOTS[nm].dom, name), audio = [];
    const PV = process.env.PREVIEW ? [0, Math.floor(n / 2), n - 1] : null;
    fs.mkdirSync(path.join(OUT, name), { recursive: true });
    const t0 = Date.now(), file = i => path.join(OUT, name, String(i).padStart(4, '0') + '.jpg');
    for (let i = 0; i < n; i += dom ? 1 : 4) {
      const cnt = dom ? 1 : Math.min(4, n - i);
      const res = await pg.evaluate((nm, i0, cnt, n, pv) => { const out = []; for (let i = i0; i < i0 + cnt; i++) out.push(SHOTS.frame(nm, i, n, !pv || pv.includes(i))); return out; }, name, i, cnt, n, PV);
      res.forEach((r, k) => { audio.push(r.a); if (r.img) fs.writeFileSync(file(i + k), Buffer.from(r.img.split(',')[1], 'base64')); });
      if (dom && (!PV || PV.includes(i))) await pg.screenshot({ path: file(i), type: 'jpeg', quality: 92 });
      await sleep(dom ? 10 : 30);
    }
    fs.writeFileSync(path.join(OUT, name, 'audio.json'), JSON.stringify(audio));
    console.log(name, n, 'frames', ((Date.now() - t0) / 1000).toFixed(0) + 's', 'errors', errs.slice(0, 3).map(e => e.slice(0, 120)));
    await pg.close();
  }
  await b.close(); srv.close(); process.exit(0);
})();

// Renders trailer shots from the real game, frame by frame (fixed 1/24 s game time per frame), plus per-frame audio data.
//   node director.js <gameRoot> <outDir> <port> <W> <H> shot1,shot2,...
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const [ROOT, OUT, PORT, W, H, LIST] = process.argv.slice(2);
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const p = path.join(ROOT, u.replace(/^\/+/, '') || 'index.html');
  fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': p.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream' }); r.end(d); }); });
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  await new Promise(r => srv.listen(+PORT, r));
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', protocolTimeout: 600000,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const shots = LIST.split(',');
  for (const name of shots) {
    const pg = await b.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error' && !/404|Failed to load/.test(m.text())) errs.push(m.text()); });
    await pg.setViewport({ width: +W, height: +H, deviceScaleFactor: 1 });
    await pg.evaluateOnNewDocument(() => { window.__TD_TEST = 1; window.__TD_ANIM = 1; window.__raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = () => 0;
      try { localStorage.clear(); localStorage.setItem('toshkent-drive-v1', JSON.stringify({ gfx: 'pc', gfxAuto: false, sound: false, sub: { on: false, size: 1, bg: .6, cyr: false } })); } catch (e) {} });
    await pg.goto(`http://localhost:${PORT}/index.html`, { waitUntil: 'load', timeout: 180000 }); await sleep(1500);
    await pg.evaluate(() => document.getElementById('play').click()); await sleep(300);
    await pg.addScriptTag({ content: fs.readFileSync(path.join(__dirname, 'shots.js'), 'utf8') });
    // set up the shot, then wait for the 3D models it needs
    const need = await pg.evaluate(n => SHOTS[n].init(), name);
    for (let i = 0; i < 240; i++) { const ok = await pg.evaluate(n => SHOTS.ready(n), name); if (ok) break; await sleep(1000); }
    await pg.evaluate(n => SHOTS.after(n), name);
    const n = await pg.evaluate(nm => Math.round(SHOTS[nm].len * 24), name), audio = [];
    fs.mkdirSync(path.join(OUT, name), { recursive: true });
    const t0 = Date.now();
    for (let i = 0; i < n; i += 4) {
      const PV = process.env.PREVIEW ? [0, Math.floor(n / 2), n - 1] : null;
      const res = await pg.evaluate((nm, i0, n, pv) => { const out = []; for (let i = i0; i < Math.min(n, i0 + 4); i++) out.push(SHOTS.frame(nm, i, n, !pv || pv.includes(i))); return out; }, name, i, n, PV);
      res.forEach((r, k) => { if (r.img) fs.writeFileSync(path.join(OUT, name, String(i + k).padStart(4, '0') + '.jpg'), Buffer.from(r.img.split(',')[1], 'base64')); audio.push(r.a); });
      await sleep(30); // let model downloads and texture uploads progress
    }
    fs.writeFileSync(path.join(OUT, name, 'audio.json'), JSON.stringify(audio));
    console.log(name, n, 'frames', ((Date.now() - t0) / 1000).toFixed(0) + 's', 'errors', errs.slice(0, 4));
    await pg.close();
  }
  await b.close(); srv.close(); process.exit(0);
})();

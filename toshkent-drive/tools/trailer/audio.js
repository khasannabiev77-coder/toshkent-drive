// Trailer soundtrack: the game's own engine synthesis (engBuffer/engProfile) driven by the recorded per-frame rpm/throttle/slip,
// tyre and gravel noise, city/rain ambience and an original procedural score — all rendered offline in the game page.
//   node audio.js <gameRoot> <framesDir> <timeline.json> <out.wav> <port>
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const [ROOT, FR, TL, OUTW, PORT] = process.argv.slice(2);
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const p = path.join(ROOT, u.replace(/^\/+/, '') || 'index.html');
  fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': p.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream' }); r.end(d); }); });
(async () => {
  await new Promise(r => srv.listen(+PORT, r));
  const tl = JSON.parse(fs.readFileSync(TL, 'utf8'));
  tl.forEach(s => { const f = path.join(FR, s.shot, 'audio.json'); s.a = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')).slice(0, Math.round(s.len * 24)) : []; });
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', protocolTimeout: 3600000, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const pg = await b.newPage(); pg.on('pageerror', e => console.log('PE', e.message));
  await pg.evaluateOnNewDocument(() => { window.__TD_TEST = 1; window.requestAnimationFrame = () => 0; });
  await pg.goto(`http://localhost:${PORT}/index.html`, { waitUntil: 'load', timeout: 180000 });
  const b64 = await pg.evaluate(async (tl) => {
    const T = window.__td, SR = 44100, total = tl.reduce((m, s) => Math.max(m, s.t0 + s.len), 0) + .5, oac = new OfflineAudioContext(2, Math.ceil(SR * total), SR);
    const master = oac.createDynamicsCompressor(); master.threshold.value = -14; master.ratio.value = 3; master.attack.value = .01; master.release.value = .2; master.connect(oac.destination);
    const bus = g => { const n = oac.createGain(); n.gain.value = g; n.connect(master); return n; };
    const MUS = bus(.42), SFX = bus(.85), AMB = bus(.5);
    const noise = (() => { const len = SR * 2, buf = oac.createBuffer(1, len, SR), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; return buf; })();
    const brown = (() => { const len = SR * 4, buf = oac.createBuffer(1, len, SR), d = buf.getChannelData(0); let l = 0; for (let i = 0; i < len; i++) { l = (l + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.5; } return buf; })();
    const src = (buf, rate) => { const s = oac.createBufferSource(); s.buffer = buf; s.loop = true; if (rate) s.playbackRate.value = rate; return s; };
    const sp = T.CARS.find(c => c.id === 'bmw-m4-competition'), prof = (sp && T.engProfile(sp)) || { cyl: 6, un: 0, red: 7200, loud: 1.3 };
    const ebuf = T.engBuffer(oac, prof.cyl, prof.un);
    /* ---------- vehicle sound per shot, from the recorded frames ---------- */
    for (const s of tl) { if (!s.a.length) continue; const t0 = s.t0, dt = 1 / 24, A = s.a, end = t0 + s.len;
      if (!A.some(f => f.drive)) continue;
      const e1 = src(ebuf), e2 = src(ebuf), lp = oac.createBiquadFilter(), eg = oac.createGain(), lg = oac.createGain();
      lp.type = 'lowpass'; lp.Q.value = .7; e1.connect(eg); e2.connect(lg); lg.connect(eg); eg.connect(lp); lp.connect(SFX); eg.gain.value = 0; lg.gain.value = .5;
      const tn = src(noise), tb = oac.createBiquadFilter(), tg = oac.createGain(); tb.type = 'bandpass'; tb.frequency.value = 1150; tb.Q.value = 3.5; tn.connect(tb); tb.connect(tg); tg.connect(SFX); tg.gain.value = 0;
      const gn = src(noise, .7), gb = oac.createBiquadFilter(), gg = oac.createGain(); gb.type = 'bandpass'; gb.frequency.value = 480; gb.Q.value = .8; gn.connect(gb); gb.connect(gg); gg.connect(SFX); gg.gain.value = 0;
      const rn = src(brown), rl = oac.createBiquadFilter(), rg = oac.createGain(); rl.type = 'lowpass'; rl.frequency.value = 300; rn.connect(rl); rl.connect(rg); rg.connect(SFX); rg.gain.value = 0;
      let on = false, startT = -1;
      A.forEach((f, i) => { const t = t0 + i * dt; let rpm = f.rpm; const thr = f.thr;
        if (f.drive && !on) { on = true; startT = t; }
        if (!f.drive) { eg.gain.setTargetAtTime(0, t, .05); tg.gain.setTargetAtTime(0, t, .05); return; }
        const since = t - startT; if (since < .6 && s.shot === 'hero') rpm = Math.max(rpm, .55 * Math.sin(Math.min(1, since / .6) * Math.PI) + .12); // starter + flare
        const real = 850 + rpm * (prof.red - 850), rate = real / 120 * 8192 / SR;
        e1.playbackRate.setTargetAtTime(rate, t, .03); e2.playbackRate.setTargetAtTime(rate * .5, t, .03);
        lg.gain.setTargetAtTime(.5 * (1 - rpm) + .1, t, .08);
        const shift = thr && f.v > 3 && A[i - 1] && rpm < A[i - 1].rpm - .12;
        eg.gain.setTargetAtTime((.16 + rpm * .2) * (thr ? 1 : .6) * (shift ? .35 : 1) * prof.loud, t, shift ? .015 : .06);
        lp.frequency.setTargetAtTime((thr ? 1 : .7) * (600 + rpm * 2800) + thr * (900 + rpm * 3000), t, .06);
        const soft = f.surf === 'grass' || f.surf === 'dirt', k = Math.max(Math.min(1, Math.max(0, (f.slip - 2) / 6)), f.hb && f.v > 5 ? .65 : 0);
        tg.gain.setTargetAtTime(soft ? k * .12 : Math.pow(k, 1.2) * .55, t, .05); tb.frequency.setTargetAtTime(1000 + Math.min(1, f.v / 30) * 400 + k * 200, t, .1);
        gg.gain.setTargetAtTime(soft ? Math.min(.3, f.v * .012 + f.slip * .02) : 0, t, .1);
        rg.gain.setTargetAtTime(Math.min(.25, f.v * .007), t, .2); });
      for (const n of [e1, e2, tn, gn, rn]) { n.start(t0); n.stop(end + .3); }
      for (const g of [eg, tg, gg, rg]) g.gain.setTargetAtTime(0, end - .05, .04); }
    /* ---------- city ambience, passing traffic, rain ---------- */
    { const a = src(brown), l = oac.createBiquadFilter(), g = oac.createGain(); l.type = 'lowpass'; l.frequency.value = 520; a.connect(l); l.connect(g); g.connect(AMB); g.gain.value = .32; a.start(0); a.stop(total);
      for (let t = 1; t < total - 2; t += 1.6 + Math.random() * 2.2) { const n = src(noise), bp = oac.createBiquadFilter(), gg = oac.createGain(); bp.type = 'bandpass'; bp.Q.value = 2; n.connect(bp); bp.connect(gg); gg.connect(AMB);
        const d = 1.6 + Math.random(); bp.frequency.setValueAtTime(420, t); bp.frequency.linearRampToValueAtTime(900, t + d / 2); bp.frequency.linearRampToValueAtTime(380, t + d);
        gg.gain.setValueAtTime(0, t); gg.gain.linearRampToValueAtTime(.09 + Math.random() * .05, t + d / 2); gg.gain.linearRampToValueAtTime(0, t + d); n.start(t); n.stop(t + d + .1); }
      for (const s of tl) if (s.a.some(f => f.rain > .2)) { const n = src(noise), hp = oac.createBiquadFilter(), lp2 = oac.createBiquadFilter(), g2 = oac.createGain(); hp.type = 'highpass'; hp.frequency.value = 900; lp2.type = 'lowpass'; lp2.frequency.value = 7000;
        n.connect(hp); hp.connect(lp2); lp2.connect(g2); g2.connect(AMB); g2.gain.setValueAtTime(0, s.t0); g2.gain.linearRampToValueAtTime(.28, s.t0 + .4); g2.gain.setValueAtTime(.28, s.t0 + s.len - .3); g2.gain.linearRampToValueAtTime(0, s.t0 + s.len); n.start(s.t0); n.stop(s.t0 + s.len + .1); } }
    /* ---------- original score: A minor, 96 bpm, builds to the drift, breaks at night, swells for the end ---------- */
    const beat = 60 / 96, bar = beat * 4, at = n => tl.find(s => s.shot === n).t0, M = { kick: at('drive'), snare: at('off'), hats: at('drift'), brk: at('night'), back: at('rain'), fin: at('final') }, END = total - .5;
    const hz = n => 440 * Math.pow(2, (n - 69) / 12), CH = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]; // Am F C G
    const padF = oac.createBiquadFilter(); padF.type = 'lowpass'; padF.Q.value = .5; padF.connect(MUS); padF.frequency.setValueAtTime(500, 0); padF.frequency.linearRampToValueAtTime(2400, M.hats); padF.frequency.linearRampToValueAtTime(700, M.brk + 1); padF.frequency.linearRampToValueAtTime(3000, M.fin + 2); padF.frequency.linearRampToValueAtTime(600, END);
    for (let t = 0, c = 0; t < END; t += bar, c++) { const ch = CH[c % 4];
      for (const n of ch) for (const det of [-7, 0, 7]) { const o = oac.createOscillator(), g = oac.createGain(); o.type = 'sawtooth'; o.frequency.value = hz(n) * Math.pow(2, det / 1200); o.connect(g); g.connect(padF);
        const v = .018 * (t < 2 ? Math.max(.2, t / 2) : 1); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .4); g.gain.setValueAtTime(v, t + bar - .2); g.gain.linearRampToValueAtTime(0, t + bar + .2); o.start(t); o.stop(t + bar + .25); }
      const inBass = t >= M.kick - bar * 2 && (t < M.brk || t >= M.back);
      if (inBass) for (let k = 0; k < 8; k++) { const tt = t + k * beat / 2; if (tt > END) break; const o = oac.createOscillator(), f = oac.createBiquadFilter(), g = oac.createGain(); o.type = 'square'; o.frequency.value = hz(ch[0] - 24); f.type = 'lowpass'; f.frequency.value = 380;
        o.connect(f); f.connect(g); g.connect(MUS); g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(.13, tt + .01); g.gain.exponentialRampToValueAtTime(.001, tt + beat / 2 - .02); o.start(tt); o.stop(tt + beat / 2); } }
    const kick = (t, v) => { const o = oac.createOscillator(), g = oac.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + .12); o.connect(g); g.connect(MUS); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + .35); o.start(t); o.stop(t + .4); };
    const hit = (t, f, q, v, d) => { const n = src(noise), bp = oac.createBiquadFilter(), g = oac.createGain(); bp.type = f > 5000 ? 'highpass' : 'bandpass'; bp.frequency.value = f; bp.Q.value = q; n.connect(bp); bp.connect(g); g.connect(MUS); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); n.start(t); n.stop(t + d + .05); };
    for (let t = M.kick; t < END - .3; t += beat) if (!(t >= M.brk && t < M.back)) kick(t, .9);
    for (let t = M.snare + beat; t < END - .3; t += beat * 2) { if (t >= M.brk && t < M.back) continue; hit(t, 1700, 1.1, .32, .18); }
    for (let t = M.hats; t < M.brk; t += beat / 2) hit(t, 8000, 1, .07, .05);
    for (let t = M.back; t < END - 1; t += beat / 2) hit(t, 8000, 1, .06, .05);
    const boom = t => { const o = oac.createOscillator(), g = oac.createGain(); o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(30, t + 1.6); o.connect(g); g.connect(MUS); g.gain.setValueAtTime(.9, t); g.gain.exponentialRampToValueAtTime(.001, t + 2.4); o.start(t); o.stop(t + 2.5); hit(t, 600, .6, .35, 1.2); };
    tl.filter(s => s.impact).forEach(s => boom(s.t0 + (s.impactAt || 0)));
    { const t = M.fin - 2, n = src(noise), bp = oac.createBiquadFilter(), g = oac.createGain(); bp.type = 'bandpass'; bp.Q.value = 4; n.connect(bp); bp.connect(g); g.connect(MUS); bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(5000, t + 2); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.22, t + 1.95); g.gain.linearRampToValueAtTime(0, t + 2.05); n.start(t); n.stop(t + 2.1); }
    for (const g of [MUS, SFX, AMB]) { const v = g.gain.value; g.gain.setValueAtTime(0, 0); g.gain.linearRampToValueAtTime(v, .8); g.gain.setValueAtTime(v, END - 2.2); g.gain.linearRampToValueAtTime(0, END); }
    const buf = await oac.startRendering();
    const n = buf.length, ch = [buf.getChannelData(0), buf.getChannelData(1)], out = new DataView(new ArrayBuffer(44 + n * 4)); let p = 0;
    const W4 = s => { for (let i = 0; i < 4; i++) out.setUint8(p++, s.charCodeAt(i)); }, U32 = v => { out.setUint32(p, v, true); p += 4; }, U16 = v => { out.setUint16(p, v, true); p += 2; };
    W4('RIFF'); U32(36 + n * 4); W4('WAVE'); W4('fmt '); U32(16); U16(1); U16(2); U32(SR); U32(SR * 4); U16(4); U16(16); W4('data'); U32(n * 4);
    for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) { const v = Math.max(-1, Math.min(1, ch[c][i])); out.setInt16(p, v * 32767, true); p += 2; }
    let s = ''; const u8 = new Uint8Array(out.buffer); for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return btoa(s);
  }, tl.map(s => ({ shot: s.shot, t0: s.t0, len: s.len, a: s.a, impact: s.impact, impactAt: s.impactAt })));
  fs.writeFileSync(OUTW, Buffer.from(b64, 'base64')); console.log('wav', OUTW, fs.statSync(OUTW).size);
  await b.close(); srv.close(); process.exit(0);
})();

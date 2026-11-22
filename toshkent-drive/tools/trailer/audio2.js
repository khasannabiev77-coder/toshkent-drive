// Soundtracks for the themed ads: game engine synthesis per shot car, tyres, sirens, ambience + one of four original scores.
//   node audio2.js <gameRoot> <framesDir> <ad.json> <out.wav> <port>
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const [ROOT, FR, ADF, OUTW, PORT] = process.argv.slice(2);
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const p = path.join(ROOT, u.replace(/^\/+/, '') || 'index.html');
  fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': p.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream' }); r.end(d); }); });
(async () => {
  await new Promise(r => srv.listen(+PORT, r));
  const AD = JSON.parse(fs.readFileSync(ADF, 'utf8'));
  AD.shots.forEach(s => { const f = path.join(FR, s.shot, 'audio.json'); s.a = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')).slice(0, Math.round(s.len * 24)) : []; });
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', protocolTimeout: 3600000, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const pg = await b.newPage(); pg.on('pageerror', e => console.log('PE', e.message));
  await pg.evaluateOnNewDocument(() => { window.__TD_TEST = 1; window.requestAnimationFrame = () => 0; });
  await pg.goto(`http://localhost:${PORT}/index.html`, { waitUntil: 'load', timeout: 180000 });
  const b64 = await pg.evaluate(async (AD) => {
    const T = window.__td, SR = 44100, tl = AD.shots, total = tl.reduce((m, s) => Math.max(m, s.t0 + s.len), 0) + .5, END = total - .5, oac = new OfflineAudioContext(2, Math.ceil(SR * total), SR);
    const master = oac.createDynamicsCompressor(); master.threshold.value = -14; master.ratio.value = 3.5; master.attack.value = .008; master.release.value = .2; master.connect(oac.destination);
    const bus = g => { const n = oac.createGain(); n.gain.value = g; n.connect(master); return n; };
    const MUS = bus(.46), SFX = bus(.7), AMB = bus(.45);
    const mk = (len, f) => { const buf = oac.createBuffer(1, SR * len, SR), d = buf.getChannelData(0); f(d); return buf; };
    const noise = mk(2, d => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; });
    const brown = mk(4, d => { let l = 0; for (let i = 0; i < d.length; i++) { l = (l + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.5; } });
    const src = (buf, rate) => { const s = oac.createBufferSource(); s.buffer = buf; s.loop = true; if (rate) s.playbackRate.value = rate; return s; };
    const osc = (type, f, t, d, g, dest, f2) => { const o = oac.createOscillator(), a = oac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d * .8); o.connect(a); a.connect(dest); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .006); a.gain.exponentialRampToValueAtTime(.0008, t + d); o.start(t); o.stop(t + d + .02); return o; };
    const nz = (t, d, g, type, f, q, dest) => { const n = src(noise), fl = oac.createBiquadFilter(), a = oac.createGain(); fl.type = type; fl.frequency.value = f; fl.Q.value = q || 1; n.connect(fl); fl.connect(a); a.connect(dest || MUS); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0008, t + d); n.start(t); n.stop(t + d + .02); };
    const hz = n => 440 * Math.pow(2, (n - 69) / 12);
    /* ---------- vehicles: the game's engine synthesis for each shot's car ---------- */
    const bufs = {};
    for (const s of tl) { if (!s.a.some(f => f.drive)) continue; const sp = T.CARS.find(c => c.id === (s.car || 'bmw-m4-competition')), prof = (sp && T.engProfile(sp)) || { cyl: 4, un: 0, red: 6500, loud: 1 };
      const key = prof.cyl + '/' + prof.un, eb = bufs[key] || (bufs[key] = T.engBuffer(oac, prof.cyl, prof.un)), t0 = s.t0, end = t0 + s.len, A = s.a;
      const e1 = src(eb), e2 = src(eb), lp = oac.createBiquadFilter(), eg = oac.createGain(), lg = oac.createGain(); lp.type = 'lowpass'; e1.connect(eg); e2.connect(lg); lg.connect(eg); eg.connect(lp); lp.connect(SFX); eg.gain.value = 0;
      const tn = src(noise), tb = oac.createBiquadFilter(), tg = oac.createGain(); tb.type = 'bandpass'; tb.frequency.value = 1150; tb.Q.value = 3.5; tn.connect(tb); tb.connect(tg); tg.connect(SFX); tg.gain.value = 0;
      const gn = src(noise, .7), gb = oac.createBiquadFilter(), gg = oac.createGain(); gb.type = 'bandpass'; gb.frequency.value = 480; gn.connect(gb); gb.connect(gg); gg.connect(SFX); gg.gain.value = 0;
      A.forEach((f, i) => { const t = t0 + i / 24; if (!f.drive) { eg.gain.setTargetAtTime(0, t, .05); tg.gain.setTargetAtTime(0, t, .05); gg.gain.setTargetAtTime(0, t, .05); return; }
        const rpm = f.rpm, thr = f.thr, rate = (850 + rpm * (prof.red - 850)) / 120 * 8192 / SR; e1.playbackRate.setTargetAtTime(rate, t, .03); e2.playbackRate.setTargetAtTime(rate * .5, t, .03); lg.gain.setTargetAtTime(.5 * (1 - rpm) + .1, t, .08);
        const shift = thr && f.v > 3 && A[i - 1] && rpm < A[i - 1].rpm - .12; eg.gain.setTargetAtTime((.15 + rpm * .19) * (thr ? 1 : .6) * (shift ? .35 : 1) * prof.loud, t, shift ? .015 : .06);
        lp.frequency.setTargetAtTime((thr ? 1 : .7) * (600 + rpm * 2800) + thr * (900 + rpm * 3000), t, .06);
        const soft = f.surf === 'grass' || f.surf === 'dirt', k = Math.max(Math.min(1, Math.max(0, (f.slip - 2) / 6)), f.hb && f.v > 5 ? .65 : 0);
        tg.gain.setTargetAtTime(soft ? k * .12 : Math.pow(k, 1.2) * .5, t, .05); gg.gain.setTargetAtTime(soft ? Math.min(.28, f.v * .012 + f.slip * .02) : 0, t, .1); });
      for (const n of [e1, e2, tn, gn]) { n.start(t0); n.stop(end + .3); } for (const g of [eg, tg, gg]) g.gain.setTargetAtTime(0, end - .05, .04); }
    /* ---------- sirens while police are on the chase ---------- */
    for (const s of tl) { if (!s.a.some(f => f.siren)) continue; const o = oac.createOscillator(), bp = oac.createBiquadFilter(), g = oac.createGain(); o.type = 'square'; bp.type = 'bandpass'; bp.frequency.value = 1100; bp.Q.value = .8; o.connect(bp); bp.connect(g); g.connect(SFX);
      for (let t = s.t0; t < s.t0 + s.len; t += .05) o.frequency.setValueAtTime(760 + 380 * Math.sin((t - s.t0) * Math.PI * 1.4), t);
      s.a.forEach((f, i) => g.gain.setTargetAtTime(f.siren ? .05 : 0, s.t0 + i / 24, .1)); g.gain.setValueAtTime(0, s.t0); o.start(s.t0); o.stop(s.t0 + s.len); }
    /* ---------- ambience ---------- */
    { const a = src(brown), l = oac.createBiquadFilter(), g = oac.createGain(); l.type = 'lowpass'; l.frequency.value = 520; a.connect(l); l.connect(g); g.connect(AMB); g.gain.value = .3; a.start(0); a.stop(total);
      for (const s of tl) if (s.a.some(f => f.rain > .2)) { const n = src(noise), hp = oac.createBiquadFilter(), g2 = oac.createGain(); hp.type = 'highpass'; hp.frequency.value = 900; n.connect(hp); hp.connect(g2); g2.connect(AMB); g2.gain.setValueAtTime(0, s.t0); g2.gain.linearRampToValueAtTime(.26, s.t0 + .4); g2.gain.setValueAtTime(.26, s.t0 + s.len - .3); g2.gain.linearRampToValueAtTime(0, s.t0 + s.len); n.start(s.t0); n.stop(s.t0 + s.len + .1); } }
    /* ---------- scores ---------- */
    const pad = (notes, t, d, g, cut, type) => { const f = oac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; f.connect(MUS); for (const n of notes) for (const det of [-8, 0, 8]) { const o = oac.createOscillator(), a = oac.createGain(); o.type = type || 'sawtooth'; o.frequency.value = hz(n) * Math.pow(2, det / 1200); o.connect(a); a.connect(f);
      a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + Math.min(.5, d * .3)); a.gain.setValueAtTime(g, t + d - .15); a.gain.linearRampToValueAtTime(0, t + d + .25); o.start(t); o.stop(t + d + .3); } };
    const kick = (t, g, f0, f1, d) => osc('sine', f0 || 130, t, d || .32, g || .9, MUS, f1 || 42);
    const boom = t => { osc('sine', 70, t, 2.2, .85, MUS, 28); nz(t, 1.2, .3, 'bandpass', 500, .6); };
    const style = AD.style, fin = tl[tl.length - 1].t0;
    if (style === 'cinematic') { const beat = 60 / 84, bar = beat * 4, CH = [[50, 53, 57], [46, 50, 53], [48, 52, 55], [45, 49, 52]]; // Dm Bb C A
      for (let t = 0, c = 0; t < END; t += bar, c++) { const ch = CH[c % 4]; pad(ch.map(n => n - 12), t, bar, .02, 700 + Math.min(1, t / fin) * 1400);
        if (t > bar) for (let k = 0; k < 8; k++) osc('sawtooth', hz(ch[k % 3] + 12), t + k * beat / 2, .22, .035, MUS);
        if (t > bar * 2) { for (const k of [0, 2]) { const tt = t + k * beat; osc('sine', 82, tt, .6, .8, MUS, 46); nz(tt, .25, .18, 'lowpass', 600); } if (t > fin * .45) { osc('sine', 82, t + beat * 3.5, .4, .5, MUS, 46); osc('sine', 110, t + beat * 3.75, .35, .45, MUS, 60); } } }
      boom(fin + .2); }
    if (style === 'phonk') { const beat = 60 / 140, bar = beat * 4, ROOT = [42, 42, 45, 40]; // F# F# A E (808 roots)
      for (let t = 0, c = 0; t < END; t += bar, c++) { const r = ROOT[c % 4];
        for (const k of [0, 1.5, 2.5]) { const tt = t + k * beat; if (t >= bar) kick(tt, .85, 110, 40, .25); osc('sine', hz(r), tt, k === 0 ? 1.2 : .7, t >= bar ? .5 : .25, MUS, hz(r) * .92); }
        if (t >= bar) nz(t + beat * 2, .2, .45, 'bandpass', 1800, 1.2);
        for (let k = 0; k < 16; k++) { const tt = t + k * beat / 4; if (t >= bar * 2 || k % 2 === 0) nz(tt, .04, (k % 4 === 2 ? .09 : .05), 'highpass', 8000); }
        if (c % 2 === 1) for (let k = 12; k < 16; k++) nz(t + k * beat / 4 + beat / 8, .03, .05, 'highpass', 9000);
        const mel = [r + 24, r + 27, r + 31, r + 27, r + 24, r + 22, r + 24, r + 19]; mel.forEach((n, k) => { const tt = t + k * beat / 2; osc('square', hz(n) * 2.02, tt, .12, .045, MUS); osc('square', hz(n) * 3.01, tt, .1, .03, MUS); }); }
      boom(fin + .2); }
    if (style === 'house') { const beat = 60 / 122, bar = beat * 4, CH = [[53, 57, 60, 64], [57, 60, 64, 67], [50, 53, 57, 60], [46, 50, 53, 57]]; // Fmaj7 Am7 Dm7 Bbmaj7
      for (let t = 0, c = 0; t < END; t += bar, c++) { const ch = CH[c % 4];
        for (let k = 0; k < 4; k++) { const tt = t + k * beat; kick(tt, .85, 120, 45, .28); nz(tt + beat / 2, .12, .08, 'highpass', 7000); osc('sawtooth', hz(ch[0] - 24), tt + beat / 2, .2, .12, MUS); if (k % 2) nz(tt, .18, .3, 'bandpass', 1500, 1); }
        [.5, 1.5, 2.25, 3].forEach(k => { const f = oac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2400; f.connect(MUS); ch.forEach(n => osc('sawtooth', hz(n), t + k * beat, .22, .03, f)); }); pad(ch, t, bar, .008, 1800, 'triangle'); }
      boom(fin + .2); }
    if (style === 'synthwave') { const beat = 60 / 105, bar = beat * 4, CH = [[52, 55, 59], [48, 52, 55], [55, 59, 62], [50, 54, 57]]; // Em C G D
      for (let t = 0, c = 0; t < END; t += bar, c++) { const ch = CH[c % 4]; pad(ch, t, bar, .016, 1600);
        const af = oac.createBiquadFilter(); af.type = 'lowpass'; af.Q.value = 6; af.frequency.setValueAtTime(900, t); af.frequency.linearRampToValueAtTime(2600, t + bar / 2); af.frequency.linearRampToValueAtTime(900, t + bar); af.connect(MUS);
        for (let k = 0; k < 16; k++) osc('sawtooth', hz(ch[k % 3] + (k % 6 > 2 ? 24 : 12)), t + k * beat / 4, .14, .045, af);
        for (let k = 0; k < 8; k++) osc('sawtooth', hz(ch[0] - 24), t + k * beat / 2, .2, .1, MUS);
        if (t >= bar) for (let k = 0; k < 4; k++) { kick(t + k * beat, .8, 120, 45, .3); if (k % 2) { nz(t + k * beat, .45, .32, 'bandpass', 1900, .7); osc('triangle', 190, t + k * beat, .18, .2, MUS, 120); } } }
      boom(fin + .2); }
    for (const g of [MUS, SFX, AMB]) { const v = g.gain.value; g.gain.setValueAtTime(0, 0); g.gain.linearRampToValueAtTime(v, .6); g.gain.setValueAtTime(v, END - 1.8); g.gain.linearRampToValueAtTime(0, END); }
    const buf = await oac.startRendering();
    const n = buf.length, ch = [buf.getChannelData(0), buf.getChannelData(1)], out = new DataView(new ArrayBuffer(44 + n * 4)); let p = 0;
    const W4 = s => { for (let i = 0; i < 4; i++) out.setUint8(p++, s.charCodeAt(i)); }, U32 = v => { out.setUint32(p, v, true); p += 4; }, U16 = v => { out.setUint16(p, v, true); p += 2; };
    W4('RIFF'); U32(36 + n * 4); W4('WAVE'); W4('fmt '); U32(16); U16(1); U16(2); U32(SR); U32(SR * 4); U16(4); U16(16); W4('data'); U32(n * 4);
    for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) { out.setInt16(p, Math.max(-1, Math.min(1, ch[c][i])) * 32767, true); p += 2; }
    let s = ''; const u8 = new Uint8Array(out.buffer); for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return btoa(s);
  }, { style: AD.style, shots: AD.shots.map(s => ({ shot: s.shot, t0: s.t0, len: s.len, car: s.car, a: s.a })) });
  fs.writeFileSync(OUTW, Buffer.from(b64, 'base64')); console.log('wav', OUTW, fs.statSync(OUTW).size);
  await b.close(); srv.close(); process.exit(0);
})();

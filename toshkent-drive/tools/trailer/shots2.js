// Shots for four themed ads (story, police, phone & life, cars & drift), run inside the real game page.
// dom:true shots are captured with the HUD / phone / map UI; the rest are clean 3D frames.
(function () {
  const T = window.__td, K = T.keys, V3 = THREE.Vector3, R = T.ROADS;
  const TRAFFIC_IDS = ['chevrolet-cobalt', 'chevrolet-gentra', 'chevrolet-nexia-3', 'chevrolet-spark'];
  const SH = window.SHOTS = {};
  const lerp = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
  const setTime = h => { T.V2.setTime('auto'); T.W.tod = h; T.V2.dirty = true; };
  const keysOff = () => { for (const k in K) K[k] = false; };
  function placeCar(x, z, h, v) { T.P.x = x; T.P.z = z; T.P.h = h; T.P.vx = Math.sin(h) * (v || 0); T.P.vz = Math.cos(h) * (v || 0); T.P.yawR = 0; T.P.steer = 0; if (T.P.mesh) { T.P.mesh.position.set(x, 0, z); T.P.mesh.rotation.y = h; } }
  function useCar(id, ci) { const o = T.S.owned[T.S.cur]; o.id = id; o.color = ci; T.setPlayerCar(); }
  const fwd = () => new V3(Math.sin(T.P.h), 0, Math.cos(T.P.h)), side = () => new V3(Math.cos(T.P.h), 0, -Math.sin(T.P.h));
  const carPt = (f, s, y) => new V3(T.P.x, y, T.P.z).add(fwd().multiplyScalar(f)).add(side().multiplyScalar(s));
  const heroPt = (f, s, y) => { const H = T.HERO, fx = Math.sin(H.h), fz = Math.cos(H.h); return new V3(H.x + fx * f + fz * s, y, H.z + fz * f - fx * s); };
  const C = { p: null };
  function camTo(pos, look, fov, k) { const c = T.cam; if (!C.p || k === 1) C.p = pos.clone(); else C.p.lerp(pos, k || .5); c.position.copy(C.p); c.lookAt(look); if (fov && Math.abs(c.fov - fov) > .01) { c.fov = fov; c.updateProjectionMatrix(); } C.look = look; }
  function auto(tx, tz, speed) { const d0 = Math.atan2(tx - T.P.x, tz - T.P.z) - T.P.h, d = Math.atan2(Math.sin(d0), Math.cos(d0)), v = Math.hypot(T.P.vx, T.P.vz);
    K.left = d > .05; K.right = d < -.05; K.up = v < speed; K.down = v > speed + 5; K.hb = false; }
  // follow the game's own GPS route (streets), falling back to the mission goal
  function follow(speed) { const r = T.GPS.route; let g = null; if (r && r.length) for (const p of r) if (Math.hypot(p.x - T.P.x, p.z - T.P.z) > 14) { g = p; break; } if (!g) g = T.MS.goal; if (g) auto(g.x, g.z, speed); else K.up = true; }
  // drive down a straight road for a while (police get time to arrive) before the shot starts
  function preroll(x, sec, speed) { for (let i = 0; i < sec * 48; i++) { auto(x, T.P.z + 80, speed); T.sim(1 / 48, 1); } }
  // bring the pursuing police cars into the picture (their AI then keeps chasing on its own)
  function closeIn(gap) { let k = 0; for (const a of T.AGENTS) if (a.on && a.pool === 'police') { const d = gap + k * 9, s = k % 2 ? -2.6 : 2.6; a.x = T.P.x - Math.sin(T.P.h) * d + Math.cos(T.P.h) * s; a.z = T.P.z - Math.cos(T.P.h) * d - Math.sin(T.P.h) * s; a.h = T.P.h; a.speed = Math.hypot(T.P.vx, T.P.vz) * .95; k++; } }
  function common(o) { o = o || {}; keysOff(); C.p = null; T.closePhone(); T.closeMap(); T.S.rules = false; T.S.seasonMode = 'summer'; T.applySeason(); T.setWeather(o.weather || 'clear', true); T.ENV.wet = o.wet || 0; setTime(o.tod || 17.8);
    if (T.WANT.lvl) T.clearWanted(''); if (T.MS.cur) T.failMission(''); TRAFFIC_IDS.concat(o.need || []).forEach(id => T.loadReal(id, false)); useCar(o.car || 'bmw-m4-competition', o.ci === undefined ? 6 : o.ci); T.camMode = 0; }
  SH.ready = n => { const s = SH[n], need = s.all ? Object.keys(T.REAL).filter(id => T.CARS.some(c => c.id === id)) : (s.need || []).concat(TRAFFIC_IDS.slice(0, 2)); return need.every(id => T.realTpl[id]) && T.HERO.mesh.userData.av; };
  SH.after = n => { const s = SH[n]; if (s.car !== false) useCar(s.car || 'bmw-m4-competition', s.ci === undefined ? 6 : s.ci); if (s.place) s.place(); if (T.mode === 'drive' || T.mode === 'foot') T.sim(1 / 48, 4); };
  SH.frame = (n, i, N, draw) => { const s = SH[n], u = i / Math.max(1, N - 1);
    if (s.step) s.step(u, i);
    if (T.mode === 'drive' || T.mode === 'foot') T.sim(1 / 48, 2);
    else if (T.mode === 'stage') { T.V2.tick(1 / 24); T.updateStage(1 / 24); }
    else T.V2.tick(1 / 24);
    if (s.time) s.time(u);
    if (s.cam) s.cam(u, i);
    const F = C.look || new V3(T.P.x, 0, T.P.z), off = T.sun.position.clone().sub(T.sun.target.position);
    T.sun.target.position.set(F.x, 0, F.z); T.sun.position.copy(T.sun.target.position).add(off); T.sun.target.updateMatrixWorld(); T.sky.position.copy(T.cam.position);
    if (draw !== false) { if (T.mode === 'stage') T.renderer.render(T.ST.scene, T.ST.cam); else T.renderer.render(T.scene, T.cam); }
    const lx = Math.cos(T.P.h), lz = -Math.sin(T.P.h);
    return { img: draw === false || s.dom ? null : T.renderer.domElement.toDataURL('image/jpeg', .93),
      a: { rpm: T.rpm, thr: K.up ? 1 : 0, slip: Math.abs(T.P.vx * lx + T.P.vz * lz), v: Math.hypot(T.P.vx, T.P.vz), hb: K.hb ? 1 : 0, drive: T.mode === 'drive' ? 1 : 0, rain: T.ENV.rain || 0, surf: T.surf(), wanted: T.WANT.lvl, siren: T.AGENTS.some(a => a.on && a.siren) ? 1 : 0 } }; };

  /* ================= AD 1 — HIKOYA (story missions) ================= */
  SH.m_msg = { len: 4, dom: true, init() { common({ tod: 9.6 }); }, car: false,
    place() { T.P.vx = T.P.vz = 0; if (T.mode === 'drive') T.exitCar(); const H = T.HERO; H.x = R[1] + 9; H.z = R[1] + 30; H.h = 0;
      T.sim(1 / 48, 4); T.openPhone('msgs'); },
    cam(u) { camTo(heroPt(lerp(-3.6, -3.0, u), 1.4, 1.7), heroPt(1.5, -.6, 1.35), 46, 1); } };
  SH.m_talk = { len: 5.5, dom: true, init() { common({ tod: 10.2 }); }, car: false,
    place() { T.P.vx = T.P.vz = 0; if (T.mode === 'drive') T.exitCar(); const def = T.STORY[0], p = def.at(); const H = T.HERO; H.x = p.x + 1.4; H.z = p.z + 1.4; H.h = Math.PI; T.sim(1 / 48, 2); T.startMission(def); },
    step(u, i) { if (i > 0 && i % 34 === 0 && T.DLG.cur) T.nextLine(); },
    cam(u) { camTo(heroPt(-2.8, 1.5, 1.75), heroPt(2, -.4, 1.3), 44, 1); } };
  SH.m_goto = { len: 5, dom: true, car: 'chevrolet-damas', ci: 0, need: ['chevrolet-damas'], init() { common({ tod: 10.6, car: 'chevrolet-damas', ci: 0, need: ['chevrolet-damas'] }); },
    place() { placeCar(R[2] + 4, R[3] - 40, 0, 6); const j = T.SIDE.find(q => q.id === 'deliv'); const def = j && j.make(); if (def) T.startMission(def); T.sim(1 / 48, 30); while (T.DLG.cur) T.nextLine(); },
    step() { follow(15); },
    cam(u) { camTo(carPt(-7.5, -1.2, 2.6), carPt(4, 0, 1.1), 58, .6); } };
  SH.m_race = { len: 5.5, dom: true, need: ['bmw-m4', 'chevrolet-camaro-ss'], init() { common({ tod: 21.3, need: ['bmw-m4', 'chevrolet-camaro-ss'] }); },
    place() { const def = T.STORY[1]; const p = def.at(); placeCar(p.x, p.z - 10, 0, 0); T.startMission(def); while (T.DLG.cur) T.nextLine(); for (let k = 0; k < 6 && T.MS.cur && !/race/.test(T.MS.cur.steps[T.MS.si] && T.MS.cur.steps[T.MS.si].t || ''); k++) T.nextStep(); },
    step() { follow(30); },
    cam(u) { camTo(carPt(-6.8, 1.6, 1.25), carPt(5, 0, .9), 58, .6); } };
  SH.m_chase = { len: 5, need: ['bmw-5-series'], init() { common({ tod: 16.8, need: ['bmw-5-series'] }); },
    place() { const def = T.STORY[3]; const p = def.at(); placeCar(p.x, p.z, 0, 0); T.startMission(def); while (T.DLG.cur) T.nextLine(); for (let k = 0; k < 4 && T.MS.cur && T.MS.cur.steps[T.MS.si].t !== 'chase'; k++) T.nextStep(); T.sim(1 / 48, 6); },
    step() { const a = T.AGENTS.find(q => q.on && q.kind === 'flee'); if (a) auto(a.x, a.z, 34); else K.up = true; },
    cam(u) { camTo(carPt(-6.5, -2, 1.5), carPt(9, 0, 1), 60, .6); } };
  SH.m_end = { len: 4.5, init() { common({ tod: 21.0, wet: .6 }); }, place() { placeCar(R[4] + 5, R[3] - 40, 0, 7); },
    step(u) { K.down = u > .1 && Math.hypot(T.P.vx, T.P.vz) > .4; T.ENV.wet = .6; },
    cam(u) { const e = ease(u), a = lerp(.9, 1.9, e), r = lerp(6, 9, e); camTo(carPt(Math.cos(a) * r, -Math.sin(a) * r, lerp(1, 3, e)), carPt(0, 0, 1), 45, u < .02 ? 1 : .3); } };

  /* ================= AD 2 — POLITSIYA (police) ================= */
  SH.p_jack = { len: 5, dom: true, init() { common({ tod: 15.5 }); }, car: false,
    place() { T.P.vx = T.P.vz = 0; if (T.mode === 'drive') T.exitCar(); placeCar(R[1] - 30, R[1] - 30, 0, 0);
      const t = T.TRAFFIC.find(q => !q.gone && q.mesh.visible); SH.p_jack.t = t; t.axis = 'z'; t.road = R[4]; t.lat = 4; t.pos = R[2] + 20; t.speed = 0; t.cruise = 0; t.dir = 1;
      const H = T.HERO; H.x = R[4] + 4 + 3.2; H.z = R[2] + 20 - 1.5; H.h = -Math.PI / 2; T.sim(1 / 48, 4); },
    step(u, i) { const t = SH.p_jack.t; if (T.mode === 'foot' && !T.TRANS.on && i < 40) { t.speed = 0; t.cruise = 0; } if (i === 8 && T.mode === 'foot') T.toggleVehicle(); if (T.mode === 'drive') K.up = true; },
    cam(u) { const H = T.HERO, x = T.mode === 'drive' ? T.P.x : H.x, z = T.mode === 'drive' ? T.P.z : H.z; camTo(new V3(R[4] + 15, 2.3, R[2] + 8 + u * 6), new V3(x, 1.1, z), 46, .4); } };
  SH.p_chase = { len: 6, dom: true, init() { common({ tod: 16.2 }); }, place() { placeCar(R[4] + 4, R[0] + 60, 0, 20); T.setWanted(3); preroll(R[4] + 4, 9, 24); closeIn(14); },
    step() { auto(R[4] + 4, T.P.z + 80, 26); },
    cam(u) { camTo(carPt(lerp(10, 7, u), -3.4, 1.5), carPt(-12, 0, 1), 54, .55); } };
  SH.p_stars = { len: 4, dom: true, init() { common({ tod: 16.6 }); }, place() { placeCar(R[3] + 5, R[0] + 60, 0, 16); T.setWanted(4); preroll(R[3] + 5, 10, 20); closeIn(12); },
    step() { auto(R[3] + 5, T.P.z + 80, 20); },
    cam(u) { camTo(carPt(-30 + u * 6, -14, 16), carPt(-6, 0, 0), 50, .6); } };
  SH.p_heli = { len: 5.5, init() { common({ tod: 22.2 }); }, place() { placeCar(R[4] + 4, R[0] + 60, 0, 18); T.setWanted(4); preroll(R[4] + 4, 12, 20); },
    step() { auto(R[4] + 4, T.P.z + 80, 20); },
    cam(u) { camTo(carPt(lerp(-16, -12, u), -4, 2.4), carPt(6, 0, lerp(9, 13, u)), 64, .45); } };
  SH.p_escape = { len: 4.5, dom: true, init() { common({ tod: 22.6 }); }, place() { placeCar(R[4] + 4, R[0] + 60, 0, 16); T.setWanted(2); preroll(R[4] + 4, 6, 18); },
    step(u, i) { auto(R[4] + 4, T.P.z + 80, 18); if (i === 60) T.clearWanted('Politsiyadan qutuldingiz!'); },
    cam(u) { camTo(carPt(-6.5, 2, 1.6), carPt(5, 0, 1), 56, .55); } };
  SH.p_end = { len: 4.5, init() { common({ tod: 22.0, wet: .5 }); }, place() { placeCar(R[4] + 5, R[5] - 40, 0, 7); T.setWanted(1); T.sim(1 / 48, 60); },
    step(u) { K.down = u > .1 && Math.hypot(T.P.vx, T.P.vz) > .4; T.ENV.wet = .5; },
    cam(u) { const e = ease(u), a = lerp(2.4, 1.4, e), r = lerp(7, 10, e); camTo(carPt(Math.cos(a) * r, -Math.sin(a) * r, lerp(1.2, 3.4, e)), carPt(0, 0, 1), 46, u < .02 ? 1 : .3); } };

  /* ================= AD 3 — TELEFON VA HAYOT (phone & life) ================= */
  const onFoot = (x, z, h) => { T.P.vx = T.P.vz = 0; if (T.mode === 'drive') T.exitCar(); const H = T.HERO; H.x = x; H.z = z; H.h = h; T.sim(1 / 48, 4); };
  SH.t_home = { len: 3.5, dom: true, car: false, init() { common({ tod: 18.2 }); }, place() { onFoot(R[4] - 17.5, R[3] + 10, 0); T.openPhone(); },
    cam(u) { camTo(heroPt(lerp(-3.4, -2.8, u), 1.6, 1.8), heroPt(2, -1, 1.4), 46, 1); } };
  SH.t_map = { len: 4, dom: true, car: false, init() { common({ tod: 18.3 }); }, place() { onFoot(R[4] - 17.5, R[3] + 10, 0); T.GPS.wp = { x: T.LM.tv.x, z: T.LM.tv.z }; T.sim(1 / 48, 30); T.openMap(); },
    cam(u) { camTo(heroPt(-3, 1.4, 1.8), heroPt(2, -1, 1.4), 46, 1); } };
  SH.t_hero = { len: 5, dom: true, car: false, init() { common({ tod: 18.4 }); }, place() { onFoot(R[4] - 17.5, R[3] + 10, 0); T.openPhone('hero'); },
    step(u, i) { const acts = [['topC:3', 30], ['legsC:6', 52], ['hair:3', 74], ['topC:7', 96]]; acts.forEach(([a, f]) => { if (i === f) { const b = document.querySelector('[data-act="hero:' + a + '"]'); if (b) b.click(); } }); const H = T.HERO; H.mesh.position.set(H.x, H.y, H.z); H.mesh.rotation.set(0, H.h, 0); H.mesh.visible = true; },
    cam(u) { camTo(heroPt(3.8, -1.0, 1.3), heroPt(0, 1.7, 1.0), 42, 1); } };
  SH.t_shop = { len: 4, dom: true, car: false, init() { common({ tod: 12.5 }); },
    place() { const s = T.SHOPPTS[3] || T.SHOPPTS[0]; onFoot(s.x, s.z, 0); T.sim(1 / 48, 20); T.V2.enterShop(); },
    step(u, i) { if (i === 50) { const b = document.querySelector('#shopItems [data-k]'); if (b) b.click(); } } };
  SH.t_taxi = { len: 5, dom: true, car: 'chevrolet-cobalt', ci: 0, need: ['chevrolet-cobalt'], init() { common({ tod: 13.4, car: 'chevrolet-cobalt', ci: 0 }); },
    place() { placeCar(R[4] + 4, R[2] - 40, 0, 10); T.toggleTaxi(); T.sim(1 / 48, 10); },
    step() { const g = T.taxi && (T.taxi.stage === 'drop' ? T.taxi.dst : T.taxi.pick); if (g && g.x !== undefined) auto(g.x, g.z, 16); else K.up = true; },
    cam(u) { camTo(carPt(-7.2, 1.4, 2.4), carPt(4, 0, 1.1), 58, .6); } };
  SH.t_salon = { len: 5, dom: true, car: false, need: ['ferrari-roma', 'mercedes-amg-gt', 'lamborghini-urus'], init() { common({ tod: 12, need: ['ferrari-roma', 'mercedes-amg-gt', 'lamborghini-urus'] }); },
    place() { T.openStage('shop'); },
    step(u, i) { const ids = ['ferrari-roma', 'mercedes-amg-gt', 'lamborghini-urus']; if (i % 40 === 0) { const id = ids[(i / 40) % 3 | 0]; const b = document.querySelector('[data-id="' + id + '"]'); if (b) b.click(); else T.showStageCar(id, 4); } T.ST.yaw += .012; } };
  SH.t_end = { len: 4.5, init() { common({ tod: 18.6 }); }, place() { placeCar(R[4] + 5, R[2] + 30, 0, 9); },
    step(u) { K.down = u > .15 && Math.hypot(T.P.vx, T.P.vz) > .4; },
    cam(u) { const e = ease(u), a = lerp(.8, 1.9, e), r = lerp(6, 10, e); camTo(carPt(Math.cos(a) * r, -Math.sin(a) * r, lerp(1, 3.5, e)), carPt(0, 0, 1), 45, u < .02 ? 1 : .3); } };

  /* ================= AD 4 — MASHINALAR VA DRIFT (cars) ================= */
  // the whole line-up: every 3D car in the game, half a second each, with its name and price from the salon UI
  const ALL = () => Object.keys(T.REAL).filter(id => T.CARS.some(c => c.id === id));
  SH.d_salon = { len: 30, dom: true, car: false, all: true,
    init() { common({ tod: 12 }); T.S.gfx = 'phone'; ALL().forEach(id => T.loadReal(id, false)); },
    place() { T.openStage('shop'); const all = document.querySelector('[data-b="all"]'); if (all) all.click(); SH.d_salon.ids = ALL(); },
    step(u, i) { const ids = SH.d_salon.ids, k = Math.floor(i / 12); if (i % 12 === 0 && k < ids.length) { const id = ids[k], b = document.querySelector('[data-id="' + id + '"]');
        if (b) { b.click(); b.scrollIntoView({ block: 'center' }); const sw = document.querySelector('.sw[data-c="' + (k * 7 % 18) + '"]'); if (sw) sw.click(); } else T.showStageCar(id, k * 7 % 18); } T.ST.yaw += .02; } };
  SH.d_pass = { len: 4, need: ['lamborghini-urus'], car: 'lamborghini-urus', ci: 4, init() { common({ tod: 18.35, car: 'lamborghini-urus', ci: 4 }); }, place() { placeCar(R[4] + 5, R[2] - 70, 0, 30); },
    step() { K.up = true; }, cam(u) { camTo(new V3(R[4] + 13, .7, R[2] - 10), carPt(0, 0, .8), 38, 1); } };
  SH.d_drift = { len: 5, init() { common({ tod: 21.4 }); }, place() { placeCar(R[4] + 5, R[4] - 56, 0, 22); },
    step(u) { const t = u * 5 - 1.4; keysOff(); if (t < 0) { K.up = true; return; } K.left = t < .95; K.hb = t < .7; K.up = t > .7 && t < 3; K.right = t > 1.25 && t < 2.1; },
    cam(u) { const a = lerp(-2.3, -1.2, ease(u)), r = lerp(8, 10, u); camTo(new V3(T.P.x + Math.sin(a) * r, 1.3 + u, T.P.z + Math.cos(a) * r), new V3(T.P.x, .7, T.P.z), 48, .5); } };
  SH.d_off = { len: 4.5, need: ['toyota-land-cruiser-300'], car: 'toyota-land-cruiser-300', ci: 1, init() { common({ tod: 17.4, car: 'toyota-land-cruiser-300', ci: 1 }); },
    place() { const b = T.BLOCKS.find(q => q.kind === 'park'); placeCar(b.x1 + 3.5, b.z0 + 8, 0, 12); },
    step(u) { K.up = u < .85; K.right = u > .1 && u < .3; K.left = u > .55 && u < .65; },
    cam(u) { camTo(carPt(1.5, 5.2, .6 + u * .4), carPt(1.3, 0, .6), 50, .6); } };
  SH.d_rain = { len: 4.5, need: ['mercedes-amg-gt'], car: 'mercedes-amg-gt', ci: 2, init() { common({ tod: 21.8, weather: 'rain', wet: 1, car: 'mercedes-amg-gt', ci: 2 }); }, place() { placeCar(R[4] + 4, R[5] - 150, 0, 18); },
    step() { K.up = true; T.ENV.wet = 1; }, cam(u) { camTo(carPt(lerp(4, 6, u), -2.6, .7), carPt(-3, 0, .8), 50, .6); } };
  SH.d_end = { len: 4.5, init() { common({ tod: 18.5 }); }, place() { placeCar(R[4] + 5, R[1] + 20, 0, 9); },
    step(u) { K.down = u > .15 && Math.hypot(T.P.vx, T.P.vz) > .4; },
    cam(u) { const e = ease(u), a = lerp(2.5, 1.5, e), r = lerp(5.5, 9, e); camTo(carPt(Math.cos(a) * r, -Math.sin(a) * r, lerp(.8, 3, e)), carPt(0, 0, .9), 44, u < .02 ? 1 : .3); } };
})();

// Trailer shots, run inside the real game page. Each shot: init() places the world, step() drives inputs, cam() places the camera.
(function () {
  const T = window.__td, K = T.keys, V3 = THREE.Vector3, R = T.ROADS, HERO_CAR = 'bmw-m4-competition';
  const TRAFFIC_IDS = ['chevrolet-cobalt', 'chevrolet-gentra', 'chevrolet-nexia-3', 'chevrolet-spark', 'chevrolet-malibu', 'chevrolet-onix', 'chevrolet-damas'];
  const SH = window.SHOTS = {};
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
  const setTime = h => { T.V2.setTime('auto'); T.W.tod = h; T.V2.dirty = true; };
  const keysOff = () => { for (const k in K) K[k] = false; };
  function placeCar(x, z, h, v) { T.P.x = x; T.P.z = z; T.P.h = h; T.P.vx = Math.sin(h) * (v || 0); T.P.vz = Math.cos(h) * (v || 0); T.P.yawR = 0; T.P.steer = 0; if (T.P.mesh) { T.P.mesh.position.set(x, 0, z); T.P.mesh.rotation.y = h; } }
  function useCar(id, ci) { const o = T.S.owned[T.S.cur]; o.id = id; o.color = ci; T.setPlayerCar(); }
  const fwd = () => new V3(Math.sin(T.P.h), 0, Math.cos(T.P.h)), side = () => new V3(Math.cos(T.P.h), 0, -Math.sin(T.P.h));
  const carPt = (f, s, y) => new V3(T.P.x, y, T.P.z).add(fwd().multiplyScalar(f)).add(side().multiplyScalar(s));
  const C = { p: null };
  function camTo(pos, look, fov, k) { const c = T.cam; if (!C.p || k === 1) C.p = pos.clone(); else C.p.lerp(pos, k || .18); c.position.copy(C.p); c.lookAt(look); if (fov && Math.abs(c.fov - fov) > .01) { c.fov = fov; c.updateProjectionMatrix(); } C.look = look; }
  function common(o) { o = o || {}; keysOff(); C.p = null; T.S.rules = false; T.S.seasonMode = 'summer'; T.applySeason(); T.setWeather(o.weather || 'clear', true); T.ENV.wet = o.wet || 0; setTime(o.tod || 18.2);
    TRAFFIC_IDS.concat([HERO_CAR]).forEach(id => T.loadReal(id, false)); useCar(HERO_CAR, o.ci === undefined ? 6 : o.ci); T.camMode = 0; }
  SH.ready = n => [HERO_CAR].concat(SH[n].traffic === false ? [] : TRAFFIC_IDS.slice(0, 4)).every(id => T.realTpl[id]) && (!SH[n].hero || T.HERO.mesh.userData.av);
  SH.after = n => { useCar(HERO_CAR, SH[n].ci === undefined ? 6 : SH[n].ci); if (SH[n].place) SH[n].place(); T.sim(1 / 48, 4); };
  SH.frame = (n, i, N, draw) => { const s = SH[n], u = i / Math.max(1, N - 1);
    if (s.step) s.step(u, i);
    if (T.mode === 'drive' || T.mode === 'foot') T.sim(1 / 48, 2);
    if (s.time) s.time(u);
    s.cam(u, i);
    const F = C.look || new V3(T.P.x, 0, T.P.z), off = T.sun.position.clone().sub(T.sun.target.position);
    T.sun.target.position.set(F.x, 0, F.z); T.sun.position.copy(T.sun.target.position).add(off); T.sun.target.updateMatrixWorld();
    T.sky.position.copy(T.cam.position);
    if (draw !== false) T.renderer.render(T.scene, T.cam);
    const lx = Math.cos(T.P.h), lz = -Math.sin(T.P.h);
    return { img: draw === false ? null : T.renderer.domElement.toDataURL('image/jpeg', .93),
      a: { rpm: T.rpm, thr: K.up ? 1 : 0, slip: Math.abs(T.P.vx * lx + T.P.vz * lz), v: Math.hypot(T.P.vx, T.P.vz), hb: K.hb ? 1 : 0, drive: T.mode === 'drive' ? 1 : 0, rain: T.ENV.rain || 0, surf: T.surf(), gear: T.A ? 0 : 0 } }; };

  /* 1 — aerial over the city at golden hour */
  SH.aerial = { len: 5, init() { common({ tod: 18.35 }); }, place() { placeCar(R[4] + 6, R[2], 0, 12); K.up = true; },
    cam(u) { const c = T.LM.city, e = ease(u); camTo(new V3(c.x - lerp(330, 190, e), lerp(170, 105, e), c.z + lerp(300, 170, e)), new V3(c.x, 45, c.z), 50, 1); } };
  /* 2 — title background: slow push down a wide avenue */
  SH.title = { len: 3.5, init() { common({ tod: 18.45 }); }, place() { placeCar(R[4] + 5, R[1], 0, 13); K.up = true; },
    cam(u) { const z = R[1] - 40 + u * 14; camTo(new V3(R[4] - 9, 7 - u * 2, z), new V3(R[4] + 4, 6, z + 90), 52, 1); } };
  /* 3 — street life: pavement dolly with traffic and pedestrians */
  SH.street = { len: 4, init() { common({ tod: 17.9 }); }, place() { placeCar(R[4] + 5, R[3] - 120, 0, 14); K.up = true; },
    cam(u) { const x = R[4] + 15.4, z = R[3] - 70 + u * 10; camTo(new V3(x, 1.9, z), new V3(x - 8, 2.4, z + 35), 55, 1); } };
  /* 4 — the car: front three-quarter, wheel, rear three-quarter */
  SH.car = { len: 6, traffic: true, init() { common({ tod: 18.3 }); }, place() { placeCar(R[4] + 7, R[2] + 60, 0, 0); },
    step() { keysOff(); T.P.vx = T.P.vz = 0; },
    cam(u) { const P = T.P; if (u < .34) { const t = ease(u / .34), a = lerp(.55, 1.05, t), r = 5.6; const p = carPt(Math.cos(a) * r, Math.sin(a) * r, .75 + t * .25); camTo(p, carPt(.4, 0, .7), 42, 1); }
      else if (u < .67) { const t = ease((u - .34) / .33); camTo(carPt(lerp(2.6, -2.2, t), 3.6, .6), carPt(lerp(1.4, -1.5, t), .9, .42), 40, 1); }
      else { const t = ease((u - .67) / .33), a = Math.PI + lerp(-.7, -.25, t), r = lerp(5.2, 6.4, t); camTo(carPt(Math.cos(a) * r, Math.sin(a) * r, lerp(.8, 1.7, t)), carPt(-.6, 0, .75), 44, 1); } } };
  /* 5 — driving and overtaking */
  SH.drive = { len: 6, init() { common({ tod: 18.1 }); }, place() { placeCar(R[4] + 4, R[1] - 120, 0, 16); },
    step(u) { K.up = true; K.left = u > .3 && u < .4; K.right = u > .46 && u < .56; },
    cam(u) { const l = carPt(6, 0, .9); camTo(carPt(-6.4 + Math.sin(u * 3) * .4, -2.4 + u * 3.2, .85 + u * .5), l, 56, .6); } };
  /* 6 — off the road: from asphalt across the park lawn */
  SH.off = { len: 5, init() { common({ tod: 17.8 }); },
    place() { const b = T.BLOCKS.find(q => q.kind === 'park'); SH.off.b = b; placeCar(b.x1 + 3.5, b.z0 + 8, 0, 13); },
    step(u) { K.up = u < .82; K.right = u > .12 && u < .3; K.left = u > .5 && u < .6; },
    cam(u) { camTo(carPt(1.2, 4.8, .55 + u * .4), carPt(1.3, 0, .45), 50, .6); } };
  /* 7 — drift through a crossing: handbrake, counter-steer, smoke and marks */
  SH.drift = { len: 6, init() { common({ tod: 18.0 }); }, place() { placeCar(R[4] + 5, R[4] - 56, 0, 22); },
    step(u) { const t = u * 6 - 1.7; keysOff(); if (t < 0) { K.up = true; return; } K.left = t < .95; K.hb = t < .7; K.up = t > .7 && t < 3.6; K.right = t > 1.25 && t < 2.3; },
    cam(u) { const a = lerp(-2.3, -1.1, ease(u)), r = lerp(8.5, 10.5, u); const look = new V3(T.P.x, .7, T.P.z); camTo(new V3(T.P.x + Math.sin(a) * r, 1.3 + u * 1.2, T.P.z + Math.cos(a) * r), look, 48, .5); } };
  /* 8 — the character walks to the car and gets in */
  SH.hero = { len: 5.5, hero: true, init() { common({ tod: 18.25 }); },
    place() { placeCar(R[4] + 6, R[2] - 30, 0, 0); T.P.vx = T.P.vz = 0; T.exitCar(); const H = T.HERO; H.x = T.P.x + Math.cos(T.P.h) * 3.2 - Math.sin(T.P.h) * 1.4; H.z = T.P.z - Math.sin(T.P.h) * 3.2 - Math.cos(T.P.h) * 1.4; H.h = -Math.PI / 2; },
    step(u, i) { if (i === 10 && T.mode === 'foot' && !T.TRANS.on) T.toggleVehicle(); if (T.mode === 'drive') { K.up = u > .78; } },
    cam(u) { const p = carPt(lerp(4.5, 1.5, ease(u)), 7.5, 1.55), l = carPt(lerp(-.5, 1, u), 2, 1.1); camTo(p, l, 40, 1); } };
  /* 9 — day turns to night over the avenue */
  SH.night = { len: 5, init() { common({ tod: 18.0 }); }, place() { placeCar(R[4] + 4, R[2] - 60, 0, 12); K.up = true; },
    time(u) { setTime(lerp(18.1, 21.3, ease(u))); },
    cam(u) { camTo(new V3(R[4] - 14, 16 - u * 3, R[2] - 120 + u * 18), new V3(R[4] + 6, 8, R[2] + 60), 50, 1); } };
  /* 10 — rain at night */
  SH.rain = { len: 5, init() { common({ tod: 21.6, weather: 'rain', wet: 1 }); }, place() { placeCar(R[4] + 4, R[5] - 150, 0, 15); },
    step(u) { K.up = true; T.ENV.wet = 1; K.left = u > .55 && u < .62; K.right = u > .66 && u < .73; },
    cam(u) { camTo(carPt(-5.6, -2.2 - u * 1.2, .75), carPt(5, 0, .8), 52, .6); } };
  /* 11 — final hero shot: the car slows and stops on a lit night street, the camera pulls back */
  SH.final = { len: 8, init() { common({ tod: 21.2, wet: .7 }); }, place() { placeCar(R[4] + 5, R[3] - 40, 0, 10); },
    step(u) { T.ENV.wet = .7; K.up = false; K.down = u > .08 && u < .4 && Math.hypot(T.P.vx, T.P.vz) > .4; },
    cam(u) { const e = ease(u), a = lerp(.75, 2.2, e), r = lerp(6, 11, e); camTo(carPt(Math.cos(a) * r, -Math.sin(a) * r, lerp(.9, 4.5, e)), carPt(0, 0, lerp(.8, 1.4, e)), lerp(42, 48, e), u < .02 ? 1 : .25); } };
})();

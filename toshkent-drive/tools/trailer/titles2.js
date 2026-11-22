// Overlay cards for the four themed ads, each with its own accent colours (16:9 and 9:16).
//   node titles2.js <logo_inner.svg> <outDir>
const fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const [LOGO, OUT] = process.argv.slice(2);
const inner = fs.readFileSync(LOGO, 'utf8'), logo = w => `<svg viewBox="0 0 640 220" width="${w}" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
const URL = 'tashkentdrive1.netlify.app';
const ADS = {
  story: { a: '#f0b83e', b: '#e5533d', tag: 'HIKOYA REJIMI', end: '10 TA HIKOYA MISSIYASI · 2 BOB', caps: {
    m_msg: ['QOʻQONDAN KELGAN SARDOR', 'Botir akaning xabari — poytaxtda yangi hayot boshlanadi'], m_talk: ['JONLI SUHBATLAR', 'Botir aka, Kamron, Lola va Inspektor Rahimov'],
    m_goto: ['MISSIYALAR VA VAQT', 'GPS yoʻl koʻrsatadi, vaqt esa oz'], m_race: ['TUNGI POYGALAR', 'Kamronning bolalaridan oʻzib keting'], m_chase: ['QUVISH VA DALILLAR', 'Kuryerni toʻxtating, hujjatlarni qoʻlga kiriting'] } },
  police: { a: '#ff4d4d', b: '#3d8bff', tag: 'QOIDANI BUZSANGIZ…', end: 'QOCHIB QUTULA OLASIZMI?', caps: {
    p_jack: ['ISTALGAN MASHINANI OLIB QOCHING', '…lekin politsiya buni koʻradi'], p_chase: ['1–5 YULDUZLI QIDIRUV', 'Patrul mashinalari izingizdan tushadi'],
    p_stars: ['QUVISH KUCHAYADI', 'Har yangi yulduz bilan politsiya koʻpayadi'], p_heli: ['TUNDA — VERTOLYOT', 'Projektor sizni qorongʻida ham topadi'], p_escape: ['KOʻZDAN YOʻQOLING', 'Qutuling — yoki jarima toʻlang'] } },
  life: { a: '#1fc1c4', b: '#ff6fae', tag: 'TOSHKENTDA YANGI HAYOT', end: 'TOSHKENT SIZNI KUTMOQDA', caps: {
    t_home: ['HAMMASI TELEFONINGIZDA', 'Missiyalar, ishlar, xabarlar, kontaktlar, kamera'], t_map: ['XARITA VA GPS', 'Nuqta qoʻying — yoʻl oʻzi chiziladi'],
    t_hero: ['OʻZ USLUBINGIZ', 'Kiyim, soch, doʻppi, chopon va ranglar'], t_shop: ['DOʻKONLAR', 'Ovqat, kiyim va mashina uchun xaridlar'],
    t_taxi: ['TAKSI VA ISHLAR', 'Yoʻlovchi tashing, pul ishlang'], t_salon: ['AVTOSALON VA GARAJ', 'Orzuingizdagi mashinani sotib oling'] } },
  cars: { a: '#a66bff', b: '#36e2ff', tag: '59 TA HAQIQIY 3D MASHINA', end: 'SIZ QAYSI BIRINI TANLAYSIZ?', caps: {
    d_salon: ['BUTUN AVTOPARK', 'Chevrolet, BMW, Mercedes, Audi, Volvo, Tesla, Ferrari, Lamborghini, Porsche…'], d_pass: ['HAR BIRINING OʻZ XARAKTERI', 'Oʻz dvigatel ovozi, tezlanishi va boshqaruvi'],
    d_drift: ['HAQIQIY DRIFT', 'Shina fizikasi, iz va tutun'], d_off: ['YOʻLDAN TASHQARIGA', 'Park, hovli va maydonlar — istalgan joyga'], d_rain: ['KUN, TUN, YOMGʻIR', 'Har qanday ob-havoda haydang'] } } };
const css = (W, H, v, A) => `<style>@import url('https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@500;600;700&family=Manrope:wght@500;700&display=swap');
html,body{margin:0;width:${W}px;height:${H}px;background:transparent;overflow:hidden;font-family:'Chakra Petch',sans-serif;color:#f3f7f7}
.sh{text-shadow:0 2px 18px rgba(0,0,0,.6),0 1px 3px rgba(0,0,0,.7)}
.cap{position:absolute;${v ? 'left:70px;right:70px;bottom:330px' : 'left:110px;bottom:118px'};display:flex;gap:22px;align-items:stretch}
.cap .bar{width:6px;border-radius:3px;background:linear-gradient(${A.a},${A.b})}
.cap .t{font-weight:700;font-size:${v ? 60 : 58}px;letter-spacing:.04em;line-height:1.04}
.cap .s{font-family:Manrope,sans-serif;font-weight:500;font-size:${v ? 30 : 26}px;color:#dfe8ea;margin-top:10px;max-width:${v ? 940 : 1200}px}
.tag{position:absolute;left:0;right:0;top:${v ? 42 : 47}%;transform:translateY(-50%);text-align:center}
.tag b{display:inline-block;font-weight:700;font-size:${v ? 80 : 96}px;letter-spacing:.1em;padding:0 50px;line-height:1.1;background:linear-gradient(90deg,${A.a},#fff 50%,${A.b});-webkit-background-clip:text;color:transparent;filter:drop-shadow(0 4px 20px rgba(0,0,0,.6))}
.tag i{display:block;margin:24px auto 0;width:180px;height:6px;border-radius:3px;background:linear-gradient(90deg,${A.a},${A.b})}
.end{position:absolute;left:0;right:0;top:${v ? 38 : 42}%;transform:translateY(-50%);display:flex;flex-direction:column;align-items:center;gap:${v ? 32 : 22}px}
.end .t{font-weight:700;font-size:${v ? 46 : 44}px;letter-spacing:.12em;text-align:center;padding:0 40px;color:${A.a}}
.end .s{font-weight:700;font-size:${v ? 50 : 46}px;letter-spacing:.14em}
.end .u{font-family:Manrope,sans-serif;font-weight:700;font-size:${v ? 36 : 30}px;padding:10px 26px;border:2px solid ${A.b};border-radius:999px;background:rgba(4,12,16,.5)}
</style>`;
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' }); const pg = await b.newPage(); let n = 0;
  for (const [ad, A] of Object.entries(ADS)) for (const [W, H, v, suf] of [[1920, 1080, false, ''], [1080, 1920, true, '_v']]) {
    await pg.setViewport({ width: W, height: H });
    const cards = { tag: `<div class="tag"><b>${A.tag}</b><i></i></div>`, end: `<div class="end">${logo(v ? 860 : 800)}<div class="t sh">${A.end}</div><div class="s sh">HOZIROQ OʻYNANG</div><div class="u">${URL}</div></div>` };
    for (const [k, [t, s]] of Object.entries(A.caps)) cards[k] = `<div class="cap sh"><div class="bar"></div><div><div class="t">${t}</div><div class="s">${s}</div></div></div>`;
    for (const [k, body] of Object.entries(cards)) {
      await pg.setContent(`<!doctype html><html><head><meta charset="utf-8">${css(W, H, v, A)}</head><body>${body}</body></html>`, { waitUntil: 'load', timeout: 120000 });
      await pg.evaluate(() => Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 8000))])); await new Promise(r => setTimeout(r, 250));
      await pg.screenshot({ path: path.join(OUT, `${ad}_${k}${suf}.png`), omitBackground: true }); n++; }
  }
  console.log('cards', n); await b.close();
})();

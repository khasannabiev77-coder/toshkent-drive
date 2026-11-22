// Transparent 1920x1080 overlay cards (game logo + captions) in the game's own font, for the 16:9 master and a 1080x1920 set for 9:16.
//   node titles.js <logo_inner.svg> <outDir>
const fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const [LOGO, OUT] = process.argv.slice(2);
const inner = fs.readFileSync(LOGO, 'utf8');
const logo = w => `<svg viewBox="0 0 640 220" width="${w}" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
const CARDS = {
  logo: { kind: 'logo', sub: 'OCHIQ DUNYO · TOSHKENT' },
  c_city: { kind: 'cap', k: '01', t: 'TOSHKENTNI KASHF ETING', s: 'Haqiqiy koʻchalar, mahallalar va diqqatga sazovor joylar' },
  c_cars: { kind: 'cap', k: '02', t: '59 TA HAQIQIY 3D MASHINA', s: 'Chevrolet’dan Ferrari’gacha — har biri oʻz xarakteri bilan' },
  c_drive: { kind: 'cap', k: '03', t: 'SHAHAR BOʻYLAB ERKIN HAYDANG', s: 'Tirik koʻcha harakati, svetoforlar va piyodalar' },
  c_off: { kind: 'cap', k: '04', t: 'YOʻLDAN CHIQING', s: 'Hovli, park va maydonlar — istalgan joyga' },
  c_drift: { kind: 'cap', k: '05', t: 'HAQIQIY FIZIKA · HAQIQIY DRIFT', s: 'Shina ilashishi, ogʻirlik koʻchishi, iz va tutun' },
  c_hero: { kind: 'cap', k: '06', t: 'SIZNING QAHRAMONINGIZ', s: 'Piyoda yuring, mashinaga oʻtiring, missiyalarni bajaring' },
  c_night: { kind: 'cap', k: '07', t: 'KUN VA TUN · OB-HAVO', s: 'Shahar chiroqlari yonadi, yomgʻirda yoʻllar yaltiraydi' },
  p1: { kind: 'big', t: 'TELEFON VA KOMPYUTER UCHUN' },
  p2: { kind: 'big', t: 'MOSLASHUVCHAN GRAFIKA' },
  p3: { kind: 'big', t: 'YUQORI SIFAT. SILLIQ OʻYIN.' },
  end: { kind: 'end', t: 'OCHIQ DUNYO. HAQIQIY HAYDASH. TOSHKENT.', s: 'HOZIROQ OʻYNANG', u: 'tashkentdrive1.netlify.app' },
};
const css = (W, H, v) => `<style>@import url('https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@500;600;700&family=Manrope:wght@500;700&display=swap');
html,body{margin:0;width:${W}px;height:${H}px;background:transparent;overflow:hidden;font-family:'Chakra Petch',sans-serif;color:#f3f7f7}
.sh{text-shadow:0 2px 18px rgba(0,0,0,.55),0 1px 3px rgba(0,0,0,.6)}
.logo{position:absolute;left:50%;top:${v ? (H > 1500 ? 40 : 46) : 46}%;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:${v ? 26 : 18}px;filter:drop-shadow(0 8px 30px rgba(0,0,0,.55))}
.sub{font-weight:600;letter-spacing:.42em;font-size:${v ? 38 : 30}px;color:#e9eef0;padding-left:.42em}
.cap{position:absolute;${v ? `left:70px;right:70px;bottom:${H > 1500 ? 330 : 90}px` : `left:110px;bottom:118px`};display:flex;gap:22px;align-items:stretch}
.cap .bar{width:5px;border-radius:3px;background:linear-gradient(#1fc1c4,#f0b83e)}
.cap .k{font-weight:600;font-size:${v ? 26 : 22}px;letter-spacing:.3em;color:#1fc1c4;margin-bottom:6px}
.cap .t{font-weight:700;font-size:${v ? 62 : 58}px;letter-spacing:.04em;line-height:1.02}
.cap .s{font-family:Manrope,sans-serif;font-weight:500;font-size:${v ? 30 : 26}px;color:#d7e2e4;margin-top:10px}
.big{position:absolute;left:0;right:0;top:${v ? 44 : 50}%;transform:translateY(-50%);text-align:center;font-weight:700;font-size:${v ? 74 : 84}px;letter-spacing:.08em;padding:0 60px;line-height:1.1}
.big i{display:block;margin:22px auto 0;width:140px;height:5px;border-radius:3px;background:linear-gradient(90deg,#1fc1c4,#f0b83e)}
.end{position:absolute;left:0;right:0;top:${v ? 36 : 40}%;transform:translateY(-50%);display:flex;flex-direction:column;align-items:center;gap:${v ? 34 : 22}px}
.end .t{font-weight:600;font-size:${v ? 34 : 34}px;letter-spacing:.2em;text-align:center;padding:0 40px}
.end .s{font-weight:700;font-size:${v ? 58 : 54}px;letter-spacing:.14em;color:#f0b83e}
.end .u{font-family:Manrope,sans-serif;font-weight:700;font-size:${v ? 36 : 30}px;color:#e9eef0;padding:10px 26px;border:2px solid rgba(31,193,196,.8);border-radius:999px;background:rgba(4,12,16,.45)}
</style>`;
const html = (c, W, H, v) => {
  let b = '';
  if (c.kind === 'logo') b = `<div class="logo">${logo(v ? 900 : 980)}<div class="sub sh">${c.sub}</div></div>`;
  if (c.kind === 'cap') b = `<div class="cap sh"><div class="bar"></div><div><div class="k">${c.k}</div><div class="t">${c.t}</div><div class="s">${c.s}</div></div></div>`;
  if (c.kind === 'big') b = `<div class="big sh">${c.t}<i></i></div>`;
  if (c.kind === 'end') b = `<div class="end">${logo(v ? 860 : 820)}<div class="t sh">${c.t}</div><div class="s sh">${c.s}</div><div class="u">${c.u}</div></div>`;
  return `<!doctype html><html><head><meta charset="utf-8">${css(W, H, v)}</head><body>${b}</body></html>`;
};
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
  const pg = await b.newPage();
  for (const [W, H, v, suf] of [[1920, 1080, false, ''], [1080, 1920, true, '_v'], [1080, 1080, true, '_s']]) {
    await pg.setViewport({ width: W, height: H });
    for (const k in CARDS) { await pg.setContent(html(CARDS[k], W, H, v), { waitUntil: 'load', timeout: 120000 }); await pg.evaluate(() => Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 8000))])); await new Promise(r => setTimeout(r, 300));
      await pg.screenshot({ path: path.join(OUT, k + suf + '.png'), omitBackground: true }); }
  }
  console.log('cards', Object.keys(CARDS).length * 2); await b.close();
})();

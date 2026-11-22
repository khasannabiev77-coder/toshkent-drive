// Assembles the four themed ads (16:9 + 9:16). Shot order, lengths, cars and music style live in ADS below.
//   node edit2.js <framesDir> <cardsDir> <wavDir> <outDir> [adName]
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const FF = require('ffmpeg-static');
const [FR, CARDS, WAVS, OUT, ONLY] = process.argv.slice(2);
const ADS = {
  story: { style: 'cinematic', title: 'Hikoya', shots: [['m_msg', 4], ['m_talk', 5.5], ['m_goto', 5, 'chevrolet-damas'], ['m_race', 5.5], ['m_chase', 5], ['m_end', 4.5]] },
  police: { style: 'phonk', title: 'Politsiya', shots: [['p_jack', 5], ['p_chase', 6], ['p_stars', 4], ['p_heli', 5.5], ['p_escape', 4.5], ['p_end', 4.5]] },
  life: { style: 'house', title: 'Telefon_va_hayot', shots: [['t_home', 3.5], ['t_map', 4], ['t_hero', 5], ['t_shop', 4], ['t_taxi', 5, 'chevrolet-cobalt'], ['t_salon', 5], ['t_end', 4.5]] },
  cars: { style: 'synthwave', title: 'Mashinalar', shots: [['d_salon', 30], ['d_pass', 4, 'lamborghini-urus'], ['d_drift', 5], ['d_off', 4.5, 'toyota-land-cruiser-300'], ['d_rain', 4.5, 'mercedes-amg-gt'], ['d_end', 4.5]] } };
for (const ad of Object.values(ADS)) { let t = 0; ad.shots = ad.shots.map(([shot, len, car]) => { const s = { shot, len, t0: +t.toFixed(3), car: car || 'bmw-m4-competition' }; t += len; return s; }); ad.total = t; }
fs.writeFileSync(path.join(__dirname, 'ads.json'), JSON.stringify(ADS, null, 1));
if (process.argv.includes('--plan')) process.exit(0);
const run = args => execFileSync(FF, ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit' });
for (const [name, ad] of Object.entries(ADS)) {
  if (ONLY && ONLY !== name) continue;
  const dir = path.join(OUT, 'work_' + name); fs.mkdirSync(dir, { recursive: true });
  const segs = ad.shots.map(s => { const out = path.join(dir, s.shot + '.mp4'), night = /heli|escape|race|end|rain|drift/.test(s.shot) && !/t_end|d_end/.test(s.shot);
    const grade = night ? 'eq=brightness=0.04:contrast=1.07:saturation=1.12:gamma=1.15' : 'eq=contrast=1.05:saturation=1.1:gamma=0.98';
    run(['-framerate', '24', '-i', path.join(FR, s.shot, '%04d.jpg'), '-vf', `scale=1920:1080:flags=lanczos,${grade},unsharp=5:5:0.4:5:5:0,vignette=PI/6`, '-frames:v', String(Math.round(s.len * 24)), '-c:v', 'libx264', '-preset', 'slow', '-crf', '13', '-pix_fmt', 'yuv420p', out]); return out; });
  const list = path.join(dir, 'list.txt'); fs.writeFileSync(list, segs.map(f => `file '${f.replace(/\\/g, '/')}'`).join('\n'));
  const clean = path.join(dir, 'clean.mp4'), T = ad.total;
  run(['-f', 'concat', '-safe', '0', '-i', list, '-vf', `fade=in:st=0:d=0.6,fade=out:st=${(T - 1.3).toFixed(2)}:d=1.3,noise=alls=3:allf=t`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', '-pix_fmt', 'yuv420p', clean]);
  // overlays: tag line at the start, a caption per shot, end card
  const last = ad.shots[ad.shots.length - 1], OV = [['tag', .25, 1.95, true]];
  ad.shots.slice(0, -1).forEach((s, i) => { const a = s.t0 + (i === 0 ? 2.1 : .45), b = Math.min(s.t0 + s.len - .2, a + (s.shot === 'd_salon' ? 4 : 3.8)); if (b - a > 1) OV.push([s.shot, a, b, false]); });
  OV.push(['end', last.t0 + 1.0, T - .05, true]);
  for (const [suf, pre, outName, crf] of [['', null, `ToshkentDrive_${ad.title}_16x9.mp4`, 18], ['_v', 'split[a][b];[a]scale=3413:1920,crop=1080:1920,boxblur=24:2,eq=brightness=-0.12[bg];[b]scale=1080:608[fg];[bg][fg]overlay=0:656', `ToshkentDrive_${ad.title}_9x16.mp4`, 20]]) {
    const args = ['-i', clean, '-i', path.join(WAVS, name + '.wav')]; OV.forEach(([k]) => args.push('-loop', '1', '-framerate', '24', '-i', path.join(CARDS, `${name}_${k}${suf}.png`)));
    let f = `[0:v]${pre || 'null'}[v0];`, cur = 'v0';
    OV.forEach(([k, a, b, dark], i) => { const n = i + 2, d = .3, isEnd = k === 'end';
      f += `[${n}:v]format=rgba,trim=duration=${T.toFixed(2)},fade=in:st=${a.toFixed(2)}:d=${isEnd ? .6 : d}:alpha=1${isEnd ? '' : `,fade=out:st=${(b - d).toFixed(2)}:d=${d}:alpha=1`}[o${i}];`;
      if (dark) { f += `[${cur}]drawbox=x=0:y=0:w=iw:h=ih:color=black@0.35:t=fill:enable='between(t,${a.toFixed(2)},${b.toFixed(2)})'[d${i}];`; cur = 'd' + i; }
      f += `[${cur}][o${i}]overlay=0:0:enable='between(t,${(a - .05).toFixed(2)},${b.toFixed(2)})'[x${i}];`; cur = 'x' + i; });
    run([...args, '-filter_complex', f.replace(/;$/, ''), '-map', `[${cur}]`, '-map', '1:a', '-t', T.toFixed(2), '-c:v', 'libx264', '-preset', 'slow', '-crf', String(crf), '-maxrate', suf ? '8M' : '14M', '-bufsize', '24M',
      '-pix_fmt', 'yuv420p', '-r', '24', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', path.join(OUT, outName)]);
    console.log('written', outName);
  }
  fs.rmSync(dir, { recursive: true, force: true });
}

// Assembles the trailer: graded clean sequence → 16:9 master + 9:16 + 1:1 with overlays and the soundtrack.
//   node edit.js <framesDir> <cardsDir> <audio.wav> <outDir>
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const FF = require('ffmpeg-static');
const [FR, CARDS, WAV, OUT] = process.argv.slice(2);
const TL = JSON.parse(fs.readFileSync(path.join(__dirname, 'timeline.json'), 'utf8'));
const run = args => { execFileSync(FF, ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit', maxBuffer: 1 << 26 }); };
fs.mkdirSync(path.join(OUT, 'seg'), { recursive: true });
// 1) per-shot segments: upscale, grade (night shots lifted), light sharpening and vignette
const segs = [];
for (const s of TL) {
  const out = path.join(OUT, 'seg', s.shot + '.mp4'), night = ['rain', 'final'].includes(s.shot), dusk = s.shot === 'night';
  const grade = night ? 'eq=brightness=0.05:contrast=1.08:saturation=1.12:gamma=1.22' : dusk ? 'eq=brightness=0.02:contrast=1.06:saturation=1.1:gamma=1.08' : 'eq=contrast=1.06:saturation=1.1:gamma=0.98';
  run(['-framerate', '24', '-i', path.join(FR, s.shot, '%04d.jpg'), '-vf', `scale=1920:1080:flags=lanczos,${grade},unsharp=5:5:0.45:5:5:0,vignette=PI/5.5`,
    '-frames:v', String(Math.round(s.len * 24)), '-c:v', 'libx264', '-preset', 'slow', '-crf', '12', '-pix_fmt', 'yuv420p', out]);
  segs.push(out); console.log('segment', s.shot);
}
// 2) concatenate (hard cuts), fade in from / out to black, light film grain
const list = path.join(OUT, 'seg', 'list.txt'); fs.writeFileSync(list, segs.map(f => `file '${f.replace(/\\/g, '/')}'`).join('\n'));
const total = TL.reduce((m, s) => Math.max(m, s.t0 + s.len), 0);
const clean = path.join(OUT, 'seq_clean.mp4');
run(['-f', 'concat', '-safe', '0', '-i', list, '-vf', `fade=in:st=0:d=0.9,fade=out:st=${(total - 1.6).toFixed(2)}:d=1.6,noise=alls=3:allf=t`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '13', '-pix_fmt', 'yuv420p', clean]);
console.log('clean sequence');
// 3) overlays (absolute times)
const at = n => TL.find(s => s.shot === n).t0, len = n => TL.find(s => s.shot === n).len;
const OV = [['logo', at('title') + .25, at('title') + len('title') - .1], ['c_city', at('street') + .35, at('street') + len('street') - .25], ['c_cars', at('car') + .5, at('car') + 4.6],
  ['c_drive', at('drive') + .5, at('drive') + 4.4], ['c_off', at('off') + .5, at('off') + 4.3], ['c_drift', at('drift') + .5, at('drift') + 3.4], ['c_hero', at('hero') + .5, at('hero') + 4.4],
  ['c_night', at('night') + .6, at('night') + 4.5], ['p1', at('rain') + .15, at('rain') + 1.65], ['p2', at('rain') + 1.75, at('rain') + 3.25], ['p3', at('rain') + 3.35, at('rain') + 4.9], ['end', at('final') + 3.0, total - .05]];
function compose(base, suf, out, preFilter, crf) {
  const args = ['-i', base, '-i', WAV]; OV.forEach(([k]) => args.push('-loop', '1', '-framerate', '24', '-i', path.join(CARDS, k + suf + '.png')));
  let f = `[0:v]${preFilter || 'null'}[v0];`, last = 'v0';
  OV.forEach(([k, a, b], i) => { const n = i + 2, d = .35, isEnd = k === 'end';
    f += `[${n}:v]format=rgba,trim=duration=${total.toFixed(2)},fade=in:st=${a.toFixed(2)}:d=${isEnd ? .7 : d}:alpha=1${isEnd ? '' : `,fade=out:st=${(b - d).toFixed(2)}:d=${d}:alpha=1`}[o${i}];`;
    if (k === 'logo' || isEnd) { f += `[${last}]drawbox=x=0:y=0:w=iw:h=ih:color=black@0.28:t=fill:enable='between(t,${a.toFixed(2)},${b.toFixed(2)})'[d${i}];`; last = 'd' + i; }
    f += `[${last}][o${i}]overlay=0:0:enable='between(t,${(a - .05).toFixed(2)},${b.toFixed(2)})'[x${i}];`; last = 'x' + i; });
  f = f.replace(/;$/, '');
  run([...args, '-filter_complex', f, '-map', `[${last}]`, '-map', '1:a', '-t', total.toFixed(2), '-c:v', 'libx264', '-preset', 'slow', '-crf', String(crf), '-pix_fmt', 'yuv420p', '-r', '24',
    '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', out]);
  console.log('written', path.basename(out));
}
compose(clean, '', path.join(OUT, 'ToshkentDrive_trailer_16x9.mp4'), null, 17);
// 9:16 — blurred, darkened full-frame background with the 16:9 picture as a band in the middle
compose(clean, '_v', path.join(OUT, 'ToshkentDrive_trailer_9x16.mp4'),
  'split[a][b];[a]scale=3413:1920,crop=1080:1920,boxblur=24:2,eq=brightness=-0.12[bg];[b]scale=1080:608[fg];[bg][fg]overlay=0:656', 19);
// 1:1 — centre crop
compose(clean, '_s', path.join(OUT, 'ToshkentDrive_trailer_1x1.mp4'), 'crop=1080:1080:420:0', 19);
console.log('done', total.toFixed(1) + 's');

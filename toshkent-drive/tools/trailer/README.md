# Treyler (reklama videosi)

Treyler oʻyinning **haqiqiy** kadrlaridan yasaladi: oʻyin brauzerda kadrma-kadr (har kadr 1/24 s oʻyin vaqti) chiziladi,
kamera dastur orqali kinematografik yoʻl boʻylab yuradi. Faqat oʻyinda haqiqatan bor narsalar koʻrsatiladi.

Kerak: Node.js, Chrome, `puppeteer-core` va `ffmpeg-static` (`npm i puppeteer-core@22 ffmpeg-static@5`).

```
node director.js <toshkent-drive papkasi> frames 9001 1280 720 aerial,title,street,car,drive,off,drift,hero,night,rain,final
node titles.js ../v2/logo_inner.svg cards          # logo va yozuvlar (16:9, 9:16, 1:1)
node audio.js <toshkent-drive papkasi> frames timeline.json sound.wav 9011
node edit.js frames cards sound.wav out             # 16:9, 9:16 va 1:1 MP4
```

- `shots.js` — sahnalar ssenariysi (joy, vaqt, ob-havo, boshqaruv, kamera).
- `timeline.json` — sahnalar tartibi va davomiyligi (driftdan faqat toza 3,6 s olingan).
- `audio.js` — dvigatel ovozi oʻyinning oʻz generatoridan (`engBuffer`), kadrlardagi oborot/gaz/sirpanish boʻyicha;
  shina, shagʻal, shahar va yomgʻir shovqini; musiqa — dastur yaratgan original kuy (mualliflik huquqi muammosi yoʻq).
- `PREVIEW=1 node director.js …` — har sahnadan 3 ta namuna kadr (kamerani tekshirish uchun).
- Bir kadr dasturiy videokartada ~5–8 s; 1416 kadr ≈ 2–3 soat.

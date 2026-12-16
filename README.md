# Toshkent Drive

O'yinning barcha fayllari **[`toshkent-drive/`](toshkent-drive/)** papkasida.

O'ynash: https://khasannabiev77-coder.github.io/toshkent-drive/toshkent-drive/
## Vercel

1. Vercel'da **Add New → Project** → shu repozitoriyni tanlang. Sozlamalar `vercel.json` da tayyor (build kerak emas, sayt papkasi `toshkent-drive/`).
2. Reyting va statistika uchun: loyiha → **Storage** → **Upstash for Redis** (Marketplace) → yarating va shu loyihaga ulang, keyin **Redeploy**.
3. Statistika sahifasi: `/stats`. Redis ulanmagan bo'lsa ham o'yin ishlaydi, faqat reyting saqlanmaydi.

API: `api/` (Vercel functions) va `vercel/td-redis.mjs`; Netlify versiyasi `netlify/` papkasida qoladi.
